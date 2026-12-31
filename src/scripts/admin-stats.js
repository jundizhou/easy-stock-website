// Private editorial operations analytics dashboard for easy-stock.org (/admin/stats/)
const STORAGE_KEY = 'easy_stock_stats_token';

const BLOG_TITLES = {
  '/blog/compare-vs-generic-ai/': '深度对比 · 通用大模型 vs easy-stock',
  '/blog/daily-workflow-roadmap/': '00 · 全景导读：一个交易日完整动线',
  '/blog/first-time-setup/': '01 · 安装与首次配置指南',
  '/blog/ai-cockpit-all-day/': '02 · 全天候 AI 总控台实战',
  '/blog/intraday-resonance-and-pulse/': '03 · 盘中共振对比与快讯',
  '/blog/monitor-center-smart-radar/': '04 · 监控中心智能雷达与预警',
  '/blog/limit-up-and-trading-mastery/': '05 · 短线连板与 21 位游资心法',
  '/blog/theme-radar-and-index-kline/': '06 · 趋势题材雷达与题材 K 线',
  '/blog/market-funds-and-research-signals/': '07 · 13 项资金与研究信号核验',
  '/blog/stock-ai-valuation-and-redflags/': '08 · 个股/港股/ETF 排雷估值',
  '/blog/portfolio-inspection-and-rebalance/': '09 · 持仓四维巡检与调仓对比',
  '/blog/daily-review-and-consensus/': '10 · 大 V 自动复盘与每日共识',
  '/blog/ai-chat-sotp-skills-mcp/': '11 · AI 对话、SOTP 看板与 Skills',
  '/blog/token-budget-and-automation-loop/': '12 · Token 统计与自动化闭环',
};

const CHANNEL_LABELS = {
  direct: '直接访问',
  github: 'GitHub',
  gitee: 'Gitee 镜像',
  zhihu: '知乎',
  wechat: '微信 / 公众号',
  xueqiu: '雪球',
  bilibili: 'B 站',
  baidu: '百度搜索',
  google: 'Google 搜索',
  bing: 'Bing 搜索',
  ai_search: 'AI 搜索（ChatGPT/Perplexity/Kimi 等）',
  dev_community: '开发者社区（V2EX/掘金/HN）',
  social: '社交平台（X/小红书/微博）',
  campaign: 'UTM 推广活动',
  referral: '其他外链',
};

const DOWNLOAD_LABELS = {
  'macos-arm64': 'macOS · Apple 芯片（DMG）',
  'macos-x64': 'macOS · Intel 芯片（DMG）',
  'windows-x64': 'Windows · 64 位（EXE）',
  'gitee-releases': 'Gitee 国内镜像发行页',
  'github-releases': 'GitHub Releases 列表',
  sha256: 'SHA256SUMS.txt 校验文件',
};

const OUTBOUND_LABELS = {
  'github-repo': 'GitHub 源码仓库',
  'qq-group': 'QQ 交流群 422158208',
  'gitee-repo': 'Gitee 源码镜像',
  'zhihu-article': '知乎专栏',
};

const CHAPTER_LABELS = {
  'chapter-0': '00:00 AI 总控台',
  'chapter-23': '00:23 AI 个股估值排雷',
  'chapter-36': '00:36 AI 大 V 共识与复盘',
  'chapter-56': '00:56 AI 持仓体检调仓',
  'chapter-70': '01:10 资金共振与盯盘',
  'chapter-97': '01:37 连板、心法与双引擎',
};

const EVENT_LABELS = {
  pageview: '浏览页面',
  download_click: '下载点击',
  video_play: '播放短片',
  video_chapter: '视频章节',
  outbound_click: '外链跳转',
  blog_read_complete: '博客完读',
};

const DEVICE_LABELS = {
  desktop: '桌面端',
  mobile: '移动端',
  tablet: '平板',
};

function esc(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('zh-CN');
}

function fmtDelta(curr, prev) {
  if (prev === null || prev === undefined) return '';
  if (prev === 0) return curr > 0 ? '<span class="stats-delta is-up">新增</span>' : '<span class="stats-delta">持平</span>';
  const pct = ((curr - prev) / prev) * 100;
  const sign = pct > 0 ? '+' : '';
  const cls = pct > 0 ? 'is-up' : pct < 0 ? 'is-down' : '';
  return `<span class="stats-delta ${cls}">${sign}${pct.toFixed(1)}% 较前日</span>`;
}

