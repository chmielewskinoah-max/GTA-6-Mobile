import { mulberry32 } from '../textures.js';
import { polyCollider } from '../polybox.js';
import { BLOCKS, CURB, riverDist, RIVER_LINE, RIVER_HW, whatAt } from './plan.js';
import { inPoly, curve, resample, offset, lengths } from './graph.js';
import { shrink, rgb, L, G } from './builder.js';
import { drape, railCollider } from './ground.js';
import { buildParks } from './parks.js';
import { buildCoast } from './coast.js';
import { buildVillas } from './villas.js';

// Besondere Orte der Stadt: Sternplatz, Rathaus, Oper, Kirche, Marktplatz, Klinik, Stadion und die
// Grünflächen. Alles aus dem Baukasten (builder.js), an den Hang angepasst. Was sich bewegt oder
// leuchtet (Uhren, Brunnen), steht nur als Platz in `live` und wird in sightslive.js gebaut.

const TAU = Math.PI * 2;
const STEIN = rgb('#d9d2c2');
const HELL = rgb('#ece7db');
const SAND = rgb('#cdbf9f');
const GRAU = rgb('#a9a69d');
const DUNKEL = rgb('#34383c');
const GRUENSPAN = rgb('#6fa08c');
const GOLD = rgb('#e2b54a');
const HOLZ = rgb('#8a6a48');
const GLAS = rgb('#3a4d59');
const WASSER = rgb('#3f8196');
const HECKE = rgb('#4c7039');
const ROT = rgb('#a8412f');

/** Örtliches Achsenkreuz: p(u, v) mit u entlang rot, v quer dazu (rechts herum) */
export const frame = (cx, cz, rot) => {
  const c = Math.cos(rot); const s = Math.sin(rot);
  const p = (u, v) => [cx + u * c - v * s, cz + u * s + v * c];
  return { cx, cz, rot, c, s, p, rect: (u, v, w, d) => [p(u - w / 2, v - d / 2), p(u + w / 2, v - d / 2), p(u + w / 2, v + d / 2), p(u - w / 2, v + d / 2)] };
};

