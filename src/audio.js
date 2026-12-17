export class AudioEngine {
  constructor(initialMuted = false) {
    this.ctx = null;
    this.master = null;
    this.ambientGain = null;
    this.muted = initialMuted;
    this.coinCombo = 0;
    this.lastCoinTime = 0;
    this.ambientTimer = null;
    this.ambientStep = 0;
    this.ambientTheme = 0;
    this.ambientRunning = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.22;
      this.ambientGain.connect(this.master);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.02);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setAmbientTheme(themeIndex) {
    this.ambientTheme = themeIndex;
  }

  startAmbient() {
    if (this.ambientRunning) return;
    this.ambientRunning = true;
    // Gentle generative pentatonic forest harp/chime pulse
    const scales = [
      [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5], // Level 1: C major pentatonic (bright sunlit)
      [440.0, 523.25, 587.33, 659.25, 783.99, 880.0],  // Level 2: A minor pentatonic (canopy twilight)
      [392.0, 466.16, 523.25, 587.33, 698.46, 783.99], // Level 3: G minor pentatonic (ancient shrine)
    ];

    const scheduleNote = () => {
      if (!this.ambientRunning) return;
      if (this.ctx && this.ctx.state === 'running' && !this.muted) {
        const scale = scales[this.ambientTheme % scales.length];
        const pattern = [0, 2, 4, 3, 1, 5, 2, 4];
        const idx = pattern[this.ambientStep % pattern.length];
        const freq = scale[idx] * (this.ambientStep % 8 === 0 ? 0.5 : 1);
        this._playAmbientNote(freq, this.ambientStep % 8 === 0 ? 1.4 : 0.85);
        this.ambientStep += 1;
      }
      this.ambientTimer = window.setTimeout(scheduleNote, 680 + Math.random() * 260);
    };

    this.ambientTimer = window.setTimeout(scheduleNote, 400);
  }

  stopAmbient() {
    this.ambientRunning = false;
    if (this.ambientTimer) {
      clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
  }

  _playAmbientNote(freq, duration) {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  _tone(type, startFreq, endFreq, duration, volume = 0.25, delay = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  playJump() {
    this.unlock();
    this._tone('triangle', 260, 560, 0.14, 0.24);
    this._tone('sine', 390, 720, 0.11, 0.12, 0.02);
  }

  playLand() {
    this.unlock();
    this._tone('sine', 130, 62, 0.08, 0.16);
  }

  playCoin() {
    this.unlock();
    const now = performance.now();
    if (now - this.lastCoinTime < 900) {
      this.coinCombo = Math.min(this.coinCombo + 1, 7);
    } else {
      this.coinCombo = 0;
    }
    this.lastCoinTime = now;
    const semitoneMult = Math.pow(2, this.coinCombo / 12);
    const base = 660 * semitoneMult;
    this._tone('sine', base, base * 1.02, 0.13, 0.22, 0);
    this._tone('triangle', base * 1.5, base * 1.52, 0.18, 0.18, 0.055);
  }

  playGem() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this._tone('triangle', n, n * 1.01, 0.28, 0.22, i * 0.065);
      this._tone('sine', n * 2, n * 2, 0.22, 0.1, i * 0.065 + 0.02);
    });
  }

  playStomp() {
    this.unlock();
    this._tone('square', 220, 95, 0.11, 0.18, 0);
    this._tone('triangle', 320, 640, 0.14, 0.22, 0.04);
  }

  playHurt() {
    this.unlock();
    this._tone('sawtooth', 240, 85, 0.24, 0.22, 0);
    this._tone('triangle', 170, 65, 0.26, 0.2, 0.04);
  }

  playCheckpoint() {
    this.unlock();
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      this._tone('sine', n, n, 0.26, 0.2, i * 0.07);
    });
  }

  playSecretReveal() {
    this.unlock();
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, i) => {
      this._tone('sine', n, n * 1.01, 0.22, 0.14, i * 0.05);
    });
  }

  playPortal() {
    this.unlock();
    const notes = [392, 523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this._tone('triangle', n, n * 1.02, 0.36, 0.22, i * 0.07);
      this._tone('sine', n * 1.5, n * 1.5, 0.3, 0.12, i * 0.07 + 0.03);
    });
  }

  playAttack(attackType) {
    this.unlock();
    if (attackType === 'sword') {
      this._tone('triangle', 740, 260, 0.11, 0.2);
      this._tone('sine', 1120, 440, 0.09, 0.12, 0.015);
    } else if (attackType === 'spell') {
      this._tone('sine', 520, 980, 0.16, 0.2);
      this._tone('triangle', 780, 1320, 0.14, 0.14, 0.03);
    } else if (attackType === 'club') {
      this._tone('sawtooth', 165, 62, 0.16, 0.22);
      this._tone('triangle', 220, 82, 0.14, 0.18, 0.02);
    }
  }
}
