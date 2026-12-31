// Automated multi-channel public metrics sync script for easy-stock.org
// Fetches live views/likes/favorites/comments for all auto-sync items (Bilibili, Juejin, CSDN, Tencent Cloud)
// and writes today's Beijing-date snapshot to /api/content-metrics.
// Zero third-party dependencies (Node.js 22+).
import { getBeijingDate } from '../lib/analytics-edge.js';
import { fetchPublicContentMetrics } from '../lib/content-fetchers.js';

const SITE_URL = (process.env.SITE_URL || 'https://easy-stock.org').replace(/\/$/, '');
const STATS_TOKEN = (process.env.STATS_TOKEN || '').trim();
const DRY_RUN = process.argv.includes('--dry-run');
const FORCE_SEED = process.argv.includes('--seed');

async function apiFetch(path, options = {}) {
  const res = await fetch(`${SITE_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${STATS_TOKEN}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`API ${path} HTTP ${res.status}: ${text.slice(0, 240)}`);
  }
  if (!res.ok) {
    throw new Error(`API ${path} failed (HTTP ${res.status}): ${json.error || text.slice(0, 240)}`);
  }
  return json;
}

async function main() {
  if (!STATS_TOKEN) {
    console.log('Skipping content metrics sync: STATS_TOKEN is not configured.');
    return;
  }

  let data = await apiFetch('/api/content-metrics?days=7');
  if (data.needsMigration) {
    console.error('D1 content tables are missing. Run Bootstrap Analytics D1 workflow first.');
    process.exit(1);
  }

  if (FORCE_SEED || (data.items || []).length === 0) {
    console.log('Seeding default published articles & videos into D1 content_items...');
    if (!DRY_RUN) {
      const seedRes = await apiFetch('/api/content-metrics', {
        method: 'POST',
        body: JSON.stringify({ action: 'seed_defaults', syncNow: false }),
      });
      console.log(`Seeded ${seedRes.inserted || 0} new content items.`);
      data = await apiFetch('/api/content-metrics?days=7');
    }
  }

  const autoItems = (data.items || []).filter(item => item.autoSync);
  if (autoItems.length === 0) {
    console.log('No auto-sync content items found.');
    return;
  }

  const today = getBeijingDate(0, Date.now());
  const entries = [];
  let okCount = 0;
  let failCount = 0;

  for (const item of autoItems) {
    const res = await fetchPublicContentMetrics(item);
    if (res.ok && res.metrics) {
      okCount += 1;
      const m = res.metrics;
      console.log(
        `[OK] ${item.platform.padEnd(8)} | views=${String(m.views).padStart(5)} likes=${m.likes} fav=${m.favorites} comm=${m.comments} | ${item.title.slice(0, 44)}`
      );
      entries.push({
        contentId: item.id,
        day: today,
        source: 'actions_sync',
        metrics: m,
      });
    } else {
      // Fallback: ask Cloudflare Pages Edge to fetch if GitHub Actions datacenter IP was rejected (e.g. Bilibili HTTP 412)
      let edgeOk = false;
      if (!DRY_RUN) {
        try {
          const edgeRes = await apiFetch('/api/content-metrics', {
            method: 'POST',
            body: JSON.stringify({ action: 'sync_public', contentId: item.id }),
          });
          const itemResult = (edgeRes.results || [])[0];
          if (itemResult?.ok) {
            edgeOk = true;
            okCount += 1;
            console.log(
              `[OK-EDGE] ${item.platform.padEnd(8)} | views=${String(itemResult.views).padStart(5)} likes=${itemResult.likes} | ${item.title.slice(0, 44)}`
            );
          } else {
            console.warn(
              `[WARN] ${item.platform} (${item.url}) -> runner: ${res.error || 'failed'}; edge: ${itemResult?.error || 'failed'}`
            );
          }
        } catch (edgeErr) {
          console.warn(
            `[WARN] ${item.platform} (${item.url}) -> runner: ${res.error || 'failed'}; edge: ${edgeErr.message}`
          );
        }
      } else {
        console.warn(`[WARN] ${item.platform} (${item.url}) -> ${res.error || 'failed'}`);
      }
      if (!edgeOk) failCount += 1;
    }
  }

  console.log(`Fetched ${okCount}/${autoItems.length} public content items (${failCount} failed) for ${today}.`);

  if (entries.length === 0 || DRY_RUN) {
    if (DRY_RUN) console.log('Dry-run mode: skipped writing snapshots to D1.');
    return;
  }

  const writeRes = await apiFetch('/api/content-metrics', {
    method: 'POST',
    body: JSON.stringify({
      action: 'record_metrics',
      source: 'actions_sync',
      entries,
    }),
  });
  console.log(`Saved ${writeRes.updated || 0} snapshots to D1 (${(writeRes.errors || []).length} errors).`);
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});
