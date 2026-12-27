# Codey 官网 E2E

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm build && pnpm test:e2e
```

`pnpm test:e2e` 也可独立运行：Playwright 会重新构建静态产物，启动 `astro preview`，结束后关闭服务器，不复用开发服务器。默认监听 `127.0.0.1:4729`；端口占用时可设置 `CODEY_E2E_PORT`。套件按站点根路径运行（不设置 `BASE_PATH`）。

- `routes.spec.ts`：15 个入口的桌面/手机日夜健康检查，带/不带末尾斜杠的深层 404，断点溢出与窄屏导航。
- `home.spec.ts`、`motion.spec.ts`：昼夜持久化、键台各输入方式、字标及动画时间点（直接采样，不等待真实时间）。
- `support.spec.ts`：三个入口、关闭与焦点、短视口滚动、二维码下载。不会访问赞助外链或发起付款。
- `guides.spec.ts`：平台页签、真实 Chromium 剪贴板与 API 不可用时的降级、不可复制示例、手册锚点/来源/翻页。安装命令只复制，不执行。
- `wechat.spec.ts`：默认验证预览不输出分享配置；设置 `SITE_URL=https://codey.softeehub.com` 后单独运行该文件，验证正式产物的分享元数据、微信 UA 门禁、签名与 SDK 模拟流程及降级。
- `screenshots.spec.ts`：桌面 1440×900 与手机 390×844 的 20 张整页 PNG。使用系统日夜偏好与减少动态效果，拍摄前等待字体和可见图片。

使用 `CODEY_E2E_SCREENSHOTS=/absolute/path/to/screenshots pnpm test:e2e` 指定截图目录，默认写入系统临时目录的 `codey-ui-review/`。失败 trace 和截图默认保存在独立的临时目录，也可设 `CODEY_E2E_ARTIFACTS` 指定专用目录（Playwright 每次运行会清理该目录）。只重跑单个文件可用 `pnpm test:e2e tests/routes.spec.ts`。
