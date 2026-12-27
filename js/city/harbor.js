import { BLOCKS, CURB, SEA, slabHeight } from './plan.js';
import { inPoly } from './graph.js';
import { shrink, rgb, L, G } from './builder.js';
import { railCollider } from './ground.js';
import { polyCollider } from '../polybox.js';
import { addLadder } from '../leitern.js';
import { hafenKit, FARBE } from './hafenteile.js';
import { frame, STEIN, HELL, HOLZ, GRAU, DUNKEL, ROT } from './sights.js';

// Hafen: Kaimauer mit Kopfbalken, Fendern, Reifen, Pollern, Rettungsringen und Leitern, Boden mit Kranschienen,
// Rinnen und Aufschriften; dazu Kräne, Container, Frachtschiff, Leuchtturm und Fischhalle.
// Südpier (z 388–418) = Umschlag, Nordpier (z 300–330) = Fischerei, dazwischen das Hafenbecken.

/** Höhe der Kaifläche */
export const KAI = 1.7 + CURB;
const TIEF = -10.5;

export function buildHarbor(kit) {
  const { B, colliders, H, rnd, pick, V, prism, place, solid, live, ngon, tone, beam, out } = kit;
  const T = hafenKit(kit);
  const { container } = T;
  const b = BLOCKS.find((q) => q.use === 'hafen'); const Y = KAI;
  B.sector = (x, z) => [3, z < 359 ? 1 : 2]; // zwei Teile: Fischerei und Umschlag
  quay(kit, T, b);
  ground(kit, T);
  const gy = (x, z) => (x > 556 ? Y : slabHeight(H, x, z) + CURB);
  const steel = rgb('#d0802c'); const blue = rgb('#2f6d96');
  // Container
  const stack = (x, z, along, n, y = Y) => { for (let i = 0; i < n; i++) container(x, z, along, y + i * 2.6); const [ex, ez] = along ? [1.22, 6.05] : [6.05, 1.22]; colliders.push({ minX: x - ex, maxX: x + ex, minZ: z - ez, maxZ: z + ez, minY: y - 1, maxY: y + n * 2.6 - 0.02 }); };
  for (const x of [571, 573.6, 576.2, 588, 590.6]) for (let z = 341; z < 432; z += 13.2) { const n = (rnd(0, 4.4)) | 0; if (n && !(z > 385 && z < 392)) stack(x, z, true, n); }
  for (const z of [410, 412.6]) for (const x of [612, 625, 650, 663]) { const n = (rnd(0.6, 3.4)) | 0; if (n) stack(x, z, false, n); }
  // Lagerhallen
  const lot = (F, u, v, w, d) => { const Q = F.rect(u, v, w, d); return [Q[0], Q[1], Q[2], Q[3]]; };
  for (const [x, z, w, d, t] of [[553, 316, 17, 38, '#9a5b45'], [556, 372, 18, 34, '#8a6a58'], [553, 418, 17, 30, '#a07a5c']]) {
    const F = frame(x, z, Math.PI / 2); const P = lot(F, 0, 0, d, w); if (!P.every((p) => inPoly(b.poly, p[0], p[1]))) continue;
    const y = Math.max(...P.map((p) => gy(p[0], p[1]))) + 0.02; B.at(x, z);
    for (let i = 0; i < 4; i++) { const p = P[i]; const q = P[(i + 1) % 4]; const lo = Math.min(gy(p[0], p[1]), gy(q[0], q[1])) - 0.6; B.wall(p, q, lo, y, { layer: G.stein[0], off: G.stein[1], tint: STEIN, plain: true, seed: 1 }); B.wall(p, q, y, y + 4.5, { layer: G.tor[0], off: G.tor[1], tint: rgb(t), seed: 7 + i, kind: 0 }); B.wall(p, q, y + 4.5, y + 7.5, { layer: L.loft, tint: rgb(t), seed: 9 + i, off: -1 }); }
    B.gable(P, y + 7.5, 3.4, rgb('#6f6a64'), rgb(t), { over: 0.5, side: 0.4 }); solid(P, y - 3, y + 7.5, { roof: (px) => y + 7.5 + Math.max(0, 3.4 * (1 - Math.abs(px - x) / (w / 2))) });
    out.doors.push([P[0][0], P[0][1], y]);
  }
  // Containerbrücken auf dem Südpier
  const crane = (x) => {
    B.at(x, 404); const z0 = 396.5; const z1 = 415; const top = Y + 27; const c = blue;
    for (const s of [-1, 1]) for (const z of [z0, z1]) { B.box(x + s * 7, z, 1, 0, 1.1, 1.1, Y, top, c); B.box(x + s * 7, z, 1, 0, 2.6, 1.6, Y, Y + 1.3, steel); colliders.push({ minX: x + s * 7 - 1.3, maxX: x + s * 7 + 1.3, minZ: z - 0.8, maxZ: z + 0.8, minY: Y - 1, maxY: Y + 12 }); }
    for (const z of [z0, z1]) for (const h of [Y + 9, top - 1.2]) B.box(x, z, 1, 0, 14, 0.9, h, h + 1.2, c, 'hP', true);
    for (const s of [-1, 1]) { B.box(x + s * 7, (z0 + z1) / 2, 0, 1, z1 - z0, 0.9, Y + 9, Y + 10.2, c, 'hP', true); beam([x + s * 7, Y + 10, z0], [x + s * 7, top - 1, z1], 0.28, c); }
    for (const s of [-1, 1]) { B.box(x + s * 2.2, 385, 0, 1, 82, 1, top, top + 1.6, c, 'hP', true); beam([x + s * 2.2, top + 13, z0], [x + s * 2.2, top + 1.6, 348], 0.16, GRAU); beam([x + s * 2.2, top + 13, z0], [x + s * 2.2, top + 1.6, 372], 0.16, GRAU); beam([x + s * 2.2, top + 13, z0], [x + s * 2.2, top + 1.6, 424], 0.16, GRAU); beam([x + s * 2.2, top + 1, z0], [x + s * 2.2, top + 13.4, z0], 0.35, c); beam([x + s * 2.2, top + 1, z1], [x + s * 2.2, top + 13, z0], 0.25, c); }
    for (let z = 346; z < 425; z += 6) B.box(x, z, 1, 0, 4, 0.4, top + 0.5, top + 1, c, 'hP', true);
    B.box(x, z1 - 2, 1, 0, 5, 7, top + 1.6, top + 5, HELL); const t = 366; B.box(x, t, 1, 0, 5, 3, top - 0.6, top, steel, 'hP', true); B.box(x + 1.2, t + 3, 1, 0, 1.8, 2, top - 2.8, top - 0.2, rgb('#dfe5e8'), 'hP', true); B.box(x + 1.2, t + 1.98, 1, 0, 1.5, 0.06, top - 2.2, top - 0.9, DUNKEL);
    const h = top - 12; for (const [u, v] of [[-1, -0.8], [1, -0.8], [-1, 0.8], [1, 0.8]]) B.box(x + u, t + v, 1, 0, 0.06, 0.06, h + 0.5, top, DUNKEL, 'hD'); B.box(x, t, 1, 0, 12, 2.2, h, h + 0.5, steel, 'hP', true); container(x, t, false, h - 2.6);
    live.beacons.push({ x, y: top + 14, z: z0 });
  };
  crane(632); crane(664);
  // Frachtschiff am Südpier
  {
    const cx = 652; const cz = 380.6; const len = 82; const bw = 7; const deck = SEA + 6.6; const sea = SEA - 2.5; B.at(cx, cz);
    const shape = (f, k) => [[-len / 2, -bw * f * 0.86], [len / 2 - 17, -bw * f], [len / 2 - 6, -bw * f * 0.62], [len / 2 + k, 0], [len / 2 - 6, bw * f * 0.62], [len / 2 - 17, bw * f], [-len / 2, bw * f * 0.86]].map(([u, v]) => [cx + u, cz + v]);
    const lvl = [[0.82, -5, sea], [0.9, -3, SEA + 0.5], [0.98, 0, SEA + 4], [1, 2.4, deck], [1.01, 3.2, deck + 1.2]]; const col = [rgb('#8f3428'), rgb('#22384a'), rgb('#22384a'), rgb('#e8e4da')];
    for (let j = 0; j < 4; j++) { const A = shape(lvl[j][0], lvl[j][1]); const C = shape(lvl[j + 1][0], lvl[j + 1][1]); for (let i = 0; i < 7; i++) { const n = (i + 1) % 7; if (j === 3 && i !== 1 && i !== 2 && i !== 3 && i !== 4 && i !== 6) continue; B.quad('hP', V(A[n], lvl[j][2]), V(A[i], lvl[j][2]), V(C[i], lvl[j + 1][2]), V(C[n], lvl[j + 1][2]), col[j]); if (j === 3) B.quad('hP', V(A[i], lvl[j][2]), V(A[n], lvl[j][2]), V(C[n], lvl[j + 1][2]), V(C[i], lvl[j + 1][2]), tone(col[3], 0.8)); } }
    const D = shape(1, 2.4); B.cap(D, deck, 'hP', rgb('#7a4a3a')); solid(D, sea - 2, deck);
    const box = (u, w, d, y0, y1, c) => { const P = frame(cx + u, cz, 0).rect(0, 0, w, d); prism(P, y0, y1, c, { hit: true }); };
    box(-31, 12, 12, deck, deck + 5, HELL); box(-32, 9, 11, deck + 5, deck + 10.5, HELL); box(-31.5, 7, 13.4, deck + 10.5, deck + 13, HELL); box(-37, 3, 3.4, deck + 5, deck + 14.5, steel);
    B.box(cx - 27.95, cz, 0, 1, 12.6, 0.08, deck + 11.1, deck + 12.4, rgb('#33454f')); for (let f = 0; f < 3; f++) for (let i = 0; i < 5; i++) B.box(cx - (f ? 27.46 : 24.96), cz - 4 + i * 2, 0, 1, 0.8, 0.06, deck + 2 + f * 2.6, deck + 2.9 + f * 2.6, rgb('#e9c98d'), 'hG');
    B.box(cx - 31.5, cz, 1, 0, 0.3, 0.3, deck + 13, deck + 18, HELL); B.box(cx - 31.5, cz, 0, 1, 4, 0.2, deck + 16, deck + 16.2, HELL);
    for (const u of [-17, -4, 9]) for (const v of [-4.9, -2.45, 0, 2.45, 4.9]) stack(cx + u, cz + v, false, 1 + ((rnd(0, 2.9)) | 0), deck);
    // Landgang
    const gx = cx - 22; const P = [[gx - 0.8, 386.6], [gx + 0.8, 386.6], [gx + 0.8, 392.6], [gx - 0.8, 392.6]]; const h = (z) => deck + ((Y - deck) * (z - 386.6)) / 6; for (let i = 0; i < 6; i++) { const z = 386.6 + i; const q = (zz, x) => [x, h(zz), zz]; B.quad('hP', q(z + 1, gx - 0.8), q(z + 1, gx + 0.8), q(z, gx + 0.8), q(z, gx - 0.8), GRAU); B.quad('hP', q(z, gx - 0.8), q(z, gx + 0.8), q(z + 1, gx + 0.8), q(z + 1, gx - 0.8), tone(GRAU, 0.6)); } colliders.push({ minX: P[0][0], maxX: P[1][0], minZ: 386.6, maxZ: 392.6, minY: Y - 0.5, maxY: deck, solid: false, cam: false, roof: (x, z) => h(z) });
    for (const s of [-1, 1]) railCollider(colliders, [gx + s * 0.85, 386.6], [gx + s * 0.85, 392.4], deck, Y, 0.9);
  }
  // Leuchtturm am Ende des Nordpiers
  {
    const x = 681; const z = 317; B.at(x, z); const s = ROT; prism(ngon(x, z, 4.2, 16), Y, Y + 0.8, STEIN, { hit: true });
    const n = 5; for (let i = 0; i < n; i++) { const r = (t) => 2.6 - t * 0.85; B.cyl(x, z, r(i / n), r((i + 1) / n), Y + 0.8 + i * 3.6, Y + 0.8 + (i + 1) * 3.6, 18, i % 2 ? HELL : s, 'hP', false); }
    const t = Y + 18.8; prism(ngon(x, z, 2.7, 16), t, t + 0.35, HELL); B.under(ngon(x, z, 2.7, 16), t, GRAU); for (const p of ngon(x, z, 2.55, 14)) B.box(p[0], p[1], 1, 0, 0.06, 0.06, t + 0.35, t + 1.3, DUNKEL, 'hD'); B.cyl(x, z, 1.25, 1.25, t + 0.35, t + 2.5, 12, rgb('#ffe9b0'), 'hG'); B.cyl(x, z, 1.7, 0.1, t + 2.5, t + 4, 12, s); solid(ngon(x, z, 2.5, 12), Y - 1, t + 0.3);
    B.box(x - 2.55, z, 0, 1, 1.1, 0.2, Y + 0.8, Y + 3, tone(HOLZ, 0.7)); live.beam = { x, y: t + 1.4, z };
    place('leuchtturm', 'Leuchtturm', x, z, '🗼');
  }
  // Fischhalle und Fischerboote am Nordpier
  { const F = frame(628, 310.5, 0); const P = F.rect(0, 0, 26, 8); B.at(628, 310); prism(P, Y, Y + 4, rgb('#5f8ea3'), { hit: true }); for (let i = 0; i < 6; i++) { const q = F.p(-10.8 + i * 4.3, 4.05); B.box(q[0], q[1], 1, 0, 3, 0.1, Y + 0.1, Y + 3.1, i % 2 ? HELL : rgb('#46707f')); } B.gable(P, Y + 4, 2, rgb('#74797c'), rgb('#5f8ea3'), { over: 0.6, side: 0.4 }); }
  for (const [x, z, r] of [[618, 334, 0], [634, 334.3, 0.04], [651, 334, -0.03], [667, 334.4, 0.03], [614, 300, 3.1], [640, 300.2, 3.16]]) { live.boats.push({ kind: 'fischer', x, z, rot: r }); colliders.push({ minX: x - 5, maxX: x + 5, minZ: z - 1.6, maxZ: z + 1.6, minY: SEA - 3, maxY: SEA + 1.1 }); }
  // Kisten, Laternen
  for (let i = 0; i < 26; i++) { const x = rnd(606, 672); const z = pick([322, 324, 326]) + rnd(-0.6, 0.6); const s = rnd(0.7, 1.1); B.at(x, z); B.box(x, z, Math.cos(i), Math.sin(i), s, s, Y, Y + s * 0.8, tone(HOLZ, rnd(0.8, 1.3))); colliders.push({ minX: x - s / 2, maxX: x + s / 2, minZ: z - s / 2, maxZ: z + s / 2, minY: Y - 1, maxY: Y + s * 0.8, cam: false }); }
  for (const [x, z] of [[600, 296], [601, 338], [601, 362], [601, 384], [600, 430], [640, 306], [668, 306], [640, 416], [672, 416], [582, 334], [582, 436], [583, 390]]) live.lamps.push([x, z, z > 390 ? Math.PI : -Math.PI / 2, Y, 0]);
  place('hafen', 'Hafen', 590, 345, '⚓');
  B.sector = null;
}

