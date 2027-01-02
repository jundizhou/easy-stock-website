// Multi-platform content registry, URL detector, and public metrics fetchers.
// Zero third-party dependencies — shared by Cloudflare Pages Functions and Node.js sync scripts.

export const PLATFORMS = {
  bilibili: { id: 'bilibili', label: 'B 站', defaultType: 'video', autoSync: true, utmSource: 'bilibili', color: '#fb7299' },
  juejin: { id: 'juejin', label: '稀土掘金', defaultType: 'article', autoSync: true, utmSource: 'juejin', color: '#1e80ff' },
  csdn: { id: 'csdn', label: 'CSDN', defaultType: 'article', autoSync: true, utmSource: 'csdn', color: '#fc5531' },
  tencent: { id: 'tencent', label: '腾讯云社区', defaultType: 'article', autoSync: true, utmSource: 'tencent', color: '#0052d9' },
  zhihu: { id: 'zhihu', label: '知乎', defaultType: 'article', autoSync: false, utmSource: 'zhihu', color: '#0066ff' },
  x: { id: 'x', label: 'X (Twitter)', defaultType: 'article', autoSync: false, utmSource: 'x', color: '#0f1419' },
  wechat: { id: 'wechat', label: '微信公众号', defaultType: 'article', autoSync: false, utmSource: 'wechat', color: '#07c160' },
  xueqiu: { id: 'xueqiu', label: '雪球', defaultType: 'article', autoSync: false, utmSource: 'xueqiu', color: '#1369bf' },
  xiaohongshu: { id: 'xiaohongshu', label: '小红书', defaultType: 'article', autoSync: false, utmSource: 'xiaohongshu', color: '#ff2442' },
  douyin: { id: 'douyin', label: '抖音', defaultType: 'video', autoSync: false, utmSource: 'douyin', color: '#161823' },
  channels: { id: 'channels', label: '微信视频号', defaultType: 'video', autoSync: false, utmSource: 'channels', color: '#fa9d3b' },
  toutiao: { id: 'toutiao', label: '今日头条', defaultType: 'article', autoSync: false, utmSource: 'toutiao', color: '#f85959' },
  v2ex: { id: 'v2ex', label: 'V2EX / 社区', defaultType: 'article', autoSync: false, utmSource: 'v2ex', color: '#555555' },
  other: { id: 'other', label: '其他渠道', defaultType: 'article', autoSync: false, utmSource: 'other', color: '#6b7280' },
};

