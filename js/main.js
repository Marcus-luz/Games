import { CONFIG, UPGRADE_POOL } from './config.js';
import { World } from './ecs.js';
import { SoundEngine } from './audio.js';
import {
  spawnPlayer,
  startSoloBossDuel,
  inputSystem,
  spawnerSystem,
  enemyAISystem,
  bossAISystem,
  weaponSystem,
  movementSystem,
  collisionAndLifecycleSystem,
  renderSystem,
} from './systems.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const ui = {
  hud: document.getElementById('hud'),
  bossHud: document.getElementById('bossHud'),
  alertBanner: document.getElementById('alertBanner'),
  startScreen: document.getElementById('startScreen'),
  customModal: document.getElementById('customModal'),
  levelUpModal: document.getElementById('levelUpModal'),
  endScreen: document.getElementById('endScreen'),
  mobileControls: document.getElementById('mobileControls'),

  hpFill: document.getElementById('hpFill'),
  hpText: document.getElementById('hpText'),
  ultFill: document.getElementById('ultFill'),
  ultText: document.getElementById('ultText'),
  dashBadge: document.getElementById('dashBadge'),
  ultBadge: document.getElementById('ultBadge'),
  weaponBar: document.getElementById('weaponBar'),
  phaseBadge: document.getElementById('phaseBadge'),
  timerText: document.getElementById('timerText'),
  killsText: document.getElementById('killsText'),
  levelText: document.getElementById('levelText'),
  xpFill: document.getElementById('xpFill'),

  bossPhaseTag: document.getElementById('bossPhaseTag'),
  bossHpFill: document.getElementById('bossHpFill'),
  bossTauntBanner: document.getElementById('bossTauntBanner'),

  upgradeChoices: document.getElementById('upgradeChoices'),
  endBadge: document.getElementById('endBadge'),
  endTitle: document.getElementById('endTitle'),
  endQuote: document.getElementById('endQuote'),
  endStats: document.getElementById('endStats'),
  bestRecord: document.getElementById('bestRecord'),
};

const world = new World();
const sound = new SoundEngine();

const images = {
  mini: new Image(),
  boss: new Image(),
};
images.mini.src = CONFIG.assets.miniFigue;
images.boss.src = CONFIG.assets.bossFigue;

let customPhrases = [...CONFIG.phrases];
let running = false;
let paused = false;
let viewW = window.innerWidth;
let viewH = window.innerHeight;
let alertTimeout = null;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function showAlert(text, duration = 2600) {
  ui.alertBanner.textContent = text;
  ui.alertBanner.classList.remove('hidden');
  clearTimeout(alertTimeout);
  alertTimeout = setTimeout(() => ui.alertBanner.classList.add('hidden'), duration);
}

function formatTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(Math.floor(sec % 60)).padStart(2, '0');
  return `${m}:${s}`;
}

function updateRecordLine() {
  const wins = Number(localStorage.getItem('figue_wins') || 0);
  const bestTime = Number(localStorage.getItem('figue_best_time') || 0);
  if (wins > 0 || bestTime > 0) {
    ui.bestRecord.textContent = `🏆 Vitórias no X1: ${wins} • Melhor tempo: ${formatTime(bestTime)}`;
  }
}
updateRecordLine();

/* ============================================================
 * OBSERVADORES DE EVENTOS DO ECS
 * ============================================================ */
function registerObservers() {
  world.events.on('Sfx', ({ name }) => sound.play(name));

  world.events.on('BossIntro', ({ text }) => {
    sound.play('bossWarning');
    showAlert(text, 3000);
    ui.bossHud.classList.remove('hidden');
  });

  world.events.on('BossPhase', ({ text }) => {
    sound.play('bossPhase');
    showAlert(text, 2400);
  });

  world.events.on('LevelUp', () => {
    sound.play('levelUp');
    openLevelUpModal();
  });

  world.events.on('Victory', () => {
    sound.play('victory');
    finishGame(true);
  });

  world.events.on('GameOver', () => {
    sound.play('gameOver');
    finishGame(false);
  });
}

