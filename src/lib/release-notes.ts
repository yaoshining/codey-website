import { createHash } from 'node:crypto';
import MarkdownIt from 'markdown-it';

const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
// Trusted release notes are rendered as Markdown, never raw HTML. Markdown-it
// also rejects unsafe protocol links; no runtime fetch or external service.
const md = new MarkdownIt({ html: false, linkify: false, typographer: false });

function descending(a: string, b: string): boolean {
  const left = a.split('.').map(BigInt);
  const right = b.split('.').map(BigInt);
  for (let i = 0; i < 3; i++) {
    if (left[i] !== right[i]) return left[i] > right[i];
  }
  return false;
}

export function parseReleaseNotes(value: unknown, latest: string) {
  if (!value || typeof value !== 'object') throw new Error('Missing release changelog in public/version.json.');
  const changelog = value as Record<string, unknown>;
  const { markdown, sha256, versions } = changelog;
  if (typeof markdown !== 'string' || Buffer.byteLength(markdown, 'utf8') > 750_000 ||
      typeof sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(sha256) ||
      createHash('sha256').update(markdown, 'utf8').digest('hex') !== sha256 ||
      !Array.isArray(versions) || !versions.length || versions[0] !== latest ||
      !versions.every((v, index) => typeof v === 'string' && stable.test(v) &&
        (index === 0 || descending(versions[index - 1], v)))) {
    throw new Error('Invalid or mismatched release changelog in public/version.json.');
  }
  const tokens = md.parse(markdown, {});
  const headings = tokens.map((token, index) => token.type === 'heading_open' && token.tag === 'h2'
    ? { version: tokens[index + 1]?.content, firstLine: token.map?.[0], bodyLine: token.map?.[1] }
    : undefined).filter((heading) => heading !== undefined);
  if (headings.length !== versions.length || headings[0]?.firstLine !== 0 ||
      headings.some((heading, index) => heading.version !== versions[index] || heading.bodyLine === undefined)) {
    throw new Error('Release changelog headings do not match published versions.');
  }
  const lines = markdown.split('\n');
  const entries = headings.map((heading, index) => {
    const body = lines.slice(heading.bodyLine!, headings[index + 1]?.firstLine).join('\n');
    if (!body.trim()) throw new Error('Empty release changelog entry.');
    return { version: heading.version as string, html: md.render(body) };
  });
  return { sha256, entries };
}
