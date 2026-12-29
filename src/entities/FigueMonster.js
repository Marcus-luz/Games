import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GAME_CONFIG } from '../config/gameConfig.js';

/* global __HAS_FIGUE_GLB__ */

export class FigueMonster {
  constructor(scene, textures, auraLight) {
    this.scene = scene;
    this.textures = textures;
    this.auraLight = auraLight;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.proceduralGroup = new THREE.Group();
    this.root.add(this.proceduralGroup);

    this.externalModel = null;
    this.mixer = null;

    // Estado de combate e IA
    this.active = false;
    this.hp = GAME_CONFIG.figue.maxHp;
    this.maxHp = GAME_CONFIG.figue.maxHp;
    this.rageMode = false;
    this.dying = false;
    this.deathTimer = 0;

    this.stunTimer = 0;
    this.flashStunTimer = 0;
    this.flashStunDuration = 5.0;
    this.repelTimer = 0;
    this.hitFlashTimer = 0;
    this.tpTimer = 14;
    this.roarTimer = 8;
    this.speechTimer = 5.5;
    this.walkCycle = 0;

    this.parts = {};
    this._centerPos = new THREE.Vector3();
    this._tempVec = new THREE.Vector3();

    this._buildGrotesqueProceduralModel();
    this._checkAndLoadExternalGLB();

    this.hide();
  }

