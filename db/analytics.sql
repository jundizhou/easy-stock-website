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

CREATE TABLE IF NOT EXISTS content_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform TEXT NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'article',
  title TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  external_id TEXT NOT NULL DEFAULT '',
  utm_source TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT '',
  published_at TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  auto_sync INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_content_items_platform ON content_items(platform, status);
CREATE INDEX IF NOT EXISTS idx_content_items_campaign ON content_items(utm_source, utm_campaign);

CREATE TABLE IF NOT EXISTS content_metrics_daily (
  content_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  favorites INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  extra_json TEXT NOT NULL DEFAULT '{}',
  source TEXT NOT NULL DEFAULT 'auto',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (content_id, day)
);

CREATE INDEX IF NOT EXISTS idx_content_metrics_day ON content_metrics_daily(day);
