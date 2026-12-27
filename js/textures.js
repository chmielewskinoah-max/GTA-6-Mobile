import * as THREE from 'three';

// Prozedural erzeugte Texturen (Canvas) – keine externen Bilddateien nötig.

export function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(canvas, renderer, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function speckle(g, w, h, rand, count, colors, maxSize = 2) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[(rand() * colors.length) | 0];
    const s = 0.6 + rand() * maxSize;
    g.fillRect(rand() * w, rand() * h, s, s);
  }
}

/** Weiche Flecken, nahtlos kachelbar (werden an den Rändern gespiegelt gezeichnet). */
function blotches(g, w, h, rand, count, colors, rMin, rMax) {
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = rMin + rand() * (rMax - rMin);
    const col = colors[(rand() * colors.length) | 0];
    for (const dx of [-w, 0, w]) {
      for (const dy of [-h, 0, h]) {
        const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        grad.addColorStop(0, col);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
  }
}

// ---------------------------------------------------------------- Boden

/** Asphalt, 512 px = 8 m */
export function asphaltTexture(renderer) {
  const [c, g] = makeCanvas(512, 512);
  const rand = mulberry32(11);
  g.fillStyle = '#46484c';
  g.fillRect(0, 0, 512, 512);
  blotches(g, 512, 512, rand, 30, ['rgba(20,20,24,0.18)', 'rgba(110,110,115,0.12)'], 30, 140);
  speckle(g, 512, 512, rand, 30000, ['#3a3c40', '#505257', '#5d5f63', '#2e3033', '#6b6c6f', '#43454a'], 1.6);
  // feine Risse
  g.strokeStyle = 'rgba(15,15,18,0.55)';
  g.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    let x = rand() * 512;
    let y = rand() * 512;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 12; k++) {
      x += (rand() - 0.5) * 22;
      y += (rand() - 0.5) * 22;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  return toTexture(c, renderer);
}

/** Gehwegplatten, 512 px = 3 m (2 x 2 Platten) */
export function sidewalkTexture(renderer) {
  const [c, g] = makeCanvas(512, 512);
  const rand = mulberry32(21);
  g.fillStyle = '#bdb9b0';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const l = (rand() - 0.5) * 0.12;
      g.fillStyle = l > 0 ? `rgba(255,255,255,${l})` : `rgba(0,0,0,${-l})`;
      g.fillRect(i * 256, j * 256, 256, 256);
    }
  }
  blotches(g, 512, 512, rand, 25, ['rgba(80,75,65,0.10)', 'rgba(255,255,255,0.08)'], 20, 90);
  speckle(g, 512, 512, rand, 16000, ['#a8a49b', '#c9c5bc', '#9c988f', '#d2cec6'], 1.4);
  g.fillStyle = '#86827a';
  for (const p of [0, 256]) {
    g.fillRect(p - 2, 0, 4, 512);
    g.fillRect(0, p - 2, 512, 4);
  }
  g.fillRect(510, 0, 2, 512);
  g.fillRect(0, 510, 512, 2);
  return toTexture(c, renderer);
}

