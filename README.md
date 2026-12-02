<div align="center">

<img src="docs/assets/banner.png" alt="Clash Royale — Guess Who? Banner" width="100%" style="border-radius:12px;max-width:900px;" />

# ⚔️ Clash Royale — Guess Who?

**A handcrafted, zero-dependency Clash Royale deduction game featuring a curated 121-card roster.**  
Play **Solo vs CPU** instantly or challenge a friend in **2-Player Pass & Play**. Built with pure vanilla HTML, CSS, and JavaScript — no frameworks, no build step, zero runtime dependencies.

[![Play Online](https://img.shields.io/badge/Play%20Now-GitHub%20Pages-2563eb?style=for-the-badge&logo=github)](https://khanna-aman.github.io/guess-who-clash-royale/)
[![Tests](https://img.shields.io/github/actions/workflow/status/Khanna-Aman/guess-who-clash-royale/tests.yml?branch=main&label=CI%20Tests&style=for-the-badge)](https://github.com/Khanna-Aman/guess-who-clash-royale/actions/workflows/tests.yml)
[![Cards](https://img.shields.io/badge/Cards-121-7c3aed?style=for-the-badge)](./js/cards.js)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)](./LICENSE)

</div>

---

## Play It

**Live hosted version:** **[khanna-aman.github.io/guess-who-clash-royale](https://khanna-aman.github.io/guess-who-clash-royale/)**

Or run locally with zero setup:

```bash
open index.html
```

---

## Highlights

| Feature | Details |
|---|---|
| **Royal Arena Arcade UI** | Bevelled 3D arcade buttons, `Lilita One` + `Plus Jakarta Sans` typography, custom SVG iconography (zero emoji UI chrome), Hero card-fan stage, and embossed Royal Crest card backs. |
| **Tactile Question Deck** | Replaces multi-row dropdowns with a 4-tab **Question Deck** (`Core` · `Elixir` · `Roles` · `Traits`) featuring 1-tap trait chips, purple Elixir droplets (`1–9` with `= ≤ ≥ < >`), live split counts, and a 2P `IS / NOT` polarity toggle. |
| **Solo vs CPU Mode** | Instant 1-click play — CPU picks a hidden card, evaluates every question Yes/No, flips the ruled-out half automatically, and saves your **Personal Best & Win Streak** in `localStorage`. |
| **2-Player Pass & Play** | Privacy interstitials for secret card selection, keyboard/touch-safe Hold-to-Peek shield, `IS / NOT` filtering, and head-to-head match breakdown. |
| **121-Card Curated Roster** | Common, Rare, Epic, Legendary & Champion cards with `121 / 121` verified RoyaleAPI CDN artwork and automatic multi-CDN fallback. |
| **Zero-Asset Web Audio SFX** | Muteable synthesized Web Audio sound effects (card flip snap, Yes chime, No thud, Undo tick, Victory fanfare). |
| **Race-Free Undo & Shortcuts** | Synchronous state mutations with cancellable flip animations (`Ctrl/⌘+Z` Step Undo, Full-Q Undo, `G` Guess, `/` Search Picker). |
| **Analytics & Security** | HiDPI Canvas progression chart, 8-metric comparison table with tie-safe highlighting, strict Content Security Policy `<meta>`, and HTML escaping. |

---

## How to Play

### Solo vs CPU
1. Click **Solo vs CPU** on the Hero Start Stage.
2. Switch between **Core**, **Elixir**, **Roles**, and **Traits** in the Question Deck and tap any chip.
3. The CPU checks its secret card, responds **YES** or **NO**, and flips the ruled-out cards automatically.
4. Flip cards manually anytime for free, or press **`G`** / click **Guess Card (+1)** to lock in your deduction.

### 2-Player Pass & Play
1. **Player 1** secretly picks a card, then passes the device.
2. **Player 2** secretly picks a different card, then passes the device back.
3. Use the **IS / NOT** polarity toggle and Question Deck chips (or manual flips) to narrow down the opponent's card.
4. **Lower score wins** — fewer questions = sharper detective!

### Scoring Rules

| Action | Points |
|---|---|
| Ask an effective question (eliminates ≥ 1 card) | **+1** |
| Make a card guess (correct or wrong) | **+1** |
| Manual verbal question (`+` button, 2P mode) | **+1** |
| Redundant question (0 cards eliminated) | **0** |
| Flip / unflip a card manually | **0** |
| Undo a question | **−1** |

---

## Project Structure

```text
guess-who-clash-royale/
├── index.html                  # Hero Start Stage, Question Deck, Arena Board, Pass/Results/Guess UI
├── css/
│   └── styles.css              # Royal Arena design system, 3D card flips, rarity frames, responsive dock
├── js/
│   ├── cards.js                # 121-card core data array (runtime source of truth)
│   ├── cards-annotations.js    # Lore & skin annotations merged at boot via mergeCoreAndAnnotations()
│   ├── config-filters.js       # Role classification Sets (SWARM, TANK, SPAWNER, WIN_CON)
│   ├── icons.js                # Unified geometric inline SVG icon kit + Royal Shield card-back crest
│   ├── sound.js                # Zero-asset synthesized Web Audio SFX engine with mute persistence
│   ├── utils.js                # Slug/CDN resolution, HTML escaping, localStorage stats, toasts
│   ├── state.js                # GamePhase/GameMode state machine, synchronous undo/reset, scoring
│   ├── filters.js              # Question Deck definitions, split counter, Solo & 2P IS/NOT engine
│   ├── renderer.js             # Question Deck, Arena board, modal autocomplete, Canvas chart, stats
│   └── game.js                 # App bootstrap, mode launchers, sound toggle, keyboard shortcuts
├── data/
│   └── CARDS_DATA.json         # Human-readable JSON mirror of js/cards.js (verified identical in CI)
├── tests-internal/
│   ├── logic.test.js           # Data-integrity, schema, and cross-file parity tests
│   └── game-logic.test.js      # Headless VM tests for Question Deck, Solo, 2P IS/NOT, SFX, timers, ties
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

## Running Tests Locally

Zero external test dependencies — uses the built-in Node.js test runner (`node >= 20`):

```bash
node --test tests-internal/*.test.js
```

Or with Deno:

```bash
deno test --unstable-detect-cjs --allow-read tests-internal/logic.test.js tests-internal/game-logic.test.js
```

---

## Credits & Legal

- **Card artwork:** served at runtime via [RoyaleAPI Assets CDN](https://github.com/RoyaleAPI/cr-api-assets) (not redistributed in this repository).
- **Typography:** [Lilita One](https://fonts.google.com/specimen/Lilita+One) and [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) via Google Fonts.
- **License & IP Notice:** Original source code is licensed under the [MIT License](./LICENSE). Clash Royale trademarks and card artwork belong to **Supercell Oy**; Guess Who? belongs to **Hasbro, Inc.** See [NOTICE.md](./NOTICE.md) for the full Supercell Fan Content Policy disclaimer.
