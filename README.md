# Codey 官网

[Codey](https://github.com/yaoshining/codey) 的官方网站，使用 Astro 静态构建，包含安装指南、使用手册和更新日志。

## 本地开发

使用 Node.js 24 和 pnpm（版本见 `package.json`）。

```sh
pnpm install --frozen-lockfile
pnpm dev       # 启动开发服务器
pnpm check     # 检查 Astro 和 TypeScript
pnpm build     # 生成 dist/ 静态文件
```

首次运行端到端测试前执行 `pnpm exec playwright install chromium`，然后运行 `pnpm test:e2e`。测试说明见 [tests/README.md](tests/README.md)。

## EdgeOne Pages

关联仓库的 `main` 分支，使用仓库根目录和 Node.js 24。`edgeone.json` 已声明安装命令 `pnpm install --frozen-lockfile`、构建命令 `pnpm build` 和输出目录 `dist`。

在生产构建环境中设置 `SITE_URL=https://codey.softeehub.com`。它用于生成 canonical URL 和分享图绝对地址，并允许搜索引擎抓取；只在 EdgeOne Production 环境设置；Preview 留空，默认禁止索引和抓取。带 BASE_PATH 或 EdgeOne 预览前缀的构建即使误传 SITE_URL 也保持 noindex。正式构建从真实 canonical 页面生成 `/sitemap.xml` 并在 robots.txt 声明；404 和 noindex 页面不加入站点地图。

## 正式版本自动同步

`public/version.json` 是官网显示与安装命令的唯一正式版本来源，构建后原样提供于 `/version.json`。字段为 `version`、`piVersion`、`tag` 和 `publishedAt`。Codey 的发布 CI 在正式 Release 完整发布后更新此文件。不要手工改写成未发布的版本；版本链接和安装命令始终绑定相同 tag。已有使用手册的来源链接保留原始编写时的版本，发布详情以 GitHub Release 为准。

EdgeOne 对 main 启用自动部署，收到推送就重新构建；无需额外 Webhook。若关闭自动部署，可使用该项目 production 分支的部署 Hook。仅版本清单配置 `Cache-Control: no-store, max-age=0`，其他静态资源保持原缓存策略。

## 微信与社交分享

首页、安装、快速上手、更新日志和手册页面各有独立的分享标题和简介。普通浏览器不会下载微信分享客户端或 SDK；预览构建与 404 不输出分享图片元数据或微信分享配置。

| 配置 | 说明 |
| --- | --- |
| `SITE_URL` | 正式站点的完整 HTTPS 源地址。微信只在当前页面与 canonical URL 严格同源时启用自定义分享；带 `eo_token` 的访问不请求签名。 |
| `PUBLIC_WECHAT_SIGN_URL` | 可选，公开的 HTTPS 签名端点。默认 `https://wx-api.softeehub.com/v1/jssdk/signature`，构建时去除首尾空白。不在站点配置中保存公众号密钥。 |
| `public/share-wechat.jpg` | 微信好友和朋友圈共用方图，320 × 320 JPEG。 |
| `public/og-image.jpg` | Open Graph 和 Twitter 共用横图，1200 × 630 JPEG。 |

客户端通过不带凭据、不跟随重定向的 JSON POST 请求签名，只发送当前页面的 `url`（去掉锚点，保留查询串的顺序和编码）。服务应返回 `appId`、正整数秒 `timestamp`、32 位十六进制 `nonceStr` 和 40 位十六进制 `signature`。微信 JS-SDK 1.6.0 配置通过后，好友卡片使用标题、简介、方图和规范链接；朋友圈使用标题、方图和规范链接。规范链接不转发查询串或锚点。签名或 SDK 不可用时保留微信原生分享。

上线前：

1. 在签名服务的签名 URL / Origin 白名单中允许 `https://codey.softeehub.com`，并确认 CORS 允许该 Origin 的 JSON POST 预检（`OPTIONS`、`POST` 和 `Content-Type`）。
2. 在签名所用公众号的微信公众平台配置「JS 接口安全域名」`codey.softeehub.com`，按平台要求完成域名校验。更换域名时同时更新 `SITE_URL`、签名服务白名单和公众号安全域名，再重新构建。
3. 确认两张 JPEG 均可通过公网 HTTPS 直接访问；用微信真机通过右上角菜单验证「分享给朋友」和「分享到朋友圈」，检查标题、方图和规范链接。

`pnpm test:e2e` 默认验证无 `SITE_URL` 的预览构建；正式微信分享流程使用本地构建与模拟签名服务和 SDK，不调用真实公网服务：

```sh
SITE_URL=https://codey.softeehub.com pnpm test:e2e tests/wechat.spec.ts
```
