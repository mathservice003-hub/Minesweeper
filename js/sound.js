/* =========================================================
   SOUND ENGINE — Web Audio API Programmatic Sounds
   ========================================================= */

const SoundEngine = (() => {
    let ctx = null;
    let enabled = true;

    function getCtx() {
        if (!ctx) {
            ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        return ctx;
    }

    function resumeCtx() {
        const c = getCtx();
        if (c.state === 'suspended') c.resume();
    }

    /** Play a short tone */
    function playTone(freq, duration, type = 'sine', volume = 0.15, detune = 0) {
        if (!enabled) return;
        resumeCtx();
        const c = getCtx();
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        if (detune) osc.detune.value = detune;
        gain.gain.setValueAtTime(volume, c.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(c.currentTime);
        osc.stop(c.currentTime + duration);
    }

    /** Generate noise burst */
    function playNoise(duration, volume = 0.05) {
        if (!enabled) return;
        resumeCtx();
        const c = getCtx();
        const bufferSize = c.sampleRate * duration;
        const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }
        const source = c.createBufferSource();
        source.buffer = buffer;
        const gain = c.createGain();
        gain.gain.setValueAtTime(volume, c.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
        source.connect(gain);
        gain.connect(c.destination);
        source.start(c.currentTime);
    }

    return {
        get enabled() { return enabled; },
        set enabled(val) { enabled = val; },
        toggle() { enabled = !enabled; return enabled; },

        /** Cell open click */
        cellOpen() {
            playTone(800, 0.08, 'sine', 0.1);
        },

        /** Multiple cells open (flood fill) */
        floodOpen() {
            playTone(600, 0.12, 'sine', 0.06);
            setTimeout(() => playTone(900, 0.1, 'sine', 0.04), 40);
        },

        /** Place flag */
        flagPlace() {
            playTone(1200, 0.1, 'square', 0.06);
            setTimeout(() => playTone(1600, 0.08, 'square', 0.04), 60);
        },

        /** Remove flag */
        flagRemove() {
            playTone(600, 0.1, 'triangle', 0.08);
        },

        /** Mine explosion */
        explode() {
            playNoise(0.4, 0.12);
            playTone(80, 0.5, 'sine', 0.2);
            setTimeout(() => playTone(60, 0.3, 'sine', 0.1), 100);
        },

        /** Victory fanfare */
        victory() {
            const notes = [523, 659, 784, 1047];
            notes.forEach((freq, i) => {
                setTimeout(() => playTone(freq, 0.3, 'sine', 0.12), i * 120);
            });
            setTimeout(() => playTone(1047, 0.6, 'triangle', 0.1), 500);
        },

        /** Game over low tone */
        gameOver() {
            playTone(200, 0.4, 'sawtooth', 0.08);
            setTimeout(() => playTone(150, 0.5, 'sawtooth', 0.06), 200);
        }
    };
})();
