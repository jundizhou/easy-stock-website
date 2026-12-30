import asyncio
import json
import os
import re
import shutil
import subprocess
import tempfile
import edge_tts
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
dl_dir = "/Users/jundi/.t3/userdata/server-browser/downloads/3b5680285a96f7ae542285262b1f40039ace291fe01d7afa881353b1b020b736"
clip1_raw = os.path.join(dl_dir, "8e8cec27-d447-492d-bb18-76cc232cbfd4")
clip2_raw = os.path.join(dl_dir, "0e36055a-de9e-4168-a8fd-5ac001750870")
img_dir = "/Users/jundi/GolandProjects/easy-stock-website/public/images"
out_dir = "/Users/jundi/GolandProjects/easy-stock-website/public/video"
kit_dir = "/Users/jundi/GolandProjects/easy-stock-website/google-flow-kit"
scratch = "/Users/jundi/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/99a365e7-05bc-4175-acac-bd8d8cbba726/scratch"
os.makedirs(out_dir, exist_ok=True)
os.makedirs(scratch, exist_ok=True)

W, H, FPS = 1920, 1080, 60
VOICE = "zh-CN-YunxiNeural"
RATE = "-2%"
PITCH = "-5Hz"

# Opening uses a cinematic L-cut:
# 0.00s - 7.95s: Google Flow opening clip at TRUE 1.0x native speed (60fps optical-flow interpolated)
#   - open_part1 plays over sunlit desk -> MacBook glide (0.35s - ~5.4s)
#   - open_part2 starts right as camera settles on MacBook (~5.7s) and smoothly carries across the
#     0.80s (48-frame 60fps!) cross-dissolve into native 1080p 01 AI 总控台!
BEATS = [
    {
        "id": "open_p1",
        "kind": "open_p1",
        "tag": "",
        "spoken": "用大模型做A股投研，最怕漏口径、编数字，还没法核对出处。",
        "subtitles": [
            ("用大模型做 A 股投研，最怕漏口径、编数字，还没法核对出处", None),
        ],
        "en_sub": "A-share AI research fails when models miss accounting rules or invent numbers.",
    },
    {
        "id": "open_p2",
        "kind": "open_p2",
        "tag": "01 AI 总控台",
        "spoken": "这就是 easy-stock，先算清事实、再交叉核验的A股智能投研工作台。",
        "subtitles": [
            ("这就是 easy-stock，先算清事实、再交叉核验的 A 股 AI 投研工作台", None),
        ],
        "en_sub": "Meet easy-stock: an evidence-grounded AI equity research workbench for China A-shares.",
    },
    {
        "id": "cockpit",
        "kind": "ui",
        "img": "readme-ai-dashboard-2026-12.webp",
        "tag": "01 AI 总控台",
        "chapter": ("AI 总控台", "AI Cockpit"),
        "spoken": "打开先看总控台，盘前盘中盘后自动巡查，六路数据源状态、情绪走势和持仓风险一屏看完，每条数字都标清出处。",
        "subtitles": [
            ("打开先看 AI 总控台，盘前盘中盘后自动巡查", "六路"),
            ("六路数据源、情绪走势与持仓风险一屏看完", None),
        ],
        "en_sub": "Start in the AI Cockpit: scheduled patrols, 6-provider data health, sentiment trends, and portfolio risk alerts.",
    },
    {
        "id": "stock",
        "kind": "ui",
        "img": "readme-stock-analysis-2026-12.webp",
        "tag": "02 AI 个股研报",
        "chapter": ("AI 个股估值排雷", "AI Stock Valuation"),
        "spoken": "研究A股个股时，先由本地程序把近四个季度的营收拐点、毛利率和净现金算死，不让大模型猜数，再给出三情景估值区间、技术压力位和排雷清单。",
        "subtitles": [
            ("程序先算死近 4 季拐点、毛利率与净现金，不让模型猜数", "再给出"),
            ("再由 AI 给出三情景估值区间、技术压力位与排雷清单", None),
        ],
        "en_sub": "Deterministic code computes 4-quarter inflections and net cash first, then AI delivers 3-scenario valuation, resistance anchors, and red flags.",
    },
    {
        "id": "review_diary",
        "kind": "ui",
        "img": "readme-auto-review-2026-12.webp",
        "tag": "03 AI 大 V 复盘",
        "chapter": ("AI 大 V 共识与复盘", "AI Reviews"),
        "spoken": "关注的雪球、淘股吧、知识星球、X 和公众号复盘，会自动同步清洗，里面也内置了个人复盘日记。",
        "subtitles": [
            ("雪球、淘股吧、知识星球、X 与公众号自动清洗归档", "里面"),
            ("内置个人 Markdown 复盘日记，草稿本地防丢", None),
        ],
        "en_sub": "Syncs Xueqiu, TaoGuba, Knowledge Planet, X, and WeChat posts automatically alongside a local Markdown journal.",
    },
    {
        "id": "review_consensus",
        "kind": "ui",
        "img": "readme-daily-consensus-2026-12.webp",
        "tag": "03 AI 每日共识",
        "spoken": "跨作者理出今天的共识、分歧和次日验证点，还能一键推演持仓的明日预期，按交易日历定时推到飞书或钉钉群。",
        "subtitles": [
            ("AI 跨作者提炼共识、分歧与验证点，推演持仓明日预期", "按交易"),
            ("按深交所交易日历，定时卡片推送至飞书或钉钉群", None),
        ],
        "en_sub": "AI extracts cross-author consensus, next-day portfolio expectations, and pushes card digests to Feishu or DingTalk on trading days.",
    },
    {
        "id": "portfolio_inspect",
        "kind": "ui",
        "img": "readme-portfolio-inspection-2026-12.webp",
        "tag": "04 AI 持仓巡检",
        "chapter": ("AI 持仓体检调仓", "AI Portfolio Audit"),
        "spoken": "把持仓放进来，四维固定权重体检，能一眼看出几只股票是不是其实在赌同一条主线。",
        "subtitles": [
            ("AI 四维固定权重体检，一眼排查隐性同板块扎堆与相关性", None),
        ],
        "en_sub": "Fixed-weight 4D AI portfolio audit spots hidden sector crowding and cross-holding correlation immediately.",
    },
    {
        "id": "portfolio_opt",
        "kind": "ui",
        "img": "readme-portfolio-optimization-2026-12.webp",
        "tag": "04 AI 调仓对比",
        "spoken": "对比调整仓位前后的风险，但只做研究参考，绝不接入实盘下单。",
        "subtitles": [
            ("同口径对比调仓前后的仓位风险，只做研究，绝不自动下单", None),
        ],
        "en_sub": "Compares original vs. proposed rebalancing under locked exposure bounds — research only, never places orders.",
    },
    {
        "id": "market_overview",
        "kind": "ui",
        "img": "readme-market-overview-2026-12.webp",
        "tag": "05 行情与共振",
        "chapter": ("资金共振与盯盘", "Flows & Monitor"),
        "spoken": "行情总览内置十六项A股市场和资金视图：盘中与日K四维共振扫描、国家队宽基资金流、龙虎榜、两融余额，以及期指机构多空单；免密钥直接看，每一页也能一键交给大模型深度解读。",
        "subtitles": [
            ("行情总览 16 项视图：盘中/日 K 共振、国家队资金与龙虎榜", "免密钥"),
            ("免 API Key 直接看，任意页面可一键「交给 AI 解读」", None),
        ],
        "en_sub": "16 A-share Market Overview views — 4D resonance scans, National Team flows, Dragon-Tiger list & futures — with one-click Ask AI.",
    },
    {
        "id": "monitor",
        "kind": "ui",
        "img": "readme-monitor-2026-12.webp",
        "tag": "06 监控中心",
        "spoken": "监控中心帮你盯盘：智能雷达自动给关注仓和持仓打净分，叠加交易所异动口径与自定义价格预警，触发立刻弹出桌面提醒。",
        "subtitles": [
            ("监控中心智能雷达自动评估关注仓与持仓净分", "叠加"),
            ("叠加交易所异动口径与价格规则，触发即弹出桌面与群提醒", None),
        ],
        "en_sub": "Monitoring Center scores holdings and watchlists via Intelligent Radar, tracks exchange abnormal thresholds, and sends live alerts.",
    },
    {
        "id": "short_term",
        "kind": "ui",
        "img": "readme-short-term-2026-12.webp",
        "tag": "07 短线连板",
        "chapter": ("连板、心法与双引擎", "Ladder, Playbooks & Agents"),
        "spoken": "短线连板把涨停梯队、主线拆解、晋级率和情绪周期时间轴放到同屏。",
        "subtitles": [
            ("短线连板：涨停梯队、主线拆解、晋级率与情绪周期曲线", None),
        ],
        "en_sub": "Limit-Up Ladder tracks consecutive boards, mainline breakdown, promotion rates, and sentiment history.",
    },
    {
        "id": "theme_radar",
        "kind": "ui",
        "img": "readme-theme-radar-2026-12.webp",
        "tag": "07 趋势题材",
        "spoken": "趋势题材展示主线强度、上涨宽度和等权题材指数K线。",
        "subtitles": [
            ("趋势题材：主线强度排行、上涨宽度与等权题材指数 K 线", None),
        ],
        "en_sub": "Theme Radar ranks mainline strength, breadth, and equal-weight sector index candlesticks.",
    },
    {
        "id": "trading_mastery",
        "kind": "ui",
        "img": "readme-trading-mastery-2026-12.webp",
        "tag": "08 游资心法",
        "spoken": "游资心法库收录了二十一位知名游资的原文资料与深度研读报告，也能同步给本地助手对照学习。",
        "subtitles": [
            ("游资心法库收录 21 位游资原文与深度研读报告", "也能"),
            ("支持沉淀学习笔记，并同步至 AI Agent 知识库", None),
        ],
        "en_sub": "21 classic A-share trader playbooks with structured study reports synced into your AI Agent knowledge base.",
    },
    {
        "id": "ai_chat",
        "kind": "ui",
        "img": "readme-ai-chat-2026-12.webp",
        "tag": "09 AI 对话看板",
        "spoken": "填上你自己的模型密钥，内置双运行时支持技能和 MCP 扩展，能直接画出买方分部估值卡片，并且配套独立的用量统计账本，每一笔消耗都透明可查。",
        "subtitles": [
            ("内置 Hermes + Codex 双引擎，生成 SOTP 买方估值卡片", "并且"),
            ("支持 Skills、MCP 与分模块 Token 统计账本，消耗透明可查", None),
        ],
        "en_sub": "Bundled Hermes & Codex dual runtimes with Skills, MCP, exportable SOTP valuation cards, and a per-module Token Usage ledger.",
    },
    {
        "id": "close",
        "kind": "flow_close",
        "tag": "",
        "spoken": "持仓、日记和密钥全留本机。访问 easy-stock 点 org，开启你的A股智能投研工作台。",
        "subtitles": [
            ("持仓、日记与密钥全留本机硬盘", "访问"),
            ("访问 easy-stock.org，开启你的 A 股 AI 投研工作台", None),
        ],
        "en_sub": "Holdings, journals, and keys stay on your disk. Visit easy-stock.org to start.",
    },
]


