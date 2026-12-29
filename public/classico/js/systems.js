import { CONFIG, ENEMY_ARCHETYPES } from './config.js';

const distSq = (ax, ay, bx, by) => {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
};
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy || 1;
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/* ============================================================
 * GRADE ESPACIAL (SPATIAL HASH GRID) — COLISÃO E SEPARAÇÃO O(1)
 * ============================================================ */
class SpatialGrid {
  constructor(cellSize = 80) {
    this.cellSize = cellSize;
    this.cells = new Map();
  }

  clear() {
    this.cells.clear();
  }

  _key(cx, cy) {
    return (cx + 5000) * 10000 + (cy + 5000);
  }

  insert(id, x, y) {
    const k = this._key(Math.floor(x / this.cellSize), Math.floor(y / this.cellSize));
    let bucket = this.cells.get(k);
    if (!bucket) {
      bucket = [];
      this.cells.set(k, bucket);
    }
    bucket.push(id);
  }

  query(x, y, radius, out = []) {
    out.length = 0;
    const cs = this.cellSize;
    const minX = Math.floor((x - radius) / cs);
    const maxX = Math.floor((x + radius) / cs);
    const minY = Math.floor((y - radius) / cs);
    const maxY = Math.floor((y + radius) / cs);

    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        const bucket = this.cells.get(this._key(cx, cy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) out.push(bucket[i]);
      }
    }
    return out;
  }
}

const enemyGrid = new SpatialGrid(80);
const nearbyBuf = [];

function rebuildEnemyGrid(world) {
  enemyGrid.clear();
  const enemies = world.stores.get('Enemy');
  const positions = world.stores.get('Position');
  if (!enemies || !positions) return;
  for (const id of enemies.keys()) {
    const pos = positions.get(id);
    if (pos) enemyGrid.insert(id, pos.x, pos.y);
  }
}

/* ============================================================
 * CACHE DE SPRITES CIRCULARES (EVITA ctx.clip() POR FRAME)
 * ============================================================ */
const spriteCache = new Map();

function getCachedEnemySprite(typeKey, img, radius, borderColor, isFlash) {
  const ready = !!(img && img.complete && img.naturalWidth > 0);
  const srcKey = ready ? img.src : 'fallback';
  const cacheKey = `${typeKey}|${radius}|${srcKey}|${isFlash ? 1 : 0}`;

  const cached = spriteCache.get(cacheKey);
  if (cached) return cached;

  const pad = 4;
  const size = (radius + pad) * 2;
  const cx = size / 2;
  const cy = size / 2;

  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');

  octx.save();
  octx.beginPath();
  octx.arc(cx, cy, radius, 0, Math.PI * 2);
  octx.clip();

  if (ready) {
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    octx.drawImage(img, sx, sy, side, side, cx - radius, cy - radius, radius * 2, radius * 2);
  } else {
    octx.fillStyle = borderColor;
    octx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    octx.font = `${Math.round(radius * 1.1)}px sans-serif`;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillText('😈', cx, cy + 2);
  }

  if (isFlash) {
    octx.fillStyle = 'rgba(255,255,255,0.68)';
    octx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  }
  octx.restore();

  octx.beginPath();
  octx.arc(cx, cy, radius, 0, Math.PI * 2);
  octx.lineWidth = 3.5;
  octx.strokeStyle = isFlash ? '#ffffff' : borderColor;
  octx.stroke();

  if (spriteCache.size > 40) spriteCache.clear();
  spriteCache.set(cacheKey, off);
  return off;
}

export function spawnParticles(world, x, y, color, count = 6, speed = 150) {
  const active = world.stores.get('Particle')?.size || 0;
  if (active >= 110) return;
  const allowed = Math.min(count, 110 - active);

  for (let i = 0; i < allowed; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = speed * (0.35 + Math.random() * 0.85);
    world.createEntity({
      Position: { x, y, prevX: x, prevY: y },
      Velocity: { dx: Math.cos(ang) * spd, dy: Math.sin(ang) * spd },
      Particle: { color, size: 3 + Math.random() * 3.5, life: 0.22 + Math.random() * 0.28, maxLife: 0.5 },
    });
  }
}

export function spawnFloatingText(world, x, y, text, color = '#fff', size = 16, force = false) {
  const active = world.stores.get('FloatingText')?.size || 0;
  if (!force && active >= 38) return;
  world.createEntity({
    Position: { x, y, prevX: x, prevY: y },
    FloatingText: { text, color, size, life: 0.75, maxLife: 0.75 },
  });
}

export function spawnPlayer(world, bossRush = false) {
  const cx = CONFIG.arena.width / 2;
  const cy = CONFIG.arena.height / 2 + (bossRush ? 220 : 0);

  const id = world.createEntity({
    Player: {
      speed: bossRush ? 275 : 245,
      xp: 0,
      xpNext: 45,
      level: bossRush ? 5 : 1,
      kills: 0,
      dashCd: 0,
      dashMaxCd: bossRush ? 1.55 : 1.9,
      dashTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      invuln: 0,
      ultCharge: bossRush ? 50 : 0,
      cafeBoostTimer: 0,
      weapons: {
        chinelo: bossRush ? 3 : 1,
        cafe: bossRush ? 2 : 0,
        frase: bossRush ? 2 : 0,
        audio2x: bossRush ? 2 : 0,
        energetico: bossRush ? 1 : 0,
      },
      timers: { chinelo: 0.2, frase: 1.0, audio2x: 1.2 },
      orbitAngle: 0,
    },
    Position: { x: cx, y: cy, prevX: cx, prevY: cy },
    Velocity: { dx: 0, dy: 0 },
    Health: { current: bossRush ? 135 : 100, max: bossRush ? 135 : 100, flash: 0 },
    Collider: { radius: 20 },
  });

  world.resources.playerId = id;
  return id;
}

export function startSoloBossDuel(world) {
  const state = world.resources.state;
  if (state.mode === 'boss') return;

  state.mode = 'boss';
  state.shake = 16;
  enemyGrid.clear();

  for (const eid of world.query('Enemy')) {
    world.deferDestroy(eid);
  }
  for (const pid of world.query('Projectile')) {
    if (world.get(pid, 'Projectile').owner !== 'player') world.deferDestroy(pid);
  }

  const cx = CONFIG.arena.width / 2;
  const cy = CONFIG.arena.height / 2;
  const pPos = world.get(world.resources.playerId, 'Position');
  const pHp = world.get(world.resources.playerId, 'Health');

  pPos.x = cx;
  pPos.y = cy + 230;
  pPos.prevX = pPos.x;
  pPos.prevY = pPos.y;
  pHp.current = Math.min(pHp.max, pHp.current + 35);

  const bossId = world.createEntity({
    Boss: {
      phase: 1,
      aiState: 'intro',
      stateTimer: 1.6,
      attackCount: 0,
      chargesLeft: 0,
      targetX: cx,
      targetY: cy,
      laserAngle: 0,
      laserDir: 1,
      spiralAngle: 0,
      spiralTicks: 0,
      speech: pick(CONFIG.bossTaunts.intro),
      speechTimer: 3.5,
      vulnerable: false,
      lastAttack: '',
    },
    Position: { x: cx, y: cy - 170, prevX: cx, prevY: cy - 170 },
    Velocity: { dx: 0, dy: 0 },
    Health: { current: 2400, max: 2400, flash: 0 },
    Collider: { radius: 56 },
  });

  world.resources.bossId = bossId;
  world.events.send('BossIntro', { text: '⚔️ DUELO SOLO 1v1: MEGA FIGUE CHEGOU!' });
}

/* ============================================================
 * ESTÁGIO 1: PRE-UPDATE (Input, Dash, Ultimate)
 * ============================================================ */
