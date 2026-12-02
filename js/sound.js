/**
 * sound.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Zero-asset synthesized Web Audio SFX for tactile board-game feedback.
 * Gracefully no-ops in headless/unsupported environments or when muted.
 */

'use strict';

const SOUND_MUTE_KEY = 'cr_guess_who_muted_v1';

const SoundFX = (() => {
    let ctx = null;
    let muted = false;

    try {
        if (typeof localStorage !== 'undefined') {
            muted = localStorage.getItem(SOUND_MUTE_KEY) === '1';
        }
    } catch (_) {
        muted = false;
    }

    function ensureContext() {
        if (muted || typeof window === 'undefined') return null;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        try {
            if (!ctx) ctx = new AudioCtx();
            if (ctx.state === 'suspended') ctx.resume();
            return ctx;
        } catch (_) {
            return null;
        }
    }

    function tone(freq, duration, { type = 'triangle', gain = 0.08, delay = 0, endFreq = null } = {}) {
        const ac = ensureContext();
        if (!ac) return;
        try {
            const t0 = ac.currentTime + delay;
            const osc = ac.createOscillator();
            const g = ac.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, t0);
            if (endFreq !== null) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
            }
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
            osc.connect(g);
            g.connect(ac.destination);
            osc.start(t0);
            osc.stop(t0 + duration + 0.02);
        } catch (_) {
            // Never disrupt gameplay if audio playback is blocked
        }
    }

    return {
        isMuted() { return muted; },
        setMuted(val) {
            muted = Boolean(val);
            try {
                if (typeof localStorage !== 'undefined') {
                    localStorage.setItem(SOUND_MUTE_KEY, muted ? '1' : '0');
                }
            } catch (_) {}
            return muted;
        },
        toggleMute() {
            const next = this.setMuted(!muted);
            if (!next) this.playFlip();
            return next;
        },
        playFlip() {
            tone(320, 0.045, { type: 'triangle', gain: 0.07, endFreq: 170 });
        },
        playYes() {
            tone(523.25, 0.11, { type: 'triangle', gain: 0.09, delay: 0 });
            tone(659.25, 0.16, { type: 'triangle', gain: 0.09, delay: 0.07 });
        },
        playNo() {
            tone(240, 0.09, { type: 'sine', gain: 0.08, delay: 0, endFreq: 190 });
            tone(185, 0.12, { type: 'sine', gain: 0.07, delay: 0.07, endFreq: 145 });
        },
        playUndo() {
            tone(420, 0.08, { type: 'sine', gain: 0.06, endFreq: 260 });
        },
        playWrong() {
            tone(200, 0.18, { type: 'sawtooth', gain: 0.045, endFreq: 130 });
        },
        playWin() {
            tone(523.25, 0.11, { type: 'triangle', gain: 0.09, delay: 0 });
            tone(659.25, 0.11, { type: 'triangle', gain: 0.09, delay: 0.09 });
            tone(783.99, 0.11, { type: 'triangle', gain: 0.09, delay: 0.18 });
            tone(1046.5, 0.28, { type: 'triangle', gain: 0.11, delay: 0.27 });
        },
    };
})();
