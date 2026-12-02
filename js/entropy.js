/**
 * entropy.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Zero-dependency Information-Theory / Shannon Entropy Coach & Greedy Decision-
 * Tree Oracle for 121 Clash Royale cards across all 69 Question Deck queries.
 */

'use strict';

const ENTROPY_PREF_KEY = 'cr_guess_who_entropy_v1';
const ELIXIR_PRIORITY_OPS = ['lte', 'gte', 'eq', 'lt', 'gt'];

/**
 * Load user preference for the optional Entropy Coach overlay (defaults OFF).
 * @returns {boolean}
 */
function loadEntropyPref() {
    try {
        if (typeof localStorage === 'undefined') return false;
        return localStorage.getItem(ENTROPY_PREF_KEY) === '1';
    } catch (_) {
        return false;
    }
}

/**
 * Persist Entropy Coach visibility preference safely to localStorage.
 * @param {boolean} enabled
 * @returns {boolean}
 */
function saveEntropyPref(enabled) {
    const val = Boolean(enabled);
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(ENTROPY_PREF_KEY, val ? '1' : '0');
        }
    } catch (_) {
        // Ignore storage quota or private-mode restrictions
    }
    return val;
}

/**
 * Binary Shannon entropy H2(p) in bits for a Yes/No partition p in [0, 1].
 * @param {number} p
 * @returns {number}
 */
function binaryEntropy(p) {
    if (p <= 0 || p >= 1) return 0;
    return -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
}

/**
 * Remaining hypothesis entropy log2(|S|) under a uniform prior over active cards.
 * @param {number} activeCount
 * @returns {number}
 */
function remainingEntropyBits(activeCount) {
    if (!Number.isFinite(activeCount) || activeCount <= 1) return 0;
    return Math.log2(activeCount);
}

/**
 * Collect currently active (face-up) card objects from board boolean mask.
 * @param {boolean[]} [board=state.board]
 * @param {object[]} [cards=CARDS]
 * @returns {object[]}
 */
function getActiveCards(board = state.board, cards = CARDS) {
    if (!Array.isArray(board) || !Array.isArray(cards)) return [];
    const active = [];
    const len = Math.min(board.length, cards.length);
    for (let i = 0; i < len; i++) {
        if (board[i]) active.push(cards[i]);
    }
    return active;
}

/**
 * Build the deterministic 69-question candidate universe across Core, Elixir,
 * Roles, and Traits tabs (ordered so cleaner inequalities break exact ties).
 * @returns {object[]}
 */
function getAllCandidateQuestions() {
    const candidates = [];

    const pushTabGroups = (tab) => {
        const groups = QUESTION_DECK[tab] || [];
        groups.forEach(group => {
            group.items.forEach(item => {
                candidates.push({
                    ...item,
                    tab,
                });
            });
        });
    };

    pushTabGroups('core');
    pushTabGroups('roles');
    pushTabGroups('traits');

    ELIXIR_PRIORITY_OPS.forEach(op => {
        for (let cost = 1; cost <= 9; cost++) {
            const q = buildElixirQuestion(op, cost);
            candidates.push({
                ...q,
                tab: 'elixir',
                op,
                cost,
            });
        }
    });

    return candidates;
}

/**
 * Evaluate the binary split and Shannon information gain (bits) of `matchFn`
 * over a given active card subset.
 * @param {(card: object) => boolean} matchFn
 * @param {object[]} activeCards
 * @returns {{ matching: number, notMatching: number, totalActive: number, bits: number }}
 */
function evaluateQuestionEntropy(matchFn, activeCards) {
    const totalActive = Array.isArray(activeCards) ? activeCards.length : 0;
    if (totalActive <= 1 || typeof matchFn !== 'function') {
        return {
            matching: totalActive === 1 && typeof matchFn === 'function' && matchFn(activeCards[0]) ? 1 : 0,
            notMatching: totalActive === 1 && typeof matchFn === 'function' && !matchFn(activeCards[0]) ? 1 : 0,
            totalActive,
            bits: 0,
        };
    }

    let matching = 0;
    for (let i = 0; i < totalActive; i++) {
        if (matchFn(activeCards[i])) matching += 1;
    }
    const notMatching = totalActive - matching;
    const bits = binaryEntropy(matching / totalActive);
    return { matching, notMatching, totalActive, bits };
}

/**
 * Rank all non-trivial (bits > 0) candidate questions descending by Shannon bit gain.
 * @param {object[]} activeCards
 * @returns {Array<{ question: object, matching: number, notMatching: number, totalActive: number, bits: number }>}
 */
