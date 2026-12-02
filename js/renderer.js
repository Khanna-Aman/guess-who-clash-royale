/**
 * renderer.js
 * ─────────────────────────────────────────────────────────────────────────────
 * DOM manipulation, Tactile Question Deck rendering, keyboard-accessible
 * autocomplete modal, Royal Arena cards, and end-game visualizations.
 */

'use strict';

let activeSuggestionIndex = -1;

function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    const target = document.getElementById(id);
    if (target) target.classList.remove('hidden');
}

function renderStartStats() {
    const el = document.getElementById('startSoloStats');
    if (!el) return;
    const stats = loadSoloStats();
    if (stats.gamesWon > 0) {
        el.innerHTML = `
            <span class="start-stat-chip">${icon('trophy')}<span>Best Solo: <strong>${stats.bestScore} Q</strong></span></span>
            <span class="start-stat-dot" aria-hidden="true">•</span>
            <span class="start-stat-chip">${icon('target')}<span>Solved: <strong>${stats.gamesWon}</strong></span></span>
            <span class="start-stat-dot" aria-hidden="true">•</span>
            <span class="start-stat-chip">${icon('bolt')}<span>Streak: <strong>${stats.streak}</strong></span></span>
        `;
        el.classList.remove('hidden');
    } else {
        el.classList.add('hidden');
    }
}

function updateScoreUI(player) {
    const isSolo = state.mode === GameMode.SOLO;
    const score = player === 1 ? state.scoreP1 : state.scoreP2;
    const labelEl = document.getElementById('currentPlayerLabel');
    const scoreEl = document.getElementById('currentScore');
    if (labelEl) labelEl.textContent = isSolo ? 'Questions' : `P${player} Questions`;
    if (scoreEl) scoreEl.textContent = String(score);

    const btnMinus = document.getElementById('btnScoreMinus');
    const btnPlus = document.getElementById('btnScorePlus');
    if (btnMinus) btnMinus.classList.toggle('hidden', isSolo);
    if (btnPlus) btnPlus.classList.toggle('hidden', isSolo);

    const banner = document.getElementById('phaseBanner');
    if (banner) {
        if (isSolo) {
            banner.innerHTML = `${icon('bot')}<span>Solo vs CPU — Pick any question below; CPU answers automatically</span>`;
            banner.className = 'phase-banner solo';
        } else {
            banner.innerHTML = `${icon('swords')}<span>Player ${player}’s Turn — Deduce Player ${player === 1 ? 2 : 1}’s Card</span>`;
            banner.className = `phase-banner p${player}`;
        }
    }

    const guessLabel = isSolo
        ? 'Guess Card (+1)'
        : `Guess P${player === 1 ? 2 : 1} (+1)`;
    const guessText = document.getElementById('btnGuessText');
    if (guessText) guessText.textContent = guessLabel;

    const mobileGuessText = document.getElementById('btnMobileGuessText');
    if (mobileGuessText) {
        mobileGuessText.textContent = isSolo ? 'Guess (+1)' : `Guess P${player === 1 ? 2 : 1} (+1)`;
    }
}

function updateSoloAnswerBanner() {
    const wrap = document.getElementById('soloAnswerBanner');
    if (!wrap) return;
    if (state.mode !== GameMode.SOLO || !state.lastAnswer) {
        wrap.classList.add('hidden');
        wrap.innerHTML = '';
        return;
    }
    wrap.classList.remove('hidden', 'answer-yes', 'answer-no');
    wrap.classList.add(state.lastAnswer.verdict ? 'answer-yes' : 'answer-no');
    const badgeIcon = state.lastAnswer.verdict ? icon('check') : icon('x');
    wrap.innerHTML = `${badgeIcon}<span>CPU Verdict: ${escapeHtml(state.lastAnswer.text)}</span>`;
}

function renderEntropyCoachBar() {
    const bar = document.getElementById('entropyCoachBar');
    if (!bar) return;

    if (!state.entropyCoach || typeof getBestEntropyQuestion !== 'function') {
        bar.classList.add('hidden');
        bar.innerHTML = '';
        return;
    }

    const activeCards = getActiveCards();
    const n = activeCards.length;
    const hBits = remainingEntropyBits(n);
    const best = getBestEntropyQuestion(activeCards);

    bar.classList.remove('hidden');
    bar.innerHTML = '';

    const meta = document.createElement('div');
    meta.className = 'entropy-coach-meta';

    const hBadge = document.createElement('span');
    hBadge.className = 'entropy-h-badge';
    hBadge.textContent = `H(S) = ${hBits.toFixed(2)} bits`;
    meta.appendChild(hBadge);

    const detail = document.createElement('span');
    detail.className = 'entropy-coach-detail';

    const cta = document.createElement('button');
    cta.type = 'button';
    cta.className = 'entropy-coach-cta';

    if (n <= 1) {
        detail.textContent = n === 1
            ? 'Target isolated (1 card left) — ready to guess!'
            : 'No active cards left — Undo or switch to All Cards.';
        cta.textContent = 'Guess Now';
        cta.disabled = n === 0;
        cta.onclick = () => openGuessModal();
    } else if (!best) {
        detail.textContent = `0.00b filter gain left (${n} twin cards) — guess among remaining!`;
        cta.textContent = 'Guess Now';
        cta.onclick = () => openGuessModal();
    } else {
        detail.innerHTML = `Optimal: <strong>${escapeHtml(best.question.label)}</strong> (+${best.bits.toFixed(2)}b · ${best.matching}/${best.notMatching})`;
        if (state.mode === GameMode.SOLO) {
            cta.textContent = 'Ask Optimal';
            cta.onclick = () => executeDeckQuestion(best.question);
        } else {
            cta.textContent = 'Show Split';
            cta.onclick = () => {
                state.deckTab = best.question.tab || 'core';
                if (best.question.tab === 'elixir' && best.question.op) {
                    state.elixirOp = best.question.op;
                }
                renderQuestionDeck();
            };
        }
    }

    bar.appendChild(meta);
    meta.appendChild(detail);
    bar.appendChild(cta);
}

