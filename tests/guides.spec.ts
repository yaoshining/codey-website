import { expect, test, type Page } from '@playwright/test';
import { expectTheme, manual, release } from './site-fixture';

const unixCommand = `curl -fL --retry 3 https://github.com/yaoshining/codey/releases/download/${release.tag}/install-release.sh -o install-codey.sh && bash install-codey.sh ${release.version}`;
const windowsCommand = `Invoke-WebRequest https://github.com/yaoshining/codey/releases/download/${release.tag}/Install-Codey.ps1 -OutFile Install-Codey.ps1\n.\\Install-Codey.ps1 ${release.version}`;
const platforms = [['macOS / Linux', unixCommand], ['Windows x64', windowsCommand]] as const;

test('安装页签鼠标/方向键导航、面板 hidden 与换肤保留选择', async ({ page }) => {
  await page.goto('/install/');
  const tabs = page.getByRole('tablist', { name: '选择操作系统' });
  const unix = tabs.getByRole('tab', { name: 'macOS / Linux' });
  const windows = tabs.getByRole('tab', { name: 'Windows x64' });
  const unixPanel = page.locator('#install-unix');
  const windowsPanel = page.locator('#install-windows');
  const verify = async (isWindows: boolean) => {
    const [active, inactive, currentPanel, hiddenPanel] = isWindows
      ? [windows, unix, windowsPanel, unixPanel] : [unix, windows, unixPanel, windowsPanel];
    await expect(active).toHaveAttribute('aria-selected', 'true');
    await expect(inactive).toHaveAttribute('aria-selected', 'false');
    await expect(inactive).toHaveAttribute('tabindex', '-1');
    await expect(currentPanel).toBeVisible();
    await expect(currentPanel).not.toHaveAttribute('hidden');
    await expect(hiddenPanel).toBeHidden();
    await expect(hiddenPanel).toHaveAttribute('hidden');
    await expect(page.getByRole('tabpanel')).toHaveCount(1);
  };
  await verify(false);
  await windows.click();
  await verify(true);
  await page.getByRole('switch', { name: '深色主题' }).click();
  await expectTheme(page, 'dark', true);
  await verify(true);
  await windows.press('ArrowLeft');
  await expect(unix).toBeFocused();
  await verify(false);
  await unix.press('ArrowRight');
  await expect(windows).toBeFocused();
  await verify(true);
});

test('安装说明和 Windows 帮助在桌面及手机不留下孤字', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/install/');
    for (const [platform] of platforms) {
      await page.getByRole('tab', { name: platform }).click();
      await page.evaluate(() => document.fonts.ready.then(() => null));
      const paragraphs = page.locator('.guide__lede, .install-panel:visible > p, .guide__section--ruled > p');
      const lastLineWidths = await paragraphs.evaluateAll((elements) => elements.map((element) => {
        const range = new Range();
        range.selectNodeContents(element);
        return range.getClientRects()[range.getClientRects().length - 1].width;
      }));
      for (const width of lastLineWidths) expect(width).toBeGreaterThan(45);
    }
  }
});

test('获得授权时复制 macOS/Linux 一整行和 Windows 两整行原文', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/install/');
  for (const [platform, command] of platforms) {
    await page.getByRole('tab', { name: platform }).click();
    const panel = page.getByRole('tabpanel', { name: platform });
    expect(await panel.locator('pre code').textContent()).toBe(command);
    await panel.getByRole('button', { name: '复制', exact: true }).click();
    await expect(panel.locator('[aria-live="polite"]')).toHaveText('已复制');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(command);
  }
});

test('Clipboard API 不可用时选中准确原文并提示手动复制', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.goto('/install/');
  for (const [platform, command] of platforms) {
    await page.getByRole('tab', { name: platform }).click();
    const panel = page.getByRole('tabpanel', { name: platform });
    await panel.getByRole('button', { name: '复制', exact: true }).click();
    await expect(panel.locator('[aria-live="polite"]')).toHaveText('已选中代码，请手动复制。');
    await expect(panel.locator('[data-copy-code]')).not.toHaveAttribute('data-copied');
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(command);
  }
});

