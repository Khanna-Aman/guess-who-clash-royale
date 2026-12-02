/**
 * state.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Core game state management, Solo & 2-Player lifecycles, race-free undo/reset
 * history, and unified scoring logic.
 */

'use strict';

let CARDS = [];

const GamePhase = {
    START: 'start',
    PICK_P1: 'pick_p1',
    PICK_P2: 'pick_p2',
    GUESS_P1: 'guess_p1',
    GUESS_P2: 'guess_p2',
    RESULTS: 'results',
};

const GameMode = {
    SOLO: 'solo',
    VERSUS: 'versus',
};

let pendingAnimTimers = [];

function clearBoardAnimTimers() {
    pendingAnimTimers.forEach(id => clearTimeout(id));
    pendingAnimTimers = [];
}

function scheduleBoardAnim(fn, delay) {
    let id;
    id = setTimeout(() => {
        if (id !== undefined) {
            pendingAnimTimers = pendingAnimTimers.filter(t => t !== id);
        }
        fn();
    }, delay);
    pendingAnimTimers.push(id);
    return id;
}

/** Synchronize every card's DOM flip state immediately with `state.board`. */
function syncBoardDomFromState() {
    for (let i = 0; i < state.board.length; i++) {
        setCardFlipped(document.getElementById(`card-${i}`), !state.board[i]);
    }
}

function refreshQuestionDeckUI() {
    if (typeof renderQuestionDeck === 'function') {
        renderQuestionDeck();
    }
}

function createInitialState() {
    return {
        mode: GameMode.VERSUS,
        phase: GamePhase.START,
        board: [],
        secretP1: null,
        secretP2: null,
        secretCPU: null,
        scoreP1: 0,
        scoreP2: 0,
        history: [],
        sortKey: 'default',
        sortDir: 'asc',
        viewMode: 'all',
        deckTab: 'core',
        elixirOp: 'eq',
        versusNegate: false,
        progressionP1: [],
        progressionP2: [],
        currentPlayer: 1,
        questionLog: [],
        lastAnswer: null,
        soloGaveUp: false,
        soloRecord: null,
        entropyCoach: typeof loadEntropyPref === 'function' ? loadEntropyPref() : false,
    };
}

let state = createInitialState();

/** Reset all game state to a fresh match (no full page reload needed). */
function newGame(mode = GameMode.VERSUS) {
    clearBoardAnimTimers();
    state = createInitialState();
    state.mode = mode;
}

/** Return the secret card that `player` is currently trying to deduce. */
function getTargetSecret(player = state.currentPlayer) {
    if (state.mode === GameMode.SOLO) return state.secretCPU;
    return player === 1 ? state.secretP2 : state.secretP1;
}

function setPhase(phase) {
    clearBoardAnimTimers();
    state.phase = phase;
    switch (phase) {
        case GamePhase.PICK_P1: showPickScreen(1); break;
        case GamePhase.PICK_P2: showPickScreen(2); break;
        case GamePhase.GUESS_P1: startGuessingPhase(1); break;
        case GamePhase.GUESS_P2: startGuessingPhase(2); break;
        case GamePhase.RESULTS: showResults(); break;
        default: showScreen('startScreen');
    }
}

/**
 * Start a Solo vs CPU round immediately: CPU picks a random hidden card from
 * the full roster and auto-answers every filter question.
 */
function startSoloGame(randomFn = Math.random) {
    if (!CARDS.length) return null;
    newGame(GameMode.SOLO);
    const idx = Math.floor(randomFn() * CARDS.length) % CARDS.length;
    state.secretCPU = CARDS[idx];
    state.phase = GamePhase.GUESS_P1;
    startGuessingPhase(1);
    return state.secretCPU;
}

