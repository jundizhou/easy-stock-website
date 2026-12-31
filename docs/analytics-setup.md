# 官网第一方运营统计与每日日报配置指南

官网已内置完整的**零第三方依赖、无 Cookie、同域第一方统计系统**（Cloudflare Pages Functions + Cloudflare D1），包含：

- **上报接口**：`POST /api/collect`（过滤爬虫、不存明文 IP、走自己域名防大陆拦截）
- **统计接口**：`GET /api/stats`（`Bearer STATS_TOKEN` 鉴权 + 聚合 GitHub Stars / Releases 下载数）
- **私有运营看板**：`https://easy-stock.org/admin/stats/`（`noindex, nofollow`，支持 7/14/30/90 天趋势、**多渠道文章与视频播放/阅读量监控台账与直达跳转**、博客完读率、下载转化、渠道与 UTM、中国省市分布、实时动态流）
- **多渠道内容自动采集**：`.github/workflows/sync-content-metrics.yml`（每天北京时间 08:50 与 21:50 自动同步 B 站、稀土掘金、CSDN、腾讯云开发者社区最新播放/阅读与互动数据到 D1；知乎/公众号/小红书/雪球支持看板内置 1 秒同步书签与快捷录数）
- **每日定时日报**：`.github/workflows/daily-report.yml`（每天北京时间 09:00 推送昨日运营日报 + 站外文章/视频增长 TOP 5 直达链接到飞书 / 钉钉群）

首次启用只需在 Cloudflare 和 GitHub 完成以下 3 步（约 5 分钟，全免费额度）：

---

## 第一步：创建 Cloudflare D1 数据库并建表

在终端执行（需提前 `npx wrangler login`，或在 Cloudflare 控制台 → `Workers & Pages → D1 SQL Database` 手动创建）：

```bash
cd /Users/jundi/GolandProjects/easy-stock-website

# 1. 创建 D1 数据库
npx wrangler d1 create easy-stock-analytics

# 2. 在远端数据库执行建表 SQL
npx wrangler d1 execute easy-stock-analytics --remote --file=db/analytics.sql
```

*(如果更喜欢点网页：打开 Cloudflare Dashboard → **Storage & Databases → D1** → Create database 命名为 `easy-stock-analytics` → 进入 Console 标签，把 `db/analytics.sql` 全文粘贴执行即可。)*

---

## 第二步：在 Cloudflare Pages 绑定 D1 与访问口令

打开 Cloudflare Dashboard → **Workers & Pages → `easy-stock-website` → Settings**：

1. **绑定 D1 数据库**（`Bindings` / `Functions → D1 database bindings`）：
   - **Variable name**：严格填 `DB`
   - **D1 database**：选择刚创建的 `easy-stock-analytics`
   - （Production 与 Preview 可同时绑定）

2. **设置环境变量**（`Variables and Secrets`）：
   - `STATS_TOKEN`（**必填**，勾选 Encrypt）：自定义一个高强度随机口令，例如用 `openssl rand -hex 24` 生成；登录 `/admin/stats/` 与日报脚本都会用到它。
   - `ANALYTICS_SALT`（可选，Encrypt）：用于每日访客哈希加盐，不填时默认复用 `STATS_TOKEN`。
   - `GITHUB_TOKEN`（可选，Encrypt）：提升看板拉取 GitHub API 速率限制（无 token 为每小时 60 次，个人看完全够用）。

3. **重新触发一次部署**（或在 `main` 推送任意更新），之后访问 `https://easy-stock.org/admin/stats/` 输入 `STATS_TOKEN` 即可看到实时数据！

---

## 第三步：开启每天 09:00 飞书 / 钉钉运营日报（可选，强烈推荐）

打开 GitHub 仓库 `jundizhou/easy-stock-website` → **Settings → Secrets and variables → Actions → New repository secret**：

| Secret 名称 | 必填 | 说明 |
| --- | --- | --- |
| `STATS_TOKEN` | 是 | 与 Cloudflare Pages 里配置的口令一致 |
| `FEISHU_WEBHOOK` | 二选一 | 飞书群自定义机器人 Webhook（`https://open.feishu.cn/open-apis/bot/v2/hook/...`） |
| `FEISHU_SECRET` | 可选 | 若飞书机器人开启了签名校验，填入对应签名密钥 |
| `DINGTALK_WEBHOOK` | 二选一 | 钉钉群自定义机器人 Webhook（`https://oapi.dingtalk.com/robot/send?access_token=...`） |
| `DINGTALK_SECRET` | 可选 | 若钉钉机器人开启了加签，填入 `SEC...` 密钥 |

配好后，进入仓库 **Actions → Daily Operations Report (Feishu / DingTalk) → Run workflow** 可以立刻手动测试发送一条日报；之后每天北京时间 **09:00** 自动推送昨日数据。

### 本地终端预览日报文本

```bash
STATS_TOKEN="你的口令" node scripts/daily-report.mjs --dry-run
```

---

## 推广链接 UTM 参数建议

在知乎、公众号、雪球、B 站或 V2EX 发文引流到官网时，建议在链接后顺手带上 `?utm_source=...&utm_campaign=...`，看板会自动归因各篇推广文的实际 UV 与下载转化：

- 知乎文章：`https://easy-stock.org/blog/compare-vs-generic-ai/?utm_source=zhihu&utm_campaign=vs-chatbot`
- 公众号文章：`https://easy-stock.org/blog/series/tool-playbook/?utm_source=wechat&utm_campaign=13-playbook`
- B 站视频简介：`https://easy-stock.org/?utm_source=bilibili&utm_campaign=demo-v203`
