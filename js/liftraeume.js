import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, cyl } from './geom.js';
import { quads } from './liftstation.js';

// Zwei kleine Räume der Gondelstationen, in denen jemand arbeitet (Figuren: liftleben.js):
//   leitstand: verglaste Kabine des Betriebspersonals auf dem Bahnsteig (Tal und Berg)
//   kasse:     Kassenraum in der Stirnwand der Eingangshalle, mit Tresen, Scheiben und Preistafel (Tal)
//
// Maße in Stations-Koordinaten (siehe liftstation.js), F = Stationsrahmen aus lifts.js.

const FURN = { cam: false };
const PLATTE = '#cdd1d4';
const GRAU = '#83898e';
const HELLGRAU = '#a9afb3';
const RAHMEN = '#3f4449';
const DUNKEL = '#5d6266';
const STAHL = '#8d939a';
const ROT = '#b3222b';
const FUGE = '#8f959a';
const HOLZ = '#b48a5a';

/** Platz im Leitstand: Mitte der Kabine und Sitz der Person (Stationsmaße, Blick nach −z) */
export const LEITSTAND = { x: -6.6, z: 15.9, w: 2.1, d: 2.7, sitz: [-6.7, 15.92], blick: Math.PI + 0.12, boden: 0.1 };
/** Plätze an der Kasse: Abstand von der Mitte, Tiefe hinter der Wand, Podest */
export const KASSE = { x: 0.98, tief: 1.04, boden: 0.16 };

/** Leuchtende Farbe (kann über Weiß gehen) */
function farbe(g, r, gr, b) {
  const c = g.attributes.color.array;
  for (let i = 0; i < c.length; i += 3) { c[i] = r; c[i + 1] = gr; c[i + 2] = b; }
  return g;
}
const quader = (w, h, d, hex, x, y, z) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);

/** Bildschirm auf Fuß, Blick nach +z; inhalt 0 = Streckenbild, 1 = Tabelle */
function monitor(inhalt = 0, b = 0.5, h = 0.3) {
  const y = 0.12 + h / 2;
  const p = [quader(b, h, 0.03, '#1b1d20', 0, y, 0), quader(0.05, 0.14, 0.03, '#2b2e32', 0, 0.08, -0.02), quader(0.22, 0.015, 0.14, '#2b2e32', 0, 0.008, -0.01)];
  p.push(farbe(quader(b - 0.03, h - 0.03, 0.004, '#ffffff', 0, y, 0.017), 0.05, 0.16, 0.28));
  const strich = (w, k, x, yy, r, g, bl) => p.push(farbe(quader(w, k, 0.003, '#ffffff', x, y + yy, 0.021), r, g, bl));
  if (!inhalt) {
    strich(b * 0.8, 0.008, 0, 0.06, 0.3, 1.5, 0.7);
    strich(b * 0.8, 0.008, 0, 0.01, 0.3, 1.5, 0.7);
    for (let k = 0; k < 6; k++) strich(0.018, 0.018, -b * 0.36 + k * b * 0.145, k % 2 ? 0.06 : 0.01, 1.6, 1.5, 0.4);
    for (let k = 0; k < 3; k++) strich(b * 0.2, 0.03, -b * 0.28 + k * b * 0.28, -0.08, k === 1 ? 1.4 : 0.4, 1.0, 1.4);
  } else for (let k = 0; k < 5; k++) { strich(b * 0.42, 0.014, -b * 0.18, 0.09 - k * 0.042, 1.1, 1.3, 1.5); strich(b * 0.14, 0.014, b * 0.28, 0.09 - k * 0.042, 1.5, 1.2, 0.4); }
  return mergeGeometries(p);
}