function fmtIntDelta(delta, label = '较昨日') {
  if (delta === null || delta === undefined) return '';
  const sign = delta > 0 ? '+' : '';
  const cls = delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : '';
  return `<span class="stats-delta ${cls}">${sign}${fmtNum(delta)} ${label}</span>`;
}

function fmtBeijingTime(tsSec) {
  const d = new Date(Number(tsSec || 0) * 1000 + 8 * 3600 * 1000);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${mi}:${ss}`;
}

function buildDemoData(days = 14) {
  const now = Date.now();
  const series = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const dt = new Date(now + 8 * 3600 * 1000 - i * 86400 * 1000);
    const day = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
    const wave = Math.round(Math.sin(i * 0.7) * 85 + (days - i) * 12);
    const uv = Math.max(95, 220 + wave);
    const pv = Math.round(uv * 2.35);
    const downloads = Math.max(12, Math.round(uv * 0.19));
    series.push({ day, pv, uv, downloads, videoPlays: Math.round(uv * 0.24), blogReads: Math.round(uv * 0.31) });
  }
  const today = series[series.length - 1];
  const yesterday = series[Math.max(0, series.length - 2)];
  const dayBefore = series[Math.max(0, series.length - 3)];
  const sum = key => series.reduce((acc, item) => acc + item[key], 0);
  const totalUv = sum('uv');
  const totalDl = sum('downloads');
  return {
    generatedAt: new Date(now).toISOString(),
    timezone: 'Asia/Shanghai',
    days,
    scope: 'range',
    today: { ...today, downloadUv: Math.round(today.downloads * 0.85), downloadRate: Number(((today.downloads * 0.85 / today.uv) * 100).toFixed(1)) },
    yesterday: { ...yesterday, downloadUv: Math.round(yesterday.downloads * 0.85), downloadRate: Number(((yesterday.downloads * 0.85 / yesterday.uv) * 100).toFixed(1)) },
    dayBefore: { ...dayBefore, downloadUv: Math.round(dayBefore.downloads * 0.85), downloadRate: Number(((dayBefore.downloads * 0.85 / dayBefore.uv) * 100).toFixed(1)) },
    summary: {
      pv: sum('pv'),
      uv: totalUv,
      downloads: totalDl,
      downloadUv: Math.round(totalDl * 0.84),
      downloadRate: Number(((totalDl * 0.84 / totalUv) * 100).toFixed(1)),
      videoPlays: sum('videoPlays'),
      blogReads: sum('blogReads'),
      outboundClicks: Math.round(totalUv * 0.28),
    },
    dailySeries: series,
    topPages: [
      { path: '/', pv: 2480, uv: 1320, completions: 0, completionRate: 0 },
      { path: '/blog/first-time-setup/', pv: 920, uv: 615, completions: 358, completionRate: 58.2 },
      { path: '/blog/compare-vs-generic-ai/', pv: 780, uv: 540, completions: 332, completionRate: 61.5 },
      { path: '/blog/', pv: 690, uv: 430, completions: 0, completionRate: 0 },
      { path: '/blog/stock-ai-valuation-and-redflags/', pv: 510, uv: 355, completions: 224, completionRate: 63.1 },
      { path: '/blog/daily-review-and-consensus/', pv: 438, uv: 302, completions: 178, completionRate: 58.9 },
      { path: '/blog/intraday-resonance-and-pulse/', pv: 392, uv: 274, completions: 162, completionRate: 59.1 },
      { path: '/blog/ai-cockpit-all-day/', pv: 345, uv: 240, completions: 138, completionRate: 57.5 },
      { path: '/faq/', pv: 310, uv: 215, completions: 0, completionRate: 0 },
      { path: '/en/', pv: 220, uv: 165, completions: 0, completionRate: 0 },
    ],
    topBlogs: [
      { path: '/blog/first-time-setup/', pv: 920, uv: 615, completions: 358, completionRate: 58.2 },
      { path: '/blog/compare-vs-generic-ai/', pv: 780, uv: 540, completions: 332, completionRate: 61.5 },
      { path: '/blog/stock-ai-valuation-and-redflags/', pv: 510, uv: 355, completions: 224, completionRate: 63.1 },
      { path: '/blog/daily-review-and-consensus/', pv: 438, uv: 302, completions: 178, completionRate: 58.9 },
      { path: '/blog/intraday-resonance-and-pulse/', pv: 392, uv: 274, completions: 162, completionRate: 59.1 },
      { path: '/blog/ai-cockpit-all-day/', pv: 345, uv: 240, completions: 138, completionRate: 57.5 },
    ],
    downloads: [
      { target: 'windows-x64', clicks: 312, uv: 268 },
      { target: 'macos-arm64', clicks: 284, uv: 241 },
      { target: 'gitee-releases', clicks: 138, uv: 112 },
      { target: 'macos-x64', clicks: 56, uv: 49 },
      { target: 'sha256', clicks: 41, uv: 38 },
    ],
    videoChapters: [
      { target: 'chapter-23', clicks: 146 },
      { target: 'chapter-36', clicks: 122 },
      { target: 'chapter-56', clicks: 98 },
      { target: 'chapter-70', clicks: 85 },
    ],
    outbound: [
      { target: 'github-repo', clicks: 418, uv: 352 },
      { target: 'qq-group', clicks: 196, uv: 172 },
      { target: 'gitee-repo', clicks: 94, uv: 82 },
    ],
    channels: [
      { channel: 'github', pv: 2140, uv: 1120 },
      { channel: 'direct', pv: 1850, uv: 960 },
      { channel: 'zhihu', pv: 1420, uv: 780 },
      { channel: 'wechat', pv: 860, uv: 510 },
      { channel: 'ai_search', pv: 510, uv: 318 },
      { channel: 'bing', pv: 420, uv: 254 },
      { channel: 'google', pv: 365, uv: 212 },
      { channel: 'baidu', pv: 290, uv: 185 },
    ],
    referrers: [
      { host: 'github.com', pv: 2140, uv: 1120 },
      { host: 'zhuanlan.zhihu.com', pv: 1210, uv: 675 },
      { host: 'chatgpt.com', pv: 286, uv: 182 },
      { host: 'cn.bing.com', pv: 320, uv: 196 },
      { host: 'xueqiu.com', pv: 210, uv: 134 },
    ],
    campaigns: [
      { source: 'zhihu', campaign: 'v2-buyside-article', pv: 420, uv: 268 },
      { source: 'wechat', campaign: 'blog-launch', pv: 310, uv: 205 },
    ],
    countries: [
      { country: 'CN', pv: 6210, uv: 3420 },
      { country: 'HK', pv: 410, uv: 220 },
      { country: 'US', pv: 390, uv: 215 },
      { country: 'SG', pv: 245, uv: 138 },
      { country: 'JP', pv: 120, uv: 72 },
    ],
    cnRegions: [
      { region: 'Guangdong', pv: 1280, uv: 710 },
      { region: 'Zhejiang', pv: 1090, uv: 605 },
      { region: 'Shanghai', pv: 980, uv: 540 },
      { region: 'Beijing', pv: 910, uv: 512 },
      { region: 'Jiangsu', pv: 680, uv: 380 },
    ],
    devices: [
      { device: 'desktop', pv: 5890, uv: 3120 },
      { device: 'mobile', pv: 1620, uv: 960 },
      { device: 'tablet', pv: 125, uv: 74 },
    ],
    recentEvents: [
      { ts: Math.floor(now / 1000) - 45, event_type: 'download_click', path: '/', target: 'macos-arm64', channel: 'github', country: 'CN', region: 'Zhejiang', device: 'desktop' },
      { ts: Math.floor(now / 1000) - 110, event_type: 'blog_read_complete', path: '/blog/first-time-setup/', target: '', channel: 'zhihu', country: 'CN', region: 'Shanghai', device: 'desktop' },
      { ts: Math.floor(now / 1000) - 190, event_type: 'pageview', path: '/blog/compare-vs-generic-ai/', target: '', channel: 'ai_search', country: 'CN', region: 'Beijing', device: 'mobile' },
      { ts: Math.floor(now / 1000) - 280, event_type: 'video_play', path: '/', target: 'intro-video', channel: 'wechat', country: 'CN', region: 'Guangdong', device: 'mobile' },
    ],
    github: {
      available: true,
      stars: 428,
      forks: 62,
      releaseDownloads: 3842,
      latestTag: 'v2.0.3',
      starsDelta: 14,
      downloadsDelta: 96,
      releases: [
        { tag: 'v2.0.3', downloads: 1240 },
        { tag: 'v2.0.2', downloads: 680 },
        { tag: 'v2.0.0', downloads: 1090 },
      ],
    },
  };
}

function renderTrendChart(container, series, captionEl) {
  if (!series || series.length === 0) {
    container.innerHTML = '<p class="stats-empty">暂无趋势数据</p>';
    return;
  }

  const W = 960;
  const H = 260;
  const pad = { top: 20, right: 20, bottom: 34, left: 48 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const maxPv = Math.max(10, ...series.map(d => d.pv));
  const maxDl = Math.max(5, ...series.map(d => d.downloads));
  const stepX = series.length > 1 ? plotW / (series.length - 1) : 0;

  const xAt = idx => (series.length === 1 ? pad.left + plotW / 2 : pad.left + idx * stepX);
  const yPv = val => pad.top + plotH - (val / maxPv) * plotH;
  const yDlH = val => (val / maxDl) * (plotH * 0.34);

  const pvPoints = series.map((d, i) => `${xAt(i).toFixed(1)},${yPv(d.pv).toFixed(1)}`).join(' ');
  const uvPoints = series.map((d, i) => `${xAt(i).toFixed(1)},${yPv(d.uv).toFixed(1)}`).join(' ');
  const pvArea = `M ${xAt(0).toFixed(1)},${(pad.top + plotH).toFixed(1)} L ${pvPoints.replaceAll(' ', ' L ')} L ${xAt(series.length - 1).toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`;

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map(frac => {
    const y = pad.top + plotH * (1 - frac);
    const val = Math.round(maxPv * frac);
    return `<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(1)}" class="chart-grid" />` +
      `<text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="chart-axis">${val}</text>`;
  });

  const labelInterval = series.length <= 14 ? 1 : series.length <= 31 ? 3 : 10;
  const barW = Math.max(4, Math.min(18, (plotW / Math.max(series.length, 1)) * 0.36));

  const barsAndDots = series.map((d, i) => {
    const x = xAt(i);
    const bh = yDlH(d.downloads);
    const showLabel = i === 0 || i === series.length - 1 || i % labelInterval === 0;
    const hitW = Math.max(12, plotW / Math.max(series.length, 1));
    return `
      <rect x="${(x - barW / 2).toFixed(1)}" y="${(pad.top + plotH - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" class="chart-bar-dl" />
      <circle cx="${x.toFixed(1)}" cy="${yPv(d.pv).toFixed(1)}" r="3.2" class="chart-dot-pv" />
      <circle cx="${x.toFixed(1)}" cy="${yPv(d.uv).toFixed(1)}" r="3.5" class="chart-dot-uv" />
      ${showLabel ? `<text x="${x.toFixed(1)}" y="${H - 10}" text-anchor="middle" class="chart-axis">${d.day.slice(5)}</text>` : ''}
      <rect x="${(x - hitW / 2).toFixed(1)}" y="${pad.top}" width="${hitW.toFixed(1)}" height="${plotH}" fill="transparent" class="chart-hit" data-idx="${i}" />
    `;
  });

  container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="stats-svg" role="img" aria-label="每日 PV、UV 与下载点击趋势图">
    ${gridLines.join('')}
    <path d="${pvArea}" class="chart-area-pv" />
    <polyline points="${pvPoints}" class="chart-line-pv" />
    <polyline points="${uvPoints}" class="chart-line-uv" />
    ${barsAndDots.join('')}
  </svg>`;

  const defaultCaption = `共 ${series.length} 天 · 悬停图表查看单日明细`;
  captionEl.textContent = defaultCaption;
  container.querySelectorAll('.chart-hit').forEach(hit => {
    hit.addEventListener('mouseenter', () => {
      const d = series[Number(hit.dataset.idx)];
      if (!d) return;
      captionEl.textContent = `${d.day} · PV ${fmtNum(d.pv)} · UV ${fmtNum(d.uv)} · 下载点击 ${fmtNum(d.downloads)} · 视频播放 ${fmtNum(d.videoPlays)} · 博客完读 ${fmtNum(d.blogReads)}`;
    });
  });
  container.addEventListener('mouseleave', () => {
    captionEl.textContent = defaultCaption;
  });
}

function renderBarList(items, { getLabel, getVal, getSub = () => '', emptyText = '暂无记录' }) {
  if (!items || items.length === 0) return `<p class="stats-empty">${emptyText}</p>`;
  const maxVal = Math.max(1, ...items.map(getVal));
  return `<div class="stats-bars">${items
    .map(item => {
      const val = getVal(item);
      const pct = Math.max(3, Math.round((val / maxVal) * 100));
      const sub = getSub(item);
      return `<div class="stats-bar-row">
        <div class="stats-bar-head">
          <span class="stats-bar-label">${esc(getLabel(item))}</span>
          <span class="stats-bar-num"><strong>${fmtNum(val)}</strong>${sub ? ` <small>${esc(sub)}</small>` : ''}</span>
        </div>
        <div class="stats-bar-track"><span style="width:${pct}%"></span></div>
      </div>`;
    })
    .join('')}</div>`;
}

function buildMarkdownReport(data) {
  const y = data.yesterday || {};
  const db = data.dayBefore || {};
  const gh = data.github || {};
  const deltaStr = (c, p) => (p > 0 ? `${c >= p ? '+' : ''}${(((c - p) / p) * 100).toFixed(1)}%` : '—');
  const lines = [
    `# easy-stock.org 运营日报（${y.day || '昨日'}）`,
    '',
    `- **昨日流量**：PV **${fmtNum(y.pv)}**（${deltaStr(y.pv, db.pv)}） · UV **${fmtNum(y.uv)}**（${deltaStr(y.uv, db.uv)}）`,
    `- **昨日转化**：下载点击 **${fmtNum(y.downloads)}** 次（去重转化率 **${y.downloadRate || 0}%**） · 视频播放 **${fmtNum(y.videoPlays)}** · 博客完读 **${fmtNum(y.blogReads)}**`,
    `- **今日实时（${data.today?.day || ''}）**：PV ${fmtNum(data.today?.pv)} · UV ${fmtNum(data.today?.uv)} · 下载点击 ${fmtNum(data.today?.downloads)}`,
  ];
  if (gh.available) {
    lines.push(
      `- **GitHub 增长**：Stars **${fmtNum(gh.stars)}**（${gh.starsDelta >= 0 ? '+' : ''}${gh.starsDelta ?? '—'}） · Releases 累计下载 **${fmtNum(gh.releaseDownloads)}**（${gh.downloadsDelta >= 0 ? '+' : ''}${gh.downloadsDelta ?? '—'}）`
    );
  }
  if (data.topBlogs?.length) {
    lines.push('', '## 热门博客 TOP 5');
    data.topBlogs.slice(0, 5).forEach((b, i) => {
      lines.push(`${i + 1}. ${BLOG_TITLES[b.path] || b.path} — PV ${b.pv} / UV ${b.uv} / 完读率 ${b.completionRate}%`);
    });
  }
  if (data.downloads?.length) {
    lines.push('', '## 安装包下载点击');
    data.downloads.slice(0, 5).forEach(d => {
      lines.push(`- ${DOWNLOAD_LABELS[d.target] || d.target}：${d.clicks} 次（${d.uv} UV）`);
    });
  }
  if (data.channels?.length) {
    lines.push('', '## 来源渠道 TOP 5');
    data.channels.slice(0, 5).forEach(c => {
      lines.push(`- ${CHANNEL_LABELS[c.channel] || c.channel}：${c.uv} UV / ${c.pv} PV`);
    });
  }
  lines.push('', `> 私有看板：https://easy-stock.org/admin/stats/`);
  return lines.join('\n');
}

