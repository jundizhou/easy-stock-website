// Pushes all URLs from dist/sitemap.xml (or public/sitemap.xml) to IndexNow (Bing, ChatGPT Search, Yandex, etc.)
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOST = 'easy-stock.org';
const KEY = 'e5a8c4f19b2d47a08c3e6f12d4a9b7c1';
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

let sitemapXml;
try {
  sitemapXml = await readFile(path.join(root, 'dist/sitemap.xml'), 'utf8');
} catch {
  sitemapXml = await readFile(path.join(root, 'public/sitemap.xml'), 'utf8');
}
const urlList = Array.from(sitemapXml.matchAll(/<loc>(https?:\/\/[^<]+)<\/loc>/g), m => m[1]);

if (urlList.length === 0) {
  console.error('No URLs found in public/sitemap.xml');
  process.exit(1);
}

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host: HOST,
    key: KEY,
    keyLocation: KEY_LOCATION,
    urlList,
  }),
});

console.log(`IndexNow pushed ${urlList.length} URLs -> HTTP ${res.status}`);
if (!res.ok) {
  console.error(await res.text());
  process.exit(1);
}
