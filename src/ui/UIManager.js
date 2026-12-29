import { GAME_CONFIG } from '../config/gameConfig.js';

export class UIManager {
  constructor(handlers = {}) {
    this.handlers = handlers;

    this.el = {
      menuScreen: document.getElementById('menuScreen'),
      controlsModal: document.getElementById('controlsModal'),
      prologueScreen: document.getElementById('prologueScreen'),
      prologueTag: document.getElementById('prologueTag'),
      prologueTitle: document.getElementById('prologueTitle'),
      prologueText: document.getElementById('prologueText'),
      prologueSub: document.getElementById('prologueSub'),
      prologueStep: document.getElementById('prologueStep'),
      cutsceneOverlay: document.getElementById('cutsceneOverlay'),
      cutsceneSubtitle: document.getElementById('cutsceneSubtitle'),
      crackedGlass: document.getElementById('crackedGlass'),
      jumpscare: document.getElementById('jumpscare'),
      hud: document.getElementById('hud'),
      crosshair: document.getElementById('crosshair'),
      interactPrompt: document.getElementById('interactPrompt'),
      whisperText: document.getElementById('whisperText'),
      lockHint: document.getElementById('lockHint'),
      paperPopup: document.getElementById('paperPopup'),
      paperMeta: document.getElementById('paperMeta'),
      paperPhrase: document.getElementById('paperPhrase'),
      objectiveText: document.getElementById('objectiveText'),
      papersCounter: document.getElementById('papersCounter'),
      aggressionBadge: document.getElementById('aggressionBadge'),
      bossHud: document.getElementById('bossHud'),
      bossHpFill: document.getElementById('bossHpFill'),
      bossSubtext: document.getElementById('bossSubtext'),
      staminaFill: document.getElementById('staminaFill'),
      staminaLabel: document.getElementById('staminaLabel'),
      staminaState: document.getElementById('staminaState'),
      flashlightStatus: document.getElementById('flashlightStatus'),
      stunSkillBox: document.getElementById('stunSkillBox'),
      stunStatusText: document.getElementById('stunStatusText'),
      stunCooldownFill: document.getElementById('stunCooldownFill'),
      btnMute: document.getElementById('btnMute'),
      btnPause: document.getElementById('btnPause'),
      btnFullscreen: document.getElementById('btnFullscreen'),
      btnCutsceneSkip: document.getElementById('btnCutsceneSkip'),
      rotateHint: document.getElementById('rotateHint'),
      btnMobInteract: document.getElementById('btnMobInteract'),
      btnMobStun: document.getElementById('btnMobStun'),
      btnMobStunLabel: document.getElementById('btnMobStunLabel'),
      btnMobFlashlight: document.getElementById('btnMobFlashlight'),
      btnMobShoot: document.getElementById('btnMobShoot'),
      pauseScreen: document.getElementById('pauseScreen'),
      endScreen: document.getElementById('endScreen'),
      endTag: document.getElementById('endTag'),
      endTitle: document.getElementById('endTitle'),
      endText: document.getElementById('endText'),
      endStats: document.getElementById('endStats'),
    };

    // Estado do prólogo (efeito máquina de escrever)
    this.prologueIndex = 0;
    this.prologueCharIndex = 0;
    this.prologueTypingTimer = 0;
    this.prologueCurrentText = '';
    this.prologueFinishedTyping = false;

    this.paperPopupTimer = 0;
    this.whisperTimer = 0;
    this.isTouchMode = false;
    this.rotateHintDismissed = false;

    this._bindButtons();
  }

  setTouchMode(isTouch) {
    this.isTouchMode = Boolean(isTouch);
    document.body.classList.toggle('touch-mode', this.isTouchMode);
    if (this.el.staminaLabel) {
      this.el.staminaLabel.textContent = this.isTouchMode ? 'FÔLEGO' : 'FÔLEGO [SHIFT]';
    }
    if (this.el.btnCutsceneSkip) {
      this.el.btnCutsceneSkip.textContent = this.isTouchMode ? 'PULAR ⏭' : 'PULAR [ESPAÇO] ⏭';
    }
  }

