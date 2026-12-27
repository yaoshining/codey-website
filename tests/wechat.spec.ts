import { expect, test, type Page, type Request } from '@playwright/test';
import { notFound, routes } from './site-fixture';

const site = process.env.SITE_URL?.trim().replace(/\/+$/, '') || '';
const preview = 'https://preview.example';
const signer = process.env.PUBLIC_WECHAT_SIGN_URL?.trim() || 'https://wx-api.softeehub.com/v1/jssdk/signature';
const primary = 'https://res.wx.qq.com/open/js/jweixin-1.6.0.js';
const fallback = 'https://res2.wx.qq.com/open/js/jweixin-1.6.0.js';
const wechatUA = 'Mozilla/5.0 (iPhone) MicroMessenger/8.0.50';
const signature = { appId: 'wx-test', timestamp: 1800000000, nonceStr: 'b'.repeat(32), signature: 'a'.repeat(40) };
const sdk = `
  window.share = {};
  window.wx = {
    error(fn) { window.share.fail = fn; },
    config(options) {
      window.share.errorRegistered = Boolean(window.share.fail);
      window.share.config = options;
    },
    ready(fn) { window.share.ready = fn; },
    updateAppMessageShareData(card) { window.share.friend = card; },
    updateTimelineShareData(card) { window.share.timeline = card; }
  };
`;

// Serve built assets under the public HTTPS origin while mocking every external request.
async function serve(page: Page, baseURL: string, options: {
  signStatus?: number;
  signBody?: Record<string, unknown>;
  primaryMode?: 'abort' | 'missing-wx';
} = {}) {
  const signed: Request[] = [];
  const scripts: string[] = [];
  const clientChunks: string[] = [];
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.route('**/*', async route => {
    const request = route.request();
    const { origin, pathname } = new URL(request.url());
    if (request.url() === signer) {
      signed.push(request);
      return route.fulfill({
        status: options.signStatus ?? 200,
        headers: { 'Access-Control-Allow-Origin': site },
        json: options.signBody ?? signature,
      });
    }
    if (request.url() === primary || request.url() === fallback) {
      scripts.push(request.url());
      if (request.url() === primary && options.primaryMode === 'abort') return route.abort();
      const body = request.url() === primary && options.primaryMode === 'missing-wx' ? '' : sdk;
      return route.fulfill({ contentType: 'application/javascript', body });
    }
    if ([site, preview, site.replace(/^https:/, 'http:')].includes(origin)) {
      if (/\/_astro\/wechat\.[^/]+\.js$/.test(pathname)) clientChunks.push(pathname);
      return route.fulfill({ response: await page.request.get(baseURL + pathname) });
    }
    return route.abort();
  });
  return { signed, scripts, clientChunks, pageErrors };
}

async function expectExcluded(page: Page) {
  const wechat = await page.locator('body').evaluate(body => body.getAttributeNames().filter(name => name.startsWith('data-wechat-')));
  expect(wechat).toEqual([]);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page.locator('meta[property^="og:image"], meta[property="og:url"], meta[name^="twitter:"], link[rel="canonical"]')).toHaveCount(0);
  expect(await page.content()).not.toContain('MicroMessenger');
}

test('预览服务返回可解码且尺寸正确的分享图', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  for (const [path, width, height] of [
    ['/share-wechat.jpg', 320, 320],
    ['/og-image.jpg', 1200, 630],
  ] as const) {
    const [response, dimensions] = await Promise.all([
      page.waitForResponse(response => response.url() === new URL(path, page.url()).href),
      page.evaluate(async path => {
        const image = new Image();
        image.src = path;
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      }, path),
    ]);
    expect(response.status(), path).toBe(200);
    expect(dimensions, path).toEqual([width, height]);
  }
});

