// Game controller, SVG charts & 900x1200 PNG poster generator for "重生之我在 A 股活过 30 天"
import {
  GAME_CONFIG,
  PERSONAS,
  PHASES,
  SCENARIOS,
  TRAITS,
  evaluateEnding,
  generateQrMatrix,
} from './play-data.js';

const BEST_RECORD_KEY = 'easy_stock_play_best_v1';

// Lightweight first-party analytics reporter matching /api/collect
function trackGameEvent(eventType, target = '') {
  try {
    if (navigator.webdriver) return;
    const params = new URLSearchParams(window.location.search);
    const payload = JSON.stringify({
      t: eventType,
      p: window.location.pathname || '/play/',
      k: String(target || '').slice(0, 100),
      r: document.referrer || '',
      us: params.get('utm_source') || '',
      um: params.get('utm_medium') || '',
      uc: params.get('utm_campaign') || '',
      l: document.documentElement.lang || 'zh-CN',
    });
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
    // non-fatal
  }
}

function esc(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function fmtMoney(n) {
  return `¥${Math.round(n).toLocaleString('zh-CN')}`;
}

function fmtSignedPct(n) {
  const val = Number(n || 0);
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(1)}%`;
}

// DOM refs
const screens = {
  setup: document.querySelector('[data-screen="setup"]'),
  playing: document.querySelector('[data-screen="playing"]'),
  result: document.querySelector('[data-screen="result"]'),
};

const personaGridEl = document.querySelector('[data-persona-grid]');
const traitGridEl = document.querySelector('[data-trait-grid]');
const traitCounterEl = document.querySelector('[data-trait-counter]');
const rerollTraitsBtn = document.querySelector('[data-reroll-traits]');
const startSummaryEl = document.querySelector('[data-start-summary]');
const startGameBtn = document.querySelector('[data-start-game]');
const bestStripEl = document.querySelector('[data-best-strip]');

const hudPhaseEl = document.querySelector('[data-hud-phase]');
const hudRoundEl = document.querySelector('[data-hud-round]');
const hudProgressEl = document.querySelector('[data-hud-progress]');
const hudEquityEl = document.querySelector('[data-hud-equity]');
const hudRetEl = document.querySelector('[data-hud-ret]');
const hudAlphaEl = document.querySelector('[data-hud-alpha]');
const hudDdEl = document.querySelector('[data-hud-dd]');
const hudMindEl = document.querySelector('[data-hud-mind]');
const hudMindFillEl = document.querySelector('[data-hud-mind-fill]');
const hudLensEl = document.querySelector('[data-hud-lens]');

const evStockEl = document.querySelector('[data-ev-stock]');
const evSectorEl = document.querySelector('[data-ev-sector]');
const evMoodEl = document.querySelector('[data-ev-mood]');
const evKlineEl = document.querySelector('[data-ev-kline]');
const evTagsEl = document.querySelector('[data-ev-tags]');
const evHeadlineEl = document.querySelector('[data-ev-headline]');
const useLensBtn = document.querySelector('[data-use-lens]');
const lensHintEl = document.querySelector('[data-lens-hint]');
const lensPillEl = document.querySelector('[data-lens-pill]');
const lensPanelEl = document.querySelector('[data-lens-panel]');
const choicesEl = document.querySelector('[data-choices]');
const outcomeEl = document.querySelector('[data-outcome]');
const equityChartEl = document.querySelector('[data-equity-chart]');
const activeBuildEl = document.querySelector('[data-active-build]');
const logListEl = document.querySelector('[data-log-list]');
const restartMidBtn = document.querySelector('[data-restart-mid]');

const resultHeroEl = document.querySelector('[data-result-hero]');
const resultChartEl = document.querySelector('[data-result-chart]');
const autopsyListEl = document.querySelector('[data-autopsy-list]');
const posterCanvas = document.querySelector('[data-poster-canvas]');
const posterImg = document.querySelector('[data-poster-img]');
const downloadPosterBtn = document.querySelector('[data-download-poster]');
const copyShareBtn = document.querySelector('[data-copy-share]');
const playAgainBtn = document.querySelector('[data-play-again]');

// Setup state
let selectedPersonaId = PERSONAS[0].id;
let offeredTraits = [];
let selectedTraitIds = [];

// Active run state
let run = null;
let lastPosterDataUrl = '';
let lastShareText = '';

function showScreen(name) {
  Object.entries(screens).forEach(([key, el]) => {
    if (el) el.hidden = key !== name;
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getPersona(id) {
  return PERSONAS.find(p => p.id === id) || PERSONAS[0];
}

function getSelectedTraits() {
  return selectedTraitIds.map(id => TRAITS.find(t => t.id === id)).filter(Boolean);
}

function computeModifiers(persona, traits) {
  let lens = persona.lens;
  let mind = persona.mind;
  let profitMult = persona.profitMult;
  let lossMult = persona.lossMult;
  let mindLossMult = persona.mindLossMult;
  let saveBonusRet = 0;
  let saveBonusMind = 0;
  let alphaBonusRet = 0;
  let flatBonusRet = 0;
  let flatBonusMind = 0;
  let maxSingleLoss = -100;

  for (const t of traits) {
    const e = t.effect || {};
    if (e.extraLens) lens += e.extraLens;
    if (e.profitMult) profitMult *= e.profitMult;
    if (e.lossMult) lossMult *= e.lossMult;
    if (e.mindLossMult) mindLossMult *= e.mindLossMult;
    if (e.saveBonusRet) saveBonusRet += e.saveBonusRet;
    if (e.saveBonusMind) saveBonusMind += e.saveBonusMind;
    if (e.alphaBonusRet) alphaBonusRet += e.alphaBonusRet;
    if (e.flatBonusRet) flatBonusRet += e.flatBonusRet;
    if (e.flatBonusMind) flatBonusMind += e.flatBonusMind;
    if (e.maxSingleLoss !== undefined) maxSingleLoss = Math.max(maxSingleLoss, e.maxSingleLoss);
  }

  return {
    lens,
    mind,
    profitMult,
    lossMult,
    mindLossMult,
    saveBonusRet,
    saveBonusMind,
    alphaBonusRet,
    flatBonusRet,
    flatBonusMind,
    maxSingleLoss,
  };
}

function renderBestStrip() {
  try {
    const raw = localStorage.getItem(BEST_RECORD_KEY);
    if (!raw) {
      bestStripEl.hidden = true;
      return;
    }
    const rec = JSON.parse(raw);
    if (!rec || typeof rec.ret !== 'number') return;
    bestStripEl.hidden = false;
    bestStripEl.innerHTML = `<span>本地历史最佳战绩：<strong>${esc(rec.title)}</strong>（收益率 <b class="${rec.ret >= 0 ? 'is-up' : 'is-down'}">${fmtSignedPct(rec.ret)}</b> · 累计重生 ${rec.plays || 1} 局）</span><span>人设：${esc(rec.persona)}</span>`;
  } catch {
    bestStripEl.hidden = true;
  }
}

function saveBestRecord({ ret, title, persona }) {
  try {
    let prev = { ret: -999, plays: 0 };
    const raw = localStorage.getItem(BEST_RECORD_KEY);
    if (raw) prev = JSON.parse(raw) || prev;
    const plays = (prev.plays || 0) + 1;
    const next = ret >= (prev.ret ?? -999) ? { ret, title, persona, plays } : { ...prev, plays };
    localStorage.setItem(BEST_RECORD_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

function renderSetup() {
  personaGridEl.innerHTML = PERSONAS.map(p => {
    const sel = p.id === selectedPersonaId;
    return `<button type="button" class="play-persona-btn${sel ? ' is-selected' : ''}" data-pick-persona="${p.id}" aria-pressed="${sel}">
      <span class="play-persona-top">
        <strong>${esc(p.name)}</strong>
        <span class="play-persona-badge">${esc(p.badge)}</span>
      </span>
      <span class="play-persona-desc">${esc(p.desc)}</span>
    </button>`;
  }).join('');

  personaGridEl.querySelectorAll('[data-pick-persona]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedPersonaId = btn.dataset.pickPersona;
      renderSetup();
    });
  });

  traitGridEl.innerHTML = offeredTraits.map(t => {
    const sel = selectedTraitIds.includes(t.id);
    return `<button type="button" class="play-trait-btn${sel ? ' is-selected' : ''}" data-pick-trait="${t.id}" aria-pressed="${sel}">
      <span class="play-trait-top">
        <strong>${esc(t.name)}</strong>
        <span>${esc(t.tag)}</span>
      </span>
      <span class="play-trait-desc">${esc(t.desc)}</span>
    </button>`;
  }).join('');

  traitGridEl.querySelectorAll('[data-pick-trait]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.pickTrait;
      if (selectedTraitIds.includes(id)) {
        selectedTraitIds = selectedTraitIds.filter(x => x !== id);
      } else {
        if (selectedTraitIds.length >= 2) selectedTraitIds.shift();
        selectedTraitIds.push(id);
      }
      renderSetup();
    });
  });

  traitCounterEl.textContent = `(已选 ${selectedTraitIds.length}/2)`;
  const mods = computeModifiers(getPersona(selectedPersonaId), getSelectedTraits());
  startSummaryEl.textContent = `起始本金 ${fmtMoney(GAME_CONFIG.initialCash)} · 心态 ${mods.mind} · easy-stock 透视镜 ${mods.lens} 次`;
  renderBestStrip();
}

function rollTraitPool() {
  offeredTraits = shuffle(TRAITS).slice(0, 6);
  selectedTraitIds = offeredTraits.slice(0, 2).map(t => t.id);
  renderSetup();
}

function buildRunDeck() {
  const deck = [];
  for (const ph of PHASES) {
    const candidates = shuffle(SCENARIOS.filter(s => s.phase === ph.id));
    deck.push(...candidates.slice(0, GAME_CONFIG.roundsPerPhase));
  }
  return deck;
}

// Mini SVG candlestick chart (A-share red = up, green = down)
function renderMiniKline(container, candles = []) {
  if (!candles.length) {
    container.innerHTML = '';
    return;
  }
  const W = 160;
  const H = 60;
  const pad = 6;
  const lows = candles.map(c => c[2]);
  const highs = candles.map(c => c[1]);
  const minP = Math.min(...lows);
  const maxP = Math.max(...highs);
  const span = Math.max(0.5, maxP - minP);
  const yAt = p => pad + (1 - (p - minP) / span) * (H - pad * 2);
  const step = (W - pad * 2) / candles.length;
  const bodyW = Math.max(6, step * 0.54);

  const els = candles.map((c, idx) => {
    const [o, h, l, cl] = c;
    const isUp = cl >= o;
    const color = isUp ? 'var(--up)' : 'var(--down)';
    const x = pad + idx * step + step / 2;
    const yTop = yAt(Math.max(o, cl));
    const yBot = yAt(Math.min(o, cl));
    const bodyH = Math.max(2, yBot - yTop);
    return `<line x1="${x.toFixed(1)}" y1="${yAt(h).toFixed(1)}" x2="${x.toFixed(1)}" y2="${yAt(l).toFixed(1)}" stroke="${color}" stroke-width="1.3" />` +
      `<rect x="${(x - bodyW / 2).toFixed(1)}" y="${yTop.toFixed(1)}" width="${bodyW.toFixed(1)}" height="${bodyH.toFixed(1)}" rx="1" fill="${color}" />`;
  });

  container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="近期 K 线走势">
    <line x1="${pad}" y1="${(H / 2).toFixed(1)}" x2="${W - pad}" y2="${(H / 2).toFixed(1)}" stroke="var(--line)" stroke-dasharray="2 2" stroke-width="1" />
    ${els.join('')}
  </svg>`;
}

