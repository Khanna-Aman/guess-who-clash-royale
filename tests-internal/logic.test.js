/**
 * logic.test.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Zero-dependency data-integrity & cross-file parity test suite.
 * Run with: node --test tests-internal/logic.test.js
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { CARDS_DATA_JSON } = require('../js/cards.js');
const { mergeCoreAndAnnotations, CARD_ANNOTATIONS } = require('../js/cards-annotations.js');
const { SWARM_CARDS, TANK_CARDS, SPAWNER_CARDS, WIN_CON_CARDS } = require('../js/config-filters.js');

const JSON_MIRROR = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'data', 'CARDS_DATA.json'), 'utf8')
);

test('mergeCoreAndAnnotations: merges all 121 cards correctly', () => {
    const merged = mergeCoreAndAnnotations(CARDS_DATA_JSON, CARD_ANNOTATIONS);
    assert.strictEqual(merged.length, 121, 'Expected 121 cards in curated roster');
    assert.strictEqual(merged.length, CARDS_DATA_JSON.length, 'Merged length matches core length');

    const skel = merged.find(c => c.name === 'Skeletons');
    assert.ok(skel, 'Skeletons found in merged set');
    assert.strictEqual(skel.isUndead, true, 'Skeletons are undead (merged from annotations)');
    assert.strictEqual(skel.rarity, 'Common', 'Skeletons rarity is Common (from core)');
});

test('Card Data: no missing fields after merge', () => {
    const merged = mergeCoreAndAnnotations(CARDS_DATA_JSON, CARD_ANNOTATIONS);
    const requiredFields = [
        'name', 'rarity', 'elixir', 'type', 'target',
        'hasEvo', 'hasHero', 'flying', 'isGoblin',
        'isUndead', 'isMan', 'isHuman',
    ];

    merged.forEach(card => {
        requiredFields.forEach(field => {
            assert.ok(Object.prototype.hasOwnProperty.call(card, field), `Card "${card.name}" missing field: ${field}`);
        });
    });
});

test('Data parity: js/cards.js and data/CARDS_DATA.json are identical', () => {
    assert.strictEqual(CARDS_DATA_JSON.length, JSON_MIRROR.length, 'Card count matches JSON mirror');
    assert.deepStrictEqual(CARDS_DATA_JSON, JSON_MIRROR, 'js/cards.js and data/CARDS_DATA.json must stay 100% synced');
});

test('Data parity: annotations cover every card with zero orphans', () => {
    const cardNames = new Set(CARDS_DATA_JSON.map(c => c.name));
    const annNames = new Set(Object.keys(CARD_ANNOTATIONS));

    const missing = [...cardNames].filter(n => !annNames.has(n));
    const orphans = [...annNames].filter(n => !cardNames.has(n));

    assert.deepStrictEqual(missing, [], `Missing annotations for: ${missing.join(', ')}`);
    assert.deepStrictEqual(orphans, [], `Orphan annotations for: ${orphans.join(', ')}`);
});

test('Data parity: all role filter sets reference valid cards', () => {
    const cardNames = new Set(CARDS_DATA_JSON.map(c => c.name));
    for (const [label, set] of [
        ['SWARM_CARDS', SWARM_CARDS],
        ['TANK_CARDS', TANK_CARDS],
        ['SPAWNER_CARDS', SPAWNER_CARDS],
        ['WIN_CON_CARDS', WIN_CON_CARDS],
    ]) {
        assert.ok(set.size > 0, `${label} must be non-empty`);
        for (const name of set) {
            assert.ok(cardNames.has(name), `${label} contains unknown card "${name}"`);
        }
    }
});

test('Card Data: card names are unique and values are within valid enums', () => {
    const RARITIES = new Set(['Common', 'Rare', 'Epic', 'Legendary', 'Champion']);
    const TYPES = new Set(['Troop', 'Spell', 'Building']);
    const TARGETS = new Set(['Ground', 'Air & Ground', 'Buildings', 'None']);
    const seen = new Set();

    CARDS_DATA_JSON.forEach(c => {
        assert.ok(!seen.has(c.name), `Duplicate card name: "${c.name}"`);
        seen.add(c.name);
        assert.ok(RARITIES.has(c.rarity), `"${c.name}" has invalid rarity: ${c.rarity}`);
        assert.ok(TYPES.has(c.type), `"${c.name}" has invalid type: ${c.type}`);
        assert.ok(TARGETS.has(c.target), `"${c.name}" has invalid target: ${c.target}`);
        assert.ok(Number.isInteger(c.elixir) && c.elixir >= 0 && c.elixir <= 10, `"${c.name}" has invalid elixir: ${c.elixir}`);
    });
});

test('Card Data: non-attacking cards have target "None"', () => {
    const mirror = CARDS_DATA_JSON.find(c => c.name === 'Mirror');
    const collector = CARDS_DATA_JSON.find(c => c.name === 'Elixir Collector');
    assert.strictEqual(mirror.target, 'None');
    assert.strictEqual(collector.target, 'None');
});

test('Data integrity: no temporary/event/seasonal cards leaked into roster', () => {
    const EVENT_PREFIXES = ['Super ', 'Party ', 'Santa '];
    const EVENT_BLOCKLIST = new Set(['Terry', 'Raging Prince', 'Baby Shark']);
    CARDS_DATA_JSON.forEach(c => {
        assert.ok(!EVENT_BLOCKLIST.has(c.name), `Blocklisted event card leaked: "${c.name}"`);
        assert.ok(!EVENT_PREFIXES.some(p => c.name.startsWith(p)), `Event-prefixed card leaked: "${c.name}"`);
    });
});

test('Data integrity: known modern permanent cards are present (regression guard)', () => {
    const MUST_EXIST = [
        'Little Prince', 'Goblinstein', 'Boss Bandit', 'Spirit Empress', 'Vines',
        'Void', 'Rune Giant', 'Goblin Machine', 'Goblin Demolisher', 'Berserker',
        'Suspicious Bush', 'Goblin Curse',
    ];
    const names = new Set(CARDS_DATA_JSON.map(c => c.name));
    MUST_EXIST.forEach(n => assert.ok(names.has(n), `Expected permanent card missing: "${n}"`));
});
