import { railCollider } from './ground.js';
import { rgb } from './builder.js';
import { polyCollider } from '../polybox.js';
import { FARBE } from './hafenteile.js';

// Leuchtturm am Ende des Fischereipiers, begehbar: Vorbau mit Tür (Westseite), Wendeltreppe,
// Laternenraum mit Linse und Rundgang mit Geländer.
// Winkel a: 0 = Osten (+x), wachsend nach Süden (+z). Die Treppe steigt in Richtung wachsender Winkel.

const TAU = Math.PI * 2;
const RI = 2.35;               // lichter Halbmesser innen
const RG = 4.05;               // Außenkante des Rundgangs
const STEIG = 3.5;             // Steigung je Umlauf
const UM = 5.25;               // Umläufe
const STUFEN = 84;
const A0 = Math.PI + 0.9;      // Antritt, links neben der Tür
const OBEN = 0.36;             // Laternenboden: Teil des Umlaufs hinter dem Austritt

export function buildLighthouse(kit, T, S, Y, x, z) {
  const { B, colliders, tone, live, place } = kit;
  const WEISS = rgb('#f3f0e8'); const ROT = rgb('#bb3a2b'); const PUTZ = rgb('#e9e5db'); const EISEN = rgb('#33464a'); const HOLZ = rgb('#8a5f3c');
  const F0 = Y + 0.42; const F1 = F0 + STEIG * UM;
  const P = (a, r, y) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
  const aussen = (y) => 3.55 - Math.max(0, Math.min(1, (y - F0) / (F1 - F0))) * 0.75;
  const innen = (f) => { T.innen(true); f(); T.innen(false); };
  B.at(x, z);

  /** Mantelstück zwischen zwei Winkeln und Höhen; dir = 1 von außen, −1 von innen sichtbar */
  const mantel = (name, a, b, r0, r1, y0, y1, c, dir = 1, key = 'hH') => {
    B.layer = T.lage(name);
    const na = [Math.cos(a) * dir, 0, Math.sin(a) * dir]; const nb = [Math.cos(b) * dir, 0, Math.sin(b) * dir];
    const u = (w) => (w * r0) / 2; const Q = dir > 0 ? [P(b, r0, y0), P(a, r0, y0), P(a, r1, y1), P(b, r1, y1)] : [P(a, r0, y0), P(b, r0, y0), P(b, r1, y1), P(a, r1, y1)];
    const uv = dir > 0 ? [u(b), y0 / 2, u(a), y0 / 2, u(a), y1 / 2, u(b), y1 / 2] : [u(a), y0 / 2, u(b), y0 / 2, u(b), y1 / 2, u(a), y1 / 2];
    B.smooth(key, Q, dir > 0 ? [nb, na, na, nb] : [na, nb, nb, na], c, uv);
  };
  /** Ringstück als Boden (hoch = true) oder Decke, waagerecht oder als Wendelfläche (y0 → y1) */
  const ring = (name, a, b, r0, r1, y0, y1, c, hoch = true, key = 'hH') => {
    B.layer = T.lage(name); const n = [0, hoch ? 1 : -1, 0]; const uv = (p) => [(p[0] - x) / 2, (p[2] - z) / 2];
    const Q = hoch ? [P(a, r1, y0), P(a, r0, y0), P(b, r0, y1), P(b, r1, y1)] : [P(a, r0, y0), P(a, r1, y0), P(b, r1, y1), P(b, r0, y1)];
    B.smooth(key, Q, [n, n, n, n], c, Q.flatMap(uv));
  };
  const N = 24; const W = TAU / N; const tuer = (j) => j === 11 || j === 12; // zwei Felder um Westen

  // ---------------------------------------------------------- Mauerwerk außen
  T.drum('beton', x, z, [[4.3, Y], [4.3, Y + 0.2], [4.1, Y + 0.22]], N, tone(FARBE.beton, 0.9));
  T.drum('beton', x, z, [[4.1, Y + 0.22], [3.6, Y + 0.24]], N, tone(FARBE.beton, 0.95));
  const HB = (F1 - 0.75 - Y - 0.2) / 5;
  for (let k = 0; k < 5; k++) {
    const y0 = Y + 0.2 + k * HB; const y1 = y0 + HB;
    for (let j = 0; j < N; j++) {
      const lo = k === 0 && tuer(j) ? F0 + 2.3 : y0;
      mantel('stahl', j * W, (j + 1) * W, aussen(lo), aussen(y1), lo, y1, k % 2 ? WEISS : ROT);
    }
  }
  // Kragen unter dem Rundgang
  T.drum('stahl', x, z, [[2.86, F1 - 0.8], [2.98, F1 - 0.72], [2.98, F1 - 0.62], [3.2, F1 - 0.42], [3.85, F1 - 0.2]], N, WEISS);
  for (let j = 0; j < 12; j++) { const a = (j + 0.5) * (TAU / 12); T.balken('stahl', P(a, 2.8, F1 - 1.05), P(a, 3.85, F1 - 0.24), 0.1, 0.16, EISEN, { key: 'hDH' }); }
  // Rundgang
  T.drum('stahl', x, z, [[3.85, F1 - 0.2], [RG, F1 - 0.2], [RG, F1 + 0.01]], N, EISEN);
  for (let j = 0; j < N; j++) ring('rost', j * W, (j + 1) * W, RI, RG, F1 + 0.01, F1 + 0.01, FARBE.zink);
  { const L = []; for (let j = 0; j <= N; j++) L.push(P(j * W, RG - 0.1, F1)); S.rail(L, { color: WEISS, h: 1.1, step: 1.2 }); }
  // Fenster außen
  const FENSTER = [0.36, 1.12, 1.88, 2.62, 3.36, 4.1].map((p) => { const j = Math.floor((((A0 + p * TAU) % TAU) + TAU) % TAU / W); return { j, y: F0 + p * STEIG + 0.95 }; });
  for (const { j, y } of FENSTER) {
    const a = (j + 0.5) * W; const r = aussen(y) * Math.cos(W / 2) + 0.03; const q = P(a, r, 0); const ux = -Math.sin(a); const uz = Math.cos(a);
    B.box(q[0], q[2], ux, uz, 0.62, 0.05, y, y + 1.0, rgb('#26343c'), 'hW', true);
    for (const [o, w, c0, c1] of [[0, 0.86, -0.12, 0], [0, 0.86, 1.0, 1.12], [-0.37, 0.12, 0, 1], [0.37, 0.12, 0, 1], [0, 0.04, 0, 1]]) T.block('stahl', q[0] + ux * o, q[2] + uz * o, ux, uz, w, 0.16, y + c0, y + c1, WEISS, { bottom: true, key: 'hDH' });
    T.block('stahl', q[0], q[2], ux, uz, 0.6, 0.12, y + 0.5, y + 0.54, WEISS, { bottom: true, key: 'hDH' });
  }

  // ---------------------------------------------------------- Vorbau mit Tür
  {
    const xa = x - 5.0; const xb = x - 2.35; const m = (xa + xb) / 2; const l = xb - xa; const hoch = F0 + 2.42;
    for (const s of [-1, 1]) {
      T.block('stahl', m, z + s * 0.79, 1, 0, l, 0.26, Y, hoch, WEISS); colliders.push({ minX: xa, maxX: xb, minZ: z + s * 0.79 - 0.13, maxZ: z + s * 0.79 + 0.13, minY: Y - 1, maxY: hoch + 0.2, cam: true });
      innen(() => T.block('glatt', m, z + s * 0.655, 1, 0, l - 0.06, 0.012, F0, hoch, PUTZ));
      T.block('stahl', xa - 0.02, z + s * 0.74, 1, 0, 0.12, 0.2, F0, hoch - 0.1, ROT); // Türrahmen
    }
    T.block('stahl', xa - 0.02, z, 1, 0, 0.12, 1.68, hoch - 0.12, hoch + 0.06, ROT, { bottom: true });
    innen(() => T.face('glatt', [xb, hoch, z - 0.7], [xa, hoch, z - 0.7], [xa, hoch, z + 0.7], [xb, hoch, z + 0.7], PUTZ));
    colliders.push({ minX: xa, maxX: xb, minZ: z - 0.92, maxZ: z + 0.92, minY: hoch, maxY: hoch + 0.62, cam: true, ceil: true, noPush: true });
    const D = [[xa, z - 0.92], [xb - 0.3, z - 0.92], [xb - 0.3, z + 0.92], [xa, z + 0.92]];
    B.gable(D, hoch, 0.62, rgb('#6e3a30'), WEISS, { over: 0.18, side: 0.14 }); B.at(x, z);
    // Boden, Stufe davor, offene Holztür
    T.block('beton', m, z, 1, 0, l, 1.32, Y, F0, tone(FARBE.beton, 0.9)); colliders.push({ minX: xa, maxX: xb, minZ: z - 0.7, maxZ: z + 0.7, minY: Y - 1, maxY: F0, cam: false });
    T.block('beton', xa - 0.24, z, 1, 0, 0.48, 1.9, Y, Y + 0.21, FARBE.kante); colliders.push({ minX: xa - 0.48, maxX: xa, minZ: z - 0.95, maxZ: z + 0.95, minY: Y - 1, maxY: Y + 0.21, cam: false });
    T.block('holz', xa - 0.52, z + 1.22, 0.86, -0.51, 1.16, 0.06, F0 + 0.02, hoch - 0.14, rgb('#8fc6de'), { turn: true, bottom: true });
    for (const y of [0.45, 1.75]) T.block('stahl', xa - 0.52, z + 1.22, 0.86, -0.51, 1.0, 0.09, F0 + y, F0 + y + 0.1, FARBE.eisen, { key: 'hDH', bottom: true });
    colliders.push({ minX: xa - 1.0, maxX: xa - 0.04, minZ: z + 0.92, maxZ: z + 1.5, minY: Y - 1, maxY: hoch - 0.14, cam: false });
    T.decal('turm', [xa - 0.02, F0 + 1.55, z - 1.55], [0, 0, 1], [0, 1, 0], 1.1, 0.62); T.block('stahl', xa + 0.03, z - 1.55, 0, 1, 0.07, 0.07, Y, F0 + 1.95, FARBE.eisen, { key: 'hDH' }); T.block('stahl', xa, z - 1.55, 0, 1, 1.14, 0.03, F0 + 1.22, F0 + 1.88, WEISS, { key: 'hDH', bottom: true });
    B.box(xa - 0.12, z, 0, 1, 0.24, 0.16, hoch + 0.16, hoch + 0.36, rgb('#ffe2a6'), 'hG', true);
  }

  // ---------------------------------------------------------- innen
  innen(() => {
    // Wand mit Fensteröffnungen (die Außenhaut ist von innen durchsichtig) und Türöffnung
    for (let j = 0; j < N; j++) {
      const a = j * W; const b = a + W; const r = RI + 0.05;
      const L = FENSTER.filter((f) => f.j === j).map((f) => [f.y, f.y + 1.0]); if (tuer(j)) L.unshift([F0, F0 + 2.42]);
      L.sort((p, q) => p[0] - q[0]);
      let y = F0;
      for (const [h0, h1] of [...L, [F1, F1]]) { if (h0 - y > 0.01) mantel('glatt', a, b, r, r, y, h0, PUTZ, -1); y = h1; }
      // Sockelstreifen
      if (!tuer(j)) mantel('glatt', a, b, r - 0.01, r - 0.01, F0, F0 + 0.22, tone(EISEN, 1.3), -1, 'hDH');
    }
    for (const { j, y } of FENSTER) {
      const a = (j + 0.5) * W; const ux = -Math.sin(a); const uz = Math.cos(a); const q = P(a, RI + 0.24, 0);
      for (const [o, w, c0, c1] of [[-0.33, 0.05, 0, 1], [0.33, 0.05, 0, 1], [0, 0.66, -0.05, 0.03], [0, 0.66, 0.97, 1.03]]) T.block('glatt', q[0] + ux * o, q[2] + uz * o, ux, uz, w, 0.46, y + c0, y + c1, tone(PUTZ, 0.93), { bottom: true });
      const g = P(a, RI + 0.42, 0); for (const [o, w, c0, c1] of [[0, 0.04, 0, 1], [0, 0.6, 0.48, 0.52]]) T.block('glatt', g[0] + ux * o, g[2] + uz * o, ux, uz, w, 0.04, y + c0, y + c1, WEISS, { bottom: true, key: 'hDH' });
    }
    // Boden und Mittelsäule
    T.drum('beton', x, z, [[RI + 0.1, F0 + 0.004], [0, F0 + 0.004]], N, rgb('#b9a58c'));
    T.drum('glatt', x, z, [[0.36, F0], [0.36, F0 + 0.16], [0.27, F0 + 0.24], [0.27, F1 + 0.55], [0.5, F1 + 0.68], [0.5, F1 + 0.78], [0, F1 + 0.78]], 14, WEISS);
    // Stufen
    const da = (UM * TAU) / STUFEN; const h = (F1 - F0) / STUFEN;
    for (let i = 0; i < STUFEN; i++) {
      const a = A0 + i * da; const b = a + da; const y = F0 + (i + 0.5) * h;
      ring('glatt', a, b, 0.26, RI + 0.05, y, y, i % 2 ? HOLZ : tone(HOLZ, 1.08));
      const p = P(a, 0.26, 0); const q = P(a, RI + 0.05, 0); const lo = i ? y - h : F0;
      T.face('glatt', [q[0], lo - 0.02, q[2]], [p[0], lo - 0.02, p[2]], [p[0], y, p[2]], [q[0], y, q[2]], WEISS);
      T.balken('glatt', [p[0], y - 0.012, p[2]], [q[0], y - 0.012, q[2]], 0.04, 0.03, EISEN, { key: 'hDH' });
      if (i > 2) ring('glatt', a, b, 0.26, RI + 0.05, y - h - 0.07, y - 0.07, tone(PUTZ, 0.94), false);
      if (i % 2 === 0 && i < STUFEN - 3) { const c = a + 2 * da; T.pipe('glatt', P(a, RI - 0.07, y + 0.95), P(c, RI - 0.07, y + 0.95 + 2 * h), 0.022, 5, HOLZ, { key: 'hDH' }); T.pipe('glatt', P(a, RI - 0.07, y + 0.95), P(a, RI + 0.06, y + 0.9), 0.012, 4, FARBE.eisen, { key: 'hDH' }); }
    }
    // unter dem ersten Umlauf: Abstellraum, vorn mit Bretterwand geschlossen
    { const a = A0 + 0.62 * TAU; const p = P(a, 0.3, 0); const q = P(a, RI + 0.05, 0); const y = F0 + 0.62 * STEIG - 0.1; const m = P(a, 1.35, 0); const n = [-Math.sin(a), Math.cos(a)];
      T.face('holz', [p[0], F0, p[2]], [q[0], F0, q[2]], [q[0], y, q[2]], [p[0], y, p[2]], rgb('#f3ead6'));
      T.block('holz', m[0] + n[0] * 0.03, m[2] + n[1] * 0.03, Math.cos(a), Math.sin(a), 0.84, 0.05, F0 + 0.05, F0 + 1.72, rgb('#a9d3e6'), { turn: true });
      const k = P(a, 1.68, 0); T.drum('glatt', k[0] + n[0] * 0.1, k[2] + n[1] * 0.1, [[0.035, F0 + 0.92], [0.035, F0 + 0.98], [0, F0 + 0.98]], 6, FARBE.gelb, { key: 'hDH' }); }
    // Wandlampen an jeder halben Umdrehung
    for (let k = 0; k < 11; k++) { const p = 0.1 + k * 0.48; const q = P(A0 + p * TAU, RI - 0.02, 0); const y = F0 + p * STEIG + 2.05; B.box(q[0], q[2], 1, 0, 0.14, 0.14, y, y + 0.2, rgb('#ffe9bd'), 'hG', true); T.block('glatt', q[0], q[2], 1, 0, 0.18, 0.18, y + 0.2, y + 0.24, EISEN, { key: 'hDH' }); }
    // Laternenboden mit Geländer am Treppenloch
    const E0 = A0 + UM * TAU; const n = 8;
    for (let i = 0; i < n; i++) { const a = E0 + (i / n) * OBEN * TAU; const b = E0 + ((i + 1) / n) * OBEN * TAU; ring('holz', a, b, 0.27, RI + 0.05, F1, F1, tone(HOLZ, 1.35)); ring('glatt', a, b, 0.27, RI + 0.05, F1 - 0.09, F1 - 0.09, PUTZ, false); }
    const e = E0 + OBEN * TAU; { const p = P(e, 0.27, 0); const q = P(e, RI, 0); T.face('glatt', [p[0], F1 - 0.09, p[2]], [q[0], F1 - 0.09, q[2]], [q[0], F1, q[2]], [p[0], F1, p[2]], EISEN); }
    S.rail([P(e - 0.03, 0.4, F1), P(e - 0.03, RI - 0.05, F1)], { color: EISEN, h: 1.0, step: 1, fest: false });
    { const a = P(e - 0.03, 0.4, 0); const b = P(e - 0.03, RI - 0.05, 0); railCollider(colliders, [a[0], a[2]], [b[0], b[2]], F1, F1, 1.0, { hw: 0.05, tief: 0 }); } // darunter geht die Treppe durch
    // Decke der Laterne
    T.drum('glatt', x, z, [[0, F1 + 2.52], [2.75, F1 + 2.52]], N, PUTZ);
  });
  for (let j = 0; j < N; j++) mantel('glatt', j * W, (j + 1) * W, RI + 0.06, RI + 0.06, F1 - 0.12, F1 + 0.02, EISEN, -1);

  // ---------------------------------------------------------- Laterne
  const M = 12; const w = TAU / M; const auf = 1; // Feld 1 (Südosten) ist die Tür nach draußen
  const rg = (RI + 0.1) / Math.cos(w / 2);
  for (let k = 0; k < M; k++) {
    const a = (k - 0.5) * w; const b = a + w; const pa = P(a, rg, 0); const pb = P(b, rg, 0);
    T.block('stahl', pa[0], pa[2], Math.cos(a), Math.sin(a), 0.09, 0.08, F1, F1 + 2.55, ROT);
    T.balken('stahl', [pa[0], F1 + 2.44, pa[2]], [pb[0], F1 + 2.44, pb[2]], 0.1, 0.2, ROT);
    if (k === auf) continue;
    T.balken('stahl', [pa[0], F1 + 0.2, pa[2]], [pb[0], F1 + 0.2, pb[2]], 0.09, 0.4, ROT);
    T.balken('stahl', [pa[0], F1 + 1.4, pa[2]], [pb[0], F1 + 1.4, pb[2]], 0.05, 0.05, ROT, { key: 'hDH' });
    const G = rgb('#bfd4d8'); B.quad('hX', [pb[0], F1 + 0.4, pb[2]], [pa[0], F1 + 0.4, pa[2]], [pa[0], F1 + 2.34, pa[2]], [pb[0], F1 + 2.34, pb[2]], G); B.quad('hX', [pa[0], F1 + 0.4, pa[2]], [pb[0], F1 + 0.4, pb[2]], [pb[0], F1 + 2.34, pb[2]], [pa[0], F1 + 2.34, pa[2]], G);
  }
  // offen stehende Tür der Laterne
  { const a = (auf + 0.5) * w; const p = P(a, rg + 0.55, 0); T.block('stahl', p[0], p[2], Math.cos(a), Math.sin(a), 1.04, 0.05, F1 + 0.04, F1 + 0.9, ROT, { bottom: true }); for (const o of [-0.49, 0.49]) T.block('stahl', p[0] + Math.cos(a) * o, p[2] + Math.sin(a) * o, Math.cos(a), Math.sin(a), 0.07, 0.05, F1 + 0.9, F1 + 2.2, ROT); T.block('stahl', p[0], p[2], Math.cos(a), Math.sin(a), 1.04, 0.05, F1 + 2.14, F1 + 2.22, ROT, { bottom: true }); }
  // Linse: geschliffene Ringe in Messingfassung
  B.cyl(x, z, 0.44, 0.44, F1 + 0.82, F1 + 2.3, 14, rgb('#fff0c4'), 'hG', false);
  for (let i = 0; i < 9; i++) { const y = F1 + 0.84 + i * 0.162; const r = 0.5 + 0.13 * Math.sin(((i + 0.5) / 9) * Math.PI); const c = rgb(i === 4 ? '#fff3cf' : '#dcefe9'); B.cyl(x, z, r - 0.05, r, y, y + 0.09, 20, c, 'hG', false); B.cyl(x, z, r, r - 0.05, y + 0.09, y + 0.162, 20, c, 'hG', false); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; const p = P(a, 0.7, 0); T.pipe('stahl', [p[0], F1 + 0.7, p[2]], [p[0], F1 + 2.32, p[2]], 0.022, 5, rgb('#b98a3a'), { key: 'hDH' }); }
  T.drum('stahl', x, z, [[0.74, F1 + 2.28], [0.74, F1 + 2.36], [0, F1 + 2.4]], 16, rgb('#b98a3a')); T.drum('stahl', x, z, [[0.76, F1 + 0.66], [0.76, F1 + 0.8], [0.4, F1 + 0.82]], 16, rgb('#b98a3a'));
  // Kuppel mit Knauf und Blitzableiter
  T.drum('stahl', x, z, [[2.4, F1 + 2.5], [2.85, F1 + 2.5], [2.85, F1 + 2.62], [2.35, F1 + 3.05], [1.5, F1 + 3.5], [0.6, F1 + 3.82], [0.42, F1 + 3.9], [0.42, F1 + 4.1], [0.55, F1 + 4.16], [0.3, F1 + 4.5], [0, F1 + 4.58]], N, ROT);
  T.pipe('stahl', [x, F1 + 4.5, z], [x, F1 + 6.2, z], 0.025, 5, FARBE.eisen, { r1: 0.01 });

  // ---------------------------------------------------------- Hindernisse
  const vieleck = (k, n, r0, r1) => { const a = ((k - 0.5) / n) * TAU; const b = ((k + 0.5) / n) * TAU; const c = Math.cos(Math.PI / n); return [P(a, r0 / c, 0), P(a, r1 / c, 0), P(b, r1 / c, 0), P(b, r0 / c, 0)].map((p) => [p[0], p[2]]); };
  for (let k = 0; k < M; k++) {
    colliders.push(polyCollider(vieleck(k, M, RI, 3.45), k === 6 ? F0 + 2.42 : Y - 1, F1, k === 6 ? { ceil: true, noPush: true } : {}));
    colliders.push(polyCollider(vieleck(k, M, 3.4, RG), F1 - 0.4, F1, { cam: false }));
    if (k !== auf) colliders.push(polyCollider(vieleck(k, M, RI, RI + 0.14), F1 - 0.6, F1 + 2.4, { cam: false }));
  }
  colliders.push(polyCollider(Array.from({ length: 12 }, (_, i) => P((i / 12) * TAU, 2.6, 0)).map((p) => [p[0], p[2]]), Y - 1, F0, { cam: false }));
  colliders.push(polyCollider(Array.from({ length: 16 }, (_, i) => P((i / 16) * TAU, 4.2, 0)).map((p) => [p[0], p[2]]), Y - 1, Y + 0.22, { cam: false }));
  colliders.push({ minX: x - 0.26, maxX: x + 0.26, minZ: z - 0.26, maxZ: z + 0.26, minY: F0 - 1, maxY: F1 + 0.8, cam: false });
  const box = { minX: x - RI, maxX: x + RI, minZ: z - RI, maxZ: z + RI, solid: false, cam: false };
  const dreh = (px, pz) => { const r = Math.hypot(px - x, pz - z); if (r > RI + 0.05) return null; return (((Math.atan2(pz - z, px - x) - A0) % TAU) + TAU) % TAU / TAU; };
  // Treppe: je Umlauf eine Wendelfläche
  for (let k = 0; k < 6; k++) colliders.push({ ...box, minY: F0 + k * STEIG - 0.3, maxY: Math.min(F1, F0 + (k + 1) * STEIG), roof: (px, pz) => { const p = dreh(px, pz); if (p === null || k + p > UM) return null; return F0 + (k + p) * STEIG; } });
  // Laternenboden
  colliders.push({ ...box, minY: F1 - 0.1, maxY: F1, roof: (px, pz) => { const p = dreh(px, pz); if (p === null) return null; const q = (p - (UM % 1) + 1) % 1; return q < OBEN ? F1 : null; } });
  // niemand läuft unter die ersten Stufen
  for (let i = 0; i < 10; i++) { const a = A0 + (0.12 + i * 0.05) * TAU; const b = a + 0.05 * TAU; const h = F0 + (0.12 + i * 0.05) * STEIG - 0.26; colliders.push(polyCollider([P(a, 0.2, 0), P(a, RI + 0.1, 0), P(b, RI + 0.1, 0), P(b, 0.2, 0)].map((p) => [p[0], p[2]]), F0 - 1, h, { cam: false })); }
  (live.zones ||= []).push({ cx: x, cz: z, ux: 1, uz: 0, hl: 2.05, hw: 2.05, minY: F0 - 0.6, maxY: F1 + 1.2, dist: 1.9 }, { cx: x - 3.6, cz: z, ux: 1, uz: 0, hl: 1.2, hw: 0.66, minY: F0 - 0.6, maxY: F0 + 1, dist: 2.2 });
  (live.metall ||= []).push([x - RG, z - RG, x + RG, z + RG, F1 - 0.3]);
  live.beam = { x, y: F1 + 1.55, z };
  place('leuchtturm', 'Leuchtturm', x, z, '🗼');
}