/**
 * Render the active Question Deck tab with live split counts for every pill.
 */
function renderQuestionDeck() {
    renderEntropyCoachBar();

    const body = document.getElementById('questionDeckBody');
    if (!body) return;

    const activeTab = state.deckTab || 'core';
    document.querySelectorAll('.deck-tab').forEach(btn => {
        const isCurrent = (btn.dataset.tab || 'core') === activeTab;
        btn.classList.toggle('active', isCurrent);
        btn.setAttribute('aria-selected', String(isCurrent));
    });

    const showEntropy = Boolean(state.entropyCoach && typeof evaluateQuestionEntropy === 'function');
    let activeCards = null;
    let bestBits = 0;
    if (showEntropy) {
        activeCards = getActiveCards();
        const best = getBestEntropyQuestion(activeCards);
        bestBits = best ? best.bits : 0;
    }

    const isNegated = state.mode !== GameMode.SOLO && Boolean(state.versusNegate);
    body.classList.toggle('is-negated', isNegated);
    body.innerHTML = '';

    if (activeTab === 'elixir') {
        const row = document.createElement('div');
        row.className = 'deck-elixir-row';

        const opGroup = document.createElement('div');
        opGroup.className = 'elixir-op-group';
        opGroup.setAttribute('role', 'group');
        opGroup.setAttribute('aria-label', 'Elixir comparison operator');

        ELIXIR_OPS.forEach(({ op, symbol }) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `elixir-op-btn${state.elixirOp === op ? ' active' : ''}`;
            btn.textContent = symbol;
            btn.title = `Compare elixir cost (${symbol})`;
            btn.onclick = () => {
                state.elixirOp = op;
                renderQuestionDeck();
            };
            opGroup.appendChild(btn);
        });

        const dropsGroup = document.createElement('div');
        dropsGroup.className = 'elixir-drops-group';
        for (let cost = 1; cost <= 9; cost++) {
            const q = buildElixirQuestion(state.elixirOp, cost);
            const split = getSplitCount(q.matchFn);
            const ent = showEntropy ? evaluateQuestionEntropy(q.matchFn, activeCards) : null;
            const isOptimal = Boolean(ent && bestBits > 0 && split.canEliminate && ent.bits >= bestBits - 1e-6);

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `elixir-drop-btn${!split.canEliminate ? ' is-decided' : ''}${isOptimal ? ' is-optimal' : ''}`;
            btn.title = isOptimal
                ? `${isNegated ? `Exclude ${q.label}` : q.label} — Optimal Shannon split (+${ent.bits.toFixed(2)}b)`
                : (isNegated ? `Exclude ${q.label}` : q.label);

            const bitsHtml = ent && split.canEliminate && ent.bits > 0
                ? `<span class="q-pill-bits">+${ent.bits.toFixed(2)}b</span>`
                : '';
            btn.innerHTML = `
                <span class="elixir-drop-gem">${cost}</span>
                <span class="q-pill-count">${split.matching}</span>
                ${bitsHtml}
            `;
            btn.onclick = () => executeDeckQuestion(q);
            dropsGroup.appendChild(btn);
        }

        row.appendChild(opGroup);
        row.appendChild(dropsGroup);
        body.appendChild(row);
        return;
    }

    const groups = QUESTION_DECK[activeTab] || [];
    groups.forEach(group => {
        const groupEl = document.createElement('div');
        groupEl.className = 'deck-group';

        const labelEl = document.createElement('span');
        labelEl.className = 'deck-group-label';
        labelEl.textContent = isNegated ? `NOT ${group.group}` : group.group;
        groupEl.appendChild(labelEl);

        const pillsWrap = document.createElement('div');
        pillsWrap.className = 'deck-pills-wrap';

        group.items.forEach(item => {
            const split = getSplitCount(item.matchFn);
            const ent = showEntropy ? evaluateQuestionEntropy(item.matchFn, activeCards) : null;
            const isOptimal = Boolean(ent && bestBits > 0 && split.canEliminate && ent.bits >= bestBits - 1e-6);

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `q-pill${!split.canEliminate ? ' is-decided' : ''}${isNegated ? ' is-negated' : ''}${isOptimal ? ' is-optimal' : ''}`;
            btn.dataset.questionId = item.id;
            if (isOptimal) btn.title = `Optimal Shannon split (+${ent.bits.toFixed(2)}b)`;

            const dot = item.badgeClass ? `<span class="rarity-dot ${item.badgeClass}" aria-hidden="true"></span>` : '';
            const prefix = isNegated ? '<span class="q-pill-not">NOT</span>' : '';
            const bitsHtml = ent && split.canEliminate && ent.bits > 0
                ? `<span class="q-pill-bits">+${ent.bits.toFixed(2)}b</span>`
                : '';
            btn.innerHTML = `${prefix}${dot}<span class="q-pill-label">${escapeHtml(item.label)}</span><span class="q-pill-count">${split.matching}</span>${bitsHtml}`;
            btn.onclick = () => executeDeckQuestion(item);
            pillsWrap.appendChild(btn);
        });

        groupEl.appendChild(pillsWrap);
        body.appendChild(groupEl);
    });
}

function showPassScreen(toPlayer, iconName, btnLabel, onReady, lookAway = true) {
    const fromPlayer = toPlayer === 1 ? 2 : 1;
    const fromColour = fromPlayer === 1 ? '#60a5fa' : '#fb7185';
    const toColour = toPlayer === 1 ? '#60a5fa' : '#fb7185';

    const iconEl = document.getElementById('passIcon');
    const nameEl = document.getElementById('passPlayerName');
    const subEl = document.getElementById('passSub');
    const readyNameEl = document.getElementById('passReadyName');
    const readyBtnTextEl = document.getElementById('passReadyBtnText');
    const readyBtn = document.getElementById('btnPassReady');

    if (iconEl) iconEl.innerHTML = icon(iconName || 'shield');
    if (nameEl) {
        nameEl.textContent = `Player ${toPlayer}`;
        nameEl.style.color = toColour;
    }
    if (subEl) {
        if (lookAway) {
            subEl.innerHTML = `<span style="color:${fromColour};font-weight:700;">Player ${fromPlayer}</span> — look away now`;
            subEl.style.color = '';
        } else {
            subEl.textContent = 'Both secret cards are locked in — battle begins!';
            subEl.style.color = '#34d399';
        }
        subEl.style.visibility = 'visible';
    }
    if (readyNameEl) readyNameEl.textContent = `Player ${toPlayer}`;
    if (readyBtnTextEl) readyBtnTextEl.textContent = btnLabel || `I’m Player ${toPlayer} — Start My Turn`;

    showScreen('passDeviceScreen');
    if (readyBtn) {
        readyBtn.onclick = () => onReady();
        readyBtn.focus();
    }
}