test.describe('无 SITE_URL 的预览构建', () => {
  test.skip(Boolean(site), '仅在预览构建运行');
  test.use({ userAgent: wechatUA });

  test('可索引路径也不输出分享图或加载分享脚本', async ({ page, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const unexpected: string[] = [];
    page.on('request', request => {
      if (request.url() === signer || [primary, fallback].includes(request.url()) || /\/_astro\/wechat\./.test(request.url())) {
        unexpected.push(request.url());
      }
    });
    await page.goto('/');
    await expectExcluded(page);
    await page.waitForLoadState('networkidle');
    expect(unexpected).toEqual([]);
  });
});

test.describe('正式构建的分享元数据', () => {
  test.skip(!site, '设置 SITE_URL=https://codey.softeehub.com 后运行');

  test('所有 14 个可索引页面都有不同的分享文案与规范社交元数据', async ({ page, baseURL }) => {
    const { signed, scripts, clientChunks } = await serve(page, baseURL!);
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    const indexed = routes.filter(route => route.path !== notFound.path);
    for (const { path, title } of indexed) {
      const url = site + path;
      await page.goto(url);
      await expect(page).toHaveTitle(title);
      const ogTitle = await page.locator('meta[property="og:title"]').getAttribute('content');
      const ogDescription = await page.locator('meta[property="og:description"]').getAttribute('content');
      expect(ogTitle, path).toBeTruthy();
      expect(ogDescription, path).toBeTruthy();
      expect(ogDescription!.length, path).toBeLessThanOrEqual(60);
      titles.add(ogTitle!);
      descriptions.add(ogDescription!);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url);
      for (const [tag, content] of Object.entries({
        'og:url': url,
        'og:site_name': 'Codey',
        'og:locale': 'zh_CN',
        'og:type': 'website',
        'og:image': site + '/og-image.jpg',
        'og:image:width': '1200',
        'og:image:height': '630',
        'og:image:type': 'image/jpeg',
      })) await expect(page.locator(`meta[property="${tag}"]`)).toHaveAttribute('content', content);
      await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute('content', /Codey/);
      for (const [tag, content] of Object.entries({
        'twitter:card': 'summary_large_image',
        'twitter:title': ogTitle!,
        'twitter:description': ogDescription!,
        'twitter:image': site + '/og-image.jpg',
      })) await expect(page.locator(`meta[name="${tag}"]`)).toHaveAttribute('content', content);
      const body = page.locator('body');
      await expect(body).toHaveAttribute('data-wechat-link', url);
      await expect(body).toHaveAttribute('data-wechat-image', site + '/share-wechat.jpg');
      await expect(body).toHaveAttribute('data-wechat-title', ogTitle!);
      await expect(body).toHaveAttribute('data-wechat-desc', ogDescription!);
      await expect(body).toHaveAttribute('data-wechat-sign-url', signer);
    }
    expect(titles.size).toBe(indexed.length);
    expect(descriptions.size).toBe(indexed.length);
    await page.waitForLoadState('networkidle');
    expect({ signed, scripts, clientChunks }).toEqual({ signed: [], scripts: [], clientChunks: [] });
  });
});