function startGuessingPhase(player) {
    clearBoardAnimTimers();
    state.currentPlayer = player;
    state.board = new Array(CARDS.length).fill(true);
    state.history = [];
    state.questionLog = [];
    state.lastAnswer = null;
    state.sortKey = 'default';
    state.sortDir = 'asc';
    state.viewMode = 'all';
    state.deckTab = 'core';
    state.elixirOp = 'eq';
    state.versusNegate = false;

    if (player === 1) {
        state.scoreP1 = 0;
        state.progressionP1 = [];
    } else {
        state.scoreP2 = 0;
        state.progressionP2 = [];
    }

    showScreen('gameScreen');
    renderBoard();
    renderQuestionLog();
    wireFilterEvents(player);
    wireBoardControls();
    if (typeof syncBoardControlUI === 'function') syncBoardControlUI();
    if (typeof syncEntropyButtonUI === 'function') syncEntropyButtonUI();
    if (typeof updateSoloAnswerBanner === 'function') updateSoloAnswerBanner();
    refreshQuestionDeckUI();
    updateScoreUI(player);
}

function adjustScore(player, delta) {
    if (player === 1) state.scoreP1 = Math.max(0, state.scoreP1 + delta);
    else state.scoreP2 = Math.max(0, state.scoreP2 + delta);
    updateScoreUI(player);
}

function resetBoard() {
    clearBoardAnimTimers();
    syncBoardDomFromState();

    const player = state.currentPlayer;
    const toRestore = [];
    for (let i = 0; i < CARDS.length; i++) {
        if (!state.board[i]) {
            state.board[i] = true;
            toRestore.push(i);
        }
    }

    const MAX_STAGGER = 320;
    const step = toRestore.length ? Math.min(10, MAX_STAGGER / toRestore.length) : 0;
    toRestore.forEach((idx, k) => {
        scheduleBoardAnim(() => {
            setCardFlipped(document.getElementById(`card-${idx}`), false);
        }, (k + 1) * step);
    });

    state.history = [];
    state.lastAnswer = null;
    state.versusNegate = false;
    if (player === 1) {
        state.scoreP1 = 0;
        state.progressionP1 = [];
    } else {
        state.scoreP2 = 0;
        state.progressionP2 = [];
    }
    state.questionLog = [];
    if (typeof SoundFX !== 'undefined') SoundFX.playUndo();
    renderQuestionLog();
    if (typeof updateSoloAnswerBanner === 'function') updateSoloAnswerBanner();
    refreshQuestionDeckUI();
    updateScoreUI(player);
    updateActiveCount();
}

function undoLast(player = state.currentPlayer) {
    if (state.history.length === 0) return false;
    clearBoardAnimTimers();
    syncBoardDomFromState();

    const action = state.history.pop();
    const prog = player === 1 ? state.progressionP1 : state.progressionP2;

    if (action.type === 'filter') {
        action.indices.forEach((idx, j) => {
            state.board[idx] = action.prevStates[j];
        });
        const MAX_STAGGER = 260;
        const step = action.indices.length ? Math.min(12, MAX_STAGGER / action.indices.length) : 0;
        action.indices.forEach((idx, j) => {
            const targetFlipped = !action.prevStates[j];
            scheduleBoardAnim(() => {
                setCardFlipped(document.getElementById(`card-${idx}`), targetFlipped);
            }, (j + 1) * step);
        });
        adjustScore(player, -1);
        prog.pop();
        state.questionLog.pop();
        state.lastAnswer = state.questionLog.length ? (state.questionLog[state.questionLog.length - 1].soloMeta || null) : null;
        if (typeof SoundFX !== 'undefined') SoundFX.playUndo();
        renderQuestionLog();
        if (typeof updateSoloAnswerBanner === 'function') updateSoloAnswerBanner();
        refreshQuestionDeckUI();
        updateActiveCount();
        return true;
    }

    if (action.type === 'manual') {
        const flips = action.flips || [];
        flips.forEach(f => { state.board[f.index] = f.prevState; });
        flips.forEach((f, j) => {
            scheduleBoardAnim(() => {
                setCardFlipped(document.getElementById(`card-${f.index}`), !f.prevState);
            }, (j + 1) * 12);
        });
        adjustScore(player, -1);
        prog.pop();
        state.questionLog.pop();
        state.lastAnswer = state.questionLog.length ? (state.questionLog[state.questionLog.length - 1].soloMeta || null) : null;
        if (typeof SoundFX !== 'undefined') SoundFX.playUndo();
        renderQuestionLog();
        if (typeof updateSoloAnswerBanner === 'function') updateSoloAnswerBanner();
        refreshQuestionDeckUI();
        updateActiveCount();
        return true;
    }

    if (action.type === 'flip') {
        state.board[action.index] = action.prevState;
        setCardFlipped(document.getElementById(`card-${action.index}`), !action.prevState);
        if (typeof SoundFX !== 'undefined') SoundFX.playFlip();
        refreshQuestionDeckUI();
        updateActiveCount();
        return true;
    }

    return false;
}

