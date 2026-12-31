// Protected analytics aggregation endpoint: GET /api/stats?days=14 & POST /api/stats (GitHub snapshot sync)
import { buildDateRange, getBeijingDate, timingSafeEqual } from '../../lib/analytics-edge.js';

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex, nofollow',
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

async function saveGithubSnapshot(db, day, payload) {
  const nowSec = Math.floor(Date.now() / 1000);
  const releasesJson = JSON.stringify((payload.releases || []).slice(0, 12));
  await db
    .prepare(
      `INSERT INTO daily_github_snapshots (day, stars, forks, release_downloads, latest_tag, releases_json, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
       ON CONFLICT(day) DO UPDATE SET
         stars = excluded.stars,
         forks = excluded.forks,
         release_downloads = excluded.release_downloads,
         latest_tag = excluded.latest_tag,
         releases_json = excluded.releases_json,
         updated_at = excluded.updated_at`
    )
    .bind(
      day,
      Number(payload.stars || 0),
      Number(payload.forks || 0),
      Number(payload.releaseDownloads || 0),
      String(payload.latestTag || ''),
      releasesJson,
      nowSec
    )
    .run()
    .catch(() => {});
}

async function fetchGithubMetrics(env, today, yesterday) {
  const result = {
    available: false,
    source: 'live',
    snapshotDay: today,
    stars: 0,
    forks: 0,
    releaseDownloads: 0,
    latestTag: '',
    starsDelta: null,
    downloadsDelta: null,
    releases: [],
  };

  try {
    const ghHeaders = {
      'user-agent': 'easy-stock-website-stats',
      accept: 'application/vnd.github+json',
    };
    if (env.GITHUB_TOKEN) {
      ghHeaders.authorization = `Bearer ${env.GITHUB_TOKEN}`;
    }

    const [repoRes, relRes] = await Promise.all([
      fetch('https://api.github.com/repos/jundizhou/easy-stock', { headers: ghHeaders }),
      fetch('https://api.github.com/repos/jundizhou/easy-stock/releases?per_page=10', { headers: ghHeaders }),
    ]);

    if (repoRes.ok) {
      const repo = await repoRes.json();
      result.stars = Number(repo.stargazers_count || 0);
      result.forks = Number(repo.forks_count || 0);
      result.available = true;
    }

    if (relRes.ok) {
      const releases = await relRes.json();
      if (Array.isArray(releases) && releases.length > 0) {
        result.latestTag = String(releases[0].tag_name || '');
        let total = 0;
        for (const rel of releases) {
          let relTotal = 0;
          for (const asset of rel.assets || []) {
            if (/\.(dmg|exe)$/i.test(asset.name || '')) {
              relTotal += Number(asset.download_count || 0);
            }
          }
          total += relTotal;
          result.releases.push({
            tag: String(rel.tag_name || ''),
            downloads: relTotal,
          });
        }
        result.releaseDownloads = total;
      }
    }

    if (result.available && env.DB) {
      await saveGithubSnapshot(env.DB, today, result);
    }
  } catch {
    // Fall back to latest stored D1 snapshot below
  }

  // Fallback to D1 snapshot if GitHub API was rate-limited on Cloudflare Edge
  if (!result.available && env.DB) {
    try {
      const latest = await env.DB.prepare(
        `SELECT day, stars, forks, release_downloads, latest_tag, releases_json
         FROM daily_github_snapshots
         ORDER BY day DESC
         LIMIT 1`
      ).first();
      if (latest) {
        result.available = true;
        result.source = 'snapshot';
        result.snapshotDay = String(latest.day || today);
        result.stars = Number(latest.stars || 0);
        result.forks = Number(latest.forks || 0);
        result.releaseDownloads = Number(latest.release_downloads || 0);
        result.latestTag = String(latest.latest_tag || '');
        try {
          const parsed = JSON.parse(latest.releases_json || '[]');
          if (Array.isArray(parsed)) result.releases = parsed;
        } catch {
          result.releases = [];
        }
      }
    } catch {
      // ignore
    }
  }

  if (result.available && env.DB) {
    const compareBefore = result.snapshotDay === today ? yesterday : result.snapshotDay;
    const prev = await env.DB.prepare(
      `SELECT stars, release_downloads FROM daily_github_snapshots WHERE day < ?1 ORDER BY day DESC LIMIT 1`
    )
      .bind(result.snapshotDay === today ? today : compareBefore)
      .first()
      .catch(() => null);

    if (prev) {
      result.starsDelta = result.stars - Number(prev.stars || 0);
      result.downloadsDelta = result.releaseDownloads - Number(prev.release_downloads || 0);
    }
  }

  return result;
}

