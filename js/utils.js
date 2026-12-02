/**
 * utils.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Image resolution, HTML escaping, persistent Solo stats, and toast helpers.
 */

'use strict';

const SLUG_OVERRIDES = {
    'pekka': 'pekka',
    'mini-pekka': 'mini-pekka',
    'x-bow': 'x-bow',
    'the-log': 'the-log',
};

const SOLO_STATS_KEY = 'cr_guess_who_solo_stats_v1';

function toSlug(name) {
    return String(name)
        .toLowerCase()
        .replace(/ /g, '-')
        .replace(/\./g, '')
        .replace(/'/g, '')
        .replace(/,/g, '');
}

/**
 * Escape a string for safe insertion into HTML text / attribute contexts.
 */
function escapeHtml(s) {
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Flip a card element on/off, keeping the visual `flipped` class and the
 * `aria-pressed` state in sync for keyboard / screen-reader users.
 * `flipped === true` means the card is eliminated (turned face-down).
 */
function setCardFlipped(el, flipped) {
    if (!el) return;
    el.classList.toggle('flipped', flipped);
    el.setAttribute('aria-pressed', flipped ? 'true' : 'false');
}

function getCardImg(name) {
    let slug = toSlug(name);
    if (SLUG_OVERRIDES[slug]) slug = SLUG_OVERRIDES[slug];
    return `https://royaleapi.github.io/cr-api-assets/cards/${slug}.png`;
}

/**
 * Fallback mechanism for broken card images across mirror CDNs.
 */
function handleCardImgError(img, name) {
    if (!img || img.dataset.triedAll) {
        if (img) img.classList.add('img-error');
        return;
    }

    const slug = toSlug(name);
    const noHyphen = slug.replace(/-/g, '');
    const underScore = slug.replace(/-/g, '_');

    const variations = [slug, noHyphen, underScore, `${slug}-card`, `${slug}-spell`, `${slug}_card`, `card-${slug}`];
    const cdns = [
        (s) => `https://royaleapi.com/static/img/cards-150/${s}.png`,
        (s) => `https://cdn.statsroyale.com/images/cards/full/${s}.png`,
        (s) => `https://www.deckshop.pro/img/cards/${s}.png`,
        (s) => `https://nexus.elixir.run/clash-royale/cards/${s}.png`,
    ];

    const currentIdx = parseInt(img.dataset.fallbackIdx || '0', 10);
    const totalCombos = cdns.length * variations.length;

    if (currentIdx < totalCombos) {
        const cdnIdx = Math.floor(currentIdx / variations.length);
        const varIdx = currentIdx % variations.length;
        img.dataset.fallbackIdx = String(currentIdx + 1);
        img.src = cdns[cdnIdx](variations[varIdx]);
    } else {
        img.dataset.triedAll = 'true';
        img.classList.add('img-error');
    }
}

/**
 * Safely load Solo mode statistics from localStorage (resilient to file:// or
 * private-mode Storage exceptions).
 */
function loadSoloStats() {
    const empty = { bestScore: null, gamesWon: 0, streak: 0, bestStreak: 0, lastCard: null };
    try {
        if (typeof localStorage === 'undefined') return empty;
        const raw = localStorage.getItem(SOLO_STATS_KEY);
        if (!raw) return empty;
        const parsed = JSON.parse(raw);
        return {
            bestScore: Number.isInteger(parsed.bestScore) && parsed.bestScore > 0 ? parsed.bestScore : null,
            gamesWon: Number.isInteger(parsed.gamesWon) && parsed.gamesWon >= 0 ? parsed.gamesWon : 0,
            streak: Number.isInteger(parsed.streak) && parsed.streak >= 0 ? parsed.streak : 0,
            bestStreak: Number.isInteger(parsed.bestStreak) && parsed.bestStreak >= 0 ? parsed.bestStreak : 0,
            lastCard: typeof parsed.lastCard === 'string' ? parsed.lastCard : null,
        };
    } catch (_) {
        return empty;
    }
}

/**
 * Persist a Solo mode result (won or gave up) and return updated stats + new-best flag.
 */
function saveSoloResult(score, cardName, won = true) {
    const stats = loadSoloStats();
    let isNewBest = false;
    if (won) {
        stats.gamesWon += 1;
        stats.streak += 1;
        if (stats.streak > stats.bestStreak) stats.bestStreak = stats.streak;
        if (stats.bestScore === null || score < stats.bestScore) {
            stats.bestScore = score;
            isNewBest = true;
        }
    } else {
        stats.streak = 0;
    }
    stats.lastCard = cardName || null;
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(SOLO_STATS_KEY, JSON.stringify(stats));
        }
    } catch (_) {
        // Ignore storage quota / privacy mode errors
    }
    return { stats, isNewBest };
}

/**
 * Show a non-blocking toast message.
 * @param {string} msg
 * @param {'info'|'warn'|'success'|'error'} [type='info']
 * @param {number} [duration=2400]
 */
function showToast(msg, type = 'info', duration = 2400) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const el = document.createElement('div');
    const typeClass = type && type !== 'info' ? ` toast-${type}` : '';
    el.className = `toast${typeClass}`;
    el.textContent = msg;
    container.appendChild(el);

    setTimeout(() => {
        el.classList.add('toast-out');
        el.addEventListener('animationend', () => el.remove(), { once: true });
        // Safety fallback when prefers-reduced-motion disables animations
        setTimeout(() => { if (el.parentNode) el.remove(); }, 350);
    }, duration);
}
