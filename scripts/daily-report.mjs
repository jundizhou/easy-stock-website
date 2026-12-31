// Automated daily operations digest for easy-stock.org
// Fetches yesterday's summary from /api/stats, syncs GitHub metrics snapshot if needed,
// and pushes to Feishu and/or DingTalk group bots.
// Zero third-party dependencies (Node.js 22 built-in fetch + crypto).
import { createHmac } from 'node:crypto';

const SITE_URL = (process.env.SITE_URL || 'https://easy-stock.org').replace(/\/$/, '');
const STATS_TOKEN = (process.env.STATS_TOKEN || '').trim();
const GITHUB_TOKEN = (process.env.GITHUB_TOKEN || '').trim();
const FEISHU_WEBHOOK = (process.env.FEISHU_WEBHOOK || '').trim();
const FEISHU_SECRET = (process.env.FEISHU_SECRET || '').trim();
const DINGTALK_WEBHOOK = (process.env.DINGTALK_WEBHOOK || '').trim();
const DINGTALK_SECRET = (process.env.DINGTALK_SECRET || '').trim();
const DRY_RUN = process.argv.includes('--dry-run');

const PAGE_TITLES = {
  '/': '官网首页',
  '/en/': 'English Home',
  '/faq/': '常见问题百科',
  '/about/': '关于与安全透明声明',
  '/play/': '互动 · 重生之我在 A 股活过 30 天',
  '/changelog/': '版本更新日志',
  '/blog/': '实战博客首页',
  '/blog/series/tool-playbook/': '13 篇合集目录',
  '/features/stock-research/': '专题 · 个股估值排雷',
  '/features/daily-review/': '专题 · 大 V 自动复盘',
  '/features/portfolio-audit/': '专题 · 持仓风控体检',
  '/features/market-resonance/': '专题 · 资金共振与游资心法',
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
  x: 'X (Twitter)',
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

const WS_TAB_LABELS = {
  'ws-stock': 'AI 个股研报',
  'ws-cockpit': 'AI 总控台',
  'ws-review': 'AI 大 V 复盘',
  'ws-portfolio': 'AI 持仓巡检',
  'ws-chat': 'AI 对话与看板',
  'ws-overview': '行情总览 16 视图',
  'ws-monitor': '监控中心',
  'ws-market': '连板与题材',
  'ws-mastery': '21 位游资心法',
  'sub:rev-consensus': '每日共识子视图',
  'sub:port-opt': '调仓对比子视图',
  'sub:mkt-theme': '趋势题材子视图',
};

function fmtNum(n) {
  return Number(n || 0).toLocaleString('zh-CN');
}

function fmtDur(sec) {
  const s = Math.round(Number(sec || 0));
  if (!s) return '—';
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem ? `${m}m${rem}s` : `${m}m`;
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

async function fetchGithubDirect() {
  const headers = {
    'user-agent': 'easy-stock-daily-report',
    accept: 'application/vnd.github+json',
  };
  if (GITHUB_TOKEN) headers.authorization = `Bearer ${GITHUB_TOKEN}`;

  const [repoRes, relRes] = await Promise.all([
    fetch('https://api.github.com/repos/jundizhou/easy-stock', { headers }),
    fetch('https://api.github.com/repos/jundizhou/easy-stock/releases?per_page=10', { headers }),
  ]);
  if (!repoRes.ok) return null;
  const repo = await repoRes.json();
  const out = {
    available: true,
    source: 'actions',
    stars: Number(repo.stargazers_count || 0),
    forks: Number(repo.forks_count || 0),
    releaseDownloads: 0,
    latestTag: '',
    releases: [],
  };
  if (relRes.ok) {
    const releases = await relRes.json();
    if (Array.isArray(releases) && releases.length > 0) {
      out.latestTag = String(releases[0].tag_name || '');
      let total = 0;
      for (const rel of releases) {
        let relTotal = 0;
        for (const asset of rel.assets || []) {
          if (/\.(dmg|exe)$/i.test(asset.name || '')) {
            relTotal += Number(asset.download_count || 0);
          }
        }
        total += relTotal;
        out.releases.push({ tag: String(rel.tag_name || ''), downloads: relTotal });
      }
      out.releaseDownloads = total;
    }
  }
  return out;
}

async function syncGithubSnapshotToSite(gh) {
  try {
    const res = await fetch(`${SITE_URL}/api/stats`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${STATS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ github: gh }),
    });
    if (res.ok) {
      console.log(`Synced GitHub snapshot to D1 (${gh.stars} stars, ${gh.releaseDownloads} release downloads).`);
    }
  } catch {
    // non-fatal
  }
}