/** Bürostuhl, Sitzfläche 0,47 m hoch, Blick nach +z */
function stuhl() {
  const p = [quader(0.48, 0.08, 0.46, '#2d3136', 0, 0.44, 0), paint(new THREE.BoxGeometry(0.44, 0.5, 0.06).rotateX(-0.12).translate(0, 0.8, -0.25), '#2d3136'), quader(0.06, 0.3, 0.03, '#17191c', 0, 0.56, -0.26), cyl(0.03, 0.03, 0.34, 8, '#8d939a').translate(0, 0.08, 0)];
  for (let k = 0; k < 5; k++) p.push(paint(new THREE.BoxGeometry(0.04, 0.03, 0.28).translate(0, 0.07, 0.14).rotateY((k * 2 * Math.PI) / 5), '#17191c'));
  for (const s of [-1, 1]) p.push(quader(0.05, 0.03, 0.26, '#17191c', s * 0.27, 0.66, 0.0), quader(0.03, 0.2, 0.03, '#17191c', s * 0.27, 0.56, -0.05));
  return mergeGeometries(p);
}

const becher = (hex) => mergeGeometries([cyl(0.038, 0.032, 0.09, 10, hex), cyl(0.032, 0.032, 0.005, 10, '#3a2718').translate(0, 0.086, 0)]);