function showPickScreen(player) {
    showScreen('pickScreen');
    const title = document.getElementById('pickTitle');
    const subtitle = document.getElementById('pickSubtitle');
    const grid = document.getElementById('pickGrid');
    const confirmBtn = document.getElementById('pickConfirm');
    const searchInput = document.getElementById('pickSearch');

    title.textContent = `Player ${player}`;
    title.className = `picker-title ${player === 1 ? 'p1' : 'p2'}`;
    subtitle.textContent = `Pick the secret card Player ${player === 1 ? 2 : 1} must deduce`;
    searchInput.value = '';
    confirmBtn.textContent = 'Select a card first';

    let selected = null;
    const excludedName = player === 2 && state.secretP1 ? state.secretP1.name : null;

    function renderPickerCards(filter = '') {
        grid.innerHTML = '';
        const pool = excludedName ? CARDS.filter(c => c.name !== excludedName) : CARDS;
        const filtered = filter
            ? pool.filter(c => c.name.toLowerCase().includes(filter.toLowerCase()))
            : pool;

        if (filtered.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'picker-empty-msg';
            empty.textContent = `No cards match "${filter}".`;
            grid.appendChild(empty);
            return;
        }

        const frag = document.createDocumentFragment();
        filtered.forEach(card => {
            const origIdx = CARDS.indexOf(card);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `picker-card rarity-${card.rarity.toLowerCase()}`;
            btn.dataset.idx = String(origIdx);
            btn.setAttribute('aria-pressed', selected && selected.name === card.name ? 'true' : 'false');

            const imgSrc = getCardImg(card.name);
            const safeName = escapeHtml(card.name);
            btn.innerHTML = `
                <div class="elixir-drop picker-elixir">${card.elixir === 0 ? '?' : card.elixir}</div>
                ${imgSrc ? `<img src="${imgSrc}" alt="${safeName}" loading="lazy">` : ''}
                <div class="picker-name">${safeName}</div>
                <div class="picker-badges">
                    ${card.hasEvo ? `<span class="badge-evo" title="Has Evolution">${icon('bolt')}</span>` : ''}
                    ${card.hasHero ? `<span class="badge-hero" title="Has Hero Skin">${icon('crown')}</span>` : ''}
                </div>
            `;
            const pImg = imgSrc ? btn.querySelector('img') : null;
            if (pImg) pImg.onerror = () => handleCardImgError(pImg, card.name);

            btn.onclick = () => {
                grid.querySelectorAll('.picker-card').forEach(c => {
                    c.classList.remove('selected');
                    c.setAttribute('aria-pressed', 'false');
                });
                btn.classList.add('selected');
                btn.setAttribute('aria-pressed', 'true');
                selected = card;
                confirmBtn.disabled = false;
                confirmBtn.textContent = `Lock In: ${card.name}`;
            };
            if (selected && selected.name === card.name) btn.classList.add('selected');
            frag.appendChild(btn);
        });
        grid.appendChild(frag);
    }

    renderPickerCards();
    searchInput.oninput = () => renderPickerCards(searchInput.value);
    confirmBtn.disabled = true;
    confirmBtn.onclick = () => {
        if (!selected) return;
        if (player === 1) {
            state.secretP1 = selected;
            showPassScreen(2, 'shield', 'I’m Player 2 — Pick My Card', () => setPhase(GamePhase.PICK_P2));
        } else {
            state.secretP2 = selected;
            showPassScreen(1, 'swords', 'I’m Player 1 — Start Guessing', () => setPhase(GamePhase.GUESS_P1), false);
        }
    };
}

const RARITY_ORDER = { Common: 0, Rare: 1, Epic: 2, Legendary: 3, Champion: 4 };
const TYPE_ORDER = { Spell: 0, Building: 1, Troop: 2 };

function getSortedCardIndices() {
    const indices = CARDS.map((_, i) => i);
    const { sortKey, sortDir } = state;
    if (sortKey === 'default') return indices;
    indices.sort((a, b) => {
        const ca = CARDS[a];
        const cb = CARDS[b];
        let cmp = 0;
        if (sortKey === 'name') cmp = ca.name.localeCompare(cb.name);
        else if (sortKey === 'elixir') cmp = ca.elixir - cb.elixir;
        else if (sortKey === 'rarity') cmp = (RARITY_ORDER[ca.rarity] ?? 0) - (RARITY_ORDER[cb.rarity] ?? 0);
        else if (sortKey === 'type') cmp = (TYPE_ORDER[ca.type] ?? 3) - (TYPE_ORDER[cb.type] ?? 3);
        if (cmp === 0) cmp = ca.name.localeCompare(cb.name);
        return sortDir === 'asc' ? cmp : -cmp;
    });
    return indices;
}