// ---------------------------------------------------------------- Kaimauer

/** Kante e der Kaifläche: Punkt bei s Metern, o Meter vor der Mauer */
function edge(P, i) {
  const p = P[i]; const q = P[(i + 1) % P.length];
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
  const n = [u[1], -u[0]];
  return { i, p, q, l, u, n, at: (s, o = 0) => [p[0] + u[0] * s + n[0] * o, p[1] + u[1] * s + n[1] * o] };
}

function quay(kit, T, b) {
  const { B, H, V, colliders, tone, rnd, live } = kit;
  const P = b.slab.pts; // die echten Ecken (b.poly ist fein unterteilt)
  const E = P.map((_, i) => edge(P, i)).filter((e) => Math.max(e.p[0], e.q[0]) > 560);
  const top = (p) => (p[0] > 556 ? KAI : slabHeight(H, p[0], p[1]) + CURB);
  // gleiche Ecken für alle Streifen des Kopfbalkens (auf Gehrung)
  const O = { 14: shrink(P, -0.14), 8: shrink(P, -0.08), '-22': shrink(P, 0.22), '-75': shrink(P, 0.75) };
  const ALGE = tone(FARBE.beton, 0.5);

  // Leitern je Kante (Stelle in Teilen der Länge)
  const LEITER = { '604,300': [0.42, 0.86], '688,304': [0.5], '688,330': [0.22, 0.72], '604,328': [0.3, 0.72], '604,388': [0.035], '688,392': [0.5], '688,418': [0.25, 0.75], '604,416': [0.5] };
  const near = (p) => Object.entries(LEITER).find(([k]) => { const [x, z] = k.split(',').map(Number); return Math.hypot(p[0] - x, p[1] - z) < 1.5; });

  for (const e of E) {
    const mix = (Q, s) => { const a = Q[e.i]; const c = Q[(e.i + 1) % P.length]; const t = s / e.l; return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]; };
    const n = Math.max(1, Math.round(e.l / 12));
    const hits = (near(e.p)?.[1] || []).map((t) => t * e.l);
    const frei = (s, r = 1.7) => s > 0.8 && s < e.l - 0.8 && hits.every((h) => Math.abs(h - s) > r);
    for (let k = 0; k < n; k++) {
      const s0 = (e.l * k) / n; const s1 = (e.l * (k + 1)) / n; const m = e.at((s0 + s1) / 2, -1); B.at(m[0], m[1]);
      const a = e.at(s0); const c = e.at(s1); const ya = top(a); const yc = top(c); const u0 = s0 / 4 + e.i * 0.37;
      const c0 = tone(FARBE.beton, rnd(0.94, 1.05));
      // Mauer: unter Wasser, Wasserkante, oben
      const wall = (name, y0, y1, vy, col, o = {}) => T.face(name, V(c, y0), V(a, y0), V(a, typeof y1 === 'number' ? y1 : y1[0]), V(c, typeof y1 === 'number' ? y1 : y1[1]), col, { u0, vy, ...o });
      wall('kaiu', TIEF, -6.0, -10, ALGE); wall('kaiu', -6.0, -2.02, -6.02, c0); wall('kai', -2.02, [ya - 0.85, yc - 0.85], -2.02, c0);
      // Kopfbalken
      const ring = (Q, q, y0, y1) => { const A = mix(O[Q], s0); const C = mix(O[Q], s1); const A2 = mix(O[q], s0); const C2 = mix(O[q], s1); return [V(C, yc + y0), V(A, ya + y0), V(A2, ya + y1), V(C2, yc + y1)]; };
      const K = tone(FARBE.kante, rnd(0.95, 1.04));
      T.face('beton', V(c, yc - 0.85), V(a, ya - 0.85), V(mix(O[14], s0), ya - 0.85), V(mix(O[14], s1), yc - 0.85), tone(K, 0.6));
      T.face('beton', ...ring(14, 14, -0.85, -0.07), K, { u0 });
      T.face('stahl', ...ring(14, 8, -0.07, 0.012), FARBE.gelb, { u0 });
      T.face('stahl', ...ring(8, '-22', 0.012, 0.014), tone(FARBE.gelb, rnd(0.9, 1.05)), { u0, key: 'hB' });
      T.face('beton', ...ring('-22', '-75', 0.012, 0.012), K, { u0, key: 'hB' });
      if (k) { const j = e.at(s0, 0.143); T.block('stahl', j[0], j[1], e.u[0], e.u[1], 0.03, 0.01, ya - 0.85, ya - 0.07, FARBE.schwarz, { key: 'hDH' }); } // Dehnfuge
    }
    const yq = Math.min(top(e.p), top(e.q));
    const wn = [e.n[0], 0, e.n[1]];
    const Yx = (s) => top(e.at(s));
    const bei = (s, o, y) => { const p = e.at(s, o); return [p[0], y, p[1]]; };
    const at = (s) => { const p = e.at(s, -1); B.at(p[0], p[1]); };

    // Leitern
    for (const s of hits) {
      const p = e.at(s, 0.36); addLadder(p[0], p[1], e.n[0], e.n[1], SEA - 1.7, KAI, { nass: SEA + 0.35, tief: 0.36 });
    }
    if (e.p[0] < 560 || e.q[0] < 560) continue;

    // Poller
    const pol = e.p[1] > 395 && e.p[0] > 680 && e.l > 60 ? 9.4 : 8.6;
    for (let s = pol / 2; s < e.l; s += pol) {
      if (!frei(s, 1.3)) continue;
      const p = e.at(s, -0.62); at(s); bollard(T, p[0], p[1], KAI, e.u);
      colliders.push({ minX: p[0] - 0.26, maxX: p[0] + 0.26, minZ: p[1] - 0.26, maxZ: p[1] + 0.26, minY: KAI - 1, maxY: KAI + 0.62, cam: false });
    }
    const kran = e.p[0] === 604 && Math.abs(e.p[1] - 388) < 1; // Schiffsseite des Umschlagpiers
    const fisch = e.p[0] === 688 && Math.abs(e.p[1] - 330) < 1; // Innenseite des Fischerpiers
    if (kran) {
      // Fendertafeln auf dicken Gummikegeln
      for (let s = 9; s < e.l - 4; s += 11.2) { if (!frei(s, 2.4)) continue; at(s); fender(T, colliders, e, s, bei, wn); }
    } else if (fisch) {
      // Reibehölzer
      for (let s = 2; s < e.l - 1; s += 3.1) {
        if (!frei(s, 1.1)) continue;
        const p = e.at(s, 0.31); at(s);
        T.block('holz', p[0], p[1], e.u[0], e.u[1], 0.34, 0.34, -7, KAI + 0.42 + rnd(-0.05, 0.05), tone(FARBE.holz, rnd(0.55, 0.8)), { turn: true });
        for (const y of [KAI - 0.5, KAI - 2.6]) { const q = e.at(s, 0.24); T.block('stahl', q[0], q[1], e.u[0], e.u[1], 0.42, 0.52, y - 0.05, y + 0.05, FARBE.eisen, { key: 'hDH', bottom: true }); }
      }
    } else {
      // Reifen an Ketten
      let k = 0;
      for (let s = 3.4; s < e.l - 2; s += 6.6, k++) {
        if (!frei(s, 1.5)) continue;
        at(s); const big = k % 3 === 1; const R = big ? 0.52 : 0.4; const r = big ? 0.19 : 0.145; const y = SEA + 2.3 + rnd(-0.25, 0.35);
        T.ring('stahl', bei(s, r + 0.02, y), wn, R, r, 14, 7, FARBE.gummi, { key: 'hDH' });
        for (const d of [-1, 1]) T.chain(bei(s + d * 0.16, r + 0.02, y + R), bei(s + d * 0.34, 0.16, yq - 0.4));
        for (const d of [-1, 1]) T.block('stahl', ...e.at(s + d * 0.34, 0.15), e.u[0], e.u[1], 0.1, 0.06, yq - 0.46, yq - 0.32, FARBE.eisen, { key: 'hDH' });
      }
    }
    // Abflussrohre mit Rostfahne
    for (let s = 6.4; s < e.l; s += 17.3) {
      if (!frei(s, 1)) continue;
      at(s); const y = Yx(s) - 1.75; T.pipe('stahl', bei(s, 0, y), bei(s, 0.22, y), 0.15, 12, tone(FARBE.eisen, 1.3), { key: 'hDH' }); T.pipe('stahl', bei(s, 0.22, y), bei(s, 0.05, y), 0.125, 12, FARBE.schwarz, { key: 'hDH' });
      T.decal('rostfahne', bei(s, 0.012, y - 1.05), [-e.u[0], 0, -e.u[1]], [0, 1, 0], 0.8, 1.9);
    }
    // Rettungsringe neben jeder zweiten Leiter, Schild „Leiter“ an jeder
    hits.forEach((s, k) => {
      at(s);
      const side = s > e.l / 2 ? -1 : 1;
      if (e.l > 20 && k % 2 === 0) { const p = e.at(s + side * 1.9, -1.15); lifebuoy(T, p[0], p[1], KAI, e.n); colliders.push({ minX: p[0] - 0.1, maxX: p[0] + 0.1, minZ: p[1] - 0.1, maxZ: p[1] + 0.1, minY: KAI - 1, maxY: KAI + 1.9, cam: false }); }
      T.decal('leiter', bei(s, 0.145, KAI - 0.42), [-e.u[0], 0, -e.u[1]], [0, 1, 0], 0.5, 0.5);
    });
    // Meterzahlen auf der Kante, von der Wasserseite und von oben zu lesen
    if (e.l > 40) for (let s = 10; s < e.l - 3; s += 10) {
      at(s); T.number(s, bei(s, -0.48, KAI + 0.02), [-e.u[0], 0, -e.u[1]], [-e.n[0], 0, -e.n[1]], 0.36, [0.16, 0.16, 0.17]);
      if (frei(s, 1)) T.number(s, bei(s, 0.145, KAI - 0.45), [-e.u[0], 0, -e.u[1]], [0, 1, 0], 0.42, [0.93, 0.92, 0.88]);
    }
  }
  void live;
}

