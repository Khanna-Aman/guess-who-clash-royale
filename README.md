<div align="center">

<img src="docs/assets/banner.png" alt="Clash Royale — Guess Who? Banner" width="100%" style="border-radius:12px;max-width:900px;" />

# ⚔️ Clash Royale — Guess Who?

**A zero-dependency Clash Royale deduction game featuring a curated 121-card roster.**  
Play **Solo vs CPU** instantly or challenge a friend in **2-Player Pass-the-Device**. Pure vanilla HTML, CSS, and JavaScript — no frameworks, no build step, zero runtime dependencies.

[![Play Online](https://img.shields.io/badge/🎮%20Play%20Now-GitHub%20Pages-2563eb?style=for-the-badge&logo=github)](https://khanna-aman.github.io/guess-who-clash-royale/)
[![Tests](https://img.shields.io/github/actions/workflow/status/Khanna-Aman/guess-who-clash-royale/tests.yml?branch=main&label=CI%20Tests&style=for-the-badge)](https://github.com/Khanna-Aman/guess-who-clash-royale/actions/workflows/tests.yml)
[![Cards](https://img.shields.io/badge/Cards-121-7c3aed?style=for-the-badge)](./js/cards.js)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)](./LICENSE)

</div>

---

## 🎮 Play It

**Live hosted version:** **[khanna-aman.github.io/guess-who-clash-royale](https://khanna-aman.github.io/guess-who-clash-royale/)**

Or run locally with zero setup:

```bash
# Open directly in any modern browser (works on file://)
open index.html
```

---

## ✨ Highlights

| Feature | Details |
|---|---|
| 🤖 **Solo vs CPU Mode** | Instant 1-click play — CPU picks a hidden card, evaluates every filter question Yes/No, eliminates the ruled-out half automatically, and tracks your **Personal Best & Win Streak** in `localStorage`. |
| 👥 **2-Player Pass-the-Device** | Full-screen privacy interstitials for secret card selection, Hold-to-Peek reveal button (mouse, touch & keyboard), and head-to-head results. |
| 🃏 **121-Card Curated Roster** | Complete Common, Rare, Epic, Legendary & Champion lineup with verified RoyaleAPI CDN artwork (`121 / 121` primary CDN resolution + multi-CDN fallback). |
| 🔍 **16 Filter Categories** | Type · Rarity · Elixir (`=`, `>`, `<`, `≥`, `≤`) · Attack Target · Flying · Evolution · Hero Skin · Win-Con · Swarm · Tank · Spawner · Hits Air · Goblin · Undead · Male · Human. |
| ↩️ **Race-Free Two-Tier Undo** | Synchronous state mutations with cancellable flip animations — **Step Undo** (`Ctrl/⌘+Z`) and **Full-Q Undo** (reverts a question plus all trailing manual flips). |
| 🎯 **Keyboard-First UX** | Exact-match-first autocomplete with `ArrowUp`/`ArrowDown` navigation, `G` to open Guess, `/` to search picker, `Escape` to close modals, and `prefers-reduced-motion` support. |
| 📈 **End-of-Game Analytics** | HiDPI-aware Canvas elimination progression chart (labeled axes + legend), secret card reveal showcase, and an 8-metric breakdown table with accurate tie handling. |
| 📱 **Responsive & Secure** | Clean desktop side-rail and stacked mobile/tablet layout, strict Content Security Policy `<meta>`, HTML escaping, and zero third-party JS dependencies. |

---

## 🕹️ How to Play

### Solo vs CPU
1. Click **🤖 Play Solo vs CPU** from the start screen.
2. Pick any filter dropdown (e.g., *Rarity → Legendary*, *Elixir → ≤ 3*, *Evo → Has Evo?*).
3. The CPU checks its hidden card, announces **✅ YES** or **❌ NO**, and automatically flips the ruled-out cards down.
4. Click cards manually at any time to flip/unflip for free, or press **`G`** / click **🎯 Guess Card (+1)** when ready.

### 2-Player Pass-the-Device
1. **Player 1** secretly picks their card, then passes the device.
2. **Player 2** secretly picks a different card, then passes the device back.
3. Players take turns narrowing the board with filters and manual flips, then guessing the opponent's secret card.
4. **Lower score wins** — fewer questions = sharper detective!

### Scoring Rules

| Action | Points |
|---|---|
| Ask a filter question (eliminates ≥ 1 card) | **+1** |
| Make a card guess (correct or wrong) | **+1** |
| Manual verbal question (`+` button, 2P mode) | **+1** |
| Redundant filter (0 cards eliminated) | **0** |
| Flip / unflip a card manually | **0** |
| Undo a question | **−1** |

---

## 🗂️ Project Structure

```text
guess-who-clash-royale/
├── index.html                  # Semantic screens (Start, Picker, Game, Pass, Results, Guess Modal) + CSP
├── css/
│   └── styles.css              # Design tokens, 3D card flips, rarity effects, responsive layout
├── js/
│   ├── cards.js                # 121-card core data array (runtime source of truth)
│   ├── cards-annotations.js    # Lore & skin annotations merged at boot via mergeCoreAndAnnotations()
│   ├── config-filters.js       # Role classification Sets (SWARM, TANK, SPAWNER, WIN_CON)
│   ├── utils.js                # Slug/CDN resolution, HTML escaping, localStorage stats, toasts
│   ├── state.js                # GamePhase/GameMode state machine, synchronous undo/reset, scoring
│   ├── filters.js              # Filter evaluation (2P manual & Solo CPU auto-answering)
│   ├── renderer.js             # DOM rendering, autocomplete modal, HiDPI Canvas chart, stats table
│   └── game.js                 # App bootstrap, mode launchers, global keyboard shortcuts
├── data/
│   └── CARDS_DATA.json         # Human-readable JSON mirror of js/cards.js (verified identical in CI)
├── tests-internal/
│   ├── logic.test.js           # Data-integrity, schema, and cross-file parity tests
│   └── game-logic.test.js      # Headless VM tests for Solo mode, scoring, timers, ties, autocomplete
├── docs/assets/                # README banner image
├── .github/workflows/
│   ├── tests.yml               # Syntax + full unit & engine test gate on PRs & pushes to main
│   └── deploy.yml              # Test-gated GitHub Pages deployment
├── CONTRIBUTING.md             # Card schema & contribution guide
├── SECURITY.md                 # Security architecture & disclosure policy
├── NOTICE.md                   # Third-party IP & Supercell Fan Content Policy notice
└── LICENSE                     # MIT License (original source code)
```

---

## 🧪 Running Tests Locally

Zero external test dependencies — uses the built-in Node.js test runner (`node >= 20`):

```bash
node --test tests-internal/*.test.js
```

Or with Deno:

```bash
deno test --unstable-detect-cjs --allow-read tests-internal/logic.test.js tests-internal/game-logic.test.js
```

---

## 🛠️ Architecture & Engineering Notes

- **Zero-Maintenance Static Design:** No backend, no database, no npm runtime dependencies, and no scheduled scraping crons — the 121-card roster is a self-contained verified snapshot so CI and GitHub Pages stay green indefinitely.
- **Synchronous State / Cancellable Animations:** All board mutations (`applyFilter`, `undoLast`, `undoFullQuestion`, `resetBoard`) update `state.board` synchronously before scheduling staggered flip animations, cancelling stale timers cleanly so rapid user input can never desync state from DOM.
- **Data Architecture:** Core card attributes (`js/cards.js`), manual lore/skin annotations (`js/cards-annotations.js`), role sets (`js/config-filters.js`), and the human-readable JSON mirror (`data/CARDS_DATA.json`) are kept strictly in parity by automated CI tests.

---

## 🙌 Credits & Legal

- **Card artwork:** served at runtime via [RoyaleAPI Assets CDN](https://github.com/RoyaleAPI/cr-api-assets) (not redistributed in this repository).
- **Typography:** [Outfit](https://fonts.google.com/specimen/Outfit) via Google Fonts.
- **License & IP Notice:** Original source code is licensed under the [MIT License](./LICENSE). Clash Royale trademarks and card artwork belong to **Supercell Oy**; Guess Who? belongs to **Hasbro, Inc.** See [NOTICE.md](./NOTICE.md) for the full Supercell Fan Content Policy disclaimer.
