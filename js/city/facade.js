import * as THREE from 'three';
import { mulberry32 } from '../textures.js';
import { LIT_GLSL, ROOM_GLSL } from '../windows.js';

// Fassaden der Stadt: alle Baustile liegen als Schichten in einer einzigen Textur, dadurch braucht die
// ganze Stadt nur ein Fassaden-Material (wenige Zeichenaufrufe). Die Wandfarbe kommt je Haus dazu.
// Hinter jeder Scheibe liegt ein gerechneter Raum; Eckräume werden von beiden Straßen aus als derselbe
// Raum gezeichnet.
//
// Eine Schicht = 12 × 12 m (512 px): 4 Achsen zu 3 m, 4 Stockwerke zu 3 m. Erdgeschosse sind 4,5 m
// hoch, davon liegen zwei je Schicht (unten ab 0 m und ab 6 m).

export const L = {
  putz: 0, altbau: 1, fachwerk: 2, deco: 3, klinker: 4, loft: 5, band: 6, glas: 7, raster: 8, beton: 9, balkon: 10, blech: 11, wand: 16, ziegel: 17, seite: 18, seiteZ: 19,
};
/** Erdgeschosse: [Schicht, Versatz in m] */
export const G = {
  laden: [12, 0], lobby: [12, 6], sockel: [13, 0], gasse: [13, 6], tor: [14, 0], hotel: [14, 6], stein: [15, 0], glatt: [15, 6],
};
const LAYERS = 20;
const SZ = 512;
const M = SZ / 12; // Pixel je Meter

// ---------------------------------------------------------------- Malen (Farbe, Maske, Rauheit zugleich)

