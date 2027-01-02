import { BLOCKS, CURB, SEA, slabHeight } from './plan.js';
import { shrink, rgb, L, G } from './builder.js';
import { polyCollider } from '../polybox.js';
import { dicht } from '../horizont.js';
import { addLadder } from '../leitern.js';
import { hafenKit, FARBE } from './hafenteile.js';
import { stegKit } from './stege.js';
import { buildCrane } from './kran.js';
import { buildTerminal } from './terminal.js';
import { buildShip } from './schiff.js';
import { buildFishery, LIEGEPLATZ, STEG } from './fischerei.js';
import { buildLighthouse } from './leuchtturm.js';
import { buildYard } from './hafenboden.js';
import { buildShore } from './suedufer.js';
import { buildEntry } from './hafenzufahrt.js';
import { buildOldCrane } from './altkran.js';
import { gutKit } from './stueckgut.js';
import { buildTanks } from './tanklager.js';
import { buildStore } from './lagerhalle.js';
import { CDX, CDZ, HALLE, aufDreiecken, kaiGrund } from './hafenplan.js';
import { frame, STEIN } from './sights.js';

// Hafen: Kaimauer mit Kopfbalken, Fendern, Reifen, Pollern, Rettungsringen und Leitern; dazu Kräne, Container,
// Frachtschiff, Leuchtturm und Fischhalle. Boden mit Fahrbahnen: hafenboden.js, Lageplan: hafenplan.js.
// Von Norden: Fischerpier (z 300–330), Fischereibecken, Mittelpier (378–420), Containerbecken, Containerpier (472–506).

/** Höhe der Kaifläche */
export const KAI = 1.7 + CURB;
const TIEF = -10.5;

export function buildHarbor(kit) {
  const { B, H, live, place } = kit;
  const T = hafenKit(kit);
  const b = BLOCKS.find((q) => q.use === 'hafen'); const Y = KAI;
  // vier Teile, damit nur gezeichnet wird, was im Bild ist: Fischerei, Mitte, Containerhafen, Ufer
  // dazu das Innere der offenen Lagerhalle, das von weitem niemand sieht
  B.sector = (x, z) => [3, z > 519 || (x < 518 && z > 440) ? 4 : z < 346 ? 1 : z < 421 ? 2 : 3, x > HALLE.x0 && x < HALLE.x1 && z > HALLE.z0 && z < HALLE.z1 ? 5 : 0];
  quay(kit, T, b);
  buildYard(kit, T, Y);
  buildTerminal(kit, T, Y);
  const gy = (x, z) => slabHeight(H, x, z) + CURB;
  for (const [x, z, w, d, t, rot] of [[553, 316, 17, 38, '#9a5b45', Math.PI / 2], [577, 509.6, 12, 30, '#a07a5c', 0]]) warehouse(kit, gy, x, z, w, d, t, rot);
  // Containerbrücken auf dem Containerpier, begehbar
  const S = stegKit(kit, T);
  buildCrane(kit, T, S, Y, { x: 632 + CDX, t: 379 + CDZ, last: 15.5, nr: 1, farbe: rgb('#2f6d96'), container: rgb('#c4452f') });
  buildCrane(kit, T, S, Y, { x: 664 + CDX, t: 376 + CDZ, last: 17, nr: 2, farbe: rgb('#2f6d96') });
  buildShip(kit, T, S, Y);
  // Fischereihafen und Leuchtturm auf dem Nordpier
  buildFishery(kit, T, S, Y);
  buildLighthouse(kit, T, S, Y, 681, 317);
  buildShore(kit, T, Y);
  buildEntry(kit, T, Y);
  // Mittelpier: alter Drehkran über der Fahrbahn, Stückgut daneben
  buildOldCrane(kit, T, S, Y, { x: 636, z: 399, dir: 1.2 });
  const gut = gutKit(kit, T); mittelpier(gut, Y);
  buildStore(kit, T, S, gut, Y);
  buildTanks(kit, T, S, Y);
  // Laternen (Straßenleuchten; die Flächen beleuchten die Lichtmasten, terminal.js)
  const W = -Math.PI / 2;
  for (const [x, z, r] of [[606.4, 293.6, W - 0.6], [614.4, 280.2, W], [590.4, 284.6, 0], [566.4, 281.4, 0], [646.6, 262.6, W], [601, 338, W], [601, 364, W], [640, 306, W], [668, 306, W], [575.4, 336.6, W], [606, 381, 0], [634, 381, 0], [662, 381, 0], [634, 417.4, Math.PI], [662, 417.4, Math.PI], [601, 428, W], [601, 454, W], [640, 503.6, Math.PI], [684, 503.6, Math.PI], [528.4, 452.4, Math.PI], [541, 420.4, 0]]) live.lamps.push([x, z, r, gy(x, z), 0]);
  place('hafen', 'Hafen', 590, 400, '⚓');
  B.sector = null;
}

