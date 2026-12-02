/**
 * game-logic.test.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Headless VM test suite exercising the real browser modules (utils, state,
 * filters, renderer) with a rich DOM + storage + deferred-timer stub.
 *
 * Run with: node --test tests-internal/*.test.js
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

/**
 * Build a fresh VM sandbox loading the full game runtime.
 * `deferTimers: true` queues setTimeout callbacks instead of running them
 * inline so we can test rapid-action timer cancellation & race safety.
 */
function makeGame({ deferTimers = false } = {}) {
    const registry = {};
    const store = new Map();
    const toasts = [];
    let nextTimerId = 1;
    const timers = new Map();

    const mkEl = (tag = 'div') => {
        const el = {
            tagName: tag.toUpperCase(),
            _cls: new Set(),
            attrs: {},
            style: {},
            _children: [],
            innerHTML: '',
            textContent: '',
            value: '',
            disabled: false,
            dataset: {},
            classList: {
                add(...c) { c.forEach(x => x && el._cls.add(x)); },
                remove(...c) { c.forEach(x => x && el._cls.delete(x)); },
                toggle(c, f) {
                    const on = f === undefined ? !el._cls.has(c) : Boolean(f);
                    on ? el._cls.add(c) : el._cls.delete(c);
                    return on;
                },
                contains(c) { return el._cls.has(c); },
            },
            setAttribute(k, v) { el.attrs[k] = String(v); },
            getAttribute(k) { return el.attrs[k]; },
            appendChild(c) {
                if (c && c._isFragment) {
                    c._children.forEach(ch => el._children.push(ch));
                } else {
                    el._children.push(c);
                }
                return c;
            },
            querySelector(sel) {
                if (sel === '.q-log-list') return el._children.find(c => c.classList.contains('q-log-list')) || null;
                return null;
            },
            querySelectorAll(sel) {
                if (sel === '.guess-match-item') return el._children.filter(c => c.classList.contains('guess-match-item'));
                return [];
            },
            remove() {},
            focus() {},
            addEventListener() {},
            getBoundingClientRect() { return { width: 480, height: 180 }; },
            getContext() {
                return {
                    scale() {}, clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
                    stroke() {}, arc() {}, fill() {}, fillText() {},
                };
            },
        };
        Object.defineProperty(el, 'id', {
            get() { return el._id || ''; },
            set(v) { el._id = v; if (v) registry[v] = el; },
        });
        Object.defineProperty(el, 'className', {
            get() { return [...el._cls].join(' '); },
            set(v) { el._cls = new Set(String(v).split(/\s+/).filter(Boolean)); },
        });
        return el;
    };

    // Pre-register key DOM nodes exercised by renderer & filters
    const keyIds = [
        'startScreen', 'pickScreen', 'gameScreen', 'passDeviceScreen', 'resultsScreen',
        'cardBoard', 'activeCardCount', 'currentPlayerLabel', 'currentScore',
        'phaseBanner', 'soloAnswerBanner', 'btnGuess', 'btnGiveUp', 'btnHoldView',
        'btnScoreMinus', 'btnScorePlus', 'secretSlot', 'railSecretLabel',
        'guessModal', 'guessInput', 'guessSuggestions', 'btnGuessConfirm', 'btnGuessCancel', 'guessPrompt',
        'sortKey', 'btnSortDir', 'btnViewAll', 'btnViewActive',
        'resultVerdict', 'resultsScoresVersus', 'resultsScoresSolo', 'resultsSecretReveal',
        'resultScoreP1', 'resultScoreP2', 'resultScoreSolo', 'resultBestSolo', 'resultStreakSolo',
        'statsTableBody', 'statsP1Header', 'statsP2Header', 'progressionCanvas',
        'startSoloStats', 'toast-container',
    ];
    keyIds.forEach(id => {
        const el = mkEl();
        el.id = id;
    });

    const qLogPanel = mkEl();
    qLogPanel.classList.add('q-log-panel');

    const localStorageStub = {
        getItem(k) { return store.has(k) ? store.get(k) : null; },
        setItem(k, v) { store.set(k, String(v)); },
        removeItem(k) { store.delete(k); },
    };

    const setTimeoutStub = (fn, delay = 0) => {
        const id = nextTimerId++;
        if (deferTimers) {
            timers.set(id, { fn, delay });
        } else {
            fn();
        }
        return id;
    };
    const clearTimeoutStub = (id) => { timers.delete(id); };
    const flushTimers = () => {
        const queued = [...timers.entries()];
        timers.clear();
        queued.forEach(([, t]) => t.fn());
    };

    const ctx = {
        console,
        Math,
        setTimeout: setTimeoutStub,
        clearTimeout: clearTimeoutStub,
        localStorage: localStorageStub,
        document: {
            getElementById: (id) => registry[id] || null,
            querySelector: (sel) => (sel === '.q-log-panel' ? qLogPanel : null),
            querySelectorAll: () => [],
            createElement: (tag) => mkEl(tag),
            createDocumentFragment: () => ({ _isFragment: true, _children: [], appendChild(c) { this._children.push(c); } }),
            addEventListener() {},
        },
        window: { devicePixelRatio: 1 },
        location: { reload() {} },
    };
    ctx.globalThis = ctx;
    vm.createContext(ctx);

    for (const f of [
        'js/cards.js', 'js/cards-annotations.js', 'js/config-filters.js',
        'js/utils.js', 'js/state.js', 'js/filters.js', 'js/renderer.js',
    ]) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
    }
    vm.runInContext('CARDS = mergeCoreAndAnnotations(CARDS_DATA_JSON, CARD_ANNOTATIONS);', ctx);

    // Intercept showToast so tests can inspect toast messages
    ctx.showToast = (msg, type = 'info') => { toasts.push({ msg, type }); };

    const run = (code) => vm.runInContext(code, ctx);
    return { ctx, run, registry, toasts, flushTimers, timers };
}