/** Rasen, 512 px = 4 m */
export function grassTexture(renderer) {
  const [c, g] = makeCanvas(512, 512);
  const rand = mulberry32(31);
  g.fillStyle = '#56763a';
  g.fillRect(0, 0, 512, 512);
  blotches(g, 512, 512, rand, 30, ['rgba(140,150,70,0.22)', 'rgba(30,60,20,0.22)'], 30, 120);
  const greens = ['#4a6b30', '#5f823f', '#6d8f45', '#3f5e2a', '#7a9a4c', '#58783a'];
  g.lineWidth = 1.3;
  for (let i = 0; i < 26000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const a = rand() * Math.PI * 2;
    const len = 3 + rand() * 6;
    g.strokeStyle = greens[(rand() * greens.length) | 0];
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  return toTexture(c, renderer);
}

/** Kiesdach, 256 px = 4 m */
export function roofTexture(renderer) {
  const [c, g] = makeCanvas(256, 256);
  const rand = mulberry32(41);
  g.fillStyle = '#6d6c69';
  g.fillRect(0, 0, 256, 256);
  blotches(g, 256, 256, rand, 12, ['rgba(30,30,30,0.2)', 'rgba(200,200,190,0.12)'], 20, 70);
  speckle(g, 256, 256, rand, 9000, ['#5a5956', '#83827e', '#4c4b49', '#999893'], 1.5);
  return toTexture(c, renderer);
}

// ---------------------------------------------------------------- Vegetation

/** Palmwedel mit Alpha, 256 x 512 (Breite x Länge) */
export function frondTexture(renderer) {
  const [c, g] = makeCanvas(256, 512);
  const rand = mulberry32(51);
  g.clearRect(0, 0, 256, 512);
  g.lineCap = 'round';
  for (let y = 20; y < 500; y += 7) {
    const t = y / 512;
    const len = 118 * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (0.85 + rand() * 0.2);
    for (const side of [-1, 1]) {
      const shade = 30 + rand() * 25;
      g.strokeStyle = `hsl(${85 + rand() * 20}, ${45 + rand() * 15}%, ${shade}%)`;
      g.lineWidth = 5 - t * 2;
      g.beginPath();
      g.moveTo(128, y);
      g.quadraticCurveTo(128 + side * len * 0.5, y + 10, 128 + side * len, y + 34 + rand() * 10);
      g.stroke();
    }
  }
  g.strokeStyle = '#6b7a3a';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(128, 0);
  g.lineTo(128, 505);
  g.stroke();
  const t = toTexture(c, renderer);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Palmenstamm mit Ringen, 128 x 256 */
export function palmBarkTexture(renderer) {
  const [c, g] = makeCanvas(128, 256);
  const rand = mulberry32(61);
  g.fillStyle = '#8a7a62';
  g.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 16) {
    g.fillStyle = '#6a5c48';
    g.fillRect(0, y, 128, 4);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(0, y + 5, 128, 3);
  }
  speckle(g, 128, 256, rand, 3000, ['rgba(0,0,0,0.12)', 'rgba(255,255,255,0.08)'], 1.5);
  return toTexture(c, renderer);
}

// ---------------------------------------------------------------- Licht

/**
 * Überall dieselbe Farbe, nur die Deckkraft ändert sich: Pixel selbst rechnen statt auf eine Leinwand malen.
 * Safari (iPhone, iPad) rastert weiche Verläufe je Farbkanal etwas anders – in den großen Lichtflecken am Hafen
 * wurden daraus bunte Punkte. alpha(x, y) mit x nach rechts und y nach unten.
 */
export function alphaTexture(w, h, alpha, [r, g, b] = [255, 255, 255]) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = ((h - 1 - y) * w + x) * 4;
      d[o] = r; d[o + 1] = g; d[o + 2] = b;
      d[o + 3] = Math.round(Math.max(0, Math.min(1, alpha(x, y))) * 255);
    }
  }
  const t = new THREE.DataTexture(d, w, h);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Weicher runder Lichtfleck (Laternen am Boden, Scheinwerfer von Weitem). stops = [Abstand 0…1, Deckkraft] von der Mitte nach außen */
export function glowTexture(stops = [[0, 1], [0.35, 0.55], [1, 0]]) {
  const n = 128;
  return alphaTexture(n, n, (x, y) => {
    const r = Math.min(1, Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2));
    let i = 0;
    while (i < stops.length - 2 && r > stops[i + 1][0]) i++;
    const [r0, a0] = stops[i];
    const [r1, a1] = stops[i + 1];
    return a0 + ((a1 - a0) * (r - r0)) / (r1 - r0);
  });
}

/**
 * Scheinwerferkegel von oben: zwei Lichtkeulen (linker und rechter Scheinwerfer),
 * die direkt am Auto beginnen, sich auffächern und nach vorne weich verlaufen.
 * Oben im Canvas (Zeile 0) = am Auto, unten = weit vorne.
 */