function undoFullQuestion(player = state.currentPlayer) {
    if (state.history.length === 0) return false;
    clearBoardAnimTimers();
    syncBoardDomFromState();

    const restoredFlips = [];
    while (state.history.length && state.history[state.history.length - 1].type === 'flip') {
        const f = state.history.pop();
        state.board[f.index] = f.prevState;
        restoredFlips.push({ index: f.index, prevState: f.prevState });
    }

    const prog = player === 1 ? state.progressionP1 : state.progressionP2;
    let action = null;
    if (state.history.length > 0) {
        action = state.history.pop();
        if (action.type === 'filter') {
            action.indices.forEach((idx, j) => {
                state.board[idx] = action.prevStates[j];
                restoredFlips.push({ index: idx, prevState: action.prevStates[j] });
            });
            adjustScore(player, -1);
            prog.pop();
            state.questionLog.pop();
        } else if (action.type === 'manual') {
            (action.flips || []).forEach(f => {
                state.board[f.index] = f.prevState;
                restoredFlips.push({ index: f.index, prevState: f.prevState });
            });
            adjustScore(player, -1);
            prog.pop();
            state.questionLog.pop();
        }
    }

    const MAX_STAGGER = 280;
    const step = restoredFlips.length ? Math.min(12, MAX_STAGGER / restoredFlips.length) : 0;
    restoredFlips.forEach((f, j) => {
        scheduleBoardAnim(() => {
            setCardFlipped(document.getElementById(`card-${f.index}`), !state.board[f.index]);
        }, (j + 1) * step);
    });

    state.lastAnswer = state.questionLog.length ? (state.questionLog[state.questionLog.length - 1].soloMeta || null) : null;
    if (typeof SoundFX !== 'undefined') SoundFX.playUndo();
    renderQuestionLog();
    if (typeof updateSoloAnswerBanner === 'function') updateSoloAnswerBanner();
    refreshQuestionDeckUI();
    updateActiveCount();
    return Boolean(action || restoredFlips.length);
}

/**
 * Evaluate a card guess. Every guess (correct or wrong) costs +1 point.
 */
function recordGuess(player, guessName) {
    const target = getTargetSecret(player);
    if (!target) return { correct: false, targetCard: null, score: 0 };

    const normalized = String(guessName || '').trim().toLowerCase();
    const matchedCard = CARDS.find(c => c.name.toLowerCase() === normalized);
    const displayName = matchedCard ? matchedCard.name : String(guessName || '').trim();
    const correct = normalized === target.name.toLowerCase();

    adjustScore(player, 1);
    const active = state.board.filter(Boolean).length;
    const prog = player === 1 ? state.progressionP1 : state.progressionP2;
    prog.push(correct ? 1 : active);

    state.history.push({ type: 'manual', flips: [] });
    state.questionLog.push({
        label: `Guess: ${displayName}`,
        eliminated: 0,
        activeAfter: correct ? 1 : active,
        isManual: true,
        isGuessHit: correct,
        isGuessMiss: !correct,
    });

    if (typeof SoundFX !== 'undefined') {
        if (correct) SoundFX.playWin();
        else SoundFX.playWrong();
    }

    if (correct && state.mode === GameMode.SOLO && typeof saveSoloResult === 'function') {
        state.soloGaveUp = false;
        state.soloRecord = saveSoloResult(state.scoreP1, target.name, true);
    }

    renderQuestionLog();
    return {
        correct,
        targetCard: target,
        score: player === 1 ? state.scoreP1 : state.scoreP2,
    };
}

/** Reveal the hidden card and end the current Solo run cleanly. */
function giveUpSolo() {
    if (state.mode !== GameMode.SOLO || !state.secretCPU) return;
    state.soloGaveUp = true;
    if (typeof saveSoloResult === 'function') {
        state.soloRecord = saveSoloResult(state.scoreP1, state.secretCPU.name, false);
    }
    setPhase(GamePhase.RESULTS);
}
