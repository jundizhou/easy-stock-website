// Zero-dependency Markdown blog compiler & template renderer for easy-stock.org
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const SITE_URL = 'https://easy-stock.org';
const APP_VERSION = 'v2.0.3';

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeXml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function slugifyHeading(text, seen) {
  const base = text
    .trim()
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, '')
    .replace(/[^\p{L}\p{N}\u4e00-\u9fff]+/gu, '-')
    .replace(/^-+|-+$/g, '') || 'section';
  const count = seen.get(base) || 0;
  seen.set(base, count + 1);
  return count === 0 ? base : `${base}-${count + 1}`;
}

function parseScalar(raw) {
  const val = raw.trim();
  if (val === 'true') return true;
  if (val === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(val)) return Number(val);
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    return val.slice(1, -1);
  }
  if (val.startsWith('[') && val.endsWith(']')) {
    const inner = val.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(',').map(item => parseScalar(item));
  }
  return val;
}

export function parseFrontmatter(source, filePath = '') {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    throw new Error(`Missing YAML frontmatter in ${filePath}`);
  }
  const rawYaml = match[1];
  const body = match[2].trim();
  const data = {};
  const lines = rawYaml.split(/\r?\n/);

  let currentKey = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) continue;

    const listItemMatch = line.match(/^\s+-\s+(.*)$/);
    if (listItemMatch && currentKey) {
      if (!Array.isArray(data[currentKey])) data[currentKey] = [];
      data[currentKey].push(parseScalar(listItemMatch[1]));
      continue;
    }

    const kvMatch = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kvMatch) continue;
    const key = kvMatch[1];
    const value = kvMatch[2];
    currentKey = key;
    if (value === '') {
      data[key] = [];
    } else {
      data[key] = parseScalar(value);
    }
  }

  return { data, body };
}

function renderInline(text) {
  const codeTokens = [];
  let work = text.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeTokens.length;
    codeTokens.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  work = escapeHtml(work);

  // Links: [label](url)
  work = work.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_, label, url, title) => {
    const safeUrl = url.trim();
    const isExternal = /^https?:\/\//i.test(safeUrl) && !safeUrl.startsWith(SITE_URL);
    const attrs = isExternal ? ' target="_blank" rel="noopener"' : '';
    const titleAttr = title ? ` title="${title}"` : '';
    return `<a href="${safeUrl}"${titleAttr}${attrs}>${label}</a>`;
  });

  // Strong + em + strikethrough
  work = work.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  work = work.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  work = work.replace(/~~([^~]+)~~/g, '<del>$1</del>');

  // Restore inline code
  work = work.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)]);
  return work;
}

function parseImageLine(line) {
  const m = line.trim().match(/^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/);
  if (!m) return null;
  return {
    alt: m[1].trim(),
    src: m[2].trim(),
    caption: (m[3] || '').trim(),
  };
}

function renderFigure(img, extraClass = '') {
  const captionText = img.caption || img.alt;
  const isSvg = img.src.toLowerCase().endsWith('.svg');
  const frameClass = isSvg ? 'shot-frame blog-diagram-frame' : 'shot-frame';
  const figureClass = extraClass ? `blog-figure ${extraClass}` : 'blog-figure';
  const captionHtml = captionText
    ? `<figcaption class="blog-figcaption">${renderInline(captionText)}</figcaption>`
    : '';
  return `<figure class="${figureClass}">
  <div class="${frameClass}">
    <img src="${escapeHtml(img.src)}" loading="lazy" data-lightbox data-caption="${escapeHtml(captionText)}" alt="${escapeHtml(img.alt || captionText)}">
  </div>
  ${captionHtml}
</figure>`;
}

