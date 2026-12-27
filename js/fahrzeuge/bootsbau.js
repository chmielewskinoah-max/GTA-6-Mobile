import * as THREE from 'three';
import { smooth } from '../carkit.js';
import { F, rund, schale } from './maschinen.js';
import { BOOTE } from './bootsform.js';
import { HALBRUND, amBord, dach, fender, fischkiste, haut, heckname, klampe, leiste, namensfeld, planken, poller, reifenfender, rettungsring, schanzkleid, stellen, tau, wand } from './bootsteile.js';

// Die Boote im Hafen: Kutter, Krabbenkutter, Kajütboot, Schlauchboot, Motorboot, Segeljolle, Ruderboot.
// Nullpunkt = Wasserlinie Mitte, z zum Bug, x nach links. Formen und feste Körper stehen in bootsform.js.

const W = F.weiss; const S = F.schwarz; const EISEN = '#4a5054'; const HOLZ = '#8a5f3c'; const TEAK = '#b98a58'; const MAST = '#c99f62'; const CREME = '#e6e0d0';
const NETZ = '#3f7a5c';

/** Rumpf mit Unterwasseranstrich, weißem Streifen, Bordwand in Rumpffarbe und Schandeck in Zierfarbe */
function rumpf(b, K, { N = 26, streif = 0.24, unten = '#6e2a22', wasserpass = W, scheuer = '#5b4632', bord = 'rumpf', oben = W, obenMaske = 'keine' } = {}) {
  const { f, D: deck, pforten = [], M } = K; const St = stellen(f, b.fein ? N : 11, pforten); const k = f.kiel; const kl = M.L < 7 ? 0.55 : 1;
  haut(b, f, St, [k, (s) => k(s) * 0.5, () => -0.06 * kl, () => 0.09 * kl, () => 0.17 * kl, () => Math.max(deck, 0.17 * kl + 0.05), (s) => f.oben(s) - streif, f.oben], [
    { farbe: unten, stoff: 'matt' }, { farbe: unten, stoff: 'matt' }, { farbe: unten, stoff: 'matt' }, { farbe: wasserpass, stoff: 'lack' },
    { farbe: W, maske: bord }, { farbe: W, maske: bord, bord: true }, { farbe: oben, maske: obenMaske, bord: true },
  ], pforten);
  // Vordersteven und Scheuerleiste
  const st = []; for (let i = 0; i <= 8; i++) { const y = k(1) + ((f.oben(1) + 0.02 - k(1)) * i) / 8; st.push([0, y, f.laengs(1, y) + 0.015]); }
  const w = M.L > 9 ? 0.05 : 0.03; b.add(schale(st.map((q) => ({ z: 0, P: [[-w, q[1], q[2] - 0.06], [w, q[1], q[2] - 0.06], [w * 0.7, q[1], q[2] + w], [-w * 0.7, q[1], q[2] + w]] })), { knick: 0.5 }), scheuer, 'matt');
  if (scheuer) amBord(f, St, pforten, (s) => f.oben(s) - streif, 0, (P, side) => leiste(b, P, side, HALBRUND(M.L > 9 ? 0.055 : 0.035), scheuer, 'matt'));
  return St;
}

// ---------------------------------------------------------------- Steuerhaus

function steuerhaus(b, K, { neig = 0, dachMaske = 'zier', bullauge = true } = {}) {
  const { haus: H, D: y } = K; const { b: x, z0, z1, h, tuer } = H; const t = y + h; const fein = b.fein; const fu = 1.12; const fo = 1.9; const l = z1 - z0;
  const wo = { rahmen: S };
  // Wände: vorn drei Scheiben, Seiten je zwei und ein Bullauge, hinten Tür und Fenster
  wand(b, [-x, z1], [x, z1], y, t, { ...wo, neig, loch: [[0.1, x * 0.7 - 0.02, fu, fo], [x * 0.7 + 0.06, x * 1.3 - 0.06, fu, fo], [x * 1.3 + 0.02, 2 * x - 0.1, fu, fo]] });
  const seite = [[0.16, l * 0.5 - 0.06, fu, fo], [l * 0.5 + 0.06, l - 0.16, fu, fo]];
  wand(b, [x, z1], [x, z0], y, t, { ...wo, loch: seite }); wand(b, [-x, z0], [-x, z1], y, t, { ...wo, loch: seite });
  const li = tuer[0] > -0.5; // Tür links (backbord)
  wand(b, [x, z0], [-x, z0], y, t, { ...wo, loch: [[x - tuer[1], x - tuer[0], 0.05, 1.98, 'tuer']] });
  if (neig) b.beide((s) => { const p = [s * x, y, z1, s * x, t, z1 + neig, s * x, t, z1]; b.add(smooth([...p, ...[...p.slice(0, 3), ...p.slice(6), ...p.slice(3, 6)]], 0.1), W, 'lack'); });
  // Sockel in Zierfarbe, Ecken, Regenleiste
  b.farbig('zier', () => { b.beide((s) => b.kiste(0.012, 0.2, l, s * (x + 0.007), y + 0.1, (z0 + z1) / 2, W, 'lack')); b.kiste(2 * x + 0.02, 0.2, 0.012, 0, y + 0.1, z1 + 0.007 + neig * 0.05, W, 'lack'); });
  dach(b, x + 0.13, z0 - 0.42, z1 + 0.2 + neig, t, { maske: dachMaske, h: 0.09, bogen: 0.08 });
  if (fein) { b.beide((s) => b.rohr([[s * (x - 0.02), t + 0.12, z0 - 0.1], [s * (x - 0.02), t + 0.24, z0 + 0.02], [s * (x - 0.02), t + 0.24, z1 - 0.1], [s * (x - 0.02), t + 0.12, z1]], 0.016, F.chrom, 'chrom', 7)); }
  // Türblatt, offen an der Wand festgehakt
  const tx = li ? tuer[0] - 0.44 : tuer[1] + 0.44; const tz = z0 - 0.075;
  b.farbig('zier', () => b.weich(0.82, 1.9, 0.045, 0.02, tx, y + 1.01, tz, W, 'lack'));
  if (bullauge) { b.rolle(0.17, 0.056, 'z', tx, y + 1.46, tz, F.chrom, 'chrom', 20); b.farbig('fenster', () => b.rolle(0.135, 0.062, 'z', tx, y + 1.46, tz, '#25333b', 'plastik', 20)); }
  if (fein) { b.kiste(0.1, 0.03, 0.05, tx + (li ? -0.32 : 0.32), y + 0.98, tz - 0.04, F.chrom, 'chrom'); for (const q of [0.35, 1.7]) b.rolle(0.018, 0.12, 'y', li ? tuer[0] - 0.02 : tuer[1] + 0.02, y + q, tz + 0.02, F.chrom, 'chrom', 8); b.kiste(tuer[1] - tuer[0], 0.02, 0.16, (tuer[0] + tuer[1]) / 2, y + 0.05, z0 + 0.02, F.chrom, 'alu'); }
  // Positionslichter auf Brettern: rot backbord, grün steuerbord
  b.kiste(0.03, 0.2, 0.42, x + 0.09, t - 0.06, z1 - 0.32, S, 'matt').kiste(0.03, 0.2, 0.42, -x - 0.09, t - 0.06, z1 - 0.32, S, 'matt');
  b.rolle(0.05, 0.1, 'y', x + 0.14, t - 0.07, z1 - 0.26, '#e0202a', 'licht', 12).rolle(0.05, 0.1, 'y', -x - 0.14, t - 0.07, z1 - 0.26, '#18b060', 'licht', 12);
  if (!fein) return;
  innen(b, K);
  // Scheibenwischer, Lüfter, Schriftbrett, Griffstangen neben der Tür
  for (const s of [-0.72, 0, 0.72]) { b.stab([s * x + 0.05, y + fu - 0.04, z1 + 0.03 + neig * 0.52], [s * x - 0.1, y + fu + 0.5, z1 + 0.04 + neig * 0.75], 0.008, S, 'plastik'); }
  b.beide((s) => b.rohr([[s * (x + 0.02), y + 1.04, z0 + 0.12], [s * (x + 0.07), y + 1.04, z0 + 0.16], [s * (x + 0.07), y + 1.04, z1 - 0.16], [s * (x + 0.02), y + 1.04, z1 - 0.12]], 0.014, F.chrom, 'chrom', 6));
}

