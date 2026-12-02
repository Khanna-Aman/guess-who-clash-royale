/**
 * filters.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Card flipping, filter evaluation (2P manual & Solo CPU auto-answering),
 * and filter bar event wiring.
 */

'use strict';

function toggleCard(i) {
    if (i < 0 || i >= state.board.length) return;
    const wasActive = state.board[i];
    state.history.push({ type: 'flip', index: i, prevState: wasActive });
    state.board[i] = !wasActive;
    setCardFlipped(document.getElementById(`card-${i}`), !state.board[i]);
    updateActiveCount();
}

/**
 * Eliminate all currently active cards where `matchFn(card)` is false.
 * Mutates `state.board` synchronously so rapid actions cannot race.
 */
function applyFilter(matchFn, player, label, options = {}) {
    clearBoardAnimTimers();
    syncBoardDomFromState();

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

    // Stagger visual flip animation (capped at ~360ms) using cancellable timers.
    const MAX_STAGGER = 360;
    const step = Math.min(12, MAX_STAGGER / flippedIndices.length);
    flippedIndices.forEach((idx, k) => {
        scheduleBoardAnim(() => {
            setCardFlipped(document.getElementById(`card-${idx}`), true);
        }, (k + 1) * step);
    });

    const active = state.board.filter(Boolean).length;
    const eliminated = flippedIndices.length;

    const prog = player === 1 ? state.progressionP1 : state.progressionP2;
    prog.push(active);

    const logEntry = {
        label,
        eliminated,
        activeAfter: active,
        isManual: false,
        soloMeta: options.soloMeta || null,
    };
    state.questionLog.push(logEntry);
    if (options.soloMeta) {
        state.lastAnswer = options.soloMeta;
        if (typeof updateSoloAnswerBanner === 'function') updateSoloAnswerBanner();
    }

    renderQuestionLog();
    adjustScore(player, 1);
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
        const soloLabel = `${isYes ? '✅' : '❌'} ${label}`;
        const soloMeta = {
            verdict: isYes,
            label,
            text: isYes
                ? `YES — Secret card matches "${label}"`
                : `NO — Secret card does NOT match "${label}"`,
        };

        const res = applyFilter(effectiveFn, player, soloLabel, {
            soloMeta,
            zeroToast: `CPU says ${verdictPrefix} — already known (0 eliminated, no point charged).`,
        });

        if (res.charged) {
            showToast(
                `${isYes ? '✅ YES' : '❌ NO'}! Eliminated ${res.eliminated} card${res.eliminated === 1 ? '' : 's'}.`,
                isYes ? 'success' : 'info'
            );
        } else {
            state.lastAnswer = soloMeta;
            if (typeof updateSoloAnswerBanner === 'function') updateSoloAnswerBanner();
        }
        return { ...res, answer: isYes };
    }

    return applyFilter(matchFn, player, label);
}

function setupFilter(id, fnBuilder, labelFn) {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = '';
    el.onchange = () => {
        const val = el.value;
        if (!val) return;
        const fn = fnBuilder(val);
        if (fn) askFilterQuestion(fn, state.currentPlayer, labelFn(val));
        setTimeout(() => { el.value = ''; }, 60);
    };
}

function wireFilterEvents() {
    // Rarity
    setupFilter('rarityFilter', v => (c => c.rarity === v), v => `Rarity: ${v}`);
    // Type
    setupFilter('typeFilter', v => (c => c.type === v), v => `Type: ${v}`);
    // Target (Mapped to 'attackFilter' in HTML)
    setupFilter('attackFilter', v => {
        const targetMap = {
            'air-ground': 'Air & Ground',
            'ground': 'Ground',
            'buildings': 'Buildings',
            'none': 'None',
        };
        const targetValue = targetMap[v] || v;
        return (c => c.target === targetValue);
    }, v => {
        const labelMap = { 'air-ground': 'Air & Ground', 'ground': 'Ground', 'buildings': 'Buildings', 'none': 'None' };
        return `Target: ${labelMap[v] || v}`;
    });
    // Role Sets
    setupFilter('swarmFilter', v => (c => v === 'yes' ? SWARM_CARDS.has(c.name) : !SWARM_CARDS.has(c.name)), v => `Swarm: ${v === 'yes' ? 'Yes' : 'No'}`);
    setupFilter('tankFilter', v => (c => v === 'yes' ? TANK_CARDS.has(c.name) : !TANK_CARDS.has(c.name)), v => `Tank: ${v === 'yes' ? 'Yes' : 'No'}`);
    setupFilter('spawnerFilter', v => (c => v === 'yes' ? SPAWNER_CARDS.has(c.name) : !SPAWNER_CARDS.has(c.name)), v => `Spawner: ${v === 'yes' ? 'Yes' : 'No'}`);
    setupFilter('winconFilter', v => (c => v === 'yes' ? WIN_CON_CARDS.has(c.name) : !WIN_CON_CARDS.has(c.name)), v => `Win-Con: ${v === 'yes' ? 'Yes' : 'No'}`);
    // Mechanics & Attributes
    setupFilter('airFilter', v => (c => v === 'yes' ? (c.target === 'Air & Ground') : (c.target !== 'Air & Ground')), v => `Hits Air: ${v === 'yes' ? 'Yes' : 'No'}`);
    setupFilter('evoFilter', v => (c => v === 'yes' ? c.hasEvo : !c.hasEvo), v => `Evolution: ${v === 'yes' ? 'Yes' : 'No'}`);
    setupFilter('heroFilter', v => (c => v === 'yes' ? c.hasHero : !c.hasHero), v => `Hero: ${v === 'yes' ? 'Yes' : 'No'}`);
    setupFilter('flyingFilter', v => (c => v === 'yes' ? c.flying : !c.flying), v => `Flying: ${v === 'yes' ? 'Yes' : 'No'}`);
    setupFilter('goblinFilter', v => (c => v === 'yes' ? c.isGoblin : !c.isGoblin), v => `Goblin: ${v === 'yes' ? 'Yes' : 'No'}`);
    setupFilter('undeadFilter', v => (c => v === 'yes' ? c.isUndead : !c.isUndead), v => `Undead: ${v === 'yes' ? 'Yes' : 'No'}`);
    setupFilter('manFilter', v => (c => v === 'yes' ? c.isMan : !c.isMan), v => `Male: ${v === 'yes' ? 'Yes' : 'No'}`);
    setupFilter('humanFilter', v => (c => v === 'yes' ? c.isHuman : !c.isHuman), v => `Human: ${v === 'yes' ? 'Yes' : 'No'}`);

    // Elixir Cost
    const costSelect = document.getElementById('costFilter');
    if (costSelect) {
        costSelect.value = '';
        costSelect.onchange = () => {
            const val = costSelect.value;
            if (!val) return;
            const [op, num] = val.split(':');
            const n = parseInt(num, 10);
            const opLabel = { eq: '=', gt: '>', lt: '<', gte: '≥', lte: '≤' }[op] || op;
            let fn;
            if (op === 'eq') fn = c => c.elixir === n;
            else if (op === 'gt') fn = c => c.elixir > n;
            else if (op === 'lt') fn = c => c.elixir < n;
            else if (op === 'gte') fn = c => c.elixir >= n;
            else if (op === 'lte') fn = c => c.elixir <= n;
            if (fn) askFilterQuestion(fn, state.currentPlayer, `Elixir ${opLabel} ${n}`);
            setTimeout(() => { costSelect.value = ''; }, 60);
        };
    }
}