export function inputSystem(world, dt) {
  const pid = world.resources.playerId;
  const player = world.get(pid, 'Player');
  const vel = world.get(pid, 'Velocity');
  const pos = world.get(pid, 'Position');
  const input = world.resources.input;

  let mx = input.joyX;
  let my = input.joyY;

  if (Math.abs(mx) < 0.05 && Math.abs(my) < 0.05) {
    mx = (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0)
       - (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0);
    my = (input.keys.has('KeyS') || input.keys.has('ArrowDown') ? 1 : 0)
       - (input.keys.has('KeyW') || input.keys.has('ArrowUp') ? 1 : 0);
  }

  const mag = Math.hypot(mx, my);
  if (mag > 0.01) {
    mx /= mag;
    my /= mag;
    player.dashDirX = mx;
    player.dashDirY = my;
  }

  player.dashCd = Math.max(0, player.dashCd - dt);
  player.invuln = Math.max(0, player.invuln - dt);
  player.cafeBoostTimer = Math.max(0, player.cafeBoostTimer - dt);

  if (input.dashPressed && player.dashCd <= 0) {
    player.dashCd = player.dashMaxCd;
    player.dashTimer = 0.18;
    player.invuln = Math.max(player.invuln, 0.28);
    world.events.send('Sfx', { name: 'dash' });
    spawnParticles(world, pos.x, pos.y, '#38bdf8', 8, 170);
  }
  input.dashPressed = false;

  if (input.ultPressed && player.ultCharge >= 100) {
    player.ultCharge = 0;
    world.resources.state.shake = 18;
    world.events.send('Sfx', { name: 'ult' });
    spawnFloatingText(world, pos.x, pos.y - 45, '🔥 CANCELADO NO GRUPO!!', '#ffd166', 24, true);
    spawnParticles(world, pos.x, pos.y, '#ffd166', 22, 320);

    world.createEntity({
      Position: { x: pos.x, y: pos.y, prevX: pos.x, prevY: pos.y },
      Shockwave: { radius: 24, maxRadius: 360, color: '#ffd166', life: 0.35, maxLife: 0.35 },
    });

    for (const projId of world.query('Projectile')) {
      if (world.get(projId, 'Projectile').owner !== 'player') world.deferDestroy(projId);
    }

    const hits = enemyGrid.query(pos.x, pos.y, 380, nearbyBuf);
    for (let i = 0; i < hits.length; i++) {
      const eid = hits[i];
      const ePos = world.get(eid, 'Position');
      if (ePos && distSq(pos.x, pos.y, ePos.x, ePos.y) < 380 * 380) {
        applyDamageToEnemy(world, eid, 140, true);
      }
    }

    const bossId = world.resources.bossId;
    if (bossId && world.has(bossId, 'Boss')) {
      const bPos = world.get(bossId, 'Position');
      if (distSq(pos.x, pos.y, bPos.x, bPos.y) < 420 * 420) {
        applyDamageToBoss(world, bossId, 165, true);
      }
    }
  }
  input.ultPressed = false;

  const speedMult = player.cafeBoostTimer > 0 ? 1.32 : 1;
  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    vel.dx = player.dashDirX * 760;
    vel.dy = player.dashDirY * 760;
    if (Math.random() < 0.5) spawnParticles(world, pos.x, pos.y, '#38bdf8', 1, 30);
  } else {
    vel.dx = mx * player.speed * speedMult;
    vel.dy = my * player.speed * speedMult;
  }
}

/* ============================================================
 * ESTÁGIO 2: UPDATE (Spawner em Enxame, IA + Separação, Boss, Armas)
 * ============================================================ */
export function spawnerSystem(world, dt) {
  const state = world.resources.state;
  state.elapsed += dt;

  if (state.mode !== 'horde') return;

  const player = world.get(world.resources.playerId, 'Player');
  if (
    state.elapsed >= CONFIG.progression.bossTriggerTime ||
    player.kills >= CONFIG.progression.bossTriggerKills
  ) {
    startSoloBossDuel(world);
    return;
  }

  const horde = CONFIG.horde || {
    maxEnemies: 180,
    baseSpawnInterval: 0.52,
    minSpawnInterval: 0.16,
    burstMin: 2,
    burstMax: 7,
  };

  state.spawnTimer -= dt;
  const activeEnemies = world.stores.get('Enemy')?.size || 0;
  if (state.spawnTimer > 0 || activeEnemies >= horde.maxEnemies) return;

  const wave = 1 + Math.floor(state.elapsed / 12);
  state.wave = wave;
  state.spawnTimer = Math.max(horde.minSpawnInterval, horde.baseSpawnInterval - state.elapsed * 0.008);

  const pPos = world.get(world.resources.playerId, 'Position');
  const desired = Math.min(horde.burstMax, horde.burstMin + Math.floor(state.elapsed / 10));
  const count = Math.min(desired, horde.maxEnemies - activeEnemies);

  // Spawna em pequenos grupos/enxames na borda da tela
  const clusterAngle = Math.random() * Math.PI * 2;
  const hpScale = 1 + state.elapsed * 0.014;

  for (let i = 0; i < count; i++) {
    const ang = clusterAngle + (Math.random() - 0.5) * 0.65;
    const r = 470 + Math.random() * 140;
    const x = clamp(pPos.x + Math.cos(ang) * r, 40, CONFIG.arena.width - 40);
    const y = clamp(pPos.y + Math.sin(ang) * r, 40, CONFIG.arena.height - 40);

    const roll = Math.random();
    let typeKey = 'normal';
    if (state.elapsed > 8 && roll > 0.68) typeKey = 'fast';
    if (state.elapsed > 16 && roll > 0.85) typeKey = 'tank';
    if (state.elapsed > 22 && roll > 0.92) typeKey = 'shooter';

    const spec = ENEMY_ARCHETYPES[typeKey];

    world.createEntity({
      Enemy: {
        type: typeKey,
        speed: spec.speed,
        damage: spec.damage,
        xp: spec.xp,
        color: spec.color,
        shooter: spec.shooter,
        shootTimer: 1.5 + Math.random() * 1.2,
        knockX: 0,
        knockY: 0,
      },
      Position: { x, y, prevX: x, prevY: y },
      Velocity: { dx: 0, dy: 0 },
      Health: { current: spec.hp * hpScale, max: spec.hp * hpScale, flash: 0 },
      Collider: { radius: spec.radius },
    });
  }
}

