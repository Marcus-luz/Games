import * as THREE from 'three';
import { GAME_CONFIG } from '../config/gameConfig.js';

export class Player {
  constructor(camera, flashlight, textures) {
    this.camera = camera;
    this.flashlight = flashlight;
    this.textures = textures;

    this.position = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;

    this.stamina = GAME_CONFIG.player.staminaMax;
    this.exhausted = false;
    this.flashlightOn = true;
    this.hasWeapon = false;

    this.bobTimer = 0;
    this.lastStepSign = 0;
    this.shootCooldown = 0;
    this.recoil = 0;
    this.muzzleFlashTimer = 0;
    this.stunCooldown = 0;
    this.stunCooldownMax = GAME_CONFIG.player.stun.cooldown;
    this.stunFlashTimer = 0;

    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._moveVec = new THREE.Vector3();
    this._aimOrigin = new THREE.Vector3();
    this._aimDir = new THREE.Vector3();
    this._toTarget = new THREE.Vector3();

    // Lanterna tática em 1ª pessoa (mão esquerda) com feixe volumétrico sutil
    this.torchGroup = this._buildHandheldFlashlight();
    this.torchGroup.visible = false;
    this.camera.add(this.torchGroup);

    // Arma do Ritual em 1ª pessoa (mão direita)
    this.weaponGroup = this._buildRitualWeapon();
    this.weaponGroup.visible = false;
    this.camera.add(this.weaponGroup);

    this.reset();
  }

