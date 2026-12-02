/**
 * game.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Orchestrator: Initializes card data, wires mode launchers, header navigation,
 * verbal score controls, and global keyboard shortcuts.
 */

'use strict';

function init() {
    // 1. Merge core card data with annotations
    CARDS = mergeCoreAndAnnotations(CARDS_DATA_JSON, CARD_ANNOTATIONS);

    // 2. Initial UI state
    renderStartStats();
    showScreen('startScreen');

    // 3. Mode launchers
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
                '🎴',
                '▶ I’m Player 1 — Start Picking!',
                () => setPhase(GamePhase.PICK_P1)
            );
        };
    }

    // 4. Header menu return button
    const btnHeaderMenu = document.getElementById('btnHeaderMenu');
    if (btnHeaderMenu) {
        btnHeaderMenu.onclick = () => {
            newGame();
            renderStartStats();
            showScreen('startScreen');
        };
    }

    // 5. Guess autocomplete input
    const guessInput = document.getElementById('guessInput');
    if (guessInput) {
        guessInput.addEventListener('input', onGuessInput);
    }

    // 6. Manual verbal score controls (2-Player mode)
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
                label: '❓ Custom',
                eliminated: 0,
                activeAfter: active,
                isManual: true,
            });

            renderQuestionLog();
            adjustScore(player, 1);

            const pill = document.getElementById('activeCardCount');
            if (pill) {
                pill.classList.add('pill-flash');
                setTimeout(() => pill.classList.remove('pill-flash'), 600);
            }
        };
    }

    // 7. Global keyboard shortcuts (inactive while typing or inside guess modal)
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
                    search.focus();
                }
            }
        }
    });
}

// Boot the game
document.addEventListener('DOMContentLoaded', init);