function updateActiveCount() {
    const total = CARDS.length;
    const active = state.board.filter(Boolean).length;
    const pill = document.getElementById('activeCardCount');
    if (pill) {
        pill.textContent = `${active} / ${total} active`;
        pill.classList.remove('low', 'very-low');
        if (active <= 5) pill.classList.add('very-low');
        else if (active <= 15) pill.classList.add('low');
    }

    const mobileCount = document.getElementById('mobileActiveCount');
    if (mobileCount) {
        mobileCount.textContent = `${active} / ${total}`;
        mobileCount.classList.remove('low', 'very-low');
        if (active <= 5) mobileCount.classList.add('very-low');
        else if (active <= 15) mobileCount.classList.add('low');
    }

    const board = document.getElementById('cardBoard');
    if (!board) return;
    const existingMsg = board.querySelector('.board-empty-msg');
    if (state.viewMode === 'active' && active === 0) {
        if (!existingMsg) {
            const msg = document.createElement('div');
            msg.className = 'board-empty-msg';
            msg.innerHTML = 'All cards eliminated!<br><span class="board-empty-sub">Switch to "All Cards" or Undo / Reset to bring them back.</span>';
            board.appendChild(msg);
        }
    } else if (existingMsg) {
        existingMsg.remove();
    }
}

function renderSecretRail() {
    const railLabel = document.getElementById('railSecretLabel');
    const slot = document.getElementById('secretSlot');
    const btnHold = document.getElementById('btnHoldView');
    const btnGiveUp = document.getElementById('btnGiveUp');
    if (!slot) return;

    if (state.mode === GameMode.SOLO) {
        const stats = loadSoloStats();
        if (railLabel) railLabel.textContent = 'CPU Secret';
        slot.className = 'secret-slot secret-slot-solo';
        slot.innerHTML = `
            <div class="secret-hidden-content">
                <span class="secret-icon">${icon('bot')}</span>
                <div class="secret-safety-hint">Mystery Card</div>
                <div class="secret-safety-sub">${stats.bestScore ? `Best: ${stats.bestScore} Q` : 'Deduce it!'}</div>
            </div>
        `;
        if (btnHold) btnHold.classList.add('hidden');
        if (btnGiveUp) {
            btnGiveUp.classList.remove('hidden');
            btnGiveUp.onclick = () => giveUpSolo();
        }
        return;
    }

    if (railLabel) railLabel.textContent = 'Your Card';
    if (btnGiveUp) btnGiveUp.classList.add('hidden');

    const secret = state.currentPlayer === 1 ? state.secretP1 : state.secretP2;
    slot.className = 'secret-slot';
    if (!secret) {
        slot.innerHTML = `<div class="secret-hidden-content"><span class="secret-icon">${icon('shield')}</span></div>`;
        if (btnHold) btnHold.classList.add('hidden');
        return;
    }

    const safeName = escapeHtml(secret.name);
    slot.innerHTML = `
        <div class="secret-hidden-content">
            <span class="secret-icon">${icon('shield')}</span>
            <div class="secret-safety-hint">Keep Hidden</div>
            <div class="secret-safety-sub">Hold eye to peek</div>
        </div>
        <div class="secret-reveal">
            <div class="secret-hint-text">Opponent’s Target</div>
            <img src="${getCardImg(secret.name)}" alt="${safeName}">
            <div class="secret-name-text">${safeName}</div>
        </div>
    `;
    const secretImg = slot.querySelector('.secret-reveal img');
    if (secretImg) secretImg.onerror = () => handleCardImgError(secretImg, secret.name);

    if (btnHold) {
        btnHold.classList.remove('hidden');
        const reveal = (e) => {
            if (e && e.type === 'touchstart') e.preventDefault();
            slot.classList.add('revealed');
        };
        const hide = () => slot.classList.remove('revealed');
        btnHold.onmousedown = reveal;
        btnHold.ontouchstart = reveal;
        btnHold.onmouseup = hide;
        btnHold.onmouseleave = hide;
        btnHold.ontouchend = hide;
        btnHold.ontouchcancel = hide;
        btnHold.onblur = hide;
        btnHold.oncontextmenu = (e) => e.preventDefault();
        btnHold.onkeydown = (e) => {
            if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                reveal();
            }
        };
        btnHold.onkeyup = (e) => {
            if (e.key === ' ' || e.key === 'Enter') hide();
        };
    }
}

function renderBoard() {
    const board = document.getElementById('cardBoard');
    if (!board) return;
    board.innerHTML = '';
    board.classList.toggle('active-only', state.viewMode === 'active');

    const crestSvg = icon('crest', 'card-back-crest');
    const displayIndices = getSortedCardIndices();
    const frag = document.createDocumentFragment();
    displayIndices.forEach((i, pos) => {
        const card = CARDS[i];
        const safeName = escapeHtml(card.name);
        const rarityClass = `rarity-${card.rarity.toLowerCase()}`;
        const isFlipped = !state.board[i];
        const container = document.createElement('button');
        container.type = 'button';
        container.className = `card-container ${rarityClass} ${isFlipped ? 'flipped' : ''} animate-in`;
        container.style.animationDelay = `${Math.min(pos * 4, 220)}ms`;
        container.id = `card-${i}`;
        container.setAttribute('aria-pressed', isFlipped ? 'true' : 'false');
        container.setAttribute('aria-label', `${card.name}, ${card.rarity} ${card.type}, ${card.elixir === 0 ? 'variable' : card.elixir} elixir`);
        container.onclick = () => toggleCard(i);

        const imgSrc = getCardImg(card.name);
        const imgTag = imgSrc
            ? `<img src="${imgSrc}" alt="${safeName}">`
            : `<img class="img-error" alt="${safeName}">`;

        const badges = [];
        if (card.hasEvo) badges.push(`<span class="card-badge badge-evo" title="Has Evolution">${icon('bolt')}</span>`);
        if (card.hasHero) badges.push(`<span class="card-badge badge-hero" title="Has Hero Skin">${icon('crown')}</span>`);

        container.setAttribute('title', card.name);
        container.innerHTML = `<div class="card-inner"><div class="card-front"><div class="elixir-drop">${card.elixir === 0 ? '?' : card.elixir}</div><div class="card-badges-corner">${badges.join('')}</div><div class="card-img-wrap">${imgTag}<div class="img-fallback">${safeName}</div></div><div class="card-name">${safeName}</div></div><div class="card-back">${crestSvg}</div></div>`;
        const img = container.querySelector('img[src]');
        if (img) img.onerror = () => handleCardImgError(img, card.name);
        frag.appendChild(container);
    });
    board.appendChild(frag);
    updateActiveCount();
    renderSecretRail();
}

