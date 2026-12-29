import * as THREE from 'three';
import './ui/styles.css';

import { GAME_CONFIG } from './config/gameConfig.js';
import { Engine } from './core/Engine.js';
import { InputManager } from './core/InputManager.js';
import { TouchControls } from './core/TouchControls.js';
import { AudioEngine } from './core/AudioEngine.js';
import { ProceduralTextures } from './world/Textures.js';
import { ForestMap } from './world/ForestMap.js';
import { RitualAltar } from './world/RitualAltar.js';
import { Player } from './entities/Player.js';
import { FigueMonster } from './entities/FigueMonster.js';
import { IntroCutscene } from './scenes/IntroCutscene.js';
import { UIManager } from './ui/UIManager.js';

const STATE = {
  MENU: 'MENU',
  PROLOGUE: 'PROLOGUE',
  CUTSCENE: 'CUTSCENE',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  JUMPSCARE: 'JUMPSCARE',
  VICTORY: 'VICTORY',
  GAMEOVER: 'GAMEOVER',
};

class GameApp {
  constructor() {
    this.state = STATE.MENU;
    this.time = 0;
    this.lastFrameTs = performance.now();

    // Progresso da partida
    this.papersCollected = 0;
    this.ritualDone = false;
    this.runElapsed = 0;
    this.shotsFired = 0;
    this.heartbeatTimer = 0;
    this.whisperTimer = 11;
    this.jumpscareTimer = 0;
    this.victoryTriggered = false;

    // Inicializa núcleo gráfico, texturas, mundo, entidades e áudio
    const container = document.getElementById('app');
    this.engine = new Engine(container);
    this.textures = new ProceduralTextures();
    this.audio = new AudioEngine();

    this.forestMap = new ForestMap(this.engine.scene, this.textures);
    this.ritualAltar = new RitualAltar(this.engine.scene, this.textures);
    this.player = new Player(this.engine.camera, this.engine.lights.lanterna, this.textures);
    this.figue = new FigueMonster(this.engine.scene, this.textures, this.engine.lights.auraFigue);

    this.ui = new UIManager({
      onStartStory: () => this.startPrologue(),
      onStartForest: () => this.startGameplay(),
      onPrologueComplete: () => this.startCutscene(),
      onSkipCutscene: () => this.startGameplay(),
      onPause: () => this.pauseGameplay(),
      onResume: () => this.resumeGameplay(),
      onReturnToMenu: () => this.returnToMenu(),
      onToggleMute: () => this.audio.toggleMute(),
    });

    this.cutscene = new IntroCutscene(
      this.engine.scene,
      this.engine.camera,
      this.engine.lights.farolCutscene,
      this.engine.lights.lanterna,
      this.figue,
      this.audio,
      this.ui
    );

    this.input = new InputManager(this.engine.renderer.domElement, {
      onInteract: () => this._handleInteract(),
      onFlashlight: () => this._handleFlashlightToggle(),
      onStun: () => this._handleStun(),
      onShoot: () => this._handleShoot(),
      onSkip: () => this._handleSkip(),
      onEscape: () => this._handleEscape(),
      onPointerLockChange: (locked) => this._handlePointerLockChange(locked),
      onTouchModeDetected: (isTouch) => {
        this.ui.setTouchMode(isTouch);
        this.ui.setLockHint(false);
        this.touchControls?.setVisible(this.state === STATE.PLAYING && isTouch);
      },
      onCanvasClickUnlocked: (e) => {
        if (this.state === STATE.PLAYING && !this.input.isTouchDevice && e.target === this.engine.renderer.domElement) {
          this.input.requestPointerLock();
        }
      },
    });

    this.touchControls = new TouchControls(this.input, {
      onInteract: () => this._handleInteract(),
      onFlashlight: () => this._handleFlashlightToggle(),
      onStun: () => this._handleStun(),
      onShoot: () => this._handleShoot(),
    });
    this.ui.setTouchMode(this.input.isTouchDevice);

    // Pré-compila todos os shaders antes de iniciar o loop (zero travamento em jogo)
    this.engine.precompile();
    this.returnToMenu();

    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  returnToMenu() {
    this.state = STATE.MENU;
    this.cutscene.stop();
    this.audio.stopVictoryMusic();
    this.input.exitPointerLock();
    this.touchControls.setVisible(false);
    this.figue.hide();
    this.forestMap.reset();
    this.ritualAltar.reset();
    this.player.reset();
    this.engine.lights.lanterna.intensity = 0;
    this.ui.showMenu();
  }

  startPrologue() {
    this.audio.init();
    this.audio.stopVictoryMusic();
    this.state = STATE.PROLOGUE;
    this.ui.showPrologue();
  }

  startCutscene() {
    this.audio.init();
    this.audio.stopVictoryMusic();
    this.state = STATE.CUTSCENE;
    this.ui.hideAllScreens();
    this.player.setHandheldVisible(false);
    this.engine.lights.lanterna.intensity = 0;
    this.cutscene.start();
  }

  startGameplay() {
    this.audio.init();
    this.audio.stopVictoryMusic();
    this.cutscene.stop();

    this.state = STATE.PLAYING;
    this.papersCollected = 0;
    this.ritualDone = false;
    this.runElapsed = 0;
    this.shotsFired = 0;
    this.heartbeatTimer = 0.5;
    this.whisperTimer = 9;
    this.victoryTriggered = false;

    this.forestMap.reset();
    this.ritualAltar.reset();
    this.player.reset();
    this.figue.resetForGameplay(this.player.position);
    this.engine.lights.farolCutscene.intensity = 0;

    this.ui.showGameplayHUD();
    this.touchControls.setVisible(this.input.isTouchDevice);
    if (!this.input.isTouchDevice) {
      this.input.requestPointerLock();
    } else {
      this.ui.setLockHint(false);
    }
  }

  resumeGameplay() {
    if (this.state !== STATE.PAUSED) return;
    this.state = STATE.PLAYING;
    this.ui.showPause(false);
    this.touchControls.setVisible(this.input.isTouchDevice);
    if (!this.input.isTouchDevice) {
      this.input.requestPointerLock();
    }
  }

  pauseGameplay() {
    if (this.state !== STATE.PLAYING) return;
    this.state = STATE.PAUSED;
    this.input.exitPointerLock();
    this.touchControls.setVisible(false);
    this.ui.setLockHint(false);
    this.ui.showPause(true);
  }

  _handlePointerLockChange(locked) {
    if (this.state === STATE.PLAYING && !this.input.isTouchDevice) {
      this.ui.setLockHint(!locked);
    } else {
      this.ui.setLockHint(false);
    }
  }

  _handleEscape() {
    if (this.state === STATE.PLAYING) {
      this.pauseGameplay();
    } else if (this.state === STATE.PAUSED) {
      this.resumeGameplay();
    }
  }

  _handleSkip() {
    if (this.state === STATE.PROLOGUE) {
      this.ui.advancePrologue();
    } else if (this.state === STATE.CUTSCENE) {
      this.startGameplay();
    }
  }

  _handleFlashlightToggle() {
    if (this.state !== STATE.PLAYING) return;
    this.player.toggleFlashlight(this.audio);
  }

  _handleStun() {
    if (this.state !== STATE.PLAYING) return;
    const res = this.player.tryTriggerStun(this.figue, this.engine, this.audio);
    if (!res.triggered) return;
    if (res.hit) {
      this.ui.showWhisper('⚡ Clarão acertou! Figue atordoado por 5s — CORRA!');
    } else {
      this.ui.showWhisper('⚡ Clarão disparado! (Figue fora de alcance)');
    }
  }

  _handleInteract() {
    if (this.state !== STATE.PLAYING) return;

    // 1. Tenta coletar papel próximo
    const paper = this.forestMap.getNearestPaper(this.player.position);
    if (paper) {
      this.forestMap.collectPaper(paper.index);
      this.papersCollected++;
      this.audio.playPaperPickup();
      this.ui.showPaperPopup(paper.index, paper.landmarkName, paper.phrase);

      if (this.papersCollected >= GAME_CONFIG.world.totalPapers) {
        this.audio.playFigueRoar(0.95);
        this.ui.showWhisper('Todos os 7 papéis! Corra para o feixe vermelho no Altar Central!');
      }
      return;
    }

    // 2. Tenta queimar os 7 papéis no Altar Central
    if (
      !this.ritualDone &&
      this.papersCollected >= GAME_CONFIG.world.totalPapers &&
      this.ritualAltar.isPlayerInRange(this.player.position)
    ) {
      this.ritualDone = true;
      this.ritualAltar.triggerRitualIgnition();
      this.audio.playRitualFlames();
      this.figue.repelFromRitual(this.ritualAltar.position);
      this.player.equipRitualWeapon();
      this.engine.triggerDamageFlash(0.45);
      this.ui.showWhisper('Os papéis queimam! O Figue foi repelido — elimine-o com a Arma do Ritual!');
    }
  }

  _handleShoot() {
    if (this.state !== STATE.PLAYING || !this.player.hasWeapon) return;
    const result = this.player.tryShoot(this.figue, this.engine, this.audio);
    if (!result.fired) return;
    this.shotsFired++;

    if (result.hit) {
      this.engine.triggerDamageFlash(0.22);
    }

    if (result.killed && !this.victoryTriggered) {
      this.victoryTriggered = true;
      this.audio.playVictoryMusic();
      this.ui.showWhisper('O Figue caiu! A maldição foi quebrada!');
    }
  }

  _triggerJumpscare() {
    this.state = STATE.JUMPSCARE;
    this.jumpscareTimer = 1.15;
    this.input.exitPointerLock();
    this.touchControls.setVisible(false);
    this.audio.playJumpscare();
    this.ui.showJumpscare(true);
    this.engine.triggerDamageFlash(0.9);
  }

  _getCurrentAggression() {
    const idx = Math.min(this.papersCollected, GAME_CONFIG.aggressionCurve.length - 1);
    return GAME_CONFIG.aggressionCurve[idx];
  }

  _updateMenuCamera(time) {
    const car = GAME_CONFIG.world.crashedCarPos;
    const angle = time * 0.16 + 0.6;
    const radius = 10.5;
    this.engine.camera.position.set(
      car.x + Math.cos(angle) * radius,
      3.1 + Math.sin(time * 0.35) * 0.45,
      car.z + Math.sin(angle) * radius
    );
    this.engine.camera.lookAt(car.x - 1.2, 1.1, car.z - 0.8);

    // Farol quebrado do carro iluminando a estrada e os pinheiros no menu (unidades físicas r170)
    const hl = this.engine.lights.farolCutscene;
    const flick = Math.sin(time * 19.0) * Math.sin(time * 7.3) > -0.45 ? 1 : 0.18;
    hl.position.set(car.x - 0.8, 0.95, car.z - 1.8);
    hl.target.position.set(car.x - 7, 0.4, car.z - 18);
    hl.intensity = 105 * flick;
  }

  _updateGameplay(dt) {
    this.runElapsed += dt;
    const aggression = this._getCurrentAggression();
    const distToFigue = this.figue.getDistanceTo(this.player.position);

    // Atualiza jogador e monstro
    this.player.update(dt, this.time, this.input, this.forestMap, this.audio, distToFigue);
    const { caughtPlayer, deathFinished } = this.figue.update(
      dt,
      this.time,
      this.player.position,
      this.player.yaw,
      aggression,
      this.audio
    );

    if (caughtPlayer) {
      this._triggerJumpscare();
      return;
    }

    if (deathFinished) {
      this.state = STATE.VICTORY;
      this.input.exitPointerLock();
      this.touchControls.setVisible(false);
      this.ui.showEndScreen({
        victory: true,
        papersCollected: this.papersCollected,
        elapsedSeconds: this.runElapsed,
        shotsFired: this.shotsFired,
      });
      return;
    }

    // Cálculo dinâmico de perigo, neblina avermelhada, VHS e batimento cardíaco
    const proximity = 1 - THREE.MathUtils.clamp((distToFigue - 2.2) / 28, 0, 1);
    const danger = this.figue.dying
      ? 0.08
      : THREE.MathUtils.clamp(Math.max(aggression.vhsBase, proximity * 0.95), 0, 1);

    this.engine.setAtmosphere(
      aggression.fogDensity + proximity * 0.012,
      THREE.MathUtils.clamp(aggression.fogRedMix + proximity * 0.35, 0, 1),
      dt
    );
    this.engine.updatePostFX({
      time: this.time,
      danger,
      staticLevel: aggression.vhsBase + proximity * 0.55,
      fade: 0,
      dt,
    });

    this.audio.setAmbientThreat(danger);

    // Batimento cardíaco acelera conforme o Figue se aproxima ou papéis aumentam
    const heartIntensity = Math.max(aggression.heartBase, proximity);
    this.heartbeatTimer -= dt;
    if (this.heartbeatTimer <= 0 && !this.figue.dying) {
      if (heartIntensity > 0.14) {
        this.audio.playHeartbeat(heartIntensity);
      }
      this.heartbeatTimer = THREE.MathUtils.lerp(1.35, 0.42, heartIntensity);
    }

    // Sussurros ocasionais na neblina
    this.whisperTimer -= dt;
    if (this.whisperTimer <= 0 && !this.figue.dying) {
      if (this.papersCollected > 0 || distToFigue < 26) {
        const w = GAME_CONFIG.whispers[Math.floor(Math.random() * GAME_CONFIG.whispers.length)];
        this.ui.showWhisper(w);
      }
      this.whisperTimer = Math.max(7, 16 - this.papersCollected * 1.1) + Math.random() * 5;
    }

    // Prompt contextual de interação ([E] no PC / toque em PEGAR no celular)
    let interactText = '';
    const nearPaper = this.forestMap.getNearestPaper(this.player.position);
    if (nearPaper) {
      interactText = this.input.isTouchDevice
        ? `Toque em ✋ PEGAR — Papel #${nearPaper.index + 1} (${nearPaper.landmarkName})`
        : `[E] Pegar papel #${nearPaper.index + 1} — ${nearPaper.landmarkName}`;
    } else if (
      !this.ritualDone &&
      this.ritualAltar.isPlayerInRange(this.player.position)
    ) {
      interactText =
        this.papersCollected >= GAME_CONFIG.world.totalPapers
          ? this.input.isTouchDevice
            ? 'Toque em ✋ PEGAR para QUEIMAR os 7 papéis no Altar!'
            : '[E] QUEIMAR OS 7 PAPÉIS E CONJURAR A ARMA DO RITUAL'
          : `Altar Central — Faltam ${GAME_CONFIG.world.totalPapers - this.papersCollected} papéis`;
    }

    this.forestMap.update(dt, this.time, danger);
    this.ritualAltar.update(dt, this.time, this.papersCollected, this.ritualDone, this.engine.lights.luzAltar);
    this.ui.updateTimers(dt);
    this.ui.updateHUD({
      papersCollected: this.papersCollected,
      ritualDone: this.ritualDone,
      aggression,
      stamina: this.player.stamina,
      exhausted: this.player.exhausted,
      flashlightOn: this.player.flashlightOn,
      hasWeapon: this.player.hasWeapon,
      bossHp: this.figue.hp,
      bossMaxHp: this.figue.maxHp,
      interactText,
      stunCooldown: this.player.stunCooldown,
      stunCooldownMax: this.player.stunCooldownMax,
      figueStunRemaining: this.figue.flashStunTimer,
    });
  }

  _loop(now) {
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTs) / 1000));
    this.lastFrameTs = now;
    this.time += dt;

    if (this.state === STATE.MENU || this.state === STATE.PROLOGUE) {
      if (this.state === STATE.PROLOGUE) {
        this.ui.updatePrologue(dt, this.audio);
      }
      this._updateMenuCamera(this.time);
      this.forestMap.update(dt, this.time, 0.12);
      this.ritualAltar.update(dt, this.time, 0, false, this.engine.lights.luzAltar);
      this.engine.setAtmosphere(0.02, 0.08, dt);
      this.engine.updatePostFX({ time: this.time, danger: 0.12, staticLevel: 0.06, fade: 0, dt });
    } else if (this.state === STATE.CUTSCENE) {
      const done = this.cutscene.update(dt, this.time, this.engine);
      this.forestMap.update(dt, this.time, this.cutscene.danger);
      this.ritualAltar.update(dt, this.time, 0, false, this.engine.lights.luzAltar);
      this.engine.setAtmosphere(0.022, this.cutscene.danger * 0.42, dt);
      this.engine.updatePostFX({
        time: this.time,
        danger: this.cutscene.danger,
        staticLevel: 0.12 + this.cutscene.danger * 0.35,
        fade: this.cutscene.fade,
        dt,
      });
      if (done) {
        this.startGameplay();
      }
    } else if (this.state === STATE.PLAYING) {
      this._updateGameplay(dt);
    } else if (this.state === STATE.PAUSED) {
      this.engine.updatePostFX({ time: this.time, danger: 0.2, staticLevel: 0.14, fade: 0, dt });
    } else if (this.state === STATE.JUMPSCARE) {
      this.jumpscareTimer -= dt;
      this.engine.updatePostFX({ time: this.time, danger: 1.0, staticLevel: 0.85, fade: 0, dt });
      if (this.jumpscareTimer <= 0) {
        this.state = STATE.GAMEOVER;
        this.ui.showEndScreen({
          victory: false,
          papersCollected: this.papersCollected,
          elapsedSeconds: this.runElapsed,
          shotsFired: this.shotsFired,
        });
      }
    } else if (this.state === STATE.VICTORY || this.state === STATE.GAMEOVER) {
      this.forestMap.update(dt, this.time, 0.1);
      this.ritualAltar.update(dt, this.time, this.papersCollected, this.ritualDone, this.engine.lights.luzAltar);
      this.engine.updatePostFX({ time: this.time, danger: 0.1, staticLevel: 0.08, fade: 0, dt });
    }

    this.engine.render();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new GameApp();
});