export const SEED_CONTENT_ITEMS = [
  {
    platform: 'bilibili',
    content_type: 'video',
    title: '收盘刷20个大V越看越乱？我用本地AI自动汇总雪球+淘股吧+知识星球，每晚准点推飞书',
    url: 'https://www.bilibili.com/video/BV1KJ2xzEENS/',
    external_id: 'BV1KJ2xzEENS',
    utm_source: 'bilibili',
    utm_campaign: 'daily-review-video',
    published_at: '2026-12-31',
    notes: '3:01 痛点场景实操视频（4:3/16:9 双安全区封面，7 段章节）',
    auto_sync: 1,
  },
  {
    platform: 'bilibili',
    content_type: 'video',
    title: '我做了个跑在本机的 A 股 AI 投研工作台：先算清财报与资金共振，再交大模型估值排雷（easy-stock）',
    url: 'https://www.bilibili.com/video/BV1rQ2SzCEiZ/',
    external_id: 'BV1rQ2SzCEiZ',
    utm_source: 'bilibili',
    utm_campaign: 'demo-v203',
    published_at: '2026-12-31',
    notes: '2:21 官网全功能 1080p60 实机演示母带',
    auto_sync: 1,
  },
  {
    platform: 'zhihu',
    content_type: 'article',
    title: '收盘刷 20 个大 V 越看越乱？我用本地 AI 自动同步雪球/淘股吧/知识星球，每晚 22:00 推飞书',
    url: 'https://zhuanlan.zhihu.com/p/2121977434690148254',
    external_id: '2121977434690148254',
    utm_source: 'zhihu',
    utm_campaign: 'p1-daily-review',
    published_at: '2026-12-31',
    notes: '知乎专栏大 V 自动复盘蓝海长文（配 3 张实机图）',
    auto_sync: 0,
  },
  {
    platform: 'zhihu',
    content_type: 'article',
    title: '为什么直接用大模型聊 A 股容易算错口径：我怎么用本机先算清财报再交给 AI 排雷',
    url: 'https://zhuanlan.zhihu.com/p/2121776823390491758',
    external_id: '2121776823390491758',
    utm_source: 'zhihu',
    utm_campaign: 'v2-buyside-article',
    published_at: '2026-12-30',
    notes: '知乎专栏首篇买方投研方法论长文',
    auto_sync: 0,
  },
  {
    platform: 'zhihu',
    content_type: 'article',
    title: '知乎 80 赞推荐帖作者置顶回复（easy-stock 官方锚点）',
    url: 'https://www.zhihu.com/pin/2092239094894151022',
    external_id: 'pin-2092239094894151022',
    utm_source: 'zhihu',
    utm_campaign: 'pin-reply',
    published_at: '2026-12-31',
    notes: '社区自发高赞推荐帖下的作者官方回复与官网锚点',
    auto_sync: 0,
  },
  {
    platform: 'juejin',
    content_type: 'article',
    title: '用 Electron + Go + SQLite + 双 Agent 搭本地 A 股 AI 投研工作台：如何消灭财报幻觉',
    url: 'https://juejin.cn/post/7725009021104242703',
    external_id: '7725009021104242703',
    utm_source: 'juejin',
    utm_campaign: 'arch-go-agent',
    published_at: '2026-12-31',
    notes: '稀土掘金技术架构实践长文',
    auto_sync: 1,
  },
  {
    platform: 'csdn',
    content_type: 'article',
    title: '开源 A 股 AI 投研工作台 easy-stock 架构解析：Go 本地计算引擎 + 双 Agent 运行时实践',
    url: 'https://blog.csdn.net/weixin_38131040/article/details/173336359',
    external_id: '173336359',
    utm_source: 'csdn',
    utm_campaign: 'arch-go-agent',
    published_at: '2026-12-31',
    notes: 'CSDN 架构解析文章（3 张原生托管图）',
    auto_sync: 1,
  },
  {
    platform: 'tencent',
    content_type: 'article',
    title: '本地 AI 投研 Agent 工程实践：用 Go 先算清 A 股财报单季与资金共振，再交大模型做买方排雷',
    url: 'https://cloud.tencent.com/developer/article/2826623',
    external_id: '2826623',
    utm_source: 'tencent',
    utm_campaign: 'arch-go-agent',
    published_at: '2026-12-31',
    notes: '腾讯云开发者社区工程实践文章',
    auto_sync: 1,
  },
  {
    platform: 'x',
    content_type: 'video',
    title: '【官方置顶】收盘刷 X、雪球、淘股吧、知识星球 20 个大 V 越看越乱？45 秒演示本地 AI 自动复盘流',
    url: 'https://x.com/vATFagTafAJIgCN/status/2138563247225921897',
    external_id: '2138563247225921897',
    utm_source: 'x',
    utm_campaign: 'x-review-demo',
    published_at: '2026-12-31',
    notes: '官方 X 置顶 Thread（含 45s 1080p60 演示视频 + 评论区直链）',
    auto_sync: 0,
  },
  {
    platform: 'x',
    content_type: 'video',
    title: '【大 V 推荐 · 77.9K 阅】@Smartpigai 推荐 easy-stock（已留作者官方回复）',
    url: 'https://x.com/Smartpigai/status/2103790990041731077',
    external_id: '2103790990041731077',
    utm_source: 'x',
    utm_campaign: 'kol-reply',
    published_at: '2026-09-26',
    notes: '77.9K Views / 281 Likes / 77 Reposts，已挂作者官网回复',
    auto_sync: 0,
    initial_metrics: { views: 77900, likes: 281, favorites: 0, comments: 39, shares: 77 },
  },
  {
    platform: 'x',
    content_type: 'article',
    title: '【大 V 推荐 · 62.4K 阅】@NFTCPS 鸟哥推荐 easy-stock（已留作者官方回复）',
    url: 'https://x.com/NFTCPS/status/2104141043163693503',
    external_id: '2104141043163693503',
    utm_source: 'x',
    utm_campaign: 'kol-reply',
    published_at: '2026-09-27',
    notes: '62.4K Views / 67 Likes / 16 Reposts，已挂作者官网回复',
    auto_sync: 0,
    initial_metrics: { views: 62400, likes: 67, favorites: 0, comments: 18, shares: 16 },
  },
  {
    platform: 'x',
    content_type: 'article',
    title: '【大 V 推荐 · 25.7K 阅】@fhwofjow51260 娜美知识库推荐 easy-stock（已追评官网更新）',
    url: 'https://x.com/fhwofjow51260/status/2124118027231023264',
    external_id: '2124118027231023264',
    utm_source: 'x',
    utm_campaign: 'kol-reply',
    published_at: '2026-11-21',
    notes: '25.7K Views / 260 Likes / 62 Reposts，原 12 赞作者评论下已追评官网',
    auto_sync: 0,
    initial_metrics: { views: 25700, likes: 260, favorites: 0, comments: 10, shares: 62 },
  },
  {
    platform: 'x',
    content_type: 'video',
    title: '【大 V 推荐 · 9.6K 阅】@TiedGST 泰德搞薯条 1:14 实机视频推荐（已留作者回复）',
    url: 'https://x.com/TiedGST/status/2129021688062820825',
    external_id: '2129021688062820825',
    utm_source: 'x',
    utm_campaign: 'kol-reply',
    published_at: '2026-12-05',
    notes: '9.6K Views / 35 Likes / 9 Reposts，已挂作者官网与实战手册回复',
    auto_sync: 0,
    initial_metrics: { views: 9607, likes: 35, favorites: 0, comments: 4, shares: 9 },
  },
  {
    platform: 'x',
    content_type: 'article',
    title: '【大 V 推荐 · Dec 29】@Curingieul 推荐 v2.0.3 本地防财报幻觉（已留作者回复）',
    url: 'https://x.com/Curingieul/status/2137844775315476844',
    external_id: '2137844775315476844',
    utm_source: 'x',
    utm_campaign: 'kol-reply',
    published_at: '2026-12-29',
    notes: 'Dec 29 新推，已挂作者官网与实机演示回复',
    auto_sync: 0,
    initial_metrics: { views: 351, likes: 1, favorites: 0, comments: 4, shares: 0 },
  },
  {
    platform: 'wechat',
    content_type: 'article',
    title: '【实战合集 00】一个交易日怎么用 easy-stock？从免 Key 看盘到 AI 复盘的完整动线',
    url: 'https://mp.weixin.qq.com/s/yGncGXqbyw97anwYRcJhjw',
    external_id: 'yGncGXqbyw97anwYRcJhjw',
    utm_source: 'wechat',
    utm_campaign: 'daily-workflow-roadmap',
    published_at: '2027-01-01',
    notes: '公众号《easy-stock 全工具实战合集》第 00 篇（原创 + easy-stock 合集）',
    auto_sync: 0,
  },
  {
    platform: 'zhihu',
    content_type: 'article',
    title: '朋友推了一只 A 股先别急着买：先跑 30 秒「量化速览」，再用 5 类公司原型做三情景估值与财报排雷',
    url: 'https://zhuanlan.zhihu.com/p/2122481694125069488',
    external_id: '2122481694125069488',
    utm_source: 'zhihu',
    utm_campaign: 'ops-20270101-stock-ai',
    published_at: '2027-01-01',
    notes: '知乎专栏个股买方估值排雷实战（2.35:1 宽幅头图 + 2 张实机标注图）',
    auto_sync: 0,
  },
  {
    platform: 'juejin',
    content_type: 'article',
    title: '每天跑复盘、个股排雷和持仓体检烧多少 Token？本地 A 股 AI 投研工作台的成本可观测性与无人值守流水线实践',
    url: 'https://juejin.cn/post/7725440102508445723',
    external_id: '7725440102508445723',
    utm_source: 'juejin',
    utm_campaign: 'ops-20270101-token-ops',
    published_at: '2027-01-01',
    notes: '稀土掘金 Token 成本账本与无人值守自动化流水线工程长文',
    auto_sync: 1,
  },
  {
    platform: 'csdn',
    content_type: 'article',
    title: '买了 8 只 A 股以为很分散，结果大跌一起跌？开源本地 AI 工具四维持仓体检 + 同口径调仓对比实战',
    url: 'https://blog.csdn.net/weixin_38131040/article/details/173379422',
    external_id: '173379422',
    utm_source: 'csdn',
    utm_campaign: 'ops-20270101-portfolio',
    published_at: '2027-01-01',
    notes: 'CSDN 原创实战教程：固定四维评分与同口径调仓对比（2 张实机标注图）',
    auto_sync: 1,
  },
  {
    platform: 'tencent',
    content_type: 'article',
    title: '从聊天框到可导出 SOTP 估值看板：本地双 Agent（Hermes/Codex）+ 自定义 Skills/MCP 的投研工程落地',
    url: 'https://cloud.tencent.com/developer/article/2827807',
    external_id: '2827807',
    utm_source: 'tencent',
    utm_campaign: 'ops-20270101-sotp-agent',
    published_at: '2027-01-01',
    notes: '腾讯云开发者社区原创：Hermes/Codex 双 Agent + SOTP 估值长图看板落地',
    auto_sync: 1,
  },
  {
    platform: 'x',
    content_type: 'article',
    title: '装完 easy-stock 不用先买 API Key：A 股 16 项看盘共振、智能雷达、连板心法与趋势题材底座（4 图 Thread）',
    url: 'https://x.com/vATFagTafAJIgCN/status/2139028038675509386',
    external_id: '2139028038675509386',
    utm_source: 'x',
    utm_campaign: 'ops-20270101-nokey-base',
    published_at: '2027-01-01',
    notes: '官方 X 两连发 Thread（主帖 4 张实机图无外链保权重 + 副帖挂官网 13 篇合集 UTM 与 GitHub）',
    auto_sync: 0,
  },
  {
    platform: 'bilibili',
    content_type: 'article',
    title: '【B 站图文动态】上班没时间盯盘、追高老吃面？3 步免 Key 盘中纪律（4 张实机图）',
    url: 'https://t.bilibili.com/1288406763369922568',
    external_id: '1288406763369922568',
    utm_source: 'bilibili',
    utm_campaign: 'ops-20270101-intraday',
    published_at: '2027-01-01',
    notes: 'B 站 4 图盘中纪律图文动态（评论区引导下期实机视频选题）',
    auto_sync: 0,
  },
];

