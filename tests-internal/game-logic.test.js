/**
 * game-logic.test.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Headless VM test suite exercising the real browser modules (icons, sound,
 * utils, state, filters, renderer) with a rich DOM + storage + deferred-timer stub.
 *
 * Run with: node --test tests-internal/*.test.js
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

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
            scrollIntoView() {},
            addEventListener() {},
            getBoundingClientRect() { return { width: 480, height: 180 }; },
            getContext() {
                return {
                    scale() {}, clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
                    stroke() {}, arc() {}, fill() {}, fillText() {}, setLineDash() {},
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

    const keyIds = [
        'startScreen', 'pickScreen', 'gameScreen', 'passDeviceScreen', 'resultsScreen',
        'cardBoard', 'activeCardCount', 'currentPlayerLabel', 'currentScore',
        'phaseBanner', 'soloAnswerBanner', 'btnGuess', 'btnGuessText', 'btnGiveUp', 'btnHoldView',
        'btnScoreMinus', 'btnScorePlus', 'secretSlot', 'railSecretLabel', 'btnSoundToggle',
        'questionDeckBody', 'entropyCoachBar', 'btnEntropyToggle',
        'mobileActionDock', 'mobileActiveCount', 'btnMobileGuess', 'btnMobileGuessText', 'btnMobileRailJump',
        'versusPolarityWrap', 'btnPolarityIs', 'btnPolarityNot',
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
        'js/icons.js', 'js/sound.js', 'js/utils.js', 'js/state.js', 'js/filters.js', 'js/entropy.js', 'js/renderer.js',
    ]) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
    }
    vm.runInContext('CARDS = mergeCoreAndAnnotations(CARDS_DATA_JSON, CARD_ANNOTATIONS);', ctx);

    ctx.showToast = (msg, type = 'info') => { toasts.push({ msg, type }); };

    const run = (code) => vm.runInContext(code, ctx);
    return { ctx, run, registry, toasts, flushTimers, timers, store };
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
    assert.ok(run(`getCardImg("Void")`).endsWith('/void.png'));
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
        state.questionLog.push({ label: 'Custom Question', eliminated: 0, activeAfter: active, isManual: true });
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
    run(`applyFilter(c => c.type === 'Troop', 1, 'Troop');`);
    const afterTroop = run('state.board.filter(Boolean).length');
    run(`applyFilter(c => c.rarity === 'Legendary', 1, 'Legendary');`);
    run('undoLast(1);');
    assert.strictEqual(run('state.board.filter(Boolean).length'), afterTroop);
    assert.strictEqual(run('state.scoreP1'), 1);
    flushTimers();
    assert.strictEqual(run('state.board.filter(Boolean).length'), afterTroop);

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
    run(`applyFilter(c => c.rarity === 'Common', 1, 'Common');`);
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
    run('startSoloGame(() => 0);');
    run(`state.secretCPU = CARDS.find(c => c.name === 'Knight');`);
    const knightIdx = run(`CARDS.findIndex(c => c.name === 'Knight')`);

    const yesRes = run(`askFilterQuestion(c => c.type === 'Troop', 1, 'Troop')`);
    assert.strictEqual(yesRes.answer, true);
    assert.strictEqual(yesRes.charged, true);
    assert.strictEqual(run(`state.board[${knightIdx}]`), true);
    assert.strictEqual(run('state.scoreP1'), 1);

    const noRes = run(`askFilterQuestion(c => c.rarity === 'Legendary', 1, 'Legendary')`);
    assert.strictEqual(noRes.answer, false);
    assert.strictEqual(noRes.charged, true);
    assert.strictEqual(run(`state.board[${knightIdx}]`), true);
    assert.strictEqual(run('state.scoreP1'), 2);

    const dupRes = run(`askFilterQuestion(c => c.rarity === 'Legendary', 1, 'Legendary')`);
    assert.strictEqual(dupRes.charged, false);
    assert.strictEqual(dupRes.eliminated, 0);
    assert.strictEqual(run('state.scoreP1'), 2);
});

test('SCORING RULE: every guess (correct and wrong) charges +1 point and Solo persists Personal Best', () => {
    const { run } = makeGame();
    run('startSoloGame(() => 0);');
    run(`state.secretCPU = CARDS.find(c => c.name === 'Knight');`);

    const miss = run(`recordGuess(1, 'Archers')`);
    assert.strictEqual(miss.correct, false);
    assert.strictEqual(run('state.scoreP1'), 1);

    const hit = run(`recordGuess(1, 'Knight')`);
    assert.strictEqual(hit.correct, true);
    assert.strictEqual(run('state.scoreP1'), 2);
    assert.strictEqual(run('state.soloRecord.isNewBest'), true);
    assert.strictEqual(run('loadSoloStats().bestScore'), 2);
    assert.strictEqual(run('loadSoloStats().streak'), 1);

    run('startSoloGame(() => 0);');
    run(`state.secretCPU = CARDS.find(c => c.name === 'Zap');`);
    const fastHit = run(`recordGuess(1, 'Zap')`);
    assert.strictEqual(fastHit.correct, true);
    assert.strictEqual(run('loadSoloStats().bestScore'), 1);
    assert.strictEqual(run('loadSoloStats().streak'), 2);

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
    assert.strictEqual(rows.length, 8);
    rows.forEach((tr, idx) => {
        assert.ok(!tr.innerHTML.includes('stats-win'), `Row ${idx} should not mark a winner on a tie`);
        assert.ok(!tr.innerHTML.includes('stats-lose'), `Row ${idx} should not mark a loser on a tie`);
    });
});

test('REGRESSION (Autocomplete Exact Match): typing "Giant" enables Confirm and ranks "Giant" first', () => {
    const { run, registry } = makeGame();
    registry['guessInput'].value = 'Giant';
    run('onGuessInput();');

    assert.strictEqual(registry['btnGuessConfirm'].disabled, false);
    const suggestions = registry['guessSuggestions']._children;
    assert.ok(suggestions.length > 1);
    assert.strictEqual(suggestions[0].textContent, 'Giant');
});

test('Turn isolation: starting Player 2 resets sortKey, sortDir, viewMode, and deck state', () => {
    const { run } = makeGame();
    run('startGuessingPhase(1);');
    run(`state.sortKey = 'elixir'; state.sortDir = 'desc'; state.viewMode = 'active'; state.deckTab = 'roles'; state.versusNegate = true;`);
    run('startGuessingPhase(2);');
    assert.strictEqual(run('state.sortKey'), 'default');
    assert.strictEqual(run('state.sortDir'), 'asc');
    assert.strictEqual(run('state.viewMode'), 'all');
    assert.strictEqual(run('state.deckTab'), 'core');
    assert.strictEqual(run('state.versusNegate'), false);
});

test('QUESTION DECK: covers all Core/Roles/Traits pills + getSplitCount reflects active board', () => {
    const { run } = makeGame();
    run('startSoloGame(() => 0);');
    run(`state.secretCPU = CARDS.find(c => c.name === 'Skeletons');`);

    const deckCounts = run(`({
        core: QUESTION_DECK.core.reduce((n, g) => n + g.items.length, 0),
        roles: QUESTION_DECK.roles.reduce((n, g) => n + g.items.length, 0),
        traits: QUESTION_DECK.traits.reduce((n, g) => n + g.items.length, 0),
    })`);
    assert.strictEqual(deckCounts.core, 12);
    assert.strictEqual(deckCounts.roles, 8);
    assert.strictEqual(deckCounts.traits, 4);

    // Before filtering, Legendary split is 21 / 121 and canEliminate === true
    const preSplit = run(`getSplitCount(c => c.rarity === 'Legendary')`);
    assert.strictEqual(preSplit.matching, 21);
    assert.strictEqual(preSplit.totalActive, 121);
    assert.strictEqual(preSplit.canEliminate, true);

    // Ask "Common" (Skeletons is Common -> YES, 29 active cards remain)
    run(`executeDeckQuestion(QUESTION_DECK.core[1].items[0])`);
    const postLegSplit = run(`getSplitCount(c => c.rarity === 'Legendary')`);
    assert.strictEqual(postLegSplit.matching, 0);
    assert.strictEqual(postLegSplit.canEliminate, false);
});

test('2P POLARITY: versusNegate (NOT) eliminates matching cards and logs "Not <Label>"', () => {
    const { run } = makeGame();
    run('newGame(GameMode.VERSUS);');
    run('startGuessingPhase(1);');
    const total = run('CARDS.length');
    const legCount = run(`CARDS.filter(c => c.rarity === 'Legendary').length`);

    run('state.versusNegate = true;');
    run(`executeDeckQuestion(QUESTION_DECK.core[1].items[3])`); // Legendary
    assert.strictEqual(run('state.board.filter(Boolean).length'), total - legCount);
    assert.strictEqual(run('state.questionLog[0].label'), 'Not Legendary');
    assert.strictEqual(run('state.scoreP1'), 1);
});

test('SOUND FX: mute toggle persists to localStorage and safely no-ops without AudioContext', () => {
    const { run, store } = makeGame();
    assert.strictEqual(run('SoundFX.isMuted()'), false);
    run('SoundFX.toggleMute();');
    assert.strictEqual(run('SoundFX.isMuted()'), true);
    assert.strictEqual(store.get('cr_guess_who_muted_v1'), '1');
    run('SoundFX.playFlip(); SoundFX.playYes(); SoundFX.playNo(); SoundFX.playWin();');
});

test('ENTROPY COACH & RESULTS: defaults OFF, computes bit gain when ON, and labels Reveal + Oracle par cleanly', () => {
    const { run, registry, store } = makeGame();
    run('startSoloGame(() => 0);');
    run(`state.secretCPU = CARDS.find(c => c.name === 'Knight');`);

    assert.strictEqual(run('state.entropyCoach'), false);
    assert.ok(registry['entropyCoachBar'].classList.contains('hidden'));

    run('saveEntropyPref(true); state.entropyCoach = loadEntropyPref(); renderQuestionDeck();');
    assert.strictEqual(store.get('cr_guess_who_entropy_v1'), '1');
    assert.ok(!registry['entropyCoachBar'].classList.contains('hidden'));
    assert.ok(registry['entropyCoachBar']._children.length >= 2);

    run(`executeDeckQuestion(QUESTION_DECK.core[0].items[0]);`);
    const bitsGained = run('state.questionLog[0].bitsGained');
    assert.ok(bitsGained > 0.4 && bitsGained < 0.6, `Expected Knight Troop bit gain ~0.476, got ${bitsGained}`);

    run('giveUpSolo();');
    const htmlRows = registry['statsTableBody']._children.map(tr => tr.innerHTML).join('\n');
    assert.ok(htmlRows.includes('Cards left at reveal'), 'Give Up results should label Cards left at reveal');
    assert.ok(htmlRows.includes('Entropy Oracle par'), 'Solo results should include Entropy Oracle par row');
});
