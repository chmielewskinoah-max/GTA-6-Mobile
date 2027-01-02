import * as THREE from 'three';
import { mulberry32 } from '../textures.js';
import { FacadeGuard, send } from './facade.js';
import { WET } from '../wet.js';

// Oberflächen des Hafens: ein Stapel gemalter Bilder (Beton mit Wasserkante, Lack, Schiffsplatten,
// Containerblech, Planken …) für ein einziges Material. Jede Schicht kachelt für sich. Deckkraft = wie stark
// die Farbe des Bauteils durchkommt (Beschläge, Rost und Schrift behalten ihre eigene).
// Dazu ein kleinerer Stapel mit Relief (Normalen), Rauheit und Metall.

const SZ = 512;
const NZ = 256;
/** Schicht → [Nummer, Meter je Kachel waagerecht, senkrecht] */
export const HL = {
  kai: [0, 4, 4],        // Kaimauer oben
  kaiu: [1, 4, 4],       // Kaimauer an der Wasserkante
  beton: [2, 3, 3],
  stahl: [3, 2, 2],      // lackierter Stahl
  rumpf: [4, 6, 6],      // Schiffsplatten mit Schweißnähten und Rostfahnen
  well: [5, 2.4, 2.6],   // Containerwand
  tuer: [6, 2.44, 2.6],  // Containertüren
  cdach: [7, 2.4, 2.4],
  blech: [8, 2, 2],      // Trapezblech
  holz: [9, 2, 2],
  deck: [10, 4, 4],      // Schiffsdeck
  rost: [11, 1, 1],      // Gitterrost
  streif: [12, 1, 1],    // Warnstreifen
  netz: [13, 1, 1],
  fisch: [14, 1, 1],     // Fisch auf Eis
  stoff: [15, 2, 2],     // Markise: jeder zweite Streifen weiß
  glatt: [16, 2, 2],     // sauberer Lack ohne Bild (im Shader)
};
const LAYERS = 16;       // gemalte Schichten; Nummer + 32 = Innenraum mit eigenem Licht

