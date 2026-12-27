import * as THREE from 'three';
import { paintGeo } from '../breakables.js';

// Boote für Hafen und Steg: Fischkutter in zwei Farben, offenes Motorboot, kleine Segeljolle.
// Bug = +x, Ursprung = Wasserlinie Mitte. Alle Teile mit Eckfarben, ein gemeinsames Material.

const box = (w, h, d, hex, x = 0, y = 0, z = 0) => paintGeo(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
const cyl = (r0, r1, h, n, hex, x = 0, y = 0, z = 0) => paintGeo(new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z), hex);
const kugel = (r, hex, x, y, z, n = 8) => paintGeo(new THREE.SphereGeometry(r, n, Math.max(4, n - 2)).translate(x, y, z), hex);
/** Rohr oder Seil zwischen zwei Punkten */
function stab(a, b, r, hex, n = 6, r1 = r) {
  const A = new THREE.Vector3(...a); const B = new THREE.Vector3(...b); const d = B.clone().sub(A); const l = d.length();
  return paintGeo(new THREE.CylinderGeometry(r1, r, l, n, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), hex);
}
const reifen = (R, r, hex, x, y, z, achse = 'z') => { const g = new THREE.TorusGeometry(R, r, 6, 14); if (achse === 'x') g.rotateY(Math.PI / 2); if (achse === 'y') g.rotateX(Math.PI / 2); return paintGeo(g.translate(x, y, z), hex); };