/* ============================================================
 * INÍCIO E FIM DE PARTIDA
 * ============================================================ */
function startGame(bossRush = false) {
  sound.unlock();
  sound.loadCustomFromUrl(CONFIG.assets.customAudio);
  sound.loadVictoryFromUrl(CONFIG.assets.victoryAudio);

  world.reset();
  world.resources = {
    images,
    customPhrases,
    playerId: null,
    bossId: null,
    input: { keys: new Set(), joyX: 0, joyY: 0, dashPressed: false, ultPressed: false },
    state: { mode: 'horde', elapsed: 0, wave: 1, spawnTimer: 0.3, shake: 0 },
  };
  registerObservers();
  spawnPlayer(world, bossRush);

  ui.startScreen.classList.add('hidden');
  ui.endScreen.classList.add('hidden');
  ui.levelUpModal.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  ui.bossHud.classList.add('hidden');

  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    ui.mobileControls.classList.remove('hidden');
  }

  if (bossRush) {
    startSoloBossDuel(world);
    world.events.flush();
  }

  paused = false;
  running = true;
}

function finishGame(won) {
  running = false;
  paused = true;
  ui.hud.classList.add('hidden');
  ui.bossHud.classList.add('hidden');
  ui.mobileControls.classList.add('hidden');

  const player = world.get(world.resources.playerId, 'Player');
  const elapsed = world.resources.state.elapsed;

  if (won) {
    const wins = Number(localStorage.getItem('figue_wins') || 0) + 1;
    localStorage.setItem('figue_wins', String(wins));
  }
  const prevBest = Number(localStorage.getItem('figue_best_time') || 0);
  if (elapsed > prevBest) localStorage.setItem('figue_best_time', String(Math.floor(elapsed)));
  updateRecordLine();

  ui.endBadge.textContent = won ? '🏆 VITÓRIA NO X1 SOLO!' : '💀 DERROTA';
  ui.endTitle.textContent = won ? 'MEGA FIGUE DERROTADO!' : 'VOCÊ FOI FIGUEADO!';
  const quotes = won ? CONFIG.victoryQuotes : CONFIG.gameOverQuotes;
  ui.endQuote.textContent = `"${quotes[Math.floor(Math.random() * quotes.length)]}"`;
  ui.endStats.innerHTML = `
    <div><b>${formatTime(elapsed)}</b>Tempo</div>
    <div><b>${player.kills}</b>Mini-Figues</div>
    <div><b>NV ${player.level}</b>Nível Final</div>
  `;
  ui.endScreen.classList.remove('hidden');
}

/* ============================================================
 * MODAL DE LEVEL UP
 * ============================================================ */
function openLevelUpModal() {
  const player = world.get(world.resources.playerId, 'Player');
  const available = UPGRADE_POOL.filter((u) => player.weapons[u.id] < u.maxLevel);
  if (available.length === 0) return;

  paused = true;
  const choices = [...available].sort(() => Math.random() - 0.5).slice(0, 3);
  ui.upgradeChoices.innerHTML = '';

  for (const item of choices) {
    const nextLvl = player.weapons[item.id] + 1;
    const el = document.createElement('button');
    el.className = 'upgrade-card';
    el.innerHTML = `
      <div class="upgrade-icon">${item.icon}</div>
      <div class="upgrade-name">${item.name}</div>
      <div class="upgrade-lvl">Nível ${nextLvl} / ${item.maxLevel}</div>
      <div class="upgrade-desc">${item.desc}</div>
    `;
    el.onclick = () => {
      player.weapons[item.id] = nextLvl;
      if (item.id === 'energetico') {
        const hp = world.get(world.resources.playerId, 'Health');
        hp.max += 20;
        hp.current = Math.min(hp.max, hp.current + 35);
        player.speed += 18;
        player.dashMaxCd = Math.max(1.0, player.dashMaxCd - 0.18);
      }
      ui.levelUpModal.classList.add('hidden');
      paused = false;
    };
    ui.upgradeChoices.appendChild(el);
  }
  ui.levelUpModal.classList.remove('hidden');
}