  _bindButtons() {
    document.getElementById('btnStartStory')?.addEventListener('click', () => {
      this.handlers.onStartStory?.();
    });
    document.getElementById('btnStartForest')?.addEventListener('click', () => {
      this.handlers.onStartForest?.();
    });
    document.getElementById('btnOpenControls')?.addEventListener('click', () => {
      this.el.controlsModal.classList.remove('hidden');
    });
    document.getElementById('btnCloseControls')?.addEventListener('click', () => {
      this.el.controlsModal.classList.add('hidden');
    });
    document.getElementById('btnPrologueNext')?.addEventListener('click', () => {
      this.advancePrologue();
    });
    document.getElementById('btnPrologueSkip')?.addEventListener('click', () => {
      this.handlers.onPrologueComplete?.();
    });
    document.getElementById('btnResume')?.addEventListener('click', () => {
      this.handlers.onResume?.();
    });
    document.getElementById('btnRestartPause')?.addEventListener('click', () => {
      this.handlers.onStartForest?.();
    });
    document.getElementById('btnBackMenuPause')?.addEventListener('click', () => {
      this.handlers.onReturnToMenu?.();
    });
    document.getElementById('btnPlayAgain')?.addEventListener('click', () => {
      this.handlers.onStartForest?.();
    });
    document.getElementById('btnBackMenuEnd')?.addEventListener('click', () => {
      this.handlers.onReturnToMenu?.();
    });
    this.el.btnMute?.addEventListener('click', (e) => {
      const muted = this.handlers.onToggleMute?.();
      this.el.btnMute.textContent = muted ? '🔇' : '🔊';
      e.currentTarget.blur();
    });
    this.el.btnPause?.addEventListener('click', (e) => {
      this.handlers.onPause?.();
      e.currentTarget.blur();
    });
    this.el.btnFullscreen?.addEventListener('click', (e) => {
      this._toggleFullscreen();
      e.currentTarget.blur();
    });
    this.el.btnCutsceneSkip?.addEventListener('click', () => {
      this.handlers.onSkipCutscene?.();
    });
    document.getElementById('btnDismissRotate')?.addEventListener('click', () => {
      this.rotateHintDismissed = true;
      this.el.rotateHint?.classList.add('hidden');
    });
  }