function renderQuestionLog() {
    const logContainer = document.querySelector('.q-log-panel');
    if (!logContainer) return;
    const existingList = logContainer.querySelector('.q-log-list');
    if (existingList) existingList.remove();

    const list = document.createElement('div');
    list.className = 'q-log-list';
    list.id = 'questionLog';

    if (state.questionLog.length === 0) {
        list.innerHTML = '<div class="q-log-empty">No questions asked yet. Tap a trait chip above!</div>';
    } else {
        [...state.questionLog].reverse().forEach(entry => {
            const item = document.createElement('div');
            let extraCls = entry.isManual ? 'manual' : '';
            if (entry.soloMeta) extraCls += entry.soloMeta.verdict ? ' solo-yes' : ' solo-no';
            if (entry.isGuessHit) extraCls += ' guess-hit';
            else if (entry.isGuessMiss) extraCls += ' guess-miss';
            item.className = `q-log-item animate-in ${extraCls}`.trim();

            let outcomeHtml;
            if (entry.isGuessHit) outcomeHtml = `${icon('check')} Hit`;
            else if (entry.isGuessMiss) outcomeHtml = `${icon('x')} Miss`;
            else if (entry.isManual) outcomeHtml = 'Verbal';
            else outcomeHtml = `−${entry.eliminated}`;

            const statusBadge = entry.soloMeta
                ? `<span class="q-log-verdict ${entry.soloMeta.verdict ? 'yes' : 'no'}">${entry.soloMeta.verdict ? 'YES' : 'NO'}</span>`
                : '';

            const bitsSuffix = state.entropyCoach && !entry.isManual && typeof entry.bitsGained === 'number'
                ? ` · +${entry.bitsGained.toFixed(2)}b`
                : '';

            item.innerHTML = `<div class="q-log-header"><span class="q-log-label">${statusBadge}${escapeHtml(entry.label)}</span><span class="q-log-outcome">${outcomeHtml}</span></div><div class="q-log-footer">${entry.activeAfter} remaining${bitsSuffix}</div>`;
            list.appendChild(item);
        });
    }
    logContainer.appendChild(list);
}

function syncBoardControlUI() {
    const sortSel = document.getElementById('sortKey');
    const sortDirBtn = document.getElementById('btnSortDir');
    const viewAll = document.getElementById('btnViewAll');
    const viewActive = document.getElementById('btnViewActive');

    if (sortSel) sortSel.value = state.sortKey;
    if (sortDirBtn) sortDirBtn.textContent = state.sortDir === 'asc' ? '↑ Asc' : '↓ Desc';
    if (viewAll) viewAll.classList.toggle('view-active', state.viewMode === 'all');
    if (viewActive) viewActive.classList.toggle('view-active', state.viewMode === 'active');
}

function openGuessModal() {
    const modal = document.getElementById('guessModal');
    const list = document.getElementById('guessSuggestions');
    const input = document.getElementById('guessInput');
    const promptEl = document.getElementById('guessPrompt');
    const confirm = document.getElementById('btnGuessConfirm');
    const cancel = document.getElementById('btnGuessCancel');
    const btnGuess = document.getElementById('btnGuess');
    if (!modal || !input || !confirm || !cancel) return;

    if (promptEl) {
        promptEl.textContent = state.mode === GameMode.SOLO
            ? 'Type the CPU’s secret Clash Royale card (+1 question):'
            : `Type Player ${state.currentPlayer === 1 ? 2 : 1}’s secret Clash Royale card (+1 question):`;
    }

    input.value = '';
    list.innerHTML = '';
    activeSuggestionIndex = -1;
    confirm.disabled = true;
    modal.classList.add('show');
    input.focus();

    const closeModal = () => {
        modal.classList.remove('show');
        modal.onkeydown = null;
        modal.onclick = null;
        activeSuggestionIndex = -1;
        if (btnGuess) btnGuess.focus();
    };

    const highlightSuggestion = (idx) => {
        const items = [...list.querySelectorAll('.guess-match-item')];
        if (!items.length) { activeSuggestionIndex = -1; return; }
        activeSuggestionIndex = ((idx % items.length) + items.length) % items.length;
        items.forEach((item, i) => {
            const isSel = i === activeSuggestionIndex;
            item.classList.toggle('active', isSel);
            item.setAttribute('aria-selected', isSel ? 'true' : 'false');
        });
    };

    modal.onclick = (e) => {
        if (e.target === modal) closeModal();
    };

    modal.onkeydown = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
        const items = [...list.querySelectorAll('.guess-match-item')];
        if (e.key === 'ArrowDown' && items.length) {
            e.preventDefault();
            highlightSuggestion(activeSuggestionIndex + 1);
            return;
        }
        if (e.key === 'ArrowUp' && items.length) {
            e.preventDefault();
            highlightSuggestion(activeSuggestionIndex <= 0 ? items.length - 1 : activeSuggestionIndex - 1);
            return;
        }
        if (e.key === 'Enter') {
            if (activeSuggestionIndex >= 0 && items[activeSuggestionIndex]) {
                e.preventDefault();
                items[activeSuggestionIndex].click();
                return;
            }
            if (!confirm.disabled && document.activeElement !== cancel) {
                e.preventDefault();
                confirm.onclick();
                return;
            }
        }
        if (e.key === 'Tab') {
            const focusables = [input, confirm, cancel].filter(el => !el.disabled);
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
    };

    cancel.onclick = () => closeModal();
    confirm.onclick = () => {
        const result = recordGuess(state.currentPlayer, input.value);
        if (result.correct) {
            closeModal();
            if (state.mode === GameMode.SOLO) {
                setPhase(GamePhase.RESULTS);
            } else if (state.currentPlayer === 1) {
                showPassScreen(2, 'swords', 'I’m Player 2 — Start My Turn', () => setPhase(GamePhase.GUESS_P2), false);
            } else {
                setPhase(GamePhase.RESULTS);
            }
        } else {
            showToast('Wrong guess! +1 question added.', 'warn');
            closeModal();
        }
    };
}

