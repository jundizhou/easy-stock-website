// Multi-channel content registry & metrics aggregation API: /api/content-metrics
// Supports GET (overview + per-item metrics + UTM website attribution), POST (upsert/record/sync/seed), DELETE, and CORS OPTIONS (for creator-studio bookmarklet).
import { buildDateRange, getBeijingDate, timingSafeEqual } from '../../lib/analytics-edge.js';
import {
  PLATFORMS,
  SEED_CONTENT_ITEMS,
  detectContentFromUrl,
  fetchPublicContentMetrics,
  normalizeContentUrl,
} from '../../lib/content-fetchers.js';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'Authorization, Content-Type',
  'access-control-max-age': '86400',
};

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex, nofollow',
  ...CORS_HEADERS,
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function verifyAuth(request, env) {
  const expectedToken = env?.STATS_TOKEN || '';
  if (!expectedToken) {
    return jsonResponse(
      { error: 'STATS_TOKEN is not configured in Cloudflare Pages environment variables.' },
      503
    );
  }
  const authHeader = request.headers.get('authorization') || '';
  const provided = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!provided || !timingSafeEqual(provided, expectedToken)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }
  if (!env?.DB) {
    return jsonResponse(
      { error: 'D1 database binding "DB" is not configured in Cloudflare Pages.' },
      503
    );
  }
  return null;
}

function safeInt(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n);
}

function cleanStr(v, maxLen = 240) {
  return String(v ?? '').trim().slice(0, maxLen);
}

async function upsertMetricSnapshot(db, contentId, day, metrics, source = 'auto') {
  const nowSec = Math.floor(Date.now() / 1000);
  const extraJson = JSON.stringify(metrics.extra && typeof metrics.extra === 'object' ? metrics.extra : {});
  await db
    .prepare(
      `INSERT INTO content_metrics_daily
        (content_id, day, views, likes, favorites, comments, shares, extra_json, source, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
       ON CONFLICT(content_id, day) DO UPDATE SET
         views = CASE WHEN excluded.views >= 0 THEN excluded.views ELSE content_metrics_daily.views END,
         likes = CASE WHEN excluded.likes >= 0 THEN excluded.likes ELSE content_metrics_daily.likes END,
         favorites = CASE WHEN excluded.favorites >= 0 THEN excluded.favorites ELSE content_metrics_daily.favorites END,
         comments = CASE WHEN excluded.comments >= 0 THEN excluded.comments ELSE content_metrics_daily.comments END,
         shares = CASE WHEN excluded.shares >= 0 THEN excluded.shares ELSE content_metrics_daily.shares END,
         extra_json = excluded.extra_json,
         source = excluded.source,
         updated_at = excluded.updated_at`
    )
    .bind(
      contentId,
      day,
      safeInt(metrics.views),
      safeInt(metrics.likes),
      safeInt(metrics.favorites),
      safeInt(metrics.comments),
      safeInt(metrics.shares),
      extraJson,
      cleanStr(source, 32) || 'auto',
      nowSec
    )
    .run();
}