export function enemyAISystem(world, dt) {
  const pPos = world.get(world.resources.playerId, 'Position');
  const enemies = world.stores.get('Enemy');
  if (!enemies || enemies.size === 0) {
    enemyGrid.clear();
    return;
  }

  rebuildEnemyGrid(world);
  const decay = Math.pow(0.05, dt);

  for (const [id, enemy] of enemies) {
    const pos = world.get(id, 'Position');
    const vel = world.get(id, 'Velocity');
    const col = world.get(id, 'Collider');

    const dx = pPos.x - pos.x;
    const dy = pPos.y - pos.y;
    const dSq = dx * dx + dy * dy;

    // Recicla inimigos muito longe para manter a horda sempre visível ao redor do jogador
    if (dSq > 960 * 960) {
      const ang = Math.random() * Math.PI * 2;
      pos.x = clamp(pPos.x + Math.cos(ang) * 560, 40, CONFIG.arena.width - 40);
      pos.y = clamp(pPos.y + Math.sin(ang) * 560, 40, CONFIG.arena.height - 40);
      pos.prevX = pos.x;
      pos.prevY = pos.y;
      continue;
    }

    const d = Math.sqrt(dSq) || 1;
    let moveMult = 1;
    if (enemy.shooter && d < 240) moveMult = 0.25;

    // Separação leve usando a Grade Espacial (evita empilhamento em um único ponto)
    let sepX = 0;
    let sepY = 0;
    const neighbors = enemyGrid.query(pos.x, pos.y, col.radius * 2.1, nearbyBuf);
    let checks = 0;
    for (let i = 0; i < neighbors.length && checks < 6; i++) {
      const nid = neighbors[i];
      if (nid === id) continue;
      const nPos = world.get(nid, 'Position');
      const nCol = world.get(nid, 'Collider');
      if (!nPos || !nCol) continue;
      const minD = col.radius + nCol.radius - 2;
      const sdx = pos.x - nPos.x;
      const sdy = pos.y - nPos.y;
      const sdSq = sdx * sdx + sdy * sdy;
      if (sdSq > 0.01 && sdSq < minD * minD) {
        const sd = Math.sqrt(sdSq);
        const push = (minD - sd) / minD;
        sepX += (sdx / sd) * push * 135;
        sepY += (sdy / sd) * push * 135;
        checks++;
      }
    }

    vel.dx = (dx / d) * enemy.speed * moveMult + enemy.knockX + sepX;
    vel.dy = (dy / d) * enemy.speed * moveMult + enemy.knockY + sepY;

    enemy.knockX *= decay;
    enemy.knockY *= decay;

    if (enemy.shooter) {
      enemy.shootTimer -= dt;
      if (enemy.shootTimer <= 0 && dSq < 520 * 520) {
        enemy.shootTimer = 2.6;
        world.createEntity({
          Position: { x: pos.x, y: pos.y, prevX: pos.x, prevY: pos.y },
          Velocity: { dx: (dx / d) * 255, dy: (dy / d) * 255 },
          Projectile: {
            owner: 'enemy',
            kind: 'audio',
            damage: 11,
            life: 2.5,
            radius: 11,
            label: '🎙️ 4:59',
            color: '#c084fc',
          },
        });
      }
    }
  }
}

/* ============================================================
 * IA DO CHEFÃO — DUELO SOLO 1v1 COM 3 FASES E TELEGRÁFICOS
 * ============================================================ */
export function bossAISystem(world, dt) {
  const bossId = world.resources.bossId;
  if (!bossId || !world.has(bossId, 'Boss')) return;

  const boss = world.get(bossId, 'Boss');
  const bPos = world.get(bossId, 'Position');
  const bVel = world.get(bossId, 'Velocity');
  const bHp = world.get(bossId, 'Health');
  const pPos = world.get(world.resources.playerId, 'Position');
  const cx = CONFIG.arena.width / 2;
  const cy = CONFIG.arena.height / 2;

  boss.speechTimer = Math.max(0, boss.speechTimer - dt);
  boss.stateTimer -= dt;

  const hpPct = bHp.current / bHp.max;
  if (boss.phase === 1 && hpPct <= 0.65) {
    triggerBossPhase(world, boss, bPos, 2, '🔥 FASE 2: FIGUE PISTOLA!');
  } else if (boss.phase === 2 && hpPct <= 0.30) {
    triggerBossPhase(world, boss, bPos, 3, '💀 FASE 3: MEGA FIGUE APELÃO!');
  }

  const setSpeech = (pool, time = 2.5) => {
    boss.speech = pick(pool);
    boss.speechTimer = time;
  };

  if (boss.aiState === 'intro') {
    bVel.dx = 0;
    bVel.dy = 0;
    if (boss.stateTimer <= 0) {
      boss.aiState = 'chase';
      boss.stateTimer = 1.4;
    }
    return;
  }

  if (boss.aiState === 'exhausted') {
    bVel.dx = 0;
    bVel.dy = 0;
    boss.vulnerable = true;
    if (boss.stateTimer <= 0) {
      boss.vulnerable = false;
      boss.aiState = 'chase';
      boss.stateTimer = 1.0;
    }
    return;
  }

  boss.vulnerable = false;

  if (boss.aiState === 'chase') {
    const dx = pPos.x - bPos.x;
    const dy = pPos.y - bPos.y;
    const d = Math.hypot(dx, dy) || 1;
    const spd = 115 + boss.phase * 22;
    bVel.dx = (dx / d) * spd;
    bVel.dy = (dy / d) * spd;

    if (boss.stateTimer <= 0) {
      if (boss.attackCount > 0 && boss.attackCount % 3 === 0) {
        boss.attackCount++;
        boss.aiState = 'exhausted';
        boss.stateTimer = 2.1;
        setSpeech(CONFIG.bossTaunts.exhausted, 2.2);
        spawnArenaBuff(world, cx, cy);
        return;
      }

      boss.attackCount++;
      const moves = boss.phase === 1
        ? ['charge', 'spiral', 'meteors']
        : ['charge', 'spiral', 'meteors', 'laser'];
      let nextMove = pick(moves);
      if (nextMove === boss.lastAttack) nextMove = pick(moves);
      boss.lastAttack = nextMove;

      if (nextMove === 'charge') {
        boss.aiState = 'windup_charge';
        boss.chargesLeft = boss.phase >= 2 ? 2 : 1;
        boss.stateTimer = boss.phase === 3 ? 0.52 : 0.68;
        boss.targetX = pPos.x;
        boss.targetY = pPos.y;
        setSpeech(CONFIG.bossTaunts[`phase${boss.phase}`]);
      } else if (nextMove === 'spiral') {
        boss.aiState = 'spiral';
        boss.stateTimer = boss.phase === 3 ? 2.6 : 2.1;
        boss.spiralTicks = 0;
        boss.spiralAngle = Math.atan2(pPos.y - bPos.y, pPos.x - bPos.x);
        setSpeech(['🎙️ Áudio de 7 minutos pra você!', 'SEGURA O TEXTÃO!']);
      } else if (nextMove === 'meteors') {
        boss.aiState = 'meteors';
        boss.stateTimer = 1.6;
        spawnBossMeteors(world, boss.phase, pPos, cx, cy);
        setSpeech(['CHUVA DE DESCULPAS! ☔', 'DESVIA DOS BOLETOS!']);
      } else if (nextMove === 'laser') {
        boss.aiState = 'windup_laser';
        boss.stateTimer = 0.85;
        boss.laserAngle = Math.atan2(pPos.y - bPos.y, pPos.x - bPos.x) - 0.55;
        boss.laserDir = Math.random() < 0.5 ? 1 : -1;
        setSpeech(['⚡ CARREGANDO RAIO DA ZOEIRA!', 'USA O DASH SE FOR CAPAZ!']);
        world.events.send('Sfx', { name: 'bossWarning' });
      }
    }
    return;
  }

  if (boss.aiState === 'windup_charge') {
    bVel.dx = 0;
    bVel.dy = 0;
    if (boss.stateTimer <= 0) {
      const dx = boss.targetX - bPos.x;
      const dy = boss.targetY - bPos.y;
      const d = Math.hypot(dx, dy) || 1;
      const dashSpd = 610 + boss.phase * 75;
      bVel.dx = (dx / d) * dashSpd;
      bVel.dy = (dy / d) * dashSpd;
      boss.aiState = 'charge';
      boss.stateTimer = 0.48;
      world.events.send('Sfx', { name: 'dash' });
    }
    return;
  }

  if (boss.aiState === 'charge') {
    if (Math.random() < 0.6) spawnParticles(world, bPos.x, bPos.y, '#ff3b6b', 2, 70);
    if (boss.stateTimer <= 0) {
      boss.chargesLeft--;
      if (boss.chargesLeft > 0) {
        boss.aiState = 'windup_charge';
        boss.stateTimer = 0.45;
        boss.targetX = pPos.x;
        boss.targetY = pPos.y;
      } else {
        boss.aiState = 'chase';
        boss.stateTimer = Math.max(0.8, 1.5 - boss.phase * 0.2);
      }
    }
    return;
  }

  if (boss.aiState === 'spiral') {
    bVel.dx *= 0.85;
    bVel.dy *= 0.85;
    boss.spiralTicks -= dt;

    if (boss.spiralTicks <= 0) {
      boss.spiralTicks = boss.phase === 3 ? 0.22 : 0.3;
      boss.spiralAngle += 0.36;
      const arms = boss.phase === 1 ? 6 : boss.phase === 2 ? 8 : 10;
      const spd = 225 + boss.phase * 35;

      for (let i = 0; i < arms; i++) {
        const a = boss.spiralAngle + (Math.PI * 2 * i) / arms;
        world.createEntity({
          Position: { x: bPos.x, y: bPos.y, prevX: bPos.x, prevY: bPos.y },
          Velocity: { dx: Math.cos(a) * spd, dy: Math.sin(a) * spd },
          Projectile: {
            owner: 'boss',
            kind: 'audio',
            damage: 13,
            life: 2.8,
            radius: 12,
            label: i % 2 === 0 ? '🎙️' : '💀',
            color: '#ff3b6b',
          },
        });
      }
      world.events.send('Sfx', { name: 'hit' });
    }

    if (boss.stateTimer <= 0) {
      boss.aiState = 'chase';
      boss.stateTimer = 1.1;
    }
    return;
  }

  if (boss.aiState === 'meteors') {
    bVel.dx *= 0.85;
    bVel.dy *= 0.85;
    if (boss.stateTimer <= 0) {
      boss.aiState = 'chase';
      boss.stateTimer = 1.0;
    }
    return;
  }

  if (boss.aiState === 'windup_laser') {
    bVel.dx = 0;
    bVel.dy = 0;
    if (boss.stateTimer <= 0) {
      boss.aiState = 'laser';
      boss.stateTimer = boss.phase === 3 ? 2.1 : 1.65;
      world.events.send('Sfx', { name: 'bossLaser' });
      world.resources.state.shake = 10;
    }
    return;
  }

  if (boss.aiState === 'laser') {
    bVel.dx = 0;
    bVel.dy = 0;
    const rotSpeed = boss.phase === 3 ? 1.45 : 1.15;
    boss.laserAngle += rotSpeed * boss.laserDir * dt;

    const endX = bPos.x + Math.cos(boss.laserAngle) * (CONFIG.arena.soloRingRadius * 2.2);
    const endY = bPos.y + Math.sin(boss.laserAngle) * (CONFIG.arena.soloRingRadius * 2.2);
    if (pointToSegmentDist(pPos.x, pPos.y, bPos.x, bPos.y, endX, endY) < 28) {
      damagePlayer(world, 18);
    }

    if (boss.stateTimer <= 0) {
      boss.aiState = 'chase';
      boss.stateTimer = 1.1;
    }
  }
}

