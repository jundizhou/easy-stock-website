---
slug: first-time-setup
episode: "01"
order: 1
series: tool-playbook
phase: 上车配置
tool: 安装校验 + 系统设置（大模型 / 飞书钉钉 / 平台授权）
keyMode: optional
version: v2.0.3
publishedAt: "2026-12-31"
updatedAt: "2026-12-31"
shortTitle: "安装与配置指南：下载校验、大模型、飞书与平台授权"
title: "安装与首次配置指南：10 分钟配齐大模型、飞书/钉钉推送与大 V 平台授权"
summary: "easy-stock 完整上车与配置手册：涵盖 macOS/Windows 安装包下载与 SHA-256 校验、选对大模型与 Hermes/Codex 引擎、建个人飞书/钉钉投研群接收卡片通知、免手抄 Cookie 登录雪球/淘股吧/X 与知识星球扫码授权。"
cover: /images/blog/01-setup/setup-architecture.svg
coverAlt: easy-stock 安装与首次配置 4 步总览图
tags: [配置指南, 下载安装, 大模型API, 飞书机器人, 钉钉机器人, 知识星球, 雪球淘股吧]
relatedFeature: /faq/
relatedFeatureLabel: 查看完整 16 项常见问题百科（模型、Token、数据源与隐私安全）
navActive: guide
enHref: /en/guide/
enAlternate: https://easy-stock.org/en/guide/
---

> [!SCENE] 为什么建议在用工具前先花 10 分钟把安装校验和系统设置一次配齐？
> 很多人刚打开客户端，急着先跑一只个股，结果卡在「401 报错」；等晚上想用定时复盘或白天想收盘中止盈预警，又回来折腾飞书机器人。其实 easy-stock 把所有底层连接都收口在左下角「**系统设置**」抽屉里——**按需配一次，后面全部 10 大工作台直接复用**，不再反复弹窗打断思路。

这篇既是官网的 **安装与配置指南**，也是《全工具实战合集》的第 01 篇。桌面安装包已内置 Go 后端、Hermes / Codex 双运行时与官方知识星球 CLI（无需本机安装 Go、Node.js 或 Python），按下面步骤 10 分钟就能把工作台调到最顺手的状态。

![easy-stock 首次配置 4 步总览图](/images/blog/01-setup/setup-architecture.svg "首次配置路线：先完成安装校验并体验免 Key 底座，再按需开启大模型、飞书/钉钉群通知与大 V 复盘平台授权，所有凭据留在本地。")

:::path 入口位置
安装打开客户端 → 侧边栏左下角 → 系统设置（大模型和运行时配置 / 钉钉与飞书机器人 / 大V复盘自动化 / 运行日志）
:::

## 1. 下载、安装与 SHA-256 文件校验 {#download-guide}

根据你的电脑架构下载最新稳定版 `v2.0.3` 安装包：

