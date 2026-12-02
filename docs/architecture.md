# Architecture — Clash Royale Guess Who?

## 1. Zero-Dependency Module Graph

The runtime is 100% client-side vanilla HTML, CSS, and ES2020 JavaScript with zero frameworks, zero bundlers, and zero external runtime libraries. Modules load in explicit dependency order in [`index.html`](../index.html):

```mermaid
flowchart LR
    C["cards.js + cards-annotations.js + config-filters.js"] --> U["utils.js + icons.js + sound.js"]
    U --> S["state.js (State Machine & Sync Undo)"]
    S --> F["filters.js (69-Predicate Question Deck)"]
    F --> E["entropy.js (Shannon Coach & Greedy Oracle)"]
    E --> R["renderer.js (DOM Board, Modals, Canvas Charts)"]
    R --> G["game.js (Boot, Shortcuts, Event Wiring)"]
```

---

## 2. Synchronous State & Animation-Timer Cancellation

To make rapid clicking, step undo (`Ctrl/⌘+Z`), full-question undo (`Full Q`), and board reset (`Reset`) deterministic and immune to out-of-order stagger animations:

- **`state.board`** (length `121` boolean mask) is mutated **synchronously** inside [`applyFilter()`](../js/filters.js), [`toggleCard()`](../js/filters.js), [`undoLast()`](../js/state.js), [`undoFullQuestion()`](../js/state.js), and [`resetBoard()`](../js/state.js).
- Before any bulk state mutation, `clearBoardAnimTimers()` cancels all queued CSS flip `setTimeout` handles and `syncBoardDomFromState()` immediately aligns DOM `.flipped` + `aria-pressed` state with `state.board`.
- Staggered card-flip animations only animate DOM classes (`setCardFlipped`) after authoritative state updates have already settled.

---

## 3. Information-Theory Engine (`js/entropy.js`)

The optional toggleable **Shannon Entropy Coach** models deduction over the remaining uniform hypothesis space $S \subseteq \mathcal{C}$ (`|C| = 121`) without altering default casual gameplay:

- **Remaining Hypothesis Entropy:**
  $$H(S) = \log_2 |S| \quad (\text{bits})$$
  Starting uncertainty over 121 cards is $\log_2(121) \approx 6.92\text{ bits}$.
- **Expected Information Gain per Binary Question $q$:**
  Given $k = |\{c \in S : q(c) = \text{true}\}|$ matching candidates and partition ratio $p = k / |S|$, the expected bit gain is binary Shannon entropy:
  $$H_2(p) = -\bigl(p \log_2 p + (1 - p)\log_2(1 - p)\bigr)$$
  Every eligible chip in `Core`, `Elixir`, `Roles`, and `Traits` displays its live $+H_2(p)$ bit gain (`+X.XXb`), while `getBestEntropyQuestion(activeCards)` highlights the tie-broken maximum across all 69 predicates.
- **Greedy Decision-Tree Oracle (`simulateGreedyEntropyOracle`):**
  Iteratively partitions the candidate pool using the maximum-$H_2(p)$ predicate until reaching a singleton card (`|S| = 1`) or an indistinguishable predicate equivalence class, producing a benchmark curve plotted alongside player progression on the Solo Results screen.

### Verified 121-Card Dataset Benchmark

Measured deterministically by `computeDatasetEntropyBenchmark(CARDS)` in [`tests-internal/entropy.test.js`](../tests-internal/entropy.test.js):

| Metric | Verified Value |
|---|---:|
| Card Roster Size | `121` cards |
| Question Predicate Universe | `69` binary filters (`Core` 12 · `Elixir` 45 · `Roles` 8 · `Traits` 4) |
| Theoretical Lower Bound ($\log_2 121$) | `6.92` bits |
| Optimal Opening Split (`Male`: `63 / 58`) | `0.9988` bits |
| Uniquely Separable Signatures (`|S| = 1`) | `108 / 121` cards |
| Predicate Equivalence Classes (`|S| > 1`) | `6` twin/triplet groups (`13` cards) |
| Greedy Oracle Mean Filter Steps | `6.88` steps (`max 8`) |
| Greedy Oracle Mean Total Questions (incl. guess) | `7.94` questions |

---

## 4. Security & Testing Architecture

- **Content Security Policy:** Strict `<meta http-equiv="Content-Security-Policy">` in [`index.html`](../index.html) enforces `script-src 'self'`, `base-uri 'self'`, `form-action 'self'`, and allowlisted card-art CDNs (`royaleapi.github.io`, `royaleapi.com`, `statsroyale.com`, `deckshop.pro`, `nexus.elixir.run`).
- **XSS Prevention:** All card names and dynamic labels rendered into `innerHTML` pass through `escapeHtml()`.
- **Zero-Dependency CI Verification:**
  - `tests-internal/logic.test.js`: 9 tests enforcing schema validity and strict 121-card parity across `js/cards.js`, `data/CARDS_DATA.json`, `js/cards-annotations.js`, and `js/config-filters.js`.
  - `tests-internal/entropy.test.js`: 5 tests verifying Shannon bit math and full-121-card greedy decision-tree termination bounds.
  - `tests-internal/game-logic.test.js`: 17 headless VM regression tests covering Solo CPU mode, 2P `IS / NOT` polarity, undo races, autocomplete ranking, tie highlighting, Web Audio no-ops, and Entropy Coach metrics.
