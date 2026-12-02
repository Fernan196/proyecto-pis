// frontend/src/services/soundEffects.js
const STORAGE_KEY = 'michi_sound_enabled';
let audioCtx = null;

function obtenerAudioContext() {
    if (typeof window === 'undefined') return null;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;

    if (!audioCtx) {
        audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
    }
    return audioCtx;
}

export function isSoundEnabled() {
    try {
        return localStorage.getItem(STORAGE_KEY) !== 'false';
    } catch {
        return true;
    }
}

export function setSoundEnabled(enabled) {
    try {
        localStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false');
    } catch {
        // Ignorar errores de almacenamiento en entornos restringidos
    }
}

function tocarTono(ctx, { freq, freqFin = null, duracion = 0.12, tipo = 'sine', delay = 0, ganancia = 0.08 }) {
    const inicio = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = tipo;
    osc.frequency.setValueAtTime(freq, inicio);
    if (freqFin !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqFin), inicio + duracion);
    }

    gain.gain.setValueAtTime(0.0001, inicio);
    gain.gain.linearRampToValueAtTime(Math.min(0.14, ganancia), inicio + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(inicio);
    osc.stop(inicio + duracion + 0.02);
}

/**
 * Reproduce efectos de sonido cortos sintetizados mediante Web Audio API sin archivos externos.
 */
export function playSoundEffect(tipo) {
    if (!isSoundEnabled()) return;

    const ctx = obtenerAudioContext();
    if (!ctx) return;

    try {
        switch (tipo) {
            case 'flip':
                tocarTono(ctx, { freq: 520, freqFin: 760, duracion: 0.075, tipo: 'triangle', ganancia: 0.05 });
                break;
            case 'play':
                tocarTono(ctx, { freq: 380, freqFin: 620, duracion: 0.11, tipo: 'triangle', ganancia: 0.08 });
                break;
            case 'draw':
                tocarTono(ctx, { freq: 290, freqFin: 410, duracion: 0.09, tipo: 'sine', ganancia: 0.07 });
                break;
            case 'nope':
                tocarTono(ctx, { freq: 310, freqFin: 190, duracion: 0.13, tipo: 'sawtooth', ganancia: 0.09 });
                tocarTono(ctx, { freq: 210, freqFin: 130, duracion: 0.15, tipo: 'sawtooth', delay: 0.1, ganancia: 0.09 });
                break;
            case 'yup':
                tocarTono(ctx, { freq: 440, duracion: 0.09, tipo: 'triangle', ganancia: 0.09 });
                tocarTono(ctx, { freq: 660, freqFin: 880, duracion: 0.14, tipo: 'triangle', delay: 0.08, ganancia: 0.1 });
                break;
            case 'reverse':
                tocarTono(ctx, { freq: 620, freqFin: 340, duracion: 0.11, tipo: 'sine', ganancia: 0.08 });
                tocarTono(ctx, { freq: 340, freqFin: 680, duracion: 0.12, tipo: 'sine', delay: 0.09, ganancia: 0.08 });
                break;
            case 'shuffle':
                tocarTono(ctx, { freq: 260, duracion: 0.06, tipo: 'triangle', delay: 0, ganancia: 0.07 });
                tocarTono(ctx, { freq: 330, duracion: 0.06, tipo: 'triangle', delay: 0.06, ganancia: 0.07 });
                tocarTono(ctx, { freq: 410, duracion: 0.07, tipo: 'triangle', delay: 0.12, ganancia: 0.07 });
                break;
            case 'defuse':
                tocarTono(ctx, { freq: 523, duracion: 0.1, tipo: 'sine', delay: 0, ganancia: 0.09 });
                tocarTono(ctx, { freq: 659, duracion: 0.1, tipo: 'sine', delay: 0.09, ganancia: 0.09 });
                tocarTono(ctx, { freq: 784, duracion: 0.18, tipo: 'sine', delay: 0.18, ganancia: 0.1 });
                break;
            case 'bomb':
                tocarTono(ctx, { freq: 140, freqFin: 45, duracion: 0.34, tipo: 'sawtooth', ganancia: 0.14 });
                tocarTono(ctx, { freq: 95, freqFin: 38, duracion: 0.38, tipo: 'square', delay: 0.04, ganancia: 0.08 });
                break;
            case 'victory':
                tocarTono(ctx, { freq: 523, duracion: 0.11, tipo: 'triangle', delay: 0, ganancia: 0.09 });
                tocarTono(ctx, { freq: 659, duracion: 0.11, tipo: 'triangle', delay: 0.1, ganancia: 0.09 });
                tocarTono(ctx, { freq: 784, duracion: 0.11, tipo: 'triangle', delay: 0.2, ganancia: 0.1 });
                tocarTono(ctx, { freq: 1046, duracion: 0.26, tipo: 'triangle', delay: 0.3, ganancia: 0.11 });
                break;
            default:
                break;
        }
    } catch {
        // Ignorar fallos si el navegador bloquea la reproducción antes de un gesto del usuario
    }
}