// Authenticated snapshot sync endpoint (used by GitHub Actions daily workflow to keep D1 GitHub metrics fresh)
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

  const gh = body?.github;
  if (!gh || typeof gh.stars !== 'number') {
    return jsonResponse({ error: 'Missing github snapshot payload' }, 400);
  }

  const today = getBeijingDate(0, Date.now());
  await saveGithubSnapshot(env.DB, today, gh);
  return jsonResponse({ ok: true, day: today });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const authErr = verifyAuth(request, env);
  if (authErr) return authErr;

  const url = new URL(request.url);
  const daysParam = Number(url.searchParams.get('days') || 14);
  const days = Math.max(1, Math.min(90, Number.isFinite(daysParam) ? Math.floor(daysParam) : 14));
  const includeGithub = url.searchParams.get('github') !== '0';
  const scope = url.searchParams.get('scope') === 'yesterday' ? 'yesterday' : 'range';

  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  const today = getBeijingDate(0, nowMs);
  const yesterday = getBeijingDate(-1, nowMs);
  const dayBefore = getBeijingDate(-2, nowMs);
  const dateList = buildDateRange(days, nowMs);
  const startDay = dateList[0];
  const prevStart = getBeijingDate(-(days * 2 - 1), nowMs);
  const prevEnd = getBeijingDate(-days, nowMs);
  const breakdownStart = scope === 'yesterday' ? yesterday : startDay;
  const breakdownEnd = scope === 'yesterday' ? yesterday : today;

  const INTERACTIVE_TYPES = `'download_click','video_play','video_chapter','blog_read_complete','ws_tab','faq_open','lightbox_open','blog_filter','outbound_click','game_start','game_tool_use','game_finish','game_poster_save'`;

  try {
    const [
      realtimeRow,
      dailyRowsRes,
      rangeSummaryRow,
      prevSummaryRow,
      dayCompareRes,
      qualityRow,
      hourlyRes,
      topPagesRes,
      pageEngageRes,
      pageDownloadsRes,
      blogCompletionsRes,
      landingPagesRes,
      exitPagesRes,
      downloadsRes,
      videoChaptersRes,
      wsTabsRes,
      faqOpensRes,
      lightboxRes,
      blogFiltersRes,
      outboundRes,
      channelsQualityRes,
      referrersRes,
      campaignsRes,
      countriesRes,
      cnRegionsRes,
      devicesRes,
      osRes,
      browsersRes,
      langsRes,
      gameSummaryRow,
      recentRes,
      githubData,
    ] = await Promise.all([
      env.DB.prepare(
        `SELECT
          COUNT(DISTINCT CASE WHEN ts >= ?1 THEN visitor_hash END) AS active_5m,
          COUNT(DISTINCT CASE WHEN ts >= ?2 THEN visitor_hash END) AS active_30m
        FROM events
        WHERE ts >= ?2`
      )
        .bind(nowSec - 300, nowSec - 1800)
        .first(),

      env.DB.prepare(
        `SELECT
          day,
          SUM(CASE WHEN event_type = 'pageview' THEN 1 ELSE 0 END) AS pv,
          COUNT(DISTINCT CASE WHEN event_type = 'pageview' THEN visitor_hash END) AS uv,
          SUM(CASE WHEN event_type = 'download_click' THEN 1 ELSE 0 END) AS downloads,
          SUM(CASE WHEN event_type = 'video_play' THEN 1 ELSE 0 END) AS video_plays,
          SUM(CASE WHEN event_type = 'blog_read_complete' THEN 1 ELSE 0 END) AS blog_reads,
          SUM(CASE WHEN event_type IN ('ws_tab','faq_open','lightbox_open','blog_filter') THEN 1 ELSE 0 END) AS interactions
        FROM events
        WHERE day >= ?1 AND day <= ?2
        GROUP BY day
        ORDER BY day ASC`
      )
        .bind(startDay, today)
        .all(),

      env.DB.prepare(
        `SELECT
          SUM(CASE WHEN event_type = 'pageview' THEN 1 ELSE 0 END) AS pv,
          COUNT(DISTINCT CASE WHEN event_type = 'pageview' THEN visitor_hash END) AS uv,
          SUM(CASE WHEN event_type = 'download_click' THEN 1 ELSE 0 END) AS downloads,
          COUNT(DISTINCT CASE WHEN event_type = 'download_click' THEN visitor_hash END) AS download_uv,
          SUM(CASE WHEN event_type = 'download_view' THEN 1 ELSE 0 END) AS download_views,
          SUM(CASE WHEN event_type = 'video_play' THEN 1 ELSE 0 END) AS video_plays,
          SUM(CASE WHEN event_type = 'blog_read_complete' THEN 1 ELSE 0 END) AS blog_reads,
          SUM(CASE WHEN event_type = 'outbound_click' THEN 1 ELSE 0 END) AS outbound_clicks,
          SUM(CASE WHEN event_type IN ('ws_tab','faq_open','lightbox_open','blog_filter') THEN 1 ELSE 0 END) AS interactions
        FROM events
        WHERE day >= ?1 AND day <= ?2`
      )
        .bind(startDay, today)
        .first(),

      env.DB.prepare(
        `SELECT
          SUM(CASE WHEN event_type = 'pageview' THEN 1 ELSE 0 END) AS pv,
          COUNT(DISTINCT CASE WHEN event_type = 'pageview' THEN visitor_hash END) AS uv,
          SUM(CASE WHEN event_type = 'download_click' THEN 1 ELSE 0 END) AS downloads,
          COUNT(DISTINCT CASE WHEN event_type = 'download_click' THEN visitor_hash END) AS download_uv
        FROM events
        WHERE day >= ?1 AND day <= ?2`
      )
        .bind(prevStart, prevEnd)
        .first(),

      env.DB.prepare(
        `SELECT
          day,
          SUM(CASE WHEN event_type = 'pageview' THEN 1 ELSE 0 END) AS pv,
          COUNT(DISTINCT CASE WHEN event_type = 'pageview' THEN visitor_hash END) AS uv,
          SUM(CASE WHEN event_type = 'download_click' THEN 1 ELSE 0 END) AS downloads,
          COUNT(DISTINCT CASE WHEN event_type = 'download_click' THEN visitor_hash END) AS download_uv,
          SUM(CASE WHEN event_type = 'video_play' THEN 1 ELSE 0 END) AS video_plays,
          SUM(CASE WHEN event_type = 'blog_read_complete' THEN 1 ELSE 0 END) AS blog_reads
        FROM events
        WHERE day IN (?1, ?2, ?3)
        GROUP BY day`
      )
        .bind(today, yesterday, dayBefore)
        .all(),

      env.DB.prepare(
        `WITH v AS (
          SELECT
            day,
            visitor_hash,
            SUM(CASE WHEN event_type = 'pageview' THEN 1 ELSE 0 END) AS pvs,
            SUM(CASE WHEN event_type = 'page_engage' THEN duration_sec ELSE 0 END) AS total_dur,
            MAX(CASE WHEN event_type = 'page_engage' THEN scroll_pct ELSE 0 END) AS max_scroll,
            SUM(CASE WHEN event_type IN (${INTERACTIVE_TYPES}) THEN 1 ELSE 0 END) AS acts,
            SUM(CASE WHEN event_type IN ('download_view','video_play','blog_read_complete','download_click') OR (event_type = 'pageview' AND path = '/blog/first-time-setup/') THEN 1 ELSE 0 END) AS high_intent,
            SUM(CASE WHEN event_type = 'download_click' THEN 1 ELSE 0 END) AS dl_clicks
          FROM events
          WHERE day >= ?1 AND day <= ?2
          GROUP BY day, visitor_hash
          HAVING pvs > 0
        )
        SELECT
          COUNT(*) AS sessions,
          SUM(pvs) AS total_pvs,
          SUM(CASE WHEN pvs = 1 AND acts = 0 AND total_dur < 10 THEN 1 ELSE 0 END) AS bounces,
          SUM(CASE WHEN pvs >= 2 OR acts > 0 OR total_dur >= 15 THEN 1 ELSE 0 END) AS engaged,
          SUM(CASE WHEN high_intent > 0 THEN 1 ELSE 0 END) AS high_intent_uv,
          SUM(CASE WHEN dl_clicks > 0 THEN 1 ELSE 0 END) AS download_uv,
          ROUND(AVG(CASE WHEN total_dur > 0 THEN total_dur END), 1) AS avg_session_dur,
          ROUND(AVG(CASE WHEN max_scroll > 0 THEN max_scroll END), 0) AS avg_scroll_pct
        FROM v`
      )
        .bind(breakdownStart, breakdownEnd)
        .first(),

      env.DB.prepare(
        `SELECT
          CASE WHEN hour >= 0 THEN hour ELSE CAST(strftime('%H', ts + 28800, 'unixepoch') AS INTEGER) END AS h,
          COUNT(*) AS pv,
          COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview'
        GROUP BY h
        ORDER BY h ASC`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT path, COUNT(*) AS pv, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview'
        GROUP BY path
        ORDER BY pv DESC
        LIMIT 30`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT
          path,
          COUNT(*) AS samples,
          ROUND(AVG(duration_sec), 1) AS avg_dur,
          ROUND(AVG(CASE WHEN scroll_pct > 0 THEN scroll_pct END), 0) AS avg_scroll
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'page_engage' AND duration_sec > 0
        GROUP BY path`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT path, COUNT(*) AS dl_clicks, COUNT(DISTINCT visitor_hash) AS dl_uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'download_click'
        GROUP BY path`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT path, COUNT(*) AS completions, COUNT(DISTINCT visitor_hash) AS completion_uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'blog_read_complete'
        GROUP BY path`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT e.path, COUNT(*) AS entries
        FROM events e
        INNER JOIN (
          SELECT day, visitor_hash, MIN(id) AS first_id
          FROM events
          WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview'
          GROUP BY day, visitor_hash
        ) f ON e.id = f.first_id
        GROUP BY e.path
        ORDER BY entries DESC
        LIMIT 10`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT e.path, COUNT(*) AS exits
        FROM events e
        INNER JOIN (
          SELECT day, visitor_hash, MAX(id) AS last_id
          FROM events
          WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview'
          GROUP BY day, visitor_hash
        ) l ON e.id = l.last_id
        GROUP BY e.path
        ORDER BY exits DESC
        LIMIT 10`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT target, COUNT(*) AS clicks, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'download_click'
        GROUP BY target
        ORDER BY clicks DESC`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT target, COUNT(*) AS clicks
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'video_chapter'
        GROUP BY target
        ORDER BY clicks DESC
        LIMIT 10`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT target, COUNT(*) AS clicks, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'ws_tab'
        GROUP BY target
        ORDER BY clicks DESC
        LIMIT 15`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT target, COUNT(*) AS clicks, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'faq_open'
        GROUP BY target
        ORDER BY clicks DESC
        LIMIT 12`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT target, COUNT(*) AS clicks, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'lightbox_open'
        GROUP BY target
        ORDER BY clicks DESC
        LIMIT 10`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT target, COUNT(*) AS clicks
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'blog_filter'
        GROUP BY target
        ORDER BY clicks DESC
        LIMIT 10`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT target, COUNT(*) AS clicks, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'outbound_click'
        GROUP BY target
        ORDER BY clicks DESC
        LIMIT 12`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `WITH first_ch AS (
          SELECT e.day, e.visitor_hash, e.channel
          FROM events e
          INNER JOIN (
            SELECT day, visitor_hash, MIN(id) AS first_id
            FROM events
            WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview'
            GROUP BY day, visitor_hash
          ) f ON e.id = f.first_id
        ),
        v AS (
          SELECT
            day,
            visitor_hash,
            SUM(CASE WHEN event_type = 'pageview' THEN 1 ELSE 0 END) AS pvs,
            SUM(CASE WHEN event_type = 'page_engage' THEN duration_sec ELSE 0 END) AS total_dur,
            SUM(CASE WHEN event_type = 'download_click' THEN 1 ELSE 0 END) AS dls,
            SUM(CASE WHEN event_type IN (${INTERACTIVE_TYPES}) THEN 1 ELSE 0 END) AS acts
          FROM events
          WHERE day >= ?1 AND day <= ?2
          GROUP BY day, visitor_hash
          HAVING pvs > 0
        )
        SELECT
          fc.channel AS channel,
          COUNT(*) AS uv,
          SUM(v.pvs) AS pv,
          SUM(CASE WHEN v.dls > 0 THEN 1 ELSE 0 END) AS dl_uv,
          SUM(v.dls) AS dl_clicks,
          SUM(CASE WHEN v.pvs = 1 AND v.acts = 0 AND v.total_dur < 10 THEN 1 ELSE 0 END) AS bounces,
          ROUND(AVG(CASE WHEN v.total_dur > 0 THEN v.total_dur END), 1) AS avg_dur
        FROM v
        INNER JOIN first_ch fc ON fc.day = v.day AND fc.visitor_hash = v.visitor_hash
        GROUP BY fc.channel
        ORDER BY uv DESC`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT referrer_host, COUNT(*) AS pv, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview' AND referrer_host != ''
          AND referrer_host != 'easy-stock.org'
        GROUP BY referrer_host
        ORDER BY uv DESC
        LIMIT 15`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT utm_source, utm_campaign, COUNT(*) AS pv, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview' AND utm_source != ''
        GROUP BY utm_source, utm_campaign
        ORDER BY uv DESC
        LIMIT 12`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT country, COUNT(*) AS pv, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview' AND country != ''
        GROUP BY country
        ORDER BY uv DESC
        LIMIT 12`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT region, COUNT(*) AS pv, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview' AND country = 'CN' AND region != ''
        GROUP BY region
        ORDER BY uv DESC
        LIMIT 12`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT device, COUNT(*) AS pv, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview'
        GROUP BY device
        ORDER BY uv DESC`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT COALESCE(NULLIF(os, ''), 'Unknown') AS os, COUNT(*) AS pv, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview'
        GROUP BY os
        ORDER BY uv DESC`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT COALESCE(NULLIF(browser, ''), 'Unknown') AS browser, COUNT(*) AS pv, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview'
        GROUP BY browser
        ORDER BY uv DESC`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT COALESCE(NULLIF(lang, ''), 'unknown') AS lang, COUNT(*) AS pv, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview'
        GROUP BY lang
        ORDER BY uv DESC
        LIMIT 8`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT
          COUNT(DISTINCT CASE WHEN event_type = 'pageview' AND path = '/play/' THEN visitor_hash END) AS page_uv,
          SUM(CASE WHEN event_type = 'game_start' THEN 1 ELSE 0 END) AS starts,
          COUNT(DISTINCT CASE WHEN event_type = 'game_start' THEN visitor_hash END) AS start_uv,
          SUM(CASE WHEN event_type = 'game_tool_use' THEN 1 ELSE 0 END) AS lens_uses,
          SUM(CASE WHEN event_type = 'game_finish' THEN 1 ELSE 0 END) AS finishes,
          COUNT(DISTINCT CASE WHEN event_type = 'game_finish' THEN visitor_hash END) AS finish_uv,
          SUM(CASE WHEN event_type = 'game_poster_save' THEN 1 ELSE 0 END) AS poster_saves
        FROM events
        WHERE day >= ?1 AND day <= ?2`
      )
        .bind(breakdownStart, breakdownEnd)
        .first(),

      env.DB.prepare(
        `SELECT ts, day, event_type, path, target, channel, country, region, device, os, browser, duration_sec, scroll_pct
        FROM events
        ORDER BY id DESC
        LIMIT 40`
      ).all(),

      includeGithub ? fetchGithubMetrics(env, today, yesterday) : Promise.resolve({ available: false }),
    ]);

    const dailyMap = new Map((dailyRowsRes.results || []).map(r => [r.day, r]));
    const dailySeries = dateList.map(day => {
      const r = dailyMap.get(day);
      return {
        day,
        pv: Number(r?.pv || 0),
        uv: Number(r?.uv || 0),
        downloads: Number(r?.downloads || 0),
        videoPlays: Number(r?.video_plays || 0),
        blogReads: Number(r?.blog_reads || 0),
        interactions: Number(r?.interactions || 0),
      };
    });

    const compareMap = new Map((dayCompareRes.results || []).map(r => [r.day, r]));
    const normalizeDay = dayKey => {
      const r = compareMap.get(dayKey);
      const pv = Number(r?.pv || 0);
      const uv = Number(r?.uv || 0);
      const downloads = Number(r?.downloads || 0);
      const downloadUv = Number(r?.download_uv || 0);
      return {
        day: dayKey,
        pv,
        uv,
        downloads,
        downloadUv,
        downloadRate: uv > 0 ? Number(((downloadUv / uv) * 100).toFixed(1)) : 0,
        videoPlays: Number(r?.video_plays || 0),
        blogReads: Number(r?.blog_reads || 0),
      };
    };

    const qRow = qualityRow || {};
    const sessions = Number(qRow.sessions || 0);
    const totalPvs = Number(qRow.total_pvs || 0);
    const bounces = Number(qRow.bounces || 0);
    const engaged = Number(qRow.engaged || 0);
    const highIntentUv = Number(qRow.high_intent_uv || 0);
    const funnelDownloadUv = Number(qRow.download_uv || 0);

    const quality = {
      sessions,
      pagesPerVisit: sessions > 0 ? Number((totalPvs / sessions).toFixed(2)) : 0,
      bounceRate: sessions > 0 ? Number(((bounces / sessions) * 100).toFixed(1)) : 0,
      engagedRate: sessions > 0 ? Number(((engaged / sessions) * 100).toFixed(1)) : 0,
      avgDwellSec: Number(qRow.avg_session_dur || 0),
      avgScrollPct: Number(qRow.avg_scroll_pct || 0),
    };

    const funnel = [
      { key: 'visited', label: '访问官网', uv: sessions, rate: sessions > 0 ? 100 : 0 },
      {
        key: 'engaged',
        label: '深度参与（多页 / 停留≥15s / 交互）',
        uv: engaged,
        rate: sessions > 0 ? Number(((engaged / sessions) * 100).toFixed(1)) : 0,
      },
      {
        key: 'high_intent',
        label: '高意向触达（下载区 / 视频 / 博客完读 / 配置指南）',
        uv: highIntentUv,
        rate: sessions > 0 ? Number(((highIntentUv / sessions) * 100).toFixed(1)) : 0,
      },
      {
        key: 'downloaded',
        label: '点击下载安装包',
        uv: funnelDownloadUv,
        rate: sessions > 0 ? Number(((funnelDownloadUv / sessions) * 100).toFixed(1)) : 0,
      },
    ];

    const hourMap = new Map((hourlyRes.results || []).map(r => [Number(r.h), r]));
    const hourlySeries = Array.from({ length: 24 }, (_, hour) => {
      const r = hourMap.get(hour);
      return {
        hour,
        pv: Number(r?.pv || 0),
        uv: Number(r?.uv || 0),
      };
    });

    const completionMap = new Map(
      (blogCompletionsRes.results || []).map(r => [
        r.path,
        { completions: Number(r.completions || 0), completionUv: Number(r.completion_uv || 0) },
      ])
    );
    const engageMap = new Map(
      (pageEngageRes.results || []).map(r => [
        r.path,
        {
          samples: Number(r.samples || 0),
          avgDur: Number(r.avg_dur || 0),
          avgScroll: Number(r.avg_scroll || 0),
        },
      ])
    );
    const pageDlMap = new Map(
      (pageDownloadsRes.results || []).map(r => [
        r.path,
        { dlClicks: Number(r.dl_clicks || 0), dlUv: Number(r.dl_uv || 0) },
      ])
    );

    const topPages = (topPagesRes.results || []).map(r => {
      const pv = Number(r.pv || 0);
      const uv = Number(r.uv || 0);
      const comp = completionMap.get(r.path);
      const eng = engageMap.get(r.path);
      const dl = pageDlMap.get(r.path);
      const completionUv = comp?.completionUv || 0;
      const dlUv = dl?.dlUv || 0;
      return {
        path: r.path,
        pv,
        uv,
        avgDur: eng?.avgDur || 0,
        avgScroll: eng?.avgScroll || 0,
        dlClicks: dl?.dlClicks || 0,
        dlUv,
        dlRate: uv > 0 && dlUv > 0 ? Math.min(100, Number(((dlUv / uv) * 100).toFixed(1))) : 0,
        completions: comp?.completions || 0,
        completionRate: uv > 0 && completionUv > 0 ? Math.min(100, Number(((completionUv / uv) * 100).toFixed(1))) : 0,
      };
    });

    const topBlogs = topPages.filter(
      p => p.path.startsWith('/blog/') && p.path !== '/blog/' && !p.path.startsWith('/blog/series/')
    );

    const rSum = rangeSummaryRow || {};
    const pSum = prevSummaryRow || {};
    const sumUv = Number(rSum.uv || 0);
    const sumDlUv = Number(rSum.download_uv || 0);
    const prevUv = Number(pSum.uv || 0);
    const prevDlUv = Number(pSum.download_uv || 0);

    return jsonResponse({
      generatedAt: new Date(nowMs).toISOString(),
      timezone: 'Asia/Shanghai',
      days,
      scope,
      realtime: {
        active5m: Number(realtimeRow?.active_5m || 0),
        active30m: Number(realtimeRow?.active_30m || 0),
      },
      today: normalizeDay(today),
      yesterday: normalizeDay(yesterday),
      dayBefore: normalizeDay(dayBefore),
      summary: {
        pv: Number(rSum.pv || 0),
        uv: sumUv,
        downloads: Number(rSum.downloads || 0),
        downloadUv: sumDlUv,
        downloadRate: sumUv > 0 ? Number(((sumDlUv / sumUv) * 100).toFixed(1)) : 0,
        downloadViews: Number(rSum.download_views || 0),
        videoPlays: Number(rSum.video_plays || 0),
        blogReads: Number(rSum.blog_reads || 0),
        outboundClicks: Number(rSum.outbound_clicks || 0),
        interactions: Number(rSum.interactions || 0),
      },
      prevSummary: {
        pv: Number(pSum.pv || 0),
        uv: prevUv,
        downloads: Number(pSum.downloads || 0),
        downloadUv: prevDlUv,
        downloadRate: prevUv > 0 ? Number(((prevDlUv / prevUv) * 100).toFixed(1)) : 0,
      },
      quality,
      funnel,
      dailySeries,
      hourlySeries,
      topPages,
      topBlogs,
      landingPages: (landingPagesRes.results || []).map(r => ({
        path: r.path,
        entries: Number(r.entries || 0),
      })),
      exitPages: (exitPagesRes.results || []).map(r => ({
        path: r.path,
        exits: Number(r.exits || 0),
      })),
      downloads: (downloadsRes.results || []).map(r => ({
        target: r.target || 'unknown',
        clicks: Number(r.clicks || 0),
        uv: Number(r.uv || 0),
      })),
      videoChapters: (videoChaptersRes.results || []).map(r => ({
        target: r.target || '',
        clicks: Number(r.clicks || 0),
      })),
      wsTabs: (wsTabsRes.results || []).map(r => ({
        target: r.target || '',
        clicks: Number(r.clicks || 0),
        uv: Number(r.uv || 0),
      })),
      faqOpens: (faqOpensRes.results || []).map(r => ({
        target: r.target || '',
        clicks: Number(r.clicks || 0),
        uv: Number(r.uv || 0),
      })),
      lightboxOpens: (lightboxRes.results || []).map(r => ({
        target: r.target || '',
        clicks: Number(r.clicks || 0),
        uv: Number(r.uv || 0),
      })),
      blogFilters: (blogFiltersRes.results || []).map(r => ({
        target: r.target || '',
        clicks: Number(r.clicks || 0),
      })),
      outbound: (outboundRes.results || []).map(r => ({
        target: r.target || '',
        clicks: Number(r.clicks || 0),
        uv: Number(r.uv || 0),
      })),
      channels: (channelsQualityRes.results || []).map(r => {
        const uv = Number(r.uv || 0);
        const dlUv = Number(r.dl_uv || 0);
        const bounces = Number(r.bounces || 0);
        return {
          channel: r.channel || 'direct',
          pv: Number(r.pv || 0),
          uv,
          dlClicks: Number(r.dl_clicks || 0),
          dlUv,
          dlRate: uv > 0 ? Number(((dlUv / uv) * 100).toFixed(1)) : 0,
          bounceRate: uv > 0 ? Number(((bounces / uv) * 100).toFixed(1)) : 0,
          avgDur: Number(r.avg_dur || 0),
        };
      }),
      referrers: (referrersRes.results || []).map(r => ({
        host: r.referrer_host,
        pv: Number(r.pv || 0),
        uv: Number(r.uv || 0),
      })),
      campaigns: (campaignsRes.results || []).map(r => ({
        source: r.utm_source,
        campaign: r.utm_campaign || '',
        pv: Number(r.pv || 0),
        uv: Number(r.uv || 0),
      })),
      countries: (countriesRes.results || []).map(r => ({
        country: r.country,
        pv: Number(r.pv || 0),
        uv: Number(r.uv || 0),
      })),
      cnRegions: (cnRegionsRes.results || []).map(r => ({
        region: r.region,
        pv: Number(r.pv || 0),
        uv: Number(r.uv || 0),
      })),
      devices: (devicesRes.results || []).map(r => ({
        device: r.device,
        pv: Number(r.pv || 0),
        uv: Number(r.uv || 0),
      })),
      oses: (osRes.results || []).map(r => ({
        os: r.os,
        pv: Number(r.pv || 0),
        uv: Number(r.uv || 0),
      })),
      browsers: (browsersRes.results || []).map(r => ({
        browser: r.browser,
        pv: Number(r.pv || 0),
        uv: Number(r.uv || 0),
      })),
      langs: (langsRes.results || []).map(r => ({
        lang: r.lang,
        pv: Number(r.pv || 0),
        uv: Number(r.uv || 0),
      })),
      game: (() => {
        const g = gameSummaryRow || {};
        const starts = Number(g.starts || 0);
        const finishes = Number(g.finishes || 0);
        return {
          pageUv: Number(g.page_uv || 0),
          starts,
          startUv: Number(g.start_uv || 0),
          lensUses: Number(g.lens_uses || 0),
          finishes,
          finishUv: Number(g.finish_uv || 0),
          finishRate: starts > 0 ? Math.min(100, Number(((finishes / starts) * 100).toFixed(1))) : 0,
          posterSaves: Number(g.poster_saves || 0),
        };
      })(),
      recentEvents: recentRes.results || [],
      github: githubData,
    });
  } catch (err) {
    return jsonResponse({ error: `Analytics query failed: ${err.message}` }, 500);
  }
}