function triggerBossPhase(world, boss, bPos, newPhase, bannerText) {
  boss.phase = newPhase;
  boss.aiState = 'chase';
  boss.stateTimer = 1.2;
  boss.vulnerable = false;
  boss.speech = pick(CONFIG.bossTaunts[`phase${newPhase}`]);
  boss.speechTimer = 3.2;

  world.resources.state.shake = 20;
  world.createEntity({
    Position: { x: bPos.x, y: bPos.y, prevX: bPos.x, prevY: bPos.y },
    Shockwave: { radius: 40, maxRadius: 360, color: '#ff3b6b', life: 0.45, maxLife: 0.45 },
  });
  spawnArenaBuff(world, CONFIG.arena.width / 2, CONFIG.arena.height / 2);
  world.events.send('BossPhase', { phase: newPhase, text: bannerText });
}

function spawnBossMeteors(world, phase, pPos, cx, cy) {
  const count = 4 + phase * 2;
  const excuses = ['Sem net!', 'Já tô indo!', 'Bugou!', 'Boleto!', 'Reunião!', 'Trânsito!'];
  for (let i = 0; i < count; i++) {
    let x, y;
    if (i === 0) {
      x = pPos.x;
      y = pPos.y;
    } else {
      const a = Math.random() * Math.PI * 2;
      const r = 60 + Math.random() * (CONFIG.arena.soloRingRadius - 90);
      x = cx + Math.cos(a) * r;
      y = cy + Math.sin(a) * r;
    }
    world.createEntity({
      Position: { x, y, prevX: x, prevY: y },
      Hazard: {
        radius: 62 + phase * 5,
        timer: 1.05 + i * 0.08,
        maxTimer: 1.05 + i * 0.08,
        damage: 20,
        label: pick(excuses),
      },
    });
  }
}

function spawnArenaBuff(world, cx, cy) {
  const a = Math.random() * Math.PI * 2;
  const r = 120 + Math.random() * 190;
  const kind = Math.random() < 0.55 ? 'heal' : 'cafeBoost';
  world.createEntity({
    Position: { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, prevX: cx, prevY: cy },
    Pickup: { kind, value: kind === 'heal' ? 28 : 5, life: 14 },
  });
}

/* ============================================================
 * ARMAS AUTOMÁTICAS DO JOGADOR (COM CONSULTAS OTIMIZADAS)
 * ============================================================ */
