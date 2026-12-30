import * as THREE from 'three';
import { CURB, whatAt } from './plan.js';
import { signTexture } from '../textures.js';

// Einfahrt zur Tiefgarage der eigenen Wohnung: Öffnung im Sockelbau zwei Achsen neben dem Eingang, dahinter eine
// kurze Rampe, unten das Rolltor. Alles in Koordinaten der Einfahrt: a = Abstand vor der Hauswand (draußen +,
// drinnen −), l = seitlich entlang der Wand. Den Ablauf (Tor, Ampel, Schwarzblende) macht js/tiefgarage.js.

const P0 = [148.385, -27.7158]; // Kante des Sockelbaus (Block 4), in der die Öffnung liegt
const P1 = [155.3575, -29.627];
const LEN = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]);
const RX = (P1[0] - P0[0]) / LEN;
const RZ = (P1[1] - P0[1]) / LEN;

export const EINFAHRT = {
  block: 4,
  x: (P0[0] + P1[0]) / 2, z: (P0[1] + P1[1]) / 2,
  nx: RZ, nz: -RX,      // nach außen zur Straße
  rx: RX, rz: RZ,       // seitlich
  w: 5.6,               // lichte Breite
  tief: 15,             // so weit reicht der Tunnel ins Haus
  tor: 9.6,             // hier hängt das Rolltor
  torH: 2.95,
  fall: 1.5,            // so viel geht es hinunter
  sturz: 3.05,          // lichte Höhe vorne über der Mitte
};
const E = EINFAHRT;
const W2 = E.w / 2;
const sanft = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export const welt = (a, l) => [E.x + E.nx * a + E.rx * l, E.z + E.nz * a + E.rz * l];
export function lage(x, z) {
  const dx = x - E.x; const dz = z - E.z;
  return { a: dx * E.nx + dz * E.nz, l: dx * E.rx + dz * E.rz };
}

/** Höhe der Rampe über der Neigung des Gehwegs: gerundet oben und unten, dazwischen gleichmäßig */
function abfall(a) {
  const b = 2.2; const L = E.tor - 0.9;
  const m = E.fall / (L - b);
  const t = -a;
  if (t <= 0) return 0;
  if (t < b) return (m * t * t) / (2 * b);
  if (t < L - b) return m * (t - b / 2);
  if (t < L) return E.fall - (m * (L - t) ** 2) / (2 * b);
  return E.fall;
}
let kante = null; // Gehweghöhe an der Hauswand: [links, Mitte, rechts]
function rampe(H, a, l) {
  kante ||= [-W2, 0, W2].map((q) => { const [x, z] = welt(0, q); return H(x, z) + CURB; });
  const k = Math.max(-1, Math.min(1, l / W2));
  const y = k < 0 ? kante[1] + (kante[0] - kante[1]) * -k : kante[1] + (kante[2] - kante[1]) * k;
  return y + (kante[1] - y) * sanft(-a / 6) - abfall(a);
}

/** Boden in der Einfahrt oder null (außerhalb). */
export function einfahrtBoden(H, x, z) {
  const dx = x - E.x; const dz = z - E.z;
  if (dx > 20 || dx < -20 || dz > 20 || dz < -20) return null;
  const a = dx * E.nx + dz * E.nz;
  if (a > 0 || a < -E.tief - 0.3) return null;
  const l = dx * E.rx + dz * E.rz;
  return Math.abs(l) > W2 + 0.3 ? null : rampe(H, a, l);
}

/** Platz vor der Einfahrt: hier steht nichts und hier parkt niemand (r = Radius des Dings). */
export function vorEinfahrt(x, z, r = 0) {
  const { a, l } = lage(x, z);
  return a > -2 && a < 11 && Math.abs(l) < W2 + 0.5 + r;
}

/** Grundriss-Ecken der Öffnung auf der Hauswand (links/rechts wie die Kante läuft) und am Ende des Tunnels */
export const ecken = () => [welt(0, -W2), welt(-E.tief, -W2), welt(-E.tief, W2), welt(0, W2)];
/** Ist p→q die Hauskante mit der Einfahrt? */
export const istKante = (p, q) => Math.hypot(p[0] - P0[0], p[1] - P0[1]) < 0.05 && Math.hypot(q[0] - P1[0], q[1] - P1[1]) < 0.05;

