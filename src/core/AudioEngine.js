import { GAME_CONFIG } from '../config/gameConfig.js';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.droneGain = null;
    this.droneFilter = null;
    this.windGain = null;
    this.noiseBuffer = null;
    this.reverbNode = null;
    this.reverbGain = null;
    this.distortionCurve = null;

    // Nós do motor do carro (cutscene)
    this.carEngine = null;

    this.muted = false;
    this.victoryAudio = new Audio(GAME_CONFIG.assets.victoryAudio);
    this.victoryAudio.preload = 'auto';

    // Desbloqueio automático de áudio no primeiro toque/clique (iOS Safari / Android Chrome)
    const unlock = () => {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    };
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('pointerdown', unlock, { passive: true });
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.88;
      this.masterGain.connect(this.ctx.destination);

      // Buffer de ruído reutilizável (2s) — zero alocações em tempo real
      const length = Math.floor(this.ctx.sampleRate * 2.0);
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Reverb sombrio de floresta/caverna para a voz estranha do Figue
      this._setupForestReverb();
      this.distortionCurve = this._makeDistortionCurve(26);

      this._setupAmbientDrone();
      this._unlockVictoryAudio();
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _setupForestReverb() {
    const rate = this.ctx.sampleRate;
    const dur = 1.85;
    const len = Math.floor(rate * dur);
    const impulse = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const buf = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const decay = Math.pow(1 - i / len, 2.7);
        buf[i] = (Math.random() * 2 - 1) * decay * 0.55;
      }
    }
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = impulse;

    this.reverbGain = this.ctx.createGain();
    this.reverbGain.gain.value = 0.42;

    this.reverbNode.connect(this.reverbGain);
    this.reverbGain.connect(this.masterGain);
  }

  _makeDistortionCurve(amount = 24) {
    const n = 2048;
    const curve = new Float32Array(n);
    const deg = Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  _setupAmbientDrone() {
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.08;

    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 175;

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 44;

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 45.6;

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = 32;

    osc1.connect(this.droneFilter);
    osc2.connect(this.droneFilter);
    sub.connect(this.droneFilter);
    this.droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.masterGain);

    osc1.start();
    osc2.start();
    sub.start();

    // Vento noturno filtrado na floresta
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;

    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 310;
    windFilter.Q.value = 2.4;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.038;

    windSrc.connect(windFilter).connect(this.windGain).connect(this.masterGain);
    windSrc.start();
  }

  _unlockVictoryAudio() {
    this.victoryAudio.muted = true;
    const p = this.victoryAudio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        this.victoryAudio.pause();
        this.victoryAudio.currentTime = 0;
        this.victoryAudio.muted = this.muted;
      }).catch(() => {
        this.victoryAudio.muted = this.muted;
      });
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.88, this.ctx.currentTime, 0.03);
    }
    this.victoryAudio.muted = this.muted;
    return this.muted;
  }

  setAmbientThreat(level) {
    if (!this.ctx || !this.droneGain || !this.droneFilter) return;
    const t = Math.max(0, Math.min(1, level));
    const now = this.ctx.currentTime;
    this.droneGain.gain.setTargetAtTime(0.065 + t * 0.14, now, 0.25);
    this.droneFilter.frequency.setTargetAtTime(155 + t * 240, now, 0.25);
    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(0.032 + t * 0.052, now, 0.3);
    }
  }

  // =========================================================================
  // SINTETIZADOR VOCAL DO FIGUE — LÍNGUA ESTRANHA / GUTURAL (FORMANTES)
  // =========================================================================
  playMonsterStrangeSpeech({ intensity = 0.7, pan = 0, urgent = false } = {}) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const syllableCount = urgent ? 6 + Math.floor(Math.random() * 3) : 4 + Math.floor(Math.random() * 4);
    const baseStep = urgent ? 0.15 : 0.23;

    // Tabela de fonemas/formantes bizarros (vogais invertidas, guturais e sibilantes)
    const phonemes = [
      { f1: 230, f2: 640,  pitch: 56, breath: 0.22 }, // "gho" gutural grave
      { f1: 480, f2: 1420, pitch: 78, breath: 0.18 }, // "kha" mandíbula aberta
      { f1: 310, f2: 2280, pitch: 72, breath: 0.42 }, // "zri" sibilante alienígena
      { f1: 690, f2: 1080, pitch: 64, breath: 0.26 }, // "vor" canto sombrio
      { f1: 195, f2: 430,  pitch: 46, breath: 0.15 }, // "mur" sub-grave
      { f1: 390, f2: 1860, pitch: 88, breath: 0.35 }, // "shul" sussurro rasgado
    ];

    // Fonte glotal: sawtooth + sub-oitava + tremor nas cordas vocais
    const voiceOsc = this.ctx.createOscillator();
    voiceOsc.type = 'sawtooth';

    const subOsc = this.ctx.createOscillator();
    subOsc.type = 'triangle';

    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.55;

    // LFO de tremor gutural (18-32Hz)
    const tremoloLfo = this.ctx.createOscillator();
    tremoloLfo.type = 'sine';
    tremoloLfo.frequency.value = urgent ? 29 : 19;
    const tremoloDepth = this.ctx.createGain();
    tremoloDepth.gain.value = urgent ? 9.5 : 5.2;
    tremoloLfo.connect(tremoloDepth);
    tremoloDepth.connect(voiceOsc.frequency);

    // Sopro/chiado rasgado misturado aos formantes
    const breathSrc = this.ctx.createBufferSource();
    breathSrc.buffer = this.noiseBuffer;
    breathSrc.loop = true;
    const breathGain = this.ctx.createGain();
    breathGain.gain.value = 0.2;

    // Banco paralelo de 2 filtros formantes de alta ressonância (trato vocal)
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 9.5;

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.value = 8.0;

    // Distorção suave para textura orgânica monstruosa
    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.distortionCurve;

    // Envelope silábico
    const envGain = this.ctx.createGain();
    envGain.gain.setValueAtTime(0.0001, now);

    // Volume final e panorâmica estéreo 3D (esquerda/direita conforme posição do Figue)
    const outGain = this.ctx.createGain();
    outGain.gain.value = Math.min(0.62, 0.14 + intensity * 0.42);

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(Math.max(-0.92, Math.min(0.92, pan)), now);
    }

    // Conexões
    voiceOsc.connect(f1);
    voiceOsc.connect(f2);
    subOsc.connect(subGain);
    subGain.connect(f1);
    breathSrc.connect(breathGain);
    breathGain.connect(f2);

    f1.connect(shaper);
    f2.connect(shaper);
    shaper.connect(envGain);
    envGain.connect(outGain);

    if (panner) {
      outGain.connect(panner);
      panner.connect(this.masterGain);
      if (this.reverbNode) panner.connect(this.reverbNode);
    } else {
      outGain.connect(this.masterGain);
      if (this.reverbNode) outGain.connect(this.reverbNode);
    }

    // Agenda a sequência de sílabas da língua estranha
    let cursor = now;
    for (let i = 0; i < syllableCount; i++) {
      const p = phonemes[Math.floor(Math.random() * phonemes.length)];
      const sylDur = baseStep * (0.72 + Math.random() * 0.7);
      const pitchJitter = (Math.random() - 0.5) * 14 + (urgent ? 12 : 0);
      const targetPitch = Math.max(38, p.pitch + pitchJitter);

      if (i === 0) {
        voiceOsc.frequency.setValueAtTime(targetPitch, cursor);
        subOsc.frequency.setValueAtTime(targetPitch * 0.5, cursor);
        f1.frequency.setValueAtTime(p.f1, cursor);
        f2.frequency.setValueAtTime(p.f2, cursor);
      } else {
        voiceOsc.frequency.exponentialRampToValueAtTime(targetPitch, cursor + sylDur * 0.45);
        subOsc.frequency.exponentialRampToValueAtTime(targetPitch * 0.5, cursor + sylDur * 0.45);
        f1.frequency.exponentialRampToValueAtTime(p.f1 * (0.9 + Math.random() * 0.2), cursor + sylDur * 0.5);
        f2.frequency.exponentialRampToValueAtTime(p.f2 * (0.9 + Math.random() * 0.2), cursor + sylDur * 0.5);
      }

      breathGain.gain.setTargetAtTime(p.breath, cursor, 0.03);

      // Envelope com ataque brusco (consoante) e queda inquieta (fala arrastada)
      const peak = 0.65 + Math.random() * 0.35;
      envGain.gain.setValueAtTime(0.02, cursor);
      envGain.gain.linearRampToValueAtTime(peak, cursor + Math.min(0.045, sylDur * 0.25));
      envGain.gain.exponentialRampToValueAtTime(0.08, cursor + sylDur * 0.88);

      // Pequena pausa ocasional entre "palavras"
      const gap = i > 0 && Math.random() < 0.32 ? 0.09 + Math.random() * 0.1 : 0.02;
      cursor += sylDur + gap;
    }

    envGain.gain.setTargetAtTime(0.0001, cursor, 0.06);
    const stopTime = cursor + 0.25;

    voiceOsc.start(now);
    subOsc.start(now);
    tremoloLfo.start(now);
    breathSrc.start(now, Math.random() * 0.5);

    voiceOsc.stop(stopTime);
    subOsc.stop(stopTime);
    tremoloLfo.stop(stopTime);
    breathSrc.stop(stopTime);
  }

  // --- Motor do carro (cutscene) ---
  startCarEngine() {
    this.init();
    if (!this.ctx || this.carEngine) return;
    const now = this.ctx.currentTime;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.15, now + 0.5);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 58;

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 116;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);

    this.carEngine = { osc1, osc2, filter, gain };
  }

  updateCarEngine(rpmFactor = 1.0) {
    if (!this.ctx || !this.carEngine) return;
    const now = this.ctx.currentTime;
    const base = 52 + rpmFactor * 36;
    this.carEngine.osc1.frequency.setTargetAtTime(base, now, 0.08);
    this.carEngine.osc2.frequency.setTargetAtTime(base * 2.01, now, 0.08);
    this.carEngine.filter.frequency.setTargetAtTime(180 + rpmFactor * 165, now, 0.08);
  }

  stopCarEngine() {
    if (!this.carEngine || !this.ctx) return;
    const now = this.ctx.currentTime;
    const { osc1, osc2, gain } = this.carEngine;
    this.carEngine = null;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.08);
      osc1.stop(now + 0.35);
      osc2.stop(now + 0.35);
    } catch {
      // Já encerrado
    }
  }

  _playNoise(duration, filterFreq, volume, filterType = 'bandpass', q = 1.0, delay = 0) {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = duration > 1.8;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = q;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, volume), now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    src.connect(filter).connect(g).connect(this.masterGain);
    src.start(now, Math.random() * 0.5, duration);
  }

  _playTone(type, fStart, fEnd, duration, volume, delay = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, fStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), now + duration);

    g.gain.setValueAtTime(Math.max(0.0001, volume), now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playTypeTick() {
    this._playNoise(0.018, 2800 + Math.random() * 800, 0.035, 'bandpass', 2.2);
  }

  playRadioStatic() {
    this._playNoise(0.42, 1850, 0.14, 'bandpass', 1.8);
    this._playTone('sine', 1120, 640, 0.22, 0.05, 0.05);
  }

  playEarRinging() {
    this._playTone('sine', 3450, 3280, 2.2, 0.055);
  }

  playBrakeScreech() {
    this._playTone('sawtooth', 1420, 820, 0.95, 0.15);
    this._playNoise(0.95, 2250, 0.2, 'bandpass', 4.5);
  }

  playCarCrashAndGlass() {
    // Impacto metálico pesado
    this._playNoise(1.05, 250, 0.7, 'lowpass', 0.8);
    this._playTone('sawtooth', 140, 26, 0.82, 0.58);
    // Estilhaços de para-brisa
    for (let i = 0; i < 7; i++) {
      const d = 0.02 + i * 0.06;
      this._playNoise(0.2, 3600 + i * 650, 0.3 - i * 0.03, 'highpass', 1.2, d);
      this._playTone('triangle', 2600 + Math.random() * 1800, 900, 0.09, 0.12, d);
    }
  }

  playFigueRoar(intensity = 0.8) {
    const v = 0.24 + intensity * 0.25;
    this._playTone('sawtooth', 190, 52, 0.95, v);
    this._playTone('square', 135, 38, 0.85, v * 0.6, 0.05);
    this._playNoise(0.9, 680, v * 0.8, 'bandpass', 1.4);
  }

  playFootstep(sprinting = false) {
    this._playNoise(
      0.075,
      sprinting ? 640 + Math.random() * 160 : 400 + Math.random() * 110,
      sprinting ? 0.11 : 0.055,
      'lowpass'
    );
  }

  playHeartbeat(intensity = 0.5) {
    const v = 0.08 + intensity * 0.3;
    this._playTone('sine', 76, 34, 0.14, v, 0);
    this._playTone('sine', 62, 28, 0.17, v * 0.78, 0.15);
  }

  playPaperPickup() {
    this._playNoise(0.26, 2600, 0.24, 'bandpass', 1.5);
    this._playTone('triangle', 210, 128, 0.5, 0.16);
    this._playTone('sine', 96, 48, 0.65, 0.18, 0.08);
  }

  playFlashlightClick() {
    this._playNoise(0.03, 3200, 0.18, 'highpass');
    this._playTone('square', 920, 340, 0.028, 0.075);
  }

  playStunFlash() {
    // Descarga elétrica de capacitor + estouro luminoso da lanterna tática
    this._playTone('sine', 420, 2650, 0.16, 0.22);
    this._playNoise(0.32, 3400, 0.42, 'highpass', 0.9, 0.03);
    this._playTone('triangle', 1480, 220, 0.34, 0.24, 0.04);
    this._playTone('sine', 240, 58, 0.28, 0.2, 0.04);
  }

  playMonsterStunnedScream(pan = 0) {
    // Grito agoniado do Figue cegado pelo clarão (formantes + tremor intenso)
    this.playMonsterStrangeSpeech({ intensity: 0.95, pan, urgent: true });
    this._playTone('sawtooth', 480, 130, 0.95, 0.34, 0.04);
    this._playTone('square', 720, 195, 0.78, 0.22, 0.08);
    this._playNoise(0.85, 1450, 0.26, 'bandpass', 1.8, 0.05);
  }

  playRitualFlames() {
    this._playNoise(2.2, 340, 0.32, 'lowpass', 0.9);
    this._playNoise(1.6, 1200, 0.16, 'bandpass', 1.2, 0.15);
    const notes = [110, 146.8, 220, 293.6, 440];
    notes.forEach((freq, idx) => {
      this._playTone('sawtooth', freq, freq * 1.18, 1.1, 0.09, idx * 0.17);
    });
  }

  playRitualShot() {
    this._playNoise(0.32, 920, 0.55, 'lowpass');
    this._playTone('sawtooth', 240, 36, 0.26, 0.45);
    this._playTone('triangle', 920, 280, 0.18, 0.18);
  }

  playFigueHit() {
    this._playTone('sawtooth', 360, 78, 0.42, 0.32);
    this._playNoise(0.25, 1300, 0.24, 'bandpass');
  }

  playJumpscare() {
    this._playNoise(0.95, 1500, 0.72, 'highpass');
    this._playTone('sawtooth', 620, 110, 0.95, 0.54);
    this._playTone('square', 960, 180, 0.8, 0.42);
    this._playTone('sawtooth', 140, 42, 0.9, 0.48, 0.04);
  }

  playVictoryMusic() {
    try {
      this.victoryAudio.currentTime = 0;
      this.victoryAudio.muted = this.muted;
      this.victoryAudio.play().catch(() => {});
    } catch {
      // Ignora bloqueio de autoplay
    }
  }

  stopVictoryMusic() {
    try {
      this.victoryAudio.pause();
      this.victoryAudio.currentTime = 0;
    } catch {
      // Ignora
    }
  }
}
