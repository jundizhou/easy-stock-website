# P1 海外英文 GEO 分发包（Hacker News / Reddit / Awesome Lists）

> **目标**：补齐目前 0/100 的英文 Google / Perplexity / ChatGPT Search 品牌检索与技术社区权重，同时用高信任度英文技术讨论自然压低新域名 `easy-stock.org` 初期的第三方低质评估页。
>
> **风格铁律**：严格工程师克制口吻、零营销夸大；提前如实说明 **桌面端 UI 为简体中文（专注中国 A 股市场）**、**PolyForm Noncommercial License 1.0.0 非商业协议**、**不做自动下单**，避免被 HN / Reddit 踩帖。

---

## 1. Hacker News (`Show HN`)

### 标题（直接粘贴）
```text
Show HN: Easy-stock – Local AI equity research workbench for China A-shares
```

### 提交 URL
```text
https://easy-stock.org/en/
```
*(也可直接提交 `https://github.com/jundizhou/easy-stock`，如果更想涨官网域名权威度，优先提交 `https://easy-stock.org/en/` 并在首条评论附上 GitHub 仓库链接。)*

### 作者首条评论（发帖后立刻贴在评论区）
```text
Hi HN, I built easy-stock (v2.0.3), a local-first desktop workbench (Electron + Go backend + SQLite) for doing fundamental and market-structure research on China A-shares.

The main engineering lesson behind it: feeding raw financial PDFs or ticker names straight into a chat LLM consistently breaks down in four ways:
1. Quarter-over-quarter arithmetic hallucinations (China interim/Q3 filings report cumulative YTD figures; LLMs routinely mess up single-quarter deltas).
2. Applying static PE blindly to R&D-heavy growth companies vs. mature dividend payers.
3. Temporal leakage when web search pulls post-cutoff news into historical reviews.
4. Privacy concerns around uploading personal holdings, cost basis, and research notes to cloud apps.

So we split deterministic math from LLM reasoning:
- A local Go engine aggregates 6 public market/financial feeds with health probing and automatic fallback, computes single-quarter revenue/margin inflections, F10 segment breakdowns, PS-TTM / EV-Sales, peer medians, multi-timeframe resonance, and a 10-stock portfolio correlation matrix into timestamped SQLite snapshots.
- You bring your own LLM API key (DeepSeek, Kimi, Qwen, OpenAI, Anthropic, or OpenAI-compatible). The model only reasons over the locked snapshot—routing across 5 company archetypes for 3-scenario conditional valuation bands, mandatory counter-evidence/invalidation criteria, and inventory/cash-flow red flags. Deep mode caps web lookups at 2 calls with a strict `date <= cutoff_at` cutoff gate.
- It also bundles dual local agent runtimes (Hermes and Codex) with custom Skills/MCP support, a per-module token cost ledger, and multi-platform daily market review aggregation (Xueqiu, Taoguba, ZSXQ via official `zsxq-cli`, WeChat articles) with Feishu/DingTalk calendar-aware digests.

A few upfront caveats so nobody wastes time:
- The desktop UI is in Simplified Chinese because the data sources, filings, and market microstructure are specifically China A-shares. The website and setup docs have English versions (https://easy-stock.org/en/).
- Source code is public on GitHub (https://github.com/jundizhou/easy-stock) under PolyForm Noncommercial 1.0.0 (free for personal research/noncommercial use; commercial use requires permission).
- Research and workflow tool only—no broker integration, no auto-trading, and not investment advice.

Happy to answer questions about the Go data-fallback layer, preventing look-ahead bias in agentic search, or packaging Electron + Go + dual local agent runtimes into macOS/Windows installers.
```

---

## 2. Reddit（`r/LocalLLaMA` / `r/SideProject` / `r/ChinaStocks`）

### 标题
```text
I built a local-first AI equity research workbench (Electron + Go + SQLite + dual local agents) to stop LLMs from hallucinating China A-share financials
```

