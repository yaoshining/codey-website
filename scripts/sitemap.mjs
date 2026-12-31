import { readdir, readFile, writeFile, rm } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

export const productionOrigin = 'https://codey.softeehub.com';

/** @param {NodeJS.ProcessEnv} env */
export function productionSite(env) {
  const prefix = env.BASE_PATH?.trim().replace(/^\/+|\/+$/g, '');
  if (prefix || env.EDGEONE_PREVIEW_ASSET_PREFIX || !env.SITE_URL?.trim()) return undefined;
  const parsed = new URL(env.SITE_URL.trim());
  if (parsed.href !== `${productionOrigin}/`) throw new Error(`SITE_URL must be ${productionOrigin} for a public build.`);
  return productionOrigin;
}

/** @param {string} dir @returns {AsyncGenerator<string>} */
async function* pages(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* pages(path);
    else if (entry.name === 'index.html') yield path;
  }
}

/** @param {string} value */
const escapeXml = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');

/** Generate from real emitted indexable canonical pages, not a duplicated route list.
 * @param {string} dist @param {string | undefined} site */
export async function writeSitemap(dist, site) {
  const target = join(dist, 'sitemap.xml');
  if (!site) { await rm(target, { force: true }); return []; }
  const urls = new Set();
  for await (const file of pages(dist)) {
    const [head = ''] = (await readFile(file, 'utf8')).split(/<\/head>/i, 1);
    if (/<meta\b[^>]*name=["'](?:robots|googlebot)["'][^>]*content=["'][^"']*\bnoindex\b/i.test(head)) continue;
    const canonical = [...head.matchAll(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/gi)];
    const path = relative(dist, file).split(sep).map(encodeURIComponent).join('/').replace(/index\.html$/, '');
    const expected = new URL(path, `${site}/`).href;
    if (canonical.length !== 1 || canonical[0]?.[1] !== expected) throw new Error(`Missing or unexpected canonical URL for ${path}`);
    urls.add(expected);
  }
  if (!urls.has(`${site}/`)) throw new Error('Missing public home page.');
  const sorted = [...urls].sort();
  await writeFile(target, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sorted.map(url => `  <url><loc>${escapeXml(url)}</loc></url>`).join('\n')}\n</urlset>\n`);
  return sorted;
}
