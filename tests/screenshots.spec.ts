import { mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { expectImages, expectTheme, headerHeart, supportDialog, viewports } from './site-fixture';

const output = process.env.CODEY_E2E_SCREENSHOTS || join(tmpdir(), 'codey-ui-review');
const baseShots = [
  ['home', '/'], ['install', '/install/'], ['docs', '/docs/'], ['docs-cli', '/docs/cli/'],
  ['releases', '/releases/'], ['404', '/404/'], ['modal', '/'],
] as const;

for (const [device, viewport] of Object.entries(viewports)) {
  const desktop = device === 'desktop';
  for (const colorScheme of ['light', 'dark'] as const) {
    const light = colorScheme === 'light';
    const code = `${desktop ? 'd' : 'm'}${light ? 'l' : 'n'}`;
    const shots = light
      ? [...baseShots, ...(desktop ? [['start', '/start/']] : [])]
      : baseShots.filter(([name]) => name === 'home' || name === 'modal' || (desktop && name === 'docs-cli'));
    test.describe(`审查截图 ${code}`, () => {
      test.use({ viewport, colorScheme, deviceScaleFactor: 1 });
      for (const [name, path] of shots) {
        const filename = `${name}-${code}.png`;
        test(filename, async ({ page }) => {
          expect((await page.goto(path))?.status()).toBe(200);
          await expectTheme(page, colorScheme);
          await expectImages(page);
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
          if (name === 'modal') {
            await headerHeart(page).click();
            const dialog = supportDialog(page);
            await expect(dialog).toBeVisible();
            await expectImages(dialog);
          }
          await page.evaluate(() => document.fonts.ready.then(() => null));
          await mkdir(output, { recursive: true });
          await page.screenshot({ path: join(output, filename), fullPage: true, animations: 'disabled' });
        });
      }
    });
  }
}
