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

// ---------------------------------------------------------------- Fassaden
//
// Jede Fassade besteht aus einer Farbtextur (map) und einer ORM-Textur
// (G = Rauheit, B = Metallizität), damit Glas spiegelt und Putz matt bleibt.
// 512 px = 12 m breit/hoch = 4 Achsen x 4 Etagen à 3 m.

// Warme und kühle Zimmerlichter für beleuchtete Fenster bei Nacht
const WINDOW_LIGHTS = ['#ffcf8a', '#ffc070', '#ffd9a6', '#ffe6c2', '#bfe0ff', '#ffb36b', '#f7a8d8', '#9fe8ff'];

/**
 * mode: 'color' (Farbe), 'orm' (Rauheit/Metall) oder 'emit' (Leuchtkarte für die Nacht:
 * schwarz, nur beleuchtete Fenster und Schilder sind hell).
 */
function painter(g, mode, E = Math.random) {
  return {
    mode,
    rect(x, y, w, h, color, rough, metal, glow = null) {
      if (mode === 'color') g.fillStyle = color;
      else if (mode === 'orm') g.fillStyle = `rgb(255,${Math.round(rough * 255)},${Math.round(metal * 255)})`;
      else g.fillStyle = glow || '#000';
      g.fillRect(x, y, w, h);
    },
    glass(x, y, w, h, top, bottom, rough = 0.06, metal = 0.75, litChance = 0.45) {
      if (mode === 'color') {
        const grad = g.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0, top);
        grad.addColorStop(1, bottom);
        g.fillStyle = grad;
      } else if (mode === 'orm') {
        g.fillStyle = `rgb(255,${Math.round(rough * 255)},${Math.round(metal * 255)})`;
      } else if (E() < litChance) {
        // Zimmerlicht: oben etwas dunkler (Decke), unten heller
        const c = new THREE.Color(WINDOW_LIGHTS[(E() * WINDOW_LIGHTS.length) | 0]).multiplyScalar(0.55 + E() * 0.45);
        const grad = g.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0, `#${c.clone().multiplyScalar(0.6).getHexString()}`);
        grad.addColorStop(1, `#${c.getHexString()}`);
        g.fillStyle = grad;
      } else {
        g.fillStyle = '#000';
      }
      g.fillRect(x, y, w, h);
    },
    // nur in der Farbtextur
    paint(fn) {
      if (mode === 'color') fn(g);
    },
    // nur in der Leuchtkarte
    emit(fn) {
      if (mode === 'emit') fn(g);
    },
  };
}

