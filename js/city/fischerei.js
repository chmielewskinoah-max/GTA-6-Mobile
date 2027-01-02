import { SEA } from './plan.js';
import { rgb } from './builder.js';
import { FARBE } from './hafenteile.js';
import { addLadder } from '../leitern.js';
import { polyCollider } from '../polybox.js';
import { BOOTE, festes } from '../fahrzeuge/bootsform.js';

// Fischereihafen auf dem Nordpier: Tor, offene Fischhalle, Markt mit Kiosk und Sitzplätzen, Wärterhaus,
// Netze, Hummerkörbe und Bojen an der Kante, dazu der Bootssteg im Hafenbecken.
// Hallen und Stände stehen achsparallel; +z zeigt zum Becken, −z zum offenen Meer.

const GR = rgb('#5f6a6e');

/** Kaikante des Nordpiers */
const nord = (x) => 300 + ((x - 604) / 84) * 4;
const sued = (x) => 328 + ((x - 604) / 84) * 2;
// Liegeplätze am Fischerpier: s = +1 Becken, −1 offenes Meer; Leiter an der Mauer genau neben der offenen Pforte in der Bordwand
const platz = (kind, x, s, rot, e) => { const K = BOOTE[kind]; const vorn = Math.cos(rot) > 0 ? 1 : -1; const g = K.pforten[0]; const wand = 0.62 + K.f.breiteBei((g[0] + g[1]) / 2, 9); return { kind, x, s, rot, z: s > 0 ? sued(x) + wand : nord(x) - wand, leiter: x + (vorn * (g[0] + g[1])) / 2, ...e }; };
export const LIEGEPLATZ = [
  platz('kutter', 616.8, 1, -0.024, { name: 'MÖWE', licht: true }),
  platz('krabbe', 635.4, 1, Math.PI - 0.024, { name: 'KLABAUTER', licht: true }),
  platz('kutter', 656.2, 1, -0.024, { name: 'SEESTERN', farbe: ['#2c5a44', '#d8a62a'] }),
  platz('krabbe', 677.6, 1, -0.024, { name: 'NORDWIND', farbe: ['#24608a', '#f3f1ea'], licht: true }),
  platz('krabbe', 621.5, -1, Math.PI - 0.048, { name: 'TÜMMLER', farbe: ['#22343e', '#d9a51e'] }),
  platz('kutter', 655.5, -1, -0.048, { name: 'FLUNDER', farbe: ['#8f2f28', '#2f5f6f'], licht: true }),
];
/** Bootssteg: Treppe an der Kaimauer x = 604 */
export const STEG = { z0: 340.2, z1: 341.6, treppe: 349.8, y: SEA + 0.55, x1: 633, b: 2.6 };