/** Führerstand: Pult mit Instrumenten, Steuerrad, Sitz, Bank mit Tisch, Lampe, Funk */
function innen(b, K) {
  const { haus: H, D: y } = K; const { b: x, z0, z1, h, tuer } = H; const t = y + h; const ix = x - 0.07; const li = tuer[0] > -0.5; const s = li ? -1 : 1; // Steuerstand gegenüber der Tür
  // Boden, Decke, Wandverkleidung unten aus Holz
  b.kiste(2 * ix, 0.03, z1 - z0 - 0.12, 0, y + 0.02, (z0 + z1) / 2, '#7d5a3c', 'innen'); for (let i = 1; i < 9; i++) b.kiste(0.008, 0.004, z1 - z0 - 0.14, -ix + (i * 2 * ix) / 9, y + 0.036, (z0 + z1) / 2, '#4e3826', 'innen');
  b.kiste(2 * ix, 0.02, z1 - z0 - 0.12, 0, t - 0.012, (z0 + z1) / 2, '#efe9da', 'innen');
  b.beide((q) => { b.kiste(0.015, 1.02, z1 - z0 - 0.14, q * (ix - 0.004), y + 0.54, (z0 + z1) / 2, '#9a6f47', 'innen'); for (let i = 0; i < 9; i++) b.kiste(0.004, 1.0, 0.012, q * (ix - 0.013), y + 0.54, z0 + 0.25 + i * ((z1 - z0 - 0.4) / 8), '#6f4d30', 'innen'); b.kiste(0.035, 0.03, z1 - z0 - 0.14, q * (ix - 0.012), y + 1.06, (z0 + z1) / 2, '#6f4d30', 'innen'); });
  // Pult über die ganze Breite, schräge Tafel
  const pz = z1 - 0.07;
  b.add(schale([-ix, ix].map((u) => ({ z: 0, P: [[u, y + 0.04, pz], [u, y + 0.04, pz - 0.34], [u, y + 0.82, pz - 0.36], [u, y + 0.86, pz - 0.42], [u, y + 0.98, pz - 0.36], [u, y + 1.06, pz - 0.06], [u, y + 1.06, pz]] })), { knick: 0.3 }), '#8a6140', 'innen');
  const cx = s * 0.36; // Mitte des Steuerstands
  const tafel = (u, w, d, farbe, stoff, k = 0.5) => b.add(new THREE.BoxGeometry(w, 0.012, d), farbe, stoff, cx + u, y + 1.026 + (k - 0.5) * 0.075, pz - 0.21 + (k - 0.5) * 0.3, -0.26);
  tafel(0, 0.94, 0.27, '#22282b', 'innen');
  const uhr = (u, r, w) => { const Y = y + 1.032; const Z = pz - 0.215; b.add(new THREE.CylinderGeometry(r, r, 0.022, 20), F.chrom, 'chrom', cx + u, Y, Z, -0.26); b.add(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.027, 20), '#f2efe4', 'sanft', cx + u, Y, Z, -0.26); b.add(new THREE.BoxGeometry(0.006, 0.031, r * 0.75).translate(0, 0, r * 0.3).rotateY(w), '#c22a1c', 'innen', cx + u, Y, Z, -0.26); };
  uhr(-0.36, 0.055, 0.7); uhr(-0.23, 0.055, -0.9); uhr(0.23, 0.055, 2.4); uhr(0.36, 0.055, 1.5); uhr(-0.1, 0.035, 0.2); uhr(0.1, 0.035, -1.8);
  for (let i = 0; i < 6; i++) b.kiste(0.014, 0.03, 0.014, cx - 0.12 + i * 0.048, y + 1.008, pz - 0.31, i % 3 ? F.hell : F.rot, 'innen');
  // Kompass, Radar- und Kartenbildschirm auf dem Pult, Funkgerät an der Decke
  b.dreh([[0.075, 0], [0.085, 0.03], [0.07, 0.06], [0.001, 0.12]], 'y', cx, y + 1.06, pz - 0.08, S, 'plastik', 18);
  const schirm = (u, w, hh, c) => { b.weich(w, hh, 0.05, 0.012, u, y + 1.1 + hh / 2, pz - 0.14, S, 'plastik', 0.12, 0, 0); b.kiste(w - 0.03, hh - 0.03, 0.006, u, y + 1.1 + hh / 2, pz - 0.168, c, 'sanft', 0.12); };
  schirm(cx + s * 0.34, 0.32, 0.24, '#0e3b2a'); schirm(cx - s * 0.36, 0.3, 0.22, '#123d63');
  { const X = cx + s * 0.34; const Y = y + 1.22; const Z = pz - 0.173; for (const r of [0.03, 0.06, 0.09]) b.add(new THREE.TorusGeometry(r, 0.0025, 4, 20), '#45e08a', 'licht', X, Y, Z, 0.12); b.stab([X, Y, Z], [X + 0.06, Y + 0.06, Z + 0.008], 0.003, '#7dffb0', 'licht'); const U = cx - s * 0.36; for (const [u, v, w, g, c] of [[-0.06, 0.03, 0.12, 0.09, '#d9c48a'], [0.07, -0.03, 0.09, 0.07, '#d9c48a'], [0.0, -0.05, 0.05, 0.012, '#e0531c']]) b.kiste(w, g, 0.004, U + u, y + 1.21 + v, pz - 0.173, c, 'sanft', 0.12); }
  b.weich(0.26, 0.09, 0.2, 0.012, cx, t - 0.07, pz - 0.3, S, 'plastik').kiste(0.1, 0.035, 0.004, cx - 0.04, t - 0.07, pz - 0.402, '#e59a2c', 'sanft'); b.wendel([cx + 0.1, t - 0.09, pz - 0.41], [cx + 0.2, t - 0.36, pz - 0.38], 0.014, 14, 0.004, S, 0.03); b.weich(0.05, 0.08, 0.035, 0.012, cx + 0.2, t - 0.4, pz - 0.38, S, 'plastik');
  // Steuerrad aus Holz mit Griffen, steht senkrecht vor dem Pult
  const ry = y + 0.88; const rz = pz - 0.52; const R = 0.29;
  b.add(new THREE.TorusGeometry(R, 0.02, 8, 30), HOLZ, 'lack', cx, ry, rz); b.rolle(0.05, 0.1, 'z', cx, ry, rz + 0.03, '#b98f3c', 'chrom', 16); b.rolle(0.03, 0.2, 'z', cx, ry, rz + 0.14, F.chrom, 'chrom', 10);
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; const q = [Math.sin(a), Math.cos(a)]; b.stab([cx, ry, rz], [cx + q[0] * R, ry + q[1] * R, rz], 0.012, HOLZ, 'lack', 7); b.stab([cx + q[0] * R, ry + q[1] * R, rz], [cx + q[0] * (R + 0.1), ry + q[1] * (R + 0.1), rz], 0.016, '#6f4a2c', 'lack', 8); }
  // Fahrhebel
  b.weich(0.12, 0.1, 0.14, 0.02, cx - s * 0.5, y + 1.02, pz - 0.3, F.hell, 'alu'); b.beide((q) => { b.stab([cx - s * 0.5 + q * 0.03, y + 1.06, pz - 0.3], [cx - s * 0.5 + q * 0.03, y + 1.22, pz - 0.35 + q * 0.03], 0.008, F.chrom, 'chrom', 6); b.add(new THREE.SphereGeometry(0.022, 10, 8), q > 0 ? F.rot : S, 'plastik', cx - s * 0.5 + q * 0.03, y + 1.235, pz - 0.355 + q * 0.03); });
  // Stuhl des Schiffsführers
  const qz = z0 + (z1 - z0) * 0.42; b.dreh([[0.17, 0], [0.17, 0.03], [0.045, 0.05], [0.04, 0.5]], 'y', cx, y + 0.04, qz, F.chrom, 'chrom', 18); b.sitz(cx, y + 0.72, qz, '#3b2a22', { kopf: false, b: 0.46, gurt: '#3b2a22' });
  // Bank mit Polster und kleinem Tisch auf der Türseite, Karte, Becher, Lampe, Feuerlöscher, Ölzeug
  const bx = -s * (ix - 0.21); const b0 = z0 + (z1 - z0) * 0.36; const b1 = pz - 0.44; const bm = (b0 + b1) / 2;
  b.kiste(0.42, 0.4, b1 - b0, bx, y + 0.24, bm, '#8a6140', 'innen').weich(0.42, 0.09, b1 - b0 - 0.02, 0.03, bx, y + 0.48, bm, '#2d5574', 'innen'); b.weich(0.07, 0.34, b1 - b0 - 0.02, 0.03, -s * (ix - 0.05), y + 0.74, bm, '#2d5574', 'innen');
  b.kiste(0.5, 0.004, 0.24, -s * 0.52, y + 1.068, pz - 0.17, '#e9e4cf', 'innen', 0, 0.12); b.stab([-s * 0.44, y + 1.075, pz - 0.2], [-s * 0.6, y + 1.075, pz - 0.12], 0.006, '#c22a1c', 'plastik');
  b.dreh([[0.034, 0], [0.036, 0.09], [0.03, 0.09], [0.028, 0.02], [0.001, 0.02]], 'y', -s * 0.86, y + 1.064, pz - 0.15, '#c8502f', 'plastik', 14);
  b.dreh([[0.09, 0], [0.085, 0.03], [0.05, 0.05], [0.05, 0.06]], 'y', 0, t - 0.085, (z0 + z1) / 2, F.birne, 'licht', 18);
  b.dreh([[0.045, 0], [0.05, 0.02], [0.05, 0.3], [0.02, 0.36], [0.018, 0.4]], 'y', s * (ix - 0.09), y + 0.22, z0 + 0.22, '#c4201c', 'lack', 14);
  b.weich(0.12, 0.8, 0.34, 0.05, s * (ix - 0.08), y + 1.35, z0 + 0.42, '#e2b61c', 'gummi'); b.weich(0.1, 0.5, 0.3, 0.05, s * (ix - 0.07), y + 1.5, z0 + 0.72, '#33505f', 'stoff');
}

/** Dachaufbauten: Suchscheinwerfer, Radar, Horn, Antennen, Abgasrohr */
function dachzeug(b, x, y, z0, z1, rohr) {
  const fein = b.fein; const m = (z0 + z1) / 2;
  b.rolle(0.028, 0.16, 'y', -x * 0.5, y + 0.14, z1 - 0.15, F.grau, 'stahl', 8); b.dreh([[0.05, -0.14], [0.12, -0.06], [0.13, 0.08], [0.125, 0.09]], 'z', -x * 0.5, y + 0.3, z1 - 0.12, F.hell, 'alu', 18); b.rolle(0.115, 0.02, 'z', -x * 0.5, y + 0.3, z1 - 0.03, F.birne, 'licht', 18);
  b.dreh([[0.1, 0], [0.05, 0.05], [0.045, 0.5], [0.09, 0.52]], 'y', 0, y + 0.06, m, W, 'lack', 12); b.weich(1.15, 0.09, 0.13, 0.03, 0, y + 0.66, m, W, 'lack', 0, 0.5, 0); b.weich(0.2, 0.1, 0.2, 0.03, 0, y + 0.58, m, F.hell, 'plastik');
  for (const [u, v, h, k] of [[0.8, -0.6, 2.7, 0.05], [-0.8, -0.7, 2.1, -0.07], [-0.55, -0.9, 1.5, -0.02]]) { b.stab([x * u, y, m + v], [x * u * 1.05 + k, y + h, m + v - 0.12], 0.008, W, 'plastik', 5); if (fein) b.rolle(0.02, 0.16, 'y', x * u, y + 0.1, m + v, S, 'plastik', 8); }
  if (fein) { b.dreh([[0.02, -0.2], [0.025, 0.0], [0.07, 0.12]], 'z', x * 0.45, y + 0.19, z1 - 0.2, F.chrom, 'chrom', 14); b.dreh([[0.02, -0.16], [0.025, 0.0], [0.055, 0.09]], 'z', x * 0.3, y + 0.19, z1 - 0.2, F.chrom, 'chrom', 14); b.dreh([[0.1, 0], [0.11, 0.04], [0.09, 0.14], [0.001, 0.17]], 'y', x * 0.1, y + 0.06, z0 + 0.25, W, 'plastik', 16); }
  { const u = rohr; const v = z0 - 0.02; b.rohr([[u, y - 1.3, v - 0.12], [u, y + 0.3, v - 0.12], [u, y + 0.95, v - 0.12], [u, y + 1.15, v - 0.24]], 0.062, '#5a5552', 'stahl', 10); if (fein) for (let i = 0; i < 5; i++) b.dreh([[0.085, 0], [0.085, 0.1]], 'y', u, y - 1.0 + i * 0.16, v - 0.12, '#9a9690', 'stahl', 12); }
}