const STYLES = {
  // Putzfassade (Miami / Art déco), Fenster mit Rahmen, Sims, teils Jalousien
  plaster(p, L, N, pal) {
    p.rect(0, 0, 512, 512, pal.wall, 0.92, 0);
    p.paint((g) => {
      blotches(g, 512, 512, N, 18, ['rgba(0,0,0,0.05)', 'rgba(255,255,255,0.06)'], 30, 120);
      speckle(g, 512, 512, N, 5000, ['rgba(0,0,0,0.05)', 'rgba(255,255,255,0.07)'], 1.5);
    });
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const x = col * 128;
        const y = row * 128;
        p.rect(x, y + 119, 128, 9, pal.trim, 0.85, 0);
        p.paint((g) => { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x, y + 116, 128, 3); });
        p.rect(x + 26, y + 18, 76, 86, pal.trim, 0.6, 0);
        p.glass(x + 31, y + 23, 66, 76, '#8ea3b5', '#3f5163');
        if (L() < 0.35) {
          const h = 76 * (0.2 + L() * 0.7);
          p.rect(x + 31, y + 23, 66, h, '#e6ddc9', 0.9, 0);
          p.paint((g) => {
            g.fillStyle = 'rgba(0,0,0,0.08)';
            for (let s = y + 25; s < y + 23 + h; s += 4) g.fillRect(x + 31, s, 66, 1);
          });
        }
        p.rect(x + 62, y + 23, 4, 76, pal.trim, 0.6, 0);
        p.rect(x + 22, y + 104, 84, 6, pal.trim, 0.7, 0);
        p.paint((g) => { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 24, y + 110, 80, 4); });
      }
    }
  },

  // Backstein mit Sturz und Sprossenfenstern
  brick(p, L, N, pal) {
    p.rect(0, 0, 512, 512, pal.mortar, 0.95, 0);
    p.paint((g) => {
      const base = new THREE.Color(pal.wall);
      for (let row = 0; row < 128; row++) {
        const off = row % 2 ? 6 : 0;
        for (let bx = -off; bx < 512; bx += 12) {
          const v = (N() - 0.5) * 0.18;
          const c = base.clone().offsetHSL(0, 0, v);
          g.fillStyle = `#${c.getHexString()}`;
          g.fillRect(bx, row * 4, 11, 3);
        }
      }
      blotches(g, 512, 512, N, 14, ['rgba(0,0,0,0.08)'], 30, 100);
    });
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const x = col * 128;
        const y = row * 128;
        p.rect(x + 30, y + 10, 68, 9, '#d6cfc0', 0.85, 0);
        p.rect(x + 34, y + 19, 60, 86, '#2d322f', 0.5, 0.1);
        p.glass(x + 38, y + 23, 52, 78, '#91a6b6', '#3c4c5a');
        p.rect(x + 62, y + 23, 4, 78, '#2d322f', 0.5, 0.1);
        p.rect(x + 38, y + 58, 52, 4, '#2d322f', 0.5, 0.1);
        p.rect(x + 30, y + 105, 68, 7, '#d6cfc0', 0.85, 0);
        p.paint((g) => { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x + 32, y + 112, 64, 4); });
      }
    }
  },

  // Glas-Bürofassade mit Brüstungsbändern und Alu-Profilen
  glass(p, L, N, pal) {
    for (let row = 0; row < 4; row++) {
      for (let pan = 0; pan < 8; pan++) {
        const x = pan * 64;
        const y = row * 128;
        const t = new THREE.Color(pal.glassTop).offsetHSL(0, 0, (L() - 0.5) * 0.06);
        const b = new THREE.Color(pal.glassBottom).offsetHSL(0, 0, (L() - 0.5) * 0.05);
        p.glass(x, y, 64, 100, `#${t.getHexString()}`, `#${b.getHexString()}`, 0.04, 0.9, 0.35);
      }
      p.rect(0, row * 128 + 100, 512, 28, pal.spandrel, 0.45, 0.5);
      p.rect(0, row * 128 + 98, 512, 4, '#a3a9ae', 0.35, 0.9);
      p.rect(0, row * 128, 512, 3, '#a3a9ae', 0.35, 0.9);
    }
    for (let pan = 0; pan < 8; pan++) p.rect(pan * 64 - 2, 0, 4, 512, '#a3a9ae', 0.35, 0.9);
  },

  // Sichtbeton mit Fensterbändern
  concrete(p, L, N, pal) {
    p.rect(0, 0, 512, 512, pal.wall, 0.9, 0);
    p.paint((g) => {
      speckle(g, 512, 512, N, 9000, ['rgba(0,0,0,0.06)', 'rgba(255,255,255,0.06)'], 1.6);
      blotches(g, 512, 512, N, 20, ['rgba(0,0,0,0.06)', 'rgba(255,255,255,0.05)'], 20, 80);
      g.fillStyle = 'rgba(0,0,0,0.12)';
      for (let i = 0; i < 512; i += 128) g.fillRect(i, 0, 2, 512);
    });
    for (let row = 0; row < 4; row++) {
      const y = row * 128;
      p.rect(0, y + 28, 512, 70, '#2a2d30', 0.4, 0.6);
      for (let pan = 0; pan < 8; pan++) {
        p.glass(pan * 64 + 3, y + 32, 58, 62, '#9fb2c0', '#45576a', 0.05, 0.8);
      }
      p.paint((g) => { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y + 98, 512, 5); });
    }
  },
};

export const FACADES = [
  { style: 'plaster', pal: { wall: '#efe4cf', trim: '#ffffff' } },
  { style: 'plaster', pal: { wall: '#f3c9b2', trim: '#fbf3ea' } },
  { style: 'plaster', pal: { wall: '#bfe0d2', trim: '#f7f7f2' } },
  { style: 'plaster', pal: { wall: '#f4d7e0', trim: '#ffffff' } },
  { style: 'plaster', pal: { wall: '#e9e7e1', trim: '#c9b48c' } },
  { style: 'brick', pal: { wall: '#9a4b36', mortar: '#b8ada0' } },
  { style: 'brick', pal: { wall: '#7a5a44', mortar: '#a9a092' } },
  { style: 'glass', pal: { glassTop: '#9cc0cf', glassBottom: '#3c6375', spandrel: '#3b4148' } },
  { style: 'glass', pal: { glassTop: '#a8c7b8', glassBottom: '#3c5f54', spandrel: '#2f3633' } },
  { style: 'glass', pal: { glassTop: '#c9b49a', glassBottom: '#5a4636', spandrel: '#3d3833' } },
  { style: 'concrete', pal: { wall: '#c9c5bd' } },
  { style: 'concrete', pal: { wall: '#d8cdbb' } },
];

