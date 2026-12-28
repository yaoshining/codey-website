import { expect, test, type Page } from '@playwright/test';
import { expectTheme, release, viewports } from './site-fixture';

test('960px 工作流单列且可以完整阅读 Diff 首行', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 900 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready.then(() => null));
  const diff = page.locator('.home-diff');
  await expect(diff).toHaveCSS('position', 'relative');
  await expect(diff.locator('.home-diff__body')).toHaveCSS('overflow-x', 'auto');
  const firstLine = diff.locator('.home-diff__row code').first();
  await expect(firstLine).toHaveText('async function submit(order) {');
  expect(await firstLine.evaluate((code) => {
    const range = new Range();
    range.selectNodeContents(code);
    const body = code.closest('.home-diff__body')!;
    return range.getBoundingClientRect().right <= body.getBoundingClientRect().right;
  })).toBe(true);
});

test('390px 像素键台在共同容器上渐隐，非当前主题不可见', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const deck = page.locator('.pixel-deck');
  await expect(deck).toHaveCSS('background-color', 'rgb(8, 18, 28)');
  await expect(deck.locator('.pixel-deck__keyboard')).toHaveCSS('mask-image', /12px/);
  await expect(deck.locator('.pixel-deck__scene--night')).toHaveCSS('mask-image', 'none');
  await expect(deck.locator('.pixel-deck__scene--night')).toBeVisible();
  await expect(deck.locator('.pixel-deck__scene--day')).toBeHidden();
  await page.getByRole('switch', { name: '深色主题' }).click();
  await expect(deck.locator('.pixel-deck__scene--night')).toBeHidden();
  await expect(deck.locator('.pixel-deck__scene--day')).toBeVisible();
  await expect(page.locator('.home-start__command')).toHaveCSS('white-space', 'nowrap');
});

const examples = [
  { key: 'plan', command: '/plan', output: ['1.重试时复用同一个幂等键。', '2.模拟超时，确认只生成一笔订单。'], status: 'Plan · read-only' },
  { key: 'review', command: '/review', output: ['P1orders.ts:42', '↳重试时生成了新键，可能重复下单。'], status: 'Review · read-only' },
  { key: 'model', command: '/model', output: ['›LiteLLM/coding-assistant', 'LiteLLM/code-reviewer'], status: '选择当前会话的模型' },
  { key: 'tree', command: '/worktree', output: ['›对话已复制到新工作树。', '↳未提交的改动留在原目录。'], status: 'Worktrees' },
] as const;

type Example = (typeof examples)[number];
const keyboard = (page: Page) => page.getByRole('group', { name: '像素键台' });
const keyFor = (page: Page, command: string) => keyboard(page).getByRole('button', { name: `${command} 预览`, exact: false });
const switchFor = (page: Page) => page.getByRole('switch', { name: '深色主题' });

async function expectExample(page: Page, example: Example) {
  const keys = keyboard(page);
  await expect(keys.locator('[data-deck-key][aria-pressed="true"]')).toHaveCount(1);
  for (const { command } of examples) await expect(keyFor(page, command)).toHaveAttribute('aria-pressed', String(command === example.command));
  const region = page.getByRole('region', { name: '终端示例' });
  await expect(region.locator('[aria-live="polite"]')).toHaveAttribute('aria-atomic', 'true');
  const sample = region.locator('.deck-terminal__sample:visible');
  await expect(sample).toHaveCount(1);
  await expect(sample.locator('.deck-terminal__prompt code')).toHaveText(`> ${example.command}`);
  await expect(sample.locator('.deck-terminal__line')).toHaveText([...example.output]);
  await expect(sample.locator('.deck-terminal__status')).toHaveText(example.status);
  // Both scenes keep the same patch geometry; only the active theme's scene is visible.
  const patches = page.locator('.pixel-deck__patch');
  await expect(patches).toHaveCount(8);
  for (const patch of await patches.all()) {
    await expect(patch).toHaveCSS('opacity', (await patch.getAttribute('data-patch')) === example.key ? '1' : '0');
  }
}