### 正文
```markdown
After getting burned by generic chat LLMs miscalculating single-quarter earnings from cumulative China A-share filings and giving sycophantic buy-side summaries, I built **easy-stock** (`v2.0.3`), a local-first desktop app for macOS and Windows.

**Architecture: Hard separation between deterministic Go math and LLM reasoning**
- **Data & Math layer (Go + SQLite, zero API key required):** Aggregates 6 public A-share data sources with health checks and fallback. Deterministically calculates 4-quarter single-quarter revenue/margin inflections, F10 segment/R&D ratios, PE-TTM / PB / PS-TTM / EV-Sales, peer medians, 16 market/capital-flow views (multi-timeframe resonance, dragon-tiger list, margin financing, futures institutional positioning), and portfolio correlation matrices.
- **Reasoning layer (BYO API Key — DeepSeek, Kimi, Qwen, OpenAI, Anthropic, etc.):** Routes valuation across 5 company archetypes instead of static PE one-size-fits-all, outputs Bear/Base/Bull conditional implied valuation bands, and forces separate sections for bull evidence, counter-evidence, invalidation triggers, and accounting red flags (inventory, cash-flow divergence, dilution). Deep mode allows up to 2 web checks gated by `date <= cutoff_at` to avoid temporal leakage.
- **Local Agents & Portfolio Workflow:** Bundles dual local agent runtimes (Hermes + Codex) with Skills/MCP support, fixed-weight 4D portfolio auditing (35% thesis / 25% structure / 25% risk / 15% strategy fit) with 24h report reuse to save tokens, and a transparent per-module Token ledger.
- **Privacy & Boundaries:** No cloud account. Holdings, notes, archived posts, and API keys stay in local SQLite. Research-only (no broker hooks, no auto-trading).

**Notes before checking it out:**
- Strictly focused on China A-shares; the desktop UI is Simplified Chinese (English docs & overview available on the site).
- Source-available under **PolyForm Noncommercial 1.0.0** (free for personal research/noncommercial use).

- English overview & docs: https://easy-stock.org/en/
- Side-by-side comparison vs. generic web LLMs: https://easy-stock.org/en/compare/
- GitHub repo (v2.0.3): https://github.com/jundizhou/easy-stock

Would love feedback on the architecture—especially how others handle temporal cutoff gating and structured financial snapshots for LLM agents.
```

---

## 3. Awesome Lists PR 模板（高权重 GitHub 外链）

适合提 PR 的仓库示例（挑选维护活跃、接受金融/Agent/桌面工具条目的列表）：
- `e2b-dev/awesome-ai-agents`
- `Shubhamsaboo/awesome-llm-apps`
- `wilsonfreitas/awesome-quant`（注意确认是否接受非商业协议）
- `avelino/awesome-go`（如分类要求 OSI 协议则跳过，切勿硬塞 `PolyForm Noncommercial` 到只收 OSI 开源的榜单！）

### 单行标准条目（可直接贴进 Markdown 列表）
```markdown
- [easy-stock](https://easy-stock.org/en/) ([GitHub](https://github.com/jundizhou/easy-stock)) - Local-first AI equity research workbench for China A-shares (Electron + Go + SQLite + dual Hermes/Codex agents); computes deterministic single-quarter financials and market resonance locally before BYO-LLM buy-side analysis. *(PolyForm Noncommercial 1.0.0, Simplified Chinese UI)*
```

### PR 说明模板
```markdown
### Add easy-stock

- **Project**: [easy-stock](https://github.com/jundizhou/easy-stock) (Website: https://easy-stock.org/en/)
- **What it does**: Local-first desktop AI equity research workbench for China A-shares built with Electron, Go, SQLite, and dual local agent runtimes (Hermes / Codex). Separates deterministic financial/market-structure calculations from BYO-LLM reasoning with `date <= cutoff_at` temporal gating and a per-module token ledger.
- **License note**: Source-available under PolyForm Noncommercial License 1.0.0 (free for personal/noncommercial use; Simplified Chinese UI).
```