async function upsertItemRow(db, raw) {
  const nowSec = Math.floor(Date.now() / 1000);
  const today = getBeijingDate(0, Date.now());
  const detected = detectContentFromUrl(raw.url || '');
  const url = normalizeContentUrl(raw.url || detected.url);
  if (!url) throw new Error('Valid article or video URL is required');

  const platform = cleanStr(raw.platform || detected.platform, 32).toLowerCase() || 'other';
  const platMeta = PLATFORMS[platform] || PLATFORMS.other;
  const contentType = cleanStr(raw.contentType || raw.content_type || detected.contentType || platMeta.defaultType, 16) || 'article';
  const externalId = cleanStr(raw.externalId || raw.external_id || detected.externalId, 120);
  const utmSource = cleanStr(raw.utmSource || raw.utm_source || detected.utmSource || platMeta.utmSource, 64).toLowerCase();
  const utmCampaign = cleanStr(raw.utmCampaign || raw.utm_campaign || '', 100);
  const publishedAt = cleanStr(raw.publishedAt || raw.published_at || today, 20) || today;
  const notes = cleanStr(raw.notes || '', 300);
  const autoSync = raw.autoSync !== undefined ? (raw.autoSync ? 1 : 0) : raw.auto_sync !== undefined ? (raw.auto_sync ? 1 : 0) : detected.autoSync ? 1 : 0;
  let title = cleanStr(raw.title || '', 220);

  let fetched = null;
  if (autoSync && (!title || raw.syncNow !== false)) {
    fetched = await fetchPublicContentMetrics({
      platform,
      url,
      external_id: externalId,
    });
    if (fetched?.ok && !title && fetched.title) {
      title = cleanStr(fetched.title, 220);
    }
  }
  if (!title) {
    title = `${platMeta.label}内容 ${externalId || url.slice(0, 48)}`;
  }

  let itemId = raw.id ? Number(raw.id) : 0;
  if (itemId > 0) {
    await db
      .prepare(
        `UPDATE content_items
         SET platform = ?1, content_type = ?2, title = ?3, url = ?4, external_id = ?5,
             utm_source = ?6, utm_campaign = ?7, published_at = ?8, notes = ?9,
             auto_sync = ?10, updated_at = ?11
         WHERE id = ?12`
      )
      .bind(
        platform,
        contentType,
        title,
        url,
        externalId,
        utmSource,
        utmCampaign,
        publishedAt,
        notes,
        autoSync,
        nowSec,
        itemId
      )
      .run();
  } else {
    const existing = await db
      .prepare(`SELECT id FROM content_items WHERE url = ?1 LIMIT 1`)
      .bind(url)
      .first();
    if (existing?.id) {
      itemId = Number(existing.id);
      await db
        .prepare(
          `UPDATE content_items
           SET platform = ?1, content_type = ?2, title = ?3, external_id = ?4,
               utm_source = ?5, utm_campaign = ?6, published_at = ?7, notes = ?8,
               auto_sync = ?9, status = 'active', updated_at = ?10
           WHERE id = ?11`
        )
        .bind(
          platform,
          contentType,
          title,
          externalId,
          utmSource,
          utmCampaign,
          publishedAt,
          notes,
          autoSync,
          nowSec,
          itemId
        )
        .run();
    } else {
      const insertRes = await db
        .prepare(
          `INSERT INTO content_items
            (platform, content_type, title, url, external_id, utm_source, utm_campaign, published_at, notes, auto_sync, status, created_at, updated_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'active', ?11, ?11)`
        )
        .bind(
          platform,
          contentType,
          title,
          url,
          externalId,
          utmSource,
          utmCampaign,
          publishedAt,
          notes,
          autoSync,
          nowSec
        )
        .run();
      itemId = Number(insertRes?.meta?.last_row_id || 0);
    }
  }

  if (itemId > 0 && fetched?.ok && fetched.metrics) {
    await upsertMetricSnapshot(db, itemId, today, fetched.metrics, 'auto');
  } else if (itemId > 0 && raw.metrics && typeof raw.metrics === 'object') {
    await upsertMetricSnapshot(db, itemId, cleanStr(raw.day, 16) || today, raw.metrics, raw.source || 'manual');
  }

  return { id: itemId, title, url, platform, synced: Boolean(fetched?.ok), syncError: fetched?.ok ? '' : fetched?.error || '' };
}

