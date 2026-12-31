// Private editorial operations analytics dashboard for easy-stock.org (/admin/stats/)
const STORAGE_KEY = 'easy_stock_stats_token';

const PAGE_TITLES = {
  '/': '官网首页（中文）',
  '/en/': 'English Home',
  '/en/guide/': 'English Quickstart',
  '/en/compare/': 'English Comparison',
  '/en/faq/': 'English FAQ',
  '/faq/': '常见问题百科（16 问）',
  '/about/': '关于与安全透明声明',
  '/play/': '互动 · 重生之我在 A 股活过 30 天',
  '/changelog/': '版本更新日志',
  '/blog/': '实战博客首页',
  '/blog/series/tool-playbook/': '合集 · 13 篇全工具实战目录',
  '/features/stock-research/': '专题 · AI 个股估值排雷',
  '/features/daily-review/': '专题 · 大 V 自动复盘共识',
  '/features/portfolio-audit/': '专题 · AI 持仓风控体检',
  '/features/market-resonance/': '专题 · 16 项资金共振与游资心法',
  '/blog/compare-vs-generic-ai/': '深度对比 · 通用大模型 vs easy-stock',
  '/blog/daily-workflow-roadmap/': '00 · 全景导读：一个交易日完整动线',
  '/blog/first-time-setup/': '01 · 安装与首次配置指南',
  '/blog/ai-cockpit-all-day/': '02 · 全天候 AI 总控台实战',
  '/blog/intraday-resonance-and-pulse/': '03 · 盘中共振对比与快讯',
  '/blog/monitor-center-smart-radar/': '04 · 监控中心智能雷达与预警',
  '/blog/limit-up-and-trading-mastery/': '05 · 短线连板与 21 位游资心法',
  '/blog/theme-radar-and-index-kline/': '06 · 趋势题材雷达与题材 K 线',
  '/blog/market-funds-and-research-signals/': '07 · 13 项资金与研究信号核验',
  '/blog/stock-ai-valuation-and-redflags/': '08 · A 股个股买方估值与排雷',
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
  x: 'X (Twitter)',
  baidu: '百度搜索',
  google: 'Google 搜索',
  bing: 'Bing 搜索',
  ai_search: 'AI 搜索（ChatGPT/Kimi/Perplexity 等）',
  dev_community: '开发者社区（V2EX/掘金/CSDN/LinuxDo）',
  social: '社交平台（小红书/微博/抖音/头条）',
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
  'github-star-header': '★ 点 Star（顶栏按钮）',
  'github-star-hero': '★ 点 Star（首页 Hero）',
  'github-star-download': '★ 点 Star（下载区支持条）',
  'github-star-blog': '★ 点 Star（博客文末 CTA）',
  'github-star-play': '★ 点 Star（重生小游戏结局）',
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

const WS_TAB_LABELS = {
  'ws-stock': '工作台 · AI 个股研报',
  'ws-cockpit': '工作台 · AI 总控台',
  'ws-review': '工作台 · AI 大 V 复盘',
  'ws-portfolio': '工作台 · AI 持仓巡检',
  'ws-chat': '工作台 · AI 对话与看板',
  'ws-overview': '工作台 · 行情总览 16 视图',
  'ws-monitor': '工作台 · 监控中心',
  'ws-market': '工作台 · 连板与题材',
  'ws-mastery': '工作台 · 21 位游资心法',
  'sub:rev-diary': '子视图 · 复盘日记',
  'sub:rev-consensus': '子视图 · 每日共识',
  'sub:port-inspect': '子视图 · 持仓巡检',
  'sub:port-opt': '子视图 · 调仓对比',
  'sub:mkt-ladder': '子视图 · 短线连板',
  'sub:mkt-theme': '子视图 · 趋势题材',
};

const EVENT_LABELS = {
  pageview: '浏览页面',
  page_engage: '停留上报',
  download_click: '下载点击',
  download_view: '触达下载区',
  video_play: '播放短片',
  video_chapter: '视频章节',
  ws_tab: '工作台 Tab',
  lightbox_open: '放大截图',
  faq_open: '展开 FAQ',
  blog_filter: '博客筛选',
  outbound_click: '外链跳转',
  blog_read_complete: '博客完读',
  game_start: '小游戏开局',
  game_tool_use: '开启透视镜',
  game_finish: '小游戏完局',
  game_poster_save: '保存战绩图',
};

const DEVICE_LABELS = {
  desktop: '桌面端',
  mobile: '移动端',
  tablet: '平板',
};

const CONTENT_PLATFORMS = {
  bilibili: { label: 'B 站', color: '#fb7299', defaultType: 'video', autoSync: true },
  juejin: { label: '稀土掘金', color: '#1e80ff', defaultType: 'article', autoSync: true },
  csdn: { label: 'CSDN', color: '#fc5531', defaultType: 'article', autoSync: true },
  tencent: { label: '腾讯云社区', color: '#0052d9', defaultType: 'article', autoSync: true },
  zhihu: { label: '知乎', color: '#0066ff', defaultType: 'article', autoSync: false },
  x: { label: 'X (Twitter)', color: '#0f1419', defaultType: 'article', autoSync: false },
  wechat: { label: '微信公众号', color: '#07c160', defaultType: 'article', autoSync: false },
  xueqiu: { label: '雪球', color: '#1369bf', defaultType: 'article', autoSync: false },
  xiaohongshu: { label: '小红书', color: '#ff2442', defaultType: 'article', autoSync: false },
  douyin: { label: '抖音', color: '#161823', defaultType: 'video', autoSync: false },
  channels: { label: '微信视频号', color: '#fa9d3b', defaultType: 'video', autoSync: false },
  toutiao: { label: '今日头条', color: '#f85959', defaultType: 'article', autoSync: false },
  v2ex: { label: 'V2EX / 社区', color: '#555555', defaultType: 'article', autoSync: false },
  other: { label: '其他渠道', color: '#6b7280', defaultType: 'article', autoSync: false },
};

function detectPlatformClient(rawUrl = '') {
  const s = String(rawUrl || '').trim();
  if (!s) return null;
  let host = '';
  try {
    host = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (host.includes('bilibili.com') || host.includes('b23.tv')) return 'bilibili';
  if (host.includes('juejin.cn')) return 'juejin';
  if (host.includes('csdn.net')) return 'csdn';
  if (host.includes('cloud.tencent.com')) return 'tencent';
  if (host.includes('zhihu.com')) return 'zhihu';
  if (host === 'x.com' || host.endsWith('.x.com') || host.includes('twitter.com')) return 'x';
  if (host.includes('weixin.qq.com') || host.includes('wechat.com')) return 'wechat';
  if (host.includes('xueqiu.com')) return 'xueqiu';
  if (host.includes('xiaohongshu.com') || host.includes('xhslink.com')) return 'xiaohongshu';
  if (host.includes('douyin.com')) return 'douyin';
  if (host.includes('toutiao.com')) return 'toutiao';
  if (host.includes('v2ex.com')) return 'v2ex';
  return 'other';
}

function getBeijingTodayStr() {
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function buildUtmPromoUrl(platform, campaign) {
  const src = encodeURIComponent(String(platform || 'other').trim().toLowerCase());
  const camp = String(campaign || '').trim();
  if (!camp) return `https://easy-stock.org/?utm_source=${src}`;
  return `https://easy-stock.org/?utm_source=${src}&utm_campaign=${encodeURIComponent(camp)}`;
}

function buildDemoContentData() {
  const today = getBeijingTodayStr();
  const items = [
    {
      id: 1,
      platform: 'bilibili',
      platformLabel: 'B 站',
      platformColor: '#fb7299',
      contentType: 'video',
      title: '收盘刷20个大V越看越乱？我用本地AI自动汇总雪球+淘股吧+知识星球，每晚准点推飞书',
      url: 'https://www.bilibili.com/video/BV1KJ2xzEENS/',
      externalId: 'BV1KJ2xzEENS',
      utmSource: 'bilibili',
      utmCampaign: 'daily-review-video',
      publishedAt: today,
      notes: '3:01 痛点场景实操视频',
      autoSync: true,
      hasMetrics: true,
      views: 1860,
      viewsDelta: 420,
      likes: 112,
      favorites: 94,
      comments: 28,
      shares: 19,
      coins: 46,
      danmaku: 15,
      metricDay: today,
      metricSource: 'auto',
      siteUv: 184,
      sitePv: 412,
      siteDownloads: 42,
      siteDownloadRate: 22.8,
    },
    {
      id: 2,
      platform: 'zhihu',
      platformLabel: '知乎',
      platformColor: '#0066ff',
      contentType: 'article',
      title: '收盘刷 20 个大 V 越看越乱？我用本地 AI 自动同步雪球/淘股吧/知识星球，每晚 22:00 推飞书',
      url: 'https://zhuanlan.zhihu.com/p/2121977434690148254',
      externalId: '2121977434690148254',
      utmSource: 'zhihu',
      utmCampaign: 'p1-daily-review',
      publishedAt: today,
      notes: '知乎专栏大 V 自动复盘长文',
      autoSync: false,
      hasMetrics: true,
      views: 3420,
      viewsDelta: 680,
      likes: 86,
      favorites: 142,
      comments: 19,
      shares: 12,
      coins: 0,
      danmaku: 0,
      metricDay: today,
      metricSource: 'bookmarklet',
      siteUv: 238,
      sitePv: 520,
      siteDownloads: 54,
      siteDownloadRate: 22.7,
    },
    {
      id: 3,
      platform: 'juejin',
      platformLabel: '稀土掘金',
      platformColor: '#1e80ff',
      contentType: 'article',
      title: '用 Electron + Go + SQLite + 双 Agent 搭本地 A 股 AI 投研工作台：如何消灭财报幻觉',
      url: 'https://juejin.cn/post/7725009021104242703',
      externalId: '7725009021104242703',
      utmSource: 'juejin',
      utmCampaign: 'arch-go-agent',
      publishedAt: today,
      notes: '掘金技术架构实践',
      autoSync: true,
      hasMetrics: true,
      views: 1240,
      viewsDelta: 210,
      likes: 34,
      favorites: 58,
      comments: 7,
      shares: 0,
      coins: 0,
      danmaku: 0,
      metricDay: today,
      metricSource: 'auto',
      siteUv: 96,
      sitePv: 210,
      siteDownloads: 19,
      siteDownloadRate: 19.8,
    },
    {
      id: 4,
      platform: 'csdn',
      platformLabel: 'CSDN',
      platformColor: '#fc5531',
      contentType: 'article',
      title: '开源 A 股 AI 投研工作台 easy-stock 架构解析：Go 本地计算引擎 + 双 Agent 运行时实践',
      url: 'https://blog.csdn.net/weixin_38131040/article/details/173336359',
      externalId: '173336359',
      utmSource: 'csdn',
      utmCampaign: 'arch-go-agent',
      publishedAt: today,
      notes: 'CSDN 架构解析文章',
      autoSync: true,
      hasMetrics: true,
      views: 890,
      viewsDelta: 145,
      likes: 18,
      favorites: 29,
      comments: 4,
      shares: 0,
      coins: 0,
      danmaku: 0,
      metricDay: today,
      metricSource: 'auto',
      siteUv: 48,
      sitePv: 96,
      siteDownloads: 9,
      siteDownloadRate: 18.8,
    },
    {
      id: 5,
      platform: 'tencent',
      platformLabel: '腾讯云社区',
      platformColor: '#0052d9',
      contentType: 'article',
      title: '本地 AI 投研 Agent 工程实践：用 Go 先算清 A 股财报单季与资金共振，再交大模型做买方排雷',
      url: 'https://cloud.tencent.com/developer/article/2826623',
      externalId: '2826623',
      utmSource: 'tencent',
      utmCampaign: 'arch-go-agent',
      publishedAt: today,
      notes: '腾讯云开发者社区工程实践',
      autoSync: true,
      hasMetrics: true,
      views: 560,
      viewsDelta: 90,
      likes: 12,
      favorites: 17,
      comments: 2,
      shares: 0,
      coins: 0,
      danmaku: 0,
      metricDay: today,
      metricSource: 'auto',
      siteUv: 32,
      sitePv: 68,
      siteDownloads: 6,
      siteDownloadRate: 18.8,
    },
  ];
  return {
    today,
    days: 14,
    needsMigration: false,
    summary: {
      totalItems: items.length,
      videoCount: 1,
      articleCount: 4,
      autoCount: 4,
      manualCount: 1,
      totalViews: 7970,
      viewsDelta: 1545,
      totalLikes: 262,
      totalFavorites: 340,
      totalComments: 60,
      totalShares: 31,
      totalCoins: 46,
      totalInteractions: 739,
      totalSiteUv: 598,
      totalSiteDownloads: 130,
    },
    byPlatform: [
      { platform: 'zhihu', label: '知乎', color: '#0066ff', autoSync: false, count: 1, views: 3420, viewsDelta: 680, avgViews: 3420, likes: 86, favorites: 142, comments: 19, shares: 12, coins: 0, interactions: 259, siteUv: 238, siteDownloads: 54 },
      { platform: 'bilibili', label: 'B 站', color: '#fb7299', autoSync: true, count: 1, views: 1860, viewsDelta: 420, avgViews: 1860, likes: 112, favorites: 94, comments: 28, shares: 19, coins: 46, interactions: 299, siteUv: 184, siteDownloads: 42 },
      { platform: 'juejin', label: '稀土掘金', color: '#1e80ff', autoSync: true, count: 1, views: 1240, viewsDelta: 210, avgViews: 1240, likes: 34, favorites: 58, comments: 7, shares: 0, coins: 0, interactions: 99, siteUv: 96, siteDownloads: 19 },
      { platform: 'csdn', label: 'CSDN', color: '#fc5531', autoSync: true, count: 1, views: 890, viewsDelta: 145, avgViews: 890, likes: 18, favorites: 29, comments: 4, shares: 0, coins: 0, interactions: 51, siteUv: 48, siteDownloads: 9 },
      { platform: 'tencent', label: '腾讯云社区', color: '#0052d9', autoSync: true, count: 1, views: 560, viewsDelta: 90, avgViews: 560, likes: 12, favorites: 17, comments: 2, shares: 0, coins: 0, interactions: 31, siteUv: 32, siteDownloads: 6 },
    ],
    items,
  };
}

function buildBookmarkletCode(token, endpoint) {
  const safeToken = JSON.stringify(token || '');
  const safeEndpoint = JSON.stringify(endpoint || 'https://easy-stock.org/api/content-metrics');
  const fnSource = `(async function(){
    var T=${safeToken},E=${safeEndpoint};
    function pn(s){s=String(s||'').replace(/,/g,'').trim();var m=s.match(/([\\d.]+)\\s*([万wWkK])?/);if(!m)return 0;var v=parseFloat(m[1]);if(!isFinite(v))return 0;var u=(m[2]||'').toLowerCase();return Math.round(u==='万'||u==='w'?v*10000:u==='k'?v*1000:v);}
    function toast(msg,ok){var d=document.createElement('div');d.textContent=msg;d.style.cssText='position:fixed;top:18px;right:18px;z-index:2147483647;padding:12px 16px;border-radius:10px;font:600 13px/1.5 -apple-system,sans-serif;color:#fff;box-shadow:0 8px 28px rgba(0,0,0,.28);max-width:380px;background:'+(ok?'#166534':'#991b1b');document.body.appendChild(d);setTimeout(function(){d.remove();},6000);}
    function exMetric(txt,re){var m=txt.match(re);return m?pn(m[1]):0;}
    function parseRow(txt){
      var views=exMetric(txt,/(?:阅读|浏览|播放|观看|曝光)[量数]?\\s*[:：]?\\s*([\\d.,]+[万wWkK]?)/)||exMetric(txt,/([\\d.,]+[万wWkK]?)\\s*(?:阅读|浏览|播放|次播放)/);
      var likes=exMetric(txt,/(?:赞同|点赞|喜欢|在看|赞)[数]?\\s*[:：]?\\s*([\\d.,]+[万wWkK]?)/)||exMetric(txt,/([\\d.,]+[万wWkK]?)\\s*(?:赞同|点赞|赞)/);
      var fav=exMetric(txt,/(?:收藏)[数]?\\s*[:：]?\\s*([\\d.,]+[万wWkK]?)/)||exMetric(txt,/([\\d.,]+[万wWkK]?)\\s*收藏/);
      var comm=exMetric(txt,/(?:评论|留言)[数]?\\s*[:：]?\\s*([\\d.,]+[万wWkK]?)/)||exMetric(txt,/([\\d.,]+[万wWkK]?)\\s*(?:评论|留言)/);
      var shares=exMetric(txt,/(?:转发|分享)[数]?\\s*[:：]?\\s*([\\d.,]+[万wWkK]?)/);
      return {views:views,likes:likes,favorites:fav,comments:comm,shares:shares};
    }
    var h=location.hostname.toLowerCase(),entries=[],seen={};
    if(h==='member.bilibili.com'){
      try{
        var br=await fetch('https://member.bilibili.com/x/web/archives?status=is_pubing,pubed,not_pubed&pn=1&ps=50&coop=1&interactive=1',{credentials:'include'});
        var bj=await br.json();
        (bj&&bj.data&&bj.data.arc_audits||[]).forEach(function(x){
          var a=x.Archive||{},st=x.stat||{};
          if(!a.bvid)return;
          entries.push({
            url:'https://www.bilibili.com/video/'+a.bvid+'/',
            platform:'bilibili',contentType:'video',externalId:a.bvid,
            title:String(a.title||'').slice(0,180),
            metrics:{views:Number(st.view||0),likes:Number(st.like||0),favorites:Number(st.favorite||0),comments:Number(st.reply||0),shares:Number(st.share||0),extra:{coin:Number(st.coin||0),danmaku:Number(st.danmaku||0)}}
          });
        });
      }catch(e){}
    }
    if(h==='x.com'||h.endsWith('.x.com')||h.includes('twitter.com')){
      function xnum(s){s=String(s||'').replace(/,/g,'');var m=s.match(/([\\d.]+)\\s*([万wWkKmM])?/);if(!m)return 0;var v=parseFloat(m[1]);if(!isFinite(v))return 0;var u=(m[2]||'').toLowerCase();return Math.round(u==='m'?v*1000000:(u==='万'||u==='w')?v*10000:u==='k'?v*1000:v);}
      document.querySelectorAll('article').forEach(function(art){
        var links=[].slice.call(art.querySelectorAll('a[href*="/status/"]'));
        var mUrl=null;
        for(var li=0;li<links.length;li++){var mm=(links[li].href||'').match(/^https:\\/\\/x\\.com\\/([^\\/]+)\\/status\\/(\\d+)$/);if(mm){mUrl=mm;break;}}
        if(!mUrl)return;
        var canon='https://x.com/'+mUrl[1]+'/status/'+mUrl[2];if(seen[canon])return;
        var rawTxt=(art.innerText||'').trim();
        var lines=rawTxt.split(/\\n+/).filter(function(l){return l&&l.trim().length>3&&!/^@|^\\d+[.,\\d]*[kKmMwW万]?$|^(Show more|Repost|Reply|Like|Views)$/.test(l.trim());});
        var body=(lines.slice(1,4).join(' ')||lines[0]||'X 推文').replace(/\\s+/g,' ').trim();
        var title=('@'+mUrl[1]+': '+body).slice(0,180);
        var views=0,likes=0,fav=0,comm=0,shares=0;
        var vm=(rawTxt+' '+(document.body.innerText||'').slice(0,2500)).match(/([\\d.,]+\\s*[万wWkKmM]?)\\s*(?:Views|次查看)/i);
        if(vm&&document.querySelectorAll('article').length<=3)views=xnum(vm[1]);
        var aEl=art.querySelector('a[href$="/analytics"]');if(aEl)views=xnum(aEl.getAttribute('aria-label')||aEl.innerText);
        art.querySelectorAll('button[aria-label],a[aria-label]').forEach(function(b){
          var al=b.getAttribute('aria-label')||'';
          if(/Repl/i.test(al))comm=xnum(al);
          else if(/repost/i.test(al))shares=xnum(al);
          else if(/Like/i.test(al))likes=xnum(al);
          else if(/Bookmark/i.test(al))fav=xnum(al);
          else if(/View/i.test(al))views=xnum(al);
        });
        seen[canon]=1;
        entries.push({url:canon,platform:'x',contentType:art.querySelector('video')?'video':'article',externalId:mUrl[2],title:title,metrics:{views:views,likes:likes,favorites:fav,comments:comm,shares:shares}});
      });
    }
    var sel='a[href*="/p/"],a[href*="/answer/"],a[href*="/pin/"],a[href*="/video/BV"],a[href*="mp.weixin.qq.com/s"],a[href*="/post/"],a[href*="/article/details/"],a[href*="/developer/article/"],a[href*="/explore/"]';
    if(!entries.length)document.querySelectorAll(sel).forEach(function(a){
      var href=a.href||'';if(!href||seen[href])return;
      var title=(a.innerText||a.getAttribute('title')||'').replace(/\\s+/g,' ').trim();
      if(title.length<4)return;
      var box=a.closest('tr,li,[class*="Item"],[class*="item"],[class*="card"],[class*="Card"],[class*="row"],[class*="Row"],[class*="article"]')||a.parentElement;
      for(var k=0;k<4&&box&&box.parentElement&&(box.innerText||'').length<30;k++)box=box.parentElement;
      var txt=(box&&box.innerText)||'';
      var m=parseRow(txt);
      if(m.views||m.likes||m.favorites||m.comments){
        seen[href]=1;
        entries.push({url:href,title:title.slice(0,180),metrics:m});
      }
    });
    if(!entries.length&&/zhuanlan\\.zhihu\\.com\\/p\\/|mp\\.weixin\\.qq\\.com\\/s|xueqiu\\.com\\//.test(location.href)){
      var m0=parseRow(document.body.innerText.slice(0,6000));
      var t0=(document.querySelector('h1')&&document.querySelector('h1').innerText||document.title||'').trim();
      if(t0)entries.push({url:location.href.split('#')[0],title:t0.slice(0,180),metrics:m0});
    }
    if(!entries.length){toast('未在当前页面识别到文章/视频数据，请先切到「内容管理/作品数据」列表页再点击。',false);return;}
    var payload={action:'record_metrics',autoCreate:true,source:'bookmarklet',entries:entries};
    try{
      var r=await fetch(E,{method:'POST',headers:{Authorization:'Bearer '+T,'Content-Type':'application/json'},body:JSON.stringify(payload)});
      var j=await r.json();
      if(!r.ok)throw new Error(j.error||('HTTP '+r.status));
      toast('已同步 '+j.updated+' 条内容指标到 easy-stock 运营面板'+(j.created?'（新登记 '+j.created+' 条）':'')+'！',true);
    }catch(err){
      try{await navigator.clipboard.writeText(JSON.stringify(payload,null,2));toast('当前站点安全策略限制直连，已复制 '+entries.length+' 条数据到剪贴板，请回 easy-stock.org/admin/stats/ 粘贴导入！',true);}
      catch(e2){prompt('复制下方 JSON 回 easy-stock.org/admin/stats/ 粘贴导入：',JSON.stringify(payload));}
    }
  })();`;
  return 'javascript:' + encodeURIComponent(fnSource.replace(/\n\s+/g, ''));
}

function parsePastedMetrics(rawText = '') {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) return parsed;
    if (Array.isArray(parsed.entries)) return parsed.entries;
    return [parsed];
  }
  const lines = trimmed
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  const out = [];
  for (const line of lines) {
    const parts = line.split(/[\t,，]+/).map(p => p.trim());
    if (parts.length < 2) continue;
    const key = parts[0];
    const views = Number(String(parts[1] || '0').replace(/[^\d.]/g, '')) || 0;
    const likes = Number(String(parts[2] || '0').replace(/[^\d.]/g, '')) || 0;
    const favorites = Number(String(parts[3] || '0').replace(/[^\d.]/g, '')) || 0;
    const comments = Number(String(parts[4] || '0').replace(/[^\d.]/g, '')) || 0;
    const shares = Number(String(parts[5] || '0').replace(/[^\d.]/g, '')) || 0;
    const isUrl = /^https?:\/\//i.test(key);
    out.push({
      ...(isUrl ? { url: key } : { title: key }),
      autoCreate: isUrl,
      metrics: { views, likes, favorites, comments, shares },
    });
  }
  return out;
}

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

function fmtDur(sec) {
  const s = Math.round(Number(sec || 0));
  if (!s) return '—';
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem ? `${m}m ${rem}s` : `${m}m`;
}

function fmtDelta(curr, prev, suffix = '较前日', invert = false) {
  if (prev === null || prev === undefined) return '';
  if (prev === 0) return curr > 0 ? `<span class="stats-delta is-up">新增</span>` : `<span class="stats-delta">持平</span>`;
  const pct = ((curr - prev) / prev) * 100;
  const sign = pct > 0 ? '+' : '';
  const good = invert ? pct < 0 : pct > 0;
  const cls = pct === 0 ? '' : good ? 'is-up' : 'is-down';
  return `<span class="stats-delta ${cls}">${sign}${pct.toFixed(1)}% ${suffix}</span>`;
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

function pageTitle(path) {
  return PAGE_TITLES[path] || path;
}

function formatEventTarget(e) {
  if (e.event_type === 'page_engage') {
    const parts = [];
    if (e.duration_sec) parts.push(`停留 ${fmtDur(e.duration_sec)}`);
    if (e.scroll_pct) parts.push(`滚动 ${e.scroll_pct}%`);
    return parts.join(' · ') || '—';
  }
  return (
    DOWNLOAD_LABELS[e.target] ||
    OUTBOUND_LABELS[e.target] ||
    CHAPTER_LABELS[e.target] ||
    WS_TAB_LABELS[e.target] ||
    e.target ||
    '—'
  );
}

function buildDemoData(days = 14) {
  const now = Date.now();
  const series = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const dt = new Date(now + 8 * 3600 * 1000 - i * 86400 * 1000);
    const day = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
    const wave = Math.round(Math.sin(i * 0.7) * 85 + (days - i) * 12);
    const uv = Math.max(95, 220 + wave);
    const pv = Math.round(uv * 2.45);
    const downloads = Math.max(12, Math.round(uv * 0.21));
    series.push({
      day,
      pv,
      uv,
      downloads,
      videoPlays: Math.round(uv * 0.24),
      blogReads: Math.round(uv * 0.31),
      interactions: Math.round(uv * 0.58),
    });
  }
  const today = series[series.length - 1];
  const yesterday = series[Math.max(0, series.length - 2)];
  const dayBefore = series[Math.max(0, series.length - 3)];
  const sum = key => series.reduce((acc, item) => acc + item[key], 0);
  const totalUv = sum('uv');
  const totalPv = sum('pv');
  const totalDl = sum('downloads');
  const dlUv = Math.round(totalDl * 0.84);

  const hourlyWeights = [16, 8, 5, 4, 3, 4, 9, 24, 68, 92, 86, 72, 54, 78, 88, 76, 62, 58, 66, 82, 108, 122, 98, 52];
  const hourlySeries = hourlyWeights.map((w, hour) => ({ hour, uv: w, pv: Math.round(w * 2.3) }));

  return {
    generatedAt: new Date(now).toISOString(),
    timezone: 'Asia/Shanghai',
    days,
    scope: 'range',
    realtime: { active5m: 9, active30m: 28 },
    today: { ...today, downloadUv: Math.round(today.downloads * 0.85), downloadRate: Number(((today.downloads * 0.85 / today.uv) * 100).toFixed(1)) },
    yesterday: { ...yesterday, downloadUv: Math.round(yesterday.downloads * 0.85), downloadRate: Number(((yesterday.downloads * 0.85 / yesterday.uv) * 100).toFixed(1)) },
    dayBefore: { ...dayBefore, downloadUv: Math.round(dayBefore.downloads * 0.85), downloadRate: Number(((dayBefore.downloads * 0.85 / dayBefore.uv) * 100).toFixed(1)) },
    summary: {
      pv: totalPv,
      uv: totalUv,
      downloads: totalDl,
      downloadUv: dlUv,
      downloadRate: Number(((dlUv / totalUv) * 100).toFixed(1)),
      downloadViews: Math.round(totalUv * 0.42),
      videoPlays: sum('videoPlays'),
      blogReads: sum('blogReads'),
      outboundClicks: Math.round(totalUv * 0.28),
      interactions: sum('interactions'),
    },
    prevSummary: {
      pv: Math.round(totalPv * 0.86),
      uv: Math.round(totalUv * 0.84),
      downloads: Math.round(totalDl * 0.81),
      downloadUv: Math.round(dlUv * 0.81),
      downloadRate: Number((((dlUv * 0.81) / (totalUv * 0.84)) * 100).toFixed(1)),
    },
    quality: {
      sessions: totalUv,
      pagesPerVisit: 2.45,
      bounceRate: 34.2,
      engagedRate: 63.8,
      avgDwellSec: 118,
      avgScrollPct: 68,
    },
    funnel: [
      { key: 'visited', label: '访问官网', uv: totalUv, rate: 100 },
      { key: 'engaged', label: '深度参与（多页 / 停留≥15s / 交互）', uv: Math.round(totalUv * 0.638), rate: 63.8 },
      { key: 'high_intent', label: '高意向触达（下载区 / 视频 / 博客完读 / 配置指南）', uv: Math.round(totalUv * 0.415), rate: 41.5 },
      { key: 'downloaded', label: '点击下载安装包', uv: dlUv, rate: Number(((dlUv / totalUv) * 100).toFixed(1)) },
    ],
    dailySeries: series,
    hourlySeries,
    topPages: [
      { path: '/', pv: 2480, uv: 1320, avgDur: 94, avgScroll: 71, dlClicks: 468, dlUv: 392, dlRate: 29.7, completions: 0, completionRate: 0 },
      { path: '/blog/first-time-setup/', pv: 920, uv: 615, avgDur: 185, avgScroll: 82, dlClicks: 142, dlUv: 118, dlRate: 19.2, completions: 358, completionRate: 58.2 },
      { path: '/blog/compare-vs-generic-ai/', pv: 780, uv: 540, avgDur: 162, avgScroll: 79, dlClicks: 76, dlUv: 64, dlRate: 11.9, completions: 332, completionRate: 61.5 },
      { path: '/blog/', pv: 690, uv: 430, avgDur: 54, avgScroll: 64, dlClicks: 18, dlUv: 15, dlRate: 3.5, completions: 0, completionRate: 0 },
      { path: '/blog/stock-ai-valuation-and-redflags/', pv: 510, uv: 355, avgDur: 204, avgScroll: 84, dlClicks: 44, dlUv: 38, dlRate: 10.7, completions: 224, completionRate: 63.1 },
      { path: '/blog/daily-review-and-consensus/', pv: 438, uv: 302, avgDur: 176, avgScroll: 77, dlClicks: 28, dlUv: 24, dlRate: 7.9, completions: 178, completionRate: 58.9 },
      { path: '/blog/intraday-resonance-and-pulse/', pv: 392, uv: 274, avgDur: 158, avgScroll: 75, dlClicks: 22, dlUv: 19, dlRate: 6.9, completions: 162, completionRate: 59.1 },
      { path: '/faq/', pv: 310, uv: 215, avgDur: 112, avgScroll: 73, dlClicks: 26, dlUv: 22, dlRate: 10.2, completions: 0, completionRate: 0 },
      { path: '/features/stock-research/', pv: 260, uv: 188, avgDur: 126, avgScroll: 74, dlClicks: 19, dlUv: 16, dlRate: 8.5, completions: 0, completionRate: 0 },
      { path: '/en/', pv: 220, uv: 165, avgDur: 78, avgScroll: 62, dlClicks: 16, dlUv: 14, dlRate: 8.5, completions: 0, completionRate: 0 },
    ],
    topBlogs: [
      { path: '/blog/first-time-setup/', pv: 920, uv: 615, avgDur: 185, avgScroll: 82, dlClicks: 142, dlUv: 118, dlRate: 19.2, completions: 358, completionRate: 58.2 },
      { path: '/blog/compare-vs-generic-ai/', pv: 780, uv: 540, avgDur: 162, avgScroll: 79, dlClicks: 76, dlUv: 64, dlRate: 11.9, completions: 332, completionRate: 61.5 },
      { path: '/blog/stock-ai-valuation-and-redflags/', pv: 510, uv: 355, avgDur: 204, avgScroll: 84, dlClicks: 44, dlUv: 38, dlRate: 10.7, completions: 224, completionRate: 63.1 },
      { path: '/blog/daily-review-and-consensus/', pv: 438, uv: 302, avgDur: 176, avgScroll: 77, dlClicks: 28, dlUv: 24, dlRate: 7.9, completions: 178, completionRate: 58.9 },
      { path: '/blog/intraday-resonance-and-pulse/', pv: 392, uv: 274, avgDur: 158, avgScroll: 75, dlClicks: 22, dlUv: 19, dlRate: 6.9, completions: 162, completionRate: 59.1 },
    ],
    landingPages: [
      { path: '/', entries: 1180 },
      { path: '/blog/compare-vs-generic-ai/', entries: 412 },
      { path: '/blog/first-time-setup/', entries: 365 },
      { path: '/blog/stock-ai-valuation-and-redflags/', entries: 248 },
      { path: '/blog/', entries: 194 },
    ],
    exitPages: [
      { path: '/', exits: 860 },
      { path: '/blog/first-time-setup/', exits: 492 },
      { path: '/blog/compare-vs-generic-ai/', exits: 318 },
      { path: '/faq/', exits: 186 },
      { path: '/blog/stock-ai-valuation-and-redflags/', exits: 174 },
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
    wsTabs: [
      { target: 'ws-cockpit', clicks: 238, uv: 196 },
      { target: 'ws-review', clicks: 214, uv: 182 },
      { target: 'ws-portfolio', clicks: 192, uv: 164 },
      { target: 'ws-overview', clicks: 168, uv: 144 },
      { target: 'ws-market', clicks: 146, uv: 128 },
      { target: 'sub:rev-consensus', clicks: 118, uv: 104 },
      { target: 'ws-mastery', clicks: 104, uv: 92 },
    ],
    faqOpens: [
      { target: '支持哪些大模型？网页版会员能当 API Key 用吗？', clicks: 164, uv: 148 },
      { target: '国内从 GitHub 下载安装包慢怎么办？', clicks: 142, uv: 126 },
      { target: '我的持仓明细、复盘日记和 API Key 会上传到云端服务器吗？', clicks: 118, uv: 106 },
      { target: 'AI 调用费用贵吗？怎么查看每个模块花了多少 Token？', clicks: 96, uv: 88 },
    ],
    lightboxOpens: [
      { target: 'readme-stock-analysis-2026-12.webp', clicks: 128, uv: 112 },
      { target: 'readme-daily-consensus-2026-12.webp', clicks: 94, uv: 82 },
      { target: 'readme-portfolio-inspection-2026-12.webp', clicks: 76, uv: 68 },
    ],
    blogFilters: [
      { target: '免 Key 可用', clicks: 132 },
      { target: '盘后复盘', clicks: 98 },
      { target: '盘中盯盘', clicks: 86 },
      { target: '盘前准备', clicks: 64 },
    ],
    outbound: [
      { target: 'github-repo', clicks: 418, uv: 352 },
      { target: 'qq-group', clicks: 196, uv: 172 },
      { target: 'gitee-repo', clicks: 94, uv: 82 },
    ],
    channels: [
      { channel: 'github', pv: 2140, uv: 1120, dlClicks: 320, dlUv: 274, dlRate: 24.5, bounceRate: 26.4, avgDur: 138 },
      { channel: 'direct', pv: 1850, uv: 960, dlClicks: 192, dlUv: 168, dlRate: 17.5, bounceRate: 38.2, avgDur: 104 },
      { channel: 'zhihu', pv: 1420, uv: 780, dlClicks: 164, dlUv: 142, dlRate: 18.2, bounceRate: 31.5, avgDur: 152 },
      { channel: 'wechat', pv: 860, uv: 510, dlClicks: 68, dlUv: 58, dlRate: 11.4, bounceRate: 41.0, avgDur: 116 },
      { channel: 'ai_search', pv: 510, uv: 318, dlClicks: 74, dlUv: 66, dlRate: 20.8, bounceRate: 28.9, avgDur: 144 },
      { channel: 'bing', pv: 420, uv: 254, dlClicks: 42, dlUv: 36, dlRate: 14.2, bounceRate: 39.4, avgDur: 92 },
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
    oses: [
      { os: 'Windows', pv: 3320, uv: 1780 },
      { os: 'macOS', pv: 2440, uv: 1290 },
      { os: 'iOS', pv: 980, uv: 590 },
      { os: 'Android', pv: 640, uv: 370 },
      { os: 'Linux', pv: 130, uv: 78 },
    ],
    browsers: [
      { browser: 'Chrome', pv: 4120, uv: 2190 },
      { browser: 'Safari', pv: 1460, uv: 820 },
      { browser: 'Edge', pv: 1120, uv: 615 },
      { browser: 'WeChat', pv: 720, uv: 430 },
      { browser: 'Firefox', pv: 215, uv: 120 },
    ],
    langs: [
      { lang: 'zh-CN', pv: 7120, uv: 3860 },
      { lang: 'en', pv: 515, uv: 294 },
    ],
    recentEvents: [
      { ts: Math.floor(now / 1000) - 45, event_type: 'download_click', path: '/', target: 'macos-arm64', channel: 'github', country: 'CN', region: 'Zhejiang', device: 'desktop', os: 'macOS', browser: 'Chrome' },
      { ts: Math.floor(now / 1000) - 72, event_type: 'ws_tab', path: '/', target: 'ws-portfolio', channel: 'zhihu', country: 'CN', region: 'Shanghai', device: 'desktop', os: 'Windows', browser: 'Edge' },
      { ts: Math.floor(now / 1000) - 110, event_type: 'page_engage', path: '/blog/first-time-setup/', target: '', duration_sec: 164, scroll_pct: 92, channel: 'zhihu', country: 'CN', region: 'Shanghai', device: 'desktop', os: 'Windows', browser: 'Chrome' },
      { ts: Math.floor(now / 1000) - 140, event_type: 'faq_open', path: '/faq/', target: '支持哪些大模型？网页版会员能当 API Key 用吗？', channel: 'ai_search', country: 'CN', region: 'Beijing', device: 'desktop', os: 'macOS', browser: 'Safari' },
      { ts: Math.floor(now / 1000) - 190, event_type: 'blog_read_complete', path: '/blog/compare-vs-generic-ai/', target: '', channel: 'ai_search', country: 'CN', region: 'Beijing', device: 'mobile', os: 'iOS', browser: 'WeChat' },
    ],
    github: {
      available: true,
      source: 'live',
      snapshotDay: today.day,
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
  const H = 250;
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
      captionEl.textContent = `${d.day} · PV ${fmtNum(d.pv)} · UV ${fmtNum(d.uv)} · 下载 ${fmtNum(d.downloads)} · 视频 ${fmtNum(d.videoPlays)} · 完读 ${fmtNum(d.blogReads)} · 交互 ${fmtNum(d.interactions)}`;
    });
  });
  container.addEventListener('mouseleave', () => {
    captionEl.textContent = defaultCaption;
  });
}

function renderHourlyChart(container, hourlySeries, captionEl) {
  if (!hourlySeries || hourlySeries.length === 0) {
    container.innerHTML = '<p class="stats-empty">暂无小时分布数据</p>';
    return;
  }

  const W = 540;
  const H = 220;
  const pad = { top: 24, right: 12, bottom: 30, left: 36 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const maxUv = Math.max(4, ...hourlySeries.map(d => d.uv));
  const slotW = plotW / 24;
  const barW = Math.max(8, slotW * 0.64);

  // Trading & evening review bands (Beijing time)
  const bandRect = (hStart, hEnd, label, cls) => {
    const x1 = pad.left + hStart * slotW;
    const w = (hEnd - hStart) * slotW;
    return `<rect x="${x1.toFixed(1)}" y="${pad.top}" width="${w.toFixed(1)}" height="${plotH}" class="${cls}" />` +
      `<text x="${(x1 + w / 2).toFixed(1)}" y="${pad.top - 7}" text-anchor="middle" class="chart-band-label">${label}</text>`;
  };

  const bars = hourlySeries.map((d, i) => {
    const x = pad.left + i * slotW + (slotW - barW) / 2;
    const bh = (d.uv / maxUv) * plotH;
    const y = pad.top + plotH - bh;
    const showLbl = i % 3 === 0 || i === 23;
    return `
      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1.5, bh).toFixed(1)}" rx="2" class="chart-bar-hour" />
      ${showLbl ? `<text x="${(x + barW / 2).toFixed(1)}" y="${H - 10}" text-anchor="middle" class="chart-axis">${String(i).padStart(2, '0')}</text>` : ''}
      <rect x="${(pad.left + i * slotW).toFixed(1)}" y="${pad.top}" width="${slotW.toFixed(1)}" height="${plotH}" fill="transparent" class="chart-hit" data-h="${i}" />
    `;
  });

  const gridLines = [0, 0.5, 1].map(frac => {
    const y = pad.top + plotH * (1 - frac);
    return `<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(1)}" class="chart-grid" />` +
      `<text x="${pad.left - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="chart-axis">${Math.round(maxUv * frac)}</text>`;
  });

  container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="stats-svg stats-hourly-svg" role="img" aria-label="24 小时访问分布柱状图">
    ${bandRect(9, 15, 'A 股盘中 09–15', 'chart-band-market')}
    ${bandRect(19, 23, '晚间复盘 19–23', 'chart-band-review')}
    ${gridLines.join('')}
    ${bars.join('')}
  </svg>`;

  const peak = [...hourlySeries].sort((a, b) => b.uv - a.uv)[0];
  const defaultCaption = peak && peak.uv > 0
    ? `访问高峰：${String(peak.hour).padStart(2, '0')}:00–${String((peak.hour + 1) % 24).padStart(2, '0')}:00（${fmtNum(peak.uv)} UV）· 悬停柱条查看各时段`
    : '对照 A 股盘中与晚间复盘时段，辅助选择内容发布时机';
  captionEl.textContent = defaultCaption;
  container.querySelectorAll('.chart-hit').forEach(hit => {
    hit.addEventListener('mouseenter', () => {
      const h = Number(hit.dataset.h);
      const d = hourlySeries[h];
      if (!d) return;
      captionEl.textContent = `${String(h).padStart(2, '0')}:00–${String((h + 1) % 24).padStart(2, '0')}:00（北京）· UV ${fmtNum(d.uv)} · PV ${fmtNum(d.pv)}`;
    });
  });
  container.addEventListener('mouseleave', () => {
    captionEl.textContent = defaultCaption;
  });
}

function renderFunnel(container, funnel) {
  if (!funnel || funnel.length === 0 || funnel[0].uv === 0) {
    container.innerHTML = '<p class="stats-empty">暂无转化漏斗数据</p>';
    return;
  }
  const base = Math.max(1, funnel[0].uv);
  container.innerHTML = `<div class="stats-funnel">${funnel
    .map((step, i) => {
      const widthPct = Math.max(6, Math.round((step.uv / base) * 100));
      const prevUv = i > 0 ? funnel[i - 1].uv : step.uv;
      const stepRate = i > 0 && prevUv > 0 ? ((step.uv / prevUv) * 100).toFixed(1) : '100.0';
      return `<div class="funnel-step">
        <div class="funnel-head">
          <span class="funnel-name"><b>0${i + 1}</b> ${esc(step.label)}</span>
          <span class="funnel-nums"><strong>${fmtNum(step.uv)}</strong> <small>总 ${step.rate}%${i > 0 ? ` · 步进 ${stepRate}%` : ''}</small></span>
        </div>
        <div class="funnel-track"><span class="funnel-fill is-step-${i}" style="width:${widthPct}%"></span></div>
      </div>`;
    })
    .join('')}</div>`;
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
          <span class="stats-bar-label" title="${esc(getLabel(item))}">${esc(getLabel(item))}</span>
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
  const q = data.quality || {};
  const gh = data.github || {};
  const deltaStr = (c, p) => (p > 0 ? `${c >= p ? '+' : ''}${(((c - p) / p) * 100).toFixed(1)}%` : '—');
  const lines = [
    `# easy-stock.org 运营日报（${y.day || '昨日'}）`,
    '',
    `- **昨日流量**：PV **${fmtNum(y.pv)}**（${deltaStr(y.pv, db.pv)}） · UV **${fmtNum(y.uv)}**（${deltaStr(y.uv, db.uv)}）`,
    `- **访问质量**：跳出率 **${q.bounceRate || 0}%** · 人均 **${q.pagesPerVisit || 0} 页** · 平均停留 **${fmtDur(q.avgDwellSec)}** · 平均滚动 **${q.avgScrollPct || 0}%**`,
    `- **转化表现**：下载点击 **${fmtNum(y.downloads)}** 次（去重转化率 **${y.downloadRate || 0}%**） · 视频播放 **${fmtNum(y.videoPlays)}** · 博客完读 **${fmtNum(y.blogReads)}**`,
    `- **今日实时（${data.today?.day || ''}）**：PV ${fmtNum(data.today?.pv)} · UV ${fmtNum(data.today?.uv)} · 下载点击 ${fmtNum(data.today?.downloads)}`,
  ];
  if (gh.available) {
    lines.push(
      `- **GitHub 增长**：Stars **${fmtNum(gh.stars)}**（${gh.starsDelta >= 0 ? '+' : ''}${gh.starsDelta ?? '—'}） · Releases 累计下载 **${fmtNum(gh.releaseDownloads)}**（${gh.downloadsDelta >= 0 ? '+' : ''}${gh.downloadsDelta ?? '—'}）`
    );
  }
  if (data.topPages?.length) {
    lines.push('', '## 热门页面 TOP 5');
    data.topPages.slice(0, 5).forEach((p, i) => {
      lines.push(`${i + 1}. ${pageTitle(p.path)}（\`${p.path}\`）— PV ${p.pv} / UV ${p.uv} / 停留 ${fmtDur(p.avgDur)} / 下载 ${p.dlClicks}`);
    });
  }
  if (data.topBlogs?.length) {
    lines.push('', '## 热门博客 TOP 5');
    data.topBlogs.slice(0, 5).forEach((b, i) => {
      lines.push(`${i + 1}. ${pageTitle(b.path)} — UV ${b.uv} / 停留 ${fmtDur(b.avgDur)} / 完读率 ${b.completionRate}%`);
    });
  }
  if (data.wsTabs?.length) {
    lines.push('', '## 最受关注的功能模块');
    data.wsTabs.slice(0, 5).forEach(t => {
      lines.push(`- ${WS_TAB_LABELS[t.target] || t.target}：${t.clicks} 次（${t.uv} UV）`);
    });
  }
  if (data.channels?.length) {
    lines.push('', '## 来源渠道质量 TOP 5');
    data.channels.slice(0, 5).forEach(c => {
      lines.push(`- ${CHANNEL_LABELS[c.channel] || c.channel}：${c.uv} UV · 转化率 ${c.dlRate}% · 停留 ${fmtDur(c.avgDur)}`);
    });
  }
  if (lastContentData?.summary?.totalItems > 0) {
    const cs = lastContentData.summary;
    lines.push(
      '',
      '## 多渠道文章与视频指标',
      `- 全渠道累计播放/阅读：**${fmtNum(cs.totalViews)}**${cs.viewsDelta !== null ? `（${cs.viewsDelta >= 0 ? '+' : ''}${fmtNum(cs.viewsDelta)}）` : ''} · 总互动 **${fmtNum(cs.totalInteractions)}** · 追踪 **${cs.totalItems}** 条 · UTM 引流 **${fmtNum(cs.totalSiteUv)}** UV`
    );
    [...(lastContentData.items || [])]
      .sort((a, b) => b.views - a.views)
      .slice(0, 6)
      .forEach((it, idx) => {
        lines.push(`${idx + 1}. [${it.platformLabel}] [${it.title}](${it.url}) — 阅读/播放 ${fmtNum(it.views)}${it.viewsDelta > 0 ? ` (+${fmtNum(it.viewsDelta)})` : ''} · 赞 ${fmtNum(it.likes)} · 藏 ${fmtNum(it.favorites)} · 评 ${fmtNum(it.comments)}`);
      });
  }
  lines.push('', `> 私有看板：https://easy-stock.org/admin/stats/`);
  return lines.join('\n');
}

function downloadCsv(data) {
  const rows = [
    ['day', 'pv', 'uv', 'downloads', 'video_plays', 'blog_reads', 'interactions'],
    ...(data.dailySeries || []).map(d => [d.day, d.pv, d.uv, d.downloads, d.videoPlays, d.blogReads, d.interactions || 0]),
    [],
    ['path', 'title', 'pv', 'uv', 'avg_dwell_sec', 'avg_scroll_pct', 'download_clicks', 'download_rate_pct', 'blog_completion_rate_pct'],
    ...(data.topPages || []).map(p => [
      p.path,
      pageTitle(p.path),
      p.pv,
      p.uv,
      p.avgDur || 0,
      p.avgScroll || 0,
      p.dlClicks || 0,
      p.dlRate || 0,
      p.completionRate || 0,
    ]),
    ...(lastContentData?.items?.length
      ? [
          [],
          ['platform', 'type', 'title', 'url', 'published_at', 'views', 'views_delta', 'likes', 'favorites', 'comments', 'shares', 'coins', 'utm_campaign', 'site_uv', 'site_downloads'],
          ...lastContentData.items.map(it => [
            it.platformLabel,
            it.contentType,
            it.title,
            it.url,
            it.publishedAt,
            it.views,
            it.viewsDelta ?? '',
            it.likes,
            it.favorites,
            it.comments,
            it.shares,
            it.coins || 0,
            it.utmCampaign,
            it.siteUv,
            it.siteDownloads,
          ]),
        ]
      : []),
  ];
  const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `easy-stock-stats-${data.today?.day || 'export'}-${data.days}d.csv`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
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
const livePillEl = document.querySelector('[data-live-pill]');
const rangeGroup = document.querySelector('[data-range-group]');
const yesterdayOnlyEl = document.querySelector('[data-yesterday-only]');
const refreshBtn = document.querySelector('[data-refresh-btn]');
const exportCsvBtn = document.querySelector('[data-export-csv-btn]');
const copyReportBtn = document.querySelector('[data-copy-report-btn]');
const logoutBtn = document.querySelector('[data-logout-btn]');
const eventFiltersEl = document.querySelector('[data-event-filters]');

// Multi-channel content hub elements
const contentStatusEl = document.querySelector('[data-content-status]');
const toggleAddContentBtn = document.querySelector('[data-toggle-add-content]');
const syncPublicBtn = document.querySelector('[data-sync-public-btn]');
const toggleBookmarkletBtn = document.querySelector('[data-toggle-bookmarklet]');
const contentFormWrap = document.querySelector('[data-content-form-wrap]');
const contentFormTitleEl = document.querySelector('[data-content-form-title]');
const contentForm = document.querySelector('[data-content-form]');
const utmLinkCodeEl = document.querySelector('[data-utm-link-code]');
const copyUtmBtn = document.querySelector('[data-copy-utm-btn]');
const saveContentBtn = document.querySelector('[data-save-content-btn]');
const metricEditorWrap = document.querySelector('[data-metric-editor-wrap]');
const metricEditorTitleEl = document.querySelector('[data-metric-editor-title]');
const metricEditorForm = document.querySelector('[data-metric-editor-form]');
const bookmarkletWrap = document.querySelector('[data-bookmarklet-wrap]');
const bookmarkletLinkEl = document.querySelector('[data-bookmarklet-link]');
const copyBookmarkletBtn = document.querySelector('[data-copy-bookmarklet-btn]');
const pasteImportInput = document.querySelector('[data-paste-import-input]');
const pasteImportBtn = document.querySelector('[data-paste-import-btn]');
const contentFiltersEl = document.querySelector('[data-content-filters]');
const contentSortEl = document.querySelector('[data-content-sort]');

let currentToken = '';
let isDemoMode = false;
let currentDays = 14;
let currentEventFilter = 'all';
let currentContentFilter = 'all';
let currentContentSort = 'views';
let lastData = null;
let lastContentData = null;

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
    // ignore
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

function renderRecentEvents(events) {
  const recEl = document.querySelector('[data-recent-table]');
  const filtered = (events || []).filter(e => {
    if (currentEventFilter === 'all') return true;
    if (currentEventFilter === 'engage') return e.event_type === 'page_engage';
    if (currentEventFilter === 'interact') {
      return ['ws_tab', 'faq_open', 'lightbox_open', 'blog_filter', 'video_play', 'video_chapter', 'download_view', 'outbound_click', 'game_start', 'game_tool_use', 'game_finish', 'game_poster_save'].includes(
        e.event_type
      );
    }
    return e.event_type === currentEventFilter;
  });

  if (filtered.length === 0) {
    recEl.innerHTML = '<p class="stats-empty">当前筛选条件下暂无实时记录。</p>';
    return;
  }

  recEl.innerHTML = `<div class="table-wrap stats-table-wrap"><table>
    <thead><tr><th>时间（北京）</th><th>事件</th><th>页面</th><th>明细 / 目标</th><th>渠道</th><th>环境 / 地域</th></tr></thead>
    <tbody>${filtered
      .map(
        e => `<tr>
          <td><code>${esc(fmtBeijingTime(e.ts))}</code></td>
          <td><span class="blog-pill is-subtle">${esc(EVENT_LABELS[e.event_type] || e.event_type)}</span></td>
          <td><a href="${esc(e.path)}" target="_blank" rel="noopener" title="${esc(e.path)}">${esc(pageTitle(e.path))}</a></td>
          <td>${esc(formatEventTarget(e))}</td>
          <td>${esc(CHANNEL_LABELS[e.channel] || e.channel)}</td>
          <td>${esc([e.os || DEVICE_LABELS[e.device] || e.device, e.browser, [e.country, e.region].filter(Boolean).join('·')].filter(Boolean).join(' / ') || '—')}</td>
        </tr>`
      )
      .join('')}</tbody>
  </table></div>`;
}

function renderDashboard(data) {
  lastData = data;
  const rt = data.realtime || {};
  const t = data.today || {};
  const y = data.yesterday || {};
  const db = data.dayBefore || {};
  const s = data.summary || {};
  const ps = data.prevSummary || {};
  const q = data.quality || {};
  const gh = data.github || {};

  livePillEl.innerHTML = `<i></i><span>5m 在线 <b>${fmtNum(rt.active5m)}</b> · 30m 活跃 <b>${fmtNum(rt.active30m)}</b></span>`;
  livePillEl.classList.toggle('is-active', Number(rt.active30m || 0) > 0);
  subtitleEl.textContent = `更新时间 ${fmtBeijingTime(Math.floor(new Date(data.generatedAt).getTime() / 1000))}（北京时间）· 趋势近 ${data.days} 天 · 明细${data.scope === 'yesterday' ? `仅昨日 (${y.day})` : `近 ${data.days} 天`}`;
  demoBanner.hidden = !isDemoMode;

  document.querySelector('[data-kpi-grid]').innerHTML = `
    <article class="stats-kpi is-accent">
      <span class="stats-kpi-label">今日实时（${esc(t.day || '')}）</span>
      <strong>${fmtNum(t.uv)} <small>UV</small></strong>
      <span class="stats-kpi-sub">PV ${fmtNum(t.pv)} · 下载 ${fmtNum(t.downloads)}（${t.downloadRate || 0}%）</span>
    </article>
    <article class="stats-kpi">
      <span class="stats-kpi-label">昨日完整日（${esc(y.day || '')}）</span>
      <strong>${fmtNum(y.uv)} <small>UV</small></strong>
      <span class="stats-kpi-sub">PV ${fmtNum(y.pv)} ${fmtDelta(y.uv, db.uv, '较前日')}</span>
    </article>
    <article class="stats-kpi">
      <span class="stats-kpi-label">近 ${data.days} 天访客与粘性</span>
      <strong>${fmtNum(s.uv)} <small>UV</small></strong>
      <span class="stats-kpi-sub">人均 <b>${q.pagesPerVisit || 0}</b> 页 · 跳出率 <b>${q.bounceRate || 0}%</b> ${fmtDelta(s.uv, ps.uv, '较上期')}</span>
    </article>
    <article class="stats-kpi">
      <span class="stats-kpi-label">有效停留与参与度</span>
      <strong>${fmtDur(q.avgDwellSec)}</strong>
      <span class="stats-kpi-sub">平均滚动 <b>${q.avgScrollPct || 0}%</b> · 深度参与 <b>${q.engagedRate || 0}%</b></span>
    </article>
    <article class="stats-kpi">
      <span class="stats-kpi-label">近 ${data.days} 天下载转化</span>
      <strong>${fmtNum(s.downloads)} <small>次</small></strong>
      <span class="stats-kpi-sub">去重 ${fmtNum(s.downloadUv)} 人 · 转化率 <b>${s.downloadRate || 0}%</b> ${fmtDelta(s.downloads, ps.downloads, '较上期')}</span>
    </article>
    <article class="stats-kpi">
      <span class="stats-kpi-label">深度内容与功能交互</span>
      <strong>${fmtNum((s.blogReads || 0) + (s.videoPlays || 0) + (s.interactions || 0))} <small>次</small></strong>
      <span class="stats-kpi-sub">完读 ${fmtNum(s.blogReads)} · 视频 ${fmtNum(s.videoPlays)} · Tab/FAQ ${fmtNum(s.interactions)}</span>
    </article>
    <article class="stats-kpi">
      <span class="stats-kpi-label">GitHub Stars${gh.source === 'snapshot' ? '（快照）' : ''}</span>
      <strong>${gh.available ? fmtNum(gh.stars) : '—'}</strong>
      <span class="stats-kpi-sub">${gh.available ? `Forks ${fmtNum(gh.forks)} ${fmtIntDelta(gh.starsDelta)}` : '等待日报同步或配置 Token'}</span>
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

  renderFunnel(document.querySelector('[data-funnel-panel]'), data.funnel);

  renderHourlyChart(
    document.querySelector('[data-hourly-chart]'),
    data.hourlySeries,
    document.querySelector('[data-hourly-caption]')
  );

  // Top Pages Depth Table
  const pagesEl = document.querySelector('[data-pages-table]');
  if (data.topPages?.length) {
    pagesEl.innerHTML = `<div class="table-wrap stats-table-wrap"><table>
      <thead><tr><th>页面</th><th>PV</th><th>UV</th><th>平均停留</th><th>平均滚动</th><th>本页下载（转化率）</th></tr></thead>
      <tbody>${data.topPages
        .slice(0, 18)
        .map(
          p => `<tr>
            <td>
              <a href="${esc(p.path)}" target="_blank" rel="noopener"><strong>${esc(pageTitle(p.path))}</strong></a>
              <div class="stats-path-sub"><code>${esc(p.path)}</code></div>
            </td>
            <td>${fmtNum(p.pv)}</td>
            <td>${fmtNum(p.uv)}</td>
            <td>${fmtDur(p.avgDur)}</td>
            <td>${p.avgScroll ? `${p.avgScroll}%` : '—'}</td>
            <td>${p.dlClicks ? `<strong>${fmtNum(p.dlClicks)}</strong> <small class="stats-muted">(${p.dlRate}%)</small>` : '<span class="stats-muted">—</span>'}</td>
          </tr>`
        )
        .join('')}</tbody>
    </table></div>`;
  } else {
    pagesEl.innerHTML = '<p class="stats-empty">暂无页面访问数据</p>';
  }

  // Landing & Exit Pages
  document.querySelector('[data-landing-panel]').innerHTML = renderBarList(data.landingPages, {
    getLabel: p => `${pageTitle(p.path)}`,
    getVal: p => p.entries,
    getSub: p => p.path,
    emptyText: '暂无入口着陆页记录',
  });
  document.querySelector('[data-exit-panel]').innerHTML = renderBarList(data.exitPages, {
    getLabel: p => `${pageTitle(p.path)}`,
    getVal: p => p.exits,
    getSub: p => p.path,
    emptyText: '暂无离开退出页记录',
  });

  // Blogs health table
  const blogsEl = document.querySelector('[data-blogs-table]');
  if (data.topBlogs?.length) {
    blogsEl.innerHTML = `<div class="table-wrap stats-table-wrap"><table>
      <thead><tr><th>文章</th><th>UV</th><th>停留</th><th>完读率</th><th>带下载</th></tr></thead>
      <tbody>${data.topBlogs
        .map(
          b => `<tr>
            <td><a href="${esc(b.path)}" target="_blank" rel="noopener">${esc(pageTitle(b.path))}</a></td>
            <td>${fmtNum(b.uv)} <small class="stats-muted">(${fmtNum(b.pv)} PV)</small></td>
            <td>${fmtDur(b.avgDur)}</td>
            <td><strong>${b.completionRate}%</strong> <small class="stats-muted">(${fmtNum(b.completions)})</small></td>
            <td>${b.dlClicks ? `<strong>${fmtNum(b.dlClicks)}</strong>` : '<span class="stats-muted">—</span>'}</td>
          </tr>`
        )
        .join('')}</tbody>
    </table></div>`;
  } else {
    blogsEl.innerHTML = '<p class="stats-empty">当前区间暂无博客阅读记录</p>';
  }

  // Product Feature Interest Panel
  document.querySelector('[data-feature-panel]').innerHTML =
    `<h3 class="stats-subhead">首页九大工作台与子视图点击</h3>` +
    renderBarList(data.wsTabs?.slice(0, 8), {
      getLabel: w => WS_TAB_LABELS[w.target] || w.target,
      getVal: w => w.clicks,
      getSub: w => `${w.uv} UV`,
      emptyText: '等待新埋点收集工作台 Tab 点击',
    }) +
    `<div class="stats-mini-grid" style="margin-top:18px">
      <div>
        <h3 class="stats-subhead">演示视频章节点击</h3>
        ${renderBarList(data.videoChapters?.slice(0, 6), {
          getLabel: v => CHAPTER_LABELS[v.target] || v.target,
          getVal: v => v.clicks,
          emptyText: '暂无视频章节点击',
        })}
      </div>
      <div>
        <h3 class="stats-subhead">最常放大的截图（Lightbox）</h3>
        ${renderBarList(data.lightboxOpens?.slice(0, 6), {
          getLabel: l => l.target.replace(/^readme-|-2026-12|\.webp$/g, ''),
          getVal: l => l.clicks,
          getSub: l => `${l.uv} UV`,
          emptyText: '暂无截图放大记录',
        })}
      </div>
    </div>`;

  // FAQ Opens & Blog Filters & Mini-game Funnel
  const g = data.game || {};
  const gameFunnelHtml = g.pageUv || g.starts
    ? `<h3 class="stats-subhead" style="margin-top:20px">重生炒股小游戏（/play/）引流表现</h3>` +
      renderBarList(
        [
          { label: '进入小游戏（UV）', val: g.pageUv || 0 },
          { label: '点击开局（局数）', val: g.starts || 0, sub: `${g.startUv || 0} UV` },
          { label: '开启 easy-stock 透视镜', val: g.lensUses || 0 },
          { label: '打完 12 回合完局', val: g.finishes || 0, sub: `完局率 ${g.finishRate || 0}%` },
          { label: '保存海报 / 复制分享', val: g.posterSaves || 0 },
        ],
        { getLabel: x => x.label, getVal: x => x.val, getSub: x => x.sub || '' }
      )
    : '';
  document.querySelector('[data-faq-panel]').innerHTML =
    `<h3 class="stats-subhead">最常展开确认的 FAQ 问题</h3>` +
    renderBarList(data.faqOpens?.slice(0, 8), {
      getLabel: f => f.target,
      getVal: f => f.clicks,
      getSub: f => `${f.uv} UV`,
      emptyText: '等待访客展开 FAQ 条目后自动记录',
    }) +
    `<h3 class="stats-subhead" style="margin-top:20px">博客场景筛选标签点击</h3>` +
    renderBarList(data.blogFilters?.slice(0, 6), {
      getLabel: b => b.target,
      getVal: b => b.clicks,
      emptyText: '暂无博客筛选点击',
    }) +
    gameFunnelHtml;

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

  // Channel Quality Table + Referrers + UTM
  const channelTableHtml = data.channels?.length
    ? `<div class="table-wrap stats-table-wrap"><table>
        <thead><tr><th>首触渠道</th><th>UV</th><th>跳出率</th><th>平均停留</th><th>下载转化</th></tr></thead>
        <tbody>${data.channels
          .slice(0, 10)
          .map(
            c => `<tr>
              <td><strong>${esc(CHANNEL_LABELS[c.channel] || c.channel)}</strong></td>
              <td>${fmtNum(c.uv)} <small class="stats-muted">(${fmtNum(c.pv)} PV)</small></td>
              <td>${c.bounceRate}%</td>
              <td>${fmtDur(c.avgDur)}</td>
              <td><strong>${c.dlRate}%</strong> <small class="stats-muted">(${fmtNum(c.dlClicks)})</small></td>
            </tr>`
          )
          .join('')}</tbody>
      </table></div>`
    : '<p class="stats-empty">暂无渠道数据</p>';

  const utmHtml = data.campaigns?.length
    ? `<h3 class="stats-subhead" style="margin-top:18px">UTM 推广活动归因</h3>` +
      renderBarList(data.campaigns, {
        getLabel: c => `${c.source}${c.campaign ? ` / ${c.campaign}` : ''}`,
        getVal: c => c.uv,
        getSub: c => `${c.pv} PV`,
      })
    : '';

  document.querySelector('[data-channels-panel]').innerHTML =
    channelTableHtml +
    `<h3 class="stats-subhead" style="margin-top:18px">主要引荐域名（Referer）</h3>` +
    renderBarList(data.referrers?.slice(0, 6), {
      getLabel: r => r.host,
      getVal: r => r.uv,
      getSub: r => `${r.pv} PV`,
      emptyText: '暂无外部域名引荐',
    }) +
    utmHtml;

  // Tech Profile + Geo
  document.querySelector('[data-geo-panel]').innerHTML =
    `<div class="stats-mini-grid">
      <div>
        <h3 class="stats-subhead">操作系统（OS）</h3>
        ${renderBarList(data.oses?.slice(0, 6), { getLabel: o => o.os, getVal: o => o.uv, getSub: o => `${o.pv} PV` })}
      </div>
      <div>
        <h3 class="stats-subhead">浏览器分布</h3>
        ${renderBarList(data.browsers?.slice(0, 6), { getLabel: b => b.browser, getVal: b => b.uv, getSub: b => `${b.pv} PV` })}
      </div>
    </div>
    <div class="stats-mini-grid" style="margin-top:18px">
      <div>
        <h3 class="stats-subhead">国家 / 地区（UV）</h3>
        ${renderBarList(data.countries?.slice(0, 5), { getLabel: c => c.country, getVal: c => c.uv, getSub: c => `${c.pv} PV` })}
      </div>
      <div>
        <h3 class="stats-subhead">中国省市分布（UV）</h3>
        ${renderBarList(data.cnRegions?.slice(0, 5), { getLabel: r => r.region, getVal: r => r.uv, getSub: r => `${r.pv} PV` })}
      </div>
    </div>
    <div class="stats-mini-grid" style="margin-top:18px">
      <div>
        <h3 class="stats-subhead">设备形态</h3>
        ${renderBarList(data.devices, { getLabel: d => DEVICE_LABELS[d.device] || d.device, getVal: d => d.uv, getSub: d => `${d.pv} PV` })}
      </div>
      <div>
        <h3 class="stats-subhead">语言版本</h3>
        ${renderBarList(data.langs?.slice(0, 4), { getLabel: l => l.lang, getVal: l => l.uv, getSub: l => `${l.pv} PV` })}
      </div>
    </div>`;

  // GitHub panel
  const ghEl = document.querySelector('[data-github-panel]');
  if (gh.available && gh.releases?.length) {
    ghEl.innerHTML =
      renderBarList(gh.releases.slice(0, 8), {
        getLabel: r => `Release ${r.tag}`,
        getVal: r => r.downloads,
        getSub: () => 'DMG / EXE',
      }) +
      `<p class="stats-panel-sub" style="margin-top:14px">数据来源：${gh.source === 'snapshot' ? `D1 每日快照（${esc(gh.snapshotDay)}，已自动绕开边缘 IP 限流）` : 'GitHub API 实时拉取并写入 D1 快照'}。</p>`;
  } else if (gh.available) {
    ghEl.innerHTML = `<p class="stats-empty">当前仓库 Stars ${fmtNum(gh.stars)} · Forks ${fmtNum(gh.forks)} · Releases 累计下载 ${fmtNum(gh.releaseDownloads)}。</p>`;
  } else {
    ghEl.innerHTML = '<p class="stats-empty">暂无 GitHub 快照数据，待每日日报工作流运行一次后会自动同步写入 D1。</p>';
  }

  renderRecentEvents(data.recentEvents);
}

function showContentStatus(msg, isError = false) {
  if (!contentStatusEl) return;
  if (!msg) {
    contentStatusEl.hidden = true;
    return;
  }
  contentStatusEl.hidden = false;
  contentStatusEl.className = isError ? 'stats-error' : 'stats-banner';
  contentStatusEl.textContent = msg;
}

function refreshBookmarkletHref() {
  if (!bookmarkletLinkEl) return;
  const endpoint = `${window.location.origin}/api/content-metrics`;
  bookmarkletLinkEl.href = buildBookmarkletCode(currentToken, endpoint);
}

function updateUtmPreview() {
  if (!contentForm || !utmLinkCodeEl) return;
  const platform = contentForm.elements.platform?.value || 'other';
  const campaign = contentForm.elements.utmCampaign?.value || '';
  utmLinkCodeEl.textContent = buildUtmPromoUrl(platform, campaign);
}

function openContentForm(item = null) {
  if (!contentFormWrap || !contentForm) return;
  metricEditorWrap.hidden = true;
  bookmarkletWrap.hidden = true;
  contentFormWrap.hidden = false;
  contentForm.reset();
  if (item) {
    contentFormTitleEl.textContent = `编辑内容：${item.title.slice(0, 36)}`;
    contentForm.elements.id.value = String(item.id);
    contentForm.elements.url.value = item.url || '';
    contentForm.elements.title.value = item.title || '';
    contentForm.elements.platform.value = item.platform || 'other';
    contentForm.elements.contentType.value = item.contentType || 'article';
    contentForm.elements.publishedAt.value = item.publishedAt || getBeijingTodayStr();
    contentForm.elements.utmCampaign.value = item.utmCampaign || '';
    contentForm.elements.notes.value = item.notes || '';
    contentForm.elements.autoSync.checked = Boolean(item.autoSync);
    saveContentBtn.textContent = '保存修改';
  } else {
    contentFormTitleEl.textContent = '登记新发布的文章或视频';
    contentForm.elements.id.value = '';
    contentForm.elements.publishedAt.value = getBeijingTodayStr();
    contentForm.elements.autoSync.checked = true;
    saveContentBtn.textContent = '保存并立即抓取';
  }
  updateUtmPreview();
  contentForm.elements.url.focus();
}

function openMetricEditor(item) {
  if (!metricEditorWrap || !metricEditorForm) return;
  contentFormWrap.hidden = true;
  bookmarkletWrap.hidden = true;
  metricEditorWrap.hidden = false;
  metricEditorTitleEl.textContent = `录入今日指标（${item.platformLabel}）：${item.title.slice(0, 42)}`;
  metricEditorForm.elements.contentId.value = String(item.id);
  metricEditorForm.elements.views.value = String(item.views || 0);
  metricEditorForm.elements.likes.value = String(item.likes || 0);
  metricEditorForm.elements.favorites.value = String(item.favorites || 0);
  metricEditorForm.elements.comments.value = String(item.comments || 0);
  metricEditorForm.elements.shares.value = String(item.shares || 0);
  metricEditorForm.elements.views.focus();
  metricEditorForm.elements.views.select();
}

async function contentApiPost(payload) {
  const res = await fetch('/api/content-metrics', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${currentToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function renderContentHub(contentData) {
  lastContentData = contentData;
  const kpiEl = document.querySelector('[data-content-kpis]');
  const platEl = document.querySelector('[data-content-platforms]');
  const tableEl = document.querySelector('[data-content-table]');
  if (!kpiEl || !platEl || !tableEl) return;

  refreshBookmarkletHref();

  if (!contentData) {
    kpiEl.innerHTML = '';
    platEl.innerHTML = '<p class="stats-empty">正在加载多渠道内容指标…</p>';
    tableEl.innerHTML = '';
    return;
  }

  if (contentData.needsMigration) {
    kpiEl.innerHTML = '';
    platEl.innerHTML = '';
    tableEl.innerHTML = '<p class="stats-empty">Cloudflare D1 尚未建表（content_items / content_metrics_daily），请运行一次 GitHub Actions 的 Bootstrap Analytics D1 工作流完成迁移。</p>';
    return;
  }

  const cs = contentData.summary || {};
  kpiEl.innerHTML = `
    <article class="stats-kpi is-accent">
      <span class="stats-kpi-label">全渠道累计播放 / 阅读</span>
      <strong>${fmtNum(cs.totalViews)}</strong>
      <span class="stats-kpi-sub">${cs.viewsDelta !== null && cs.viewsDelta !== undefined ? fmtIntDelta(cs.viewsDelta, '较上日') : '每日自动留痕对比增量'}</span>
    </article>
    <article class="stats-kpi">
      <span class="stats-kpi-label">全渠道累计互动</span>
      <strong>${fmtNum(cs.totalInteractions)}</strong>
      <span class="stats-kpi-sub">赞 ${fmtNum(cs.totalLikes)} · 藏 ${fmtNum(cs.totalFavorites)} · 评 ${fmtNum(cs.totalComments)}${cs.totalCoins ? ` · 币 ${fmtNum(cs.totalCoins)}` : ''}</span>
    </article>
    <article class="stats-kpi">
      <span class="stats-kpi-label">已追踪内容资产</span>
      <strong>${fmtNum(cs.totalItems)} <small>条</small></strong>
      <span class="stats-kpi-sub">视频 ${fmtNum(cs.videoCount)} · 文章 ${fmtNum(cs.articleCount)}（自动 ${fmtNum(cs.autoCount)} / 手动 ${fmtNum(cs.manualCount)}）</span>
    </article>
    <article class="stats-kpi">
      <span class="stats-kpi-label">内容 UTM 官网引流（近 ${contentData.days || currentDays} 天）</span>
      <strong>${fmtNum(cs.totalSiteUv)} <small>UV</small></strong>
      <span class="stats-kpi-sub">带来客户端下载点击 <b>${fmtNum(cs.totalSiteDownloads)}</b> 次</span>
    </article>
  `;

  // Platform summary table
  const plats = contentData.byPlatform || [];
  if (plats.length) {
    platEl.innerHTML = `<div class="table-wrap stats-table-wrap"><table>
      <thead><tr><th>渠道</th><th>采集方式</th><th>内容数</th><th>总播放 / 阅读</th><th>篇均</th><th>总互动（赞/藏/评）</th><th>引流官网 UV</th><th>带来下载</th></tr></thead>
      <tbody>${plats
        .map(
          p => `<tr>
            <td><span class="platform-badge"><i style="background:${esc(p.color)}"></i>${esc(p.label)}</span></td>
            <td><span class="content-sync-tag ${p.autoSync ? '' : 'is-manual'}">${p.autoSync ? '全自动 API' : '书签 / 快录'}</span></td>
            <td>${fmtNum(p.count)}</td>
            <td><strong>${fmtNum(p.views)}</strong> ${p.viewsDelta !== null && p.viewsDelta !== undefined ? fmtIntDelta(p.viewsDelta, '') : ''}</td>
            <td>${fmtNum(p.avgViews)}</td>
            <td>${fmtNum(p.interactions)} <small class="stats-muted">(${fmtNum(p.likes)}/${fmtNum(p.favorites)}/${fmtNum(p.comments)})</small></td>
            <td>${p.siteUv ? `<strong>${fmtNum(p.siteUv)}</strong>` : '<span class="stats-muted">—</span>'}</td>
            <td>${p.siteDownloads ? `<strong>${fmtNum(p.siteDownloads)}</strong>` : '<span class="stats-muted">—</span>'}</td>
          </tr>`
        )
        .join('')}</tbody>
    </table></div>`;
  } else {
    platEl.innerHTML = `<p class="stats-empty">尚未登记任何站外文章或视频。<button type="button" class="btn btn-primary btn-sm" style="margin-left:10px" data-seed-defaults-btn>一键导入已发布的 8 条文章与视频</button></p>`;
    platEl.querySelector('[data-seed-defaults-btn]')?.addEventListener('click', async btnEv => {
      if (isDemoMode) return;
      const b = btnEv.currentTarget;
      b.disabled = true;
      b.textContent = '导入并采集中…';
      try {
        const res = await contentApiPost({ action: 'seed_defaults', syncNow: true });
        showContentStatus(`已预录 ${res.inserted || 0} 条站外内容，并自动同步了 ${res.sync?.synced || 0} 条公开渠道数据。`);
        await loadContentOnly();
      } catch (err) {
        showContentStatus(`预录失败：${err.message}`, true);
      }
    });
  }

  // Filter pills
  const items = contentData.items || [];
  if (contentFiltersEl) {
    const pills = [
      { key: 'all', label: `全部 (${items.length})` },
      { key: 'type:video', label: `视频 (${cs.videoCount || 0})` },
      { key: 'type:article', label: `文章 (${cs.articleCount || 0})` },
      ...plats.map(p => ({ key: `plat:${p.platform}`, label: `${p.label} (${p.count})` })),
    ];
    contentFiltersEl.innerHTML = pills
      .map(p => `<button type="button" class="${currentContentFilter === p.key ? 'active' : ''}" data-cf="${esc(p.key)}">${esc(p.label)}</button>`)
      .join('');
    contentFiltersEl.querySelectorAll('button[data-cf]').forEach(btn => {
      btn.addEventListener('click', () => {
        currentContentFilter = btn.dataset.cf || 'all';
        renderContentHub(lastContentData);
      });
    });
  }

  // Filtered & sorted rows
  const filtered = items
    .filter(it => {
      if (currentContentFilter === 'all') return true;
      if (currentContentFilter === 'type:video') return it.contentType === 'video';
      if (currentContentFilter === 'type:article') return it.contentType !== 'video';
      if (currentContentFilter.startsWith('plat:')) return it.platform === currentContentFilter.slice(5);
      return true;
    })
    .sort((a, b) => {
      if (currentContentSort === 'delta') return (b.viewsDelta ?? -1) - (a.viewsDelta ?? -1) || b.views - a.views;
      if (currentContentSort === 'published') return String(b.publishedAt).localeCompare(String(a.publishedAt)) || b.id - a.id;
      if (currentContentSort === 'siteUv') return (b.siteUv || 0) - (a.siteUv || 0) || b.views - a.views;
      return b.views - a.views || String(b.publishedAt).localeCompare(String(a.publishedAt));
    });

  if (!filtered.length) {
    tableEl.innerHTML = '<p class="stats-empty">当前筛选下暂无内容记录。</p>';
    return;
  }

  tableEl.innerHTML = `<div class="table-wrap stats-table-wrap"><table>
    <thead><tr><th>渠道 / 形态</th><th>文章或视频标题（点击直达原页面）</th><th>播放 / 阅读量</th><th>互动明细</th><th>官网引流 / 下载</th><th>操作</th></tr></thead>
    <tbody>${filtered
      .map(it => {
        const typeLabel = it.contentType === 'video' ? '视频' : '文章';
        const interactionParts = [`赞 ${fmtNum(it.likes)}`, `藏 ${fmtNum(it.favorites)}`, `评 ${fmtNum(it.comments)}`];
        if (it.coins) interactionParts.push(`币 ${fmtNum(it.coins)}`);
        if (it.shares) interactionParts.push(`转 ${fmtNum(it.shares)}`);
        const metricDisplay = it.hasMetrics
          ? `<strong>${fmtNum(it.views)}</strong> ${it.viewsDelta !== null && it.viewsDelta !== undefined ? fmtIntDelta(it.viewsDelta, '') : ''}<div class="stats-path-sub">${esc(it.metricDay)} · ${it.metricSource === 'auto' || it.metricSource === 'actions_sync' ? '自动采集' : it.metricSource === 'bookmarklet' ? '书签同步' : '手动录入'}</div>`
          : `<span class="stats-muted">待录入</span><div class="stats-path-sub">点右侧「录数」或书签同步</div>`;

        return `<tr>
          <td>
            <span class="platform-badge"><i style="background:${esc(it.platformColor)}"></i>${esc(it.platformLabel)}</span>
            <div class="content-meta-sub">
              <span>${typeLabel}</span>
              <span class="content-sync-tag ${it.autoSync ? '' : 'is-manual'}">${it.autoSync ? '自动' : '手动'}</span>
            </div>
          </td>
          <td>
            <a class="content-title-link" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer" title="打开原${typeLabel}：${esc(it.url)}">
              <span>${esc(it.title)}</span>
              <span class="content-ext-arrow" aria-hidden="true">↗</span>
            </a>
            <div class="content-meta-sub">
              <span>发布 ${esc(it.publishedAt || '—')}</span>
              ${it.utmCampaign ? `<code>utm=${esc(it.utmCampaign)}</code><button type="button" class="content-mini-btn" data-copy-row-utm="${esc(buildUtmPromoUrl(it.utmSource || it.platform, it.utmCampaign))}">复制推广链</button>` : ''}
              ${it.notes ? `<span>${esc(it.notes)}</span>` : ''}
            </div>
          </td>
          <td>${metricDisplay}</td>
          <td>
            <span>${it.hasMetrics ? interactionParts.join(' · ') : '<span class="stats-muted">—</span>'}</span>
          </td>
          <td>
            ${it.siteUv ? `<strong>${fmtNum(it.siteUv)} UV</strong>${it.siteDownloads ? `<div class="stats-path-sub">下载 ${fmtNum(it.siteDownloads)}（${it.siteDownloadRate}%）</div>` : ''}` : '<span class="stats-muted">—</span>'}
          </td>
          <td>
            <div class="content-row-actions">
              <a class="content-mini-btn" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">直达 ↗</a>
              <button type="button" class="content-mini-btn" data-record-row="${it.id}">录数</button>
              <button type="button" class="content-mini-btn" data-edit-row="${it.id}">编辑</button>
              <button type="button" class="content-mini-btn is-danger" data-del-row="${it.id}">删</button>
            </div>
          </td>
        </tr>`;
      })
      .join('')}</tbody>
  </table></div>`;

  const byId = new Map(items.map(it => [it.id, it]));
  tableEl.querySelectorAll('[data-copy-row-utm]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const link = btn.dataset.copyRowUtm || '';
      try {
        await navigator.clipboard.writeText(link);
        const orig = btn.textContent;
        btn.textContent = '已复制';
        setTimeout(() => { btn.textContent = orig; }, 1400);
      } catch {
        window.prompt('复制此推广链接：', link);
      }
    });
  });
  tableEl.querySelectorAll('[data-record-row]').forEach(btn => {
    btn.addEventListener('click', () => {
      const it = byId.get(Number(btn.dataset.recordRow));
      if (it) openMetricEditor(it);
    });
  });
  tableEl.querySelectorAll('[data-edit-row]').forEach(btn => {
    btn.addEventListener('click', () => {
      const it = byId.get(Number(btn.dataset.editRow));
      if (it) openContentForm(it);
    });
  });
  tableEl.querySelectorAll('[data-del-row]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (isDemoMode) {
        showContentStatus('演示模式下不可删除，请登录真实口令后操作。');
        return;
      }
      const id = Number(btn.dataset.delRow);
      const it = byId.get(id);
      if (!it || !window.confirm(`确认从台账移除《${it.title}》及其历史指标快照吗？`)) return;
      try {
        const res = await fetch(`/api/content-metrics?id=${id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${currentToken}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        showContentStatus(`已移除《${it.title}》。`);
        await loadContentOnly();
      } catch (err) {
        showContentStatus(`删除失败：${err.message}`, true);
      }
    });
  });
}

