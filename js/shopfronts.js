import * as THREE from 'three';
import { paint } from './geom.js';
import { mulberry32 } from './textures.js';

// Außenseite der drei Werkstätten (Schild, Verkleidung, Lampen, Kleinkram neben dem Tor), der schlichte
// Raum dahinter (nur kurz durch das offene Tor zu sehen, die richtige Halle steht in hallrooms.js) und
// das Bild des Rolltors. Alles wird mit dem jeweiligen Gebäude zusammengefasst: ein zusätzlicher
// Draw-Call je Werkstatt für die Schilder, sonst keiner.
//
// Koordinaten: Tormitte am Boden = Ursprung, +z zeigt nach draußen, x nach rechts (von der Straße aus gesehen).
// put(geo, kind, col): kind 'paint' (Fassade, shopPaint), 'room' (Raum dahinter, Material der Innenräume)
// 'floor' (dessen Boden, shopFloor) oder 'board' (Bild aus der gemeinsamen Schildertextur, shopBoards),
// col = Kollisionskasten [x, z, halbe Breite, halbe Tiefe, Höhe] für alles, was im Weg steht.

const SIZE = 1024;
// Bilder in der Schildertextur: [x, y, Breite, Höhe]
const R = {
  city: [0, 0, 1024, 180],
  air: [0, 184, 1024, 204],
  gas: [0, 392, 1024, 220],
  brick: [0, 616, 256, 256],
  window: [260, 616, 250, 180],
  wheels: [514, 616, 300, 250],
  late: [818, 616, 200, 100],
  open: [818, 720, 200, 110],
  tires: [0, 876, 256, 148],
  gate: [260, 800, 250, 110],
  prices: [818, 834, 200, 190],
  amber: [520, 876, 40, 40],
  white: [580, 876, 40, 40],
  warm: [640, 876, 40, 40],
  hazard: [514, 940, 300, 36],
  shutter: [260, 914, 250, 106],
};

/** Schrift in beide Bilder: normal und leuchtend (nachts). */
function text(g, e, str, x, y, font, color, glow = color, align = 'center', max) {
  for (const [c, col] of [[g, color], [e, glow]]) {
    if (!col) continue;
    c.font = font; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle';
    c.fillText(str, x, y, max);
  }
}

