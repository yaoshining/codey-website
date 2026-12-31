import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { productionSite, writeSitemap } from './scripts/sitemap.mjs';

const site = productionSite(process.env);
const prefix = (process.env.BASE_PATH ?? '').trim().replace(/^\/+|\/+$/g, '');

export default defineConfig({
  output: 'static',
  build: { format: 'directory' },
  trailingSlash: 'ignore',
  site,
  integrations: [{ name: 'public-sitemap', hooks: { 'astro:build:done': async ({ dir }) => { await writeSitemap(fileURLToPath(dir), site); } } }],
  base: prefix ? `/${prefix}` : '/',
});