for (const [path, label, code] of [
  ['/start/', 'Codey', '/login\n/model'],
  ['/docs/plan/', '下一条消息', '按方案复用同一个订单 ID，并补一条超时重试测试。'],
  ['/docs/review/', '示例 · orders.ts', 'P1  orders.ts:42\n重试时生成了新键，可能重复下单。'],
] as const) {
  test(`${path} ${label} 示例不提供复制按钮`, async ({ page }) => {
    await page.goto(path);
    const scope = path === '/start/' ? page.locator('main section').filter({ has: page.getByRole('heading', { name: '登录并选择模型', exact: true }) }) : page.getByRole('main');
    const block = scope.locator('[data-code-block]').filter({ has: page.getByText(label, { exact: true }) });
    await expect(block).toHaveCount(1);
    expect(await block.locator('pre code').textContent()).toBe(code);
    await expect(block.locator('button')).toHaveCount(0);
  });
}

test('快速上手第 04 步只保留执行命令代码块', async ({ page }) => {
  await page.goto('/start/');
  const step = page.locator('main section').filter({ has: page.getByRole('heading', { name: '确认后再开始' }) });
  await expect(step.locator('[data-code-block]')).toHaveCount(1);
  await expect(step.locator('pre code')).toHaveText('/plan execute');
  await expect(step.locator('p').filter({ hasText: '另发一句明确的请求' })).toContainText('按刚才的方案运行第一项测试，报告结果');
  await expect(step.locator('strong')).toHaveText('不会自动执行');
});

test('CLI 目录正确高亮最后一节：点击、深链和滚到底', async ({ page }) => {
  const toc = page.getByRole('navigation', { name: '本页内容', exact: true });
  const last = toc.locator('a[href="#missing-sessions"]');
  const checkActive = async () => {
    await expect(last).toHaveAttribute('aria-current', 'location');
    await expect(toc.locator('[aria-current="location"]')).toHaveCount(1);
    expect(await last.evaluate((link) => getComputedStyle(link, '::before').backgroundColor))
      .toBe(await last.evaluate((link) => getComputedStyle(link).color));
  };

  await page.goto('/docs/cli/');
  await last.click();
  await expect(page).toHaveURL(/#missing-sessions$/);
  await checkActive();
  await page.goto('/docs/cli/#missing-sessions');
  await page.reload();
  await expect(page.locator('#missing-sessions')).toBeInViewport();
  await checkActive();
  await page.goto('/docs/cli/');
  await expect(toc.getByRole('link').first()).toHaveAttribute('aria-current', 'location');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await checkActive();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(toc.getByRole('link').first()).toHaveAttribute('aria-current', 'location');
});

for (const height of [1080, 1200]) {
  test(`CLI 目录在 1440×${height} 自然滚到底时不再高亮历史锚点`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height });
    await page.goto('/docs/cli/');
    const toc = page.getByRole('navigation', { name: '本页内容', exact: true });
    const resume = toc.locator('a[href="#resume"]');
    const last = toc.locator('a[href="#missing-sessions"]');

    await resume.click();
    await expect(page).toHaveURL(/#resume$/);
    await expect(resume).toHaveAttribute('aria-current', 'location');

    await page.keyboard.press('Home');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(toc.getByRole('link').first()).toHaveAttribute('aria-current', 'location');

    await page.keyboard.press('End');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight - window.scrollY)).toBeLessThanOrEqual(1);
    await expect(page).toHaveURL(/#resume$/);
    await expect(last).toHaveAttribute('aria-current', 'location');
    await expect(resume).not.toHaveAttribute('aria-current');

    await resume.click();
    await expect(resume).toHaveAttribute('aria-current', 'location');
    await expect(last).not.toHaveAttribute('aria-current');
  });
}