  _buildGrotesqueProceduralModel() {
    const fleshMat = new THREE.MeshStandardMaterial({
      color: 0x161215,
      roughness: 0.78,
      metalness: 0.08,
    });
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xb9aa96,
      roughness: 0.65,
      metalness: 0.05,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.0, 0.12, 0.16),
    });
    const eyeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(5.2, 0.14, 0.2),
    });

    this.fleshMat = fleshMat;
    this.coreMat = coreMat;
    this.eyeMat = eyeMat;

    // ---- PERNAS INVERTIDAS E FINAS (Digitígradas) ----
    const createInvertedLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.28, 1.48, 0);

      // Coxa inclinada para trás
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.06, 0.84, 7), fleshMat);
      thigh.position.set(0, -0.36, -0.14);
      thigh.rotation.x = 0.36;
      thigh.castShadow = true;
      hip.add(thigh);

      // Joelho invertido ossudo
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 7), boneMat);
      knee.position.set(0, -0.74, -0.28);
      hip.add(knee);

      // Canela longa inclinada para frente
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.038, 0.84, 7), fleshMat);
      shin.position.set(0, -1.1, -0.06);
      shin.rotation.x = -0.34;
      shin.castShadow = true;
      hip.add(shin);

      // Garras do pé
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.24, 5), boneMat);
        claw.position.set(c * 0.055, -1.45, 0.16);
        claw.rotation.x = Math.PI / 2.2;
        hip.add(claw);
      }

      return hip;
    };

    this.parts.leftLeg = createInvertedLeg(-1);
    this.parts.rightLeg = createInvertedLeg(1);
    this.proceduralGroup.add(this.parts.leftLeg, this.parts.rightLeg);

    // ---- TRONCO ESQUELÉTICO CORCUNDA COM COSTELAS EXPOSTAS ----
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 1.48, 0);
    this.parts.torso = torsoGroup;
    this.proceduralGroup.add(torsoGroup);

    // Pelve esquelética
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.24, 8), fleshMat);
    pelvis.position.set(0, 0.08, 0);
    torsoGroup.add(pelvis);

    // Coluna arqueada (corcunda grotesca)
    for (let v = 0; v < 7; v++) {
      const t = v / 6;
      const vert = new THREE.Mesh(new THREE.SphereGeometry(0.075 - t * 0.01, 6, 6), boneMat);
      const curveZ = -Math.sin(t * Math.PI) * 0.24 + t * 0.18;
      vert.position.set(0, 0.22 + t * 0.96, curveZ);
      torsoGroup.add(vert);
    }

    // Tronco magro e corcunda
    const upperTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.15, 0.95, 8), fleshMat);
    upperTorso.position.set(0, 0.72, 0.04);
    upperTorso.rotation.x = 0.28;
    upperTorso.castShadow = true;
    torsoGroup.add(upperTorso);

    // Núcleo sombrio pulsante dentro da caixa torácica
    const heartCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 1), coreMat);
    heartCore.position.set(0, 0.78, 0.12);
    torsoGroup.add(heartCore);
    this.parts.heartCore = heartCore;

    // 5 pares de costelas ósseas expostas curvando para frente
    for (let r = 0; r < 5; r++) {
      const ribRadius = 0.22 + Math.sin((r / 4) * Math.PI) * 0.09;
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(ribRadius, 0.022, 6, 12, Math.PI * 1.42),
        boneMat
      );
      rib.position.set(0, 0.44 + r * 0.15, 0.05 + r * 0.025);
      rib.rotation.x = Math.PI / 2 + 0.22;
      rib.rotation.z = -Math.PI * 0.71;
      torsoGroup.add(rib);
    }

    // Ombros largos e deformados
    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.28), fleshMat);
    shoulders.position.set(0, 1.15, 0.16);
    shoulders.rotation.z = 0.07; // assimetria inquietante
    shoulders.castShadow = true;
    torsoGroup.add(shoulders);

    // ---- BRAÇOS ABSURDAMENTE LONGOS COM GARRAS ÓSSEAS ----
    const createLongArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.48, 1.14, 0.16);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.046, 0.96, 7), fleshMat);
      upperArm.position.set(side * 0.06, -0.46, 0.06);
      upperArm.rotation.z = side * 0.12;
      upperArm.rotation.x = -0.14;
      upperArm.castShadow = true;
      shoulder.add(upperArm);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), boneMat);
      elbow.position.set(side * 0.12, -0.92, 0.12);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.032, 1.05, 7), fleshMat);
      forearm.position.set(side * 0.1, -1.4, 0.28);
      forearm.rotation.x = -0.32;
      forearm.castShadow = true;
      shoulder.add(forearm);

      // Palma + 4 garras ósseas compridas
      const hand = new THREE.Group();
      hand.position.set(side * 0.09, -1.88, 0.44);
      shoulder.add(hand);

      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.06), fleshMat);
      hand.add(palm);

      for (let g = 0; g < 4; g++) {
        const offset = (g - 1.5) * 0.036;
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.38 + (g % 2) * 0.08, 5), boneMat);
        claw.position.set(offset, -0.22, 0.06);
        claw.rotation.x = Math.PI + 0.36;
        hand.add(claw);
      }

      return shoulder;
    };

    this.parts.leftArm = createLongArm(-1);
    this.parts.rightArm = createLongArm(1);
    torsoGroup.add(this.parts.leftArm, this.parts.rightArm);

    // ---- PESCOÇO TORTO + CABEÇA COM O_Boss.png + MANDÍBULA ESCANCARADA ----
    const neckPivot = new THREE.Group();
    neckPivot.position.set(0, 1.24, 0.22);
    this.parts.neckPivot = neckPivot;
    torsoGroup.add(neckPivot);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.34, 7), fleshMat);
    neck.position.set(0, 0.12, 0.06);
    neck.rotation.x = 0.36;
    neck.rotation.z = 0.16;
    neckPivot.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.set(0.04, 0.38, 0.18);
    this.parts.headGroup = headGroup;
    neckPivot.add(headGroup);

    // Crânio alongado escuro por trás da face
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), fleshMat);
    cranium.scale.set(0.95, 1.26, 0.98);
    cranium.castShadow = true;
    headGroup.add(cranium);

    // Rosto com textura de O_Boss.png integrada à frente do crânio
    const texLoader = new THREE.TextureLoader();
    const faceTex = texLoader.load(GAME_CONFIG.assets.bossImage);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.58,
      metalness: 0.06,
      emissive: new THREE.Color(0x28060a),
      emissiveIntensity: 0.65,
    });
    const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.68), faceMat);
    facePlane.position.set(0, 0.04, 0.315);
    headGroup.add(facePlane);

    // Mandíbula escancarada abaixo do rosto com dentes pontiagudos
    const jawGroup = new THREE.Group();
    jawGroup.position.set(0, -0.22, 0.18);
    this.parts.jaw = jawGroup;
    headGroup.add(jawGroup);

    const mouthVoid = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.24, 0.22),
      new THREE.MeshBasicMaterial({ color: 0x050102 })
    );
    mouthVoid.position.set(0, -0.04, 0.02);
    jawGroup.add(mouthVoid);

    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.26), fleshMat);
    lowerJaw.position.set(0, -0.17, 0.06);
    lowerJaw.rotation.x = 0.24;
    jawGroup.add(lowerJaw);

    for (let t = -3; t <= 3; t++) {
      const toothUp = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.08, 4), boneMat);
      toothUp.position.set(t * 0.042, 0.04, 0.14);
      toothUp.rotation.x = Math.PI;
      jawGroup.add(toothUp);

      const toothDown = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.075, 4), boneMat);
      toothDown.position.set(t * 0.04, -0.11, 0.15);
      jawGroup.add(toothDown);
    }

    // Olhos vermelhos incandescentes + halos aditivos (Bloom na neblina!)
    const eyeGeo = new THREE.SphereGeometry(0.042, 8, 8);
    for (const sx of [-0.105, 0.105]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx, 0.11, 0.33);
      headGroup.add(eye);

      const eyeHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.glowSprite,
          color: 0xff1628,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      eyeHalo.position.set(sx, 0.11, 0.37);
      eyeHalo.scale.set(0.52, 0.52, 1);
      headGroup.add(eyeHalo);
    }
  }

  _checkAndLoadExternalGLB() {
    // Só solicita ./assets/models/figue.glb se o arquivo existir no projeto (zero 404 no console!)
    const shouldTry =
      (typeof __HAS_FIGUE_GLB__ !== 'undefined' && __HAS_FIGUE_GLB__) ||
      Boolean(window.__FIGUE_MODEL_URL__);

    if (!shouldTry) return;
    const url = window.__FIGUE_MODEL_URL__ || GAME_CONFIG.assets.figueModel;
    this.loadExternalModel(url);
  }

  loadExternalModel(url = GAME_CONFIG.assets.figueModel) {
    const loader = new GLTFLoader();
    loader.load(
      url,
      (gltf) => {
        if (this.externalModel) {
          this.root.remove(this.externalModel);
        }
        const model = gltf.scene;
        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        // Normaliza altura do GLB para ~3.3m
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);
        if (size.y > 0.01) {
          const scale = GAME_CONFIG.figue.height / size.y;
          model.scale.setScalar(scale);
        }

        this.externalModel = model;
        this.proceduralGroup.visible = false;
        this.root.add(model);

        if (gltf.animations && gltf.animations.length > 0) {
          this.mixer = new THREE.AnimationMixer(model);
          const action = this.mixer.clipAction(gltf.animations[0]);
          action.play();
        }
      },
      undefined,
      () => {
        // Fallback silencioso para o modelo procedural grotesco
        this.proceduralGroup.visible = true;
      }
    );
  }

  isAlive() {
    return this.active && !this.dying && this.hp > 0;
  }

  getCenterPosition() {
    this._centerPos.set(
      this.root.position.x,
      this.root.position.y + 1.95,
      this.root.position.z
    );
    return this._centerPos;
  }

  getDistanceTo(pos) {
    if (!this.active) return 999;
    return Math.hypot(this.root.position.x - pos.x, this.root.position.z - pos.z);
  }

  hide() {
    this.active = false;
    this.root.visible = false;
    this.root.position.set(0, -30, 0);
    if (this.auraLight) {
      this.auraLight.intensity = 0;
    }
  }

  spawnForCutscene(x, y, z, rotY = Math.PI) {
    this.active = false;
    this.dying = false;
    this.root.visible = true;
    this.root.position.set(x, y, z);
    this.root.rotation.set(0, rotY, 0);
    this.root.scale.setScalar(1);
    if (this.auraLight) {
      this.auraLight.position.set(x, y + 2.2, z);
      this.auraLight.intensity = 18;
    }
  }

  resetForGameplay(playerPos) {
    this.active = true;
    this.dying = false;
    this.deathTimer = 0;
    this.rageMode = false;
    this.hp = this.maxHp;
    this.stunTimer = 0;
    this.flashStunTimer = 0;
    this.flashStunDuration = 5.0;
    this.repelTimer = 0;
    this.hitFlashTimer = 0;
    this.tpTimer = 18;
    this.roarTimer = 7;
    this.speechTimer = 4.5;

    this.root.visible = true;
    this.root.rotation.set(0, 0, 0);
    this.root.scale.setScalar(1);

    // Começa espreitando longe na floresta
    const angle = -0.35;
    const dist = 42;
    this.root.position.set(
      THREE.MathUtils.clamp(playerPos.x + Math.cos(angle) * dist, -58, 58),
      0,
      THREE.MathUtils.clamp(playerPos.z + Math.sin(angle) * dist, -58, 58)
    );
  }

  repelFromRitual(originPos) {
    this.rageMode = true;
    this.repelTimer = GAME_CONFIG.figue.ritualRepelDuration;
    this.stunTimer = 0;

    // Empurra o Figue para longe do Altar para dar fôlego ao ritual
    const dx = this.root.position.x - originPos.x;
    const dz = this.root.position.z - originPos.z;
    const angle = Math.hypot(dx, dz) > 0.1 ? Math.atan2(dz, dx) : Math.random() * Math.PI * 2;
    const dist = GAME_CONFIG.figue.ritualRepelDistance;
    const limit = GAME_CONFIG.world.mapLimit - 4;
    this.root.position.set(
      THREE.MathUtils.clamp(originPos.x + Math.cos(angle) * dist, -limit, limit),
      0,
      THREE.MathUtils.clamp(originPos.z + Math.sin(angle) * dist, -limit, limit)
    );
  }

  applyFlashStun(duration = 5.0, audio = null, pan = 0) {
    if (!this.isAlive()) return;
    this.flashStunDuration = duration;
    this.flashStunTimer = duration;
    this.hitFlashTimer = 0.35;
    audio?.playMonsterStunnedScream(pan);
  }

  takeHit(fromPos, audio) {
    if (!this.isAlive()) return false;

    this.hp = Math.max(0, this.hp - 1);
    this.hitFlashTimer = 0.28;
    this.stunTimer = GAME_CONFIG.figue.stunDuration;
    audio?.playFigueHit();

    // Empurrão para trás na direção oposta ao jogador
    const dx = this.root.position.x - fromPos.x;
    const dz = this.root.position.z - fromPos.z;
    const len = Math.max(0.001, Math.hypot(dx, dz));
    const limit = GAME_CONFIG.world.mapLimit - 3;
    this.root.position.x = THREE.MathUtils.clamp(
      this.root.position.x + (dx / len) * GAME_CONFIG.figue.knockbackDistance,
      -limit,
      limit
    );
    this.root.position.z = THREE.MathUtils.clamp(
      this.root.position.z + (dz / len) * GAME_CONFIG.figue.knockbackDistance,
      -limit,
      limit
    );

    if (this.hp <= 0) {
      this.dying = true;
      this.deathTimer = 0;
      return true;
    }
    return false;
  }

  animateCutscenePose(dt, time, lungeFactor = 0) {
    if (this.mixer) this.mixer.update(dt);
    this._animateProcedural(dt, time, 0.9, lungeFactor > 0.05 ? 1.8 : 0.0, lungeFactor);
    if (this.auraLight) {
      this.auraLight.position.set(this.root.position.x, this.root.position.y + 2.3, this.root.position.z);
      this.auraLight.intensity = 18 + lungeFactor * 22;
    }
  }

  _computeStereoPan(playerPos, playerYaw) {
    const dx = this.root.position.x - playerPos.x;
    const dz = this.root.position.z - playerPos.z;
    const len = Math.max(0.001, Math.hypot(dx, dz));
    const rightX = Math.cos(playerYaw);
    const rightZ = -Math.sin(playerYaw);
    return THREE.MathUtils.clamp((dx / len) * rightX + (dz / len) * rightZ, -0.92, 0.92);
  }

  update(dt, time, playerPos, playerYaw, aggression, audio) {
    if (!this.active) return { caughtPlayer: false, deathFinished: false };

    if (this.mixer) {
      this.mixer.timeScale = this.flashStunTimer > 0 ? 0.15 : 1.0;
      this.mixer.update(dt);
    }

    // Animação de queda após derrota
    if (this.dying) {
      this.deathTimer += dt;
      const t = Math.min(1, this.deathTimer / 1.35);
      const eased = t * t;
      this.root.rotation.x = -eased * (Math.PI / 2 - 0.12);
      this.root.position.y = -eased * 0.45;
      if (this.auraLight) {
        this.auraLight.intensity = Math.max(0, (1 - t) * 4.5);
      }
      return { caughtPlayer: false, deathFinished: this.deathTimer >= 1.5 };
    }

    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
    if (this.repelTimer > 0) this.repelTimer = Math.max(0, this.repelTimer - dt);

    const dx = playerPos.x - this.root.position.x;
    const dz = playerPos.z - this.root.position.z;
    const dist = Math.hypot(dx, dz);

    // =========================================================================
    // ESTADO DE STUN DE 5 SEGUNDOS (Clarão Tático [Q] / Clique Dir.)
    // =========================================================================
    if (this.flashStunTimer > 0) {
      this.flashStunTimer = Math.max(0, this.flashStunTimer - dt);
      this._animateStunnedPose(time);

      // Aura falha e enfraquece enquanto está cegado
      if (this.auraLight) {
        this.auraLight.position.set(this.root.position.x, this.root.position.y + 2.25, this.root.position.z);
        const sputter = Math.sin(time * 32) > 0.1 ? 1.0 : 0.25;
        this.auraLight.intensity = 6.5 * sputter + (this.hitFlashTimer > 0 ? 28 : 0);
      }

      if (this.fleshMat) {
        this.fleshMat.emissive.setHex(0x6488b5);
        this.fleshMat.emissiveIntensity = 0.22 + Math.abs(Math.sin(time * 14)) * 0.28;
      }

      return { caughtPlayer: false, deathFinished: false };
    }

    // Restaura brilho pleno dos olhos após sair do stun
    if (this.eyeMat) {
      this.eyeMat.color.setRGB(5.2, 0.14, 0.2);
    }

    // Olha sempre para o Thaian
    const targetYaw = Math.atan2(dx, dz);
    this.root.rotation.y = targetYaw;

    // Movimento ou atordoamento leve (tiro / repulsão do ritual)
    let moveFactor = 0;
    if (this.stunTimer <= 0 && this.repelTimer <= 0) {
      const speed = aggression.speed * (this.rageMode ? 1.05 : 1.0);
      if (dist > 0.05) {
        this.root.position.x += (dx / dist) * speed * dt;
        this.root.position.z += (dz / dist) * speed * dt;
        moveFactor = speed / 4.2;
      }

      // Teleporte sorrateiro fora da visão próxima
      this.tpTimer -= dt;
      if (this.tpTimer <= 0) {
        const didTeleport = this._trySneakyTeleport(playerPos, playerYaw, aggression, dist);
        this.tpTimer = didTeleport ? aggression.tpCooldown : 3.5;
        if (didTeleport) {
          const pan = this._computeStereoPan(playerPos, playerYaw);
          audio?.playMonsterStrangeSpeech({
            intensity: 0.55 + aggression.twitch * 0.35,
            pan,
            urgent: this.rageMode,
          });
        }
      }

      // Fala perturbadora do Figue em língua estranha (com panorâmica estéreo 3D!)
      this.speechTimer -= dt;
      if (this.speechTimer <= 0 && dist < 44) {
        const proximity = 1 - THREE.MathUtils.clamp(dist / 44, 0, 1);
        const pan = this._computeStereoPan(playerPos, playerYaw);
        audio?.playMonsterStrangeSpeech({
          intensity: 0.25 + proximity * 0.72,
          pan,
          urgent: this.rageMode || dist < 14,
        });
        this.speechTimer = Math.max(4.2, 10.5 - aggression.twitch * 5.2) + Math.random() * 3.5;
      }

      // Rugido ocasional quando está bem próximo
      this.roarTimer -= dt;
      if (this.roarTimer <= 0 && dist < 22) {
        audio?.playFigueRoar(0.4 + (1 - dist / 22) * 0.55);
        this.roarTimer = 8.5 + Math.random() * 6;
      }
    }

    // Atualiza animações procedurais grotescas
    this._animateProcedural(dt, time, aggression.twitch, moveFactor, 0);

    // Atualiza a luz permanente de aura do Figue (apenas position e intensity, unidades físicas r170!)
    if (this.auraLight) {
      this.auraLight.position.set(this.root.position.x, this.root.position.y + 2.25, this.root.position.z);
      const baseAura = this.rageMode ? 32 : 9 + aggression.twitch * 16;
      const pulse = 0.85 + Math.sin(time * (5 + aggression.twitch * 7)) * 0.2;
      this.auraLight.intensity = baseAura * pulse + (this.hitFlashTimer > 0 ? 35 : 0);
    }

    // Flash visual ao levar tiro
    if (this.fleshMat) {
      if (this.hitFlashTimer > 0) {
        this.fleshMat.emissive.setHex(0x8a1018);
        this.fleshMat.emissiveIntensity = (this.hitFlashTimer / 0.28) * 1.4;
      } else {
        this.fleshMat.emissive.setHex(0x000000);
        this.fleshMat.emissiveIntensity = 0;
      }
    }

    const caughtPlayer =
      this.flashStunTimer <= 0 &&
      this.stunTimer <= 0 &&
      this.repelTimer <= 0 &&
      dist <= GAME_CONFIG.figue.catchDistance;

    return { caughtPlayer, deathFinished: false };
  }

  _animateStunnedPose(time) {
    const elapsed = this.flashStunDuration - this.flashStunTimer;
    const remaining = this.flashStunTimer;

    // Peso suave de recuperação nos últimos 0.8s (aviso visual de que vai voltar a correr)
    const recover = remaining < 0.8 ? 1 - remaining / 0.8 : 0;
    const impact = elapsed < 0.45 ? 1 - elapsed / 0.45 : 0;
    const hold = 1 - recover;

    const shiver = Math.sin(time * 28) * 0.08 * hold;
    const sway = Math.sin(time * 5.2) * 0.14 * hold;

    // Pernas cravadas e levemente dobradas pelo impacto
    if (this.parts.leftLeg && this.parts.rightLeg) {
      this.parts.leftLeg.rotation.x = 0.18 * hold;
      this.parts.rightLeg.rotation.x = -0.14 * hold;
    }

    // Tronco recua no impacto, depois se curva para frente tremendo e cobrindo o rosto
    if (this.parts.torso) {
      this.parts.torso.position.y = 1.48 - 0.14 * hold + Math.abs(Math.sin(time * 16)) * 0.03 * hold;
      this.parts.torso.rotation.x = (-0.36 * impact) + (0.34 * (1 - impact) * hold) + (0.14 * recover);
      this.parts.torso.rotation.z = sway + shiver;
    }

    // Braços longos erguidos na frente do rosto protegendo os olhos do clarão
    if (this.parts.leftArm && this.parts.rightArm) {
      const shieldX = THREE.MathUtils.lerp(-2.35, -0.38, recover) + impact * 0.65;
      const shieldZ = THREE.MathUtils.lerp(0.62, -0.14, recover);
      this.parts.leftArm.rotation.x = shieldX + Math.sin(time * 19) * 0.12 * hold;
      this.parts.rightArm.rotation.x = shieldX + Math.cos(time * 21) * 0.12 * hold;
      this.parts.leftArm.rotation.z = shieldZ + shiver;
      this.parts.rightArm.rotation.z = -shieldZ - shiver;
    }

    // Pescoço e cabeça sacudindo violentamente em espasmos de dor
    if (this.parts.neckPivot && this.parts.headGroup) {
      this.parts.neckPivot.rotation.z = 0.25 * hold + Math.sin(time * 34) * 0.22 * hold;
      this.parts.neckPivot.rotation.y = Math.sin(time * 15) * 0.42 * hold;
      this.parts.headGroup.rotation.x = (-0.42 * impact) + (0.28 * (1 - impact) * hold);
    }

    // Mandíbula escancarada gritando em agonia
    if (this.parts.jaw) {
      this.parts.jaw.rotation.x = 0.46 * hold + Math.abs(Math.sin(time * 22)) * 0.2 * hold + 0.16 * recover;
    }

    // Olhos vermelhos piscam fracos/cegos durante o stun e reacendem na recuperação
    if (this.eyeMat) {
      const eyePower = recover > 0
        ? THREE.MathUtils.lerp(0.9, 5.2, recover)
        : (Math.sin(time * 36) > 0.25 ? 1.1 : 0.22);
      this.eyeMat.color.setRGB(eyePower, 0.14 + (1 - recover) * 0.25, 0.2 + (1 - recover) * 0.3);
    }

    if (this.parts.heartCore) {
      const beat = 1 + Math.sin(time * 18) * 0.28 * hold;
      this.parts.heartCore.scale.setScalar(beat);
    }
  }

  _trySneakyTeleport(playerPos, playerYaw, aggression, currentDist) {
    // Só teleporta se estiver longe demais ou fora do cone de visão próximo
    const fwdX = -Math.sin(playerYaw);
    const fwdZ = -Math.cos(playerYaw);
    const toFigueX = (this.root.position.x - playerPos.x) / Math.max(0.001, currentDist);
    const toFigueZ = (this.root.position.z - playerPos.z) / Math.max(0.001, currentDist);
    const facingDot = fwdX * toFigueX + fwdZ * toFigueZ;

    // Se o jogador está olhando diretamente para ele de perto, não teleporta na frente da câmera
    if (currentDist < 22 && facingDot > 0.55) {
      return false;
    }

    // Escolhe ângulo atrás ou nos flancos do Thaian
    const behindYaw = playerYaw + Math.PI + (Math.random() - 0.5) * 1.85;
    const tpDist = THREE.MathUtils.lerp(aggression.tpMinDist, aggression.tpMaxDist, Math.random());
    const limit = GAME_CONFIG.world.mapLimit - 4;
    const nx = THREE.MathUtils.clamp(playerPos.x - Math.sin(behindYaw) * tpDist, -limit, limit);
    const nz = THREE.MathUtils.clamp(playerPos.z - Math.cos(behindYaw) * tpDist, -limit, limit);

    // Garante que não teleporte colado no jogador
    if (Math.hypot(nx - playerPos.x, nz - playerPos.z) < 12) {
      return false;
    }

    this.root.position.set(nx, 0, nz);
    return true;
  }

  _animateProcedural(dt, time, twitchLevel, moveFactor, lungeFactor) {
    this.walkCycle += dt * (3.5 + moveFactor * 4.5);

    const stride = Math.sin(this.walkCycle) * Math.min(0.65, moveFactor * 0.42);
    if (this.parts.leftLeg && this.parts.rightLeg) {
      this.parts.leftLeg.rotation.x = stride;
      this.parts.rightLeg.rotation.x = -stride;
    }

    if (this.parts.torso) {
      const hunchBob = Math.abs(Math.sin(this.walkCycle)) * 0.1 * Math.min(1, moveFactor);
      this.parts.torso.position.y = 1.48 + hunchBob;
      this.parts.torso.rotation.x = 0.14 + lungeFactor * 0.45 + (this.stunTimer > 0 ? -0.32 : 0);
      this.parts.torso.rotation.z = Math.sin(this.walkCycle * 0.5) * 0.08;
    }

    if (this.parts.leftArm && this.parts.rightArm) {
      const reach = -0.35 - lungeFactor * 1.15 - (this.rageMode ? 0.35 : 0);
      this.parts.leftArm.rotation.x = reach - stride * 0.7;
      this.parts.rightArm.rotation.x = reach + stride * 0.7;
      this.parts.leftArm.rotation.z = -0.14 - Math.sin(time * 9) * 0.06 * twitchLevel;
      this.parts.rightArm.rotation.z = 0.14 + Math.cos(time * 10.5) * 0.06 * twitchLevel;
    }

    // Pescoço torto com tremor espasmódico progressivo
    if (this.parts.neckPivot && this.parts.headGroup) {
      const spasm =
        Math.sin(time * (26 + twitchLevel * 28)) *
        Math.cos(time * 17.3) *
        (0.06 + twitchLevel * 0.24);
      const jerk =
        Math.sin(time * 7.1) > 0.84 - twitchLevel * 0.22
          ? (Math.random() - 0.5) * 0.45 * twitchLevel
          : 0;
      this.parts.neckPivot.rotation.z = 0.18 + spasm + jerk;
      this.parts.neckPivot.rotation.y = spasm * 0.75;
      this.parts.headGroup.rotation.x = Math.sin(time * 5.2) * 0.08 - lungeFactor * 0.25;
    }

    // Mandíbula escancarada tremendo
    if (this.parts.jaw) {
      const open = 0.18 + Math.abs(Math.sin(time * (4 + twitchLevel * 8))) * 0.22 + lungeFactor * 0.35;
      this.parts.jaw.rotation.x = open;
    }

    if (this.parts.heartCore) {
      const beat = 1 + Math.sin(time * (5 + twitchLevel * 8)) * 0.22;
      this.parts.heartCore.scale.setScalar(beat);
    }
  }
}
