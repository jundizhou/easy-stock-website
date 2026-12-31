// Theme toggle
const THEME_KEY = 'easy-stock-theme';

function getInitialTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
    const isDark = theme === 'dark';
    btn.setAttribute('aria-pressed', String(isDark));
    const sun = btn.querySelector('.icon-sun');
    const moon = btn.querySelector('.icon-moon');
    if (sun) sun.style.display = isDark ? 'block' : 'none';
    if (moon) moon.style.display = isDark ? 'none' : 'block';
  });
}

applyTheme(getInitialTheme());
document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
  btn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, next);
    applyTheme(next);
  });
});

// Mobile menu drawer
const menuBtn = document.querySelector('[data-mobile-menu-btn]');
const drawer = document.querySelector('[data-mobile-drawer]');
if (menuBtn && drawer) {
  menuBtn.addEventListener('click', () => {
    const open = drawer.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  drawer.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => {
      drawer.classList.remove('open');
      menuBtn.setAttribute('aria-expanded', 'false');
    });
  });
}

// Homepage product video player + chapter jumps + idle prefetch + dual-source fallback
const introVideo = document.querySelector('[data-intro-video]');
const playCover = document.querySelector('[data-video-cover]');
const chapterBtns = Array.from(document.querySelectorAll('[data-chapter-time]'));

if (introVideo) {
  let fallbackTriggered = false;
  const fallbackSrc = introVideo.dataset.fallbackSrc || '';

  const switchToFallback = () => {
    if (fallbackTriggered || !fallbackSrc) return;
    fallbackTriggered = true;
    const resumeTime = introVideo.currentTime || 0;
    const shouldPlay = !introVideo.paused;
    introVideo.querySelectorAll('source').forEach(s => s.remove());
    introVideo.src = fallbackSrc;
    introVideo.preload = 'auto';
    introVideo.load();
    if (shouldPlay) {
      introVideo.addEventListener('loadedmetadata', () => {
        if (resumeTime > 0) introVideo.currentTime = resumeTime;
        introVideo.play().catch(() => {});
      }, { once: true });
    }
  };

  introVideo.addEventListener('error', switchToFallback, true);
  introVideo.querySelectorAll('source').forEach(sourceEl => {
    sourceEl.addEventListener('error', switchToFallback);
  });

  // Gently warm up video buffer once the page is idle (skipping metered Save-Data connections)
  const warmUpVideo = () => {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn?.saveData || conn?.effectiveType === 'slow-2g' || conn?.effectiveType === '2g') return;
    if (introVideo.preload !== 'auto') {
      introVideo.preload = 'auto';
    }
  };
  if (document.readyState === 'complete') {
    setTimeout(warmUpVideo, 600);
  } else {
    window.addEventListener('load', () => {
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(warmUpVideo, { timeout: 1500 });
      } else {
        setTimeout(warmUpVideo, 800);
      }
    }, { once: true });
  }

  const startPlayback = (seekSec = null) => {
    if (playCover) playCover.classList.add('hidden');
    introVideo.controls = true;
    const go = () => {
      if (seekSec !== null) introVideo.currentTime = seekSec;
      introVideo.play().catch(() => {});
    };
    if (introVideo.readyState >= 1) {
      go();
    } else {
      introVideo.preload = 'auto';
      introVideo.addEventListener('loadedmetadata', go, { once: true });
      introVideo.load();
    }
  };

  if (playCover) {
    playCover.addEventListener('click', () => startPlayback());
  }

  introVideo.addEventListener('play', () => {
    if (playCover) playCover.classList.add('hidden');
  });

  chapterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const sec = Number(btn.dataset.chapterTime || 0);
      chapterBtns.forEach(b => b.classList.toggle('active', b === btn));
      startPlayback(sec);
    });
  });

  introVideo.addEventListener('timeupdate', () => {
    if (!chapterBtns.length) return;
    const t = introVideo.currentTime;
    let current = chapterBtns[0];
    for (const btn of chapterBtns) {
      if (t >= Number(btn.dataset.chapterTime || 0)) current = btn;
    }
    chapterBtns.forEach(b => b.classList.toggle('active', b === current));
  });
}