test('escapeHtml neutralizes HTML/JS-breaking characters', () => {
    const { run } = makeGame();
    assert.strictEqual(run(`escapeHtml("<b>'\\"&")`), '&lt;b&gt;&#39;&quot;&amp;');
    assert.strictEqual(run(`escapeHtml("Dragon's Lair")`), 'Dragon&#39;s Lair');
});

test('toSlug + getCardImg produce valid RoyaleAPI primary CDN URLs (including Void fix)', () => {
    const { run } = makeGame();
    assert.strictEqual(run(`toSlug("P.E.K.K.A")`), 'pekka');
    assert.strictEqual(run(`toSlug("Mini P.E.K.K.A")`), 'mini-pekka');
    assert.strictEqual(run(`toSlug("X-Bow")`), 'x-bow');
    assert.ok(run(`getCardImg("Void")`).endsWith('/void.png'), 'Void resolves to working /void.png (not 404 /void-spell.png)');
    assert.ok(run(`getCardImg("The Log")`).endsWith('/the-log.png'));
});

test('adjustScore floors at 0', () => {
    const { run } = makeGame();
    run('startGuessingPhase(1);');
    run('adjustScore(1, -5);');
    assert.strictEqual(run('state.scoreP1'), 0);
    run('adjustScore(1, 3);');
    assert.strictEqual(run('state.scoreP1'), 3);
});

test('applyFilter eliminates non-matching cards and records one question', () => {
    const { run } = makeGame();
    run('startGuessingPhase(1);');
    run(`applyFilter(c => c.rarity === 'Common', 1, 'Rarity: Common');`);
    const active = run('state.board.filter(Boolean).length');
    const commons = run(`CARDS.filter(c => c.rarity === 'Common').length`);
    assert.strictEqual(active, commons);
    assert.strictEqual(run('state.scoreP1'), 1);
    assert.strictEqual(run('state.history.length'), 1);
    assert.strictEqual(run('state.questionLog.length'), 1);
    assert.strictEqual(run('state.progressionP1.length'), 1);
});

test('applyFilter with zero eliminations does not charge a point', () => {
    const { run } = makeGame();
    run('startGuessingPhase(1);');
    run(`applyFilter(() => true, 1, 'no-op');`);
    assert.strictEqual(run('state.scoreP1'), 0);
    assert.strictEqual(run('state.history.length'), 0);
});