async function loadContentOnly() {
  if (isDemoMode) {
    renderContentHub(buildDemoContentData());
    return;
  }
  try {
    const res = await fetch(`/api/content-metrics?days=${currentDays}`, {
      headers: { Authorization: `Bearer ${currentToken}` },
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      renderContentHub(data);
    }
  } catch {
    // non-fatal
  }
}

async function loadStats() {
  runtimeError.hidden = true;
  if (isDemoMode) {
    renderDashboard(buildDemoData(currentDays));
    renderContentHub(buildDemoContentData());
    return;
  }
  const scope = yesterdayOnlyEl.checked ? 'yesterday' : 'range';
  refreshBtn.disabled = true;
  refreshBtn.textContent = '刷新中…';
  try {
    const [res, contentRes] = await Promise.all([
      fetch(`/api/stats?days=${currentDays}&scope=${scope}`, {
        headers: { Authorization: `Bearer ${currentToken}` },
        cache: 'no-store',
      }),
      fetch(`/api/content-metrics?days=${currentDays}`, {
        headers: { Authorization: `Bearer ${currentToken}` },
        cache: 'no-store',
      }).catch(() => null),
    ]);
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
    if (contentRes && contentRes.ok) {
      const cPayload = await contentRes.json().catch(() => null);
      renderContentHub(cPayload);
    }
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

exportCsvBtn?.addEventListener('click', () => {
  if (!lastData) return;
  downloadCsv(lastData);
});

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

eventFiltersEl?.querySelectorAll('button[data-ef]').forEach(btn => {
  btn.addEventListener('click', () => {
    currentEventFilter = btn.dataset.ef || 'all';
    eventFiltersEl.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
    if (lastData) renderRecentEvents(lastData.recentEvents);
  });
});

// Multi-channel content hub event bindings
toggleAddContentBtn?.addEventListener('click', () => {
  if (!contentFormWrap.hidden && !contentForm.elements.id.value) {
    contentFormWrap.hidden = true;
  } else {
    openContentForm(null);
  }
});

document.querySelectorAll('[data-close-content-form]').forEach(btn => {
  btn.addEventListener('click', () => {
    contentFormWrap.hidden = true;
  });
});

document.querySelectorAll('[data-close-metric-editor]').forEach(btn => {
  btn.addEventListener('click', () => {
    metricEditorWrap.hidden = true;
  });
});

toggleBookmarkletBtn?.addEventListener('click', () => {
  contentFormWrap.hidden = true;
  metricEditorWrap.hidden = true;
  bookmarkletWrap.hidden = !bookmarkletWrap.hidden;
  refreshBookmarkletHref();
});

document.querySelectorAll('[data-close-bookmarklet]').forEach(btn => {
  btn.addEventListener('click', () => {
    bookmarkletWrap.hidden = true;
  });
});

contentForm?.elements.url?.addEventListener('input', () => {
  const detected = detectPlatformClient(contentForm.elements.url.value);
  if (detected && CONTENT_PLATFORMS[detected]) {
    const meta = CONTENT_PLATFORMS[detected];
    contentForm.elements.platform.value = detected;
    contentForm.elements.contentType.value = meta.defaultType;
    contentForm.elements.autoSync.checked = meta.autoSync;
    updateUtmPreview();
  }
});

contentForm?.elements.platform?.addEventListener('change', () => {
  const meta = CONTENT_PLATFORMS[contentForm.elements.platform.value];
  if (meta) {
    contentForm.elements.contentType.value = meta.defaultType;
    contentForm.elements.autoSync.checked = meta.autoSync;
  }
  updateUtmPreview();
});

contentForm?.elements.utmCampaign?.addEventListener('input', updateUtmPreview);

copyUtmBtn?.addEventListener('click', async () => {
  const link = utmLinkCodeEl?.textContent || '';
  if (!link) return;
  try {
    await navigator.clipboard.writeText(link);
    copyUtmBtn.textContent = '已复制';
    setTimeout(() => { copyUtmBtn.textContent = '复制引流链'; }, 1400);
  } catch {
    window.prompt('复制此引流链接：', link);
  }
});

contentForm?.addEventListener('submit', async e => {
  e.preventDefault();
  if (isDemoMode) {
    showContentStatus('演示模式下不可保存，请使用真实 STATS_TOKEN 登录。');
    return;
  }
  const fd = new FormData(contentForm);
  saveContentBtn.disabled = true;
  saveContentBtn.textContent = '保存并抓取中…';
  try {
    const res = await contentApiPost({
      action: 'upsert_item',
      item: {
        id: Number(fd.get('id') || 0) || undefined,
        url: String(fd.get('url') || '').trim(),
        title: String(fd.get('title') || '').trim(),
        platform: String(fd.get('platform') || 'other'),
        contentType: String(fd.get('contentType') || 'article'),
        publishedAt: String(fd.get('publishedAt') || getBeijingTodayStr()),
        utmSource: String(fd.get('platform') || 'other'),
        utmCampaign: String(fd.get('utmCampaign') || '').trim(),
        notes: String(fd.get('notes') || '').trim(),
        autoSync: contentForm.elements.autoSync.checked,
        syncNow: contentForm.elements.autoSync.checked,
      },
    });
    contentFormWrap.hidden = true;
    const syncHint = res.item?.synced
      ? '并已自动抓取实时播放/阅读数据！'
      : res.item?.syncError
      ? `（自动抓取提示：${res.item.syncError}，可稍后重试或点「录数」手动录入）`
      : '（该渠道请使用「知乎/公众号一键同步」或行内「录数」更新阅读量）';
    showContentStatus(`已登记《${res.item?.title || ''}》${syncHint}`);
    await loadContentOnly();
  } catch (err) {
    showContentStatus(`保存失败：${err.message}`, true);
  } finally {
    saveContentBtn.disabled = false;
    saveContentBtn.textContent = '保存并立即抓取';
  }
});

metricEditorForm?.addEventListener('submit', async e => {
  e.preventDefault();
  if (isDemoMode) {
    showContentStatus('演示模式下不可写入，请登录真实口令后操作。');
    return;
  }
  const fd = new FormData(metricEditorForm);
  try {
    await contentApiPost({
      action: 'record_metrics',
      source: 'manual',
      entries: [
        {
          contentId: Number(fd.get('contentId') || 0),
          metrics: {
            views: Number(fd.get('views') || 0),
            likes: Number(fd.get('likes') || 0),
            favorites: Number(fd.get('favorites') || 0),
            comments: Number(fd.get('comments') || 0),
            shares: Number(fd.get('shares') || 0),
          },
        },
      ],
    });
    metricEditorWrap.hidden = true;
    showContentStatus('已更新今日阅读/互动快照！');
    await loadContentOnly();
  } catch (err) {
    showContentStatus(`保存快照失败：${err.message}`, true);
  }
});

syncPublicBtn?.addEventListener('click', async () => {
  if (isDemoMode) {
    showContentStatus('演示模式下展示模拟数据，请使用真实 STATS_TOKEN 登录后实时采集。');
    return;
  }
  const orig = syncPublicBtn.textContent;
  syncPublicBtn.disabled = true;
  syncPublicBtn.textContent = '采集中…';
  try {
    const res = await contentApiPost({ action: 'sync_public' });
    const summaryBits = (res.results || [])
      .filter(r => r.ok)
      .map(r => `${CONTENT_PLATFORMS[r.platform]?.label || r.platform}:${fmtNum(r.views)}`)
      .slice(0, 6)
      .join(' · ');
    const bili412 = (res.results || []).some(r => !r.ok && r.platform === 'bilibili' && /412/.test(r.error || ''));
    showContentStatus(
      `公开渠道采集完成：成功 ${res.synced || 0}/${res.total || 0} 条${res.failed ? `，失败 ${res.failed} 条` : ''}${summaryBits ? `（${summaryBits}）` : ''}。${bili412 ? '提示：B 站限制云服务器机房 IP（HTTP 412），可在 B 站创作中心点一下「同步书签」1 秒全量拉取，或在本机运行 npm run sync:content。' : ''}`
    );
    await loadContentOnly();
  } catch (err) {
    showContentStatus(`公开渠道采集失败：${err.message}`, true);
  } finally {
    syncPublicBtn.disabled = false;
    syncPublicBtn.textContent = orig;
  }
});

copyBookmarkletBtn?.addEventListener('click', async () => {
  const code = bookmarkletLinkEl?.href || '';
  try {
    await navigator.clipboard.writeText(code);
    copyBookmarkletBtn.textContent = '已复制代码';
    setTimeout(() => { copyBookmarkletBtn.textContent = '复制书签代码'; }, 1600);
  } catch {
    window.prompt('复制下方书签代码并新建浏览器书签粘贴为网址：', code);
  }
});

pasteImportBtn?.addEventListener('click', async () => {
  if (isDemoMode) {
    showContentStatus('演示模式下不可导入，请先用 STATS_TOKEN 登录。');
    return;
  }
  try {
    const entries = parsePastedMetrics(pasteImportInput?.value || '');
    if (!entries.length) {
      showContentStatus('未解析到有效数据，请粘贴书签复制的 JSON，或每行输入「链接或标题, 阅读量, 点赞, 收藏, 评论」。', true);
      return;
    }
    const res = await contentApiPost({
      action: 'record_metrics',
      autoCreate: true,
      source: 'bookmarklet',
      entries,
    });
    pasteImportInput.value = '';
    bookmarkletWrap.hidden = true;
    showContentStatus(
      `导入完成：更新 ${res.updated || 0} 条指标${res.created ? `（自动新登记 ${res.created} 条）` : ''}${(res.errors || []).length ? `，未匹配 ${res.errors.length} 条` : ''}。`
    );
    await loadContentOnly();
  } catch (err) {
    showContentStatus(`导入失败：${err.message}`, true);
  }
});

contentSortEl?.addEventListener('change', () => {
  currentContentSort = contentSortEl.value || 'views';
  if (lastContentData) renderContentHub(lastContentData);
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
