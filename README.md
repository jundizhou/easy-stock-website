# easy-stock Official Website (`easy-stock.org`)

独立静态官网项目，面向中国大陆与海外访客提供中英双语产品展示、安装包下载与配置指南。**零第三方依赖**，所有字体与截图均本地自托管，无外部被墙 CDN 依赖，Cloudflare Pages 秒级构建。

- **主站（简体中文）**：`/`
- **实战博客与工具合集**：`/blog/`（含 13 篇工具实战合集与深度对比文章，源稿位于 `content/blog/*.md`，合集路线图位于 `content/blog/series.json`）
- **中文安装与配置指南**：`/blog/first-time-setup/`（原 `/guide/` 与 `/compare/` 已在 `public/_redirects` 配置 301 重定向）
- **English Home**：`/en/`
- **English Quick Start**：`/en/guide/`

## 新增博客文章

1. 在 `content/blog/` 新建 Markdown 文件（带 YAML Frontmatter），对应配图放进 `public/images/blog/<slug>/`；
2. 若属于合集，在 `content/blog/series.json` 中保持 `slug` 一致，构建时会自动关联上下篇、更新合集进度、生成 JSON-LD、`blog/rss.xml` 与 `dist/sitemap.xml`；
3. 运行 `npm run dev` 可实时预览 `/blog/`，运行 `npm run build` 自动校验所有本地图片引用与结构化数据。

## 本地开发与构建

只需安装 Node.js（无需 `npm install`）：

```bash
npm run dev       # 本地开发预览 http://127.0.0.1:4321
npm run build     # 生成带内容哈希的生产静态产物到 dist/
npm run preview   # 预览 dist/ 生产构建
```

## 自动部署（GitHub Actions → Cloudflare Pages）

仓库已配置 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml)。每次推送到 `main` 分支，GitHub Actions 会自动执行 `npm run build` 并将 `dist/` 发布到 Cloudflare Pages 项目 `easy-stock-website`（绑定域名 `https://easy-stock.org`）。

## 运营数据看板与每日日报

官网内置第一方无 Cookie 统计（Cloudflare Pages Functions + D1），私有看板入口为 `/admin/stats/`（`noindex`，需 `STATS_TOKEN` 登录；支持 `/admin/stats/?demo=1` 本地演示预览），并配套每日北京时间 09:00 飞书/钉钉自动日报（`.github/workflows/daily-report.yml`）。首次启用步骤见 [docs/analytics-setup.md](./docs/analytics-setup.md)。

## 升级安装包版本

当 [jundizhou/easy-stock](https://github.com/jundizhou/easy-stock/releases) 发布新版本时，更新 `index.html`、`en/index.html`、`content/blog/01-first-time-setup.md`、`scripts/blog.mjs` 与 `en/guide/index.html` 中的版本号和下载链接，推送至 `main` 后 Cloudflare Pages 自动重新上线。