function wireBoardControls() {
    const sortSel = document.getElementById('sortKey');
    const sortDirBtn = document.getElementById('btnSortDir');
    const viewAll = document.getElementById('btnViewAll');
    const viewActive = document.getElementById('btnViewActive');
    const btnUndoStep = document.getElementById('btnUndoStep');
    const btnUndoQ = document.getElementById('btnUndoQuestion');
    const btnReset = document.getElementById('btnResetBoard');
    const btnGuess = document.getElementById('btnGuess');

    if (sortSel) sortSel.onchange = () => { state.sortKey = sortSel.value; renderBoard(); };
    if (sortDirBtn) {
        sortDirBtn.onclick = () => {
            state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
            syncBoardControlUI();
            renderBoard();
        };
    }
    if (viewAll) {
        viewAll.onclick = () => {
            state.viewMode = 'all';
            syncBoardControlUI();
            renderBoard();
        };
    }
    if (viewActive) {
        viewActive.onclick = () => {
            state.viewMode = 'active';
            syncBoardControlUI();
            renderBoard();
        };
    }
    if (btnUndoStep) btnUndoStep.onclick = () => undoLast(state.currentPlayer);
    if (btnUndoQ) btnUndoQ.onclick = () => undoFullQuestion(state.currentPlayer);
    if (btnReset) btnReset.onclick = () => resetBoard();
    if (btnGuess) btnGuess.onclick = () => openGuessModal();

    const btnMobileGuess = document.getElementById('btnMobileGuess');
    const btnMobileRailJump = document.getElementById('btnMobileRailJump');
    if (btnMobileGuess) btnMobileGuess.onclick = () => openGuessModal();
    if (btnMobileRailJump) {
        btnMobileRailJump.onclick = () => {
            const rail = document.querySelector('.right-rail');
            if (rail && typeof rail.scrollIntoView === 'function') {
                rail.scrollIntoView({ behavior: 'smooth' });
            }
        };
    }
}

/**
 * Filter card suggestions with exact & prefix matches prioritized first.
 */
function onGuessInput() {
    const input = document.getElementById('guessInput');
    const list = document.getElementById('guessSuggestions');
    const confirm = document.getElementById('btnGuessConfirm');
    if (!input || !list || !confirm) return;

    const val = input.value.trim().toLowerCase();
    list.innerHTML = '';
    activeSuggestionIndex = -1;
    confirm.disabled = true;
    if (val.length < 1) return;

    const exactMatch = CARDS.find(c => c.name.toLowerCase() === val);
    if (exactMatch) confirm.disabled = false;

    const matches = CARDS
        .filter(c => c.name.toLowerCase().includes(val))
        .sort((a, b) => {
            const al = a.name.toLowerCase();
            const bl = b.name.toLowerCase();
            if (al === val && bl !== val) return -1;
            if (bl === val && al !== val) return 1;
            const aStarts = al.startsWith(val);
            const bStarts = bl.startsWith(val);
            if (aStarts && !bStarts) return -1;
            if (bStarts && !aStarts) return 1;
            return al.localeCompare(bl);
        })
        .slice(0, 6);

    matches.forEach(c => {
        const item = document.createElement('div');
        item.className = 'guess-match-item';
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', 'false');
        item.textContent = c.name;
        item.onclick = () => {
            input.value = c.name;
            list.innerHTML = '';
            activeSuggestionIndex = -1;
            confirm.disabled = false;
            confirm.focus();
        };
        list.appendChild(item);
    });
}

function computePlayerStats(prog, score, total = CARDS.length) {
    if (!prog || prog.length === 0) {
        return { questions: score, eliminated: 0, cardsLeft: total, bestQ: 0, avgPerQ: '—', efficiency: 0, sub10At: '—', sub5At: '—' };
    }
    const series = [total, ...prog];
    const diffs = series.slice(1).map((v, i) => Math.max(0, series[i] - v));
    const finalActive = prog[prog.length - 1];
    const eliminated = Math.max(0, total - finalActive);
    const bestQ = Math.max(...diffs);
    const avgPerQ = (eliminated / prog.length).toFixed(1);
    const efficiency = total > 0 ? Math.round((eliminated / total) * 100) : 0;
    const sub10 = prog.findIndex(v => v < 10);
    const sub5 = prog.findIndex(v => v < 5);
    return {
        questions: score,
        eliminated,
        cardsLeft: finalActive,
        bestQ,
        avgPerQ,
        efficiency,
        sub10At: sub10 >= 0 ? `Q${sub10 + 1}` : '—',
        sub5At: sub5 >= 0 ? `Q${sub5 + 1}` : '—',
    };
}

function buildSecretRevealCardHtml(label, card) {
    if (!card) return '';
    const safeName = escapeHtml(card.name);
    const rarityClass = `rarity-${card.rarity.toLowerCase()}`;
    return `
        <div class="result-card-showcase">
            <div class="result-card-label">${escapeHtml(label)}</div>
            <div class="result-card-chip ${rarityClass}">
                <img src="${getCardImg(card.name)}" alt="${safeName}">
                <div class="result-card-meta">
                    <div class="result-card-name">${safeName}</div>
                    <div class="result-card-tags">${escapeHtml(card.rarity)} · ${escapeHtml(card.type)} · ${card.elixir === 0 ? '?' : card.elixir} Elixir</div>
                </div>
            </div>
        </div>
    `;
}