/* ============================================================
 * ATUALIZAÇÃO DO HUD
 * ============================================================ */
function updateHud() {
  const pid = world.resources.playerId;
  if (!pid) return;

  const player = world.get(pid, 'Player');
  const hp = world.get(pid, 'Health');
  const state = world.resources.state;

  ui.hpFill.style.width = `${(hp.current / hp.max) * 100}%`;
  ui.hpText.textContent = `${Math.ceil(hp.current)}/${hp.max}`;

  ui.ultFill.style.width = `${player.ultCharge}%`;
  ui.ultText.textContent = `${Math.floor(player.ultCharge)}%`;

  ui.dashBadge.className = `pill ${player.dashCd <= 0 ? 'ready' : ''}`;
  ui.dashBadge.textContent = player.dashCd <= 0 ? '💨 DASH [ESPAÇO]' : `💨 ${player.dashCd.toFixed(1)}s`;

  ui.ultBadge.className = `pill ${player.ultCharge >= 100 ? 'ult-ready' : ''}`;
  ui.ultBadge.textContent = player.ultCharge >= 100 ? '🔥 ULT PRONTA [E]!' : '🔥 ULT [E]';

  ui.phaseBadge.textContent = state.mode === 'boss' ? '⚔️ DUELO SOLO 1v1' : `ONDA ${state.wave} • HORDA`;
  ui.timerText.textContent = formatTime(state.elapsed);
  ui.killsText.textContent = player.kills;
  ui.levelText.textContent = player.level;
  ui.xpFill.style.width = `${(player.xp / player.xpNext) * 100}%`;

  const chips = UPGRADE_POOL
    .filter((u) => player.weapons[u.id] > 0)
    .map((u) => `<span class="weapon-chip">${u.icon} Nv.${player.weapons[u.id]}</span>`)
    .join('');
  ui.weaponBar.innerHTML = chips;

  const bossId = world.resources.bossId;
  if (bossId && world.has(bossId, 'Boss')) {
    const boss = world.get(bossId, 'Boss');
    const bHp = world.get(bossId, 'Health');
    ui.bossHpFill.style.width = `${(bHp.current / bHp.max) * 100}%`;
    const names = { 1: 'FASE 1 • TRANQUILO', 2: 'FASE 2 • PISTOLA 😡', 3: 'FASE 3 • APELÃO 🔥' };
    ui.bossPhaseTag.textContent = boss.vulnerable ? '🥵 CANSADO (CRÍTICO 1.5x!)' : names[boss.phase];
    ui.bossTauntBanner.textContent = boss.speech || '';
  }
}

/* ============================================================
 * LOOP PRINCIPAL: FIXED-TIMESTEP (60 Hz) + INTERPOLAÇÃO
 * ============================================================ */
const STEP = 1000 / 60;
let lastTime = performance.now();
let acc = 0;

function tick(dt) {
  // Pipeline DAG: PreUpdate -> Update -> PostUpdate -> Eventos & Despawn
  inputSystem(world, dt);
  spawnerSystem(world, dt);
  enemyAISystem(world, dt);
  bossAISystem(world, dt);
  weaponSystem(world, dt);
  movementSystem(world, dt);
  collisionAndLifecycleSystem(world, dt);
  world.flushDestroyed();
  world.events.flush();
}

