import { expect, test } from '@playwright/test';
import { expectImages, expectTheme, notFound, routes, viewports, watchHealth } from './site-fixture';

for (const [device, viewport] of Object.entries(viewports)) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`${device} ${colorScheme} 路由健康`, () => {
      test.use({ viewport, colorScheme });
      for (const { path, heading, title } of routes) {
        test(path, async ({ page, baseURL }) => {
          const problems = watchHealth(page, baseURL!);
          expect((await page.goto(path))?.status()).toBe(200);
          await expect(page).toHaveURL(new URL(path, baseURL).href);
          await expect(page).toHaveTitle(title);
          await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
          await expect(page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
          await expectTheme(page, colorScheme);
          await expectImages(page);
          expect(problems).toEqual([]);
        });
      }
    });
  }
}

for (const path of ['/not-a-page/deep/nested', '/not-a-page/deep/nested/']) {
  test(`真实 HTTP 404 与品牌错误页 ${path}`, async ({ page, baseURL, request }) => {
    const problems = watchHealth(page, baseURL!, path);
    expect((await page.goto(path))?.status()).toBe(404);
    await expect(page).toHaveURL(new URL(path, baseURL).href);
    await expect(page).toHaveTitle(notFound.title);
    await expect(page.getByRole('heading', { name: notFound.heading, level: 1, exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: '返回首页' })).toHaveAttribute('href', '/');
    await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(245, 245, 240)');
    await expect(page.locator('main .pixel-lcd img:visible')).toHaveCount(1);
    await expect(page.locator('main .pixel-lcd img:visible')).toHaveAttribute('src', '/assets/lcd-day.png');
    await expectImages(page);
    const icon = page.locator('link[rel="icon"]');
    await expect(icon).toHaveAttribute('href', '/assets/codey-mark.svg');
    const iconResponse = await request.get(await icon.evaluate((link: HTMLLinkElement) => link.href));
    expect(iconResponse.status()).toBe(200);
    expect(iconResponse.headers()['content-type']).toContain('image/svg+xml');
    expect(problems).toEqual([]);
  });
}

for (const width of [1920, 1440, 998, 997, 768, 681, 680, 390, 350, 320]) {
  for (const path of ['/', '/install/', '/start/', '/docs/', '/docs/cli/', '/releases/', '/404/']) {
    test(`${width}px 无整页横向溢出 ${path}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready.then(() => null));
      const { client, scroll } = await page.evaluate(() => ({
        client: document.documentElement.clientWidth,
        scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      }));
      expect(scroll, `${path} @ ${width}px: scroll=${scroll}, client=${client}`).toBeLessThanOrEqual(client);
    });
  }
}

for (const path of ['/', '/docs/cli/']) {
  test(`390px 顶栏图标/文字不重叠 ${path}`, async ({ page }) => {
    await page.setViewportSize(viewports.mobile);
    await page.goto(path);
    const header = page.getByRole('banner');
    const controls = [
      header.getByRole('link', { name: 'Codey 首页' }),
      header.getByRole('link', { name: '使用手册', exact: true }),
      header.getByRole('link', { name: '更新日志', exact: true }),
      header.getByRole('link', { name: '赞助项目' }),
      header.getByRole('link', { name: /GitHub/ }),
      header.getByRole('switch', { name: '深色主题' }),
    ];
    for (const control of controls) await expect(control).toBeVisible();
    for (const label of ['赞助项目', 'GitHub']) await expect(header.getByText(label, { exact: true })).toBeHidden();
    await expect(header.locator('summary[aria-label="菜单"]')).toBeHidden();
    await page.evaluate(() => document.fonts.ready.then(() => null));
    const boxes = await Promise.all(controls.map((control) => control.boundingBox()));
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i]!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
      if (i > 0) expect(box.x, `顶栏控件 ${i} 与左边控件重叠`).toBeGreaterThanOrEqual(boxes[i - 1]!.x + boxes[i - 1]!.width);
    }
  });
}

test('320px 菜单可打开，Esc 与点外部关闭', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/docs/cli/');
  const header = page.getByRole('banner');
  const trigger = header.locator('summary[aria-label="菜单"]');
  const menu = header.getByRole('navigation', { name: '主导航' });
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(menu).toBeHidden();
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(menu.getByRole('link')).toHaveText(['使用手册', '更新日志', '安装 Codey', '快速上手']);
  await menu.getByRole('link', { name: '使用手册' }).focus();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
  await trigger.press('Enter');
  await expect(menu).toBeVisible();
  // A fixed lower viewport point lies well below the open navigation panel.
  await page.mouse.click(160, 650);
  await expect(menu).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.click();
  await menu.getByRole('link', { name: '安装 Codey' }).click();
  await expect(page).toHaveURL(/\/install\/$/);
  await expect(menu).toBeHidden();
});
