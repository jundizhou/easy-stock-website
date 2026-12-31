// Idempotent Cloudflare D1 + Pages binding bootstrapper for easy-stock.org analytics.
// Uses official Cloudflare REST API v4 with zero third-party dependencies.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ACCOUNT_ID = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
const API_TOKEN = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
const STATS_TOKEN = (process.env.STATS_TOKEN || '').trim();
const PROJECT_NAME = (process.env.CF_PAGES_PROJECT || 'easy-stock-website').trim();
const DB_NAME = (process.env.CF_D1_NAME || 'easy-stock-analytics').trim();

if (!ACCOUNT_ID || !API_TOKEN || !STATS_TOKEN) {
  console.error('Missing required env vars: CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, STATS_TOKEN');
  process.exit(1);
}

const API_BASE = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}`;

async function cfFetch(endpoint, options = {}) {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${API_TOKEN}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Cloudflare API ${endpoint} HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  if (!res.ok || json.success === false) {
    const errDetail = (json.errors || []).map(e => `[${e.code}] ${e.message}`).join('; ') || text.slice(0, 300);
    throw new Error(`Cloudflare API ${endpoint} failed (HTTP ${res.status}): ${errDetail}`);
  }
  return json.result;
}

async function ensureD1Database() {
  const existing = await cfFetch(`/d1/database?name=${encodeURIComponent(DB_NAME)}`);
  const match = (existing || []).find(db => db.name === DB_NAME);
  if (match) {
    console.log(`Found existing D1 database "${DB_NAME}" (uuid: ${match.uuid})`);
    return match.uuid;
  }
  const created = await cfFetch('/d1/database', {
    method: 'POST',
    body: JSON.stringify({ name: DB_NAME }),
  });
  console.log(`Created D1 database "${DB_NAME}" (uuid: ${created.uuid})`);
  return created.uuid;
}

async function applySchema(dbId) {
  const rawSql = await readFile(path.join(root, 'db/analytics.sql'), 'utf8');
  const cleaned = rawSql
    .split(/\r?\n/)
    .filter(line => !line.trim().startsWith('--'))
    .join('\n');
  const statements = cleaned
    .split(';')
    .map(s => s.trim())
    .filter(Boolean);

  for (let i = 0; i < statements.length; i += 1) {
    await cfFetch(`/d1/database/${dbId}/query`, {
      method: 'POST',
      body: JSON.stringify({ sql: `${statements[i]};` }),
    });
  }
  console.log(`Applied ${statements.length} SQL schema statements to "${DB_NAME}".`);

  // Idempotent column migrations for existing D1 databases
  const columnMigrations = [
    { table: 'events', col: 'duration_sec', def: 'INTEGER NOT NULL DEFAULT 0' },
    { table: 'events', col: 'scroll_pct', def: 'INTEGER NOT NULL DEFAULT 0' },
    { table: 'events', col: 'os', def: "TEXT NOT NULL DEFAULT ''" },
    { table: 'events', col: 'browser', def: "TEXT NOT NULL DEFAULT ''" },
    { table: 'events', col: 'hour', def: 'INTEGER NOT NULL DEFAULT -1' },
    { table: 'daily_github_snapshots', col: 'releases_json', def: "TEXT NOT NULL DEFAULT '[]'" },
  ];

  const tables = [...new Set(columnMigrations.map(m => m.table))];
  const existingCols = new Map();
  for (const table of tables) {
    const res = await cfFetch(`/d1/database/${dbId}/query`, {
      method: 'POST',
      body: JSON.stringify({ sql: `PRAGMA table_info(${table});` }),
    });
    const rows = res?.[0]?.results || [];
    existingCols.set(table, new Set(rows.map(r => r.name)));
  }

  let migrated = 0;
  for (const m of columnMigrations) {
    if (!existingCols.get(m.table)?.has(m.col)) {
      await cfFetch(`/d1/database/${dbId}/query`, {
        method: 'POST',
        body: JSON.stringify({ sql: `ALTER TABLE ${m.table} ADD COLUMN ${m.col} ${m.def};` }),
      });
      console.log(`Added column ${m.table}.${m.col}`);
      migrated += 1;
    }
  }
  console.log(`Schema column migrations checked (${migrated} added).`);
}

function mergeEnvConfig(existingCfg = {}, dbId) {
  const existingD1 = existingCfg.d1_databases || {};
  const existingVars = existingCfg.env_vars || {};
  // Preserve existing non-secret vars safely; omit masked secret stubs so Cloudflare keeps untouched secrets
  const preservedVars = {};
  for (const [k, v] of Object.entries(existingVars)) {
    if (k === 'STATS_TOKEN') continue;
    if (v && v.type === 'plain_text') {
      preservedVars[k] = v;
    }
  }
  preservedVars.STATS_TOKEN = {
    type: 'secret_text',
    value: STATS_TOKEN,
  };

  return {
    d1_databases: {
      ...existingD1,
      DB: { id: dbId },
    },
    env_vars: preservedVars,
  };
}

async function bindPagesProject(dbId) {
  const project = await cfFetch(`/pages/projects/${encodeURIComponent(PROJECT_NAME)}`);
  const prodCfg = project?.deployment_configs?.production || {};
  const prevCfg = project?.deployment_configs?.preview || {};

  await cfFetch(`/pages/projects/${encodeURIComponent(PROJECT_NAME)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      deployment_configs: {
        production: mergeEnvConfig(prodCfg, dbId),
        preview: mergeEnvConfig(prevCfg, dbId),
      },
    }),
  });
  console.log(`Bound D1 "DB" (${dbId}) and secret "STATS_TOKEN" to Pages project "${PROJECT_NAME}" (production + preview).`);
}

async function main() {
  const dbId = await ensureD1Database();
  await applySchema(dbId);
  await bindPagesProject(dbId);
  console.log('Cloudflare analytics bootstrap complete!');
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});