function frame(now) {
  const delta = now - lastTime;
  lastTime = now;

  if (running && !paused) {
    acc += delta;
    if (acc > 250) acc = 250; // evita saltos ao trocar de aba

    while (acc >= STEP) {
      tick(STEP / 1000);
      acc -= STEP;
      if (!running || paused) break;
    }

    renderSystem(world, ctx, viewW, viewH, acc / STEP);
    updateHud();
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ============================================================
 * CONTROLES (TECLADO, MOBILE E PERSONALIZAÇÃO)
 * ============================================================ */
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    if (running && !paused) e.preventDefault();
  }
  const input = world.resources?.input;
  if (!input) return;
  input.keys.add(e.code);
  if (e.code === 'Space' || e.code === 'ShiftLeft') input.dashPressed = true;
  if (e.code === 'KeyE') input.ultPressed = true;
});

window.addEventListener('keyup', (e) => {
  world.resources?.input?.keys.delete(e.code);
});

// Joystick virtual mobile
const joyBase = document.getElementById('joyBase');
const joyKnob = document.getElementById('joyKnob');
let joyActive = false;

function handleJoy(touch) {
  const rect = joyBase.getBoundingClientRect();
  const dx = touch.clientX - (rect.left + rect.width / 2);
  const dy = touch.clientY - (rect.top + rect.height / 2);
  const maxR = 38;
  const d = Math.min(maxR, Math.hypot(dx, dy));
  const ang = Math.atan2(dy, dx);
  joyKnob.style.left = `${33 + Math.cos(ang) * d}px`;
  joyKnob.style.top = `${33 + Math.sin(ang) * d}px`;
  if (world.resources?.input) {
    world.resources.input.joyX = (Math.cos(ang) * d) / maxR;
    world.resources.input.joyY = (Math.sin(ang) * d) / maxR;
  }
}

joyBase.addEventListener('touchstart', (e) => { joyActive = true; handleJoy(e.touches[0]); });
joyBase.addEventListener('touchmove', (e) => { if (joyActive) handleJoy(e.touches[0]); });
joyBase.addEventListener('touchend', () => {
  joyActive = false;
  joyKnob.style.left = '33px';
  joyKnob.style.top = '33px';
  if (world.resources?.input) {
    world.resources.input.joyX = 0;
    world.resources.input.joyY = 0;
  }
});

document.getElementById('btnMobileDash').addEventListener('touchstart', () => {
  if (world.resources?.input) world.resources.input.dashPressed = true;
});
document.getElementById('btnMobileUlt').addEventListener('touchstart', () => {
  if (world.resources?.input) world.resources.input.ultPressed = true;
});

// Botões de menu e customização
document.getElementById('btnPlayFull').onclick = () => startGame(false);
document.getElementById('btnPlayBoss').onclick = () => startGame(true);
document.getElementById('btnRestartFull').onclick = () => startGame(false);
document.getElementById('btnRestartBoss').onclick = () => startGame(true);
document.getElementById('btnBackMenu').onclick = () => {
  ui.endScreen.classList.add('hidden');
  ui.startScreen.classList.remove('hidden');
};

document.getElementById('btnOpenCustom').onclick = () => {
  document.getElementById('inputPhrases').value = customPhrases.join('\n');
  ui.customModal.classList.remove('hidden');
};
document.getElementById('btnCloseCustom').onclick = () => ui.customModal.classList.add('hidden');

document.getElementById('btnSaveCustom').onclick = async () => {
  const miniFile = document.getElementById('inputMiniImg').files[0];
  const bossFile = document.getElementById('inputBossImg').files[0];
  const audioFile = document.getElementById('inputAudio').files[0];
  const text = document.getElementById('inputPhrases').value;

  if (miniFile) images.mini.src = URL.createObjectURL(miniFile);
  if (bossFile) images.boss.src = URL.createObjectURL(bossFile);
  if (audioFile) await sound.loadCustomFromFile(audioFile);

  const lines = text.split('\n').map((s) => s.trim()).filter(Boolean);
  if (lines.length > 0) customPhrases = lines;

  ui.customModal.classList.add('hidden');
};