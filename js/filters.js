/**
 * filters.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Card flipping, Tactile Question Deck definitions (all 16 filter dimensions),
 * Solo CPU auto-answering, and 2-Player IS/NOT filtering.
 */

'use strict';

const ELIXIR_OPS = [
    { op: 'eq', symbol: '=', label: '=' },
    { op: 'lte', symbol: '≤', label: '≤' },
    { op: 'gte', symbol: '≥', label: '≥' },
    { op: 'lt', symbol: '<', label: '<' },
    { op: 'gt', symbol: '>', label: '>' },
];

const QUESTION_DECK = {
    core: [
        {
            group: 'Card Type',
            items: [
                { id: 'type:Troop', label: 'Troop', matchFn: c => c.type === 'Troop' },
                { id: 'type:Spell', label: 'Spell', matchFn: c => c.type === 'Spell' },
                { id: 'type:Building', label: 'Building', matchFn: c => c.type === 'Building' },
            ],
        },
        {
            group: 'Rarity',
            items: [
                { id: 'rarity:Common', label: 'Common', badgeClass: 'dot-common', matchFn: c => c.rarity === 'Common' },
                { id: 'rarity:Rare', label: 'Rare', badgeClass: 'dot-rare', matchFn: c => c.rarity === 'Rare' },
                { id: 'rarity:Epic', label: 'Epic', badgeClass: 'dot-epic', matchFn: c => c.rarity === 'Epic' },
                { id: 'rarity:Legendary', label: 'Legendary', badgeClass: 'dot-legendary', matchFn: c => c.rarity === 'Legendary' },
                { id: 'rarity:Champion', label: 'Champion', badgeClass: 'dot-champion', matchFn: c => c.rarity === 'Champion' },
            ],
        },
        {
            group: 'Attacks',
            items: [
                { id: 'target:Air & Ground', label: 'Air & Ground', matchFn: c => c.target === 'Air & Ground' },
                { id: 'target:Ground', label: 'Ground Only', matchFn: c => c.target === 'Ground' },
                { id: 'target:Buildings', label: 'Buildings Only', matchFn: c => c.target === 'Buildings' },
                { id: 'target:None', label: 'Non-Attacking', matchFn: c => c.target === 'None' },
            ],
        },
    ],
    roles: [
        {
            group: 'Arena Mechanics',
            items: [
                { id: 'flying', label: 'Flying Unit', matchFn: c => Boolean(c.flying) },
                { id: 'hitsAir', label: 'Can Hit Air', matchFn: c => c.target === 'Air & Ground' },
                { id: 'hasEvo', label: 'Has Evolution', matchFn: c => Boolean(c.hasEvo) },
                { id: 'hasHero', label: 'Has Hero Skin', matchFn: c => Boolean(c.hasHero) },
            ],
        },
        {
            group: 'Battle Role',
            items: [
                { id: 'wincon', label: 'Win Condition', matchFn: c => WIN_CON_CARDS.has(c.name) },
                { id: 'swarm', label: 'Swarm', matchFn: c => SWARM_CARDS.has(c.name) },
                { id: 'tank', label: 'Tank', matchFn: c => TANK_CARDS.has(c.name) },
                { id: 'spawner', label: 'Spawner', matchFn: c => SPAWNER_CARDS.has(c.name) },
            ],
        },
    ],
    traits: [
        {
            group: 'Creature & Identity',
            items: [
                { id: 'isGoblin', label: 'Goblin', matchFn: c => Boolean(c.isGoblin) },
                { id: 'isUndead', label: 'Undead', matchFn: c => Boolean(c.isUndead) },
                { id: 'isMan', label: 'Male', matchFn: c => Boolean(c.isMan) },
                { id: 'isHuman', label: 'Human', matchFn: c => Boolean(c.isHuman) },
            ],
        },
    ],
};

function buildElixirQuestion(op, cost) {
    const opObj = ELIXIR_OPS.find(o => o.op === op) || ELIXIR_OPS[0];
    let matchFn;
    if (op === 'eq') matchFn = c => c.elixir === cost;
    else if (op === 'gt') matchFn = c => c.elixir > cost;
    else if (op === 'lt') matchFn = c => c.elixir < cost;
    else if (op === 'gte') matchFn = c => c.elixir >= cost;
    else matchFn = c => c.elixir <= cost;
    return {
        id: `elixir:${op}:${cost}`,
        label: `Elixir ${opObj.symbol} ${cost}`,
        shortLabel: String(cost),
        matchFn,
    };
}

/**
 * Compute live active-card split count for a question item so pills display
 * how many active cards match and dim when already decided.
 */
function getSplitCount(matchFn) {
    let totalActive = 0;
    let matching = 0;
    for (let i = 0; i < CARDS.length; i++) {
        if (state.board[i]) {
            totalActive += 1;
            if (matchFn(CARDS[i])) matching += 1;
        }
    }

    let canEliminate;
    if (state.mode === GameMode.SOLO) {
        canEliminate = matching > 0 && matching < totalActive;
    } else if (state.versusNegate) {
        canEliminate = matching > 0 && totalActive > 0;
    } else {
        canEliminate = matching < totalActive && totalActive > 0;
    }

    return { matching, totalActive, canEliminate };
}

function toggleCard(i) {
    if (i < 0 || i >= state.board.length) return;
    const wasActive = state.board[i];
    state.history.push({ type: 'flip', index: i, prevState: wasActive });
    state.board[i] = !wasActive;
    setCardFlipped(document.getElementById(`card-${i}`), !state.board[i]);
    if (typeof SoundFX !== 'undefined') SoundFX.playFlip();
    if (typeof renderQuestionDeck === 'function') renderQuestionDeck();
    updateActiveCount();
}