export function weaponSystem(world, dt) {
  const pid = world.resources.playerId;
  const player = world.get(pid, 'Player');
  const pPos = world.get(pid, 'Position');
  const boost = player.cafeBoostTimer > 0 ? 1.45 : 1;

  const bossId = world.resources.bossId;
  const hasBoss = !!(bossId && world.has(bossId, 'Boss'));
  const enemiesMap = world.stores.get('Enemy');
  const positions = world.stores.get('Position');
  const hasTargets = hasBoss || (enemiesMap && enemiesMap.size > 0);

  const findNearest = () => {
    let bestPos = null;
    let bestDSq = Infinity;

    if (hasBoss) {
      const bp = positions.get(bossId);
      bestPos = bp;
      bestDSq = distSq(pPos.x, pPos.y, bp.x, bp.y);
    }

    if (enemiesMap) {
      for (const eid of enemiesMap.keys()) {
        const ep = positions.get(eid);
        if (!ep) continue;
        const dSq = distSq(pPos.x, pPos.y, ep.x, ep.y);
        if (dSq < bestDSq) {
          bestDSq = dSq;
          bestPos = ep;
        }
      }
    }
    return bestPos;
  };

  // 1. CHINELO TELEGUIADO (perfuração extra para lidar com hordas maiores)
  if (player.weapons.chinelo > 0) {
    player.timers.chinelo -= dt * boost;
    if (player.timers.chinelo <= 0 && hasTargets) {
      const lvl = player.weapons.chinelo;
      player.timers.chinelo = Math.max(0.22, 0.62 - lvl * 0.08);
      const nearestPos = findNearest();
      if (nearestPos) {
        const baseAng = Math.atan2(nearestPos.y - pPos.y, nearestPos.x - pPos.x);
        const shots = lvl >= 4 ? 3 : lvl >= 2 ? 2 : 1;

        for (let i = 0; i < shots; i++) {
          const offset = (i - (shots - 1) / 2) * 0.16;
          const ang = baseAng + offset;
          world.createEntity({
            Position: { x: pPos.x, y: pPos.y, prevX: pPos.x, prevY: pPos.y },
            Velocity: { dx: Math.cos(ang) * 580, dy: Math.sin(ang) * 580 },
            Projectile: {
              owner: 'player',
              kind: 'chinelo',
              damage: 22 + lvl * 9,
              life: 1.4,
              radius: 13,
              pierce: lvl >= 4 ? 3 : lvl >= 2 ? 2 : 1,
              spin: 0,
              hitIds: new Set(),
            },
          });
        }
        world.events.send('Sfx', { name: 'chinelo' });
      }
    }
  }

  // 2. CAFÉ ORBITAL (usa a grade espacial para dano em enxames)
  if (player.weapons.cafe > 0) {
    const lvl = player.weapons.cafe;
    player.orbitAngle += (2.9 + lvl * 0.35) * dt * boost;
    const count = 1 + Math.min(4, lvl);
    const orbitR = 78 + lvl * 5;
    const projStore = world.stores.get('Projectile');

    for (let i = 0; i < count; i++) {
      const a = player.orbitAngle + (Math.PI * 2 * i) / count;
      const ox = pPos.x + Math.cos(a) * orbitR;
      const oy = pPos.y + Math.sin(a) * orbitR;

      if (projStore) {
        for (const [projId, pr] of projStore) {
          if (pr.owner === 'player') continue;
          const pp = positions.get(projId);
          if (pp && distSq(ox, oy, pp.x, pp.y) < 26 * 26) {
            spawnParticles(world, pp.x, pp.y, '#06d6a0', 3, 110);
            world.deferDestroy(projId);
          }
        }
      }

      const near = enemyGrid.query(ox, oy, 52, nearbyBuf);
      for (let j = 0; j < near.length; j++) {
        const eid = near[j];
        const tp = positions.get(eid);
        const col = world.get(eid, 'Collider');
        if (!tp || !col) continue;
        const hitR = col.radius + 16;
        if (distSq(ox, oy, tp.x, tp.y) < hitR * hitR) {
          applyDamageToEnemy(world, eid, (26 + lvl * 10) * dt * 4.5, false, true);
        }
      }

      if (hasBoss) {
        const bp = positions.get(bossId);
        const bc = world.get(bossId, 'Collider');
        const hitR = bc.radius + 16;
        if (distSq(ox, oy, bp.x, bp.y) < hitR * hitR) {
          applyDamageToBoss(world, bossId, (18 + lvl * 8) * dt * 3.5, false, true);
        }
      }
    }
  }

  // 3. BALÃO DE FRASES EXPLOSIVO
  if (player.weapons.frase > 0) {
    player.timers.frase -= dt * boost;
    if (player.timers.frase <= 0 && hasTargets) {
      const lvl = player.weapons.frase;
      player.timers.frase = Math.max(0.85, 1.9 - lvl * 0.2);
      const nearestPos = findNearest();
      if (nearestPos) {
        const ang = Math.atan2(nearestPos.y - pPos.y, nearestPos.x - pPos.x);
        const phrases = world.resources.customPhrases || CONFIG.phrases;

        world.createEntity({
          Position: { x: pPos.x, y: pPos.y, prevX: pPos.x, prevY: pPos.y },
          Velocity: { dx: Math.cos(ang) * 350, dy: Math.sin(ang) * 350 },
          Projectile: {
            owner: 'player',
            kind: 'frase',
            damage: 36 + lvl * 15,
            aoe: 95 + lvl * 16,
            life: 1.4,
            radius: 18,
            label: pick(phrases),
            pierce: 1,
          },
        });
        world.events.send('Sfx', { name: 'frase' });
      }
    }
  }

  // 4. ÁUDIO NO 2x (RAIO SONORO)
  if (player.weapons.audio2x > 0) {
    player.timers.audio2x -= dt * boost;
    if (player.timers.audio2x <= 0 && hasTargets) {
      const lvl = player.weapons.audio2x;
      player.timers.audio2x = Math.max(0.7, 1.75 - lvl * 0.2);

      // Pega alvos próximos na tela usando a grade espacial
      const near = enemyGrid.query(pPos.x, pPos.y, 460, nearbyBuf);
      const candidates = near.length > 0 ? [...near] : [];
      if (hasBoss) candidates.push(bossId);

      if (candidates.length > 0) {
        const hits = Math.min(candidates.length, 1 + Math.floor((lvl + 1) / 2));
        const dmg = 42 + lvl * 16;

        for (let i = 0; i < hits; i++) {
          const tid = pick(candidates);
          const tp = positions.get(tid);
          if (!tp) continue;

          world.createEntity({
            Lightning: { x1: pPos.x, y1: pPos.y, x2: tp.x, y2: tp.y, life: 0.16, maxLife: 0.16 },
          });

          if (tid === bossId) {
            applyDamageToBoss(world, tid, dmg, true);
          } else {
            applyDamageToEnemy(world, tid, dmg, true);
          }
        }
        world.events.send('Sfx', { name: 'zap' });
      }
    }
  }
}

export function movementSystem(world, dt) {
  const mode = world.resources.state.mode;
  const cx = CONFIG.arena.width / 2;
  const cy = CONFIG.arena.height / 2;
  const ringR = CONFIG.arena.soloRingRadius;

  const velocities = world.stores.get('Velocity');
  const positions = world.stores.get('Position');
  if (!velocities || !positions) return;

  for (const [id, vel] of velocities) {
    const pos = positions.get(id);
    if (!pos) continue;

    pos.prevX = pos.x;
    pos.prevY = pos.y;
    pos.x += vel.dx * dt;
    pos.y += vel.dy * dt;

    if (id === world.resources.playerId || id === world.resources.bossId) {
      const col = world.get(id, 'Collider');
      if (mode === 'boss') {
        const dx = pos.x - cx;
        const dy = pos.y - cy;
        const d = Math.hypot(dx, dy);
        const limit = ringR - col.radius - 4;
        if (d > limit) {
          pos.x = cx + (dx / d) * limit;
          pos.y = cy + (dy / d) * limit;
        }
      } else {
        pos.x = clamp(pos.x, col.radius, CONFIG.arena.width - col.radius);
        pos.y = clamp(pos.y, col.radius, CONFIG.arena.height - col.radius);
      }
    }
  }
}

/* ============================================================
 * ESTÁGIO 3: POST-UPDATE (Colisões via Grid, Hazards, Pickups)
 * ============================================================ */
function grantXp(world, player, amount) {
  player.xp += amount;
  if (player.xp >= player.xpNext) {
    player.xp -= player.xpNext;
    player.level++;
    player.xpNext = Math.round(player.xpNext * 1.38 + 20);
    world.events.send('LevelUp', { level: player.level });
  }
}

function applyDamageToEnemy(world, eid, amount, isCrit = false, silent = false) {
  if (world.destroyQueue.has(eid)) return;
  const hp = world.get(eid, 'Health');
  if (!hp) return;
  const pos = world.get(eid, 'Position');
  const enemy = world.get(eid, 'Enemy');
  const player = world.get(world.resources.playerId, 'Player');

  hp.current -= amount;
  hp.flash = 0.09;

  if (!silent) {
    spawnFloatingText(world, pos.x, pos.y - 18, Math.round(amount), isCrit ? '#ffd166' : '#fff', isCrit ? 18 : 14);
  }

  if (hp.current <= 0) {
    world.deferDestroy(eid);
    player.kills++;
    player.ultCharge = Math.min(100, player.ultCharge + 2.8);
    spawnParticles(world, pos.x, pos.y, enemy.color, 5, 160);
    world.events.send('Sfx', { name: 'hit' });

    const dropHeal = Math.random() < 0.04;
    const activePickups = world.stores.get('Pickup')?.size || 0;

    // Limita orbes no chão: se passar de 120, entrega o XP direto para manter 60 FPS
    if (!dropHeal && activePickups >= 120) {
      grantXp(world, player, enemy.xp);
    } else {
      world.createEntity({
        Position: { x: pos.x, y: pos.y, prevX: pos.x, prevY: pos.y },
        Pickup: { kind: dropHeal ? 'heal' : 'xp', value: dropHeal ? 22 : enemy.xp, life: 18 },
      });
    }
  }
}

