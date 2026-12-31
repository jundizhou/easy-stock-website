// First-party, cookie-free event ingestion endpoint: POST /api/collect
import {
  ALLOWED_EVENTS,
  classifyChannel,
  detectBrowser,
  detectDevice,
  detectOS,
  getBeijingDate,
  getBeijingHour,
  isAllowedOrigin,
  isBotUserAgent,
  normalizePath,
  parseReferrerHost,
  sha256Hex,
} from '../../lib/analytics-edge.js';

const NO_CONTENT_HEADERS = {
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex, nofollow',
};

export async function onRequestPost(context) {
  const { request, env } = context;

  // Fail silently for site visitors if D1 database is not yet bound
  if (!env || !env.DB) {
    return new Response(null, { status: 204, headers: NO_CONTENT_HEADERS });
  }

  if (!isAllowedOrigin(request)) {
    return new Response('Forbidden', { status: 403, headers: NO_CONTENT_HEADERS });
  }

  const ua = request.headers.get('user-agent') || '';
  if (isBotUserAgent(ua)) {
    return new Response(null, { status: 204, headers: NO_CONTENT_HEADERS });
  }

  let body;
  try {
    const text = await request.text();
    if (!text || text.length > 4096) {
      return new Response(null, { status: 204, headers: NO_CONTENT_HEADERS });
    }
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400, headers: NO_CONTENT_HEADERS });
  }

  const eventType = String(body.t || body.event_type || '').trim();
  if (!ALLOWED_EVENTS.has(eventType)) {
    return new Response(null, { status: 400, headers: NO_CONTENT_HEADERS });
  }

  const path = normalizePath(body.p || body.path || '/');
  // Never track internal admin dashboard views
  if (path.startsWith('/admin/')) {
    return new Response(null, { status: 204, headers: NO_CONTENT_HEADERS });
  }

  const durationSec = Math.max(0, Math.min(3600, Math.round(Number(body.d ?? body.duration_sec ?? 0) || 0)));
  const scrollPct = Math.max(0, Math.min(100, Math.round(Number(body.s ?? body.scroll_pct ?? 0) || 0)));
  if (eventType === 'page_engage' && durationSec <= 0 && scrollPct <= 0) {
    return new Response(null, { status: 204, headers: NO_CONTENT_HEADERS });
  }

  const target = String(body.k || body.target || '').trim().slice(0, 100);
  const referrerHost = parseReferrerHost(body.r || body.referrer || '');
  const utmSource = String(body.us || body.utm_source || '').trim().slice(0, 80);
  const utmMedium = String(body.um || body.utm_medium || '').trim().slice(0, 80);
  const utmCampaign = String(body.uc || body.utm_campaign || '').trim().slice(0, 100);
  const lang = String(body.l || body.lang || '').trim().slice(0, 16);

  const nowMs = Date.now();
  const ts = Math.floor(nowMs / 1000);
  const day = getBeijingDate(0, nowMs);
  const hour = getBeijingHour(nowMs);

  // Daily-salted one-way hash: counts daily UV accurately without ever storing raw IP
  const ip = request.headers.get('cf-connecting-ip') || '0.0.0.0';
  const salt = env.ANALYTICS_SALT || env.STATS_TOKEN || 'easy-stock-default-salt';
  const visitorHash = (await sha256Hex(`${ip}|${ua}|${day}|${salt}`)).slice(0, 24);

  const channel = classifyChannel({ referrerHost, utmSource, ua });
  const device = detectDevice(ua);
  const os = detectOS(ua);
  const browser = detectBrowser(ua);
  const cf = request.cf || {};
  const country = String(cf.country || '').slice(0, 12);
  const region = String(cf.region || cf.city || '').slice(0, 64);

  const insertPromise = env.DB.prepare(
    `INSERT INTO events (
      ts, day, visitor_hash, event_type, path, target,
      referrer_host, channel, utm_source, utm_medium, utm_campaign,
      country, region, device, lang, duration_sec, scroll_pct, os, browser, hour
    ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20)`
  )
    .bind(
      ts,
      day,
      visitorHash,
      eventType,
      path,
      target,
      referrerHost,
      channel,
      utmSource,
      utmMedium,
      utmCampaign,
      country,
      region,
      device,
      lang,
      durationSec,
      scrollPct,
      os,
      browser,
      hour
    )
    .run()
    .catch(() => {});

  if (typeof context.waitUntil === 'function') {
    context.waitUntil(insertPromise);
  } else {
    await insertPromise;
  }

  return new Response(null, { status: 204, headers: NO_CONTENT_HEADERS });
}

export function onRequestOptions() {
  return new Response(null, { status: 204, headers: NO_CONTENT_HEADERS });
}
