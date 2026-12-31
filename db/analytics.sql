-- First-party, cookie-free analytics schema for easy-stock.org (Cloudflare D1)
-- Apply remotely with:
--   npx wrangler d1 execute easy-stock-analytics --remote --file=db/analytics.sql

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  day TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  event_type TEXT NOT NULL,
  path TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '',
  referrer_host TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL DEFAULT 'direct',
  utm_source TEXT NOT NULL DEFAULT '',
  utm_medium TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  device TEXT NOT NULL DEFAULT 'desktop',
  lang TEXT NOT NULL DEFAULT '',
  duration_sec INTEGER NOT NULL DEFAULT 0,
  scroll_pct INTEGER NOT NULL DEFAULT 0,
  os TEXT NOT NULL DEFAULT '',
  browser TEXT NOT NULL DEFAULT '',
  hour INTEGER NOT NULL DEFAULT -1
);

CREATE INDEX IF NOT EXISTS idx_events_day_type ON events(day, event_type);
CREATE INDEX IF NOT EXISTS idx_events_day_path ON events(day, path);
CREATE INDEX IF NOT EXISTS idx_events_day_visitor ON events(day, visitor_hash);
CREATE INDEX IF NOT EXISTS idx_events_ts ON events(ts);

CREATE TABLE IF NOT EXISTS daily_github_snapshots (
  day TEXT PRIMARY KEY,
  stars INTEGER NOT NULL DEFAULT 0,
  forks INTEGER NOT NULL DEFAULT 0,
  release_downloads INTEGER NOT NULL DEFAULT 0,
  latest_tag TEXT NOT NULL DEFAULT '',
  releases_json TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL
);
