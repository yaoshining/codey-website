import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { productionOrigin, productionSite, writeSitemap } from './sitemap.mjs';

test('production site is opt-in, preview prefixes win', () => {
  assert.equal(productionSite({}), undefined);
  assert.equal(productionSite({ SITE_URL: productionOrigin }), productionOrigin);
  assert.equal(productionSite({ SITE_URL: productionOrigin, BASE_PATH: '/preview/' }), undefined);
  assert.equal(productionSite({ SITE_URL: productionOrigin, EDGEONE_PREVIEW_ASSET_PREFIX: '/preview/' }), undefined);
  assert.throws(() => productionSite({ SITE_URL: 'https://preview.example' }));
});

test('only emitted public canonical pages enter sitemap', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'codey-sitemap-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const page = async (path, url, noindex = false) => {
    const root = join(dir, path);
    await mkdir(root, { recursive: true });
    await writeFile(join(root, 'index.html'), `<head>${url ? `<link rel="canonical" href="${url}">` : ''}${noindex ? '<meta name="robots" content="noindex, nofollow">' : ''}</head>`);
  };
  await page('', `${productionOrigin}/`);
  await page('docs', `${productionOrigin}/docs/`);
  await page('preview', undefined, true);
  await writeFile(join(dir, '404.html'), '<meta name="robots" content="noindex">');
  assert.deepEqual(await writeSitemap(dir, productionOrigin), [`${productionOrigin}/`, `${productionOrigin}/docs/`]);
  const xml = await readFile(join(dir, 'sitemap.xml'), 'utf8');
  assert.doesNotMatch(xml, /preview|404/);
  await page('bad', 'https://wrong.example/');
  await assert.rejects(writeSitemap(dir, productionOrigin), /unexpected canonical/);
  await writeSitemap(dir, undefined);
  await assert.rejects(readFile(join(dir, 'sitemap.xml')));
});
