import * as THREE from 'three';

function createCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

function configureTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class ProceduralTextures {
  constructor() {
    this.ground = this._createGroundTextures();
    this.bark = this._createBarkTextures();
    this.asphalt = this._createAsphaltTextures();
    this.stone = this._createStoneTextures();
    this.wood = this._createWoodTextures();
    this.ritualCircle = this._createRitualCircleTexture();
    this.glowSprite = this._createGlowSpriteTexture();
    this.smokeSprite = this._createSmokeSpriteTexture();
  }

  _createGroundTextures() {
    const { canvas: cColor, ctx: g } = createCanvas(256, 256);
    const { canvas: cBump, ctx: b } = createCanvas(256, 256);

    g.fillStyle = '#273123';
    g.fillRect(0, 0, 256, 256);
    b.fillStyle = '#707070';
    b.fillRect(0, 0, 256, 256);

    // Manchas de terra úmida e musgo
    for (let i = 0; i < 180; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 6 + Math.random() * 22;
      const moss = Math.random() > 0.52;
      g.fillStyle = moss
        ? `rgba(${34 + Math.floor(Math.random() * 20)}, ${52 + Math.floor(Math.random() * 24)}, ${28 + Math.floor(Math.random() * 14)}, 0.42)`
        : `rgba(${42 + Math.floor(Math.random() * 18)}, ${36 + Math.floor(Math.random() * 16)}, ${26 + Math.floor(Math.random() * 12)}, 0.44)`;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();

      const bv = moss ? 148 : 92;
      b.fillStyle = `rgba(${bv},${bv},${bv},0.25)`;
      b.beginPath();
      b.arc(x, y, r * 0.85, 0, Math.PI * 2);
      b.fill();
    }

    // Grãos, folhas secas e galhos
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const v = 32 + Math.floor(Math.random() * 34);
      g.fillStyle = `rgb(${v + 4}, ${v + 10}, ${v - 4})`;
      g.fillRect(x, y, 2 + Math.random() * 2, 2);

      const bv = 90 + Math.floor(Math.random() * 110);
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(x, y, 2, 2);
    }

    // Pequenos galhos escuros
    g.strokeStyle = 'rgba(34, 24, 18, 0.7)';
    b.strokeStyle = 'rgba(220, 220, 220, 0.6)';
    for (let i = 0; i < 45; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const len = 6 + Math.random() * 14;
      const ang = Math.random() * Math.PI * 2;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      g.stroke();

      b.lineWidth = 1.4;
      b.beginPath();
      b.moveTo(x, y);
      b.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      b.stroke();
    }

    return {
      map: configureTexture(cColor, { repeatX: 38, repeatY: 38, srgb: true }),
      bumpMap: configureTexture(cBump, { repeatX: 38, repeatY: 38, srgb: false }),
    };
  }

  _createBarkTextures() {
    const { canvas: cColor, ctx: g } = createCanvas(256, 256);
    const { canvas: cBump, ctx: b } = createCanvas(256, 256);

    g.fillStyle = '#403126';
    g.fillRect(0, 0, 256, 256);
    b.fillStyle = '#606060';
    b.fillRect(0, 0, 256, 256);

    // Fissuras verticais da casca
    for (let x = 0; x < 256; x += 3) {
      const shade = 44 + Math.floor(Math.random() * 34);
      g.fillStyle = `rgb(${shade + 16}, ${shade + 7}, ${shade - 4})`;
      g.fillRect(x, 0, 2 + Math.random() * 3, 256);

      const bv = 55 + Math.floor(Math.random() * 155);
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(x, 0, 2, 256);
    }

    // Nós e rachaduras escuras
    for (let i = 0; i < 160; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const h = 14 + Math.random() * 44;
      g.fillStyle = 'rgba(10, 7, 5, 0.65)';
      g.fillRect(x, y, 2, h);
      b.fillStyle = 'rgba(20, 20, 20, 0.85)';
      b.fillRect(x, y, 2, h);
    }

    return {
      map: configureTexture(cColor, { repeatX: 2, repeatY: 3, srgb: true }),
      bumpMap: configureTexture(cBump, { repeatX: 2, repeatY: 3, srgb: false }),
    };
  }

  _createAsphaltTextures() {
    const { canvas: cColor, ctx: g } = createCanvas(256, 512);
    const { canvas: cBump, ctx: b } = createCanvas(256, 512);

    g.fillStyle = '#272b33';
    g.fillRect(0, 0, 256, 512);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, 256, 512);

    // Granulado do asfalto
    for (let i = 0; i < 5500; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 512;
      const v = 30 + Math.floor(Math.random() * 30);
      g.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      g.fillRect(x, y, 2, 2);

      const bv = 80 + Math.floor(Math.random() * 110);
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(x, y, 2, 2);
    }

    // Rachaduras no asfalto velho
    g.strokeStyle = 'rgba(6, 7, 9, 0.85)';
    b.strokeStyle = 'rgba(18, 18, 18, 0.9)';
    for (let i = 0; i < 14; i++) {
      let cx = 20 + Math.random() * 216;
      let cy = Math.random() * 512;
      g.lineWidth = 1.5;
      b.lineWidth = 2;
      g.beginPath();
      b.beginPath();
      g.moveTo(cx, cy);
      b.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 32;
        cy += 12 + Math.random() * 26;
        g.lineTo(cx, cy);
        b.lineTo(cx, cy);
      }
      g.stroke();
      b.stroke();
    }

    // Faixas laterais desgastadas
    g.fillStyle = 'rgba(215, 215, 205, 0.58)';
    g.fillRect(14, 0, 6, 512);
    g.fillRect(236, 0, 6, 512);

    // Faixa amarela central tracejada desgastada
    g.fillStyle = 'rgba(225, 178, 68, 0.78)';
    for (let y = 16; y < 512; y += 96) {
      g.fillRect(123, y, 10, 54);
    }

    return {
      map: configureTexture(cColor, { repeatX: 1, repeatY: 16, srgb: true }),
      bumpMap: configureTexture(cBump, { repeatX: 1, repeatY: 16, srgb: false }),
    };
  }

  _createStoneTextures() {
    const { canvas: cColor, ctx: g } = createCanvas(256, 256);
    const { canvas: cBump, ctx: b } = createCanvas(256, 256);

    g.fillStyle = '#484c56';
    g.fillRect(0, 0, 256, 256);
    b.fillStyle = '#909090';
    b.fillRect(0, 0, 256, 256);

    // Blocos rústicos de pedra
    const rows = 6;
    const rowH = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * 32;
      for (let x = -32; x < 256; x += 64) {
        const v = 64 + Math.floor(Math.random() * 34);
        g.fillStyle = `rgb(${v}, ${v + 2}, ${v + 4})`;
        g.fillRect(x + offset + 2, r * rowH + 2, 60, rowH - 4);

        const bv = 135 + Math.floor(Math.random() * 55);
        b.fillStyle = `rgb(${bv},${bv},${bv})`;
        b.fillRect(x + offset + 2, r * rowH + 2, 60, rowH - 4);
      }
    }

    // Ruído e limo
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const v = 22 + Math.floor(Math.random() * 34);
      g.fillStyle = `rgba(${v},${v + 4},${v},0.45)`;
      g.fillRect(x, y, 3, 3);
    }

    return {
      map: configureTexture(cColor, { repeatX: 2, repeatY: 2, srgb: true }),
      bumpMap: configureTexture(cBump, { repeatX: 2, repeatY: 2, srgb: false }),
    };
  }

  _createWoodTextures() {
    const { canvas: cColor, ctx: g } = createCanvas(256, 256);
    const { canvas: cBump, ctx: b } = createCanvas(256, 256);

    g.fillStyle = '#443124';
    g.fillRect(0, 0, 256, 256);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, 256, 256);

    const planks = 6;
    const ph = 256 / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      const base = 54 + Math.floor(Math.random() * 26);
      g.fillStyle = `rgb(${base + 14}, ${base + 4}, ${base - 4})`;
      g.fillRect(0, y + 2, 256, ph - 4);

      b.fillStyle = `rgb(${120 + (i % 2) * 35}, ${120 + (i % 2) * 35}, ${120 + (i % 2) * 35})`;
      b.fillRect(0, y + 2, 256, ph - 4);

      // Veios da madeira
      for (let j = 0; j < 28; j++) {
        g.fillStyle = 'rgba(12, 8, 5, 0.25)';
        g.fillRect(0, y + 3 + Math.random() * (ph - 6), 256, 1.5);
      }
    }

    return {
      map: configureTexture(cColor, { repeatX: 2, repeatY: 2, srgb: true }),
      bumpMap: configureTexture(cBump, { repeatX: 2, repeatY: 2, srgb: false }),
    };
  }

  _createRitualCircleTexture() {
    const { canvas, ctx: g } = createCanvas(512, 512);
    g.clearRect(0, 0, 512, 512);

    const cx = 256;
    const cy = 256;

    // Brilho sutil de fundo
    const rad = g.createRadialGradient(cx, cy, 20, cx, cy, 240);
    rad.addColorStop(0, 'rgba(220, 30, 42, 0.32)');
    rad.addColorStop(0.75, 'rgba(170, 14, 24, 0.14)');
    rad.addColorStop(1, 'rgba(170, 14, 24, 0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 512, 512);

    g.strokeStyle = '#ff2a3c';
    g.shadowColor = '#ff1a2c';
    g.shadowBlur = 12;

    // Anéis concêntricos
    g.lineWidth = 7;
    g.beginPath();
    g.arc(cx, cy, 224, 0, Math.PI * 2);
    g.stroke();

    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, cy, 192, 0, Math.PI * 2);
    g.stroke();

    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, 98, 0, Math.PI * 2);
    g.stroke();

    // Estrela ritual (pentagrama)
    g.lineWidth = 6;
    const pts = [];
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      pts.push([cx + Math.cos(a) * 190, cy + Math.sin(a) * 190]);
    }
    const order = [0, 2, 4, 1, 3, 0];
    g.beginPath();
    g.moveTo(pts[order[0]][0], pts[order[0]][1]);
    for (let i = 1; i < order.length; i++) {
      g.lineTo(pts[order[i]][0], pts[order[i]][1]);
    }
    g.stroke();

    // Runas simples entre os anéis
    g.font = 'bold 22px serif';
    g.fillStyle = '#ff5464';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const runes = ['ᚦ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ', 'ᚺ', 'ᚾ', 'ᛁ', 'ᛃ', 'ᛇ', 'ᛉ', 'ᛊ', 'ᛏ', 'ᛒ'];
    for (let i = 0; i < runes.length; i++) {
      const a = (i / runes.length) * Math.PI * 2;
      const rx = cx + Math.cos(a) * 208;
      const ry = cy + Math.sin(a) * 208;
      g.save();
      g.translate(rx, ry);
      g.rotate(a + Math.PI / 2);
      g.fillText(runes[i], 0, 0);
      g.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  _createGlowSpriteTexture() {
    const { canvas, ctx: g } = createCanvas(128, 128);
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.72)');
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.2)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  _createSmokeSpriteTexture() {
    const { canvas, ctx: g } = createCanvas(128, 128);
    g.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 6; i++) {
      const ox = 48 + Math.random() * 32;
      const oy = 48 + Math.random() * 32;
      const r = 24 + Math.random() * 24;
      const grad = g.createRadialGradient(ox, oy, 2, ox, oy, r);
      grad.addColorStop(0, 'rgba(210, 215, 225, 0.36)');
      grad.addColorStop(1, 'rgba(180, 185, 195, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(ox, oy, r, 0, Math.PI * 2);
      g.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  createPaperTexture(phrase, index) {
    const { canvas, ctx: g } = createCanvas(256, 340);

    // Papel envelhecido
    const grad = g.createLinearGradient(0, 0, 256, 340);
    grad.addColorStop(0, '#e9dcc0');
    grad.addColorStop(0.6, '#d9c69e');
    grad.addColorStop(1, '#c5ad80');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 340);

    // Bordas sujas / queimadas
    g.strokeStyle = 'rgba(46, 26, 14, 0.55)';
    g.lineWidth = 14;
    g.strokeRect(0, 0, 256, 340);

    // Mancha de sangue discreta
    const blood = g.createRadialGradient(210, 285, 4, 210, 285, 58);
    blood.addColorStop(0, 'rgba(130, 12, 18, 0.55)');
    blood.addColorStop(1, 'rgba(130, 12, 18, 0)');
    g.fillStyle = blood;
    g.fillRect(140, 220, 116, 120);

    // Cabeçalho
    g.fillStyle = '#5e1116';
    g.font = 'bold 18px monospace';
    g.textAlign = 'center';
    g.fillText(`PAPEL #${index + 1} / 7`, 128, 46);

    g.strokeStyle = 'rgba(94, 17, 22, 0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(34, 60);
    g.lineTo(222, 60);
    g.stroke();

    // Frase do Figue com quebra de linha
    g.fillStyle = '#1c120d';
    g.font = 'bold 20px Georgia, serif';
    const words = phrase.split(' ');
    const lines = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (g.measureText(test).width > 200) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);

    let y = 112;
    for (const line of lines) {
      g.fillText(line, 128, y);
      y += 28;
    }

    // Assinatura rabiscada
    g.fillStyle = '#6c1018';
    g.font = 'italic bold 22px Georgia, serif';
    g.fillText('— O FIGUE', 128, 294);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
}