function showResults() {
    showScreen('resultsScreen');
    const isSolo = state.mode === GameMode.SOLO;
    const verdict = document.getElementById('resultVerdict');
    const scoresVersus = document.getElementById('resultsScoresVersus');
    const scoresSolo = document.getElementById('resultsScoresSolo');
    const revealWrap = document.getElementById('resultsSecretReveal');
    const subtitle = document.getElementById('resultsSubtitle');
    const p2ColHeader = document.getElementById('statsP2Header');
    const p1ColHeader = document.getElementById('statsP1Header');

    if (scoresVersus) scoresVersus.classList.toggle('hidden', isSolo);
    if (scoresSolo) scoresSolo.classList.toggle('hidden', !isSolo);
    if (p2ColHeader) p2ColHeader.classList.toggle('hidden', isSolo);
    if (p1ColHeader) p1ColHeader.textContent = isSolo ? 'You' : 'P1';

    if (isSolo) {
        const stats = state.soloRecord ? state.soloRecord.stats : loadSoloStats();
        const isNewBest = Boolean(state.soloRecord && state.soloRecord.isNewBest);
        if (verdict) {
            verdict.textContent = state.soloGaveUp
                ? 'Secret Card Revealed'
                : (isNewBest ? 'New Personal Best!' : 'Card Deduced!');
        }
        if (subtitle) {
            subtitle.textContent = state.soloGaveUp
                ? 'Better luck next battle — try a fresh secret card!'
                : 'Lower score wins — fewer questions = sharper detective!';
        }
        const soloScoreEl = document.getElementById('resultScoreSolo');
        const soloBestEl = document.getElementById('resultBestSolo');
        const soloStreakEl = document.getElementById('resultStreakSolo');
        if (soloScoreEl) soloScoreEl.textContent = String(state.scoreP1);
        if (soloBestEl) soloBestEl.textContent = stats.bestScore !== null ? `${stats.bestScore}` : '—';
        if (soloStreakEl) soloStreakEl.textContent = `${stats.streak}`;
        if (revealWrap) revealWrap.innerHTML = buildSecretRevealCardHtml('CPU’s Secret Card', state.secretCPU);
    } else {
        const s1 = state.scoreP1;
        const s2 = state.scoreP2;
        if (verdict) {
            if (s1 < s2) verdict.textContent = 'Player 1 Wins!';
            else if (s2 < s1) verdict.textContent = 'Player 2 Wins!';
            else verdict.textContent = 'Match Draw!';
        }
        if (subtitle) subtitle.textContent = 'Lower score wins — fewer questions = sharper detective!';
        const p1ScoreEl = document.getElementById('resultScoreP1');
        const p2ScoreEl = document.getElementById('resultScoreP2');
        const p1UnitEl = document.getElementById('resultScoreP1Unit');
        const p2UnitEl = document.getElementById('resultScoreP2Unit');
        if (p1ScoreEl) p1ScoreEl.textContent = String(s1);
        if (p2ScoreEl) p2ScoreEl.textContent = String(s2);
        if (p1UnitEl) p1UnitEl.textContent = s1 === 1 ? 'question' : 'questions';
        if (p2UnitEl) p2UnitEl.textContent = s2 === 1 ? 'question' : 'questions';
        if (revealWrap) {
            revealWrap.innerHTML =
                buildSecretRevealCardHtml('P1’s Secret', state.secretP1) +
                buildSecretRevealCardHtml('P2’s Secret', state.secretP2);
        }
    }

    if (revealWrap) {
        revealWrap.querySelectorAll('img').forEach(img => {
            img.onerror = () => handleCardImgError(img, img.alt);
        });
    }

    renderProgressionGraph();
    renderStats();

    const btnPlayAgain = document.getElementById('btnPlayAgain');
    if (btnPlayAgain) {
        btnPlayAgain.textContent = isSolo ? 'Play Solo Again' : 'Play 2P Again';
        btnPlayAgain.onclick = () => {
            if (isSolo) {
                startSoloGame();
            } else {
                newGame(GameMode.VERSUS);
                showPassScreen(1, 'shield', 'I’m Player 1 — Start Picking', () => setPhase(GamePhase.PICK_P1));
            }
        };
    }

    const btnMenu = document.getElementById('btnBackToMenu');
    if (btnMenu) {
        btnMenu.onclick = () => {
            newGame();
            renderStartStats();
            showScreen('startScreen');
        };
    }
}

function renderProgressionGraph() {
    const canvas = document.getElementById('progressionCanvas');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const W = rect.width || 480;
    const H = rect.height || 180;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    const isSolo = state.mode === GameMode.SOLO;
    const total = CARDS.length || 121;
    const s1 = [total, ...state.progressionP1];
    const s2 = isSolo ? [] : [total, ...state.progressionP2];
    const oracle = isSolo && state.secretCPU && typeof simulateGreedyEntropyOracle === 'function'
        ? simulateGreedyEntropyOracle(state.secretCPU)
        : null;
    const sOracle = oracle ? [total, ...oracle.progression] : [];
    const maxLen = Math.max(s1.length, s2.length, sOracle.length, 2);

    while (s1.length < maxLen) s1.push(s1[s1.length - 1]);
    if (!isSolo) {
        while (s2.length < maxLen) s2.push(s2[s2.length - 1]);
    }
    if (oracle) {
        while (sOracle.length < maxLen) sOracle.push(sOracle[sOracle.length - 1]);
    }

    const PAD = { top: 34, right: 20, bottom: 32, left: 40 };
    const gW = W - PAD.left - PAD.right;
    const gH = H - PAD.top - PAD.bottom;
    const xOf = i => PAD.left + (i / (maxLen - 1)) * gW;
    const yOf = v => PAD.top + (1 - v / total) * gH;

    ctx.clearRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 9px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'right';
    for (let g = 0; g <= 4; g++) {
        const val = Math.round(total * (1 - g / 4));
        const y = PAD.top + (g / 4) * gH;
        ctx.beginPath();
        ctx.moveTo(PAD.left, y);
        ctx.lineTo(PAD.left + gW, y);
        ctx.stroke();
        ctx.fillText(String(val), PAD.left - 6, y + 3);
    }

    ctx.textAlign = 'center';
    const labelStep = Math.max(1, Math.ceil((maxLen - 1) / 8));
    for (let i = 0; i < maxLen; i += labelStep) {
        ctx.fillText(i === 0 ? 'Start' : `Q${i}`, xOf(i), H - 10);
    }

    const drawLine = (series, color, dashed = false) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = dashed ? 2.2 : 3;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (typeof ctx.setLineDash === 'function') {
            ctx.setLineDash(dashed ? [5, 4] : []);
        }
        ctx.beginPath();
        series.forEach((v, i) => {
            if (i === 0) ctx.moveTo(xOf(i), yOf(v));
            else ctx.lineTo(xOf(i), yOf(v));
        });
        ctx.stroke();
        if (typeof ctx.setLineDash === 'function') {
            ctx.setLineDash([]);
        }
    };

    const drawDots = (series, color, hollow = false) => {
        series.forEach((v, i) => {
            ctx.beginPath();
            ctx.arc(xOf(i), yOf(v), i === 0 ? 3 : (hollow ? 3.5 : 4.5), 0, Math.PI * 2);
            if (hollow) {
                ctx.fillStyle = '#091122';
                ctx.fill();
                ctx.strokeStyle = color;
                ctx.lineWidth = 2;
                ctx.stroke();
            } else {
                ctx.fillStyle = color;
                ctx.fill();
                ctx.strokeStyle = '#091122';
                ctx.lineWidth = 1.5;
                ctx.stroke();
                if (i > 0) {
                    ctx.fillStyle = color;
                    ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText(String(v), xOf(i), yOf(v) - 8);
                }
            }
        });
    };

    if (oracle) {
        drawLine(sOracle, '#34d399', true);
        drawDots(sOracle, '#34d399', true);
    }
    drawLine(s1, '#3b82f6');
    if (!isSolo) drawLine(s2, '#f43f5e');
    drawDots(s1, '#60a5fa');
    if (!isSolo) drawDots(s2, '#fb7185');

    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#60a5fa';
    ctx.fillText(isSolo ? '● You' : '● P1', PAD.left + 4, 14);
    if (!isSolo) {
        ctx.fillStyle = '#fb7185';
        ctx.fillText('● P2', PAD.left + 44, 14);
    } else if (oracle) {
        ctx.fillStyle = '#34d399';
        ctx.fillText(`┄ Entropy Oracle (${oracle.totalQuestions} Q)`, PAD.left + 52, 14);
    }
}

