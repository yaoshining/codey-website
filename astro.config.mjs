import { defineConfig } from 'astro/config';

const site = process.env.SITE_URL?.trim() || undefined;
const prefix = (process.env.BASE_PATH ?? '').trim().replace(/^\/+|\/+$/g, '');

export default defineConfig({
  output: 'static',
  build: { format: 'directory' },
  trailingSlash: 'ignore',
  site,
  base: prefix ? `/${prefix}` : '/',
});