/** Erzeugt alle Fassaden. ORM-Texturen werden pro Stil geteilt (gleiches Layout). */
export function facadeTextures(renderer) {
  const orms = {};
  return FACADES.map(({ style, pal }) => {
    const draw = (mode) => {
      const [c, g] = makeCanvas(512, 512);
      // Layout-Zufall pro Stil fest, damit Farbe und ORM übereinstimmen
      STYLES[style](painter(g, mode), mulberry32(style.length * 97), mulberry32(Math.random() * 1e9), pal);
      return c;
    };
    if (!orms[style]) orms[style] = toTexture(draw('orm'), renderer, false);
    return { style, map: toTexture(draw('color'), renderer), orm: orms[style], emit: toTexture(draw('emit'), renderer) };
  });
}

/** Ladenzeile fürs Erdgeschoss: 512 x 192 px = 12 m x 4,5 m (2 Läden). */
export function storefrontTextures(renderer) {
  const signColors = ['#b8322c', '#1f5e8c', '#2f7d4a', '#d79a22', '#6a3d8f', '#232323', '#0f7d8c', '#c2185b'];
  const draw = (mode, seed) => {
    const [c, g] = makeCanvas(512, 192);
    const p = painter(g, mode);
    const L = mulberry32(seed);
    const N = mulberry32(seed * 7 + 1);
    p.rect(0, 0, 512, 192, '#d5cdbd', 0.85, 0);
    p.paint((gg) => speckle(gg, 512, 192, N, 2500, ['rgba(0,0,0,0.06)', 'rgba(255,255,255,0.08)'], 1.4));
    for (let s = 0; s < 2; s++) {
      const x = s * 256;
      const sign = signColors[(L() * signColors.length) | 0];
      // Leuchtschild: bei Nacht neonfarben
      const neon = `#${new THREE.Color(sign).offsetHSL(0, 0.2, 0.12).getHexString()}`;
      p.rect(x + 8, 8, 240, 34, sign, 0.45, 0.2, neon);
      p.emit((gg) => { gg.strokeStyle = '#fff'; gg.lineWidth = 2; gg.strokeRect(x + 10, 10, 236, 30); });
      const letters = (gg, R) => {
        gg.fillStyle = 'rgba(255,255,255,0.9)';
        let lx = x + 30 + R() * 30;
        const n = 4 + ((R() * 6) | 0);
        for (let k = 0; k < n; k++) {
          const w = 8 + R() * 10;
          gg.fillRect(lx, 17, w, 16);
          lx += w + 5;
        }
      };
      // gleiche Buchstaben in Farbe und Leuchtkarte
      const seedL = L();
      p.paint((gg) => { const L2 = mulberry32(seedL * 1e9); letters(gg, L2); });
      p.emit((gg) => { const L2 = mulberry32(seedL * 1e9); letters(gg, L2); });
      // Schaufenster
      p.rect(x + 12, 52, 160, 134, '#26282b', 0.4, 0.6);
      p.glass(x + 16, 56, 152, 126, '#7f93a4', '#20292f', 0.05, 0.55, 0.85);
      p.paint((gg) => {
        for (let k = 0; k < 7; k++) {
          gg.fillStyle = `hsla(${N() * 360},40%,${40 + N() * 30}%,0.35)`;
          gg.fillRect(x + 22 + N() * 120, 110 + N() * 50, 14 + N() * 20, 10 + N() * 25);
        }
        gg.fillStyle = 'rgba(255,240,200,0.12)';
        gg.fillRect(x + 16, 56, 152, 20);
      });
      // Tür
      p.rect(x + 184, 52, 62, 140, '#26282b', 0.4, 0.6);
      p.glass(x + 190, 58, 50, 134, '#8195a6', '#252e35', 0.05, 0.55, 0.6);
      p.rect(x + 230, 115, 4, 22, '#c0c0c0', 0.3, 1);
      p.rect(x, 184, 256, 8, '#8c867c', 0.9, 0);
    }
    return c;
  };
  return [1, 2, 3].map((seed) => ({
    map: toTexture(draw('color', seed), renderer),
    orm: toTexture(draw('orm', seed), renderer, false),
    emit: toTexture(draw('emit', seed), renderer),
  }));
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

/** Weicher, runder Lichtfleck (für Laternen am Boden). */
export function glowTexture() {
  const [c, g] = makeCanvas(128, 128);
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Scheinwerferkegel von oben: zwei Lichtkeulen (linker und rechter Scheinwerfer),
 * die direkt am Auto beginnen, sich auffächern und nach vorne weich verlaufen.
 * Oben im Canvas (Zeile 0) = am Auto, unten = weit vorne.
 */
export function beamTexture() {
  const W = 256;
  const H = 512;
  const [c, g] = makeCanvas(W, H);
  const img = g.createImageData(W, H);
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
  for (let i = 0; i < W * H; i++) {
    const v = Math.pow(vals[i] / max, 0.85);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255;
    img.data[i * 4 + 3] = Math.round(v * 255);
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