function applyDamageToBoss(world, bossId, amount, isCrit = false, silent = false) {
  if (world.destroyQueue.has(bossId)) return;
  const boss = world.get(bossId, 'Boss');
  const hp = world.get(bossId, 'Health');
  const pos = world.get(bossId, 'Position');
  const player = world.get(world.resources.playerId, 'Player');

  const mult = boss.vulnerable ? 1.55 : 1.0;
  const finalDmg = amount * mult;
  hp.current = Math.max(0, hp.current - finalDmg);
  hp.flash = 0.08;
  player.ultCharge = Math.min(100, player.ultCharge + (silent ? 0.25 : 2.2));

  if (!silent) {
    const critFlag = isCrit || boss.vulnerable;
    spawnFloatingText(
      world,
      pos.x + (Math.random() - 0.5) * 40,
      pos.y - 45,
      (critFlag ? 'CRIT ' : '') + Math.round(finalDmg),
      critFlag ? '#ffd166' : '#f8fafc',
      critFlag ? 21 : 15,
      true
    );
  }

  if (hp.current <= 0) {
    world.deferDestroy(bossId);
    world.resources.bossId = null;
    spawnParticles(world, pos.x, pos.y, '#ffd166', 45, 360);
    world.resources.state.shake = 26;
    world.events.send('Victory', {});
  }
}

function damagePlayer(world, amount) {
  const pid = world.resources.playerId;
  const player = world.get(pid, 'Player');
  const hp = world.get(pid, 'Health');
  const pos = world.get(pid, 'Position');

  if (player.invuln > 0) return;

  hp.current = Math.max(0, hp.current - amount);
  hp.flash = 0.16;
  player.invuln = 0.55;
  world.resources.state.shake = 10;
  spawnParticles(world, pos.x, pos.y, '#ff3b6b', 10, 200);
  spawnFloatingText(world, pos.x, pos.y - 24, `-${amount}`, '#ff3b6b', 18, true);
  world.events.send('Sfx', { name: 'playerHit' });

  if (hp.current <= 0) {
    world.events.send('GameOver', {});
  }
}

export function collisionAndLifecycleSystem(world, dt) {
  const pid = world.resources.playerId;
  const pPos = world.get(pid, 'Position');
  const pCol = world.get(pid, 'Collider');
  const player = world.get(pid, 'Player');
  const pHp = world.get(pid, 'Health');
  const positions = world.stores.get('Position');
  const colliders = world.stores.get('Collider');

  rebuildEnemyGrid(world);

  const healths = world.stores.get('Health');
  if (healths) {
    for (const h of healths.values()) {
      if (h.flash > 0) h.flash = Math.max(0, h.flash - dt);
    }
  }

  const bossId = world.resources.bossId;
  const hasBoss = !!(bossId && world.has(bossId, 'Boss'));
  const bPos = hasBoss ? positions.get(bossId) : null;
  const bCol = hasBoss ? colliders.get(bossId) : null;

  // Projéteis (consulta espacial em vez de varrer todos os 180 inimigos)
  const projectiles = world.stores.get('Projectile');
  if (projectiles) {
    for (const [projId, pr] of projectiles) {
      const pp = positions.get(projId);
      pr.life -= dt;
      if (pr.spin !== undefined) pr.spin += 14 * dt;
      if (pr.life <= 0) {
        world.deferDestroy(projId);
        continue;
      }

      if (pr.owner === 'player') {
        const triggerExplosion = () => {
          world.createEntity({
            Position: { x: pp.x, y: pp.y, prevX: pp.x, prevY: pp.y },
            Shockwave: { radius: 14, maxRadius: pr.aoe, color: '#38bdf8', life: 0.24, maxLife: 0.24 },
          });
          spawnParticles(world, pp.x, pp.y, '#38bdf8', 8, 200);

          const aoeTargets = enemyGrid.query(pp.x, pp.y, pr.aoe + 32, nearbyBuf);
          const aoeSq = pr.aoe * pr.aoe;
          for (let i = 0; i < aoeTargets.length; i++) {
            const aoeId = aoeTargets[i];
            const ap = positions.get(aoeId);
            if (!ap || distSq(pp.x, pp.y, ap.x, ap.y) > aoeSq) continue;
            const en = world.get(aoeId, 'Enemy');
            if (en) {
              const ang = Math.atan2(ap.y - pp.y, ap.x - pp.x);
              en.knockX += Math.cos(ang) * 240;
              en.knockY += Math.sin(ang) * 240;
            }
            applyDamageToEnemy(world, aoeId, pr.damage);
          }

          if (hasBoss && distSq(pp.x, pp.y, bPos.x, bPos.y) <= (pr.aoe + bCol.radius) ** 2) {
            applyDamageToBoss(world, bossId, pr.damage);
          }
          world.deferDestroy(projId);
        };

        let destroyed = false;

        // Testa contra o Boss primeiro
        if (hasBoss && distSq(pp.x, pp.y, bPos.x, bPos.y) < (pr.radius + bCol.radius) ** 2) {
          if (pr.kind === 'frase') {
            triggerExplosion();
            destroyed = true;
          } else if (!pr.hitIds || !pr.hitIds.has(bossId)) {
            pr.hitIds?.add(bossId);
            applyDamageToBoss(world, bossId, pr.damage);
            pr.pierce--;
            if (pr.pierce <= 0) {
              world.deferDestroy(projId);
              destroyed = true;
            }
          }
        }
        if (destroyed) continue;

        // Testa apenas inimigos nas células próximas ao projétil
        const near = enemyGrid.query(pp.x, pp.y, pr.radius + 34, nearbyBuf);
        for (let i = 0; i < near.length; i++) {
          const eid = near[i];
          if (pr.hitIds && pr.hitIds.has(eid)) continue;
          const tp = positions.get(eid);
          const tc = colliders.get(eid);
          if (!tp || !tc) continue;
          const rSum = pr.radius + tc.radius;
          if (distSq(pp.x, pp.y, tp.x, tp.y) < rSum * rSum) {
            if (pr.kind === 'frase') {
              triggerExplosion();
              break;
            } else {
              pr.hitIds?.add(eid);
              applyDamageToEnemy(world, eid, pr.damage);
              pr.pierce--;
              if (pr.pierce <= 0) {
                world.deferDestroy(projId);
                break;
              }
            }
          }
        }
      } else {
        const rSum = pr.radius + pCol.radius - 3;
        if (distSq(pp.x, pp.y, pPos.x, pPos.y) < rSum * rSum) {
          damagePlayer(world, pr.damage);
          world.deferDestroy(projId);
        }
      }
    }
  }

  // Contato Mini-Figues vs Jogador (usando grade espacial)
  const nearPlayer = enemyGrid.query(pPos.x, pPos.y, pCol.radius + 36, nearbyBuf);
  for (let i = 0; i < nearPlayer.length; i++) {
    const eid = nearPlayer[i];
    const ep = positions.get(eid);
    const ec = colliders.get(eid);
    if (!ep || !ec) continue;
    const rSum = pCol.radius + ec.radius - 4;
    if (distSq(pPos.x, pPos.y, ep.x, ep.y) < rSum * rSum) {
      damagePlayer(world, world.get(eid, 'Enemy').damage);
      break;
    }
  }

  // Contato Boss vs Jogador
  if (hasBoss) {
    const rSum = pCol.radius + bCol.radius - 6;
    if (distSq(pPos.x, pPos.y, bPos.x, bPos.y) < rSum * rSum) {
      damagePlayer(world, 20);
    }
  }

  // Hazards (Chuva de Desculpas)
  const hazards = world.stores.get('Hazard');
  if (hazards) {
    for (const [hid, hz] of hazards) {
      const hp = positions.get(hid);
      hz.timer -= dt;
      if (hz.timer <= 0) {
        spawnParticles(world, hp.x, hp.y, '#f97316', 12, 210);
        world.createEntity({
          Position: { x: hp.x, y: hp.y, prevX: hp.x, prevY: hp.y },
          Shockwave: { radius: 12, maxRadius: hz.radius, color: '#f97316', life: 0.22, maxLife: 0.22 },
        });
        if (distSq(pPos.x, pPos.y, hp.x, hp.y) < hz.radius * hz.radius) {
          damagePlayer(world, hz.damage);
        }
        world.events.send('Sfx', { name: 'frase' });
        world.deferDestroy(hid);
      }
    }
  }

  // Pickups (XP, Cura, Café Turbinado)
  const pickups = world.stores.get('Pickup');
  if (pickups) {
    const magnetSq = 150 * 150;
    const collectR = pCol.radius + 16;
    const collectSq = collectR * collectR;

    for (const [pkId, pk] of pickups) {
      const pos = positions.get(pkId);
      pk.life -= dt;
      if (pk.life <= 0) {
        world.deferDestroy(pkId);
        continue;
      }

      const dSq = distSq(pPos.x, pPos.y, pos.x, pos.y);
      if (dSq < magnetSq) {
        const d = Math.sqrt(dSq) || 1;
        pos.x += ((pPos.x - pos.x) / d) * 420 * dt;
        pos.y += ((pPos.y - pos.y) / d) * 420 * dt;
      }

      if (dSq < collectSq) {
        if (pk.kind === 'xp') {
          world.events.send('Sfx', { name: 'xp' });
          grantXp(world, player, pk.value);
        } else if (pk.kind === 'heal') {
          pHp.current = Math.min(pHp.max, pHp.current + pk.value);
          spawnFloatingText(world, pPos.x, pPos.y - 24, `+${pk.value} HP 🧀`, '#06d6a0', 18, true);
          world.events.send('Sfx', { name: 'heal' });
        } else if (pk.kind === 'cafeBoost') {
          player.cafeBoostTimer = pk.value;
          spawnFloatingText(world, pPos.x, pPos.y - 24, '☕ CAFÉ TURBO!', '#ffd166', 18, true);
          world.events.send('Sfx', { name: 'heal' });
        }
        world.deferDestroy(pkId);
      }
    }
  }

  const particles = world.stores.get('Particle');
  if (particles) {
    for (const [id, pt] of particles) {
      pt.life -= dt;
      if (pt.life <= 0) world.deferDestroy(id);
    }
  }
  const shockwaves = world.stores.get('Shockwave');
  if (shockwaves) {
    for (const [id, sw] of shockwaves) {
      sw.life -= dt;
      if (sw.life <= 0) world.deferDestroy(id);
    }
  }
  const lightnings = world.stores.get('Lightning');
  if (lightnings) {
    for (const [id, lg] of lightnings) {
      lg.life -= dt;
      if (lg.life <= 0) world.deferDestroy(id);
    }
  }
  const floats = world.stores.get('FloatingText');
  if (floats) {
    for (const [id, ft] of floats) {
      const pos = positions.get(id);
      ft.life -= dt;
      pos.y -= 36 * dt;
      if (ft.life <= 0) world.deferDestroy(id);
    }
  }

  world.resources.state.shake = Math.max(0, world.resources.state.shake - 40 * dt);
}

