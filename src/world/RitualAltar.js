import * as THREE from 'three';

export class RitualAltar {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.position = new THREE.Vector3(0, 0, 0);

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.candles = [];
    this.ritualFlames = [];
    this.ritualEmbers = [];
    this.ritualBurstTimer = 0;

    this._buildAltarBase();
    this._buildSevenCandles();
    this._buildRitualFlamesAndBeam();
  }

  _buildAltarBase() {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stone.map,
      bumpMap: this.textures.stone.bumpMap,
      bumpScale: 0.2,
      roughness: 0.9,
      metalness: 0.08,
    });

    // Plataforma escalonada
    const baseOuter = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 0.28, 24), stoneMat);
    baseOuter.position.y = 0.14;
    baseOuter.receiveShadow = true;
    this.group.add(baseOuter);

    const baseInner = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 0.34, 16), stoneMat);
    baseInner.position.y = 0.42;
    baseInner.receiveShadow = true;
    baseInner.castShadow = true;
    this.group.add(baseInner);

    // Pentagrama / círculo rúnico brilhante no chão
    this.circleMat = new THREE.MeshBasicMaterial({
      map: this.textures.ritualCircle,
      color: new THREE.Color(1.4, 0.22, 0.26),
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.circleMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 8.6), this.circleMat);
    this.circleMesh.rotation.x = -Math.PI / 2;
    this.circleMesh.position.y = 0.3;
    this.group.add(this.circleMesh);

    // Pedestal central e braseiro
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 1.15, 10), stoneMat);
    pedestal.position.y = 1.08;
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    this.group.add(pedestal);

    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x19181c,
      roughness: 0.65,
      metalness: 0.72,
    });
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.68, 0.48, 12), ironMat);
    bowl.position.y = 1.78;
    bowl.castShadow = true;
    this.group.add(bowl);

    // Camada de brasas incandescentes dentro do braseiro
    this.emberMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.2, 0.24, 0.08),
    });
    const embers = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.72, 0.14, 12), this.emberMat);
    embers.position.y = 1.98;
    this.group.add(embers);
  }

  _buildSevenCandles() {
    const waxMat = new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.75 });
    const pillarMat = new THREE.MeshStandardMaterial({
      map: this.textures.stone.map,
      roughness: 0.92,
    });

    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2 - Math.PI / 2;
      const radius = 3.55;
      const cx = Math.cos(angle) * radius;
      const cz = Math.sin(angle) * radius;

      const candleGroup = new THREE.Group();
      candleGroup.position.set(cx, 0.28, cz);
      this.group.add(candleGroup);

      // Pequeno marco de pedra para cada vela
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.58, 8), pillarMat);
      stand.position.y = 0.29;
      stand.castShadow = true;
      candleGroup.add(stand);

      const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.42, 8), waxMat);
      wax.position.y = 0.79;
      candleGroup.add(wax);

      // Chama emissiva HDR (aciona UnrealBloomPass — SEM PointLight!)
      const flameMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.8, 1.35, 0.32),
      });
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.26, 7), flameMat);
      flame.position.y = 1.13;
      flame.visible = false;
      candleGroup.add(flame);

      // Halo aditivo da vela
      const haloMat = new THREE.SpriteMaterial({
        map: this.textures.glowSprite,
        color: 0xff8830,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.position.y = 1.15;
      halo.scale.set(1.25, 1.25, 1);
      halo.visible = false;
      candleGroup.add(halo);

      this.candles.push({
        group: candleGroup,
        flame,
        halo,
        lit: false,
      });
    }
  }

  _buildRitualFlamesAndBeam() {
    // Chamas do ritual dentro do braseiro (visíveis ao queimar os 7 papéis)
    const flameColors = [
      new THREE.Color(3.2, 0.75, 0.18),
      new THREE.Color(2.6, 0.24, 0.14),
      new THREE.Color(3.5, 1.6, 0.45),
    ];

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.34;
      const fMat = new THREE.MeshBasicMaterial({
        color: flameColors[i % flameColors.length],
        transparent: true,
        opacity: 0.9,
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.55, 7), fMat);
      cone.position.set(Math.cos(a) * r, 2.55, Math.sin(a) * r);
      cone.visible = false;
      this.group.add(cone);
      this.ritualFlames.push({ mesh: cone, baseY: 2.55, phase: i * 1.1 });
    }

    // Halo principal do fogo do ritual
    const fireHaloMat = new THREE.SpriteMaterial({
      map: this.textures.glowSprite,
      color: 0xff4518,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.fireHalo = new THREE.Sprite(fireHaloMat);
    this.fireHalo.position.set(0, 2.65, 0);
    this.fireHalo.scale.set(5.2, 5.2, 1);
    this.fireHalo.visible = false;
    this.group.add(this.fireHalo);

    // Feixe carmesim no céu ao atingir 7/7 papéis
    const beamOuterMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.4, 0.12, 0.18),
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.skyBeamOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 1.45, 95, 16, 1, true),
      beamOuterMat
    );
    this.skyBeamOuter.position.y = 49.5;
    this.skyBeamOuter.visible = false;
    this.group.add(this.skyBeamOuter);

    const beamInnerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(3.4, 0.52, 0.35),
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.skyBeamInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.45, 95, 12, 1, true),
      beamInnerMat
    );
    this.skyBeamInner.position.y = 49.5;
    this.skyBeamInner.visible = false;
    this.group.add(this.skyBeamInner);

    // Brasas subindo durante o ritual
    for (let i = 0; i < 16; i++) {
      const eMat = new THREE.SpriteMaterial({
        map: this.textures.glowSprite,
        color: 0xff6224,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(eMat);
      sp.visible = false;
      this.group.add(sp);
      this.ritualEmbers.push({
        sprite: sp,
        phase: i / 16,
        angle: Math.random() * Math.PI * 2,
        radius: 0.3 + Math.random() * 0.9,
      });
    }
  }

  triggerRitualIgnition() {
    this.ritualBurstTimer = 3.2;
  }

  isPlayerInRange(playerPos, range = 4.6) {
    return Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z) <= range;
  }

  reset() {
    this.ritualBurstTimer = 0;
    for (const c of this.candles) {
      c.lit = false;
      c.flame.visible = false;
      c.halo.visible = false;
    }
    for (const f of this.ritualFlames) f.mesh.visible = false;
    for (const e of this.ritualEmbers) e.sprite.visible = false;
    this.fireHalo.visible = false;
    this.skyBeamOuter.visible = false;
    this.skyBeamInner.visible = false;
  }

  update(dt, time, collectedCount, ritualDone, altarLight) {
    if (this.ritualBurstTimer > 0) {
      this.ritualBurstTimer = Math.max(0, this.ritualBurstTimer - dt);
    }

    // Acende 1 vela a cada papel coletado
    for (let i = 0; i < this.candles.length; i++) {
      const c = this.candles[i];
      const shouldBeLit = i < collectedCount;
      c.lit = shouldBeLit;
      c.flame.visible = shouldBeLit;
      c.halo.visible = shouldBeLit;

      if (shouldBeLit) {
        const flick = 0.86 + Math.sin(time * 13 + i * 2.1) * 0.14 + Math.cos(time * 23 + i) * 0.08;
        c.flame.scale.set(0.95, flick * 1.15, 0.95);
        const hs = 1.15 + flick * 0.35;
        c.halo.scale.set(hs, hs, 1);
      }
    }

    // Círculo rúnico gira lentamente e brilha mais forte com o progresso
    const progress = collectedCount / 7;
    this.circleMesh.rotation.z = time * (0.14 + progress * 0.45 + (ritualDone ? 0.55 : 0));
    this.circleMat.opacity = 0.42 + progress * 0.45 + Math.sin(time * 3.2) * 0.08;

    // Feixe carmesim no céu ao atingir 7/7 papéis (antes e durante o ritual)
    const showBeam = collectedCount >= 7;
    this.skyBeamOuter.visible = showBeam;
    this.skyBeamInner.visible = showBeam;
    if (showBeam) {
      const pulse = 0.88 + Math.sin(time * 5.2) * 0.16 + (this.ritualBurstTimer > 0 ? 0.75 : 0);
      this.skyBeamOuter.scale.set(pulse, 1, pulse);
      this.skyBeamInner.scale.set(pulse * 0.9, 1, pulse * 0.9);
      this.skyBeamOuter.material.opacity = ritualDone ? 0.18 + Math.sin(time * 4) * 0.05 : 0.38 + Math.sin(time * 4) * 0.1;
    }

    // Chamas do ritual acesas após apertar E com 7/7 papéis
    this.fireHalo.visible = ritualDone;
    if (ritualDone) {
      const burst = 1 + this.ritualBurstTimer * 0.55;
      for (let i = 0; i < this.ritualFlames.length; i++) {
        const f = this.ritualFlames[i];
        f.mesh.visible = true;
        const flick = 0.82 + Math.sin(time * 15 + f.phase) * 0.25;
        f.mesh.scale.set(0.95 * burst, flick * 1.2 * burst, 0.95 * burst);
        f.mesh.position.y = f.baseY + (flick - 0.85) * 0.35;
      }
      const fh = (4.8 + Math.sin(time * 11) * 0.6) * burst;
      this.fireHalo.scale.set(fh, fh, 1);

      for (let i = 0; i < this.ritualEmbers.length; i++) {
        const e = this.ritualEmbers[i];
        e.sprite.visible = true;
        e.phase = (e.phase + dt * 0.55) % 1;
        const t = e.phase;
        const a = e.angle + time * 1.4;
        e.sprite.position.set(
          Math.cos(a) * e.radius * (1 - t * 0.35),
          2.1 + t * 6.5,
          Math.sin(a) * e.radius * (1 - t * 0.35)
        );
        const s = (1 - t) * 0.45 + 0.1;
        e.sprite.scale.set(s, s, 1);
      }
    } else {
      for (let i = 0; i < this.ritualFlames.length; i++) this.ritualFlames[i].mesh.visible = false;
      for (let i = 0; i < this.ritualEmbers.length; i++) this.ritualEmbers[i].sprite.visible = false;
    }

    // Braseiro acende conforme papéis são coletados
    const emberBoost = 0.7 + progress * 1.6 + (ritualDone ? 2.2 : 0);
    this.emberMat.color.setRGB(emberBoost, emberBoost * 0.26, emberBoost * 0.08);

    // Modula APENAS .intensity da única luz permanente do Altar (unidades físicas r170, zero shader recompile!)
    if (altarLight) {
      const baseIntensity = 14 + collectedCount * 4.5 + (ritualDone ? 36 : 0) + this.ritualBurstTimer * 28;
      const flicker = 0.92 + Math.sin(time * 11.3) * 0.08;
      altarLight.intensity = baseIntensity * flicker;
      altarLight.color.setHex(ritualDone ? 0xff4a1c : collectedCount >= 7 ? 0xff2233 : 0xff6a32);
    }
  }
}
