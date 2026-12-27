# Codey 官网

[Codey](https://github.com/yaoshining/codey) 0.1.0 的官方网站，使用 Astro 静态构建，包含安装指南、使用手册和更新日志。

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

在生产构建环境中将 `SITE_URL` 设为正式站点的完整 HTTPS 地址（例如 `https://example.com`）。它用于生成 canonical URL，并允许搜索引擎抓取；未设置时站点默认禁止索引和抓取。