  _buildHandheldFlashlight() {
    const group = new THREE.Group();
    group.position.set(-0.34, -0.27, -0.46);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x1b1e24,
      roughness: 0.45,
      metalness: 0.72,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0x2d323c,
      roughness: 0.35,
      metalness: 0.85,
    });

    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.28, 10), bodyMat);
    tube.rotation.x = Math.PI / 2;
    group.add(tube);

    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.028, 0.07, 12), headMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.z = -0.15;
    group.add(bezel);

    this.torchLensMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.6, 2.35, 1.85),
    });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.032, 12), this.torchLensMat);
    lens.position.z = -0.186;
    lens.rotation.y = Math.PI;
    group.add(lens);

    // Cone volumétrico translúcido aditivo cortando a neblina (ZERO luz extra!)
    const beamGeo = new THREE.ConeGeometry(1.45, 7.5, 16, 1, true);
    beamGeo.translate(0, -3.75, 0);
    beamGeo.rotateX(Math.PI / 2);
    this.torchBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfff0cc,
      transparent: true,
      opacity: 0.065,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.torchBeam = new THREE.Mesh(beamGeo, this.torchBeamMat);
    this.torchBeam.position.set(0, 0, -0.19);
    group.add(this.torchBeam);

    return group;
  }

  _buildRitualWeapon() {
    const group = new THREE.Group();
    group.position.set(0.32, -0.28, -0.58);

    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x1a1920,
      roughness: 0.45,
      metalness: 0.78,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x2c1b12,
      roughness: 0.85,
      metalness: 0.08,
    });
    const runeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(3.2, 0.55, 0.18),
    });

    // Coronha / cabo
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.22, 0.12), woodMat);
    grip.position.set(0, -0.1, 0.14);
    grip.rotation.x = 0.26;
    group.add(grip);

    // Corpo metálico gravado
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.46), ironMat);
    body.position.set(0, 0.01, -0.02);
    group.add(body);

    // Cano longo ritualístico
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.52, 10), ironMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.035, -0.36);
    group.add(barrel);

    // Anel metálico na ponta do cano
    const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.011, 8, 14), runeMat);
    muzzleRing.position.set(0, 0.035, -0.61);
    group.add(muzzleRing);

    // Runas incandescentes nas laterais do corpo/cano (realçadas pelo Bloom)
    this.runeMeshes = [];
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.02, 0.38), runeMat);
      strip.position.set(side * 0.056, 0.028, -0.12);
      group.add(strip);
      this.runeMeshes.push(strip);
    }

    // Cristal de núcleo ritual no topo
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), runeMat);
    crystal.position.set(0, 0.105, -0.05);
    group.add(crystal);
    this.weaponCrystal = crystal;

    // Sprite de clarão de disparo na ponta do cano
    const flashMat = new THREE.SpriteMaterial({
      map: this.textures.glowSprite,
      color: 0xffa042,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.muzzleSprite = new THREE.Sprite(flashMat);
    this.muzzleSprite.position.set(0, 0.035, -0.68);
    this.muzzleSprite.scale.set(0.68, 0.68, 1);
    group.add(this.muzzleSprite);

    return group;
  }

  setHandheldVisible(visible) {
    this.torchGroup.visible = visible;
  }

  reset() {
    const sp = GAME_CONFIG.world.playerSpawn;
    this.position.set(sp.x, sp.y, sp.z);
    this.yaw = sp.yaw;
    this.pitch = 0;

    this.stamina = GAME_CONFIG.player.staminaMax;
    this.exhausted = false;
    this.flashlightOn = true;
    this.hasWeapon = false;
    this.weaponGroup.visible = false;
    this.torchGroup.visible = false;

    this.bobTimer = 0;
    this.lastStepSign = 0;
    this.shootCooldown = 0;
    this.recoil = 0;
    this.muzzleFlashTimer = 0;
    this.stunCooldown = 0;
    this.stunCooldownMax = GAME_CONFIG.player.stun.cooldown;
    this.stunFlashTimer = 0;

    this.syncCamera(0);
  }

  equipRitualWeapon() {
    this.hasWeapon = true;
    this.weaponGroup.visible = true;
    this.recoil = 0.25;
  }

  toggleFlashlight(audio) {
    this.flashlightOn = !this.flashlightOn;
    audio?.playFlashlightClick();
    return this.flashlightOn;
  }

  syncCamera(bobY = 0) {
    this.camera.position.set(
      this.position.x,
      GAME_CONFIG.player.eyeHeight + bobY,
      this.position.z
    );
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  update(dt, time, input, forestMap, audio, monsterDistance) {
    this.torchGroup.visible = true;

    // Rotação pelo mouse (Pointer Lock)
    const { dx, dy } = input.consumeMouseDelta();
    this.yaw -= dx;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy, -1.32, 1.32);

    // Movimento WASD + joystick analógico mobile
    const { forward, right } = input.getMoveAxes();
    const moveMag = Math.min(1, Math.hypot(forward, right));
    const isMoving = moveMag > 0.05;

    const wantsSprint = input.isSprinting() && forward > 0.25 && !this.exhausted;
    const isSprinting = isMoving && wantsSprint && this.stamina > 0;

    if (isSprinting) {
      this.stamina = Math.max(0, this.stamina - GAME_CONFIG.player.staminaDrain * dt);
      if (this.stamina <= 0.1) {
        this.stamina = 0;
        this.exhausted = true;
      }
    } else {
      const regen = isMoving ? GAME_CONFIG.player.staminaRegen * 0.72 : GAME_CONFIG.player.staminaRegen;
      this.stamina = Math.min(GAME_CONFIG.player.staminaMax, this.stamina + regen * dt);
      if (this.exhausted && this.stamina >= GAME_CONFIG.player.exhaustedRecovery) {
        this.exhausted = false;
      }
    }

    let speed = GAME_CONFIG.player.walkSpeed;
    if (isSprinting) speed = GAME_CONFIG.player.sprintSpeed;
    else if (this.exhausted) speed = GAME_CONFIG.player.exhaustedSpeed;

    let bobY = 0;
    let bobX = 0;

    if (isMoving) {
      this._forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      this._moveVec
        .set(0, 0, 0)
        .addScaledVector(this._forward, forward)
        .addScaledVector(this._right, right)
        .normalize()
        .multiplyScalar(speed * moveMag * dt);

      this.position.add(this._moveVec);
      forestMap.resolveCollision(this.position, GAME_CONFIG.player.radius);

      // Head-bob + passos sincronizados
      const bobRate = isSprinting ? 12.6 : 8.2;
      const bobAmp = isSprinting ? 0.085 : 0.048;
      this.bobTimer += dt * bobRate;
      bobY = Math.sin(this.bobTimer) * bobAmp;
      bobX = Math.cos(this.bobTimer * 0.5) * bobAmp * 0.55;

      const stepSign = Math.sin(this.bobTimer);
      if (this.lastStepSign >= 0 && stepSign < 0) {
        audio?.playFootstep(isSprinting);
      }
      this.lastStepSign = stepSign;
    } else {
      // Respiração leve parado
      bobY = Math.sin(time * 1.9) * 0.012;
      this.lastStepSign = 0;
    }

    this.syncCamera(bobY);

    // Cooldown do Clarão Tático (Stun)
    if (this.stunCooldown > 0) {
      this.stunCooldown = Math.max(0, this.stunCooldown - dt);
    }
    if (this.stunFlashTimer > 0) {
      this.stunFlashTimer = Math.max(0, this.stunFlashTimer - dt);
    }

    // Lanterna tática: varia APENAS .intensity (nunca .visible!) + feixe volumétrico + sobrecarga de stun
    let flicker = 1.0;
    if (this.flashlightOn && monsterDistance < 20) {
      const proximity = 1 - THREE.MathUtils.clamp(monsterDistance / 20, 0, 1);
      const wave = Math.sin(time * (28 + proximity * 34)) * Math.sin(time * 13.7);
      if (wave > 0.65 - proximity * 0.42) {
        flicker = 0.14 + (1 - proximity) * 0.35;
      } else {
        flicker = 0.88 + Math.sin(time * 47) * 0.1 * proximity;
      }
    }

    const stunBurst = this.stunFlashTimer > 0 ? this.stunFlashTimer / 0.38 : 0;

    if (this.flashlight) {
      const baseTorch = this.flashlightOn ? GAME_CONFIG.player.flashlightIntensity * flicker : 0;
      const flashBoost = stunBurst * GAME_CONFIG.player.stun.flashIntensity;
      this.flashlight.intensity = baseTorch + flashBoost;
      if (stunBurst > 0.05) {
        this.flashlight.color.setHex(0xdff5ff);
      } else {
        this.flashlight.color.setHex(0xfff6e5);
      }
    }

    // Balanço natural da lanterna na mão esquerda (com recuo breve no clarão)
    this.torchGroup.position.set(
      -0.34 - bobX * 0.35,
      -0.27 + bobY * 0.35,
      -0.46 + stunBurst * 0.07
    );
    this.torchBeam.visible = this.flashlightOn || stunBurst > 0.02;
    if (this.torchBeam.visible) {
      const beamScale = 1 + stunBurst * 1.65;
      this.torchBeam.scale.set(beamScale, beamScale, 1 + stunBurst * 0.45);
      this.torchBeamMat.opacity = (this.flashlightOn ? 0.062 * flicker : 0) + stunBurst * 0.28;
      this.torchBeamMat.color.setHex(stunBurst > 0.05 ? 0xcceeff : 0xfff0cc);
      this.torchLensMat.color.setRGB(
        2.6 * flicker + stunBurst * 4.0,
        2.35 * flicker + stunBurst * 4.5,
        1.85 * flicker + stunBurst * 5.0
      );
    } else {
      this.torchLensMat.color.setRGB(0.18, 0.18, 0.2);
    }

    // Cooldown e animação da Arma do Ritual
    if (this.shootCooldown > 0) {
      this.shootCooldown = Math.max(0, this.shootCooldown - dt);
    }
    if (this.recoil > 0) {
      this.recoil = Math.max(0, this.recoil - dt * 4.8);
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
      const t = this.muzzleFlashTimer / 0.09;
      this.muzzleSprite.material.opacity = t;
      const sc = 0.5 + t * 0.58;
      this.muzzleSprite.scale.set(sc, sc, 1);
    } else if (this.muzzleSprite.material.opacity > 0) {
      this.muzzleSprite.material.opacity = 0;
    }

    if (this.hasWeapon) {
      this.weaponGroup.position.set(
        0.32 + bobX * 0.45,
        -0.28 + bobY * 0.42 + this.recoil * 0.04,
        -0.58 + this.recoil * 0.18
      );
      this.weaponGroup.rotation.set(this.recoil * 0.35, 0, -bobX * 0.3);
      if (this.weaponCrystal) {
        this.weaponCrystal.rotation.y = time * 2.8;
        this.weaponCrystal.rotation.x = time * 1.6;
      }
    }
  }

  tryTriggerStun(figueMonster, engine, audio) {
    if (this.stunCooldown > 0) {
      return { triggered: false, hit: false };
    }

    const cfg = GAME_CONFIG.player.stun;
    this.stunFlashTimer = 0.38;
    engine.triggerStunFlash(0.65);
    audio?.playStunFlash();

    let hit = false;
    if (figueMonster && figueMonster.isAlive()) {
      const targetPos = figueMonster.getCenterPosition();
      const dx = targetPos.x - this.position.x;
      const dz = targetPos.z - this.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist <= cfg.range) {
        this.camera.getWorldDirection(this._aimDir);
        const horizLen = Math.max(0.001, Math.hypot(this._aimDir.x, this._aimDir.z));
        const fwdX = this._aimDir.x / horizLen;
        const fwdZ = this._aimDir.z / horizLen;
        const dirX = dx / Math.max(0.001, dist);
        const dirZ = dz / Math.max(0.001, dist);
        const dot = fwdX * dirX + fwdZ * dirZ;

        // Acerta no cone frontal generoso (~75°) ou em 360° se o Figue estiver colado (pânico <= 6m)
        if (dot >= cfg.minDot || dist <= cfg.panicRadius) {
          hit = true;
          const rightX = Math.cos(this.yaw);
          const rightZ = -Math.sin(this.yaw);
          const pan = THREE.MathUtils.clamp(dirX * rightX + dirZ * rightZ, -0.92, 0.92);
          figueMonster.applyFlashStun(cfg.duration, audio, pan);
        }
      }
    }

    this.stunCooldownMax = hit ? cfg.cooldown : cfg.missCooldown;
    this.stunCooldown = this.stunCooldownMax;
    return { triggered: true, hit };
  }

  tryShoot(figueMonster, engine, audio) {
    if (!this.hasWeapon || this.shootCooldown > 0) {
      return { fired: false, hit: false, killed: false };
    }

    this.shootCooldown = GAME_CONFIG.player.shootCooldown;
    this.recoil = 1.0;
    this.muzzleFlashTimer = 0.09;

    engine.triggerMuzzleFlash(55);
    audio?.playRitualShot();

    // Verifica acerto contra o volume corporal do Figue ao longo do raio da mira
    this.camera.getWorldPosition(this._aimOrigin);
    this.camera.getWorldDirection(this._aimDir);

    let hit = false;
    let killed = false;

    if (figueMonster && figueMonster.isAlive()) {
      const targetPos = figueMonster.getCenterPosition();
      this._toTarget.subVectors(targetPos, this._aimOrigin);
      const proj = this._toTarget.dot(this._aimDir);

      if (proj > 0.5 && proj <= GAME_CONFIG.player.shootRange) {
        const closestPoint = this._aimOrigin.clone().addScaledVector(this._aimDir, proj);
        const horizDist = Math.hypot(closestPoint.x - targetPos.x, closestPoint.z - targetPos.z);
        const vertDist = Math.abs(closestPoint.y - targetPos.y);

        if (horizDist <= GAME_CONFIG.figue.hitRadius && vertDist <= GAME_CONFIG.figue.height * 0.62) {
          hit = true;
          killed = figueMonster.takeHit(this.position, audio);
        }
      }
    }

    return { fired: true, hit, killed };
  }
}