/**
 * Eliminate all currently active cards where `matchFn(card)` is false.
 * Mutates `state.board` synchronously so rapid actions cannot race.
 */
function applyFilter(matchFn, player, label, options = {}) {
    clearBoardAnimTimers();
    syncBoardDomFromState();

    const activeBefore = state.board.filter(Boolean).length;
    const flippedIndices = [];
    const prevStates = [];

    CARDS.forEach((card, i) => {
        if (!matchFn(card) && state.board[i]) {
            flippedIndices.push(i);
            prevStates.push(true);
            state.board[i] = false;
        }
    });

    if (flippedIndices.length === 0) {
        const msg = options.zeroToast || 'No cards were eliminated by this filter.';
        showToast(msg, 'warn');
        return { eliminated: 0, charged: false };
    }

    state.history.push({ type: 'filter', indices: flippedIndices, prevStates });

    const MAX_STAGGER = 360;
    const step = Math.min(12, MAX_STAGGER / flippedIndices.length);
    flippedIndices.forEach((idx, k) => {
        scheduleBoardAnim(() => {
            setCardFlipped(document.getElementById(`card-${idx}`), true);
        }, (k + 1) * step);
    });

    const active = state.board.filter(Boolean).length;
    const eliminated = flippedIndices.length;
    const bitsGained = (activeBefore > 0 && active > 0) ? Math.log2(activeBefore / active) : 0;

    const prog = player === 1 ? state.progressionP1 : state.progressionP2;
    prog.push(active);

    state.questionLog.push({
        label,
        eliminated,
        activeAfter: active,
        bitsGained,
        isManual: false,
        soloMeta: options.soloMeta || null,
    });
    if (options.soloMeta) {
        state.lastAnswer = options.soloMeta;
        if (typeof updateSoloAnswerBanner === 'function') updateSoloAnswerBanner();
    }

    renderQuestionLog();
    adjustScore(player, 1);
    if (typeof renderQuestionDeck === 'function') renderQuestionDeck();
    updateActiveCount();
    return { eliminated, charged: true };
}

/**
 * High-level question handler shared by both modes:
 * - In 2-Player Pass-the-Device: keeps cards matching `matchFn`.
 * - In Solo vs CPU: tests `matchFn(state.secretCPU)`, announces Yes/No, and
 *   automatically eliminates the ruled-out half of the board.
 */
function askFilterQuestion(matchFn, player, label) {
    if (state.mode === GameMode.SOLO && state.secretCPU) {
        const isYes = Boolean(matchFn(state.secretCPU));
        const effectiveFn = isYes ? matchFn : (c => !matchFn(c));
        const verdictPrefix = isYes ? 'YES' : 'NO';
        const soloMeta = {
            verdict: isYes,
            label,
            text: isYes
                ? `YES — Secret card matches "${label}"`
                : `NO — Secret card does NOT match "${label}"`,
        };

        const res = applyFilter(effectiveFn, player, label, {
            soloMeta,
            zeroToast: `CPU says ${verdictPrefix} — already known (0 eliminated, no point charged).`,
        });

        if (res.charged) {
            if (typeof SoundFX !== 'undefined') {
                if (isYes) SoundFX.playYes();
                else SoundFX.playNo();
            }
            showToast(
                `${verdictPrefix} — Eliminated ${res.eliminated} card${res.eliminated === 1 ? '' : 's'}`,
                isYes ? 'success' : 'info'
            );
        } else {
            state.lastAnswer = soloMeta;
            if (typeof updateSoloAnswerBanner === 'function') updateSoloAnswerBanner();
        }
        return { ...res, answer: isYes };
    }

    const res = applyFilter(matchFn, player, label);
    if (res.charged && typeof SoundFX !== 'undefined') SoundFX.playFlip();
    return res;
}

/** Execute a Question Deck item respecting Solo auto-answer or 2P IS/NOT polarity. */
function executeDeckQuestion(item) {
    if (!item || typeof item.matchFn !== 'function') return null;
    if (state.mode === GameMode.SOLO) {
        return askFilterQuestion(item.matchFn, state.currentPlayer, item.label);
    }
    const negate = Boolean(state.versusNegate);
    const fn = negate ? (c => !item.matchFn(c)) : item.matchFn;
    const label = negate ? `Not ${item.label}` : item.label;
    return askFilterQuestion(fn, state.currentPlayer, label);
}

function wireFilterEvents() {
    document.querySelectorAll('.deck-tab').forEach(tabBtn => {
        tabBtn.onclick = () => {
            const tab = tabBtn.dataset.tab || 'core';
            state.deckTab = tab;
            if (typeof renderQuestionDeck === 'function') renderQuestionDeck();
        };
    });

    const wrap = document.getElementById('versusPolarityWrap');
    const btnIs = document.getElementById('btnPolarityIs');
    const btnNot = document.getElementById('btnPolarityNot');
    if (wrap) wrap.classList.toggle('hidden', state.mode === GameMode.SOLO);

    const syncPolarity = () => {
        if (btnIs) {
            btnIs.classList.toggle('active', !state.versusNegate);
            btnIs.setAttribute('aria-pressed', String(!state.versusNegate));
        }
        if (btnNot) {
            btnNot.classList.toggle('active', state.versusNegate);
            btnNot.setAttribute('aria-pressed', String(state.versusNegate));
        }
    };

    if (btnIs) {
        btnIs.onclick = () => {
            state.versusNegate = false;
            syncPolarity();
            if (typeof renderQuestionDeck === 'function') renderQuestionDeck();
        };
    }
    if (btnNot) {
        btnNot.onclick = () => {
            state.versusNegate = true;
            syncPolarity();
            if (typeof renderQuestionDeck === 'function') renderQuestionDeck();
        };
    }
    syncPolarity();
}