test('REGRESSION (C1): undo after manual custom "+" keeps history/progression/log/score aligned', () => {
    const { run } = makeGame();
    run('startGuessingPhase(1);');
    run(`applyFilter(c => c.rarity === 'Common', 1, 'Rarity: Common');`);
    run(`(function(){
        const active = state.board.filter(Boolean).length;
        state.progressionP1.push(active);
        state.history.push({ type: 'manual', flips: [] });
        state.questionLog.push({ label: 'Custom', eliminated: 0, activeAfter: active, isManual: true });
        adjustScore(1, 1);
    })();`);
    assert.strictEqual(run('state.history.length'), 2);
    run('undoLast(1);');
    assert.strictEqual(run('state.history.length'), 1);
    assert.strictEqual(run('state.progressionP1.length'), 1);
    assert.strictEqual(run('state.questionLog.length'), 1);
    assert.strictEqual(run('state.scoreP1'), 1);
});

test('REGRESSION (Async Timer Race): rapid applyFilter + undoLast + resetBoard never corrupts board state', () => {
    const { run, flushTimers } = makeGame({ deferTimers: true });
    run('startGuessingPhase(1);');
    // Apply two filters, immediately undo one while timers are still pending, then flush
    run(`applyFilter(c => c.type === 'Troop', 1, 'Type: Troop');`);
    const afterTroop = run('state.board.filter(Boolean).length');
    run(`applyFilter(c => c.rarity === 'Legendary', 1, 'Rarity: Legendary');`);
    run('undoLast(1);');
    // State must ALREADY be restored synchronously before any timer runs
    assert.strictEqual(run('state.board.filter(Boolean).length'), afterTroop);
    assert.strictEqual(run('state.scoreP1'), 1);
    // Flushing animations must NOT re-corrupt board state
    flushTimers();
    assert.strictEqual(run('state.board.filter(Boolean).length'), afterTroop);

    // Rapid resetBoard while animations exist
    run('resetBoard();');
    assert.strictEqual(run('state.board.every(Boolean)'), true);
    assert.strictEqual(run('state.scoreP1'), 0);
    flushTimers();
    assert.strictEqual(run('state.board.every(Boolean)'), true);
});

test('REGRESSION (Full-Q Undo): undoes trailing manual flips AND the preceding filter synchronously', () => {
    const { run } = makeGame({ deferTimers: true });
    run('startGuessingPhase(1);');
    const total = run('CARDS.length');
    run(`applyFilter(c => c.rarity === 'Common', 1, 'Rarity: Common');`);
    const firstActiveIdx = run('state.board.findIndex(Boolean)');
    run(`toggleCard(${firstActiveIdx});`);
    assert.strictEqual(run('state.history.length'), 2);
    run('undoFullQuestion(1);');
    assert.strictEqual(run('state.board.filter(Boolean).length'), total);
    assert.strictEqual(run('state.history.length'), 0);
    assert.strictEqual(run('state.scoreP1'), 0);
});

test('SOLO MODE: CPU auto-answers YES and NO and never eliminates its own secret card', () => {
    const { run } = makeGame();
    // Force deterministic secret card: find Knight (Common, Troop, 3 elixir)
    run('startSoloGame(() => 0);');
    run(`state.secretCPU = CARDS.find(c => c.name === 'Knight');`);
    const knightIdx = run(`CARDS.findIndex(c => c.name === 'Knight')`);

    // Ask YES question: Is it a Troop? -> YES, all non-troops eliminated
    const yesRes = run(`askFilterQuestion(c => c.type === 'Troop', 1, 'Type: Troop')`);
    assert.strictEqual(yesRes.answer, true);
    assert.strictEqual(yesRes.charged, true);
    assert.strictEqual(run(`state.board[${knightIdx}]`), true, 'Secret card remains active after YES');
    assert.strictEqual(run('state.scoreP1'), 1);

    // Ask NO question: Is it Legendary? -> NO, all Legendaries eliminated, Knight remains active
    const noRes = run(`askFilterQuestion(c => c.rarity === 'Legendary', 1, 'Rarity: Legendary')`);
    assert.strictEqual(noRes.answer, false);
    assert.strictEqual(noRes.charged, true);
    assert.strictEqual(run(`state.board[${knightIdx}]`), true, 'Secret card remains active after NO');
    assert.strictEqual(run('state.scoreP1'), 2);

    // Ask redundant question (already eliminated all Legendaries) -> 0 eliminated, no point charged
    const dupRes = run(`askFilterQuestion(c => c.rarity === 'Legendary', 1, 'Rarity: Legendary')`);
    assert.strictEqual(dupRes.charged, false);
    assert.strictEqual(dupRes.eliminated, 0);
    assert.strictEqual(run('state.scoreP1'), 2, 'Redundant Solo question must not charge a point');
});