// Workspace horizontal tabs
const wsTabs = Array.from(document.querySelectorAll('[data-ws-target]'));
if (wsTabs.length > 0) {
  wsTabs.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.wsTarget;
      wsTabs.forEach(item => {
        const active = item === btn;
        item.classList.toggle('active', active);
        item.setAttribute('aria-selected', String(active));
        const panel = document.getElementById(item.dataset.wsTarget);
        if (panel) panel.hidden = !active;
      });
      const activePanel = document.getElementById(targetId);
      activePanel?.querySelectorAll('img[loading="lazy"]').forEach(img => {
        img.loading = 'eager';
      });
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
  });
}

// Subview switcher inside workspace
document.querySelectorAll('[data-subview-group]').forEach(group => {
  const buttons = Array.from(group.querySelectorAll('[data-subview-target]'));
  const panel = group.closest('.ws-panel');
  if (!panel) return;
  const images = Array.from(panel.querySelectorAll('[data-subview-img]'));
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.subviewTarget;
      buttons.forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      images.forEach(img => {
        img.hidden = img.dataset.subviewImg !== target;
      });
    });
  });
});

// Highlight user's OS in download list
(function detectOS() {
  const rows = document.querySelectorAll('[data-os]');
  if (!rows.length) return;
  const ua = navigator.userAgent || '';
  const platform = (navigator.userAgentData?.platform || navigator.platform || '').toLowerCase();
  let preferred = '';
  if (platform.includes('win') || ua.includes('Windows')) {
    preferred = 'windows';
  } else if (platform.includes('mac') || ua.includes('Macintosh')) {
    preferred = 'macos-arm64';
  }
  if (!preferred) return;
  rows.forEach(row => row.classList.toggle('recommended', row.dataset.os === preferred));
})();

// Copy buttons
document.querySelectorAll('[data-copy-text]').forEach(btn => {
  btn.addEventListener('click', async () => {
    const text = btn.dataset.copyText || '';
    const original = btn.textContent;
    const copiedLabel = btn.dataset.copiedLabel || 'Copied';
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = copiedLabel;
      setTimeout(() => {
        btn.textContent = original;
      }, 1600);
    } catch {
      // ignore
    }
  });
});

// Lightbox for high-res screenshots
const zoomables = document.querySelectorAll('img[data-lightbox]');
if (zoomables.length > 0) {
  const isZh = document.documentElement.lang.toLowerCase().startsWith('zh');
  const overlay = document.createElement('div');
  overlay.className = 'lightbox';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML = `<button type="button" class="lightbox-close">${isZh ? '关闭' : 'Close'}</button><img src="" alt=""><p class="lightbox-caption"></p>`;
  document.body.appendChild(overlay);

  const closeBtn = overlay.querySelector('.lightbox-close');
  const fullImg = overlay.querySelector('img');
  const caption = overlay.querySelector('.lightbox-caption');
  let trigger = null;

  const close = () => {
    overlay.hidden = true;
    document.body.style.overflow = '';
    trigger?.focus?.();
  };
  const open = img => {
    trigger = img;
    fullImg.src = img.currentSrc || img.src;
    fullImg.alt = img.alt || '';
    caption.textContent = img.dataset.caption || img.alt || '';
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
  };

  zoomables.forEach(img => {
    img.tabIndex = 0;
    img.addEventListener('click', () => open(img));
    img.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open(img);
      }
    });
  });

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', e => {
    if (e.target === overlay) close();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !overlay.hidden) close();
  });
}

// Guide scrollspy
const tocLinks = Array.from(document.querySelectorAll('.guide-toc a[href^="#"]'));
if (tocLinks.length > 0 && 'IntersectionObserver' in window) {
  const sections = tocLinks.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const observer = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const id = entry.target.getAttribute('id');
        tocLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === `#${id}`));
      });
    },
    { rootMargin: '-18% 0px -65% 0px' }
  );
  sections.forEach(s => observer.observe(s));
}

// Blog filter buttons
const blogFilterBar = document.querySelector('[data-blog-filter-bar]');
if (blogFilterBar) {
  const filterBtns = Array.from(blogFilterBar.querySelectorAll('[data-blog-filter]'));
  const cards = Array.from(document.querySelectorAll('[data-blog-card]'));
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const selected = btn.dataset.blogFilter || '全部';
      filterBtns.forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      cards.forEach(card => {
        const tags = (card.dataset.blogFilters || '').split('|');
        card.hidden = selected !== '全部' && !tags.includes(selected);
      });
    });
  });
}