/** Bodenflächen: alles außerhalb des Tunnels übrig lassen. half(P, a, b, c): behält a·x + b·z ≥ c */
export function ohneTunnel(P, half) {
  let x0 = Infinity; let x1 = -Infinity; let z0 = Infinity; let z1 = -Infinity;
  for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  if (x1 < E.x - 18 || x0 > E.x + 18 || z1 < E.z - 18 || z0 > E.z + 18) return [P];
  const out = [];
  let rest = P;
  const o = (nx, nz, d) => { // Rand mit Außenrichtung (nx, nz) im Abstand d von der Mitte
    const c = nx * E.x + nz * E.z + d;
    if (rest.length < 3) return;
    const weg = half(rest, nx, nz, c);
    if (weg.length > 2) out.push(weg);
    rest = half(rest, -nx, -nz, -c);
  };
  o(E.nx, E.nz, 0); o(-E.nx, -E.nz, E.tief + 0.3); o(E.rx, E.rz, W2 + 0.3); o(-E.rx, -E.rz, W2 + 0.3); // (30 cm hinter die Tunnelwände, sonst schaut die Kante durch)
  return out;
}

/** Asphalt über den Gehweg bis zum Bordstein: Streifen in Einfahrtsbreite */
export function zufahrt(drape) {
  let b = 4;
  while (b < 9 && whatAt(...welt(b, 0)) !== 1) b += 0.05;
  drape([welt(0, -W2), welt(0, W2), welt(b - 0.24, W2), welt(b - 0.24, -W2)]);
}

/** Unterkante des Sturzes über der Öffnung */
export const sturz = (H) => rampe(H, 0, 0) + E.sturz;

/** Grundriss des Sockelbaus mit dem Tunnel als Kerbe (i = Kante der Einfahrt) */
export function kerbe(P, i) {
  return [...P.slice(0, i + 1), ...ecken(), ...P.slice(i + 1)];
}

const c3 = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const PETROL = '#1d7f7c'; // Leitfarbe der Garage