/** Gusseiserner Poller mit Pilzkopf auf einer Fußplatte */
function bollard(T, x, z, y, u) {
  T.block('stahl', x, z, u[0], u[1], 0.6, 0.6, y, y + 0.05, FARBE.eisen);
  for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) T.drum('stahl', x + (u[0] * a - u[1] * c) * 0.24, z + (u[1] * a + u[0] * c) * 0.24, [[0.035, y + 0.045], [0.035, y + 0.085], [0, y + 0.09]], 6, FARBE.zink, { key: 'hDH' });
  T.drum('stahl', x, z, [[0.23, y + 0.03], [0.17, y + 0.1], [0.155, y + 0.3], [0.19, y + 0.38]], 12, FARBE.schwarz);
  T.drum('stahl', x, z, [[0.19, y + 0.38], [0.31, y + 0.43], [0.32, y + 0.5], [0.24, y + 0.58], [0, y + 0.61]], 12, FARBE.gelb);
}

/** Fendertafel vor zwei Gummikegeln, mit Haltekette */
function fender(T, colliders, e, s, bei, wn) {
  const y0 = SEA - 0.4; const y1 = SEA + 3.6;
  for (const y of [SEA + 0.5, SEA + 2.7]) {
    T.pipe('stahl', bei(s, 0, y), bei(s, 0.12, y), 0.56, 14, FARBE.eisen, { ends: true });
    T.pipe('stahl', bei(s, 0.12, y), bei(s, 0.78, y), 0.5, 14, FARBE.gummi, { r1: 0.34 });
  }
  const c = e.at(s, 0.88);
  T.block('stahl', c[0], c[1], e.u[0], e.u[1], 1.7, 0.18, y0, y1, FARBE.blau, { bottom: true });
  // Gleitplatten vorn
  for (const a of [-1, 1]) for (let k = 0; k < 4; k++) { const p = e.at(s + a * 0.41, 0.99); T.block('stahl', p[0], p[1], e.u[0], e.u[1], 0.76, 0.05, y0 + 0.08 + k * 0.98, y0 + 0.98 + k * 0.98, FARBE.schwarz, { key: 'hDH', bottom: true }); }
  for (const a of [-0.7, 0.7]) { T.chain(bei(s + a, 0.86, y1 - 0.05), bei(s + a * 1.3, 0.12, KAI - 0.35), FARBE.eisen, 0.08); T.block('stahl', ...e.at(s + a * 1.3, 0.16), e.u[0], e.u[1], 0.16, 0.08, KAI - 0.46, KAI - 0.24, FARBE.eisen, { key: 'hDH' }); }
  const Q = [[-0.87, 0.02], [0.87, 0.02], [0.87, 1.02], [-0.87, 1.02]].map(([a, o]) => e.at(s + a, o));
  colliders.push(polyCollider(Q, y0, y1, { cam: false }));
  void wn;
}