async function seedDefaultItems(db) {
  const nowSec = Math.floor(Date.now() / 1000);
  const today = getBeijingDate(0, Date.now());
  let inserted = 0;
  for (const item of SEED_CONTENT_ITEMS) {
    const res = await db
      .prepare(
        `INSERT OR IGNORE INTO content_items
          (platform, content_type, title, url, external_id, utm_source, utm_campaign, published_at, notes, auto_sync, status, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'active', ?11, ?11)`
      )
      .bind(
        item.platform,
        item.content_type,
        item.title,
        item.url,
        item.external_id,
        item.utm_source,
        item.utm_campaign,
        item.published_at,
        item.notes,
        item.auto_sync,
        nowSec
      )
      .run();
    const changed = Number(res?.meta?.changes || 0);
    if (changed > 0) inserted += 1;
    if (item.initial_metrics) {
      const row = await db.prepare(`SELECT id FROM content_items WHERE url = ?1 LIMIT 1`).bind(item.url).first();
      if (row?.id) {
        const existingSnap = await db
          .prepare(`SELECT 1 FROM content_metrics_daily WHERE content_id = ?1 LIMIT 1`)
          .bind(Number(row.id))
          .first();
        if (!existingSnap) {
          await upsertMetricSnapshot(db, Number(row.id), today, item.initial_metrics, 'manual');
        }
      }
    }
  }
  return inserted;
}