function drawBoards(g, e) {
  const rand = mulberry32(41);
  e.fillStyle = '#000';
  e.fillRect(0, 0, SIZE, SIZE);
  const fill = (r, col, glow) => { g.fillStyle = col; g.fillRect(...r); if (glow) { e.fillStyle = glow; e.fillRect(...r); } };
  // ---- Stadt: dunkles Schild mit Leuchtschrift
  {
    fill(R.city, '#101216');
    g.font = 'italic 900 128px system-ui, Arial, sans-serif';
    const w1 = g.measureText('MIRA').width;
    g.font = 'italic 900 78px system-ui, Arial, sans-serif';
    const w2 = g.measureText('CUSTOMS').width;
    const x = (1024 - w1 - w2 - 14) / 2;
    text(g, e, 'MIRA', x, 66, 'italic 900 128px system-ui, Arial, sans-serif', '#ffffff', '#ffffff', 'left');
    text(g, e, 'CUSTOMS', x + w1 + 14, 84, 'italic 900 78px system-ui, Arial, sans-serif', '#ff8a2a', '#ff7a1a', 'left');
    text(g, e, 'W E R K S T A T T   ·   T U N I N G', 512, 150, '700 34px system-ui, Arial, sans-serif', '#e3e7ec', '#b0b6bd');
  }
  // ---- Flugplatz: blaues Schild mit Schwinge
  {
    const [x0, y0, w, h] = R.air;
    fill(R.air, '#123a6b', '#0a1c33');
    for (const [c, a, b] of [[g, '#ffc83d', '#ffe08a'], [e, '#d49a20', '#e8c060']]) {
      c.fillStyle = a;
      c.beginPath(); c.moveTo(x0 + 742, y0 + 122); c.quadraticCurveTo(x0 + 850, y0 + 98, x0 + 978, y0 + 22); c.quadraticCurveTo(x0 + 930, y0 + 112, x0 + 742, y0 + 122); c.fill();
      c.fillStyle = b;
      c.beginPath(); c.moveTo(x0 + 742, y0 + 134); c.quadraticCurveTo(x0 + 860, y0 + 128, x0 + 930, y0 + 100); c.quadraticCurveTo(x0 + 880, y0 + 150, x0 + 742, y0 + 134); c.fill();
    }
    text(g, e, 'GRAHAM', x0 + 40, y0 + 76, '900 118px system-ui, Arial, sans-serif', '#ffffff', '#dfe9f5', 'left', 660);
    text(g, e, 'WERKSTATT  ·  AERO & AUTO TECHNIK', x0 + 44, y0 + 164, '700 38px system-ui, Arial, sans-serif', '#ffd257', '#c89a30', 'left', 900);
    g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(x0 + 5, y0 + 5, w - 10, h - 10);
  }
  // ---- Tankstelle: gemaltes Holzschild
  {
    const [x0, y0, w, h] = R.gas;
    for (let i = 0; i < 4; i++) { g.fillStyle = ['#7b2f22', '#742a1f', '#7f3325', '#702a20'][i]; g.fillRect(x0, y0 + (i * h) / 4, w, h / 4); }
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? '30,10,6' : '190,120,90'},${0.05 + rand() * 0.1})`; g.fillRect(x0 + rand() * w, y0 + rand() * h, 20 + rand() * 130, 1 + rand() * 2); }
    g.fillStyle = 'rgba(25,8,5,.7)'; for (let i = 1; i < 4; i++) g.fillRect(x0, y0 + (i * h) / 4 - 1, w, 3);
    e.fillStyle = '#180a06'; e.fillRect(...R.gas);
    text(g, e, "EARL'S GARAGE", x0 + 512, y0 + 88, "900 128px Georgia, 'Times New Roman', serif", '#f7e7c1', '#a8987a', 'center', 950);
    text(g, e, 'WERKSTATT  ·  FIXING THINGS SINCE 1974', x0 + 512, y0 + 180, "italic 700 40px Georgia, 'Times New Roman', serif", '#f0c35a', '#8f7433', 'center', 900);
    g.strokeStyle = '#f0c35a'; g.lineWidth = 5; g.strokeRect(x0 + 12, y0 + 12, w - 24, h - 24);
  }
  // Ziegel
  {
    const [x0, y0, w, h] = R.brick;
    g.fillStyle = '#a89d8e'; g.fillRect(x0, y0, w, h);
    for (let r = 0; r < 16; r++) for (let k = -1; k < 8; k++) {
      const v = rand();
      const x = k * 32 + (r % 2 ? 16 : 0);
      const xa = Math.max(0, x + 1); const xb = Math.min(w, x + 31);
      if (xb <= xa) continue;
      g.fillStyle = `rgb(${126 + v * 44},${62 + v * 26},${46 + v * 20})`;
      g.fillRect(x0 + xa, y0 + r * 16 + 1, xb - xa, 14);
    }
  }
  // Sprossenfenster (dahinter Licht)
  {
    const [x0, y0, w, h] = R.window;
    const gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, '#8fb0c4'); gr.addColorStop(1, '#4b6375');
    g.fillStyle = gr; g.fillRect(x0, y0, w, h);
    e.fillStyle = '#d9c08a'; e.fillRect(x0, y0, w, h);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(x0 + 30, y0 + h); g.lineTo(x0 + 110, y0); g.lineTo(x0 + 160, y0); g.lineTo(x0 + 80, y0 + h); g.fill();
    for (const [c, col] of [[g, '#e9ecef'], [e, '#1c1a14']]) { c.fillStyle = col; for (let i = 0; i <= 4; i++) c.fillRect(x0 + Math.min(w - 7, (i * w) / 4 - (i ? 3 : 0)), y0, 7, h); for (let i = 0; i <= 2; i++) c.fillRect(x0, y0 + Math.min(h - 7, (i * h) / 2 - (i ? 3 : 0)), w, 7); }
  }
  // Schaufenster mit Felgen
  {
    const [x0, y0, w, h] = R.wheels;
    for (const [c, a, b] of [[g, '#1b1d22', '#4a4038'], [e, '#0a0a0a', '#5a4630']]) { const gr = c.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, a); gr.addColorStop(1, b); c.fillStyle = gr; c.fillRect(x0, y0, w, h); }
    let i = 0;
    for (const yy of [68, 184]) {
      for (const [c, col] of [[g, '#ffd9a0'], [e, '#e8a860']]) { c.fillStyle = col; c.fillRect(x0, y0 + yy + 52, w, 4); }
      for (const xx of [56, 150, 244]) {
        const cols = ['#d6d9de', '#c98a2b', '#2b2d31', '#e8eaee', '#a81f1f', '#b9bdc4'];
        const spokes = [5, 10, 6, 12, 5, 8][i];
        for (const [c, k] of [[g, 1], [e, 0.55]]) {
          c.globalAlpha = k;
          c.fillStyle = '#0c0c0e'; c.beginPath(); c.arc(x0 + xx, y0 + yy, 47, 0, 7); c.fill();
          c.fillStyle = '#2a2c30'; c.beginPath(); c.arc(x0 + xx, y0 + yy, 37, 0, 7); c.fill();
          c.strokeStyle = cols[i]; c.lineWidth = 4; c.beginPath(); c.arc(x0 + xx, y0 + yy, 37, 0, 7); c.stroke();
          c.lineWidth = spokes > 8 ? 4 : 8;
          for (let s = 0; s < spokes; s++) { const a = (s / spokes) * Math.PI * 2 - Math.PI / 2; c.beginPath(); c.moveTo(x0 + xx, y0 + yy); c.lineTo(x0 + xx + Math.cos(a) * 36, y0 + yy + Math.sin(a) * 36); c.stroke(); }
          c.fillStyle = cols[i]; c.beginPath(); c.arc(x0 + xx, y0 + yy, 8, 0, 7); c.fill();
          c.globalAlpha = 1;
        }
        i++;
      }
    }
    g.fillStyle = 'rgba(200,225,255,.09)'; g.beginPath(); g.moveTo(x0 + 40, y0 + h); g.lineTo(x0 + 150, y0); g.lineTo(x0 + 230, y0); g.lineTo(x0 + 120, y0 + h); g.fill();
  }
  // Leuchtreklamen
  for (const [r, str, col, font] of [[R.late, 'open late', '#ff5aa5', 'italic 700 40px system-ui, Arial, sans-serif'], [R.open, 'OPEN', '#ff5340', "900 58px system-ui, Arial, sans-serif"]]) {
    fill(r, '#121216', '#000');
    for (const c of [g, e]) { c.strokeStyle = r === R.open ? '#52b8ff' : col; c.lineWidth = 5; c.beginPath(); c.roundRect(r[0] + 9, r[1] + 9, r[2] - 18, r[3] - 18, 20); c.stroke(); }
    text(g, e, str, r[0] + r[2] / 2, r[1] + r[3] / 2 + 3, font, col);
  }
  // Reifenwerbung (Tankstelle)
  {
    const [x0, y0, w] = R.tires;
    fill(R.tires, '#e9d9ae'); g.fillStyle = '#a5281c'; g.fillRect(x0, y0, w, 40);
    text(g, e, 'OLD ROOSTER TIRES', x0 + w / 2, y0 + 21, "900 22px Georgia, serif", '#f7e7c1', null);
    g.strokeStyle = '#1d1a18'; g.lineWidth = 17; g.beginPath(); g.arc(x0 + 58, y0 + 95, 31, 0, 7); g.stroke();
    g.strokeStyle = '#a5281c'; g.lineWidth = 4; g.beginPath(); g.arc(x0 + 58, y0 + 95, 18, 0, 7); g.stroke();
    text(g, e, 'GOOD GRIP', x0 + 172, y0 + 78, "900 24px Georgia, serif", '#2d2420', null);
    text(g, e, 'FAIR PRICE', x0 + 172, y0 + 108, "900 24px Georgia, serif", '#a5281c', null);
  }
  // Tornummer (Flugplatz)
  {
    const [x0, y0, , h] = R.gate;
    fill(R.gate, '#f2f4f6'); g.fillStyle = '#123a6b'; g.fillRect(x0, y0, 92, h);
    text(g, e, '3', x0 + 46, y0 + 60, '900 92px system-ui, Arial, sans-serif', '#ffffff', null);
    text(g, e, 'TOR 3', x0 + 171, y0 + 36, '900 34px system-ui, Arial, sans-serif', '#123a6b', null);
    text(g, e, 'max. 4,2 m', x0 + 171, y0 + 76, '700 23px system-ui, Arial, sans-serif', '#40454b', null);
  }
  // Preistafel (Stadt)
  {
    const [x0, y0, w] = R.prices;
    fill(R.prices, '#17191d', '#050505'); g.strokeStyle = '#ff8a2a'; g.lineWidth = 3; g.strokeRect(x0 + 5, y0 + 5, w - 10, 180);
    text(g, e, 'SERVICE', x0 + w / 2, y0 + 32, 'italic 900 30px system-ui, Arial, sans-serif', '#ff8a2a', '#c86414');
    ['Reparatur', 'Motor & Turbo', 'Lack & Folie', 'Felgen', 'Ankauf'].forEach((s, i) => text(g, e, s, x0 + w / 2, y0 + 66 + i * 26, '600 19px system-ui, Arial, sans-serif', '#eef0f3', '#777'));
  }
  // Lichtflächen, Warnstreifen, Lüftungsgitter
  fill([514, 870, 52, 52], '#ffb46a', '#ff9a3c');
  fill([574, 870, 52, 52], '#f4f8ff', '#eef4ff');
  fill([634, 870, 52, 52], '#ffe9bd', '#ffd890');
  {
    const [x0, y0, w, h] = R.hazard;
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    g.fillStyle = '#f2c230'; g.fillRect(x0, y0, w, h); g.fillStyle = '#1b1b1d';
    for (let x = -h; x < w; x += 36) { g.beginPath(); g.moveTo(x0 + x, y0 + h); g.lineTo(x0 + x + h, y0); g.lineTo(x0 + x + h + 18, y0); g.lineTo(x0 + x + 18, y0 + h); g.fill(); }
    g.restore();
    const [a, b, c, d] = R.shutter;
    g.fillStyle = '#3b3f45'; g.fillRect(a, b, c, d);
    for (let y = 4; y < d - 4; y += 13) { g.fillStyle = '#6d737b'; g.fillRect(a + 6, b + y, c - 12, 6); g.fillStyle = '#1c1e21'; g.fillRect(a + 6, b + y + 6, c - 12, 5); }
  }
}

let boardMat = null;
/** Gemeinsames Material der Schilder; leuchtet tagsüber leicht, nachts stark. */
export function shopBoards(renderer, nightLights) {
  if (boardMat) return boardMat;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = SIZE; return c; };
  const a = mk();
  const b = mk();
  drawBoards(a.getContext('2d'), b.getContext('2d'));
  // nicht leuchtende Bilder (Ziegel, Werbung, Fenster): etwas Eigenlicht wie die Fassade
  const dim = mk();
  const d = dim.getContext('2d');
  d.drawImage(a, 0, 0);
  d.globalCompositeOperation = 'multiply';
  d.fillStyle = '#8c8c8c';
  d.fillRect(0, 0, SIZE, SIZE);
  const e = b.getContext('2d');
  e.globalCompositeOperation = 'lighten';
  e.drawImage(dim, 0, 0);
  const tex = (c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  boardMat = new THREE.MeshStandardMaterial({ map: tex(a), emissive: 0xffffff, emissiveMap: tex(b), emissiveIntensity: 0.7, roughness: 0.6 });
  nightLights.windows.push({ set emissiveIntensity(v) { boardMat.emissiveIntensity = 0.7 + v * 0.5; } });
  return boardMat;
}

let floorMat = null;
/** Boden des Raums: wie die Innenräume, aber mit Tiefen-Vorrang vor Pflaster und Asphalt darunter. */
export function shopFloor(kit) {
  if (floorMat) return floorMat;
  const src = kit.M.int;
  floorMat = src.clone();
  floorMat.onBeforeCompile = src.onBeforeCompile;
  floorMat.customProgramCacheKey = src.customProgramCacheKey;
  floorMat.polygonOffset = true;
  floorMat.polygonOffsetFactor = -4;
  floorMat.polygonOffsetUnits = -16;
  return floorMat;
}

let paintMat = null;
/**
 * Material der Fassaden: wie die Innenräume mit etwas Eigenlicht (gleicher Shader, eigene Stärke) –
 * die Fronten liegen im Schatten und wären sonst nur blau und dunkel; nachts wirken sie angestrahlt.
 */
export function shopPaint(kit, nightLights) {
  if (paintMat) return paintMat;
  const src = kit.M.int;
  const fill = { value: 0.24 };
  paintMat = src.clone();
  paintMat.onBeforeCompile = (sh) => { src.onBeforeCompile(sh); sh.uniforms.uFill = fill; };
  paintMat.customProgramCacheKey = src.customProgramCacheKey;
  nightLights.windows.push({ set emissiveIntensity(v) { fill.value = 0.24 + v * 0.05; } });
  return paintMat;
}

/** Zeichenhelfer im Koordinatensystem der Front. */
function pen(put) {
  const box = (x, y, z, w, h, d, c, o = {}) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (o.rx) g.rotateX(o.rx);
    if (o.rz) g.rotateZ(o.rz);
    if (o.ry) g.rotateY(o.ry);
    put(paint(g.translate(x, y + h / 2, z), c), 'paint', o.col ? [x, z, w / 2, d / 2, y + h] : null);
  };
  const cyl = (x, y, z, r, h, c, o = {}) => {
    const g = new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg || 14);
    if (o.rx) g.rotateX(o.rx);
    if (o.rz) g.rotateZ(o.rz);
    put(paint(g.translate(x, y + (o.rx || o.rz ? 0 : h / 2), z), c), 'paint', o.col ? [x, z, r, r, y + h] : null);
  };
  /** Bild aus der Schildertextur: Mitte (x, y, z), nach vorn (ry dreht). */
  const board = (r, x, y, z, w, h, o = {}) => {
    const g = new THREE.PlaneGeometry(w, h).toNonIndexed();
    const u = g.attributes.uv;
    const k = o.crop || [0, 0, 1, 1]; // Ausschnitt (Anteile)
    for (let i = 0; i < u.count; i++) u.setXY(i, (r[0] + r[2] * (k[0] + u.getX(i) * k[2])) / SIZE, 1 - (r[1] + r[3] * (k[1] + (1 - u.getY(i)) * k[3])) / SIZE);
    if (o.rx) g.rotateX(o.rx);
    if (o.ry) g.rotateY(o.ry);
    put(g.translate(x, y, z), 'board', null);
  };
  /** Ziegelfläche aus Kacheln (1,3 m), nach vorn. */
  const brick = (x0, y0, x1, y1, z, o = {}) => {
    const S = 1.3;
    for (let x = x0; x < x1 - 0.01; x += S) for (let y = y0; y < y1 - 0.01; y += S) {
      const w = Math.min(S, x1 - x);
      const h = Math.min(S, y1 - y);
      board(R.brick, x + w / 2, y + h / 2, z, w, h, { ...o, crop: [0, 1 - h / S, w / S, h / S] });
    }
  };
  const tires = (x, z, n, col = true) => {
    for (let k = 0; k < n; k++) {
      put(paint(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 16).translate(x + (k % 2) * 0.02, 0.1 + k * 0.215, z), '#1c1c1e'), 'paint', !k && col ? [x, z, 0.33, 0.33, n * 0.215] : null);
    }
    put(paint(new THREE.CylinderGeometry(0.19, 0.19, 0.01, 14).translate(x, n * 0.215 + 0.004, z), '#0c0c0d'), 'paint', null);
  };
  /** Schwanenhals-Lampe über einem Schild: leuchtet nach unten. */
  const goose = (x, y, z, c, r = 0.2) => {
    box(x, y - 0.06, z + 0.03, 0.14, 0.14, 0.05, c);
    cyl(x, y + 0.01, z + 0.3, 0.02, 0.56, c, { rx: Math.PI / 2, seg: 6 });
    cyl(x, y - 0.24, z + 0.58, r, 0.2, c, { r2: 0.05 });
    board(R.warm, x, y - 0.245, z + 0.58, r * 1.3, r * 1.3, { rx: Math.PI / 2 });
  };
  /** Poller mit Streifen. */
  const bollard = (x, z, c, stripe) => {
    cyl(x, 0, z, 0.085, 1.0, c, { col: true });
    for (const y of [0.55, 0.78]) cyl(x, y, z, 0.09, 0.1, stripe);
  };
  /** Bodenfläche. */
  const ground = (x0, z0, x1, z1, c, y = 0.05) => put(paint(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), c), 'floor', null);
  return { box, cyl, board, brick, tires, goose, bollard, ground };
}

const FRONT = {
  // ---- Stadt: anthrazit, Holzlamellen, Lichtleisten
  city(P, { W, H, DW, DH }) {
    const { box, board, cyl, bollard } = P;
    const hw = W / 2;
    const dw = DW / 2;
    const seg = hw - dw;
    // Attika mit großem Schild
    box(0, H - 0.1, -0.1, W + 0.3, 1.75, 0.34, '#17191d');
    box(0, H + 1.62, -0.1, W + 0.4, 0.08, 0.46, '#2a2d33');
    board(R.city, 0, H + 0.75, 0.085, 8.3, 1.46);
    board(R.amber, 0, H - 0.13, 0.075, W + 0.2, 0.045);
    // Verkleidung links und rechts vom Tor: Platten mit Fugen
    for (const s of [-1, 1]) {
      box(s * (dw + seg / 2), 0, 0.02, seg, H - 0.1, 0.05, '#23262b');
      box(s * (dw + seg / 2), 0, 0.05, seg, 0.35, 0.05, '#101113');
      for (const y of [1.55, 2.95, 4.2]) box(s * (dw + seg / 2), y, 0.05, seg, 0.02, 0.012, '#0b0c0d');
      box(s * (dw + 0.13), 0, 0.09, 0.26, DH + 0.62, 0.16, '#0f1012');       // Torlaibung
      board(R.amber, s * (dw + 0.27), (DH + 0.6) / 2, 0.175, 0.035, DH + 0.5); // Lichtleiste am Tor
      bollard(s * (dw + 0.42), 0.55, '#1b1d21', '#ff8a2a');
    }
    // Torkasten mit Lichtleiste darunter
    box(0, DH, 0.24, DW + 0.5, 0.62, 0.5, '#141619');
    board(R.amber, 0, DH + 0.54, 0.495, DW + 0.44, 0.035);
    board(R.white, 0, DH - 0.004, 0.3, DW - 0.5, 0.09, { rx: Math.PI / 2 });
    // links: Schaufenster mit Felgen
    const x1 = -(dw + seg / 2 + 0.2);
    box(x1, 0.72, 0.07, 2.36, 2.02, 0.08, '#0c0d0f');
    board(R.wheels, x1, 1.73, 0.116, 2.2, 1.83);
    board(R.late, x1, 3.35, 0.085, 1.5, 0.75);
    // rechts: Holzlamellen, Preistafel, Pflanzkübel
    const x2 = dw + seg / 2 + 0.2;
    for (let i = 0; i < 17; i++) box(x2 - 1.2 + i * 0.15, 0.38, 0.075, 0.09, 3.7, 0.06, i % 3 ? '#8a5a33' : '#7c4f2b');
    board(R.prices, x2 - 0.45, 1.95, 0.112, 1.1, 1.045);
    box(x2 + 0.75, 0, 0.42, 0.55, 0.62, 0.5, '#2b2e33', { col: true });
    for (let i = 0; i < 9; i++) box(x2 + 0.75 + Math.cos(i * 2.4) * 0.12, 0.6, 0.42 + Math.sin(i * 2.4) * 0.1, 0.05, 0.6 + (i % 3) * 0.14, 0.05, i % 2 ? '#3f6b3a' : '#50824a', { rx: Math.sin(i * 2.4) * 0.3, rz: -Math.cos(i * 2.4) * 0.3 });
    // Kamera über dem Tor, Klingel
    box(dw - 0.2, DH + 0.72, 0.35, 0.1, 0.1, 0.26, '#d9dcdf');
    box(dw + 0.13, 1.25, 0.18, 0.12, 0.22, 0.03, '#c9ccd1');
    cyl(-hw + 0.1, 0, 0.09, 0.05, H, '#15171a', { seg: 8 });
  },

  // ---- Flugplatz: helle Halle, blaue Bänder, gelb-schwarze Kanten
  airfield(P, { DW, DH }) {
    const { box, board, cyl, bollard, goose } = P;
    const dw = DW / 2;
    const L = -9.4;  // Ende der Werkstatthälfte (von außen links)
    const E = 5;     // rechte Gebäudeecke
    for (const [a, b] of [[L, -dw], [dw, E]]) {
      box((a + b) / 2, 0, 0.02, b - a, 0.95, 0.05, '#1b4f8f');
      box((a + b) / 2, 0.95, 0.025, b - a, 0.09, 0.055, '#f2c230');
    }
    for (const s of [-1, 1]) {
      box(s * (dw + 0.17), 0, 0.09, 0.34, DH + 0.34, 0.2, '#1b4f8f');
      for (let k = 0; k < 2; k++) board(R.hazard, s * (dw + 0.17), 0.62 + k * 0.62 * 2, 0.196, 0.3, 1.1, { crop: [0, 0, 0.3, 1] });
      bollard(s * (dw + 0.55), 0.75, '#f2c230', '#1b1b1d');
    }
    box(0, DH, 0.22, DW + 0.7, 0.4, 0.46, '#1b4f8f');
    box(0, DH + 0.03, 0.46, DW + 0.3, 0.06, 0.03, '#f2c230');
    // Schild (ragt über die Dachkante)
    box(0, 4.68, 0.1, 6.5, 1.36, 0.16, '#0d2a4d');
    board(R.air, 0, 5.36, 0.186, 6.36, 1.27);
    for (const x of [-2.2, 0, 2.2]) goose(x, 6.2, 0.12, '#e8ebee', 0.19);
    // links: Fensterband, Tornummer, Propeller an der Wand
    for (const x of [-7.6, -4.9]) { box(x, 2.52, 0.04, 2.36, 1.56, 0.07, '#dfe3e7'); board(R.window, x, 3.3, 0.08, 2.2, 1.44); }
    board(R.gate, -3.55, 1.82, 0.05, 1.05, 0.46);
    for (const a of [1.22, 1.22 + Math.PI]) {
      const g = new THREE.BoxGeometry(0.17, 1.0, 0.045).translate(0, 0.56, 0).rotateY(0.25);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.8) p.setX(i, p.getX(i) * 0.65);
      g.computeVertexNormals();
      P.raw(g.rotateZ(a).translate(-6.25, 1.74, 0.13), '#2b2e33');
      P.raw(new THREE.BoxGeometry(0.13, 0.13, 0.05).translate(0, 0.98, 0).rotateY(0.25).rotateZ(a).translate(-6.25, 1.74, 0.131), '#f2c230');
    }
    cyl(-6.25, 1.74, 0.13, 0.13, 0.2, '#c7ccd2', { rx: Math.PI / 2, r2: 0.06 });
    // Druckluftflaschen im Käfig, Reifen, Kegel
    for (const [x, c] of [[-4.55, '#2471a3'], [-4.25, '#c0392b'], [-4.85, '#2471a3']]) { cyl(x, 0.05, 0.36, 0.12, 1.25, c); cyl(x, 1.3, 0.36, 0.05, 0.12, '#d5d9dd', { seg: 8 }); }
    for (const y of [0.45, 1.0]) box(-4.55, y, 0.5, 1.1, 0.05, 0.03, '#8a9096');
    box(-4.55, 0, 0.36, 1.1, 0.05, 0.42, '#5a6470', { col: true });
    P.tires(-7.4, 0.5, 4);
    P.tires(-8.15, 0.5, 3);
    // rechts: Schaltkasten, Wasserhahn, Leiter zum Dach
    box(4.05, 1.25, 0.14, 0.6, 0.95, 0.24, '#c9ced3');
    box(4.05, 1.55, 0.265, 0.22, 0.2, 0.01, '#f2c230');
    cyl(4.05, 2.2, 0.12, 0.03, 3.6, '#9aa1a8', { seg: 6 });
    for (const x of [3.32, 3.0]) {
      box(x, 0, 0.42, 0.24, 0.03, 0.24, '#d1480f');
      cyl(x, 0.03, 0.42, 0.1, 0.42, '#f0641e', { r2: 0.02, seg: 10 });
      cyl(x, 0.2, 0.42, 0.071, 0.09, '#ffffff', { r2: 0.052, seg: 10 });
    }
  },

  // ---- Tankstelle: Ziegelsockel, Bretter, hoher Holzgiebel mit gemaltem Schild
  gas(P, { W, H, DW, DH }) {
    const { box, board, brick, cyl, goose } = P;
    const hw = W / 2;
    const dw = DW / 2;
    const tone = ['#c9b48c', '#bfa97f', '#d0bc95', '#c4af85', '#baa57c'];
    for (const s of [-1, 1]) {
      const a = s < 0 ? -hw : dw;
      const b = s < 0 ? -dw : hw;
      brick(a, 0, b, 1.15, 0.05);
      box((a + b) / 2, 0, 0.02, b - a, 1.15, 0.055, '#8a4a36');
      box((a + b) / 2, 1.15, 0.05, b - a + 0.04, 0.08, 0.12, '#8f8778');
      const n = 8;
      for (let i = 0; i < n; i++) box(a + ((i + 0.5) * (b - a)) / n, 1.23, 0.03, (b - a) / n - 0.015, H - 1.2, 0.05 + (i % 2) * 0.012, tone[(i * 3 + (s > 0 ? 2 : 0)) % 5]);
      box(s * (dw + 0.13), 0, 0.1, 0.26, DH + 0.3, 0.2, '#5a3a24');
      box(s * (hw - 0.07), 0, 0.07, 0.18, H, 0.16, '#5a3a24');
    }
    // Sturz und hoher Giebel aus Brettern
    box(0, DH, 0.16, DW + 0.9, 0.34, 0.34, '#4f3220');
    const top = [1.15, 1.5, 1.5, 1.85, 1.85, 1.85, 1.85, 1.85, 1.85, 1.5, 1.5, 1.15];
    for (let i = 0; i < 12; i++) {
      const w = (W + 0.2) / 12;
      box(-(W + 0.2) / 2 + (i + 0.5) * w, H - 0.05, 0.04, w - 0.012, top[i] + 0.05, 0.14 + (i % 2) * 0.012, tone[(i * 2 + 1) % 5]);
      box(-(W + 0.2) / 2 + (i + 0.5) * w, H + top[i], 0.04, w + 0.02, 0.07, 0.24, '#5a3a24');
    }
    box(0, H + 0.06, 0.13, 6.9, 1.52, 0.09, '#4a2c1c');
    board(R.gas, 0, H + 0.82, 0.18, 6.75, 1.44);
    for (const x of [-2.3, 0, 2.3]) goose(x, H + 1.62, 0.13, '#2f5a43', 0.2);
    box(0, DH + 0.34, 0.09, DW, H - DH - 0.4, 0.05, '#b39c72');
    // links: Reifenstapel, Werbung, Fass
    const x1 = -(dw + (hw - dw) / 2 + 0.12);
    box(x1, 2.02, 0.07, 1.5, 0.94, 0.03, '#5a3a24');
    board(R.tires, x1, 2.49, 0.1, 1.42, 0.82);
    P.tires(x1 - 0.32, 0.46, 5);
    P.tires(x1 + 0.42, 0.44, 3);
    // rechts: Neon-Schild, alte Bank, Fass mit Besen, Kennzeichen
    const x2 = -x1;
    board(R.open, x2, 2.95, 0.1, 1.2, 0.66);
    box(x2, 2.6, 0.075, 1.24, 0.7, 0.03, '#17171a');
    ['#e9e4d6', '#2f5f8f', '#d8b13a'].forEach((c, i) => box(x2 - 0.45 + i * 0.45, 1.95 + (i % 2) * 0.06, 0.085, 0.36, 0.18, 0.015, c, { rz: (i - 1) * 0.08 }));
    box(x2 + 0.1, 0.42, 0.42, 1.25, 0.06, 0.42, '#7a5230', { col: true });
    box(x2 + 0.1, 0.62, 0.22, 1.25, 0.3, 0.05, '#7a5230');
    for (const d of [-0.5, 0.7]) box(x2 + d, 0, 0.42, 0.07, 0.42, 0.36, '#3a3f45');
    cyl(x2 - 0.78, 0, 0.5, 0.25, 0.78, '#8a3a22', { col: true });
    for (const y of [0.24, 0.5]) cyl(x2 - 0.78, y, 0.5, 0.262, 0.03, '#6d2c1a');
    cyl(x2 - 0.74, 0.7, 0.42, 0.018, 1.0, '#c9a56c', { seg: 6 });
  },
};

const ROOM = {
  city(P, { W, D, H }) {
    const { board, box } = P;
    const hw = W / 2 - 0.32;
    const zb = -D + 0.34;
    P.ground(-hw, -D + 0.1, hw, 0, '#4a4e55');
    for (const s of [-1, 1]) P.ground(s * 1.75 - 0.05, -D + 2, s * 1.75 + 0.05, -1, '#ff8a2a', 0.056);
    for (let i = 0; i < 5; i++) board(R.white, 0, H - 0.03, -1.8 - i * 2.5, W - 2.4, 0.09, { rx: Math.PI / 2 });
    for (const s of [-1, 1]) board(R.white, s * (hw - 1.1), H - 0.03, -D / 2, 0.09, 10.1, { rx: Math.PI / 2 });
    board(R.city, 0, 3.5, zb + 0.03, 6.4, 1.12);
    // Rückwand: Schränke, Arbeitsplatte, Werkzeugwand
    box(0, 0, zb + 0.35, 8.6, 0.88, 0.66, '#1a1c20', { col: true });
    box(0, 0.88, zb + 0.35, 8.7, 0.05, 0.72, '#8b6a45');
    for (let i = 0; i < 11; i++) box(-4 + i * 0.8, 0.62, zb + 0.69, 0.5, 0.03, 0.02, '#ff8a2a');
    box(0, 1.25, zb + 0.06, 8.4, 1.45, 0.05, '#2b2e33');
    for (let i = 0; i < 26; i++) box(-4 + i * 0.32, 1.55 + (i % 4) * 0.09, zb + 0.1, 0.05, 0.32 + ((i * 7) % 5) * 0.12, 0.03, ['#c9ced3', '#c9ced3', '#d8342c', '#c9ced3', '#ff8a2a'][i % 5]);
    // Seiten: Felgenwand, Sofaecke
    board(R.wheels, -hw + 0.02, 2.0, -5.2, 5.4, 2.6, { ry: Math.PI / 2 });
    board(R.wheels, hw - 0.02, 2.0, -7.6, 4.2, 2.1, { ry: -Math.PI / 2 });
    for (const s of [-1, 1]) board(R.amber, s * (hw - 0.01), 0.1, -D / 2, D - 0.8, 0.05, { ry: (-s * Math.PI) / 2 });
    P.tires(hw - 0.6, zb + 1.2, 4);
    P.tires(-hw + 0.6, zb + 1.2, 4);
  },
  gas(P, { W, D, H }) {
    const { box, board, brick, cyl } = P;
    const hw = W / 2 - 0.32;
    const zb = -D + 0.32;
    P.ground(-hw, -D + 0.1, hw, 0, '#80776b');
    brick(-hw, 0, hw, H, zb);
    for (const s of [-1, 1]) {
      box(s * hw, 0, -D / 2, 0.05, 1.3, D - 0.6, '#6b4327');
      box(s * hw, 1.3, -D / 2, 0.045, H - 1.3, D - 0.6, '#8f4f3a');
      for (const z of [-3, -6.4, -9.6]) box(s * (hw - 0.12), 0, z, 0.22, H, 0.22, '#4a2f1d');
    }
    for (const z of [-3, -6.4, -9.6]) box(0, H - 0.3, z, W - 0.6, 0.24, 0.2, '#4a2f1d');
    board(R.gas, 0, 3.5, zb + 0.03, 4.6, 0.98);
    box(-0.9, 0, zb + 0.4, 4.6, 0.85, 0.72, '#6d4627', { col: true });
    box(-0.9, 0.85, zb + 0.4, 4.7, 0.06, 0.78, '#9a6a3e');
    box(-0.9, 1.2, zb + 0.06, 4.5, 1.3, 0.05, '#b08a5b');
    for (let i = 0; i < 16; i++) box(-3 + i * 0.28, 1.45 + (i % 3) * 0.08, zb + 0.1, 0.05, 0.3 + ((i * 7) % 5) * 0.11, 0.03, ['#aab0b6', '#aab0b6', '#a5281c'][i % 3]);
    box(hw - 0.4, 0, zb + 0.5, 0.75, 1.15, 0.6, '#b3271c', { col: true });
    for (let i = 0; i < 4; i++) box(hw - 0.4, 0.22 + i * 0.24, zb + 0.805, 0.5, 0.025, 0.02, '#d9d3c4');
    P.tires(hw - 0.55, -2.2, 4);
    cyl(-hw + 0.5, 0, -2.3, 0.29, 0.86, '#2f5a43', { col: true });
    for (const z of [-3.2, -6.6]) {
      cyl(0, H - 1.05, z, 0.02, 0.8, '#222', { seg: 5 });
      cyl(0, H - 1.3, z, 0.34, 0.24, '#2f5a43', { r2: 0.08, seg: 16 });
      board(R.warm, 0, H - 1.305, z, 0.44, 0.44, { rx: Math.PI / 2 });
    }
    // Hebebühne im Boden
    for (const s of [-1, 1]) box(s * 0.62, 0.02, -6.1, 0.42, 0.05, 3.4, '#8a2f22');
  },
};

/** Front (und schlichter Raum) einer Werkstatt bauen. o = { W, H, D, DW, DH } */
export function shopFront(id, o, put) {
  const P = pen(put);
  P.raw = (g, c) => put(paint(g, c), 'paint', null);
  FRONT[id](P, o);
  ROOM[id]?.(pen((g, kind, col) => put(g, kind === 'paint' ? 'room' : kind, col)), o);
}

// ---------------------------------------------------------------- Rolltor

const GATE = {
  city(g, w, h) {
    const n = 26;
    for (let i = 0; i < n; i++) {
      const y = (i * h) / n;
      const gr = g.createLinearGradient(0, y, 0, y + h / n);
      gr.addColorStop(0, '#0d0e10'); gr.addColorStop(0.12, '#3d4148'); gr.addColorStop(0.5, '#2a2d32'); gr.addColorStop(0.9, '#1b1d21'); gr.addColorStop(1, '#0a0b0c');
      g.fillStyle = gr; g.fillRect(0, y, w, h / n + 1);
    }
    // Sichtfenster mit warmem Licht dahinter
    for (const r of [7, 8]) for (let i = 0; i < 9; i++) {
      const y = (r * h) / n + 3;
      g.fillStyle = '#0a0b0c'; g.fillRect(24 + i * 52, y, 42, h / n - 6);
      g.fillStyle = r === 7 ? '#ffc98a' : '#d9934a'; g.fillRect(26 + i * 52, y + 2, 38, h / n - 10);
    }
    g.fillStyle = '#ff8a2a'; g.fillRect(0, h * 0.42, w, 5);
    g.font = 'italic 900 118px system-ui, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,255,255,.9)'; g.fillText('MIRA', w / 2, h * 0.62);
    g.font = '700 21px system-ui, Arial, sans-serif'; g.fillStyle = '#ff8a2a'; g.fillText('LANGSAM RANFAHREN – TOR ÖFFNET AUTOMATISCH', w / 2, h * 0.8, w - 40);
    // Lamellenfugen auch über der Schrift
    g.fillStyle = 'rgba(8,9,10,.75)'; for (let i = 0; i <= n; i++) g.fillRect(0, (i * h) / n - 1, w, 2.5);
  },
  airfield(g, w, h) {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const y = (i * h) / n;
      const gr = g.createLinearGradient(0, y, 0, y + h / n);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.08, '#eef1f4'); gr.addColorStop(0.92, '#e2e6ea'); gr.addColorStop(1, '#9aa3ab');
      g.fillStyle = gr; g.fillRect(0, y, w, h / n);
      g.fillStyle = 'rgba(120,132,143,.22)'; for (let k = 1; k < 5; k++) g.fillRect(0, y + (k * h) / n / 5, w, 2);
    }
    for (let i = 0; i < 5; i++) {
      const x = 20 + i * ((w - 40) / 5) + 8;
      const y = h / n + 14;
      const ww = (w - 40) / 5 - 16;
      g.fillStyle = '#8c959d'; g.fillRect(x - 4, y - 4, ww + 8, h / n - 20);
      const gr = g.createLinearGradient(0, y, 0, y + h / n); gr.addColorStop(0, '#a8c4d6'); gr.addColorStop(1, '#5d7688');
      g.fillStyle = gr; g.fillRect(x, y, ww, h / n - 28);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(x + 10, y + h / n - 28); g.lineTo(x + 34, y); g.lineTo(x + 52, y); g.lineTo(x + 28, y + h / n - 28); g.fill();
    }
    g.fillStyle = '#1b4f8f'; g.fillRect(0, (3 * h) / n, w, h / n);
    g.fillStyle = '#ffffff'; g.font = '900 60px system-ui, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TOR 3', w / 2, (3.52 * h) / n);
    g.fillStyle = '#f2c230'; g.fillRect(0, h - 38, w, 38); g.fillStyle = '#1b1b1d';
    for (let x = -40; x < w; x += 52) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 38, h - 38); g.lineTo(x + 64, h - 38); g.lineTo(x + 26, h); g.fill(); }
    g.fillStyle = 'rgba(70,80,90,.6)'; for (let i = 1; i < n; i++) g.fillRect(0, (i * h) / n - 1, w, 3);
  },
  gas(g, w, h) {
    const rand = mulberry32(5);
    g.fillStyle = '#33604a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rand() < 0.6 ? '20,40,30' : '150,180,150'},${0.04 + rand() * 0.08})`; g.fillRect(rand() * w, rand() * h, 2 + rand() * 40, 1 + rand() * 2); }
    const nx = 4;
    const ny = 4;
    for (let r = 0; r < ny; r++) for (let i = 0; i < nx; i++) {
      const x = (i * w) / nx + 14;
      const y = (r * h) / ny + 13;
      const pw = w / nx - 28;
      const ph = h / ny - 26;
      if (r === 1) {
        // Fenster mit Sprossen
        g.fillStyle = '#e6dcc0'; g.fillRect(x - 3, y - 3, pw + 6, ph + 6);
        const gr = g.createLinearGradient(0, y, 0, y + ph); gr.addColorStop(0, '#d9b876'); gr.addColorStop(1, '#8a6a3c');
        g.fillStyle = gr; g.fillRect(x + 2, y + 2, pw - 4, ph - 4);
        g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(x + 12, y + ph - 2); g.lineTo(x + 44, y + 2); g.lineTo(x + 62, y + 2); g.lineTo(x + 30, y + ph - 2); g.fill();
        g.fillStyle = '#e6dcc0'; g.fillRect(x + pw / 2 - 2, y, 4, ph); g.fillRect(x, y + ph / 2 - 2, pw, 4);
      } else {
        g.fillStyle = '#1f4131'; g.fillRect(x, y, pw, ph);
        g.fillStyle = '#3d6f56'; g.fillRect(x + 5, y + 5, pw - 5, ph - 5);
        g.fillStyle = '#356650'; g.fillRect(x + 5, y + 5, pw - 10, ph - 10);
      }
    }
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(196,178,140,.55)'; g.beginPath(); g.ellipse(rand() * w, h - rand() * rand() * h * 0.5, 1 + rand() * 7, 1 + rand() * 3, rand() * 3, 0, 7); g.fill(); }
    g.font = "900 78px Georgia, 'Times New Roman', serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f3e4bd'; g.fillText("EARL'S", w / 2, h * 0.625);
    g.font = "italic 700 25px Georgia, serif"; g.fillText('roll up slowly – door opens itself', w / 2, h * 0.875, w - 40);
    g.fillStyle = 'rgba(12,26,19,.8)'; for (let i = 1; i < ny; i++) g.fillRect(0, (i * h) / ny - 2, w, 4);
  },
};

/** Bild eines Tors (rollt beim Öffnen als Ganzes nach oben). */
export function gateTexture(id, w, h) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = Math.round((512 * h) / w);
  (GATE[id] || GATE.city)(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
