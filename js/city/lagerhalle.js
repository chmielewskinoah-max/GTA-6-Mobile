import { rgb } from './builder.js';
import { dichtKasten } from '../horizont.js';
import { wagenKit } from './fahrzeuge.js';
import { FARBE } from './hafenteile.js';
import { HALLE } from './hafenplan.js';

// Offene Lagerhalle in der Mitte des Hafens: durch beide Giebeltore kann man hindurchfahren. Innen Palettenregale,
// Laderampe mit drei Toren (am mittleren steht ein Auflieger zum Hineingehen), Büro, Stapler und lose Ware.

const NAH = { key: 'hDH' };

export function buildStore(kit, T, S, g, Y) {
  const { B, V, colliders, tone, rnd, pick, live } = kit;
  const { x0, x1, z0, z1 } = HALLE; const xm = (x0 + x1) / 2; const zm = (z0 + z1) / 2; const H = 7; const R = 3;
  const WAND = rgb('#a4513a'); const IN = rgb('#ebe4d4'); const STAHL = rgb('#6d7f88'); const W = FARBE.weiss; const F0 = 0.03;
  const box = (name, x, z, w, d, a, b, c, o = {}) => T.block(name, x, z, 1, 0, w, d, Y + a, Y + b, c, { bottom: true, ...o });
  const hit = (a, b, c, d, lo, hi, e = {}) => colliders.push({ minX: a, maxX: b, minZ: c, maxZ: d, minY: Y + lo, maxY: Y + hi, cam: false, ...e });
  const innen = (f) => { T.innen(true); f(); T.innen(false); };
  const rohr = (a, b, r, c, o = {}) => T.pipe('stahl', [a[0], Y + a[1], a[2]], [b[0], Y + b[1], b[2]], r, 6, c, o);

  // ---------------------------------------------------------- Wände
  /** Wandstück: außen Ziegelsockel und Trapezblech, innen hell gestrichen; n = Richtung nach außen */
  const wand = (a0, a1, b0, b1, y0, y1, n) => {
    if (Math.max(a1 - a0, b1 - b0) < 0.05) return;
    const x = (a0 + a1) / 2; const z = (b0 + b1) / 2; const w = Math.max(0.24, a1 - a0); const d = Math.max(0.24, b1 - b0); B.at(x, z);
    const lo = y0 < 0.1 ? -0.7 : y0; const m = Math.min(y1, 1.1);
    if (y0 < 1.1) box('beton', x, z, w + (n[0] ? 0.06 : 0), d + (n[1] ? 0.06 : 0), lo, m, rgb('#8f8a80')); if (y1 > 1.1) box('blech', x, z, w, d, Math.max(1.1, y0), y1, WAND);
    innen(() => { box('glatt', x - n[0] * 0.16, z - n[1] * 0.16, n[0] ? 0.02 : w, n[1] ? 0.02 : d, Math.max(0, y0), y1, IN, NAH); if (y0 < 0.5 && y1 > 1.3) box('glatt', x - n[0] * 0.175, z - n[1] * 0.175, n[0] ? 0.012 : w, n[1] ? 0.012 : d, 0.02, 1.3, rgb('#7f949b'), NAH); });
    hit(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y0 > 0.5 ? y0 : -1, y1, { cam: true });
  };
  const TOR = [550, 556, 4.9]; const LADE = [366, 373, 380]; const LB = 1.4; const LH = [1.12, 4.12]; const FY = [5.0, 6.3];
  const FZ = [356, 362.4, 368.8, 375.2, 381.6, 388]; const FB = 2.3; // Fenster in den Längswänden
  for (const [x, s] of [[x0, -1], [x1, 1]]) {
    const n = [s, 0];
    if (s < 0) { wand(x, x, z0, z1, 0, FY[0], n); dichtKasten(x - 0.1, x + 0.1, z0, z1, Y + FY[0] - 0.05); }
    else { wand(x, x, z0, z1, 0, LH[0], n); wand(x, x, z0, z1, LH[1], FY[0], n); let p = z0; for (const t of LADE) { wand(x, x, p, t - LB, LH[0], LH[1], n); p = t + LB; } wand(x, x, p, z1, LH[0], LH[1], n); }
    wand(x, x, z0, z1, FY[1], H, n); let p = z0; for (const f of FZ) { wand(x, x, p, f - FB, FY[0], FY[1], n); p = f + FB; } wand(x, x, p, z1, FY[0], FY[1], n);
    for (const f of FZ) { B.at(x, f); const G = rgb('#a9c0c6'); for (const [a, b] of [[f - FB, f + FB], [f + FB, f - FB]]) B.quad('hX', [x, Y + FY[0], a], [x, Y + FY[0], b], [x, Y + FY[1], b], [x, Y + FY[1], a], G); for (const o of [-1, -0.5, 0, 0.5, 1]) box('stahl', x, f + o * (FB - 0.03), 0.14, 0.07, FY[0], FY[1], FARBE.eisen, NAH); for (const y of FY) box('stahl', x, f, 0.32, 2 * FB + 0.1, y - 0.05, y + 0.03, FARBE.eisen); }
  }
  for (const [z, s] of [[z0, -1], [z1, 1]]) {
    const n = [0, s]; wand(x0, TOR[0], z, z, 0, TOR[2], n); wand(TOR[1], x1, z, z, 0, TOR[2], n); wand(x0, x1, z, z, TOR[2], H, n);
    // Torrahmen, Rollkasten, aufgerolltes Tor, Rammschutz, Aufschrift
    B.at(553, z); const q = z + s * 0.24;
    for (const x of [TOR[0] - 0.1, TOR[1] + 0.1]) { box('stahl', x, z, 0.22, 0.42, 0, TOR[2] + 0.1, STAHL); const px = x + (x < 553 ? -0.35 : 0.35); T.drum('stahl', px, z + s * 0.75, [[0.12, Y - 0.1], [0.12, Y + 1.05], [0, Y + 1.12]], 12, FARBE.gelb); for (const y of [0.3, 0.7]) T.drum('stahl', px, z + s * 0.75, [[0.123, Y + y], [0.123, Y + y + 0.16]], 12, FARBE.schwarz, NAH); hit(px - 0.12, px + 0.12, z + s * 0.75 - 0.12, z + s * 0.75 + 0.12, -1, 1.1); hit(x - 0.11, x + 0.11, z - 0.21, z + 0.21, -1, TOR[2]); }
    box('stahl', 553, z, 6.4, 0.44, TOR[2], TOR[2] + 0.14, STAHL); innen(() => { box('glatt', 553, z - s * 0.45, 6.5, 0.6, TOR[2] - 0.02, TOR[2] + 0.62, STAHL, NAH); box('glatt', 553, z - s * 0.24, 5.98, 0.05, TOR[2] - 0.34, TOR[2], rgb('#c7ced0')); });
    T.block('streif', 553, z, 1, 0, 5.96, 0.4, Y + TOR[2] - 0.05, Y + TOR[2] + 0.0, [1, 1, 1], NAH);
    T.decal('lager2', [xm, Y + 6.05, z + s * 0.135], [s, 0, 0], [0, 1, 0], 7.0, 1.3, [0.97, 0.95, 0.9]);
    // Personentür mit Lampe
    const dx = 547; box('stahl', dx, z + s * 0.13, 1.1, 0.08, 0, 2.15, STAHL); box('stahl', dx, z + s * 0.18, 0.94, 0.04, 0.04, 2.06, rgb('#3f6a7a')); box('stahl', dx + 0.36, z + s * 0.22, 0.14, 0.05, 1.0, 1.04, FARBE.zink, NAH);
    for (const x of [546.8, 549.4, 556.8]) { rohr([x, 4.6, z + s * 0.12], [x, 4.7, z + s * 0.7], 0.025, FARBE.eisen, NAH); T.drum('stahl', x, z + s * 0.7, [[0.22, Y + 4.5], [0.06, Y + 4.68], [0, Y + 4.7]], 10, STAHL, NAH); B.cyl(x, z + s * 0.7, 0.1, 0.1, Y + 4.44, Y + 4.52, 8, [1, 0.88, 0.62], 'hG'); }
    live.pools.push([553, z + s * 4, 12, Y]); void q;
  }
  for (const x of [x0, x1]) for (const z of [z0, z1]) { B.at(x, z); box('stahl', x, z, 0.34, 0.34, -0.7, H, STAHL); }
  // ---------------------------------------------------------- Dach
  B.at(xm, zm); B.gable([[x1, z0], [x1, z1], [x0, z1], [x0, z0]], Y + H, R, rgb('#7d8486'), WAND, { over: 0.6, side: 0.45 });
  hit(x0, x1, z0, z1, H, H + 0.1, { cam: true, roof: (x) => Y + H + R * Math.max(0, 1 - Math.abs(x - xm) / (xm - x0)) });
  for (const s of [-1, 1]) { const x = s < 0 ? x0 : x1; rohr([x + s * 0.55, H - 0.3, z0 - 0.4], [x + s * 0.55, H - 0.3, z1 + 0.4], 0.09, FARBE.zink); for (const z of [z0 + 0.4, zm, z1 - 0.4]) { rohr([x + s * 0.5, H - 0.34, z], [x + s * 0.2, H - 0.8, z], 0.05, FARBE.zink, NAH); rohr([x + s * 0.2, H - 0.8, z], [x + s * 0.2, 0, z], 0.05, FARBE.zink, NAH); } }
  for (const z of [360, 372, 384]) { const y = Y + H + R; B.at(xm, z); T.drum('stahl', xm, z, [[0.32, y - 0.15], [0.32, y + 0.35], [0.52, y + 0.42], [0.52, y + 0.66], [0, y + 0.86]], 14, FARBE.zink); }

  innen(() => {
    // Dachhaut von innen mit Lichtbändern, Giebel, Binder
    const c = rgb('#c9ccc9'); const hell = [1.0, 1.0, 0.98];
    for (let i = 0; i < 10; i++) { const a = z0 + i * 4; const b = a + 4; B.at(xm, a + 2); for (const s of [-1, 1]) { const x = s < 0 ? x0 : x1; const p = (t, z) => [x + (xm - x) * t, Y + H + (R - 0.07) * t, z]; for (const [t0, t1, q] of [[0, 0.35, c], [0.35, 0.62, i % 2 ? c : hell], [0.62, 1, c]]) { const f = [p(t0, a), p(t0, b), p(t1, b), p(t1, a)]; if (s < 0) f.reverse(); T.face('glatt', f[0], f[1], f[2], f[3], q, NAH); } } }
    B.layer = T.lage('glatt'); B.at(xm, z0); B.tri('hDH', [x0, Y + H, z0 + 0.15], [x1, Y + H, z0 + 0.15], [xm, Y + H + R, z0 + 0.15], IN, [0, 0, 1, 0, 0.5, 1]); B.at(xm, z1); B.tri('hDH', [x1, Y + H, z1 - 0.15], [x0, Y + H, z1 - 0.15], [xm, Y + H + R, z1 - 0.15], IN, [0, 0, 1, 0, 0.5, 1]);
    for (let i = 1; i < 10; i++) {
      const z = z0 + i * 4; B.at(xm, z); const p = (x, y) => [x, Y + y, z]; const ob = (x) => H + R * (1 - Math.abs(x - xm) / (xm - x0)) - 0.16;
      T.balken('stahl', p(x0 + 0.1, H - 0.12), p(x1 - 0.1, H - 0.12), 0.14, 0.18, STAHL, NAH); for (const x of [x0, x1]) T.balken('stahl', p(x, ob(x)), p(xm, ob(xm)), 0.14, 0.18, STAHL, NAH);
      const K = [x0 + 0.3, x0 + 3.3, x0 + 6.6, xm, x1 - 6.6, x1 - 3.3, x1 - 0.3]; for (let k = 1; k < 6; k++) { T.balken('stahl', p(K[k], H - 0.1), p(K[k], ob(K[k])), 0.08, 0.08, STAHL, NAH); const e = k < 3 ? K[k + 1] : k > 3 ? K[k - 1] : null; if (e !== null) T.balken('stahl', p(K[k], ob(K[k]) - 0.05), p(e, H - 0.1), 0.06, 0.06, STAHL, NAH); }
      for (const x of [x0 + 0.3, x1 - 0.3]) { if (x > xm && LADE.some((t) => Math.abs(t - z) < LB + 0.2)) continue; box('stahl', x, z, 0.24, 0.2, 0, H - 0.1, STAHL, NAH); }
    }
    for (let i = 0; i < 5; i++) for (const x of [545.2, 552.6, 559.4]) { const z = z0 + 6 + i * 7; B.at(x, z); rohr([x, H - 0.2, z], [x, 6.1, z], 0.012, FARBE.schwarz, NAH); T.drum('stahl', x, z, [[0.36, Y + 5.72], [0.3, Y + 5.9], [0.1, Y + 6.1], [0, Y + 6.12]], 14, STAHL, NAH); B.cyl(x, z, 0.3, 0.3, Y + 5.69, Y + 5.75, 12, [1, 0.96, 0.86], 'hG'); }
    // Boden mit Fahrgasse
    B.at(xm, zm); for (let i = 0; i < 5; i++) { const a = z0 - 0.1 + i * 8.04; T.flat('beton', [[x0 + 0.1, a], [x1 - 0.1, a], [x1 - 0.1, a + 8.04], [x0 + 0.1, a + 8.04]], Y + F0, rgb('#e2ded2'), { key: 'hB' }); }
    const linie = (a, b, c2, d, col = FARBE.gelb) => T.flat('glatt', [[a, c2], [b, c2], [b, d], [a, d]], Y + F0 + 0.012, col, { key: 'hB' });
    for (const x of [549.6, 556.4]) linie(x - 0.06, x + 0.06, z0 + 0.4, z1 - 0.4); for (const z of [359.4, 363.6]) linie(556.4, 561.6, z - 0.05, z + 0.05); for (let k = 0; k < 9; k++) linie(549.9 + k * 0.7, 550.25 + k * 0.7, 374, 376.4, W);
    for (const [x, z, q] of [[551.4, 383, 1], [554.6, 361, -1]]) { B.at(x, z); const y = Y + F0 + 0.014; linie(x - 0.09, x + 0.09, z - 1.1, z + 1.1, W); T.face('glatt', [x - q * 0.34, y, z - q * 1.05], [x + q * 0.34, y, z - q * 1.05], [x, y, z - q * 2.1], [x, y, z - q * 2.1], W, { key: 'hB', uv: [0, 0, 0.3, 0, 0.15, 0.5, 0.15, 0.5] }); }
  });
  hit(x0, x1, z0, z1, -1, F0);

  // ---------------------------------------------------------- Palettenregale
  const ART = ['kartons', 'kartons', 'folie', 'saecke', 'kiste', 'faesser', 'kartons', 'folie'];
  function regal(x, a, n, nr) {
    const FELD = 2.8; const EB = [2.02, 3.96]; const OR = rgb('#d9681e'); const BL = rgb('#2f5f92'); const t = 0.46; const top = 5.5;
    innen(() => {
      for (let i = 0; i <= n; i++) { const z = a + i * FELD; B.at(x, z); for (const s of [-1, 1]) { box('stahl', x + s * t, z, 0.09, 0.1, F0, top, BL, NAH); box('stahl', x + s * t, z, 0.16, 0.16, F0, F0 + 0.02, BL, NAH); } for (let k = 0; k < 5; k++) { const s = k % 2 ? 1 : -1; T.balken('stahl', [x - s * t, Y + 0.3 + k, z], [x + s * t, Y + 1.25 + k, z], 0.03, 0.04, BL, NAH); } if (i % 2 === 0) T.number(((i / 2) % 9) + 1, [x + t + 0.055, Y + 2.62, z], [0, 0, -1], [0, 1, 0], 0.2, W); }
      for (let i = 0; i < n; i++) { const z = a + (i + 0.5) * FELD; B.at(x, z);
        for (const y of EB) { for (const s of [-1, 1]) box('stahl', x + s * t, z, 0.06, FELD - 0.1, y - 0.13, y, OR, NAH); T.flat('rost', [[x - t, z - FELD / 2 + 0.06], [x + t, z - FELD / 2 + 0.06], [x + t, z + FELD / 2 - 0.06], [x - t, z + FELD / 2 - 0.06]], Y + y + 0.004, FARBE.zink, NAH); }
        for (const [k, y] of [F0, ...EB].entries()) for (const s of [-1, 1]) { if (rnd(0, 1) < (k ? 0.2 : 0.08)) continue; g.palette(x + rnd(-0.03, 0.03), Y + y + 0.01, z + s * 0.66, pick(ART), rnd(0.7, k === 2 ? 1.35 : 1.5), { ux: 0, uz: 1, fest: false, key: 'hDH' }); }
      }
      B.at(x, a); T.block('streif', x, a - 0.2, 1, 0, 1.1, 0.1, Y + F0, Y + 0.55, [1, 1, 1], NAH); T.block('streif', x, a + n * FELD + 0.2, 1, 0, 1.1, 0.1, Y + F0, Y + 0.55, [1, 1, 1], NAH); T.block('stahl', x, a - 0.06, 1, 0, 0.6, 0.03, Y + 3.9, Y + 4.5, BL, NAH); T.number(nr, [x, Y + 4.2, a - 0.08], [-1, 0, 0], [0, 1, 0], 0.44, W);
    });
    hit(x - 0.56, x + 0.56, a - 0.25, a + n * FELD + 0.25, -1, top, { cam: true });
  }
  regal(542.86, 356.2, 11, 1); regal(546.7, 359, 9, 2);

  // ---------------------------------------------------------- Laderampe an der Ostseite
  const RP = { x0: 557.9, x1: x1 - 0.12, z0: 364, z1: 385.6, h: 1.12, zr: 390.6 };
  innen(() => {
    const cx = (RP.x0 + RP.x1) / 2; const w = RP.x1 - RP.x0; const c = rgb('#b9b6ad'); B.at(cx, 375);
    box('beton', cx, (RP.z0 + RP.z1) / 2, w, RP.z1 - RP.z0, 0, RP.h, c); T.block('streif', RP.x0, (RP.z0 + RP.z1) / 2, 0, 1, RP.z1 - RP.z0, 0.05, Y + RP.h - 0.16, Y + RP.h + 0.008, [1, 1, 1], NAH); T.flat('glatt', [[RP.x0, RP.z0], [RP.x0 + 0.14, RP.z0], [RP.x0 + 0.14, RP.z1], [RP.x0, RP.z1]], Y + RP.h + 0.01, FARBE.gelb, NAH);
    // Auffahrt für Stapler
    const p = (x, z, y) => [x, Y + y, z]; T.face('beton', p(RP.x0, RP.zr, F0), p(RP.x1, RP.zr, F0), p(RP.x1, RP.z1, RP.h), p(RP.x0, RP.z1, RP.h), c); T.face('beton', p(RP.x0, RP.z1, F0), p(RP.x0, RP.zr, F0), p(RP.x0, RP.zr, F0 + 0.01), p(RP.x0, RP.z1, RP.h), tone(c, 0.85));
    for (let i = 1; i < 9; i++) { const t = i / 9; const z = RP.zr + (RP.z1 - RP.zr) * t; const y = F0 + (RP.h - F0) * t + 0.008; T.face('glatt', p(RP.x0 + 0.3, z + 0.05, y - 0.012), p(RP.x1 - 0.2, z + 0.05, y - 0.012), p(RP.x1 - 0.2, z - 0.05, y + 0.012), p(RP.x0 + 0.3, z - 0.05, y + 0.012), tone(c, 0.72), NAH); }
    S.flight(560.2, 561.5, RP.z0 - 1.75, RP.z0, Y + F0, Y + RP.h, { gel: 'w' }); S.rail([[RP.x0 + 0.08, Y + RP.h, RP.z0 + 0.05], [560.2, Y + RP.h, RP.z0 + 0.05]]); S.rail([[RP.x0 + 0.08, Y + RP.h, RP.z0 + 0.05], [RP.x0 + 0.08, Y + RP.h, RP.z0 + 2.4]]);
    // Ware auf der Rampe und in der Halle
    for (const [x, z, art, h, q] of [[561.1, 368.8, 'kartons', 1.35, 0], [561.1, 370.1, 'folie', 1.3, 0], [559.9, 369.4, 'kartons', 0.7, 1], [561.0, 376.2, 'faesser', 1, 0], [561.0, 377.4, 'faesser', 1, 0], [561.3, 383.4, 'saecke', 1.0, 1], [561.3, 384.8, 'saecke', 1.2, 1]]) g.palette(x, Y + RP.h, z, art, h, { ux: q ? 0 : 1, uz: q });
    for (const [x, z, art, h] of [[543.2, 390.5, 'leer', 0], [543.2, 390.5, 'leer', 0.15], [543.2, 390.5, 'leer', 0.3], [543.2, 390.5, 'leer', 0.45], [543.2, 390.5, 'leer', 0.6], [543.2, 390.5, 'leer', 0.75]]) g.palette(x, Y + F0 + h, z, art, 0, { fest: h > 0.7 });
    for (const [x, z, art, h] of [[546.4, 386.6, 'folie', 1.4], [547.8, 386.6, 'folie', 1.2], [546.4, 388.2, 'kiste', 1.0], [546.6, 354.4, 'saecke', 1.2], [548.0, 354.4, 'saecke', 0.7], [544.6, 353.4, 'faesser', 1]]) g.palette(x, Y + F0, z, art, h);
    g.kiste(545.6, Y + F0, 390.4, 2.2, 1.5, 1.5, { nr: 6 }); hubwagen(558.7, 366.4, RP.h); hubwagen(548.4, 389.4, F0);
  });
  hit(RP.x0, RP.x1, RP.z0, RP.z1, -1, RP.h); hit(RP.x0, RP.x1, RP.z1, RP.zr, -1, RP.h, { solid: false, roof: (x, z) => Y + F0 + (RP.h - F0) * Math.max(0, Math.min(1, (RP.zr - z) / (RP.zr - RP.z1))) });
  for (let i = 0; i < 4; i++) { const a = RP.z1 + (i * (RP.zr - RP.z1)) / 5; const b = a + (RP.zr - RP.z1) / 5; hit(RP.x0, RP.x1, a, b, -1, F0 + ((RP.h - F0) * (RP.zr - b)) / (RP.zr - RP.z1) - 0.05); }

  // Ladetore: zwei geschlossen, am mittleren ein Auflieger
  LADE.forEach((z, i) => {
    B.at(x1, z); const auf = i === 1; const SW = rgb('#1f2224');
    for (const s of [-1, 1]) { box('stahl', x1, z + s * (LB + 0.06), 0.32, 0.14, LH[0], LH[1] + 0.1, STAHL); box('stahl', x1 + 0.36, z + s * (LB + 0.22), 0.5, 0.32, 0.9, LH[1] + 0.3, SW); T.block('stahl', x1 + 0.24, z + s * 1.0, 1, 0, 0.24, 0.3, Y + 0.55, Y + 1.05, FARBE.gummi, { bottom: true }); box('stahl', x1 + 0.62, z + s * (LB + 0.22), 0.02, 0.1, 1.2, LH[1], FARBE.gelb, NAH); }
    box('stahl', x1 + 0.36, z, 0.5, 2 * LB + 0.76, LH[1] + 0.02, LH[1] + 0.42, SW); T.block('stahl', x1 + 0.128, z - LB - 0.75, 0, 1, 0.5, 0.02, Y + 2.5, Y + 3.1, W); T.number(i + 1, [x1 + 0.145, Y + 2.8, z - LB - 0.75], [0, 0, -1], [0, 1, 0], 0.46, [0.12, 0.13, 0.14]);
    if (!auf) { T.block('blech', x1, z, 0, 1, 2 * LB, 0.08, Y + LH[0], Y + LH[1], rgb('#d3d8d8'), { turn: true, bottom: true }); box('stahl', x1 + 0.06, z, 0.05, 0.3, 1.5, 1.56, FARBE.eisen, NAH); hit(x1 - 0.06, x1 + 0.06, z - LB, z + LB, LH[0], LH[1], { cam: true }); }
    else innen(() => { box('glatt', x1 - 0.35, z, 0.5, 2 * LB + 0.3, LH[1] - 0.02, LH[1] + 0.5, STAHL, NAH); T.block('stahl', x1 + 0.28, z, 1, 0, 1.3, 2.1, Y + RP.h - 0.02, Y + RP.h + 0.03, FARBE.zink, { bottom: true }); });
    hit(x1 + 0.1, x1 + 0.6, z - LB - 0.4, z - LB + 0.02, -1, LH[1] + 0.3); hit(x1 + 0.1, x1 + 0.6, z + LB - 0.02, z + LB + 0.4, -1, LH[1] + 0.3); if (!auf) hit(x1 + 0.1, x1 + 0.36, z - 1.15, z + 1.15, -1, 1.05);
    innen(() => T.number(i + 1, [x1 - 0.2, Y + LH[1] + 0.35, z + LB + 0.5], [0, 0, 1], [0, 1, 0], 0.5, [0.2, 0.25, 0.28]));
    B.cyl(x1 + 0.3, z + LB + 0.75, 0.09, 0.09, Y + 3.2, Y + 3.36, 8, auf ? [1, 0.15, 0.1] : [0.2, 1, 0.35], 'hG'); box('stahl', x1 + 0.2, z + LB + 0.75, 0.2, 0.22, 3.1, 3.2, SW, NAH);
  });
  live.pools.push([568, 373, 15, Y], [553, 372, 18, Y]);
  auflieger(x1 + 0.66, LADE[1]);
  buero(); wagenKit(kit, T, Y + RP.h).stapler(560.7, 381.0, [0, -1]);
  // Feuerlöscher, Uhr, Besen, Tonnen
  for (const [x, z] of [[549.2, z0 + 0.3], [556.9, z1 - 0.3]]) innen(() => { B.at(x, z); T.drum('glatt', x, z, [[0.09, Y + 0.75], [0.09, Y + 1.25], [0.04, Y + 1.32], [0, Y + 1.36]], 10, FARBE.rot, NAH); });
  innen(() => { const y = Y + 5.85; B.at(553, z0); T.pipe('glatt', [553, y + 0.5, z0 + 0.8], [553, y + 0.5, z0 + 0.84], 0.36, 20, W, { ends: true, key: 'hDH' }); T.balken('glatt', [553, y + 0.5, z0 + 0.85], [553.14, y + 0.66, z0 + 0.85], 0.02, 0.03, FARBE.schwarz, NAH); T.balken('glatt', [553, y + 0.5, z0 + 0.85], [552.92, y + 0.75, z0 + 0.85], 0.02, 0.02, FARBE.schwarz, NAH); });
  for (const [z, c] of [[379.4, rgb('#3c6b4c')], [381, rgb('#4a5257')]]) { const x = 540.9; const y = -0.05; B.at(x, z); T.block('stahl', x, z, 1, 0, 1.05, 1.3, Y + y + 0.15, Y + y + 1.25, c, { bottom: true }); box('stahl', x, z, 1.15, 1.36, y + 1.25, y + 1.34, tone(c, 0.75)); for (const s of [-1, 1]) for (const t of [-1, 1]) T.pipe('stahl', [x + s * 0.4, Y + y + 0.09, z + t * 0.5 - 0.03], [x + s * 0.4, Y + y + 0.09, z + t * 0.5 + 0.03], 0.09, 8, FARBE.schwarz, { ends: true, key: 'hDH' }); hit(x - 0.55, x + 0.55, z - 0.67, z + 0.67, -1, 1.3); }
  // Kameraabstand: in der Halle näher, zwischen den Regalen und im Auflieger eng
  (live.zones ||= []).push({ cx: 545.0, cz: zm, ux: 0, uz: 1, hl: 16.6, hw: 1.3, minY: Y - 0.5, maxY: Y + 2.4, dist: 2.2 }, { cx: xm, cz: zm, ux: 0, uz: 1, hl: 19.7, hw: 9.8, minY: Y - 0.5, maxY: Y + 4, dist: 4.4 }, { cx: 568.2, cz: LADE[1], ux: 1, uz: 0, hl: 6.2, hw: 1.2, minY: Y + 0.7, maxY: Y + 2.6, dist: 2.1 });

  /** Handhubwagen */
  function hubwagen(x, z, y) { B.at(x, z); const c = FARBE.rot; for (const s of [-1, 1]) box('glatt', x + s * 0.19, z, 0.15, 1.15, y + 0.07, y + 0.13, c, NAH); box('glatt', x, z + 0.66, 0.5, 0.2, y + 0.1, y + 0.5, c, NAH); rohr([x, y + 0.45, z + 0.7], [x, y + 1.2, z + 0.95], 0.022, FARBE.schwarz, NAH); rohr([x - 0.17, y + 1.2, z + 0.95], [x + 0.17, y + 1.2, z + 0.95], 0.02, FARBE.schwarz, NAH); T.pipe('glatt', [x - 0.09, Y + y + 0.09, z + 0.72], [x + 0.09, Y + y + 0.09, z + 0.72], 0.09, 10, FARBE.schwarz, { ends: true, key: 'hDH' }); }

  /** Auflieger mit offenen Hecktüren am Tor; a = Heck, nach Osten */
  function auflieger(a, z) {
    const l = 11; const b = a + l; const y = RP.h; const h = 2.62; const C = rgb('#27596b'); const GR = rgb('#50585c'); const m = (a + b) / 2; B.at(m, z);
    box('stahl', m, z, l, 2.5, y - 0.16, y, GR);
    for (const s of [-1, 1]) { box('blech', m, z + s * 1.24, l, 0.06, y, y + h, C); box('stahl', m, z + s * 1.26, l, 0.08, y - 0.02, y + 0.12, FARBE.zink); box('stahl', m, z + s * 1.26, l, 0.08, y + h - 0.1, y + h + 0.02, FARBE.zink); T.decal('l1', [m + 0.6, Y + y + 1.45, z + s * 1.285], [s, 0, 0], [0, 1, 0], 6.4, 1.28, [0.96, 0.94, 0.88]); hit(a, b, z + s * 1.24 - 0.05, z + s * 1.24 + 0.05, y, y + h, { cam: true });
      box('stahl', a - 0.02, z + s * 1.32, 1.2, 0.05, y, y + h, C); box('stahl', m, z + s * 0.5, l - 0.4, 0.14, y - 0.4, y - 0.16, GR); box('stahl', b - 1.9, z + s * 0.8, 0.14, 0.14, 0.05, y - 0.16, GR); box('stahl', b - 1.9, z + s * 0.8, 0.34, 0.3, 0, 0.05, GR, NAH); box('stahl', m + 1.2, z + s * 1.15, 3.6, 0.05, 0.45, 0.95, FARBE.zink); }
    box('blech', b - 0.03, z, 0.06, 2.5, y, y + h, C); box('stahl', m, z, l, 2.54, y + h, y + h + 0.06, tone(C, 0.8)); box('stahl', b - 0.02, z, 0.1, 2.54, y + h - 0.1, y + h + 0.07, FARBE.zink); hit(b - 0.06, b, z - 1.25, z + 1.25, y, y + h, { cam: true }); hit(a, b, z - 1.25, z + 1.25, y + h - 0.02, y + h + 0.08, { cam: true }); hit(a, b, z - 1.25, z + 1.25, -1, y);
    innen(() => { for (const s of [-1, 1]) box('glatt', m, z + s * 1.2, l - 0.1, 0.02, y, y + h, rgb('#d8d6cf'), NAH); box('glatt', b - 0.08, z, 0.02, 2.4, y, y + h, rgb('#d8d6cf'), NAH); box('glatt', m, z, l - 0.1, 2.4, y + h - 0.03, y + h - 0.01, rgb('#e4e2dc'), NAH); T.flat('holz', [[a, z - 1.2], [b - 0.08, z - 1.2], [b - 0.08, z + 1.2], [a, z + 1.2]], Y + y + 0.012, [1, 0.84, 0.62], NAH); for (const x of [a + 2.4, a + 6]) B.box(x, z, 1, 0, 1.1, 0.12, Y + y + h - 0.07, Y + y + h - 0.035, [1, 0.97, 0.9], 'hG', true);
      for (const [x, v, art, q] of [[b - 0.8, -0.58, 'kartons', 1.6], [b - 0.8, 0.58, 'kartons', 1.6], [b - 2.1, -0.58, 'folie', 1.4], [b - 2.1, 0.58, 'kartons', 1.3], [b - 3.4, -0.58, 'folie', 1.4]]) g.palette(x, Y + y + 0.012, z + v, art, q); });
    const F = wagenKit(kit, T, Y).lokal(m, z, [-1, 0]); for (const s of [-1, 1]) for (const u of [l / 2 - 1.6, l / 2 - 2.8, l / 2 - 4.0]) F.rad(u, s * 0.98, 0.5, 0.44, FARBE.zink);
  }

  /** Büro in der Ecke: Glas zur Halle, Schreibtisch, Regal */
  function buero() {
    const a = 557.6; const b = x1 - 0.14; const c = z0 + 0.14; const d = 358.2; const h = 2.7; const C = rgb('#d9d4c4'); const y = F0;
    innen(() => {
      B.at(560, 355); const stueck = (p, q, r, s, y0, y1, col = C) => { box('glatt', (p + q) / 2, (r + s) / 2, Math.max(0.1, q - p), Math.max(0.1, s - r), y0, y1, col); hit(p - 0.05, q + 0.05, r - 0.05, s + 0.05, y0 > 0.5 ? y0 : -1, y1, { cam: true }); };
      const glas = (p, q) => { for (const [u, v] of [[p, q], [q, p]]) B.quad('hX', [u[0], Y + 1.0, u[1]], [v[0], Y + 1.0, v[1]], [v[0], Y + 2.1, v[1]], [u[0], Y + 2.1, u[1]], rgb('#b5c9ce')); hit(Math.min(p[0], q[0]) - 0.04, Math.max(p[0], q[0]) + 0.04, Math.min(p[1], q[1]) - 0.04, Math.max(p[1], q[1]) + 0.04, 1, 2.1); };
      stueck(a, a, c, d, y, 1.0); stueck(a, a, c, d, 2.1, h); glas([a, c + 0.1], [a, d - 0.1]); for (const z of [c + 0.1, (c + d) / 2, d]) box('glatt', a, z, 0.11, 0.11, 1.0, 2.1, C);
      stueck(a, 558.3, d, d, y, h); stueck(559.3, 559.6, d, d, y, h); stueck(558.3, 559.3, d, d, 2.1, h); stueck(559.6, b, d, d, y, 1.0); stueck(559.6, b, d, d, 2.1, h); glas([559.7, d], [b, d]);
      box('glatt', 559.32, d + 0.46, 0.05, 0.92, y + 0.02, 2.08, rgb('#3f6a7a')); hit(559.28, 559.36, d, d + 0.92, -1, 2.08); // offene Tür
      box('glatt', (a + b) / 2, (c + d) / 2, b - a + 0.3, d - c + 0.2, h, h + 0.12, C); hit(a - 0.1, b, c, d + 0.1, h, h + 0.12, { cam: true }); T.flat('holz', [[a, c], [b, c], [b, d], [a, d]], Y + y + 0.014, rgb('#a98a62'), { key: 'hB' });
      B.box(559.8, 355.2, 1, 0, 1.3, 0.3, Y + h - 0.06, Y + h - 0.02, [1, 0.96, 0.88], 'hG', true);
      // Schreibtisch am Fenster, Stuhl, Bildschirm, Lampe, Kaffeemaschine, Ordner, Pinnwand
      const H2 = rgb('#b08a5a'); box('glatt', 558.35, 355, 0.8, 1.9, 0.74, 0.79, H2, NAH); for (const z of [354.15, 355.85]) box('glatt', 558.35, z, 0.7, 0.06, y, 0.74, tone(H2, 0.8), NAH); hit(557.9, 558.8, 354, 356, -1, 0.79);
      box('glatt', 558.1, 355, 0.05, 0.62, 0.98, 1.38, FARBE.schwarz, NAH); box('glatt', 558.1, 355, 0.05, 0.08, 0.79, 0.98, FARBE.schwarz, NAH); B.box(558.13, 355, 0, 1, 0.56, 0.008, Y + 1.01, Y + 1.35, [0.25, 0.5, 0.6], 'hG', true); box('glatt', 558.5, 355, 0.16, 0.44, 0.79, 0.815, FARBE.schwarz, NAH); for (let i = 0; i < 4; i++) box('glatt', 558.4 + rnd(-0.1, 0.1), 354.3 + rnd(-0.05, 0.05), 0.22, 0.3, 0.79 + i * 0.012, 0.8 + i * 0.012, W, NAH); T.drum('glatt', 558.4, 355.6, [[0.04, Y + 0.79], [0.045, Y + 0.89], [0.03, Y + 0.885]], 8, FARBE.rot, NAH);
      T.drum('glatt', 559.3, 355, [[0.24, Y + y], [0.03, Y + 0.1], [0.03, Y + 0.45]], 8, FARBE.schwarz, NAH); box('glatt', 559.3, 355, 0.46, 0.46, 0.45, 0.54, rgb('#34424a'), NAH); box('glatt', 559.52, 355, 0.07, 0.44, 0.6, 1.1, rgb('#34424a'), NAH); hit(559.05, 559.6, 354.75, 355.25, -1, 0.54);
      box('glatt', b - 0.2, 354.4, 0.36, 3.2, y, 2.0, tone(H2, 0.9), NAH); hit(b - 0.4, b, 352.8, 356, -1, 2.0); for (let k = 0; k < 4; k++) for (let i = 0; i < 16; i++) box('glatt', b - 0.36, 353 + i * 0.19, 0.1, 0.075, 0.12 + k * 0.48, 0.12 + k * 0.48 + 0.31, pick([FARBE.rot, FARBE.blau, FARBE.schwarz, rgb('#3c6b4c'), FARBE.gelb]), NAH);
      box('glatt', 559.4, c + 0.05, 1.5, 0.03, 1.2, 2.1, rgb('#b99a6a'), NAH); for (let i = 0; i < 8; i++) box('glatt', 558.85 + (i % 4) * 0.36, c + 0.07, 0.24, 0.01, 1.3 + (i >> 2) * 0.4, 1.58 + (i >> 2) * 0.4, pick([W, W, rgb('#f0df9a'), rgb('#bcd6e2')]), NAH);
      box('glatt', 561, 357.7, 0.9, 0.5, y, 0.86, C, NAH); hit(560.5, 561.5, 357.4, 358, -1, 0.86); box('glatt', 561.1, 357.75, 0.24, 0.26, 0.86, 1.2, FARBE.schwarz, NAH); T.drum('glatt', 561.1, 357.6, [[0.07, Y + 0.88], [0.08, Y + 1.0], [0.05, Y + 1.03]], 10, [0.12, 0.07, 0.05], NAH);
      for (const [x, z, w, d2, q] of [[558.6, 353.6, 0.9, 0.7, 0.5], [559.8, 353.8, 0.7, 0.9, 0.7], [560.6, 356.4, 1.0, 0.8, 0.4]]) box('glatt', x, z, w, d2, h + 0.12, h + 0.12 + q, rgb('#b98f5c'), NAH);
    });
  }
  void V;
}
