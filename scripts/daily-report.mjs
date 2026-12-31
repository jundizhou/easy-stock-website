// Automated daily operations digest for easy-stock.org
// Fetches yesterday's summary from /api/stats and pushes to Feishu and/or DingTalk group bots.
// Zero third-party dependencies (Node.js 22 built-in fetch + crypto).
import { createHmac } from 'node:crypto';

const SITE_URL = (process.env.SITE_URL || 'https://easy-stock.org').replace(/\/$/, '');
const STATS_TOKEN = (process.env.STATS_TOKEN || '').trim();
const FEISHU_WEBHOOK = (process.env.FEISHU_WEBHOOK || '').trim();
const FEISHU_SECRET = (process.env.FEISHU_SECRET || '').trim();
const DINGTALK_WEBHOOK = (process.env.DINGTALK_WEBHOOK || '').trim();
const DINGTALK_SECRET = (process.env.DINGTALK_SECRET || '').trim();
const DRY_RUN = process.argv.includes('--dry-run');

const BLOG_TITLES = {
  '/blog/compare-vs-generic-ai/': '深度对比 · 通用大模型 vs easy-stock',
  '/blog/daily-workflow-roadmap/': '00 · 全景导读',
  '/blog/first-time-setup/': '01 · 安装与首次配置',
  '/blog/ai-cockpit-all-day/': '02 · 全天候 AI 总控台',
  '/blog/intraday-resonance-and-pulse/': '03 · 盘中共振对比',
  '/blog/monitor-center-smart-radar/': '04 · 监控中心智能雷达',
  '/blog/limit-up-and-trading-mastery/': '05 · 短线连板与游资心法',
  '/blog/theme-radar-and-index-kline/': '06 · 趋势题材雷达',
  '/blog/market-funds-and-research-signals/': '07 · 13 项资金与研究信号',
  '/blog/stock-ai-valuation-and-redflags/': '08 · 个股排雷与估值',
  '/blog/portfolio-inspection-and-rebalance/': '09 · 持仓四维巡检',
  '/blog/daily-review-and-consensus/': '10 · 大 V 复盘与共识',
  '/blog/ai-chat-sotp-skills-mcp/': '11 · AI 对话与 SOTP 看板',
  '/blog/token-budget-and-automation-loop/': '12 · Token 统计与自动化',
};

const CHANNEL_LABELS = {
  direct: '直接访问',
  github: 'GitHub',
  gitee: 'Gitee 镜像',
  zhihu: '知乎',
  wechat: '微信/公众号',
  xueqiu: '雪球',
  bilibili: 'B 站',
  baidu: '百度',
  google: 'Google',
  bing: 'Bing',
  ai_search: 'AI 搜索',
  dev_community: '开发者社区',
  social: '社交平台',
  campaign: 'UTM 推广',
  referral: '其他外链',
};

const DOWNLOAD_LABELS = {
  'macos-arm64': 'macOS Apple 芯片',
  'macos-x64': 'macOS Intel',
  'windows-x64': 'Windows 64 位',
  'gitee-releases': 'Gitee 镜像',
  'github-releases': 'GitHub Releases',
  sha256: 'SHA256 校验',
};

function fmtNum(n) {
  return Number(n || 0).toLocaleString('zh-CN');
}

function fmtPctDelta(curr, prev) {
  if (!prev) return curr > 0 ? '新增' : '持平';
  const pct = ((curr - prev) / prev) * 100;
  return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
}

function fmtSigned(n) {
  if (n === null || n === undefined) return '—';
  return `${n >= 0 ? '+' : ''}${fmtNum(n)}`;
}