/** Ankerspill mit zwei Böcken und Kette zum Bug */
function ankerspill(b, y, z, vorn, hoch) {
  b.beide((s) => { b.add(schale([-0.05, 0.05].map((u) => ({ z: 0, P: [[s * 0.42 + u, y, z - 0.2], [s * 0.42 + u, y, z + 0.2], [s * 0.42 + u, y + 0.5, z + 0.07], [s * 0.42 + u, y + 0.5, z - 0.07]] }))), '#3f6f54', 'lack'); b.dreh([[0.001, -0.1], [0.1, -0.09], [0.075, -0.03], [0.075, 0.03], [0.1, 0.09], [0.001, 0.1]], 'x', s * 0.55, y + 0.4, z, EISEN, 'stahl', 16); });
  b.dreh([[0.001, -0.3], [0.16, -0.3], [0.16, -0.27], [0.1, -0.25], [0.1, 0.25], [0.16, 0.27], [0.16, 0.3], [0.001, 0.3]], 'x', 0, y + 0.4, z, '#5c6467', 'stahl', 18); b.rolle(0.03, 0.96, 'x', 0, y + 0.4, z, F.chrom, 'chrom', 10); b.rolle(0.17, 0.05, 'x', 0.33, y + 0.4, z, '#3f6f54', 'lack', 20);
  if (b.fein) { const n = 18; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; b.add(new THREE.TorusGeometry(0.035, 0.011, 5, 9).scale(0.75, 1, 1).rotateX(Math.PI / 2), EISEN, 'stahl', 0.02, y + 0.46 + (hoch - y - 0.4) * t - Math.sin(t * Math.PI) * 0.12, z + (vorn - z) * t, -0.1, i % 2 ? 0.3 : 1.4); } }
}
/** Anker in der Klüse */
const anker = (b, f, s, side) => { const p = f.punkt(s, f.oben(s) - 0.52, side, -0.05); const q = f.punkt(s + 0.012, f.oben(s) - 0.12, side, -0.02); b.stab(p, q, 0.028, EISEN, 'stahl', 8); b.beide((k) => b.stab([p[0], p[1], p[2]], [p[0] + side * 0.03, p[1] + 0.17, p[2] + k * 0.18], 0.026, EISEN, 'stahl', 6)); b.rolle(0.075, 0.05, 'x', q[0], q[1], q[2], '#22282a', 'stahl', 14); };

/** Luke mit Deckel und Leisten */
function luke(b, z0, z1, x, y, h) {
  b.weich(2 * x, h - 0.06, z1 - z0, 0.02, 0, y + (h - 0.06) / 2, (z0 + z1) / 2, CREME, 'lack'); b.farbig('zier', () => b.weich(2 * x + 0.08, 0.07, z1 - z0 + 0.08, 0.025, 0, y + h - 0.035, (z0 + z1) / 2, W, 'lack'));
  if (b.fein) { for (const u of [-0.5, 0, 0.5]) b.kiste(0.05, 0.02, z1 - z0 + 0.04, u * x * 1.2, y + h + 0.005, (z0 + z1) / 2, F.grau, 'stahl'); b.beide((s) => { b.kiste(0.03, 0.12, 0.1, s * (x + 0.03), y + h - 0.1, z0 + 0.25, F.grau, 'stahl').kiste(0.03, 0.12, 0.1, s * (x + 0.03), y + h - 0.1, z1 - 0.25, F.grau, 'stahl'); }); b.rohr([[-0.1, y + h, z1 - 0.15], [-0.1, y + h + 0.07, z1 - 0.15], [0.1, y + h + 0.07, z1 - 0.15], [0.1, y + h, z1 - 0.15]], 0.012, F.grau, 'stahl', 6); }
}

/** aufgewickeltes Netz: Wulst aus vielen Strängen und Schwimmern */
function netzrolle(b, y, z, R, w, farbe) {
  b.dreh([[R * 0.85, -w / 2], [R, -w * 0.38], [R * 0.93, -w * 0.18], [R * 1.03, 0], [R * 0.94, w * 0.2], [R * 1.01, w * 0.36], [R * 0.84, w / 2]], 'x', 0, y, z, farbe, 'stoff', 22);
  if (!b.fein) return;
  for (let i = 0; i < 16; i++) { const u = -w / 2 + ((i + 0.5) * w) / 16; const a = i * 2.4; b.add(new THREE.TorusGeometry(R * (0.97 + 0.05 * Math.sin(i * 1.9)), 0.022, 5, 20).rotateY(Math.PI / 2).rotateZ(0.05 * Math.sin(a)).rotateY(0.06 * Math.cos(a)), i % 3 ? farbe : '#2c5a44', 'stoff', u, y, z); }
  for (let i = 0; i < 12; i++) { const a = 0.35 + (i / 11) * 2.3; b.add(new THREE.SphereGeometry(0.075, 10, 8), i % 3 === 0 ? '#e8c23a' : '#e2601f', 'plastik', -w * 0.4 + ((i * 5) % 12) * (w * 0.8 / 11), y + Math.sin(a) * R * 1.04, z + Math.cos(a) * R * 1.04); }
}

// ---------------------------------------------------------------- Kutter

export function kutter(b) {
  const K = BOOTE.kutter; const { f, D: y, pforten, haus: H } = K; const fein = b.fein;
  const St = rumpf(b, K, { N: 28 });
  schanzkleid(b, f, St, y, { pforten, innen: CREME, rand: HOLZ });
  planken(b, f, y, {});
  namensfeld(b, f, 3.35, 5.15, 0.86, 1.38, 1); namensfeld(b, f, 3.35, 5.15, 0.86, 1.38, -1); heckname(b, f, 1.0, 0.62, 1.16);
  steuerhaus(b, K, { neig: 0.1 }); const t = y + H.h; dachzeug(b, H.b, t + 0.1, H.z0, H.z1, -1.04);
  // Mast mit Ladebaum, Salinge, Topplicht, Wanten
  const m = 1.8; b.dreh([[0.13, 0], [0.13, 0.25], [0.105, 0.3], [0.07, 5.3], [0.09, 5.36], [0.09, 5.44], [0.001, 5.5]], 'y', 0, y, m, MAST, 'lack', 16); b.weich(0.34, 0.12, 0.34, 0.02, 0, y + 0.06, m, EISEN, 'stahl');
  b.stab([0, y + 1.35, m + 0.1], [0.42, y + 3.5, m + 3.1], 0.055, MAST, 'lack', 12); b.kiste(1.1, 0.07, 0.09, 0, y + 4.1, m, MAST, 'lack'); b.rolle(0.06, 0.12, 'y', 0, y + 4.5, m + 0.13, F.birne, 'licht', 12);
  const seil = (a, c, r = 0.009) => b.stab(a, c, r, '#3c4245', 'stahl', fein ? 5 : 3); const T = [0, y + 5.2, m];
  seil(T, [0, f.oben(1) + 0.02, f.laengs(1, 9) - 0.12]); b.beide((s) => { for (const dz of [-0.5, 0.35]) { const q = f.punkt(f.bei(m + dz, 9), f.oben(f.bei(m + dz, 9)), s, 0.06); seil(T, q); if (fein) b.rolle(0.018, 0.22, 'y', q[0] - s * 0.05, q[1] + 0.14, q[2], F.chrom, 'chrom', 6); } }); seil(T, [0, y + 2.95, -5.38]);
  seil([0.42, y + 3.5, m + 3.1], [0, y + 4.9, m]); seil([0.42, y + 3.45, m + 3.1], [0.42, y + 1.75, m + 3.05], 0.012); b.weich(0.12, 0.2, 0.09, 0.03, 0.42, y + 1.7, m + 3.05, F.gelb, 'lack'); if (fein) b.add(new THREE.TorusGeometry(0.06, 0.014, 6, 12, 4.4), EISEN, 'stahl', 0.42, y + 1.54, m + 3.05);
  if (fein) for (let i = 0; i < 6; i++) b.beide((s) => b.stab([s * 0.09, y + 0.7 + i * 0.42, m], [s * 0.2, y + 0.7 + i * 0.42, m], 0.014, EISEN, 'stahl')); // Steigeisen
  // Vordeck
  luke(b, 2.45, 3.6, 0.7, y, 0.42); ankerspill(b, y, 3.95, 5.5, f.oben(0.96) - 0.1); poller(b, y, 4.5, 0.3); b.beide((s) => anker(b, f, 0.93, s));
  // Achterdeck: Netztrommel, Galgen mit Blöcken und Scherbrettern, Winde
  const nz = -4.3; netzrolle(b, y + 0.68, nz, 0.42, 1.5, NETZ);
  b.beide((s) => { b.dreh([[0.001, -0.03], [0.6, -0.03], [0.62, -0.01], [0.62, 0.02], [0.001, 0.03]], 'x', s * 0.82, y + 0.68, nz, '#8f979a', 'stahl', 26); if (fein) for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; b.stab([s * 0.86, y + 0.68 + Math.sin(a) * 0.12, nz + Math.cos(a) * 0.12], [s * 0.86, y + 0.68 + Math.sin(a) * 0.56, nz + Math.cos(a) * 0.56], 0.02, '#747c80', 'stahl'); }
    b.add(schale([-0.04, 0.04].map((u) => ({ z: 0, P: [[s * 0.94 + u, y, nz - 0.32], [s * 0.94 + u, y, nz + 0.32], [s * 0.94 + u, y + 0.75, nz + 0.09], [s * 0.94 + u, y + 0.75, nz - 0.09]] }))), F.gelb, 'lack'); });
  const gz = -5.38; b.rohr([[1.32, y, gz], [1.32, y + 2.2, gz], [1.2, y + 2.78, gz], [0.6, y + 2.92, gz], [-0.6, y + 2.92, gz], [-1.2, y + 2.78, gz], [-1.32, y + 2.2, gz], [-1.32, y, gz]], 0.075, F.gelb, 'lack', 10, fein ? 40 : 14); b.stab([-1.3, y + 1.5, gz], [1.3, y + 1.5, gz], 0.045, F.gelb, 'lack', 8);
  b.beide((s) => { b.stab([s * 1.32, y + 1.9, gz], [s * 1.32, y, gz + 0.85], 0.045, F.gelb, 'lack', 8); b.rolle(0.13, 0.09, 'x', s * 0.75, y + 2.66, gz, EISEN, 'stahl', 16); b.stab([s * 0.75, y + 2.66, gz], [s * 0.75, y + 2.88, gz], 0.018, EISEN, 'stahl'); seil([s * 0.75, y + 2.72, gz + 0.12], [s * 0.4, y + 1.08, nz + 0.1], 0.011);
    b.add(schale([-0.03, 0.03].map((u) => ({ z: 0, P: [[s * 1.05 + u * s, y + 0.62, gz - 0.42], [s * 1.05 + u * s, y + 0.62, gz + 0.1], [s * 1.05 + u * s, y + 1.4, gz + 0.1], [s * 1.05 + u * s, y + 1.4, gz - 0.3]] }))), '#6d4a30', 'matt', 0, 0, -0.18); });
  b.rolle(0.05, 0.1, 'z', 0, y + 3.06, gz, F.birne, 'licht', 12);
  // Kisten, Tauwerk, Bojen, Rettungsring, Reifen
  fischkiste(b, -1.38, y, 1.82, '#2f6aa0'); fischkiste(b, -1.38, y + 0.25, 1.82, '#c8562a', true); fischkiste(b, 1.4, y, -3.35, '#2f6aa0', false, 1.5); if (fein) { fischkiste(b, 1.42, y + 0.25, -3.33, '#e4dfd2', false, 1.62); tau(b, -1.35, y, -3.6, 0.27); tau(b, 1.06, y, 2.95, 0.2, '#4f8f9a', 2); }
  for (const [x, z, r, c] of [[1.4, 2.0, 0.2, '#e2601f'], [1.25, 2.4, 0.17, '#e8c23a'], [-1.06, 2.9, 0.17, '#e2601f']]) { b.add(new THREE.SphereGeometry(r, fein ? 14 : 7, fein ? 10 : 5), c, 'plastik', x, y + r, z); if (fein) b.rolle(0.035, 0.09, 'y', x, y + 2 * r + 0.03, z, S, 'plastik', 8); }
  rettungsring(b, H.b + 0.05, y + 0.66, -0.2, 'x'); rettungsring(b, -H.b - 0.05, y + 0.66, 0.1, 'x');
  for (const z of [-4.2, -1.1, 1.6, 3.4]) b.beide((s) => { const u = f.bei(z, 0.75); reifenfender(b, s * f.halb(u, 0.75), 0.72, z, s); });
  ruderblatt(b, f);
  return b;
}
const ruderblatt = (b, f) => { const z = f.laengs(0, 0.2); b.kiste(0.06, 1.15, 0.34, 0, -0.2, z - 0.14, '#6e2a22', 'matt'); b.stab([0, 0.3, z - 0.06], [0, 0.62, z - 0.06], 0.035, EISEN, 'stahl', 8); };