const BROWSER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export function normalizeContentUrl(rawUrl = '') {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  try {
    const u = new URL(candidate);
    u.hash = '';
    // Strip noisy tracking params on known platforms while preserving WeChat/Xueqiu required query keys
    if (
      u.hostname.includes('bilibili.com') ||
      u.hostname.includes('zhihu.com') ||
      u.hostname.includes('juejin.cn') ||
      u.hostname.includes('csdn.net') ||
      u.hostname.includes('cloud.tencent.com') ||
      u.hostname === 'x.com' ||
      u.hostname.endsWith('.x.com') ||
      u.hostname.includes('twitter.com')
    ) {
      u.search = '';
    }
    if (u.hostname.includes('twitter.com')) {
      u.hostname = 'x.com';
    }
    return u.toString();
  } catch {
    return trimmed.slice(0, 500);
  }
}

export function detectContentFromUrl(rawUrl = '') {
  const url = normalizeContentUrl(rawUrl);
  if (!url) {
    return {
      url: '',
      platform: 'other',
      contentType: 'article',
      externalId: '',
      utmSource: 'other',
      autoSync: false,
    };
  }

  let host = '';
  let pathname = '';
  try {
    const u = new URL(url);
    host = u.hostname.toLowerCase();
    pathname = u.pathname;
  } catch {
    return {
      url,
      platform: 'other',
      contentType: 'article',
      externalId: '',
      utmSource: 'other',
      autoSync: false,
    };
  }

  if (host.includes('bilibili.com') || host.includes('b23.tv')) {
    if (host === 't.bilibili.com') {
      const dm = pathname.match(/\/(\d+)/);
      const dynId = dm ? dm[1] : '';
      return {
        url: dynId ? `https://t.bilibili.com/${dynId}` : url,
        platform: 'bilibili',
        contentType: 'article',
        externalId: dynId,
        utmSource: 'bilibili',
        autoSync: false,
      };
    }
    const m = pathname.match(/\/video\/(BV[0-9A-Za-z]+)/i);
    const bvid = m ? m[1] : '';
    const canonical = bvid ? `https://www.bilibili.com/video/${bvid}/` : url;
    return {
      url: canonical,
      platform: 'bilibili',
      contentType: 'video',
      externalId: bvid,
      utmSource: 'bilibili',
      autoSync: Boolean(bvid),
    };
  }

  if (host.includes('juejin.cn')) {
    const m = pathname.match(/\/post\/(\d+)/);
    const id = m ? m[1] : '';
    const canonical = id ? `https://juejin.cn/post/${id}` : url;
    return {
      url: canonical,
      platform: 'juejin',
      contentType: 'article',
      externalId: id,
      utmSource: 'juejin',
      autoSync: Boolean(id),
    };
  }

  if (host.includes('csdn.net')) {
    const m = pathname.match(/\/article\/details\/(\d+)/);
    const id = m ? m[1] : '';
    return {
      url,
      platform: 'csdn',
      contentType: 'article',
      externalId: id,
      utmSource: 'csdn',
      autoSync: Boolean(id),
    };
  }

  if (host.includes('cloud.tencent.com')) {
    const m = pathname.match(/\/developer\/article\/(\d+)/);
    const id = m ? m[1] : '';
    const canonical = id ? `https://cloud.tencent.com/developer/article/${id}` : url;
    return {
      url: canonical,
      platform: 'tencent',
      contentType: 'article',
      externalId: id,
      utmSource: 'tencent',
      autoSync: Boolean(id),
    };
  }

  if (host === 'x.com' || host.endsWith('.x.com') || host.includes('twitter.com')) {
    const m = pathname.match(/\/([^/]+)\/status\/(\d+)/i);
    const id = m ? m[2] : '';
    const canonical = m ? `https://x.com/${m[1]}/status/${m[2]}` : url;
    return {
      url: canonical,
      platform: 'x',
      contentType: 'article',
      externalId: id,
      utmSource: 'x',
      autoSync: false,
    };
  }

  if (host.includes('zhihu.com')) {
    const mP = pathname.match(/\/p\/(\d+)/);
    const mAns = pathname.match(/\/answer\/(\d+)/);
    const mPin = pathname.match(/\/pin\/(\d+)/);
    const id = mP ? mP[1] : mAns ? `ans-${mAns[1]}` : mPin ? `pin-${mPin[1]}` : '';
    return {
      url,
      platform: 'zhihu',
      contentType: 'article',
      externalId: id,
      utmSource: 'zhihu',
      autoSync: false,
    };
  }

  if (host.includes('mp.weixin.qq.com') || host.includes('weixin.qq.com')) {
    const m = pathname.match(/\/s\/([A-Za-z0-9_-]+)/);
    return {
      url,
      platform: 'wechat',
      contentType: 'article',
      externalId: m ? m[1] : '',
      utmSource: 'wechat',
      autoSync: false,
    };
  }

  if (host.includes('xueqiu.com')) {
    const m = pathname.match(/\/(\d+\/\d+)/);
    return {
      url,
      platform: 'xueqiu',
      contentType: 'article',
      externalId: m ? m[1] : '',
      utmSource: 'xueqiu',
      autoSync: false,
    };
  }

  if (host.includes('xiaohongshu.com') || host.includes('xhslink.com')) {
    const m = pathname.match(/\/(?:explore|discovery\/item)\/([A-Za-z0-9]+)/);
    return {
      url,
      platform: 'xiaohongshu',
      contentType: 'article',
      externalId: m ? m[1] : '',
      utmSource: 'xiaohongshu',
      autoSync: false,
    };
  }

  if (host.includes('douyin.com')) {
    const m = pathname.match(/\/video\/(\d+)/);
    return {
      url,
      platform: 'douyin',
      contentType: 'video',
      externalId: m ? m[1] : '',
      utmSource: 'douyin',
      autoSync: false,
    };
  }

  if (host.includes('toutiao.com')) {
    const m = pathname.match(/\/(?:article|w|i)\/(\d+)/);
    return {
      url,
      platform: 'toutiao',
      contentType: 'article',
      externalId: m ? m[1] : '',
      utmSource: 'toutiao',
      autoSync: false,
    };
  }

  if (host.includes('v2ex.com')) {
    const m = pathname.match(/\/t\/(\d+)/);
    return {
      url,
      platform: 'v2ex',
      contentType: 'article',
      externalId: m ? m[1] : '',
      utmSource: 'v2ex',
      autoSync: false,
    };
  }

  return {
    url,
    platform: 'other',
    contentType: 'article',
    externalId: '',
    utmSource: 'other',
    autoSync: false,
  };
}