/** Sichtbare Teile (fest). put(key, material, geometrie) */
export function baueEinfahrt({ put, colliders, renderer, nightLights, licht, H }) {
  const F = { p: [], n: [], c: [] }; // Beton
  const G = { p: [], n: [], c: [] }; // Leuchten
  const ab = (a, l, y) => { const [x, z] = welt(a, l); return [x, y, z]; };
  const quad = (T, p, q, r, s, c, nn = null) => {
    const u = [0, 1, 2].map((k) => q[k] - p[k]); const v = [0, 1, 2].map((k) => s[k] - p[k]);
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n) || 1; n = n.map((k) => k / len);
    let O = [p, q, r, p, r, s];
    if (nn && n[0] * nn[0] + n[1] * nn[1] + n[2] * nn[2] < 0) { n = n.map((k) => -k); O = [p, r, q, p, s, r]; }
    for (const k of O) { T.p.push(...k); T.n.push(...n); T.c.push(...c); }
  };
  // Kasten in a, l, y (Unterkante y0, Oberkante y1)
  const kasten = (T, a0, a1, l0, l1, y0, y1, col) => {
    const c = Array.isArray(col) ? col : c3(col);
    const V = (a, l, y) => ab(a, l, y);
    const N = (a, l, y) => [E.nx * a + E.rx * l, y, E.nz * a + E.rz * l];
    quad(T, V(a1, l0, y0), V(a1, l1, y0), V(a1, l1, y1), V(a1, l0, y1), c, N(1, 0, 0));
    quad(T, V(a0, l0, y0), V(a0, l1, y0), V(a0, l1, y1), V(a0, l0, y1), c, N(-1, 0, 0));
    quad(T, V(a0, l1, y0), V(a1, l1, y0), V(a1, l1, y1), V(a0, l1, y1), c, N(0, 1, 0));
    quad(T, V(a0, l0, y0), V(a1, l0, y0), V(a1, l0, y1), V(a0, l0, y1), c, N(0, -1, 0));
    quad(T, V(a0, l0, y1), V(a1, l0, y1), V(a1, l1, y1), V(a0, l1, y1), c, [0, 1, 0]);
    quad(T, V(a0, l0, y0), V(a1, l0, y0), V(a1, l1, y0), V(a0, l1, y0), c, [0, -1, 0]);
  };
  const R = (a, l) => rampe(H, a, l);
  const unten = R(-E.tief, 0);
  const vorn = sturz(H);
  const torY = unten + E.torH;
  const decke = (a) => (a > -E.tor + 1 ? vorn + (torY + 0.25 - vorn) * Math.max(0, -a / (E.tor - 1)) : torY + 0.25);
  const mal = (c, k) => c.map((v) => v * k);
  const hell = c3('#c9c6be'); const dunkel = c3('#8d8b85'); const boden = c3('#6f6f6e'); const rille = c3('#57585a'); const streif = c3(PETROL);
  // Fahrbahn: Querrillen auf der Schräge
  const N = 48;
  for (let i = 0; i < N; i++) {
    const a0 = (-i * E.tief) / N; const a1 = (-(i + 1) * E.tief) / N;
    const steil = a0 < -0.6 && a1 > -E.tor + 1.2;
    for (let k = 0; k < 4; k++) {
      const l0 = -W2 + (k * E.w) / 4; const l1 = l0 + E.w / 4;
      const teil = (p, q, c) => quad(F, ab(p, l0, R(p, l0)), ab(p, l1, R(p, l1)), ab(q, l1, R(q, l1)), ab(q, l0, R(q, l0)), c, [0, 1, 0]);
      if (steil) { const m = a0 + (a1 - a0) * 0.72; teil(a0, m, boden); teil(m, a1, rille); } else teil(a0, a1, boden);
    }
    // Wände: Sockel dunkel, Leitstreifen, heller Beton; nach unten hin etwas dunkler
    for (const s of [-1, 1]) {
      const l = s * W2; const nn = [-E.rx * s, 0, -E.rz * s];
      const wand = (h0, h1, c) => quad(F, ab(a0, l, h0 === 0 ? R(a0, l) - 0.05 : Math.min(decke(a0), R(a0, l) + h0)), ab(a1, l, h0 === 0 ? R(a1, l) - 0.05 : Math.min(decke(a1), R(a1, l) + h0)), ab(a1, l, h1 ? R(a1, l) + h1 : decke(a1)), ab(a0, l, h1 ? R(a0, l) + h1 : decke(a0)), c, nn);
      wand(0, 0.9, dunkel); wand(0.9, 1.12, streif); wand(1.12, 0, hell);
    }
    quad(F, ab(a0, -W2, decke(a0)), ab(a0, W2, decke(a0)), ab(a1, W2, decke(a1)), ab(a1, -W2, decke(a1)), mal(hell, 0.92), [0, -1, 0]);
  }
  quad(F, ab(-E.tief, -W2, unten), ab(-E.tief, W2, unten), ab(-E.tief, W2, decke(-20)), ab(-E.tief, -W2, decke(-20)), hell, [E.nx, 0, E.nz]);
  // Leuchtbänder entlang der Decke, Bordkante unten an den Wänden
  for (const s of [-1, 1]) {
    for (const [a0, a1] of [[-0.8, -E.tor + 0.6], [-E.tor - 0.6, -E.tief + 0.4]]) {
      const l0 = s * (W2 - 0.42); const l1 = s * (W2 - 0.3);
      quad(F, ab(a0, l0 - s * 0.05, decke(a0) - 0.02), ab(a0, l1 + s * 0.05, decke(a0) - 0.02), ab(a1, l1 + s * 0.05, decke(a1) - 0.02), ab(a1, l0 - s * 0.05, decke(a1) - 0.02), c3('#2b2e33'), [0, -1, 0]);
      quad(G, ab(a0 - 0.05, l0, decke(a0 - 0.05) - 0.03), ab(a0 - 0.05, l1, decke(a0 - 0.05) - 0.03), ab(a1 + 0.05, l1, decke(a1 + 0.05) - 0.03), ab(a1 + 0.05, l0, decke(a1 + 0.05) - 0.03), [1, 0.9, 0.74], [0, -1, 0]);
    }
  }
  // Pfeil und Streifen an der Stirnwand hinter dem Tor
  for (let i = 0; i < 4; i++) {
    const a = -E.tief + 0.012; const l = -1.3 + i * 0.62; const y = unten + 1.4;
    quad(G, ab(a, l, y + 0.68), ab(a, l + 0.26, y + 0.68), ab(a, l + 0.56, y + 0.34), ab(a, l + 0.3, y + 0.34), [0.25, 0.95, 0.88], [E.nx, 0, E.nz]);
    quad(G, ab(a, l + 0.3, y + 0.34), ab(a, l + 0.56, y + 0.34), ab(a, l + 0.26, y), ab(a, l, y), [0.25, 0.95, 0.88], [E.nx, 0, E.nz]);
  }
  // Torrahmen: Kasten für das aufgerollte Tor, Führungsschienen
  const anth = '#2b2e33';
  kasten(F, -E.tor - 0.3, -E.tor + 0.28, -W2, W2, torY - 0.02, torY + 0.3, anth);
  for (const s of [-1, 1]) kasten(F, -E.tor - 0.1, -E.tor + 0.1, s > 0 ? W2 - 0.12 : -W2, s > 0 ? W2 : -W2 + 0.12, unten - 0.05, torY, anth);
  // Rahmen der Öffnung an der Hauswand: dunkle Leibung, darüber ein Vordach mit Lichtkante
  const lo = Math.min(R(0, -W2), R(0, W2)) - 0.3;
  for (const s of [-1, 1]) {
    const l0 = s > 0 ? W2 - 0.02 : -W2 - 0.34; const l1 = s > 0 ? W2 + 0.34 : -W2 + 0.02;
    kasten(F, -0.35, 0.16, l0, l1, lo, vorn + 0.34, anth);
    kasten(F, 0.16, 0.175, s > 0 ? l0 + 0.05 : l1 - 0.1, s > 0 ? l0 + 0.1 : l1 - 0.05, R(0, s * W2) + 0.25, vorn, PETROL);
  }
  kasten(F, -0.35, 0.16, -W2 - 0.34, W2 + 0.34, vorn - 0.04, vorn + 0.34, anth);
  kasten(F, -0.1, 0.75, -W2 - 0.5, W2 + 0.5, vorn + 0.34, vorn + 0.44, '#1f2226');
  kasten(G, 0.7, 0.765, -W2 - 0.45, W2 + 0.45, vorn + 0.355, vorn + 0.425, [1, 0.86, 0.62]);
  // Höhenbalken an zwei Ketten, gelb-schwarz
  for (let i = 0; i < 10; i++) kasten(F, 0.36, 0.44, -W2 + 0.3 + (i * (E.w - 0.6)) / 10, -W2 + 0.3 + ((i + 1) * (E.w - 0.6)) / 10, vorn - 0.12, vorn - 0.02, i % 2 ? '#1b1c1e' : '#e8b923');
  for (const l of [-1.6, 1.6]) kasten(F, 0.39, 0.41, l - 0.01, l + 0.01, vorn - 0.02, vorn + 0.34, '#888d92');
  // Ampelgehäuse rechts an der Wand (die Lichter selbst schaltet tiefgarage.js)
  const amp = { l: W2 + 0.17, y: vorn - 0.75 };
  kasten(F, 0.16, 0.34, amp.l - 0.15, amp.l + 0.15, amp.y - 0.33, amp.y + 0.33, '#15171a');
  for (const o of [0.16, -0.16]) kasten(F, 0.34, 0.42, amp.l - 0.12, amp.l + 0.12, amp.y + o + 0.1, amp.y + o + 0.125, '#15171a');

  const geo = (T) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(T.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(T.c, 3)); return g; };
  // Beton mit Eigenlicht: drinnen brennt immer Licht
  const beton = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  beton.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.4, 0.36, 0.3);'); };
  beton.customProgramCacheKey = () => 'tunnel';
  put('tunnel', beton, geo(F));
  put('tunnelLicht', new THREE.MeshBasicMaterial({ vertexColors: true }), geo(G));
  // Schild über dem Vordach
  const t = signTexture(renderer, 'P  TIEFGARAGE', { bg: '#15191d', fg: '#8ff0e6', glow: '#7feadf', border: PETROL, font: 'bold 60px system-ui, sans-serif' });
  const schild = new THREE.MeshStandardMaterial({ map: t.map, emissive: 0xffffff, emissiveMap: t.emit, emissiveIntensity: 0, roughness: 0.5 });
  nightLights.windows.push({ set emissiveIntensity(v) { schild.emissiveIntensity = 0.55 + v * 0.75; } });
  { const T = { p: [], n: [], c: [] }; const y = vorn + 0.5; kasten(T, 0.02, 0.14, -1.55, 1.55, y, y + 0.78, '#15191d'); put('tunnel', beton, geo(T));
    const [x, z] = welt(0.15, 0); put('tunnelSchild', schild, new THREE.PlaneGeometry(2.96, 0.74).rotateY(Math.atan2(E.nx, E.nz)).translate(x, y + 0.39, z)); }
  licht?.lampe({ x: welt(1.6, 0)[0], y: R(0, 0), z: welt(1.6, 0)[1], rot: Math.atan2(E.nx, E.nz), art: 'laden', r: 5, rl: 5, farbe: [1, 0.88, 0.7], k: 0.8 });

  // Rolltor: Hindernis, solange es zu ist
  const [tx, tz] = welt(-E.tor, 0);
  const ex = Math.abs(E.rx) * W2 + Math.abs(E.nx) * 0.08; const ez = Math.abs(E.rz) * W2 + Math.abs(E.nz) * 0.08;
  const col = { obb: true, cx: tx, cz: tz, ux: E.rx, uz: E.rz, hl: W2, hw: 0.08, minX: tx - ex, maxX: tx + ex, minZ: tz - ez, maxZ: tz + ez, minY: unten - 1, maxY: torY, cam: true };
  colliders.push(col);
  return { ...E, col, unten, torY, vorn, amp, y: R(0, 0), rot: Math.atan2(E.nx, E.nz) };
}