// ---------------------------------------------------------------- Krabbenkutter

export function krabbe(b) {
  const K = BOOTE.krabbe; const { f, D: y, pforten, haus: H } = K; const fein = b.fein;
  const St = rumpf(b, K, { N: 28, obenMaske: 'zier', scheuer: '#d9d2be' });
  schanzkleid(b, f, St, y, { pforten, innen: '#cfd6cf', rand: '#33505a' });
  planken(b, f, y, { fuge: null, farben: ['#5f7f78'] });
  namensfeld(b, f, 3.7, 5.7, 0.95, 1.52, 1); namensfeld(b, f, 3.7, 5.7, 0.95, 1.52, -1); heckname(b, f, 1.1, 0.66, 1.24);
  steuerhaus(b, K, { neig: 0.16 }); const t = y + H.h; dachzeug(b, H.b, t + 0.1, H.z0, H.z1, 1.1);
  const seil = (a, c, r = 0.009) => b.stab(a, c, r, '#3c4245', 'stahl', fein ? 5 : 3);
  // Mast als Bock mit zwei hochgestellten Bäumen, daran hängen die Netze zum Trocknen
  const m = 0.6; b.dreh([[0.15, 0], [0.15, 0.4], [0.12, 0.5], [0.085, 6.2], [0.11, 6.26], [0.11, 6.36], [0.001, 6.42]], 'y', 0, y, m, W, 'lack', 16); b.kiste(1.5, 0.09, 0.12, 0, y + 4.6, m, W, 'lack'); b.rolle(0.06, 0.12, 'y', 0, y + 5.3, m + 0.15, F.birne, 'licht', 12); const T = [0, y + 6.15, m];
  b.beide((s) => {
    const fu = [s * 0.32, y + 0.95, m]; const kopf = [s * 2.5, y + 6.35, m + 0.35]; b.stab(fu, kopf, 0.06, W, 'lack', 12); b.stab([s * 0.12, y + 0.95, m], fu, 0.05, EISEN, 'stahl', 8); seil(T, kopf, 0.012); seil([s * 0.75, y + 4.6, m], [s * 1.5, y + 3.85, m + 0.18]);
    // Baumkurre: Rohr mit Kufen, Rollengeschirr, Netz läuft spitz nach unten zu
    const kx = kopf[0]; const kz = kopf[2]; const ky = kopf[1] - 0.45; b.stab([kx, ky, kz - 1.5], [kx, ky, kz + 1.5], 0.05, F.gelb, 'lack', 10); b.beide((q) => { b.add(schale([-0.03, 0.03].map((u) => ({ z: 0, P: [[kx + u, ky + 0.1, kz + q * 1.5 - 0.12], [kx + u, ky + 0.1, kz + q * 1.5 + 0.12], [kx + u, ky - 0.34, kz + q * 1.5 + 0.2], [kx + u, ky - 0.42, kz + q * 1.5 - 0.1]] }))), EISEN, 'stahl'); seil([kx, ky + 0.42, kz], [kx, ky + 0.05, kz + q * 1.4], 0.012); });
    if (fein) for (let i = 0; i < 9; i++) b.dreh([[0.05, -0.05], [0.1, -0.03], [0.1, 0.03], [0.05, 0.05]], 'z', kx, ky - 0.4 - 0.1 * Math.sin((i / 8) * Math.PI), kz - 1.3 + i * 0.325, S, 'gummi', 12);
    const n = fein ? 9 : 5; const ring = (q, a, c, dx) => Array.from({ length: fein ? 14 : 8 }, (_, i) => { const w = (i / (fein ? 14 : 8)) * Math.PI * 2; const k = 1 + 0.16 * Math.sin(w * 5 + q * 3); return [kx + dx + Math.cos(w) * a * k, q, kz + Math.sin(w) * c * k]; });
    b.add(schale(Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return { z: 0, P: ring(ky - 0.35 - u * (ky - 2.75), 0.13 + 0.1 * Math.sin(u * 3), 1.32 * (1 - u) ** 1.4 + 0.14, -s * u * u * 0.95) }; }), { knick: 0.9 }), s > 0 ? '#6b5138' : '#735a3c', 'stoff');
    if (fein) for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; b.rohr([[kx, ky - 0.36, kz + a], [kx - s * 0.1, (ky + 2.8) / 2 + 0.8, kz + a * 0.55], [kx - s * 0.95, 2.78, kz + a * 0.08]], 0.012, '#4a3826', 'stoff', 4, 7); }
    // Wanten
    for (const dz of [-0.9, -0.3]) { const q = f.punkt(f.bei(m + dz, 9), f.oben(f.bei(m + dz, 9)), s, 0.06); seil(T, q); }
    anker(b, f, 0.93, s);
  });
  seil(T, [0, f.oben(1) + 0.02, f.laengs(1, 9) - 0.12]); seil(T, [0, t + 0.2, H.z1 - 0.2]);
  // Winde vor dem Steuerhaus
  const wz = -1.05; b.beide((s) => { b.dreh([[0.001, -0.3], [0.34, -0.3], [0.34, -0.27], [0.2, -0.25], [0.2, 0.25], [0.34, 0.27], [0.34, 0.3], [0.001, 0.3]], 'x', s * 0.38, y + 0.5, wz, '#3f6f54', 'lack', 22); b.dreh([[0.27, -0.24], [0.27, 0.24]], 'x', s * 0.38, y + 0.5, wz, '#77706a', 'stahl', 20); b.add(schale([-0.04, 0.04].map((u) => ({ z: 0, P: [[s * 0.76 + u, y, wz - 0.3], [s * 0.76 + u, y, wz + 0.3], [s * 0.76 + u, y + 0.62, wz + 0.1], [s * 0.76 + u, y + 0.62, wz - 0.1]] }))), '#3f6f54', 'lack'); b.dreh([[0.12, 0], [0.08, 0.05], [0.08, 0.13], [0.12, 0.18], [0.001, 0.19]].map(([r, h]) => [r, s * h]), 'x', s * 0.8, y + 0.5, wz, F.grau, 'stahl', 16); seil([s * 0.38, y + 0.74, wz + 0.1], [s * 0.2, y + 1.2, m - 0.1], 0.012); }); b.weich(0.2, 0.42, 0.34, 0.03, 0, y + 0.5, wz, '#3f6f54', 'lack');
  // Krabbenkocher (steuerbord) und Siebtrommel (backbord)
  { const x = -1.38; const z = 0.6; b.dreh([[0.3, 0], [0.34, 0.03], [0.34, 0.62], [0.37, 0.64], [0.37, 0.7], [0.2, 0.8], [0.001, 0.82]], 'y', x, y + 0.12, z, F.hell, 'alu', 24); b.dreh([[0.06, 0], [0.055, 0.9], [0.09, 0.92], [0.09, 0.98], [0.001, 1.04]], 'y', x + 0.12, y + 0.85, z - 0.2, '#8f8a84', 'stahl', 12); if (fein) { for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; b.stab([x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3], [x + Math.cos(a) * 0.3, y + 0.14, z + Math.sin(a) * 0.3], 0.02, EISEN, 'stahl'); } b.rohr([[x - 0.1, y + 0.92, z - 0.08], [x - 0.1, y + 1.0, z - 0.02], [x - 0.1, y + 1.0, z + 0.1], [x - 0.1, y + 0.92, z + 0.16]], 0.014, S, 'plastik', 6); b.rolle(0.05, 0.02, 'x', x + 0.35, y + 0.5, z, W, 'plastik', 14); b.kiste(0.12, 0.1, 0.02, x, y + 0.2, z + 0.35, S, 'matt'); } }
  { const x = 1.33; const z = 0.22; const n = fein ? 14 : 8; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; b.stab([x + Math.cos(a) * 0.29, y + 0.72 + Math.sin(a) * 0.29, z - 0.62], [x + Math.cos(a) * 0.29, y + 0.62 + Math.sin(a) * 0.29, z + 0.62], 0.012, F.hell, 'alu', 4); } for (const q of [-0.62, -0.2, 0.2, 0.62]) b.add(new THREE.TorusGeometry(0.3, 0.022, fein ? 6 : 4, fein ? 22 : 10), F.hell, 'alu', x, y + 0.67 - q * 0.08, z + q); b.beide((q) => { b.stab([x + 0.26, y, z + q * 0.58], [x + 0.26, y + 0.68, z + q * 0.58], 0.025, F.gelb, 'lack'); b.stab([x - 0.26, y, z + q * 0.58], [x - 0.26, y + 0.68, z + q * 0.58], 0.025, F.gelb, 'lack'); }); b.add(schale([[z - 0.62, 0.3], [z + 0.62, 0.2]].map(([q, h]) => ({ z: q, P: [[x - 0.3, y + h], [x + 0.3, y + h], [x + 0.34, y + h + 0.12], [x - 0.34, y + h + 0.12]] }))), F.hell, 'alu'); }
  luke(b, 2.85, 3.85, 0.72, y, 0.44); ankerspill(b, y, 4.45, 6.2, f.oben(0.96) - 0.1); poller(b, y, 5.0, 0.28);
  // Achterdeck: Bank, Rettungsinsel, Kisten, Heckreling
  b.beide((s) => b.kiste(0.05, 0.42, 0.34, s * 0.5, y + 0.21, -6.15, EISEN, 'stahl')); b.weich(1.3, 0.05, 0.4, 0.015, 0, y + 0.44, -6.15, TEAK, 'lack'); b.weich(1.3, 0.3, 0.04, 0.015, 0, y + 0.75, -6.34, TEAK, 'lack');
  b.dreh([[0.001, -0.42], [0.24, -0.4], [0.26, -0.3], [0.26, 0.3], [0.24, 0.4], [0.001, 0.42]], 'z', -H.b * 0.35, t + 0.42, H.z0 + 0.45, W, 'plastik', 20); if (fein) for (const q of [-0.25, 0.25]) b.add(new THREE.TorusGeometry(0.265, 0.012, 5, 22), F.rot, 'stoff', -H.b * 0.35, t + 0.42, H.z0 + 0.45 + q);
  for (const [x, z, k, c, voll, r] of [[-1.22, 2.85, 0, '#c8562a', 0, 1.35], [-1.22, 2.85, 1, '#2f6aa0', 1, 1.4], [1.2, 2.95, 0, '#e4dfd2', 0, 1.75], [1.2, 2.95, 1, '#e4dfd2', 0, 1.65], [1.15, -5.6, 0, '#2f6aa0', 0, 0.1]]) fischkiste(b, x, y + k * 0.25, z, c, !!voll, r);
  if (fein) { tau(b, -1.5, y, -5.55, 0.28); tau(b, 0.92, y, 3.98, 0.19, '#4f8f9a', 2); }
  rettungsring(b, H.b + 0.05, y + 0.66, -3.3, 'x'); rettungsring(b, -H.b - 0.05, y + 0.66, -3.0, 'x');
  for (const z of [-5.0, -2.4, 0.2, 3.2]) b.beide((s) => { const u = f.bei(z, 0.8); reifenfender(b, s * f.halb(u, 0.8), 0.76, z, s, 0.29); });
  ruderblatt(b, f);
  return b;
}