/** Fläche aus einem Punktgitter (Zeilen × Spalten), weich schattiert */
function netz(Z, hex, um = false) {
  const p = []; const I = []; const m = Z[0].length;
  for (const z of Z) for (const q of z) p.push(...q);
  for (let i = 0; i + 1 < Z.length; i++) for (let j = 0; j + 1 < m; j++) { const a = i * m + j; const b = a + 1; const c = a + m; const d = c + 1; if (um) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(I); g.computeVertexNormals();
  return paintGeo(g, hex);
}

/**
 * Rundspant-Rumpf: l Länge, b Breite, h Bordhöhe mittschiffs, bug = zusätzliche Höhe vorn, t Tiefgang,
 * heck = Breite des Spiegels (Anteil), deck = Höhe des Decks. Farben: unten, rumpf, streif, innen, boden, rand
 */
function rumpf({ l, b, h, bug, t, heck, deck }, F) {
  const N = 16; const out = [];
  const u = (i) => -0.5 + i / N;
  const halb = (s) => (b / 2) * (s < 0 ? heck + (1 - heck) * Math.cos((s / 0.5) * Math.PI / 2) ** 0.7 : (1 - (s / 0.5) ** 2.6));
  const oben = (s) => h + bug * Math.max(0, (s + 0.1) / 0.6) ** 2 + 0.12 * Math.max(0, -s * 2) ** 2;
  const vor = (y, s) => (s > 0 ? ((y / (h + bug)) * 0.09 * l) * (s / 0.5) ** 2 : 0); // Bug fällt nach vorn aus
  const P = (i, k, side) => { // k: 0 Kiel, 1 Wasserlinie, 2 Streifen, 3 Oberkante
    const s = u(i); const H = halb(s); const top = oben(s); const y = [-t, 0.12, top - 0.16, top][k]; const w = [0.12, 0.86, 0.985, 1][k];
    return [s * l + vor(y, s) + (k === 0 && s > 0 ? -0.06 * l * (s / 0.5) ** 2 : 0), y, side * Math.max(0.01, H * w)];
  };
  const reihe = (k, side, inn = 0) => Array.from({ length: N + 1 }, (_, i) => { const p = P(i, k, side); return inn ? [p[0], p[1], side * Math.max(0, Math.abs(p[2]) - inn)] : p; });
  for (const side of [1, -1]) {
    const um = side > 0;
    out.push(netz([reihe(0, side), reihe(1, side)], F.unten, um), netz([reihe(1, side), reihe(2, side)], F.rumpf, um), netz([reihe(2, side), reihe(3, side)], F.streif, um));
    // Handlauf und Innenseite
    const a = reihe(3, side); const c = reihe(3, side, 0.1); out.push(netz([a, c], F.rand, um));
    const d = c.map((p) => [p[0], deck, p[2]]); out.push(netz([c, d], F.innen, um));
    out.push(netz([d, d.map((p) => [p[0], deck, 0])], F.boden, um));
  }
  // Spiegel
  const sp = (k) => [P(0, k, -1), P(0, k, 1)];
  out.push(netz([sp(0), sp(1)], F.unten, true), netz([sp(1), sp(2)], F.rumpf, true), netz([sp(2), sp(3)], F.streif, true));
  const q = P(0, 3, 1); out.push(box(0.1, q[1] - deck, q[2] * 2, F.innen, q[0] + 0.05, (q[1] + deck) / 2), box(0.16, 0.05, q[2] * 2, F.rand, q[0] + 0.04, q[1]));
  return { teile: out, halb: (x) => halb(x / l), oben: (x) => oben(x / l) };
}

/** Fischkutter, gut 11 m: Steuerhaus, Mast mit Ladebaum, Netztrommel und Galgen, Kisten, Bojen */
function kutter(F) {
  const D = 0.62; const R = rumpf({ l: 11.4, b: 3.9, h: 1.15, bug: 0.95, t: 0.7, heck: 0.8, deck: D }, { unten: '#7d2f27', rumpf: F.rumpf, streif: '#f1eee4', innen: F.innen, boden: '#a58a66', rand: F.rand });
  const g = [...R.teile]; const W = '#f3f1ea'; const GLAS = '#24333c'; const EIS = '#4a4f52'; const HX = -0.7;
  // Steuerhaus: Wände, Fensterband, Dach, Tür, Scheinwerfer
  g.push(box(2.3, 1.15, 2.0, W, HX, D + 0.57), box(2.24, 0.62, 1.94, GLAS, HX, D + 1.44), box(2.36, 0.12, 2.06, W, HX, D + 1.8), box(2.75, 0.09, 2.4, F.dach, HX + 0.1, D + 1.9), box(0.05, 0.16, 2.4, W, HX + 1.47, D + 1.87));
  for (const x of [-1.12, -0.42, 0.3, 1.12]) for (const s of [-1, 1]) g.push(box(0.08, 0.66, 0.05, W, HX + x, D + 1.44, s * 0.98));
  for (const z of [-0.34, 0.34]) g.push(box(0.05, 0.66, 0.07, W, HX + 1.13, D + 1.44, z));
  g.push(box(0.04, 1.62, 0.66, F.dach, HX - 1.17, D + 0.86, 0.3), box(0.03, 0.4, 0.4, GLAS, HX - 1.19, D + 1.32, 0.3), kugel(0.13, '#e8e4d4', HX + 1.1, D + 2.1, 0.5, 8), cyl(0.05, 0.05, 0.12, 6, EIS, HX + 1.1, D + 1.97, 0.5));
  g.push(box(0.62, 0.05, 0.09, W, HX - 0.1, D + 2.55), cyl(0.05, 0.07, 0.6, 6, W, HX - 0.1, D + 2.24), stab([HX - 0.7, D + 1.9, -0.8], [HX - 0.8, D + 4.3, -0.85], 0.02, W, 4, 0.006), stab([HX - 0.7, D + 1.9, 0.8], [HX - 0.8, D + 3.7, 0.85], 0.02, W, 4, 0.006));
  g.push(cyl(0.09, 0.09, 1.0, 8, EIS, HX - 0.95, D + 2.3, -0.6), reifen(0.26, 0.06, '#e2601f', HX - 0.2, D + 0.72, 1.05), box(0.05, 0.16, 0.1, '#27a35a', HX + 0.9, D + 1.72, 1.12), box(0.05, 0.16, 0.1, '#c23a26', HX + 0.9, D + 1.72, -1.12));
  // Mast vorn mit Ladebaum und Leinen
  const m = 1.35; g.push(stab([m, D, 0], [m, 6.4, 0], 0.09, '#caa66e', 8, 0.06), stab([m + 0.05, 1.7, 0], [4.35, 4.0, 0.5], 0.06, '#caa66e', 6, 0.045), box(0.5, 0.06, 0.9, '#caa66e', m, 4.9), kugel(0.09, '#fff2c8', m, 6.46, 0, 6));
  for (const q of [[5.55, 2.0, 0], [m - 0.5, 1.2, 1.85], [m - 0.5, 1.2, -1.85], [-5.3, 1.25, 0]]) g.push(stab([m, 6.2, 0], q, 0.014, '#33383a', 3));
  g.push(stab([4.35, 4.0, 0.5], [m, 5.9, 0], 0.012, '#33383a', 3), stab([4.35, 3.95, 0.5], [4.3, 2.5, 0.5], 0.012, '#33383a', 3), box(0.12, 0.2, 0.08, '#e3ab1c', 4.3, 2.42, 0.5));
  // Luke, Winde, Ankerspill vorn
  g.push(box(1.3, 0.28, 1.2, W, 2.5, D + 0.14), box(1.2, 0.06, 1.1, F.dach, 2.5, D + 0.31), paintGeo(new THREE.CylinderGeometry(0.17, 0.17, 0.8, 8).rotateX(Math.PI / 2).translate(3.85, D + 0.42, 0), '#8f7a55'));
  for (const s of [-1, 1]) g.push(box(0.4, 0.62, 0.07, '#3f6f54', 3.85, D + 0.31, s * 0.45));
  // Netztrommel und Galgen am Heck
  g.push(paintGeo(new THREE.CylinderGeometry(0.46, 0.46, 1.7, 12).rotateX(Math.PI / 2).translate(-3.55, D + 0.72, 0), F.netz)); for (const s of [-1, 1]) g.push(paintGeo(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 14).rotateX(Math.PI / 2).translate(-3.55, D + 0.72, s * 0.9), '#8a9296'), box(0.16, 0.8, 0.1, EIS, -3.55, D + 0.36, s * 1.0), stab([-4.7, D, s * 1.25], [-4.9, 3.5, s * 1.0], 0.07, '#d9a51e', 6));
  g.push(stab([-4.9, 3.45, -1.1], [-4.9, 3.45, 1.1], 0.07, '#d9a51e', 6), cyl(0.12, 0.12, 0.1, 8, EIS, -4.9, 3.28, 0.5), stab([-4.9, 3.25, 0.5], [-3.7, D + 1.12, 0.3], 0.013, '#33383a', 3), stab([-4.9, 3.25, -0.5], [-3.7, D + 1.12, -0.3], 0.013, '#33383a', 3));
  for (let i = 0; i < 7; i++) g.push(kugel(0.085, i % 2 ? '#e2601f' : '#e8c23a', -3.55 + Math.cos(i * 0.9) * 0.44, D + 0.74 + Math.abs(Math.sin(i * 0.9)) * 0.44, -0.66 + i * 0.22, 6));
  // Fischkisten, Tauwerk, Bojen, Reifen an der Bordwand
  [['#2f6aa0', 0.75, -1.35, 0], ['#2f6aa0', 0.75, -1.35, 0.25], ['#c8562a', 0.05, -1.42, 0], ['#e4dfd2', -2.35, -1.25, 0], ['#2f6aa0', -2.35, -1.25, 0.25], ['#c8562a', -2.35, -1.25, 0.5]].forEach(([c, x, z, y]) => g.push(box(0.7, 0.23, 0.44, c, x, D + 0.12 + y, z), box(0.6, 0.03, 0.34, '#c9d6db', x, D + 0.235 + y, z)));
  for (let i = 0; i < 3; i++) g.push(reifen(0.24 - i * 0.03, 0.045, '#c9b07a', -2.4, D + 0.05 + i * 0.07, 1.25, 'y'));
  g.push(kugel(0.24, '#e2601f', 0.7, D + 0.24, 1.45), kugel(0.24, '#e2601f', 1.15, D + 0.24, 1.35), kugel(0.2, '#e8c23a', 0.95, D + 0.55, 1.42));
  for (const x of [-3.2, -0.6, 2.0]) for (const s of [-1, 1]) g.push(reifen(0.26, 0.09, '#1d1f20', x, 0.62, s * (R.halb(x) * 0.99 + 0.08)));
  // Anker am Bug
  for (const s of [-1, 1]) g.push(stab([5.0, 1.55, s * 0.62], [4.75, 1.0, s * 0.72], 0.04, EIS, 5));
  return g;
}

