import { defineConfig } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const port = Number(process.env.CODEY_E2E_PORT ?? 4729);
const baseURL = `http://127.0.0.1:${port}`;
// A worker reloads this config; inherit the same artifact directory as the runner.
const outputDir = process.env.CODEY_E2E_ARTIFACTS ||= mkdtempSync(join(tmpdir(), 'codey-e2e-'));

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: 4,
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  outputDir,
  use: {
    browserName: 'chromium',
    baseURL,
    viewport: { width: 1440, height: 900 },
    colorScheme: 'light',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    // Build here too so `pnpm test:e2e` is safe to run on its own.
    command: `pnpm build && pnpm preview --host 127.0.0.1 --port ${port} --ignore-lock`,
    url: baseURL,
    timeout: 60_000,
    reuseExistingServer: false,
  },
});