/** Rettungsring am Pfosten mit Wurfleine und Schild; Vorderseite zeigt landeinwärts */
function lifebuoy(T, x, z, y, n) {
  const f = [-n[0], -n[1]]; const r = [f[1], -f[0]]; // rechts, wenn man davor steht
  const p = (a, o) => [x + r[0] * a + f[0] * o, z + r[1] * a + f[1] * o];
  T.block('stahl', x, z, r[0], r[1], 0.09, 0.09, y, y + 1.95, FARBE.weiss);
  T.block('stahl', x, z, r[0], r[1], 0.26, 0.26, y, y + 0.02, FARBE.eisen, { key: 'hDH' });
  const b = p(0, 0.06); T.block('stahl', b[0], b[1], r[0], r[1], 0.62, 0.035, y + 0.82, y + 1.46, FARBE.rot, { bottom: true });
  const c = p(0, 0.13); T.ring('stahl', [c[0], y + 1.14, c[1]], [f[0], 0, f[1]], 0.27, 0.065, 16, 8, (i) => (i % 4 === 0 ? FARBE.weiss : FARBE.orange), { key: 'hDH' });
  const l = p(0, 0.15); T.ring('stahl', [l[0], y + 1.14, l[1]], [f[0], 0, f[1]], 0.36, 0.012, 16, 4, FARBE.weiss, { key: 'hDH' });
  const s = p(0, 0.05); T.block('stahl', s[0], s[1], r[0], r[1], 0.4, 0.02, y + 1.52, y + 1.92, FARBE.weiss, { key: 'hDH', bottom: true });
  const d = p(0, 0.062); T.decal('ring', [d[0], y + 1.72, d[1]], [r[0], 0, r[1]], [0, 1, 0], 0.38, 0.38, [1, 1, 1], 'hS');
}