/** offenes Motorboot, gut 5 m */
function motor() {
  const D = 0.24; const R = rumpf({ l: 5.4, b: 2.05, h: 0.62, bug: 0.32, t: 0.3, heck: 0.9, deck: D }, { unten: '#e9e6dc', rumpf: '#f4f2ec', streif: '#1f5c8c', innen: '#e9e6dc', boden: '#b98a58', rand: '#dfe3e4' });
  const g = [...R.teile];
  g.push(box(0.5, 0.62, 1.1, '#f4f2ec', 0.35, D + 0.31), box(0.1, 0.4, 1.12, '#24333c', 0.58, D + 0.8, 0).rotateZ(0), box(1.1, 0.26, 1.5, '#8a5f3c', -1.75, D + 0.24), box(0.12, 0.4, 1.5, '#8a5f3c', -2.2, D + 0.5), box(0.45, 0.34, 0.45, '#f4f2ec', -0.4, D + 0.3, 0.36), box(0.45, 0.34, 0.45, '#f4f2ec', -0.4, D + 0.3, -0.36));
  g.push(reifen(0.17, 0.02, '#22282a', 0.05, D + 0.72, 0.3, 'x'), box(0.34, 0.5, 0.3, '#2a2f33', -2.95, 0.9), box(0.14, 0.95, 0.12, '#3a4145', -2.92, 0.25), kugel(0.13, '#e2601f', 2.0, D + 0.35, 0.3, 6));
  for (const x of [-1.4, 0.8]) for (const s of [-1, 1]) g.push(paintGeo(new THREE.CapsuleGeometry(0.1, 0.32, 2, 6).translate(x, 0.38, s * (R.halb(x) + 0.09)), '#f4f2ec'));
  return g;
}