// ---------------------------------------------------------------- kleine Boote

/** Außenborder am Heck, Kopf nach hinten; k = Größe */
function aussenborder(b, x, y, z, k, farbe = '#23282c', maske = 'keine') {
  const P = (w, h0, h1, zz) => ({ z: z + zz * k, P: rund(w * k, w * 0.86 * k, y + h0 * k, y + h1 * k, 0.05 * k, 0.09 * k, 3, x) });
  b.farbig(maske, () => b.add(schale([P(0.26, 0.2, 0.5, -0.62), P(0.36, 0.12, 0.62, -0.52), P(0.4, 0.08, 0.7, -0.3), P(0.38, 0.08, 0.66, -0.08), P(0.28, 0.14, 0.5, 0.02)]), farbe, 'lack'));
  b.weich(0.41 * k, 0.05 * k, 0.6 * k, 0.02, x, y + 0.13 * k, z - 0.29 * k, F.hell, 'alu'); b.weich(0.2 * k, 0.62 * k, 0.26 * k, 0.05 * k, x, y - 0.2 * k, z - 0.28 * k, '#2b3034', 'lack'); b.weich(0.07 * k, 0.42 * k, 0.36 * k, 0.02, x, y - 0.66 * k, z - 0.28 * k, '#2b3034', 'lack');
  b.weich(0.3 * k, 0.4 * k, 0.12 * k, 0.03 * k, x, y - 0.02 * k, z - 0.02 * k, F.grau, 'alu'); b.dreh([[0.001, -0.3], [0.05, -0.2], [0.065, 0], [0.05, 0.18], [0.001, 0.26]].map(([r, h]) => [r * k, h * k]), 'z', x, y - 0.82 * k, z - 0.3 * k, '#2b3034', 'lack', 12);
  if (b.fein) for (let i = 0; i < 3; i++) { const a = i * 2.09; b.kiste(0.07 * k, 0.17 * k, 0.012, x + Math.sin(a) * 0.1 * k, y - 0.82 * k + Math.cos(a) * 0.1 * k, z - 0.56 * k, F.hell, 'alu', 0.35, 0, -a); }
}
/** kleines Pult mit Rad, Uhren und Scheibe: Mitte x, Vorderkante z */
function pult(b, x, y, z, w, h, { farbe = W, scheibe = 0.34, maske = 'keine', holz = false, t = 0.42 } = {}) {
  b.farbig(maske, () => b.add(schale([-w / 2, w / 2].map((u) => ({ z: 0, P: [[x + u, y, z], [x + u, y, z - t + 0.06], [x + u, y + h * 0.72, z - t], [x + u, y + h, z - t * 0.45], [x + u, y + h, z - 0.04], [x + u, y + h * 0.9, z]] })), { knick: 0.35 }), farbe, 'lack'));
  const n = Math.atan2(h * 0.28, t * 0.55); const my = y + h * 0.86; const mz = z - t * 0.725;
  b.add(new THREE.BoxGeometry(w * 0.86, 0.012, Math.hypot(h * 0.28, t * 0.55) * 0.82), holz ? '#6f4a2c' : '#22282b', 'plastik', x, my + 0.004, mz - 0.004, -n);
  if (b.fein) for (const [u, q, r] of [[-0.3, 0.035, 0.036], [-0.18, 0.035, 0.036], [0.18, 0.035, 0.036], [0.3, 0.035, 0.036], [0, 0.05, 0.026]]) { const Y = my + 0.012 + q * Math.sin(n); const Z = mz + q * Math.cos(n) - 0.008; b.add(new THREE.CylinderGeometry(r, r, 0.012, 16), F.chrom, 'chrom', x + u * w, Y, Z, -n); b.add(new THREE.CylinderGeometry(r * 0.84, r * 0.84, 0.016, 16), '#f2efe4', 'sanft', x + u * w, Y, Z, -n); b.add(new THREE.BoxGeometry(0.004, 0.019, r * 0.7).translate(0, 0, r * 0.25).rotateY(u * 7), F.rot, 'plastik', x + u * w, Y, Z, -n); }
  const L = [x, y + h * 0.74, z - t - 0.13]; b.lenkrad(...L, 0.17, 1.15, holz ? HOLZ : S); b.stab([L[0], L[1], L[2]], [x, y + h * 0.76, z - t + 0.05], 0.016, F.chrom, 'chrom', 8);
  b.weich(0.07, 0.06, 0.1, 0.015, x - w * 0.42, y + h * 0.86, mz - 0.02, F.hell, 'alu'); b.stab([x - w * 0.42, y + h * 0.88, mz - 0.02], [x - w * 0.42, y + h * 0.88 + 0.13, mz - 0.07], 0.008, F.chrom, 'chrom', 6); if (b.fein) b.add(new THREE.SphereGeometry(0.02, 10, 8), S, 'plastik', x - w * 0.42, y + h * 0.88 + 0.14, mz - 0.075);
  if (scheibe) { const a = [x - w / 2, y + h - 0.01, z - 0.08]; const c = [x + w / 2, y + h - 0.01, z - 0.08]; const e = [x - w / 2 + 0.05, y + h + scheibe, z - 0.26]; const g = [x + w / 2 - 0.05, y + h + scheibe, z - 0.26]; b.scheibe(a, c, g, e); b.rohr([a, e, g, c], 0.011, F.chrom, 'chrom', 6, 16); }
}
/** Relingrohre mit Stützen: P = Punkte unten, h = Höhe */
function reling(b, P, h, r = 0.013) {
  b.rohr(P.map((p) => [p[0], p[1] + h, p[2]]), r, F.chrom, 'chrom', 7); if (b.fein) b.rohr(P.map((p) => [p[0], p[1] + h * 0.5, p[2]]), r * 0.6, F.chrom, 'chrom', 5);
  for (const p of P) b.stab(p, [p[0], p[1] + h, p[2]], r, F.chrom, 'chrom', 6);
}
/** Vorderdeck, folgt der Bordkante; von = Stelle längs */
function vordeck(b, f, von, farbe, stoff, woelb = 0.05, rand = 0.03) {
  const n = b.fein ? 14 : 6; const m = b.fein ? 6 : 2; const p = []; const P = (i, k) => { const s = von + ((1 - von) * i) / n; const q = f.punkt(s, f.oben(s) - 0.015, 1, rand); const u = 1 - (2 * k) / m; return [q[0] * u, q[1] + woelb * (1 - u * u) * Math.min(1, q[0] * 1.6), q[2]]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = P(i, k); const c = P(i + 1, k); const d = P(i + 1, k + 1); const e = P(i, k + 1); p.push(...a, ...d, ...c, ...a, ...e, ...d); }
  const g = smooth(p, 0.7); if (g.attributes.normal.array[1] < 0) { for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; } return b.add(smooth(p, 0.7), farbe, stoff); }
  return b.add(g, farbe, stoff);
}
/** Vierecke mit Fensterschein (dunkles Glas, nachts hell): Punkte von außen gegen den Uhrzeigersinn */
const dunkelglas = (b, ...Q) => b.farbig('fenster', () => { for (const [a, c, d, e] of Q) b.add(smooth([...a, ...c, ...d, ...a, ...d, ...e], 0.3), '#1d272d', 'plastik'); });