export function beamTexture() {
  const W = 256;
  const H = 512;
  let max = 0;
  const vals = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const d = y / (H - 1);                // 0 = am Auto, 1 = ganz vorne
    const spread = 0.06 + 0.3 * d;         // Breite einer Keule
    const sep = 0.14 * (1 - d * 0.7);      // Abstand der Keulen zur Mitte
    // Helligkeit: kurz hinter der Stoßstange am hellsten, dann ~1/Entfernung
    const fall = Math.pow(Math.min(1, d / 0.1), 1.5) * Math.pow(1 - d, 1.4) / (0.4 + d * 2.0);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1) - 0.5;
      const a = (u - sep) / spread;
      const b = (u + sep) / spread;
      const v = (Math.exp(-a * a * 2.2) + Math.exp(-b * b * 2.2)) * fall;
      vals[y * W + x] = v;
      if (v > max) max = v;
    }
  }
  return alphaTexture(W, H, (x, y) => Math.pow(vals[y * W + x] / max, 0.85));
}

// ---------------------------------------------------------------- Umland

/** Neutrale Bodenstruktur (Gras/Erde), Farbe kommt aus den Vertexfarben. 512 px = 5 m */
export function terrainTexture(renderer) {
  const [c, g] = makeCanvas(512, 512);
  const rand = mulberry32(71);
  g.fillStyle = '#d8d8d8';
  g.fillRect(0, 0, 512, 512);
  blotches(g, 512, 512, rand, 40, ['rgba(255,255,255,0.16)', 'rgba(0,0,0,0.10)'], 30, 120);
  const greys = ['#c2c2c2', '#e8e8e8', '#b4b4b4', '#f4f4f4', '#cfcfcf', '#a8a8a8'];
  g.lineWidth = 1.2;
  for (let i = 0; i < 22000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const a = rand() * Math.PI * 2;
    const len = 2.5 + rand() * 5;
    g.strokeStyle = greys[(rand() * greys.length) | 0];
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  return toTexture(c, renderer);
}

/** Feldweg / Schotter, 512 px = 8 m */
export function dirtTexture(renderer) {
  const [c, g] = makeCanvas(512, 512);
  const rand = mulberry32(73);
  g.fillStyle = '#8c7a5e';
  g.fillRect(0, 0, 512, 512);
  blotches(g, 512, 512, rand, 30, ['rgba(60,45,30,0.18)', 'rgba(200,185,150,0.16)'], 20, 90);
  speckle(g, 512, 512, rand, 26000, ['#7a684e', '#a08d6e', '#6b5b44', '#b3a184', '#5c4e3b'], 2.2);
  // Fahrspuren
  g.fillStyle = 'rgba(70,55,38,0.22)';
  g.fillRect(150, 0, 60, 512);
  g.fillRect(302, 0, 60, 512);
  return toTexture(c, renderer);
}

/** Dachziegel (grau, wird eingefärbt), 256 px = 2 m */
export function roofTileTexture(renderer) {
  const [c, g] = makeCanvas(256, 256);
  const rand = mulberry32(79);
  g.fillStyle = '#d4d4d4';
  g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const shift = row % 2 ? 16 : 0;
    for (let x = -32; x < 256; x += 32) {
      const l = 190 + rand() * 50;
      g.fillStyle = `rgb(${l},${l},${l})`;
      g.fillRect(x + shift + 1, y + 1, 30, 30);
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(x + shift, y + 26, 32, 6);
    }
  }
  speckle(g, 256, 256, rand, 2500, ['rgba(0,0,0,0.12)', 'rgba(255,255,255,0.12)'], 1.4);
  return toTexture(c, renderer);
}

/**
 * Hauswände als Atlas: 6 Farben untereinander, je 128 px hoch (= ein Stockwerk, 3 m),
 * 512 px breit (= 8 m) mit zwei Fenstern. mask = Glas (rot) für windows.js.
 */
