/**
 * game.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Orchestrator: Initializes card data, wires mode launchers, sound toggle,
 * header navigation, verbal score controls, and global keyboard shortcuts.
 */

'use strict';

function syncSoundButtonUI() {
    const btn = document.getElementById('btnSoundToggle');
    if (!btn || typeof SoundFX === 'undefined' || typeof icon !== 'function') return;
    const muted = SoundFX.isMuted();
    btn.innerHTML = muted ? icon('soundOff') : icon('soundOn');
    btn.setAttribute('aria-pressed', String(!muted));
    btn.title = muted ? 'Unmute sound effects' : 'Mute sound effects';
}

function syncEntropyButtonUI() {
    const btn = document.getElementById('btnEntropyToggle');
    if (!btn) return;
    const enabled = Boolean(state.entropyCoach);
    btn.classList.toggle('active', enabled);
    btn.setAttribute('aria-pressed', String(enabled));
    btn.title = enabled
        ? 'Hide Shannon Entropy Coach (bit gain & optimal split)'
        : 'Show Shannon Entropy Coach (bit gain & optimal split)';
}

function init() {
    // 1. Merge core card data with annotations
    CARDS = mergeCoreAndAnnotations(CARDS_DATA_JSON, CARD_ANNOTATIONS);

    // 2. Initial UI state
    renderStartStats();
    syncSoundButtonUI();
    syncEntropyButtonUI();
    showScreen('startScreen');

    // 3. Sound & Entropy Coach toggles
    const btnSound = document.getElementById('btnSoundToggle');
    if (btnSound && typeof SoundFX !== 'undefined') {
        btnSound.onclick = () => {
            SoundFX.toggleMute();
            syncSoundButtonUI();
        };
    }

    const btnEntropy = document.getElementById('btnEntropyToggle');
    if (btnEntropy) {
        btnEntropy.onclick = () => {
            const next = !state.entropyCoach;
            state.entropyCoach = typeof saveEntropyPref === 'function' ? saveEntropyPref(next) : next;
            syncEntropyButtonUI();
            if (typeof renderQuestionDeck === 'function') renderQuestionDeck();
            if (typeof renderQuestionLog === 'function') renderQuestionLog();
            if (typeof updateActiveCount === 'function') updateActiveCount();
        };
    }

    // 4. Mode launchers
    const btnStartSolo = document.getElementById('btnStartSolo');
    if (btnStartSolo) {
        btnStartSolo.onclick = () => startSoloGame();
    }

    const btnStartVersus = document.getElementById('btnStartVersus') || document.getElementById('btnStart');
    if (btnStartVersus) {
        btnStartVersus.onclick = () => {
            newGame(GameMode.VERSUS);
            showPassScreen(
                1,
                'shield',
                'I’m Player 1 — Start Picking',
                () => setPhase(GamePhase.PICK_P1)
            );
        };
    }

    // 5. Header menu return button
    const btnHeaderMenu = document.getElementById('btnHeaderMenu');
    if (btnHeaderMenu) {
        btnHeaderMenu.onclick = () => {
            newGame();
            renderStartStats();
            showScreen('startScreen');
        };
    }

    // 6. Guess autocomplete input
    const guessInput = document.getElementById('guessInput');
    if (guessInput) {
        guessInput.addEventListener('input', onGuessInput);
    }

    // 7. Manual verbal score controls (2-Player mode)
    const btnScoreMinus = document.getElementById('btnScoreMinus');
    const btnScorePlus = document.getElementById('btnScorePlus');

    if (btnScoreMinus) {
        btnScoreMinus.onclick = () => {
            if (state.mode === GameMode.SOLO) return;
            adjustScore(state.currentPlayer, -1);
        };
    }

    if (btnScorePlus) {
        btnScorePlus.onclick = () => {
            if (state.mode === GameMode.SOLO) return;
            const player = state.currentPlayer;
            const active = state.board.filter(Boolean).length;
            const prog = player === 1 ? state.progressionP1 : state.progressionP2;
            prog.push(active);

            state.history.push({ type: 'manual', flips: [] });
            state.questionLog.push({
                label: 'Custom Question',
                eliminated: 0,
                activeAfter: active,
                isManual: true,
            });

            if (typeof SoundFX !== 'undefined') SoundFX.playFlip();
            renderQuestionLog();
            adjustScore(player, 1);

            const pill = document.getElementById('activeCardCount');
            if (pill) {
                pill.classList.add('pill-flash');
                setTimeout(() => pill.classList.remove('pill-flash'), 600);
            }
        };
    }

    // 8. Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        const guessModal = document.getElementById('guessModal');
        if (guessModal && guessModal.classList.contains('show')) return;

        if (state.phase === GamePhase.GUESS_P1 || state.phase === GamePhase.GUESS_P2) {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                undoLast(state.currentPlayer);
            } else if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'g') {
                e.preventDefault();
                openGuessModal();
            }
        } else if (state.phase === GamePhase.PICK_P1 || state.phase === GamePhase.PICK_P2) {
            if (e.key === '/') {
                const search = document.getElementById('pickSearch');
                if (search) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (typeof requestAnimationFrame === 'function') {
                        requestAnimationFrame(() => search.focus());
                    } else {
                        search.focus();
                    }
                }
            }
        }
    });
}

// Boot the game
document.addEventListener('DOMContentLoaded', init);
