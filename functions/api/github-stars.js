// Public edge-cached GitHub star count endpoint: GET /api/github-stars
// Reads from D1 daily_github_snapshots first (fast, zero rate-limit in China & globally),
// falls back to GitHub API if snapshot is missing.

const FALLBACK_STARS = 2217;

function formatCompact(n) {
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

export async function onRequestGet(context) {
  const { env } = context;
  let stars = 0;
  let forks = 0;
  let source = 'fallback';

  // 1. Read latest D1 snapshot (updated daily by GitHub Actions + live stats)
  if (env?.DB) {
    try {
      const row = await env.DB.prepare(
        `SELECT stars, forks FROM daily_github_snapshots ORDER BY day DESC LIMIT 1`
      ).first();
      if (row && Number(row.stars) > 0) {
        stars = Number(row.stars);
        forks = Number(row.forks || 0);
        source = 'd1';
      }
    } catch {
      // ignore and fall back
    }
  }

  // 2. Fallback to GitHub API if D1 has no snapshot yet
  if (!stars) {
    try {
      const headers = {
        'user-agent': 'easy-stock-website-stars',
        accept: 'application/vnd.github+json',
      };
      if (env?.GITHUB_TOKEN) headers.authorization = `Bearer ${env.GITHUB_TOKEN}`;
      const res = await fetch('https://api.github.com/repos/jundizhou/easy-stock', { headers });
      if (res.ok) {
        const repo = await res.json();
        stars = Number(repo.stargazers_count || 0);
        forks = Number(repo.forks_count || 0);
        source = 'github';
      }
    } catch {
      // ignore
    }
  }

  if (!stars) stars = FALLBACK_STARS;

  return new Response(
    JSON.stringify({
      stars,
      forks,
      formatted: formatCompact(stars),
      source,
    }),
    {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'public, max-age=600, s-maxage=1800',
      },
    }
  );
}
