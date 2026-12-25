export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.customBuffer = null;
    this.victoryBuffer = null;
    this.muted = false;
    this.lastCustomPlay = 0;
  }

  /** Desbloqueia o AudioContext no primeiro clique/toque (regra dos navegadores/iOS) */
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  async loadCustomFromUrl(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const arr = await res.arrayBuffer();
      this.unlock();
      if (this.ctx) {
        this.customBuffer = await this.ctx.decodeAudioData(arr);
      }
    } catch {
      // Áudio opcional: ignora silenciosamente se o arquivo não existir na pasta assets/
    }
  }

  async loadVictoryFromUrl(url) {
    if (this.victoryBuffer || !url) return;
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const arr = await res.arrayBuffer();
      this.unlock();
      if (this.ctx) {
        this.victoryBuffer = await this.ctx.decodeAudioData(arr);
      }
    } catch {
      console.warn('Não foi possível carregar o áudio de vitória.');
    }
  }

  playVictoryAudio() {
    if (this.muted || !this.ctx || !this.victoryBuffer) return false;

    const src = this.ctx.createBufferSource();
    src.buffer = this.victoryBuffer;

    const gain = this.ctx.createGain();
    gain.gain.value = 1.0;

    src.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
    return true;
  }

  async loadCustomFromFile(file) {
    try {
      this.unlock();
      const arr = await file.arrayBuffer();
      if (this.ctx) {
        this.customBuffer = await this.ctx.decodeAudioData(arr);
      }
    } catch {
      console.warn('Não foi possível decodificar o áudio enviado.');
    }
  }

  /** Toca o áudio do colega com BiquadFilterNode e pitch leve aleatório */
  playFigueVoice(cooldownMs = 1800) {
    if (this.muted || !this.ctx || !this.customBuffer) return;
    const nowMs = performance.now();
    if (nowMs - this.lastCustomPlay < cooldownMs) return;
    this.lastCustomPlay = nowMs;

    const src = this.ctx.createBufferSource();
    src.buffer = this.customBuffer;
    src.playbackRate.value = 0.92 + Math.random() * 0.22;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100 + Math.random() * 900;
    filter.Q.value = 0.8 + Math.random() * 1.2;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.7;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }

  /** Sintetizador procedural com BiquadFilterNode para variedade orgânica */
  tone({
    type = 'triangle',
    startFreq = 440,
    endFreq = 220,
    duration = 0.12,
    volume = 0.14,
    filterFreq = 1800,
    q = 1.5,
  }) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq * (0.95 + Math.random() * 0.1), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq + Math.random() * 400, now);
    filter.Q.setValueAtTime(q, now);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  play(sfx) {
    switch (sfx) {
      case 'chinelo':
        this.tone({ type: 'sawtooth', startFreq: 520, endFreq: 160, duration: 0.08, volume: 0.08 });
        break;
      case 'frase':
        this.tone({ type: 'square', startFreq: 280, endFreq: 95, duration: 0.16, volume: 0.11, filterFreq: 900 });
        break;
      case 'zap':
        this.tone({ type: 'sawtooth', startFreq: 980, endFreq: 320, duration: 0.11, volume: 0.09, q: 4 });
        break;
      case 'hit':
        this.tone({ type: 'triangle', startFreq: 220, endFreq: 80, duration: 0.06, volume: 0.09 });
        break;
      case 'playerHit':
        this.tone({ type: 'sawtooth', startFreq: 170, endFreq: 55, duration: 0.2, volume: 0.18, filterFreq: 700 });
        break;
      case 'dash':
        this.tone({ type: 'sine', startFreq: 340, endFreq: 780, duration: 0.12, volume: 0.11 });
        break;
      case 'ult':
        this.tone({ type: 'sawtooth', startFreq: 140, endFreq: 760, duration: 0.35, volume: 0.2, q: 5 });
        break;
      case 'xp':
        this.tone({ type: 'sine', startFreq: 660, endFreq: 990, duration: 0.07, volume: 0.07 });
        break;
      case 'heal':
        this.tone({ type: 'sine', startFreq: 520, endFreq: 1040, duration: 0.22, volume: 0.13 });
        break;
      case 'levelUp':
        this.tone({ type: 'triangle', startFreq: 440, endFreq: 880, duration: 0.25, volume: 0.16 });
        break;
      case 'bossWarning':
        this.tone({ type: 'sawtooth', startFreq: 240, endFreq: 140, duration: 0.45, volume: 0.2, filterFreq: 1000 });
        this.playFigueVoice(500);
        break;
      case 'bossLaser':
        this.tone({ type: 'sawtooth', startFreq: 640, endFreq: 180, duration: 0.38, volume: 0.18, q: 6 });
        break;
      case 'bossPhase':
        this.tone({ type: 'square', startFreq: 200, endFreq: 620, duration: 0.35, volume: 0.18 });
        this.playFigueVoice(500);
        break;
      case 'victory': {
        const played = this.playVictoryAudio();
        if (!played) {
          [523, 659, 784, 1046].forEach((f, i) => {
            setTimeout(() => this.tone({ type: 'triangle', startFreq: f, endFreq: f * 1.04, duration: 0.22, volume: 0.16 }), i * 110);
          });
        }
        break;
      }
      case 'gameOver':
        [330, 260, 190].forEach((f, i) => {
          setTimeout(() => this.tone({ type: 'sawtooth', startFreq: f, endFreq: f * 0.8, duration: 0.24, volume: 0.14 }), i * 140);
        });
        break;
    }
  }
}