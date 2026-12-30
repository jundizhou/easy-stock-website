// Theme management (light default, persists user preference, respects system)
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

// Mobile navigation drawer
const menuBtn = document.querySelector('[data-mobile-menu-btn]');
const drawer = document.querySelector('[data-mobile-drawer]');
if (menuBtn && drawer) {
  menuBtn.addEventListener('click', () => {
    const open = drawer.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  drawer.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      drawer.classList.remove('open');
      menuBtn.setAttribute('aria-expanded', 'false');
    });
  });
}

// Hero window view tabs
const heroTabs = Array.from(document.querySelectorAll('[data-hero-view]'));
const heroImages = Array.from(document.querySelectorAll('[data-hero-img]'));
const heroCaption = document.querySelector('[data-hero-caption]');

if (heroTabs.length > 0 && heroImages.length > 0) {
  heroTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.heroView;
      heroTabs.forEach(btn => {
        const active = btn === tab;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      heroImages.forEach(img => {
        const match = img.dataset.heroImg === target;
        img.hidden = !match;
        if (match && heroCaption && img.dataset.caption) {
          heroCaption.textContent = img.dataset.caption;
        }
      });
    });
  });
}

// Six-workspace interactive showcase
const wsTabs = Array.from(document.querySelectorAll('[data-ws-target]'));
if (wsTabs.length > 0) {
  const activateWorkspace = btn => {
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
  };
  wsTabs.forEach(btn => {
    btn.addEventListener('click', () => activateWorkspace(btn));
  });
}

// Subview screenshot switch inside a workspace panel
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

// Highlight recommended OS download card
(function detectOS() {
  const cards = document.querySelectorAll('[data-os]');
  if (!cards.length) return;
  const ua = navigator.userAgent || '';
  const platform = (navigator.userAgentData?.platform || navigator.platform || '').toLowerCase();
  let preferred = '';
  if (platform.includes('win') || ua.includes('Windows')) {
    preferred = 'windows';
  } else if (platform.includes('mac') || ua.includes('Macintosh')) {
    preferred = 'macos-arm64';
  }
  if (!preferred) return;
  cards.forEach(card => {
    card.classList.toggle('recommended', card.dataset.os === preferred);
  });
})();

// Copy buttons (SHA-256 verification commands, etc.)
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
      }, 1800);
    } catch {
      // Fallback ignored gracefully
    }
  });
});

// Fullscreen image lightbox
const zoomableImages = document.querySelectorAll('img[data-lightbox]');
if (zoomableImages.length > 0) {
  const isZh = document.documentElement.lang.toLowerCase().startsWith('zh');
  const overlay = document.createElement('div');
  overlay.className = 'lightbox';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', isZh ? '高清界面大图预览' : 'Screenshot preview');
  overlay.innerHTML = `<button type="button" class="lightbox-close">${isZh ? '关闭 (ESC)' : 'Close (ESC)'}</button><img src="" alt=""><p class="lightbox-caption"></p>`;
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

  zoomableImages.forEach(img => {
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

// Guide page scrollspy
const tocLinks = Array.from(document.querySelectorAll('.guide-toc a[href^="#"]'));
if (tocLinks.length > 0 && 'IntersectionObserver' in window) {
  const sections = tocLinks
    .map(a => document.querySelector(a.getAttribute('href')))
    .filter(Boolean);
  const observer = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const id = entry.target.getAttribute('id');
        tocLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === `#${id}`));
      });
    },
    { rootMargin: '-20% 0px -65% 0px' }
  );
  sections.forEach(s => observer.observe(s));
}