/** Stückgut auf dem Mittelpier: Kisten und Holz im Norden, Rohre, Rollen und Säcke im Süden; die Fahrbahn (z 394–404) bleibt frei */
function mittelpier(g, Y) {
  for (const [x, z, l, w, h, nr, q] of [[619.6, 387.2, 3.2, 2.2, 2.3, 4, 0], [619.4, 390.5, 2.4, 1.8, 1.6, 7, 0], [623, 388.4, 2.0, 2.0, 1.9, 2, 1], [650.4, 386.4, 3.6, 2.4, 2.6, 9, 0], [650, 390.2, 2.2, 1.7, 1.5, 3, 0], [653.6, 387.6, 1.8, 2.6, 2.1, 5, 1]]) g.kiste(x, Y, z, l, w, h, { nr, ux: q ? 0 : 1, uz: q });
  g.kiste(619.2, Y + 2.32, 387.1, 1.6, 1.5, 1.2);
  for (const [x, y] of [[624.8, 0], [626.4, 0], [625.6, 0.94]]) g.holz(x, Y + y, 385.4, 5.2, { ux: 0, uz: 1, n: 6, m: 4 });
  g.rohre(621.6, Y, 409, 9, { n: 6 }); g.rohre(621.6, Y, 413.8, 7, { n: 4, r: 0.36, c: FARBE.rot });
  for (const [x, z] of [[628.6, 409.2], [630.6, 409.2], [632.6, 409.2], [629.6, 412.6], [631.6, 412.6]]) g.rolle(x, Y, z, {});
  for (const [x, z, art, h] of [[638.4, 409, 'saecke', 1.05], [640, 409, 'saecke', 1.2], [638.4, 410.6, 'saecke', 0.85], [640, 410.6, 'folie', 1.2], [651.2, 409.4, 'faesser', 1], [652.8, 409.4, 'faesser', 1], [651.2, 411, 'faesser', 1], [654.4, 409.6, 'kartons', 1.3], [654.4, 411.2, 'leer', 0], [649.4, 409.6, 'folie', 1.1]]) g.palette(x, Y, z, art, h, { fest: true });
  for (const [x, z] of [[647.2, 409], [647.3, 409.7], [646.7, 409.4], [656.2, 390.2], [656.9, 390.1]]) g.fass(x, Y, z);
}