/** Segeljolle mit aufgetuchtem Segel, gut 6 m */
function jolle() {
  const D = 0.3; const R = rumpf({ l: 6.2, b: 2.1, h: 0.66, bug: 0.28, t: 0.35, heck: 0.7, deck: D }, { unten: '#7d2f27', rumpf: '#2b5a4a', streif: '#f1eee4', innen: '#b98a58', boden: '#a87c4c', rand: '#8a5f3c' });
  const g = [...R.teile];
  g.push(box(1.7, 0.34, 1.35, '#f3f1ea', 0.95, D + 0.3), box(1.5, 0.14, 1.38, '#24333c', 0.95, D + 0.34), box(1.8, 0.07, 1.45, '#8a5f3c', 0.95, D + 0.5));
  g.push(stab([0.9, D + 0.5, 0], [0.9, 7.6, 0], 0.055, '#caa66e', 8, 0.035), stab([0.85, 1.35, 0], [-2.35, 1.5, 0], 0.045, '#caa66e', 6), paintGeo(new THREE.CapsuleGeometry(0.13, 2.7, 3, 8).rotateZ(Math.PI / 2 - 0.05).translate(-0.75, 1.58, 0), '#f6f2e6'));
  for (const q of [[3.05, 0.95, 0], [0.6, 0.72, 0.98], [0.6, 0.72, -0.98], [-3.0, 0.75, 0]]) g.push(stab([0.9, 7.4, 0], q, 0.01, '#4a4f52', 3));
  for (let i = 0; i < 5; i++) g.push(cyl(0.145, 0.145, 0.04, 8, '#2f6aa0', 0.4 - i * 0.6, 1.555 - i * 0.03 + 0.02));
  for (const s of [-1, 1]) g.push(box(1.9, 0.07, 0.34, '#a87c4c', -1.4, D + 0.26, s * 0.62), paintGeo(new THREE.CapsuleGeometry(0.1, 0.34, 2, 6).translate(-0.6, 0.4, s * (R.halb(-0.6) + 0.09)), '#f4f2ec'));
  g.push(stab([-2.9, 0.75, 0], [-2.0, 0.95, 0], 0.03, '#8a5f3c', 5));
  return g;
}

export const HAFENBOOTE = {
  fischer: { bob: 0.06, bunt: false, geo: () => kutter({ rumpf: '#22618c', innen: '#dfe3dc', rand: '#c8502f', dach: '#c8502f', netz: '#3f7a5c' }) },
  kutter: { bob: 0.06, bunt: false, geo: () => kutter({ rumpf: '#8f2f28', innen: '#e3ddcc', rand: '#2f4f5a', dach: '#2f5f6f', netz: '#c8802f' }) },
  motor: { bob: 0.045, bunt: true, geo: motor },
  jolle: { bob: 0.05, bunt: false, geo: jolle },
};