export const HOUSE_COLORS = ['#efe4cc', '#bcd0dd', '#c9d3b5', '#ebc4ab', '#f3f2ec', '#efdca2'];
export function houseAtlas(renderer) {
  const H = 128 * HOUSE_COLORS.length;
  const [c, g] = makeCanvas(512, H);
  const [ce, ge] = makeCanvas(512, H);
  const rand = mulberry32(83);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, 512, H);
  HOUSE_COLORS.forEach((col, k) => {
    const y0 = k * 128;
    g.fillStyle = col;
    g.fillRect(0, y0, 512, 128);
    // Holzverkleidung
    for (let y = y0 + 3; y < y0 + 128; y += 7) {
      g.fillStyle = 'rgba(0,0,0,0.07)';
      g.fillRect(0, y, 512, 1.5);
      g.fillStyle = 'rgba(255,255,255,0.10)';
      g.fillRect(0, y + 1.5, 512, 1);
    }
    for (const wx of [90, 346]) {
      const wy = y0 + 128 - 2.2 * 42.7; // Oberkante 2,2 m über dem Boden
      const ww = 77;
      const wh = 1.3 * 42.7;
      g.fillStyle = '#f7f7f4';
      g.fillRect(wx - 5, wy - 5, ww + 10, wh + 12);
      const grd = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
      grd.addColorStop(0, '#5d7487');
      grd.addColorStop(0.5, '#2d3c4a');
      grd.addColorStop(1, '#41566a');
      g.fillStyle = grd;
      g.fillRect(wx, wy, ww, wh);
      g.fillStyle = '#f7f7f4';
      g.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      g.fillRect(wx, wy + wh / 2 - 2, ww, 4);
      // Fensterläden
      g.fillStyle = 'rgba(60,70,80,0.55)';
      g.fillRect(wx - 22, wy - 3, 14, wh + 6);
      g.fillRect(wx + ww + 8, wy - 3, 14, wh + 6);
      ge.fillStyle = '#f00';
      ge.fillRect(wx, wy, ww, wh);
      ge.fillStyle = '#000';
      ge.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      ge.fillRect(wx, wy + wh / 2 - 2, ww, 4);
    }
  });
  return { map: toTexture(c, renderer), mask: toTexture(ce, renderer, false) };
}

/** Felder: Weizen, Gemüsereihen, gepflügt, Mais. 256 px = 8 m, Reihen entlang v. */
export function cropTextures(renderer) {
  const kinds = [
    { base: '#c9a94e', row: 'rgba(120,90,30,0.25)', fleck: ['#d8bb60', '#b8963e', '#e2c873'] },
    { base: '#6b5536', row: '#5d8a3a', fleck: ['#4f7a30', '#77a046', '#5a4630'] },
    { base: '#6e5338', row: 'rgba(40,28,18,0.35)', fleck: ['#5e4630', '#7d6043', '#4e3a27'] },
    { base: '#4f6e2c', row: 'rgba(30,50,15,0.45)', fleck: ['#5d8034', '#44622a', '#6b8f3d'] },
  ];
  return kinds.map((k, n) => {
    const [c, g] = makeCanvas(256, 256);
    const rand = mulberry32(90 + n);
    g.fillStyle = k.base;
    g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 32) {
      g.fillStyle = k.row;
      g.fillRect(x + 8, 0, n === 1 ? 14 : 10, 256);
    }
    speckle(g, 256, 256, rand, 7000, k.fleck, 2);
    return toTexture(c, renderer);
  });
}

/** Schild mit Schrift. emit = Leuchtschrift für die Nacht. */
export function signTexture(renderer, text, { w = 512, h = 128, bg = '#1d2a3a', fg = '#ffffff', glow = '#ffd27a', font = 'bold 84px sans-serif', border = null } = {}) {
  const [c, g] = makeCanvas(w, h);
  const [ce, ge] = makeCanvas(w, h);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, w, h);
  if (border) {
    g.strokeStyle = border;
    g.lineWidth = 10;
    g.strokeRect(8, 8, w - 16, h - 16);
    ge.strokeStyle = glow;
    ge.lineWidth = 10;
    ge.strokeRect(8, 8, w - 16, h - 16);
  }
  for (const [ctx, col] of [[g, fg], [ge, glow]]) {
    ctx.fillStyle = col;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 4);
  }
  const map = toTexture(c, renderer);
  const emit = toTexture(ce, renderer);
  map.wrapS = map.wrapT = emit.wrapS = emit.wrapT = THREE.ClampToEdgeWrapping;
  return { map, emit };
}

/** Freie Canvas-Textur (Tafeln, Bildschirme, Böden): draw(g, w, h) malt hinein. */
export function canvasTexture(renderer, w, h, draw, { repeat = false, seed = 1 } = {}) {
  const [c, g] = makeCanvas(w, h);
  draw(g, w, h, mulberry32(seed));
  const t = toTexture(c, renderer);
  if (!repeat) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
