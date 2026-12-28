import manifestJson from '../../public/version.json';
import { parseReleaseNotes } from './release-notes';

// Read the same checked-in manifest that Astro copies unchanged to /version.json.
const manifest: Record<string, unknown> = manifestJson;
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
if (typeof manifest.version !== 'string' || !stable.test(manifest.version) ||
    typeof manifest.piVersion !== 'string' || !stable.test(manifest.piVersion) ||
    manifest.tag !== `codey-v${manifest.version}` ||
    typeof manifest.publishedAt !== 'string' || !Number.isFinite(Date.parse(manifest.publishedAt))) {
  throw new Error('Invalid public/version.json: expected a published stable Codey release.');
}
export const VERSION = manifest.version;
export const PI_VERSION = manifest.piVersion;
export const RELEASE_TAG = manifest.tag;
export const RELEASE_NOTES = parseReleaseNotes(manifest.changelog, VERSION);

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
  release: `${github}/releases/tag/${RELEASE_TAG}`,
  releaseDownloads: `${github}/releases/download/${RELEASE_TAG}`,
  pi: 'https://github.com/earendil-works/pi',
  afdian: 'https://ifdian.net/a/yaoshining',
  kofi: 'https://ko-fi.com/yaoshining',
} as const;

export const ASSETS = { mark: '/assets/codey-mark.svg', wechat: '/support/wechat.png' } as const;
export const WECHAT_DOWNLOAD_NAME = 'Codey-WeChat.png';

export const SHARE_ASSETS = {
  wechat: '/share-wechat.jpg',
  og: '/og-image.jpg',
  ogWidth: 1200,
  ogHeight: 630,
  ogType: 'image/jpeg',
} as const;
const wechatSignUrl = import.meta.env.PUBLIC_WECHAT_SIGN_URL?.trim() || 'https://wx-api.softeehub.com/v1/jssdk/signature';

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
export const DEFAULT_DESCRIPTION = '先看计划，再改代码。开源终端编程助手，支持只读规划、Git 工作树、代码审查和自定义模型网关。';

const base = import.meta.env.BASE_URL.replace(/\/+$/, '');

/** 将站点根相对路径（不含部署前缀）挂在 BASE_URL 下。 */
export function withBase(path: string): string {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#|\?)/i.test(path)) return path;
  return `${base}/${path.replace(/^\/+/, '')}`;
}

interface PageMetadata {
  title?: string;
  description?: string;
  shareTitle?: string;
  shareDescription?: string;
  ogImageAlt?: string;
  site?: URL;
  /** Astro.url.pathname，已含部署前缀。 */
  pathname: string;
  noIndex?: boolean;
}

export function getPageMetadata({ title, description, shareTitle, shareDescription, ogImageAlt, site, pathname, noIndex }: PageMetadata) {
  const pageTitle = !title
    ? DEFAULT_TITLE
    : title === DEFAULT_TITLE || title.endsWith(' · Codey')
      ? title
      : `${title} · Codey`;
  const pageDescription = description ?? DEFAULT_DESCRIPTION;
  const publicSite = !noIndex ? site : undefined;
  const canonical = publicSite && new URL(pathname, publicSite).href;
  const socialTitle = shareTitle ?? pageTitle;
  const socialDescription = shareDescription ?? pageDescription;
  return {
    title: pageTitle,
    description: pageDescription,
    canonical,
    robots: noIndex || !site ? 'noindex, nofollow' : undefined,
    og: {
      title: socialTitle,
      description: socialDescription,
      url: canonical,
      siteName: 'Codey',
      locale: 'zh_CN',
      type: 'website',
      image: publicSite && new URL(withBase(SHARE_ASSETS.og), publicSite).href,
      imageWidth: publicSite && SHARE_ASSETS.ogWidth,
      imageHeight: publicSite && SHARE_ASSETS.ogHeight,
      imageType: publicSite && SHARE_ASSETS.ogType,
      imageAlt: publicSite && (ogImageAlt ?? 'Codey 终端编程助手分享封面'),
    },
    wechat: publicSite && canonical ? {
      link: canonical,
      image: new URL(withBase(SHARE_ASSETS.wechat), publicSite).href,
      title: socialTitle,
      desc: socialDescription,
      signUrl: wechatSignUrl,
    } : undefined,
  };
}