def probe_duration(path):
    p = subprocess.run([ffmpeg, "-i", path], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", p.stderr)
    if not m:
        raise RuntimeError(f"Cannot probe {path}")
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


def load_font(size, bold=False):
    candidates = [
        "/System/Library/Fonts/PingFang.ttc",
        "/System/Library/Fonts/STHeiti Medium.ttc",
        "/System/Library/Fonts/Hiragino Sans GB.ttc",
    ]
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size, index=2 if (bold and path.endswith("PingFang.ttc")) else 0)
            except Exception:
                try:
                    return ImageFont.truetype(path, size)
                except Exception:
                    pass
    return ImageFont.load_default()


# 1080p proportional editorial fonts (1.5x of 720p)
font_tag = load_font(24, bold=True)
font_ui_sub = load_font(35, bold=True)
font_wm = load_font(20, bold=False)
font_cinema_sub = load_font(36, bold=True)
font_end_title = load_font(32, bold=True)
font_end_sub = load_font(22, bold=False)


async def synth_one(b, tmp):
    raw_mp3 = os.path.join(tmp, f"tts_raw_{b['id']}.mp3")
    clean_wav = os.path.join(tmp, f"tts_{b['id']}.wav")
    words = []
    for attempt in range(4):
        try:
            words = []
            comm = edge_tts.Communicate(b["spoken"], voice=VOICE, rate=RATE, pitch=PITCH, boundary="WordBoundary")

            async def fetch():
                with open(raw_mp3, "wb") as f:
                    async for chunk in comm.stream():
                        if chunk["type"] == "audio":
                            f.write(chunk["data"])
                        elif chunk["type"] == "WordBoundary":
                            words.append({"start": chunk["offset"] / 1e7, "dur": chunk["duration"] / 1e7, "text": chunk["text"]})

            await asyncio.wait_for(fetch(), timeout=25)
            if os.path.getsize(raw_mp3) > 1000:
                break
        except Exception as e:
            print(f"Retry {attempt+1} for {b['id']}: {e}", flush=True)
            await asyncio.sleep(1.0)
    else:
        raise RuntimeError(f"TTS failed for {b['id']}")

    subprocess.run([
        ffmpeg, "-y", "-i", raw_mp3,
        "-af",
        "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,"
        "areverse,silenceremove=start_periods=1:start_silence=0.08:start_threshold=-45dB,areverse,"
        "highpass=f=80,equalizer=f=200:width_type=q:w=1.2:g=2.0,"
        "equalizer=f=4200:width_type=q:w=1.4:g=-2.8,equalizer=f=7500:width_type=q:w=1.2:g=-1.8,"
        "acompressor=threshold=-18dB:ratio=2.2:attack=15:release=140,"
        "aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo",
        clean_wav,
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    dur = probe_duration(clean_wav)
    cues = []
    cur_start = 0.0
    for idx, (sub_text, split_marker) in enumerate(b["subtitles"]):
        if split_marker is None:
            cues.append((cur_start, dur, sub_text))
        else:
            split_t = None
            acc = ""
            for w in words:
                acc += w["text"]
                if split_marker in acc:
                    split_t = max(cur_start + 0.4, w["start"] - 0.06)
                    break
            if split_t is None or split_t >= dur - 0.3:
                total_chars = sum(len(s[0]) for s in b["subtitles"])
                done_chars = sum(len(s[0]) for s in b["subtitles"][:idx + 1])
                split_t = dur * (done_chars / total_chars)
            cues.append((cur_start, split_t, sub_text))
            cur_start = split_t
    return b["id"], {"wav": clean_wav, "dur": dur, "cues": cues}


async def synth_all(tmp):
    sem = asyncio.Semaphore(5)

    async def wrapped(b):
        async with sem:
            return await synth_one(b, tmp)

    return dict(await asyncio.gather(*(wrapped(b) for b in BEATS)))


def render_ui_frame(img_name, tag, sub_text, out_png):
    canvas = Image.new("RGB", (W, H), (250, 249, 246))
    raw = Image.open(os.path.join(img_dir, img_name)).convert("RGB")
    bar_h = 104
    box_w, box_h = W - 64, H - 28 - bar_h
    scale = min(box_w / raw.width, box_h / raw.height)
    nw, nh = int(round(raw.width * scale)), int(round(raw.height * scale))
    resized = raw.resize((nw, nh), Image.Resampling.LANCZOS)
    ox, oy = (W - nw) // 2, 22 + (box_h - nh) // 2
    d = ImageDraw.Draw(canvas)
    d.rounded_rectangle([ox - 2, oy - 2, ox + nw + 2, oy + nh + 2], radius=12, outline=(224, 220, 212), width=2)
    canvas.paste(resized, (ox, oy))
    bar_y = H - bar_h
    d.line([(32, bar_y), (W - 32, bar_y)], fill=(230, 226, 219), width=2)
    tb = d.textbbox((0, 0), tag, font=font_tag)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    pill_h = 46
    pill_x0, pill_y0 = 36, bar_y + (bar_h - pill_h) // 2
    pill_x1, pill_y1 = pill_x0 + tw + 30, pill_y0 + pill_h
    d.rounded_rectangle([pill_x0, pill_y0, pill_x1, pill_y1], radius=8, fill=(27, 94, 70))
    d.text((pill_x0 + 15, pill_y0 + (pill_h - th) // 2 - tb[1]), tag, font=font_tag, fill=(250, 249, 246))
    if sub_text:
        sb = d.textbbox((0, 0), sub_text, font=font_ui_sub)
        sw, sh = sb[2] - sb[0], sb[3] - sb[1]
        right_edge = W - 216
        avail_left = pill_x1 + 26
        sx = avail_left + max(0, (right_edge - avail_left - sw) // 2)
        sy = bar_y + (bar_h - sh) // 2 - sb[1]
        d.text((sx, sy), sub_text, font=font_ui_sub, fill=(20, 20, 19))
    wm = "easy-stock v2.0.3"
    wb = d.textbbox((0, 0), wm, font=font_wm)
    d.text((W - 36 - (wb[2] - wb[0]), bar_y + (bar_h - (wb[3] - wb[1])) // 2 - wb[1]), wm, font=font_wm, fill=(134, 132, 126))
    canvas.save(out_png)


def render_cinema_sub_png(sub_text, out_png):
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    sb = d.textbbox((0, 0), sub_text, font=font_cinema_sub)
    sw, sh = sb[2] - sb[0], sb[3] - sb[1]
    pad_x, pad_y = 32, 18
    bw, bh = sw + pad_x * 2, sh + pad_y * 2
    x0, y0 = (W - bw) // 2, H - bh - 42
    d.rounded_rectangle([x0, y0, x0 + bw, y0 + bh], radius=12, fill=(20, 20, 19, 194), outline=(255, 255, 255, 28), width=2)
    d.text((x0 + pad_x - sb[0], y0 + pad_y - sb[1]), sub_text, font=font_cinema_sub, fill=(250, 249, 246, 255))
    overlay.save(out_png)


def render_end_badge_png(out_png):
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    x0, y0, x1, y1 = 60, H - 156, 860, H - 48
    d.rounded_rectangle([x0, y0, x1, y1], radius=14, fill=(250, 249, 246, 238), outline=(218, 214, 206, 255), width=2)
    d.rounded_rectangle([x0 + 20, y0 + 20, x0 + 26, y1 - 20], radius=3, fill=(27, 94, 70, 255))
    d.text((x0 + 44, y0 + 18), "easy-stock.org", font=font_end_title, fill=(20, 20, 19, 255))
    d.text((x0 + 44, y0 + 62), "v2.0.3 · 面向 A 股的 AI 投研工作台 · macOS & Windows", font=font_end_sub, fill=(92, 90, 84, 255))
    overlay.save(out_png)


def fmt_vtt_time(sec):
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h:02d}:{m:02d}:{s:06.3f}"


def main():
    with tempfile.TemporaryDirectory() as tmp:
        print("1/6 Synthesizing clean Chinese voiceovers...", flush=True)
        tts_map = asyncio.run(synth_all(tmp))
        for k in ("open_p1", "open_p2", "market_overview", "close"):
            print(f"  TTS {k}: {tts_map[k]['dur']:.2f}s", flush=True)
            subprocess.run([
                ffmpeg, "-y", "-i", tts_map[k]["wav"], "-c:a", "libmp3lame", "-b:a", "192k",
                os.path.join(scratch, f"v3_check_{k}.mp3")
            ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        # 2/6 Optical-flow 60fps conversion of BOTH raw Google Flow clips at TRUE 1.0x native speed (ZERO slowdown judder!)
        print("2/6 Optical-flow interpolating Flow clips to native-speed 1080p60...", flush=True)
        clip1_60 = os.path.join(tmp, "clip1_60.mp4")
        clip2_60 = os.path.join(tmp, "clip2_60.mp4")
        for src_clip, dst_clip in [(clip1_raw, clip1_60), (clip2_raw, clip2_60)]:
            subprocess.run([
                ffmpeg, "-y", "-i", src_clip,
                "-vf", f"trim=0:7.95,setpts=PTS-STARTPTS,minterpolate=fps={FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,"
                       f"scale={W}:{H}:flags=lanczos:force_original_aspect_ratio=decrease,"
                       f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p",
                "-af", "atrim=0:7.95,asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo",
                "-c:v", "libx264", "-preset", "medium", "-crf", "15", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "192k", dst_clip
            ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        # 3/6 Build Opening segment (7.95s native speed, 60fps, smooth cinema subtitle for open_p1 + lead into open_p2)
        print("3/6 Building 60fps opening & closing segments...", flush=True)
        open_dur = probe_duration(clip1_60)
        p1_start = 0.35
        p1_dur = tts_map["open_p1"]["dur"]
        p2_start = round(p1_start + p1_dur + 0.32, 3)
        p2_dur = tts_map["open_p2"]["dur"]
        p2_end = p2_start + p2_dur
        print(f"  Opening timeline: clip={open_dur:.2f}s, p1={p1_start:.2f}-{p1_start+p1_dur:.2f}s, p2={p2_start:.2f}-{p2_end:.2f}s", flush=True)

        open_sub1_png = os.path.join(tmp, "open_sub1.png")
        open_sub2_png = os.path.join(tmp, "open_sub2.png")
        render_cinema_sub_png(BEATS[0]["subtitles"][0][0], open_sub1_png)
        render_cinema_sub_png(BEATS[1]["subtitles"][0][0], open_sub2_png)

        xf_open = 0.80  # 48 silky frames at 60fps!
        open_mp4 = os.path.join(tmp, "seg_open.mp4")
        subprocess.run([
            ffmpeg, "-y", "-i", clip1_60,
            "-loop", "1", "-t", f"{open_dur:.3f}", "-i", open_sub1_png,
            "-loop", "1", "-t", f"{open_dur:.3f}", "-i", open_sub2_png,
            "-filter_complex",
            f"[0:v]format=rgba[b];"
            f"[1:v]format=rgba,fade=t=in:st={p1_start:.3f}:d=0.20:alpha=1,fade=t=out:st={p1_start+p1_dur:.3f}:d=0.20:alpha=1[s1];"
            f"[2:v]format=rgba,fade=t=in:st={p2_start:.3f}:d=0.20:alpha=1,fade=t=out:st={open_dur-xf_open:.3f}:d=0.25:alpha=1[s2];"
            f"[b][s1]overlay=0:0:shortest=1[v1];"
            f"[v1][s2]overlay=0:0:shortest=1,trim=0:{open_dur:.3f},setpts=PTS-STARTPTS,format=yuv420p[vfinal];"
            f"[0:a]afade=t=in:st=0:d=0.35[amb]",
            "-map", "[vfinal]", "-map", "[amb]",
            "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", open_mp4
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        # Fresh crisp 1080p poster from 0.40s
        poster_png = os.path.join(tmp, "poster.png")
        subprocess.run([ffmpeg, "-y", "-ss", "0.40", "-i", clip1_60, "-frames:v", "1", poster_png],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        Image.open(poster_png).save(os.path.join(out_dir, "intro-poster.webp"), "WEBP", quality=90, method=6)

        # 4/6 Build all 12 UI segments at 1080p 60fps
        # Note: The first UI segment (cockpit) absorbs the tail of open_p2 cleanly after the 0.80s dissolve!
        print("4/6 Building 12 native 1080p60 UI screens with 36-frame smooth dissolves...", flush=True)
        d_open = probe_duration(open_mp4)
        off1 = round(d_open - xf_open, 3)
        p2_tail_on_ui = max(0.0, p2_end - off1)

        ui_beats = [b for b in BEATS if b["kind"] == "ui"]
        xf_ui = 0.60  # 36 silky frames per transition at 60fps!
        ui_seg_files, ui_voice_schedule, ui_chapter_times = [], [], []
        cur_ui_t = 0.0

        for i, b in enumerate(ui_beats):
            info = tts_map[b["id"]]
            if i == 0:
                lead_pad = round(p2_tail_on_ui + 0.55, 2)
            else:
                lead_pad = 0.42
            tail_pad = 0.50
            seg_dur = round(lead_pad + info["dur"] + tail_pad, 2)
            if "chapter" in b:
                ui_chapter_times.append((cur_ui_t, b["chapter"][0], b["chapter"][1]))
            ui_voice_schedule.append((b["id"], cur_ui_t + lead_pad, info["wav"], info["dur"], b["en_sub"]))

            base_png = os.path.join(tmp, f"ui_base_{b['id']}.png")
            first_caption = BEATS[1]["subtitles"][0][0] if i == 0 else ""
            render_ui_frame(b["img"], b["tag"], first_caption, base_png)
            cmd_seg = [ffmpeg, "-y", "-loop", "1", "-t", f"{seg_dur:.3f}", "-i", base_png]
            fc_seg = [f"[0:v]fps={FPS},format=rgba[b0]"]
            prev = "[b0]"

            for cidx, (cs, ce, ctext) in enumerate(info["cues"]):
                full_png = os.path.join(tmp, f"ui_sub_{b['id']}_{cidx}.png")
                render_ui_frame(b["img"], b["tag"], ctext, full_png)
                cmd_seg += ["-loop", "1", "-t", f"{seg_dur:.3f}", "-i", full_png]
                if i == 0 and cidx == 0:
                    t0 = max(0.0, lead_pad - 0.12)
                else:
                    t0 = 0.0 if cidx == 0 else (lead_pad + cs)
                t1 = seg_dur if cidx == len(info["cues"]) - 1 else (lead_pad + ce)
                nxt = f"[b{cidx+1}]"
                fc_seg.append(f"{prev}[{cidx+1}:v]overlay=0:0:enable='between(t,{t0:.3f},{t1:.3f})'{nxt}")
                prev = nxt

            fc_seg.append(f"{prev}format=yuv420p[vout]")
            seg_mp4 = os.path.join(tmp, f"ui_{b['id']}.mp4")
            subprocess.run(cmd_seg + [
                "-filter_complex", ";".join(fc_seg), "-map", "[vout]",
                "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-pix_fmt", "yuv420p", seg_mp4
            ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            real_seg_dur = probe_duration(seg_mp4)
            ui_seg_files.append((seg_mp4, real_seg_dur))
            cur_ui_t += real_seg_dur - xf_ui

        # Crossfade all 12 UI segments at 60fps
        cmd_ui = [ffmpeg, "-y"]
        for smp4, _ in ui_seg_files:
            cmd_ui += ["-i", smp4]
        fc_ui = []
        cum = ui_seg_files[0][1]
        prev = "[0:v]"
        for i in range(1, len(ui_seg_files)):
            off = round(cum - xf_ui, 3)
            lbl = f"[u{i}]"
            fc_ui.append(f"{prev}[{i}:v]xfade=transition=fade:duration={xf_ui}:offset={off:.3f}{lbl}")
            prev = lbl
            cum = off + ui_seg_files[i][1]
        ui_video_only = os.path.join(tmp, "seg_ui_v.mp4")
        subprocess.run(cmd_ui + [
            "-filter_complex", ";".join(fc_ui), "-map", prev,
            "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", ui_video_only
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        ui_dur = probe_duration(ui_video_only)

        # Warm ambient bed under UI section (looped smoothly from Flow ambient audio)
        ui_full_mp4 = os.path.join(tmp, "seg_ui.mp4")
        subprocess.run([
            ffmpeg, "-y", "-i", ui_video_only, "-stream_loop", "-1", "-i", clip1_raw,
            "-filter_complex",
            f"[1:a]atrim=1.5:6.5,asetpts=PTS-STARTPTS,aloop=loop=-1:size=240000,atrim=0:{ui_dur:.3f},asetpts=PTS-STARTPTS,"
            f"lowpass=f=2800,volume=0.45,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a]",
            "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", f"{ui_dur:.3f}", ui_full_mp4
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        # Closing segment at TRUE 1.0x native speed (7.95s, 60fps!) + clean end-badge hold if needed (<= 1.0s gentle hold at end)
        close_native = probe_duration(clip2_60)
        close_lead = 0.45
        close_vo_dur = tts_map["close"]["dur"]
        close_dur = max(close_native, round(close_lead + close_vo_dur + 1.55, 2))
        extra_hold = max(0.0, round(close_dur - close_native, 3))
        print(f"  Closing timeline: native={close_native:.2f}s, vo={close_vo_dur:.2f}s, total={close_dur:.2f}s, end_hold={extra_hold:.2f}s", flush=True)

        badge_png = os.path.join(tmp, "end_badge.png")
        render_end_badge_png(badge_png)
        close_inputs = [ffmpeg, "-y", "-i", clip2_60]
        if extra_hold > 0.02:
            close_fc = [f"[0:v]tpad=stop_mode=clone:stop_duration={extra_hold:.3f},format=rgba[cbase]"]
        else:
            close_fc = ["[0:v]format=rgba[cbase]"]
        prev_c = "[cbase]"
        last_sub_end = 0.0
        for idx, (cs, ce, ctext) in enumerate(tts_map["close"]["cues"]):
            spng = os.path.join(tmp, f"close_sub_{idx}.png")
            render_cinema_sub_png(ctext, spng)
            close_inputs += ["-loop", "1", "-t", f"{close_dur:.3f}", "-i", spng]
            t0 = close_lead + cs
            t1 = close_lead + ce + (0.15 if idx == len(tts_map["close"]["cues"]) - 1 else 0.0)
            last_sub_end = t1
            out_c = f"[cv{idx}]"
            close_fc.append(f"{prev_c}[{idx+1}:v]overlay=0:0:enable='between(t,{t0:.3f},{t1:.3f})'{out_c}")
            prev_c = out_c
        badge_in = round(min(last_sub_end + 0.12, close_dur - 1.25), 2)
        badge_idx = len(tts_map["close"]["cues"]) + 1
        close_inputs += ["-loop", "1", "-t", f"{close_dur:.3f}", "-i", badge_png]
        close_fc.append(f"[{badge_idx}:v]format=rgba,fade=t=in:st={badge_in:.2f}:d=0.45:alpha=1[badge]")
        close_fc.append(f"{prev_c}[badge]overlay=0:0:shortest=1,trim=0:{close_dur:.3f},setpts=PTS-STARTPTS,format=yuv420p[vfinal]")
        close_fc.append(
            f"[0:a]apad=whole_dur={close_dur:.3f},atrim=0:{close_dur:.3f},asetpts=PTS-STARTPTS,"
            f"afade=t=out:st={close_dur-1.4:.2f}:d=1.4[amb]"
        )
        close_mp4 = os.path.join(tmp, "seg_close.mp4")
        subprocess.run(close_inputs + [
            "-filter_complex", ";".join(close_fc), "-map", "[vfinal]", "-map", "[amb]",
            "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", close_mp4
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        # 5/6 Stitch Open -> UI -> Close with 48-frame (0.80s) 60fps silky dissolves
        print("5/6 Stitching full 1080p60 high-bitrate master...", flush=True)
        d_open = probe_duration(open_mp4)
        d_ui = probe_duration(ui_full_mp4)
        d_close = probe_duration(close_mp4)
        xf_close = 0.75
        off1 = round(d_open - xf_open, 3)
        off2 = round(off1 + d_ui - xf_close, 3)
        total_dur = round(off2 + d_close, 3)

        master_v_amb = os.path.join(tmp, "master_v_amb.mp4")
        subprocess.run([
            ffmpeg, "-y", "-i", open_mp4, "-i", ui_full_mp4, "-i", close_mp4,
            "-filter_complex",
            f"[0:v][1:v]xfade=transition=fade:duration={xf_open}:offset={off1:.3f}[v01];"
            f"[v01][2:v]xfade=transition=fade:duration={xf_close}:offset={off2:.3f},format=yuv420p[vout];"
            f"[0:a][1:a]acrossfade=d={xf_open}:c1=tri:c2=tri[a01];"
            f"[a01][2:a]acrossfade=d={xf_close}:c1=tri:c2=tri[aout]",
            "-map", "[vout]", "-map", "[aout]",
            "-c:v", "libx264", "-profile:v", "high", "-level:v", "4.2",
            "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", master_v_amb
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        # 6/6 Mix voiceover + ducked ambient bed + generate English VTT + chapter timestamps
        print("6/6 Mixing studio audio and exporting master...", flush=True)
        voice_events = [
            ("open_p1", p1_start, tts_map["open_p1"]["wav"], tts_map["open_p1"]["dur"], BEATS[0]["en_sub"]),
            ("open_p2", p2_start, tts_map["open_p2"]["wav"], tts_map["open_p2"]["dur"], BEATS[1]["en_sub"]),
        ]
        for bid, rel_t, wav, vdur, en_sub in ui_voice_schedule:
            voice_events.append((bid, off1 + rel_t, wav, vdur, en_sub))
        voice_events.append(("close", off2 + close_lead, tts_map["close"]["wav"], tts_map["close"]["dur"], BEATS[-1]["en_sub"]))

        en_vtt_path = os.path.join(out_dir, "easy-stock-intro.en.vtt")
        with open(en_vtt_path, "w", encoding="utf-8") as vf:
            vf.write("WEBVTT\n\n")
            for bid, gs, _, vdur, en_sub in voice_events:
                vf.write(f"{fmt_vtt_time(gs)} --> {fmt_vtt_time(gs + vdur + 0.15)}\n{en_sub}\n\n")

        chapters = [(0, "AI 总控台", "AI Cockpit")]
        for rel_t, zh_lbl, en_lbl in ui_chapter_times:
            if zh_lbl != "AI 总控台":
                chapters.append((int(round(off1 + rel_t)), zh_lbl, en_lbl))
        print("CHAPTERS_JSON:", json.dumps(chapters, ensure_ascii=False), flush=True)

        cmd_vo = [ffmpeg, "-y"]
        fc_vo, mix_lbls = [], []
        for idx, (bid, gs, wav, _, _) in enumerate(voice_events):
            cmd_vo += ["-i", wav]
            ms = int(round(gs * 1000))
            lbl = f"[vo{idx}]"
            fc_vo.append(f"[{idx}:a]adelay={ms}|{ms},apad=whole_dur={total_dur:.3f}{lbl}")
            mix_lbls.append(lbl)
        fc_vo.append(f"{''.join(mix_lbls)}amix=inputs={len(mix_lbls)}:normalize=0:duration=first,loudnorm=I=-16:TP=-1.5:LRA=8[vo_all]")
        vo_master = os.path.join(tmp, "vo_master.wav")
        subprocess.run(cmd_vo + [
            "-filter_complex", ";".join(fc_vo), "-map", "[vo_all]", "-ar", "48000", "-ac", "2",
            "-t", f"{total_dur:.3f}", vo_master
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        master_out = os.path.join(kit_dir, "easy-stock-intro-1080p60-master.mp4")
        subprocess.run([
            ffmpeg, "-y", "-i", master_v_amb, "-i", vo_master,
            "-filter_complex",
            "[0:a]volume=0.38[amb_base];"
            "[1:a]asplit=2[vo_mix][vo_sc];"
            "[amb_base][vo_sc]sidechaincompress=threshold=0.02:ratio=6:attack=40:release=380:makeup=1[amb_ducked];"
            "[amb_ducked][vo_mix]amix=inputs=2:normalize=0:duration=first,"
            "alimiter=limit=0.92:attack=5:release=60[a_final]",
            "-map", "0:v", "-map", "[a_final]",
            "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
            "-movflags", "+faststart", master_out
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        sz = os.path.getsize(master_out)
        print(f"MASTER_FILE: {master_out}", flush=True)
        print(f"MASTER_SIZE: {sz:,} bytes ({sz/1024/1024:.2f} MiB)", flush=True)

        # Verify stream info
        p = subprocess.run([ffmpeg, "-i", master_out], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        for line in p.stderr.splitlines():
            if "Duration:" in line or "Stream #0:" in line:
                print(line.strip(), flush=True)

        # Extract opening transition frames + opening 13s audio sample for verification
        for ts, fname in [
            ("2.5", "v3_open_1.jpg"),
            (f"{off1 + 0.35:.2f}", "v3_open_dissolve_mid.jpg"),
            (f"{off1 + 1.10:.2f}", "v3_cockpit_1080p.jpg"),
            (f"{off2 + 0.35:.2f}", "v3_close_dissolve_mid.jpg"),
            (f"{total_dur - 0.8:.2f}", "v3_close_badge.jpg"),
        ]:
            subprocess.run([
                ffmpeg, "-y", "-v", "error", "-ss", ts, "-i", master_out, "-vframes", "1", "-q:v", "2",
                os.path.join(scratch, fname)
            ], check=True)
        subprocess.run([
            ffmpeg, "-y", "-v", "error", "-ss", "0", "-t", "13", "-i", master_out,
            "-vn", "-c:a", "libmp3lame", "-b:a", "192k",
            os.path.join(scratch, "v3_master_open13s.mp3")
        ], check=True)
        print("EXTRACTED_CHECKS: OK", flush=True)


if __name__ == "__main__":
    main()