function rankQuestionsByEntropy(activeCards) {
    if (!Array.isArray(activeCards) || activeCards.length <= 1) return [];
    const total = activeCards.length;
    const half = total / 2;
    const candidates = getAllCandidateQuestions();
    const ranked = [];

    candidates.forEach((question, idx) => {
        const evalRes = evaluateQuestionEntropy(question.matchFn, activeCards);
        if (evalRes.bits > 0) {
            ranked.push({
                question,
                matching: evalRes.matching,
                notMatching: evalRes.notMatching,
                totalActive: evalRes.totalActive,
                bits: evalRes.bits,
                _idx: idx,
            });
        }
    });

    ranked.sort((a, b) => {
        const bitDiff = b.bits - a.bits;
        if (Math.abs(bitDiff) > 1e-12) return bitDiff;
        const balDiff = Math.abs(a.matching - half) - Math.abs(b.matching - half);
        if (Math.abs(balDiff) > 1e-12) return balDiff;
        return a._idx - b._idx;
    });

    return ranked.map(({ _idx, ...rest }) => rest);
}

/**
 * Return the single highest-information-gain candidate question for `activeCards`,
 * or null if already isolated or indistinguishable under current predicates.
 * @param {object[]} activeCards
 */
function getBestEntropyQuestion(activeCards) {
    const ranked = rankQuestionsByEntropy(activeCards);
    return ranked.length ? ranked[0] : null;
}

/**
 * Run a deterministic Greedy Shannon-Entropy decision tree targeting `targetCard`.
 * Returns progression ending in final guess (`1` remaining card).
 * @param {object} targetCard
 * @param {object[]} [allCards=CARDS]
 */
function simulateGreedyEntropyOracle(targetCard, allCards = CARDS) {
    if (!targetCard || !Array.isArray(allCards) || allCards.length === 0) {
        return { progression: [], steps: [], filterQuestions: 0, equivalenceSize: 0, totalQuestions: 0 };
    }

    let pool = allCards.slice();
    const steps = [];
    const progression = [];

    while (pool.length > 1) {
        const best = getBestEntropyQuestion(pool);
        if (!best) break;
        const yes = Boolean(best.question.matchFn(targetCard));
        pool = pool.filter(c => Boolean(best.question.matchFn(c)) === yes);
        steps.push({
            label: best.question.label,
            answer: yes,
            bits: best.bits,
            remaining: pool.length,
        });
        progression.push(pool.length);
    }

    // Final card-guess action (+1 question) resolves down to 1 card
    progression.push(1);

    return {
        progression,
        steps,
        filterQuestions: steps.length,
        equivalenceSize: pool.length,
        totalQuestions: steps.length + 1,
    };
}

/**
 * Benchmark the Greedy Entropy Oracle across every card in `allCards`.
 * @param {object[]} [allCards=CARDS]
 */
function computeDatasetEntropyBenchmark(allCards = CARDS) {
    const totalCards = Array.isArray(allCards) ? allCards.length : 0;
    if (totalCards === 0) {
        return {
            totalCards: 0,
            theoreticalLowerBoundBits: 0,
            uniqueSingletonCount: 0,
            equivalenceGroupCount: 0,
            meanFilterSteps: 0,
            meanExpectedTotal: 0,
            maxFilterSteps: 0,
        };
    }

    const candidates = getAllCandidateQuestions();
    const sigGroups = new Map();
    allCards.forEach(card => {
        const sig = candidates.map(q => (q.matchFn(card) ? '1' : '0')).join('');
        if (!sigGroups.has(sig)) sigGroups.set(sig, []);
        sigGroups.get(sig).push(card.name);
    });
    let equivalenceGroupCount = 0;
    sigGroups.forEach(group => {
        if (group.length > 1) equivalenceGroupCount += 1;
    });

    let uniqueSingletonCount = 0;
    let sumFilterSteps = 0;
    let sumExpectedTotal = 0;
    let maxFilterSteps = 0;

    allCards.forEach(card => {
        const res = simulateGreedyEntropyOracle(card, allCards);
        if (res.equivalenceSize === 1) uniqueSingletonCount += 1;
        sumFilterSteps += res.filterQuestions;
        sumExpectedTotal += res.filterQuestions + (res.equivalenceSize + 1) / 2;
        if (res.filterQuestions > maxFilterSteps) maxFilterSteps = res.filterQuestions;
    });

    return {
        totalCards,
        theoreticalLowerBoundBits: Math.log2(totalCards),
        uniqueSingletonCount,
        equivalenceGroupCount,
        meanFilterSteps: sumFilterSteps / totalCards,
        meanExpectedTotal: sumExpectedTotal / totalCards,
        maxFilterSteps,
    };
}