function unixSecToBeijingDate(sec) {
  const n = Number(sec || 0);
  if (!Number.isFinite(n) || n <= 0) return '';
  const d = new Date(n * 1000 + 8 * 3600 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseChineseCount(raw = '') {
  const s = String(raw || '').replace(/,/g, '').trim();
  if (!s) return 0;
  const m = s.match(/^([\d.]+)\s*([万wWkK])?/);
  if (!m) return 0;
  const num = Number(m[1]);
  if (!Number.isFinite(num)) return 0;
  const unit = (m[2] || '').toLowerCase();
  if (unit === '万' || unit === 'w') return Math.round(num * 10000);
  if (unit === 'k') return Math.round(num * 1000);
  return Math.round(num);
}

function decodeHtmlEntities(str = '') {
  return String(str || '')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&nbsp;', ' ')
    .trim();
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 8500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'user-agent': BROWSER_UA,
        'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchBilibiliMetrics(item) {
  const detected = detectContentFromUrl(item.url);
  const bvid = item.external_id || item.externalId || detected.externalId;
  if (!bvid) return { ok: false, error: 'Missing Bilibili BV ID' };

  const res = await fetchWithTimeout(
    `https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(bvid)}`,
    { headers: { referer: 'https://www.bilibili.com/' } }
  );
  if (!res.ok) return { ok: false, error: `Bilibili HTTP ${res.status}` };
  const json = await res.json();
  if (json.code !== 0 || !json.data) {
    return { ok: false, error: `Bilibili API code ${json.code}: ${json.message || 'unavailable'}` };
  }
  const d = json.data;
  const st = d.stat || {};
  return {
    ok: true,
    title: String(d.title || '').trim(),
    publishedAt: unixSecToBeijingDate(d.pubdate),
    metrics: {
      views: Number(st.view || 0),
      likes: Number(st.like || 0),
      favorites: Number(st.favorite || 0),
      comments: Number(st.reply || 0),
      shares: Number(st.share || 0),
      extra: {
        coin: Number(st.coin || 0),
        danmaku: Number(st.danmaku || 0),
        duration: Number(d.duration || 0),
      },
    },
  };
}

async function fetchJuejinMetrics(item) {
  const detected = detectContentFromUrl(item.url);
  const articleId = item.external_id || item.externalId || detected.externalId;
  if (!articleId) return { ok: false, error: 'Missing Juejin article ID' };

  const res = await fetchWithTimeout('https://api.juejin.cn/content_api/v1/article/detail', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://juejin.cn',
      referer: `https://juejin.cn/post/${articleId}`,
    },
    body: JSON.stringify({ article_id: String(articleId), client_type: 2608 }),
  });
  if (!res.ok) return { ok: false, error: `Juejin HTTP ${res.status}` };
  const json = await res.json();
  const info = json?.data?.article_info;
  if (json.err_no !== 0 || !info) {
    return { ok: false, error: `Juejin API error ${json.err_no}: ${json.err_msg || 'unavailable'}` };
  }
  return {
    ok: true,
    title: String(info.title || '').trim(),
    publishedAt: unixSecToBeijingDate(info.ctime),
    metrics: {
      views: Number(info.view_count || 0),
      likes: Number(info.digg_count || 0),
      favorites: Number(info.collect_count || 0),
      comments: Number(info.comment_count || 0),
      shares: 0,
      extra: {},
    },
  };
}