/** Geschlossene Lagerhalle: Sockel, Tore, Lichtband, Satteldach; rot = 0: First entlang x, sonst entlang z */
function warehouse({ B, solid, out }, gy, x, z, w, d, t, rot) {
  const F = frame(x, z, rot); const P = F.rect(0, 0, d, w).slice(0, 4);
  const y = Math.max(...P.map((p) => gy(p[0], p[1]))) + 0.02; B.at(x, z);
  for (let i = 0; i < 4; i++) { const p = P[i]; const q = P[(i + 1) % 4]; const lo = Math.min(gy(p[0], p[1]), gy(q[0], q[1])) - 0.6; B.wall(p, q, lo, y, { layer: G.stein[0], off: G.stein[1], tint: STEIN, plain: true, seed: 1 }); B.wall(p, q, y, y + 4.5, { layer: G.tor[0], off: G.tor[1], tint: rgb(t), seed: 7 + i, kind: 0 }); B.wall(p, q, y + 4.5, y + 7.5, { layer: L.loft, tint: rgb(t), seed: 9 + i, off: -1 }); }
  B.gable(P, y + 7.5, 3.4, rgb('#6f6a64'), rgb(t), { over: 0.5, side: 0.4 }); solid(P, y - 3, y + 7.5, { roof: (px, pz) => y + 7.5 + Math.max(0, 3.4 * (1 - Math.abs(rot ? px - x : pz - z) / (w / 2))) });
  dicht(P, y + 7.5);
  out.doors.push([P[0][0], P[0][1], y]);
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
  const E = P.map((_, i) => edge(P, i)).filter((e) => e.i >= b.slab.nord && Math.max(e.p[0], e.q[0]) > 560 && Math.min(e.p[1], e.q[1]) < b.slab.land); // ohne Gehwegrand im Norden und Südufer
  const top = (p) => slabHeight(H, p[0], p[1]) + CURB;
  // gleiche Ecken für alle Streifen des Kopfbalkens (auf Gehrung)
  const O = { 14: shrink(P, -0.14), 8: shrink(P, -0.08), '-22': shrink(P, 0.22), '-75': shrink(P, 0.75) };
  const ALGE = tone(FARBE.beton, 0.5);
  // Boden, wie er gezeichnet ist: Am Nordkai steigt die Fläche erst noch auf die Höhe KAI an
  const boden = aufDreiecken((x, z) => kaiGrund(H, x, z) + CURB);

  // Leitern je Kante (Stelle in Teilen der Länge)
  const LEITER = { '650,266': [0.5], '622,287': [0.4], '604,300': [0.42, 0.86], '688,304': [0.5], '688,330': [0.22, 0.72], '604,328': [0.134, 0.86], '604,378': [0.5], '668,378': [0.3], '668,420': [0.5], '604,420': [0.3, 0.75], '604,472': [0.027, 0.945], '712,472': [0.5], '712,506': [0.3, 0.75] };
  const near = (p) => Object.entries(LEITER).find(([k]) => { const [x, z] = k.split(',').map(Number); return Math.hypot(p[0] - x, p[1] - z) < 1.5; });

  for (const e of E) {
    const mix = (Q, s) => { const a = Q[e.i]; const c = Q[(e.i + 1) % P.length]; const t = s / e.l; return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]; };
    const n = Math.max(1, Math.round(e.l / 12));
    const alt = (near(e.p)?.[1] || []).map((t) => t * e.l);
    // dazu eine Leiter neben jedem Kutter: führt genau auf sein Deck
    const pier = e.p[0] === 688 && e.p[1] === 330 ? 1 : e.p[0] === 604 && e.p[1] === 300 ? -1 : 0;
    const hits = [...alt, ...LIEGEPLATZ.filter((b) => b.s === pier).map((b) => (Math.abs(b.leiter - e.p[0]) / Math.abs(e.q[0] - e.p[0])) * e.l)];
    const steg = e.p[0] === 604 && Math.abs(e.p[1] - 328) < 1 ? [STEG.z0 - 328, STEG.treppe - 328] : null; // Treppe zum Bootssteg
    const frei = (s, r = 1.7, H = hits) => s > 0.8 && s < e.l - 0.8 && H.every((h) => Math.abs(h - s) > r) && !(steg && s > steg[0] - 0.7 && s < steg[1] + 0.9);
    const Yx = (s) => { const p = e.at(s, -0.05); return Math.max(top(p), boden(p[0], p[1])); }; // Oberkante: folgt am Nordkai der gezeichneten Schräge
    const schief = Math.max(...[0, 0.25, 0.5, 0.75, 1].map((t) => Math.abs(Yx(e.l * t) - KAI))) > 0.01;
    for (let k = 0; k < n; k++) {
      const c0 = tone(FARBE.beton, rnd(0.94, 1.05)); const K = tone(FARBE.kante, rnd(0.95, 1.04)); const gelb = tone(FARBE.gelb, rnd(0.9, 1.05));
      const mal = schief ? Math.ceil(e.l / n / 1.4) : 1; // schräge Stücke fein unterteilt
      for (let i = 0; i < mal; i++) stueck((e.l * (k + i / mal)) / n, (e.l * (k + (i + 1) / mal)) / n, c0, K, gelb, k && !i);
    }
    function stueck(s0, s1, c0, K, gelb, fuge) {
      const m = e.at((s0 + s1) / 2, -1); B.at(m[0], m[1]);
      const a = e.at(s0); const c = e.at(s1); const ya = Yx(s0); const yc = Yx(s1); const u0 = s0 / 4 + e.i * 0.37;
      // Mauer: unter Wasser, Wasserkante, oben
      const wall = (name, y0, y1, vy, col, o = {}) => T.face(name, V(c, y0), V(a, y0), V(a, typeof y1 === 'number' ? y1 : y1[0]), V(c, typeof y1 === 'number' ? y1 : y1[1]), col, { u0, vy, ...o });
      wall('kaiu', TIEF, -6.0, -10, ALGE); wall('kaiu', -6.0, -2.02, -6.02, c0); wall('kai', -2.02, [ya - 0.85, yc - 0.85], -2.02, c0);
      // Kopfbalken
      const ring = (Q, q, y0, y1) => { const A = mix(O[Q], s0); const C = mix(O[Q], s1); const A2 = mix(O[q], s0); const C2 = mix(O[q], s1); return [V(C, yc + y0), V(A, ya + y0), V(A2, ya + y1), V(C2, yc + y1)]; };
      T.face('beton', V(c, yc - 0.85), V(a, ya - 0.85), V(mix(O[14], s0), ya - 0.85), V(mix(O[14], s1), yc - 0.85), tone(K, 0.6));
      T.face('beton', ...ring(14, 14, -0.85, -0.07), K, { u0 });
      T.face('stahl', ...ring(14, 8, -0.07, 0.012), FARBE.gelb, { u0 });
      T.face('stahl', ...ring(8, '-22', 0.012, 0.014), gelb, { u0, key: 'hB' });
      T.face('beton', ...ring('-22', '-75', 0.012, 0.012), K, { u0, key: 'hB' });
      if (fuge) { const j = e.at(s0, 0.143); T.block('stahl', j[0], j[1], e.u[0], e.u[1], 0.03, 0.01, ya - 0.85, ya - 0.07, FARBE.schwarz, { key: 'hDH' }); } // Dehnfuge
    }
    const yq = Math.min(top(e.p), top(e.q));
    const wn = [e.n[0], 0, e.n[1]];
    const bei = (s, o, y) => { const p = e.at(s, o); return [p[0], y, p[1]]; };
    const at = (s) => { const p = e.at(s, -1); B.at(p[0], p[1]); };

    // Trittfläche bis an den Rand des Kopfbalkens (er steht 14 cm vor; supportAt gibt selbst 12 cm zu)
    colliders.push(polyCollider([e.at(-0.02, -0.6), e.at(-0.02, 0.02), e.at(e.l + 0.02, 0.02), e.at(e.l + 0.02, -0.6)], KAI - 2, KAI, { solid: false, cam: false, roof: (x, z) => top(e.at(Math.max(0, Math.min(e.l, (x - e.p[0]) * e.u[0] + (z - e.p[1]) * e.u[1])), -0.05)) }));

    // Leitern
    for (const s of hits) {
      const p = e.at(s, 0.36); addLadder(p[0], p[1], e.n[0], e.n[1], SEA - 1.7, Yx(s), { nass: SEA + 0.35, tief: 0.36 });
    }
    if (e.p[0] < 560 || e.q[0] < 560 || e.p[1] > 505 && e.q[1] > 507) continue; // Landseite: keine Poller und Fender

    // Poller
    const pol = 8.6;
    for (let s = pol / 2; s < e.l; s += pol) {
      if (!frei(s, 1.3)) continue;
      const p = e.at(s, -0.62); at(s);
      const y = boden(p[0], p[1]);
      bollard(T, p[0], p[1], y, e.u); (live.sitz ||= []).push([p[0], y + 0.62, p[1]]);
      colliders.push({ minX: p[0] - 0.26, maxX: p[0] + 0.26, minZ: p[1] - 0.26, maxZ: p[1] + 0.26, minY: y - 1, maxY: y + 0.62, cam: false });
    }
    const kran = e.p[0] === 604 && Math.abs(e.p[1] - 472) < 1; // Schiffsseite des Containerpiers
    const fisch = e.p[0] === 688 && Math.abs(e.p[1] - 330) < 1; // Innenseite des Fischerpiers
    if (kran) {
      // Fendertafeln auf dicken Gummikegeln
      for (let s = 9; s < e.l - 4; s += 11.2) { if (!frei(s, 2.4)) continue; at(s); fender(T, colliders, e, s, bei, wn); }
    } else if (fisch) {
      // Reibehölzer
      for (let s = 2; s < e.l - 1; s += 3.1) {
        if (!frei(s, 1.1)) { if (frei(s, 1.1, alt)) { rnd(0, 1); rnd(0, 1); } continue; } // Zufallsfolge bleibt gleich
        const p = e.at(s, 0.31); at(s);
        T.block('holz', p[0], p[1], e.u[0], e.u[1], 0.34, 0.34, -7, KAI + 0.42 + rnd(-0.05, 0.05), tone(FARBE.holz, rnd(0.55, 0.8)), { turn: true });
        for (const y of [KAI - 0.5, KAI - 2.6]) { const q = e.at(s, 0.24); T.block('stahl', q[0], q[1], e.u[0], e.u[1], 0.42, 0.52, y - 0.05, y + 0.05, FARBE.eisen, { key: 'hDH', bottom: true }); }
      }
    } else {
      // Reifen an Ketten
      let k = 0;
      for (let s = 3.4; s < e.l - 2; s += 6.6, k++) {
        if (!frei(s, 1.5)) { if (frei(s, 1.5, alt)) rnd(0, 1); continue; }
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
      if (e.l > 20 && k % 2 === 0) { const p = e.at(s + side * 1.9, -1.15); const y = boden(p[0], p[1]) - 0.01; lifebuoy(T, p[0], p[1], y, e.n); colliders.push({ minX: p[0] - 0.1, maxX: p[0] + 0.1, minZ: p[1] - 0.1, maxZ: p[1] + 0.1, minY: y - 1, maxY: y + 1.9, cam: false }); }
      T.decal('leiter', bei(s, 0.145, Yx(s) - 0.42), [-e.u[0], 0, -e.u[1]], [0, 1, 0], 0.5, 0.5);
    });
    // Meterzahlen auf der Kante, von der Wasserseite und von oben zu lesen
    if (e.l > 40) for (let s = 10; s < e.l - 3; s += 10) {
      at(s); T.number(s, bei(s, -0.48, Yx(s) + 0.02), [-e.u[0], 0, -e.u[1]], [-e.n[0], 0, -e.n[1]], 0.36, [0.16, 0.16, 0.17]);
      if (frei(s, 1)) T.number(s, bei(s, 0.145, Yx(s) - 0.45), [-e.u[0], 0, -e.u[1]], [0, 1, 0], 0.42, [0.93, 0.92, 0.88]);
    }
  }
  void live;
}

/** Gusseiserner Poller mit Pilzkopf auf einer Fußplatte */
function bollard(T, x, z, y, u) {
  T.block('stahl', x, z, u[0], u[1], 0.6, 0.6, y - 0.08, y + 0.05, FARBE.eisen); // reicht in den Boden (schräges Stück am Nordkai)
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
