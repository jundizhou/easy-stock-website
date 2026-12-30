# easy-stock Official Website (`easy-stock.org`)

独立静态官网项目，面向中国大陆与海外访客提供中英双语产品展示、安装包下载与配置指南。**零第三方依赖**，所有字体与截图均本地自托管，无外部被墙 CDN 依赖，Cloudflare Pages 秒级构建。

- **主站（简体中文）**：`/`
- **中文安装与配置指南**：`/guide/`
- **English Home**：`/en/`
- **English Quick Start**：`/en/guide/`

## 本地开发与构建

只需安装 Node.js（无需 `npm install`）：

```bash
npm run dev       # 本地开发预览 http://127.0.0.1:4321
npm run build     # 生成带内容哈希的生产静态产物到 dist/
npm run preview   # 预览 dist/ 生产构建
```

## 自动部署（GitHub Actions → Cloudflare Pages）

仓库已配置 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml)。每次推送到 `main` 分支，GitHub Actions 会自动执行 `npm run build` 并将 `dist/` 发布到 Cloudflare Pages 项目 `easy-stock-website`（绑定域名 `https://easy-stock.org`）。

## 升级安装包版本

当 [jundizhou/easy-stock](https://github.com/jundizhou/easy-stock/releases) 发布新版本时，更新 `index.html`、`en/index.html`、`guide/index.html` 与 `en/guide/index.html` 中的版本号和下载链接，推送至 `main` 后 Cloudflare Pages 自动重新上线。