export function kajuet(b) {
  const K = BOOTE.kajuet; const { f, D: y, pforten } = K; const fein = b.fein; const zk = 0.72; const bis = f.bei(zk, 9);
  const St = rumpf(b, K, { N: 24, streif: 0.16, unten: '#22384a', wasserpass: '#22384a', scheuer: '#cfd4d6', oben: W, obenMaske: 'zier' }); St.push(bis); St.sort((p, q) => p - q);
  schanzkleid(b, f, St, y, { pforten, innen: '#eceeea', rand: W, spant: 0, dick: 0.08, breit: 0.15, bis: bis + 0.001 });
  planken(b, f, y, { bis, breite: 0.09, farben: [TEAK, '#ae7f4f', '#c09160'], fuge: '#2a2320', rand: 0.06 });
  namensfeld(b, f, 1.9, 3.4, 0.52, 0.9, 1); namensfeld(b, f, 1.9, 3.4, 0.52, 0.9, -1); heckname(b, f, 0.75, 0.38, 0.8);
  vordeck(b, f, bis, '#e9ebe8', 'matt');
  // Kajütdach mit dunklen Seitenfenstern und Luke; Bullaugen im Rumpf
  const g = [[0.72, 0.94, 0.98, 1.44], [1.5, 0.86, 1.02, 1.42], [2.1, 0.68, 1.08, 1.36], [2.5, 0.42, 1.14, 1.24]]; const ring = ([z, w, y0, y1]) => ({ z, P: rund(2 * w + 0.12, 2 * w - 0.12, y0 - 0.08, y1, 0.02, 0.1, 3) });
  b.add(schale(g.map(ring), { knick: 0.7 }), W, 'lack');
  b.beide((s) => { const q = (z, k) => { const i = z < 1.5 ? 0 : z < 2.1 ? 1 : 2; const A = g[i]; const B = g[i + 1]; const t = (z - A[0]) / (B[0] - A[0]); const m = (j) => A[j] + (B[j] - A[j]) * t; const v = m(2) - 0.08 + (m(3) - m(2) + 0.08) * k; return [s * (m(1) + 0.06 - 0.12 * k * 0.9 + 0.008), v, z]; }; const V = [0.86, 1.18, 1.5, 1.8, 2.05].map((z, i) => [q(z, 0.42), q(z, i === 4 ? 0.6 : 0.78)]); for (let i = 0; i < 4; i++) dunkelglas(b, s > 0 ? [V[i + 1][0], V[i][0], V[i][1], V[i + 1][1]] : [V[i][0], V[i + 1][0], V[i + 1][1], V[i][1]]);
    for (const z of [1.15, 1.75]) { const u = f.bei(z, 0.68); const p = f.punkt(u, 0.68, s, 0.01); b.add(new THREE.CapsuleGeometry(0.075, 0.24, 3, 14).rotateX(Math.PI / 2).scale(0.25, 1, 1), F.chrom, 'chrom', p[0], 0.68, z, 0, s * -0.12); b.farbig('fenster', () => b.add(new THREE.CapsuleGeometry(0.055, 0.24, 3, 14).rotateX(Math.PI / 2).scale(0.42, 1, 1), '#1d272d', 'plastik', p[0], 0.68, z, 0, s * -0.12)); } });
  b.weich(0.56, 0.05, 0.5, 0.02, 0, 1.425, 1.45, '#39444a', 'plastik', 0.02); if (fein) b.weich(0.62, 0.03, 0.56, 0.02, 0, 1.42, 1.45, F.hell, 'alu', 0.02);
  // Schott zur Kajüte mit Schiebetür
  b.kiste(2.5, 1.0 - y + 0.4, 0.04, 0, (1.4 + y) / 2, zk - 0.005, '#eceeea', 'lack'); b.weich(0.56, 0.86, 0.03, 0.02, 0.32, y + 0.46, zk - 0.035, '#5a3d28', 'lack'); if (fein) { for (let i = 0; i < 6; i++) b.kiste(0.44, 0.02, 0.02, 0.32, y + 0.42 + i * 0.05, zk - 0.055, '#3f2a1b', 'lack'); b.kiste(0.02, 0.1, 0.03, 0.54, y + 0.5, zk - 0.06, F.chrom, 'chrom'); }
  // Windschutzscheibe und Festdach
  const u0 = 1.4; const u1 = y + 1.97; const Zu = 0.92; const Zo = 0.42; const xs = [-0.98, -0.34, 0.34, 0.98]; const kz = (x) => (Math.abs(x) > 0.6 ? 0.24 : 0);
  const U = xs.map((x) => [x * 0.96, u0 + 0.0, Zu - kz(x)]); const O = xs.map((x) => [x * 1.02, u1, Zo - kz(x) * 0.6]);
  for (let i = 0; i < 3; i++) { b.scheibe(U[i + 1], U[i], O[i], O[i + 1]); } for (let i = 0; i < 4; i++) b.stab(U[i], O[i], 0.022, W, 'lack', 8); b.rohr(U, 0.024, W, 'lack', 7); b.rohr(O, 0.024, W, 'lack', 7);
  b.beide((s) => { const a = [s * 0.98 * 0.96, u0, Zu - 0.24]; const c = [s * 1.0, u1, Zo - 0.144]; const d = [s * 1.18, u1, -0.55]; const e = [s * 1.22, 1.06, -0.55]; const h = [s * 1.2, 1.08, 0.6]; if (s > 0) b.scheibe(h, a, c, d).scheibe(e, h, d, d); else b.scheibe(a, h, d, c).scheibe(h, e, d, d); b.stab(e, d, 0.022, W, 'lack', 8); b.rohr([e, h, a], 0.02, W, 'lack', 7); b.rohr([[s * 1.2, 1.03, -1.42], [s * 1.18, u1, -1.32]], 0.026, F.chrom, 'chrom', 9); });
  dach(b, 1.24, -1.55, 0.72, u1, { h: 0.08, bogen: 0.07, n: 10 }); b.weich(0.6, 0.03, 0.5, 0.012, 0, u1 + 0.155, -0.2, '#39444a', 'plastik'); b.dreh([[0.001, 0], [0.07, 0.02], [0.08, 0.05], [0.001, 0.05]], 'y', 0, u1 - 0.05, -0.5, F.birne, 'licht', 14);
  b.rolle(0.02, 0.5, 'y', 0, u1 + 0.38, -0.6, W, 'lack', 8); b.rolle(0.045, 0.07, 'y', 0, u1 + 0.64, -0.6, F.birne, 'licht', 12); b.dreh([[0.001, 0], [0.2, 0], [0.22, 0.06], [0.2, 0.12], [0.001, 0.14]], 'y', 0.6, u1 + 0.13, -0.9, W, 'plastik', 18); b.stab([-0.9, u1 + 0.1, -1.2], [-0.95, u1 + 1.7, -1.35], 0.008, W, 'plastik', 5);
  // Steuerstand rechts, Sitz, Bank links, Heckbank, Tisch
  pult(b, -0.75, y, zk, 0.86, 1.02, { scheibe: 0, t: 0.5 }); b.dreh([[0.16, 0], [0.16, 0.03], [0.045, 0.05], [0.04, 0.44]], 'y', -0.72, y, -0.45, F.chrom, 'chrom', 16); b.sitz(-0.72, y + 0.6, -0.45, '#e9e6dc', { kopf: false, b: 0.5, gurt: '#1d3f63' });
  const polster = (x, z, w, d, lehne) => { b.weich(w, 0.36, d, 0.03, x, y + 0.18, z, W, 'lack'); b.farbig('zier', () => b.weich(w - 0.03, 0.1, d - 0.03, 0.04, x, y + 0.41, z, W, 'leder')); if (lehne) b.farbig('zier', () => b.weich(lehne === 'x' ? 0.1 : w - 0.04, 0.34, lehne === 'x' ? d - 0.04 : 0.1, 0.04, lehne === 'x' ? x + w / 2 - 0.06 : x, y + 0.64, lehne === 'x' ? z : z - d / 2 + 0.06, W, 'leder')); };
  polster(0.87, -0.45, 0.64, 1.28, 'x'); polster(0, -3.42, 2.3, 0.58, 'z'); if (fein) { b.dreh([[0.12, 0], [0.12, 0.02], [0.03, 0.04], [0.03, 0.56]], 'y', 0.0, y, -2.62, F.chrom, 'chrom', 14); b.weich(0.72, 0.035, 0.46, 0.015, 0, y + 0.58, -2.62, TEAK, 'lack'); b.dreh([[0.034, 0], [0.04, 0.12], [0.034, 0.12], [0.03, 0.02], [0.001, 0.02]], 'y', 0.18, y + 0.6, -2.55, F.hell, 'chrom', 14); }
  // Badeplattform mit Leiter, Reling vorn, Klampen, Fender, Flaggenstock
  b.weich(2.1, 0.06, 0.5, 0.025, 0, 0.24, f.laengs(0, 0.24) - 0.24, TEAK, 'lack'); b.beide((s) => b.stab([0.7 + s * 0.16, 0.3, -4.28], [0.7 + s * 0.16, -0.45, -4.36], 0.016, F.chrom, 'chrom', 7)); for (const q of [0.1, -0.12, -0.34]) b.stab([0.54, q, -4.31], [0.86, q, -4.31], 0.014, F.chrom, 'chrom', 6);
  const R = (s) => [0.85, 1.5, 2.2, 2.9, 3.45].map((z) => { const u = f.bei(z, 9); return f.punkt(u, f.oben(u) - 0.01, s, 0.1); }); reling(b, [...R(1), [0, f.oben(1) + 0.02, 3.82], ...R(-1).reverse()], 0.52);
  klampe(b, 0, f.oben(0.94) + 0.02, 3.3, true, 0.8); b.beide((s) => { klampe(b, s * 1.24, 1.0, -3.4, true, 0.8); klampe(b, s * 1.32, 1.02, -0.9, true, 0.8); for (const z of [-2.9, -0.4, 1.4]) fender(b, s * (f.breiteBei(z, 0.6) + 0.1), 0.42, z, s > 0 ? W : '#1f5c8c'); b.rolle(0.03, 0.06, 'y', s * 0.66, 1.3, 2.6, s > 0 ? '#e0202a' : '#18b060', 'licht', 10); });
  b.stab([-0.9, 0.98, -3.86], [-0.95, 1.9, -4.12], 0.014, TEAK, 'lack', 7); if (fein) b.add(schale([0, 0.12, 0.24, 0.36, 0.48].map((u) => ({ z: -4.12 - u, P: [[-0.945 + 0.03 * Math.sin(u * 14), 1.86 - u * 0.12], [-0.94 + 0.03 * Math.sin(u * 14), 1.86 - u * 0.12], [-0.94 + 0.03 * Math.sin(u * 14 + 0.6), 1.56 - u * 0.16], [-0.945 + 0.03 * Math.sin(u * 14 + 0.6), 1.56 - u * 0.16]] })), { knick: 0.9 }), '#2c6aa0', 'stoff');
  rettungsring(b, 0.55, 1.02, -3.86, 'z', 0.22);
  return b;
}

