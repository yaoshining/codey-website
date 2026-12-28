import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { parseReleaseNotes } from '../src/lib/release-notes';
import { release } from './site-fixture';

const hash = (markdown: string) => createHash('sha256').update(markdown, 'utf8').digest('hex');

test('正式版本清单的全部发布日志渲染为可阅读的独立历史条目', async ({ page, request }) => {
  const manifest = await (await request.get('/version.json')).json();
  expect(manifest.changelog).toEqual(release.changelog);
  expect(hash(manifest.changelog.markdown)).toBe(manifest.changelog.sha256);
  await page.goto('/releases/');
  const section = page.locator('[data-changelog-sha256]');
  await expect(section).toHaveAttribute('data-changelog-sha256', release.changelog.sha256);
  await expect(section).toHaveAttribute('data-changelog-version', release.version);
  await expect(section.locator('[data-release-note]')).toHaveCount(release.changelog.versions.length);
  for (const [index, version] of release.changelog.versions.entries()) {
    const entry = section.locator('[data-release-note]').nth(index);
    await expect(entry).toHaveAttribute('data-release-note', version);
    await expect(entry.getByRole('heading', { name: `Codey ${version}`, exact: true })).toBeVisible();
    await expect(entry.locator('.release__notes-body')).not.toBeEmpty();
    await expect(entry.getByRole('link', { name: '查看此版本说明' })).toHaveAttribute('href', `https://github.com/yaoshining/codey/releases/tag/codey-v${version}`);
  }
});

test('未来版本无需修改网站：Markdown 安全渲染，摘要和版本不一致时停止', () => {
  const markdown = '## 12.34.56\n\n### Fixed\n\n- **Important** `fix`. [Release](https://github.com/)\n- <script>alert(1)</script> [bad](javascript:alert(1))\n\n## 0.1.0\n\nOld release.\n';
  const fixture = { markdown, sha256: hash(markdown), versions: ['12.34.56', '0.1.0'] };
  const result = parseReleaseNotes(fixture, '12.34.56');
  expect(result.entries.map(entry => entry.version)).toEqual(fixture.versions);
  expect(result.entries[0].html).toContain('<strong>Important</strong>');
  expect(result.entries[0].html).toContain('<code>fix</code>');
  expect(result.entries[0].html).not.toContain('<script>');
  expect(result.entries[0].html).not.toContain('href="javascript:');
  expect(result.entries[1].html).toContain('Old release.');
  expect(() => parseReleaseNotes(fixture, '0.1.0')).toThrow();
  expect(() => parseReleaseNotes({ ...fixture, sha256: '0'.repeat(64) }, '12.34.56')).toThrow();
  expect(() => parseReleaseNotes({ ...fixture, versions: ['12.34.56'] }, '12.34.56')).toThrow();
});
