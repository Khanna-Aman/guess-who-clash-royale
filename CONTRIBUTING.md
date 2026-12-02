# Contributing to Clash Royale – Guess Who?

This repository is maintained as a self-contained, zero-dependency static web app. If you fork it or submit a PR, follow the conventions below.

---

## 🃏 Card Data Parity

Card data spans four files that must stay strictly in sync (enforced automatically by `tests-internal/logic.test.js`):

| File | Purpose |
|---|---|
| `js/cards.js` | Runtime card array (`CARDS_DATA_JSON`) for zero-build `file://` compatibility |
| `data/CARDS_DATA.json` | Identical JSON mirror of `js/cards.js` |
| `js/cards-annotations.js` | Manual annotations (`hasHero`, `isGoblin`, `isUndead`, `isMan`, `isHuman`) |
| `js/config-filters.js` | Role sets (`SWARM_CARDS`, `TANK_CARDS`, `SPAWNER_CARDS`, `WIN_CON_CARDS`) |

### Card Schema

```js
{
  name:    "Knight",         // Exact in-game name
  rarity:  "Common",         // "Common" | "Rare" | "Epic" | "Legendary" | "Champion"
  elixir:  3,                // Integer 0–10 (0 for Mirror / variable cost)
  type:    "Troop",          // "Troop" | "Spell" | "Building"
  target:  "Ground",         // "Ground" | "Air & Ground" | "Buildings" | "None"
  hasEvo:  true,             // Evolution variant exists
  hasHero: true,             // Hero Skin variant exists
  flying:  false,            // Moves as an air unit
  isGoblin: false,
  isUndead: false,
  isMan:    true,
  isHuman:  true,
}
```

---

## 🧪 Testing Requirements

Run the full zero-dependency test suite before opening a PR:

```bash
node --test tests-internal/*.test.js
```

All syntax checks (`node -c js/*.js`) and tests must pass for the required GitHub Actions `Test` check to go green.

---

## 📐 Code Style

- Pure vanilla HTML, CSS, and ES2020 JavaScript — no frameworks or build tools.
- Keep state mutations synchronous (`js/state.js`) and cancel pending board animations before mutating `state.board`.
- Escape any dynamic strings inserted into `innerHTML` with `escapeHtml()`.
- Keep responsive `@media` overrides at the bottom of `css/styles.css`.
