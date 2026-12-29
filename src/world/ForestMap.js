import * as THREE from 'three';
import { GAME_CONFIG } from '../config/gameConfig.js';

function createSeededRandom(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class ForestMap {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.colliders = []; // { x, z, r }
    this.papers = [];
    this.smokeSprites = [];
    this.crashedHeadlightMat = null;
    this.crashedHeadlightHalo = null;
    this.floatingParticles = null;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this._buildTerrain();
    this._buildRoad();
    this._buildCrashedCar();
    this._buildLandmarksAndPapers();
    this._buildInstancedForest();
    this._buildAtmosphericParticles();
  }

  _buildTerrain() {
    const groundGeo = new THREE.PlaneGeometry(240, 240);
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.ground.map,
      bumpMap: this.textures.ground.bumpMap,
      bumpScale: 0.25,
      roughness: 0.96,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);
  }

  _buildRoad() {
    const roadX = GAME_CONFIG.world.roadX;
    const roadGeo = new THREE.PlaneGeometry(GAME_CONFIG.world.roadHalfWidth * 2, 230);
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphalt.map,
      bumpMap: this.textures.asphalt.bumpMap,
      bumpScale: 0.14,
      roughness: 0.88,
      metalness: 0.06,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(roadX, 0.025, 0);
    road.receiveShadow = true;
    this.group.add(road);

    // Postes refletores / balizadores ao longo da estrada
    const postGeo = new THREE.BoxGeometry(0.14, 0.95, 0.14);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x3b3d44, roughness: 0.85 });
    const refGeo = new THREE.BoxGeometry(0.15, 0.12, 0.06);
    const refMat = new THREE.MeshBasicMaterial({ color: 0xffaa44 });

    for (let z = -72; z <= 72; z += 18) {
      for (const side of [-1, 1]) {
        const px = roadX + side * (GAME_CONFIG.world.roadHalfWidth + 0.65);
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(px, 0.47, z);
        post.rotation.z = (side * 0.04);
        post.castShadow = true;
        this.group.add(post);

        const ref = new THREE.Mesh(refGeo, refMat);
        ref.position.set(px, 0.78, z);
        this.group.add(ref);
      }
    }
  }

  _buildCrashedCar() {
    const { x, y, z } = GAME_CONFIG.world.crashedCarPos;
    const car = new THREE.Group();
    car.position.set(x, y, z);
    car.rotation.y = GAME_CONFIG.world.crashedCarRotY;
    car.rotation.z = -0.07; // ligeiramente inclinado na vala
    this.group.add(car);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x1c2738,
      roughness: 0.48,
      metalness: 0.55,
    });
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x121418,
      roughness: 0.75,
      metalness: 0.5,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x263442,
      roughness: 0.18,
      metalness: 0.3,
      transparent: true,
      opacity: 0.7,
    });

    // Carroceria principal
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.72, 4.4), bodyMat);
    chassis.position.set(0, 0.62, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    car.add(chassis);

    // Capô amassado
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.24, 1.35), bodyMat);
    hood.position.set(0, 0.96, -1.35);
    hood.rotation.x = 0.16;
    hood.castShadow = true;
    car.add(hood);

    // Cabine
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.68, 2.05), bodyMat);
    cabin.position.set(0, 1.24, 0.28);
    cabin.castShadow = true;
    car.add(cabin);

    // Para-brisa trincado
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.64), glassMat);
    windshield.position.set(0, 1.24, -0.76);
    windshield.rotation.x = -0.35;
    car.add(windshield);

    // Rodas
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelPositions = [
      [-0.98, 0.36, -1.35],
      [ 0.98, 0.36, -1.35],
      [-0.98, 0.36,  1.35],
      [ 0.98, 0.36,  1.35],
    ];
    for (const [wx, wy, wz] of wheelPositions) {
      const wheel = new THREE.Mesh(wheelGeo, darkMetal);
      wheel.position.set(wx, wy, wz);
      wheel.castShadow = true;
      car.add(wheel);
    }

    // Farol dianteiro esquerdo (piscando por emissivo + sprite, sem PointLight extra)
    this.crashedHeadlightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.4) });
    const leftLight = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.08), this.crashedHeadlightMat);
    leftLight.position.set(-0.66, 0.7, -2.21);
    car.add(leftLight);

    // Farol dianteiro direito quebrado (escuro)
    const rightLight = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.08), darkMetal);
    rightLight.position.set(0.66, 0.7, -2.21);
    car.add(rightLight);

    // Halo aditivo do farol piscante
    const haloMat = new THREE.SpriteMaterial({
      map: this.textures.glowSprite,
      color: 0xffe8b5,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.crashedHeadlightHalo = new THREE.Sprite(haloMat);
    this.crashedHeadlightHalo.position.set(-0.66, 0.7, -2.42);
    this.crashedHeadlightHalo.scale.set(2.4, 2.4, 1);
    car.add(this.crashedHeadlightHalo);

    // Lanternas traseiras vermelhas
    const tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.18, 0.18) });
    for (const sx of [-0.7, 0.7]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), tailMat);
      tail.position.set(sx, 0.72, 2.21);
      car.add(tail);
    }

    // Tronco caído onde o carro colidiu
    const stumpMat = new THREE.MeshStandardMaterial({
      map: this.textures.bark.map,
      bumpMap: this.textures.bark.bumpMap,
      bumpScale: 0.2,
      roughness: 0.94,
    });
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.48, 2.2, 8), stumpMat);
    stump.position.set(0.35, 1.0, -2.55);
    stump.rotation.z = -0.18;
    stump.castShadow = true;
    car.add(stump);

    // Pool de sprites de fumaça subindo do capô
    for (let i = 0; i < 14; i++) {
      const sMat = new THREE.SpriteMaterial({
        map: this.textures.smokeSprite,
        color: 0x6b7280,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(sMat);
      const phase = i / 14;
      sprite.position.set(0, 1.05, -1.55);
      car.add(sprite);
      this.smokeSprites.push({
        sprite,
        phase,
        driftX: (Math.random() - 0.5) * 0.55,
        driftZ: (Math.random() - 0.5) * 0.55,
      });
    }

    // Colisores do carro batido
    this.colliders.push({ x, z, r: 2.35 });
    const fwdX = -Math.sin(GAME_CONFIG.world.crashedCarRotY) * 1.4;
    const fwdZ = -Math.cos(GAME_CONFIG.world.crashedCarRotY) * 1.4;
    this.colliders.push({ x: x + fwdX, z: z + fwdZ, r: 1.5 });
    this.colliders.push({ x: x - fwdX, z: z - fwdZ, r: 1.5 });
  }

  _buildLandmarksAndPapers() {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stone.map,
      bumpMap: this.textures.stone.bumpMap,
      bumpScale: 0.22,
      roughness: 0.92,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      map: this.textures.wood.map,
      bumpMap: this.textures.wood.bumpMap,
      bumpScale: 0.18,
      roughness: 0.9,
    });

    GAME_CONFIG.landmarks.forEach((lm, index) => {
      const lmGroup = new THREE.Group();
      lmGroup.position.set(lm.x, 0, lm.z);
      lmGroup.rotation.y = lm.rotY;
      this.group.add(lmGroup);

      let paperLocalPos = new THREE.Vector3(0, 1.55, 0.52);
      let paperLocalRotY = 0;

      if (lm.type === 'cabin') {
        // Cabana de madeira aberta na frente
        const back = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.0, 0.28), woodMat);
        back.position.set(0, 1.5, -1.8);
        back.castShadow = true;
        back.receiveShadow = true;
        lmGroup.add(back);

        const left = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.0, 3.8), woodMat);
        left.position.set(-2.06, 1.5, 0);
        left.castShadow = true;
        lmGroup.add(left);

        const right = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.0, 3.8), woodMat);
        right.position.set(2.06, 1.5, 0);
        right.castShadow = true;
        lmGroup.add(right);

        const roof = new THREE.Mesh(new THREE.ConeGeometry(3.55, 1.45, 4), woodMat);
        roof.position.set(0, 3.65, 0);
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        lmGroup.add(roof);

        // Colisores das paredes laterais e fundo (deixando a frente acessível)
        this._addLocalCollider(lmGroup, 0, -1.8, 1.4);
        this._addLocalCollider(lmGroup, -2.0, -0.5, 1.1);
        this._addLocalCollider(lmGroup, 2.0, -0.5, 1.1);
        this._addLocalCollider(lmGroup, -2.0, 1.2, 0.9);
        this._addLocalCollider(lmGroup, 2.0, 1.2, 0.9);

        paperLocalPos.set(0, 1.62, -1.62);
        paperLocalRotY = 0;
      } else if (lm.type === 'ruins') {
        // Arco e muro em ruínas
        const wall = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.7, 0.65), stoneMat);
        wall.position.set(0, 1.35, -0.6);
        wall.castShadow = true;
        wall.receiveShadow = true;
        lmGroup.add(wall);

        const colL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.6, 0.85), stoneMat);
        colL.position.set(-2.1, 1.8, 0.4);
        colL.castShadow = true;
        lmGroup.add(colL);

        const colR = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.9, 0.85), stoneMat);
        colR.position.set(2.1, 1.45, 0.4);
        colR.castShadow = true;
        lmGroup.add(colR);

        this._addLocalCollider(lmGroup, 0, -0.6, 1.3);
        this._addLocalCollider(lmGroup, -2.1, 0.4, 0.8);
        this._addLocalCollider(lmGroup, 2.1, 0.4, 0.8);

        paperLocalPos.set(0, 1.55, -0.23);
        paperLocalRotY = 0;
      } else if (lm.type === 'pillars') {
        // Círculo de pilares de pedra com pilar central para o papel
        const centerPillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.8, 0.95), stoneMat);
        centerPillar.position.set(0, 1.4, 0);
        centerPillar.castShadow = true;
        lmGroup.add(centerPillar);
        this._addLocalCollider(lmGroup, 0, 0, 0.85);

        for (let p = 0; p < 4; p++) {
          const a = (p / 4) * Math.PI * 2 + Math.PI / 4;
          const px = Math.cos(a) * 3.1;
          const pz = Math.sin(a) * 3.1;
          const h = 3.0 + (p % 2) * 1.1;
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, h, 7), stoneMat);
          pillar.position.set(px, h / 2, pz);
          pillar.castShadow = true;
          lmGroup.add(pillar);
          this._addLocalCollider(lmGroup, px, pz, 0.65);
        }

        paperLocalPos.set(0, 1.58, 0.51);
        paperLocalRotY = 0;
      } else if (lm.type === 'shed') {
        // Galpão inclinado com poste central
        const back = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.6, 0.26), woodMat);
        back.position.set(0, 1.3, -1.2);
        back.castShadow = true;
        lmGroup.add(back);

        const roof = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.18, 3.2), woodMat);
        roof.position.set(0, 2.75, 0);
        roof.rotation.x = 0.16;
        roof.castShadow = true;
        lmGroup.add(roof);

        for (const sx of [-1.7, 1.7]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.5, 0.24), woodMat);
          post.position.set(sx, 1.25, 1.15);
          post.castShadow = true;
          lmGroup.add(post);
          this._addLocalCollider(lmGroup, sx, 1.15, 0.45);
        }
        this._addLocalCollider(lmGroup, 0, -1.2, 1.25);

        paperLocalPos.set(0, 1.55, -1.03);
        paperLocalRotY = 0;
      } else {
        // Monólito sombrio
        const monolith = new THREE.Mesh(new THREE.BoxGeometry(1.35, 4.4, 0.72), stoneMat);
        monolith.position.set(0, 2.2, 0);
        monolith.rotation.z = 0.04;
        monolith.castShadow = true;
        lmGroup.add(monolith);
        this._addLocalCollider(lmGroup, 0, 0, 0.95);

        paperLocalPos.set(0, 1.62, 0.4);
        paperLocalRotY = 0;
      }

      // Criar o Papel do Figue (emissivo + Sprite aditivo — SEM PointLight!)
      const phrase = GAME_CONFIG.paperPhrases[index];
      const paperTex = this.textures.createPaperTexture(phrase, index);
      const paperMat = new THREE.MeshStandardMaterial({
        map: paperTex,
        emissive: new THREE.Color(0xffe0a3),
        emissiveMap: paperTex,
        emissiveIntensity: 0.78,
        roughness: 0.65,
        side: THREE.DoubleSide,
      });

      const paperMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.72), paperMat);
      paperMesh.position.copy(paperLocalPos);
      paperMesh.rotation.y = paperLocalRotY;
      lmGroup.add(paperMesh);

      const haloMat = new THREE.SpriteMaterial({
        map: this.textures.glowSprite,
        color: 0xffd98a,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.position.copy(paperLocalPos);
      halo.position.z += 0.16;
      halo.scale.set(2.8, 2.8, 1);
      lmGroup.add(halo);

      // Calcula posição mundial do papel para detecção de interação
      lmGroup.updateMatrixWorld(true);
      const worldPos = new THREE.Vector3();
      paperMesh.getWorldPosition(worldPos);

      this.papers.push({
        index,
        landmarkName: lm.name,
        phrase,
        mesh: paperMesh,
        halo,
        worldPos,
        collected: false,
      });
    });
  }

  _addLocalCollider(group, lx, lz, radius) {
    const cos = Math.cos(group.rotation.y);
    const sin = Math.sin(group.rotation.y);
    const wx = group.position.x + lx * cos + lz * sin;
    const wz = group.position.z - lx * sin + lz * cos;
    this.colliders.push({ x: wx, z: wz, r: radius });
  }

  _buildInstancedForest() {
    const rand = createSeededRandom(42077);
    const targetCount = GAME_CONFIG.world.treeCount;
    const limit = GAME_CONFIG.world.mapLimit + 16;
    const roadX = GAME_CONFIG.world.roadX;
    const carPos = GAME_CONFIG.world.crashedCarPos;
    const spawnPos = GAME_CONFIG.world.playerSpawn;

    const trees = [];
    let attempts = 0;

    while (trees.length < targetCount && attempts < targetCount * 16) {
      attempts++;
      const x = (rand() * 2 - 1) * limit;
      const z = (rand() * 2 - 1) * limit;

      // Mantém a clareira do Altar Central livre
      if (Math.hypot(x, z) < GAME_CONFIG.world.altarClearRadius) continue;

      // Mantém a estrada de asfalto livre
      if (Math.abs(x - roadX) < GAME_CONFIG.world.roadHalfWidth + 2.4) continue;

      // Mantém área do carro batido e spawn livres
      if (Math.hypot(x - carPos.x, z - carPos.z) < 5.5) continue;
      if (Math.hypot(x - spawnPos.x, z - spawnPos.z) < 4.5) continue;

      // Mantém distância dos 7 marcos
      let nearLandmark = false;
      for (const lm of GAME_CONFIG.landmarks) {
        if (Math.hypot(x - lm.x, z - lm.z) < 5.8) {
          nearLandmark = true;
          break;
        }
      }
      if (nearLandmark) continue;

      // Evita sobreposição entre troncos
      let tooClose = false;
      for (const t of trees) {
        if (Math.hypot(x - t.x, z - t.z) < 3.1) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const scale = 0.78 + rand() * 0.75;
      const height = 7.5 + rand() * 6.5;
      const leanX = (rand() - 0.5) * 0.08;
      const leanZ = (rand() - 0.5) * 0.08;
      const rotY = rand() * Math.PI * 2;
      trees.push({ x, z, scale, height, leanX, leanZ, rotY });
    }

    const count = trees.length;
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 1, 7);
    trunkGeo.translate(0, 0.5, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      map: this.textures.bark.map,
      bumpMap: this.textures.bark.bumpMap,
      bumpScale: 0.22,
      roughness: 0.94,
    });

    const crownLowerGeo = new THREE.ConeGeometry(2.35, 5.2, 7);
    const crownUpperGeo = new THREE.ConeGeometry(1.65, 4.4, 7);
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.02,
    });

    const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;

    const lowerMesh = new THREE.InstancedMesh(crownLowerGeo, crownMat, count);
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;

    const upperMesh = new THREE.InstancedMesh(crownUpperGeo, crownMat, count);
    upperMesh.castShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    trees.forEach((t, i) => {
      // Tronco
      dummy.position.set(t.x, 0, t.z);
      dummy.rotation.set(t.leanX, t.rotY, t.leanZ);
      dummy.scale.set(t.scale, t.height, t.scale);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, dummy.matrix);

      // Copa inferior
      dummy.position.set(t.x, t.height * 0.58, t.z);
      dummy.rotation.set(t.leanX, t.rotY, t.leanZ);
      dummy.scale.set(t.scale, t.scale * 1.12, t.scale);
      dummy.updateMatrix();
      lowerMesh.setMatrixAt(i, dummy.matrix);

      // Copa superior
      dummy.position.set(t.x, t.height * 0.88, t.z);
      dummy.rotation.set(t.leanX, t.rotY + 0.5, t.leanZ);
      dummy.scale.set(t.scale * 0.92, t.scale * 1.05, t.scale * 0.92);
      dummy.updateMatrix();
      upperMesh.setMatrixAt(i, dummy.matrix);

      // Variação natural de tom de pinheiro noturno sob luar
      const shade = 0.78 + rand() * 0.45;
      color.setRGB(0.11 * shade, 0.23 * shade, 0.14 * shade);
      lowerMesh.setColorAt(i, color);
      upperMesh.setColorAt(i, color);

      this.colliders.push({ x: t.x, z: t.z, r: 0.38 * t.scale });
    });

    trunkMesh.instanceMatrix.needsUpdate = true;
    lowerMesh.instanceMatrix.needsUpdate = true;
    upperMesh.instanceMatrix.needsUpdate = true;
    if (lowerMesh.instanceColor) lowerMesh.instanceColor.needsUpdate = true;
    if (upperMesh.instanceColor) upperMesh.instanceColor.needsUpdate = true;

    this.group.add(trunkMesh);
    this.group.add(lowerMesh);
    this.group.add(upperMesh);
  }

  _buildAtmosphericParticles() {
    const count = 360;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 145;
      positions[i * 3 + 1] = 0.4 + Math.random() * 11.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 145;
      speeds[i] = 0.25 + Math.random() * 0.6;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      map: this.textures.glowSprite,
      color: 0x99aac8,
      size: 0.24,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.floatingParticles = new THREE.Points(geo, mat);
    this.floatingParticles.userData.speeds = speeds;
    this.group.add(this.floatingParticles);
  }

  resolveCollision(position, radius) {
    const limit = GAME_CONFIG.world.mapLimit;
    position.x = THREE.MathUtils.clamp(position.x, -limit, limit);
    position.z = THREE.MathUtils.clamp(position.z, -limit, limit);

    // Colisão com a base central do Altar (0, 0)
    const altarDist = Math.hypot(position.x, position.z);
    const altarMin = 1.6 + radius;
    if (altarDist < altarMin && altarDist > 0.0001) {
      const push = (altarMin - altarDist) / altarDist;
      position.x += position.x * push;
      position.z += position.z * push;
    }

    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      const dx = position.x - c.x;
      const dz = position.z - c.z;
      const minDist = c.r + radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = (minDist - dist) / dist;
        position.x += dx * push;
        position.z += dz * push;
      }
    }
  }

  getNearestPaper(position, maxRange = GAME_CONFIG.player.interactRange) {
    let best = null;
    let bestDistSq = maxRange * maxRange;
    for (let i = 0; i < this.papers.length; i++) {
      const p = this.papers[i];
      if (p.collected) continue;
      const dx = position.x - p.worldPos.x;
      const dz = position.z - p.worldPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = p;
      }
    }
    return best;
  }

  collectPaper(index) {
    const p = this.papers[index];
    if (!p || p.collected) return null;
    p.collected = true;
    // Ocultar malha e sprite NÃO recompila shaders (zero travamento!)
    p.mesh.visible = false;
    p.halo.visible = false;
    return p;
  }

  reset() {
    for (const p of this.papers) {
      p.collected = false;
      p.mesh.visible = true;
      p.halo.visible = true;
    }
  }

  update(dt, time, dangerLevel = 0) {
    // Pulso suave nos halos dos papéis restantes
    for (let i = 0; i < this.papers.length; i++) {
      const p = this.papers[i];
      if (p.collected) continue;
      const pulse = 1.9 + Math.sin(time * 2.6 + i * 1.3) * 0.28;
      p.halo.scale.set(pulse, pulse, 1);
      p.halo.material.opacity = 0.5 + Math.sin(time * 2.6 + i * 1.3) * 0.16;
    }

    // Fumaça subindo do carro batido
    for (let i = 0; i < this.smokeSprites.length; i++) {
      const s = this.smokeSprites[i];
      s.phase = (s.phase + dt * 0.28) % 1;
      const t = s.phase;
      s.sprite.position.set(
        s.driftX * t * 2.2,
        1.05 + t * 3.8,
        -1.55 + s.driftZ * t * 2.2
      );
      const sc = 0.8 + t * 2.6;
      s.sprite.scale.set(sc, sc, 1);
      s.sprite.material.opacity = Math.sin(t * Math.PI) * 0.34;
    }

    // Farol quebrado do carro batido piscando intermitentemente
    if (this.crashedHeadlightMat && this.crashedHeadlightHalo) {
      const flicker = Math.sin(time * 19.0) * Math.sin(time * 7.3) > -0.45 ? 1 : 0.12;
      this.crashedHeadlightMat.color.setRGB(2.2 * flicker, 1.95 * flicker, 1.35 * flicker);
      this.crashedHeadlightHalo.material.opacity = 0.72 * flicker;
    }

    // Partículas flutuantes (névoa fria -> brasas carmesim conforme agressividade sobe)
    if (this.floatingParticles) {
      const posAttr = this.floatingParticles.geometry.attributes.position;
      const arr = posAttr.array;
      const speeds = this.floatingParticles.userData.speeds;
      for (let i = 0; i < speeds.length; i++) {
        const iy = i * 3 + 1;
        arr[iy] += speeds[i] * dt * (0.45 + dangerLevel * 0.8);
        arr[i * 3] += Math.sin(time * 0.7 + i) * dt * 0.14;
        if (arr[iy] > 12.2) {
          arr[iy] = 0.35;
        }
      }
      posAttr.needsUpdate = true;

      // Cor muda suavemente de poeira azulada para brasas avermelhadas
      this.floatingParticles.material.color.setRGB(
        THREE.MathUtils.lerp(0.6, 1.0, dangerLevel),
        THREE.MathUtils.lerp(0.68, 0.25, dangerLevel),
        THREE.MathUtils.lerp(0.82, 0.18, dangerLevel)
      );
    }
  }
}
