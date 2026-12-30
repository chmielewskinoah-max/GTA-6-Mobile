import { mulberry32 } from '../textures.js';
import { polyCollider } from '../polybox.js';
import { dicht } from '../horizont.js';
import { BLOCKS, CURB } from './plan.js';
import { inPoly, polyArea } from './graph.js';
import { Builder, shrink, rgb, L, G } from './builder.js';
import { sidesOf, cornerLot, rowLot, overlap, ring, at } from './lots.js';
import { drape } from './ground.js';
import { SHOPS } from './facade.js';
import { PLOTS } from './plots.js';
import { buildSights } from './sights.js';
import { istKante, kerbe, ecken, sturz } from './garageneinfahrt.js';

// Häuser der Stadt. Jedes Viertel hat eigene Baustile, Höhen und Grundstücksgrößen; Ecken gibt es in
// drei Arten: derselbe Raum hinter beiden Scheiben, abgeschrägt mit Eingang oder mit gemauertem Pfeiler.

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const WHITE = rgb('#efece4');
const DARK = rgb('#2c3034');
const METAL = rgb('#8d9499');
const GLASS = rgb('#33454f');
const CONC = rgb('#b9b6ae');

const PASTELL = ['#e9d8b4', '#e6c49a', '#d9b48c', '#cfd3c4', '#b9c9b8', '#e3c8bd', '#d3b0a4', '#c3cdd6', '#efe9dc', '#dcd3c0', '#c9b98f', '#a8b7a4'].map(rgb);
const STRAND = ['#f6efe2', '#f3d9cf', '#d5ebe6', '#f6e6b8', '#dbe8f2', '#f2c9b6', '#ffffff', '#cfe3cf'].map(rgb);
const ALT = ['#e8cf9a', '#d99a6c', '#c97b5a', '#e6dcc2', '#a9b9a0', '#8fa9b5', '#d8b0a0', '#f0e4c8', '#c4a77a', '#b86a52'].map(rgb);
const ZIEGEL = ['#a9573f', '#8f4a38', '#b87352', '#7a4a3c', '#c59a78', '#9c6a55'].map(rgb);
const STEIN = ['#d8d2c4', '#c7bfae', '#e6e2d8', '#b8b2a6', '#cfc4b0'].map(rgb);
const TURM = ['#9fb4c2', '#c7ced2', '#7d8f9c', '#b7a58c', '#8fa8a2', '#4f6070', '#d8d4ca', '#a39a90'].map(rgb);
const DACHROT = ['#9a5a44', '#8a4f3c', '#a06a52', '#75473a', '#86604e'].map(rgb);
const SCHIEFER = ['#4a5058', '#565b60', '#3f464c', '#5f5a55'].map(rgb);

/** Farbe leicht verändern */
const tone = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];