/** Verglaste Kabine des Betriebspersonals. y = Oberkante Bahnsteig. */
export function leitstand(F, y, leuchte, slot) {
  const { x, z, w, d, sitz, blick, boden } = LEITSTAND;
  const [x0, x1, z0, z1] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
  const yb = y + boden;
  const sims = yb + 0.86; // Unterkante der Scheiben
  const oben = yb + 2.2;
  F.box(x, y, z, w + 0.06, boden, d + 0.06, DUNKEL);
  F.box(x, yb, z, w - 0.1, 0.012, d - 0.1, '#5a5148'); // Teppich
  // Brüstung rundum, Rückwand zur Hülle geschlossen
  for (const [cx, cz, bw, bd] of [[x, z0 + 0.03, w, 0.06], [x1 - 0.03, z, 0.06, d - 0.12]]) {
    F.box(cx, yb, cz, bw, sims - yb, bd, PLATTE);
    F.box(cx, sims - 0.005, cz, bw + 0.06, 0.04, bd + 0.06, RAHMEN);
  }
  F.box(x, yb + 0.68, z0 - 0.006, w - 0.02, 0.05, 0.02, ROT);
  F.box(x1 + 0.006, yb + 0.68, z, 0.02, 0.05, d - 0.02, ROT);
  F.box(x, yb, z0 - 0.004, w - 0.02, 0.1, 0.016, GRAU);
  F.box(x1 + 0.004, yb, z, 0.016, 0.1, d - 0.02, GRAU);
  for (const k of [-0.5, 0, 0.5]) { F.box(x1 + 0.003, yb + 0.1, z + k * d * 0.5, 0.012, 0.57, 0.015, FUGE); F.box(x + k * w * 0.62, yb + 0.1, z0 - 0.003, 0.015, 0.57, 0.012, FUGE); }
  F.box(x0 + 0.03, yb, z, 0.06, oben - yb, d - 0.02, PLATTE);
  // Eckpfosten und Sprossen
  for (const [px, pz] of [[x0 + 0.04, z0 + 0.04], [x1 - 0.04, z0 + 0.04], [x1 - 0.04, z1 - 0.04], [x0 + 0.04, z1 - 0.04]]) F.box(px, yb, pz, 0.09, oben - yb, 0.09, RAHMEN);
  F.box(x1 - 0.03, sims, z + 0.1, 0.05, oben - sims, 0.05, RAHMEN);
  const scheibe = (a, b, u = sims) => F.glas(quads([[[a[0], u, a[1]], [b[0], u, b[1]], [b[0], oben, b[1]], [a[0], oben, a[1]]]], '#ffffff'));
  scheibe([x1 - 0.03, z0 + 0.08], [x1 - 0.03, z1 - 0.08]);
  scheibe([x0 + 0.08, z0 + 0.03], [x1 - 0.08, z0 + 0.03]);
  // Türseite (+z): Glastür rechts, daneben schmale Wand
  const tx = x1 - 0.55;
  F.box((x0 + tx - 0.42) / 2 + 0.02, yb, z1 - 0.03, tx - 0.42 - x0, oben - yb, 0.06, PLATTE);
  scheibe([tx + 0.4, z1 - 0.03], [tx - 0.4, z1 - 0.03], yb + 0.1);
  F.box(tx, yb, z1 - 0.03, 0.8, 0.1, 0.05, RAHMEN);
  F.box(tx - 0.42, yb, z1 - 0.03, 0.05, oben - yb, 0.07, RAHMEN);
  F.box(tx - 0.3, yb + 0.95, z1 + 0.03, 0.035, 0.26, 0.05, STAHL, true);
  // Dach: dunkler Rahmen, helle Platte, Lichtleiste
  F.box(x, oben, z, w + 0.3, 0.14, d + 0.3, RAHMEN);
  F.box(x, oben + 0.14, z, w + 0.22, 0.05, d + 0.22, PLATTE);
  F.box(x, oben - 0.03, z, w - 0.18, 0.03, d - 0.18, '#e4e6e6');
  leuchte(F, x - 0.1, oben - 0.06, z, 0.12, 0.03, 1.5);
  F.box(x - 0.45, oben + 0.19, z + 0.5, 0.7, 0.28, 0.8, HELLGRAU); // Lüftung
  for (let k = 0; k < 4; k++) F.box(x - 0.09, oben + 0.23 + k * 0.05, z + 0.5, 0.012, 0.02, 0.66, DUNKEL);
  if (slot !== undefined) F.plate(slot, x, oben + 0.36, z0 - 0.04, Math.PI, 1.3, 0.325);

  // ---------- Einrichtung ----------
  const ty = yb + 0.74;
  const setz = (g, gx, gy, gz, ry = 0, metall = false) => F.geo((ry ? g.rotateY(ry) : g).translate(gx, gy, gz), metall);
  F.box(x + 0.02, ty - 0.035, z0 + 0.4, w - 0.2, 0.035, 0.62, HOLZ);
  F.box(x1 - 0.29, ty - 0.035, z + 0.12, 0.44, 0.035, 0.95, HOLZ);
  F.box(x1 - 0.29, yb + 0.012, z + 0.3, 0.4, 0.68, 0.5, HELLGRAU);
  for (const k of [0, 1, 2]) F.box(x1 - 0.5, yb + 0.14 + k * 0.21, z + 0.3, 0.015, 0.02, 0.2, DUNKEL);
  for (const px of [x0 + 0.16, x - 0.05]) F.box(px, yb + 0.012, z0 + 0.4, 0.04, 0.69, 0.5, DUNKEL);
  setz(monitor(0, 0.56, 0.32), x - 0.42, ty, z0 + 0.27, 0.2);
  setz(monitor(1, 0.46, 0.28), x + 0.17, ty, z0 + 0.25, -0.12);
  setz(monitor(0, 0.4, 0.25), x1 - 0.22, ty, z + 0.35, -1.75);
  F.box(x - 0.18, ty, z0 + 0.56, 0.4, 0.02, 0.14, '#2b2e32'); // Tastatur
  F.box(x + 0.14, ty, z0 + 0.56, 0.06, 0.025, 0.1, '#2b2e32');
  // Bedienpult: schräge Fläche mit Tasten und Not-Halt
  setz(quader(0.36, 0.1, 0.46, '#43484e', 0, 0, 0).rotateZ(0.28), x1 - 0.24, ty + 0.05, z - 0.18);
  for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) {
    const g = cyl(0.018, 0.018, 0.02, 8, '#ffffff');
    const f = [[0.25, 1.3, 0.4], [1.3, 1.1, 0.25], [1.2, 1.25, 1.3], [0.25, 0.7, 1.4]][(i + k) % 4];
    setz(farbe(g, ...f).rotateZ(0.28), x1 - 0.32 + i * 0.075, ty + 0.077 + i * 0.022, z - 0.35 + k * 0.09);
  }
  setz(mergeGeometries([cyl(0.045, 0.045, 0.02, 14, '#e0b020'), cyl(0.034, 0.03, 0.035, 14, '#d01f28').translate(0, 0.02, 0)]), x1 - 0.28, ty + 0.1, z + 0.03);
  setz(becher('#e8e4da'), x + 0.42, ty, z0 + 0.5);
  setz(mergeGeometries([quader(0.06, 0.15, 0.035, '#1d1f20', 0, 0.075, 0), cyl(0.007, 0.007, 0.12, 6, '#1d1f20').translate(0.018, 0.15, 0)]), x + 0.56, ty, z0 + 0.3, 0.3); // Funkgerät
  setz(quader(0.21, 0.006, 0.3, '#f1efe8', 0, 0.004, 0), x + 0.62, ty, z0 + 0.52, 0.25);
  // Schaltschrank mit Kontrolllampen, Kalender und Jacke am Haken an der Rückwand
  F.box(x0 + 0.2, yb + 0.012, z1 - 0.56, 0.28, 1.72, 0.74, '#6d747b');
  F.box(x0 + 0.345, yb + 0.1, z1 - 0.56, 0.012, 1.55, 0.02, DUNKEL);
  for (let k = 0; k < 6; k++) setz(farbe(quader(0.012, 0.03, 0.03, '#ffffff', 0, 0, 0), ...(k === 4 ? [1.4, 0.9, 0.2] : [0.25, 1.4, 0.4])), x0 + 0.346, yb + 1.5, z1 - 0.83 + k * 0.05);
  F.box(x0 + 0.07, yb + 1.2, z - 0.28, 0.015, 0.5, 0.36, '#f1efe8');
  F.box(x0 + 0.08, yb + 1.48, z - 0.28, 0.012, 0.2, 0.32, '#5f8fb5');
  for (let k = 0; k < 4; k++) F.box(x0 + 0.079, yb + 1.25 + k * 0.05, z - 0.28, 0.01, 0.012, 0.28, '#8f959a');
  setz(stuhl(), sitz[0], yb, sitz[1], blick);
  F.col(x, z, w / 2 + 0.03, d / 2 + 0.03, y - 1, oben + 0.2);
}

