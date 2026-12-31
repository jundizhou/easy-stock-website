// Protected analytics aggregation endpoint: GET /api/stats?days=14
import { buildDateRange, getBeijingDate, timingSafeEqual } from '../../lib/analytics-edge.js';

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex, nofollow',
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

async function fetchGithubMetrics(env, today, yesterday) {
  const result = {
    available: false,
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
      const nowSec = Math.floor(Date.now() / 1000);
      await env.DB.prepare(
        `INSERT INTO daily_github_snapshots (day, stars, forks, release_downloads, latest_tag, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(day) DO UPDATE SET
           stars = excluded.stars,
           forks = excluded.forks,
           release_downloads = excluded.release_downloads,
           latest_tag = excluded.latest_tag,
           updated_at = excluded.updated_at`
      )
        .bind(today, result.stars, result.forks, result.releaseDownloads, result.latestTag, nowSec)
        .run()
        .catch(() => {});

      const prev = await env.DB.prepare(
        `SELECT stars, release_downloads FROM daily_github_snapshots WHERE day <= ?1 ORDER BY day DESC LIMIT 1`
      )
        .bind(yesterday)
        .first()
        .catch(() => null);

      if (prev) {
        result.starsDelta = result.stars - Number(prev.stars || 0);
        result.downloadsDelta = result.releaseDownloads - Number(prev.release_downloads || 0);
      }
    }
  } catch {
    // Graceful fallback if GitHub API is rate-limited
  }

  return result;
}

export async function onRequestGet(context) {
  const { request, env } = context;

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

  const url = new URL(request.url);
  const daysParam = Number(url.searchParams.get('days') || 14);
  const days = Math.max(1, Math.min(90, Number.isFinite(daysParam) ? Math.floor(daysParam) : 14));
  const includeGithub = url.searchParams.get('github') !== '0';
  const scope = url.searchParams.get('scope') === 'yesterday' ? 'yesterday' : 'range';

  const nowMs = Date.now();
  const today = getBeijingDate(0, nowMs);
  const yesterday = getBeijingDate(-1, nowMs);
  const dayBefore = getBeijingDate(-2, nowMs);
  const dateList = buildDateRange(days, nowMs);
  const startDay = dateList[0];
  const breakdownStart = scope === 'yesterday' ? yesterday : startDay;
  const breakdownEnd = scope === 'yesterday' ? yesterday : today;

  try {
    const [
      dailyRowsRes,
      rangeSummaryRow,
      dayCompareRes,
      topPagesRes,
      blogCompletionsRes,
      downloadsRes,
      videoChaptersRes,
      outboundRes,
      channelsRes,
      referrersRes,
      campaignsRes,
      countriesRes,
      cnRegionsRes,
      devicesRes,
      recentRes,
      githubData,
    ] = await Promise.all([
      env.DB.prepare(
        `SELECT
          day,
          SUM(CASE WHEN event_type = 'pageview' THEN 1 ELSE 0 END) AS pv,
          COUNT(DISTINCT CASE WHEN event_type = 'pageview' THEN visitor_hash END) AS uv,
          SUM(CASE WHEN event_type = 'download_click' THEN 1 ELSE 0 END) AS downloads,
          SUM(CASE WHEN event_type = 'video_play' THEN 1 ELSE 0 END) AS video_plays,
          SUM(CASE WHEN event_type = 'blog_read_complete' THEN 1 ELSE 0 END) AS blog_reads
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
          SUM(CASE WHEN event_type = 'video_play' THEN 1 ELSE 0 END) AS video_plays,
          SUM(CASE WHEN event_type = 'blog_read_complete' THEN 1 ELSE 0 END) AS blog_reads,
          SUM(CASE WHEN event_type = 'outbound_click' THEN 1 ELSE 0 END) AS outbound_clicks
        FROM events
        WHERE day >= ?1 AND day <= ?2`
      )
        .bind(startDay, today)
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
        `SELECT path, COUNT(*) AS pv, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview'
        GROUP BY path
        ORDER BY pv DESC
        LIMIT 25`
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
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'outbound_click'
        GROUP BY target
        ORDER BY clicks DESC
        LIMIT 12`
      )
        .bind(breakdownStart, breakdownEnd)
        .all(),

      env.DB.prepare(
        `SELECT channel, COUNT(*) AS pv, COUNT(DISTINCT visitor_hash) AS uv
        FROM events
        WHERE day >= ?1 AND day <= ?2 AND event_type = 'pageview'
        GROUP BY channel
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
        `SELECT ts, day, event_type, path, target, channel, country, region, device
        FROM events
        ORDER BY id DESC
        LIMIT 30`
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

    const completionMap = new Map(
      (blogCompletionsRes.results || []).map(r => [
        r.path,
        { completions: Number(r.completions || 0), completionUv: Number(r.completion_uv || 0) },
      ])
    );

    const topPages = (topPagesRes.results || []).map(r => {
      const pv = Number(r.pv || 0);
      const uv = Number(r.uv || 0);
      const comp = completionMap.get(r.path);
      const completionUv = comp?.completionUv || 0;
      return {
        path: r.path,
        pv,
        uv,
        completions: comp?.completions || 0,
        completionRate: uv > 0 && completionUv > 0 ? Math.min(100, Number(((completionUv / uv) * 100).toFixed(1))) : 0,
      };
    });

    const topBlogs = topPages.filter(
      p => p.path.startsWith('/blog/') && p.path !== '/blog/' && !p.path.startsWith('/blog/series/')
    );

    const rSum = rangeSummaryRow || {};
    const sumUv = Number(rSum.uv || 0);
    const sumDlUv = Number(rSum.download_uv || 0);

    return jsonResponse({
      generatedAt: new Date(nowMs).toISOString(),
      timezone: 'Asia/Shanghai',
      days,
      scope,
      today: normalizeDay(today),
      yesterday: normalizeDay(yesterday),
      dayBefore: normalizeDay(dayBefore),
      summary: {
        pv: Number(rSum.pv || 0),
        uv: sumUv,
        downloads: Number(rSum.downloads || 0),
        downloadUv: sumDlUv,
        downloadRate: sumUv > 0 ? Number(((sumDlUv / sumUv) * 100).toFixed(1)) : 0,
        videoPlays: Number(rSum.video_plays || 0),
        blogReads: Number(rSum.blog_reads || 0),
        outboundClicks: Number(rSum.outbound_clicks || 0),
      },
      dailySeries,
      topPages,
      topBlogs,
      downloads: (downloadsRes.results || []).map(r => ({
        target: r.target || 'unknown',
        clicks: Number(r.clicks || 0),
        uv: Number(r.uv || 0),
      })),
      videoChapters: (videoChaptersRes.results || []).map(r => ({
        target: r.target || '',
        clicks: Number(r.clicks || 0),
      })),
      outbound: (outboundRes.results || []).map(r => ({
        target: r.target || '',
        clicks: Number(r.clicks || 0),
        uv: Number(r.uv || 0),
      })),
      channels: (channelsRes.results || []).map(r => ({
        channel: r.channel || 'direct',
        pv: Number(r.pv || 0),
        uv: Number(r.uv || 0),
      })),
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
      recentEvents: recentRes.results || [],
      github: githubData,
    });
  } catch (err) {
    return jsonResponse({ error: `Analytics query failed: ${err.message}` }, 500);
  }
}
