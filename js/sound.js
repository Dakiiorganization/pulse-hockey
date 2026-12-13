// DATEI: js/sound.js
// AUFGABE: Sound-Effekte (Treffer, Bande, Item, Tor) über Web Audio
//          sowie Ton-Status (an/aus).
const sound = {
    enabled: true,
    ctx: null,
    ensureContext: function() {
        if (!this.enabled) return null;
        try {
            if (!this.ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) {
                    this.ctx = new AudioCtx();
                }
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume();
            }
        } catch (err) {
            this.ctx = null;
        }
        return this.ctx;
    },
    playTone: function(freq, endFreq, duration, type, volume) {
        const audioCtx = this.ensureContext();
        if (!audioCtx) return;

        try {
            const now = audioCtx.currentTime;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();

            osc.type = type || 'sine';
            osc.frequency.setValueAtTime(freq, now);
            if (endFreq !== null && endFreq !== undefined) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
            }

            gain.gain.setValueAtTime(volume || 0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now);
            osc.stop(now + duration);
        } catch (err) {}
    },
    hitPaddle: function(intensity) {
        const clamped = Math.min(1.6, Math.max(0.7, intensity || 1));
        this.playTone(220 * clamped, 120, 0.08, 'triangle', 0.09);
    },
    hitWall: function() {
        this.playTone(150, 95, 0.06, 'sine', 0.06);
    },
    pickupItem: function() {
        this.playTone(520, 880, 0.14, 'sine', 0.08);
    },
    goal: function() {
        this.playTone(330, 660, 0.28, 'triangle', 0.11);
    }
};