export function schlauch(b) {
  const K = BOOTE.schlauch; const { f, D: y } = K; const fein = b.fein; const n = fein ? 14 : 7;
  haut(b, f, stellen(f, fein ? 16 : 8), [f.kiel, (s) => f.kiel(s) * 0.4, () => 0.06, (s) => f.oben(s)], [{ farbe: '#e4e6e3' }, { farbe: '#e4e6e3' }, { farbe: '#e4e6e3' }]);
  planken(b, f, y, { fuge: null, farben: ['#565d61'], rand: 0, bis: 0.93 });
  // Schläuche: ein U um den Bug, hinten Kegel; Zierstreifen, Scheuerleiste, Griffleine
  const R = 0.23; const H = [[0.82, 0.4, -2.45], [0.86, 0.4, -1.6], [0.87, 0.4, -0.6], [0.85, 0.42, 0.4], [0.74, 0.46, 1.25], [0.52, 0.54, 1.95], [0.24, 0.62, 2.42]]; const P = [...H, [0, 0.64, 2.52], ...[...H].reverse().map(([a, c, d]) => [-a, c, d])];
  b.farbig('rumpf', () => { b.rohr(P, R, W, 'gummi', n, fein ? 64 : 24); b.beide((s) => b.dreh([[R, 0], [R * 0.86, 0.14], [R * 0.4, 0.28], [0.001, 0.32]].map(([r, h]) => [r, -h]), 'z', s * 0.82, 0.4, -2.45, W, 'gummi', n * 2)); });
  const aussen = (d, h) => P.map((p, i) => { const a = P[Math.max(0, i - 1)]; const c = P[Math.min(P.length - 1, i + 1)]; const l = Math.hypot(c[0] - a[0], c[2] - a[2]); return [p[0] + ((c[2] - a[2]) / l) * d, p[1] + h, p[2] - ((c[0] - a[0]) / l) * d]; });
  b.rohr(aussen(R - 0.005, -0.02), 0.035, S, 'gummi', 6, fein ? 48 : 16); b.farbig('zier', () => b.rohr(aussen(R * 0.82, 0.13), 0.022, W, 'gummi', 5, fein ? 48 : 16));
  if (fein) { b.rohr(aussen(R * 0.45, R * 1.0).flatMap((q, i, A) => (i + 1 < A.length ? [q, [(q[0] + A[i + 1][0]) / 2, (q[1] + A[i + 1][1]) / 2 - 0.02, (q[2] + A[i + 1][2]) / 2]] : [q])), 0.011, '#e8e4d4', 'stoff', 5, 90); for (const q of aussen(R * 0.45, R * 0.9)) b.add(new THREE.CylinderGeometry(0.045, 0.05, 0.02, 10), S, 'gummi', q[0], q[1], q[2]); }
  b.kiste(1.3, 0.42, 0.07, 0, 0.32, -2.42, '#d8dbd8', 'lack'); aussenborder(b, 0, 0.5, -2.45, 1.0, '#23282c'); b.farbig('zier', () => b.weich(0.405, 0.07, 0.4, 0.02, 0, 0.92, -2.76, W, 'lack'));
  pult(b, 0, y, 0.62, 0.7, 0.96, { scheibe: 0.36, t: 0.44, farbe: '#dfe2df' }); b.weich(0.46, 0.4, 0.86, 0.06, 0, y + 0.2, -0.5, '#dfe2df', 'lack'); b.weich(0.46, 0.14, 0.88, 0.05, 0, y + 0.45, -0.5, '#23282c', 'leder'); b.weich(0.42, 0.34, 0.1, 0.04, 0, y + 0.66, -0.9, '#23282c', 'leder', -0.15);
  b.beide((s) => b.rohr([[s * 0.6, y, -1.75], [s * 0.6, y + 1.35, -1.95], [s * 0.45, y + 1.62, -2.0], [0, y + 1.66, -2.0]], 0.024, F.chrom, 'chrom', 8)); b.rolle(0.04, 0.08, 'y', 0, y + 1.73, -2.0, F.birne, 'licht', 10); b.stab([-0.3, y + 1.64, -2], [-0.32, y + 2.7, -2.12], 0.007, W, 'plastik', 5); if (fein) b.weich(0.26, 0.11, 0.1, 0.02, 0.28, y + 1.72, -1.98, F.hell, 'alu').rolle(0.04, 0.02, 'z', 0.22, y + 1.72, -1.925, F.birne, 'licht', 12).rolle(0.04, 0.02, 'z', 0.34, y + 1.72, -1.925, F.birne, 'licht', 12);
  b.weich(0.34, 0.26, 0.22, 0.03, 0.4, y + 0.13, -2.0, '#c4201c', 'plastik'); if (fein) { b.rolle(0.03, 0.05, 'y', 0.48, y + 0.28, -2.0, S, 'plastik', 10); tau(b, 0.25, y, 1.25, 0.16, '#4f8f9a', 2); b.stab([-0.55, y + 0.06, -1.5], [-0.55, y + 0.06, 0.3], 0.018, TEAK, 'lack', 7); b.weich(0.13, 0.02, 0.4, 0.008, -0.55, y + 0.06, 0.45, F.gelb, 'plastik'); }
  return b;
}

export function motor(b) {
  const K = BOOTE.motor; const { f, D: y } = K; const fein = b.fein; const vz = f.bei(1.15, 9);
  const St = rumpf(b, K, { N: 20, streif: 0.17, unten: '#e9e6dc', wasserpass: '#1f5c8c', scheuer: '#cfd4d6', obenMaske: 'zier' });
  schanzkleid(b, f, St, y, { innen: '#eceae2', rand: W, spant: 0, dick: 0.07, breit: 0.14, bis: vz + 0.03 }); planken(b, f, y, { breite: 0.1, farben: [TEAK, '#ae7f4f', '#c09160'], fuge: '#54402c', rand: 0.05, bis: vz });
  vordeck(b, f, vz, '#eceae2', 'lack'); { const w = f.breiteBei(1.15, 9) - 0.03; b.kiste(2 * w, f.oben(vz) - y, 0.03, 0, (f.oben(vz) + y) / 2 - 0.01, 1.15, '#eceae2', 'lack'); }
  namensfeld(b, f, 0.9, 2.1, 0.28, 0.6, 1); namensfeld(b, f, 0.9, 2.1, 0.28, 0.6, -1);
  pult(b, -0.45, y, 0.76, 0.6, 0.62, { scheibe: 0, t: 0.38 }); b.add(schale([0.15, 0.75].map((u) => ({ z: 0, P: [[u, y, 0.76], [u, y, 0.44], [u, y + 0.5, 0.38], [u, y + 0.62, 0.54], [u, y + 0.62, 0.76]] })), { knick: 0.35 }), W, 'lack'); if (fein) b.weich(0.42, 0.24, 0.02, 0.01, 0.45, y + 0.3, 0.4, '#5a3d28', 'lack', 0.1);
  // gebogene Scheibe
  { const U = [[-0.92, 0.42], [-0.86, 0.8], [-0.45, 1.05], [0, 1.1], [0.45, 1.05], [0.86, 0.8], [0.92, 0.42]]; const lo = U.map(([x, z]) => [x, f.oben(f.bei(z, 9)) + 0.03, z]); const hi = U.map(([x, z], i) => [x * 0.93, 1.02 + (i === 0 || i === 6 ? 0 : 0.14), z - 0.24]); for (let i = 0; i < 6; i++) b.scheibe(lo[i + 1], lo[i], hi[i], hi[i + 1]); b.rohr(hi, 0.013, F.chrom, 'chrom', 6); b.rohr(lo, 0.012, F.chrom, 'chrom', 6); for (const i of [0, 2, 4, 6]) b.stab(lo[i], hi[i], 0.011, F.chrom, 'chrom', 6); }
  b.beide((s) => { b.dreh([[0.13, 0], [0.13, 0.02], [0.035, 0.04], [0.035, 0.3]], 'y', s * 0.5, y, -0.3, F.chrom, 'chrom', 14); b.sitz(s * 0.5, y + 0.42, -0.28, '#f0ede4', { kopf: false, b: 0.46, gurt: '#1f5c8c' }); klampe(b, s * 0.95, 0.72, -1.9, true, 0.7); klampe(b, s * 0.45, f.oben(0.86) + 0.03, 2.0, true, 0.6); for (const z of [-1.4, 0.6]) fender(b, s * (f.breiteBei(z, 0.4) + 0.1), 0.3, z); });
  b.weich(1.8, 0.32, 0.54, 0.03, 0, y + 0.16, -1.92, W, 'lack'); b.farbig('zier', () => { b.weich(1.76, 0.1, 0.5, 0.04, 0, y + 0.37, -1.9, W, 'leder'); b.weich(1.76, 0.3, 0.1, 0.04, 0, y + 0.57, -2.18, W, 'leder', -0.12); });
  aussenborder(b, 0, 0.74, f.laengs(0, 0.6) - 0.02, 0.9, '#2b3034'); if (fein) { b.rohr([[0.85, f.oben(0.8), 1.5], [0.6, f.oben(0.86) + 0.12, 1.95], [0, f.oben(1) + 0.12, 2.5], [-0.6, f.oben(0.86) + 0.12, 1.95], [-0.85, f.oben(0.8), 1.5]], 0.013, F.chrom, 'chrom', 7); b.weich(0.3, 0.22, 0.22, 0.03, 0.62, y + 0.11, -1.2, '#c4201c', 'plastik'); tau(b, -0.6, y, -1.15, 0.15, '#e8e4d4', 2); }
  return b;
}

