# 用 Google Flow (Veo 3.1) 制作 easy-stock 官网首页产品介绍片

官网首页已预先放好了 16:9 视频播放区、章节跳转条以及基于真实 v2.0.3 桌面截图制作的初版 45 秒实机导览视频（`public/video/easy-stock-intro.mp4`）。

由于 **Google Flow**（`https://labs.google/fx/tools/flow`）需要登录你的个人 Google 账号使用，下面已经为你准备好了**可直接上传的 16:9 标准参考帧**（`google-flow-kit/frames/`）和 **5 镜分镜提示词**，按步骤生成后替换进网站即可自动上线。

---

## 为什么这套分镜“去 AI 味”？

直接纯文字生成软件宣传片，模型很容易编出乱码 UI 和赛博蓝光特效。这里采用 **「实拍质感开场/收尾 + Frames-to-Video 锚定真实桌面截图」** 的混合做法：
- 风格基准：35mm 纪录片自然光、实木书桌、温暖克制（接近 Apple / Kinfolk 编辑风），**禁止**荧光蓝全息投影、漂浮数字雨、科幻粒子。
- 画面比例：`16:9`（横屏），单镜 `8s`，5 镜用 Flow 的 **SceneBuilder** 拼成约 `40–45s` 成片。
- 语音与环境声：Veo 3.1 支持原生同步音频，下面每镜都附了建议的旁白/自然声提示。

---

## 一、打开 Google Flow 并准备素材

1. 在 Chrome 登录 [Google Flow (`https://labs.google/fx/tools/flow`)](https://labs.google/fx/tools/flow)，新建项目命名为 `easy-stock-homepage`。
2. 提前把本目录 `frames/` 里的 6 张 1920×1080 标准 16:9 画面准备好：
   - `01-cockpit.png`（AI 总控台）
   - `02-stock-research.png`（个股买方估值与排雷）
   - `03-daily-review.png`（大 V 自动复盘与共识）
   - `04-portfolio-audit.png`（持仓四维体检）
   - `05-limit-up-ladder.png`（短线连板与情绪周期）
   - `06-valuation-canvas.png`（本地 AI 买方估值看板）

---

## 二、5 镜分镜脚本与可直接复制的 Prompt

### 镜头 1（00:00 – 00:08）：安静书桌开场 → 推近真实桌面端
- **模式**：`Frames to Video`（**End Frame** 上传 `frames/01-cockpit.png`）
- **Prompt（直接复制）**：
```text
Editorial live-action commercial shot on 35mm cinema lens, natural warm afternoon window light across a minimal walnut study desk, a silver laptop resting beside a ceramic tea cup and a linen notebook. The camera smoothly pushes forward from an over-the-shoulder angle straight into the laptop display until the screen cleanly fills the frame with the end frame interface. Calm, tactile, unhurried mood. Subtle ambient room tone, gentle wooden desk silence, no sci-fi effects, no glowing particles.
```
- **建议中文旁白（可直接在 Flow 音频或剪映补配）**：
  > 「平时看盘做研究，行情、财报和大 V 复盘散在十几个窗口里。」

---

### 镜头 2（00:08 – 00:16）：个股买方估值与排雷
- **模式**：`Frames to Video`（**Start Frame** 上传 `frames/01-cockpit.png`，**End Frame** 上传 `frames/02-stock-research.png`）
- **Prompt（直接复制）**：
```text
Clean, crisp screen-capture aesthetic transitioning smoothly from the cockpit dashboard to the stock research report screen. A subtle smooth camera glide settles squarely on the financial metrics, valuation framework, and risk checklist without distorting any Chinese text or numbers. Minimalist editorial product film style, crisp white light-mode UI, soft studio click sound when switching tabs, zero neon glow.
```
- **建议中文旁白**：
  > 「easy-stock 先在本地程序算清多期财报、单季拐点和估值区间，再交给大模型逐条核验支持依据和排雷项。」

---

### 镜头 3（00:16 – 00:24）：多平台大 V 自动复盘与共识
- **模式**：`Frames to Video`（**Start Frame** 上传 `frames/02-stock-research.png`，**End Frame** 上传 `frames/03-daily-review.png`）
- **Prompt（直接复制）**：
```text
Smooth, refined software showcase transition from the stock analysis screen into the daily post-market review consensus view. Gentle slow push-in emphasizing the clean four-layer market summary cards and original source links. Authentic desktop software clarity, sharp readable layout, calm understated pacing, subtle soft mechanical page transition sound.
```
- **建议中文旁白**：
  > 「关注的雪球、淘股吧、知识星球与公众号文章自动清洗归档，每晚汇总跨作者共识与分歧。」

---

### 镜头 4（00:24 – 00:32）：持仓四维体检与风险排查
- **模式**：`Frames to Video`（**Start Frame** 上传 `frames/03-daily-review.png`，**End Frame** 上传 `frames/04-portfolio-audit.png`）
- **Prompt（直接复制）**：
```text
Minimalist desktop product demonstration transitioning cleanly into the four-dimensional portfolio inspection workspace. Steady, balanced framing highlighting the four score bars and holding risk overview. Clean natural editorial documentary tone, high legibility, zero gimmicky animations.
```
- **建议中文旁白**：
  > 「A 股、港股和 ETF 持仓按四维固定权重体检，排查板块扎堆与相关性风险，只做研究参考，绝不自动下单。」

---

### 镜头 5（00:32 – 00:40）：买方估值画布 → 拉回静谧书桌收尾
- **模式**：`Frames to Video`（**Start Frame** 上传 `frames/06-valuation-canvas.png`）
- **Prompt（直接复制）**：
```text
Starting full-frame on the clean buy-side valuation canvas UI, the camera gently pulls back to reveal the laptop sitting calmly on the warm walnut desk in soft morning sunlight. A quiet, trustworthy finish emphasizing local privacy and clarity. Shot on 35mm film, warm neutral tones, subtle warm piano chord fading out softly, no floating text or artificial holograms.
```
- **建议中文旁白**：
  > 「数据留在你的电脑，每条结论都能点回原文。easy-stock，支持 macOS 与 Windows。」

---

## 三、把 Google Flow 导出的成片一键换上官网首页

1. 在 Google Flow 的 **SceneBuilder** 把 5 段拼好并导出为 `1080p` 或 `720p` MP4（建议压缩到 `3–8 MB`，保证国内手机端秒开）。
2. 在终端执行下面这几行命令即可自动上线到 `https://easy-stock.org`：

```bash
cd /Users/jundi/GolandProjects/easy-stock-website

# 替换官网首页视频（把路径换成你从 Google Flow 下载的 MP4）
cp ~/Downloads/easy-stock-flow.mp4 public/video/easy-stock-intro.mp4

# 可选：若成片超过 10MB，用 ffmpeg 压到 720p + faststart（手机边下边播更快）
# ffmpeg -i ~/Downloads/easy-stock-flow.mp4 -vf "scale=1280:-2" -c:v libx264 -crf 24 -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 128k public/video/easy-stock-intro.mp4

# 提交并推送，GitHub Actions 约 25 秒自动发布上线
git add public/video/easy-stock-intro.mp4
git commit -m "chore: update homepage intro video from Google Flow"
git push origin main
```

如果 Google Flow 成片的章节时间点有变动（例如 40 秒按 `0 / 8 / 16 / 24 / 32` 秒分镜），同步改一下 `index.html` 和 `en/index.html` 里 `data-chapter-time` 的数字即可。
