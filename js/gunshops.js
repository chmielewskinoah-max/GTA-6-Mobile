import * as THREE from 'three';
import { gunGeometry } from './gunmodels.js';
import { placeAt } from './places.js';

// Waffenläden (frei erfundene Namen): begehbarer Laden mit Theke, Auslage an den Wänden,
// Munitionsregal und Neonschildern. Gebaut mit dem Bausatz aus interiors.js; an der Theke öffnet
// „Waffen kaufen“ das Kaufmenü (gunshopui.js).

export const GUN_SHOPS = {
  kaliber: { name: 'Kaliber', sub: 'Waffen & Munition', style: 'city', neon: '#ff3b55', neon2: '#ffd04a' },
  zielwerk: { name: 'Zielwerk', sub: 'Waffen & Munition', style: 'city', neon: '#3ee6ff', neon2: '#ff5ad1' },
  firnwald: { name: 'Jagdhaus Firnwald', sub: 'Jagd & Waffen', where: 'Skidorf', style: 'alpine', neon: '#7dff72', neon2: '#ffb347', sign: 'JAGDHAUS' },
};

const W = 12;    // Breite (entlang der Front)
const D = 10;    // Tiefe
const H = 3.8;   // Raumhöhe
const T = 0.25;  // Wandstärke

/** Leuchtröhre: weiches Glühen, darüber ein heller Kern. */
function tube(g, color, width, draw) {
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.shadowColor = color;
  g.shadowBlur = width * 3.2;
  g.strokeStyle = color;
  g.lineWidth = width;
  draw();
  g.shadowBlur = width * 1.2;
  draw();
  g.shadowBlur = 0;
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = Math.max(1.5, width * 0.32);
  draw();
  g.restore();
}

/** Pistolen-Umriss als Pfad (Lauf nach rechts), Größe s, Mitte (cx, cy). */
function pistolPath(g, cx, cy, s) {
  const P = [[-0.5, -0.28], [0.5, -0.28], [0.5, -0.06], [-0.02, -0.06], [-0.06, 0.04], [-0.16, 0.04], [-0.16, 0.08],
    [-0.12, 0.5], [-0.38, 0.5], [-0.46, 0.06], [-0.5, -0.06]];
  g.beginPath();
  P.forEach(([x, y], i) => (i ? g.lineTo(cx + x * s, cy + y * s) : g.moveTo(cx + x * s, cy + y * s)));
  g.closePath();
  g.stroke();
  // Abzugsbügel
  g.beginPath();
  g.arc(cx - 0.08 * s, cy + 0.06 * s, 0.1 * s, 0, Math.PI);
  g.stroke();
}

