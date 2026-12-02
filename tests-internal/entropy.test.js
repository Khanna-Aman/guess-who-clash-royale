/**
 * entropy.test.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Deterministic information-theory & Greedy Decision-Tree Oracle verification
 * over all 121 Clash Royale cards and 69 Question Deck predicates.
 *
 * Run with: node --test tests-internal/*.test.js
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function loadEntropyRuntime() {
    const ctx = {
        console,
        Math,
        state: { board: [] },
        CARDS: [],
    };
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    for (const f of [
        'js/cards.js',
        'js/cards-annotations.js',
        'js/config-filters.js',
        'js/filters.js',
        'js/entropy.js',
    ]) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
    }
    vm.runInContext('CARDS = mergeCoreAndAnnotations(CARDS_DATA_JSON, CARD_ANNOTATIONS);', ctx);
    vm.runInContext('state.board = new Array(CARDS.length).fill(true);', ctx);
    return ctx;
}

test('binaryEntropy computes exact Shannon bits at boundaries and splits', () => {
    const ctx = loadEntropyRuntime();
    assert.strictEqual(vm.runInContext('binaryEntropy(0)', ctx), 0);
    assert.strictEqual(vm.runInContext('binaryEntropy(1)', ctx), 0);
    assert.ok(Math.abs(vm.runInContext('binaryEntropy(0.5)', ctx) - 1.0) < 1e-12);
    const quarter = vm.runInContext('binaryEntropy(0.25)', ctx);
    const expectedQuarter = -(0.25 * Math.log2(0.25) + 0.75 * Math.log2(0.75));
    assert.ok(Math.abs(quarter - expectedQuarter) < 1e-12);
});

test('remainingEntropyBits returns log2(121) on full board and 0 on singleton', () => {
    const ctx = loadEntropyRuntime();
    const full = vm.runInContext('remainingEntropyBits(121)', ctx);
    assert.ok(Math.abs(full - Math.log2(121)) < 1e-12);
    assert.strictEqual(vm.runInContext('remainingEntropyBits(1)', ctx), 0);
    assert.strictEqual(vm.runInContext('remainingEntropyBits(0)', ctx), 0);
});

test('getAllCandidateQuestions builds all 69 deck predicates and finds near-1-bit opening split', () => {
    const ctx = loadEntropyRuntime();
    const totalQ = vm.runInContext('getAllCandidateQuestions().length', ctx);
    assert.strictEqual(totalQ, 69);

    const best = vm.runInContext('getBestEntropyQuestion(CARDS)', ctx);
    assert.ok(best !== null);
    assert.ok(best.bits > 0.99, `Expected >0.99 bits on opening split, got ${best.bits}`);
    assert.strictEqual(best.totalActive, 121);
    assert.strictEqual(best.matching + best.notMatching, 121);
});

test('simulateGreedyEntropyOracle never eliminates any secret card across all 121 cards', () => {
    const ctx = loadEntropyRuntime();
    const summary = vm.runInContext(`
        (function() {
            let maxDepth = 0;
            let isolatedCount = 0;
            for (const card of CARDS) {
                const res = simulateGreedyEntropyOracle(card, CARDS);
                if (res.filterQuestions > maxDepth) maxDepth = res.filterQuestions;
                if (res.progression[res.progression.length - 1] !== 1) {
                    throw new Error('Oracle progression did not end at 1 for ' + card.name);
                }
                if (res.equivalenceSize === 1) isolatedCount += 1;
            }
            return { maxDepth, isolatedCount };
        })();
    `, ctx);

    assert.ok(summary.maxDepth <= 8, `Expected max depth <= 8, got ${summary.maxDepth}`);
    assert.strictEqual(summary.isolatedCount, 108);
});

test('computeDatasetEntropyBenchmark returns consistent dataset-wide information-theory metrics', () => {
    const ctx = loadEntropyRuntime();
    const bench = vm.runInContext('computeDatasetEntropyBenchmark(CARDS)', ctx);
    assert.strictEqual(bench.totalCards, 121);
    assert.ok(Math.abs(bench.theoreticalLowerBoundBits - Math.log2(121)) < 1e-9);
    assert.strictEqual(bench.uniqueSingletonCount, 108);
    assert.strictEqual(bench.equivalenceGroupCount, 6);
    assert.ok(bench.meanFilterSteps > 6.5 && bench.meanFilterSteps < 7.1);
    assert.strictEqual(bench.maxFilterSteps, 8);
});