/** Malkasten: Farbe (c), Einfärbbarkeit (t), Höhe (h), Rauheit + Metall (m) */
function kit() {
  const mk = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(n / SZ, n / SZ); return g; };
  const K = { c: mk(SZ), t: mk(SZ), h: mk(NZ), m: mk(NZ) };
  const grey = (v) => { const k = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${k},${k},${k})`; };
  K.grey = grey;
  K.base = (col, { t = 1, h = 0.5, rough = 0.8, metal = 0 } = {}) => {
    for (const g of [K.c, K.t, K.h, K.m]) { g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    K.c.fillStyle = col; K.c.fillRect(0, 0, SZ, SZ);
    K.t.fillStyle = grey(t); K.t.fillRect(0, 0, SZ, SZ);
    K.h.fillStyle = grey(h); K.h.fillRect(0, 0, SZ, SZ);
    K.m.fillStyle = `rgb(${Math.round(rough * 255)},${Math.round(metal * 255)},0)`; K.m.fillRect(0, 0, SZ, SZ);
  };
  /** Rechteck in allen angegebenen Lagen; läuft über den Rand hinaus nahtlos weiter */
  K.rect = (x, y, w, h, o) => {
    const go = (g, f) => { g.fillStyle = f; for (const dx of x < 0 || x + w > SZ ? [-SZ, 0, SZ] : [0]) for (const dy of y < 0 || y + h > SZ ? [-SZ, 0, SZ] : [0]) g.fillRect(x + dx, y + dy, w, h); };
    if (o.c) go(K.c, o.c);
    if (o.t !== undefined) go(K.t, grey(o.t));
    if (o.h !== undefined) go(K.h, grey(o.h));
    if (o.m) go(K.m, `rgb(${Math.round(o.m[0] * 255)},${Math.round(o.m[1] * 255)},0)`);
  };
  /** weicher Fleck (nahtlos) */
  K.blob = (x, y, r, col, g = K.c, sy = 1) => {
    for (const dx of [-SZ, 0, SZ]) for (const dy of [-SZ, 0, SZ]) {
      const X = x + dx; const Y = y + dy;
      if (X + r < 0 || X - r > SZ || Y + r * sy < 0 || Y - r * sy > SZ) continue;
      const q = g.createRadialGradient(0, 0, 0, 0, 0, r);
      q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
      g.save(); g.translate(X, Y); g.scale(1, sy); g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
    }
  };
  /** Körnung */
  K.grain = (R, n, a, s = 1.6, g = K.c) => { for (let i = 0; i < n; i++) { g.fillStyle = R() < 0.5 ? `rgba(0,0,0,${a * R()})` : `rgba(255,255,255,${a * R()})`; g.fillRect(R() * SZ, R() * SZ, s * (0.5 + R()), s * (0.5 + R())); } };
  /** Fahne, die nach unten ausläuft (Rost, Schmutz, Kalk) */
  K.run = (R, x, y, w, l, col, t = null) => {
    const q = K.c.createLinearGradient(0, y, 0, y + l);
    q.addColorStop(0, col); q.addColorStop(0.3, col.replace(/[\d.]+\)$/, (m) => `${parseFloat(m) * 0.65})`)); q.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
    for (let i = 0; i < 4; i++) { const o = (R() - 0.5) * w; const ww = w * (0.15 + R() * 0.35); for (const dy of y + l > SZ ? [0, -SZ] : [0]) { K.c.save(); K.c.translate(0, dy); K.c.fillStyle = q; K.c.fillRect(x + o, y, ww, l); K.c.restore(); } if (t !== null) K.rect(x + o, y, ww, l * 0.25, { t }); }
  };
  /** Rostfleck: eigene Farbe, rau */
  K.rust = (R, x, y, r) => {
    for (let i = 0; i < 7; i++) {
      const a = R() * 7; const d = R() * r * 0.6; const q = r * (0.25 + R() * 0.4);
      const px = x + Math.cos(a) * d; const py = y + Math.sin(a) * d;
      K.c.fillStyle = ['#7a3f1e', '#8f4d25', '#643216', '#a35f30'][(R() * 4) | 0];
      K.t.fillStyle = grey(0.12); K.m.fillStyle = 'rgb(235,0,0)'; K.h.fillStyle = grey(0.44);
      const f = 0.6 + R() * 0.3; const w = R() * 3; // Farbe etwas größer als die Maske, sonst entsteht auf dunklem Lack ein heller Rand
      for (const [g, k] of [[K.c, q + 1.3], [K.t, q - 0.4], [K.m, q], [K.h, q]]) { g.beginPath(); g.ellipse(px, py, Math.max(0.5, k), Math.max(0.5, k * f), w, 0, 7); g.fill(); }
    }
  };
  /** leicht gezackter Riss */
  K.crack = (R, x, y, n, len, a = 0.5) => {
    for (const [g, col, w] of [[K.c, `rgba(35,32,28,${a})`, 1.4], [K.h, 'rgba(0,0,0,0.6)', 2.5]]) { g.strokeStyle = col; g.lineWidth = w; }
    let d = R() * 7;
    K.c.beginPath(); K.h.beginPath(); K.c.moveTo(x, y); K.h.moveTo(x, y);
    for (let i = 0; i < n; i++) { d += (R() - 0.5) * 1.1; x += Math.cos(d) * len; y += Math.sin(d) * len; K.c.lineTo(x, y); K.h.lineTo(x, y); }
    K.c.stroke(); K.h.stroke();
  };
  return K;
}

/** Schalbeton: Tafeln, Ankerlöcher, Fugen */
function concrete(K, R, base, panel, dark = 1) {
  K.base(base, { t: 1, rough: 0.92 });
  for (let i = 0; i < 26; i++) K.blob(R() * SZ, R() * SZ, 40 + R() * 120, R() < 0.55 ? `rgba(60,54,46,${0.1 * dark})` : 'rgba(255,250,240,0.09)');
  if (panel) {
    for (let x = 0; x < SZ; x += panel) for (let y = 0; y < SZ; y += panel) {
      const v = (R() - 0.5) * 0.1;
      K.c.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; K.c.fillRect(x, y, panel, panel);
      K.rect(x - 1.5, y, 3, panel, { c: 'rgba(40,36,30,0.5)', h: 0.3 }); K.rect(x, y - 1.5, panel, 3, { c: 'rgba(40,36,30,0.42)', h: 0.32 });
      for (const [a, b] of [[0.2, 0.25], [0.8, 0.25], [0.2, 0.75], [0.8, 0.75]]) for (const [g, col, r] of [[K.c, 'rgba(38,34,30,0.7)', 4], [K.h, K.grey(0.15), 5]]) { g.fillStyle = col; g.beginPath(); g.arc(x + a * panel, y + b * panel, r, 0, 7); g.fill(); }
    }
  }
  K.grain(R, 9000, 0.16);
  K.grain(R, 2500, 0.3, 3, K.h);
  for (let i = 0; i < 26; i++) { const x = R() * SZ; const y = R() * SZ; const r = 1.5 + R() * 3; for (const [g, c] of [[K.c, 'rgba(45,40,34,0.6)'], [K.h, K.grey(0.25)]]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
}

const PAINT = {
  kai(K, R) {
    concrete(K, R, '#b2ac9f', 256);
    for (let i = 0; i < 9; i++) K.run(R, R() * SZ, -10, 14 + R() * 26, 160 + R() * 330, R() < 0.5 ? 'rgba(58,51,42,0.24)' : 'rgba(228,222,208,0.22)');
    for (const x of [70, 330]) K.run(R, x, 250, 16, 230, 'rgba(120,66,30,0.5)');
    K.crack(R, 300, 40, 26, 9); K.crack(R, 90, 380, 16, 8);
  },
  kaiu(K, R) { // oben (4 m breit): 1,8 m trocken, dann Spritzwasser, Algen, Muscheln; Wasser steht bei 45 % der Höhe
    concrete(K, R, '#a59e8e', 256, 1.2);
    const band = (y0, y1, col) => { const q = K.c.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, col.replace(/[\d.]+\)$/, '0)')); q.addColorStop(1, col); K.c.fillStyle = q; K.c.fillRect(0, y0, SZ, y1 - y0); K.c.fillStyle = col; K.c.fillRect(0, y1, SZ, SZ - y1); };
    band(20, 190, 'rgba(74,71,56,0.45)');
    band(150, 260, 'rgba(38,50,30,0.72)');
    for (let i = 0; i < 520; i++) { const x = R() * SZ; const y = 170 + R() ** 0.7 * 330; const r = 3 + R() * 9; K.c.fillStyle = ['rgba(47,66,34,0.5)', 'rgba(62,84,40,0.42)', 'rgba(30,38,26,0.55)', 'rgba(82,92,52,0.3)'][(R() * 4) | 0]; for (const dx of [-SZ, 0, SZ]) { K.c.beginPath(); K.c.ellipse(x + dx, y, r, r * (1.2 + R()), 0, 0, 7); K.c.fill(); } }
    for (let i = 0; i < 900; i++) { const x = R() * SZ; const y = 236 + (R() - 0.3) * 90 * R(); const r = 1.5 + R() * 2.6; K.c.fillStyle = `rgba(${190 + R() * 40},${185 + R() * 35},${165 + R() * 30},${0.5 + R() * 0.4})`; K.c.beginPath(); K.c.arc(x, y, r, 0, 7); K.c.fill(); K.h.fillStyle = K.grey(0.62 + R() * 0.3); K.h.beginPath(); K.h.arc(x, y, r, 0, 7); K.h.fill(); } // Seepocken
    { const q = K.m.createLinearGradient(0, 150, 0, 240); q.addColorStop(0, 'rgba(80,0,0,0)'); q.addColorStop(1, 'rgba(80,0,0,0.75)'); K.m.fillStyle = q; K.m.fillRect(0, 150, SZ, SZ); } // nass
    for (let i = 0; i < 6; i++) K.run(R, R() * SZ, 0, 20, 200, 'rgba(52,53,40,0.32)');
  },
  beton(K, R) { concrete(K, R, '#b4aea1', 0); for (let i = 0; i < 4; i++) K.crack(R, R() * SZ, R() * SZ, 18, 9, 0.35); },
  stahl(K, R) {
    K.base('#e9e8e5', { t: 1, rough: 0.52, metal: 0 });
    for (let i = 0; i < 22; i++) K.blob(R() * SZ, R() * SZ, 30 + R() * 90, R() < 0.6 ? 'rgba(40,36,30,0.10)' : 'rgba(255,255,255,0.12)', K.c, 1 + R() * 2);
    for (let i = 0; i < 12; i++) K.run(R, R() * SZ, R() * SZ, 6 + R() * 12, 60 + R() * 160, 'rgba(70,52,36,0.2)');
    for (let i = 0; i < 6; i++) K.rust(R, R() * SZ, R() * SZ, 2 + R() * 4.5);
    K.grain(R, 5000, 0.08);
  },
  rumpf(K, R) {
    K.base('#e2e0dc', { t: 1, rough: 0.6 });
    for (let i = 0; i < 24; i++) K.blob(R() * SZ, R() * SZ, 40 + R() * 110, R() < 0.6 ? 'rgba(30,28,26,0.13)' : 'rgba(255,255,255,0.13)');
    // Platten: Beulen zwischen den Spanten, Schweißnähte
    for (let x = 0; x < SZ; x += 64) { const q = K.h.createLinearGradient(x, 0, x + 64, 0); q.addColorStop(0, 'rgba(255,255,255,0.10)'); q.addColorStop(0.5, 'rgba(0,0,0,0.12)'); q.addColorStop(1, 'rgba(255,255,255,0.10)'); K.h.fillStyle = q; K.h.fillRect(x, 0, 64, SZ); }
    for (let r = 0; r < 3; r++) { const y = r * 170.67; K.rect(0, y - 2, SZ, 4, { c: 'rgba(0,0,0,0.16)', h: 0.72 }); K.rect(0, y + 2, SZ, 2, { c: 'rgba(255,255,255,0.14)' }); const x = [90, 300, 200][r]; for (const o of [0, 256]) K.rect((x + o) % SZ, y, 4, 171, { c: 'rgba(0,0,0,0.15)', h: 0.7 }); }
    for (let i = 0; i < 15; i++) { const x = R() * SZ; const y = R() * SZ; K.rust(R, x, y, 4 + R() * 9); K.run(R, x - 4, y, 14 + R() * 12, 90 + R() * 200, 'rgba(122,66,30,0.55)'); }
    for (let i = 0; i < 40; i++) { K.c.strokeStyle = `rgba(255,255,255,${0.05 + R() * 0.1})`; K.c.lineWidth = 1 + R() * 2; const x = R() * SZ; const y = R() * SZ; K.c.beginPath(); K.c.moveTo(x, y); K.c.lineTo(x + 30 + R() * 90, y + (R() - 0.5) * 12); K.c.stroke(); }
    K.grain(R, 5000, 0.08);
  },
  well(K, R) { // acht Rippen auf 2,4 m
    K.base('#e6e4e0', { t: 1, rough: 0.55 });
    const w = 64;
    for (let x = 0; x < SZ; x += w) {
      // Trapez: außen, schräg, innen, schräg
      const q = K.h.createLinearGradient(x, 0, x + w, 0); for (const [o, v] of [[0, 0.95], [0.34, 0.95], [0.48, 0.1], [0.84, 0.1], [0.98, 0.95], [1, 0.95]]) q.addColorStop(o, K.grey(v)); K.h.fillStyle = q; K.h.fillRect(x, 26, w, SZ - 58);
      K.rect(x + w * 0.35, 26, w * 0.13, SZ - 58, { c: 'rgba(0,0,0,0.16)' }); K.rect(x + w * 0.48, 26, w * 0.36, SZ - 58, { c: 'rgba(0,0,0,0.12)' }); K.rect(x + w * 0.84, 26, w * 0.14, SZ - 58, { c: 'rgba(255,255,255,0.12)' });
    }
    K.rect(0, 0, SZ, 26, { c: 'rgba(0,0,0,0.05)', h: 0.95 }); K.rect(0, 26, SZ, 5, { c: 'rgba(0,0,0,0.3)' });
    K.rect(0, SZ - 32, SZ, 32, { c: 'rgba(0,0,0,0.12)', h: 0.95 }); K.rect(0, SZ - 34, SZ, 3, { c: 'rgba(255,255,255,0.16)' });
    for (let i = 0; i < 14; i++) K.blob(R() * SZ, R() * SZ, 40 + R() * 90, R() < 0.6 ? 'rgba(40,34,28,0.12)' : 'rgba(255,255,255,0.10)', K.c, 1.6);
    for (let i = 0; i < 7; i++) { const x = R() * SZ; K.run(R, x, 24, 10 + R() * 14, 120 + R() * 200, 'rgba(110,60,28,0.32)'); }
    for (let i = 0; i < 12; i++) K.rust(R, R() * SZ, R() < 0.7 ? SZ - 20 - R() * 60 : R() * SZ, 3 + R() * 8);
    K.grain(R, 4000, 0.07);
  },
  tuer(K, R) {
    K.base('#e4e2de', { t: 1, rough: 0.55 });
    K.rect(0, 0, SZ, 30, { c: 'rgba(0,0,0,0.07)', h: 0.9 }); K.rect(0, SZ - 30, SZ, 30, { c: 'rgba(0,0,0,0.14)', h: 0.9 }); for (const x of [0, SZ - 24]) K.rect(x, 0, 24, SZ, { c: 'rgba(0,0,0,0.06)', h: 0.9 });
    for (const x of [26, 259]) { // zwei Flügel
      K.rect(x, 32, 227, SZ - 64, { c: 'rgba(255,255,255,0.05)', h: 0.6 });
      for (const [a, b, c, d] of [[x, 32, 227, 5], [x, SZ - 37, 227, 5], [x, 32, 5, SZ - 64], [x + 222, 32, 5, SZ - 64]]) K.rect(a, b, c, d, { c: 'rgba(12,12,12,0.55)', h: 0.35 });
      for (let k = 0; k < 4; k++) K.rect(x + 14, 60 + k * 104, 199, 78, { c: 'rgba(0,0,0,0.06)', h: 0.42 });
      for (const y of [80, 200, 320, 430]) K.rect(x < 100 ? x - 12 : x + 219, y, 20, 22, { c: '#8b8f92', t: 0.35, h: 1, m: [0.5, 0.4] }); // Scharniere
      for (const o of [66, 160]) { // Verschlussstangen mit Griff
        const b = x + o; K.rect(b + 9, 16, 5, SZ - 32, { c: 'rgba(0,0,0,0.32)' }); K.rect(b, 14, 10, SZ - 28, { c: '#aeb3b6', t: 0, h: 1, m: [0.38, 0.75] }); K.rect(b + 2, 14, 2, SZ - 28, { c: '#dfe3e5' });
        for (const y of [40, 170, 330, 462]) K.rect(b - 7, y, 24, 14, { c: '#7d8285', t: 0, h: 0.9, m: [0.5, 0.6] });
        K.rect(b - 40, 292, 48, 8, { c: '#b9bec1', t: 0, h: 1, m: [0.38, 0.75] }); K.rect(b - 40, 300, 48, 3, { c: 'rgba(0,0,0,0.35)' });
      }
    }
    K.c.fillStyle = 'rgba(245,244,240,0.92)'; K.t.fillStyle = K.grey(0);
    const plate = (x, y, w, h) => { K.rect(x, y, w, h, { c: 'rgba(240,238,232,0.9)', t: 0.05 }); for (let l = y + 6; l < y + h - 4; l += 8) K.rect(x + 5, l, (w - 10) * (0.5 + R() * 0.5), 3, { c: 'rgba(50,50,50,0.75)' }); };
    plate(286, 70, 60, 46); plate(286, 130, 60, 30);
    for (let i = 0; i < 8; i++) K.run(R, 30 + R() * 450, 40 + R() * 200, 12, 100 + R() * 180, 'rgba(110,60,28,0.3)');
    for (let i = 0; i < 9; i++) K.rust(R, R() * SZ, SZ - 20 - R() * 80, 3 + R() * 7);
    K.grain(R, 3500, 0.07);
  },
  cdach(K, R) {
    K.base('#d9d7d2', { t: 1, rough: 0.65 });
    for (let y = 0; y < SZ; y += 42.67) { K.rect(0, y, SZ, 14, { c: 'rgba(0,0,0,0.12)', h: 0.3 }); K.rect(0, y + 14, SZ, 5, { c: 'rgba(255,255,255,0.12)', h: 0.7 }); }
    for (let i = 0; i < 18; i++) K.blob(R() * SZ, R() * SZ, 40 + R() * 100, 'rgba(60,46,32,0.14)');
    for (let i = 0; i < 16; i++) K.rust(R, R() * SZ, R() * SZ, 4 + R() * 12);
    K.grain(R, 5000, 0.1);
  },
  blech(K, R) { // Trapezblech senkrecht, 10 Sicken auf 2 m
    K.base('#e4e3df', { t: 1, rough: 0.6 });
    const w = 51.2;
    for (let i = 0; i < 10; i++) { const x = i * w; const q = K.h.createLinearGradient(x, 0, x + w, 0); for (const [o, v] of [[0, 0.8], [0.4, 0.8], [0.52, 0.15], [0.85, 0.15], [0.97, 0.8], [1, 0.8]]) q.addColorStop(o, K.grey(v)); K.h.fillStyle = q; K.h.fillRect(x, 0, w, SZ); K.rect(x + w * 0.42, 0, w * 0.1, SZ, { c: 'rgba(0,0,0,0.18)' }); K.rect(x + w * 0.52, 0, w * 0.33, SZ, { c: 'rgba(0,0,0,0.10)' }); K.rect(x + w * 0.86, 0, w * 0.1, SZ, { c: 'rgba(255,255,255,0.14)' }); }
    for (let i = 0; i < 14; i++) K.blob(R() * SZ, R() * SZ, 40 + R() * 110, R() < 0.6 ? 'rgba(46,40,32,0.12)' : 'rgba(255,255,255,0.10)', K.c, 1.8);
    for (let i = 0; i < 8; i++) K.run(R, R() * SZ, R() * SZ, 8, 80 + R() * 170, 'rgba(104,62,34,0.24)');
    K.rect(0, 0, SZ, 4, { c: 'rgba(0,0,0,0.25)', h: 0.2 });
    K.grain(R, 4000, 0.07);
  },
  holz(K, R) { // acht Bretter
    K.base('#8f8068', { t: 1, rough: 0.86 });
    for (let i = 0; i < 8; i++) {
      const y = i * 64; const v = 0.86 + R() * 0.28;
      K.rect(0, y, SZ, 64, { c: `rgb(${Math.round(150 * v)},${Math.round(134 * v)},${Math.round(110 * v)})` });
      for (let k = 0; k < 46; k++) { K.c.strokeStyle = R() < 0.6 ? `rgba(60,44,28,${0.1 + R() * 0.2})` : `rgba(230,214,186,${R() * 0.18})`; K.c.lineWidth = 0.7 + R() * 1.4; const q = y + 3 + R() * 58; K.c.beginPath(); K.c.moveTo(0, q); K.c.bezierCurveTo(170, q + (R() - 0.5) * 7, 340, q + (R() - 0.5) * 7, SZ, q); K.c.stroke(); }
      if (R() < 0.7) { const x = R() * SZ; K.c.fillStyle = 'rgba(56,38,24,0.75)'; K.c.beginPath(); K.c.ellipse(x, y + 20 + R() * 24, 8, 5, 0, 0, 7); K.c.fill(); }
      const e = (90 + i * 187) % SZ; K.rect(e, y, 3, 64, { c: 'rgba(24,18,12,0.8)', h: 0.05 });
      for (const o of [-10, 12]) for (const q of [14, 48]) { K.c.fillStyle = 'rgba(40,30,24,0.9)'; K.c.beginPath(); K.c.arc((e + o + SZ) % SZ, y + q, 2.4, 0, 7); K.c.fill(); }
      K.rect(0, y - 2, SZ, 4, { c: 'rgba(22,16,12,0.85)', h: 0.02 });
    }
    K.grain(R, 5000, 0.12);
  },
  deck(K, R) {
    K.base('#dcdad5', { t: 1, rough: 0.85 });
    for (let i = 0; i < 26; i++) K.blob(R() * SZ, R() * SZ, 30 + R() * 100, R() < 0.6 ? 'rgba(36,32,28,0.15)' : 'rgba(255,255,255,0.12)');
    for (const y of [0, 256]) { K.rect(0, y - 2, SZ, 4, { c: 'rgba(0,0,0,0.22)', h: 0.75 }); K.rect((y + 130) % SZ, y, 4, 256, { c: 'rgba(0,0,0,0.2)', h: 0.75 }); }
    for (let i = 0; i < 11; i++) K.rust(R, R() * SZ, R() * SZ, 2 + R() * 6); for (let i = 0; i < 9; i++) K.blob(R() * SZ, R() * SZ, 8 + R() * 22, 'rgba(110,58,28,0.35)');
    K.grain(R, 14000, 0.16, 1.8); K.grain(R, 5000, 0.35, 2.4, K.h);
  },
  rost(K, R) { // Tragstäbe alle 5 cm, Querstäbe
    K.base('#15171a', { t: 0.2, h: 0, rough: 0.9 });
    for (let x = 0; x < SZ; x += 25.6) K.rect(x, 0, 7, SZ, { c: '#cfd2d3', t: 0.9, h: 1, m: [0.5, 0.5] });
    for (let y = 0; y < SZ; y += 51.2) K.rect(0, y, SZ, 6, { c: '#b7babb', t: 0.9, h: 0.85, m: [0.5, 0.5] });
    K.rect(0, 0, SZ, 12, { c: '#c6c9ca', t: 0.9, h: 1 }); K.grain(R, 2500, 0.15);
  },
  streif(K, R) {
    K.base('#e3b01f', { t: 0, rough: 0.7 });
    K.c.fillStyle = '#1d1e20'; for (let k = -2; k < 4; k++) { const x = k * 256; K.c.beginPath(); K.c.moveTo(x, SZ); K.c.lineTo(x + 128, SZ); K.c.lineTo(x + 640, 0); K.c.lineTo(x + 512, 0); K.c.fill(); }
    for (let i = 0; i < 26; i++) K.blob(R() * SZ, R() * SZ, 10 + R() * 60, R() < 0.5 ? 'rgba(120,112,100,0.3)' : 'rgba(30,26,20,0.2)');
    K.grain(R, 7000, 0.22, 2.2);
  },
  netz(K, R) { // Maschen über Kreuz, 16 je Meter
    K.base('#1a2320', { t: 0.7, h: 0.1, rough: 1 });
    const TAU = Math.PI * 2;
    for (const s of [1, -1]) for (let k = 0; k < 16; k++) {
      const v = 140 + R() * 70;
      for (const g of [K.c, K.h]) {
        g.strokeStyle = g === K.c ? `rgb(${v},${v},${v - 8})` : K.grey(0.9); g.lineWidth = 5;
        for (const o of [-SZ, 0, SZ]) { g.beginPath(); for (let y = 0; y <= SZ; y += 16) { const x = o + k * 32 + s * y + Math.sin((y / SZ) * TAU * 4 + k) * 4; if (y) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
      }
    }
    for (let i = 0; i < 12; i++) K.blob(R() * SZ, R() * SZ, 60 + R() * 90, 'rgba(0,0,0,0.35)');
  },
  fisch(K, R) {
    K.base('#cfdde3', { t: 0, h: 0.4, rough: 0.35 });
    for (let i = 0; i < 1500; i++) { const v = 205 + R() * 50; K.c.fillStyle = `rgba(${v - 12},${v},${v + 4},0.8)`; const x = R() * SZ; const y = R() * SZ; const s = 5 + R() * 12; K.c.save(); K.c.translate(x, y); K.c.rotate(R() * 3); K.c.fillRect(-s / 2, -s / 2, s, s * 0.7); K.c.restore(); }
    for (let r = 0; r < 6; r++) for (let k = 0; k < 2; k++) {
      const x = 128 + k * 256 + (R() - 0.5) * 24; const y = 44 + r * 84 + (R() - 0.5) * 12; const a = (R() - 0.5) * 0.25 + (r % 2 ? Math.PI : 0);
      const body = [['#6f8791', '#c9d4d8'], ['#8c7a6a', '#e0d3c2'], ['#5b6f86', '#cdd7de'], ['#b5695a', '#ecc9bb']][(R() * 4) | 0];
      for (const g of [K.c, K.h]) {
        g.save(); g.translate(x, y); g.rotate(a);
        if (g === K.c) { const q = g.createLinearGradient(0, -30, 0, 30); q.addColorStop(0, body[0]); q.addColorStop(0.55, body[1]); q.addColorStop(1, '#f2f4f3'); g.fillStyle = q; } else g.fillStyle = K.grey(0.85);
        g.beginPath(); g.moveTo(-112, 0); g.bezierCurveTo(-70, -38, 30, -34, 78, -6); g.lineTo(112, -26); g.lineTo(104, 0); g.lineTo(112, 26); g.lineTo(78, 6); g.bezierCurveTo(30, 34, -70, 36, -112, 0); g.fill();
        if (g === K.c) { g.fillStyle = '#16181a'; g.beginPath(); g.arc(-92, -6, 5, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,40,44,0.5)'; g.lineWidth = 2; g.beginPath(); g.arc(-74, 0, 20, -1, 1); g.stroke(); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(30,40,46,0.16)'; g.beginPath(); g.arc(-50 + R() * 110, -20 + R() * 26, 2 + R() * 2, 0, 7); g.fill(); } }
        g.restore();
      }
    }
  },
  stoff(K, R) {
    K.base('#f0eee8', { t: 1, rough: 0.95 });
    for (let i = 0; i < 4; i++) K.rect(i * 128 + 64, 0, 64, SZ, { c: '#f3efe4', t: 0 });
    for (let x = 0; x < SZ; x += 4) K.rect(x, 0, 1, SZ, { c: 'rgba(0,0,0,0.05)' });
    for (let y = 0; y < SZ; y += 4) K.rect(0, y, SZ, 1, { c: 'rgba(0,0,0,0.05)' });
    for (let i = 0; i < 10; i++) K.blob(R() * SZ, R() * SZ, 50 + R() * 90, 'rgba(90,80,60,0.08)');
  },
};
/** Stärke des Reliefs je Schicht */
const DEPTH = { well: 5, tuer: 3.4, blech: 4.5, cdach: 3, holz: 3, rost: 3, rumpf: 3, kai: 3, kaiu: 3.5, fisch: 2.5, netz: 2.5 };

function paint() {
  const K = kit();
  const col = new Uint8Array(LAYERS * SZ * SZ * 4);
  const nrm = new Uint8Array(LAYERS * NZ * NZ * 4);
  for (const [name, [n]] of Object.entries(HL)) {
    if (n >= LAYERS) continue; // „glatt“ hat kein Bild
    PAINT[name](K, mulberry32(300 + n * 17));
    const c = new Uint32Array(K.c.getImageData(0, 0, SZ, SZ).data.buffer);
    const t = K.t.getImageData(0, 0, SZ, SZ).data;
    const o32 = new Uint32Array(col.buffer, n * SZ * SZ * 4, SZ * SZ);
    for (let y = 0; y < SZ; y++) { // v = 0 liegt unten
      let a = y * SZ; let b = (SZ - 1 - y) * SZ;
      for (let x = 0; x < SZ; x++, a++, b++) o32[b] = (c[a] & 0xffffff) | (Math.max(1, t[a * 4]) << 24);
    }
    const h = K.h.getImageData(0, 0, NZ, NZ).data;
    const m = K.m.getImageData(0, 0, NZ, NZ).data;
    const k = (DEPTH[name] || 2) / 2 / 255;
    for (let y = 0; y < NZ; y++) for (let x = 0; x < NZ; x++) {
      const i = y * NZ + x;
      const dx = (h[(y * NZ + ((x + 1) & 255)) * 4] - h[(y * NZ + ((x + 255) & 255)) * 4]) * k;
      const dy = (h[(((y + 1) & 255) * NZ + x) * 4] - h[(((y + 255) & 255) * NZ + x) * 4]) * k;
      const l = 127 / Math.sqrt(dx * dx + dy * dy + 1);
      const o = (n * NZ * NZ + (NZ - 1 - y) * NZ + x) * 4;
      nrm[o] = 128 - dx * l; nrm[o + 1] = 128 + dy * l; nrm[o + 2] = m[i * 4]; nrm[o + 3] = 255 - m[i * 4 + 1] * 0.98;
    }
  }
  return [col, nrm];
}

const PARS = `
varying vec2 vHu; varying vec3 vHt; flat varying float vHl;`;

/** Das Material aller Hafenteile (stehend und flach am Boden). city = CityWindows (Helligkeit vom sonnigen Boden) */
export function harborMaterial(renderer, city) {
  const tex = (data, n, srgb) => {
    const t = new THREE.DataArrayTexture(data, n, n, LAYERS);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  const [c, n] = paint();
  const T = [tex(c, SZ, true), tex(n, NZ, false)];
  T.forEach(send);
  const guard = new FacadeGuard(renderer, T, paint, LAYERS);
  const compile = (sh) => {
    Object.assign(sh.uniforms, { tHc: { value: T[0] }, tHn: { value: T[1] }, uAvg: city.avg, uWet: WET.wet });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aTint; attribute float aLay;${PARS}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHu = uv; vHt = aTint; vHl = aLay;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${PARS}\nuniform highp sampler2DArray tHc, tHn; uniform vec4 uAvg; uniform float uWet; vec4 hN; float hW, hI;`)
      .replace('#include <map_fragment>', `{
        float hl = floor(vHl + 0.5); hI = step(31.5, hl); hl -= hI * 32.0;
        vec4 hc = texture(tHc, vec3(vHu, hl)); hN = texture(tHn, vec3(vHu, hl));
        if (hl > 15.5) { hc = vec4(vec3(0.94), 1.0); hN = vec4(0.5, 0.5, 0.55, 1.0); } // „glatt“: sauber lackiert, ohne Bild
        if (hc.a < 0.002) { hc = vec4(vec3(0.8), 1.0); hN = vec4(0.5, 0.5, 0.8, 1.0); } // Bilder fehlen (Grafik-Neustart)
        diffuseColor.rgb *= hc.rgb * mix(vec3(1.0), vHt, hc.a);
        hW = uWet * (1.0 - hI) * (0.45 + 0.55 * max(0.0, dot(normalize(vNormal), viewMatrix[1].xyz))); // Regen: oben nasser als an Wänden
        diffuseColor.rgb *= 1.0 - 0.36 * hW;
      }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(max(hN.b, 0.08), 0.3, hW * 0.8);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 1.0 - hN.a;')
      .replace('#include <normal_fragment_maps>', `{
        vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vHu), s1 = dFdy(vHu);
        vec3 a1 = cross(q1, normal), a0 = cross(normal, q0);
        vec3 T = a1 * s0.x + a0 * s1.x, B = a1 * s0.y + a0 * s1.y;
        float d = max(dot(T, T), dot(B, B)); float k = d > 0.0 ? inversesqrt(d) : 0.0;
        vec2 e = hN.xy * 2.0 - 1.0;
        normal = normalize(T * k * e.x + B * k * e.y + normal);
      }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uAvg.z * (1.0 - metalnessFactor) * vec3(0.52, 0.48, 0.42) * (1.0 - hI) + diffuseColor.rgb * hI * vec3(0.34, 0.33, 0.31);'); // hI: Innenraum mit eigenem Licht
  };
  const make = (o = {}) => { const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, ...o }); m.onBeforeCompile = compile; m.customProgramCacheKey = () => 'hafen'; m.userData.guard = guard; return m; };
  // zweite Ausgabe liegt flach auf dem Boden und wird vorgezogen, damit der Belag sie nicht verdeckt
  return { teile: make(), boden: make({ polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -16 }) };
}