function renderStats() {
    const tbody = document.getElementById('statsTableBody');
    if (!tbody) return;
    const isSolo = state.mode === GameMode.SOLO;
    const total = CARDS.length;
    const s1 = computePlayerStats(state.progressionP1, state.scoreP1, total);
    const s2 = isSolo ? null : computePlayerStats(state.progressionP2, state.scoreP2, total);

    function addRow(iconName, label, v1, v2, winDir) {
        const tr = document.createElement('tr');
        if (isSolo) {
            tr.innerHTML = `<td class="stats-label"><span class="stats-icon">${icon(iconName)}</span>${label}</td><td class="stats-cell">${v1}</td>`;
            tbody.appendChild(tr);
            return;
        }

        let cls1 = 'stats-cell';
        let cls2 = 'stats-cell';
        const isQ = (x) => typeof x === 'string' && x.startsWith('Q');

        if (v1 !== '—' && v2 !== '—') {
            if (isQ(v1) && isQ(v2)) {
                const q1 = parseInt(v1.slice(1), 10);
                const q2 = parseInt(v2.slice(1), 10);
                if (q1 !== q2) {
                    cls1 = q1 < q2 ? 'stats-cell stats-win' : 'stats-cell stats-lose';
                    cls2 = q1 < q2 ? 'stats-cell stats-lose' : 'stats-cell stats-win';
                }
            } else {
                const n1 = parseFloat(v1);
                const n2 = parseFloat(v2);
                if (!isNaN(n1) && !isNaN(n2) && n1 !== n2) {
                    const p1Wins = winDir === 'lo' ? n1 < n2 : n1 > n2;
                    cls1 = p1Wins ? 'stats-cell stats-win' : 'stats-cell stats-lose';
                    cls2 = p1Wins ? 'stats-cell stats-lose' : 'stats-cell stats-win';
                }
            }
        }

        tr.innerHTML = `<td class="stats-label"><span class="stats-icon">${icon(iconName)}</span>${label}</td><td class="${cls1}">${v1}</td><td class="${cls2}">${v2}</td>`;
        tbody.appendChild(tr);
    }

    const cardsLeftLabel = isSolo && state.soloGaveUp ? 'Cards left at reveal' : 'Cards left at guess';

    tbody.innerHTML = '';
    addRow('target', 'Questions asked', s1.questions, s2 && s2.questions, 'lo');
    addRow('swords', 'Cards eliminated', s1.eliminated, s2 && s2.eliminated, 'hi');
    addRow('grid', cardsLeftLabel, s1.cardsLeft, s2 && s2.cardsLeft, 'lo');
    addRow('bolt', 'Best single question', s1.bestQ, s2 && s2.bestQ, 'hi');
    addRow('sliders', 'Avg eliminated / question', s1.avgPerQ, s2 && s2.avgPerQ, 'hi');
    addRow('trophy', 'Efficiency', `${s1.efficiency}%`, s2 && `${s2.efficiency}%`, 'hi');
    addRow('sparkle', 'First reached < 10 cards', s1.sub10At, s2 && s2.sub10At, 'lo');
    addRow('crown', 'First reached < 5 cards', s1.sub5At, s2 && s2.sub5At, 'lo');

    if (isSolo && state.secretCPU && typeof simulateGreedyEntropyOracle === 'function') {
        const oracle = simulateGreedyEntropyOracle(state.secretCPU);
        const oracleNote = oracle.equivalenceSize === 1
            ? `${oracle.totalQuestions} Q (${oracle.filterQuestions} filters)`
            : `${oracle.totalQuestions} Q (${oracle.equivalenceSize}-card tie)`;
        addRow('bot', 'Entropy Oracle par', oracleNote, null, 'lo');

        const filterEntries = state.questionLog.filter(e => !e.isManual && typeof e.bitsGained === 'number');
        const avgBits = filterEntries.length
            ? `${(filterEntries.reduce((sum, e) => sum + e.bitsGained, 0) / filterEntries.length).toFixed(2)} bits`
            : '—';
        addRow('sliders', 'Avg info gain / filter', avgBits, null, 'hi');
    }
}