// Equity curve vs CSI benchmark SVG
function renderEquitySvg(container, history, benchHistory) {
  const W = 440;
  const H = 160;
  const pad = { top: 14, right: 14, bottom: 24, left: 42 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const allVals = [...history, ...benchHistory, 100];
  const minV = Math.min(...allVals) - 4;
  const maxV = Math.max(...allVals) + 4;
  const span = Math.max(10, maxV - minV);
  const totalSlots = Math.max(GAME_CONFIG.totalRounds, history.length - 1);

  const xAt = idx => pad.left + (idx / totalSlots) * plotW;
  const yAt = v => pad.top + (1 - (v - minV) / span) * plotH;

  const zeroY = yAt(100);
  const youPts = history.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
  const benchPts = benchHistory.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
  const lastVal = history[history.length - 1];
  const lineColor = lastVal >= 100 ? 'var(--up)' : 'var(--down)';
  container
    .closest('.play-side-card, .play-panel-card')
    ?.querySelector('.lg-you')
    ?.classList.toggle('is-down-bg', lastVal < 100);

  const ticks = [minV + 2, 100, maxV - 2];
  const grid = ticks.map(t => {
    const y = yAt(t);
    const pct = t - 100;
    const lbl = pct === 0 ? '0%' : `${pct > 0 ? '+' : ''}${Math.round(pct)}%`;
    return `<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(1)}" stroke="${t === 100 ? 'var(--line-strong)' : 'var(--line)'}" stroke-dasharray="${t === 100 ? '3 2' : '0'}" stroke-width="1" />` +
      `<text x="${pad.left - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="var(--text-3)" font-size="10" font-family="var(--font-mono)">${lbl}</text>`;
  });

  const lastX = xAt(history.length - 1);
  const lastY = yAt(lastVal);

  container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="净值走势对比图">
    ${grid.join('')}
    <polyline points="${benchPts}" fill="none" stroke="var(--text-3)" stroke-width="1.6" stroke-dasharray="4 3" />
    <polyline points="${youPts}" fill="none" stroke="${lineColor}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" />
    <circle cx="${lastX.toFixed(1)}" cy="${lastY.toFixed(1)}" r="4" fill="${lineColor}" stroke="var(--surface)" stroke-width="1.8" />
    <text x="${pad.left}" y="${H - 6}" fill="var(--text-3)" font-size="10" font-family="var(--font-mono)">Day 1</text>
    <text x="${W - pad.right}" y="${H - 6}" text-anchor="end" fill="var(--text-3)" font-size="10" font-family="var(--font-mono)">Day 30</text>
  </svg>`;
}

function updateHud() {
  const idx = Math.min(run.roundIdx, run.deck.length - 1);
  const sc = run.deck[idx];
  const ph = PHASES.find(p => p.id === sc.phase) || PHASES[0];
  const retPct = (run.nav - 100);
  const benchRetPct = (run.benchNav - 100);
  const alpha = retPct - benchRetPct;

  hudPhaseEl.textContent = `阶段 ${ph.id} · ${ph.name}（${ph.days}）`;
  hudRoundEl.textContent = `回合 ${Math.min(run.roundIdx + 1, GAME_CONFIG.totalRounds)} / ${GAME_CONFIG.totalRounds}`;
  hudProgressEl.style.width = `${Math.round(((run.roundIdx + (run.roundResolved ? 1 : 0.35)) / GAME_CONFIG.totalRounds) * 100)}%`;

  hudEquityEl.textContent = fmtMoney((run.nav / 100) * GAME_CONFIG.initialCash);
  hudEquityEl.className = `play-metric-val ${retPct > 0 ? 'is-up' : retPct < 0 ? 'is-down' : ''}`;
  hudRetEl.textContent = fmtSignedPct(retPct);
  hudRetEl.className = retPct > 0 ? 'is-up' : retPct < 0 ? 'is-down' : '';

  hudAlphaEl.textContent = fmtSignedPct(alpha);
  hudAlphaEl.className = `play-metric-val ${alpha > 0 ? 'is-up' : alpha < 0 ? 'is-down' : ''}`;
  hudDdEl.textContent = `最大回撤 ${run.maxDrawdown.toFixed(1)}%`;

  hudMindEl.textContent = `${run.mind} / 100`;
  hudMindFillEl.style.width = `${Math.max(0, Math.min(100, run.mind))}%`;
  hudMindFillEl.classList.toggle('is-low', run.mind <= 30);

  hudLensEl.textContent = `${run.lensLeft} 次`;

  renderEquitySvg(equityChartEl, run.navHistory, run.benchHistory);
}

function renderActiveBuild() {
  const chips = [
    `<span class="play-chip is-live">${esc(run.persona.name)}</span>`,
    ...run.traits.map(t => `<span class="play-chip">${esc(t.name)}</span>`),
  ];
  activeBuildEl.innerHTML = chips.join('');
}

function renderLog() {
  if (run.logs.length === 0) {
    logListEl.innerHTML = '<li class="play-log-empty">开盘第一回合，等待你的第一笔决策…</li>';
    return;
  }
  logListEl.innerHTML = [...run.logs]
    .reverse()
    .map(item => {
      const cls = item.ret > 0 ? 'is-up' : item.ret < 0 ? 'is-down' : '';
      return `<li class="play-log-item">
        <span><b>#${item.round}</b> ${esc(item.stock.split('·')[0].trim())} · ${esc(item.choiceLabel)}${item.usedLens ? ' 🔍' : ''}</span>
        <strong class="${cls}" style="font-family:var(--font-mono);flex-shrink:0">${fmtSignedPct(item.ret)}</strong>
      </li>`;
    })
    .join('');
}

function renderCurrentRound() {
  const sc = run.deck[run.roundIdx];
  run.roundResolved = false;
  run.lensOpenThisRound = false;

  updateHud();
  evStockEl.textContent = sc.stock;
  evSectorEl.textContent = sc.sector;
  evMoodEl.textContent = `盘面状态：${sc.mood}`;
  renderMiniKline(evKlineEl, sc.candles);
  evTagsEl.innerHTML = sc.surfaceTags.map(t => `<span class="play-surface-tag">${esc(t)}</span>`).join('');
  evHeadlineEl.textContent = sc.headline;

  // Lens button state
  lensPanelEl.hidden = true;
  lensPanelEl.innerHTML = '';
  useLensBtn.hidden = false;
  useLensBtn.disabled = run.lensLeft <= 0;
  lensPillEl.textContent = run.lensLeft > 0 ? `剩余 ${run.lensLeft} 次` : '次数已用完';
  lensHintEl.textContent = run.lensLeft > 0
    ? `调取「${sc.lens.module}」看穿底牌`
    : '本局透视镜已用尽，现在全凭你的真实投研经验决策';

  // Choices
  choicesEl.innerHTML = sc.choices
    .map(
      (c, i) => `<button type="button" class="play-choice-btn" data-choice-idx="${i}">
        <span class="play-choice-main">
          <strong>${esc(c.label)}</strong>
          <small>${esc(c.sub)}</small>
        </span>
        <span class="play-choice-arrow">→</span>
      </button>`
    )
    .join('');

  choicesEl.querySelectorAll('[data-choice-idx]').forEach(btn => {
    btn.addEventListener('click', () => handleChoice(Number(btn.dataset.choiceIdx)));
  });

  outcomeEl.hidden = true;
  outcomeEl.innerHTML = '';
}

function revealLens() {
  if (!run || run.roundResolved || run.lensOpenThisRound || run.lensLeft <= 0) return;
  const sc = run.deck[run.roundIdx];
  run.lensLeft -= 1;
  run.lensUsed += 1;
  run.lensOpenThisRound = true;
  trackGameEvent('game_tool_use', sc.id);

  useLensBtn.hidden = true;
  lensPanelEl.hidden = false;
  lensPanelEl.className = `play-lens-panel${sc.lens.tone === 'danger' ? ' is-danger' : sc.lens.tone === 'caution' ? ' is-caution' : ''}`;
  lensPanelEl.innerHTML = `
    <div class="play-lens-panel-head">
      <span class="play-lens-mod">🔍 ${esc(sc.lens.module)}</span>
      <span class="play-lens-verdict">${esc(sc.lens.verdict)}</span>
    </div>
    <ul class="play-lens-bullets">
      ${sc.lens.bullets.map(b => `<li>${esc(b)}</li>`).join('')}
    </ul>
  `;
  updateHud();
}

function handleChoice(choiceIdx) {
  if (!run || run.roundResolved) return;
  const sc = run.deck[run.roundIdx];
  const ch = sc.choices[choiceIdx];
  if (!ch) return;

  run.roundResolved = true;
  const mods = run.mods;

  // Apply persona & trait modifiers cleanly
  let actualRet = ch.ret;
  let actualMind = ch.mind;
  const bonusNotes = [];

  if (actualRet > 0) {
    actualRet *= mods.profitMult;
    if (ch.tag === 'alpha_hit' && mods.alphaBonusRet) {
      actualRet += mods.alphaBonusRet;
      bonusNotes.push(`主升浪嗅觉 +${mods.alphaBonusRet}%`);
    }
    if (ch.tag === 'risk_save' && mods.saveBonusRet) {
      actualRet += mods.saveBonusRet;
      actualMind += mods.saveBonusMind;
      bonusNotes.push(`反买直觉 +${mods.saveBonusRet}%`);
    }
    if (ch.ret <= 0.8 && mods.flatBonusRet) {
      actualRet += mods.flatBonusRet;
      actualMind += mods.flatBonusMind;
      bonusNotes.push(`空仓也算赢 +${mods.flatBonusRet}%`);
    }
  } else if (actualRet < 0) {
    actualRet *= mods.lossMult;
    if (actualRet < mods.maxSingleLoss) {
      actualRet = mods.maxSingleLoss;
      bonusNotes.push(`铁血止损封顶 ${mods.maxSingleLoss}%`);
    }
  }

  if (actualMind < 0) {
    actualMind = Math.round(actualMind * mods.mindLossMult);
  }

  actualRet = Number(actualRet.toFixed(1));
  run.nav = Number((run.nav * (1 + actualRet / 100)).toFixed(2));
  run.benchNav = Number((run.benchNav * (1 + sc.benchRet / 100)).toFixed(2));
  if (run.nav > run.peakNav) run.peakNav = run.nav;
  const dd = ((run.peakNav - run.nav) / run.peakNav) * 100;
  if (dd > run.maxDrawdown) run.maxDrawdown = dd;

  run.mind = Math.max(0, Math.min(100, run.mind + actualMind));
  run.navHistory.push(run.nav);
  run.benchHistory.push(run.benchNav);
  run.tagsCount[ch.tag] = (run.tagsCount[ch.tag] || 0) + 1;

  run.logs.push({
    round: run.roundIdx + 1,
    scenario: sc,
    stock: sc.stock,
    choiceLabel: ch.label,
    ret: actualRet,
    mind: actualMind,
    tag: ch.tag,
    usedLens: run.lensOpenThisRound,
    autopsy: ch.autopsy,
    outcome: ch.outcome,
  });

  // Lock choice buttons & mark chosen
  choicesEl.querySelectorAll('[data-choice-idx]').forEach((btn, idx) => {
    btn.disabled = true;
    btn.classList.toggle('is-picked', idx === choiceIdx);
  });
  useLensBtn.disabled = true;

  const isMindZero = run.mind <= 0;
  const isFinal = run.roundIdx >= GAME_CONFIG.totalRounds - 1 || isMindZero;
  const outcomeTone = actualRet > 0.8 ? 'is-profit' : actualRet < -0.5 ? 'is-loss' : '';

  outcomeEl.hidden = false;
  outcomeEl.className = `play-outcome ${outcomeTone}`;
  outcomeEl.innerHTML = `
    <div class="play-outcome-head">
      <span class="play-outcome-delta ${actualRet > 0 ? 'is-up' : actualRet < 0 ? 'is-down' : ''}">
        本回合净值 ${fmtSignedPct(actualRet)}
      </span>
      <span class="play-outcome-meta">
        心态 ${actualMind >= 0 ? `+${actualMind}` : actualMind} · 同期大盘 ${fmtSignedPct(sc.benchRet)}${bonusNotes.length ? ` · ${esc(bonusNotes.join(' / '))}` : ''}
      </span>
    </div>
    <p class="play-outcome-text">${esc(ch.outcome)}</p>
    <p class="play-outcome-tip"><strong>投研复盘点（${esc(sc.lens.module)}）：</strong>${esc(ch.autopsy)}</p>
    <button type="button" class="btn btn-primary play-next-btn" data-next-round>
      ${isMindZero ? '心态归零！查看破防结算与战绩海报 →' : isFinal ? '30 天收官！查看投研验尸报告与战绩海报 →' : `进入下一交易日（回合 ${run.roundIdx + 2} / ${GAME_CONFIG.totalRounds}）→`}
    </button>
  `;

  outcomeEl.querySelector('[data-next-round]').addEventListener('click', () => {
    if (isFinal) {
      finishGame(!isMindZero);
    } else {
      run.roundIdx += 1;
      renderCurrentRound();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  updateHud();
  renderLog();
}

function selectAutopsyItems(logs) {
  // Pick up to 3 most impactful rounds (worst blowup + best win + biggest remaining swing)
  const sortedBySwing = [...logs].sort((a, b) => Math.abs(b.ret) - Math.abs(a.ret));
  const picked = [];
  const worst = [...logs].sort((a, b) => a.ret - b.ret)[0];
  const best = [...logs].sort((a, b) => b.ret - a.ret)[0];
  if (worst && worst.ret < 0) picked.push(worst);
  if (best && best.ret > 0 && best !== worst) picked.push(best);
  for (const item of sortedBySwing) {
    if (picked.length >= 3) break;
    if (!picked.includes(item)) picked.push(item);
  }
  return picked;
}

// ============================================================================
// Pure-frontend 900 x 1200 (3:4) High-Res Shareable Poster PNG Generator
// ============================================================================
function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const chars = Array.from(text);
  let line = '';
  let linesDrawn = 0;
  for (let i = 0; i < chars.length; i += 1) {
    const test = line + chars[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      linesDrawn += 1;
      if (linesDrawn >= maxLines) {
        ctx.fillText(line.slice(0, -1) + '…', x, y);
        return y + lineHeight;
      }
      ctx.fillText(line, x, y);
      line = chars[i];
      y += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

function renderSharePoster({ ending, totalRet, benchRet, finalCash, autopsy }) {
  const ctx = posterCanvas.getContext('2d');
  const W = 900;
  const H = 1200;
  const fontSans = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, sans-serif';
  const fontMono = 'ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';

  // Background paper
  ctx.fillStyle = '#faf9f6';
  ctx.fillRect(0, 0, W, H);

  // Subtle top accent bar
  const isUp = totalRet >= 0;
  ctx.fillStyle = isUp ? '#c8372d' : '#18794e';
  ctx.fillRect(0, 0, W, 12);

  // Header brand
  ctx.fillStyle = '#1b5e46';
  ctx.font = `700 20px ${fontMono}`;
  ctx.fillText('EASY-STOCK.ORG / PLAY', 54, 68);

  ctx.fillStyle = '#76746e';
  ctx.font = `500 20px ${fontSans}`;
  ctx.textAlign = 'right';
  ctx.fillText('重生之我在 A 股活过 30 天', W - 54, 68);
  ctx.textAlign = 'left';

  // Divider
  ctx.strokeStyle = '#e4e1d8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(54, 92);
  ctx.lineTo(W - 54, 92);
  ctx.stroke();

  // Grade badge + Title
  drawRoundedRect(ctx, 54, 120, 96, 96, 20);
  ctx.fillStyle = '#141413';
  ctx.fill();
  ctx.fillStyle = '#faf9f6';
  ctx.font = `800 44px ${fontMono}`;
  ctx.textAlign = 'center';
  ctx.fillText(ending.grade, 102, 184);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#76746e';
  ctx.font = `600 20px ${fontSans}`;
  ctx.fillText(`人设：${run.persona.name}  ·  词条：${run.traits.map(t => t.name).join(' / ')}`, 174, 146);

  ctx.fillStyle = '#141413';
  ctx.font = `700 40px ${fontSans}`;
  ctx.fillText(ending.title, 174, 202);

  ctx.fillStyle = '#4a4945';
  ctx.font = `400 22px ${fontSans}`;
  drawWrappedText(ctx, ending.tagline, 54, 256, W - 108, 32, 2);

  // KPI box row
  const kpiY = 330;
  const kpiW = (W - 108 - 28) / 3;
  const kpis = [
    { label: '30 天总收益率', val: fmtSignedPct(totalRet), color: isUp ? '#c8372d' : '#18794e' },
    { label: '期末资产（起 10 万）', val: fmtMoney(finalCash), color: '#141413' },
    { label: '最大回撤 / 跑赢大盘', val: `${run.maxDrawdown.toFixed(1)}% / ${fmtSignedPct(totalRet - benchRet)}`, color: '#1b5e46', small: true },
  ];
  kpis.forEach((k, i) => {
    const x = 54 + i * (kpiW + 14);
    drawRoundedRect(ctx, x, kpiY, kpiW, 114, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#e4e1d8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#76746e';
    ctx.font = `500 18px ${fontSans}`;
    ctx.fillText(k.label, x + 20, kpiY + 38);

    ctx.fillStyle = k.color;
    ctx.font = `700 ${k.small ? 24 : 34}px ${fontMono}`;
    ctx.fillText(k.val, x + 20, kpiY + 86);
  });

  // Equity curve card
  const chartBoxY = 468;
  const chartBoxH = 228;
  drawRoundedRect(ctx, 54, chartBoxY, W - 108, chartBoxH, 16);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#e4e1d8';
  ctx.stroke();

  ctx.fillStyle = '#4a4945';
  ctx.font = `600 19px ${fontSans}`;
  ctx.fillText('30 天净值曲线 vs 沪深基准', 78, chartBoxY + 36);

  // Legend
  ctx.fillStyle = isUp ? '#c8372d' : '#18794e';
  ctx.fillRect(W - 270, chartBoxY + 26, 18, 5);
  ctx.fillStyle = '#4a4945';
  ctx.font = `500 17px ${fontSans}`;
  ctx.fillText('你的净值', W - 244, chartBoxY + 34);
  ctx.fillStyle = '#9b978d';
  ctx.fillRect(W - 154, chartBoxY + 26, 18, 4);
  ctx.fillText('大盘', W - 128, chartBoxY + 34);

  // Plot chart lines
  const pLeft = 96;
  const pRight = W - 82;
  const pTop = chartBoxY + 60;
  const pBot = chartBoxY + chartBoxH - 30;
  const allVals = [...run.navHistory, ...run.benchHistory, 100];
  const minV = Math.min(...allVals) - 4;
  const maxV = Math.max(...allVals) + 4;
  const span = Math.max(10, maxV - minV);
  const totalSlots = Math.max(GAME_CONFIG.totalRounds, run.navHistory.length - 1);
  const xAt = idx => pLeft + (idx / totalSlots) * (pRight - pLeft);
  const yAt = v => pTop + (1 - (v - minV) / span) * (pBot - pTop);

  // 0% baseline
  ctx.save();
  ctx.strokeStyle = '#d3cfc4';
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pLeft, yAt(100));
  ctx.lineTo(pRight, yAt(100));
  ctx.stroke();
  ctx.restore();

  // Benchmark line
  ctx.save();
  ctx.strokeStyle = '#9b978d';
  ctx.setLineDash([7, 5]);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  run.benchHistory.forEach((v, i) => {
    if (i === 0) ctx.moveTo(xAt(i), yAt(v));
    else ctx.lineTo(xAt(i), yAt(v));
  });
  ctx.stroke();
  ctx.restore();

  // Player line
  ctx.strokeStyle = isUp ? '#c8372d' : '#18794e';
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  run.navHistory.forEach((v, i) => {
    if (i === 0) ctx.moveTo(xAt(i), yAt(v));
    else ctx.lineTo(xAt(i), yAt(v));
  });
  ctx.stroke();

  // Last dot
  const lx = xAt(run.navHistory.length - 1);
  const ly = yAt(run.navHistory[run.navHistory.length - 1]);
  ctx.beginPath();
  ctx.arc(lx, ly, 7, 0, Math.PI * 2);
  ctx.fillStyle = isUp ? '#c8372d' : '#18794e';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  // Key highlights (2 rounds)
  const highY = 720;
  ctx.fillStyle = '#141413';
  ctx.font = `700 22px ${fontSans}`;
  ctx.fillText('本局高光 / 踩雷战报', 54, highY);

  let curY = highY + 18;
  autopsy.slice(0, 2).forEach(item => {
    drawRoundedRect(ctx, 54, curY, W - 108, 102, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#e4e1d8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#141413';
    ctx.font = `700 21px ${fontSans}`;
    ctx.fillText(`第 ${item.round} 回合 · ${item.stock}（${item.choiceLabel}）`, 76, curY + 38);

    ctx.fillStyle = item.ret >= 0 ? '#c8372d' : '#18794e';
    ctx.font = `700 22px ${fontMono}`;
    ctx.textAlign = 'right';
    ctx.fillText(fmtSignedPct(item.ret), W - 76, curY + 38);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#4a4945';
    ctx.font = `400 18px ${fontSans}`;
    drawWrappedText(ctx, item.autopsy, 76, curY + 72, W - 152, 24, 1);
    curY += 116;
  });

  // Bottom QR & CTA band
  const footY = 988;
  drawRoundedRect(ctx, 54, footY, W - 108, 162, 16);
  ctx.fillStyle = '#141413';
  ctx.fill();

  // Real ISO QR Code on white tile
  const qrMat = generateQrMatrix(GAME_CONFIG.playUrl);
  const qrBoxSize = 128;
  const qrX = W - 54 - 18 - qrBoxSize;
  const qrY = footY + 17;
  drawRoundedRect(ctx, qrX, qrY, qrBoxSize, qrBoxSize, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  const qn = qrMat.length;
  const quiet = 10;
  const modSize = (qrBoxSize - quiet * 2) / qn;
  ctx.fillStyle = '#141413';
  for (let r = 0; r < qn; r += 1) {
    for (let c = 0; c < qn; c += 1) {
      if (qrMat[r][c]) {
        ctx.fillRect(
          qrX + quiet + c * modSize,
          qrY + quiet + r * modSize,
          Math.ceil(modSize),
          Math.ceil(modSize)
        );
      }
    }
  }

  ctx.fillStyle = '#5cb894';
  ctx.font = `700 18px ${fontMono}`;
  ctx.fillText('扫码来挑战 · 测测你能活过第几天', 82, footY + 44);

  ctx.fillStyle = '#faf9f6';
  ctx.font = `700 28px ${fontSans}`;
  ctx.fillText('easy-stock · A 股 AI 投研工作台', 82, footY + 86);

  ctx.fillStyle = '#b4b1a8';
  ctx.font = `400 18px ${fontSans}`;
  ctx.fillText('先算清财报与资金共振，再做判断 · easy-stock.org/play/', 82, footY + 126);

  // Micro disclaimer
  ctx.fillStyle = '#8a877f';
  ctx.font = `400 14px ${fontSans}`;
  ctx.textAlign = 'center';
  ctx.fillText('纯属投研教育与架空市场模拟，不对应真实个股，不构成投资建议', W / 2, H - 18);
  ctx.textAlign = 'left';

  lastPosterDataUrl = posterCanvas.toDataURL('image/png');
  posterImg.src = lastPosterDataUrl;
}

function finishGame(survived) {
  const totalRet = Number((run.nav - 100).toFixed(1));
  const benchRet = Number((run.benchNav - 100).toFixed(1));
  const alpha = totalRet - benchRet;
  const finalCash = (run.nav / 100) * GAME_CONFIG.initialCash;

  const ending = evaluateEnding({
    totalReturnPct: totalRet,
    benchReturnPct: benchRet,
    maxDrawdownPct: run.maxDrawdown,
    mindset: run.mind,
    tagsCount: run.tagsCount,
    lensUsed: run.lensUsed,
    survived,
  });

  saveBestRecord({ ret: totalRet, title: ending.title, persona: run.persona.name });
  trackGameEvent('game_finish', `${ending.code}:${totalRet >= 0 ? 'profit' : 'loss'}`);

  const heroCls = totalRet >= 10 ? 'is-up-hero' : totalRet < 0 || !survived ? 'is-danger-hero' : '';
  resultHeroEl.className = `play-result-hero ${heroCls}`;
  resultHeroEl.innerHTML = `
    <div class="play-result-title-wrap">
      <div class="play-grade-badge">${esc(ending.grade)}</div>
      <div>
        <span class="play-chip">${esc(run.persona.name)} · 透视镜用了 ${run.lensUsed} 次</span>
        <h1>${esc(ending.title)}</h1>
        <p>${esc(ending.tagline)}</p>
      </div>
    </div>
    <div class="play-result-nums">
      <div class="play-result-num">
        <span>30 天总收益</span>
        <strong class="${totalRet >= 0 ? 'is-up' : 'is-down'}">${fmtSignedPct(totalRet)}</strong>
      </div>
      <div class="play-result-num">
        <span>期末总资产</span>
        <strong>${fmtMoney(finalCash)}</strong>
      </div>
      <div class="play-result-num">
        <span>跑赢大盘 / 最大回撤</span>
        <strong class="${alpha >= 0 ? 'is-up' : 'is-down'}">${fmtSignedPct(alpha)} <small style="font-size:13px;color:var(--text-3)">/ ${run.maxDrawdown.toFixed(1)}%</small></strong>
      </div>
    </div>
  `;

  renderEquitySvg(resultChartEl, run.navHistory, run.benchHistory);

  const autopsy = selectAutopsyItems(run.logs);
  autopsyListEl.innerHTML = autopsy
    .map(
      item => `<div class="play-autopsy-item">
        <div class="play-autopsy-head">
          <strong>第 ${item.round} 回合 · ${esc(item.stock)}（你选了：${esc(item.choiceLabel)}）</strong>
          <strong class="${item.ret >= 0 ? 'is-up' : 'is-down'}" style="font-family:var(--font-mono)">${fmtSignedPct(item.ret)}</strong>
        </div>
        <p>${esc(item.autopsy)}</p>
        <a class="play-autopsy-link" href="${esc(item.scenario.lens.blogUrl)}">
          真实避雷教程：${esc(item.scenario.lens.blogTitle)} →
        </a>
      </div>`
    )
    .join('');

  lastShareText = `我用「${run.persona.name}」在《重生之我在 A 股活过 30 天》打出了 ${fmtSignedPct(totalRet)}（跑赢大盘 ${fmtSignedPct(alpha)}），获得称号【${ending.title}】！你能撑过 12 个 A 股暗坑吗？👉 https://easy-stock.org/play/`;

  renderSharePoster({ ending, totalRet, benchRet, finalCash, autopsy });
  showScreen('result');
}

function startNewRun() {
  const persona = getPersona(selectedPersonaId);
  const traits = getSelectedTraits();
  const mods = computeModifiers(persona, traits);

  run = {
    persona,
    traits,
    mods,
    deck: buildRunDeck(),
    roundIdx: 0,
    roundResolved: false,
    lensOpenThisRound: false,
    nav: 100,
    benchNav: 100,
    peakNav: 100,
    maxDrawdown: 0,
    mind: mods.mind,
    lensLeft: mods.lens,
    lensUsed: 0,
    navHistory: [100],
    benchHistory: [100],
    tagsCount: {},
    logs: [],
  };

  trackGameEvent('game_start', persona.id);
  renderActiveBuild();
  renderLog();
  renderCurrentRound();
  showScreen('playing');
}

// Event wiring
rerollTraitsBtn?.addEventListener('click', rollTraitPool);
startGameBtn?.addEventListener('click', startNewRun);
useLensBtn?.addEventListener('click', revealLens);
restartMidBtn?.addEventListener('click', () => {
  showScreen('setup');
  renderSetup();
});
playAgainBtn?.addEventListener('click', () => {
  rollTraitPool();
  showScreen('setup');
});

downloadPosterBtn?.addEventListener('click', () => {
  if (!lastPosterDataUrl) return;
  trackGameEvent('game_poster_save', 'download-png');
  const a = document.createElement('a');
  a.href = lastPosterDataUrl;
  a.download = `easy-stock-30d-result.png`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => a.remove(), 300);
});

copyShareBtn?.addEventListener('click', async () => {
  if (!lastShareText) return;
  trackGameEvent('game_poster_save', 'copy-text');
  const orig = copyShareBtn.textContent;
  try {
    await navigator.clipboard.writeText(lastShareText);
    copyShareBtn.textContent = '已复制，去微信群粘贴吧 ✓';
    setTimeout(() => {
      copyShareBtn.textContent = orig;
    }, 2000);
  } catch {
    copyShareBtn.textContent = '复制失败，请手动截图';
  }
});

// Boot setup screen
rollTraitPool();
