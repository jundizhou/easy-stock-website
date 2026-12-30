// Zero-dependency static site builder for easy-stock.org
// Bundles hashed CSS/JS assets, copies public files, validates local references and JSON-LD blocks.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const publicDir = path.join(root, 'public');

const htmlEntries = [
  'index.html',
  'en/index.html',
  'guide/index.html',
  'en/guide/index.html',
  'compare/index.html',
  'en/compare/index.html',
  'faq/index.html',
  'en/faq/index.html',
  'features/stock-research/index.html',
  'features/daily-review/index.html',
  'features/portfolio-audit/index.html',
  'features/market-resonance/index.html',
  'changelog/index.html',
];

function shortHash(buffer) {
  return createHash('sha256').update(buffer).digest('hex').slice(0, 10);
}

await rm(distDir, { recursive: true, force: true });
await mkdir(path.join(distDir, 'assets'), { recursive: true });
await cp(publicDir, distDir, { recursive: true });

// Hash & write CSS and JS assets for immutable edge caching
const cssRaw = await readFile(path.join(root, 'src/styles/main.css'));
const jsRaw = await readFile(path.join(root, 'src/scripts/main.js'));
const cssName = `main.${shortHash(cssRaw)}.css`;
const jsName = `main.${shortHash(jsRaw)}.js`;
await writeFile(path.join(distDir, 'assets', cssName), cssRaw);
await writeFile(path.join(distDir, 'assets', jsName), jsRaw);

const missingAssets = [];
const invalidJsonLd = [];
let jsonLdCount = 0;

for (const entry of htmlEntries) {
  const srcPath = path.join(root, entry);
  const outPath = path.join(distDir, entry);
  let html = await readFile(srcPath, 'utf8');
  html = html
    .replaceAll('/src/styles/main.css', `/assets/${cssName}`)
    .replaceAll('/src/scripts/main.js', `/assets/${jsName}`);

  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, html, 'utf8');

  // Verify local asset paths referenced in HTML exist in dist/
  for (const match of html.matchAll(/(?:src|href|poster)="(\/(?:images|fonts|assets|video)\/[^"?#]+)(?:[?#][^"]*)?"/g)) {
    const assetPath = path.join(distDir, match[1].slice(1));
    try {
      await stat(assetPath);
    } catch {
      missingAssets.push(`${entry} -> ${match[1]}`);
    }
  }

  // Validate every JSON-LD structured data block parses cleanly
  for (const match of html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi)) {
    jsonLdCount += 1;
    try {
      JSON.parse(match[1]);
    } catch (err) {
      invalidJsonLd.push(`${entry}: ${err.message}`);
    }
  }
}

if (missingAssets.length > 0) {
  console.error('Missing local assets:\n' + missingAssets.join('\n'));
  process.exit(1);
}

if (invalidJsonLd.length > 0) {
  console.error('Invalid JSON-LD blocks:\n' + invalidJsonLd.join('\n'));
  process.exit(1);
}

console.log(`Built ${htmlEntries.length} pages to ${distDir}`);
console.log(`Assets: /assets/${cssName}, /assets/${jsName}`);
console.log(`Validated ${jsonLdCount} JSON-LD structured data blocks`);
