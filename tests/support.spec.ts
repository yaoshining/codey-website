import { readFile } from 'node:fs/promises';
import { chromium, expect, test } from '@playwright/test';
import { expectImages, headerHeart, supportDialog, viewports } from './site-fixture';

for (const [device, viewport] of Object.entries(viewports)) {
  test.describe(`${device} 赞赏弹窗`, () => {
    test.use({ viewport });
    for (const closeVia of ['Esc', '遮罩', '关闭按钮'] as const) {
      test(`由${closeVia}关闭并恢复原触发项焦点`, async ({ page }) => {
        await page.goto('/');
        const opener = closeVia === 'Esc' ? headerHeart(page) : closeVia === '遮罩'
          ? page.getByRole('contentinfo').getByRole('link', { name: '赞助项目' })
          : page.getByRole('button', { name: '微信赞赏', exact: true });
        await expect(opener).toHaveAttribute('aria-haspopup', 'dialog');
        await expect(opener).toHaveAttribute('aria-controls', 'support-dialog');
        await expect(page.locator('dialog')).toHaveCount(1);
        await opener.click();
        const dialog = supportDialog(page);
        const close = dialog.getByRole('button', { name: '关闭赞赏弹窗' });
        const star = dialog.getByRole('link', { name: '在 GitHub 上点个 Star' });
        const qr = dialog.getByAltText('Codey 微信赞赏二维码');
        await expect(dialog).toBeVisible();
        await expect(close).toBeFocused();
        await expect(qr).toHaveAttribute('src', '/support/wechat.png');
        await expectImages(dialog);
        expect(await qr.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([512, 512]);
        const box = (await qr.boundingBox())!;
        expect(Math.abs(box.width - box.height)).toBeLessThan(1);
        await expect(dialog.getByRole('link', { name: '保存原图' })).toHaveAttribute('href', '/support/wechat.png');
        await expect(dialog.getByRole('link', { name: '保存原图' })).toHaveAttribute('download', 'Codey-WeChat.png');
        await expect(dialog.getByRole('link', { name: '爱发电' })).toHaveAttribute('href', 'https://ifdian.net/a/yaoshining');
        await expect(dialog.getByRole('link', { name: 'Ko-fi' })).toHaveAttribute('href', 'https://ko-fi.com/yaoshining');
        await expect(star).toHaveAttribute('href', 'https://github.com/yaoshining/codey');
        // Keyboard focus wraps inside the dialog, including from the first control.
        await close.press('Shift+Tab');
        await expect(star).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(close).toBeFocused();
        await dialog.getByText('谢谢你支持这个开源项目。').click();
        await expect(dialog).toBeVisible();
        if (closeVia === 'Esc') await page.keyboard.press('Escape');
        else if (closeVia === '关闭按钮') await close.click();
        else {
          const panel = (await dialog.boundingBox())!;
          expect(panel.x).toBeGreaterThan(8);
          await page.mouse.click(8, 8);
        }
        await expect(dialog).toBeHidden();
        await expect(opener).toBeFocused();
      });
    }
  });
}

test('1440px 首页铺满，桌面弹窗居中且锁滚动不移位', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready.then(() => null));
  const deck = (await page.locator('.pixel-deck').boundingBox())!;
  const terminal = (await page.locator('.deck-terminal').boundingBox())!;
  const diff = (await page.locator('.home-diff').boundingBox())!;
  expect([deck.x, deck.width, deck.height]).toEqual([0, 1440, 900]);
  expect(terminal.width).toBeCloseTo(514, 0);
  expect(terminal.height).toBeCloseTo(214, 0);
  expect(diff.width).toBeCloseTo(602, 0);
  const root = page.locator('html');
  await expect(root).toHaveCSS('scrollbar-gutter', 'auto');
  await headerHeart(page).click();
  await expect(root).toHaveCSS('overflow-y', 'hidden');
  await expect(root).toHaveCSS('padding-right', '0px');
  expect((await supportDialog(page).boundingBox())!.x).toBe(410);
  expect(await page.locator('.pixel-deck').boundingBox()).toEqual(deck);
  await page.mouse.click(1439, 450);
  await expect(supportDialog(page)).toBeHidden();
  await expect(root).toHaveCSS('overflow-y', 'visible');
  expect(await page.locator('.pixel-deck').boundingBox()).toEqual(deck);
  await page.goto('/docs/cli/');
  expect((await page.locator('.docs-article').boundingBox())!.width).toBe(700);
});

test('按实际滚动条宽度补偿，关窗恢复原有内边距', async ({ baseURL }) => {
  const browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  try {
    const page = await browser.newPage({ baseURL, viewport: viewports.desktop, reducedMotion: 'reduce' });
    await page.goto('/');
    await page.addStyleTag({ content: 'html::-webkit-scrollbar { width: 15px; }' });
    const root = page.locator('html');
    const deck = page.locator('.pixel-deck');
    await root.evaluate((element) => element.style.setProperty('padding-right', '7px', 'important'));
    const gap = await root.evaluate((element) => window.innerWidth - element.clientWidth);
    expect(gap).toBe(15);
    const before = await deck.boundingBox();
    await headerHeart(page).click();
    await expect(root).toHaveCSS('padding-right', '22px');
    expect(await deck.boundingBox()).toEqual(before);
    await page.keyboard.press('Escape');
    await expect(root).toHaveCSS('padding-right', '7px');
    expect(await root.evaluate((element) => element.style.getPropertyPriority('padding-right'))).toBe('important');
    expect(await deck.boundingBox()).toEqual(before);
  } finally {
    await browser.close();
  }
});

test('手机短视口内可滚动赞赏弹窗并下载同一份 512 PNG 原图', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 460 });
  await page.goto('/');
  const opener = headerHeart(page);
  await opener.click();
  const dialog = supportDialog(page);
  await expect(dialog).toBeVisible();
  const dimensions = await dialog.evaluate((element) => ({ client: element.clientHeight, scroll: element.scrollHeight }));
  expect(dimensions.client).toBeLessThan(460);
  expect(dimensions.scroll).toBeGreaterThan(dimensions.client);
  const star = dialog.getByRole('link', { name: '在 GitHub 上点个 Star' });
  await star.scrollIntoViewIfNeeded();
  await expect(star).toBeInViewport();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('link', { name: '保存原图' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('Codey-WeChat.png');
  const response = await request.get('/support/wechat.png');
  expect(response.status()).toBe(200);
  const source = await response.body();
  expect(source.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  expect([source.readUInt32BE(16), source.readUInt32BE(20)]).toEqual([512, 512]);
  expect((await readFile(await download.path())).equals(source)).toBe(true);
  await dialog.getByRole('button', { name: '关闭赞赏弹窗' }).click();
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});