async function syncPublicItems(db, onlyContentId = 0) {
  const today = getBeijingDate(0, Date.now());
  const query =
    onlyContentId > 0
      ? db.prepare(`SELECT * FROM content_items WHERE id = ?1 AND status = 'active'`).bind(onlyContentId)
      : db.prepare(`SELECT * FROM content_items WHERE auto_sync = 1 AND status = 'active' ORDER BY id ASC`);
  const res = await query.all();
  const rows = res.results || [];
  const results = [];

  for (const item of rows) {
    const fetched = await fetchPublicContentMetrics(item);
    if (fetched.ok && fetched.metrics) {
      await upsertMetricSnapshot(db, Number(item.id), today, fetched.metrics, 'auto');
      // Refresh title if previously placeholder
      if (fetched.title && (!item.title || item.title.startsWith('http'))) {
        await db
          .prepare(`UPDATE content_items SET title = ?1, updated_at = ?2 WHERE id = ?3`)
          .bind(cleanStr(fetched.title, 220), Math.floor(Date.now() / 1000), item.id)
          .run();
      }
      results.push({
        id: Number(item.id),
        platform: item.platform,
        title: item.title,
        ok: true,
        views: fetched.metrics.views,
        likes: fetched.metrics.likes,
      });
    } else {
      results.push({
        id: Number(item.id),
        platform: item.platform,
        title: item.title,
        ok: false,
        skipped: Boolean(fetched.skipped),
        error: fetched.error || 'Sync failed',
      });
    }
  }

  return {
    day: today,
    total: rows.length,
    synced: results.filter(r => r.ok).length,
    failed: results.filter(r => !r.ok && !r.skipped).length,
    results,
  };
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const authErr = verifyAuth(request, env);
  if (authErr) return authErr;

  const url = new URL(request.url);
  const daysParam = Number(url.searchParams.get('days') || 14);
  const days = Math.max(1, Math.min(90, Number.isFinite(daysParam) ? Math.floor(daysParam) : 14));
  const nowMs = Date.now();
  const today = getBeijingDate(0, nowMs);
  const dateList = buildDateRange(days, nowMs);
  const startDay = dateList[0];

  try {
    const [itemsRes, metricsRes, utmRes] = await Promise.all([
      env.DB.prepare(
        `SELECT id, platform, content_type, title, url, external_id, utm_source, utm_campaign, published_at, notes, auto_sync, status, created_at, updated_at
         FROM content_items
         WHERE status = 'active'
         ORDER BY published_at DESC, id DESC`
      ).all(),

      env.DB.prepare(
        `SELECT content_id, day, views, likes, favorites, comments, shares, extra_json, source, updated_at
         FROM content_metrics_daily
         ORDER BY content_id ASC, day ASC`
      ).all(),

      env.DB.prepare(
        `WITH utm_visitors AS (
          SELECT DISTINCT day, visitor_hash, LOWER(utm_source) AS utm_source, LOWER(utm_campaign) AS utm_campaign
          FROM events
          WHERE day >= ?1 AND day <= ?2 AND utm_campaign != ''
        ),
        visitor_stats AS (
          SELECT
            day,
            visitor_hash,
            SUM(CASE WHEN event_type = 'pageview' THEN 1 ELSE 0 END) AS pvs,
            SUM(CASE WHEN event_type = 'download_click' THEN 1 ELSE 0 END) AS dls
          FROM events
          WHERE day >= ?1 AND day <= ?2
          GROUP BY day, visitor_hash
        )
        SELECT
          u.utm_source AS utm_source,
          u.utm_campaign AS utm_campaign,
          COUNT(*) AS uv,
          SUM(COALESCE(v.pvs, 0)) AS pv,
          SUM(CASE WHEN COALESCE(v.dls, 0) > 0 THEN 1 ELSE 0 END) AS dl_uv,
          SUM(COALESCE(v.dls, 0)) AS dl_clicks
        FROM utm_visitors u
        LEFT JOIN visitor_stats v ON v.day = u.day AND v.visitor_hash = u.visitor_hash
        GROUP BY u.utm_source, u.utm_campaign`
      )
        .bind(startDay, today)
        .all(),
    ]);

    const rawItems = itemsRes.results || [];
    const rawMetrics = metricsRes.results || [];

    // Group metric snapshots by content_id (already sorted ASC by day)
    const metricsByItem = new Map();
    for (const row of rawMetrics) {
      const cid = Number(row.content_id);
      if (!metricsByItem.has(cid)) metricsByItem.set(cid, []);
      let extra = {};
      try {
        extra = JSON.parse(row.extra_json || '{}');
      } catch {
        extra = {};
      }
      metricsByItem.get(cid).push({
        day: String(row.day),
        views: Number(row.views || 0),
        likes: Number(row.likes || 0),
        favorites: Number(row.favorites || 0),
        comments: Number(row.comments || 0),
        shares: Number(row.shares || 0),
        extra,
        source: String(row.source || 'auto'),
        updatedAt: Number(row.updated_at || 0),
      });
    }

    // Build UTM attribution lookup
    const utmExactMap = new Map();
    const utmCampaignMap = new Map();
    for (const r of utmRes.results || []) {
      const src = String(r.utm_source || '').toLowerCase();
      const camp = String(r.utm_campaign || '').toLowerCase();
      const entry = {
        uv: Number(r.uv || 0),
        pv: Number(r.pv || 0),
        dlUv: Number(r.dl_uv || 0),
        dlClicks: Number(r.dl_clicks || 0),
      };
      utmExactMap.set(`${src}::${camp}`, entry);
      if (camp) {
        const prev = utmCampaignMap.get(camp) || { uv: 0, pv: 0, dlUv: 0, dlClicks: 0 };
        utmCampaignMap.set(camp, {
          uv: prev.uv + entry.uv,
          pv: prev.pv + entry.pv,
          dlUv: prev.dlUv + entry.dlUv,
          dlClicks: prev.dlClicks + entry.dlClicks,
        });
      }
    }

    // Build enriched items + platform aggregation
    const platformMap = new Map();
    let totalViews = 0;
    let totalViewsDelta = 0;
    let hasAnyDelta = false;
    let totalLikes = 0;
    let totalFavorites = 0;
    let totalComments = 0;
    let totalShares = 0;
    let totalCoins = 0;
    let totalSiteUv = 0;
    let totalSiteDownloads = 0;
    let autoCount = 0;
    let videoCount = 0;
    let articleCount = 0;
    const countedUtmKeys = new Set();

    const items = rawItems.map(r => {
      const id = Number(r.id);
      const history = metricsByItem.get(id) || [];
      const latest = history.length > 0 ? history[history.length - 1] : null;
      const prev = history.length > 1 ? history[history.length - 2] : null;

      const views = latest ? latest.views : 0;
      const likes = latest ? latest.likes : 0;
      const favorites = latest ? latest.favorites : 0;
      const comments = latest ? latest.comments : 0;
      const shares = latest ? latest.shares : 0;
      const coins = Number(latest?.extra?.coin || 0);
      const danmaku = Number(latest?.extra?.danmaku || 0);

      let viewsDelta = null;
      if (latest && prev) {
        viewsDelta = latest.views - prev.views;
      } else if (latest && r.published_at === latest.day && latest.views > 0) {
        viewsDelta = latest.views;
      }
      const likesDelta = latest && prev ? latest.likes - prev.likes : null;

      const srcKey = String(r.utm_source || '').toLowerCase();
      const campKey = String(r.utm_campaign || '').toLowerCase();
      const exactKey = campKey ? `${srcKey}::${campKey}` : '';
      const utmAttr = exactKey
        ? utmExactMap.get(exactKey) || utmCampaignMap.get(campKey) || { uv: 0, pv: 0, dlUv: 0, dlClicks: 0 }
        : { uv: 0, pv: 0, dlUv: 0, dlClicks: 0 };

      totalViews += views;
      if (viewsDelta !== null) {
        totalViewsDelta += viewsDelta;
        hasAnyDelta = true;
      }
      totalLikes += likes;
      totalFavorites += favorites;
      totalComments += comments;
      totalShares += shares;
      totalCoins += coins;
      if (r.auto_sync) autoCount += 1;
      if (r.content_type === 'video') videoCount += 1;
      else articleCount += 1;

      if (exactKey && !countedUtmKeys.has(exactKey)) {
        countedUtmKeys.add(exactKey);
        totalSiteUv += utmAttr.uv;
        totalSiteDownloads += utmAttr.dlClicks;
      }

      const pId = String(r.platform || 'other');
      if (!platformMap.has(pId)) {
        const meta = PLATFORMS[pId] || PLATFORMS.other;
        platformMap.set(pId, {
          platform: pId,
          label: meta.label,
          color: meta.color,
          autoSync: meta.autoSync,
          count: 0,
          views: 0,
          viewsDelta: 0,
          hasDelta: false,
          likes: 0,
          favorites: 0,
          comments: 0,
          shares: 0,
          coins: 0,
          siteUv: 0,
          siteDownloads: 0,
          _utmSeen: new Set(),
        });
      }
      const pAgg = platformMap.get(pId);
      pAgg.count += 1;
      pAgg.views += views;
      if (viewsDelta !== null) {
        pAgg.viewsDelta += viewsDelta;
        pAgg.hasDelta = true;
      }
      pAgg.likes += likes;
      pAgg.favorites += favorites;
      pAgg.comments += comments;
      pAgg.shares += shares;
      pAgg.coins += coins;
      if (exactKey && !pAgg._utmSeen.has(exactKey)) {
        pAgg._utmSeen.add(exactKey);
        pAgg.siteUv += utmAttr.uv;
        pAgg.siteDownloads += utmAttr.dlClicks;
      }

      return {
        id,
        platform: pId,
        platformLabel: (PLATFORMS[pId] || PLATFORMS.other).label,
        platformColor: (PLATFORMS[pId] || PLATFORMS.other).color,
        contentType: String(r.content_type || 'article'),
        title: String(r.title || ''),
        url: String(r.url || ''),
        externalId: String(r.external_id || ''),
        utmSource: String(r.utm_source || ''),
        utmCampaign: String(r.utm_campaign || ''),
        publishedAt: String(r.published_at || ''),
        notes: String(r.notes || ''),
        autoSync: Boolean(r.auto_sync),
        hasMetrics: Boolean(latest),
        views,
        viewsDelta,
        likes,
        likesDelta,
        favorites,
        comments,
        shares,
        coins,
        danmaku,
        metricDay: latest?.day || '',
        metricSource: latest?.source || '',
        metricUpdatedAt: latest?.updatedAt || 0,
        siteUv: utmAttr.uv,
        sitePv: utmAttr.pv,
        siteDownloads: utmAttr.dlClicks,
        siteDownloadRate: utmAttr.uv > 0 ? Number(((utmAttr.dlUv / utmAttr.uv) * 100).toFixed(1)) : 0,
      };
    });

    const byPlatform = Array.from(platformMap.values())
      .map(p => ({
        platform: p.platform,
        label: p.label,
        color: p.color,
        autoSync: p.autoSync,
        count: p.count,
        views: p.views,
        viewsDelta: p.hasDelta ? p.viewsDelta : null,
        avgViews: p.count > 0 ? Math.round(p.views / p.count) : 0,
        likes: p.likes,
        favorites: p.favorites,
        comments: p.comments,
        shares: p.shares,
        coins: p.coins,
        interactions: p.likes + p.favorites + p.comments + p.shares + p.coins,
        siteUv: p.siteUv,
        siteDownloads: p.siteDownloads,
      }))
      .sort((a, b) => b.views - a.views || b.count - a.count);

    // Daily cumulative & incremental views series across the requested date window
    const dailySeries = dateList.map(day => {
      let cumulativeViews = 0;
      let newViews = 0;
      for (const item of rawItems) {
        const hist = metricsByItem.get(Number(item.id)) || [];
        let latestOnOrBefore = null;
        let prevBeforeDay = null;
        let exactDay = null;
        for (const h of hist) {
          if (h.day <= day) latestOnOrBefore = h;
          if (h.day < day) prevBeforeDay = h;
          if (h.day === day) exactDay = h;
        }
        if (latestOnOrBefore) cumulativeViews += latestOnOrBefore.views;
        if (exactDay) {
          if (prevBeforeDay) {
            newViews += Math.max(0, exactDay.views - prevBeforeDay.views);
          } else if (item.published_at === day) {
            newViews += exactDay.views;
          }
        }
      }
      return { day, cumulativeViews, newViews };
    });

    return jsonResponse({
      generatedAt: new Date(nowMs).toISOString(),
      today,
      days,
      needsMigration: false,
      platforms: PLATFORMS,
      summary: {
        totalItems: items.length,
        videoCount,
        articleCount,
        autoCount,
        manualCount: items.length - autoCount,
        totalViews,
        viewsDelta: hasAnyDelta ? totalViewsDelta : null,
        totalLikes,
        totalFavorites,
        totalComments,
        totalShares,
        totalCoins,
        totalInteractions: totalLikes + totalFavorites + totalComments + totalShares + totalCoins,
        totalSiteUv,
        totalSiteDownloads,
      },
      byPlatform,
      dailySeries,
      items,
    });
  } catch (err) {
    const msg = String(err?.message || err);
    if (/no such table/i.test(msg)) {
      return jsonResponse({
        generatedAt: new Date(nowMs).toISOString(),
        today,
        days,
        needsMigration: true,
        platforms: PLATFORMS,
        summary: {
          totalItems: 0,
          videoCount: 0,
          articleCount: 0,
          autoCount: 0,
          manualCount: 0,
          totalViews: 0,
          viewsDelta: null,
          totalLikes: 0,
          totalFavorites: 0,
          totalComments: 0,
          totalShares: 0,
          totalCoins: 0,
          totalInteractions: 0,
          totalSiteUv: 0,
          totalSiteDownloads: 0,
        },
        byPlatform: [],
        dailySeries: [],
        items: [],
        hint: 'D1 tables content_items / content_metrics_daily not created yet. Run bootstrap-analytics workflow.',
      });
    }
    return jsonResponse({ error: `Content metrics query failed: ${msg}` }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const authErr = verifyAuth(request, env);
  if (authErr) return authErr;

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const action = cleanStr(body?.action || 'upsert_item', 32);
  const today = getBeijingDate(0, Date.now());

  try {
    if (action === 'seed_defaults') {
      const inserted = await seedDefaultItems(env.DB);
      const sync = body.syncNow === false ? null : await syncPublicItems(env.DB);
      return jsonResponse({ ok: true, action, inserted, sync });
    }

    if (action === 'sync_public') {
      const onlyId = safeInt(body.contentId || 0);
      const sync = await syncPublicItems(env.DB, onlyId);
      return jsonResponse({ ok: true, action, ...sync });
    }

    if (action === 'upsert_item') {
      const saved = await upsertItemRow(env.DB, body.item || body);
      return jsonResponse({ ok: true, action, item: saved });
    }

    if (action === 'record_metrics') {
      const entries = Array.isArray(body.entries) ? body.entries : [body];
      let updated = 0;
      let created = 0;
      const errors = [];

      for (const entry of entries) {
        try {
          let contentId = safeInt(entry.contentId || entry.content_id || 0);
          const day = cleanStr(entry.day || today, 16) || today;
          const source = cleanStr(entry.source || body.source || 'manual', 32) || 'manual';

          if (!contentId && entry.url) {
            const normUrl = normalizeContentUrl(entry.url);
            const found = await env.DB.prepare(`SELECT id FROM content_items WHERE url = ?1 LIMIT 1`)
              .bind(normUrl)
              .first();
            if (found?.id) {
              contentId = Number(found.id);
            } else if (entry.externalId || entry.external_id) {
              const det = detectContentFromUrl(normUrl);
              const plat = cleanStr(entry.platform || det.platform, 32).toLowerCase();
              const ext = cleanStr(entry.externalId || entry.external_id || det.externalId, 120);
              if (plat && ext) {
                const byExt = await env.DB.prepare(
                  `SELECT id FROM content_items WHERE platform = ?1 AND external_id = ?2 LIMIT 1`
                )
                  .bind(plat, ext)
                  .first();
                if (byExt?.id) contentId = Number(byExt.id);
              }
            }

            // Auto-create item when pushed from creator-studio bookmarklet
            if (!contentId && (entry.autoCreate || body.autoCreate)) {
              const saved = await upsertItemRow(env.DB, {
                url: normUrl,
                title: entry.title || '',
                platform: entry.platform || '',
                contentType: entry.contentType || '',
                publishedAt: entry.publishedAt || today,
                utmCampaign: entry.utmCampaign || '',
                notes: entry.notes || '由创作者后台一键同步自动建档',
                syncNow: false,
              });
              contentId = saved.id;
              created += 1;
            }
          }

          if (!contentId && entry.title) {
            // Fuzzy title match fallback when creator backend only exposes title without direct article link
            const foundTitle = await env.DB.prepare(
              `SELECT id FROM content_items WHERE status = 'active' AND title = ?1 LIMIT 1`
            )
              .bind(cleanStr(entry.title, 220))
              .first();
            if (foundTitle?.id) contentId = Number(foundTitle.id);
          }

          if (!contentId) {
            errors.push(`Unmatched entry: ${entry.url || entry.title || 'unknown'}`);
            continue;
          }

          const metrics = entry.metrics || entry;
          await upsertMetricSnapshot(
            env.DB,
            contentId,
            day,
            {
              views: safeInt(metrics.views),
              likes: safeInt(metrics.likes),
              favorites: safeInt(metrics.favorites),
              comments: safeInt(metrics.comments),
              shares: safeInt(metrics.shares),
              extra: metrics.extra || {},
            },
            source
          );
          updated += 1;
        } catch (err) {
          errors.push(err?.message || String(err));
        }
      }

      return jsonResponse({ ok: true, action, updated, created, errors });
    }

    return jsonResponse({ error: `Unknown action "${action}"` }, 400);
  } catch (err) {
    return jsonResponse({ error: err?.message || String(err) }, 500);
  }
}

export async function onRequestDelete(context) {
  const { request, env } = context;
  const authErr = verifyAuth(request, env);
  if (authErr) return authErr;

  const url = new URL(request.url);
  const id = safeInt(url.searchParams.get('id'));
  if (!id) return jsonResponse({ error: 'Missing valid id parameter' }, 400);

  try {
    await env.DB.prepare(`DELETE FROM content_metrics_daily WHERE content_id = ?1`).bind(id).run();
    await env.DB.prepare(`DELETE FROM content_items WHERE id = ?1`).bind(id).run();
    return jsonResponse({ ok: true, deletedId: id });
  } catch (err) {
    return jsonResponse({ error: err?.message || String(err) }, 500);
  }
}