async function fetchTencentMetrics(item) {
  const detected = detectContentFromUrl(item.url);
  const articleId = item.external_id || item.externalId || detected.externalId;
  const targetUrl = articleId ? `https://cloud.tencent.com/developer/article/${articleId}` : item.url;
  const res = await fetchWithTimeout(targetUrl, {
    headers: { accept: 'text/html,application/xhtml+xml' },
  });
  if (!res.ok) return { ok: false, error: `Tencent HTTP ${res.status}` };
  const html = await res.text();

  const readMatch = html.match(/"showReadNum"\s*:\s*(\d+)/);
  if (!readMatch) {
    return { ok: false, error: 'Could not locate Tencent article metrics in HTML' };
  }
  const likeMatch = html.match(/"likeNum"\s*:\s*(\d+)/);
  const favMatch = html.match(/"favNum"\s*:\s*(\d+)/);
  const commentMatch = html.match(/"commentNum"\s*:\s*(\d+)/);
  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  const cleanTitle = titleMatch
    ? decodeHtmlEntities(titleMatch[1]).replace(/[-–—]腾讯云开发者社区.*$/, '').trim()
    : '';

  return {
    ok: true,
    title: cleanTitle,
    publishedAt: '',
    metrics: {
      views: Number(readMatch[1] || 0),
      likes: Number(likeMatch?.[1] || 0),
      favorites: Number(favMatch?.[1] || 0),
      comments: Number(commentMatch?.[1] || 0),
      shares: 0,
      extra: {},
    },
  };
}