export function jolle(b) {
  const K = BOOTE.jolle; const { f, D: y } = K; const fein = b.fein; const za = f.bei(0.15, 9);
  const St = rumpf(b, K, { N: 22, streif: 0.13, scheuer: '#8a5f3c', wasserpass: W, oben: '#8a5f3c' });
  schanzkleid(b, f, St, y, { innen: TEAK, rand: HOLZ, spant: 0, dick: 0.06, breit: 0.13, bis: za + 0.02 }); planken(b, f, y, { breite: 0.1, bis: za + 0.01, rand: 0.05, farben: ['#a87c4c', '#9d7245', '#b38654'] });
  vordeck(b, f, za, '#a87c4c', 'lack', 0.05, 0.02); if (fein) for (let i = -4; i <= 4; i++) { const x = i * 0.11; const P = []; for (let k = 0; k <= 8; k++) { const z = 0.2 + k * 0.34; const w = f.breiteBei(z, 9); if (Math.abs(x) < w - 0.06) P.push([x, f.oben(f.bei(z, 9)) - 0.012 + 0.05 * (1 - (x / w) ** 2), z]); } if (P.length > 1) b.rohr(P, 0.0045, '#4b3322', 'matt', 3, 6); }
  namensfeld(b, f, 1.2, 2.4, 0.28, 0.6, 1); namensfeld(b, f, 1.2, 2.4, 0.28, 0.6, -1); heckname(b, f, 0.5, 0.3, 0.6);
  // Kajüte mit Bullaugen, Schiebeluke, Holzdach
  const g = [[0.15, 0.72, 1.02], [1.2, 0.66, 1.0], [1.8, 0.5, 0.96], [2.05, 0.3, 0.88]]; b.add(schale(g.map(([z, w, t]) => ({ z, P: rund(2 * w, 2 * w - 0.1, 0.6, t, 0.02, 0.06, 2) })), { knick: 0.6 }), W, 'lack'); b.add(schale(g.map(([z, w, t]) => ({ z: z + (z < 1 ? -0.05 : 0), P: rund(2 * w - 0.02, 2 * w - 0.08, t - 0.025, t + 0.02, 0.015, 0.02, 2) })), { knick: 0.6 }), HOLZ, 'lack');
  b.beide((s) => { for (const z of [0.5, 0.95, 1.4]) { const w = z < 1.2 ? 0.7 - (z - 0.15) * 0.057 : 0.6; b.rolle(0.085, 0.03, 'x', s * (w - 0.02), 0.86, z, '#c79a3c', 'chrom', 18); b.farbig('fenster', () => b.rolle(0.065, 0.036, 'x', s * (w - 0.018), 0.86, z, '#1d272d', 'plastik', 18)); } b.rohr([[s * 0.45, 1.06, 0.3], [s * 0.45, 1.12, 0.45], [s * 0.42, 1.12, 1.1], [s * 0.42, 1.05, 1.25]], 0.016, HOLZ, 'lack', 6); });
  b.weich(0.6, 0.04, 0.62, 0.015, 0, 1.06, 0.42, '#6f4a2c', 'lack'); b.kiste(0.52, 0.66, 0.03, 0, y + 0.36, 0.13, '#6f4a2c', 'lack');
  // Sitzbänke, Pinne, Ruder, Winschen
  b.beide((s) => { b.kiste(0.34, 0.04, 2.6, s * 0.66, y + 0.34, -1.35, TEAK, 'lack').kiste(0.03, 0.34, 2.6, s * 0.5, y + 0.17, -1.35, '#9d7245', 'lack'); b.dreh([[0.07, 0], [0.05, 0.04], [0.05, 0.1], [0.07, 0.13], [0.001, 0.14]], 'y', s * 0.95, 0.74, -0.7, F.chrom, 'chrom', 14); fender(b, s * (f.breiteBei(-0.6, 0.4) + 0.1), 0.34, -0.6); klampe(b, s * 0.72, 0.8, -2.75, true, 0.6); });
  const hz = f.laengs(0, 0.7); b.kiste(0.04, 1.1, 0.24, 0, 0.27, hz - 0.17, '#6f4a2c', 'lack'); b.stab([0, 0.86, hz - 0.16], [0, 0.98, hz + 1.15], 0.022, TEAK, 'lack', 8);
  // Mast, Baum mit aufgetuchtem Segel unter blauer Persenning, Stage
  const m = 0.82; b.dreh([[0.06, 0], [0.055, 5], [0.035, 6.75], [0.001, 6.8]], 'y', 0, 1.0, m, MAST, 'lack', 12); b.stab([0, 1.62, m - 0.05], [0, 1.72, -2.35], 0.04, MAST, 'lack', 9);
  b.farbig('keine', () => b.add(schale([[m - 0.12, 0.13, 1.9], [m - 0.5, 0.13, 1.86], [-0.6, 0.11, 1.84], [-1.6, 0.09, 1.83], [-2.25, 0.06, 1.82]].map(([z, w, t]) => ({ z, P: rund(2 * w, 2 * w * 0.6, 1.62, t + 0.06, w * 0.5, w * 0.4, 3) }))), '#2a5f94', 'stoff')); if (fein) for (let i = 0; i < 6; i++) b.add(new THREE.TorusGeometry(0.125 - i * 0.008, 0.008, 4, 14), W, 'stoff', 0, 1.77, m - 0.3 - i * 0.46);
  const seil = (a, c, r = 0.006) => b.stab(a, c, r, '#8d979b', 'stahl', fein ? 5 : 3); const T = [0, 7.6, m]; seil(T, [0, f.oben(1), f.laengs(1, 9) - 0.08]); seil(T, [0, f.oben(0) + 0.02, -3.12]); b.beide((s) => { seil(T, [s * 0.98, 0.72, m - 0.15]); b.stab([0, 5.0, m], [s * 0.42, 5.04, m], 0.016, MAST, 'lack', 6); seil([s * 0.42, 5.04, m], [s * 0.98, 0.72, m - 0.15]); }); seil([0, 1.68, -2.3], [0, 0.78, -2.6], 0.012); b.rolle(0.04, 0.07, 'y', 0, 7.86, m, F.birne, 'licht', 10);
  if (fein) { tau(b, 0, y, -1.3, 0.16, '#e8e4d4', 2); b.stab([0.05, y + 0.38, -2.4], [0.75, y + 0.4, -0.3], 0.018, TEAK, 'lack', 7); }
  return b;
}

export function ruder(b) {
  const K = BOOTE.ruder; const { f, D: y } = K; const fein = b.fein; const St = stellen(f, fein ? 18 : 8);
  // geklinkerter Rumpf: Planken überlappen sich
  const q = [0.0, 0.2, 0.36, 0.52, 0.68, 0.84, 1]; haut(b, f, St, q.map((t) => (s) => f.kiel(s) + (f.oben(s) - f.kiel(s)) * t), q.slice(1).map((_, i) => ({ farbe: i === 5 ? W : W, maske: i === 5 ? 'zier' : 'rumpf' })));
  if (fein) for (const t of q.slice(1, -1)) for (const s of [1, -1]) leiste(b, St.map((u) => f.punkt(u, f.kiel(u) + (f.oben(u) - f.kiel(u)) * t, s, -0.002)), s, [[-0.01, -0.012], [0.012, -0.01], [0.001, 0.012], [-0.01, 0.012]], '#7d3228', 'matt', false);
  schanzkleid(b, f, St, y, { innen: '#b98a58', rand: HOLZ, spant: 0, dick: 0.035, breit: 0.075 }); planken(b, f, y, { breite: 0.12, rand: 0.03, farben: ['#b98a58', '#ad7f50'] });
  const st = []; for (let i = 0; i <= 6; i++) { const v = f.kiel(1) + ((f.oben(1) + 0.04 - f.kiel(1)) * i) / 6; st.push([0, v, f.laengs(1, v)]); } b.rohr(st, 0.026, HOLZ, 'lack', 6);
  for (const [z, w] of [[-1.35, 0.3], [-0.35, 0.24], [0.62, 0.24]]) { const x = f.breiteBei(z, 0.3) - 0.03; b.weich(2 * x, 0.035, w, 0.01, 0, 0.3, z, '#c69a63', 'lack'); if (fein) b.beide((s) => b.kiste(0.03, 0.1, 0.05, s * (x - 0.03), 0.25, z, HOLZ, 'lack')); }
  if (fein) for (let z = -1.4; z < 1.3; z += 0.3) { const u = f.bei(z, 9); b.beide((s) => { const a = f.punkt(u, f.oben(u) - 0.04, s, 0.045); const c = f.punkt(u, y + 0.02, s, 0.05); b.stab(a, c, 0.011, HOLZ, 'lack'); }); }
  b.beide((s) => { b.stab([s * 0.34, 0.35, -1.45], [s * 0.26, 0.36, 0.62], 0.02, '#d2a970', 'lack', 7); b.weich(0.12, 0.02, 0.46, 0.008, s * 0.252, 0.362, 0.83, '#d2a970', 'lack', 0, s * -0.04); b.rohr([[s * 0.68, 0.44, -0.1], [s * 0.68, 0.53, -0.14], [s * 0.68, 0.53, -0.04], [s * 0.68, 0.44, -0.08]], 0.008, F.chrom, 'chrom', 5); });
  if (fein) { tau(b, 0, y, 1.0, 0.11, '#e8e4d4', 2); b.dreh([[0.075, 0], [0.095, 0.18], [0.09, 0.18], [0.07, 0.01], [0.001, 0.01]], 'y', 0.25, y, -0.85, '#2f6aa0', 'plastik', 14); }
  return b;
}

export const MODELLE = { kutter, krabbe, kajuet, schlauch, motor, jolle, ruder };