/** Material eines Neonschilds: leuchtet immer (auch tagsüber), gewinnt in der Tiefe gegen die Tafel dahinter. */
function neonMat(map) {
  return new THREE.MeshBasicMaterial({ map, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
}

/**
 * Laden bauen. site: { id, x, z, y, rot } – Mitte des Grundrisses auf Bodenhöhe, rot = Blickrichtung
 * der Front (lokal +z). ctx.glows: Leuchtpunkte für die Nacht.
 * Gibt die Daten für Karte und Navi zurück (Tür außen, Name).
 */
export function buildGunShop(K, site, ctx = {}) {
  const S = GUN_SHOPS[site.id];
  const alpine = S.style === 'alpine';
  const F = K.frame(site.x, site.z, site.rot, site.y, `waffen:${site.id}`);
  const M = K.M;
  const hw = W / 2;
  const hd = D / 2;
  const outer = alpine ? '#6b4a2e' : '#2b2e34';
  const inner = alpine ? '#d8c3a0' : '#dcdad5';
  const trim = alpine ? '#4a3220' : '#15161a';
  const skin = { side: 1, color: outer, mat: M.int };

  // ---------- Hülle ----------
  F.floor(-hw + T / 2, -hd + T / 2, hw - T / 2, hd - T / 2, 0.03, alpine ? M.wood : M.polish, 2);
  const wh = H + 0.05;
  F.wall(-hw, hd, hw, hd, {
    h: wh, t: T, color: inner, skin,
    holes: [
      { s: hw, w: 1.8, y1: 2.45 },
      { s: 2.3, w: 3.0, y0: 0.55, y1: 2.55, glass: true },
      { s: W - 2.3, w: 3.0, y0: 0.55, y1: 2.55, glass: true },
    ],
  });
  F.wall(hw, -hd, -hw, -hd, { h: wh, t: T, color: inner, skin });
  F.wall(-hw, -hd, -hw, hd, { h: wh, t: T, color: inner, skin });
  F.wall(hw, hd, hw, -hd, { h: wh, t: T, color: inner, skin });
  F.ceiling(-hw + T / 2, -hd + T / 2, hw - T / 2, hd - T / 2, H, alpine ? '#cbb28a' : '#eceae4');
  // Sockel (falls der Boden ringsum etwas tiefer liegt)
  F.box(0, -0.6, hd + T / 2 + 0.06, W + 0.42, 0.6, 0.06, trim);
  F.box(0, -0.6, -hd - T / 2 - 0.06, W + 0.42, 0.6, 0.06, trim);
  F.box(-hw - T / 2 - 0.06, -0.6, 0, 0.06, 0.6, D + 0.3, trim);
  F.box(hw + T / 2 + 0.06, -0.6, 0, 0.06, 0.6, D + 0.3, trim);

  // ---------- Dach ----------
  const roofTop = H + 0.35;
  F.box(0, H + 0.05, 0, W + 0.6, 0.3, D + 0.6, alpine ? '#4a3220' : '#3a3d42');
  if (alpine) {
    // Schnee auf dem Dach, Holzblende
    F.box(0, roofTop, 0, W + 0.5, 0.18, D + 0.5, '#f2f5f9');
    F.roof(-hw - 0.3, -hd - 0.3, hw + 0.3, hd + 0.3, roofTop + 0.18);
  } else {
    // Brüstung
    const ph = 0.5;
    const pt = 0.2;
    F.box(0, roofTop, hd + 0.3 - pt / 2, W + 0.6, ph, pt, '#2f3237');
    F.box(0, roofTop, -hd - 0.3 + pt / 2, W + 0.6, ph, pt, '#2f3237');
    F.box(-hw - 0.3 + pt / 2, roofTop, 0, pt, ph, D + 0.2, '#2f3237');
    F.box(hw + 0.3 - pt / 2, roofTop, 0, pt, ph, D + 0.2, '#2f3237');
    // Lüftung
    F.box(-2.5, roofTop, -1.5, 1.4, 0.8, 1.1, '#9a9d9f');
    F.box(2.8, roofTop, 1.2, 1.0, 0.6, 1.0, '#b8b9b6');
    F.roof(-hw - 0.3, -hd - 0.3, hw + 0.3, hd + 0.3, roofTop);
  }

  // ---------- Neonschilder ----------
  const fz = hd + T / 2 + 0.05; // Außenseite der Fassade
  const signTex = K.tex(1024, 138, (g, w, h) => {
    g.fillStyle = '#0a0b0f';
    g.fillRect(0, 0, w, h);
    tube(g, S.neon2, 7, () => g.strokeRect(16, 16, w - 32, h - 32));
    g.font = `900 ${alpine ? 96 : 112}px system-ui, -apple-system, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const text = (S.sign || S.name).toUpperCase();
    const tw = Math.min(w - 230, g.measureText(text).width);
    tube(g, S.neon, 9, () => g.strokeText(text, w / 2 + 50, h / 2 + 6, w - 230));
    tube(g, S.neon2, 6, () => pistolPath(g, w / 2 + 50 - tw / 2 - 75, h / 2, 84));
  });
  const signM = neonMat(signTex);
  F.box(0, 2.72, fz + 0.06, 7.6, 1.08, 0.12, '#101114');
  F.geo(new THREE.PlaneGeometry(7.4, 1.0).translate(0, 3.26, fz + 0.125), signM);
  // Ausleger-Schild an der Ecke (von der Straße aus zu sehen)
  const bladeTex = K.tex(256, 640, (g, w, h) => {
    g.fillStyle = '#0a0b0f';
    g.fillRect(0, 0, w, h);
    tube(g, S.neon2, 6, () => g.strokeRect(12, 12, w - 24, h - 24));
    tube(g, S.neon, 7, () => pistolPath(g, w / 2, 120, 170));
    const word = alpine ? 'JAGD' : 'WAFFEN';
    const step = alpine ? 88 : 66;
    g.font = `900 ${alpine ? 84 : 70}px system-ui, -apple-system, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    [...word].forEach((ch, i) => tube(g, S.neon2, 6, () => g.strokeText(ch, w / 2, 250 + i * step)));
  });
  const bladeM = neonMat(bladeTex);
  const bx = hw - 0.35;
  const bz = fz + 0.62;
  F.box(bx, 2.35, bz, 0.1, 2.15, 0.9, '#101114');
  F.box(bx, 2.6, fz + 0.17, 0.06, 0.06, 0.36, '#3a3d42');
  F.box(bx, 4.2, fz + 0.17, 0.06, 0.06, 0.36, '#3a3d42');
  for (const sd of [1, -1]) {
    F.geo(new THREE.PlaneGeometry(0.82, 2.05).rotateY((sd * Math.PI) / 2).translate(bx + sd * 0.053, 2.35 + 2.15 / 2, bz), bladeM);
  }
  if (ctx.glows) {
    const c = new THREE.Color(S.neon);
    const rgb = [c.r, c.g, c.b];
    for (const lx of [-2.2, 0, 2.2]) {
      const [x, z] = F.W(lx, fz + 0.5);
      ctx.glows.push({ x, y: site.y + 3.3, z, c: rgb });
    }
    const [x, z] = F.W(bx, bz);
    ctx.glows.push({ x, y: site.y + 3.4, z, c: rgb });
  }

  // Gitter vor den Schaufenstern (Stadt) bzw. Fensterläden (Skidorf)
  for (const sx of [2.3 - hw, hw - 2.3]) {
    if (alpine) {
      for (const o of [-1, 1]) F.box(sx + o * 1.95, 0.5, fz + 0.04, 0.85, 2.1, 0.06, '#2f5a32');
      F.box(sx, 2.62, fz + 0.15, 3.4, 0.1, 0.3, trim);
      // Blumenkasten
      F.box(sx, 0.38, fz + 0.18, 2.8, 0.18, 0.3, '#5a3a22');
    } else {
      for (let k = 0; k <= 8; k++) F.box(sx - 1.4 + k * 0.35, 0.55, fz + 0.06, 0.03, 2.0, 0.03, '#1c1d21');
      F.box(sx, 0.62, fz + 0.06, 3.0, 0.04, 0.04, '#1c1d21');
      F.box(sx, 2.45, fz + 0.06, 3.0, 0.04, 0.04, '#1c1d21');
    }
  }
  // Türrahmen
  F.box(-0.98, 0, fz + 0.02, 0.12, 2.55, 0.08, trim);
  F.box(0.98, 0, fz + 0.02, 0.12, 2.55, 0.08, trim);
  F.box(0, 2.45, fz + 0.02, 2.08, 0.1, 0.08, trim);
  if (alpine) {
    // Geweih über der Tür (nur Kästchen)
    F.box(0, 2.62, fz + 0.06, 0.34, 0.22, 0.1, '#5a3a22');
    for (const o of [-1, 1]) {
      F.box(o * 0.32, 2.72, fz + 0.1, 0.42, 0.05, 0.05, '#e8dcc0', { ry: 0 });
      F.box(o * 0.5, 2.74, fz + 0.1, 0.05, 0.32, 0.05, '#e8dcc0');
      F.box(o * 0.36, 2.76, fz + 0.1, 0.04, 0.2, 0.04, '#e8dcc0');
    }
  }

  // ---------- Einrichtung ----------
  const FURN = { cam: false };
  const gun = (id, mat, place) => {
    const g = gunGeometry(id);
    g.computeBoundingBox();
    const b = g.boundingBox;
    g.translate(0, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2); // Mitte des Modells
    place(g, b.max.z - b.min.z, b.max.y - b.min.y);
    F.geo(g, mat);
  };
  // Theke mit Glasvitrine
  const cz = -1.7;
  const counterCol = alpine ? '#6e4a2c' : '#2c2f35';
  F.box(0, 0, cz, 7.2, 0.95, 0.72, counterCol, { col: FURN });
  F.box(0, 0.95, cz, 7.3, 0.05, 0.8, alpine ? '#8a6440' : '#8e949b');
  F.box(-3.65, 0, -3.2, 0.72, 0.95, 2.2, counterCol, { col: FURN });
  F.box(-3.65, 0.95, -3.2, 0.8, 0.05, 2.2, alpine ? '#8a6440' : '#8e949b');
  F.box(-0.4, 1.02, cz + 0.05, 5.4, 0.32, 0.5, '#ffffff', { mat: M.glass });
  F.box(-0.4, 1.0, cz + 0.05, 5.4, 0.02, 0.5, alpine ? '#2f4a2c' : '#3a1f22');
  for (const [lx, id] of [[-2.5, 'pistol'], [-1.2, 'pistol'], [0.2, 'smg'], [1.6, 'pistol']]) {
    gun(id, M.gloss, (g) => g.rotateZ(Math.PI / 2).rotateY(Math.PI / 2 + 0.25).translate(lx, 1.04, cz + 0.05));
  }
  // Kasse
  F.box(2.9, 1.0, cz - 0.05, 0.45, 0.22, 0.4, '#222428');
  F.box(2.9, 1.22, cz - 0.12, 0.42, 0.26, 0.04, '#1a1c20', { ry: 0 });

  // Rückwand: Lochwand mit Waffen
  const wz = -hd + T / 2;
  F.box(0, 0.95, wz + 0.03, 9.4, 2.45, 0.05, alpine ? '#b8946a' : '#c2c5c8');
  const peg = (id, lx, ly) => gun(id, M.gloss, (g) => g.rotateY(Math.PI / 2).translate(lx, ly, wz + 0.1));
  peg('rifle', -2.9, 2.95); peg('sniper', 0, 2.95); peg('rifle', 2.9, 2.95);
  peg('shotgun', -3.2, 2.35); peg('smg', -1.1, 2.35); peg('smg', 1.1, 2.35); peg('shotgun', 3.2, 2.35);
  for (let k = 0; k < 7; k++) peg('pistol', -3.3 + k * 1.1, 1.72);
  // Schild über der Lochwand
  const board = (text, sub) => K.panel(512, 128, (g, w, h) => {
    g.fillStyle = alpine ? '#2f4a2c' : '#141519';
    g.fillRect(0, 0, w, h);
    g.fillStyle = alpine ? '#f2e6c8' : '#f4f4f4';
    g.font = '900 56px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, sub ? h * 0.4 : h / 2, w - 36);
    if (sub) {
      g.font = '700 26px system-ui, sans-serif';
      g.fillStyle = S.neon2;
      g.fillText(sub, w / 2, h * 0.78);
    }
  });
  F.panel(board(S.name.toUpperCase(), S.sub.toUpperCase()), 0, 3.25, wz + 0.07, 3.2, 0.5, 0);

  // links: Munitionsregal
  const sx = -hw + T / 2 + 0.26;
  const shelfCol = alpine ? '#7a5636' : '#55595f';
  for (const ly of [0.12, 0.7, 1.28, 1.86, 2.44]) F.box(sx, ly, 0.6, 0.48, 0.04, 4.4, shelfCol);
  for (const lz of [-1.6, 2.8]) F.box(sx, 0, lz, 0.5, 2.52, 0.05, shelfCol, { col: FURN });
  F.col(sx, 0.6, 0.25, 2.2, 0, 2.5, FURN);
  const AMMO = ['#2f6b43', '#a3302b', '#c98a1b', '#1f4e79', '#4a4a4a', '#7b2d55'];
  let seed = site.id.length * 7 + 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const ly of [0.16, 0.74, 1.32, 1.9]) {
    for (let lz = -1.35; lz < 2.6; lz += 0.24) {
      if (rnd() < 0.15) continue;
      const c = AMMO[(rnd() * AMMO.length) | 0];
      const n = 1 + ((rnd() * 3) | 0);
      for (let k = 0; k < n; k++) F.box(sx + 0.02, ly + k * 0.13, lz, 0.3, 0.12, 0.2, c);
    }
  }
  F.panel(board('MUNITION', ''), -hw + T / 2 + 0.02, 2.7, 0.6, 2.2, 0.55, Math.PI / 2);

  // rechts: Gewehrständer
  const rx = hw - T / 2 - 0.3;
  F.box(rx, 0, -0.4, 0.4, 0.3, 4.2, shelfCol, { col: FURN });
  F.box(rx + 0.12, 1.32, -0.4, 0.08, 0.06, 4.2, shelfCol);
  F.box(rx + 0.12, 0, -2.45, 0.08, 1.4, 0.06, shelfCol);
  F.box(rx + 0.12, 0, 1.65, 0.08, 1.4, 0.06, shelfCol);
  F.col(rx, -0.4, 0.25, 2.1, 0, 1.5, FURN);
  ['rifle', 'shotgun', 'sniper', 'rifle', 'smg', 'shotgun', 'rifle'].forEach((id, k) => {
    gun(id, M.gloss, (g, len) => {
      g.rotateX(-Math.PI / 2).rotateY(-0.12).translate(rx, 0.3 + len / 2, -2.1 + k * 0.6);
    });
  });
  F.panel(board(alpine ? 'JAGDWAFFEN' : 'GEWEHRE', ''), hw - T / 2 - 0.02, 2.7, -0.4, 2.2, 0.55, -Math.PI / 2);

  // Auslage hinter den Schaufenstern
  for (const lx of [2.3 - hw, hw - 2.3]) {
    F.box(lx, 0, hd - T / 2 - 0.45, 2.4, 0.55, 0.6, alpine ? '#6e4a2c' : '#1d1f24', { col: FURN });
    gun(lx < 0 ? 'rifle' : 'shotgun', M.gloss, (g) => {
      g.rotateZ(Math.PI / 2).rotateY(Math.PI / 2 + 0.12).translate(lx, 0.6, hd - T / 2 - 0.45);
    });
  }
  // Fußmatte, Lampen
  F.box(0, 0.03, hd - 0.8, 1.7, 0.012, 1.0, '#2a2a2c');
  for (const lx of [-2.6, 2.6]) F.lamp(lx, H, 0, 0.3, 6.5);
  F.lamp(0, H, -3.8, 6.5, 0.3);

  // ---------- Bedienung ----------
  F.zone(-hw, -hd, hw, hd, -0.5, H, 3.2);
  F.interact(0, cz + 0.9, 0, 1.5, 'Waffen kaufen', `gunshop:${site.id}`);

  const [dx, dz] = F.W(0, hd + 1.6);
  return { id: site.id, name: S.name, sub: S.sub, where: S.where || placeAt(dx, dz).name, x: dx, z: dz, y: site.y };
}
