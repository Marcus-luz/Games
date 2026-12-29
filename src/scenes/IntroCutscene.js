import * as THREE from 'three';
import { GAME_CONFIG } from '../config/gameConfig.js';

export class IntroCutscene {
  constructor(scene, camera, headlight, flashlight, figueMonster, audio, ui) {
    this.scene = scene;
    this.camera = camera;
    this.headlight = headlight;
    this.flashlight = flashlight;
    this.figue = figueMonster;
    this.audio = audio;
    this.ui = ui;

    this.active = false;
    this.elapsed = 0;
    this.duration = 13.2;
    this.fade = 0;
    this.danger = 0;

    this._radioPlayed = false;
    this._figueSpoke = false;
    this._braked = false;
    this._roared = false;
    this._crashed = false;
    this._wokeUp = false;
    this._torchClicked = false;

    this.carRig = this._buildFirstPersonCarInterior();
    this.carRig.visible = false;
    this.scene.add(this.carRig);
  }

  _buildFirstPersonCarInterior() {
    const rig = new THREE.Group();

    const darkInterior = new THREE.MeshStandardMaterial({
      color: 0x161920,
      roughness: 0.82,
      metalness: 0.25,
    });
    const hoodMat = new THREE.MeshStandardMaterial({
      color: 0x223044,
      roughness: 0.42,
      metalness: 0.58,
    });
    const dashGlow = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.35, 1.55, 0.92),
    });
    const radioGlow = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.8, 0.95, 0.28),
    });
    const warnGlow = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.8, 0.18, 0.16),
    });
    this.warnGlowMat = warnGlow;

    // Painel frontal detalhado
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.44, 0.62), darkInterior);
    dash.position.set(0, 0.92, -0.78);
    rig.add(dash);

    // Visor do velocímetro brilhante
    const cluster = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.14), dashGlow);
    cluster.position.set(-0.34, 1.03, -0.465);
    rig.add(cluster);

    // Rádio central (88.7 FM)
    const radio = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.085), radioGlow);
    radio.position.set(0.08, 0.98, -0.465);
    rig.add(radio);
    this.radioGlowMat = radioGlow;

    // Luz de alerta vermelha piscante
    const warn = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.055), warnGlow);
    warn.position.set(0.34, 1.03, -0.465);
    rig.add(warn);

    // Volante
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(-0.34, 0.99, -0.41);
    wheelGroup.rotation.x = -0.35;
    rig.add(wheelGroup);
    this.steeringWheel = wheelGroup;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 8, 22), darkInterior);
    wheelGroup.add(rim);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.038, 0.03), darkInterior);
    wheelGroup.add(spoke);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 10), darkInterior);
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(hub);

    // Capô visível através do para-brisa
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.16, 1.7), hoodMat);
    hood.position.set(0, 0.88, -1.9);
    hood.rotation.x = 0.05;
    rig.add(hood);

    // Limpadores de para-brisa animados
    this.wipers = [];
    const wiperMat = new THREE.MeshStandardMaterial({ color: 0x0d0f14, roughness: 0.7 });
    for (const wx of [-0.42, 0.16]) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, 1.13, -0.96);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.56, 0.022), wiperMat);
      blade.position.y = 0.28;
      pivot.add(blade);
      rig.add(pivot);
      this.wipers.push(pivot);
    }

    // Colunas A (laterais do para-brisa) e teto
    for (const sx of [-0.85, 0.85]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.94, 0.12), darkInterior);
      pillar.position.set(sx, 1.48, -0.82);
      pillar.rotation.x = 0.48;
      rig.add(pillar);
    }

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.08, 1.48), darkInterior);
    roof.position.set(0, 1.84, -0.15);
    rig.add(roof);

    // Retrovisor central com pingente balançando
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.075, 0.04), darkInterior);
    mirror.position.set(0, 1.65, -0.76);
    rig.add(mirror);

    const charmPivot = new THREE.Group();
    charmPivot.position.set(0, 1.61, -0.76);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.11, 5), wiperMat);
    cord.position.y = -0.055;
    const tag = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.065, 0.008),
      new THREE.MeshStandardMaterial({ color: 0xb02832, roughness: 0.7 })
    );
    tag.position.y = -0.13;
    charmPivot.add(cord, tag);
    rig.add(charmPivot);
    this.charmPivot = charmPivot;

    // Dois cones volumétricos dos faróis rasgando a neblina (ZERO luz extra!)
    const beamGeo = new THREE.ConeGeometry(2.6, 20, 16, 1, true);
    beamGeo.translate(0, -10, 0);
    beamGeo.rotateX(Math.PI / 2);
    this.headlightBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3d0,
      transparent: true,
      opacity: 0.095,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.headlightBeams = [];
    for (const bx of [-0.66, 0.66]) {
      const cone = new THREE.Mesh(beamGeo, this.headlightBeamMat);
      cone.position.set(bx, 0.74, -2.72);
      rig.add(cone);
      this.headlightBeams.push(cone);
    }

    return rig;
  }

  start() {
    this.active = true;
    this.elapsed = 0;
    this.fade = 1.0;
    this.danger = 0.12;
    this._radioPlayed = false;
    this._figueSpoke = false;
    this._braked = false;
    this._roared = false;
    this._crashed = false;
    this._wokeUp = false;
    this._torchClicked = false;

    this.carRig.visible = true;
    this.carRig.rotation.set(0, 0, 0);
    const roadX = GAME_CONFIG.world.roadX;
    this.carRig.position.set(roadX, 0, 74);

    // Figue emerge da beira da mata para o meio do asfalto
    this.figue.spawnForCutscene(roadX + 3.2, 0, 4, 0);

    this.ui.showCutsceneOverlay(true);
    this.ui.setCutsceneSubtitle('03:14 — KM 47. O sinal do celular caiu e o rádio só chia...');
    this.ui.setCrackedGlass(false);
    if (this.flashlight) this.flashlight.intensity = 0;
    this.audio.startCarEngine();
  }

  stop() {
    this.active = false;
    this.carRig.visible = false;
    this.fade = 0;
    this.danger = 0;
    this.audio.stopCarEngine();
    this.ui.showCutsceneOverlay(false);
    this.ui.setCutsceneSubtitle('');
    this.ui.setCrackedGlass(false);
    if (this.headlight) {
      this.headlight.intensity = 0;
    }
  }

  update(dt, time, engine) {
    if (!this.active) return false;
    this.elapsed += dt;
    const t = this.elapsed;
    const roadX = GAME_CONFIG.world.roadX;

    // Anima limpadores de para-brisa e pingente enquanto o carro está inteiro
    if (t < 7.4) {
      const wiperSpeed = t > 5.8 ? 8.5 : 3.2;
      const sweep = Math.sin(t * wiperSpeed) * 0.72 - 0.15;
      for (const w of this.wipers) w.rotation.z = sweep;
      if (this.charmPivot) {
        this.charmPivot.rotation.z = Math.sin(t * 2.4) * 0.14 + (t > 5.8 ? 0.5 : 0);
      }
      // LED de alerta pisca rápido quando o Figue aparece
      const warnOn = t > 3.5 ? (Math.sin(t * 24) > 0 ? 1 : 0.15) : (Math.sin(t * 5) > 0.3 ? 1 : 0.2);
      this.warnGlowMat.color.setRGB(2.8 * warnOn, 0.18 * warnOn, 0.16 * warnOn);
    }

    // =========================================================================
    // BEAT 1 (0.0s - 3.5s): Dirigindo à noite na estrada velha + estática no rádio
    // =========================================================================
    if (t < 3.5) {
      this.fade = Math.max(0, 1 - t / 0.9);
      const p = t / 3.5;
      const carZ = THREE.MathUtils.lerp(74, 34, p);
      this.carRig.position.set(roadX, 0, carZ);
      this.carRig.rotation.set(0, 0, Math.sin(t * 8) * 0.004);

      if (this.steeringWheel) {
        this.steeringWheel.rotation.z = Math.sin(t * 1.3) * 0.08;
      }

      const vib = Math.sin(t * 34) * 0.007;
      this.camera.position.set(roadX - 0.34, 1.38 + vib, carZ - 0.08);
      this.camera.rotation.set(-0.02 + vib * 0.35, 0, 0, 'YXZ');

      // Estática súbita no rádio e piscada breve do farol em 1.8s
      if (t > 1.8 && !this._radioPlayed) {
        this._radioPlayed = true;
        this.audio.playRadioStatic();
        this.ui.setCutsceneSubtitle('« ...khzzzt... NÃO PARE O CARRO... khzzzt... »');
      }

      const radioGlitch = t > 1.8 && t < 2.35 && Math.sin(t * 48) > 0.2 ? 0.35 : 1.0;
      if (this.headlight) {
        this.headlight.position.set(roadX, 1.08, carZ - 2.3);
        this.headlight.target.position.set(roadX, 0.8, carZ - 32);
        this.headlight.intensity = 145 * radioGlitch;
      }
      this.headlightBeamMat.opacity = 0.095 * radioGlitch;

      this.audio.updateCarEngine(1.0);
      this.danger = 0.12 + (t > 1.8 ? 0.12 : 0);
      this.figue.animateCutscenePose(dt, time, 0);
    }
    // =========================================================================
    // BEAT 2 (3.5s - 5.8s): O Figue entra no meio da estrada e fala língua estranha!
    // =========================================================================
    else if (t < 5.8) {
      const p = (t - 3.5) / 2.3;
      const carZ = THREE.MathUtils.lerp(34, 15.5, p);
      this.carRig.position.set(roadX, 0, carZ);

      // Figue caminha lentamente da borda até o centro da faixa sob os faróis
      const figueX = THREE.MathUtils.lerp(roadX + 3.2, roadX, Math.min(1, p * 1.45));
      this.figue.root.position.set(figueX, 0, 4);
      this.figue.animateCutscenePose(dt, time, 0.15);

      if (t > 3.6 && t < 4.3) {
        this.ui.setCutsceneSubtitle('Espera... o que é aquilo parado no meio da estrada?!');
      }

      if (t > 4.25 && !this._figueSpoke) {
        this._figueSpoke = true;
        this.audio.playMonsterStrangeSpeech({ intensity: 0.92, pan: 0, urgent: false });
        this.ui.setCutsceneSubtitle('« Kha’vorn... zra’thul... Thaian... »');
      }

      const tremor = p * 0.015;
      this.camera.position.set(
        roadX - 0.34 + (Math.random() - 0.5) * tremor,
        1.38 + (Math.random() - 0.5) * tremor,
        carZ - 0.08
      );
      this.camera.rotation.set(-0.01, (Math.random() - 0.5) * tremor, 0, 'YXZ');

      const strobe = t > 4.6 && Math.sin(t * 36) > 0.55 ? 0.3 : 1.0;
      if (this.headlight) {
        this.headlight.position.set(roadX, 1.08, carZ - 2.3);
        this.headlight.target.position.set(roadX, 1.05, carZ - 24);
        this.headlight.intensity = 155 * strobe;
      }
      this.headlightBeamMat.opacity = 0.11 * strobe;

      this.audio.updateCarEngine(1.0 - p * 0.25);
      this.danger = 0.28 + p * 0.45;
    }
    // =========================================================================
    // BEAT 3 (5.8s - 7.4s): Freada brusca + salto do Figue direto no para-brisa!
    // =========================================================================
    else if (t < 7.4) {
      if (!this._braked) {
        this._braked = true;
        this.audio.playBrakeScreech();
        this.audio.updateCarEngine(0.32);
        this.ui.setCutsceneSubtitle('NÃO!! SAI DA FRENTE!!');
      }
      if (t > 6.1 && !this._roared) {
        this._roared = true;
        this.audio.playFigueRoar(1.0);
        this.audio.playMonsterStrangeSpeech({ intensity: 1.0, pan: 0, urgent: true });
      }

      const p = (t - 5.8) / 1.6;
      const eased = p * p;

      const carZ = THREE.MathUtils.lerp(15.5, 11.4, p);
      this.carRig.position.set(roadX, 0, carZ);
      this.carRig.rotation.x = -0.045 * Math.sin(p * Math.PI); // carro mergulha na freada

      if (this.steeringWheel) {
        this.steeringWheel.rotation.z = -p * 1.65;
      }

      // Figue corre e salta direto no vidro dianteiro
      const figueZ = THREE.MathUtils.lerp(4.0, carZ - 1.32, eased);
      const figueY = Math.sin(p * Math.PI) * 1.18 - (p > 0.65 ? (p - 0.65) * 2.1 : 0);
      this.figue.root.position.set(roadX - 0.24 * eased, Math.max(-0.5, figueY), figueZ);
      this.figue.root.rotation.set(eased * 0.44, 0, 0);
      this.figue.animateCutscenePose(dt, time, 1.0);

      const shake = 0.015 + p * 0.055;
      this.camera.position.set(
        roadX - 0.34 + (Math.random() - 0.5) * shake,
        1.38 + (Math.random() - 0.5) * shake,
        carZ - 0.08
      );
      this.camera.rotation.set(
        0.04 * p + (Math.random() - 0.5) * shake,
        (Math.random() - 0.5) * shake,
        -0.08 * p,
        'YXZ'
      );

      const strobe = Math.sin(t * 58) > -0.35 ? 1.0 : 0.2;
      if (this.headlight) {
        this.headlight.position.set(roadX, 1.08, carZ - 2.3);
        this.headlight.target.position.set(roadX, 1.2, carZ - 14);
        this.headlight.intensity = 165 * strobe;
      }
      this.headlightBeamMat.opacity = 0.12 * strobe;

      this.danger = 0.72 + p * 0.28;
    }
    // =========================================================================
    // BEAT 4 (7.4s - 10.1s): IMPACTO! Vidro trincado, capotamento e fade preto
    // =========================================================================
    else if (t < 10.1) {
      if (!this._crashed) {
        this._crashed = true;
        this.audio.stopCarEngine();
        this.audio.playCarCrashAndGlass();
        this.audio.playEarRinging();
        this.ui.setCrackedGlass(true);
        this.ui.setCutsceneSubtitle('');
        engine.triggerDamageFlash(0.88);
      }

      const p = (t - 7.4) / 2.7;
      const roll = p * Math.PI * 1.22;
      const yawSpin = p * 1.05;

      this.carRig.position.set(roadX + p * 4.2, Math.sin(p * Math.PI) * 0.55, 11.4 - p * 4.8);
      this.carRig.rotation.set(p * 0.35, yawSpin, roll);

      const shake = (1 - p) * 0.15;
      this.camera.position.set(
        this.carRig.position.x - 0.25 + (Math.random() - 0.5) * shake,
        1.28 + Math.sin(p * Math.PI) * 0.3 + (Math.random() - 0.5) * shake,
        this.carRig.position.z
      );
      this.camera.rotation.set(p * 0.32, yawSpin, roll, 'YXZ');

      const dyingLight = p < 0.4 && Math.sin(t * 62) > 0 ? 1 : 0;
      if (this.headlight) {
        this.headlight.intensity = 110 * dyingLight;
      }
      this.headlightBeamMat.opacity = 0.08 * dyingLight;

      this.danger = 1.0;
      this.fade = THREE.MathUtils.clamp((p - 0.22) / 0.58, 0, 1);
    }
    // =========================================================================
    // BEAT 5 (10.1s - 13.2s): Acordando na floresta + ligando a lanterna tática!
    // =========================================================================
    else {
      if (!this._wokeUp) {
        this._wokeUp = true;
        this.carRig.visible = false;
        this.ui.setCrackedGlass(false);
        this.figue.hide();
        this.audio.playHeartbeat(0.75);
        this.ui.setCutsceneSubtitle('Minha cabeça... o carro... Ele ainda está aqui na floresta.');
        if (this.headlight) this.headlight.intensity = 0;
      }

      const p = THREE.MathUtils.clamp((t - 10.1) / (this.duration - 10.1), 0, 1);
      const sp = GAME_CONFIG.world.playerSpawn;

      // Efeito de piscada dupla ao recobrar a consciência
      let blinkFade = Math.max(0, 1 - p * 2.4);
      if (p > 0.28 && p < 0.46) {
        blinkFade = Math.max(blinkFade, Math.sin(((p - 0.28) / 0.18) * Math.PI) * 0.72);
      }
      this.fade = blinkFade;

      // Thaian levanta do chão até a altura dos olhos
      const stand = p * p * (3 - 2 * p);
      const eyeY = THREE.MathUtils.lerp(0.58, GAME_CONFIG.player.eyeHeight, stand);
      const tiltZ = THREE.MathUtils.lerp(0.42, 0, stand);
      this.camera.position.set(sp.x, eyeY, sp.z);
      this.camera.rotation.set(THREE.MathUtils.lerp(-0.26, 0, stand), sp.yaw, tiltZ, 'YXZ');

      // Liga a lanterna tática no finalzinho do despertar para transição épica!
      if (p > 0.74 && !this._torchClicked) {
        this._torchClicked = true;
        this.audio.playFlashlightClick();
        if (this.flashlight) {
          this.flashlight.intensity = GAME_CONFIG.player.flashlightIntensity;
        }
      }

      this.danger = Math.max(0.08, (1 - p) * 0.45);
    }

    if (this.elapsed >= this.duration) {
      this.stop();
      return true;
    }
    return false;
  }
}