test.describe('正式构建的微信内置浏览器', () => {
  test.skip(!site, '设置 SITE_URL=https://codey.softeehub.com 后运行');
  test.use({ userAgent: wechatUA });

  for (const path of ['/', '/install/', '/start/', '/docs/', '/docs/cli/', '/releases/']) {
    test(`签名保留原始查询串，好友和朋友圈分享规范链接 ${path}`, async ({ page, baseURL }) => {
      const { signed, scripts, clientChunks, pageErrors } = await serve(page, baseURL!);
      const url = site + path + '?from=groupmessage&x=%2f+%23&x=1';
      await page.goto(url + '#download');
      await page.waitForFunction('window.share?.ready');
      expect(clientChunks).toHaveLength(1);
      expect(signed).toHaveLength(1);
      const request = signed[0]!;
      expect(request.method()).toBe('POST');
      expect(request.headers()).toMatchObject({ origin: site, 'content-type': 'application/json' });
      expect(request.postDataJSON()).toEqual({ url });
      expect(scripts).toEqual([primary]);
      expect(await page.evaluate('window.share.errorRegistered')).toBe(true);
      expect(await page.evaluate('window.share.config')).toEqual({
        ...signature, debug: false, jsApiList: ['updateAppMessageShareData', 'updateTimelineShareData'],
      });
      expect(await page.evaluate('window.share.friend')).toBeUndefined();
      expect(await page.evaluate('window.share.timeline')).toBeUndefined();
      await page.evaluate('window.share.ready()');
      const body = page.locator('body');
      const card = {
        title: await body.getAttribute('data-wechat-title'),
        link: site + path,
        imgUrl: site + '/share-wechat.jpg',
      };
      const desc = await body.getAttribute('data-wechat-desc');
      expect(await page.evaluate('window.share.friend')).toEqual({ ...card, desc });
      expect(await page.evaluate('window.share.timeline')).toEqual(card);
      expect(pageErrors).toEqual([]);
    });
  }

  test('附带 eo_token、非同源预览及非 HTTPS 不发送签名请求', async ({ page, baseURL }) => {
    const { signed, scripts } = await serve(page, baseURL!);
    for (const url of [site + '/?eo_token=', preview + '/', site.replace(/^https:/, 'http:') + '/']) {
      await page.goto(url);
      await page.waitForLoadState('networkidle');
    }
    expect(signed).toEqual([]);
    expect(scripts).toEqual([]);
  });

  test('真实 HTTP 404 不输出分享图或启动器', async ({ page, baseURL }) => {
    const { signed, scripts, clientChunks } = await serve(page, baseURL!);
    expect((await page.goto(site + '/this-page-does-not-exist/'))?.status()).toBe(404);
    await expectExcluded(page);
    await page.waitForLoadState('networkidle');
    expect({ signed, scripts, clientChunks }).toEqual({ signed: [], scripts: [], clientChunks: [] });
  });

  for (const [label, options] of [
    ['服务不可用', { signStatus: 503 }],
    ['错误的签名字段', { signBody: { ...signature, timestamp: '1800000000' } }],
  ] as const) {
    test(`签名${label}时静默降级，安装页签仍可切换`, async ({ page, baseURL }) => {
      const { signed, scripts, pageErrors } = await serve(page, baseURL!, options);
      await page.goto(site + '/install/');
      await page.waitForLoadState('networkidle');
      expect(signed).toHaveLength(1);
      expect(scripts).toEqual([]);
      expect(pageErrors).toEqual([]);
      await page.getByRole('tab', { name: 'Windows x64' }).click();
      await expect(page.getByRole('tabpanel', { name: 'Windows x64' })).toBeVisible();
    });
  }

  for (const primaryMode of ['abort', 'missing-wx'] as const) {
    test(`主 CDN ${primaryMode} 时加载备用 CDN`, async ({ page, baseURL }) => {
      const { signed, scripts, pageErrors } = await serve(page, baseURL!, { primaryMode });
      await page.goto(site + '/');
      await page.waitForFunction('window.share?.ready');
      expect(signed).toHaveLength(1);
      expect(scripts).toEqual([primary, fallback]);
      await page.evaluate('window.share.ready()');
      expect(await page.evaluate('window.share.friend.link')).toBe(site + '/');
      expect(pageErrors).toEqual([]);
    });
  }

  test('微信拒绝配置后，即使触发 ready 也不修改分享卡片', async ({ page, baseURL }) => {
    const { pageErrors } = await serve(page, baseURL!);
    await page.goto(site + '/');
    await page.waitForFunction('window.share?.ready');
    await page.evaluate('window.share.fail(); window.share.ready()');
    expect(await page.evaluate('window.share.friend')).toBeUndefined();
    expect(await page.evaluate('window.share.timeline')).toBeUndefined();
    expect(pageErrors).toEqual([]);
  });
});