export function renderMarkdown(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  const toc = [];
  const headingSeen = new Map();
  let i = 0;

  const isSpecialLine = line => {
    const t = line.trim();
    return (
      t === '' ||
      /^#{1,4}\s+/.test(t) ||
      /^```/.test(t) ||
      /^:::/.test(t) ||
      /^>/.test(t) ||
      /^(-{3,}|\*{3,})$/.test(t) ||
      /^[-*]\s+/.test(t) ||
      /^\d+\.\s+/.test(t) ||
      /^!\[/.test(t) ||
      (t.startsWith('|') && t.endsWith('|'))
    );
  };

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = trimmed.match(/^```([A-Za-z0-9_-]*)$/);
    if (fenceMatch) {
      const lang = fenceMatch[1];
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      const langClass = lang ? ` class="language-${escapeHtml(lang)}"` : '';
      out.push(`<pre><code${langClass}>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    // Custom container blocks: :::path, :::compare, :::checklist Title
    const containerMatch = trimmed.match(/^:::([a-z]+)(?:\s+(.*))?$/);
    if (containerMatch) {
      const kind = containerMatch[1];
      const arg = (containerMatch[2] || '').trim();
      const innerLines = [];
      i += 1;
      while (i < lines.length && lines[i].trim() !== ':::') {
        innerLines.push(lines[i]);
        i += 1;
      }
      i += 1;

      if (kind === 'path') {
        const steps = innerLines
          .map(l => l.trim())
          .filter(Boolean)
          .join(' ')
          .split(/\s*(?:→|->)\s*/)
          .filter(Boolean);
        const label = arg || '操作路径';
        out.push(
          `<div class="blog-path-bar" role="note" aria-label="${escapeHtml(label)}">` +
          `<span class="blog-path-label">${escapeHtml(label)}</span>` +
          `<span class="blog-path-steps">${steps.map(s => `<span class="blog-path-step">${renderInline(s)}</span>`).join('<span class="blog-path-sep" aria-hidden="true">→</span>')}</span>` +
          `</div>`
        );
      } else if (kind === 'compare') {
        const imgs = innerLines.map(parseImageLine).filter(Boolean);
        if (imgs.length > 0) {
          out.push(`<div class="blog-compare-grid">${imgs.map(img => renderFigure(img, 'blog-compare-item')).join('\n')}</div>`);
        }
      } else if (kind === 'checklist') {
        const title = arg || '上手自查清单';
        const items = innerLines
          .map(l => l.trim().replace(/^[-*]\s*(?:\[[ xX]\]\s*)?/, ''))
          .filter(Boolean);
        out.push(
          `<section class="blog-checklist">` +
          `<p class="blog-checklist-title">${escapeHtml(title)}</p>` +
          `<ul>${items.map(item => `<li><span class="blog-check-box" aria-hidden="true">✓</span><span>${renderInline(item)}</span></li>`).join('')}</ul>` +
          `</section>`
        );
      }
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      out.push('<hr>');
      i += 1;
      continue;
    }

    // Headings (supports optional explicit {#custom-id} anchor)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      let text = headingMatch[2].trim();
      let explicitId = '';
      const idMatch = text.match(/\s+\{#([A-Za-z0-9_-]+)\}$/);
      if (idMatch) {
        explicitId = idMatch[1];
        text = text.slice(0, idMatch.index).trim();
      }
      const id = explicitId || slugifyHeading(text, headingSeen);
      if (level === 2) {
        toc.push({ id, text });
      }
      out.push(`<h${level} id="${id}">${renderInline(text)}</h${level}>`);
      i += 1;
      continue;
    }

    // Standalone image (with optional *caption* line right below)
    const imgObj = parseImageLine(trimmed);
    if (imgObj) {
      if (!imgObj.caption && i + 1 < lines.length) {
        const nextTrim = lines[i + 1].trim();
        const capMatch = nextTrim.match(/^\*([^*]+)\*$/);
        if (capMatch) {
          imgObj.caption = capMatch[1].trim();
          i += 1;
        }
      }
      out.push(renderFigure(imgObj));
      i += 1;
      continue;
    }

    // Blockquote & GitHub-style Callout (> [!TIP] / [!NOTE] / [!WARN] / [!SCENE])
    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      const firstLine = quoteLines[0] || '';
      const calloutMatch = firstLine.match(/^\[!(TIP|NOTE|WARN|WARNING|SCENE)\](?:\s+(.*))?$/i);
      if (calloutMatch) {
        const rawType = calloutMatch[1].toUpperCase();
        const customTitle = (calloutMatch[2] || '').trim();
        const defaultTitles = {
          TIP: '实操提示',
          NOTE: '说明',
          WARN: '避坑提醒',
          WARNING: '避坑提醒',
          SCENE: '真实使用场景',
        };
        const cssVariant =
          rawType === 'WARN' || rawType === 'WARNING'
            ? ' warn'
            : rawType === 'SCENE'
              ? ' scene'
              : '';
        const title = customTitle || defaultTitles[rawType] || '提示';
        const restLines = quoteLines.slice(1);
        const paragraphs = [];
        let buf = [];
        for (const l of restLines) {
          if (!l.trim()) {
            if (buf.length) {
              paragraphs.push(buf.join(' '));
              buf = [];
            }
          } else {
            buf.push(l.trim());
          }
        }
        if (buf.length) paragraphs.push(buf.join(' '));
        const bodyHtml = paragraphs.map(p => `<p>${renderInline(p)}</p>`).join('');
        out.push(
          `<div class="callout${cssVariant}"><p class="callout-title">${escapeHtml(title)}</p>${bodyHtml}</div>`
        );
      } else {
        const text = quoteLines.filter(Boolean).map(l => `<p>${renderInline(l)}</p>`).join('');
        out.push(`<blockquote class="blog-quote">${text}</blockquote>`);
      }
      continue;
    }

    // Markdown table
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|\s*[:\-| ]+\|$/.test(lines[i + 1].trim())) {
      const splitRow = row =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map(cell => cell.trim());

      const headers = splitRow(trimmed);
      i += 2; // skip header & divider
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(splitRow(lines[i]));
        i += 1;
      }
      out.push(
        `<div class="table-wrap"><table><thead><tr>${headers.map(h => `<th>${renderInline(h)}</th>`).join('')}</tr></thead>` +
        `<tbody>${rows.map(r => `<tr>${r.map(c => `<td>${renderInline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        let content = lines[i].trim().replace(/^[-*]\s+/, '');
        i += 1;
        while (i < lines.length && /^\s{2,}[^\s-*]/.test(lines[i]) && !isSpecialLine(lines[i])) {
          content += ' ' + lines[i].trim();
          i += 1;
        }
        items.push(`<li>${renderInline(content)}</li>`);
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        let content = lines[i].trim().replace(/^\d+\.\s+/, '');
        i += 1;
        while (i < lines.length && /^\s{2,}[^\s]/.test(lines[i]) && !isSpecialLine(lines[i])) {
          content += ' ' + lines[i].trim();
          i += 1;
        }
        items.push(`<li>${renderInline(content)}</li>`);
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Regular paragraph
    const paraLines = [];
    while (i < lines.length && !isSpecialLine(lines[i])) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    if (paraLines.length > 0) {
      out.push(`<p>${renderInline(paraLines.join(''))}</p>`);
    } else {
      i += 1;
    }
  }

  return { html: out.join('\n\n'), toc };
}

function estimateReadingMinutes(markdown) {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/[#>*_`[\]()-]/g, '');
  const cnChars = (plain.match(/[\u4e00-\u9fff]/g) || []).length;
  const words = (plain.match(/[A-Za-z0-9]+/g) || []).length;
  return Math.max(3, Math.ceil((cnChars + words * 1.5) / 380));
}

function keyBadge(mode) {
  if (mode === 'none') return { label: '免 API Key', cls: 'is-free' };
  if (mode === 'optional') return { label: '免 Key 可用 · AI 增强', cls: 'is-optional' };
  return { label: '需大模型 API Key', cls: 'is-key' };
}

function renderSiteHeader({ activeNav = 'blog', enHref = '/en/' } = {}) {
  return `<header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/">
        <img src="/images/logo.png" width="28" height="28" alt="">
        <span>easy-stock</span>
        <span class="brand-ver">${APP_VERSION}</span>
      </a>

      <nav class="nav-links" aria-label="主导航">
        <a href="/">首页</a>
        <a${activeNav === 'blog' ? ' class="active"' : ''} href="/blog/">博客</a>
        <a href="/faq/">常见问题</a>
        <a${activeNav === 'guide' ? ' class="active"' : ''} href="/blog/first-time-setup/">配置指南</a>
      </nav>

      <div class="header-actions">
        <a class="gh-star-btn" href="https://github.com/jundizhou/easy-stock" target="_blank" rel="noopener" data-gh-star="header" aria-label="在 GitHub 给 easy-stock 点 Star" title="在 GitHub 给 easy-stock 点 Star">
          <span class="gh-star-main">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z"/></svg>
            <svg class="gh-star-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
            <span class="gh-star-label">Star</span>
          </span>
          <span class="gh-star-count" data-gh-star-count>2.2k</span>
        </a>
        <button type="button" class="icon-btn" data-theme-toggle aria-label="切换浅色或深色主题" title="切换主题">
          <svg class="icon-sun" style="display:none" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
          <svg class="icon-moon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
        </button>
        <a class="lang-link" href="${escapeHtml(enHref)}" hreflang="en" lang="en">EN</a>
        <a class="btn btn-primary btn-sm header-cta" href="/#download">下载 ${APP_VERSION}</a>
        <button type="button" class="icon-btn mobile-menu-btn" data-mobile-menu-btn aria-expanded="false" aria-label="打开菜单">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>
      </div>
    </div>

    <div class="mobile-drawer" data-mobile-drawer>
      <nav aria-label="移动端菜单">
        <a href="/">返回首页</a>
        <a href="/blog/">实战博客与合集</a>
        <a href="/blog/series/tool-playbook/">全工具实战合集（13 篇路线图）</a>
        <a href="/blog/compare-vs-generic-ai/">对比通用大模型聊 A 股</a>
        <a href="/blog/first-time-setup/">安装与首次配置指南</a>
        <a href="/play/">互动 · 重生之我在 A 股活过 30 天</a>
        <a href="/faq/">完整常见问题</a>
        <a href="/changelog/">版本更新日志</a>
        <a href="/#download">下载 ${APP_VERSION}</a>
      </nav>
    </div>
  </header>`;
}

function renderSiteFooter() {
  return `<footer class="site-footer">
    <div class="container">
      <div class="footer-top">
        <a class="brand" href="/">
          <img src="/images/logo.png" width="24" height="24" alt="">
          <span>easy-stock</span>
        </a>
        <div class="footer-links">
          <a href="/">首页</a>
          <a href="/blog/">实战博客</a>
          <a href="/play/">A 股重生模拟</a>
          <a href="/blog/compare-vs-generic-ai/">对比聊天框</a>
          <a href="/faq/">常见问题</a>
          <a href="/blog/first-time-setup/">配置指南</a>
          <a href="/about/">关于与安全声明</a>
          <a href="/changelog/">更新日志</a>
          <a href="/blog/rss.xml">RSS</a>
          <a href="/llms.txt">llms.txt</a>
          <a href="https://github.com/jundizhou/easy-stock" target="_blank" rel="noopener">GitHub ↗</a>
          <a href="https://qm.qq.com/q/lizlauc32U" target="_blank" rel="noopener">QQ 群 422158208 ↗</a>
        </div>
      </div>
      <p class="footer-disclaimer">
        免责声明：easy-stock 及本博客所有文章、截图与演示标的仅用于工具教学、投研学习与信息整理，不构成任何投资建议或收益承诺，也不提供自动交易。请结合原始公告与财报独立决策并自担风险。
      </p>
    </div>
  </footer>`;
}

const DEFAULT_RASTER_OG = '/video/intro-poster.webp?v=ashareai20261230';

function resolveRasterOgImage(candidate, html = '') {
  if (candidate && !/\.svg(?:[?#].*)?$/i.test(candidate)) return candidate;
  const firstRaster = html.match(/src="(\/images\/[^"]+\.(?:webp|png|jpe?g))"/i);
  if (firstRaster) return firstRaster[1];
  return DEFAULT_RASTER_OG;
}

function renderDocument({ title, description, canonical, ogType = 'website', ogImage, jsonLd, cssHref, jsHref, mainHtml, activeNav = 'blog', enHref = '/en/', enAlternate = '' }) {
  const safeOg = resolveRasterOgImage(ogImage, mainHtml);
  const fullOgImage = safeOg.startsWith('http') ? safeOg : `${SITE_URL}${safeOg}`;
  const hreflangTags = enAlternate
    ? `\n  <link rel="alternate" hreflang="zh-CN" href="${escapeHtml(canonical)}">\n  <link rel="alternate" hreflang="en" href="${escapeHtml(enAlternate)}">`
    : '';
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:type" content="${escapeHtml(ogType)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${escapeHtml(fullOgImage)}">
  <meta name="theme-color" content="#faf9f6">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <link rel="canonical" href="${escapeHtml(canonical)}">${hreflangTags}
  <link rel="alternate" type="application/rss+xml" title="easy-stock 实战博客 RSS" href="${SITE_URL}/blog/rss.xml">
  <link rel="alternate" type="text/plain" title="LLMs Product Dossier" href="${SITE_URL}/llms.txt">
  <link rel="icon" href="/images/logo.png">
  <script>
    (function(){try{var t=localStorage.getItem('easy-stock-theme');if(!t)t=matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light';document.documentElement.setAttribute('data-theme',t);}catch(e){}})();
  </script>
  <link rel="stylesheet" href="${cssHref}">
  <script type="module" src="${jsHref}"></script>
  <script type="application/ld+json">
${JSON.stringify(jsonLd, null, 2)}
  </script>
</head>
<body>
  <a class="skip-link" href="#main">跳到正文</a>
  ${renderSiteHeader({ activeNav, enHref })}
  ${mainHtml}
  ${renderSiteFooter()}
</body>
</html>`;
}

export async function loadBlogData(root) {
  const blogDir = path.join(root, 'content/blog');
  const seriesJson = JSON.parse(await readFile(path.join(blogDir, 'series.json'), 'utf8'));
  const files = (await readdir(blogDir)).filter(f => f.endsWith('.md')).sort();

  const posts = [];
  for (const file of files) {
    const raw = await readFile(path.join(blogDir, file), 'utf8');
    const { data, body } = parseFrontmatter(raw, file);
    for (const req of ['slug', 'title', 'summary', 'publishedAt']) {
      if (!data[req]) throw new Error(`Blog post ${file} missing required field "${req}"`);
    }
    const rendered = renderMarkdown(body);
    posts.push({
      file,
      slug: String(data.slug),
      episode: data.episode !== undefined ? String(data.episode) : '',
      order: typeof data.order === 'number' ? data.order : 999,
      title: String(data.title),
      shortTitle: String(data.shortTitle || data.title),
      subtitle: String(data.subtitle || ''),
      summary: String(data.summary),
      series: String(data.series || ''),
      phase: String(data.phase || ''),
      tool: String(data.tool || ''),
      keyMode: String(data.keyMode || 'optional'), // none | optional | required
      version: String(data.version || APP_VERSION),
      publishedAt: String(data.publishedAt),
      updatedAt: String(data.updatedAt || data.publishedAt),
      readingMinutes: typeof data.readingMinutes === 'number' ? data.readingMinutes : estimateReadingMinutes(body),
      cover: String(data.cover || '/images/readme-ai-dashboard-2026-12.webp'),
      coverAlt: String(data.coverAlt || data.title),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      relatedFeature: String(data.relatedFeature || ''),
      relatedFeatureLabel: String(data.relatedFeatureLabel || ''),
      enHref: String(data.enHref || '/en/'),
      enAlternate: String(data.enAlternate || ''),
      navActive: String(data.navActive || 'blog'),
      badgeLabel: String(data.badgeLabel || ''),
      html: rendered.html,
      toc: rendered.toc,
      url: `/blog/${data.slug}/`,
      fullUrl: `${SITE_URL}/blog/${data.slug}/`,
    });
  }

  posts.sort((a, b) => a.order - b.order || b.publishedAt.localeCompare(a.publishedAt));

  const postBySlug = new Map(posts.map(p => [p.slug, p]));
  const seriesList = seriesJson.series.map(s => {
    const publishedPosts = posts
      .filter(p => p.series === s.id)
      .sort((a, b) => a.order - b.order);

    const roadmap = (s.roadmap || []).map(item => {
      const matched = postBySlug.get(item.slug);
      return {
        ...item,
        published: Boolean(matched),
        post: matched || null,
      };
    });

    return {
      ...s,
      url: `/blog/series/${s.id}/`,
      fullUrl: `${SITE_URL}/blog/series/${s.id}/`,
      posts: publishedPosts,
      roadmap,
      totalCount: roadmap.length || publishedPosts.length,
      publishedCount: publishedPosts.length,
    };
  });

  const seriesById = new Map(seriesList.map(s => [s.id, s]));

  // Attach prev / next within same series
  for (const series of seriesList) {
    series.posts.forEach((post, idx) => {
      post.seriesObj = series;
      post.prev = idx > 0 ? series.posts[idx - 1] : null;
      post.next = idx + 1 < series.posts.length ? series.posts[idx + 1] : null;
    });
  }

  return { posts, seriesList, seriesById };
}

function renderBlogIndexPage({ posts, seriesList, cssHref, jsHref }) {
  const featuredSeries = seriesList[0];
  const latestDate = posts.reduce((max, p) => (p.updatedAt > max ? p.updatedAt : max), '2026-12-31');
  const allCategories = ['全部', '选型与对比', '入门与配置', '免 Key 看盘与盯盘', 'AI 深度研究与复盘'];

  const filterTagFor = post => {
    const set = new Set(['全部']);
    if (!post.series || post.slug === 'compare-vs-generic-ai') set.add('选型与对比');
    if (post.series && post.order <= 2) set.add('入门与配置');
    if (post.keyMode === 'none' || (post.series && post.order >= 3 && post.order <= 7)) set.add('免 Key 看盘与盯盘');
    if ((post.series && (post.order === 2 || post.order >= 8)) || post.slug === 'compare-vs-generic-ai') set.add('AI 深度研究与复盘');
    return Array.from(set).join('|');
  };

  const isComplete = featuredSeries && featuredSeries.publishedCount >= featuredSeries.totalCount;
  const featuredHtml = featuredSeries
    ? `<section class="blog-series-banner" aria-label="精选合集">
        <div class="blog-series-banner-body">
          <div class="blog-series-banner-meta">
            <span class="blog-pill is-accent">主打合集</span>
            <span class="blog-pill">${featuredSeries.publishedCount} / ${featuredSeries.totalCount} 篇${isComplete ? '全完结' : '已上线 · 持续更新'}</span>
          </div>
          <h2><a href="${featuredSeries.url}">${escapeHtml(featuredSeries.title)}</a></h2>
          <p>${escapeHtml(featuredSeries.description)}</p>
          <div class="blog-series-progress" aria-label="合集更新进度">
            <div class="blog-series-progress-track"><span style="width:${Math.round((featuredSeries.publishedCount / Math.max(1, featuredSeries.totalCount)) * 100)}%"></span></div>
            <small>按真实交易与投研场景编排，逐篇拆解操作步骤、看图要点与避坑边界</small>
          </div>
          <div class="blog-series-banner-actions">
            ${featuredSeries.posts[0] ? `<a class="btn btn-primary btn-sm" href="${featuredSeries.posts[0].url}">从第 00 篇开始阅读 →</a>` : ''}
            <a class="btn btn-secondary btn-sm" href="${featuredSeries.url}">查看全部 ${featuredSeries.totalCount} 篇路线图</a>
          </div>
        </div>
        <div class="blog-series-banner-preview">
          <p class="blog-preview-kicker">合集路线预览</p>
          <ol class="blog-preview-list">
            ${featuredSeries.roadmap.slice(0, 5).map(item => `
              <li class="${item.published ? 'is-live' : 'is-upcoming'}">
                <span class="blog-ep-num">${escapeHtml(item.episode)}</span>
                ${item.published
                  ? `<a href="${item.post.url}"><strong>${escapeHtml(item.shortTitle)}</strong><span>${escapeHtml(item.phase)}</span></a>`
                  : `<div><strong>${escapeHtml(item.shortTitle)}</strong><span>${escapeHtml(item.phase)} · 即将上线</span></div>`
                }
              </li>`).join('')}
          </ol>
          <a class="text-link blog-preview-more" href="${featuredSeries.url}">${isComplete ? `查看全部 ${featuredSeries.totalCount} 篇完整路线图 →` : `展开剩余 ${Math.max(0, featuredSeries.totalCount - 5)} 篇预告 →`}</a>
        </div>
      </section>`
    : '';

  const cardsHtml = posts
    .map(post => {
      const kb = keyBadge(post.keyMode);
      return `<article class="blog-card" data-blog-card data-blog-filters="${escapeHtml(filterTagFor(post))}">
        <a class="blog-card-media" href="${post.url}" tabindex="-1" aria-hidden="true">
          <img src="${escapeHtml(post.cover)}" loading="lazy" alt="${escapeHtml(post.coverAlt)}">
          ${post.episode ? `<span class="blog-card-ep">${escapeHtml(post.episode)}</span>` : post.badgeLabel ? `<span class="blog-card-ep">${escapeHtml(post.badgeLabel)}</span>` : ''}
        </a>
        <div class="blog-card-body">
          <div class="blog-card-meta">
            <span class="blog-pill is-subtle">${escapeHtml(post.phase || post.tool)}</span>
            <span class="blog-pill ${kb.cls}">${escapeHtml(kb.label)}</span>
          </div>
          <h3><a href="${post.url}">${escapeHtml(post.title)}</a></h3>
          <p>${escapeHtml(post.summary)}</p>
          <div class="blog-card-foot">
            <span>${escapeHtml(post.updatedAt)} · 约 ${post.readingMinutes} 分钟</span>
            <a class="text-link" href="${post.url}">阅读全文 →</a>
          </div>
        </div>
      </article>`;
    })
    .join('\n');

  const mainHtml = `<main id="main" class="blog-page">
    <section class="blog-hero">
      <div class="container">
        <nav class="breadcrumbs" aria-label="面包屑导航">
          <a href="/">首页</a>
          <span aria-hidden="true">/</span>
          <span>实战博客</span>
        </nav>
        <p class="eyebrow">BLOG · 场景化投研实战手册</p>
        <h1>在真实 A 股场景里，用透 easy-stock 的每一个工具。</h1>
        <p class="hero-lead">这里不写干巴巴的功能说明书。每篇文章从一个真实投研或看盘痛点切入，配实机标注图和局部放大拆解，讲清楚先点哪里、怎么读结果、何时串联下一个工具，以及必须守住的边界。</p>
      </div>
    </section>

    <section class="section blog-section-tight">
      <div class="container">
        ${featuredHtml}

        <div class="blog-list-head">
          <div>
            <p class="section-kicker">已发布文章</p>
            <h2>最新实战教程（${posts.length} 篇）</h2>
          </div>
          <div class="blog-filter-bar" role="group" aria-label="按主题筛选文章" data-blog-filter-bar>
            ${allCategories.map((cat, idx) => `<button type="button" class="blog-filter-btn${idx === 0 ? ' active' : ''}" aria-pressed="${idx === 0 ? 'true' : 'false'}" data-blog-filter="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`).join('')}
          </div>
        </div>

        <div class="blog-grid">
          ${cardsHtml}
        </div>
      </div>
    </section>
  </main>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Blog',
        '@id': `${SITE_URL}/blog/#blog`,
        url: `${SITE_URL}/blog/`,
        name: 'easy-stock 实战博客',
        description: '面向 A 股投资者的 easy-stock 全工具场景化使用教程合集，含实机标注配图、模型与通知配置及全天候投研工作流拆解。',
        inLanguage: 'zh-CN',
        dateModified: latestDate,
        publisher: { '@id': `${SITE_URL}/#organization` },
        blogPost: posts.map(p => ({
          '@type': 'BlogPosting',
          headline: p.title,
          url: p.fullUrl,
          datePublished: p.publishedAt,
          dateModified: p.updatedAt,
          image: `${SITE_URL}${p.cover}`,
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首页', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: '实战博客', item: `${SITE_URL}/blog/` },
        ],
      },
    ],
  };

  return {
    relPath: 'blog/index.html',
    url: `${SITE_URL}/blog/`,
    lastmod: latestDate,
    changefreq: 'weekly',
    priority: '0.9',
    html: renderDocument({
      title: '实战博客与全工具合集 — easy-stock A 股 AI 投研工作台',
      description: '在真实 A 股看盘与投研场景里拆解 easy-stock 的每个工具：从首次配置模型与飞书推送、全天候 AI 总控台，到盘中共振、个股买方排雷、大 V 复盘共识与持仓体检。',
      canonical: `${SITE_URL}/blog/`,
      ogImage: posts[0]?.cover || '/images/readme-ai-dashboard-2026-12.webp',
      jsonLd,
      cssHref,
      jsHref,
      mainHtml,
    }),
  };
}

function renderSeriesPage({ series, cssHref, jsHref }) {
  const latestDate = series.posts.reduce((max, p) => (p.updatedAt > max ? p.updatedAt : max), '2026-12-31');

  const groups = [];
  for (const item of series.roadmap) {
    let group = groups.find(g => g.name === item.group);
    if (!group) {
      group = { name: item.group, desc: item.groupDesc || '', items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }

  const roadmapHtml = groups
    .map(group => {
      const rows = group.items
        .map(item => {
          const kb = keyBadge(item.keyMode || item.post?.keyMode || 'optional');
          if (item.published) {
            const p = item.post;
            return `<article class="roadmap-item is-live">
              <div class="roadmap-ep">${escapeHtml(item.episode)}</div>
              <div class="roadmap-body">
                <div class="blog-card-meta">
                  <span class="blog-pill is-accent">已上线</span>
                  <span class="blog-pill is-subtle">${escapeHtml(p.phase)}</span>
                  <span class="blog-pill ${kb.cls}">${escapeHtml(kb.label)}</span>
                </div>
                <h3><a href="${p.url}">${escapeHtml(p.title)}</a></h3>
                <p>${escapeHtml(p.summary)}</p>
                <div class="roadmap-foot">
                  <span>工具：${escapeHtml(p.tool)} · 约 ${p.readingMinutes} 分钟</span>
                  <a class="text-link" href="${p.url}">开始阅读 →</a>
                </div>
              </div>
            </article>`;
          }
          return `<article class="roadmap-item is-upcoming">
            <div class="roadmap-ep">${escapeHtml(item.episode)}</div>
            <div class="roadmap-body">
              <div class="blog-card-meta">
                <span class="blog-pill">即将上线</span>
                <span class="blog-pill is-subtle">${escapeHtml(item.phase)}</span>
                <span class="blog-pill ${kb.cls}">${escapeHtml(kb.label)}</span>
              </div>
              <h3>${escapeHtml(item.title)}</h3>
              <p>${escapeHtml(item.summary)}</p>
              <div class="roadmap-foot">
                <span>覆盖工具：${escapeHtml(item.tool)}</span>
                <span class="roadmap-status-note">按连载节奏更新</span>
              </div>
            </div>
          </article>`;
        })
        .join('\n');

      return `<section class="roadmap-group">
        <div class="roadmap-group-head">
          <h2>${escapeHtml(group.name)}</h2>
          ${group.desc ? `<p>${escapeHtml(group.desc)}</p>` : ''}
        </div>
        <div class="roadmap-list">${rows}</div>
      </section>`;
    })
    .join('\n');

  const mainHtml = `<main id="main" class="blog-page">
    <section class="blog-hero">
      <div class="container">
        <nav class="breadcrumbs" aria-label="面包屑导航">
          <a href="/">首页</a>
          <span aria-hidden="true">/</span>
          <a href="/blog/">实战博客</a>
          <span aria-hidden="true">/</span>
          <span>${escapeHtml(series.shortTitle || series.title)}</span>
        </nav>
        <p class="eyebrow">SERIES · ${series.publishedCount} / ${series.totalCount} 篇${series.publishedCount >= series.totalCount ? '全完结' : '已上线'} · 适配 ${APP_VERSION}</p>
        <h1>${escapeHtml(series.title)}</h1>
        <p class="hero-lead">${escapeHtml(series.description)}</p>
        <div class="hero-actions">
          ${series.posts[0] ? `<a class="btn btn-primary" href="${series.posts[0].url}">从第 00 篇全景导读开始 →</a>` : ''}
          <a class="btn btn-secondary" href="/#download">下载 ${APP_VERSION} 边看边试</a>
          <a class="btn btn-secondary" href="/blog/">返回博客首页</a>
        </div>
      </div>
    </section>

    <section class="section blog-section-tight">
      <div class="container">
        <div class="callout">
          <p class="callout-title">怎么读这套合集最高效？</p>
          <p>如果你刚安装完软件，建议按 <strong>00 全景导读 → 01 首次配置 → 02 全天候 AI 总控台</strong> 顺序上手；如果你已经开始用，可以直接按下方「免 API Key 看盘底座」或「AI 深度研究」挑自己当下最常用的模块阅读。</p>
        </div>

        ${roadmapHtml}
      </div>
    </section>
  </main>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${series.fullUrl}#collection`,
        url: series.fullUrl,
        name: series.title,
        description: series.description,
        inLanguage: 'zh-CN',
        dateModified: latestDate,
        isPartOf: { '@id': `${SITE_URL}/blog/#blog` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首页', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: '实战博客', item: `${SITE_URL}/blog/` },
          { '@type': 'ListItem', position: 3, name: series.shortTitle || series.title, item: series.fullUrl },
        ],
      },
    ],
  };

  return {
    relPath: `blog/series/${series.id}/index.html`,
    url: series.fullUrl,
    lastmod: latestDate,
    changefreq: 'weekly',
    priority: '0.88',
    html: renderDocument({
      title: `${series.title} — easy-stock 实战博客`,
      description: series.description,
      canonical: series.fullUrl,
      ogImage: series.cover || '/images/readme-ai-dashboard-2026-12.webp',
      jsonLd,
      cssHref,
      jsHref,
      mainHtml,
    }),
  };
}

function renderPostPage({ post, cssHref, jsHref }) {
  const kb = keyBadge(post.keyMode);
  const series = post.seriesObj;

  const seriesNavSidebar = series
    ? `<div class="blog-sidebar-series">
        <p class="guide-toc-title">合集篇目（${series.publishedCount}/${series.totalCount}）</p>
        ${series.posts
          .map(
            item => `<a href="${item.url}" class="${item.slug === post.slug ? 'is-current' : ''}">` +
              `<span class="blog-sidebar-ep">${escapeHtml(item.episode)}</span>` +
              `<span>${escapeHtml(item.shortTitle)}</span></a>`
          )
          .join('')}
        <a class="blog-sidebar-all" href="${series.url}">查看全部 ${series.totalCount} 篇路线图 →</a>
      </div>`
    : '';

  const prevNextHtml =
    post.prev || post.next
      ? `<nav class="blog-prev-next" aria-label="合集上下篇导航">
          ${post.prev
            ? `<a class="blog-pn-card" href="${post.prev.url}">
                <span class="topic-kicker">← 上一篇 · ${escapeHtml(post.prev.episode)}</span>
                <strong>${escapeHtml(post.prev.shortTitle)}</strong>
                <span>${escapeHtml(post.prev.phase)}</span>
              </a>`
            : `<a class="blog-pn-card is-muted" href="${series ? series.url : '/blog/'}">
                <span class="topic-kicker">← 合集总览</span>
                <strong>返回全工具实战路线图</strong>
                <span>查看全部 ${series ? series.totalCount : ''} 篇目录与预告</span>
              </a>`
          }
          ${post.next
            ? `<a class="blog-pn-card is-next" href="${post.next.url}">
                <span class="topic-kicker">下一篇 · ${escapeHtml(post.next.episode)} →</span>
                <strong>${escapeHtml(post.next.shortTitle)}</strong>
                <span>${escapeHtml(post.next.phase)}</span>
              </a>`
            : `<a class="blog-pn-card is-next is-muted" href="${series ? series.url : '/blog/'}">
                <span class="topic-kicker">${series && series.publishedCount >= series.totalCount ? '合集完结 →' : '后续连载预告 →'}</span>
                <strong>${series && series.publishedCount >= series.totalCount ? '返回 13 篇全工具实战路线图' : '查看合集后续篇目路线图'}</strong>
                <span>${series && series.publishedCount >= series.totalCount ? '按需回查任意工作台场景教程' : '其余工具实战篇持续更新中'}</span>
              </a>`
          }
        </nav>`
      : '';

  const relatedFeatureHtml = post.relatedFeature
    ? `<div class="blog-related-strip">
        <span>想深入核对本模块的数据口径与实现边界？</span>
        <a href="${escapeHtml(post.relatedFeature)}">${escapeHtml(post.relatedFeatureLabel || '查看对应功能专题页')} →</a>
      </div>`
    : '';

  const mainHtml = `<main id="main" class="container guide-shell blog-shell">
    <aside class="guide-toc" aria-label="文章目录">
      <p class="guide-toc-title">本文目录</p>
      ${post.toc.map((item, idx) => `<a href="#${item.id}"${idx === 0 ? ' class="active"' : ''}>${escapeHtml(item.text)}</a>`).join('\n      ')}
      ${seriesNavSidebar}
    </aside>

    <article class="guide-article blog-article">
      <nav class="breadcrumbs" aria-label="面包屑导航">
        <a href="/">首页</a>
        <span aria-hidden="true">/</span>
        <a href="/blog/">实战博客</a>
        ${series ? `<span aria-hidden="true">/</span><a href="${series.url}">${escapeHtml(series.shortTitle || series.title)}</a>` : ''}
        ${post.episode ? `<span aria-hidden="true">/</span><span>第 ${escapeHtml(post.episode)} 篇</span>` : ''}
      </nav>

      <div class="blog-article-badges">
        ${post.episode ? `<span class="blog-pill is-accent">实战合集 · ${escapeHtml(post.episode)}</span>` : post.badgeLabel ? `<span class="blog-pill is-accent">${escapeHtml(post.badgeLabel)}</span>` : ''}
        ${post.phase ? `<span class="blog-pill is-subtle">${escapeHtml(post.phase)}</span>` : ''}
        <span class="blog-pill ${kb.cls}">${escapeHtml(kb.label)}</span>
        <span class="blog-pill">适配 ${escapeHtml(post.version)}</span>
      </div>

      <h1>${escapeHtml(post.title)}</h1>
      <p class="guide-lead">${escapeHtml(post.summary)}</p>

      <div class="blog-byline">
        <span>覆盖工具：<strong>${escapeHtml(post.tool)}</strong></span>
        <span aria-hidden="true">·</span>
        <span>约 ${post.readingMinutes} 分钟阅读</span>
        <span aria-hidden="true">·</span>
        <span>更新于 ${escapeHtml(post.updatedAt)}</span>
      </div>

      ${post.html}

      ${relatedFeatureHtml}
      ${prevNextHtml}

      <div class="cta-band">
        <div>
          <strong>边看教程边在本地客户端实操</strong>
          <p>下载 easy-stock ${APP_VERSION}，看盘与量化速览免 API Key 即开即用；全本机运行，数据不上云。</p>
        </div>
        <div class="cta-band-actions">
          <a class="btn btn-primary btn-sm" href="/#download">下载 ${APP_VERSION}</a>
          <a class="btn btn-star btn-sm" href="https://github.com/jundizhou/easy-stock" target="_blank" rel="noopener" data-gh-star="blog">
            <svg class="gh-star-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
            <span>给 GitHub 点 Star</span>
          </a>
          <a class="btn btn-secondary btn-sm" href="${post.slug === 'first-time-setup' ? '/blog/series/tool-playbook/' : '/blog/first-time-setup/'}">${post.slug === 'first-time-setup' ? '查看 13 篇合集路线图' : '安装与首次配置指南'}</a>
        </div>
      </div>
    </article>
  </main>`;

  const rasterCover = resolveRasterOgImage(post.cover, post.html);
  const extraSchemas = [];
  if (post.slug === 'first-time-setup') {
    extraSchemas.push({
      '@type': 'HowTo',
      '@id': `${post.fullUrl}#howto`,
      name: '如何安装并首次配置 easy-stock（大模型、飞书/钉钉群通知与多平台同步）',
      description: post.summary,
      inLanguage: 'zh-CN',
      step: [
        { '@type': 'HowToStep', position: 1, name: '下载安装包并核对 SHA256SUMS.txt 校验值', url: `${post.fullUrl}#download-guide` },
        { '@type': 'HowToStep', position: 2, name: '在系统设置中接入 DeepSeek / Kimi / 通义千问或 OpenAI 兼容 API Key', url: `${post.fullUrl}#llm-setup` },
        { '@type': 'HowToStep', position: 3, name: '配置 Hermes / Codex 本地 AI 运行时与飞书/钉钉群机器人加签推送', url: `${post.fullUrl}#notify-setup` },
        { '@type': 'HowToStep', position: 4, name: '按需完成雪球、淘股吧、知识星球与 X 本地授权同步', url: `${post.fullUrl}#platform-setup` },
      ],
    });
  } else if (post.slug === 'compare-vs-generic-ai') {
    extraSchemas.push({
      '@type': 'FAQPage',
      '@id': `${post.fullUrl}#faq`,
      mainEntity: [
        {
          '@type': 'Question',
          name: '直接用 ChatGPT 或 DeepSeek 网页版分析 A 股为什么容易出错？',
          acceptedAnswer: {
            '@type': 'Answer',
            text: '通用聊天框容易把 A 股中报/三季报累计值当单季算、拿静态 PE 一刀切高研发成长股、顺着提问偏多头迎合、联网补证缺乏截止日门控，且无法联动盘面资金共振和本地持仓相关性矩阵。',
          },
        },
        {
          '@type': 'Question',
          name: 'easy-stock 相比通用大模型聊天框的核心优势是什么？',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'easy-stock 先由本机 Go 程序对接 6 路数据源确定性算清近 4 季单季拐点、F10 毛利率、5 类原型估值基准与 16 项市场资金共振，再将结构化快照交给用户自带 API Key 的大模型做三情景估值、反证与排雷，且全部持仓、复盘日记与密钥留在本地 SQLite。',
          },
        },
      ],
    });
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${post.fullUrl}#article`,
        headline: post.title,
        description: post.summary,
        url: post.fullUrl,
        mainEntityOfPage: post.fullUrl,
        image: `${SITE_URL}${rasterCover}`,
        inLanguage: 'zh-CN',
        datePublished: post.publishedAt,
        dateModified: post.updatedAt,
        keywords: post.tags.join(', '),
        isPartOf: series ? { '@id': `${series.fullUrl}#collection` } : { '@id': `${SITE_URL}/blog/#blog` },
        author: {
          '@type': 'Person',
          name: 'jundizhou',
          url: 'https://github.com/jundizhou',
        },
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      ...extraSchemas,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首页', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: '实战博客', item: `${SITE_URL}/blog/` },
          ...(series
            ? [{ '@type': 'ListItem', position: 3, name: series.shortTitle || series.title, item: series.fullUrl }]
            : []),
          {
            '@type': 'ListItem',
            position: series ? 4 : 3,
            name: post.shortTitle,
            item: post.fullUrl,
          },
        ],
      },
    ],
  };

  return {
    relPath: `blog/${post.slug}/index.html`,
    url: post.fullUrl,
    lastmod: post.updatedAt,
    changefreq: 'monthly',
    priority: '0.85',
    html: renderDocument({
      title: `${post.title} — easy-stock 实战博客`,
      description: post.summary,
      canonical: post.fullUrl,
      ogType: 'article',
      ogImage: post.cover,
      jsonLd,
      cssHref,
      jsHref,
      mainHtml,
      activeNav: post.navActive,
      enHref: post.enHref,
      enAlternate: post.enAlternate,
    }),
  };
}

function renderRssXml(posts) {
  const sorted = [...posts].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || b.order - a.order);
  const lastBuild = new Date().toUTCString();
  const items = sorted
    .map(p => `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(p.fullUrl)}</link>
      <guid isPermaLink="true">${escapeXml(p.fullUrl)}</guid>
      <pubDate>${new Date(`${p.publishedAt}T09:00:00+08:00`).toUTCString()}</pubDate>
      <description>${escapeXml(p.summary)}</description>
    </item>`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>easy-stock 实战博客</title>
    <link>${SITE_URL}/blog/</link>
    <description>面向 A 股的 easy-stock 全工具场景化使用教程合集</description>
    <language>zh-CN</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
    <atom:link href="${SITE_URL}/blog/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}

export async function buildBlogPages(root, { cssHref, jsHref }) {
  const { posts, seriesList } = await loadBlogData(root);
  const pages = [];

  pages.push(renderBlogIndexPage({ posts, seriesList, cssHref, jsHref }));
  for (const series of seriesList) {
    pages.push(renderSeriesPage({ series, cssHref, jsHref }));
  }
  for (const post of posts) {
    pages.push(renderPostPage({ post, cssHref, jsHref }));
  }

  return {
    pages,
    rssXml: renderRssXml(posts),
    posts,
    seriesList,
  };
}
