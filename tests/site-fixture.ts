import { expect, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

export const release = JSON.parse(readFileSync(new URL('../public/version.json', import.meta.url), 'utf8')) as { version: string; piVersion: string; tag: string; publishedAt: string; changelog: { markdown: string; sha256: string; versions: string[] } };

// Acceptance expectations are independent of Astro's route/content data.
export const manual = [
  ['cli', '命令与会话', 'Install.md', ['从当前目录启动', '会话里常用的命令', '继续上次的对话', '找不到之前的会话']],
  ['project', '配置与信任', 'README.md', ['用户目录', '项目目录', '检查项目来源', '兼容已有 Pi 项目']],
  ['providers', '登录与模型', 'Providers.md', ['登录服务商', '添加自定义网关', '选择模型 ID', '排查登录问题']],
  ['mcp', 'MCP 与证书', 'MCP.md', ['添加直连服务', '登录或重新连接', '配置文件放在哪里', '证书和本地 HTTP']],
  ['clients', 'Y3 与 T3 接入', 'Workflow.md', ['Y3 原生提供方', 'T3 的 Pi 兼容入口', 'macOS 本地 ACP', '权限和会话边界']],
  ['plan', '计划与执行', 'Workflow.md', ['进入只读模式', '回答澄清问题', '从计划切换到执行', '暂停或放弃计划']],
  ['worktree', 'Git 工作树', 'Workflow.md', ['从对话创建', '从终端创建', '查看和清理', '什么时候需要沙箱']],
  ['review', '代码审查', 'Workflow.md', ['选择审查范围', '只看一个提交', '读懂审查结果', '范围太大时']],
  ['sandbox', '沙箱与权限', 'Sandbox.md', ['macOS 工作区写入', '批准单次 HTTPS 读取', 'Linux 离线快照', 'Strict Bot 的边界']],
] as const;

export const notFound = { path: '/404/', heading: '找不到这个页面。', title: '未找到页面 · 404 · Codey' };
export const routes = [
  { path: '/', heading: 'Codey', title: `Codey ${release.version} · 基于 Pi 的终端编程 Agent` },
  ...[
    ['/install/', '安装 Codey'], ['/start/', '第一次使用 Codey'], ['/docs/', '使用手册'],
    ...manual.map(([slug, heading]) => [`/docs/${slug}/`, heading]),
    ['/releases/', '更新日志'],
  ].map(([path, heading]) => ({ path, heading, title: `${heading} · Codey` })),
  notFound,
];

export const viewports = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

export const supportDialog = (page: Page) => page.getByRole('dialog', { name: '支持 Codey', exact: true });
export const headerHeart = (page: Page) => page.getByRole('banner').getByRole('link', { name: '赞助项目' });

export function watchHealth(page: Page, baseURL: string, expected404?: string) {
  const problems: string[] = [];
  const origin = new URL(baseURL).origin;
  const document404 = expected404 && new URL(expected404, baseURL).href;
  const local = (url: string) => new URL(url).origin === origin;
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    // Chromium may report the intentional 404 of the main document as a network console error.
    if (document404 && message.location().url === document404 &&
        /^Failed to load resource: the server responded with a status of 404\b/.test(message.text())) return;
    problems.push(`console: ${message.text()} (${message.location().url})`);
  });
  page.on('response', (response) => {
    if (local(response.url()) && response.status() >= 400 &&
        !(response.url() === document404 && response.request().isNavigationRequest() && response.status() === 404)) {
      problems.push(`HTTP ${response.status()}: ${response.url()}`);
    }
  });
  page.on('requestfailed', (request) => {
    if (local(request.url())) problems.push(`requestfailed: ${request.url()} (${request.failure()?.errorText})`);
  });
  return problems;
}

export async function expectImages(scope: Page | Locator) {
  const images = scope.locator('img:visible');
  for (const image of await images.all()) {
    // Lazy images below the first viewport must actually load, not just have a valid src.
    if (await image.getAttribute('loading') === 'lazy') await image.scrollIntoViewIfNeeded();
    const source = await image.evaluate((img: HTMLImageElement) => img.currentSrc || img.src);
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth), { message: source }).toBeGreaterThan(0);
  }
}

export async function expectTheme(page: Page, theme: 'light' | 'dark', persisted = false) {
  const dark = String(theme === 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  await expect(page.getByRole('switch', { name: '深色主题' })).toHaveAttribute('aria-checked', dark);
  for (const button of await page.getByRole('button', { name: '橙色键切换昼夜', exact: true }).all()) {
    await expect(button).toHaveAttribute('aria-pressed', dark);
  }
  if (persisted) await expect.poll(() => page.evaluate(() => localStorage.getItem('codey.theme'))).toBe(theme);
}