function kit() {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = SZ; return c.getContext('2d', { willReadFrequently: true }); };
  const c = mk(); const m = mk(); const r = mk();
  const K = {
    c, m, r,
    /** was: 't' = Wand (färbbar), 'g' = Glas, 'b' = Jalousie, 's' = Ladenschild, '' = fester Farbton */
    rect(x, y, w, h, col, rough = 0.9, was = '') {
      c.fillStyle = col; c.fillRect(x, y, w, h);
      const v = Math.round(rough * 255);
      r.fillStyle = `rgb(${v},${v},${v})`; r.fillRect(x, y, w, h);
      m.fillStyle = was === 'g' ? '#f00' : was === 'b' ? '#0f0' : was === 't' ? '#00f' : was === 's' ? '#0ff' : '#000';
      m.fillRect(x, y, w, h);
    },
    glass(x, y, w, h, top = '#93a8b8', bot = '#3d4f5e') {
      const g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, top); g.addColorStop(1, bot);
      K.rect(x, y, w, h, '#000', 0.06, 'g');
      c.fillStyle = g; c.fillRect(x, y, w, h);
    },
    /** nur Farbe (Schatten, Schmutz) */
    shade(x, y, w, h, a) { c.fillStyle = a < 0 ? `rgba(255,255,255,${-a})` : `rgba(0,0,0,${a})`; c.fillRect(x, y, w, h); },
    /** Bogenfläche (oben rund) in allen drei Bildern */
    arch(x, y, w, h, col, rough, was) {
      for (const [g, f] of [[c, col], [r, `rgb(${Math.round(rough * 255)},${Math.round(rough * 255)},${Math.round(rough * 255)})`], [m, was === 'g' ? '#f00' : was === 't' ? '#00f' : '#000']]) {
        g.fillStyle = f;
        g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.fill();
      }
    },
    grain(R, n, a = 0.05) { for (let i = 0; i < n; i++) { c.fillStyle = R() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 1.3})`; c.fillRect(R() * SZ, R() * SZ, 1 + R(), 1 + R()); } },
    stains(R, n) {
      for (let i = 0; i < n; i++) {
        const x = R() * SZ; const y = R() * SZ; const q = 30 + R() * 80;
        const g = c.createRadialGradient(x, y, 0, x, y, q);
        g.addColorStop(0, R() < 0.6 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.07)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.fillRect(x - q, y - q, 2 * q, 2 * q);
      }
    },
    bricks(x, y, w, h, R, base = 225, joint = 150) {
      K.rect(x, y, w, h, `rgb(${joint},${joint - 4},${joint - 10})`, 0.95, 't');
      c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
      for (let row = 0; row * 4 < h; row++) for (let bx = -(row % 2) * 6; bx < w; bx += 12) {
        const v = base + (R() - 0.5) * 70;
        c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x + bx, y + row * 4, 11, 3);
      }
      c.restore();
    },
  };
  return K;
}
const cells = (fn) => { for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) fn(k * 128, r * 128, k, r); };

const PAINT = {
  // Putz, weiße Fensterrahmen, Gesims zwischen den Stockwerken
  putz(p, R) {
    p.rect(0, 0, SZ, SZ, '#f4f4f2', 0.93, 't'); p.stains(R, 16); p.grain(R, 4500);
    cells((x, y) => {
      p.rect(x + 27, y + 20, 74, 84, '#f6f4ee', 0.6);
      p.glass(x + 32, y + 25, 64, 74);
      if (R() < 0.3) { const h = 74 * (0.2 + R() * 0.6); p.rect(x + 32, y + 25, 64, h, '#e6ddc9', 0.9, 'b'); for (let s = 0; s < h; s += 4) p.shade(x + 32, y + 25 + s, 64, 1, 0.08); }
      p.rect(x + 62, y + 25, 4, 74, '#f6f4ee', 0.6);
      p.rect(x + 23, y + 104, 82, 6, '#e9e5db', 0.75); p.shade(x + 25, y + 110, 78, 4, 0.17); p.shade(x + 27, y + 20, 74, 3, 0.10);
    });
    for (let r = 0; r < 4; r++) { p.rect(0, r * 128 + 121, SZ, 7, '#ece8df', 0.85); p.shade(0, r * 128 + 118, SZ, 3, 0.07); }
  },
  // Gründerzeit: hohe Fenster mit Verdachung, Stuckbänder, französische Balkone
  altbau(p, R) {
    p.rect(0, 0, SZ, SZ, '#f2f1ec', 0.93, 't'); p.stains(R, 14); p.grain(R, 4000);
    for (let r = 0; r < 4; r++) { p.rect(0, r * 128 + 116, SZ, 12, '#ebe6da', 0.85); p.shade(0, r * 128 + 116, SZ, 2, -0.35); p.shade(0, r * 128 + 125, SZ, 3, 0.2); }
    cells((x, y, k, r) => {
      p.rect(x + 28, y + 14, 72, 100, '#efeadf', 0.8);
      p.glass(x + 37, y + 24, 54, 84);
      p.rect(x + 62, y + 24, 4, 84, '#f3efe6', 0.6); p.rect(x + 37, y + 46, 54, 4, '#f3efe6', 0.6);
      // Verdachung: abwechselnd gerade und als Dreieck
      if (r % 2 === 0) { p.rect(x + 22, y + 6, 84, 8, '#ebe5d8', 0.8); p.shade(x + 22, y + 14, 84, 3, 0.18); } else {
        p.c.fillStyle = '#ebe5d8'; p.c.beginPath(); p.c.moveTo(x + 20, y + 14); p.c.lineTo(x + 64, y + 1); p.c.lineTo(x + 108, y + 14); p.c.fill(); p.shade(x + 22, y + 14, 84, 3, 0.18);
      }
      if ((k + r) % 3 === 0) { // Gitter davor
        p.rect(x + 30, y + 82, 68, 3, '#23272b', 0.5); p.rect(x + 30, y + 106, 68, 3, '#23272b', 0.5);
        for (let i = 0; i < 12; i++) p.rect(x + 31 + i * 6, y + 82, 1.6, 26, '#23272b', 0.5);
      }
    });
  },
  // Fachwerk: dunkle Balken, verputzte Gefache
  fachwerk(p, R) {
    p.rect(0, 0, SZ, SZ, '#f6f3ea', 0.95, 't'); p.stains(R, 14); p.grain(R, 4000);
    const beam = (x, y, w, h) => { p.rect(x, y, w, h, '#4a3323', 0.9); p.shade(x, y, w, 1.5, -0.12); p.shade(x, y + h - 1.5, w, 1.5, 0.25); };
    const diag = (x0, y0, x1, y1) => { for (const g of [p.c, p.m]) { g.strokeStyle = g === p.c ? '#4a3323' : '#000'; g.lineWidth = 9; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } };
    cells((x, y, k, r) => {
      if ((k + r) % 4 === 0) { diag(x + 4, y + 118, x + 26, y + 12); diag(x + 124, y + 118, x + 102, y + 12); }
      p.rect(x + 34, y + 26, 60, 74, '#4a3323', 0.9);
      p.rect(x + 38, y + 30, 52, 66, '#f1ede2', 0.7);
      p.glass(x + 41, y + 33, 46, 60);
      p.rect(x + 62, y + 33, 4, 60, '#f1ede2', 0.7); p.rect(x + 41, y + 52, 46, 3, '#f1ede2', 0.7);
      if (R() < 0.6) { p.rect(x + 34, y + 97, 60, 9, '#6e4a2f', 0.9); for (let i = 0; i < 9; i++) { p.c.fillStyle = ['#c23b4a', '#e8a13a', '#d96b9c', '#4f7d3a', '#4f7d3a'][(R() * 5) | 0]; p.c.beginPath(); p.c.arc(x + 38 + i * 6.5, y + 95, 4.2, 0, 7); p.c.fill(); } }
      beam(x - 4, y, 8, 128); beam(x + 124, y, 8, 128); beam(x + 28, y, 6, 128); beam(x + 94, y, 6, 128);
    });
    for (let r = 0; r < 4; r++) { beam(0, r * 128 + 114, SZ, 14); beam(0, r * 128 + 1, SZ, 5); beam(0, r * 128 + 101, SZ, 5); }
  },
  // Strandhotel: helle Bänder, breite Fenster, Augenbrauen-Sims
  deco(p, R) {
    p.rect(0, 0, SZ, SZ, '#f5f4f0', 0.9, 't'); p.stains(R, 10); p.grain(R, 3000, 0.04);
    for (let r = 0; r < 4; r++) for (const o of [104, 110, 116]) { p.rect(0, r * 128 + o, SZ, 3, '#ffffff', 0.7); p.shade(0, r * 128 + o + 3, SZ, 1, 0.12); }
    cells((x, y, k) => {
      p.rect(x + 14, y + 26, 100, 72, '#ffffff', 0.6);
      p.glass(x + 18, y + 30, 92, 64, '#9fc3cf', '#3f5f6c');
      for (const o of [40, 66, 92]) p.rect(x + o - 4 + (o === 66 ? -2 : 0), y + 30, 3, 64, '#ffffff', 0.6);
      p.rect(x + 8, y + 16, 112, 7, '#ffffff', 0.7); p.shade(x + 8, y + 23, 112, 5, 0.2);
      if (k === 1) { p.rect(x + 122, y + 6, 12, 98, '#ffffff', 0.7); p.shade(x + 134, y + 6, 2, 98, 0.12); }
    });
  },
  // Klinker mit Sprossenfenstern
  klinker(p, R) {
    p.bricks(0, 0, SZ, SZ, R); p.stains(R, 12);
    cells((x, y) => {
      p.rect(x + 28, y + 11, 72, 9, '#d9d1c0', 0.85); p.rect(x + 34, y + 20, 60, 85, '#30352f', 0.5);
      p.glass(x + 38, y + 24, 52, 77);
      p.rect(x + 62, y + 24, 4, 77, '#30352f', 0.5); p.rect(x + 38, y + 58, 52, 4, '#30352f', 0.5);
      p.rect(x + 28, y + 105, 72, 7, '#d9d1c0', 0.85); p.shade(x + 30, y + 112, 68, 4, 0.22);
    });
  },
  // alte Fabrik: Backsteinpfeiler, große Industriefenster mit Flachbogen
  loft(p, R) {
    p.bricks(0, 0, SZ, SZ, R, 215, 135); p.stains(R, 18);
    cells((x, y) => {
      p.rect(x + 12, y + 16, 104, 94, '#262a2c', 0.5);
      p.glass(x + 15, y + 19, 98, 88, '#8fa3a8', '#46565a');
      for (let i = 1; i < 6; i++) p.rect(x + 15 + i * 16.3 - 1, y + 19, 2, 88, '#262a2c', 0.5);
      for (let i = 1; i < 4; i++) p.rect(x + 15, y + 19 + i * 22 - 1, 98, 2, '#262a2c', 0.5);
      for (let i = 0; i < 13; i++) { const v = 200 + R() * 40; p.c.fillStyle = `rgb(${v},${v},${v})`; p.c.fillRect(x + 10 + i * 8.4, y + 6, 7, 11); }
      p.rect(x + 8, y + 110, 112, 6, '#cfc8ba', 0.9);
    });
  },
  // Glasfassade mit Brüstungsbändern
  band(p, R) {
    for (let r = 0; r < 4; r++) {
      for (let k = 0; k < 8; k++) { const v = (R() - 0.5) * 16; p.glass(k * 64, r * 128, 64, 102, `rgb(${168 + v},${196 + v},${210 + v})`, `rgb(${70 + v},${100 + v},${116 + v})`); }
      p.rect(0, r * 128 + 100, SZ, 28, '#d8dadc', 0.45, 't');
      p.rect(0, r * 128 + 98, SZ, 4, '#b4b9bd', 0.35); p.rect(0, r * 128, SZ, 3, '#b4b9bd', 0.35);
    }
    for (let k = 0; k <= 8; k++) p.rect(k * 64 - 2, 0, 4, SZ, '#a9aeb2', 0.35);
  },
  // Vollverglasung mit senkrechten Lamellen
  glas(p, R) {
    for (let r = 0; r < 4; r++) {
      for (let k = 0; k < 8; k++) { const v = (R() - 0.5) * 12; p.glass(k * 64, r * 128, 64, 120, `rgb(${150 + v},${182 + v},${200 + v})`, `rgb(${84 + v},${116 + v},${134 + v})`); }
      p.rect(0, r * 128 + 118, SZ, 10, '#5a6268', 0.3, 't'); p.rect(0, r * 128 + 117, SZ, 2, '#cfd5d9', 0.3);
    }
    for (let k = 0; k <= 8; k++) { p.rect(k * 64 - 4, 0, 8, SZ, '#e8eaec', 0.4, 't'); p.shade(k * 64 + 4, 0, 5, SZ, 0.18); }
  },
  // heller Betonraster, Fenster tief darin
  raster(p, R) {
    p.rect(0, 0, SZ, SZ, '#f3f2ee', 0.85, 't'); p.grain(R, 3500, 0.035);
    cells((x, y) => {
      p.shade(x + 14, y + 12, 100, 100, 0.55); p.rect(x + 22, y + 24, 92, 88, '#2b2f33', 0.4);
      p.glass(x + 25, y + 27, 86, 82, '#a3b6c2', '#40515f'); p.rect(x + 66, y + 27, 3, 82, '#2b2f33', 0.4);
      p.shade(x + 14, y + 112, 100, 3, -0.4);
    });
  },
  // Sichtbeton mit Fensterbändern
  beton(p, R) {
    p.rect(0, 0, SZ, SZ, '#dedbd4', 0.92, 't'); p.stains(R, 22); p.grain(R, 7000, 0.055);
    for (let i = 0; i < SZ; i += 128) p.shade(i, 0, 2, SZ, 0.12);
    for (let r = 0; r < 4; r++) {
      p.rect(0, r * 128 + 28, SZ, 70, '#2a2d30', 0.4);
      for (let k = 0; k < 8; k++) p.glass(k * 64 + 3, r * 128 + 32, 58, 62, '#9fb2c0', '#45576a');
      p.shade(0, r * 128 + 98, SZ, 5, 0.25);
    }
  },
  // Neubauwohnungen: große Fenster und Loggien mit Glasbrüstung
  balkon(p, R) {
    p.rect(0, 0, SZ, SZ, '#f4f3f0', 0.92, 't'); p.stains(R, 8); p.grain(R, 3000, 0.035);
    cells((x, y, k, r) => {
      if ((k + r) % 2 === 0) { // Loggia
        p.rect(x + 6, y + 8, 116, 112, '#6c6a66', 0.9); p.shade(x + 6, y + 8, 116, 24, 0.45); p.shade(x + 6, y + 8, 12, 112, 0.25);
        p.glass(x + 22, y + 26, 92, 92, '#8b9fae', '#3a4a56'); p.rect(x + 66, y + 26, 4, 92, '#3b3f43', 0.5);
        p.rect(x + 4, y + 80, 120, 40, '#a9c0c6', 0.12); p.shade(x + 4, y + 80, 120, 40, -0.12); p.rect(x + 4, y + 78, 120, 4, '#5b6166', 0.4); p.rect(x + 4, y + 118, 120, 5, '#e8e6e0', 0.7);
      } else {
        p.rect(x + 24, y + 20, 80, 98, '#3b3f43', 0.5); p.glass(x + 28, y + 24, 72, 90); p.rect(x + 74, y + 24, 3, 90, '#3b3f43', 0.5);
      }
    });
    for (let r = 0; r < 4; r++) p.shade(0, r * 128 + 125, SZ, 2, 0.12);
  },
  // Wellblech mit Lichtband
  blech(p, R) {
    p.rect(0, 0, SZ, SZ, '#e4e6e7', 0.55, 't');
    for (let x = 0; x < SZ; x += 8) { p.shade(x, 0, 3, SZ, 0.10); p.shade(x + 4, 0, 2, SZ, -0.18); }
    p.stains(R, 14);
    for (let r = 0; r < 4; r += 2) { p.rect(0, r * 128 + 20, SZ, 46, '#40464a', 0.5); for (let k = 0; k < 8; k++) p.glass(k * 64 + 2, r * 128 + 23, 60, 40, '#a9bcc0', '#6b7f84'); }
  },
};

// glatte Wand ohne Fenster (Brandwände, Eckpfeiler)
PAINT.wand = (p, R) => { p.rect(0, 0, SZ, SZ, '#f2f1ee', 0.94, 't'); p.stains(R, 26); p.grain(R, 6000, 0.045); };

PAINT.ziegel = (p, R) => { p.bricks(0, 0, SZ, SZ, R, 220, 145); p.stains(R, 16); };

// Seitenwände über dem Nachbardach: wenige kleine Fenster (Treppenhaus, Bad), Lüftung, Regenrohr
function sideWall(p, R, frame) {
  const win = (x, y, w, h) => {
    p.rect(x - 5, y - 5, w + 10, h + 10, frame, 0.7); p.shade(x - 5, y - 5, w + 10, 2, 0.15);
    p.glass(x, y, w, h); p.rect(x + w / 2 - 1.5, y, 3, h, frame, 0.7);
    p.rect(x - 9, y + h + 5, w + 18, 5, '#d9d4c8', 0.85); p.shade(x - 7, y + h + 10, w + 14, 4, 0.2);
  };
  cells((x, y, k, r) => {
    if (k === 0) win(x + 40, y + 28, 44, 62);
    else if (k === 2) win(x + 52, y + 40, 28, 40);
    else if (k === 1 && r % 2) { p.rect(x + 54, y + 44, 22, 16, '#6d7276', 0.6); for (let i = 0; i < 4; i++) p.shade(x + 56, y + 46 + i * 4, 18, 1.5, 0.35); }
  });
  p.rect(3 * 128 + 96, 0, 6, SZ, '#8d9296', 0.5); p.shade(3 * 128 + 102, 0, 4, SZ, 0.2); // Regenrohr
  for (let r = 0; r < 4; r++) p.rect(3 * 128 + 93, r * 128 + 60, 12, 4, '#6d7276', 0.6);
}
PAINT.seite = (p, R) => { PAINT.wand(p, R); sideWall(p, R, '#ece8de'); };
PAINT.seiteZ = (p, R) => { PAINT.ziegel(p, R); sideWall(p, R, '#30352f'); };

/** Erdgeschosse: oy = Unterkante in Pixeln, 192 px hoch */
const BASE = {
  laden(p, y, R) {
    p.rect(0, y, SZ, 192, '#efece4', 0.88, 't');
    for (let s = 0; s < 2; s++) {
      const x = s * 256;
      p.rect(x, y, 12, 192, '#e9e6de', 0.9, 't'); p.shade(x + 11, y, 2, 192, 0.15);
      p.rect(x + 14, y + 12, 228, 30, '#3a3f44', 0.6, 's');
      p.rect(x + 14, y + 52, 158, 134, '#25282b', 0.4); p.glass(x + 18, y + 56, 150, 118, '#7f93a4', '#20292f');
      p.rect(x + 14, y + 174, 158, 18, '#4a4640', 0.8);
      p.rect(x + 180, y + 52, 62, 140, '#25282b', 0.4); p.glass(x + 186, y + 58, 50, 126, '#8195a6', '#252e35'); p.rect(x + 228, y + 114, 4, 24, '#c0c0c0', 0.3);
    }
    void R;
  },
  lobby(p, y) {
    p.rect(0, y, SZ, 192, '#cfd0ce', 0.5, 't');
    for (let k = 0; k < 4; k++) {
      const x = k * 128;
      p.glass(x + 4, y + 20, 120, 164, '#9db4c1', '#33434d');
      p.rect(x + 62, y + 20, 4, 164, '#4b5055', 0.35); p.rect(x, y + 20, 5, 172, '#4b5055', 0.35); p.rect(x + 123, y + 20, 5, 172, '#4b5055', 0.35);
      if (k === 1) { p.rect(x + 6, y + 74, 116, 5, '#4b5055', 0.35); p.rect(x + 56, y + 120, 3, 34, '#d9dcde', 0.2); p.rect(x + 69, y + 120, 3, 34, '#d9dcde', 0.2); }
    }
    p.rect(0, y, SZ, 20, '#8f9599', 0.35, 't'); p.rect(0, y + 184, SZ, 8, '#55585b', 0.8);
  },
  sockel(p, y, R) { // Altbau: Quaderputz, Fenster, ein Hausportal je 12 m
    p.rect(0, y, SZ, 192, '#dcd6c8', 0.92, 't');
    for (let r = 0; r < 6; r++) { p.shade(0, y + r * 28 + 14, SZ, 3, 0.18); for (let i = 0; i < 9; i++) p.shade(((r % 2) * 30 + i * 60) % SZ, y + r * 28 + 17, 2, 25, 0.12); }
    p.rect(0, y, SZ, 13, '#ece7da', 0.85); p.shade(0, y + 13, SZ, 4, 0.2);
    for (let k = 0; k < 4; k++) {
      const x = k * 128;
      if (k === 1) {
        p.rect(x + 22, y + 30, 84, 162, '#ece7da', 0.85); p.arch(x + 32, y + 42, 64, 150, '#4b3322', 0.6, ''); p.glass(x + 42, y + 84 - 28, 44, 22, '#b9c5c4', '#5b6664');
        p.rect(x + 62, y + 84, 4, 108, '#33231a', 0.6); for (const o of [38, 70]) { p.shade(x + o, y + 92, 20, 38, 0.2); p.shade(x + o, y + 140, 20, 40, 0.2); } p.rect(x + 68, y + 136, 4, 8, '#d9b65a', 0.3);
      } else {
        p.rect(x + 30, y + 42, 68, 104, '#ece7da', 0.85); p.glass(x + 38, y + 50, 52, 88); p.rect(x + 62, y + 50, 4, 88, '#f3efe6', 0.6); p.rect(x + 38, y + 78, 52, 4, '#f3efe6', 0.6);
        p.rect(x + 26, y + 146, 76, 7, '#ece7da', 0.85); p.shade(x + 28, y + 153, 72, 4, 0.2);
      }
    }
    p.shade(0, y + 170, SZ, 22, 0.16); p.stains(R, 6);
  },
  gasse(p, y, R) { // Altstadt: Holztüren, kleine Fenster mit Läden, Bögen
    p.rect(0, y, SZ, 192, '#efe9da', 0.95, 't'); p.grain(R, 1800);
    p.rect(0, y + 168, SZ, 24, '#a79d8b', 0.95); for (let i = 0; i < 18; i++) p.shade(i * 29, y + 168, 2, 24, 0.2);
    for (let k = 0; k < 4; k++) {
      const x = k * 128;
      if (k === 0) { p.arch(x + 26, y + 44, 76, 148, '#b8ad99', 0.9, ''); p.arch(x + 34, y + 54, 60, 138, '#5d3d25', 0.8, ''); for (let i = 0; i < 6; i++) p.shade(x + 36 + i * 10, y + 66, 1.5, 126, 0.3); p.rect(x + 80, y + 124, 5, 10, '#2c2a28', 0.5); }
      else if (k === 2) { p.arch(x + 14, y + 40, 100, 130, '#b8ad99', 0.9, ''); p.arch(x + 22, y + 50, 84, 118, '#5a6b72', 0.08, 'g'); p.rect(x + 62, y + 50, 4, 118, '#4a3323', 0.8); p.rect(x + 22, y + 96, 84, 4, '#4a3323', 0.8); }
      else {
        p.rect(x + 38, y + 56, 52, 78, '#f2eee4', 0.7); p.glass(x + 42, y + 60, 44, 70); p.rect(x + 62, y + 60, 4, 70, '#f2eee4', 0.7);
        const c = ['#3f6a57', '#7a3b32'][(k >> 1) % 2]; for (const o of [18, 90]) { p.rect(x + o, y + 56, 20, 78, c, 0.85); for (let i = 0; i < 12; i++) p.shade(x + o + 2, y + 60 + i * 6, 16, 1.6, 0.3); }
      }
    }
  },
  tor(p, y, R) { // Halle: Rolltor, Tür, Prellbock
    p.rect(0, y, SZ, 192, '#dadad6', 0.9, 't'); p.stains(R, 8); p.grain(R, 1500);
    p.rect(20, y + 22, 214, 170, '#50565b', 0.6); p.rect(28, y + 30, 198, 162, '#b9bec1', 0.5); for (let i = 0; i < 27; i++) p.shade(28, y + 30 + i * 6, 198, 1.6, 0.22);
    p.rect(300, y + 74, 56, 118, '#4c5358', 0.6); p.rect(304, y + 78, 48, 114, '#6d767c', 0.6); p.rect(342, y + 136, 5, 8, '#ddd', 0.3);
    p.rect(388, y + 40, 100, 52, '#3b4043', 0.5); p.glass(392, y + 44, 45, 44); p.glass(439, y + 44, 45, 44);
    for (let i = 0; i < 8; i++) p.rect(20 + i * 27, y + 186, 14, 6, i % 2 ? '#e8b93a' : '#26282a', 0.8);
  },
  hotel(p, y, R) { // Strand: große Glastüren, Vorhänge, Bänder
    p.rect(0, y, SZ, 192, '#f3f1ec', 0.88, 't'); p.grain(R, 1200, 0.04);
    for (const o of [2, 9, 16]) { p.rect(0, y + o, SZ, 4, '#ffffff', 0.7); p.shade(0, y + o + 4, SZ, 1.5, 0.12); }
    for (let k = 0; k < 4; k++) {
      const x = k * 128;
      p.rect(x + 12, y + 40, 104, k === 1 ? 152 : 126, '#ffffff', 0.6); p.glass(x + 17, y + 45, 94, k === 1 ? 147 : 116, '#a6c6d0', '#3c5661');
      p.rect(x + 62, y + 45, 4, k === 1 ? 147 : 116, '#ffffff', 0.6); if (k === 1) { p.rect(x + 17, y + 72, 94, 4, '#ffffff', 0.6); p.rect(x + 56, y + 124, 3, 26, '#d9b65a', 0.3); p.rect(x + 69, y + 124, 3, 26, '#d9b65a', 0.3); }
    }
    p.rect(0, y + 180, SZ, 12, '#cfc9bd', 0.9);
  },
  stein(p, y, R) { // Sockelmauer aus Naturstein
    p.rect(0, y, SZ, 192, '#8f887b', 0.95);
    for (let r = 0; r < 12; r++) for (let i = 0; i < 12; i++) { const v = 150 + R() * 48; p.c.fillStyle = `rgb(${v + 6},${v},${v - 12})`; p.c.fillRect(i * 43 - (r % 2) * 20 + 1, y + r * 16 + 1, 41, 14); }
  },
  glatt(p, y, R) { p.rect(0, y, SZ, 192, '#f0efea', 0.94, 't'); p.stains(R, 6); p.grain(R, 1800); },
};

// ---------------------------------------------------------------- Läden: Schilder und Einrichtung

/** Läden: [Name, Schildfarbe, Einrichtung 0–7]; Einrichtung passt zum Namen */
export const SHOPS = [
  ['Bäckerei Krume', '#8a4f22', 0], ['Café Morgenrot', '#7b2d26', 1], ['Moda Verde', '#2b2f2c', 2], ['Bücher Lindholm', '#23475f', 3], ['Blumen Iris', '#3b6b45', 4], ['Kiosk Nachteule', '#28325a', 5], ['Trattoria Tornado', '#7d2a22', 6], ['Radwerk', '#3a454b', 7],
  ['Backstube Ofenwarm', '#6d4a2c', 0], ['Kaffeerösterei Bohne', '#4a3226', 1], ['Atelier Saum', '#5b4456', 2], ['Antiquariat Eule', '#4d3b2a', 3], ['Gärtnerei Zweig', '#4f6b34', 4], ['Spätkauf Ecke 9', '#39576b', 5], ['Nudelhaus Kato', '#33413b', 6], ['Zweirad Speiche', '#5d3a2a', 7],
  ['Konditorei Zimt', '#8c5a4a', 0], ['Teestube Jade', '#2f5a50', 1], ['Schuhhaus Sohle', '#40403e', 2], ['Papier & Feder', '#4a566b', 3], ['Blütenhof', '#7a4f63', 4], ['Feinkost Anton', '#5f5a2c', 5], ['Fischküche Welle', '#27516b', 6], ['Velo Nord', '#2f3f5a', 7],
];

function drawSigns(g) {
  SHOPS.forEach(([n, c], i) => {
    const x = (i % 2) * 512; const y = ((i / 2) | 0) * 80;
    g.fillStyle = c; g.fillRect(x, y, 512, 80);
    g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x, y, 512, 4); g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x, y + 74, 512, 6);
    g.fillStyle = '#f1e8d4'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let s = 48; const f = [(q) => `${q}px Georgia, serif`, (q) => `italic ${q}px Georgia, serif`, (q) => `600 ${q}px sans-serif`][i % 3];
    do g.font = f(s); while (g.measureText(n).width > 440 && --s > 20);
    g.fillText(n, x + 256, y + 41);
  });
}

/** 16 Karten (4 × 4): 0–7 Rückwände, 8–15 was davor steht (durchsichtig) */
function drawShops(g) {
  const R = mulberry32(77); const C = 256; const Q = C / 3;
  const pick = (a) => a[(R() * a.length) | 0];
  const card = (k, fn) => {
    g.save(); g.beginPath(); g.rect((k % 4) * C, ((k / 4) | 0) * C, C, C); g.clip(); g.translate((k % 4) * C, ((k / 4) | 0) * C);
    fn((x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x * Q, C - (y + h) * Q, w * Q, h * Q); }, (x, y, r, c, ry = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x * Q, C - y * Q, r * Q, ry * Q, 0, 0, 7); g.fill(); });
    g.restore();
  };
  const room = (b, c, f = '#6f6456') => { b(0, 0, 3, 3, c); b(0, 0, 3, 0.1, f); };
  const shelf = (b, x, y, w) => b(x, y, w, 0.05, '#6d4a30');
  const person = (b, o, x, top, skin = '#d8a583', hair = '#33241b') => { b(x - 0.2, 0.8, 0.4, 0.62, top); b(x - 0.27, 0.85, 0.08, 0.5, top); b(x + 0.19, 0.85, 0.08, 0.5, top); o(x, 1.58, 0.115, skin, 0.14); b(x - 0.12, 1.62, 0.24, 0.11, hair); };
  // Rückwände
  card(0, (b, o) => { room(b, '#ead9bd'); for (let r = 0; r < 3; r++) { shelf(b, 0.2, 1.15 + r * 0.45, 2.6); for (let i = 0; i < 9; i++) o(0.36 + i * 0.285, 1.27 + r * 0.45, 0.12, pick(['#c98a45', '#b8742f', '#d9a45c', '#a5642c']), 0.08); } b(0.1, 0, 2.8, 0.95, '#8a5a36'); b(0.1, 0.95, 2.8, 0.05, '#efe6d6'); person(b, o, 2.3, '#f3f0ea'); b(0.1, 0, 2.8, 0.95, '#8a5a36'); });
  card(1, (b, o) => { room(b, '#7d5b45'); b(0.2, 1.5, 1.3, 1.0, '#23282a'); for (let i = 0; i < 6; i++) b(0.32, 2.3 - i * 0.13, 0.4 + R() * 0.6, 0.03, '#dcd8cc'); shelf(b, 1.65, 1.6, 1.2); shelf(b, 1.65, 2.05, 1.2); for (let i = 0; i < 9; i++) { b(1.7 + i * 0.125, 1.65, 0.08, 0.2, pick(['#e9e4d8', '#b34a36', '#3b5f5a'])); b(1.7 + i * 0.125, 2.1, 0.08, 0.16, '#e9e4d8'); } b(0.1, 0, 2.8, 1.0, '#4a3428'); b(0.1, 1.0, 2.8, 0.05, '#d9c8a8'); b(0.5, 1.05, 0.6, 0.42, '#b9bec1'); person(b, o, 1.9, '#2f3a36'); b(0.1, 0, 2.8, 1.0, '#4a3428'); });
  card(2, (b) => { room(b, '#ebe7e0', '#b9a98e'); b(0.15, 1.95, 1.9, 0.04, '#33363a'); let u = 0.2; while (u < 1.95) { const w = 0.07 + R() * 0.05; b(u, 1.05 + R() * 0.12, w, 0.88, pick(['#2f3b4d', '#a8433b', '#d8c9ac', '#5a7a68', '#c78f3f', '#8a8f94', '#6d4a63'])); u += w + 0.02; } b(0.15, 0.2, 1.9, 0.5, '#d2c4a8'); for (let i = 0; i < 6; i++) b(0.25 + i * 0.3, 0.7, 0.22, 0.14, pick(['#2f3b4d', '#d8c9ac', '#a8433b'])); b(2.25, 0.2, 0.6, 2.0, '#c9d6da'); b(2.21, 0.16, 0.04, 2.08, '#6d5a3f'); b(2.85, 0.16, 0.04, 2.08, '#6d5a3f'); });
  card(3, (b) => { room(b, '#dcd0b8'); for (let c = 0; c < 3; c++) { b(0.08 + c * 0.97, 0.1, 0.92, 2.5, '#5d3d28'); for (let r = 0; r < 6; r++) { b(0.12 + c * 0.97, 0.18 + r * 0.4, 0.84, 0.34, '#33211a'); let u = 0.13 + c * 0.97; while (u < 0.9 + c * 0.97) { const w = 0.03 + R() * 0.04; b(u, 0.18 + r * 0.4, w - 0.004, 0.2 + R() * 0.12, pick(['#a5452f', '#2f5d7c', '#c9a13b', '#3f6b4a', '#6d4a7a', '#d8d2c4', '#39424d'])); u += w; } } } });
  card(4, (b, o) => { room(b, '#d5e0cf'); for (let r = 0; r < 3; r++) { shelf(b, 0.15, 0.55 + r * 0.7, 2.7); for (let i = 0; i < 8; i++) { const x = 0.35 + i * 0.33; b(x - 0.09, 0.6 + r * 0.7, 0.18, 0.18, pick(['#b36a48', '#e6e0d4', '#5f7d88'])); for (let k = 0; k < 6; k++) o(x + (R() - 0.5) * 0.24, 0.88 + r * 0.7 + R() * 0.18, 0.055, k < 3 ? '#4f8a46' : pick(['#d9486a', '#f2c23c', '#e98a3c', '#f4efe6', '#9a62b8'])); } } });
  card(5, (b) => { room(b, '#e6e2d6'); b(0.1, 0.1, 1.3, 2.1, '#2c3338'); for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) b(0.16 + i * 0.135, 0.2 + r * 0.4, 0.1, 0.27, pick(['#c23b34', '#2f7d4a', '#e8b93a', '#3f7fb0', '#eceae2'])); for (let r = 0; r < 5; r++) { shelf(b, 1.55, 0.35 + r * 0.42, 1.35); for (let i = 0; i < 8; i++) b(1.58 + i * 0.165, 0.4 + r * 0.42, 0.13, 0.22 + R() * 0.1, pick(['#d9483b', '#f0b43c', '#3f8fc4', '#49a35b', '#8a5bb0'])); } });
  card(6, (b, o) => { room(b, '#c98f62'); for (let r = 0; r < 14; r++) for (let i = 0; i < 9; i++) b(i * 0.35 + (r % 2) * 0.17 - 0.1, 1.05 + r * 0.14, 0.33, 0.125, pick(['#b9714a', '#c27f58', '#a9643f'])); o(0.85, 1.35, 0.5, '#3a2a22', 0.45); o(0.85, 1.28, 0.36, '#f08a2c', 0.3); b(0.1, 0, 2.8, 1.0, '#5b3a28'); b(0.1, 1.0, 2.8, 0.05, '#e6dfd0'); person(b, o, 2.1, '#f3f0ea'); b(0.1, 0, 2.8, 1.0, '#5b3a28'); });
  const bike = (g0, o, x, y, s, col) => { g.strokeStyle = '#1d1f21'; g.lineWidth = 3; for (const d of [-0.36, 0.36]) { g.beginPath(); g.arc((x + d * s) * Q, C - (y + 0.33 * s) * Q, 0.31 * s * Q, 0, 7); g.stroke(); } g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); for (const [i, [a, c]] of [[-0.36, 0.33], [-0.12, 0.78], [0.22, 0.82], [0.36, 0.33], [0.22, 0.82], [0, 0.33], [-0.12, 0.78], [0, 0.33], [-0.36, 0.33]].entries()) g[i ? 'lineTo' : 'moveTo']((x + a * s) * Q, C - (y + c * s) * Q); g.stroke(); g.lineWidth = 3; g.strokeStyle = '#222'; g.beginPath(); g.moveTo((x - 0.2 * s) * Q, C - (y + 0.86 * s) * Q); g.lineTo((x - 0.02 * s) * Q, C - (y + 0.86 * s) * Q); g.moveTo((x + 0.2 * s) * Q, C - (y + 0.95 * s) * Q); g.lineTo((x + 0.34 * s) * Q, C - (y + 0.95 * s) * Q); g.stroke(); void g0; void o; };
  card(7, (b, o) => { room(b, '#cfd3d2', '#5b6064'); b(0.1, 1.0, 1.2, 1.4, '#8f989c'); for (let i = 0; i < 12; i++) b(0.2 + (i % 4) * 0.28, 1.15 + ((i / 4) | 0) * 0.42, 0.05, 0.3, pick(['#c23b34', '#33373b', '#e0b13a'])); b(0.1, 0.1, 1.2, 0.8, '#6d4a30'); bike(g, o, 2.15, 1.55, 0.95, '#b8402f'); bike(g, o, 2.15, 0.45, 0.95, '#2f6b8c'); });
  // davor (durchsichtig)
  const table = (b, x) => { b(x, 0.72, 0.8, 0.05, '#8a5a38'); b(x + 0.37, 0, 0.06, 0.72, '#3a3d40'); b(x + 0.2, 0, 0.4, 0.04, '#3a3d40'); for (const d of [-0.32, 0.8]) { b(x + d, 0.42, 0.32, 0.05, '#4a3428'); b(x + d + (d < 0 ? 0 : 0.27), 0.42, 0.05, 0.45, '#4a3428'); b(x + d + 0.02, 0, 0.04, 0.42, '#4a3428'); b(x + d + 0.26, 0, 0.04, 0.42, '#4a3428'); } b(x + 0.35, 0.77, 0.08, 0.1, '#f1ece2'); };
  card(8, (b, o) => { b(0.3, 0, 2.4, 0.55, '#9a6b42'); b(0.3, 0.55, 2.4, 0.5, 'rgba(200,220,226,0.55)'); for (let i = 0; i < 10; i++) o(0.45 + i * 0.235, 0.66, 0.1, pick(['#c98a45', '#e6c9a0', '#8a4a2c', '#d9486a']), 0.07); b(0.3, 1.05, 2.4, 0.04, '#e6dfd0'); });
  card(9, (b) => { table(b, 0.45); table(b, 1.85); });
  card(10, (b, o) => { for (const [x, t, l] of [[0.75, '#a8433b', '#2f3542'], [1.6, '#d8c9ac', '#5a7a68'], [2.4, '#2f3b4d', '#c7b898']]) { b(x - 0.28, 0, 0.56, 0.1, '#e9e4d8'); b(x - 0.12, 0.1, 0.1, 0.76, l); b(x + 0.02, 0.1, 0.1, 0.76, l); b(x - 0.19, 0.82, 0.38, 0.62, t); b(x - 0.27, 0.85, 0.08, 0.55, t); b(x + 0.19, 0.85, 0.08, 0.55, t); o(x, 1.6, 0.1, '#efe9df', 0.14); } });
  card(11, (b) => { b(0.4, 0, 2.2, 0.7, '#6d4a30'); b(0.35, 0.7, 2.3, 0.05, '#8a5f3e'); for (let i = 0; i < 9; i++) { const h = 0.05 + R() * 0.14; b(0.45 + i * 0.24, 0.75, 0.2, h, pick(['#a5452f', '#2f5d7c', '#c9a13b', '#3f6b4a'])); b(0.47 + i * 0.24, 0.75 + h, 0.17, 0.04, '#d8d2c4'); } });
  card(12, (b, o) => { for (let i = 0; i < 5; i++) { const x = 0.4 + i * 0.55; b(x - 0.14, 0, 0.28, 0.4, pick(['#8f989c', '#b36a48', '#5f7d88'])); for (let k = 0; k < 14; k++) o(x + (R() - 0.5) * 0.42, 0.5 + R() * 0.42, 0.065, k % 3 ? pick(['#d9486a', '#f2c23c', '#e98a3c', '#9a62b8', '#f4efe6']) : '#4f8a46'); } });
  card(13, (b) => { b(0.3, 0, 1.0, 1.2, '#b8402f'); for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) b(0.35 + i * 0.185, 0.15 + r * 0.35, 0.16, 0.26, pick(['#f0ece2', '#e8b93a', '#3f7fb0', '#2c3338'])); b(1.7, 0, 1.1, 0.85, '#7a8287'); b(1.65, 0.85, 1.2, 0.05, '#d9dcde'); b(1.9, 0.9, 0.34, 0.26, '#33383d'); });
  card(14, (b) => { table(b, 0.45); table(b, 1.85); b(0.8, 0.86, 0.05, 0.2, '#3f6b4a'); });
  card(15, (b, o) => { bike(g, o, 0.85, 0.02, 1.25, '#3f6b4a'); bike(g, o, 2.15, 0.02, 1.25, '#c99a2e'); void b; });
}

// ---------------------------------------------------------------- Shader

const VERT_PARS = `
attribute vec4 aW1;   // Kennzahl der Wand, Achsen, Eckraum links, Eckraum rechts (0 = keiner)
attribute vec4 aW2;   // Schicht, Art (0 Wohnung, 1 Büro, 2 Laden), Versatz in Achsen (Laden: Nummer), Erdgeschoss-Versatz (m) oder −1
attribute vec3 aTint;
varying vec3 vWP;
varying vec2 vWm;
flat varying vec4 vW1;
flat varying vec4 vW2;
flat varying vec3 vTint;
flat varying vec2 vN;`;
const VERT = `
vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWm = uv; vW1 = aW1; vW2 = aW2; vTint = aTint; vN = normal.xz;`;

const FRAG_PARS = `
varying vec3 vWP;
varying vec2 vWm;
flat varying vec4 vW1;
flat varying vec4 vW2;
flat varying vec3 vTint;
flat varying vec2 vN;
uniform vec4 uNow;
uniform vec4 uAvg;
uniform sampler2D tRooms;
uniform sampler2D tShop;
uniform sampler2D tSigns;
uniform highp sampler2DArray tCol;
uniform highp sampler2DArray tAux;
#define uKind vW2.y
const float KIND[${SHOPS.length}] = float[${SHOPS.length}](${SHOPS.map((s) => s[2].toFixed(1)).join(', ')});
${LIT_GLSL}
vec4 wCard(float i, vec2 u, float lod) {
  float k = i > 15.5 ? i - 16.0 : i;
  vec2 c = (vec2(mod(k, 4.0), 3.0 - floor(k / 4.0)) + clamp(u, 0.008, 0.992)) * 0.25;
  return i > 15.5 ? textureLod(tShop, c, lod) : textureLod(tRooms, c, lod);
}
${ROOM_GLSL.replaceAll('back == 12.0 ? 12.0 : 0.0', 'back')}
// Notbehelf ohne Fassadenbilder: Putz, Fensterrahmen, Scheibe – nur gerechnet
void wPlain(inout vec4 col, inout vec4 aux, float floorH) {
  bool blank = (vW2.x > 15.5 && vW2.x < 17.5) || (vW2.x > 14.5 && vW2.w > -0.5);
  vec2 q = vec2(mod(vWm.x, 3.0), mod(vWm.y, floorH));
  vec2 lo = uKind > 0.5 ? vec2(0.12, 0.45) : vec2(0.85, 0.85), hi = vec2(3.0 - lo.x, floorH - (uKind > 0.5 ? 0.3 : 0.5));
  float frame = step(lo.x, q.x) * step(q.x, hi.x) * step(lo.y, q.y) * step(q.y, hi.y);
  lo += 0.09; hi -= 0.09;
  float glass = step(lo.x, q.x) * step(q.x, hi.x) * step(lo.y, q.y) * step(q.y, hi.y) * step(0.04, abs(q.x - 1.5));
  if (blank) { frame = 0.0; glass = 0.0; }
  col = vec4(mix(mix(vec3(0.82, 0.80, 0.76), vec3(0.72, 0.70, 0.66), frame), vec3(0.16, 0.22, 0.27), glass), 1.0);
  aux = vec4(glass, 0.0, 1.0 - frame, mix(0.9, 0.08, glass));
}
// Eckraum: p = Lage im Raum (a: weg von der Ecke an der einen Straße, b: an der anderen), beide Außenwände sind Fenster
vec3 wCorner(vec3 p, vec3 d, float W, float Hh, vec4 h, float back, float mid, vec3 lamp, float day, float lod) {
  vec3 inv = 1.0 / max(abs(d), vec3(0.001));
  float ta = (d.x > 0.0 ? W - p.x : p.x) * inv.x;
  float ty = (d.y > 0.0 ? Hh - p.y : p.y) * inv.y;
  float tb = (d.z > 0.0 ? W - p.z : p.z) * inv.z;
  float t = min(ty, min(ta, tb));
  vec3 q = p + d * t;
  vec3 wall = mix(vec3(0.86, 0.82, 0.76), 0.55 + 0.45 * cos(6.283 * (h.y + vec3(0.0, 0.33, 0.67))), 0.26);
  float step4 = uKind == 2.0 ? 0.0 : 1.0;
  vec3 a;
  float glow = 0.0;
  float lit = 1.0;
  if (t == ty) {
    if (d.y > 0.0) { a = vec3(0.92, 0.91, 0.88); glow = 1.0 - smoothstep(0.24, 0.34, length(q.xz - W * 0.5)); }
    else a = uKind == 1.0 ? vec3(0.34, 0.37, 0.41) : mix(vec3(0.50, 0.34, 0.21), vec3(0.62, 0.55, 0.46), step(0.5, h.w)) * (0.9 + 0.1 * step(0.5, fract(q.x * 3.3)));
  } else if (t == ta) {
    if (d.x > 0.0) a = wCard(back + step4 * mod(floor(h.z * 40.0), 4.0), vec2(fract(q.z / 3.0), q.y / Hh), lod).rgb * mix(wall, vec3(1.0), 0.35);
    else { a = mix(vec3(0.62, 0.74, 0.84), vec3(0.42, 0.45, 0.44), smoothstep(1.6, 0.9, q.y)); lit = 0.0; }
  } else {
    if (d.z > 0.0) a = wCard(back + step4 * mod(floor(h.z * 40.0) + 1.0, 4.0), vec2(fract(q.x / 3.0), q.y / Hh), lod).rgb * mix(wall, vec3(1.0), 0.35);
    else { a = mix(vec3(0.62, 0.74, 0.84), vec3(0.42, 0.45, 0.44), smoothstep(1.6, 0.9, q.y)); lit = 0.0; }
  }
  // Möbel auf der Diagonale: von beiden Straßen gleich gut zu sehen
  float dn = d.x + d.z;
  float tm = (W * 1.12 - p.x - p.z) / (abs(dn) < 0.001 ? 0.001 : dn);
  if (tm > 0.0 && tm < t) {
    vec3 m = p + d * tm;
    float u = (m.x - m.z) * 0.7071 + 1.5;
    if (u > 0.0 && u < 3.0) {
      vec4 f = wCard(mid + step4 * (uKind == 1.0 ? 0.0 : mod(floor(h.x * 40.0), 3.0)), vec2(u / 3.0, m.y / Hh), lod);
      float k = smoothstep(0.35, 0.65, f.a);
      a = mix(a, f.rgb / max(f.a, 0.35), k); glow *= 1.0 - k; lit = max(lit, k); q = mix(q, m, k);
    }
  }
  vec3 e = q - vec3(W * 0.5, Hh - 0.3, W * 0.5);
  float fall = 0.30 + 0.95 / (1.0 + dot(e, e) * 0.28);
  vec3 sun = vec3(0.82, 0.92, 1.0) * day;
  return mix(a * sun * 1.15 + a * vec3(0.03, 0.04, 0.07), a * (lamp * fall + sun * (0.35 + 0.65 * exp(-min(q.x, q.z) * 0.30))) + lamp * glow * 1.3, lit);
}`;

const FRAG_MAP = `
vec3 winGlow = vec3(0.0);
float facRough = 0.9, facMetal = 0.0;
{
  bool base = vW2.w > -0.5;
  float floorH = base ? 4.5 : 3.0;
  float unitW = uKind == 2.0 ? 6.0 : 3.0;
  vec2 tuv = vec2((vWm.x + (uKind == 2.0 ? 0.0 : vW2.z * 3.0)) / 12.0, (vWm.y + max(vW2.w, 0.0)) / 12.0);
  vec4 col = texture(tCol, vec3(tuv, vW2.x));
  vec4 aux = texture(tAux, vec3(tuv, vW2.x));
  if (col.a < 0.5) wPlain(col, aux, floorH); // Bilder fehlen (Grafik-Neustart): einfache Wand mit Fenstern statt Schwarz
  vec4 mask = vec4(aux.r, aux.g * (1.0 - step(0.5, aux.b) * step(0.5, aux.g)), 0.0, 0.0);
  float signM = min(aux.g, aux.b);
  float tintM = aux.b * (1.0 - signM);
  diffuseColor.rgb *= col.rgb * mix(vec3(1.0), vTint, tintM);
  // Glas übernimmt einen Hauch der Hausfarbe (getönte Scheiben der Bürotürme)
  if (uKind == 1.0) diffuseColor.rgb *= mix(vec3(1.0), 0.55 + 0.6 * vTint, mask.r * 0.8);
  facRough = aux.a;
  facMetal = mask.r * 0.72;
  vec2 px = fwidth(vWm);
  vec3 wV = vWP - cameraPosition;
  float dist = length(wV);
  float t = uNow.x, night = uNow.y;
  float lampI = 0.16 + 0.62 * night;
  float unit = floor(vWm.x / unitW);
  float row = floor(vWm.y / floorH + 0.0005);
  vec2 q = vec2(vWm.x - unit * unitW, vWm.y - row * floorH);
  float side = unit < 0.5 && vW1.z > 0.0 ? -1.0 : unit > vW1.y - 1.5 && vW1.w > 0.0 ? 1.0 : 0.0; // Eckraum?
  float cSeed = side < 0.0 ? vW1.z : vW1.w;
  vec2 seed = side != 0.0 ? vec2(cSeed * 7.0 + 31.0, cSeed * 3.0 + row * 3.0 + 500.0) : vec2(vW1.x * 7.0 + 31.0, vW1.x * 5.0 + row * 3.0);
  vec4 h = wHash(seed + vec2(side != 0.0 ? 0.0 : unit, 0.0));
  vec3 v = vec3(dot(wV.xz, vec2(vN.y, -vN.x)), wV.y, -dot(wV.xz, vN)) / dist;
  float near = uNow.w > 0.0 ? 1.0 - smoothstep(uNow.w * 0.6, uNow.w, dist) : 0.0;
  float fres = 0.05 + 0.95 * pow(1.0 - clamp(v.z, 0.0, 1.0), 5.0);
  float roomH = base ? 3.6 : 2.8;
  float lod = log2(max(dist * 0.09, 1.0));
  // Lage im Eckraum (a, y, b) und Blickrichtung darin
  vec3 cp = side < 0.0 ? vec3(0.0, max(q.y - 0.12, 0.0), q.x) : vec3(unitW - q.x, max(q.y - 0.12, 0.0), 0.0);
  vec3 cd = side < 0.0 ? vec3(v.z, v.y, v.x) : vec3(-v.x, v.y, v.z);
  if (uKind == 2.0) {
    // ---- Laden: gemaltes Schild, warmes Licht, abends geschlossen (kein Flackern)
    float id = floor(vW2.z + 0.5);
    vec2 su = vec2((q.x * 42.667 - 14.0) / 228.0, (vWm.y * 42.667 - 150.0) / 30.0);
    if (signM > 0.3) {
      // Name nur einmal je Seite: an der Ecke, sonst in der Mitte
      float at = vW1.z > 0.0 ? 0.0 : vW1.w > 0.0 ? vW1.y - 1.0 : floor(vW1.y * 0.5);
      if (abs(unit - at) > 0.5) su.x = 0.004;
      vec2 c = vec2(mod(id, 2.0) * 0.5, 1.0 - (floor(id / 2.0) + 1.0) * 0.078125);
      vec3 sign = textureGrad(tSigns, c + vec2(clamp(su.x, 0.0, 1.0) * 0.5, clamp(su.y, 0.0, 1.0) * 0.078125), vec2(px.x * 0.0935, 0.0), vec2(0.0, px.y * 0.111)).rgb;
      diffuseColor.rgb = sign;
      winGlow += sign * night * 0.16;
    }
    float open = (t < 7.6 + h.y * 1.4 || t > 19.6 + h.z) ? 1.0 : 0.0;
    vec3 lamp = vec3(1.0, 0.82, 0.60) * (open > 0.5 ? 1.0 : 0.14);
    vec3 c = lamp * lampI * 0.8;
    if (near > 0.0 && mask.r > 0.01) {
      float k = KIND[int(id)];
      vec3 room = side != 0.0 ? wCorner(cp, cd, 6.0, roomH, h, 16.0 + k, 24.0 + k, lamp * lampI * 1.25, uAvg.z, lod)
        : wRoom(vec2(q.x, max(q.y - 0.12, 0.0)), vec2(6.0, roomH), 5.0, v, h, 16.0 + k, 24.0 + k, lamp * lampI * 1.25, uAvg.z, lod);
      c = mix(c, room * (1.0 - fres), near);
      diffuseColor.rgb *= 1.0 - 0.45 * near * mask.r;
    }
    winGlow += c * mask.r;
  } else if (mask.r + mask.g > 0.01) {
    // ---- Wohnungen und Büros
    float office = uKind == 1.0 ? 1.0 : 0.0;
    float W = 3.0;
    vec2 r = q;
    if (side == 0.0) {
      float lo = vW1.z > 0.0 ? 1.0 : 0.0, hi = vW1.y - (vW1.w > 0.0 ? 1.0 : 0.0);
      float grp = floor((unit - lo) * 0.5);
      vec4 hg = wHash(seed + vec2(grp + 400.0, 0.0));
      if (hg.x < 0.45 && lo + grp * 2.0 + 2.0 <= hi) { // zwei Achsen = ein großer Raum
        h = wHash(seed + vec2(grp + 900.0, 0.0));
        r.x += (unit - lo - grp * 2.0) * W;
        W *= 2.0;
      }
    }
    float on = wOn(h, t, office);
    if (office > 0.5 && t > 7.0 && t < 17.5 && wHash(vec2(row + 7.0, vW1.x * 3.0)).x < 0.07) on = 1.0;
    vec3 lamp = office > 0.5 ? mix(vec3(0.86, 0.95, 1.0), vec3(1.0, 0.90, 0.74), step(0.55, h.w)) : wLamp(fract(h.w * 7.0) * 0.92);
    lamp *= on * (0.7 + 0.5 * fract(h.y * 11.0));
    vec3 c = lamp * lampI * (0.44 + 0.08 * r.y);
    if (near > 0.0 && mask.r > 0.01) {
      float back = office * 4.0, mid = office > 0.5 ? 11.0 : 8.0;
      vec3 room = side != 0.0 ? wCorner(cp, cd, 3.0, roomH, h, back, mid, lamp * lampI * 1.15, uAvg.z, lod)
        : wRoom(vec2(r.x, max(r.y - 0.12, 0.0)), vec2(W, roomH), office > 0.5 ? 5.0 : 4.0, v, h, back, mid, lamp * lampI * 1.15, uAvg.z, lod);
      if (office < 0.5 && h.z < 0.55 && side == 0.0) { // Vorhänge links und rechts
        float cx = abs(q.x - 1.5);
        float cu = step(0.80 - 0.36 * h.y, cx) * (1.0 - step(1.3, cx));
        vec3 cloth = mix(vec3(0.86, 0.82, 0.74), 0.55 + 0.35 * cos(6.283 * (h.w + vec3(0.0, 0.33, 0.67))), 0.42 * step(0.4, h.w)) * (0.86 + 0.14 * sin(q.x * 42.0));
        room = mix(room, cloth * (lamp * lampI * 0.55 + uAvg.z * 0.8), cu * 0.94);
      }
      c = mix(c, room * (1.0 - fres), near);
      diffuseColor.rgb *= 1.0 - 0.35 * near * mask.r;
    }
    float far = smoothstep(0.7, 1.7, px.x + px.y);
    c = mix(c, vec3(0.86, 0.74, 0.58) * lampI * 0.6 * mix(uAvg.x, uAvg.y, office), far);
    winGlow += c * mask.r + lamp * lampI * 0.42 * mask.g;
  }
}`;

/** Alle Schichten malen: Bilddaten für Farbe und für Maske + Rauheit. */
function paintLayers() {
  const col = new Uint8Array(LAYERS * SZ * SZ * 4);
  const aux = new Uint8Array(LAYERS * SZ * SZ * 4);
  const K = kit();
  const store = (n) => {
    const c = K.c.getImageData(0, 0, SZ, SZ).data;
    const m = K.m.getImageData(0, 0, SZ, SZ).data;
    const r = K.r.getImageData(0, 0, SZ, SZ).data;
    // Zeilen umdrehen: v = 0 liegt unten
    for (let y = 0; y < SZ; y++) {
      const o = (n * SZ + (SZ - 1 - y)) * SZ * 4;
      col.set(c.subarray(y * SZ * 4, (y + 1) * SZ * 4), o);
      for (let x = 0; x < SZ; x++) {
        const s = (y * SZ + x) * 4;
        aux[o + x * 4] = m[s]; aux[o + x * 4 + 1] = m[s + 1]; aux[o + x * 4 + 2] = m[s + 2]; aux[o + x * 4 + 3] = r[s];
      }
    }
  };
  for (const [name, n] of Object.entries(L)) { PAINT[name](K, mulberry32(101 + n * 37)); store(n); }
  for (let n = 12; n < 16; n++) {
    K.rect(0, 0, SZ, SZ, '#e8e6e0', 0.9, 't');
    for (const [name, [layer, off]] of Object.entries(G)) if (layer === n) BASE[name](K, SZ - off * M - 192, mulberry32(7 + n * 13 + off));
    store(n);
  }
  return [col, aux];
}

/** Zwei Texturstapel (Farbe; Maske + Rauheit). Die Bilddaten (38 MB) bleiben nicht im Arbeitsspeicher. */
function buildLayers(renderer) {
  const tex = (data, srgb) => {
    const t = new THREE.DataArrayTexture(data, SZ, SZ, LAYERS);
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  const [col, aux] = paintLayers();
  const T = [tex(col, true), tex(aux, false)];
  T.forEach(send);
  return T;
}

/** Zum Hochladen vormerken; danach die Kopie im Arbeitsspeicher freigeben. */
export function send(t) {
  t.needsUpdate = true;
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; };
}

/**
 * Wacht darüber, dass die Fassadenbilder wirklich in der Grafikkarte liegen. iOS wirft beim App-Wechsel
 * manchmal den ganzen Grafikspeicher weg; ohne neues Malen wären danach alle Häuser schwarz.
 */
export class FacadeGuard {
  constructor(renderer, textures, paint = paintLayers, layers = LAYERS) {
    this.renderer = renderer;
    this.textures = textures;
    this.paint = paint;
    this.layers = layers;
    this.tries = 0;
  }

  /** Neu malen und hochladen (beim nächsten Bild). */
  repaint() {
    const data = this.paint();
    this.textures.forEach((t, i) => { t.image.data = data[i]; send(t); });
  }

  /** Liegt in jeder Textur etwas? Je einen Bildpunkt der ersten und letzten Schicht zurücklesen. */
  filled() {
    const { renderer } = this;
    const gl = renderer.getContext();
    const px = new Uint8Array(4);
    const before = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
    let ok = true;
    for (const t of this.textures) {
      const h = renderer.properties.get(t).__webglTexture;
      if (!h) { ok = t.image.data !== null && ok; continue; } // noch nicht hochgeladen: gut, solange die Daten da sind
      for (const layer of [0, this.layers - 1]) {
        gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, h, 0, layer);
        if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) continue; // nicht lesbar: nichts behaupten
        px.fill(0);
        gl.readPixels(8, 8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (px[3] === 0) ok = false; // Deckkraft und Rauheit sind in echten Bildern nie 0
      }
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, before);
    gl.deleteFramebuffer(fb);
    return ok;
  }

  /** Prüfen und bei Bedarf neu malen (höchstens dreimal, sonst übernimmt der Notbehelf im Shader). */
  check() {
    if (this.renderer.getContext().isContextLost() || this.tries >= 3 || this.filled()) return true;
    this.tries++;
    for (const t of this.textures) t.dispose(); // ganz neu anlegen
    this.repaint();
    return false;
  }
}

/** Das eine Fassaden-Material der Stadt. city = CityWindows (Uhrzeit, Zimmer). */
export function facadeMaterial(renderer, city) {
  const canvas = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  const [tCol, tAux] = buildLayers(renderer);
  const U = { uNow: city.now, uAvg: city.avg, tRooms: city.rooms, tShop: { value: canvas(1024, 1024, drawShops) }, tSigns: { value: canvas(1024, 1024, drawSigns) }, tCol: { value: tCol }, tAux: { value: tAux } };
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', FRAG_MAP)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = facRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = facMetal;')
      // erleuchtete Fenster schlagen nachts durch den Dunst: Lichtermeer aus der Ferne
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n#ifdef USE_FOG\n  gl_FragColor.rgb += pow(min(winGlow, vec3(1.0)), vec3(0.55)) * vec3(1.0, 0.8, 0.5) * fogFactor * uNow.y * 0.55 * exp(-vFogDepth * 0.0006);\n#endif')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += winGlow + diffuseColor.rgb * uAvg.z * (1.0 - facMetal) * vec3(0.20, 0.175, 0.14);');
  };
  mat.customProgramCacheKey = () => 'stadtFassade';
  mat.userData.guard = new FacadeGuard(renderer, [tCol, tAux]);
  return mat;
}

/** Helligkeit, die vom sonnigen Boden zurückgeworfen wird: Schattenseiten der Häuser wirken sonst zu blau und dunkel. */
export function bounceLight(mat, city) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uAvg = city.avg;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uAvg;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uAvg.z * vec3(0.20, 0.175, 0.14);');
  };
  mat.customProgramCacheKey = () => 'stadtHell';
  return mat;
}