  _toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch?.(() => {});
      } else {
        document.exitFullscreen?.().catch?.(() => {});
      }
    } catch {
      // Alguns navegadores iOS não suportam Fullscreen API
    }
  }

  hideAllScreens() {
    this.el.menuScreen.classList.add('hidden');
    this.el.controlsModal.classList.add('hidden');
    this.el.prologueScreen.classList.add('hidden');
    this.el.cutsceneOverlay.classList.add('hidden');
    this.el.crackedGlass.classList.add('hidden');
    this.el.jumpscare.classList.add('hidden');
    this.el.hud.classList.add('hidden');
    this.el.crosshair.classList.add('hidden');
    this.el.interactPrompt.classList.add('hidden');
    this.el.whisperText.classList.add('hidden');
    this.el.lockHint.classList.add('hidden');
    this.el.paperPopup.classList.add('hidden');
    this.el.pauseScreen.classList.add('hidden');
    this.el.endScreen.classList.add('hidden');
  }

  showMenu() {
    this.hideAllScreens();
    this.el.menuScreen.classList.remove('hidden');
  }

  showPrologue() {
    this.hideAllScreens();
    this.el.prologueScreen.classList.remove('hidden');
    this.prologueIndex = 0;
    this._loadPrologueSlide(0);
  }

  _loadPrologueSlide(idx) {
    const slide = GAME_CONFIG.prologueSlides[idx];
    this.el.prologueTag.textContent = slide.tag;
    this.el.prologueTitle.textContent = slide.title;
    this.el.prologueStep.textContent = `${idx + 1} / ${GAME_CONFIG.prologueSlides.length}`;
    this.prologueCurrentText = slide.text;
    this.prologueCharIndex = 0;
    this.prologueTypingTimer = 0;
    this.prologueFinishedTyping = false;
    this.el.prologueText.textContent = '';
    if (this.el.prologueSub) {
      this.el.prologueSub.textContent = slide.sub || '';
      this.el.prologueSub.classList.remove('visible');
    }
  }

  updatePrologue(dt, audio) {
    if (this.prologueFinishedTyping) return;
    this.prologueTypingTimer += dt;
    const charsPerSec = 54;
    const targetChars = Math.min(
      this.prologueCurrentText.length,
      Math.floor(this.prologueTypingTimer * charsPerSec)
    );
    if (targetChars !== this.prologueCharIndex) {
      if (targetChars % 3 === 0) {
        audio?.playTypeTick();
      }
      this.prologueCharIndex = targetChars;
      this.el.prologueText.textContent = this.prologueCurrentText.slice(0, targetChars);
    }
    if (this.prologueCharIndex >= this.prologueCurrentText.length) {
      this.prologueFinishedTyping = true;
      this.el.prologueSub?.classList.add('visible');
    }
  }

  advancePrologue() {
    if (!this.prologueFinishedTyping) {
      this.prologueFinishedTyping = true;
      this.prologueCharIndex = this.prologueCurrentText.length;
      this.el.prologueText.textContent = this.prologueCurrentText;
      this.el.prologueSub?.classList.add('visible');
      return;
    }
    if (this.prologueIndex < GAME_CONFIG.prologueSlides.length - 1) {
      this.prologueIndex++;
      this._loadPrologueSlide(this.prologueIndex);
    } else {
      this.handlers.onPrologueComplete?.();
    }
  }

  showCutsceneOverlay(visible) {
    this.el.cutsceneOverlay.classList.toggle('hidden', !visible);
    if (!visible) this.setCutsceneSubtitle('');
  }

  setCutsceneSubtitle(text) {
    if (!this.el.cutsceneSubtitle) return;
    if (text) {
      this.el.cutsceneSubtitle.textContent = text;
      this.el.cutsceneSubtitle.classList.remove('hidden');
    } else {
      this.el.cutsceneSubtitle.textContent = '';
      this.el.cutsceneSubtitle.classList.add('hidden');
    }
  }

  setCrackedGlass(visible) {
    this.el.crackedGlass.classList.toggle('hidden', !visible);
  }

  showGameplayHUD() {
    this.hideAllScreens();
    this.el.hud.classList.remove('hidden');
    this.el.crosshair.classList.remove('hidden');
    this.el.bossHud.classList.add('hidden');
    this.el.crosshair.classList.remove('armed');
    if (this.el.rotateHint) {
      this.el.rotateHint.classList.toggle('hidden', !this.isTouchMode || this.rotateHintDismissed);
    }
  }

  showPause(visible) {
    this.el.pauseScreen.classList.toggle('hidden', !visible);
  }

  setLockHint(visible) {
    this.el.lockHint.classList.toggle('hidden', !visible);
  }

  showJumpscare(visible) {
    this.el.jumpscare.classList.toggle('hidden', !visible);
  }

  showEndScreen({ victory, papersCollected, elapsedSeconds, shotsFired }) {
    this.hideAllScreens();
    this.el.endScreen.classList.remove('hidden');
    const mins = Math.floor(elapsedSeconds / 60);
    const secs = Math.floor(elapsedSeconds % 60).toString().padStart(2, '0');

    if (victory) {
      this.el.endTag.textContent = 'RITUAL CONCLUÍDO';
      this.el.endTitle.textContent = 'O FIGUE FOI DERROTADO!';
      this.el.endText.textContent =
        'Thaian queimou os 7 papéis, rompeu a maldição com a Arma do Ritual e sobreviveu à floresta.';
      this.el.endStats.innerHTML =
        `⏱️ Tempo de sobrevivência: <b>${mins}:${secs}</b><br />` +
        `📜 Papéis queimados: <b>${papersCollected} / 7</b><br />` +
        `🔥 Disparos rituais: <b>${shotsFired}</b>`;
    } else {
      this.el.endTag.textContent = 'FIM DE JOGO';
      this.el.endTitle.textContent = 'THAIAN FOI PEGO';
      this.el.endText.textContent =
        'O Figue alcançou você na neblina. O áudio de 7 minutos ecoa pela floresta...';
      this.el.endStats.innerHTML =
        `⏱️ Tempo sobrevivido: <b>${mins}:${secs}</b><br />` +
        `📜 Papéis coletados: <b>${papersCollected} / 7</b>`;
    }
  }

  updateHUD({
    papersCollected,
    ritualDone,
    aggression,
    stamina,
    exhausted,
    flashlightOn,
    hasWeapon,
    bossHp,
    bossMaxHp,
    interactText,
    stunCooldown = 0,
    stunCooldownMax = 14,
    figueStunRemaining = 0,
  }) {
    this.el.papersCounter.textContent = `📜 Papéis: ${papersCollected} / 7`;
    this.el.aggressionBadge.textContent = `👁️ Figue: ${aggression.label}`;
    this.el.aggressionBadge.className = `pill ${aggression.tier}`;

    if (ritualDone) {
      this.el.objectiveText.textContent = 'Elimine o Figue com a Arma do Ritual!';
    } else if (papersCollected >= 7) {
      this.el.objectiveText.textContent = this.isTouchMode
        ? 'Siga o feixe vermelho e queime os papéis no Altar Central'
        : 'Siga o feixe vermelho e queime os papéis no Altar Central [E]';
    } else {
      this.el.objectiveText.textContent = `Encontre os 7 papéis do Figue (${7 - papersCollected} restantes)`;
    }

    this.el.staminaFill.style.width = `${Math.max(0, Math.min(100, stamina))}%`;
    this.el.staminaFill.classList.toggle('exhausted', exhausted);
    this.el.staminaState.textContent = exhausted ? 'EXAUSTO' : '';

    this.el.flashlightStatus.textContent = flashlightOn
      ? '🔦 Lanterna [F]: Ligada'
      : '🔦 Lanterna [F]: Desligada';

    if (this.el.stunSkillBox) {
      if (figueStunRemaining > 0.05) {
        this.el.stunSkillBox.className = 'stun-skill active';
        this.el.stunStatusText.textContent = `⚡ FIGUE ATORDOADO: ${figueStunRemaining.toFixed(1)}s`;
        const pct = Math.min(100, (figueStunRemaining / GAME_CONFIG.player.stun.duration) * 100);
        this.el.stunCooldownFill.style.width = `${pct}%`;
      } else if (stunCooldown > 0.05) {
        this.el.stunSkillBox.className = 'stun-skill cooldown';
        this.el.stunStatusText.textContent = `⚡ Clarão [Q / Dir.]: ${stunCooldown.toFixed(1)}s`;
        const pct = Math.max(0, (1 - stunCooldown / Math.max(0.1, stunCooldownMax)) * 100);
        this.el.stunCooldownFill.style.width = `${pct}%`;
      } else {
        this.el.stunSkillBox.className = 'stun-skill ready';
        this.el.stunStatusText.textContent = '⚡ Clarão [Q / Dir.]: PRONTO';
        this.el.stunCooldownFill.style.width = '100%';
      }
    }

    this.el.crosshair.classList.toggle('armed', hasWeapon);

    if (ritualDone) {
      this.el.bossHud.classList.remove('hidden');
      const pct = Math.max(0, (bossHp / bossMaxHp) * 100);
      this.el.bossHpFill.style.width = `${pct}%`;
      const shootVerb = this.isTouchMode ? 'Toque em ATIRAR' : 'Clique esquerdo para disparar';
      this.el.bossSubtext.textContent =
        bossHp > 0
          ? `${bossHp} ${bossHp === 1 ? 'tiro restante' : 'tiros restantes'} — ${shootVerb}`
          : 'O Figue está caindo...';
    } else {
      this.el.bossHud.classList.add('hidden');
    }

    // Atualiza botões táteis mobile
    if (this.el.btnMobShoot) {
      this.el.btnMobShoot.classList.toggle('hidden', !hasWeapon);
    }
    if (this.el.btnMobInteract) {
      this.el.btnMobInteract.classList.toggle('highlighted', Boolean(interactText));
    }
    if (this.el.btnMobFlashlight) {
      this.el.btnMobFlashlight.classList.toggle('active', flashlightOn);
    }
    if (this.el.btnMobStun && this.el.btnMobStunLabel) {
      if (figueStunRemaining > 0.05) {
        this.el.btnMobStun.className = 'mob-circle-btn mob-stun active';
        this.el.btnMobStunLabel.textContent = `${figueStunRemaining.toFixed(1)}s`;
      } else if (stunCooldown > 0.05) {
        this.el.btnMobStun.className = 'mob-circle-btn mob-stun cooldown';
        this.el.btnMobStunLabel.textContent = `${Math.ceil(stunCooldown)}s`;
      } else {
        this.el.btnMobStun.className = 'mob-circle-btn mob-stun ready';
        this.el.btnMobStunLabel.textContent = 'CLARÃO';
      }
    }

    if (interactText) {
      this.el.interactPrompt.textContent = interactText;
      this.el.interactPrompt.classList.remove('hidden');
    } else {
      this.el.interactPrompt.classList.add('hidden');
    }
  }

  showPaperPopup(index, landmarkName, phrase) {
    this.el.paperMeta.textContent = `PAPEL ${index + 1} / 7 — ${landmarkName.toUpperCase()}`;
    this.el.paperPhrase.textContent = phrase;
    this.el.paperPopup.classList.remove('hidden');
    this.paperPopupTimer = 4.6;
  }

  showWhisper(text) {
    this.el.whisperText.textContent = text;
    this.el.whisperText.classList.remove('hidden');
    this.whisperTimer = 3.2;
  }

  updateTimers(dt) {
    if (this.paperPopupTimer > 0) {
      this.paperPopupTimer -= dt;
      if (this.paperPopupTimer <= 0) {
        this.el.paperPopup.classList.add('hidden');
      }
    }
    if (this.whisperTimer > 0) {
      this.whisperTimer -= dt;
      if (this.whisperTimer <= 0) {
        this.el.whisperText.classList.add('hidden');
      }
    }
  }
}