// ---------------------------------------------------------------- Boden

function ground(kit, T) {
  const { B, rnd, tone, colliders } = kit;
  const Y = KAI;
  // Streifen auf dem Boden von a nach b
  const strip = (name, a, b, w, y, col, key = 'hB') => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const ux = (b[0] - a[0]) / l; const uz = (b[1] - a[1]) / l; const n = Math.ceil(l / 30);
    for (let i = 0; i < n; i++) {
      const p = [a[0] + (ux * l * i) / n, a[1] + (uz * l * i) / n]; const q = [a[0] + (ux * l * (i + 1)) / n, a[1] + (uz * l * (i + 1)) / n]; B.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      T.flat(name, [[p[0] + uz * w / 2, p[1] - ux * w / 2], [q[0] + uz * w / 2, q[1] - ux * w / 2], [q[0] - uz * w / 2, q[1] + ux * w / 2], [p[0] - uz * w / 2, p[1] + ux * w / 2]], y, col, { key, turn: Math.abs(uz) > 0.5 });
    }
  };
  // Kranschienen auf dem Südpier: Rille, Schienenkopf, Prellböcke
  for (const z of [396.5, 415]) {
    strip('beton', [607, z], [686, z], 0.9, Y + 0.012, tone(FARBE.beton, 0.82));
    strip('stahl', [607, z], [686, z], 0.2, Y + 0.018, FARBE.schwarz);
    strip('stahl', [607, z], [686, z], 0.075, Y + 0.024, FARBE.zink);
    for (const x of [607, 686]) {
      B.at(x, z); const s = x < 640 ? 1 : -1;
      T.block('streif', x, z, 1, 0, 0.5, 0.7, Y, Y + 0.85, [1, 1, 1]); T.pipe('stahl', [x + s * 0.25, Y + 0.6, z], [x + s * 0.6, Y + 0.6, z], 0.15, 10, FARBE.gummi, { ends: true });
      colliders.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.36, maxZ: z + 0.36, minY: Y - 1, maxY: Y + 0.85, cam: false });
    }
  }
  // Schlitzrinnen: am Hauptkai und auf beiden Piers
  strip('rost', [598.6, 303], [598.6, 440], 0.3, Y + 0.014, FARBE.zink);
  strip('rost', [607, 405.5], [686, 405.5], 0.3, Y + 0.014, FARBE.zink);
  strip('rost', [606, 317], [674, 317], 0.3, Y + 0.014, FARBE.zink);
  // Übergang Pflaster → Beton
  strip('beton', [604, 300.6], [604, 327.6], 0.5, Y + 0.012, FARBE.kante);
  // gelbe Linien: Sicherheitsabstand zur Kante
  const GELB = tone(FARBE.gelb, 0.95);
  for (const [a, b] of [[[602.2, 331], [602.2, 385.5]], [[606, 390.4], [686, 394.2]]]) strip('beton', a, b, 0.14, Y + 0.016, GELB);
  // Fahrspuren der Hafenfahrzeuge
  for (const x of [579.5, 583.2, 586.4]) for (let z = 336; z < 434; z += 6) strip('beton', [x, z], [x, z + (x === 583.2 ? 3 : 6)], 0.12, Y + 0.015, FARBE.weiss);
  // Aufschriften, Ölflecken, Bremsspuren
  const flat = (name, x, z, rot, w, h, col = [1, 1, 1]) => { B.at(x, z); const c = Math.cos(rot); const s = Math.sin(rot); T.decal(name, [x, Y + 0.02, z], [c, 0, s], [s, 0, -c], w, h, col); };
  flat('kai1', 594, 322, Math.PI / 2, 5.6, 1.9); flat('kai2', 594, 358, Math.PI / 2, 5.6, 1.9); flat('kai3', 594, 402, Math.PI / 2, 5.6, 1.9);
  for (let i = 0; i < 44; i++) { const x = rnd(566, 684); const z = x > 603 ? (i % 3 ? rnd(394, 414) : rnd(303, 326)) : rnd(300, 436); const w = rnd(0.7, 2.6); flat(`oel${i % 3}`, x, z, rnd(0, 6), w, w, [1, 1, 1]); }
  for (let i = 0; i < 16; i++) { const p = i % 2; const x = p ? rnd(612, 680) : rnd(578, 597); const z = p ? rnd(400, 411) : rnd(330, 430); flat('spur', x, z, (p ? Math.PI / 2 : 0) + rnd(-0.12, 0.12), 2.1, rnd(8, 13)); }
}