// First-party, cookie-free analytics collector (/api/collect)
(function initFirstPartyAnalytics() {
  const path = window.location.pathname || '/';
  if (path.startsWith('/admin/') || navigator.webdriver) return;

  const params = new URLSearchParams(window.location.search);
  const utmSource = params.get('utm_source') || '';
  const utmMedium = params.get('utm_medium') || '';
  const utmCampaign = params.get('utm_campaign') || '';
  const lang = document.documentElement.lang || '';

  function sendEvent(eventType, target = '', extra = {}) {
    const payload = JSON.stringify({
      t: eventType,
      p: path,
      k: target,
      r: document.referrer || '',
      us: utmSource,
      um: utmMedium,
      uc: utmCampaign,
      l: lang,
      ...extra,
    });
    try {
      if (navigator.sendBeacon) {
        const blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' });
        if (navigator.sendBeacon('/api/collect', blob)) return;
      }
      fetch('/api/collect', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    } catch {
      // silent failure: analytics must never disrupt user experience
    }
  }

  const seenOnce = new Set();
  function sendOnce(eventType, target = '') {
    const key = `${eventType}:${target}`;
    if (seenOnce.has(key)) return;
    seenOnce.add(key);
    sendEvent(eventType, target);
  }

  // 1. Pageview
  sendEvent('pageview');

  // 2. Active dwell time & max scroll depth (at most 1 beacon per page load)
  let visibleSince = document.visibilityState === 'visible' ? Date.now() : 0;
  let activeMs = 0;
  let maxScrollPct = 0;
  let engageSent = false;

  const updateScroll = () => {
    const docH = Math.max(1, document.documentElement.scrollHeight);
    const pct = Math.min(100, Math.round(((window.scrollY + window.innerHeight) / docH) * 100));
    if (pct > maxScrollPct) maxScrollPct = pct;
  };
  updateScroll();
  let scrollTick = false;
  window.addEventListener(
    'scroll',
    () => {
      if (scrollTick) return;
      scrollTick = true;
      requestAnimationFrame(() => {
        scrollTick = false;
        updateScroll();
      });
    },
    { passive: true }
  );

  const flushEngage = force => {
    if (engageSent) return;
    const now = Date.now();
    if (visibleSince > 0) {
      activeMs += Math.max(0, now - visibleSince);
      visibleSince = document.visibilityState === 'visible' ? now : 0;
    }
    updateScroll();
    const sec = Math.min(3600, Math.round(activeMs / 1000));
    if (!force && sec < 3) return;
    if (sec < 1 && maxScrollPct < 15) return;
    engageSent = true;
    sendEvent('page_engage', '', { d: Math.max(1, sec), s: maxScrollPct });
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushEngage(false);
    } else if (!engageSent) {
      visibleSince = Date.now();
    }
  });
  window.addEventListener('pagehide', () => flushEngage(true));

  // 3. Download, GitHub Star & Outbound click delegation
  document.addEventListener('click', event => {
    const link = event.target?.closest?.('a[href]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (!href || href.startsWith('#')) return;

    const starPos = link.dataset.ghStar || '';
    if (starPos) {
      sendEvent('outbound_click', `github-star-${starPos}`);
      return;
    }

    const lower = href.toLowerCase();
    if (lower.includes('macos-arm64.dmg')) {
      sendEvent('download_click', 'macos-arm64');
    } else if (lower.includes('macos-x64.dmg')) {
      sendEvent('download_click', 'macos-x64');
    } else if (lower.includes('windows-x64-setup.exe')) {
      sendEvent('download_click', 'windows-x64');
    } else if (lower.includes('sha256sums.txt')) {
      sendEvent('download_click', 'sha256');
    } else if (lower.includes('gitee.com/zhoujundi/easy-stock/releases')) {
      sendEvent('download_click', 'gitee-releases');
    } else if (lower.includes('github.com/jundizhou/easy-stock/releases')) {
      sendEvent('download_click', 'github-releases');
    } else if (lower.includes('github.com/jundizhou/easy-stock')) {
      sendEvent('outbound_click', 'github-repo');
    } else if (lower.includes('qm.qq.com')) {
      sendEvent('outbound_click', 'qq-group');
    } else if (lower.includes('gitee.com/zhoujundi/easy-stock')) {
      sendEvent('outbound_click', 'gitee-repo');
    } else if (lower.includes('zhuanlan.zhihu.com')) {
      sendEvent('outbound_click', 'zhihu-article');
    }
  });

  // 4. Homepage video engagement
  if (introVideo) {
    let playTracked = false;
    introVideo.addEventListener('play', () => {
      if (playTracked) return;
      playTracked = true;
      sendEvent('video_play', 'intro-video');
    });
    chapterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        sendEvent('video_chapter', `chapter-${btn.dataset.chapterTime || '0'}`);
      });
    });
  }

  // 5. Workspace feature tabs & subviews interest
  wsTabs.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.wsTarget || '';
      if (targetId) sendOnce('ws_tab', targetId);
    });
  });
  document.querySelectorAll('[data-subview-target]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.subviewTarget || '';
      if (target) sendOnce('ws_tab', `sub:${target}`);
    });
  });

  // 6. Screenshot lightbox interest
  zoomables.forEach(img => {
    img.addEventListener('click', () => {
      const rawSrc = img.getAttribute('src') || img.currentSrc || '';
      const name = rawSrc.split('/').pop()?.split('?')[0] || '';
      if (name) sendOnce('lightbox_open', name);
    });
  });

  // 7. FAQ accordion opens
  document.querySelectorAll('details.faq-item').forEach(item => {
    item.addEventListener('toggle', () => {
      if (!item.open) return;
      const summary = item.querySelector('summary')?.textContent?.trim() || '';
      if (summary) sendOnce('faq_open', summary.slice(0, 60));
    });
  });

  // 8. Blog category filter interest
  if (blogFilterBar) {
    blogFilterBar.querySelectorAll('[data-blog-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        const selected = (btn.dataset.blogFilter || '').trim();
        if (selected && selected !== '全部') sendOnce('blog_filter', selected);
      });
    });
  }

  // 9. Download section viewport exposure (funnel high-intent step)
  const downloadSection = document.getElementById('download');
  if (downloadSection && 'IntersectionObserver' in window) {
    const dlObserver = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          sendOnce('download_view', 'download-section');
          dlObserver.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    dlObserver.observe(downloadSection);
  }

  // 10. Blog read completion (fires once when reader reaches bottom nav/CTA)
  const blogArticle = document.querySelector('.blog-article');
  const endSentinel = blogArticle?.querySelector('.blog-prev-next, .cta-band');
  if (blogArticle && endSentinel && 'IntersectionObserver' in window) {
    let readTracked = false;
    const readObserver = new IntersectionObserver(
      entries => {
        if (readTracked) return;
        if (entries.some(e => e.isIntersecting)) {
          readTracked = true;
          sendEvent('blog_read_complete');
          readObserver.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    readObserver.observe(endSentinel);
  }
})();

// Hydrate live GitHub star counts from edge-cached /api/github-stars (30m session cache)
(function hydrateGithubStars() {
  const nodes = document.querySelectorAll('[data-gh-star-count]');
  if (!nodes.length) return;

  const CACHE_KEY = 'easy_stock_gh_stars_v1';
  const TTL_MS = 30 * 60 * 1000;

  const applyCount = stars => {
    const n = Number(stars || 0);
    if (!Number.isFinite(n) || n <= 0) return;
    const compact = n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
    const exact = n.toLocaleString('en-US');
    nodes.forEach(el => {
      el.textContent = el.dataset.ghStarCount === 'exact' ? exact : compact;
      if (!el.title) el.title = `${exact} Stars`;
    });
  };

  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (raw) {
      const cached = JSON.parse(raw);
      if (cached?.stars && Date.now() - Number(cached.ts || 0) < TTL_MS) {
        applyCount(cached.stars);
        return;
      }
    }
  } catch {
    // ignore storage errors
  }

  fetch('/api/github-stars')
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      if (!data?.stars) return;
      applyCount(data.stars);
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ stars: data.stars, ts: Date.now() }));
      } catch {
        // ignore
      }
    })
    .catch(() => {});
})();