test('SCORING RULE: every guess (correct and wrong) charges +1 point and Solo persists Personal Best', () => {
    const { run } = makeGame();
    run('startSoloGame(() => 0);');
    run(`state.secretCPU = CARDS.find(c => c.name === 'Knight');`);

    // Wrong guess -> +1
    const miss = run(`recordGuess(1, 'Archers')`);
    assert.strictEqual(miss.correct, false);
    assert.strictEqual(run('state.scoreP1'), 1);

    // Correct guess -> +1 (total 2)
    const hit = run(`recordGuess(1, 'Knight')`);
    assert.strictEqual(hit.correct, true);
    assert.strictEqual(run('state.scoreP1'), 2);
    assert.strictEqual(run('state.soloRecord.isNewBest'), true);
    assert.strictEqual(run('loadSoloStats().bestScore'), 2);
    assert.strictEqual(run('loadSoloStats().streak'), 1);

    // Second Solo win in 1 guess beats personal best
    run('startSoloGame(() => 0);');
    run(`state.secretCPU = CARDS.find(c => c.name === 'Zap');`);
    const fastHit = run(`recordGuess(1, 'Zap')`);
    assert.strictEqual(fastHit.correct, true);
    assert.strictEqual(run('state.scoreP1'), 1);
    assert.strictEqual(run('loadSoloStats().bestScore'), 1);
    assert.strictEqual(run('loadSoloStats().streak'), 2);

    // Give up resets streak without overwriting personal best
    run('startSoloGame(() => 0);');
    run('giveUpSolo();');
    assert.strictEqual(run('loadSoloStats().bestScore'), 1);
    assert.strictEqual(run('loadSoloStats().streak'), 0);
});

test('REGRESSION (Stats Tie Bug): tied numeric metrics do NOT highlight Player 2 as winner', () => {
    const { run, registry } = makeGame();
    run('newGame(GameMode.VERSUS);');
    run('state.scoreP1 = 4; state.scoreP2 = 4;');
    run('state.progressionP1 = [60, 20, 5, 1]; state.progressionP2 = [60, 20, 5, 1];');
    run('renderStats();');

    const rows = registry['statsTableBody']._children;
    assert.strictEqual(rows.length, 8, '8 stats rows rendered');
    rows.forEach((tr, idx) => {
        assert.ok(!tr.innerHTML.includes('stats-win'), `Row ${idx} should not mark a winner on a tie`);
        assert.ok(!tr.innerHTML.includes('stats-lose'), `Row ${idx} should not mark a loser on a tie`);
    });
});

test('REGRESSION (Autocomplete Exact Match): typing "Giant" enables Confirm and ranks "Giant" first', () => {
    const { run, registry } = makeGame();
    registry['guessInput'].value = 'Giant';
    run('onGuessInput();');

    assert.strictEqual(registry['btnGuessConfirm'].disabled, false, 'Exact match "Giant" must enable Confirm even when Royal Giant / Electro Giant also match');
    const suggestions = registry['guessSuggestions']._children;
    assert.ok(suggestions.length > 1, 'Multiple Giant cards suggested');
    assert.strictEqual(suggestions[0].textContent, 'Giant', 'Exact match "Giant" ranked first');
});

test('Turn isolation: starting Player 2 resets sortKey, sortDir, and viewMode to defaults', () => {
    const { run } = makeGame();
    run('startGuessingPhase(1);');
    run(`state.sortKey = 'elixir'; state.sortDir = 'desc'; state.viewMode = 'active';`);
    run('startGuessingPhase(2);');
    assert.strictEqual(run('state.sortKey'), 'default');
    assert.strictEqual(run('state.sortDir'), 'asc');
    assert.strictEqual(run('state.viewMode'), 'all');
});
