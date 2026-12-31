// Shared edge utilities for easy-stock.org first-party analytics (zero third-party dependencies).

export const ALLOWED_EVENTS = new Set([
  'pageview',
  'page_engage',
  'download_click',
  'download_view',
  'video_play',
  'video_chapter',
  'ws_tab',
  'lightbox_open',
  'faq_open',
  'blog_filter',
  'outbound_click',
  'blog_read_complete',
  'game_start',
  'game_tool_use',
  'game_finish',
  'game_poster_save',
]);

const BOT_PATTERN =
  /bot|spider|crawl|slurp|mediapartners|facebookexternalhit|bingpreview|lighthouse|pagespeed|headlesschrome|phantomjs|python-requests|curl\/|wget\/|go-http-client|uptime|pingdom|datadog|semrush|ahrefs|mj12bot|bytespider|gptbot|claudebot|perplexitybot|oai-searchbot|yandex|sogou|360spider/i;

export function isBotUserAgent(ua = '') {
  if (!ua || ua.length < 8) return true;
  return BOT_PATTERN.test(ua);
}

export function getBeijingDate(offsetDays = 0, nowMs = Date.now()) {
  const shifted = new Date(nowMs + 8 * 3600 * 1000 + offsetDays * 86400 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getBeijingHour(nowMs = Date.now()) {
  const shifted = new Date(nowMs + 8 * 3600 * 1000);
  return shifted.getUTCHours();
}

export function buildDateRange(days, nowMs = Date.now()) {
  const list = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    list.push(getBeijingDate(-i, nowMs));
  }
  return list;
}

export function detectDevice(ua = '') {
  if (/ipad|tablet|playbook|silk/i.test(ua)) return 'tablet';
  if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua)) return 'mobile';
  return 'desktop';
}

export function detectOS(ua = '') {
  if (/iphone|ipad|ipod/i.test(ua)) return 'iOS';
  if (/android/i.test(ua)) return 'Android';
  if (/windows nt|win64|wow64/i.test(ua)) return 'Windows';
  if (/mac os x|macintosh/i.test(ua)) return 'macOS';
  if (/linux|cros/i.test(ua)) return 'Linux';
  return 'Other';
}