async function fetchCsdnMetrics(item) {
  const detected = detectContentFromUrl(item.url);
  const articleId = String(item.external_id || item.externalId || detected.externalId || '').trim();
  const userMatch = String(item.url || '').match(/blog\.csdn\.net\/([^/?#]+)\/article\/details\/(\d+)/i);
  const username = userMatch ? userMatch[1] : '';

  // Prefer CSDN's clean public JSON blog list endpoint (exact view/digg/collect/comment counts)
  if (username && articleId) {
    for (let page = 1; page <= 3; page += 1) {
      const apiUrl = `https://blog.csdn.net/community/home-api/v1/get-business-list?page=${page}&size=30&businessType=blog&orderby=&noMore=false&year=&month=&username=${encodeURIComponent(username)}`;
      const res = await fetchWithTimeout(apiUrl, {
        headers: { referer: `https://blog.csdn.net/${username}` },
      });
      if (!res.ok) break;
      const json = await res.json().catch(() => null);
      const list = json?.data?.list;
      if (!Array.isArray(list) || list.length === 0) break;
      const found = list.find(entry => String(entry.articleId) === articleId);
      if (found) {
        return {
          ok: true,
          title: String(found.title || '').trim(),
          publishedAt: String(found.postTime || '').slice(0, 10),
          metrics: {
            views: Number(found.viewCount || 0),
            likes: Number(found.diggCount || 0),
            favorites: Number(found.collectCount || 0),
            comments: Number(found.commentCount || 0),
            shares: 0,
            extra: {},
          },
        };
      }
      if (list.length < 30) break;
    }
  }

  // Fallback to article HTML metadata
  const res = await fetchWithTimeout(item.url, {
    headers: { accept: 'text/html,application/xhtml+xml' },
  });
  if (!res.ok) return { ok: false, error: `CSDN HTTP ${res.status}` };
  const html = await res.text();

  const ogDesc =
    html.match(/<meta[^>]+(?:property|name)=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:description["']/i)?.[1] ||
    '';

  const viewRaw =
    ogDesc.match(/文章浏览阅读\s*([\d.,]+[万wWkK]?)\s*次/)?.[1] ||
    html.match(/class="read-count"[^>]*>\s*([\d.,]+[万wWkK]?)/i)?.[1] ||
    html.match(/阅读数?[:：]?\s*([\d.,]+[万wWkK]?)/)?.[1];

  if (!viewRaw) {
    return { ok: false, error: 'Could not locate CSDN read count in HTML' };
  }

  const likeRaw =
    ogDesc.match(/点赞\s*([\d.,]+[万wWkK]?)\s*次/)?.[1] ||
    html.match(/id="spanCount"[^>]*>\s*([\d.,]+[万wWkK]?)/i)?.[1] ||
    '0';
  const favRaw =
    ogDesc.match(/收藏\s*([\d.,]+[万wWkK]?)\s*次/)?.[1] ||
    html.match(/id="get-collection"[^>]*>\s*([\d.,]+[万wWkK]?)/i)?.[1] ||
    '0';
  const commentRaw =
    ogDesc.match(/评论\s*([\d.,]+[万wWkK]?)\s*次/)?.[1] ||
    html.match(/var\s+commentCount\s*=\s*(\d+)/)?.[1] ||
    '0';

  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  const cleanTitle = titleMatch
    ? decodeHtmlEntities(titleMatch[1]).replace(/[-_–—]CSDN博客.*$/i, '').trim()
    : '';

  return {
    ok: true,
    title: cleanTitle,
    publishedAt: '',
    metrics: {
      views: parseChineseCount(viewRaw),
      likes: parseChineseCount(likeRaw),
      favorites: parseChineseCount(favRaw),
      comments: parseChineseCount(commentRaw),
      shares: 0,
      extra: {},
    },
  };
}

export async function fetchPublicContentMetrics(item) {
  const platform = String(item?.platform || '').toLowerCase();
  try {
    if (platform === 'bilibili') return await fetchBilibiliMetrics(item);
    if (platform === 'juejin') return await fetchJuejinMetrics(item);
    if (platform === 'tencent') return await fetchTencentMetrics(item);
    if (platform === 'csdn') return await fetchCsdnMetrics(item);
    return { ok: false, skipped: true, error: `Platform "${platform}" requires creator-studio bookmarklet or manual update` };
  } catch (err) {
    return { ok: false, error: err?.message || String(err) };
  }
}