| 电脑系统 | 对应安装包（v2.0.3） | 如何确认 |
| --- | --- | --- |
| **macOS Apple 芯片** | [easy-stock-v2.0.3-macos-arm64.dmg](https://github.com/jundizhou/easy-stock/releases/download/v2.0.3/easy-stock-v2.0.3-macos-arm64.dmg) | 左上角「关于本机」芯片为 Apple M1–M4 系列 |
| **macOS Intel 芯片** | [easy-stock-v2.0.3-macos-x64.dmg](https://github.com/jundizhou/easy-stock/releases/download/v2.0.3/easy-stock-v2.0.3-macos-x64.dmg) | 「关于本机」处理器为 Intel |
| **Windows 64 位** | [easy-stock-v2.0.3-windows-x64-setup.exe](https://github.com/jundizhou/easy-stock/releases/download/v2.0.3/easy-stock-v2.0.3-windows-x64-setup.exe) | 「设置 → 系统 → 系统信息」为 64 位操作系统 |

- **升级不丢数据**：升级前请先退出正在运行的旧版 easy-stock，本机数据库、研究报告和个人复盘日记会自动保留（Windows 支持应用内检查更新，macOS 覆盖拖入「应用程序」即可）。
- **国内下载加速**：如果访问 GitHub 较慢，可前往 [Gitee 发行版镜像](https://gitee.com/zhoujundi/easy-stock/releases) 或加入 [QQ 交流群 422158208](https://qm.qq.com/q/lizlauc32U) 获取群友镜像，下载后建议用同版本 [SHA256SUMS.txt](https://github.com/jundizhou/easy-stock/releases/download/v2.0.3/SHA256SUMS.txt) 核对文件哈希：

```bash
# macOS 终端校验 SHA-256
shasum -a 256 ./easy-stock-v2.0.3-macos-arm64.dmg

# Windows PowerShell 校验 SHA-256
Get-FileHash -Algorithm SHA256 .\easy-stock-v2.0.3-windows-x64-setup.exe
```

> [!TIP] 第 0 步先定心：哪些功能 0 配置、免 API Key 直接可用？
> 行情总览全部 16 项视图（含盘中共振对比、国家队 ETF 观察、龙虎榜、两融与期指多空）、监控中心、短线连板、趋势题材、21 位游资心法原文以及个股「量化速览」，**全部零大模型调用**，装好即可直接打开使用。哪怕只配下面的飞书/钉钉机器人、不填大模型 Key，也能先用监控中心往手机发预警。

## 2. 获取大模型 API Key 并配置运行引擎（约 3 分钟） {#model-api}

当你需要跑 AI 个股买方排雷、持仓四维巡检、大 V 共识提炼、AI 总控台自动巡查叙事或 AI 对话时，进入「**系统设置 → 大模型和运行时配置**」。这一套配置会被所有 AI 模块共用。

![大模型和运行时配置图解与排坑](/images/blog/01-setup/llm-runtime-diagram.svg "系统设置中的大模型配置要点：选定运行引擎、建立多套模型 Profile、点击「获取模型列表」并执行「保存并测试连接」核验耗时。")

### ① 先去开放平台充一点小额 API 余额 {#configure-model}
> [!WARN] 新手踩坑第一名：网页版 / App 会员 ≠ API 余额
> 无论你买的是 DeepSeek App、Kimi 网页版还是 ChatGPT Plus，那些都属于消费端订阅，不能直接当 API Key 用。请前往对应模型服务商的「**开放平台**」充值 10–30 元小额余额即可跑很久：

| 服务商 | 开放平台入口 | API Base URL | 推荐模型填法 |
| --- | --- | --- | --- |
| **DeepSeek** | [DeepSeek 开放平台](https://platform.deepseek.com/) | `https://api.deepseek.com` | `deepseek-v4-pro`（或更快的 `deepseek-v4-flash`） |
| **Kimi（月之暗面）** | [Kimi 开放平台](https://platform.kimi.com/console) | `https://api.moonshot.cn/v1` | 点击「获取模型」从列表选择 |
| **其他兼容服务** | 通义千问 / MiniMax / 智谱 GLM / 硅基流动 / OpenAI / Anthropic | 按服务商官方文档填写 | 选对应服务商或「OpenAI 兼容接口」后点「获取模型」 |

### ② Hermes vs Codex（Beta）怎么选？
安装包已同时内置 **Hermes** 与 **Codex** 两套本机 Agent 运行时：
- **新手和国内模型首选 `Hermes`**：兼容性最广，支持标准 `Chat Completions` 协议，DeepSeek / Kimi / 通义千问 / 兼容接口开箱即稳。
- **按需选用 `Codex (Beta)`**：保存时客户端会自动检测接口是否支持 `Responses` 协议；若不支持会明确提示，切回 Hermes 即可，**投研能力完全一致**。

### ③ 老手强烈建议：建两套模型 Profile 高低搭配
点击「新增配置」可以保存多套模型方案，切换时无需重新输 Key：
1. **主力深度档**（例如 `deepseek-v4-pro` 或主力推理模型）：跑个股标准/深度买方排雷、持仓体检和大 V 每日共识。
2. **轻量快跑档**（例如 `deepseek-v4-flash` 或轻量模型）：跑大批量快筛、单篇大 V 帖子提炼或高频总控台巡查，能省下不少 Token。

填完 API Key 后，**先点「获取模型」再从列表选模型**（避免手敲拼错模型 ID），最后点「**保存并测试连接**」。看到绿色提示「`Agent 模型连接成功，耗时 xxxms`」就大功告成了。

## 3. 建一个「个人投研群」，接好飞书或钉钉推送（约 3 分钟） {#notifications}

盘中开会盯不了盘、晚上 22:00 懒得再开电脑看大 V 复盘，是个人投资者最容易漏掉纪律的时刻。在「**系统设置 → 钉钉与飞书机器人**」配好群推送，等于给工作台装上了手机触达通道。

![飞书与钉钉个人投研群通知闭环](/images/blog/01-setup/feishu-dingtalk-flow.svg "飞书/钉钉自定义机器人配置流程：承接监控预警、个股与持仓巡检、大 V 定时复盘三类通知，并自动遵守静默时段与分段限速。")

### 推荐做法：建一个只有你自己的「个人投研群」
在飞书或钉钉里拉一个单人内部群（或只放自己小号的群），命名为 `easy-stock 投研推送`，按 4 步接入：

1. **添加自定义机器人拿 Webhook**
   - **飞书**（也支持国际版 Lark）：群设置 → 群机器人 → 添加机器人 → 自定义机器人 → 复制 `https://open.feishu.cn/open-apis/bot/v2/hook/...` 地址。
   - **钉钉**：群设置 → 机器人 → 添加机器人 → 自定义 → 复制 `https://oapi.dingtalk.com/robot/send?access_token=...` 地址。
2. **配好安全校验（强烈建议开启加签）**
   - 若在飞书/钉钉侧勾选了「加签」，把签名密钥（钉钉通常以 `SEC` 开头）填进 easy-stock 的签名密钥框；
   - 若用了「自定义关键词」，把约定的关键词填进对应输入框，客户端发送每条消息时会自动带上；
   - 若同时启用 IP 白名单，记得放行本机公网出口 IP。
3. **先点「测试发送」，再勾「启用通知」保存**
   - 「测试发送」会直接用当前草稿发一条测试消息，不需要先保存也不需要先开开关；手机群里收到测试消息后，勾选「启用通知」，点「**仅保存通知配置**」（不依赖大模型配置）或右下角「保存设置」即可立即生效，无需重启软件。
4. **了解三类通知的节奏，避免被消息刷屏**
   - **监控中心预警**：在监控中心「触发与规则」里单独有总开关；**紧急级别立即发**，**提醒级别默认每 5 分钟合并成一条摘要**，且默认遵守北京时间 **23:00–08:30 静默时段**。
   - **个股研究 / 持仓巡检完成**：发送提炼后的完整 Markdown 结论（长报告自动拆段、每段间隔 3 秒送达），不推量化速览和手动取消的任务。
   - **大 V 定时复盘**：接入深交所交易日历，休市日不乱推。

> [!NOTE] 通知只在客户端运行期间发送
> easy-stock 是纯本机架构，没有云端代发服务器。任务结果先安全写入本地 SQLite，再通过独立队列推送；退出客户端后，积压队列不会在下次重启时补发旧消息。

## 4. 按需开通雪球、淘股吧、知识星球与 X 复盘授权（约 4 分钟） {#review-platforms}

如果你准备用 [第 10 篇的大 V 自动复盘与每日共识](/blog/daily-review-and-consensus/)，现在可以顺手把常用平台授权一并搞定；如果暂时只用看盘和个股研究，这一步可以随时回来补。

进入「**系统设置 → 大V复盘自动化**」：

### 雪球 / 淘股吧 / X（内置登录窗口，免手抄 Cookie）
1. 选择「雪球」「淘股吧」或「X」，点击「添加配置」，填写名称与每日同步时间，保持默认地址并保存。
2. 点击 **「打开登录窗口」**，在弹出的官方页面正常完成登录和验证码，随后点窗口右下角 **「我已完成登录」**。
3. 显示「已登录」即生效，登录过期时点一次「重新登录」即可。随后去「大V复盘日记 → 原文资料 → 自动订阅与每日同步」粘贴作者主页链接或 X 的 `@账号` 并点「立即同步」。

### 知识星球（内置官方 `zsxq-cli` 扫码授权） {#zsxq-x}
- 安装包已内置官方原生 CLI（无需装 Node.js/npm）。在「大V复盘自动化 → 知识星球」点 **「扫码授权」**，用知识星球 App 扫页面二维码（10 分钟有效），凭据由官方 CLI 存入**操作系统钥匙串**，easy-stock 不存明文 token。
- 读取权限由**星主按星球开通**：授权后去「大V复盘日记 → 自动订阅与每日同步」点 **「检测我的星球」**，只有标为「可同步」的星球才会拉取。

### 微信公众号 & 公开 X 帖子（免配置）
无需在设置里登录，直接去「大V复盘日记」顶部导入栏粘贴微信公众号文章链接或含 `/status/` 的 X 帖子链接即可清洗归档。

## 5. 本地隐私底线与常见问题排查 {#troubleshooting}

- **本机凭据隔离**：API Key、飞书/钉钉 Webhook 与加签密钥均以 `0600` 权限保存在本机配置文件，常规界面默认以圆点隐藏，仅点眼睛图标时走单独本机鉴权接口临时查看；留空保存不会覆盖原密钥。
- **常见报错 30 秒排查**：
  - **提示 `401 / 403`**：检查 API Key 是否完整复制、对应开放平台账户是否有可用 API 余额（不是网页会员）。
  - **提示模型不存在（`404`）**：在模型设置页重新点「获取模型」并从列表勾选当前有效模型 ID。
  - **登录状态识别失败**：确认在内置登录窗口中已完成官方验证码并进入已登录主页，再点「我已完成登录」。
  - **仍无法定位**：进入「**系统设置 → 运行日志 → 打开日志目录**」，日志写入前已自动脱敏隐藏密钥和登录凭据，可在 [GitHub Issues](https://github.com/jundizhou/easy-stock/issues/new/choose) 或 [QQ 群 422158208](https://qm.qq.com/q/lizlauc32U) 反馈（请勿公开 Key、密码或验证码）。

:::checklist 安装与首次配置自查清单（打勾即可进入下一篇）
- [ ] 已下载对应架构 `v2.0.3` 安装包并核对 SHA-256，打开免 Key 行情或个股「量化速览」确认数据源正常。
- [ ] （如需 AI 能力）已在大模型设置中点过「获取模型」与「保存并测试连接」，看到毫秒级成功提示。
- [ ] （如需手机提醒）已建好个人飞书/钉钉群、通过「测试发送」收到消息，并勾选「启用通知」保存。
- [ ] （如需大 V 复盘）已完成雪球/淘股吧/X 内置登录或知识星球扫码授权。
:::

配好底盘之后，下一篇我们正式进入工作台第一屏——不管你是盘前、盘中还是盘后打开软件，[第 02 篇：全天候 AI 总控台实战](/blog/ai-cockpit-all-day/) 会带你 3 分钟读懂全局态势。
