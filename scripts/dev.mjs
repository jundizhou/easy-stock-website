// Zero-dependency local development & preview server (with live Markdown blog rendering).
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBlogPages } from './blog.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const useDist = process.argv.includes('--dist');
const baseDir = useDist ? path.join(root, 'dist') : root;
const port = Number(process.env.PORT || 4321);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

async function resolveFile(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0]);
  const candidates = [];
  if (clean.endsWith('/')) {
    candidates.push(path.join(baseDir, clean, 'index.html'));
  } else {
    candidates.push(path.join(baseDir, clean));
    candidates.push(path.join(baseDir, clean, 'index.html'));
  }
  if (!useDist) {
    candidates.push(path.join(root, 'public', clean));
  }
  for (const file of candidates) {
    const resolved = path.resolve(file);
    if (!resolved.startsWith(root)) continue;
    try {
      const info = await stat(resolved);
      if (info.isFile()) return resolved;
    } catch {
      // continue
    }
  }
  return null;
}

async function resolveDynamicBlog(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0]);
  if (!clean.startsWith('/blog')) return null;

  const bundle = await buildBlogPages(root, {
    cssHref: '/src/styles/main.css',
    jsHref: '/src/scripts/main.js',
  });

  if (clean === '/blog/rss.xml') {
    return { contentType: MIME['.xml'], body: bundle.rssXml };
  }

  const normalized = clean.endsWith('/') ? `${clean}index.html` : `${clean}/index.html`;
  const rel = normalized.replace(/^\//, '');
  const matched = bundle.pages.find(p => p.relPath === rel);
  if (matched) {
    return { contentType: MIME['.html'], body: matched.html };
  }
  return null;
}

async function resolveRedirect(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0]);
  try {
    const raw = await readFile(path.join(root, 'public/_redirects'), 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const [from, to, code] = trimmed.split(/\s+/);
      if (from === clean && to) {
        return { location: to, status: Number(code) || 301 };
      }
    }
  } catch {
    // ignore missing redirects
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = req.url || '/';
    if (!useDist && reqUrl.startsWith('/blog')) {
      const dynamic = await resolveDynamicBlog(reqUrl);
      if (dynamic) {
        res.writeHead(200, { 'Content-Type': dynamic.contentType });
        res.end(dynamic.body);
        return;
      }
    }

    const target = await resolveFile(reqUrl);
    if (!target) {
      const redirect = await resolveRedirect(reqUrl);
      if (redirect) {
        res.writeHead(redirect.status, { Location: redirect.location });
        res.end();
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(await readFile(target));
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Server error: ${err.message}`);
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Serving ${useDist ? 'dist/' : 'source'} at http://127.0.0.1:${port}`);
});
