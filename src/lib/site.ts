export const VERSION = '0.1.0';
export const PI_VERSION = '1.11.0';

export const ROUTES = {
  home: '/',
  install: '/install/',
  start: '/start/',
  docs: '/docs/',
  cli: '/docs/cli/',
  project: '/docs/project/',
  providers: '/docs/providers/',
  mcp: '/docs/mcp/',
  clients: '/docs/clients/',
  plan: '/docs/plan/',
  worktree: '/docs/worktree/',
  review: '/docs/review/',
  sandbox: '/docs/sandbox/',
  releases: '/releases/',
  notFound: '/404/',
} as const;

const github = 'https://github.com/yaoshining/codey';
export const LINKS = {
  github,
  issues: `${github}/issues`,
  releases: `${github}/releases`,
  release: `${github}/releases/tag/codey-v${VERSION}`,
  releaseDownloads: `${github}/releases/download/codey-v${VERSION}`,
  pi: 'https://github.com/earendil-works/pi',
  afdian: 'https://ifdian.net/a/yaoshining',
  kofi: 'https://ko-fi.com/yaoshining',
} as const;

export const ASSETS = { mark: '/assets/codey-mark.svg', wechat: '/support/wechat.png' } as const;
export const WECHAT_DOWNLOAD_NAME = 'Codey-WeChat.png';

export const NAV = [
  { id: 'docs', label: '使用手册', href: ROUTES.docs },
  { id: 'releases', label: '更新日志', href: ROUTES.releases },
] as const;

export type ActiveNav = (typeof NAV)[number]['id'] | 'none';

export const NARROW_NAV = [
  ...NAV,
  { id: 'install', label: '安装 Codey', href: ROUTES.install },
  { id: 'start', label: '快速上手', href: ROUTES.start },
] as const;

interface FooterColumn {
  title: string;
  links: readonly { label: string; href: string; external?: boolean }[];
}

export const FOOTER_LINKS: readonly FooterColumn[] = [
  { title: '开始使用', links: [
    { label: '安装 Codey', href: ROUTES.install },
    { label: '快速上手', href: ROUTES.start },
  ] },
  { title: '了解更多', links: NAV },
  { title: '社区', links: [
    { label: 'GitHub', href: LINKS.github, external: true },
    { label: '反馈问题', href: LINKS.issues, external: true },
  ] },
];

export const DEFAULT_TITLE = `Codey ${VERSION} · 基于 Pi 的终端编程 Agent`;
export const DEFAULT_DESCRIPTION = 'Codey 是基于 Pi 的开源终端编程助手。先看计划，再改代码。模型和工具由你选。';

const base = import.meta.env.BASE_URL.replace(/\/+$/, '');

/** 将站点根相对路径（不含部署前缀）挂在 BASE_URL 下。 */
export function withBase(path: string): string {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#|\?)/i.test(path)) return path;
  return `${base}/${path.replace(/^\/+/, '')}`;
}

interface PageMetadata {
  title?: string;
  description?: string;
  site?: URL;
  /** Astro.url.pathname，已含部署前缀。 */
  pathname: string;
  noIndex?: boolean;
}

export function getPageMetadata({ title, description, site, pathname, noIndex }: PageMetadata) {
  const pageTitle = !title
    ? DEFAULT_TITLE
    : title === DEFAULT_TITLE || title.endsWith(' · Codey')
      ? title
      : `${title} · Codey`;
  const pageDescription = description ?? DEFAULT_DESCRIPTION;
  const canonical = site && !noIndex ? new URL(pathname, site).href : undefined;
  return {
    title: pageTitle,
    description: pageDescription,
    canonical,
    robots: noIndex || !site ? 'noindex, nofollow' : undefined,
    og: {
      title: pageTitle,
      description: pageDescription,
      url: canonical,
      siteName: 'Codey',
      locale: 'zh_CN',
      type: 'website',
    },
  };
}