/* ============================================================
 * ESTÁGIO 4: RENDER (COM CULLING DE CÂMERA + CACHE DE SPRITES)
 * ============================================================ */
function drawCircularSprite(ctx, img, x, y, radius, borderColor, flash, fallbackEmoji) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();

  if (img && img.complete && img.naturalWidth > 0) {
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, x - radius, y - radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = borderColor;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ctx.font = `${Math.round(radius * 1.1)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fallbackEmoji, x, y + 2);
  }

  if (flash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = flash > 0 ? '#ffffff' : borderColor;
  ctx.stroke();
}

export function renderSystem(world, ctx, width, height, alpha) {
  const pid = world.resources.playerId;
  const pPos = world.get(pid, 'Position');
  const player = world.get(pid, 'Player');
  const pHp = world.get(pid, 'Health');
  const state = world.resources.state;
  const imgs = world.resources.images;
  const positions = world.stores.get('Position');

  const px = lerp(pPos.prevX, pPos.x, alpha);
  const py = lerp(pPos.prevY, pPos.y, alpha);

  const cx = CONFIG.arena.width / 2;
  const cy = CONFIG.arena.height / 2;
  const targetCamX = state.mode === 'boss' ? lerp(px, cx, 0.35) : px;
  const targetCamY = state.mode === 'boss' ? lerp(py, cy, 0.35) : py;

  // Limites da câmera para Frustum Culling (não desenha o que está fora da tela)
  const pad = 70;
  const viewMinX = targetCamX - width / 2 - pad;
  const viewMaxX = targetCamX + width / 2 + pad;
  const viewMinY = targetCamY - height / 2 - pad;
  const viewMaxY = targetCamY + height / 2 + pad;

  const shakeX = (Math.random() - 0.5) * state.shake;
  const shakeY = (Math.random() - 0.5) * state.shake;

  ctx.fillStyle = state.mode === 'boss' ? '#130819' : '#0b0d17';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width / 2 - targetCamX + shakeX, height / 2 - targetCamY + shakeY);

  // Grade neon da arena
  const grid = 80;
  const startX = Math.floor((targetCamX - width / 2) / grid) * grid;
  const startY = Math.floor((targetCamY - height / 2) / grid) * grid;
  ctx.strokeStyle = state.mode === 'boss' ? 'rgba(255, 59, 107, 0.11)' : 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = startX; x < targetCamX + width / 2 + grid; x += grid) {
    ctx.moveTo(x, startY);
    ctx.lineTo(x, targetCamY + height / 2 + grid);
  }
  for (let y = startY; y < targetCamY + height / 2 + grid; y += grid) {
    ctx.moveTo(startX, y);
    ctx.lineTo(targetCamX + width / 2 + grid, y);
  }
  ctx.stroke();

  if (state.mode === 'boss') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, CONFIG.arena.soloRingRadius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 59, 107, 0.05)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ff3b6b';
    ctx.shadowColor = '#ff3b6b';
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, CONFIG.arena.width, CONFIG.arena.height);
  }

  // Hazards no chão
  const hazards = world.stores.get('Hazard');
  if (hazards) {
    for (const [hid, hz] of hazards) {
      const hp = positions.get(hid);
      const prog = 1 - hz.timer / hz.maxTimer;

      ctx.beginPath();
      ctx.arc(hp.x, hp.y, hz.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#f97316';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(hp.x, hp.y, hz.radius * prog, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 59, 107, 0.38)';
      ctx.fill();

      ctx.font = 'bold 13px Fredoka, sans-serif';
      ctx.fillStyle = '#fde68a';
      ctx.textAlign = 'center';
      ctx.fillText(hz.label, hp.x, hp.y + 4);
    }
  }

  // Telegráficos do Boss
  const bossId = world.resources.bossId;
  if (bossId && world.has(bossId, 'Boss')) {
    const boss = world.get(bossId, 'Boss');
    const bPos = positions.get(bossId);
    const bx = lerp(bPos.prevX, bPos.x, alpha);
    const by = lerp(bPos.prevY, bPos.y, alpha);

    if (boss.aiState === 'windup_charge') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 59, 107, 0.65)';
      ctx.lineWidth = 46;
      ctx.setLineDash([16, 12]);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      const ang = Math.atan2(boss.targetY - by, boss.targetX - bx);
      ctx.lineTo(bx + Math.cos(ang) * 440, by + Math.sin(ang) * 440);
      ctx.stroke();
      ctx.restore();
    }

    if (boss.aiState === 'windup_laser' || boss.aiState === 'laser') {
      const len = CONFIG.arena.soloRingRadius * 2.2;
      const ex = bx + Math.cos(boss.laserAngle) * len;
      const ey = by + Math.sin(boss.laserAngle) * len;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(ex, ey);
      if (boss.aiState === 'windup_laser') {
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.75)';
        ctx.lineWidth = 5;
        ctx.setLineDash([12, 10]);
      } else {
        ctx.strokeStyle = '#ff3b6b';
        ctx.lineWidth = 34;
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 24;
      }
      ctx.stroke();
      if (boss.aiState === 'laser') {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 10;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Ondas de choque
  const shockwaves = world.stores.get('Shockwave');
  if (shockwaves) {
    for (const [id, sw] of shockwaves) {
      const sp = positions.get(id);
      const prog = 1 - sw.life / sw.maxLife;
      const r = lerp(sw.radius, sw.maxRadius, prog);
      ctx.save();
      ctx.globalAlpha = 1 - prog;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Pickups (em lote por tipo + culling)
  const pickups = world.stores.get('Pickup');
  if (pickups) {
    ctx.fillStyle = '#06d6a0';
    ctx.beginPath();
    for (const [pkId, pk] of pickups) {
      if (pk.kind !== 'xp') continue;
      const pp = positions.get(pkId);
      if (pp.x < viewMinX || pp.x > viewMaxX || pp.y < viewMinY || pp.y > viewMaxY) continue;
      ctx.moveTo(pp.x + 6, pp.y);
      ctx.arc(pp.x, pp.y, 6, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [pkId, pk] of pickups) {
      if (pk.kind === 'xp') continue;
      const pp = positions.get(pkId);
      if (pp.x < viewMinX || pp.x > viewMaxX || pp.y < viewMinY || pp.y > viewMaxY) continue;
      ctx.fillText(pk.kind === 'heal' ? '🧀' : '☕', pp.x, pp.y);
    }
  }

  // Mini-Figues (usando Sprite Cache + Frustum Culling = ultra rápido)
  const enemies = world.stores.get('Enemy');
  const healths = world.stores.get('Health');
  const colliders = world.stores.get('Collider');
  if (enemies) {
    for (const [eid, en] of enemies) {
      const ep = positions.get(eid);
      const ex = lerp(ep.prevX, ep.x, alpha);
      const ey = lerp(ep.prevY, ep.y, alpha);
      if (ex < viewMinX || ex > viewMaxX || ey < viewMinY || ey > viewMaxY) continue;

      const eh = healths.get(eid);
      const ec = colliders.get(eid);
      const sprite = getCachedEnemySprite(en.type, imgs.mini, ec.radius, en.color, eh.flash > 0);
      ctx.drawImage(sprite, ex - sprite.width / 2, ey - sprite.height / 2);

      if (eh.current < eh.max) {
        const w = ec.radius * 1.7;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(ex - w / 2, ey - ec.radius - 9, w, 4);
        ctx.fillStyle = '#ff3b6b';
        ctx.fillRect(ex - w / 2, ey - ec.radius - 9, w * (eh.current / eh.max), 4);
      }
    }
  }

  // MEGA FIGUE (BOSS)
  if (bossId && world.has(bossId, 'Boss')) {
    const boss = world.get(bossId, 'Boss');
    const bp = positions.get(bossId);
    const bh = healths.get(bossId);
    const bc = colliders.get(bossId);
    const bx = lerp(bp.prevX, bp.x, alpha);
    const by = lerp(bp.prevY, bp.y, alpha);

    const auraColor = boss.vulnerable ? '#06d6a0' : boss.phase === 3 ? '#ffd166' : '#ff3b6b';
    ctx.beginPath();
    ctx.arc(bx, by, bc.radius + 10 + Math.sin(state.elapsed * 8) * 4, 0, Math.PI * 2);
    ctx.fillStyle = boss.vulnerable ? 'rgba(6, 214, 160, 0.25)' : 'rgba(255, 59, 107, 0.25)';
    ctx.fill();

    drawCircularSprite(ctx, imgs.boss, bx, by, bc.radius, auraColor, bh.flash, '👑');

    if (boss.speech && boss.speechTimer > 0) {
      ctx.font = 'bold 14px Fredoka, sans-serif';
      const tw = ctx.measureText(boss.speech).width + 20;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.roundRect(bx - tw / 2, by - bc.radius - 42, tw, 28, 12);
      ctx.fill();
      ctx.fillStyle = '#0b0d17';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(boss.speech, bx, by - bc.radius - 28);
    }
  }

  // Jogador
  ctx.save();
  if (player.invuln > 0 && Math.floor(state.elapsed * 20) % 2 === 0) ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(px, py, 20, 0, Math.PI * 2);
  ctx.fillStyle = pHp.flash > 0 ? '#ffffff' : player.cafeBoostTimer > 0 ? '#ffd166' : '#06d6a0';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.font = '20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('😎', px, py + 1);
  ctx.restore();

  // Xícaras de Café Orbitais
  if (player.weapons.cafe > 0) {
    const lvl = player.weapons.cafe;
    const count = 1 + Math.min(4, lvl);
    const orbitR = 78 + lvl * 5;
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < count; i++) {
      const a = player.orbitAngle + (Math.PI * 2 * i) / count;
      ctx.fillText('☕', px + Math.cos(a) * orbitR, py + Math.sin(a) * orbitR);
    }
  }

  // Raios do Áudio no 2x
  const lightnings = world.stores.get('Lightning');
  if (lightnings) {
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 10;
    for (const lg of lightnings.values()) {
      ctx.beginPath();
      ctx.moveTo(lg.x1, lg.y1);
      ctx.lineTo((lg.x1 + lg.x2) / 2 + (Math.random() - 0.5) * 30, (lg.y1 + lg.y2) / 2 + (Math.random() - 0.5) * 30);
      ctx.lineTo(lg.x2, lg.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Projéteis (com culling)
  const projectiles = world.stores.get('Projectile');
  if (projectiles) {
    for (const [projId, pr] of projectiles) {
      const pp = positions.get(projId);
      const x = lerp(pp.prevX, pp.x, alpha);
      const y = lerp(pp.prevY, pp.y, alpha);
      if (x < viewMinX || x > viewMaxX || y < viewMinY || y > viewMaxY) continue;

      ctx.save();
      ctx.translate(x, y);
      if (pr.kind === 'chinelo') {
        ctx.rotate(pr.spin || 0);
        ctx.font = '24px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🩴', 0, 0);
      } else if (pr.kind === 'frase') {
        ctx.font = 'bold 12px Fredoka, sans-serif';
        const tw = ctx.measureText(pr.label).width + 14;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.roundRect(-tw / 2, -12, tw, 24, 10);
        ctx.fill();
        ctx.fillStyle = '#061523';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pr.label, 0, 0);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fillStyle = pr.color || '#ff3b6b';
        ctx.fill();
        ctx.font = '13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pr.label || '💀', 0, 1);
      }
      ctx.restore();
    }
  }

  // Partículas (com culling)
  const particles = world.stores.get('Particle');
  if (particles) {
    for (const [id, pt] of particles) {
      const pp = positions.get(id);
      if (pp.x < viewMinX || pp.x > viewMaxX || pp.y < viewMinY || pp.y > viewMaxY) continue;
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pp.x - pt.size / 2, pp.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  // Textos flutuantes (com culling)
  const floats = world.stores.get('FloatingText');
  if (floats) {
    ctx.textAlign = 'center';
    for (const [id, ft] of floats) {
      const pp = positions.get(id);
      if (pp.x < viewMinX || pp.x > viewMaxX || pp.y < viewMinY || pp.y > viewMaxY) continue;
      ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.font = `700 ${ft.size}px Fredoka, sans-serif`;
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, pp.x, pp.y);
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}