export function buildSights({ B, bag, house, style, ngon, colliders, H, out, tone, villas }) {
  const R = mulberry32(77);
  const rnd = (a, b) => a + (b - a) * R();
  const pick = (a) => a[(R() * a.length) | 0];
  const ground = (p) => H(p[0], p[1]) + CURB;
  const block = (use) => BLOCKS.find((b) => b.use === use);
  const live = { clocks: [], jets: [], props: [], lamps: [], flags: [], signs: [], places: [], boats: [], beacons: [], wheel: null, beam: null };
  out.sandPalms = []; // Palmen und Bäume mit eigener Höhe
  out.sandTrees = [];
  const V = (p, y) => [p[0], y, p[1]];
  const low = (P) => Math.min(...P.map(ground)) - 0.7;
  const high = (P) => Math.max(...P.map(ground));
  const solid = (P, y0, y1, extra) => colliders.push(polyCollider(P, y0, y1, extra));

  // -------------------------------------------------------------- Bausteine

  /** Körper aus einem Vieleck: glatte Wände (hP) und Deckel */
  function prism(P, y0, y1, color, { key = 'hP', top = true, hit = false } = {}) {
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; const q = P[(i + 1) % P.length];
      B.quad(key, V(q, y0), V(p, y0), V(p, y1), V(q, y1), color);
    }
    if (top) B.cap(P, y1, key, color);
    if (hit) solid(P, y0, y1);
  }
  /** Wände mit Putz oder Fassade */
  function walls(P, y0, y1, o) {
    for (let i = 0; i < P.length; i++) B.wall(P[i], P[(i + 1) % P.length], y0, y1, { off: -1, seed: 2, tint: STEIN, plain: true, layer: L.wand, ...o });
  }
  /** Sockel aus Naturstein bis unter das Gelände, oben begehbar */
  function plinth(P, y, color = STEIN, cap = 'hP') {
    const lo = low(P);
    for (let t = y; t > lo + 0.05; t -= 4.4) walls(P, Math.max(lo, t - 4.4), t, { layer: G.stein[0], off: G.stein[1], tint: color });
    B.cap(P, y, cap, tone(color, 0.92));
    solid(P, lo - 1, y);
  }
  /** Freitreppe: Oberkante bei p(u, v), läuft in Richtung +v hinunter bis zum Boden */
  function stairs(F, u, v, w, y, max = 40) {
    const rise = 0.17; const run = 0.34;
    let n = 0;
    while (n < max && ground(F.p(u, v + (n + 1) * run)) < y - (n + 1) * rise + 0.02) n++;
    for (let i = 0; i < n; i++) {
      const P = F.rect(u, v + (i + 0.5) * run, w, run + 0.02);
      const top = y - (i + 1) * rise;
      const lo = Math.min(...P.map(ground)) - 0.3;
      prism(P, Math.min(lo, top - 0.2), top, i % 2 ? HELL : tone(HELL, 0.95));
      solid(P, lo - 1, top);
    }
    return n * run;
  }
  function columns(F, list, y0, y1, r, color = HELL, seg = 10) {
    for (const [u, v] of list) {
      const [x, z] = F.p(u, v);
      B.cyl(x, z, r * 1.35, r * 1.35, y0, y0 + 0.35, 8, color);
      B.cyl(x, z, r, r * 0.86, y0 + 0.35, y1 - 0.4, seg, color, 'hP', false);
      B.box(x, z, F.c, F.s, r * 2.7, r * 2.7, y1 - 0.4, y1, color, 'hP', true);
      colliders.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, minY: y0 - 1, maxY: y1 });
    }
  }
  /** Bogenfenster auf einer Wand p→q (Außenseite wie bei den Häusern): Rahmen und Scheibe */
  function archWindow(p, q, t, w, y0, y1, { frameCol = HELL, glass = GLAS, lit = true, proud = 0.06 } = {}) {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const ux = (q[0] - p[0]) / l; const uz = (q[1] - p[1]) / l;
    const nx = uz; const nz = -ux;
    const at = (s, d) => [p[0] + ux * (t * l + s) + nx * d, p[1] + uz * (t * l + s) + nz * d];
    const shape = (hw, d, a, b, col, key) => {
      const k = 4; const r = hw; const ys = b - r * 1.35;
      B.quad(key, V(at(hw, d), a), V(at(-hw, d), a), V(at(-hw, d), ys), V(at(hw, d), ys), col);
      for (let i = 0; i < k * 2; i++) {
        const g = (j) => { const an = (j / (k * 2)) * Math.PI; return [Math.cos(an) * hw, ys + Math.sin(an) * r * 1.35]; };
        const [s0, h0] = g(i); const [s1, h1] = g(i + 1);
        B.tri(key, V(at(s0, d), h0), V(at(0, d), ys), V(at(s1, d), h1), col);
      }
    };
    shape(w / 2 + 0.22, proud, y0 - 0.2, y1 + 0.25, frameCol, 'hP');
    shape(w / 2, proud + 0.03, y0, y1, glass, lit ? 'hG' : 'hD');
  }
  /** Spindel zwischen zwei Raumpunkten: dickste Stelle r bei t */
  function spindle(a, b, r, t, color, seg = 6) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d); for (let i = 0; i < 3; i++) d[i] /= l;
    const e = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const n1 = cr(d, e); const m = Math.hypot(...n1); for (let i = 0; i < 3; i++) n1[i] /= m; const n2 = cr(d, n1);
    const ring = (j) => { const w = (j / seg) * TAU; return [0, 1, 2].map((i) => a[i] + d[i] * l * t + (n1[i] * Math.cos(w) + n2[i] * Math.sin(w)) * r); };
    for (let j = 0; j < seg; j++) { const p = ring(j); const q = ring(j + 1); const c = tone(color, 0.94 + 0.12 * (j % 2)); B.tri('hP', a, q, p, c); B.tri('hP', b, p, q, c); }
  }
  /** Zeltdach oder Turmhelm über einem Vieleck */
  function spire(P, y, h, color, key = 'hT', cx = 0, cz = 0) {
    if (!cx) { for (const p of P) { cx += p[0] / P.length; cz += p[1] / P.length; } }
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; const q = P[(i + 1) % P.length];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2.4;
      B.tri(key, V(q, y), V(p, y), [cx, y + h, cz], color, [0, 0, l, 0, l / 2, h / 2.4]);
    }
  }
  /** Kuppel mit Laterne */
  function dome(cx, cz, r, y, h, color, { seg = 20, rings = 7, key = 'hP', from = 0 } = {}) {
    for (let j = 0; j < rings; j++) {
      const a0 = from + (j / rings) * (Math.PI / 2 - from); const a1 = from + ((j + 1) / rings) * (Math.PI / 2 - from);
      for (let i = 0; i < seg; i++) {
        const b0 = (i / seg) * TAU; const b1 = ((i + 1) / seg) * TAU;
        const g = (a, b) => [cx + Math.cos(b) * Math.cos(a) * r, y + (Math.sin(a) - Math.sin(from)) * h, cz + Math.sin(b) * Math.cos(a) * r];
        const c = i % 2 ? color : tone(color, 0.93);
        if (j < rings - 1) B.quad(key, g(a0, b1), g(a0, b0), g(a1, b0), g(a1, b1), c);
        else B.tri(key, g(a0, b1), g(a0, b0), g(a1, b0), c);
      }
    }
  }
  /** Weg auf dem Boden (geschwungen), P = Punkte */
  function path(pts, w, { closed = false, key = 'cPath', s = 4, dy = 0.03, smooth = true } = {}) {
    const P = smooth ? resample(curve(pts, closed), 3) : pts;
    if (closed && P.length > 2) P.push(P[0]);
    const A = offset(P, -w / 2); const C = offset(P, w / 2);
    for (let i = 0; i + 1 < P.length; i++) drape(bag, key, [A[i], A[i + 1], C[i + 1], C[i]], CURB + dy, s);
    return P;
  }
  const disc = (cx, cz, r, key, s, dy = 0.03, n = 28) => drape(bag, key, ngon(cx, cz, r, n), CURB + dy, s);
  /** Hecke oder niedrige Mauer entlang einer Linie */
  function hedge(P, h = 0.7, w = 0.6, col = HECKE, key = 'hP', hit = true) {
    for (let i = 0; i + 1 < P.length; i++) {
      const p = P[i]; const q = P[i + 1];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l < 0.3) continue;
      const y0 = Math.min(ground(p), ground(q)); const y1 = Math.max(ground(p), ground(q)) + h;
      B.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (q[0] - p[0]) / l, (q[1] - p[1]) / l, l + 0.04, w, y0 - 0.3, y1, tone(col, rnd(0.92, 1.08)), key);
      if (hit) railCollider(colliders, p, q, y0, y0, y1 - y0, { hw: w / 2 });
    }
  }
  /** Wasserbecken mit Rand; Fontänen: [Winkelzahl, Radius, Höhe, Neigung] */
  function basin(P, y, h, jets = []) {
    const lo = low(P);
    const I = shrink(P, 0.55);
    prism(P, lo, y + h, STEIN, { top: false });
    for (let i = 0; i < P.length; i++) {
      const j = (i + 1) % P.length;
      B.quad('hP', V(P[j], y + h), V(P[i], y + h), V(I[i], y + h), V(I[j], y + h), HELL);
      B.quad('hP', V(I[i], y), V(I[j], y), V(I[j], y + h), V(I[i], y + h), STEIN);
    }
    B.cap(I, y + h - 0.16, 'hW', WASSER);
    solid(P, lo - 1, y + h);
    for (const j of jets) live.jets.push({ y: y + h - 0.16, ...j });
  }
  const bench = (x, z, rot) => live.props.push(['bench', x, z, rot, ground([x, z])]);
  const prop = (t, x, z, rot = 0) => live.props.push([t, x, z, rot, ground([x, z])]);
  const lamp = (x, z, rot = 0) => live.lamps.push([x, z, rot, ground([x, z]), 1]);
  const tree = (x, z, s = 1) => out.trees.push([x, z, s]);
  const place = (id, name, x, z, icon) => live.places.push({ id, name, x, z, icon });
  /** Bänke, Laternen und Bäume entlang eines Weges */
  function dress(P, w, { step = 12, lampEvery = 2, trees = true, ok = () => true } = {}) {
    const Ls = lengths(P); const len = Ls[Ls.length - 1];
    let k = 0;
    for (let s = step / 2; s < len; s += step, k++) {
      let i = 0;
      while (i < P.length - 2 && Ls[i + 1] < s) i++;
      const a = P[i]; const b = P[i + 1]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const tx = (b[0] - a[0]) / l; const tz = (b[1] - a[1]) / l;
      const side = k % 2 ? 1 : -1;
      const q = (d) => [a[0] - tz * d * side, a[1] + tx * d * side];
      if (k % lampEvery === 0) { const p = q(w / 2 + 0.45); if (ok(p[0], p[1])) lamp(p[0], p[1], 0); } else {
        const p = q(w / 2 + 0.55);
        if (ok(p[0], p[1])) bench(p[0], p[1], Math.atan2(tz * side, -tx * side));
      }
      if (trees) { const p = q(-(w / 2 + rnd(2.2, 4.2))); if (ok(p[0], p[1])) tree(p[0], p[1], rnd(0.8, 1.25)); }
    }
  }

  const kit = { B, bag, colliders, H, R, rnd, pick, ground, low, high, V, prism, walls, plinth, stairs, columns, archWindow, spire, dome, path, disc, hedge, basin, bench, prop, lamp, tree, place, dress, solid, live, house, style, ngon, tone, out, frame };

  B.auto = true;
  // -------------------------------------------------------------- Sternplatz
  {
    const b = block('sternplatz');
    B.at(b.cx, b.cz);
    const { x, z } = { x: 230, z: -60 };
    const y = high(ngon(x, z, 9, 8));
    // großer Stern im Pflaster
    const star = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU - Math.PI / 2; const r = i % 2 ? 11.5 : 21; star.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); }
    for (let i = 0; i < 16; i += 2) { const p = star[i]; const a = star[(i + 15) % 16]; const c = star[(i + 1) % 16]; drape(bag, i % 4 ? 'cSet' : 'cYard', [a, p, c], CURB + 0.03, 2.6); }
    disc(x, z, 11.6, 'cSet', 2.6, 0.034, 32);
    // Brunnen, Säule mit goldenem Stern
    basin(ngon(x, z, 8.6, 28), y, 0.55, [{ x, z, n: 14, r: 6.4, h: 3.2, dir: -1 }, { x, z, n: 10, r: 2.9, h: 1.7, dir: 1 }]);
    const oct = (r, y0, y1, c) => prism(ngon(x, z, r, 8, 0.39), y0, y1, c);
    oct(2.6, y - 0.4, y + 1.1, STEIN); oct(2.1, y + 1.1, y + 1.5, HELL); oct(1.5, y + 1.5, y + 3.6, STEIN); oct(1.75, y + 3.6, y + 3.95, HELL);
    B.cyl(x, z, 0.95, 0.72, y + 3.95, y + 19, 14, HELL, 'hP', false);
    B.cyl(x, z, 0.75, 1.25, y + 19, y + 19.7, 14, HELL);
    B.cyl(x, z, 0.98, 0.98, y + 8.2, y + 8.5, 14, GOLD, 'hP', false);
    B.cyl(x, z, 0.62, 0.2, y + 19.7, y + 21, 10, GOLD);
    solid(ngon(x, z, 2.6, 8, 0.39), y - 2, y + 20);
    const sy = y + 23.4;
    for (let i = 0; i < 16; i++) { // achtzackiger Stern aus zwei Pyramiden je Zacke
      const a0 = (i / 16) * TAU; const a1 = ((i + 1) / 16) * TAU;
      const g = (a, k) => { const r = k % 2 ? 1.05 : k % 4 ? 2.0 : 2.7; return [x + Math.cos(a) * r, sy + Math.sin(a) * r, z]; };
      const p = g(a0, i); const q = g(a1, i + 1);
      B.tri('hP', p, q, [x, sy, z + 0.55], i % 2 ? GOLD : tone(GOLD, 0.86));
      B.tri('hP', q, p, [x, sy, z - 0.55], i % 2 ? tone(GOLD, 0.86) : GOLD);
    }
    // Blumenbeete zwischen den Zugängen
    for (let q = 0; q < 8; q++) {
      const a = (q / 8) * TAU + TAU / 16;
      const arc = (r) => Array.from({ length: 6 }, (_, i) => { const t = a - 0.26 + (i / 5) * 0.52; return [x + Math.cos(t) * r, z + Math.sin(t) * r]; });
      const bed = [...arc(15.2).reverse(), ...arc(18.6)];
      if (q % 2) { drape(bag, 'cLawn', bed.reverse(), CURB + 0.05, 5); hedge(arc(15.2), 0.4, 0.5); hedge(arc(18.6), 0.4, 0.5); for (let i = 0; i < 9; i++) { const t = a + rnd(-0.22, 0.22); const r = rnd(15.9, 18); const p = [x + Math.cos(t) * r, z + Math.sin(t) * r]; B.cyl(p[0], p[1], 0.36, 0.1, ground(p), ground(p) + 0.42, 6, rgb(pick(['#e0566a', '#f2c14b', '#f4f1ea', '#c86fb0']))); } } else {
        const p = [x + Math.cos(a) * 17, z + Math.sin(a) * 17];
        bench(p[0], p[1], Math.atan2(-Math.cos(a), -Math.sin(a)));
        lamp(x + Math.cos(a + 0.17) * 17, z + Math.sin(a + 0.17) * 17);
      }
    }
    place('sternplatz', 'Sternplatz', x, z, '⭐');
  }

  // -------------------------------------------------------------- Rathaus
  {
    const nrm = [0.38, 0.925];                   // von der Hauptallee ins Blockinnere
    const rot = Math.atan2(0.38, -0.925) + 0; // u zeigt nach Westen, v nach außen (zur Allee)
    void rot;
    const F = frame(91 + nrm[0] * 21, -7 + nrm[1] * 21, Math.atan2(0.38, -0.925)); // +v = zur Hauptallee
    B.at(F.cx, F.cz);
    const y = high([F.p(-19, 7), F.p(19, 7), F.p(0, 9)]) + 1.0;
    // front muss die erste Kante sein: Umlauf mit Außenseite zur Allee
    const lotP = (u, v, w, d) => { const Q = F.rect(u, v, w, d); return [Q[2], Q[3], Q[0], Q[1]]; };
    const st = { ...style('altbau'), tint: rgb('#e3d7bb'), trim: HELL, roof: 'sattel', hip: 6, free: true, pitch: 0.5, tiles: rgb('#6d8f83'), corner: 'zu', erker: false, balcony: null, dormers: true, g: 'sockel', gh2: 'sockel' };
    house(lotP(0, 0, 40, 15), ['front', 'hof', 'hof', 'hof'], { ...st, y, floors: 3, door: null });
    for (const s of [-1, 1]) house(lotP(s * 14.5, -15.5, 11, 16), ['hof', 'hof', 'hof', 'hof'], { ...st, y, floors: 2, dormers: false });
    // Vorhalle mit Säulen und Giebel
    const base = F.rect(0, 9.6, 17, 4.6);
    plinth(base, y);
    columns(F, [-7.2, -4.4, -1.6, 1.6, 4.4, 7.2].map((u) => [u, 11]), y, y + 6.6, 0.5);
    prism(F.rect(0, 9.7, 17.2, 4.8), y + 6.6, y + 7.7, HELL);
    B.under(F.rect(0, 9.7, 17.2, 4.8), y + 6.6, tone(HELL, 0.8));
    { const Q = F.rect(0, 9.7, 17.6, 5.2); const a = Q[3]; const b2 = Q[2]; const m = F.p(0, 12.3); const n = F.p(0, 7.1); const h = y + 7.7;
      B.tri('hP', V(a, h), V(b2, h), V(m, h + 2.7), HELL);
      B.quad('hP', V(Q[0], h), V(a, h), V(m, h + 2.7), V(n, h + 2.7), rgb('#6d8f83'));
      B.quad('hP', V(b2, h), V(Q[1], h), V(n, h + 2.7), V(m, h + 2.7), rgb('#6d8f83'));
      const c = F.p(0, 12.36); B.cyl(c[0], c[1], 0.5, 0.5, h + 0.55, h + 1.55, 12, GOLD, 'hP'); }
    for (const u of [-5.8, -3, 0, 3, 5.8]) archWindow(F.p(-20, 7.5), F.p(20, 7.5), (u + 20) / 40, u ? 1.5 : 2.2, y + 0.05, y + (u ? 3.7 : 4.4), { glass: u ? GLAS : rgb('#4a3524'), lit: !!u, proud: -0.06 });
    stairs(F, 0, 11.9, 15, y);
    // Uhrturm mit Kupferhaube
    const T = (w) => F.rect(0, 1, w, w);
    const yt = y + 13;
    walls(T(8), yt, yt + 13, { tint: rgb('#e3d7bb') });
    B.ledge(T(8), yt + 4.4, 0.35, 0.3, HELL); B.ledge(T(8), yt + 12.6, 0.6, 0.55, HELL);
    for (let i = 0; i < 4; i++) { const p = T(8)[i]; const q = T(8)[(i + 1) % 4]; for (const t of [0.3, 0.7]) archWindow(p, q, t, 0.9, yt + 1.4, yt + 3.8, { proud: 0.05 }); const cx = (p[0] + q[0]) / 2; const cz = (p[1] + q[1]) / 2; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); live.clocks.push({ x: cx + ((q[1] - p[1]) / l) * 0.12, y: yt + 8.9, z: cz - ((q[0] - p[0]) / l) * 0.12, rot: Math.atan2(q[1] - p[1], -(q[0] - p[0])), r: 2.7 }); }
    const oc = (r) => ngon(...F.p(0, 1), r, 8, F.rot + Math.PI / 8);
    B.cap(T(8.2), yt + 13.2, 'hP', HELL);
    walls(oc(3.3), yt + 13.2, yt + 18, { tint: HELL });
    for (let i = 0; i < 8; i++) archWindow(oc(3.3)[i], oc(3.3)[(i + 1) % 8], 0.5, 1.1, yt + 14, yt + 17.2, { proud: 0.05 });
    B.ledge(oc(3.3), yt + 17.8, 0.4, 0.4, HELL);
    dome(...F.p(0, 1), 3.5, yt + 18.2, 4.2, GRUENSPAN, { seg: 16, rings: 5 });
    B.cyl(...F.p(0, 1), 0.55, 0.45, yt + 22.2, yt + 24, 8, GRUENSPAN); B.cyl(...F.p(0, 1), 0.7, 0.03, yt + 24, yt + 29, 8, GRUENSPAN); B.cyl(...F.p(0, 1), 0.24, 0.24, yt + 26.6, yt + 27, 8, GOLD);
    solid(T(8), yt - 4, yt + 18);
    // Vorplatz: Beete, Fahnen, Bänke
    for (const s of [-1, 1]) {
      drape(bag, 'cLawn', F.rect(s * 15, 14.6, 11, 5), CURB + 0.04, 5);
      hedge([F.p(s * 9.6, 12.1), F.p(s * 9.6, 17.1), F.p(s * 20.4, 17.1)], 0.5, 0.5);
      tree(...F.p(s * 13, 14.6), 0.75); tree(...F.p(s * 18, 14.6), 0.75);
      for (const u of [8.6, 10.6, 12.6]) { const p = F.p(s * u, 18.6); live.flags.push({ x: p[0], z: p[1], y: ground(p), h: 9 }); }
    }
    // Garten hinter dem Haus
    drape(bag, 'cLawn', F.rect(0, -13, 17, 9), CURB + 0.03, 5);
    for (const [u, v] of [[-5, -13], [5, -13], [0, -19], [-16, -28], [-5, -30], [7, -29], [17, -27]]) if (inPoly(block('rathaus').inner, ...F.p(u, v))) tree(...F.p(u, v), rnd(0.8, 1.1));
    place('rathaus', 'Rathaus', F.cx, F.cz, '🏛️');
  }

  // -------------------------------------------------------------- Oper
  {
    const b = block('oper');
    const F = frame(101, -140, -0.12); // +v = nach Süden zum Platz
    B.at(F.cx, F.cz);
    const y = 5.1;
    const c = F.p(0, 0);
    const r = 19;
    plinth(ngon(c[0], c[1], 24.5, 40), y, HELL);
    // Bühnenhaus
    // Bühnenhaus hinten mit schrägen Ecken: davor läuft die Kreuzung im Bogen vorbei, der Gehweg bleibt frei
    const S = [[-8.3, -27.5], [8.3, -27.5], [13.5, -22.3], [13.5, -10.5], [-13.5, -10.5], [-13.5, -22.3]].map(([u, v]) => F.p(u, v));
    for (let t = y; t < y + 23; t += 6) walls(S, t, Math.min(t + 6, y + 23), { tint: rgb('#cfc3ab') });
    walls(S, low(S), y, { layer: G.stein[0], off: G.stein[1] });
    B.ledge(S, y + 22.2, 0.8, 0.5, HELL); B.cap(S, y + 23); B.parapet(S, y + 23, 0.7, HELL);
    for (const e of [0, 1, 2, 4, 5]) for (const t of e === 0 ? [0.125, 0.375, 0.625, 0.875] : e % 4 === 1 ? [0.5] : [0.25, 0.75]) archWindow(S[e], S[(e + 1) % 6], t, 1.5, y + 2, y + 6, { lit: false });
    solid(S, low(S), y + 23.7);
    // runder Saal mit Glasfoyer, Säulenkranz und Kuppel
    const drum = ngon(c[0], c[1], r, 36, F.rot);
    walls(drum, y, y + 9, { plain: false, layer: G.lobby[0], off: G.lobby[1], tint: HELL, n: 1, kind: 1 });
    walls(drum, y + 4.5, y + 9.2, { tint: rgb('#d9cdb4') });
    for (let i = 0; i < 36; i++) archWindow(drum[i], drum[(i + 1) % 36], 0.5, 1.5, y + 5.2, y + 8.4, { proud: 0.05 });
    const col = []; for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU + TAU / 60; const u = Math.cos(a) * 22.6; const v = Math.sin(a) * 22.6; if (v > -13) col.push([u, v]); }
    columns(F, col, y, y + 9.2, 0.52);
    prism(ngon(c[0], c[1], 23.9, 40), y + 9.2, y + 10.5, HELL);
    B.under(ngon(c[0], c[1], 23.9, 40), y + 9.2, tone(HELL, 0.78));
    walls(ngon(c[0], c[1], 17, 32), y + 10.5, y + 15, { tint: rgb('#d9cdb4') });
    for (let i = 0; i < 32; i += 2) { const Q = ngon(c[0], c[1], 17, 32); archWindow(Q[i], Q[i + 1], 0.5, 1.3, y + 11.4, y + 14, { proud: 0.05 }); }
    B.ledge(ngon(c[0], c[1], 17, 32), y + 14.6, 0.6, 0.6, HELL);
    dome(c[0], c[1], 17.2, y + 15.2, 9.5, GRUENSPAN, { seg: 32, rings: 7 });
    B.cyl(c[0], c[1], 2.2, 2.0, y + 24, y + 27, 12, HELL); dome(c[0], c[1], 2.2, y + 27, 1.9, GOLD, { seg: 12, rings: 3 }); B.cyl(c[0], c[1], 0.1, 0.02, y + 28.8, y + 32, 6, GOLD);
    solid(drum, y - 1, y + 9.2); solid(ngon(c[0], c[1], 23.9, 24), y + 9.2, y + 10.5); solid(ngon(c[0], c[1], 17, 20), y + 10, y + 16);
    // Freitreppe zum Opernplatz
    stairs(F, 0, 23.6, 26, y);
    // Platz mit Spiegelbecken und Alleen
    const P0 = F.p(0, 34);
    const E = [99, -46];
    const pl = resample([P0, [92, -80], [85, -60], [83, -44]], 4);
    void pl; void E;
    const pool = [[76, -84], [92, -86], [97, -62], [81, -58]];
    const py = high(pool);
    basin(pool, py, 0.45, [0.2, 0.5, 0.8].map((t) => ({ x: 84 + 5 * (t - 0.5), z: -85 + 25 * t, n: 9, r: 1.5, h: 2.6, dir: 1 })));
    for (const [side, dx] of [[-1, -7], [1, 7]]) for (let i = 0; i < 5; i++) {
      const t = i / 4; const x = 84 + 5 * t + (side < 0 ? -8 : 8) + dx * 0.55; const z = -90 + 36 * t;
      if (!inPoly(b.inner, x, z) || riverDist(x, z) < 17) continue;
      tree(x, z, rnd(0.8, 0.95));
      const bx = x - side * 3.2; const bz = z + 4; if (i < 4) { bench(bx, bz, side * -Math.PI / 2); if (i % 2) lamp(x - side * 3.2, z); }
    }
    for (const [x, z] of [[70, -112], [68, -98], [132, -170], [128, -182], [78, -164], [119, -112], [112, -96]]) if (inPoly(shrink(b.inner, 2), x, z)) tree(x, z, rnd(0.8, 1.1));
    for (const u of [-16, 16]) { const p = F.p(u, 26.5); prop('saeule', p[0], p[1]); }
    place('oper', 'Oper', c[0], c[1], '🎭');
  }

  // -------------------------------------------------------------- Stadtkirche
  {
    const F = frame(5, 267, Math.atan2(-8, 38)); // u: von Westen (Turm) nach Osten (Chor)
    B.at(F.cx, F.cz);
    const y = Math.max(ground(F.p(-19, 0)), ground(F.p(-17, 8)), ground(F.p(-17, -8))) + 0.1;
    const stone = rgb('#cbbd9e');
    const hull = [F.p(-14, -8), F.p(14, -8), F.p(20, -4.5), F.p(20, 4.5), F.p(14, 8), F.p(-14, 8)];
    const lo = low(hull);
    for (let t = y; t > lo; t -= 4.4) walls(hull, Math.max(lo, t - 4.4), t, { layer: G.stein[0], off: G.stein[1], tint: stone });
    walls(hull, y, y + 11, { tint: stone });
    B.ledge(hull, y + 10.6, 0.5, 0.35, HELL); B.ledge(hull, y - 0.1, 0.35, 0.25, HELL);
    // Strebepfeiler und hohe Fenster
    for (const s of [-1, 1]) {
      const a = F.p(-14, s * 8); const q = F.p(14, s * 8);
      for (let i = 0; i < 5; i++) { const t = (i + 0.5) / 5; if (s < 0) archWindow(a, q, t, 1.7, y + 2, y + 8.8, { frameCol: HELL, glass: rgb('#5a4a7c') }); else archWindow(q, a, t, 1.7, y + 2, y + 8.8, { frameCol: HELL, glass: rgb('#7c4a4a') }); }
      for (let i = 0; i <= 5; i++) { const p = F.p(-14 + i * 5.6, s * 8.6); const g = ground(p) - 0.8; B.box(p[0], p[1], F.c, F.s, 0.9, 1.3, g, y + 6.5, tone(stone, 0.95)); const p2 = F.p(-14 + i * 5.6, s * 8.35); B.box(p2[0], p2[1], F.c, F.s, 0.8, 0.8, y + 6.5, y + 9.2, tone(stone, 0.95)); }
    }
    archWindow(F.p(14, -8), F.p(20, -4.5), 0.5, 1.4, y + 2, y + 8.6, { glass: rgb('#4a6a7c') }); archWindow(F.p(20, -4.5), F.p(20, 4.5), 0.5, 2, y + 2, y + 8.8, { glass: rgb('#8a5a3c') }); archWindow(F.p(20, 4.5), F.p(14, 8), 0.5, 1.4, y + 2, y + 8.6, { glass: rgb('#4a6a7c') });
    // steiles Dach
    const ridge = y + 21; const tile = rgb('#7d4636'); const e = y + 11.1;
    const O = [F.p(-14, -8.6), F.p(14.2, -8.6), F.p(20.6, -4.8), F.p(20.6, 4.8), F.p(14.2, 8.6), F.p(-14, 8.6)]; const r0 = F.p(-14, 0); const r1 = F.p(12.5, 0);
    const sl = Math.hypot(8.6, 10) / 2.4;
    B.quad('hT', V(O[1], e), V(O[0], e), V(r0, ridge), V(r1, ridge), tile, [0, 0, 11.7, 0, 11.7, sl, 0.7, sl]);
    B.quad('hT', V(O[5], e), V(O[4], e), V(r1, ridge), V(r0, ridge), tile, [0, 0, 11.7, 0, 11, sl, 0, sl]);
    for (const [i, j] of [[1, 2], [2, 3], [3, 4]]) { const l = Math.hypot(O[j][0] - O[i][0], O[j][1] - O[i][1]) / 2.4; B.tri('hT', V(O[j], e), V(O[i], e), V(r1, ridge), tile, [0, 0, l, 0, l / 2, sl]); }
    { const p = F.p(9, 0); B.cyl(p[0], p[1], 0.7, 0.6, ridge - 0.6, ridge + 1.6, 8, HOLZ); B.cyl(p[0], p[1], 0.95, 0.02, ridge + 1.6, ridge + 7, 8, GRUENSPAN); } // Dachreiter
    solid(hull, lo - 1, y + 11, { roof: (x, z) => { const v = -(x - F.cx) * F.s + (z - F.cz) * F.c; return e + Math.max(0, 9.9 * (1 - Math.abs(v) / 8.6)); } });
    // Turm
    const T = (w) => F.rect(-18, 0, w, w);
    const tl = low(T(8.4));
    walls(T(8.4), tl, y, { layer: G.stein[0], off: G.stein[1], tint: stone });
    for (let t = y; t < y + 30; t += 6) walls(T(8.4), t, t + 6, { tint: stone });
    for (const h of [9, 18.4, 29.4]) B.ledge(T(8.4), y + h, 0.45, 0.32, HELL);
    for (const [u, v] of [[-22.2, -4.2], [-22.2, 4.2], [-13.8, -4.2], [-13.8, 4.2]]) { const p = F.p(u, v); B.box(p[0], p[1], F.c, F.s, 1.3, 1.3, y - 3, y + 25, tone(stone, 0.95)); const S = [p[0] - 0.6, p[1] - 0.6]; void S; B.cyl(p[0], p[1], 0.75, 0.02, y + 25, y + 28, 4, tone(stone, 0.9)); }
    for (let i = 0; i < 4; i++) {
      const p = T(8.4)[i]; const q = T(8.4)[(i + 1) % 4]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      for (const t of [0.32, 0.68]) archWindow(p, q, t, 1.25, y + 20.2, y + 26, { glass: DUNKEL, lit: false });
      if (i !== 1) archWindow(p, q, 0.5, 1.2, y + 11, y + 14.5, {});
      live.clocks.push({ x: (p[0] + q[0]) / 2 + ((q[1] - p[1]) / l) * 0.1, y: y + 16.6 + (i === 1 ? 0 : 0), z: (p[1] + q[1]) / 2 - ((q[0] - p[0]) / l) * 0.1, rot: Math.atan2(q[1] - p[1], -(q[0] - p[0])), r: 1.35 });
      // Giebel über jeder Turmseite
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; B.tri('hP', V(q, y + 30), V(p, y + 30), V(m, y + 34), stone);
    }
    { const Q = T(8.4); const oct = Q.flatMap((p, i) => [p, [(p[0] + Q[(i + 1) % 4][0]) / 2, (p[1] + Q[(i + 1) % 4][1]) / 2]]); const top = [F.p(-18, 0)[0], y + 52, F.p(-18, 0)[1]];
      for (let i = 0; i < 8; i++) { const p = oct[i]; const q = oct[(i + 1) % 8]; const hp = i % 2 ? y + 34 : y + 30; const hq = i % 2 ? y + 30 : y + 34; B.tri('hT', V(q, hq), V(p, hp), top, rgb('#55606a'), [0, 0, 1.8, 0, 0.9, 9]); } }
    { const p = F.p(-18, 0); B.cyl(p[0], p[1], 0.3, 0.3, y + 51.6, y + 52.1, 8, GOLD); B.box(p[0], p[1], F.c, F.s, 0.14, 0.14, y + 52, y + 54.4, GOLD); B.box(p[0], p[1], -F.s, F.c, 1.3, 0.14, y + 53.3, y + 53.5, GOLD); }
    solid(T(8.4), tl - 1, y + 33);
    // Portal im Turm
    archWindow(T(8.4)[3], T(8.4)[0], 0.5, 2.6, y + 0.02, y + 5.2, { glass: rgb('#5a3a26'), lit: false, proud: 0.12 }); archWindow(T(8.4)[3], T(8.4)[0], 0.5, 2.2, y + 7, y + 10, { glass: rgb('#8a5a7c'), proud: 0.1 });
    const FW = frame(F.cx, F.cz, F.rot + Math.PI / 2); // v zeigt nach Westen
    prism(FW.rect(0, 23, 5, 1.7), y - 2.5, y, HELL, { hit: true }); stairs(FW, 0, 23.85, 5, y);
    const inb = shrink(block('kirche').inner, 2);
    for (const [x, z] of [[-14, 290], [0, 290], [14, 286], [27, 280], [25, 246], [12, 244], [-4, 251], [30, 289]]) if (inPoly(inb, x, z)) tree(x, z, rnd(0.75, 1));
    for (const [x, z, r] of [[-8, 286, 0.2], [7, 283, 0.2]]) bench(x, z, Math.PI - r);
    lamp(-15.5, 262); lamp(-13, 283); lamp(20, 284);
    place('kirche', 'Stadtkirche', F.cx, F.cz, '⛪');
  }

  // -------------------------------------------------------------- Marktplatz
  {
    const b = block('markt');
    B.at(b.cx, b.cz);
    const x = -51; const z = 285;
    const y = high(ngon(x, z, 4.4, 8));
    disc(x, z, 7.6, 'cSlab', 3, 0.03, 24);
    basin(ngon(x, z, 4.2, 8, 0.39), y, 0.75, [{ x, z, n: 8, r: 2.6, h: 1.1, dir: 1, y0: 2.6 }]);
    prism(ngon(x, z, 0.75, 8), y, y + 2.2, STEIN); B.cyl(x, z, 0.5, 1.5, y + 2.2, y + 2.65, 14, HELL); B.cyl(x, z, 0.3, 0.24, y + 2.65, y + 4.4, 8, STEIN); B.cyl(x, z, 0.55, 0.3, y + 4.4, y + 4.6, 8, HELL);
    // Bronzefigur: Kranich mit erhobenen Flügeln
    {
      const top = y + 4.6; const at = (u, h, w = 0) => [x + u, top + h, z + w];
      spindle(at(-0.95, 1.05), at(0.6, 1.35), 0.27, 0.62, GRUENSPAN); spindle(at(0.45, 1.3), at(0.85, 2.25), 0.1, 0.25, GRUENSPAN); spindle(at(0.72, 2.2), at(1.2, 2.24), 0.11, 0.3, GRUENSPAN); spindle(at(1.1, 2.24), at(1.62, 2.16), 0.045, 0.1, GOLD);
      for (const k of [-1, 1]) {
        spindle(at(0.02, 0, k * 0.1), at(-0.05, 1.2, k * 0.12), 0.05, 0.5, GRUENSPAN);
        const w = [at(0.35, 1.45, k * 0.15), at(-0.45, 1.35, k * 0.15), at(-1.0, 2.7, k * 1.25), at(-0.35, 2.95, k * 1.35)]; const c = tone(GRUENSPAN, 1.12);
        B.quad('hP', w[0], w[1], w[2], w[3], c); B.quad('hP', w[1], w[0], w[3], w[2], tone(c, 0.85));
      }
    }
    // Marktstände in zwei Reihen
    const colors = ['#b5483a', '#3f7a58', '#d9a53a', '#3a6a8c', '#8c4a6e'].map(rgb);
    let k = 0;
    const Q = shrink(b.inner, 4.6);
    for (const [cx, cz, rot] of [[-64, 273, 0.3], [-64, 281, 0], [-64, 290, 0], [-63, 299, -0.2], [-37, 268, -0.2], [-37, 277, 0.1], [-35.5, 291, 0.15], [-52, 300.5, 1.6], [-44, 299.5, 1.6], [-52, 270, 1.5]]) {
      if (!inPoly(Q, cx, cz)) continue;
      const S = frame(cx, cz, rot + Math.PI / 2);
      const g = high(S.rect(0, 0, 3.4, 2)); const c = colors[k++ % 5]; const face = cx < -51 ? -1 : 1; // Theke zur Platzmitte
      const P = S.rect(0, 0, 3.4, 1.6);
      prism(P, low(P), g + 0.95, HOLZ); prism(S.rect(0, 0, 3.6, 1.9), g + 0.95, g + 1.02, tone(HOLZ, 1.25)); solid(P, g - 1, g + 1.02);
      for (const [u, v] of [[-1.7, -1.1], [1.7, -1.1], [-1.7, 1.1], [1.7, 1.1]]) { const p = S.p(u, v); B.cyl(p[0], p[1], 0.05, 0.05, g - 0.4, g + (v * face < 0 ? 2.25 : 2.6), 5, HOLZ); }
      for (let i = 0; i < 6; i++) { // gestreiftes Dach
        const u0 = -2 + (i * 4) / 6; const u1 = u0 + 4 / 6; const cc = i % 2 ? HELL : c; const a = -1.5 * face; const m = 1.5 * face;
        const A = V(S.p(u0, a), g + 2.15); const B2 = V(S.p(u1, a), g + 2.15); const C = V(S.p(u1, m), g + 2.85); const D = V(S.p(u0, m), g + 2.85);
        if (face > 0) { B.quad('hP', A, B2, C, D, tone(cc, 0.75)); B.quad('hP', B2, A, D, C, cc); } else { B.quad('hP', B2, A, D, C, tone(cc, 0.75)); B.quad('hP', A, B2, C, D, cc); }
      }
      for (let i = 0; i < 8; i++) { const p = S.p(-1.4 + (i % 4) * 0.93, i < 4 ? -0.4 : 0.4); B.cyl(p[0], p[1], 0.34, 0.24, g + 1.02, g + 1.02 + rnd(0.14, 0.3), 6, rgb(pick(['#d2452f', '#e8a32c', '#6f9a3a', '#c9762b', '#8c3b5e', '#e6d27a'])), 'hD'); }
    }
    for (const [tx, tz] of [[-68, 268.5], [-37, 304.5], [-68, 305], [-34.5, 283.5]]) if (inPoly(shrink(b.inner, 1), tx, tz)) tree(tx, tz, 0.85);
    for (const a of [0.6, 2.2, 3.9, 5.4]) { bench(x + Math.cos(a) * 6.3, z + Math.sin(a) * 6.3, Math.atan2(-Math.cos(a), -Math.sin(a))); lamp(x + Math.cos(a + 0.5) * 7.4, z + Math.sin(a + 0.5) * 7.4); }
    place('markt', 'Marktplatz', x, z, '🧺');
  }

  // -------------------------------------------------------------- Klinik
  {
    const F = frame(192, -291, 0.02); // +v = nach Süden
    B.at(F.cx, F.cz);
    const y = high([F.p(-28, 7), F.p(28, 7)]) + 0.15;
    const lot = (u, v, w, d) => { const Q = F.rect(u, v, w, d); return [Q[2], Q[3], Q[0], Q[1]]; };
    const st = { ...style('putz'), up: 'band', tint: rgb('#eef0ec'), trim: rgb('#5fa3a0'), g: 'lobby', gh2: 'lobby', roof: 'flach', corner: 'zu', balcony: null, garden: false, office: true, tank: false, bits: 0 };
    const main = house(lot(4, -9, 58, 15), ['front', 'hof', 'hof', 'hof'], { ...st, y, floors: 6 });
    house(lot(-25, 10, 14, 23), ['front', 'hof', 'hof', 'hof'], { ...st, y, floors: 3 });
    house(lot(31, 7.5, 13, 18), ['front', 'hof', 'hof', 'hof'], { ...st, y, floors: 2 });
    // Hubschrauberlandeplatz
    const hp = F.p(16, -9); const hy = main.y2 + 2.2;
    prism(ngon(hp[0], hp[1], 9.2, 24), hy, hy + 0.5, rgb('#5d6468')); B.under(ngon(hp[0], hp[1], 9.2, 24), hy, GRAU);
    for (const [u, v] of [[-5, -4], [5, -4], [-5, 4], [5, 4]]) { const p = F.p(16 + u, -9 + v); B.cyl(p[0], p[1], 0.3, 0.3, main.y2, hy, 8, GRAU, 'hP', false); }
    { const W = rgb('#f2f0e8'); const Q = ngon(hp[0], hp[1], 7.6, 28); const I = ngon(hp[0], hp[1], 7, 28); for (let i = 0; i < 28; i++) { const j = (i + 1) % 28; B.quad('hD', V(Q[j], hy + 0.53), V(Q[i], hy + 0.53), V(I[i], hy + 0.53), V(I[j], hy + 0.53), W); }
      for (const [u, v, w, d] of [[-2, 0, 1, 6], [2, 0, 1, 6], [0, 0, 3.2, 1]]) { const P = F.rect(16 + u, -9 + v, w, d); B.cap(P, hy + 0.54, 'hD', W); } }
    solid(ngon(hp[0], hp[1], 9.2, 20), main.y2, hy + 0.5);
    { const p = F.p(-14, -9); B.box(p[0], p[1], F.c, F.s, 9, 7, main.y2, main.y2 + 3.4, rgb('#d5d9d6')); solid(F.rect(-14, -9, 9, 7), main.y2, main.y2 + 3.4); }
    // Vordach der Notaufnahme, Auffahrt, Beete
    const cy = y + 4.2;
    prism(F.rect(3, 3.5, 22, 10), cy, cy + 0.5, rgb('#e8ece9')); B.under(F.rect(3, 3.5, 22, 10), cy, tone(HELL, 0.85));
    for (const u of [-6, 12]) { const p = F.p(u, 7); B.cyl(p[0], p[1], 0.28, 0.28, ground(p) - 0.4, cy, 10, rgb('#5fa3a0'), 'hP', false); colliders.push({ minX: p[0] - 0.3, maxX: p[0] + 0.3, minZ: p[1] - 0.3, maxZ: p[1] + 0.3, minY: y - 2, maxY: cy }); }
    solid(F.rect(3, 3.5, 22, 10), cy, cy + 0.5);
    live.signs.push({ text: 0, p: F.p(3, 8.56), y: cy + 0.75, w: 9, rot: F.rot });
    drape(bag, 'cYard', F.rect(3, 12.5, 22, 27), CURB + 0.03, 8);
    for (const u of [-13, 20]) { drape(bag, 'cLawn', F.rect(u, 20, 9, 14), CURB + 0.04, 5); for (const v of [15, 24]) if (inPoly(shrink(block('klinik').inner, 2), ...F.p(u, v))) tree(...F.p(u, v), 0.85); bench(...F.p(u, 29), 0); }
    place('klinik', 'Klinik', F.cx, F.cz, '🏥');
  }

  // -------------------------------------------------------------- Stadion am Fluss
  {
    const F = frame(169.5, 219.5, 0.02);
    B.at(F.cx, F.cz);
    const N = 44; const a1 = 57; const b1 = 25.6; // Außenmaß
    const pt = (k, d) => { const t = (k / N) * TAU; const u = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.72; const v = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.72; return F.p(u * (a1 - d), v * (b1 - d)); };
    const y = high(Array.from({ length: 12 }, (_, i) => pt((i * N) / 12, 14))) + 0.02;
    const deep = 9.4; const tiers = 7; const y0 = y + 0.95; const rise = 0.52;
    const gate = (k) => { const m = ((k % N) + N) % N; return m < 1 || m === N - 1 || m === N / 2 - 1 || m === N / 2; };
    const seat = [rgb('#c8402f'), rgb('#e8e4da')];
    for (let k = 0; k < N; k++) {
      if (gate(k)) continue;
      const q = (d) => [pt(k, d), pt(k + 1, d)];
      const lo = low([...q(0), ...q(deep)]);
      const [i0, i1] = q(deep);
      B.quad('hP', V(i0, lo), V(i1, lo), V(i1, y0), V(i0, y0), HELL); // Brüstung am Spielfeld
      for (let t = 0; t < tiers; t++) {
        const d0 = deep - (t * deep) / tiers; const d1 = deep - ((t + 1) * deep) / tiers;
        const [a, b] = q(d0); const [c, d] = q(d1); const h = y0 + t * rise;
        const col = (k >> 1) % 3 === 0 ? seat[1] : seat[0];
        B.quad('hP', V(c, h), V(a, h), V(b, h), V(d, h), tone(GRAU, 1.05));
        if (t < tiers - 1) B.quad('hP', V(c, h), V(d, h), V(d, h + rise), V(c, h + rise), tone(GRAU, 0.9));
        // Sitzreihe
        const [e, f] = q(d0 - (deep / tiers) * 0.55); const [g, m] = q(d1 + 0.12);
        B.quad('hP', V(g, h + 0.42), V(e, h + 0.42), V(f, h + 0.42), V(m, h + 0.42), col);
        B.quad('hD', V(e, h), V(f, h), V(f, h + 0.42), V(e, h + 0.42), tone(col, 0.8));
      }
      const [o0, o1] = q(0); const top = y0 + tiers * rise + 1.0;
      B.wall(o0, o1, lo, y, { layer: G.stein[0], off: G.stein[1], tint: STEIN, plain: true, seed: 1 });
      B.wall(o0, o1, y, y + 4.5, { layer: G.tor[0], off: G.tor[1], tint: rgb('#c9a27f'), seed: 4, n: Math.max(1, Math.round(Math.hypot(o1[0] - o0[0], o1[1] - o0[1]) / 3)) });
      B.wall(o0, o1, y + 4.5, top, { layer: L.ziegel, tint: rgb('#c08a68'), plain: true, seed: 1 });
      const [w0, w1] = q(0.35);
      B.quad('hP', V(w0, y0 + (tiers - 1) * rise), V(w1, y0 + (tiers - 1) * rise), V(w1, top), V(w0, top), HELL); B.quad('hP', V(o1, top), V(o0, top), V(w0, top), V(w1, top), HELL);
      solid([o0, o1, w1, w0], lo - 1, top);
      const m0 = [(i0[0] + i1[0]) / 2, (i0[1] + i1[1]) / 2]; const mo = [(o0[0] + o1[0]) / 2, (o0[1] + o1[1]) / 2]; const len = Math.hypot(mo[0] - m0[0], mo[1] - m0[1]);
      const nx = (mo[0] - m0[0]) / len; const nz = (mo[1] - m0[1]) / len;
      solid([w0, w1, i1, i0], lo - 1, y0, { roof: (x, z) => { const s = (x - m0[0]) * nx + (z - m0[1]) * nz; return y0 + Math.max(0, Math.min(tiers - 1, Math.floor((s / len) * tiers))) * rise; } });
      // Dach über den Längsseiten
      const t = ((k + 0.5) / N) * TAU;
      if (Math.abs(Math.sin(t)) > 0.62) {
        const [r0, r1] = q(8.2); const rh = top + 4.6;
        B.quad('hP', V(o1, top + 3.4), V(o0, top + 3.4), V(r0, rh), V(r1, rh), rgb('#e9ecec')); B.quad('hP', V(o0, top + 3.3), V(o1, top + 3.3), V(r1, rh - 0.1), V(r0, rh - 0.1), rgb('#b9c0c2')); B.quad('hP', V(r0, rh - 0.35), V(r1, rh - 0.35), V(r1, rh), V(r0, rh), ROT);
        const [s0, s1] = q(0.2); void s1; const dir = [(r0[0] - o0[0]), (r0[1] - o0[1])]; const dl = Math.hypot(...dir); B.box(s0[0], s0[1], dir[0] / dl, dir[1] / dl, 0.35, 0.25, top - 0.2, top + 3.4, rgb('#cfd4d5'));
      }
    }
    // Torpfeiler an den Zugängen
    for (const s of [-1, 1]) for (const v of [-1, 1]) { const p = pt(s > 0 ? (v > 0 ? 1 : N - 1) : v > 0 ? N / 2 - 1 : N / 2 + 1, deep / 2); void p; const [a, b] = [pt(s > 0 ? (v > 0 ? 1 : N - 1) : v > 0 ? N / 2 - 1 : N / 2 + 1, 0), pt(s > 0 ? (v > 0 ? 1 : N - 1) : v > 0 ? N / 2 - 1 : N / 2 + 1, deep)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = [-(b[1] - a[1]) / l * 0.25, (b[0] - a[0]) / l * 0.25]; const P = [[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]]; prism(P, y - 1.5, y0 + tiers * rise + 1, HELL, { hit: true }); }
    // Laufbahn, Rasen, Linien, Tore
    const oval = (d, n = 40) => Array.from({ length: n }, (_, i) => pt((i * N) / n, d));
    drape(bag, 'cYard', oval(deep + 0.05), CURB + 0.03, 8);
    const ringBand = (d, w, key, dy) => { const A = oval(d); const C = oval(d + w); for (let i = 0; i < 40; i++) { const j = (i + 1) % 40; drape(bag, key, [A[i], A[j], C[j], C[i]], CURB + dy, 4); } };
    ringBand(deep + 0.05, 3, 'cTrack', 0.045);
    drape(bag, 'cLawn', oval(deep + 3), CURB + 0.05, 5);
    const X = 37; const Y = 10.6; const line = (u, v, w, d) => drape(bag, 'cMarkW', F.rect(u, v, w, d), CURB + 0.07, 1);
    line(0, -Y, 2 * X, 0.14); line(0, Y, 2 * X, 0.14); line(-X, 0, 0.14, 2 * Y); line(X, 0, 0.14, 2 * Y); line(0, 0, 0.14, 2 * Y);
    for (const s of [-1, 1]) { line(s * (X - 9), 0, 0.14, 14); line(s * (X - 4.5), -7, 9, 0.14); line(s * (X - 4.5), 7, 9, 0.14);
      const g = (v) => F.p(s * (X + 0.1), v); const gy = ground(g(0)); const W = rgb('#f4f4f0');
      for (const v of [-2.6, 2.6]) { const p = g(v); B.cyl(p[0], p[1], 0.06, 0.06, gy - 0.2, gy + 2.3, 6, W); colliders.push({ minX: p[0] - 0.08, maxX: p[0] + 0.08, minZ: p[1] - 0.08, maxZ: p[1] + 0.08, minY: gy - 1, maxY: gy + 2.3, cam: false }); }
      const m = g(0); B.box(m[0], m[1], -F.s, F.c, 5.3, 0.12, gy + 2.24, gy + 2.36, W, 'hP', true); }
    { const A = ngon(F.cx, F.cz, 4.6, 24); const C = ngon(F.cx, F.cz, 4.46, 24); for (let i = 0; i < 24; i++) { const j = (i + 1) % 24; drape(bag, 'cMarkW', [A[i], A[j], C[j], C[i]], CURB + 0.07, 1); } }
    // Flutlicht
    for (const [u, v] of [[-44, -21.5], [44, -21.5], [-44, 21.5], [44, 21.5]]) {
      const p = F.p(u * 1.02, v * 1.02); const g = ground(p);
      B.cyl(p[0], p[1], 0.5, 0.24, g - 0.5, g + 25, 8, rgb('#aeb4b7'), 'hP', false);
      const dx = F.cx - p[0]; const dz = F.cz - p[1]; const l = Math.hypot(dx, dz); const ux = -dz / l; const uz = dx / l;
      B.box(p[0], p[1], ux, uz, 5, 0.4, g + 24, g + 27.4, rgb('#8b9195'), 'hP', true);
      const q = (s, d) => [p[0] + ux * s + (dx / l) * d, p[1] + uz * s + (dz / l) * d];
      for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { const s = -2 + i; const h = g + 24.3 + r; B.quad('hG', V(q(s - 0.4, 0.23), h), V(q(s + 0.4, 0.23), h), V(q(s + 0.4, 0.23), h + 0.75), V(q(s - 0.4, 0.23), h + 0.75), rgb('#f6f3e2')); }
      colliders.push({ minX: p[0] - 0.5, maxX: p[0] + 0.5, minZ: p[1] - 0.5, maxZ: p[1] + 0.5, minY: g - 1, maxY: g + 27 });
    }
    const inb = shrink(block('stadion').inner, 2.5);
    for (const [x, z] of [[110, 212], [108, 226], [109, 240], [112, 254], [230, 212], [231, 232], [233, 246], [122, 254], [120, 196]]) if (inPoly(inb, x, z) && Math.abs((x - F.cx) / 58) ** 2.8 + Math.abs((z - F.cz) / 26.5) ** 2.8 > 1.15) tree(x, z, rnd(0.8, 1.05));
    // Torbogen mit Namen
    for (const s of [-1, 1]) { const [p, q] = [F.p(s * (a1 - 0.6), -7.2), F.p(s * (a1 - 0.6), 7.2)]; for (const o of [p, q]) { const g = ground(o); B.box(o[0], o[1], 1, 0, 0.7, 0.7, g - 0.5, y + 7.6, rgb('#8b9195')); colliders.push({ minX: o[0] - 0.35, maxX: o[0] + 0.35, minZ: o[1] - 0.35, maxZ: o[1] + 0.35, minY: g - 1, maxY: y + 7.6 }); } const m = F.p(s * (a1 - 0.6), 0); B.box(m[0], m[1], 0, 1, 15.1, 0.5, y + 7.6, y + 8.1, rgb('#8b9195'), 'hP', true); live.signs.push({ text: 1, p: F.p(s * (a1 - 0.2), 0), y: y + 5.7, w: 13.6, rot: F.rot - s * Math.PI / 2 }); }
    place('stadion', 'Stadion am Fluss', F.cx, F.cz, '🏟️');
  }
  buildParks(kit);
  buildCoast(kit);
  if (villas) buildVillas(kit, villas);
  B.auto = false;
  return { kit, live };
}
export { TAU, STEIN, HELL, SAND, GRAU, DUNKEL, GRUENSPAN, GOLD, HOLZ, GLAS, WASSER, HECKE, ROT, RIVER_LINE, RIVER_HW, whatAt };