// App controller
const authPanel = document.querySelector('[data-auth-panel]');
const authForm = document.querySelector('[data-auth-form]');
const authError = document.querySelector('[data-auth-error]');
const demoBtn = document.querySelector('[data-demo-btn]');
const statsApp = document.querySelector('[data-stats-app]');
const demoBanner = document.querySelector('[data-demo-banner]');
const runtimeError = document.querySelector('[data-runtime-error]');
const subtitleEl = document.querySelector('[data-stats-subtitle]');
const rangeGroup = document.querySelector('[data-range-group]');
const yesterdayOnlyEl = document.querySelector('[data-yesterday-only]');
const refreshBtn = document.querySelector('[data-refresh-btn]');
const copyReportBtn = document.querySelector('[data-copy-report-btn]');
const logoutBtn = document.querySelector('[data-logout-btn]');

let currentToken = '';
let isDemoMode = false;
let currentDays = 14;
let lastData = null;

function readSavedToken() {
  try {
    return localStorage.getItem(STORAGE_KEY) || sessionStorage.getItem(STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function saveToken(token, remember) {
  try {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    if (remember) localStorage.setItem(STORAGE_KEY, token);
    else sessionStorage.setItem(STORAGE_KEY, token);
  } catch {
    // ignore storage errors
  }
}

function clearToken() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

function renderDashboard(data) {
  lastData = data;
  const t = data.today || {};
  const y = data.yesterday || {};
  const db = data.dayBefore || {};
  const s = data.summary || {};
  const gh = data.github || {};

  subtitleEl.textContent = `更新时间 ${fmtBeijingTime(Math.floor(new Date(data.generatedAt).getTime() / 1000))}（北京时间）· 趋势近 ${data.days} 天 · 明细${data.scope === 'yesterday' ? `仅昨日 (${y.day})` : `近 ${data.days} 天`}`;
  demoBanner.hidden = !isDemoMode;

  document.querySelector('[data-kpi-grid]').innerHTML = `
    <article class="stats-kpi is-accent">
      <span class="stats-kpi-label">今日实时（${esc(t.day || '')}）</span>
      <strong>${fmtNum(t.uv)} <small>UV</small></strong>
      <span class="stats-kpi-sub">PV ${fmtNum(t.pv)} · 下载点击 ${fmtNum(t.downloads)}（${t.downloadRate || 0}%）</span>
    </article>
    <article class="stats-kpi">
      <span class="stats-kpi-label">昨日完整日（${esc(y.day || '')}）</span>
      <strong>${fmtNum(y.uv)} <small>UV</small></strong>
      <span class="stats-kpi-sub">PV ${fmtNum(y.pv)} ${fmtDelta(y.uv, db.uv)}</span>
    </article>
    <article class="stats-kpi">
      <span class="stats-kpi-label">近 ${data.days} 天下载点击</span>
      <strong>${fmtNum(s.downloads)} <small>次</small></strong>
      <span class="stats-kpi-sub">去重 ${fmtNum(s.downloadUv)} 人 · 访问转化率 <b>${s.downloadRate || 0}%</b></span>
    </article>
    <article class="stats-kpi">
      <span class="stats-kpi-label">近 ${data.days} 天深度互动</span>
      <strong>${fmtNum(s.blogReads)} <small>完读</small></strong>
      <span class="stats-kpi-sub">视频播放 ${fmtNum(s.videoPlays)} 次 · 外链点击 ${fmtNum(s.outboundClicks)} 次</span>
    </article>
    <article class="stats-kpi">
      <span class="stats-kpi-label">GitHub Stars</span>
      <strong>${gh.available ? fmtNum(gh.stars) : '—'}</strong>
      <span class="stats-kpi-sub">${gh.available ? `Forks ${fmtNum(gh.forks)} ${fmtIntDelta(gh.starsDelta)}` : '暂未读取到 GitHub 数据'}</span>
    </article>
    <article class="stats-kpi">
      <span class="stats-kpi-label">GitHub Releases 下载</span>
      <strong>${gh.available ? fmtNum(gh.releaseDownloads) : '—'}</strong>
      <span class="stats-kpi-sub">${gh.available ? `最新 ${esc(gh.latestTag)} ${fmtIntDelta(gh.downloadsDelta)}` : '近 10 版 DMG/EXE 累计'}</span>
    </article>
  `;

  renderTrendChart(
    document.querySelector('[data-trend-chart]'),
    data.dailySeries,
    document.querySelector('[data-chart-caption]')
  );

  // Blogs table
  const blogsEl = document.querySelector('[data-blogs-table]');
  if (data.topBlogs?.length) {
    blogsEl.innerHTML = `<div class="table-wrap stats-table-wrap"><table>
      <thead><tr><th>文章</th><th>PV</th><th>UV</th><th>完读率</th></tr></thead>
      <tbody>${data.topBlogs
        .map(
          b => `<tr>
            <td><a href="${esc(b.path)}" target="_blank" rel="noopener">${esc(BLOG_TITLES[b.path] || b.path)}</a></td>
            <td>${fmtNum(b.pv)}</td>
            <td>${fmtNum(b.uv)}</td>
            <td><strong>${b.completionRate}%</strong> <small class="stats-muted">(${fmtNum(b.completions)})</small></td>
          </tr>`
        )
        .join('')}</tbody>
    </table></div>`;
  } else {
    blogsEl.innerHTML = '<p class="stats-empty">当前区间暂无博客阅读记录</p>';
  }

  // Downloads + Outbound
  document.querySelector('[data-downloads-panel]').innerHTML =
    `<h3 class="stats-subhead">安装包与镜像点击</h3>` +
    renderBarList(data.downloads, {
      getLabel: d => DOWNLOAD_LABELS[d.target] || d.target,
      getVal: d => d.clicks,
      getSub: d => `${d.uv} UV`,
      emptyText: '暂无下载点击记录',
    }) +
    `<h3 class="stats-subhead" style="margin-top:20px">外链与社区点击</h3>` +
    renderBarList(data.outbound, {
      getLabel: d => OUTBOUND_LABELS[d.target] || d.target,
      getVal: d => d.clicks,
      getSub: d => `${d.uv} UV`,
      emptyText: '暂无外链点击记录',
    });

  // Channels + Referrers + UTM
  const utmHtml = data.campaigns?.length
    ? `<h3 class="stats-subhead" style="margin-top:20px">UTM 推广活动归因</h3>` +
      renderBarList(data.campaigns, {
        getLabel: c => `${c.source}${c.campaign ? ` / ${c.campaign}` : ''}`,
        getVal: c => c.uv,
        getSub: c => `${c.pv} PV`,
      })
    : '';
  document.querySelector('[data-channels-panel]').innerHTML =
    `<h3 class="stats-subhead">按渠道 UV 分布</h3>` +
    renderBarList(data.channels, {
      getLabel: c => CHANNEL_LABELS[c.channel] || c.channel,
      getVal: c => c.uv,
      getSub: c => `${c.pv} PV`,
      emptyText: '暂无渠道数据',
    }) +
    `<h3 class="stats-subhead" style="margin-top:20px">主要引荐域名（Referer）</h3>` +
    renderBarList(data.referrers?.slice(0, 8), {
      getLabel: r => r.host,
      getVal: r => r.uv,
      getSub: r => `${r.pv} PV`,
      emptyText: '暂无外部域名引荐',
    }) +
    utmHtml;

  // All top pages
  const pagesEl = document.querySelector('[data-pages-table]');
  if (data.topPages?.length) {
    pagesEl.innerHTML = `<div class="table-wrap stats-table-wrap"><table>
      <thead><tr><th>路径</th><th>PV</th><th>UV</th></tr></thead>
      <tbody>${data.topPages
        .slice(0, 15)
        .map(
          p => `<tr>
            <td><a href="${esc(p.path)}" target="_blank" rel="noopener"><code>${esc(p.path)}</code></a></td>
            <td>${fmtNum(p.pv)}</td>
            <td>${fmtNum(p.uv)}</td>
          </tr>`
        )
        .join('')}</tbody>
    </table></div>`;
  } else {
    pagesEl.innerHTML = '<p class="stats-empty">暂无页面访问数据</p>';
  }

  // Geo + Devices + Video chapters
  document.querySelector('[data-geo-panel]').innerHTML =
    `<div class="stats-mini-grid">
      <div>
        <h3 class="stats-subhead">国家 / 地区（UV）</h3>
        ${renderBarList(data.countries?.slice(0, 6), { getLabel: c => c.country, getVal: c => c.uv, getSub: c => `${c.pv} PV` })}
      </div>
      <div>
        <h3 class="stats-subhead">中国省市分布（UV）</h3>
        ${renderBarList(data.cnRegions?.slice(0, 6), { getLabel: r => r.region, getVal: r => r.uv, getSub: r => `${r.pv} PV` })}
      </div>
    </div>
    <div class="stats-mini-grid" style="margin-top:18px">
      <div>
        <h3 class="stats-subhead">访问设备</h3>
        ${renderBarList(data.devices, { getLabel: d => DEVICE_LABELS[d.device] || d.device, getVal: d => d.uv, getSub: d => `${d.pv} PV` })}
      </div>
      <div>
        <h3 class="stats-subhead">演示视频章节点击</h3>
        ${renderBarList(data.videoChapters, { getLabel: v => CHAPTER_LABELS[v.target] || v.target, getVal: v => v.clicks, emptyText: '暂无章节点击' })}
      </div>
    </div>`;

  // GitHub panel
  const ghEl = document.querySelector('[data-github-panel]');
  if (gh.available && gh.releases?.length) {
    ghEl.innerHTML =
      renderBarList(gh.releases.slice(0, 6), {
        getLabel: r => `Release ${r.tag}`,
        getVal: r => r.downloads,
        getSub: () => 'DMG / EXE',
      }) +
      `<p class="stats-panel-sub" style="margin-top:14px">每日首次访问看板或每日定时日报运行时，系统会自动把当日 Stars 与 Releases 总下载记入 D1 快照，用于计算日环比增量。</p>`;
  } else {
    ghEl.innerHTML = '<p class="stats-empty">GitHub API 暂不可用或未返回发行版下载数据（可按需在 Pages 环境变量添加 GITHUB_TOKEN 提升限额）。</p>';
  }

  // Recent events table
  const recEl = document.querySelector('[data-recent-table]');
  if (data.recentEvents?.length) {
    recEl.innerHTML = `<div class="table-wrap stats-table-wrap"><table>
      <thead><tr><th>时间（北京）</th><th>事件</th><th>页面</th><th>目标</th><th>渠道</th><th>地域 / 设备</th></tr></thead>
      <tbody>${data.recentEvents
        .map(
          e => `<tr>
            <td><code>${esc(fmtBeijingTime(e.ts))}</code></td>
            <td><span class="blog-pill is-subtle">${esc(EVENT_LABELS[e.event_type] || e.event_type)}</span></td>
            <td><code>${esc(e.path)}</code></td>
            <td>${esc(DOWNLOAD_LABELS[e.target] || OUTBOUND_LABELS[e.target] || CHAPTER_LABELS[e.target] || e.target || '—')}</td>
            <td>${esc(CHANNEL_LABELS[e.channel] || e.channel)}</td>
            <td>${esc([e.country, e.region].filter(Boolean).join('·') || '—')} / ${esc(DEVICE_LABELS[e.device] || e.device)}</td>
          </tr>`
        )
        .join('')}</tbody>
    </table></div>`;
  } else {
    recEl.innerHTML = '<p class="stats-empty">还没有收到实时事件，部署并访问官网任意页面后刷新即可看到。</p>';
  }
}

async function loadStats() {
  runtimeError.hidden = true;
  if (isDemoMode) {
    renderDashboard(buildDemoData(currentDays));
    return;
  }
  const scope = yesterdayOnlyEl.checked ? 'yesterday' : 'range';
  refreshBtn.disabled = true;
  refreshBtn.textContent = '刷新中…';
  try {
    const res = await fetch(`/api/stats?days=${currentDays}&scope=${scope}`, {
      headers: { Authorization: `Bearer ${currentToken}` },
      cache: 'no-store',
    });
    const payload = await res.json().catch(() => ({}));
    if (res.status === 401) {
      clearToken();
      statsApp.hidden = true;
      authPanel.hidden = false;
      authError.textContent = '口令无效或已更换，请重新输入 STATS_TOKEN。';
      authError.hidden = false;
      return;
    }
    if (!res.ok) {
      throw new Error(payload.error || `HTTP ${res.status}`);
    }
    authPanel.hidden = true;
    statsApp.hidden = false;
    renderDashboard(payload);
  } catch (err) {
    runtimeError.textContent = `数据加载失败：${err.message}`;
    runtimeError.hidden = false;
    if (!lastData) {
      authError.textContent = `连接接口失败：${err.message}（若尚未在 Cloudflare 绑定 D1，可先点「加载演示数据预览布局」）`;
      authError.hidden = false;
    }
  } finally {
    refreshBtn.disabled = false;
    refreshBtn.textContent = '刷新';
  }
}

authForm?.addEventListener('submit', async e => {
  e.preventDefault();
  authError.hidden = true;
  const fd = new FormData(authForm);
  const token = String(fd.get('token') || '').trim();
  const remember = Boolean(fd.get('remember'));
  if (!token) return;
  currentToken = token;
  isDemoMode = false;
  saveToken(token, remember);
  await loadStats();
});

demoBtn?.addEventListener('click', () => {
  isDemoMode = true;
  authPanel.hidden = true;
  statsApp.hidden = false;
  loadStats();
});

rangeGroup?.querySelectorAll('button[data-days]').forEach(btn => {
  btn.addEventListener('click', () => {
    currentDays = Number(btn.dataset.days || 14);
    rangeGroup.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
    loadStats();
  });
});

yesterdayOnlyEl?.addEventListener('change', () => loadStats());
refreshBtn?.addEventListener('click', () => loadStats());

copyReportBtn?.addEventListener('click', async () => {
  if (!lastData) return;
  const orig = copyReportBtn.textContent;
  try {
    await navigator.clipboard.writeText(buildMarkdownReport(lastData));
    copyReportBtn.textContent = '已复制日报';
    setTimeout(() => {
      copyReportBtn.textContent = orig;
    }, 1800);
  } catch {
    copyReportBtn.textContent = '复制失败';
  }
});

logoutBtn?.addEventListener('click', () => {
  clearToken();
  currentToken = '';
  isDemoMode = false;
  lastData = null;
  statsApp.hidden = true;
  authPanel.hidden = false;
});

// Auto-enter demo if ?demo=1 or auto-login if token saved
const initialParams = new URLSearchParams(window.location.search);
if (initialParams.get('demo') === '1') {
  isDemoMode = true;
  authPanel.hidden = true;
  statsApp.hidden = false;
  loadStats();
} else {
  const saved = readSavedToken();
  if (saved) {
    currentToken = saved;
    authPanel.hidden = true;
    statsApp.hidden = false;
    loadStats();
  }
}