export function detectBrowser(ua = '') {
  if (/micromessenger/i.test(ua)) return 'WeChat';
  if (/edg\/|edga\/|edgios\//i.test(ua)) return 'Edge';
  if (/firefox|fxios/i.test(ua)) return 'Firefox';
  if (/qqbrowser|mqqbrowser/i.test(ua)) return 'QQ';
  if (/chrome|crios/i.test(ua) && !/edg\//i.test(ua)) return 'Chrome';
  if (/safari/i.test(ua) && !/chrome|crios|android/i.test(ua)) return 'Safari';
  return 'Other';
}

export function normalizePath(raw = '/') {
  let p = String(raw || '/').trim();
  const qIdx = p.search(/[?#]/);
  if (qIdx >= 0) p = p.slice(0, qIdx);
  if (!p.startsWith('/')) p = '/' + p;
  if (p.length > 1 && !p.endsWith('/') && !/\.[a-z0-9]{2,5}$/i.test(p)) {
    p += '/';
  }
  return p.slice(0, 180);
}

export function parseReferrerHost(rawReferrer = '') {
  if (!rawReferrer) return '';
  try {
    const u = new URL(rawReferrer);
    return u.hostname.toLowerCase().replace(/^www\./, '').slice(0, 120);
  } catch {
    return '';
  }
}

export function classifyChannel({ referrerHost = '', utmSource = '', ua = '' }) {
  const utm = String(utmSource || '').trim().toLowerCase();
  if (utm) {
    if (utm.includes('zhihu')) return 'zhihu';
    if (utm.includes('wechat') || utm.includes('weixin') || utm.includes('mp')) return 'wechat';
    if (utm.includes('xueqiu')) return 'xueqiu';
    if (utm.includes('github')) return 'github';
    if (utm.includes('gitee')) return 'gitee';
    if (utm.includes('bilibili') || utm.includes('bili')) return 'bilibili';
    if (utm === 'x' || utm.includes('twitter') || utm.startsWith('x_') || utm.startsWith('x-')) return 'x';
    if (utm.includes('v2ex') || utm.includes('juejin') || utm.includes('linuxdo') || utm.includes('csdn') || utm.includes('tencent') || utm.includes('qcloud')) return 'dev_community';
    if (utm.includes('xiaohongshu') || utm.includes('xhs') || utm.includes('douyin') || utm.includes('toutiao') || utm.includes('weibo') || utm.includes('channels')) return 'social';
    if (utm.includes('baidu')) return 'baidu';
    if (utm.includes('google')) return 'google';
    if (utm.includes('bing')) return 'bing';
    if (utm.includes('chatgpt') || utm.includes('perplexity') || utm.includes('kimi') || utm.includes('ai')) return 'ai_search';
    return 'campaign';
  }

  const host = String(referrerHost || '').toLowerCase();
  if (!host || host === 'easy-stock.org' || host.endsWith('.easy-stock.org') || host.endsWith('.pages.dev')) {
    if (/micromessenger/i.test(ua)) return 'wechat';
    return 'direct';
  }
  if (host.includes('github.com')) return 'github';
  if (host.includes('gitee.com')) return 'gitee';
  if (host.includes('zhihu.com')) return 'zhihu';
  if (host.includes('weixin.qq.com') || host.includes('wechat.com')) return 'wechat';
  if (host.includes('xueqiu.com')) return 'xueqiu';
  if (host.includes('bilibili.com') || host.includes('b23.tv')) return 'bilibili';
  if (host === 't.co' || host === 'x.com' || host.endsWith('.x.com') || host.includes('twitter.com')) return 'x';
  if (host.includes('baidu.com')) return 'baidu';
  if (host.includes('google.')) return 'google';
  if (host.includes('bing.com') || host.includes('cn.bing.com')) return 'bing';
  if (
    host.includes('chatgpt.com') ||
    host.includes('openai.com') ||
    host.includes('perplexity.ai') ||
    host.includes('claude.ai') ||
    host.includes('moonshot.cn') ||
    host.includes('kimi.com') ||
    host.includes('doubao.com') ||
    host.includes('metaso.cn') ||
    host.includes('yuanbao.tencent.com') ||
    host.includes('deepseek.com')
  ) {
    return 'ai_search';
  }
  if (
    host.includes('v2ex.com') ||
    host.includes('juejin.cn') ||
    host.includes('linux.do') ||
    host.includes('csdn.net') ||
    host.includes('cloud.tencent.com') ||
    host.includes('cnblogs.com') ||
    host.includes('oschina.net') ||
    host.includes('sspai.com') ||
    host.includes('hackernews') ||
    host.includes('ycombinator.com') ||
    host.includes('reddit.com')
  ) {
    return 'dev_community';
  }
  if (
    host.includes('weibo.com') ||
    host.includes('xiaohongshu.com') ||
    host.includes('douyin.com') ||
    host.includes('toutiao.com')
  ) {
    return 'social';
  }
  return 'referral';
}

export async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

export function timingSafeEqual(a = '', b = '') {
  const sa = String(a);
  const sb = String(b);
  const len = Math.max(sa.length, sb.length);
  let diff = sa.length ^ sb.length;
  for (let i = 0; i < len; i += 1) {
    diff |= (sa.charCodeAt(i) || 0) ^ (sb.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export function isAllowedOrigin(request) {
  const origin = request.headers.get('origin') || '';
  const referer = request.headers.get('referer') || '';
  const check = candidate => {
    if (!candidate) return false;
    try {
      const h = new URL(candidate).hostname.toLowerCase();
      return (
        h === 'easy-stock.org' ||
        h.endsWith('.easy-stock.org') ||
        h.endsWith('.easy-stock-website.pages.dev') ||
        h === '127.0.0.1' ||
        h === 'localhost'
      );
    } catch {
      return false;
    }
  };
  if (origin) return check(origin);
  if (referer) return check(referer);
  return false;
}