/**
 * Kasse in der Stirnwand des Bahnsteigs (Vorderkante back, Boden B, Oberkante E): Tresen mit zwei Plätzen,
 * dahinter ein echter Raum; links Preistafel, rechts Pistentafel.
 */
export function kasse(F, { back, B, E, leuchte, atlas, tafel }) {
  const X = 3.22; // bis an die Rolltreppen
  const f = 1.86; // halbe Fensterbreite
  const u = B + 1.06;
  const o = B + 2.34;
  const zw = back - 0.06;
  const wand = (xa, xb, ya, yb, hex = PLATTE) => F.box((xa + xb) / 2, ya, zw, xb - xa, yb - ya, 0.12, hex);
  wand(-X, -f, B, E - 0.01);
  wand(f, X, B, E - 0.01);
  wand(-f, f, B, u);
  wand(-f, f, o, E - 0.01);
  F.box(0, B, back - 0.135, 2 * X, 0.12, 0.03, DUNKEL); // Sockelleiste
  // Holzlamellen links und rechts vom Fenster
  const ho = B + 2.5;
  for (const s of [-1, 1]) {
    F.box(s * (f + X) / 2, B + 0.12, back - 0.125, X - f - 0.06, ho - B - 0.12, 0.012, '#5d452c');
    for (let k = 0; k < 11; k++) F.box(s * (f + 0.1 + k * 0.118), B + 0.14, back - 0.15, 0.072, ho - B - 0.17, 0.045, HOLZ);
  }
  // Blende mit Schild, darunter Lichtband
  F.box(0, B + 2.6, back - 0.21, 2 * X - 0.04, 0.84, 0.18, RAHMEN);
  F.box(0, B + 3.44, back - 0.215, 2 * X - 0.04, 0.045, 0.2, ROT);
  leuchte(F, 0, B + 2.565, back - 0.22, 2 * X - 0.5, 0.035, 0.07);
  F.sign(atlas.slots.tickets, 0, B + 3.02, back - 0.306, Math.PI, 2.7, 0.675);
  for (const s of [-1, 1]) for (const k of [0, 1, 2]) F.box(s * (1.62 + k * 0.46), B + 2.78, back - 0.302, 0.3, 0.48, 0.012, '#4d5359');
  for (const x of [-2.15, -1.08, 0, 1.08, 2.15]) F.box(x, B + 3.5, back - 0.123, 0.02, E - B - 3.52, 0.012, FUGE);
  // Tresen
  const zt = back - 0.44;
  F.box(0, B + 0.1, zt, 4.1, 0.88, 0.62, GRAU);
  F.box(0, B, zt + 0.03, 4.0, 0.1, 0.56, '#33373b');
  for (const x of [-1.37, 0, 1.37]) F.box(x, B + 0.12, zt - 0.312, 0.018, 0.84, 0.012, DUNKEL);
  F.box(0, B + 0.8, zt - 0.315, 4.1, 0.045, 0.02, ROT);
  F.box(0, B + 0.98, zt + 0.02, 4.4, 0.065, 0.86, '#dcdedd');
  leuchte(F, 0, B + 0.955, zt - 0.35, 3.9, 0.02, 0.03);
  F.col(0, zt, 2.2, 0.42, B - 1, B + 1.045, FURN);
  F.col(0, back + 0.05, X, 0.17, B - 1, E); // Wand mit Scheibe
  // Scheiben: zwei Schalter, dazwischen und außen Rahmen; unten Platz zum Durchreichen
  for (const s of [-1, 1]) {
    F.glas(quads([[[s > 0 ? f : -0.03, u + 0.16, zw], [s > 0 ? 0.03 : -f, u + 0.16, zw], [s > 0 ? 0.03 : -f, o, zw], [s > 0 ? f : -0.03, o, zw]]], '#ffffff'));
    F.box(s * f, u, zw, 0.08, o - u, 0.16, RAHMEN);
    F.box(s * f / 2, u + 0.13, zw, f, 0.035, 0.05, RAHMEN);
    // Sprechstelle, Zahlschale, Kartengerät
    const x = s * KASSE.x;
    const xs = s * 1.6; // seitlich, damit das Gesicht frei bleibt
    F.geo(paint(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 18).rotateX(Math.PI / 2).translate(xs, B + 1.46, zw), '#3a3f45'));
    for (const q of [-0.035, 0, 0.035]) F.box(xs, B + 1.455 + q, zw - 0.017, 0.1, 0.008, 0.006, '#a9afb3');
    F.box(x, B + 1.045, back - 0.32, 0.42, 0.008, 0.26, '#5d6266');
    F.box(x, B + 1.045, back - 0.32, 0.34, 0.016, 0.19, '#2f3337');
    F.geo(mergeGeometries([quader(0.09, 0.03, 0.17, '#23272b', 0, 0, 0), farbe(quader(0.066, 0.004, 0.05, '#ffffff', 0, 0.017, 0.04), 0.3, 1.0, 1.2), quader(0.066, 0.005, 0.07, '#7d848a', 0, 0.016, -0.035)]).rotateX(-0.35).rotateY(s * 0.25).translate(x + s * 0.42, B + 1.1, back - 0.42));
  }
  F.box(0, u, zw, 0.09, o - u, 0.16, RAHMEN);
  F.box(0, o - 0.03, zw, 2 * f, 0.06, 0.15, RAHMEN);
  F.box(0, u - 0.015, zw + 0.02, 2 * f, 0.03, 0.2, RAHMEN);
  // Aufsteller mit Pistenplänen auf dem Tresen
  for (let k = 0; k < 4; k++) F.geo(quader(0.1, 0.2, 0.012, ['#c9414a', '#3f7fae', '#e3b23a', '#4f9a63'][k], 0, 0, 0).rotateX(0.25).translate(-0.18 + k * 0.12, B + 1.15, back - 0.5));
  F.box(0, B + 1.045, back - 0.47, 0.52, 0.05, 0.12, '#3a3f45');
  // Tafeln neben den Schaltern
  for (const s of [-1, 1]) {
    F.box(s * 2.54, B + 1.0, back - 0.2, 1.2, 1.36, 0.06, RAHMEN);
    leuchte(F, s * 2.54, B + 2.37, back - 0.25, 1.1, 0.03, 0.05);
  }
  [1, 2, 3, 4].forEach((n, k) => F.sign(atlas.slots['preis' + n], 2.54, B + 2.16 - k * 0.31, back - 0.236, Math.PI, 1.1, 0.275));
  tafel(-2.54, B + 2.16, back - 0.236, Math.PI, 1.1);

  // ---------- Raum dahinter ----------
  const zr = back + 1.88;
  const yf = B + KASSE.boden;
  const Xr = 2.12;
  F.box(0, B, (back + zr) / 2, 2 * Xr, KASSE.boden, zr - back, '#6b5f52');
  F.box(0, yf, zr, 2 * Xr, o + 0.05 - yf, 0.08, '#d8d2c6');
  for (const s of [-1, 1]) F.box(s * Xr, yf, (back + zr) / 2, 0.08, o + 0.05 - yf, zr - back, '#d8d2c6');
  F.box(0, o + 0.03, (back + zr) / 2, 2 * Xr, 0.03, zr - back, '#e9e8e4');
  for (const s of [-1, 1]) leuchte(F, s * 0.98, o, back + 0.75, 1.1, 0.03, 0.14);
  // Rückwand: Tür, Regal mit Prospekten, Tresor, Bild
  F.box(-1.55, yf, zr - 0.06, 0.8, 1.98, 0.05, HELLGRAU);
  F.box(-1.25, yf + 0.95, zr - 0.1, 0.12, 0.03, 0.05, STAHL, true);
  for (let r = 0; r < 4; r++) {
    F.box(0.05, yf + 0.55 + r * 0.38, zr - 0.18, 1.5, 0.03, 0.26, HOLZ);
    for (let k = 0; k < 9; k++) if ((r * 5 + k * 3) % 7) F.box(-0.6 + k * 0.16, yf + 0.58 + r * 0.38, zr - 0.16, 0.115, 0.22 + ((k + r) % 3) * 0.03, 0.1, ['#c9414a', '#3f7fae', '#e3b23a', '#e8e4da', '#4f9a63', '#7a5b94'][(k * 2 + r * 3) % 6]);
  }
  for (const x of [-0.7, 0.8]) F.box(x, yf, zr - 0.18, 0.03, 1.95, 0.27, HOLZ);
  F.box(1.5, yf, zr - 0.3, 0.62, 0.8, 0.46, '#4b5158');
  F.geo(paint(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 16).rotateX(Math.PI / 2).translate(1.42, yf + 0.45, zr - 0.545), STAHL), true);
  F.box(1.5, yf + 0.8, zr - 0.3, 0.3, 0.24, 0.26, '#e8e4da'); // Drucker
  F.box(1.5, yf + 1.3, zr - 0.055, 0.66, 0.46, 0.03, RAHMEN);
  F.geo(quads([[[1.79, yf + 1.33, zr - 0.075], [1.21, yf + 1.33, zr - 0.075], [1.21, yf + 1.73, zr - 0.075], [1.79, yf + 1.73, zr - 0.075]]], '#8fb8d6'));
  F.geo(quads([[[1.79, yf + 1.33, zr - 0.08], [1.21, yf + 1.33, zr - 0.08], [1.36, yf + 1.52, zr - 0.08], [1.55, yf + 1.66, zr - 0.08]]], '#f1f4f6'));
  // Arbeitsplätze
  F.box(0, yf + 0.72, back + 0.33, 2 * f, 0.035, 0.6, '#c9a679');
  F.box(0, yf, back + 0.33, 0.5, 0.72, 0.5, HELLGRAU);
  for (const s of [-1, 1]) {
    F.geo(monitor(1, 0.4, 0.26).rotateY(-s * 0.55).translate(s * 0.5, yf + 0.755, back + 0.3));
    F.box(s * 0.92, yf + 0.755, back + 0.47, 0.38, 0.02, 0.13, '#2b2e32');
    F.geo(stuhl().rotateY(Math.PI).translate(s * KASSE.x, yf, back + KASSE.tief));
    F.box(s * 1.5, yf + 0.755, back + 0.3, 0.24, 0.13, 0.2, '#3a3f45'); // Ticketdrucker
    F.box(s * 1.5, yf + 0.86, back + 0.22, 0.12, 0.09, 0.01, '#f1efe8');
  }
  F.geo(becher('#c9414a').translate(1.24, yf + 0.755, back + 0.42));
  F.geo(becher('#e8e4da').translate(-1.26, yf + 0.755, back + 0.38));
}