export function buildFishery(kit, T, S, Y) {
  const { B, colliders, tone, rnd, pick, live, place } = kit;
  const W = FARBE.weiss; const STAHL = rgb('#c3cacc'); const BLAU = rgb('#2c6079'); const HOLZ = FARBE.holz; const NAH = { key: 'hDH' };
  const KIST = ['#2f6aa0', '#2f6aa0', '#c8562a', '#e4dfd2', '#3f8a6a'].map(rgb);
  const hit = (x0, x1, z0, z1, y0, y1, e = {}) => colliders.push({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1), minY: Y + y0, maxY: Y + y1, cam: false, ...e });
  const box = (name, x, z, w, d, y0, y1, c, e = {}) => T.block(name, x, z, 1, 0, w, d, Y + y0, Y + y1, c, { bottom: y0 > 0.05, ...e });
  const pipe = (a, b, r, n, c, e = {}) => T.pipe('stahl', [a[0], Y + a[1], a[2]], [b[0], Y + b[1], b[2]], r, n, c, e);
  const kugel = (x, y, z, r, c, n = 8, e = {}) => T.drum('glatt', x, z, [[0.02, Y + y - r], [r * 0.72, Y + y - r * 0.7], [r, Y + y], [r * 0.72, Y + y + r * 0.7], [0, Y + y + r]], n, c, { key: 'hDH', ...e });
  /** Fischkiste; voll = Fisch auf Eis */
  const kiste = (x, z, y, voll = true, ux = 1, uz = 0, c = pick(KIST)) => {
    T.block('glatt', x, z, ux, uz, 0.8, 0.5, Y + y, Y + y + 0.24, c, { top: voll ? 'fisch' : 'glatt', topColor: voll ? [1, 1, 1] : tone(c, 0.5) });
    for (const s of [-1, 1]) { T.block('glatt', x - uz * s * 0.235, z + ux * s * 0.235, ux, uz, 0.8, 0.03, Y + y + 0.2, Y + y + 0.27, c, NAH); T.block('glatt', x + ux * s * 0.385, z + uz * s * 0.385, ux, uz, 0.03, 0.5, Y + y + 0.2, Y + y + 0.27, c, NAH); }
  };
  const lampe = (x, y, z, r = 0.09) => B.cyl(x, z, r, r * 0.6, Y + y - r, Y + y + r, 6, rgb('#ffe2a6'), 'hG');

  live.pools ||= [];
  // Kaimauer als Wand für alle, die unten auf Booten, Steg und Treppe stehen
  for (const P of [[[604, 326.8], [688, 328.8], [688, 330], [604, 328]], [[604, 300], [688, 304], [688, 305.2], [604, 301.2]], [[602.8, 328], [604, 328], [604, 378], [602.8, 378]], [[602.8, 378], [668, 378], [668, 379.2], [602.8, 379.2]]]) colliders.push(polyCollider(P, SEA - 8, Y - 0.35, { cam: false }));
  tor(); halle(); markt(); waerterhaus(); kante(); steg(); boote();
  place('fischmarkt', 'Fischmarkt', 652, 311, '🐟');

  // ---------------------------------------------------------------- Tor am Anfang des Piers
  function tor() {
    const x = 607.4; B.at(x, 320);
    for (const z of [314.6, 324.6]) {
      T.drum('holz', x, z, [[0.2, Y], [0.17, Y + 5.3]], 10, tone(HOLZ, 0.62)); T.drum('stahl', x, z, [[0.24, Y], [0.24, Y + 0.7]], 10, W); T.drum('stahl', x, z, [[0.23, Y + 5.2], [0.23, Y + 5.34], [0, Y + 5.42]], 10, W);
      hit(x - 0.2, x + 0.2, z - 0.2, z + 0.2, -1, 5.3); const s = z < 320 ? 1 : -1; T.balken('holz', [x, Y + 3.7, z], [x, Y + 4.55, z + s * 0.95], 0.12, 0.14, tone(HOLZ, 0.62));
      T.ring('stahl', [x - 0.24, Y + 2.1, z], [1, 0, 0], 0.27, 0.065, 16, 8, (i) => (i % 4 === 0 ? FARBE.weiss : FARBE.orange), NAH);
    }
    T.balken('holz', [x, Y + 4.7, 314.1], [x, Y + 4.7, 325.1], 0.2, 0.26, tone(HOLZ, 0.62));
    box('stahl', x, 319.6, 0.08, 4.5, 4.86, 6.2, W); for (const s of [-1, 1]) T.decal('fischer', [x + s * 0.05, Y + 5.53, 319.6], [0, 0, -s], [0, 1, 0], 4.3, 1.25);
    for (const z of [317.6, 321.6]) { pipe([x, 6.2, z], [x, 6.5, z], 0.02, 4, FARBE.eisen, NAH); pipe([x, 6.5, z], [x - 0.5, 6.42, z], 0.02, 4, FARBE.eisen, NAH); lampe(x - 0.5, 6.32, z, 0.1); }
    live.pools.push([x - 1, 319.6, 13, Y]);
  }

  // ---------------------------------------------------------------- Fischhalle
  function halle() {
    const x0 = 612; const x1 = 638; const z0 = 304.6; const z1 = 314.6; const H = 4.3; const zm = (z0 + z1) / 2; const R = 2.1; const WAND = rgb('#86aebf'); const IN = rgb('#eef0ec');
    B.at(625, 309);
    const innen = (f) => { T.innen(true); f(); T.innen(false); };
    /** Wandstück: außen Blech auf Betonsockel, innen glatt; n = Richtung nach außen */
    const wand = (a0, a1, b0, b1, y0, y1, n) => {
      const x = (a0 + a1) / 2; const z = (b0 + b1) / 2; const w = Math.max(0.2, a1 - a0); const d = Math.max(0.2, b1 - b0);
      const m = Math.min(y1, 0.9); if (y0 < 0.9) box('beton', x, z, w + 0.04, d + 0.04, y0, m, tone(FARBE.beton, 0.86)); if (y1 > 0.9) box('blech', x, z, w, d, Math.max(0.9, y0), y1, WAND);
      innen(() => { box('glatt', x - n[0] * 0.13, z - n[1] * 0.13, n[0] ? 0.02 : w - 0.2, n[1] ? 0.02 : d, y0, y1, IN); if (y0 < 0.5 && y1 > 1.2) box('glatt', x - n[0] * 0.142, z - n[1] * 0.142, n[0] ? 0.012 : w - 0.2, n[1] ? 0.012 : d, 0.02, 1.2, rgb('#6f98a8')); });
      hit(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y0 > 0.5 ? y0 : -1, y1, { cam: true });
    };
    const TORE = [617, 625, 633];
    let p = x0; for (const t of TORE) { wand(p, t - 1.8, z1, z1, 0, 3.2, [0, 1]); p = t + 1.8; } wand(p, x1, z1, z1, 0, 3.2, [0, 1]); wand(x0, x1, z1, z1, 3.2, H, [0, 1]);
    wand(x0, x0, z0, z1, 0, H, [-1, 0]); wand(x1, x1, z0, z1, 0, H, [1, 0]);
    // Nordwand mit Fensterband
    wand(x0, x1, z0, z0, 0, 2.3, [0, -1]); wand(x0, x1, z0, z0, 3.4, H, [0, -1]);
    const F = [615.2, 620.1, 625, 629.9, 634.8]; p = x0; for (const f of F) { wand(p, f - 1.1, z0, z0, 2.3, 3.4, [0, -1]); p = f + 1.1; } wand(p, x1, z0, z0, 2.3, 3.4, [0, -1]);
    const G = rgb('#b4cdd4'); for (const f of F) { for (const [a, b] of [[f - 1.1, f + 1.1], [f + 1.1, f - 1.1]]) B.quad('hX', [a, Y + 2.3, z0], [b, Y + 2.3, z0], [b, Y + 3.4, z0], [a, Y + 3.4, z0], G); for (const o of [-1.07, -0.36, 0.36, 1.07]) box('stahl', f + o, z0, 0.06, 0.12, 2.3, 3.4, W, NAH); for (const y of [2.27, 3.37]) box('stahl', f, z0, 2.3, 0.26, y, y + 0.06, W, NAH); }
    // Ecken, Dach, Dachstuhl
    for (const x of [x0, x1]) for (const z of [z0, z1]) box('stahl', x, z, 0.3, 0.3, 0, H, W);
    B.gable([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], Y + H, R, rgb('#7b4a3c'), WAND, { over: 0.7, side: 0.5 }); B.at(625, 309);
    hit(x0, x1, z0, z1, H, H + 0.1, { cam: true, roof: (x, z) => Y + H + R * Math.max(0, 1 - Math.abs(z - zm) / (z1 - zm)) });
    innen(() => {
      const c = rgb('#dfe2dd'); for (let i = 0; i < 6; i++) { const a = x0 + (i * 26) / 6; const b = a + 26 / 6; T.face('glatt', [a, Y + H, z0], [b, Y + H, z0], [b, Y + H + R - 0.06, zm], [a, Y + H + R - 0.06, zm], c); T.face('glatt', [b, Y + H, z1], [a, Y + H, z1], [a, Y + H + R - 0.06, zm], [b, Y + H + R - 0.06, zm], c); }
      B.layer = T.lage('glatt'); B.tri('hH', [x0 + 0.12, Y + H, z1], [x0 + 0.12, Y + H, z0], [x0 + 0.12, Y + H + R, zm], IN, [0, 0, 1, 0, 0.5, 1]); B.tri('hH', [x1 - 0.12, Y + H, z0], [x1 - 0.12, Y + H, z1], [x1 - 0.12, Y + H + R, zm], IN, [0, 0, 1, 0, 0.5, 1]);
      const K = rgb('#b98f62'); for (const x of [616.3, 620.7, 625, 629.3, 633.7]) { const q = (y, z) => [x, Y + y, z]; T.balken('glatt', q(H - 0.05, z0), q(H - 0.05, z1), 0.14, 0.2, K); for (const z of [z0, z1]) { T.balken('glatt', q(H - 0.17, z), q(H + R - 0.2, zm), 0.14, 0.16, K); T.balken('glatt', q(H, (z + zm) / 2), q(H + R / 2 - 0.2, (z + zm) / 2), 0.1, 0.1, K, NAH); } T.balken('glatt', q(H, zm), q(H + R - 0.15, zm), 0.12, 0.12, K); }
      T.balken('glatt', [x0 + 0.15, Y + H + R - 0.24, zm], [x1 - 0.15, Y + H + R - 0.24, zm], 0.14, 0.2, K);
      // Boden mit Rinnen, Lampen
      T.flat('beton', [[x0 + 0.1, z0 + 0.1], [x1 - 0.1, z0 + 0.1], [x1 - 0.1, z1 + 0.1], [x0 + 0.1, z1 + 0.1]], Y + 0.03, rgb('#b9c4c4'), { key: 'hB' });
      for (const z of [307.2, 312.4]) T.flat('rost', [[x0 + 0.6, z - 0.15], [x1 - 0.6, z - 0.15], [x1 - 0.6, z + 0.15], [x0 + 0.6, z + 0.15]], Y + 0.045, STAHL, { key: 'hB' });
      for (const x of [614.2, 618.5, 622.8, 627.2, 631.5, 635.8]) for (const z of [307.4, 311.8]) { B.box(x, z, 1, 0, 1.6, 0.16, Y + H - 0.24, Y + H - 0.18, [0.95, 0.97, 0.94], 'hG', true); box('glatt', x, z, 1.7, 0.24, H - 0.18, H - 0.1, W, NAH); }
      // Versteigerung: zwei Reihen Kisten auf niedrigen Podesten, davor die Anzeigetafel
      for (const z of [309.0, 311.0]) { box('glatt', 625.4, z, 8.2, 0.9, 0.02, 0.18, STAHL); for (let i = 0; i < 9; i++) kiste(621.8 + i * 0.9, z, 0.18, true, 0, 1); for (const [i, n] of [[1, 1], [4, 2], [7, 1]]) for (let k = 1; k <= n; k++) kiste(621.8 + i * 0.9 + (z > 310 ? 0.9 : 0), z, 0.18 + k * 0.25, true, 0, 1); hit(621.3, 629.5, z - 0.45, z + 0.45, -1, 0.62); }
      box('glatt', 625, z0 + 0.2, 2.5, 0.12, 2.0, 3.45, FARBE.schwarz); T.decal('auktion', [625, Y + 2.72, z0 + 0.275], [1, 0, 0], [0, 1, 0], 2.36, 1.32);
      // Filetiertisch aus Edelstahl an der Nordwand, Spülbecken, Schläuche, Bretter
      box('glatt', 620.4, 305.35, 4.6, 0.9, 0.84, 0.9, STAHL); for (const x of [618.3, 620.4, 622.5]) for (const z of [305.0, 305.7]) box('glatt', x, z, 0.07, 0.07, 0.02, 0.84, STAHL, NAH); box('glatt', 620.4, 305.35, 4.4, 0.7, 0.25, 0.28, STAHL, NAH); box('glatt', 620.4, 304.88, 4.6, 0.04, 0.9, 1.3, STAHL); hit(618.1, 622.7, 304.7, 305.8, -1, 0.9);
      for (const x of [619.1, 620.6]) { box('glatt', x, 305.45, 0.62, 0.42, 0.9, 0.93, rgb('#f4f4ee'), NAH); T.drum('glatt', x - 0.05, 305.42, [[0.05, Y + 0.94], [0.12, Y + 0.96], [0, Y + 0.99]], 7, rgb('#8fa3ab'), NAH); T.balken('glatt', [x + 0.12, Y + 0.95, 305.56], [x + 0.36, Y + 0.95, 305.5], 0.03, 0.012, FARBE.zink, NAH); }
      box('glatt', 622.0, 305.35, 0.7, 0.5, 0.905, 0.912, tone(STAHL, 0.55), NAH); T.pipe('glatt', [622.0, Y + 0.9, 304.98], [622.0, Y + 1.25, 304.98], 0.018, 5, FARBE.zink, NAH); T.pipe('glatt', [622.0, Y + 1.25, 304.98], [622.0, Y + 1.2, 305.22], 0.018, 5, FARBE.zink, NAH); for (let i = 0; i < 3; i++) kiste(618.9 + i * 0.95, 305.35, 0.28, i !== 1);
      for (let i = 0; i < 4; i++) T.ring('glatt', [623.6, Y + 1.35, z0 + 0.16 + i * 0.03], [0, 0, 1], 0.22 - i * 0.012, 0.018, 14, 5, rgb('#c23a26'), NAH);
      // Kühlraum im Westen, Eismaschine mit Eisberg im Osten
      box('glatt', 613.75, 306.9, 3.3, 4.4, 0.02, 2.7, rgb('#f3f4f0')); hit(612, 615.4, 304.6, 309.1, -1, 2.7, { cam: true }); box('glatt', 615.43, 307.6, 0.08, 1.2, 0.06, 2.2, STAHL); box('glatt', 615.5, 307.15, 0.08, 0.05, 0.95, 1.4, FARBE.eisen, NAH); T.decal('kuehl', [615.42, Y + 2.42, 307.6], [0, 0, -1], [0, 1, 0], 1.3, 0.36); for (const z of [305.4, 306.2]) box('glatt', 615.45, z, 0.1, 0.5, 1.5, 2.0, tone(STAHL, 0.7), NAH);
      box('glatt', 636.7, 305.9, 1.7, 1.6, 0.02, 2.1, rgb('#dfe6e8')); box('glatt', 636.7, 306.75, 1.2, 0.5, 1.15, 1.7, STAHL); hit(635.8, 637.9, 304.7, 307.0, -1, 2.1); T.drum('glatt', 636.7, 307.5, [[0.95, Y + 0.02], [0.72, Y + 0.3], [0.4, Y + 0.62], [0.12, Y + 0.78], [0, Y + 0.8]], 11, rgb('#eef7fa')); hit(636, 637.4, 306.9, 308.2, -1, 0.5); T.balken('glatt', [636.1, Y + 0.1, 308.1], [636.45, Y + 1.35, 307.5], 0.04, 0.04, HOLZ, NAH); T.block('glatt', 636.05, 308.2, 0.9, 0.4, 0.3, 0.34, Y + 0.06, Y + 0.1, STAHL, NAH);
      // Waage, Stapel leerer Kisten, Handhubwagen
      box('glatt', 632.6, 305.5, 0.9, 0.9, 0.02, 0.14, STAHL); T.pipe('glatt', [632.6, Y + 0.1, 305.0], [632.6, Y + 1.35, 305.0], 0.035, 6, STAHL, NAH); box('glatt', 632.6, 305.0, 0.4, 0.1, 1.35, 1.6, FARBE.schwarz, NAH); kiste(632.6, 305.55, 0.14); hit(632.1, 633.1, 304.9, 306, -1, 0.4);
      for (const [x, z, n] of [[613.0, 310.4, 6], [613.9, 310.4, 5], [613.0, 311.1, 4], [636.9, 312.6, 5], [636.9, 313.2, 6], [636.0, 313.2, 3]]) { const c = pick(KIST); for (let k = 0; k < n; k++) kiste(x, z, 0.02 + k * 0.25, false, 1, 0, c); hit(x - 0.4, x + 0.4, z - 0.27, z + 0.27, -1, n * 0.25); }
    });
    // Schiebetore an der Laufschiene: zwei offen, eines zu
    box('stahl', 625, z1 + 0.2, 25.6, 0.09, 3.38, 3.52, FARBE.eisen);
    for (const [x, zu] of [[620.95, 0], [628.95, 0], [633, 1]]) {
      const z = z1 + 0.2; T.block('holz', x, z, 1, 0, 3.75, 0.07, Y + 0.06, Y + 3.34, rgb('#a4d2e4'), { turn: true, bottom: true });
      for (const y of [0.3, 1.65, 2.95]) box('stahl', x, z + 0.055, 3.7, 0.05, y, y + 0.16, W); for (const [a, b] of [[0.46, 1.65], [1.81, 2.95]]) T.balken('stahl', [x - 1.75, Y + a, z + 0.055], [x + 1.75, Y + b, z + 0.055], 0.04, 0.14, W);
      for (const s of [-1, 1]) { box('stahl', x + s * 1.3, z, 0.12, 0.12, 3.3, 3.5, FARBE.eisen, NAH); } box('stahl', x - 1.6, z + 0.1, 0.06, 0.06, 1.05, 1.5, FARBE.eisen, NAH);
      hit(x - 1.88, x + 1.88, z - 0.06, z + 0.08, -1, 3.3, { cam: !!zu });
    }
    // Schriften, Außenlampen, Regenrinne, Bank zum Meer
    T.decal('halle', [625, Y + 3.83, z1 + 0.115], [1, 0, 0], [0, 1, 0], 3.0, 0.5, [0.97, 0.96, 0.92]); T.decal('halle', [x0 - 0.115, Y + 3.5, zm], [0, 0, 1], [0, 1, 0], 6.2, 1.1, [0.97, 0.96, 0.92]); T.decal('wal', [x0 - 0.115, Y + 5.05, zm], [0, 0, 1], [0, 1, 0], 1.5, 0.9, [0.97, 0.96, 0.92]);
    for (const x of [613.4, 621, 629, 636.8]) { pipe([x, 4.02, z1 + 0.1], [x, 4.1, z1 + 0.62], 0.022, 5, FARBE.eisen, NAH); T.drum('stahl', x, z1 + 0.62, [[0.2, Y + 3.92], [0.06, Y + 4.08], [0, Y + 4.1]], 10, BLAU, NAH); lampe(x, 3.92, z1 + 0.62, 0.09); }
    for (const z of [z0 - 0.62, z1 + 0.62]) pipe([x0 - 0.4, H - 0.32, z], [x1 + 0.4, H - 0.32, z], 0.07, 6, FARBE.zink); for (const x of [x0 - 0.06, x1 + 0.06]) pipe([x, H - 0.35, z0 - 0.5], [x, 0.1, z0 - 0.22], 0.05, 6, FARBE.zink, NAH);
    live.pools.push([617, 317.5, 13, Y], [627, 317.5, 15, Y]);
    (live.zones ||= []).push({ cx: 625, cz: zm, ux: 1, uz: 0, hl: 12.8, hw: 4.8, minY: Y - 0.5, maxY: Y + 2.6, dist: 3.3 });
    for (const x of [616, 623, 630]) bank(x, z0 - 1.5, -1);
  }
  /** Bank aus Bohlen; s = Blickrichtung ±z */
  function bank(x, z, s, l = 1.8) {
    B.at(x, z); for (const o of [-0.16, 0, 0.16]) box('holz', x, z + o, l, 0.13, 0.42, 0.47, tone(HOLZ, 0.95)); for (const y of [0.62, 0.8]) box('holz', x, z - s * 0.25, l, 0.04, y, y + 0.13, tone(HOLZ, 0.95), { bottom: true });
    for (const u of [-1, 1]) { box('stahl', x + u * l * 0.38, z, 0.07, 0.44, 0, 0.42, FARBE.eisen, NAH); box('stahl', x + u * l * 0.38, z - s * 0.24, 0.06, 0.04, 0.4, 0.94, FARBE.eisen, NAH); } hit(x - l / 2, x + l / 2, z - 0.28, z + 0.28, -1, 0.47);
  }

  // ---------------------------------------------------------------- Markt
  function markt() {
    const ROT = rgb('#c4412f'); const GRUEN = rgb('#3f8a5c'); const GELB = rgb('#dba02a');
    stand(645.2, 306.9, 1, ROT, 'fisch'); stand(650.2, 306.9, 1, BLAU, 'krabben'); stand(655.2, 306.9, 1, GELB, 'rauch');
    stand(646.6, 314.4, -1, GRUEN, 'obst'); stand(651.6, 314.4, -1, ROT, 'blumen');
    kajuete(661.6, 306.7);
    // Schild am Eingang zum Markt
    { const x = 641.6; const z = 315.6; B.at(x, z); for (const o of [-1.45, 1.45]) { box('stahl', x, z + o, 0.09, 0.09, 0, 2.9, W); hit(x - 0.06, x + 0.06, z + o - 0.06, z + o + 0.06, -1, 2.9); } box('stahl', x, z, 0.06, 3.0, 2.12, 2.86, W); for (const s of [-1, 1]) T.decal('markt', [x + s * 0.04, Y + 2.49, z], [0, 0, -s], [0, 1, 0], 2.9, 0.66); }
    // Sitzplätze: Biertische mit Schirmen, Stehtische
    for (const [x, z, c] of [[657.6, 314.4, ROT], [661.4, 314.4, W], [665.2, 314.4, BLAU]]) { tisch(x, z); schirm(x, z, c); }
    for (const [x, z] of [[658.2, 311.0], [662.2, 311.2], [665.8, 310.8]]) { B.at(x, z); T.drum('stahl', x, z, [[0.24, Y], [0.24, Y + 0.03], [0.04, Y + 0.05], [0.035, Y + 1.04]], 10, FARBE.eisen); T.drum('glatt', x, z, [[0.36, Y + 1.04], [0.38, Y + 1.06], [0.38, Y + 1.09], [0, Y + 1.09]], 14, W); hit(x - 0.24, x + 0.24, z - 0.24, z + 0.24, -1, 1.09); teller(x + 0.1, 1.09, z); }
    // Lichterketten an Masten
    const M = [[643.0, 309.6], [643.0, 316.6], [654.4, 316.6], [667.6, 316.2], [667.6, 308.9], [653, 304.7], [658.6, 304.6]];
    for (const [x, z] of M) { B.at(x, z); T.drum('stahl', x, z, [[0.09, Y], [0.055, Y + 0.6], [0.045, Y + 4.4], [0, Y + 4.46]], 8, FARBE.eisen); hit(x - 0.09, x + 0.09, z - 0.09, z + 0.09, -1, 4.4); }
    for (const [i, j] of [[0, 5], [1, 0], [1, 2], [2, 5], [2, 3], [3, 4], [4, 6], [2, 6], [0, 2]]) {
      const a = M[i]; const b = M[j]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.round(l / 1.1); const q = (k) => { const t = k / n; return [a[0] + (b[0] - a[0]) * t, 4.35 - Math.sin(t * Math.PI) * l * 0.05, a[1] + (b[1] - a[1]) * t]; }; B.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      for (let k = 0; k < n; k++) { const p = q(k); pipe(p, q(k + 1), 0.009, 3, FARBE.schwarz, NAH); if (k) lampe(p[0], p[1] - 0.09, p[2], 0.055); }
    }
    live.pools.push([649, 311, 17, Y], [661.5, 311.5, 16, Y]);
    // Fässer mit Blumen und Mülleimer
    for (const [x, z] of [[642.6, 312.9], [656.6, 316.6], [667.2, 312.8]]) fass(x, z, true);
    for (const [x, z] of [[663.9, 309.2], [643.9, 310.9]]) { B.at(x, z); T.drum('stahl', x, z, [[0.24, Y], [0.27, Y + 0.85], [0.29, Y + 0.87], [0.2, Y + 0.92]], 12, GRUEN); T.drum('stahl', x, z, [[0.2, Y + 0.86], [0, Y + 0.86]], 12, FARBE.schwarz, NAH); hit(x - 0.24, x + 0.24, z - 0.24, z + 0.24, -1, 0.9); }
  }
  function fass(x, z, blumen = false) {
    B.at(x, z); T.drum('holz', x, z, [[0.27, Y], [0.34, Y + 0.3], [0.34, Y + 0.45], [0.27, Y + 0.76], [0, Y + 0.76]], 12, tone(HOLZ, 0.8)); for (const [y, r] of [[0.14, 0.315], [0.58, 0.32]]) T.drum('stahl', x, z, [[r, Y + y], [r, Y + y + 0.05]], 12, FARBE.eisen, NAH); hit(x - 0.3, x + 0.3, z - 0.3, z + 0.3, -1, 0.76);
    if (blumen) { T.drum('glatt', x, z, [[0.28, Y + 0.76], [0.36, Y + 0.92], [0.2, Y + 1.12], [0, Y + 1.16]], 9, rgb('#4f7a3f')); for (let i = 0; i < 11; i++) { const a = i * 2.4; const r = 0.08 + (i / 11) * 0.26; kugel(x + Math.cos(a) * r, 1.18 - r * 0.55, z + Math.sin(a) * r, 0.055, rgb(pick(['#e8524a', '#f4d35e', '#f3f1ea', '#d06aa0'])), 5); } }
  }
  function teller(x, y, z) { T.drum('glatt', x, z, [[0.06, Y + y], [0.12, Y + y + 0.02], [0, Y + y + 0.012]], 10, W, NAH); T.block('glatt', x, z, 0.8, 0.6, 0.17, 0.08, Y + y + 0.015, Y + y + 0.07, rgb('#c98a3f'), NAH); T.drum('glatt', x - 0.2, z + 0.06, [[0.035, Y + y], [0.04, Y + y + 0.14], [0, Y + y + 0.13]], 8, rgb('#e0a92e'), NAH); }
  function tisch(x, z) {
    B.at(x, z); for (const o of [-0.23, 0, 0.23]) box('holz', x, z + o, 2.0, 0.21, 0.72, 0.76, rgb('#d9a55f')); for (const s of [-1, 1]) { box('holz', x, z + s * 0.72, 2.0, 0.26, 0.42, 0.46, rgb('#d9a55f')); for (const u of [-1, 1]) { box('stahl', x + u * 0.8, z + s * 0.72, 0.05, 0.2, 0, 0.42, GR, NAH); pipe([x + u * 0.8, 0, z + s * 0.26], [x + u * 0.62, 0.72, z + s * 0.26], 0.018, 4, GR, NAH); } hit(x - 1, x + 1, z + s * 0.72 - 0.13, z + s * 0.72 + 0.13, -1, 0.46); }
    hit(x - 1, x + 1, z - 0.34, z + 0.34, -1, 0.76); teller(x - 0.5, 0.76, z + 0.14); teller(x + 0.45, 0.76, z - 0.1);
  }
  function schirm(x, z, c) {
    T.drum('stahl', x, z, [[0.24, Y], [0.24, Y + 0.08], [0.028, Y + 0.1], [0.028, Y + 2.62]], 8, W); const n = 8; const r = 1.55;
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; const b = ((i + 1) / n) * 6.2832; const p = [x + Math.cos(a) * r, Y + 2.18, z + Math.sin(a) * r]; const q = [x + Math.cos(b) * r, Y + 2.18, z + Math.sin(b) * r]; const t = [x, Y + 2.66, z]; const f = i % 2 ? W : c; B.layer = T.lage('glatt'); B.tri('hH', q, p, t, f, [0, 0, 1, 0, 0.5, 1]); B.tri('hH', p, q, t, tone(f, 0.72), [0, 0, 1, 0, 0.5, 1]); const d = (v) => [v[0], v[1] - 0.16, v[2]]; T.face('glatt', d(q), d(p), p, q, f, NAH); T.face('glatt', d(p), d(q), q, p, tone(f, 0.72), NAH); }
  }

  /** Marktstand: s = Seite der Kunden (±z), art = Ware */
  function stand(x, z, s, c, art) {
    B.at(x, z); const w = 3.3; const v = (o) => z + s * o; const GEST = rgb('#d7dbdc');
    for (const u of [-1, 1]) { pipe([x + u * 1.58, 0, v(-1.05)], [x + u * 1.58, 2.72, v(-1.05)], 0.032, 6, GEST); pipe([x + u * 1.58, 0, v(0.72)], [x + u * 1.58, 2.42, v(0.72)], 0.032, 6, GEST); pipe([x + u * 1.58, 2.7, v(-1.05)], [x + u * 1.58, 2.18, v(1.5)], 0.022, 5, GEST, NAH); hit(x + u * 1.58 - 0.04, x + u * 1.58 + 0.04, v(-1.05) - 0.04, v(-1.05) + 0.04, -1, 2.5); }
    // Markise mit Rückwand und Blende
    const M = (u, o, y) => [x + u * (w / 2 + 0.12), Y + y, v(o)]; const uv = [0, 0, w / 2, 0, w / 2, 1.3, 0, 1.3];
    const flaeche = (a, b, d, e, f, k = {}) => { T.face('stoff', a, b, d, e, f, { uv, ...k }); T.face('stoff', b, a, e, d, tone(f, 0.75), { uv: [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]], ...k }); };
    const r = s; // von der Kundenseite gesehen links → rechts
    flaeche(M(-r, 1.55, 2.16), M(r, 1.55, 2.16), M(r, -1.12, 2.74), M(-r, -1.12, 2.74), c);
    { const a = M(-r, 1.56, 1.92); const b = M(r, 1.56, 1.92); flaeche(a, b, M(r, 1.55, 2.17), M(-r, 1.55, 2.17), c); }
    { const a = M(-r, -1.1, 0.95); const b = M(r, -1.1, 0.95); flaeche(a, b, M(r, -1.1, 2.73), M(-r, -1.1, 2.73), c); }
    // Theke: Front aus Brettern, schräge Auslage mit Edelstahlrand
    box('holz', x, v(0.62), w, 0.05, 0.05, 0.82, tone(HOLZ, 1.05)); for (const u of [-1, 1]) box('holz', x + u * (w / 2 - 0.02), v(0.22), 0.04, 0.8, 0.05, 0.82, tone(HOLZ, 0.95));
    const y = (o) => 0.84 + (0.62 - o) * 0.34; const K = (u, o, d = 0) => [x + u * (w / 2), Y + y(o) + d, v(o)];
    const eis = art === 'fisch' || art === 'krabben';
    T.face(eis ? 'fisch' : 'holz', K(-r, 0.6), K(r, 0.6), K(r, -0.18), K(-r, -0.18), eis ? [1, 1, 1] : tone(HOLZ, 1.1), { uv: [0, 0, 3.3, 0, 3.3, 0.85, 0, 0.85] });
    for (const [a, b] of [[K(-1, 0.63, 0.02), K(1, 0.63, 0.02)], [K(-1, -0.2, 0.02), K(1, -0.2, 0.02)], [K(-1, 0.63, 0.02), K(-1, -0.2, 0.02)], [K(1, 0.63, 0.02), K(1, -0.2, 0.02)]]) T.balken('stahl', a, b, 0.04, 0.09, GEST);
    T.face('glatt', K(r, -0.2, -0.3), K(-r, -0.2, -0.3), K(-r, -0.2), K(r, -0.2), GEST);
    hit(x - w / 2, x + w / 2, v(-0.22), v(0.66), -1, 1.0); hit(x - 1.2, x + 0.4, v(-1.0), v(-0.62), -1, 0.8);
    // hinten: Ablage mit Waage und Papierrolle
    box('holz', x - 0.4, v(-0.82), 1.6, 0.42, 0.76, 0.8, HOLZ); for (const u of [-1, 1]) box('holz', x - 0.4 + u * 0.72, v(-0.82), 0.06, 0.36, 0, 0.76, tone(HOLZ, 0.8), NAH); box('glatt', x - 0.75, v(-0.8), 0.34, 0.28, 0.8, 0.88, STAHL, NAH); box('glatt', x - 0.75, v(-0.92), 0.2, 0.03, 0.88, 1.08, FARBE.schwarz, NAH); T.pipe('glatt', [x - 0.2, Y + 0.9, v(-0.82)], [x + 0.22, Y + 0.9, v(-0.82)], 0.08, 9, W, { ends: true, key: 'hDH' });
    for (let i = 0; i < 2; i++) kiste(x + 1.1, v(-0.72), i * 0.25, i === 1 && eis);
    lampe(x - 0.8, 2.3, v(0.3), 0.075); lampe(x + 0.8, 2.3, v(0.3), 0.075); for (const u of [-0.8, 0.8]) pipe([x + u, 2.36, v(0.3)], [x + u, 2.46, v(0.3)], 0.01, 3, FARBE.schwarz, NAH);
    // Preisschilder
    const preis = (n, u, o) => { const p = [x + u, Y + y(o) + 0.26, v(o) + s * 0.015]; pipe([x + u, y(o), v(o)], [x + u, y(o) + 0.2, v(o)], 0.006, 3, STAHL, NAH); T.block('glatt', x + u, v(o), 1, 0, 0.32, 0.012, p[1] - 0.105, p[1] + 0.105, FARBE.schwarz, { bottom: true, key: 'hDH' }); T.decal(`preis${n}`, p, [r, 0, 0], [0, 1, 0], 0.31, 0.205); };
    const auf = (u, o, d = 0) => [x + u, y(o) + d, v(o)];
    if (art === 'fisch') { preis(0, -1.1, 0.05); preis(1, -0.1, 0.05); preis(5, 0.95, 0.05); for (let i = 0; i < 5; i++) { const p = auf(-1.35 + i * 0.68, 0.42, 0.02); T.drum('glatt', p[0], p[2], [[0.06, Y + p[1]], [0.05, Y + p[1] + 0.035], [0, Y + p[1] + 0.04]], 7, rgb('#e8d24a'), NAH); } }
    if (art === 'krabben') { preis(2, -0.9, 0.1); preis(3, 0.7, 0.1);
      for (let i = 0; i < 22; i++) { const p = auf(-1.5 + (i % 8) * 0.17 + rnd(-0.03, 0.03), 0.5 - ((i / 8) | 0) * 0.17, 0.03); const q = rgb(pick(['#d9603a', '#c9482c', '#e07a4a'])); T.drum('glatt', p[0], p[2], [[0.03, Y + p[1]], [0.065, Y + p[1] + 0.02], [0.04, Y + p[1] + 0.05], [0, Y + p[1] + 0.055]], 6, q, NAH); for (const d of [-1, 1]) T.balken('glatt', [p[0] + d * 0.05, Y + p[1] + 0.02, p[2]], [p[0] + d * 0.1, Y + p[1] + 0.03, p[2] + s * 0.05], 0.02, 0.02, q, NAH); }
      for (const u of [0.45, 1.15]) { const p = auf(u, 0.36); T.drum('holz', p[0], p[2], [[0.24, Y + p[1] - 0.02], [0.27, Y + p[1] + 0.12]], 10, tone(HOLZ, 0.9), NAH); for (let i = 0; i < 16; i++) { const a = i * 2.4; const q = 0.05 + (i / 16) * 0.18; kugel(p[0] + Math.cos(a) * q, p[1] + 0.16 - q * 0.3, p[2] + Math.sin(a) * q, 0.045, rgb('#26303a'), 5); } } }
    if (art === 'rauch') { preis(4, -1.0, 0.1); preis(1, 0.6, 0.1);
      for (const o of [0.35, 0.0]) { pipe([x - 1.55, 2.02, v(o)], [x + 1.55, 2.02, v(o)], 0.014, 5, STAHL, NAH); for (let i = 0; i < 11; i++) { const u = -1.35 + i * 0.27; const q = rgb(pick(['#a8692c', '#8f5522', '#bf8238'])); T.pipe('glatt', [x + u, Y + 1.98, v(o)], [x + u, Y + 1.72, v(o)], 0.02, 5, q, { r1: 0.045, key: 'hDH' }); T.pipe('glatt', [x + u, Y + 1.72, v(o)], [x + u, Y + 1.56, v(o)], 0.045, 5, q, { r1: 0.012, key: 'hDH' }); } }
      for (let i = 0; i < 12; i++) { const p = auf(-1.4 + (i % 6) * 0.55, i < 6 ? 0.42 : 0.08, 0.03); T.balken('glatt', [p[0] - 0.18, Y + p[1], p[2]], [p[0] + 0.18, Y + p[1], p[2]], 0.1, 0.05, rgb(pick(['#a8692c', '#bf8238', '#7d4a20'])), NAH); } }
    if (art === 'obst') { const F = ['#e8d24a', '#d9452f', '#e8862e', '#7fae3f', '#8a3f5c', '#e8c23a'].map(rgb); for (let k = 0; k < 6; k++) { const u = -1.32 + k * 0.53; const p = auf(u, 0.2); T.block('holz', p[0], p[2], 1, 0, 0.48, 0.66, Y + p[1] - 0.1, Y + p[1] + 0.1, tone(HOLZ, 1.05)); for (let i = 0; i < 12; i++) kugel(p[0] - 0.15 + (i % 3) * 0.15, p[1] + 0.13, p[2] - 0.23 + ((i / 3) | 0) * 0.155, 0.075, tone(F[k], rnd(0.88, 1.08)), 6); } }
    if (art === 'blumen') { for (let k = 0; k < 7; k++) { const vorn = k < 4; const p = vorn ? [x - 1.3 + k * 0.86, 0, v(1.0)] : auf(-1.0 + (k - 4) * 1.0, 0.15); T.drum('stahl', p[0], p[2], [[0.12, Y + p[1]], [0.17, Y + p[1] + 0.32]], 9, pick([STAHL, BLAU, W]), NAH); T.drum('glatt', p[0], p[2], [[0.13, Y + p[1] + 0.3], [0.27, Y + p[1] + 0.52], [0.2, Y + p[1] + 0.66], [0, Y + p[1] + 0.7]], 8, rgb('#4f7a3f'), NAH); const q = rgb(['#e8524a', '#f4d35e', '#f3f1ea', '#d06aa0', '#8a63b5', '#f08a3c', '#f6b8c8'][k]); for (let i = 0; i < 12; i++) { const a = i * 2.4; const e = 0.04 + (i / 12) * 0.2; kugel(p[0] + Math.cos(a) * e, p[1] + 0.74 - e * 0.6, p[2] + Math.sin(a) * e, 0.05, tone(q, rnd(0.9, 1.05)), 5); } if (vorn) hit(p[0] - 0.14, p[0] + 0.14, p[2] - 0.14, p[2] + 0.14, -1, 0.5); } }
  }

  /** Imbiss „Krabben-Kajüte“ mit Ausgabefenster nach Süden */
  function kajuete(x, z) {
    B.at(x, z); const w = 4.4; const d = 2.7; const H = 2.75; const L = [0.95, 1.5, 1.62]; const zf = z + d / 2; const zb = z - d / 2; const D = rgb('#e9e3d2');
    box('beton', x, z, w + 0.2, d + 0.2, 0, 0.12, FARBE.beton);
    const w1 = (cx, cz, a, b, y0, y1, n) => { T.block('holz', cx, cz, 1, 0, a, b, Y + y0, Y + y1, L, { bottom: true }); T.innen(true); box('glatt', cx - n[0] * 0.07, cz - n[1] * 0.07, n[0] ? 0.02 : a, n[1] ? 0.02 : b, y0, y1, D); T.innen(false); };
    w1(x, zb, w, 0.1, 0.12, H, [0, -1]); w1(x - w / 2, z, 0.1, d, 0.12, H, [-1, 0]); w1(x + w / 2, z, 0.1, d, 0.12, H, [1, 0]);
    w1(x, zf, w, 0.1, 0.12, 1.06, [0, 1]); w1(x, zf, w, 0.1, 2.12, H, [0, 1]); for (const s of [-1, 1]) w1(x + s * 1.85, zf, 0.7, 0.1, 1.06, 2.12, [0, 1]);
    for (const s of [-1, 1]) for (const q of [zb, zf]) box('stahl', x + s * w / 2, q, 0.16, 0.16, 0.12, H, W);
    hit(x - w / 2, x + w / 2, zb, zf, -1, H, { cam: true });
    B.gable([[x - w / 2, zb], [x + w / 2, zb], [x + w / 2, zf], [x - w / 2, zf]], Y + H, 0.95, rgb('#7b4a3c'), L, { over: 0.35, side: 0.3 }); B.at(x, z);
    // Tresen, Klappe, Schild, Tafel
    box('holz', x, zf + 0.18, 3.2, 0.44, 1.04, 1.1, rgb('#d9a55f')); for (const s of [-1, 1]) T.balken('stahl', [x + s * 1.3, Y + 0.72, zf + 0.06], [x + s * 1.3, Y + 1.02, zf + 0.36], 0.05, 0.05, W, NAH);
    const st = rgb('#c4412f'); const uv = [0, 0, 1.9, 0, 1.9, 0.7, 0, 0.7]; const p = (s, o, y) => [x + s * 1.9, Y + y, zf + o]; T.face('stoff', p(-1, 1.35, 2.12), p(1, 1.35, 2.12), p(1, 0.05, 2.56), p(-1, 0.05, 2.56), st, { uv }); T.face('stoff', p(1, 1.35, 2.12), p(-1, 1.35, 2.12), p(-1, 0.05, 2.56), p(1, 0.05, 2.56), tone(st, 0.75), { uv }); T.face('stoff', p(-1, 1.36, 1.9), p(1, 1.36, 1.9), p(1, 1.35, 2.13), p(-1, 1.35, 2.13), st, { uv }); T.face('stoff', p(1, 1.36, 1.9), p(-1, 1.36, 1.9), p(-1, 1.35, 2.13), p(1, 1.35, 2.13), tone(st, 0.75), { uv });
    for (const s of [-1, 1]) pipe([x + s * 1.88, 2.14, zf + 1.33], [x + s * 1.88, 1.9, zf + 0.05], 0.018, 4, FARBE.eisen, NAH);
    box('stahl', x, zf + 0.42, 3.1, 0.07, 2.86, 3.5, W); T.decal('kajuete', [x, Y + 3.18, zf + 0.46], [1, 0, 0], [0, 1, 0], 3.0, 0.6); for (const s of [-1, 1]) box('stahl', x + s * 1.3, zf + 0.36, 0.06, 0.06, 2.6, 3.5, W, NAH);
    T.decal('tafel', [x - 1.85, Y + 1.62, zf + 0.055], [1, 0, 0], [0, 1, 0], 0.66, 0.8); { const q = [x + 2.7, zf + 0.9]; for (const s of [-1, 1]) T.block('glatt', q[0], q[1] + s * 0.16, 1, 0, 0.66, 0.03, Y + 0.02, Y + 1.0, rgb('#7a5a3a')); T.decal('tafel', [q[0], Y + 0.54, q[1] + 0.18], [1, 0, 0], [0, 1, 0], 0.64, 0.78); hit(q[0] - 0.33, q[0] + 0.33, q[1] - 0.2, q[1] + 0.2, -1, 1.0); }
    // innen: Regal, Fritteuse, Getränke, Lampen
    T.innen(true);
    T.flat('glatt', [[x - w / 2, zb], [x + w / 2, zb], [x + w / 2, zf], [x - w / 2, zf]], Y + 0.13, rgb('#8d8478')); T.face('glatt', [x - w / 2, Y + H - 0.02, zb], [x + w / 2, Y + H - 0.02, zb], [x + w / 2, Y + H - 0.02, zf], [x - w / 2, Y + H - 0.02, zf], D);
    box('glatt', x, zb + 0.4, 4.0, 0.6, 0.12, 1.0, STAHL); for (const u of [-1.4, -0.7]) { box('glatt', x + u, zb + 0.42, 0.5, 0.42, 1.0, 1.12, tone(STAHL, 0.8), NAH); box('glatt', x + u, zb + 0.42, 0.42, 0.34, 1.12, 1.125, rgb('#c98a2c'), NAH); } for (const y of [1.55, 1.95]) { box('holz', x, zb + 0.2, 3.9, 0.28, y, y + 0.04, HOLZ); for (let i = 0; i < 14; i++) T.drum('glatt', x - 1.8 + i * 0.27, zb + 0.2, [[0.045, Y + y + 0.04], [0.045, Y + y + 0.2], [0.018, Y + y + 0.26], [0, Y + y + 0.27]], 6, rgb(['#e0a92e', '#c23a26', '#3f8a5c', '#f1eee4'][(i * 3 + (y > 1.7 ? 1 : 0)) % 4]), NAH); }
    for (const [u, c] of [[0.6, '#c23a26'], [0.75, '#e8c23a'], [0.9, '#f1eee4']]) T.drum('glatt', x + u, zf + 0.2, [[0.035, Y + 1.1], [0.035, Y + 1.26], [0.01, Y + 1.32], [0, Y + 1.33]], 7, rgb(c), NAH); T.innen(false); teller(x - 0.7, 1.1, zf + 0.2);
    for (const u of [-1.2, 0, 1.2]) B.box(x + u, z + 0.3, 1, 0, 0.5, 0.12, Y + H - 0.1, Y + H - 0.05, rgb('#ffe9bd'), 'hG', true);
    (live.interact ||= []).push({ x, z: zf + 1.0, y: Y, r: 2.2, label: 'Fischbrötchen essen', id: 'fischbrot', zu: { x, z: zf - 2 } });
  }

  // ---------------------------------------------------------------- Haus des Leuchtturmwärters
  function waerterhaus() {
    const x0 = 670.4; const x1 = 676.4; const z0 = 305.4; const z1 = 310.0; const H = 2.8; const x = (x0 + x1) / 2; const z = (z0 + z1) / 2; const RT = rgb('#b5452f'); B.at(x, z);
    box('beton', x, z, x1 - x0 + 0.14, z1 - z0 + 0.14, 0, 0.35, FARBE.beton); box('stahl', x, z, x1 - x0, z1 - z0, 0.35, H, W); hit(x0, x1, z0, z1, -1, H, { cam: true, roof: (px, pz) => Y + H + 1.9 * Math.max(0, 1 - Math.abs(pz - z) / (z1 - z)) });
    B.gable([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], Y + H, 1.9, RT, W, { over: 0.45, side: 0.35 }); B.at(x, z);
    box('beton', x + 1.7, z - 0.7, 0.62, 0.62, H + 0.6, H + 2.5, rgb('#9a5b45')); box('beton', x + 1.7, z - 0.7, 0.76, 0.76, H + 2.42, H + 2.55, FARBE.kante); T.drum('stahl', x + 1.7, z - 0.7, [[0.13, Y + H + 2.55], [0.11, Y + H + 2.85]], 8, rgb('#8a4a35'), NAH);
    // Fenster mit Läden und Blumenkästen; n = Richtung nach außen
    const fenster = (px, pz, ux, uz, licht) => { const nx = -uz; const nz = ux; const q = (u, o) => [px + ux * u + nx * o, pz + uz * u + nz * o]; const a = q(0, 0.02); B.box(a[0], a[1], ux, uz, 0.86, 0.05, Y + 1.05, Y + 2.15, licht ? rgb('#e6cf9c') : rgb('#26343c'), licht ? 'hG' : 'hW', true);
      for (const [u, w, y0, y1] of [[0, 1.02, 0.99, 1.06], [0, 1.02, 2.14, 2.22], [-0.47, 0.08, 1.05, 2.15], [0.47, 0.08, 1.05, 2.15], [0, 0.05, 1.05, 2.15], [0, 0.9, 1.62, 1.67]]) { const b = q(u, 0.04); T.block('stahl', b[0], b[1], ux, uz, w, 0.08, Y + y0, Y + y1, W, { bottom: true, key: 'hDH' }); }
      for (const s of [-1, 1]) { const b = q(s * 0.78, 0.03); T.block('holz', b[0], b[1], ux, uz, 0.46, 0.05, Y + 1.0, Y + 2.2, BLAU, { bottom: true }); } const k = q(0, 0.17); T.block('holz', k[0], k[1], ux, uz, 1.0, 0.2, Y + 0.8, Y + 0.98, tone(HOLZ, 0.8), { bottom: true, key: 'hDH' });
      for (let i = 0; i < 8; i++) { const b = q(-0.42 + i * 0.12, 0.17); kugel(b[0], 1.05 + (i % 2) * 0.05, b[1], 0.07, i % 3 ? rgb('#4f7a3f') : rgb('#e8524a'), 5); if (i % 2) kugel(b[0], 1.13, b[1], 0.05, rgb('#e8524a'), 5); } };
    fenster(x - 1.7, z1, 1, 0, true); fenster(x + 1.7, z1, 1, 0, false); fenster(x0, z, 0, 1, true); fenster(x - 1.4, z0, -1, 0, false); fenster(x + 1.4, z0, -1, 0, false);
    // Haustür mit Vordach und Bank
    T.block('holz', x, z1 + 0.03, 1, 0, 0.95, 0.07, Y + 0.3, Y + 2.35, BLAU, { turn: true }); for (const s of [-1, 1]) box('stahl', x + s * 0.53, z1 + 0.04, 0.12, 0.1, 0.3, 2.42, W); box('stahl', x, z1 + 0.04, 1.18, 0.1, 2.35, 2.47, W); kugel(x + 0.35, 1.3, z1 + 0.1, 0.035, FARBE.gelb, 6); box('beton', x, z1 + 0.42, 1.5, 0.8, 0, 0.18, FARBE.kante); hit(x - 0.75, x + 0.75, z1, z1 + 0.82, -1, 0.18);
    T.face('stahl', [x - 0.85, Y + 2.52, z1 + 0.8], [x + 0.85, Y + 2.52, z1 + 0.8], [x + 0.85, Y + 2.78, z1], [x - 0.85, Y + 2.78, z1], RT); T.face('stahl', [x + 0.85, Y + 2.5, z1 + 0.8], [x - 0.85, Y + 2.5, z1 + 0.8], [x - 0.85, Y + 2.76, z1], [x + 0.85, Y + 2.76, z1], tone(RT, 0.6)); lampe(x + 0.75, 2.2, z1 + 0.16, 0.08); live.pools.push([x, z1 + 1.4, 7, Y]);
    bank(x - 1.75, z1 + 0.42, 1, 1.3); T.ring('stahl', [x + 0.92, Y + 1.75, z1 + 0.08], [0, 0, 1], 0.24, 0.055, 14, 7, (i) => (i % 4 === 0 ? FARBE.weiss : FARBE.orange), NAH);
  }

  // ---------------------------------------------------------------- Arbeitskante am Becken: Netze, Körbe, Bojen, Säulenkran
  function kante() {
    // Trockengestelle mit Netzen
    for (const [x, z] of [[612.5, 325.2], [617.1, 325.2]]) {
      B.at(x, z); const l = 4.0; const GR2 = [rgb('#4f8f7a'), rgb('#c98a3a')][x > 614 ? 1 : 0]; for (const s of [-1, 1]) { for (const o of [-0.55, 0.55]) T.balken('holz', [x + s * l / 2, Y, z + o], [x + s * l / 2, Y + 2.25, z], 0.1, 0.1, tone(HOLZ, 0.7)); }
      T.pipe('holz', [x - l / 2 - 0.25, Y + 2.2, z], [x + l / 2 + 0.25, Y + 2.2, z], 0.05, 7, tone(HOLZ, 0.75)); hit(x - l / 2 - 0.1, x + l / 2 + 0.1, z - 0.3, z + 0.3, -1, 2.0);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = x - l / 2 + i; const y0 = 0.35 + ((i * 7) % 3) * 0.12; const Z = T.schild('zaun'); const P = (u, y, o) => [u, Y + y, z + s * o]; const u0 = Z[0]; const u1 = Z[0] + (Z[2] - Z[0]) * 0.8; for (const um of [0, 1]) { const q = [P(a, y0, 0.32), P(a + 1, y0 + 0.1, 0.34), P(a + 1, 2.2, 0.05), P(a, 2.2, 0.05)]; const t = um ? [q[1], q[0], q[3], q[2]] : q; B.quad('hS', ...t, GR2, um ? [u1, Z[1], u0, Z[1], u0, Z[3], u1, Z[3]] : [u0, Z[1], u1, Z[1], u1, Z[3], u0, Z[3]]); } }
      for (let i = 0; i < 9; i++) kugel(x - l / 2 + 0.2 + i * 0.45, 2.26, z + 0.06, 0.07, i % 2 ? FARBE.orange : FARBE.gelb, 6);
      T.drum('netz', x + 0.4, z + 0.75, [[0.85, Y], [0.62, Y + 0.22], [0.3, Y + 0.36], [0, Y + 0.4]], 11, GR2);
    }
    // Stapel Hummerkörbe
    const korb = (x, y, z) => { T.block('netz', x, z, 1, 0, 0.92, 0.5, Y + y + 0.04, Y + y + 0.4, rgb('#8fa39a')); box('holz', x, z, 0.98, 0.56, y, y + 0.05, tone(HOLZ, 0.7)); for (const u of [-0.45, 0, 0.45]) { for (const s of [-1, 1]) box('holz', x + u, z + s * 0.26, 0.045, 0.045, y + 0.04, y + 0.42, tone(HOLZ, 0.62), NAH); box('holz', x + u, z, 0.045, 0.56, y + 0.4, y + 0.44, tone(HOLZ, 0.62), NAH); } };
    B.at(637, 326); for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) { const n = [3, 4, 4, 2, 1][i] - r; for (let k = 0; k < n; k++) korb(633.4 + i * 1.05 + rnd(-0.03, 0.03), k * 0.46, 325.3 + r * 0.64); if (n > 0) hit(632.9 + i * 1.05, 633.95 + i * 1.05, 325.0 + r * 0.64, 325.64 + r * 0.64, -1, n * 0.46); }
    // Bojen, Taurollen, Fässer
    B.at(643, 326); for (const [x, y, z, r, c] of [[641.4, 0.3, 325.4, 0.3, 0], [642.05, 0.3, 325.7, 0.3, 0], [641.7, 0.3, 326.3, 0.3, 1], [641.75, 0.78, 325.8, 0.28, 0], [642.6, 0.26, 326.2, 0.26, 2]]) { T.drum('glatt', x, z, [[0.03, Y + y - r], [r * 0.72, Y + y - r * 0.7], [r, Y + y], [r * 0.72, Y + y + r * 0.7], [0.07, Y + y + r], [0.05, Y + y + r + 0.07], [0, Y + y + r + 0.08]], 12, [FARBE.orange, rgb('#d9452f'), FARBE.gelb][c]); } hit(641.1, 642.9, 325.1, 326.6, -1, 0.55);
    for (const [x, z, c] of [[644.2, 325.8, '#c9b07a'], [645.4, 326.1, '#4f8f9a'], [607.6, 326.0, '#c9b07a']]) { B.at(x, z); for (let i = 0; i < 4; i++) T.ring('holz', [x, Y + 0.05 + i * 0.085, z], [0, 1, 0], 0.4 - (i % 2) * 0.04, 0.05, 16, 6, tone(rgb(c), 0.9 + i * 0.05), { key: 'hH' }); hit(x - 0.42, x + 0.42, z - 0.42, z + 0.42, -1, 0.34); }
    for (const [x, z] of [[623.2, 326.2], [623.9, 326.5], [659.2, 325.4]]) fass(x, z);
    // Säulenschwenkkran zum Entladen
    { const x = 650.5; const z = sued(650.5) - 1.5; B.at(x, z); const G = FARBE.gelb; T.drum('stahl', x, z, [[0.42, Y], [0.42, Y + 0.06], [0.2, Y + 0.08], [0.17, Y + 3.5], [0.24, Y + 3.55], [0.24, Y + 3.75], [0, Y + 3.8]], 12, G); T.balken('stahl', [x, Y + 3.62, z - 0.7], [x + 0.6, Y + 3.62, z + 3.9], 0.14, 0.24, G); T.balken('stahl', [x + 0.03, Y + 2.3, z + 0.15], [x + 0.3, Y + 3.5, z + 1.7], 0.1, 0.1, G); T.block('stahl', x + 0.45, z + 2.9, 0.13, 0.99, 0.4, 0.26, Y + 3.2, Y + 3.5, FARBE.eisen, { bottom: true }); T.chain([x + 0.45, Y + 3.2, z + 2.9], [x + 0.45, Y + 1.0, z + 2.9]); T.ring('stahl', [x + 0.45, Y + 0.93, z + 2.9], [1, 0, 0], 0.07, 0.02, 10, 5, FARBE.eisen); pipe([x + 0.45, 3.2, z + 2.75], [x + 0.2, 1.2, z + 1.4], 0.012, 4, FARBE.schwarz, NAH); box('glatt', x + 0.2, z + 1.35, 0.1, 0.08, 1.0, 1.25, FARBE.gelb, NAH); hit(x - 0.2, x + 0.2, z - 0.2, z + 0.2, -1, 3.7); }
    // Kistenstapel auf Paletten, Handkarre
    for (const [x, z, n, voll] of [[653.6, 325.5, 4, 1], [655.3, 325.6, 3, 0], [662.6, 326.3, 4, 0], [625.8, 325.6, 3, 1]]) { B.at(x, z); box('holz', x, z, 1.25, 1.1, 0.0, 0.14, tone(HOLZ, 0.85)); for (let k = 0; k < n; k++) for (const s of [-1, 1]) kiste(x + rnd(-0.03, 0.03), z + s * 0.27, 0.14 + k * 0.25, !!voll && k === n - 1); hit(x - 0.62, x + 0.62, z - 0.55, z + 0.55, -1, 0.14 + n * 0.25); }
    { const x = 659.0; const z = 319.0; B.at(x, z); box('holz', x, z, 1.5, 0.8, 0.42, 0.48, tone(HOLZ, 0.9)); for (const s of [-1, 1]) { T.pipe('stahl', [x - 0.35, Y + 0.24, z + s * 0.44], [x - 0.35, Y + 0.24, z + s * 0.36], 0.24, 12, FARBE.gummi, { ends: true }); T.balken('stahl', [x + 0.7, Y + 0.44, z + s * 0.32], [x + 1.45, Y + 0.85, z + s * 0.28], 0.04, 0.04, FARBE.rot); box('stahl', x + 0.6, z + s * 0.3, 0.05, 0.05, 0, 0.42, FARBE.rot, NAH); } kiste(x - 0.25, z, 0.48); kiste(x - 0.25, z, 0.73); hit(x - 0.75, x + 0.75, z - 0.42, z + 0.42, -1, 0.95); }
    // Jolle auf Böcken: wird neu gestrichen
    { const x = 608.4; const z = 307.6; B.at(x, z); live.boats.push({ kind: 'motor', x, z, rot: Math.PI / 2 - 0.04, y: Y + 0.88 }); for (const o of [-1.4, 1.2]) { box('holz', x, z + o, 1.5, 0.14, 0.5, 0.64, tone(HOLZ, 0.75)); for (const s of [-1, 1]) T.balken('holz', [x + s * 0.9, Y, z + o], [x + s * 0.55, Y + 0.95, z + o], 0.09, 0.09, tone(HOLZ, 0.75)); } hit(x - 1.0, x + 1.0, z - 2.7, z + 2.8, -1, 1.5); for (const [a, b, c] of [[1.5, -1.0, '#2f6aa0'], [1.6, -0.6, '#f1eee4']]) { T.drum('stahl', x + a, z + b, [[0.12, Y], [0.12, Y + 0.24]], 9, FARBE.zink, NAH); T.drum('glatt', x + a, z + b, [[0.115, Y + 0.21], [0, Y + 0.21]], 9, rgb(c), NAH); } }
    for (const x of [646, 655, 664]) bank(x, nord(x) + 1.5, -1);
  }

  // ---------------------------------------------------------------- Bootssteg im Becken
  function steg() {
    const { z0, z1, treppe, y, x1, b } = STEG; const xa = 604.18; const xb = 605.5; const PL = rgb('#c9ad84');
    B.at(605, 345);
    // Treppe an der Kaimauer hinunter
    S.plate([xa - 0.25, z0, xb, z1], Y + 0.012, { zu: 'no' }); S.flight(xa, xb, treppe, z1, y, Y + 0.012, { gel: 'o' });
    for (const [z, k] of [[z1, Y - 0.2], [345.6, (Y + y) / 2 - 0.3]]) { T.balken('stahl', [xb - 0.05, k, z], [604.0, k - 1.0, z], 0.08, 0.08, FARBE.gelb); T.balken('stahl', [xb - 0.05, k, z], [604.0, k, z], 0.08, 0.08, FARBE.gelb); }
    // Steg aus Bohlen auf Schwimmkörpern: Hauptsteg nach Osten, zwei Querarme
    const bahn = (ax, az, bx, bz) => { const x = (ax + bx) / 2; const z = (az + bz) / 2; const w = bx - ax; const d = bz - az; B.at(x, z); const quer = w > d;
      T.flat('holz', [[ax, az], [bx, az], [bx, bz], [ax, bz]], y, PL, { turn: quer }); T.block('holz', x, z, 1, 0, w - 0.02, d - 0.02, y - 0.16, y - 0.004, tone(PL, 0.62)); const n = Math.max(1, Math.round((quer ? w : d) / 3)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; T.block('glatt', quer ? ax + w * t : x, quer ? z : az + d * t, 1, 0, quer ? 1.9 : w - 0.3, quer ? d - 0.3 : 1.9, SEA - 0.3, y - 0.16, rgb('#3a5f78')); }
      colliders.push({ minX: ax, maxX: bx, minZ: az, maxZ: bz, minY: SEA - 0.4, maxY: y, cam: false }); };
    const m0 = treppe - 0.02; const m1 = m0 + b; bahn(xa - 0.1, m0, x1, m1); bahn(616, m1, 617.6, m1 + 9); bahn(628, m1, 629.6, m1 + 9); bahn(622, m0 - 8.5, 623.6, m0);
    // Dalben mit weißen Kappen, Klampen, Leuchten
    for (const [x, z] of [[xa + 1.6, m1 + 0.24], [612, m0 - 0.24], [621.6, m0 - 8.7], [624, m0 - 8.7], [x1 + 0.24, m0 + 0.4], [x1 + 0.24, m1 - 0.4], [615.8, m1 + 9.2], [617.8, m1 + 9.2], [627.8, m1 + 9.2], [629.8, m1 + 9.2]]) { (live.sitz ||= []).push([x, SEA + 2.76, z]); B.at(x, z); T.drum('stahl', x, z, [[0.17, SEA - 5], [0.17, SEA + 2.5]], 10, tone(FARBE.eisen, 1.2)); T.drum('stahl', x, z, [[0.2, SEA + 2.4], [0.2, SEA + 2.55], [0, SEA + 2.85]], 10, W); colliders.push({ minX: x - 0.17, maxX: x + 0.17, minZ: z - 0.17, maxZ: z + 0.17, minY: SEA - 5, maxY: SEA + 2.6, cam: false }); }
    const klampe = (x, z, ux, uz) => { T.block('stahl', x, z, ux, uz, 0.08, 0.06, y, y + 0.07, FARBE.zink, NAH); T.block('stahl', x, z, ux, uz, 0.32, 0.045, y + 0.07, y + 0.11, FARBE.zink, { bottom: true, key: 'hDH' }); };
    for (const x of [609, 614, 620, 626, 631]) for (const z of [m0 + 0.18, m1 - 0.18]) klampe(x, z, 1, 0); for (const x of [616.16, 617.44, 628.16, 629.44]) for (const z of [m1 + 3, m1 + 7]) klampe(x, z, 0, 1);
    for (const [x, z] of [[610.5, m0 + 0.16], [619.5, m0 + 0.16], [631.5, m0 + 0.16], [616.8, m1 + 8.7], [628.8, m1 + 8.7]]) { T.drum('stahl', x, z, [[0.07, y], [0.055, y + 0.85]], 8, W); B.cyl(x, z, 0.085, 0.06, y + 0.85, y + 1.05, 8, rgb('#ffe2a6'), 'hG'); live.pools.push([x, z, 5, y]); colliders.push({ minX: x - 0.08, maxX: x + 0.08, minZ: z - 0.08, maxZ: z + 0.08, minY: y - 0.5, maxY: y + 1.05, cam: false }); }
    // Badeleiter: aus dem Wasser auf den Steg
    addLadder(x1 + 0.12, (m0 + m1) / 2, 1, 0, SEA - 1.6, y, { nass: SEA + 0.1, tief: 0.12 });
    B.at(603, z0); for (const s of [-1, 1]) T.decal('steg', [602.96 + s * 0.035, Y + 1.72, z0 - 0.75], [0, 0, -s], [0, 1, 0], 1.5, 0.38); box('stahl', 602.96, z0 - 0.75, 0.05, 1.56, 1.5, 1.94, W); for (const o of [-0.6, 0.6]) box('stahl', 602.96, z0 - 0.75 + o, 0.06, 0.06, 0, 1.94, FARBE.eisen, NAH); hit(602.9, 603.02, z0 - 1.45, z0 - 0.05, -1, 1.94);
  }

  // ---------------------------------------------------------------- Boote
  function boote() {
    // Boot anlegen: rot = 0 heißt Bug nach +x. Die festen Körper (Deck, Bordwand, Steuerhaus …) bewegt js/boote.js mit.
    const boot = (kind, x, z, rot, e = {}) => {
      const b = { kind, x, z, rot, ...e }; const h = rot + Math.PI / 2; const c = Math.cos(h); const s = Math.sin(h);
      b.koerper = festes(kind).map((k) => { const q = polyCollider(k.P.map(([u, v]) => [x + u * c + v * s, z - u * s + v * c]), SEA + k.y0, SEA + k.y1, { cam: !!k.cam }); q.boot = b; q.y0 = SEA + k.y0; q.y1 = SEA + k.y1; if (k.oben) q.ceil = q.noPush = true; if (k.blick) { q.solid = false; q.noPush = true; } return q; });
      colliders.push(...b.koerper); live.boats.push(b); return b;
    };
    for (const b of LIEGEPLATZ) { const e = boot(b.kind, b.x, b.z, b.rot, b); leinen(e.x, e.z, b.s, b.kind, Math.cos(b.rot)); }
    const { treppe, b } = STEG; const m0 = treppe - 0.02; const m1 = m0 + b; const O = Math.PI / 2;
    boot('jolle', 614.72, m1 + 4.6, O, { name: 'LIESE' }); boot('motor', 618.85, m1 + 4.4, O, { name: 'WINDFANG' }); boot('jolle', 626.72, m1 + 4.7, -O, { name: 'ZUGVOGEL', farbe: ['#22314a', '#8a5f3c'] });
    boot('kajuet', 631.25, m1 + 4.9, -O, { name: 'SONNTAG', licht: true }); boot('kajuet', 630.6, m0 - 1.62, 0, { name: 'HEIMWEH', farbe: ['#1d3f63', '#c9ced1'] });
    boot('schlauch', 616.4, m0 - 1.32, Math.PI, { name: 'PLANSCH' }); boot('motor', 620.72, m0 - 4.6, -O, { name: 'KRÜMEL', farbe: ['#e6d3a3', '#7a2f1c'] }); boot('jolle', 624.88, m0 - 4.9, -O, { name: 'PÜTT', farbe: ['#7a2a2c', '#8a5f3c'] });
    boot('ruder', 611.4, m0 - 0.95, 0.05); boot('ruder', 608.4, m1 + 0.95, 3.1, { farbe: ['#2f6a8a', '#e8dcc0'] });
    // Vorleinen und Heckleinen der kleinen Boote zu den Klampen am Steg
    const y = STEG.y + 0.1; const seil = (p, q, r = 0.014) => { const v = p.map((a, k) => (a + q[k]) / 2); v[1] -= 0.12; T.pipe('holz', p, v, r, 4, rgb('#d9d2c0'), NAH); T.pipe('holz', v, q, r, 4, rgb('#d9d2c0'), NAH); };
    B.at(620, 352); for (const [p, q] of [[[615.3, SEA + 0.75, m1 + 1.9], [616.16, y, m1 + 3]], [[615.4, SEA + 0.75, m1 + 7.1], [616.16, y, m1 + 7]], [[618.2, SEA + 0.72, m1 + 6.2], [617.44, y, m1 + 7]], [[618.25, SEA + 0.8, m1 + 2.6], [617.44, y, m1 + 3]], [[627.35, SEA + 0.75, m1 + 7.4], [628.16, y, m1 + 7]], [[627.3, SEA + 0.75, m1 + 2.2], [628.16, y, m1 + 3]], [[630.0, SEA + 1.02, m1 + 1.6], [629.44, y, m1 + 3]], [[629.98, SEA + 1.02, m1 + 5.8], [629.44, y, m1 + 7]], [[627.3, SEA + 1.0, m0 - 0.36], [626, y, m0 + 0.18]], [[633.2, SEA + 1.25, m0 - 0.84], [631, y, m0 + 0.18]], [[614.2, SEA + 0.6, m0 - 0.6], [614, y, m0 + 0.18]], [[618.6, SEA + 0.55, m0 - 0.42], [620, y, m0 + 0.18]]]) seil(p, q);
  }
  /** Festmacher vom Kutter zu den Pollern; s = +1 Becken, −1 Meer */
  function leinen(x, z, s, kind, vorn) {
    const f = BOOTE[kind].f; const L = BOOTE[kind].M.L / 2;
    const TAU2 = rgb('#c9b07a'); B.at(x, z - s * 2); for (const [a, b] of [[L - 1.3, L + 0.9], [0.6 - L, -L - 0.7], [L - 3.6, 0.2]]) { const zk = s > 0 ? sued(x + b * vorn) - 0.05 : nord(x + b * vorn) + 0.05; const u = f.bei(a, 9); const p = [x + a * vorn, SEA + f.oben(u) + 0.03, z - s * (f.halb(u, 9) - 0.05)]; const q = [x + b * vorn, Y + 0.05, zk]; let v = p; for (let i = 1; i <= 4; i++) { const t = i / 4; const n = [0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * t); n[1] -= Math.sin(t * Math.PI) * 0.35; T.pipe('holz', v, n, 0.028, 5, TAU2, NAH); v = n; } T.pipe('holz', q, [q[0], Y + 0.12, zk - s * 0.55], 0.028, 5, TAU2, NAH); }
  }
}