function buildDigestMarkdown(data, contentData = null) {
  const y = data.yesterday || {};
  const db = data.dayBefore || {};
  const s = data.summary || {};
  const q = data.quality || {};
  const gh = data.github || {};
  const funnel = data.funnel || [];

  const lines = [
    `**昨日核心大盘（${y.day || '昨日'} · 北京时间）**`,
    `- 访客 UV：**${fmtNum(y.uv)}**（较前日 ${fmtPctDelta(y.uv, db.uv)}）｜浏览 PV：**${fmtNum(y.pv)}**（${fmtPctDelta(y.pv, db.pv)}）`,
    `- 访问质量：跳出率 **${q.bounceRate || 0}%**｜人均 **${q.pagesPerVisit || 0} 页**｜平均停留 **${fmtDur(q.avgDwellSec)}**｜平均滚动 **${q.avgScrollPct || 0}%**`,
    `- 下载转化：下载点击 **${fmtNum(y.downloads)} 次**（去重转化率 **${y.downloadRate || 0}%**）｜视频播放 **${fmtNum(y.videoPlays)}**｜博客完读 **${fmtNum(y.blogReads)}**`,
    `- 近 7 日累计：UV **${fmtNum(s.uv)}**｜PV **${fmtNum(s.pv)}**｜下载点击 **${fmtNum(s.downloads)}**`,
  ];

  if (funnel.length === 4 && funnel[0].uv > 0) {
    lines.push(
      `- 昨日转化漏斗：访问 **${funnel[0].uv}** → 深度参与 **${funnel[1].uv}**（${funnel[1].rate}%）→ 高意向 **${funnel[2].uv}**（${funnel[2].rate}%）→ 下载 **${funnel[3].uv}**（${funnel[3].rate}%）`
    );
  }

  if (gh.available) {
    lines.push(
      `- GitHub 增长：Stars **${fmtNum(gh.stars)}**（${fmtSigned(gh.starsDelta)}）｜Releases 安装包下载 **${fmtNum(gh.releaseDownloads)}**（${fmtSigned(gh.downloadsDelta)}）`
    );
  }

  if (data.topPages?.length) {
    lines.push('', '**昨日热门页面 TOP 5**');
    data.topPages.slice(0, 5).forEach((p, i) => {
      const extra = [p.avgDur ? `停留 ${fmtDur(p.avgDur)}` : '', p.dlClicks ? `下载 ${p.dlClicks}` : ''].filter(Boolean).join(' · ');
      lines.push(`${i + 1}. ${PAGE_TITLES[p.path] || p.path}（UV ${p.uv} / PV ${p.pv}${extra ? ` · ${extra}` : ''}）`);
    });
  }

  if (data.topBlogs?.length) {
    lines.push('', '**昨日热门博客 TOP 5**');
    data.topBlogs.slice(0, 5).forEach((b, i) => {
      lines.push(`${i + 1}. ${PAGE_TITLES[b.path] || b.path}（UV ${b.uv} · 完读 ${b.completionRate}%）`);
    });
  }

  const interestHighlights = [];
  if (data.wsTabs?.length) {
    interestHighlights.push(
      `功能关注：${data.wsTabs
        .slice(0, 3)
        .map(w => `${WS_TAB_LABELS[w.target] || w.target}(${w.clicks})`)
        .join(' · ')}`
    );
  }
  if (data.faqOpens?.length) {
    interestHighlights.push(`最常展开 FAQ：${data.faqOpens[0].target}（${data.faqOpens[0].clicks} 次）`);
  }
  if (data.game?.starts > 0) {
    interestHighlights.push(
      `重生小游戏：${data.game.starts} 局开局 · 完局 ${data.game.finishes}（${data.game.finishRate}%）· 透视镜 ${data.game.lensUses} 次 · 保存海报 ${data.game.posterSaves} 次`
    );
  }
  if (interestHighlights.length) {
    lines.push('', '**昨日用户兴趣焦点**', ...interestHighlights.map(item => `- ${item}`));
  }

  if (data.downloads?.length) {
    const dlText = data.downloads
      .slice(0, 5)
      .map(d => `${DOWNLOAD_LABELS[d.target] || d.target} ${d.clicks}`)
      .join(' · ');
    lines.push('', `**昨日下载分布**：${dlText}`);
  }

  if (data.channels?.length) {
    const chText = data.channels
      .slice(0, 5)
      .map(c => `${CHANNEL_LABELS[c.channel] || c.channel} ${c.uv} UV(${c.dlRate}% 转化)`)
      .join(' · ');
    lines.push(`**昨日渠道质量**：${chText}`);
  }

  if (data.oses?.length) {
    const osText = data.oses
      .filter(o => o.os !== 'Unknown')
      .slice(0, 4)
      .map(o => `${o.os} ${o.uv}`)
      .join(' · ');
    if (osText) lines.push(`**访客系统（UV）**：${osText}`);
  }

  if (data.cnRegions?.length) {
    const regText = data.cnRegions
      .slice(0, 5)
      .map(r => `${r.region} ${r.uv}`)
      .join(' · ');
    lines.push(`**中国省市 TOP 5（UV）**：${regText}`);
  }

  if (contentData?.summary?.totalItems > 0) {
    const cs = contentData.summary;
    const deltaPart = cs.viewsDelta !== null && cs.viewsDelta !== undefined ? `（${fmtSigned(cs.viewsDelta)}）` : '';
    lines.push(
      '',
      '**站外内容多渠道表现（文章 + 视频）**',
      `- 全渠道累计播放/阅读：**${fmtNum(cs.totalViews)}**${deltaPart}｜总互动：**${fmtNum(cs.totalInteractions)}**（赞 ${fmtNum(cs.totalLikes)} · 藏 ${fmtNum(cs.totalFavorites)} · 评 ${fmtNum(cs.totalComments)}${cs.totalCoins ? ` · 币 ${fmtNum(cs.totalCoins)}` : ''}）｜已追踪 **${cs.totalItems}** 条`
    );
    if (contentData.byPlatform?.length) {
      const platLine = contentData.byPlatform
        .slice(0, 6)
        .map(p => `${p.label} ${fmtNum(p.views)}${p.viewsDelta > 0 ? `(+${fmtNum(p.viewsDelta)})` : ''}`)
        .join(' · ');
      lines.push(`- 分渠道阅读/播放：${platLine}`);
    }
    const ranked = [...(contentData.items || [])]
      .sort((a, b) => (b.viewsDelta || 0) - (a.viewsDelta || 0) || b.views - a.views)
      .slice(0, 5);
    if (ranked.length) {
      lines.push('- 重点内容直达 TOP 5：');
      ranked.forEach((it, idx) => {
        const inc = it.viewsDelta !== null && it.viewsDelta > 0 ? ` +${fmtNum(it.viewsDelta)}` : '';
        const utmInfo = it.siteUv > 0 ? ` · 引流 ${it.siteUv} UV` : '';
        const shortTitle = it.title.length > 36 ? `${it.title.slice(0, 35)}…` : it.title;
        lines.push(`  ${idx + 1}. [${it.platformLabel}] [${shortTitle}](${it.url})（${fmtNum(it.views)}${inc}${utmInfo}）`);
      });
    }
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

  let res = await fetch(`${SITE_URL}/api/stats?days=7&scope=yesterday`, {
    headers: { Authorization: `Bearer ${STATS_TOKEN}` },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to fetch ${SITE_URL}/api/stats -> HTTP ${res.status}: ${errText}`);
  }

  let data = await res.json();

  // If Cloudflare Edge hit GitHub's anonymous rate limit, fetch via Actions GITHUB_TOKEN & sync snapshot to D1
  if (!data.github?.available || data.github?.source === 'snapshot') {
    const freshGh = await fetchGithubDirect().catch(() => null);
    if (freshGh) {
      if (!DRY_RUN) {
        await syncGithubSnapshotToSite(freshGh);
        const refreshed = await fetch(`${SITE_URL}/api/stats?days=7&scope=yesterday`, {
          headers: { Authorization: `Bearer ${STATS_TOKEN}` },
        }).catch(() => null);
        if (refreshed?.ok) {
          data = await refreshed.json();
        } else {
          data.github = { ...data.github, ...freshGh };
        }
      } else {
        data.github = { ...data.github, ...freshGh };
      }
    }
  }

  const contentData = await fetch(`${SITE_URL}/api/content-metrics?days=7`, {
    headers: { Authorization: `Bearer ${STATS_TOKEN}` },
  })
    .then(r => (r.ok ? r.json() : null))
    .catch(() => null);

  const digest = buildDigestMarkdown(data, contentData);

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
