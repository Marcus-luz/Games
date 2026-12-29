import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const HorrorVHSShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uDanger: { value: 0 },
    uStatic: { value: 0.06 },
    uChromatic: { value: 0.001 },
    uVignette: { value: 0.36 },
    uDamageFlash: { value: 0 },
    uStunFlash: { value: 0 },
    uFade: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uDanger;
    uniform float uStatic;
    uniform float uChromatic;
    uniform float uVignette;
    uniform float uDamageFlash;
    uniform float uStunFlash;
    uniform float uFade;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 uv = vUv;

      // Micro distorção horizontal VHS proporcional ao perigo
      float band = sin(uv.y * 90.0 + uTime * 18.0) * sin(uv.y * 12.0 - uTime * 4.5);
      float glitchGate = step(0.975 - uDanger * 0.14, hash(vec2(floor(uv.y * 36.0), floor(uTime * 16.0))));
      uv.x += (band * 0.0004 + (hash(vec2(uTime, uv.y)) - 0.5) * 0.012 * glitchGate) * (0.2 + uDanger * 1.35);

      vec2 centered = uv - 0.5;
      float dist = length(centered);

      // Aberração cromática radial sutil (cresce perto do Figue)
      float ca = uChromatic + dist * uDanger * 0.0075;
      float r = texture2D(tDiffuse, uv + centered * ca).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - centered * ca).b;
      vec3 color = vec3(r, g, b);

      // Scanlines leves estilo fita VHS sem escurecer o centro
      float scan = sin(uv.y * 540.0 + uTime * 2.0) * 0.5 + 0.5;
      color *= 1.0 - (0.025 + uDanger * 0.045) * (1.0 - scan);

      // Granulação cinematográfica / estática
      float grain = (hash(uv * 850.0 + vec2(uTime * 61.7, uTime * 37.3)) - 0.5);
      color += grain * (0.038 + uStatic * 0.16);

      // Vinheta equilibrada (mantém centro bem visível) + pulso carmesim nas bordas
      float vig = smoothstep(1.15, 0.3, dist);
      float pulse = 0.5 + 0.5 * sin(uTime * (4.0 + uDanger * 7.5));
      vec3 dangerTint = vec3(0.58, 0.04, 0.07) * uDanger * (0.45 + 0.55 * pulse) * (1.0 - vig);
      color = color * mix(1.0, vig, uVignette) + dangerTint;

      // Clarão vermelho de impacto / dano
      color = mix(color, vec3(0.75, 0.04, 0.06), clamp(uDamageFlash, 0.0, 0.85));

      // Clarão branco-azulado da sobrecarga da lanterna (Clarão Tático)
      color = mix(color, vec3(0.92, 0.97, 1.0), clamp(uStunFlash, 0.0, 0.72));

      // Fade suave para preto (transições da cutscene)
      color *= (1.0 - clamp(uFade, 0.0, 1.0));

      gl_FragColor = vec4(color, 1.0);
    }
  `,
};

export class Engine {
  constructor(container) {
    this.container = container;
    this.isMobile = this._detectMobile();
    this.width = this._getViewportWidth();
    this.height = this._getViewportHeight();

    // Renderer configurado para atmosfera noturna legível + alta performance (desktop e mobile)
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    const maxDpr = this.isMobile ? 1.25 : 1.75;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.setSize(this.width, this.height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.42;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.prepend(this.renderer.domElement);

    // Cena e neblina noturna azul-prateada (transita para carmesim com agressividade)
    this.scene = new THREE.Scene();
    this.fogBaseColor = new THREE.Color(0x101829);
    this.fogDangerColor = new THREE.Color(0x360a12);
    this.scene.background = this.fogBaseColor.clone();
    this.scene.fog = new THREE.FogExp2(this.fogBaseColor.getHex(), 0.02);

    // Câmera em 1ª pessoa
    this.camera = new THREE.PerspectiveCamera(74, this.width / this.height, 0.1, 175);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Lua cheia atmosférica e céu estrelado sutil
    this._buildNightSky();

    // =========================================================================
    // POOL FIXO DE LUZES PERMANENTES (PROIBIDO alterar .visible ou criar luzes)
    // =========================================================================
    this.lights = this._createPermanentLightPool();

    // =========================================================================
    // PÓS-PROCESSAMENTO: RenderPass -> UnrealBloomPass -> HorrorVHSShader
    // =========================================================================
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    const bloomW = this.isMobile ? Math.max(128, Math.floor(this.width * 0.5)) : this.width;
    const bloomH = this.isMobile ? Math.max(128, Math.floor(this.height * 0.5)) : this.height;
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(bloomW, bloomH),
      0.58, // strength
      0.48, // radius
      0.78  // threshold (preserva nitidez de objetos iluminados pela lanterna)
    );
    this.composer.addPass(this.bloomPass);

    this.vhsPass = new ShaderPass(HorrorVHSShader);
    this.composer.addPass(this.vhsPass);

    this._damageFlash = 0;
    this._stunFlash = 0;
    this._onResize = this._handleResize.bind(this);
    window.addEventListener('resize', this._onResize);
    window.addEventListener('orientationchange', this._onResize);
    window.visualViewport?.addEventListener('resize', this._onResize);
  }

  _detectMobile() {
    const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
    const uaMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    return coarse || uaMobile || (window.innerWidth <= 920 && (navigator.maxTouchPoints || 0) > 0);
  }

  _getViewportWidth() {
    return Math.max(1, Math.round(window.visualViewport?.width || window.innerWidth));
  }

  _getViewportHeight() {
    return Math.max(1, Math.round(window.visualViewport?.height || window.innerHeight));
  }

  _buildNightSky() {
    // Disco lunar pálido alto no céu para orientação e clima cinematográfico
    const moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 16, 16),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.45, 1.65, 2.0),
        fog: false,
      })
    );
    moonMesh.position.set(58, 72, -92);
    this.scene.add(moonMesh);

    // Estrelas discretas acima da neblina
    const starCount = 160;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * (Math.PI * 0.38);
      const r = 135;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r * 0.72 + 16;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xbcd0ff,
      size: 0.75,
      transparent: true,
      opacity: 0.55,
      fog: false,
      depthWrite: false,
    });
    this.scene.add(new THREE.Points(starGeo, starMat));
  }

  _createPermanentLightPool() {
    // Luz ambiente noturna de luar (suficiente para ler silhuetas mesmo sem lanterna)
    const hemi = new THREE.HemisphereLight(0x7496d6, 0x263226, 1.05);
    this.scene.add(hemi);

    const shadowRes = this.isMobile ? 512 : 1024;

    // Luar direcional frio com sombras macias
    const moon = new THREE.DirectionalLight(0xa6c4ff, 0.92);
    moon.position.set(36, 58, -42);
    moon.castShadow = true;
    moon.shadow.mapSize.set(shadowRes, shadowRes);
    moon.shadow.camera.near = 10;
    moon.shadow.camera.far = 160;
    const d = 66;
    moon.shadow.camera.left = -d;
    moon.shadow.camera.right = d;
    moon.shadow.camera.top = d;
    moon.shadow.camera.bottom = -d;
    moon.shadow.bias = -0.0005;
    this.scene.add(moon);

    // 1. Lanterna tática potente do jogador (calibrada para unidades físicas Three.js r170)
    const lanterna = new THREE.SpotLight(0xfff6e5, 0, 84, Math.PI / 3.9, 0.52, 1.05);
    lanterna.position.set(0.18, -0.12, 0.12);
    lanterna.target.position.set(0, -0.08, -12);
    lanterna.castShadow = true;
    lanterna.shadow.mapSize.set(shadowRes, shadowRes);
    lanterna.shadow.camera.near = 0.35;
    lanterna.shadow.camera.far = 84;
    lanterna.shadow.bias = -0.0004;
    this.camera.add(lanterna);
    this.camera.add(lanterna.target);

    // 2. Luz do Altar Central (sempre permanente, intensidade sobe com velas/chamas)
    const luzAltar = new THREE.PointLight(0xff4a22, 14, 48, 1.25);
    luzAltar.position.set(0, 3.1, 0);
    this.scene.add(luzAltar);

    // 3. Aura carmesim do Figue (segue o monstro, só altera intensity/position)
    const auraFigue = new THREE.PointLight(0xe6192e, 0, 24, 1.3);
    auraFigue.position.set(0, -20, 0);
    this.scene.add(auraFigue);

    // 4. Clarão do tiro da Arma do Ritual (acoplado à câmera, decai por intensity)
    const muzzleFlash = new THREE.PointLight(0xff9444, 0, 28, 1.25);
    muzzleFlash.position.set(0.28, -0.18, -0.95);
    this.camera.add(muzzleFlash);

    // 5. Farol da Cutscene / Carro batido (alta potência física para rasgar a estrada)
    const farolCutscene = new THREE.SpotLight(0xfff7e2, 0, 98, Math.PI / 3.0, 0.48, 1.02);
    farolCutscene.position.set(0, 1.15, 0);
    farolCutscene.target.position.set(0, 0.75, -24);
    this.scene.add(farolCutscene);
    this.scene.add(farolCutscene.target);

    return {
      hemi,
      moon,
      lanterna,
      luzAltar,
      auraFigue,
      muzzleFlash,
      farolCutscene,
    };
  }

  precompile() {
    // Compila todos os shaders da cena e do pós-processamento antes do gameplay
    this.renderer.compile(this.scene, this.camera);
    this.composer.render();
  }

  setAtmosphere(fogDensity, redMix, dt = 0.016) {
    const targetColor = this.fogBaseColor.clone().lerp(this.fogDangerColor, THREE.MathUtils.clamp(redMix, 0, 1));
    const lerpFactor = Math.min(1, dt * 2.2);
    this.scene.fog.color.lerp(targetColor, lerpFactor);
    this.scene.background.copy(this.scene.fog.color);
    this.scene.fog.density = THREE.MathUtils.lerp(this.scene.fog.density, fogDensity, lerpFactor);
  }

  updatePostFX({ time, danger = 0, staticLevel = 0.06, fade = 0, dt = 0.016 }) {
    this._damageFlash = Math.max(0, this._damageFlash - dt * 2.4);
    this._stunFlash = Math.max(0, this._stunFlash - dt * 2.8);
    const u = this.vhsPass.uniforms;
    u.uTime.value = time;
    u.uDanger.value = THREE.MathUtils.clamp(danger, 0, 1);
    u.uStatic.value = THREE.MathUtils.clamp(staticLevel, 0, 1);
    u.uChromatic.value = 0.0009 + danger * 0.004;
    u.uVignette.value = 0.34 + danger * 0.28;
    u.uDamageFlash.value = this._damageFlash;
    u.uStunFlash.value = this._stunFlash;
    u.uFade.value = THREE.MathUtils.clamp(fade, 0, 1);

    // Muzzle flash decay suave
    if (this.lights.muzzleFlash.intensity > 0.05) {
      this.lights.muzzleFlash.intensity = Math.max(0, this.lights.muzzleFlash.intensity - dt * 280);
    } else {
      this.lights.muzzleFlash.intensity = 0;
    }
  }

  triggerDamageFlash(amount = 0.72) {
    this._damageFlash = Math.max(this._damageFlash, amount);
  }

  triggerStunFlash(amount = 0.65) {
    this._stunFlash = Math.max(this._stunFlash, amount);
  }

  triggerMuzzleFlash(intensity = 55) {
    this.lights.muzzleFlash.intensity = intensity;
  }

  render() {
    this.composer.render();
  }

  _handleResize() {
    this.width = this._getViewportWidth();
    this.height = this._getViewportHeight();
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
    this.composer.setSize(this.width, this.height);
    const bloomW = this.isMobile ? Math.max(128, Math.floor(this.width * 0.5)) : this.width;
    const bloomH = this.isMobile ? Math.max(128, Math.floor(this.height * 0.5)) : this.height;
    this.bloomPass.setSize(bloomW, bloomH);
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('orientationchange', this._onResize);
    window.visualViewport?.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}