function buildDigestMarkdown(data) {
  const y = data.yesterday || {};
  const db = data.dayBefore || {};
  const s = data.summary || {};
  const gh = data.github || {};

  const lines = [
    `**昨日核心大盘（${y.day || '昨日'} · 北京时间）**`,
    `- 访客 UV：**${fmtNum(y.uv)}**（较前日 ${fmtPctDelta(y.uv, db.uv)}）｜浏览 PV：**${fmtNum(y.pv)}**（${fmtPctDelta(y.pv, db.pv)}）`,
    `- 下载点击：**${fmtNum(y.downloads)} 次**（去重转化率 **${y.downloadRate || 0}%**）｜视频播放：**${fmtNum(y.videoPlays)}**｜博客完读：**${fmtNum(y.blogReads)}**`,
    `- 近 7 日累计：UV **${fmtNum(s.uv)}**｜PV **${fmtNum(s.pv)}**｜下载点击 **${fmtNum(s.downloads)}**`,
  ];

  if (gh.available) {
    lines.push(
      `- GitHub 增长：Stars **${fmtNum(gh.stars)}**（${fmtSigned(gh.starsDelta)}）｜Releases 安装包下载 **${fmtNum(gh.releaseDownloads)}**（${fmtSigned(gh.downloadsDelta)}）`
    );
  }

  if (data.downloads?.length) {
    const dlText = data.downloads
      .slice(0, 5)
      .map(d => `${DOWNLOAD_LABELS[d.target] || d.target} ${d.clicks}`)
      .join(' · ');
    lines.push('', `**昨日下载分布**：${dlText}`);
  }

  if (data.topBlogs?.length) {
    lines.push('', '**昨日热门博客 TOP 5**');
    data.topBlogs.slice(0, 5).forEach((b, i) => {
      lines.push(`${i + 1}. ${BLOG_TITLES[b.path] || b.path}（UV ${b.uv} · 完读 ${b.completionRate}%）`);
    });
  }

  if (data.channels?.length) {
    const chText = data.channels
      .slice(0, 5)
      .map(c => `${CHANNEL_LABELS[c.channel] || c.channel} ${c.uv}`)
      .join(' · ');
    lines.push('', `**昨日主要渠道（UV）**：${chText}`);
  }

  if (data.cnRegions?.length) {
    const regText = data.cnRegions
      .slice(0, 5)
      .map(r => `${r.region} ${r.uv}`)
      .join(' · ');
    lines.push(`**中国省市 TOP 5（UV）**：${regText}`);
  }

  lines.push('', `[打开私有运营数据看板 →](${SITE_URL}/admin/stats/)`);
  return {
    title: `easy-stock.org 运营日报（${y.day || '昨日'}）`,
    markdown: lines.join('\n'),
  };
}

async function sendFeishu({ title, markdown }) {
  const payload = {
    msg_type: 'interactive',
    card: {
      header: {
        template: 'green',
        title: { tag: 'plain_text', content: title },
      },
      elements: [{ tag: 'markdown', content: markdown }],
    },
  };

  if (FEISHU_SECRET) {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const sign = createHmac('sha256', `${timestamp}\n${FEISHU_SECRET}`).update('').digest('base64');
    payload.timestamp = timestamp;
    payload.sign = sign;
  }

  const res = await fetch(FEISHU_WEBHOOK, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Feishu HTTP ${res.status}: ${text}`);
  const parsed = JSON.parse(text);
  if (parsed.code && parsed.code !== 0) {
    throw new Error(`Feishu API error ${parsed.code}: ${parsed.msg || text}`);
  }
  console.log('Feishu daily report sent successfully.');
}

async function sendDingTalk({ title, markdown }) {
  let targetUrl = DINGTALK_WEBHOOK;
  if (DINGTALK_SECRET) {
    const timestamp = String(Date.now());
    const sign = encodeURIComponent(
      createHmac('sha256', DINGTALK_SECRET).update(`${timestamp}\n${DINGTALK_SECRET}`).digest('base64')
    );
    const sep = targetUrl.includes('?') ? '&' : '?';
    targetUrl = `${targetUrl}${sep}timestamp=${timestamp}&sign=${sign}`;
  }

  const res = await fetch(targetUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      msgtype: 'markdown',
      markdown: {
        title,
        text: `### ${title}\n\n${markdown}`,
      },
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`DingTalk HTTP ${res.status}: ${text}`);
  const parsed = JSON.parse(text);
  if (parsed.errcode && parsed.errcode !== 0) {
    throw new Error(`DingTalk API error ${parsed.errcode}: ${parsed.errmsg || text}`);
  }
  console.log('DingTalk daily report sent successfully.');
}

async function main() {
  if (!STATS_TOKEN) {
    console.log('Skipping daily report: STATS_TOKEN is not configured yet.');
    return;
  }
  if (!DRY_RUN && !FEISHU_WEBHOOK && !DINGTALK_WEBHOOK) {
    console.log('Skipping daily report: neither FEISHU_WEBHOOK nor DINGTALK_WEBHOOK is configured.');
    return;
  }

  const res = await fetch(`${SITE_URL}/api/stats?days=7&scope=yesterday`, {
    headers: { Authorization: `Bearer ${STATS_TOKEN}` },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to fetch ${SITE_URL}/api/stats -> HTTP ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const digest = buildDigestMarkdown(data);

  if (DRY_RUN) {
    console.log('--- DRY RUN DIGEST ---');
    console.log(digest.title);
    console.log(digest.markdown);
    return;
  }

  if (FEISHU_WEBHOOK) await sendFeishu(digest);
  if (DINGTALK_WEBHOOK) await sendDingTalk(digest);
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});
