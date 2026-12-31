// Zero-dependency static site builder for easy-stock.org
// Bundles hashed CSS/JS assets, compiles Markdown blog & series pages, copies public files,
// updates dist/sitemap.xml, and validates local references and JSON-LD blocks.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBlogPages } from './blog.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const publicDir = path.join(root, 'public');

const htmlEntries = [
  'index.html',
  'en/index.html',
  'en/guide/index.html',
  'en/compare/index.html',
  'faq/index.html',
  'en/faq/index.html',
  'features/stock-research/index.html',
  'features/daily-review/index.html',
  'features/portfolio-audit/index.html',
  'features/market-resonance/index.html',
  'about/index.html',
  'play/index.html',
  'changelog/index.html',
  'admin/stats/index.html',
];

function shortHash(buffer) {
  return createHash('sha256').update(buffer).digest('hex').slice(0, 10);
}

await rm(distDir, { recursive: true, force: true });
await mkdir(path.join(distDir, 'assets'), { recursive: true });
await cp(publicDir, distDir, { recursive: true });

// Hash & write CSS and JS assets for immutable edge caching
const cssRaw = await readFile(path.join(root, 'src/styles/main.css'));
const playCssRaw = await readFile(path.join(root, 'src/styles/play.css'));
const jsRaw = await readFile(path.join(root, 'src/scripts/main.js'));
const adminJsRaw = await readFile(path.join(root, 'src/scripts/admin-stats.js'));
const playDataRaw = await readFile(path.join(root, 'src/scripts/play-data.js'));
const playJsSource = await readFile(path.join(root, 'src/scripts/play.js'), 'utf8');
const cssName = `main.${shortHash(cssRaw)}.css`;
const playCssName = `play.${shortHash(playCssRaw)}.css`;
const jsName = `main.${shortHash(jsRaw)}.js`;
const adminJsName = `admin-stats.${shortHash(adminJsRaw)}.js`;
const playDataName = `play-data.${shortHash(playDataRaw)}.js`;
const playJsRewritten = Buffer.from(playJsSource.replaceAll('./play-data.js', `./${playDataName}`), 'utf8');
const playJsName = `play.${shortHash(playJsRewritten)}.js`;
await writeFile(path.join(distDir, 'assets', cssName), cssRaw);
await writeFile(path.join(distDir, 'assets', playCssName), playCssRaw);
await writeFile(path.join(distDir, 'assets', jsName), jsRaw);
await writeFile(path.join(distDir, 'assets', adminJsName), adminJsRaw);
await writeFile(path.join(distDir, 'assets', playDataName), playDataRaw);
await writeFile(path.join(distDir, 'assets', playJsName), playJsRewritten);

const missingAssets = [];
const invalidJsonLd = [];
const brokenBlogLinks = [];
let jsonLdCount = 0;

async function validateAndWriteHtml(relPath, html, knownBlogPaths) {
  const outPath = path.join(distDir, relPath);
  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, html, 'utf8');

  // Verify local asset paths referenced in HTML exist in dist/
  for (const match of html.matchAll(/(?:src|href|poster)="(\/(?:images|fonts|assets|video)\/[^"?#]+)(?:[?#][^"]*)?"/g)) {
    const assetPath = path.join(distDir, match[1].slice(1));
    try {
      await stat(assetPath);
    } catch {
      missingAssets.push(`${relPath} -> ${match[1]}`);
    }
  }

  // Verify internal /blog/... links resolve to generated blog pages or RSS
  for (const match of html.matchAll(/href="(\/blog\/[^"#?]*)"/g)) {
    const target = match[1];
    if (!knownBlogPaths.has(target)) {
      brokenBlogLinks.push(`${relPath} -> ${target}`);
    }
  }

  // Validate every JSON-LD structured data block parses cleanly
  for (const match of html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi)) {
    jsonLdCount += 1;
    try {
      JSON.parse(match[1]);
    } catch (err) {
      invalidJsonLd.push(`${relPath}: ${err.message}`);
    }
  }
}

// Compile Markdown blog pages
const blogBundle = await buildBlogPages(root, {
  cssHref: `/assets/${cssName}`,
  jsHref: `/assets/${jsName}`,
});

const knownBlogPaths = new Set(['/blog/rss.xml']);
for (const page of blogBundle.pages) {
  const urlPath = '/' + page.relPath.replace(/index\.html$/, '');
  knownBlogPaths.add(urlPath);
}

// Write static HTML entries
for (const entry of htmlEntries) {
  const srcPath = path.join(root, entry);
  let html = await readFile(srcPath, 'utf8');
  html = html
    .replaceAll('/src/styles/main.css', `/assets/${cssName}`)
    .replaceAll('/src/styles/play.css', `/assets/${playCssName}`)
    .replaceAll('/src/scripts/main.js', `/assets/${jsName}`)
    .replaceAll('/src/scripts/admin-stats.js', `/assets/${adminJsName}`)
    .replaceAll('/src/scripts/play.js', `/assets/${playJsName}`);
  await validateAndWriteHtml(entry, html, knownBlogPaths);
}

// Write compiled blog pages & RSS
for (const page of blogBundle.pages) {
  await validateAndWriteHtml(page.relPath, page.html, knownBlogPaths);
}
await writeFile(path.join(distDir, 'blog/rss.xml'), blogBundle.rssXml, 'utf8');

// Merge blog URLs into dist/sitemap.xml if not already present
const sitemapPath = path.join(distDir, 'sitemap.xml');
let sitemapXml = await readFile(sitemapPath, 'utf8');
const existingLocs = new Set(Array.from(sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g), m => m[1]));
const extraEntries = blogBundle.pages
  .filter(p => !existingLocs.has(p.url))
  .map(
    p => `  <url>
    <loc>${p.url}</loc>
    <lastmod>${p.lastmod}</lastmod>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`
  );
if (extraEntries.length > 0) {
  sitemapXml = sitemapXml.replace('</urlset>', `${extraEntries.join('\n')}\n</urlset>`);
  await writeFile(sitemapPath, sitemapXml, 'utf8');
}

if (missingAssets.length > 0) {
  console.error('Missing local assets:\n' + missingAssets.join('\n'));
  process.exit(1);
}

if (brokenBlogLinks.length > 0) {
  console.error('Broken internal blog links:\n' + brokenBlogLinks.join('\n'));
  process.exit(1);
}

if (invalidJsonLd.length > 0) {
  console.error('Invalid JSON-LD blocks:\n' + invalidJsonLd.join('\n'));
  process.exit(1);
}

console.log(`Built ${htmlEntries.length} static pages + ${blogBundle.pages.length} blog pages to ${distDir}`);
console.log(`Assets: /assets/${cssName}, /assets/${jsName}`);
console.log(`Validated ${jsonLdCount} JSON-LD structured data blocks`);
