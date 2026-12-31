---
title: "Why Chat LLMs Hallucinate China A-Share Financials — And How We Built a Local-First Go + Electron AI Research Workbench"
published: true
tags: opensource, ai, golang, electron
canonical_url: https://easy-stock.org/en/compare/
---

When individual investors or developers paste a China A-share ticker or earnings table into ChatGPT or DeepSeek web chat, the response usually reads smoothly—until you audit the numbers against the actual quarterly filings.

After testing hundreds of A-share filings with frontier LLMs, we kept hitting the same **4 structural failure modes**:

1. **Cumulative vs. single-quarter arithmetic errors**: China interim (H1) and Q3 filings report cumulative year-to-date figures. Chat LLMs routinely miscalculate standalone Q2/Q3 YoY/QoQ margin inflections or quote outdated numbers from pretraining memory.
2. **Static PE applied blindly across archetypes**: Applying trailing PE to high-R&D semiconductor/software growth companies produces misleading verdicts compared to PS-TTM, EV/Sales, and SOTP valuation.
3. **Sycophantic framing with weak red-flag checks**: Ask *"Is Stock X a good buy?"* and generic chat defaults to bullish talking points while glossing over inventory buildup, operating cash-flow divergence, or convertible-bond dilution.
4. **Temporal leakage in web search**: During historical post-mortems, unconstrained web search pulls post-cutoff announcements into earlier analysis dates.

That is why we built **[easy-stock](https://easy-stock.org/en/?utm_source=devto&utm_campaign=p1-english-architecture)** (`v2.0.3`, 2,200+ Stars on [GitHub](https://github.com/jundizhou/easy-stock))—a **local-first desktop AI equity research workbench for China A-shares** (macOS Apple Silicon / Intel & Windows 64-bit).

---

## Architecture: Hard Separation Between Deterministic Go Math and LLM Reasoning

Instead of asking an LLM to scrape, do arithmetic, and argue a thesis in one chat box, `easy-stock` splits the pipeline into three local layers:

### 1. Deterministic Data & Computation Layer (Go + SQLite — Zero API Key Needed)
Before any LLM sees a prompt, a bundled local Go backend queries **6 public market/financial providers** with live health probing and automatic fallback, and deterministically computes:

- **4-quarter standalone inflections** (revenue, recurring net profit, gross/net margin) and F10 product/region segment margins & R&D ratio
- **Multi-metric valuation anchors** (`PE-TTM`, `PB`, `PS-TTM`, `EV/Sales`, net cash, and peer medians)
- **16 zero-key A-share market-flow views**: intraday & daily multi-timeframe 4D resonance scanning, ETF/broad-index capital flow tracking, dragon-tiger list seat tagging, margin financing, index-futures institutional positioning, limit-up ladder cycles, and theme index K-lines
- **10-stock portfolio correlation matrices** to catch hidden sector crowding

If you only want quantitative screening and market structure monitoring, the **Quant Quick-Look** tier and all 16 market views work out of the box with **zero LLM API calls**.

### 2. Auditable Buy-Side Reasoning Layer (BYO API Key)
When you trigger Fast, Standard, or Deep AI research, the locked SQLite snapshot is sent directly to your own LLM provider (**DeepSeek, Kimi, Qwen, MiniMax, GLM, OpenAI, Anthropic, or any OpenAI-compatible endpoint**):

- **5-archetype valuation routing** (high-R&D growth vs. mature dividend vs. cyclical, etc.)
- **3-scenario conditional valuation bands** (Conservative / Base / Optimistic) paired with cycle-aligned technical resistance levels
- **Mandatory separate sections** for bull evidence, counter-evidence, confirmation/invalidation triggers, and accounting red flags (inventory, cash-flow divergence, dilution)
- **Cutoff-gated deep web verification**: Deep mode caps web lookups at 2 queries enforced by `date <= cutoff_at`

### 3. Local-First Agents, Multi-Platform Daily Review & Token Ledger
- **Dual local agent runtimes**: Bundles both **Hermes** and **Codex** runtimes inside the desktop installer (no local Go, Node.js, or Python setup required), with per-session permission control, custom **Skills / MCP** tools, SOTP visual valuation cards, and a built-in knowledge base of 21 well-known China A-share trader playbooks.
- **Cross-platform post-market review consensus**: Locally archives followed authors from Xueqiu, Taoguba, ZSXQ (via official `zsxq-cli`), X, and WeChat articles, synthesizing a 4-layer daily consensus/divergence brief and pushing calendar-aware digests to Feishu or DingTalk.
- **4D Portfolio Audits**: Fixed-weight scoring (`35% thesis / 25% structure / 25% risk / 15% strategy fit`), reusing valid 24-hour stock reports so you don't burn duplicate tokens, tracked in a dedicated **per-module Token Ledger**.

---

## Upfront Caveats & Boundaries

- **Desktop UI language**: Simplified Chinese, because the product focuses deeply on mainland China A-share market microstructure and Chinese filings/sources. Complete English overview, comparison, and UI glossary are available at [easy-stock.org/en/](https://easy-stock.org/en/?utm_source=devto&utm_campaign=p1-english-architecture) and [easy-stock.org/en/guide/](https://easy-stock.org/en/guide/?utm_source=devto&utm_campaign=p1-english-architecture).
- **Local privacy**: No cloud account; holdings, cost basis, personal Markdown review diaries, and API keys stay in local SQLite.
- **License**: Source-available under **PolyForm Noncommercial License 1.0.0** (free for personal learning, research, and non-commercial use; commercial use requires written permission).
- **Not automated trading**: No broker hooks, no order execution, and not investment advice.

---

## Links

- **Official Website (English)**: https://easy-stock.org/en/?utm_source=devto&utm_campaign=p1-english-architecture
- **Side-by-Side Comparison vs. Generic AI Chatbots**: https://easy-stock.org/en/compare/?utm_source=devto&utm_campaign=p1-english-architecture
- **Quick Start & Chinese UI Glossary**: https://easy-stock.org/en/guide/?utm_source=devto&utm_campaign=p1-english-architecture
- **Security & Transparency Verification (SHA256)**: https://easy-stock.org/about/?utm_source=devto&utm_campaign=p1-english-architecture
- **GitHub Repository (`v2.0.3`)**: https://github.com/jundizhou/easy-stock
