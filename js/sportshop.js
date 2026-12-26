import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './geom.js';
import { SKI_MODELS } from './skimodels.js';

// „Sporthaus Firngrat“ am Dorfplatz: begehbares Erdgeschoss mit Skiwand, Helm- und Brillenregal,
// Jackenständer, Schaufenstern und Kasse. Gebaut mit dem Bausatz aus interiors.js (wie das Jagdhaus).
// Obergeschoss, Dach und Schild kommen wie bei den übrigen Häusern aus ski.js (chaletGeo).
// An der Kasse öffnet „Ski kaufen“ das Kaufmenü (skishop.js).

const PLASTER = '#efe8dc';
const DARK = '#6b4225';
const SNOW = '#f2f5f8';

/** Erdgeschoss-Höhe des Chalets (bis zur Unterkante des Holzgeschosses). */
export const SPORTSHOP_H = 3.1;

/**
 * Erdgeschoss bauen. b: Bauplatz { x, z, y, rot, w, d } (Mitte auf Bodenhöhe, Front = lokal +z).
 * ctx: { propMat (Außenputz), glows }. Gibt Kartendaten zurück.
 */
export function buildSportShop(K, b, ctx = {}) {
  const F = K.frame(b.x, b.z, b.rot, b.y, 'sporthaus');
  const M = K.M;
  const H = SPORTSHOP_H;
  const T = 0.25;
  const hw = b.w / 2 - 0.1;
  const hd = b.d / 2 - 0.1;
  const iw = hw - T / 2; // Innenmaß
  const id = hd - T / 2;
  const skin = { side: 1, color: PLASTER, mat: ctx.propMat || M.int };
  const inner = '#efe4cf';
  const wood = '#a87a4c';
  const FURN = { cam: false };

  // ---------- Hülle ----------
  F.floor(-iw, -id, iw, id, 0.03, M.wood, 2);
  const sw = b.w / 2 - 1.9; // Schaufensterbreite wie bei den anderen Läden
  const wx = 0.95 + sw / 2 + 0.1;
  F.wall(-hw, hd, hw, hd, {
    h: H, t: T, color: inner, skin,
    holes: [
      { s: hw, w: 1.5, y1: 2.3 },
      { s: hw - wx, w: sw, y0: 0.55, y1: 2.4, glass: true },
      { s: hw + wx, w: sw, y0: 0.55, y1: 2.4, glass: true },
    ],
  });
  F.wall(hw, -hd, -hw, -hd, { h: H, t: T, color: inner, skin });
  F.wall(-hw, -hd, -hw, hd, { h: H, t: T, color: inner, skin, holes: [{ s: hd - 2.2, w: 1.1, y0: 1.0, y1: 2.2, glass: true }] });
  F.wall(hw, hd, hw, -hd, { h: H, t: T, color: inner, skin, holes: [{ s: hd - 2.2, w: 1.1, y0: 1.0, y1: 2.2, glass: true }] });
  F.ceiling(-iw, -id, iw, id, H - 0.06, '#e3d3b6');
  // Deckenbalken
  for (const lx of [-3.6, -1.2, 1.2, 3.6]) F.box(lx, H - 0.28, 0, 0.18, 0.22, 2 * id - 0.02, '#8b5a33');
  // Sockel außen (Gelände ringsum kann etwas tiefer liegen)
  const so = 0.07;
  F.box(0, -0.6, hd + T / 2 + so, b.w - 0.05, 0.6, 0.1, '#8f8a82');
  F.box(0, -0.6, -hd - T / 2 - so, b.w - 0.05, 0.6, 0.1, '#8f8a82');
  F.box(-hw - T / 2 - so, -0.6, 0, 0.1, 0.6, b.d - 0.1, '#8f8a82');
  F.box(hw + T / 2 + so, -0.6, 0, 0.1, 0.6, b.d - 0.1, '#8f8a82');

  // ---------- Ladenfront (außen) ----------
  const fz = hd + T / 2 + 0.03;
  for (const sx of [-1, 1]) {
    const cx = sx * wx;
    F.box(cx, 0.42, fz + 0.04, sw + 0.3, 0.14, 0.2, DARK);
    F.box(cx, 2.4, fz + 0.03, sw + 0.3, 0.14, 0.14, DARK);
    for (const ex of [-1, 1]) F.box(cx + ex * (sw / 2 + 0.08), 0.55, fz + 0.03, 0.14, 1.85, 0.14, DARK);
    F.box(cx, 0.56, fz + 0.2, sw + 0.5, 0.07, 0.4, SNOW);
  }
  // Türrahmen, Fußmatte, Stufe
  for (const ex of [-1, 1]) F.box(ex * 0.82, 0, fz + 0.03, 0.14, 2.3, 0.14, DARK);
  F.box(0, 2.3, fz + 0.03, 1.78, 0.14, 0.14, DARK);
  F.box(0, 0.03, hd - 0.75, 1.4, 0.012, 0.9, '#2a2a2c');
  // Seitenfenster: Rahmen
  for (const sx of [-1, 1]) {
    const x = sx * (hw + T / 2 + 0.03);
    const z = hd - 2.2;
    F.box(x, 0.94, z, 0.12, 0.08, 1.3, DARK);
    F.box(x, 2.2, z, 0.12, 0.08, 1.3, DARK);
    F.box(x, 0.97, z, 0.36, 0.06, 1.4, SNOW);
  }

  // ---------- Skiwand (Rückwand) ----------
  const bz = -id;
  F.box(0, 0.05, bz + 0.04, 2 * iw - 0.6, 2.75, 0.06, '#7d5534');
  // Leisten oben und unten, in die die Ski gestellt sind
  F.box(0, 0.05, bz + 0.2, 2 * iw - 0.8, 0.16, 0.3, '#5b3a22', { col: FURN });
  F.box(0, 1.55, bz + 0.14, 2 * iw - 0.8, 0.06, 0.16, '#5b3a22');
  F.col(0, bz + 0.2, iw - 0.4, 0.2, 0, 2.0, FURN);
  const skiColors = ['#e63946', '#1d7bd8', '#f4d03f', '#2ecc71', '#111111', '#ff7a1c', '#9b59b6', '#f2f2f2', '#16a3a3', '#d81b60'];
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  /**
   * Ein Ski stehend (lokal: Fuß bei lx/ly/lz), oben an die Wand gelehnt (lean: Neigung nach −z),
   * Spitze nach vorn gebogen; rz dreht in der Wandebene (gekreuzte Ski im Schaufenster).
   */
  const standSki = (lx, lz, c1, c2, h = 1.65, lean = 0.06, ly = 0.12, rz = 0) => {
    const parts = [
      paint(new THREE.BoxGeometry(0.085, h, 0.026), c1).translate(0, h / 2, 0),
      paint(new THREE.BoxGeometry(0.032, h * 0.6, 0.006), c2).translate(0, h * 0.5, 0.016),
      paint(new THREE.BoxGeometry(0.085, 0.18, 0.026), c1).translate(0, 0.09, 0).rotateX(0.55).translate(0, h - 0.02, 0.004),
      paint(new THREE.BoxGeometry(0.1, 0.3, 0.05), '#2b2e34').translate(0, h * 0.42, 0.03),
    ];
    const g = mergeGeometries(parts.map((q) => (q.index ? q.toNonIndexed() : q)));
    g.rotateX(-lean);
    if (rz) g.rotateZ(rz);
    g.translate(lx, ly, lz);
    F.geo(g, M.int);
  };
  // links und rechts: viele Ski in Reihe
  for (const side of [-1, 1]) {
    for (let k = 0; k < 11; k++) {
      const lx = side * (1.95 + k * 0.33);
      if (Math.abs(lx) > iw - 0.55) break;
      const c1 = skiColors[(rnd() * skiColors.length) | 0];
      const c2 = skiColors[(rnd() * skiColors.length) | 0];
      standSki(lx, bz + 0.22, c1, c2, 1.5 + rnd() * 0.25);
    }
  }
  // Mitte: die drei Modelle des Ladens, je ein Paar, mit Preisschild und Licht
  const models = [SKI_MODELS.allround, SKI_MODELS.freestyle, SKI_MODELS.race];
  F.box(0, 0.05, bz + 0.09, 3.5, 2.6, 0.04, '#efe4cf');
  models.forEach((m, i) => {
    const cx = (i - 1) * 1.15;
    const [c1, c2] = m.colors;
    for (const o of [-0.08, 0.08]) standSki(cx + o, bz + 0.24, c1, c2, 1.7, 0.03);
    // Preisschild
    const tag = K.panel(256, 128, (g, w, h) => {
      g.fillStyle = '#1b1c1f';
      g.fillRect(0, 0, w, h);
      g.fillStyle = c1;
      g.fillRect(0, 0, w, 14);
      g.fillStyle = '#ffffff';
      g.font = '800 34px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(m.name, w / 2, h * 0.42, w - 20);
      g.font = '700 30px system-ui, sans-serif';
      g.fillStyle = '#ffd04a';
      g.fillText(`$${m.price.toLocaleString('en-US')}`, w / 2, h * 0.78);
    });
    F.panel(tag, cx, 2.02, bz + 0.13, 0.8, 0.4, 0);
  });
  // Schild über der Skiwand
  const board = (text, sub, bg = '#a8261f') => K.panel(512, 128, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.font = '900 54px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, sub ? h * 0.4 : h / 2, w - 30);
    if (sub) {
      g.font = '700 26px system-ui, sans-serif';
      g.fillStyle = '#ffe2b8';
      g.fillText(sub, w / 2, h * 0.8);
    }
  });
  F.panel(board('SPORTHAUS FIRNGRAT', 'SKI · SERVICE · BEKLEIDUNG'), 0, 2.45, bz + 0.12, 2.9, 0.55, 0);
  F.lamp(0, H - 0.06, bz + 1.0, 3.2, 0.3);

  // ---------- Kasse (links) ----------
  const kx = -iw + 1.35;
  const kz = 0.2;
  F.box(kx, 0, kz, 0.75, 1.0, 3.0, '#7a5232', { col: FURN });
  F.box(kx, 1.0, kz, 0.85, 0.05, 3.1, '#c9a26b');
  F.box(kx + 0.39, 0.12, kz, 0.02, 0.76, 2.8, '#5b3a22');
  // Kasse und Kartenleser
  F.box(kx, 1.05, kz - 0.7, 0.42, 0.2, 0.45, '#222428');
  F.box(kx - 0.05, 1.25, kz - 0.7, 0.04, 0.24, 0.4, '#1a1c20');
  F.box(kx + 0.2, 1.05, kz - 0.25, 0.12, 0.05, 0.18, '#2b2e34');
  // Ständer mit Pistenplänen, Mützen auf der Theke
  F.box(kx, 1.05, kz + 0.9, 0.3, 0.3, 0.3, '#2f4f6e');
  for (let k = 0; k < 3; k++) F.box(kx, 1.05, kz + 0.3 + k * 0.18, 0.22, 0.08 + k * 0.03, 0.14, skiColors[k * 3]);
  // hinter der Theke: Werkbank für den Skiservice
  F.box(-iw + 0.35, 0, -2.6, 0.6, 0.9, 1.8, '#5b3a22', { col: FURN });
  F.box(-iw + 0.35, 0.9, -2.6, 0.62, 0.05, 1.82, '#3b3f44');
  F.box(-iw + 0.35, 0.95, -2.9, 0.12, 0.1, 1.1, '#9aa0a6'); // Schraubstock-Schiene
  standSki(-iw + 0.25, -1.4, '#d4232c', '#f4f4f4', 1.6, 0.18);
  F.panel(board('KASSE', ''), -iw + 0.02, 2.2, kz, 1.4, 0.36, Math.PI / 2);
  F.lamp(kx + 0.3, H - 0.06, kz, 0.3, 2.4);

  // ---------- Regal rechts: Helme, Brillen, Schuhe ----------
  const rx = iw - 0.28;
  const shelfCol = '#8b5a33';
  for (const ly of [0.1, 0.62, 1.14, 1.66, 2.18]) F.box(rx, ly, -0.6, 0.48, 0.04, 4.6, shelfCol);
  for (const lz of [-2.9, 1.7]) F.box(rx, 0, lz, 0.5, 2.3, 0.05, shelfCol, { col: FURN });
  F.col(rx, -0.6, 0.26, 2.3, 0, 2.3, FURN);
  const helmetGeo = new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const helmet = (lx, ly, lz, color) => {
    const g = helmetGeo.clone();
    const col = new THREE.Color(color);
    const n = g.attributes.position.count;
    const cs = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { cs[i * 3] = col.r; cs[i * 3 + 1] = col.g; cs[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
    g.translate(lx, ly, lz);
    F.geo(g, M.gloss);
  };
  for (let k = 0; k < 8; k++) helmet(rx, 1.7, -2.5 + k * 0.52, skiColors[(k * 3) % skiColors.length]);
  for (let k = 0; k < 8; k++) helmet(rx, 2.22, -2.5 + k * 0.52, skiColors[(k * 7 + 2) % skiColors.length]);
  // Brillen (Band und Glas)
  for (let k = 0; k < 9; k++) {
    const lz = -2.6 + k * 0.48;
    F.box(rx, 1.2, lz, 0.06, 0.1, 0.3, '#1b1c1f');
    F.box(rx - 0.035, 1.21, lz, 0.02, 0.08, 0.24, ['#ff9f1c', '#3ec7ff', '#c0c0c0', '#ff4fa3'][k % 4], { mat: M.gloss });
  }
  // Skischuhe
  for (let k = 0; k < 7; k++) {
    const lz = -2.55 + k * 0.62;
    const c = skiColors[(k * 5 + 1) % skiColors.length];
    for (const o of [-0.1, 0.1]) {
      F.box(rx, 0.66, lz + o, 0.3, 0.12, 0.13, '#222428');
      F.box(rx + 0.04, 0.78, lz + o, 0.18, 0.26, 0.13, c);
    }
  }
  // unten: Schuhkartons
  for (let k = 0; k < 9; k++) F.box(rx, 0.14, -2.6 + k * 0.5, 0.36, 0.22, 0.42, k % 2 ? '#d9c7a5' : '#c8b28a');
  F.panel(board('HELME · BRILLEN · SCHUHE', '', '#2f4f6e'), iw - 0.02, 2.48, -0.6, 2.4, 0.4, -Math.PI / 2);
  F.lamp(rx - 0.6, H - 0.06, -0.6, 0.3, 3.4);

  // ---------- Raummitte: Jackenständer und Tisch mit Handschuhen ----------
  const jz = -0.9;
  F.box(1.4, 1.62, jz, 2.2, 0.04, 0.04, '#9aa0a6');
  for (const e of [-1.1, 1.1]) F.box(1.4 + e, 0, jz, 0.05, 1.66, 0.05, '#9aa0a6');
  F.box(1.4, 0, jz, 2.4, 0.03, 0.5, '#9aa0a6');
  const jackets = ['#c62828', '#1565c0', '#2e7d32', '#f9a825', '#212121', '#6a1b9a', '#00838f', '#ef6c00'];
  for (let k = 0; k < 8; k++) F.box(0.45 + k * 0.27, 0.78, jz, 0.08, 0.8, 0.5, jackets[k]);
  F.col(1.4, jz, 1.2, 0.3, 0, 1.7, FURN);
  // Tisch
  F.box(1.2, 0, 1.6, 1.6, 0.78, 0.9, '#7a5232', { col: FURN });
  F.box(1.2, 0.78, 1.6, 1.7, 0.04, 1.0, '#c9a26b');
  for (let k = 0; k < 6; k++) {
    F.box(0.65 + (k % 3) * 0.55, 0.82, 1.35 + Math.floor(k / 3) * 0.5, 0.3, 0.05 + (k % 2) * 0.04, 0.22, jackets[(k * 3) % 8]);
  }
  // Mützen auf kleinen Ständern
  for (let k = 0; k < 3; k++) {
    F.cyl(0.55 + k * 0.55, 0.82, 1.95, 0.02, 0.05, 0.22, 6, '#3b3f44');
    F.cyl(0.55 + k * 0.55, 1.04, 1.95, 0.08, 0.11, 0.14, 8, jackets[k * 2 + 1]);
  }
  F.lamp(1.3, H - 0.06, 0.4, 2.4, 0.3);

  // ---------- Schaufenster ----------
  for (const sx of [-1, 1]) {
    const cx = sx * wx;
    const z = id - 0.45;
    F.box(cx, 0, z, sw - 0.4, 0.45, 0.6, '#5b3a22', { col: FURN });
    // gekreuzte Ski auf dem Podest
    const m = sx < 0 ? SKI_MODELS.freestyle : SKI_MODELS.race;
    for (const a of [-0.32, 0.32]) standSki(cx - a * 1.2, z - 0.05, m.colors[0], m.colors[1], 1.6, 0, 0.47, a);
    F.box(cx, 0.45, z + 0.1, 0.9, 0.5, 0.05, '#f2f2f2', { ry: 0 });
  }

  // ---------- Bedienung ----------
  F.zone(-hw, -hd, hw, hd, -0.5, H, 3.0);
  F.interact(kx + 1.1, kz - 0.2, 0, 1.5, 'Ski kaufen', 'skishop');

  if (ctx.glows) {
    // warmes Licht aus den Schaufenstern
    for (const sx of [-1, 1]) {
      const [x, z] = F.W(sx * wx, hd + 0.6);
      ctx.glows.push({ x, y: b.y + 1.6, z, c: [1, 0.82, 0.55] });
    }
  }
  const [dx, dz] = F.W(0, hd + 1.4);
  return { name: 'Sporthaus Firngrat', x: dx, z: dz, y: b.y };
}