export async function buildHouses({ bag, colliders, H, put, mats, beacons, villas, weiter }) {
  const B = new Builder();
  const out = { trees: [], palms: [], shops: [], podiums: [], doors: [], roofs: [], chimneys: [], garages: [] };
  let seed = 11;
  let room = 1;
  const corners = []; // Eckhäuser, aus denen am Ende die wenigen Läden gewählt werden
  let R = mulberry32(5);
  const pick = (a) => a[(R() * a.length) | 0];
  const rnd = (a, b) => a + (b - a) * R();
  const chance = (p) => R() < p;
  const ground = (p) => H(p[0], p[1]) + CURB;

  // -------------------------------------------------------------- Bausteine

  /** Fassadenstück mit Fenstern; pierL/pierR = gemauerter Rand (m) */
  function face(p, q, y0, y1, o, { cl = 0, cr = 0, pier0 = 0, pier1 = 0 } = {}) {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len < 0.3) return;
    const t = (d) => [p[0] + ((q[0] - p[0]) * d) / len, p[1] + ((q[1] - p[1]) * d) / len];
    let a = p; let b = q;
    const plain = { layer: o.layer === L.klinker || o.layer === L.loft ? L.ziegel : L.wand, tint: o.tint, seed: o.seed, plain: true };
    if (pier0 && len > 5) { a = t(pier0); B.wall(p, a, y0, y1, plain); }
    if (pier1 && len > 5) { b = t(len - pier1); B.wall(b, q, y0, y1, plain); }
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1.7) { B.wall(a, b, y0, y1, plain); return; }
    B.wall(a, b, y0, y1, { ...o, cl, cr });
  }

  /**
   * Haus auf einem Vieleck. P = Grundriss, kind = Art jeder Kante ('front', 'eck', 'hof', 'seite' = Brandwand).
   * o: { y (Erdgeschossboden), floors, up (Fassade), g (Erdgeschoss), tint, trim, office, corner: 'raum' | 'zu', roof, … }
   */
  function house(P, kind, o) {
    const n = P.length;
    const lo = Math.min(...P.map(ground)) - 0.6;
    const y = o.y ?? ground(P[0]);
    const gh = o.g === null ? 0 : 4.5;
    const y1 = y + gh;
    const y2 = y1 + o.floors * 3;
    const s = seed++;
    const c = [(P[0][0] + P[n >> 1][0]) / 2, (P[0][1] + P[n >> 1][1]) / 2];
    B.at(c[0], c[1]);
    const windowed = (k) => k !== 'seite';
    // Eckräume festlegen (Ecke i liegt am Anfang der Kante i)
    const ids = P.map((p, i) => {
      const a = kind[(i + n - 1) % n]; const b = kind[i];
      if (o.corner !== 'raum' || !windowed(a) || !windowed(b)) return 0;
      const u = P[(i + n - 1) % n]; const v = P[(i + 1) % n];
      const l1 = Math.hypot(p[0] - u[0], p[1] - u[1]); const l2 = Math.hypot(v[0] - p[0], v[1] - p[1]);
      const cos = ((p[0] - u[0]) * (v[0] - p[0]) + (p[1] - u[1]) * (v[1] - p[1])) / (l1 * l2);
      return l1 > 3.4 && l2 > 3.4 && Math.abs(cos) < 0.45 ? room++ : 0;
    });
    let tunnel = -1; // Kante mit der Einfahrt zur Tiefgarage
    const upper = { layer: L[o.up], kind: o.office ? 1 : 0, tint: o.tint, seed: s, off: -1, shift: (R() * 4) | 0 };
    for (let i = 0; i < n; i++) {
      const p = P[i]; const q = P[(i + 1) % n];
      const k = kind[i];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (len < 0.3) continue;
      if (istKante(p, q)) {
        // Einfahrt: Pfeiler links und rechts, Sturz darüber, oben wie überall
        tunnel = i;
        const [a, , , b] = ecken();
        const glatt = { layer: L.wand, tint: o.gTint || o.tint, seed: s + 0.5, plain: true };
        B.wall(p, a, lo, y1, glatt); B.wall(b, q, lo, y1, glatt); B.wall(a, b, sturz(H), y1, glatt);
        if (o.floors) face(p, q, y1, y2, upper, { cr: ids[i], cl: ids[(i + 1) % n], pier0: 0, pier1: 0 });
        continue;
      }
      // Sockel bis unter das Gelände
      const g0 = Math.min(ground(p), ground(q));
      if (g0 < y - 0.03) for (let t = y; t > lo + 0.05; t -= 4.4) B.wall(p, q, Math.max(lo, t - 4.4), t, { layer: G.stein[0], off: G.stein[1], tint: WHITE, seed: s, plain: true });
      if (k === 'seite') {
        const brick = o.up === 'klinker' || o.up === 'loft';
        const f = { tint: tone(o.tint, 0.92), seed: s + 0.7 };
        // unten steht das Nachbarhaus davor, darüber kleine Fenster
        const w = len > 5 && o.floors > 0 && o.up !== 'blech' ? y1 : y2;
        B.wall(p, q, y, w, { ...f, layer: brick ? L.ziegel : L.wand, plain: true });
        if (w < y2) B.wall(p, q, w, y2, { ...f, layer: brick ? L.seiteZ : L.seite, shift: (s + i * 2) % 4 });
        continue;
      }
      const pier = o.corner === 'zu' ? 1.15 : 0;
      const edge = (j) => windowed(kind[(j + n) % n]);
      const opt = { cr: ids[i], cl: ids[(i + 1) % n], pier0: edge(i - 1) ? pier : 0, pier1: edge(i + 1) ? pier : 0 };
      if (gh) {
        const back = k === 'hof';
        const units = Math.max(1, Math.round((len - opt.pier0 - opt.pier1) / 3));
        let g = back ? o.gh2 || 'sockel' : k === 'eck' && o.eck ? o.eck : o.g;
        const shop = !back && o.shop !== undefined && k === 'front';
        if (shop) g = 'laden';
        const doorAt = g === 'gasse' ? (chance(0.5) ? 0 : 2) : 1;
        const want = Math.min(units - 1, o.door ?? (units >> 1));
        const [layer, off] = G[g];
        const base = { layer, off, tint: g === 'laden' ? o.shopTint || o.tint : o.gTint || o.tint, seed: s + 0.5, kind: shop ? 2 : g === 'lobby' || g === 'hotel' || g === 'tor' ? 1 : 0, shift: shop ? o.shop : ((doorAt - want) % 4 + 4) % 4 };
        if (k === 'eck' && o.shop !== undefined && o.eck) {
          // Ladentür in der abgeschrägten Ecke: Glastür, dahinter derselbe Laden
          face(p, q, y, y1, { ...base, layer: G.lobby[0], off: G.lobby[1], kind: 2, shift: o.shop, n: 1, u0: 3, U: 3 });
        } else if (shop) {
          // Läden haben 6-m-Achsen; schmale Reststücke bleiben Wand
          const m = Math.max(1, Math.floor((len + 1.2) / 6));
          base.n = m;
          face(p, q, y, y1, base, { cr: opt.cr, cl: opt.cl });
        } else face(p, q, y, y1, base, opt);
        if (k !== 'hof' && o.door !== null) out.doors.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, y]);
      }
      if (o.floors) face(p, q, y1, y2, upper, opt);
    }
    // Gesimse an den Straßenseiten
    const street = kind.map((k, i) => (k === 'front' || k === 'eck' ? i : -1)).filter((i) => i >= 0);
    if (gh && o.band !== false) B.ledge(P, y1 - 0.14, 0.28, 0.14, o.trim, street);
    if (o.belts) for (let f = o.belts; f < o.floors; f += o.belts) B.ledge(P, y1 + f * 3 - 0.1, 0.2, 0.1, o.trim, street, 'hD');
    let top = y2;
    let roofFn = null;
    if (o.roof === 'sattel' && n === 4) {
      const depth = Math.min(Math.hypot(P[0][0] - P[3][0], P[0][1] - P[3][1]), Math.hypot(P[1][0] - P[2][0], P[1][1] - P[2][1]));
      const rise = depth * (o.pitch || 0.42);
      top = B.gable(P, y2, rise, o.tiles, o.tint, { over: 0.45, hip: o.hip || 0, side: o.free ? 0.35 : 0 });
      const a = P[0]; const b = P[1]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = -(b[1] - a[1]) / l; const nz = (b[0] - a[0]) / l;
      const h2 = depth / 2;
      roofFn = (x, z) => { const d = (x - a[0]) * nx + (z - a[1]) * nz; return y2 + Math.max(0, rise * (1 - Math.abs(d - h2) / h2)); };
      if (o.dormers) dormers(P, y2, rise, depth, o);
      if (chance(0.75)) chimney(P, y2, rise);
    } else if (o.roof === 'mansarde' || o.roof === 'zelt') {
      const flat = o.roof === 'mansarde';
      const h = flat ? 2.7 : 3.2;
      const ins = kind.map((k) => (k === 'seite' ? 0 : flat ? 1.15 : 3.6));
      if (flat) B.ledge(P, y2 - 0.05, 0.4, 0.4, o.trim, street);
      const T = shrink(P, ins);
      const base = y2 + (flat ? 0.3 : 0);
      for (let i = 0; i < n; i++) {
        const p = P[i]; const q = P[(i + 1) % n]; const a = T[i]; const b = T[(i + 1) % n];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2.4;
        if (kind[i] === 'seite') { B.wall(p, q, y2, base, { layer: L.wand, tint: tone(o.tint, 0.92), seed: s, plain: true }); B.quad('hP', [q[0], base, q[1]], [p[0], base, p[1]], [a[0], base + h, a[1]], [b[0], base + h, b[1]], tone(o.tint, 0.9)); } else {
          if (flat) B.quad('hP', [q[0], y2, q[1]], [p[0], y2, p[1]], [p[0], base, p[1]], [q[0], base, q[1]], o.trim);
          B.quad('hT', [q[0], base, q[1]], [p[0], base, p[1]], [a[0], base + h, a[1]], [b[0], base + h, b[1]], o.tiles, [0, 0, l, 0, l * 0.97, 1.3, l * 0.03, 1.3]);
          if (flat && kind[i] !== 'eck') mansardWindows(p, q, base, h, 1.15, o);
        }
      }
      if (polyArea(T) > 4) B.cap(T, base + h, flat ? 'hR' : 'hT', o.tiles);
      top = base + h;
      if (chance(0.6)) roofBits(T, top, 1);
    } else {
      // Flachdach mit Brüstung
      const ph = o.parapet ?? 0.75;
      B.cap(P, y2);
      if (ph > 0) B.parapet(P, y2, ph, o.trim2 || tone(o.tint, 0.95));
      if (o.cornice) B.ledge(P, y2 + ph - 0.45, 0.45, o.cornice, o.trim, street);
      top = y2 + ph;
      roofBits(shrink(P, 1.6), y2, o.bits ?? 1, o);
    }
    if (o.balcony) balconies(P, kind, y1, o);
    if (o.erker) erker(P, kind, y1, o, s);
    const K = tunnel < 0 ? P : kerbe(P, tunnel);
    colliders.push(polyCollider(K, lo - 1, roofFn ? y2 : top, roofFn ? { roof: roofFn } : {}));
    if (tunnel >= 0) colliders.push(polyCollider(ecken(), sturz(H), top));
    dicht(K, y2);
    return { y, y1, y2, top };
  }

  function chimney(P, y, rise) {
    const t = rnd(0.2, 0.8); const u = chance(0.5) ? 0.38 : 0.62;
    const x = mix(mix(P[0][0], P[1][0], t), mix(P[3][0], P[2][0], t), u); const z = mix(mix(P[0][1], P[1][1], t), mix(P[3][1], P[2][1], t), u);
    const dx = P[1][0] - P[0][0]; const dz = P[1][1] - P[0][1]; const l = Math.hypot(dx, dz);
    const c = pick(ZIEGEL);
    B.box(x, z, dx / l, dz / l, 0.9, 0.6, y + rise * 0.55, y + rise + 0.8, c, 'hP');
    B.box(x, z, dx / l, dz / l, 1.05, 0.75, y + rise + 0.8, y + rise + 0.92, CONC, 'hD');
    out.chimneys.push([x, y + rise + 1, z]);
  }

  /** Gauben auf dem Satteldach (Straßenseite) */
  function dormers(P, y, rise, depth, o) {
    const [a, b] = P;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.floor(l / 4.2));
    const ux = (b[0] - a[0]) / l; const uz = (b[1] - a[1]) / l;
    const nx = -uz; const nz = ux;
    const s = (rise * 2) / depth;
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n) * l;
      const d0 = depth * 0.13; const yb = y + d0 * s; const h = Math.min(1.45, rise * 0.62); const d1 = d0 + h / s;
      const p = (q, d) => [a[0] + ux * (t + q) + nx * d, a[1] + uz * (t + q) + nz * d];
      const V = (v, h2) => [v[0], h2, v[1]];
      const w = 0.72;
      const f0 = p(-w, d0); const f1 = p(w, d0);
      B.quad('hP', V(f1, yb), V(f0, yb), V(f0, yb + h), V(f1, yb + h), o.trim);
      const g0 = p(-w * 0.72, d0 - 0.03); const g1 = p(w * 0.72, d0 - 0.03);
      B.quad('hD', V(g1, yb + 0.25), V(g0, yb + 0.25), V(g0, yb + h - 0.16), V(g1, yb + h - 0.16), GLASS);
      const r0 = p(-w, d1); const r1 = p(w, d1);
      B.tri('hP', V(f0, yb), V(r0, yb + h), V(f0, yb + h), o.tint);
      B.tri('hP', V(f1, yb), V(f1, yb + h), V(r1, yb + h), o.tint);
      const e0 = p(-w - 0.15, d0 - 0.2); const e1 = p(w + 0.15, d0 - 0.2); const m0 = p(0, d0 - 0.2); const m1 = p(0, d1 + 0.5 / s); const k0 = p(-w - 0.15, d1); const k1 = p(w + 0.15, d1);
      B.quad('hT', V(k0, yb + h), V(e0, yb + h), V(m0, yb + h + 0.5), V(m1, yb + h + 0.5), o.tiles, [0, 0, 0.7, 0, 0.7, 0.4, 0, 0.4]);
      B.quad('hT', V(e1, yb + h), V(k1, yb + h), V(m1, yb + h + 0.5), V(m0, yb + h + 0.5), o.tiles, [0, 0, 0.7, 0, 0.7, 0.4, 0, 0.4]);
      B.tri('hP', V(e1, yb + h), V(e0, yb + h), V(m0, yb + h + 0.5), o.trim);
    }
  }

  function mansardWindows(p, q, y, h, ins, o) {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = Math.floor(l / 3.2);
    const ux = (q[0] - p[0]) / l; const uz = (q[1] - p[1]) / l;
    const nx = -uz; const nz = ux;
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n) * l;
      const P = (a, d) => [p[0] + ux * (t + a) + nx * d, p[1] + uz * (t + a) + nz * d];
      const V = (v, k) => [v[0], k, v[1]];
      const y0 = y + 0.45; const y1 = y + h - 0.45; const d = 0.12;
      const db = (yy) => ((yy - y) / h) * ins;
      const a = P(-0.62, d); const b = P(0.62, d);
      B.quad('hP', V(b, y0), V(a, y0), V(a, y1), V(b, y1), o.trim);
      const ga = P(-0.45, d - 0.03); const gb = P(0.45, d - 0.03);
      B.quad('hD', V(gb, y0 + 0.14), V(ga, y0 + 0.14), V(ga, y1 - 0.12), V(gb, y1 - 0.12), GLASS);
      const a1 = P(-0.62, db(y1)); const b1 = P(0.62, db(y1));
      B.quad('hP', V(b, y1), V(a, y1), V(a1, y1 + 0.05), V(b1, y1 + 0.05), tone(o.tiles, 0.8));
      B.tri('hP', V(a, y0), V(P(-0.62, db(y1)), y1), V(a, y1), o.tiles);
      B.tri('hP', V(b, y0), V(b, y1), V(P(0.62, db(y1)), y1), o.tiles);
    }
  }

  /** Technik auf dem Dach */
  function roofBits(P, y, amount, o = {}) {
    const a = polyArea(P);
    if (a < 18 || !amount) return;
    const spot = () => { // Punkt im Vieleck
      const n = P.length; let w = P.map(() => R() + 0.15); const s = w.reduce((q, v) => q + v, 0); w = w.map((v) => v / s);
      return [P.reduce((q, p, i) => q + p[0] * w[i], 0), P.reduce((q, p, i) => q + p[1] * w[i], 0), n];
    };
    const l = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) || 1;
    const ux = (P[1][0] - P[0][0]) / l; const uz = (P[1][1] - P[0][1]) / l;
    if (a > 60 && chance(0.7)) { const [x, z] = spot(); B.box(x, z, ux, uz, 3.4, 4.2, y, y + 2.6, tone(o.tint || CONC, 0.9), 'hP'); }
    const n = Math.min(5, Math.round((a / 60) * amount * rnd(0.6, 1.5)));
    for (let i = 0; i < n; i++) {
      const [x, z] = spot();
      const t = R();
      if (t < 0.5) { B.box(x, z, ux, uz, 1.5, 1.1, y + 0.2, y + 1.2, METAL, 'hD'); B.cyl(x, z, 0.4, 0.4, y + 1.2, y + 1.3, 8, DARK, 'hD'); } else if (t < 0.7) B.cyl(x, z, 0.2, 0.2, y, y + 1.3, 6, METAL, 'hD');
      else if (t < 0.85) B.box(x, z, ux, uz, 2.4, 1.6, y, y + 1.7, CONC, 'hD');
      else B.cyl(x, z, 0.05, 0.03, y, y + rnd(3, 5), 4, DARK, 'hD', false);
    }
    if (o.tank) { // Wasserbehälter auf Stelzen
      const [x, z] = spot();
      for (const [q, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.box(x + q * 0.95, z + w * 0.95, 1, 0, 0.16, 0.16, y, y + 2.6, DARK, 'hD');
      B.cyl(x, z, 1.5, 1.5, y + 2.6, y + 5.6, 12, rgb('#7a5a40'), 'hP', false);
      B.cyl(x, z, 1.65, 0, y + 5.6, y + 6.7, 12, rgb('#5b5048'), 'hP');
    }
    if (o.garden) { // Dachterrasse
      const Q = shrink(P, 0.2);
      if (polyArea(Q) > 25) {
        B.cap(Q, y + 0.12, 'hP', rgb('#a27b55'));
        for (let i = 0; i < 4; i++) { const [x, z] = spot(); B.box(x, z, ux, uz, 1.8, 0.7, y + 0.1, y + 0.6, rgb('#6f6a62'), 'hD'); B.box(x, z, ux, uz, 1.6, 0.55, y + 0.6, y + 1.15, rgb(pick(['#4f7a3f', '#5d8a48', '#3f6b3a'])), 'hD'); }
        const [x, z] = spot(); B.cyl(x, z, 0.04, 0.04, y, y + 2.3, 4, DARK, 'hD', false); B.cyl(x, z, 1.5, 0.05, y + 2.1, y + 2.6, 8, rgb(pick(['#d8c9a4', '#b5483a', '#3f6f78'])), 'hD', false);
      }
    }
  }

  /** Balkone: 'band' = durchgehend, 'einzeln' = vor jeder zweiten Achse */
  function balconies(P, kind, y1, o) {
    const n = P.length;
    if (o.balcony === 'band') {
      const S = kind.map((k, i) => (k === 'front' || k === 'eck' ? i : -1)).filter((i) => i >= 0);
      const d = 1.35;
      const O = shrink(P, -d);
      for (let f = o.balcony0 || 0; f < o.floors; f++) {
        const y = y1 + f * 3;
        B.ledge(P, y - 0.16, 0.2, d, o.trim, S);
        for (const i of S) {
          const a = O[i]; const b = O[(i + 1) % n];
          B.quad('hD', [b[0], y + 0.04, b[1]], [a[0], y + 0.04, a[1]], [a[0], y + 0.98, a[1]], [b[0], y + 0.98, b[1]], o.rail || WHITE);
          B.quad('hD', [a[0], y + 0.04, a[1]], [b[0], y + 0.04, b[1]], [b[0], y + 0.98, b[1]], [a[0], y + 0.98, a[1]], o.rail || WHITE);
        }
      }
      return;
    }
    for (let i = 0; i < n; i++) {
      if (kind[i] !== 'front' && kind[i] !== 'hof') continue;
      const p = P[i]; const q = P[(i + 1) % n];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const pier = o.corner === 'zu' ? 1.15 : 0;
      const m = Math.round((l - 2 * pier) / 3);
      if (m < 3) continue;
      const ux = (q[0] - p[0]) / l; const uz = (q[1] - p[1]) / l;
      const w = (l - 2 * pier) / m;
      const odd = (R() * 2) | 0;
      for (let k = 1; k < m - 1; k++) {
        if ((k + odd) % 2) continue;
        const t = pier + (k + 0.5) * w; const d = 1.15;
        const cx = p[0] + ux * t + uz * d * 0.5; const cz = p[1] + uz * t - ux * d * 0.5;
        for (let f = o.balcony0 || 0; f < o.floors; f++) {
          const y = y1 + f * 3;
          B.box(cx, cz, ux, uz, w * 0.86, d, y - 0.12, y + 0.04, o.trim, 'hD', true);
          railBox(cx, cz, ux, uz, w * 0.86, d, y + 0.04, 0.95, o.rail || DARK);
        }
      }
    }
  }
  /** dünnes Geländer an drei Seiten: Handlauf und Füllung */
  function railBox(cx, cz, ux, uz, w, d, y, h, c) {
    const V = (s, t, k) => [cx + ux * s - uz * t, k, cz + uz * s + ux * t];
    const a = w / 2; const b = -d / 2; // b = Außenseite
    for (const [p, q] of [[[-a, b], [a, b]], [[-a, -b], [-a, b]], [[a, b], [a, -b]]]) {
      B.quad('hD', V(q[0], q[1], y), V(p[0], p[1], y), V(p[0], p[1], y + h), V(q[0], q[1], y + h), c);
      B.quad('hD', V(p[0], p[1], y), V(q[0], q[1], y), V(q[0], q[1], y + h), V(p[0], p[1], y + h), c);
    }
  }

  /** Erker: vorspringende Achse über mehrere Stockwerke */
  function erker(P, kind, y1, o, s) {
    kind.forEach((k, i) => {
      if (k !== 'front') return;
      const p = P[i]; const q = P[(i + 1) % P.length];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l < 9) return;
      const ux = (q[0] - p[0]) / l; const uz = (q[1] - p[1]) / l;
      const cols = l > 16 ? [0.22, 0.78] : [0.5];
      const fl = Math.max(1, o.floors - 1);
      for (const t of cols) {
        const m = t * l; const w = 1.55; const d = 0.95;
        const v = (a, b) => [p[0] + ux * (m + a) + uz * b, p[1] + uz * (m + a) - ux * b];
        const Q = [v(-w, 0), v(-w + 0.45, d), v(w - 0.45, d), v(w, 0)];
        const f = { layer: L[o.up], tint: o.tint, seed: s + 0.25 + t, kind: 0, off: -1, n: 1 };
        const y2 = y1 + fl * 3;
        B.wall(Q[1], Q[2], y1, y2, f);
        for (const [a, b] of [[Q[0], Q[1]], [Q[2], Q[3]]]) B.wall(a, b, y1, y2, { layer: L.wand, tint: o.tint, seed: s, plain: true });
        const T = [Q[0], Q[1], Q[2], Q[3]];
        B.under(T, y1, tone(o.tint, 0.7));
        B.cap(T, y2, 'hP', o.roof === 'flach' ? o.trim : tone(o.tiles || CONC, 0.9));
        B.ledge(T, y2 - 0.05, 0.22, 0.12, o.trim, [0, 1, 2], 'hD');
      }
    });
  }

  // -------------------------------------------------------------- Baustile

  const STYLE = {
    altbau: () => ({ up: 'altbau', g: 'sockel', gh2: 'sockel', tint: pick(PASTELL), trim: rgb('#ece6d8'), roof: chance(0.72) ? 'mansarde' : 'flach', tiles: pick(SCHIEFER), cornice: 0.45, erker: chance(0.38), corner: chance(0.55) ? 'zu' : 'raum' }),
    putz: () => ({ up: 'putz', g: chance(0.6) ? 'sockel' : 'lobby', tint: pick(PASTELL), trim: WHITE, roof: 'flach', balcony: chance(0.45) ? 'einzeln' : null, corner: chance(0.5) ? 'raum' : 'zu', garden: chance(0.25) }),
    klinker: () => ({ up: 'klinker', g: chance(0.65) ? 'sockel' : 'lobby', tint: pick(ZIEGEL), gTint: pick(STEIN), trim: rgb('#d9d1c0'), trim2: rgb('#8a7a6c'), roof: 'flach', cornice: 0.3, belts: chance(0.4) ? 2 : 0, corner: chance(0.55) ? 'zu' : 'raum', tank: chance(0.22) }),
    loft: () => ({ up: 'loft', g: chance(0.5) ? 'tor' : 'lobby', tint: pick(ZIEGEL), gTint: rgb('#8d847a'), trim: rgb('#cfc8ba'), trim2: rgb('#7d6a5c'), roof: 'flach', corner: 'zu', tank: chance(0.45), bits: 1.6 }),
    raster: () => ({ up: 'raster', g: 'lobby', tint: pick(STEIN), trim: rgb('#e0dcd2'), roof: 'flach', office: chance(0.55), corner: 'raum', garden: chance(0.3) }),
    beton: () => ({ up: 'beton', g: 'lobby', tint: pick([CONC, rgb('#c9c2b4'), rgb('#aeb2b2')]), trim: CONC, roof: 'flach', office: chance(0.6), corner: 'raum' }),
    balkon: () => ({ up: 'balkon', g: 'lobby', tint: pick([WHITE, rgb('#e4ddd0'), rgb('#cfd6d8'), rgb('#d8c5b2')]), trim: WHITE, roof: 'flach', corner: 'zu', garden: chance(0.5) }),
    band: () => ({ up: 'band', g: 'lobby', tint: pick(TURM), trim: rgb('#c9ced2'), roof: 'flach', office: true, corner: 'raum' }),
    glas: () => ({ up: 'glas', g: 'lobby', tint: pick(TURM), trim: rgb('#d0d5d8'), roof: 'flach', office: chance(0.8), corner: 'raum' }),
    deco: () => ({ up: 'deco', g: 'hotel', gh2: 'hotel', tint: pick(STRAND), trim: rgb('#ffffff'), roof: 'flach', cornice: 0.2, belts: 0, balcony: chance(0.55) ? 'band' : null, corner: chance(0.4) ? 'raum' : 'zu', garden: chance(0.35) }),
    apart: () => ({ up: 'balkon', g: 'hotel', tint: pick(STRAND), trim: WHITE, roof: 'flach', balcony: chance(0.4) ? 'band' : null, corner: 'zu', garden: chance(0.6) }),
    gasse: () => ({ up: chance(0.3) ? 'fachwerk' : chance(0.7) ? 'putz' : 'altbau', g: 'gasse', gh2: 'gasse', tint: pick(ALT), trim: rgb('#e9e0cc'), roof: 'sattel', pitch: rnd(0.5, 0.72), tiles: pick(DACHROT), dormers: chance(0.55), band: false, corner: 'zu' }),
    halle: () => ({ up: 'blech', g: 'tor', gh2: 'tor', tint: pick([rgb('#c3cbd0'), rgb('#8fa6b2'), rgb('#b9a58a'), rgb('#9fae9c'), rgb('#a85a48')]), gTint: CONC, trim: METAL, roof: 'flach', corner: 'zu', band: false, bits: 1.4 }),
  };
  /** Zufälliger Stil aus einer gewichteten Liste [Name, Gewicht, …] */
  const style = (w) => {
    let s = 0; for (let i = 1; i < w.length; i += 2) s += w[i];
    let t = R() * s;
    for (let i = 0; i < w.length; i += 2) { t -= w[i + 1]; if (t <= 0) return { name: w[i], ...STYLE[w[i]]() }; }
    return { name: w[0], ...STYLE[w[0]]() };
  };

  const ZONE = {
    mitte: { D: [13, 15.5], w: [13, 25], f: [4, 9], st: ['altbau', 4, 'klinker', 2, 'putz', 2, 'raster', 1.6, 'beton', 0.8, 'balkon', 1.4, 'glas', 0.7], cut: [0.5, 3.4], corner: [13, 20], gap: 0.05, extra: 3 },
    west: { D: [11, 13], w: [10, 20], f: [2, 5], st: ['putz', 3, 'klinker', 3, 'altbau', 2, 'balkon', 1.2, 'beton', 0.6], cut: [0.4, 3.2], corner: [11, 17], gap: 0.1, extra: 1 },
    altstadt: { D: [8.5, 11], w: [6, 11], f: [1, 3], st: ['gasse', 1], cut: [0.35, 2.4], corner: [8.5, 13], gap: 0.05, extra: 1 },
    strand: { D: [14, 17], w: [17, 30], f: [3, 7], st: ['deco', 5, 'apart', 3, 'putz', 0.8], cut: [0.85, 8.5], arc: 3, corner: [15, 23], gap: 0.13, extra: 2 },
    fabrik: { D: [14, 18], w: [18, 34], f: [2, 5], st: ['loft', 5, 'klinker', 1.6, 'halle', 1.4, 'balkon', 0.8], cut: [0.25, 3.4], corner: [15, 23], gap: 0.12, extra: 0 },
    hafen: { D: [16, 20], w: [24, 40], f: [1, 3], st: ['halle', 4, 'loft', 2.4], cut: [0, 0], corner: [18, 26], gap: 0.16, extra: 0 },
  };

  // -------------------------------------------------------------- Blockrand

  function perimeter(b, zone) {
    const Z = ZONE[zone];
    const { sides, corners: C } = sidesOf(b.inner);
    if (sides.length < 2) return;
    const placed = [];
    const free = (P) => placed.every((q) => !overlap(P, q));
    const plots = PLOTS.filter((q) => q.block === b.id);
    for (const q of plots) placed.push(q.P);
    const D = rnd(...Z.D);
    const hill = b.cx * 0.013 + b.cz * 0.017;
    const mid = (Z.f[0] + Z.f[1]) / 2;
    const mood = 0.5 + 0.5 * Math.sin(hill * 5.1); // Höhe schwankt von Block zu Block
    const floors = () => Math.max(Z.f[0], Math.min(Z.f[1] + 1, Math.round(mix(Z.f[0], mid + 1, mood) + rnd(-1.4, 2))));
    const n = sides.length;
    // Ecklängen
    const want = C.map((c) => (c.reflex ? 0 : Math.max(Z.corner[0], Math.min(Z.corner[1], D / Math.tan(Math.min(c.phi, 2.4) / 2)))));
    const wa = want.slice(); const wb = want.slice(); // vor / nach der Ecke
    sides.forEach((s, i) => {
      const j = (i + 1) % n;
      const sum = wb[i] + wa[j];
      const rest = s.len - sum;
      if (rest < Z.w[0] * 0.6) { const k = s.len / sum; wb[i] *= k; wa[j] *= k; }
    });
    const lots = [];
    C.forEach((c, i) => {
      if (c.reflex) return;
      const a = sides[(i + n - 1) % n]; const s = sides[i];
      const cutOn = chance(Z.cut[0]) || c.phi < 1.1;
      let lot = null;
      for (const d of [D, D * 0.8, D * 0.62]) {
        lot = cornerLot(a, c, s, wa[i], wb[i], d, cutOn ? Z.cut[1] * (c.phi < 1.1 ? 1.25 : 1) : 0, Z.arc || 1);
        if (polyArea(lot.P) > 40 && free(lot.P)) break;
        lot = null;
      }
      if (!lot) return;
      placed.push(lot.P);
      lots.push({ ...lot, corner: true, cut: cutOn });
    });
    // längste Seite bekommt den Durchgang in den Hof
    const room4 = (i) => sides[i].len - wb[i] - wa[(i + 1) % n] - (plots.some((q) => q.side === i) ? 1000 : 0);
    let long = 0;
    sides.forEach((s, i) => { if (room4(i) > room4(long)) long = i; });
    sides.forEach((s, i) => {
      let p = wb[i]; const e = s.len - wa[(i + 1) % n];
      const plot = plots.find((q) => q.side === i);
      const gap = i === long && e - p > 14 && !plot ? p + (e - p) * rnd(0.3, 0.7) : null;
      const parts = plot ? [[p, plot.s0 - 0.2], [plot.s1 + 0.2, e]] : gap === null ? [[p, e]] : [[p, gap - 2.1], [gap + 2.1, e]];
      if (gap !== null) passage(b, s, gap, D);
      for (const [p0, e0] of parts) {
        p = p0;
        if (e0 - p < 4.5) continue;
        const m = Math.max(1, Math.round((e0 - p) / rnd(...Z.w)));
        // ungleich breite Grundstücke
        let w = Array.from({ length: m }, () => rnd(0.75, 1.3)); const sum = w.reduce((q, v) => q + v, 0);
        w = w.map((v) => (v / sum) * (e0 - p0));
        for (const l of w) {
          const s0 = p; p += l;
          if (l < 4) continue;
          if (m > 2 && chance(Z.gap)) { pocket(s, s0, p, D); continue; }
          const set = chance(0.14) && l > 9 && zone !== 'altstadt' ? rnd(1.5, 3) : 0;
          for (const d of [D * rnd(0.92, 1.12), D * 0.8, D * 0.6]) {
            const lot = rowLot(s, s0, p, d, set);
            if (polyArea(lot.P) < 30 || !free(lot.P)) continue;
            placed.push(lot.P);
            lots.push(lot);
            break;
          }
        }
      }
    });
    for (const lot of lots) {
      let st = style(Z.st);
      let f = floors();
      if (lot.corner && chance(0.6)) f += 1;
      if (zone === 'strand' && b.cx > 560) f = Math.round(rnd(4, 9));
      if (st.name === 'halle') { f = Math.max(1, Math.min(2, f)); }
      if (st.name === 'glas' || st.name === 'raster') f += 2;
      if (lot.P.length !== 4 && st.roof === 'sattel') st.roof = 'zelt';
      if (lot.corner && lot.P.length === 4 && st.roof === 'sattel') { st.roof = 'zelt'; }
      if (lot.cut) { st.corner = 'zu'; if (!Z.arc) st.eck = st.g; }
      if (Z.arc && lot.cut) st.corner = null;
      // Seitenwand ohne Nachbarhaus: Fenster statt Brandwand
      const kind = lot.kind.map((k, i) => {
        if (k !== 'seite') return k;
        const p = lot.P[i]; const q = lot.P[(i + 1) % lot.P.length]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (l < 4) return k;
        const nx = ((q[1] - p[1]) / l) * 1.6; const nz = (-(q[0] - p[0]) / l) * 1.6;
        return [0.2, 0.5, 0.8].some((t) => { const x = p[0] + (q[0] - p[0]) * t + nx; const z = p[1] + (q[1] - p[1]) * t + nz; return placed.some((P) => P !== lot.P && inPoly(P, x, z)); }) ? k : 'hof';
      });
      const y = floorLevel(lot);
      const spec = { ...st, floors: f, y };
      const c = [(lot.P[0][0] + lot.P[lot.P.length >> 1][0]) / 2, (lot.P[0][1] + lot.P[lot.P.length >> 1][1]) / 2];
      if (lot.corner && !['halle', 'loft'].includes(st.name)) corners.push({ zone, P: lot.P, kind, spec, x: c[0], z: c[1], cut: lot.cut });
      else house(lot.P, kind, spec);
    }
    yard(b, D);
  }

  /** Höhe des Erdgeschosses: Mitte der Straßenfront */
  function floorLevel(lot) {
    const F = [];
    lot.kind.forEach((k, i) => { if (k === 'front' || k === 'eck') { const p = lot.P[i]; const q = lot.P[(i + 1) % lot.P.length]; F.push(ground(p), ground(q), ground([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2])); } });
    F.sort((a, b) => a - b);
    return F.length ? F[Math.floor(F.length * 0.6)] + 0.02 : ground(lot.P[0]);
  }

  /** Durchgang zum Hof */
  function passage(b, s, m, D) {
    const l = rowLot(s, m - 1.9, m + 1.9, D + 2);
    drape(bag, 'cSet', l.P, CURB + 0.02, 2.6);
  }
  /** Baulücke: kleiner Garten mit Baum hinter einer Mauer */
  function pocket(s, s0, s1, D) {
    const l = rowLot(s, s0 + 0.2, s1 - 0.2, D * 0.9, 1.2);
    if (polyArea(l.P) < 12) return;
    drape(bag, 'cLawn', l.P, CURB + 0.02, 5);
    const c = l.P.reduce((q, p) => [q[0] + p[0] / 4, q[1] + p[1] / 4], [0, 0]);
    out.trees.push([c[0], c[1], rnd(0.55, 0.8)]);
  }
  /** Hof in der Blockmitte: Rasen, Wege, Bäume, Schuppen */
  function yard(b, D) {
    const Q = shrink(ring(b.inner, 6), D + 3);
    if (polyArea(Q) < 90 || polyArea(Q) > b.area) return;
    // nur gültige Punkte (Versatz kann sich überschlagen)
    if (Q.some((p) => !inPoly(b.inner, p[0], p[1]))) return;
    const green = b.zone !== 'fabrik' && b.zone !== 'hafen';
    if (green) drape(bag, 'cLawn', Q, CURB + 0.02, 5);
    const n = Math.min(9, Math.round(polyArea(Q) / 90));
    for (let i = 0; i < n; i++) {
      const p = Q[(R() * Q.length) | 0]; const t = rnd(0.15, 0.9);
      if (green) out.trees.push([mix(b.cx, p[0], t), mix(b.cz, p[1], t), rnd(0.5, 0.85)]);
    }
  }

  // -------------------------------------------------------------- Hochhäuser

  /** Prisma mit Fenstern rundum; seed bleibt über alle Stufen gleich */
  function prism(P, y0, floors, o) {
    const y1 = y0 + floors * 3;
    const n = P.length;
    const s = o.seed || seed++;
    const ids = P.map((p, i) => {
      const u = P[(i + n - 1) % n]; const v = P[(i + 1) % n];
      const l1 = Math.hypot(p[0] - u[0], p[1] - u[1]); const l2 = Math.hypot(v[0] - p[0], v[1] - p[1]);
      const cos = ((p[0] - u[0]) * (v[0] - p[0]) + (p[1] - u[1]) * (v[1] - p[1])) / (l1 * l2);
      return o.corner !== 'zu' && l1 > 3.4 && l2 > 3.4 && Math.abs(cos) < 0.45 ? room++ : 0;
    });
    for (let i = 0; i < n; i++) face(P[i], P[(i + 1) % n], y0, y1, { layer: L[o.up], kind: o.office ? 1 : 0, tint: o.tint, seed: s, off: -1, shift: 0 }, { cr: ids[i], cl: ids[(i + 1) % n], pier0: o.corner === 'zu' ? 1 : 0, pier1: o.corner === 'zu' ? 1 : 0 });
    return y1;
  }
  /** regelmäßiges Vieleck (Umlauf wie die Blöcke) */
  const ngon = (cx, cz, r, n, rot = 0, rz = r) => Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * TAU; const x = Math.cos(a) * r; const z = Math.sin(a) * rz; return [cx + x, cz + z]; });
  const rect = (cx, cz, w, d, rot) => { const c = Math.cos(rot); const s = Math.sin(rot); return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]) => [cx + x * c - z * s, cz + x * s + z * c]); };
  /** Rechteck mit abgeschrägten Ecken */
  const oct = (cx, cz, w, d, rot, e) => { const c = Math.cos(rot); const s = Math.sin(rot); const a = w / 2; const b = d / 2; return [[-a + e, -b], [a - e, -b], [a, -b + e], [a, b - e], [a - e, b], [-a + e, b], [-a, b - e], [-a, -b + e]].map(([x, z]) => [cx + x * c - z * s, cz + x * s + z * c]); };

  function solid(P, y0, y1) { colliders.push(polyCollider(P, y0, y1)); }
  /** Dachabschluss eines Turms: Brüstung, Technik, Mast mit Warnlicht */
  function crown(P, y, o, mast = 0) {
    B.cap(P, y);
    B.parapet(P, y, 1.3, o.trim, 0.4);
    const Q = shrink(P, 3.2);
    const c = P.reduce((q, p) => [q[0] + p[0] / P.length, q[1] + p[1] / P.length], [0, 0]);
    if (polyArea(Q) > 30) { for (let i = 0; i < Q.length; i++) B.wall(Q[i], Q[(i + 1) % Q.length], y, y + 4, { layer: L.blech, tint: tone(o.trim, 0.8), seed: 1, plain: true, v0: 6 }); B.cap(Q, y + 4); roofBits(shrink(Q, 1.2), y + 4, 1.2); }
    if (mast) { B.cyl(c[0], c[1], 0.45, 0.12, y + 4, y + 4 + mast, 6, METAL, 'hP', false); beacons.push({ x: c[0], y: y + 4.6 + mast, z: c[1], p: R(), s: 2.4 }); }
    return y + 4 + mast;
  }

  /** Sockelbau, der der Straße folgt */
  function podium(P, floors, o) {
    const k = P.map(() => 'front');
    return house(P, k, { ...o, floors, roof: 'flach', parapet: 1, bits: 0.6 });
  }
  /** Grundriss des Blocks, vereinfacht und nach innen versetzt */
  function plate(b, set, step = 7) {
    const { sides, corners: C } = sidesOf(b.inner);
    const P = [];
    sides.forEach((s, i) => {
      const e = C[i].phi < 1.2 ? 4 : 2.6;
      const a = Math.min(e, s.len * 0.3);
      const m = Math.max(1, Math.round((s.len - 2 * a) / step));
      // gerade Seiten brauchen keine Zwischenpunkte
      let bow = 0; const A = at(s, a).p; const Z = at(s, s.len - a).p; const l = Math.hypot(Z[0] - A[0], Z[1] - A[1]);
      for (let k = 1; k < m; k++) { const q = at(s, mix(a, s.len - a, k / m)).p; bow = Math.max(bow, Math.abs(((Z[0] - A[0]) * (q[1] - A[1]) - (Z[1] - A[1]) * (q[0] - A[0])) / l)); }
      const mm = bow < 0.35 ? 1 : m;
      for (let k = 0; k <= mm; k++) P.push(at(s, mix(a, s.len - a, k / mm)).p);
    });
    return set ? shrink(P, set) : P;
  }

  const TOWER = {
    /** abgetreppter Steinturm mit Spitze */
    stufen(cx, cz, rot, w, d, floors, y, o) {
      let y0 = y; let a = w; let b = d; let left = floors;
      const parts = [0.42, 0.28, 0.18, 0.12];
      parts.forEach((q, i) => {
        const f = i === 3 ? left : Math.round(floors * q); left -= f;
        if (f < 1) return;
        const P = oct(cx, cz, a, b, rot, 2.2 + i * 0.4);
        const y1 = prism(P, y0, f, o);
        B.ledge(P, y1 - 0.3, 0.8, 0.35, o.trim);
        B.cap(P, y1 + 0.45);
        solid(P, i ? y0 : y - 8, y1 + 0.5);
        dicht(P, y1);
        y0 = y1 + 0.45; a *= 0.78; b *= 0.78;
      });
      B.cyl(cx, cz, a * 0.42, 0.9, y0, y0 + 9, 8, tone(o.trim, 0.9), 'hP', false);
      B.cyl(cx, cz, 0.8, 0.08, y0 + 9, y0 + 27, 6, METAL, 'hP', false);
      beacons.push({ x: cx, y: y0 + 27, z: cz, p: R(), s: 2.4 });
    },
    /** Scheibenhochhaus */
    scheibe(cx, cz, rot, w, d, floors, y, o) {
      const P = rect(cx, cz, w, d, rot);
      const y1 = prism(P, y, floors, o);
      solid(P, y - 8, y1 + 1.3);
      dicht(P, y1);
      crown(P, y1, o, chance(0.5) ? rnd(6, 14) : 0);
      // senkrechte Rippen an den Schmalseiten
      for (const s of [-1, 1]) { const c = Math.cos(rot); const n = Math.sin(rot); B.box(cx + c * s * (w / 2 + 0.25), cz + n * s * (w / 2 + 0.25), -n, c, 2.4, 0.5, y, y1 + 3, o.trim, 'hP'); }
      return y1;
    },
    /** runder Turm */
    rund(cx, cz, rot, w, d, floors, y, o) {
      const P = ngon(cx, cz, w / 2, 14, rot);
      const y1 = prism(P, y, floors, { ...o, corner: 'zu0' });
      solid(P, y - 8, y1 + 1.3);
      dicht(P, y1);
      for (let f = 6; f < floors; f += 6) B.ledge(P, y + f * 3 - 0.15, 0.3, 0.5, o.trim);
      const Q = ngon(cx, cz, w / 2 + 0.9, 14, rot);
      B.ledge(P, y1 - 0.2, 1, 0.9, o.trim);
      void Q;
      crown(P, y1 + 0.2, o, rnd(10, 18));
    },
    /** sich verjüngender Glasturm (schräge Seiten) */
    keil(cx, cz, rot, w, d, floors, y, o) {
      const s = seed++;
      const steps = Math.max(3, Math.round(floors / 5));
      let y0 = y; let P = oct(cx, cz, w, d, rot, 3);
      let done = 0;
      for (let i = 0; i < steps; i++) {
        const f = Math.round((floors * (i + 1)) / steps) - done; const v0 = done * 3; done += f;
        const k = 1 - 0.42 * Math.pow((i + 1) / steps, 1.7);
        const T = oct(cx, cz, w * k, d * k, rot, 3 * k);
        const y1 = y0 + f * 3;
        for (let e = 0; e < 8; e++) { const a = P[e]; const b = P[(e + 1) % 8]; const l = Math.hypot(P[e][0] - b[0], P[e][1] - b[1]); void a; B.skin(P[e], b, y0, T[e], T[(e + 1) % 8], y1, { layer: L[o.up], kind: 1, tint: o.tint, seed: s, n: Math.max(1, Math.round((e % 2 ? 4.2 : l) / 3)) }, v0); }
        solid(P, i ? y0 : y - 8, y1);
        dicht(T, y1);
        P = T; y0 = y1;
      }
      const m = y0 + 11;
      for (let e = 0; e < 8; e++) { const a = P[e]; const b = P[(e + 1) % 8]; const A = [mix(a[0], cx, 0.7), mix(a[1], cz, 0.7)]; const Q = [mix(b[0], cx, 0.7), mix(b[1], cz, 0.7)]; B.quad('hP', [b[0], y0, b[1]], [a[0], y0, a[1]], [A[0], m, A[1]], [Q[0], m, Q[1]], tone(o.trim, 0.92)); }
      B.cyl(cx, cz, 0.7, 0.1, m - 1, m + 16, 6, METAL, 'hP', false);
      beacons.push({ x: cx, y: m + 16.4, z: cz, p: R(), s: 2.6 });
    },
    /** gedrehter Turm: jede Lage etwas weiter gedreht */
    dreh(cx, cz, rot, w, d, floors, y, o) {
      const s = seed++;
      const per = 2; const N = Math.round(floors / per);
      for (let i = 0; i < N; i++) {
        const P = oct(cx, cz, w, d, rot + i * 0.045, 2.4);
        const y0 = y + i * per * 3;
        prism(P, y0, per, { ...o, seed: s + i * 0.01, corner: 'zu0' });
        B.ledge(P, y0 + per * 3 - 0.45, 0.45, 0.55, o.trim);
        B.cap(shrink(P, -0.1), y0 + per * 3, 'hP', o.trim);
      }
      const y1 = y + N * per * 3;
      solid(ngon(cx, cz, w / 2 + 0.8, 12), y - 8, y1 + 1);
      dicht(ngon(cx, cz, Math.min(w, d) / 2 - 0.1, 12), y1);
      crown(oct(cx, cz, w - 1, d - 1, rot + N * 0.045, 2.4), y1, o, 14);
    },
    /** zwei Scheiben mit Himmelsbrücke */
    zwilling(cx, cz, rot, w, d, floors, y, o) {
      const c = Math.cos(rot); const s = Math.sin(rot); const g = d * 0.95;
      TOWER.scheibe(cx - s * g, cz + c * g, rot, w, d, floors, y, o);
      TOWER.scheibe(cx + s * g, cz - c * g, rot, w, d, floors - 5, y, { ...o });
      const yb = y + Math.round(floors * 0.55) * 3;
      const P = rect(cx, cz, 5.4, 2 * g - d, rot);
      prism(P, yb, 2, { ...o, corner: 'zu0' });
      B.cap(P, yb + 6); B.under(P, yb, o.trim); B.ledge(P, yb - 0.3, 0.5, 0.25, o.trim); B.ledge(P, yb + 5.8, 0.6, 0.25, o.trim);
      solid(P, yb, yb + 6);
    },
  };

  /** Block im Zentrum: Sockelbau über den ganzen Block, darauf Türme */
  function downtown(b, o) {
    const P = plate(b, o.set ?? 1.2);
    const F = b.inner.map(ground);
    const y = (Math.min(...F) + Math.max(...F)) / 2 + 0.02;
    const st = STYLE[o.base || 'raster']();
    const p = podium(P, o.podium, { ...st, y, corner: 'zu', eck: st.g, garden: true });
    out.podiums.push({ id: b.id, P, y });
    for (const t of o.towers) {
      const s = { ...STYLE[t.st](), ...(t.tint ? { tint: rgb(t.tint) } : {}) };
      TOWER[t.k](t.x, t.z, t.rot || 0, t.w, t.d || t.w, t.f, p.y2, { ...s, office: t.office ?? s.office });
    }
  }
  const DOWNTOWN = {
    0: { podium: 13, base: 'altbau', towers: [], flat: true },
    1: { podium: 9, base: 'glas', towers: [] },
    3: { podium: 3, base: 'raster', towers: [{ k: 'rund', x: 212, z: 12, w: 25, f: 34, st: 'balkon', tint: '#f0ece2' }] },
    4: { podium: 3, base: 'beton', towers: [{ k: 'dreh', x: 160, z: -13, w: 22, f: 40, st: 'glas', tint: '#a9c0cc', rot: 0.4 }] },
    5: { podium: 3, base: 'raster', towers: [{ k: 'zwilling', x: 163, z: -89, w: 24, d: 13, f: 30, st: 'band', rot: 1.25, tint: '#5f7384' }] },
    6: { podium: 5, base: 'klinker', towers: [{ k: 'stufen', x: 231, z: -127, w: 27, d: 24, f: 44, st: 'raster', tint: '#d9ccb2', office: true, rot: 0 }, { k: 'scheibe', x: 264, z: -131, w: 14, d: 17, f: 15, st: 'putz', rot: 0.35 }, { k: 'scheibe', x: 199, z: -131, w: 14, d: 17, f: 19, st: 'klinker', rot: -0.35 }] },
    7: { podium: 3, base: 'glas', towers: [{ k: 'keil', x: 310, z: -92, w: 27, d: 25, f: 38, st: 'glas', rot: 0.5, tint: '#8fb3bd' }] },
  };
  /** einzelne höhere Häuser in der inneren Stadt */
  const MIDTOWN = {
    9: [{ k: 'scheibe', x: 352, z: 2, w: 26, d: 14, f: 21, st: 'balkon', rot: 0.9 }],
    11: [{ k: 'scheibe', x: 198, z: 84, w: 24, d: 14, f: 17, st: 'band', rot: 0.05 }],
    14: [{ k: 'stufen', x: 198, z: -199, w: 22, d: 20, f: 24, st: 'raster', rot: 0.1 }],
    8: [{ k: 'rund', x: 392, z: -97, w: 20, f: 19, st: 'glas' }],
    37: [{ k: 'scheibe', x: 503, z: -118, w: 26, d: 14, f: 19, st: 'apart', rot: 1.5 }],
    29: [{ k: 'rund', x: 418, z: -208, w: 21, f: 17, st: 'apart' }],
    71: [{ k: 'scheibe', x: 372, z: 243, w: 22, d: 13, f: 14, st: 'beton', rot: 0.15 }],
  };

  // -------------------------------------------------------------- Hang: Stadtvillen und Reihenhäuser

  function hillside(b) {
    const { sides, corners: C } = sidesOf(b.inner);
    if (sides.length < 2) return;
    const placed = [];
    const rowHouses = b.id % 3 === 0;
    sides.forEach((s, i) => {
      const a0 = C[i].phi < 1.3 ? 13 : 8; const a1 = C[(i + 1) % C.length].phi < 1.3 ? 13 : 8;
      let p = a0; const e = s.len - a1;
      const m = Math.max(1, Math.round((e - p) / (rowHouses && i % 2 ? 8.4 : 19)));
      const w = (e - p) / m;
      if (w < 7) return;
      const tight = rowHouses && i % 2;
      const st0 = style(tight ? ['putz', 2, 'klinker', 2] : ['putz', 3, 'klinker', 1, 'balkon', 1.4]);
      for (let k = 0; k < m; k++, p += w) {
        const set = tight ? 3.6 : rnd(4.5, 7);
        const bw = tight ? w : Math.min(w - 5, rnd(11, 15.5));
        const c = p + w / 2 + (tight ? 0 : rnd(-1, 1));
        let lot = null;
        for (const d of tight ? [10.5, 8.5] : [rnd(10, 12.5), 9]) {
          lot = rowLot(s, c - bw / 2, c + bw / 2, d, set);
          if (placed.some((q) => overlap(lot.P, shrink(q, tight ? 0 : -1.5)))) { lot = null; continue; }
          break;
        }
        if (!lot) continue;
        placed.push(lot.P);
        const st = tight ? { ...st0, tint: pick(PASTELL) } : style(['putz', 3, 'klinker', 1, 'balkon', 1.6]);
        const modern = st.name === 'balkon';
        const y = Math.max(...lot.P.slice(0, 2).map(ground)) + 0.05;
        const front = ground(at(s, c).p);
        const kind = tight ? ['front', k === m - 1 ? 'hof' : 'seite', 'hof', k === 0 ? 'hof' : 'seite'] : ['front', 'hof', 'hof', 'hof'];
        house(lot.P, kind, { ...st, y, floors: tight ? 2 : modern ? pick([1, 2]) : pick([1, 1, 2]), g: modern ? 'lobby' : 'sockel', gh2: modern ? 'lobby' : 'sockel', corner: 'zu', tiles: pick(chance(0.5) ? DACHROT : SCHIEFER), roof: modern ? 'flach' : 'sattel', pitch: 0.45, hip: !tight && chance(0.6) ? 4 : 0, free: !tight, dormers: chance(0.4), erker: false, balcony: null, garden: modern, band: false, tank: false });
        // Weg zur Tür, Mauer mit Hecke
        const door = rowLot(s, c - 0.8, c + 0.8, set, 0);
        drape(bag, 'cSlab', door.P, CURB + 0.03, 3);
        steps(s, c, set, front, y);
        for (const [q0, q1] of tight ? [[p + 0.3, c - 1], [c + 1, p + w - 0.3]] : [[p + 0.4, c - 1.1], [c + 1.1, p + w - 0.4]]) hedge(s, q0, q1, 0.35, tight ? 0.8 : 1.15);
        if (!tight) {
          const t = rowLot(s, p + 1, p + 2, 2, set + rnd(2, 8)).P[0];
          out.trees.push([t[0], t[1], rnd(0.55, 0.9)]);
        }
      }
    });
    const Q = shrink(ring(b.inner, 6), 22);
    if (polyArea(Q) > 60 && Q.every((p) => inPoly(b.inner, p[0], p[1]))) for (let i = 0; i < 7; i++) { const p = Q[(R() * Q.length) | 0]; const t = rnd(0.1, 1); out.trees.push([mix(b.cx, p[0], t), mix(b.cz, p[1], t), rnd(0.6, 1)]); }
  }
  /** Stufen vom Gehweg zur Haustür */
  function steps(s, c, set, y0, y1) {
    const n = Math.min(14, Math.ceil((y1 - y0) / 0.18));
    if (n < 1) return;
    const q = at(s, c);
    const d = Math.min(0.32, (set - 0.4) / n);
    for (let i = 0; i < n; i++) {
      const m = set - (n - i) * d * 0.5; // Stufen wachsen zur Tür hin
      B.box(q.p[0] + q.n[0] * m, q.p[1] + q.n[1] * m, q.t[0], q.t[1], 1.8, (n - i) * d, y0 - 0.5, y0 + (i + 1) * ((y1 - y0) / n), CONC, 'hP');
    }
    const a = at(s, c - 0.9); const b = at(s, c + 0.9);
    void a; void b;
  }
  function hedge(s, s0, s1, off, h) {
    const n = Math.max(1, Math.round((s1 - s0) / 5));
    const col = rgb(pick(['#4b6f3a', '#567a41', '#416433']));
    for (let i = 0; i < n; i++) {
      const a = at(s, mix(s0, s1, i / n)); const b = at(s, mix(s0, s1, (i + 1) / n));
      const A = [a.p[0] + a.n[0] * off, a.p[1] + a.n[1] * off]; const Z = [b.p[0] + b.n[0] * off, b.p[1] + b.n[1] * off];
      const l = Math.hypot(Z[0] - A[0], Z[1] - A[1]);
      if (l < 0.6) continue;
      const ux = (Z[0] - A[0]) / l; const uz = (Z[1] - A[1]) / l;
      const cx = (A[0] + Z[0]) / 2; const cz = (A[1] + Z[1]) / 2;
      B.at(cx, cz);
      const y = Math.min(ground(A), ground(Z)); const top = Math.max(ground(A), ground(Z)) + h;
      // niedrige Mauer, darüber Hecke
      B.box(cx, cz, ux, uz, l + 0.05, 0.42, y - 0.4, top - h * 0.55, rgb('#b9b1a2'), 'hP');
      B.box(cx, cz, ux, uz, l, 0.62, top - h * 0.55, top, tone(col, rnd(0.9, 1.1)), 'hP');
      colliders.push({ minX: cx - l / 2 - 0.4, maxX: cx + l / 2 + 0.4, minZ: cz - l / 2 - 0.4, maxZ: cz + l / 2 + 0.4, minY: y - 1, maxY: top, obb: true, cx, cz, ux, uz, hl: l / 2, hw: 0.3, cam: false });
    }
  }

  // -------------------------------------------------------------- alles bauen

  for (const b of BLOCKS) {
    if (b.use || !b.inner || b.slab) continue;
    R = mulberry32(1000 + b.id * 77);
    B.at(b.cx, b.cz);
    if (DOWNTOWN[b.id]) downtown(b, DOWNTOWN[b.id]);
    else if (b.zone === 'hang') hillside(b);
    else {
      perimeter(b, b.zone === 'zentrum' ? 'mitte' : b.zone);
      for (const t of MIDTOWN[b.id] || []) {
        const s = { ...STYLE[t.st]() };
        B.at(t.x, t.z);
        const y = ground([t.x, t.z]);
        // Sockelgeschoss des Turms im Hof
        const P = t.k === 'rund' ? ngon(t.x, t.z, t.w / 2, 14) : rect(t.x, t.z, t.w, t.d || t.w, t.rot || 0);
        for (let i = 0; i < P.length; i++) B.wall(P[i], P[(i + 1) % P.length], y - 1.5, y + 4.5, { layer: G.lobby[0], off: G.lobby[1] - 1.5, tint: s.tint, seed: 3, v0: 0 });
        TOWER[t.k](t.x, t.z, t.rot || 0, t.w, t.d || t.w, t.f, y + 4.5, s);
      }
    }
  }
  // Läden: nur wenige, verteilt auf die Viertel, immer an einer Ecke
  R = mulberry32(4242);
  const quota = { mitte: 8, altstadt: 9, strand: 5, west: 5, fabrik: 2 };
  let id = 0;
  const order = corners.map((c) => [R(), c]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
  for (const c of order) {
    const far = out.shops.every((s) => Math.hypot(s.x - c.x, s.z - c.z) > 48);
    if (quota[c.zone] > 0 && far && c.P.length <= 6) {
      quota[c.zone]--;
      const [name, color, type] = SHOPS[id % SHOPS.length];
      c.spec.shop = id % SHOPS.length;
      c.spec.shopTint = rgb('#e8e3d6');
      const i = c.kind.indexOf('front');
      const p = c.P[i]; const q = c.P[i + 1];
      const w = Math.hypot(q[0] - p[0], q[1] - p[1]); // n = nach außen, w = Breite der Front
      const m = c.P.reduce((s, r) => [s[0] + r[0] / c.P.length, s[1] + r[1] / c.P.length], [0, 0]);
      const s = Math.sign((q[1] - p[1]) * (p[0] - m[0]) - (q[0] - p[0]) * (p[1] - m[1])) || 1;
      out.shops.push({ id: c.spec.shop, name, color, type, x: c.x, z: c.z, door: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], y: c.spec.y, w, n: [((q[1] - p[1]) / w) * s, (-(q[0] - p[0]) / w) * s] });
      id++;
    }
  }
  for (const c of corners) { R = mulberry32((c.x * 31 + c.z * 17) | 0); house(c.P, c.kind, c.spec); }
  out.corners = corners;
  await weiter(0.6);
  // besondere Orte: Rathaus, Oper, Kirche, Stadion, Parks …
  R = mulberry32(99);
  out.live = buildSights({ B, bag, house, style: (k) => STYLE[k](), ngon, colliders, H, out, tone, villas }).live;
  out.live.stoffe = mats; // für bewegliche Stücke (B.lose)
  await weiter(0.68);
  B.flush(put, mats);
  return out;
}