for (const [device, viewport] of Object.entries(viewports)) {
  test.describe(`${device} 首页键台`, () => {
    test.use({ viewport });
    for (const colorScheme of ['light', 'dark'] as const) {
      test.describe(colorScheme, () => {
        test.use({ colorScheme });
        test(`首次系统${colorScheme === 'dark' ? '夜' : '日'}间默认命令`, async ({ page }) => {
          await page.goto('/');
          await expectTheme(page, colorScheme);
          expect(await page.evaluate(() => localStorage.getItem('codey.theme'))).toBeNull();
          await expectExample(page, colorScheme === 'dark' ? examples[1] : examples[0]);
        });
      });
    }

    test('四个命令键均支持点击、Space 和 Enter', async ({ page }) => {
      await page.goto('/');
      // Each pass begins on tree, so every action must actually update the terminal.
      await keyFor(page, '/worktree').click();
      for (const action of ['click', 'Space', 'Enter']) {
        for (const example of examples) {
          const key = keyFor(page, example.command);
          if (action === 'click') await key.click();
          else {
            await key.press(action);
            await expect(key).toBeFocused();
          }
          await expectExample(page, example);
        }
      }
    });

    test('LCD 字标切换不跳高，两处橙键各切换一次并保留字标与命令', async ({ page }) => {
      await page.goto('/');
      const lcd = keyboard(page).getByRole('button', { name: '像素字标' });
      const wordmark = page.getByRole('heading', { level: 1, name: 'Codey' });
      const pixel = wordmark.locator('.pixel-deck__pixel-wordmark');
      const bold = wordmark.locator('.pixel-deck__bold-wordmark');
      const height = (await wordmark.boundingBox())!.height;
      const command = examples[2];
      await keyFor(page, command.command).click();
      await expect(lcd).toHaveAttribute('aria-pressed', 'true');
      await expect(pixel).toBeVisible();
      await expect(bold).toBeHidden();
      await lcd.click();
      await expect(lcd).toHaveAttribute('aria-pressed', 'false');
      await expect(bold).toBeVisible();
      await expect(pixel).toBeHidden();
      expect((await wordmark.boundingBox())!.height).toBe(height);
      await expectTheme(page, 'light');
      await expectExample(page, command);
      const orange = keyboard(page).getByRole('button', { name: '橙色键切换昼夜' });
      const hint = page.locator('.pixel-deck__hint').getByRole('button', { name: '橙色键切换昼夜' });
      for (const [button, theme] of [[orange, 'dark'], [hint, 'light']] as const) {
        await button.click();
        await expectTheme(page, theme, true);
        await expect(lcd).toHaveAttribute('aria-pressed', 'false');
        await expect(bold).toBeVisible();
        await expectExample(page, command);
      }
      await lcd.click();
      await expect(lcd).toHaveAttribute('aria-pressed', 'true');
      await expect(pixel).toBeVisible();
      await expect(bold).toBeHidden();
      expect((await wordmark.boundingBox())!.height).toBe(height);
    });
  });
}

test('顶栏主题开关刷新、站内跳转均持久化并优先于系统', async ({ page }) => {
  await page.goto('/');
  await expectTheme(page, 'light');
  await switchFor(page).click();
  await expectTheme(page, 'dark', true);
  await page.reload();
  await expectTheme(page, 'dark', true);
  await page.getByRole('main').getByRole('link', { name: `安装 Codey ${release.version}`, exact: true }).first().click();
  await expect(page).toHaveURL(/\/install\/$/);
  await expectTheme(page, 'dark', true);
  await page.getByRole('banner').getByRole('link', { name: '使用手册', exact: true }).click();
  await page.getByRole('link', { name: /^命令与会话 启动、退出/ }).click();
  await expect(page).toHaveURL(/\/docs\/cli\/$/);
  await expectTheme(page, 'dark', true);
  await switchFor(page).press('Space');
  await expectTheme(page, 'light', true);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  await expectTheme(page, 'light', true);
});