test('手册折叠导航仅在中屏显示，手机正文和总览使用对应间距', async ({ page }) => {
  await page.goto('/docs/cli/');
  const compact = page.locator('.docs-compact-nav');
  await expect(compact).toBeHidden();
  for (const width of [1239, 998, 681]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(compact).toBeVisible();
  }
  for (const width of [680, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(compact).toBeHidden();
  }
  await expect(page.locator('.docs-article')).toHaveCSS('margin-top', '36px');
  await expect(page.locator('.docs-article .ref-table__row').first()).toHaveCSS('padding-bottom', '14px');
  await expect(page.locator('.docs-layout--article')).toHaveCSS('padding-bottom', '68px');
  await page.goto('/docs/');
  await expect(page.locator('.docs-layout--index')).toHaveCSS('padding-bottom', '72px');
  await expect(page.locator('.docs-index__summary').first()).toHaveCSS('text-wrap-style', 'balance');
});

async function expectPager(page: Page, prev: string, next: string) {
  const pagination = page.getByRole('navigation', { name: '相邻页面' });
  await expect(pagination.getByRole('link', { name: /^上一页/ })).toHaveAttribute('href', prev);
  await expect(pagination.getByRole('link', { name: /^下一页/ })).toHaveAttribute('href', next);
}

for (const [path, prev, next] of [['/install/', '/', '/start/'], ['/start/', '/install/', '/docs/']]) {
  test(`${path} 相邻页面`, async ({ page }) => {
    await page.goto(path);
    await expectPager(page, prev, next);
  });
}

for (const [index, [slug, , source, sections]] of manual.entries()) {
  test(`/docs/${slug}/ 四个章节锚点、版本来源和翻页`, async ({ page }) => {
    const path = `/docs/${slug}/`;
    await page.goto(path);
    const anchors = page.locator('main article h2');
    await expect(anchors).toHaveText([...sections]);
    const ids = await anchors.evaluateAll((headings) => headings.map((heading) => heading.id));
    expect(ids.every((id) => /^[a-z0-9-]+$/.test(id))).toBe(true);
    expect(new Set(ids).size).toBe(4);
    const toc = page.getByRole('navigation', { name: '本页内容', exact: true });
    const links = toc.getByRole('link');
    await expect(links).toHaveText([...sections]);
    for (const [i, id] of ids.entries()) {
      await expect(page.locator(`[id="${id}"]`)).toHaveCount(1);
      await expect(links.nth(i)).toHaveAttribute('href', `#${id}`);
      await links.nth(i).click();
      await expect.poll(() => new URL(page.url()).hash).toBe(`#${id}`);
      await expect(anchors.nth(i)).toBeInViewport();
      await expect(links.nth(i)).toHaveAttribute('aria-current', 'location');
    }
    const sourceLink = page.getByRole('link', { name: /^在 GitHub 阅读/ });
    await expect(sourceLink).toHaveAttribute('href', `https://github.com/yaoshining/codey/blob/codey-v0.1.0/docs/wiki/${source}`);
    const prev = manual[index - 1];
    const next = manual[index + 1];
    await expectPager(page, prev ? `/docs/${prev[0]}/` : '/docs/', next ? `/docs/${next[0]}/` : '/releases/');
  });
}

test('正式版本清单、像素版本、安装说明与发布链接保持一致', async ({ page, request }) => {
  const response = await request.get('/version.json');
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual(release);
  for (const path of ['/install/', '/releases/']) {
    await page.goto(path);
    await expect(page.locator('main [data-codey-version]')).toHaveAttribute('data-codey-version', release.version);
    await expect(page.getByRole('main')).toContainText(release.version);
    await expect(page.getByRole('main')).toContainText(release.piVersion);
    await expect(page.locator(`main a[href="https://github.com/yaoshining/codey/releases/tag/${release.tag}"]`).first()).toBeVisible();
  }
});
