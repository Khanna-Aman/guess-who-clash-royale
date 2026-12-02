<div align="center">

# Clash Royale — Guess Who?

**Zero-dependency Royal Arena card deduction game with an optional Shannon Entropy Coach & Greedy Decision-Tree Oracle across all 121 Clash Royale cards.**

[![Play Online](https://img.shields.io/badge/Play%20Now-GitHub%20Pages-2563eb?style=for-the-badge&logo=github)](https://khanna-aman.github.io/guess-who-clash-royale/)
[![Tests](https://img.shields.io/github/actions/workflow/status/Khanna-Aman/guess-who-clash-royale/tests.yml?branch=main&label=CI%20Tests&style=for-the-badge)](https://github.com/Khanna-Aman/guess-who-clash-royale/actions/workflows/tests.yml)
[![Cards](https://img.shields.io/badge/Roster-121%20Cards-7c3aed?style=for-the-badge)](./js/cards.js)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)](./LICENSE)

</div>

<p align="center">
  <img src="docs/assets/arena-entropy-coach.png" alt="Clash Royale Guess Who Solo Arena with Shannon Entropy Coach enabled" width="100%" />
</p>

---

## Play It Live

- **Live Deployment:** **[khanna-aman.github.io/guess-who-clash-royale](https://khanna-aman.github.io/guess-who-clash-royale/)**
- **Zero-Setup Local Launch:**

```bash
open index.html
```

<table width="100%">
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/hero-start-stage.png" alt="Hero Start Stage with Solo vs CPU and Pass & Play mode selection" width="100%" />
      <br /><sub><b>Hero Start Stage</b> — 1-click Solo vs CPU &amp; Local 2P Pass &amp; Play</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/results-oracle-chart.png" alt="Results screen comparing Player elimination curve against Greedy Entropy Oracle" width="100%" />
      <br /><sub><b>Results Telemetry</b> — HiDPI Canvas Progression vs. Entropy Oracle</sub>
    </td>
  </tr>
</table>

---

## Highlights

| Capability | Implementation Details |
|---|---|
| **Shannon Entropy Coach** | Toggleable header control (`Entropy`, saved in `localStorage`) computes live remaining hypothesis uncertainty $H(S) = \log_2 |S|$, per-chip binary information gain $H_2(k/N)$ in bits, and highlights the optimal next split (`Ask Optimal` in Solo / `Show Split` in 2P) across all 69 Question Deck predicates. |
| **Greedy Decision-Tree Oracle** | Solo Results plots your elimination trajectory on a HiDPI Canvas against an exact greedy maximum-information-gain tree baseline and reports your average bits gained per filter step. |
| **Royal Arena Arcade UI** | Bevelled 3D arcade controls, `Lilita One` + `Plus Jakarta Sans` typography, custom inline SVG iconography, embossed card-back crests, and responsive sticky mobile dock (`Guess` + `Log` jump) below `1100px`. |
| **Tactile Question Deck** | 4-tab filter deck (`Core` · `Elixir` · `Roles` · `Traits`) with Elixir `1–9` comparators (`= ≤ ≥ < >`), live split counts, and 2P `IS / NOT` polarity toggle. |
| **Solo vs CPU & 2P Pass & Play** | Instant Solo CPU auto-answers with `Personal Best` & `Win Streak` persistence, plus privacy-shielded 2P Pass & Play with Hold-to-Peek card security. |
| **121-Card Roster & Multi-CDN** | Full Common/Rare/Epic/Legendary/Champion card set with RoyaleAPI primary CDN art + automatic 4-mirror fallback. |
| **Zero-Asset Web Audio SFX** | Muteable synthesized oscillator sound effects (card flip, Yes chime, No thud, Undo, Victory fanfare). |
| **Security & Regression Suite** | Synchronous state mutations with cancellable flip timers, strict CSP `<meta>` header, HTML escaping, and **31 automated tests** running on Node.js built-in test runner. |

---

## Shannon Entropy & Oracle Benchmark

Because `guess-who-clash-royale` spans 121 cards and 69 binary deck predicates, information theory gives an exact lower bound and optimal baseline:

| Benchmark Metric (across all 121 cards) | Value |
|---|---:|
| Theoretical Information Bound ($\log_2 121$) | **6.92 bits** |
| Best Opening Split (`Male` · `63 / 58`) | **+1.00 bits** (`0.9988b`) |
| Uniquely Separable Signatures | **108 / 121** cards (`6` indistinguishable twin/triplet groups) |
| Greedy Oracle Mean Filter Steps | **6.88** filters (**max 8**) |
| Greedy Oracle Expected Total Score (incl. guess) | **7.94** questions |

See [docs/architecture.md](./docs/architecture.md) for the module graph, synchronous undo invariants, and exact formulas.

---

## How to Play & Scoring

- **Solo vs CPU:** Click **Solo vs CPU**, pick traits in the Question Deck (or turn on **Entropy** for live bit-gain coaching), watch the CPU answer Yes/No and flip ruled-out cards automatically, then press **`G`** or **Guess Card (+1)**.
- **2-Player Pass & Play:** Each player secretly picks a card (press **`/`** to jump straight to search), passes the device between privacy shields, and narrows their board with **IS / NOT** filters or manual flips.
- **Scoring (Lower Wins):** Effective filter question `+1` · Guess `+1` · Verbal custom `+` (2P) `+1` · Redundant 0-card filter `0` · Manual card flip `0` · Undo `−1`.

---

## Project Structure

```text
guess-who-clash-royale/
├── index.html                  # Hero Start Stage, Header Controls, Question Deck, Arena Board, Sticky Mobile Dock
├── css/styles.css              # Royal Arena design system, 3D card flips, rarity frames, responsive breakpoints
├── js/
│   ├── cards.js                # 121-card core data array (runtime source of truth)
│   ├── cards-annotations.js    # Lore & skin annotations merged at boot via mergeCoreAndAnnotations()
│   ├── config-filters.js       # Role classification Sets (SWARM, TANK, SPAWNER, WIN_CON)
│   ├── icons.js                # Geometric inline SVG icon kit + Royal Shield crest
│   ├── sound.js                # Zero-asset synthesized Web Audio SFX engine
│   ├── utils.js                # Slug/CDN resolution, escapeHtml(), localStorage stats, toasts
│   ├── state.js                # GamePhase/GameMode state machine, synchronous undo/reset, scoring
│   ├── filters.js              # 69-predicate Question Deck, split counter, Solo & 2P IS/NOT engine
│   ├── entropy.js              # Shannon binary entropy coach & Greedy Decision-Tree Oracle
│   ├── renderer.js             # Question Deck, Entropy Coach bar, Arena board, modal autocomplete, Canvas & Stats
│   └── game.js                 # App bootstrap, Entropy/Sound toggles, mode launchers, keyboard shortcuts
├── data/CARDS_DATA.json        # JSON mirror of js/cards.js (verified identical in CI)
├── tests-internal/
│   ├── logic.test.js           # 9 data-integrity, schema, and cross-file parity tests
│   ├── entropy.test.js         # 5 information-theory math & 121-card Greedy Oracle tests
│   └── game-logic.test.js      # 17 headless VM regression tests for Solo, 2P, Undo, Autocomplete, Entropy & SFX
├── docs/
│   ├── architecture.md         # System architecture, state invariants & entropy math reference
│   └── assets/                 # Live verified screenshots embedded above
└── .github/workflows/          # SHA-pinned CI (tests.yml) & GitHub Pages deployment (deploy.yml)
```

---

## Running Tests Locally

Zero external dependencies — uses the built-in Node.js test runner (`node >= 20`):

```bash
for f in js/*.js; do node -c "$f"; done
node --test tests-internal/*.test.js
```

---

## Credits & Legal

- **Card artwork:** served at runtime via [RoyaleAPI Assets CDN](https://github.com/RoyaleAPI/cr-api-assets) (not redistributed in this repository).
- **Typography:** [Lilita One](https://fonts.google.com/specimen/Lilita+One) and [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) via Google Fonts.
- **License & IP Notice:** Original source code is licensed under the [MIT License](./LICENSE). Clash Royale trademarks and card artwork belong to **Supercell Oy**; Guess Who? belongs to **Hasbro, Inc.** See [NOTICE.md](./NOTICE.md) for the full Supercell Fan Content Policy disclaimer.
