export class AudioManager {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _playTone(freq, endFreq, duration, type = 'sawtooth', gainPeak = 0.12) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _playNoise(duration, filterFreq = 1200, gainPeak = 0.18) {
    if (!this.enabled || !this.ctx) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;

    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
  }

  playShot() {
    this._playNoise(0.11, 2200, 0.22);
    this._playTone(180, 52, 0.09, 'sawtooth', 0.14);
  }

  playHit() {
    this._playTone(680, 320, 0.06, 'triangle', 0.09);
  }

  playEnemyDeath() {
    this._playTone(220, 65, 0.22, 'sawtooth', 0.12);
    this._playNoise(0.16, 700, 0.12);
  }

  playReload() {
    this._playTone(420, 640, 0.08, 'square', 0.06);
  }

  playPlayerDamage() {
    this._playTone(140, 48, 0.18, 'sawtooth', 0.16);
  }

  playWaveClear() {
    this._playTone(330, 440, 0.14, 'triangle', 0.1);
    setTimeout(() => this._playTone(440, 660, 0.22, 'triangle', 0.1), 120);
  }

  playUpgrade() {
    this._playTone(480, 720, 0.12, 'sine', 0.1);
    setTimeout(() => this._playTone(720, 960, 0.18, 'sine', 0.1), 90);
  }

  playGameOver() {
    this._playTone(220, 110, 0.35, 'sawtooth', 0.14);
    setTimeout(() => this._playTone(140, 55, 0.45, 'sawtooth', 0.14), 220);
  }

  playEnemyAttack() {
    this._playTone(110, 55, 0.16, 'square', 0.08);
  }

  startAmbience() {
    if (!this.enabled || !this.ctx || this._ambienceNode) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 46;
    filter.type = 'lowpass';
    filter.frequency.value = 120;
    gain.gain.value = 0.035;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    this._ambienceNode = osc;
  }
}
