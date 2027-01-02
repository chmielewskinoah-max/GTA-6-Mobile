// Form der Boote, ohne Grafik: Rumpflinien und feste Körper (Deck, Bordwand, Steuerhaus …). Daraus baut bootsbau.js
// die Modelle und city/fischerei.js die Hindernisse zum Draufstehen.
// Maße in Metern, y = 0 an der Wasserlinie, z zum Bug, x nach links (backbord).

const klemm = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const weich = (a, b, x) => { const t = klemm((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/**
 * Rumpf: L Länge, B Breite, T Tiefgang, h Bordhöhe, bug/heckauf = zusätzliche Höhe vorn/hinten, heck = Breite des Spiegels (Anteil),
 * rake = so weit fällt der Bug nach vorn aus, breit = Stelle der größten Breite, voll/spitz = Bauchigkeit mittschiffs/am Bug.
 * s = Stelle längs (0 = Heck, 1 = Bug).
 */
export function form(M) {
  const { L, B, T, h, bug, heckauf = 0, heck = 0.85, rake = 1.1, breit = 0.42, voll = 2.7, spitz = 1.18, pow = 2.3, heckrake = 0.22 } = M;
  const oben = (s) => h + bug * Math.max(0, (s - 0.3) / 0.7) ** 2 + heckauf * Math.max(0, (0.3 - s) / 0.3) ** 2;
  const kiel = (s) => -T * (1 - 0.7 * weich(0.8, 1, s)) * (1 - 0.5 * weich(0.16, 0, s));
  const rand = (s) => (B / 2) * (s < breit ? heck + (1 - heck) * Math.sin((s / breit) * Math.PI / 2) ** 0.8 : Math.max(0.012, 1 - ((s - breit) / (1 - breit)) ** pow));
  const v = (s, y) => klemm((y - kiel(s)) / (oben(s) - kiel(s)));
  const halb = (s, y) => { const p = voll + (spitz - voll) * weich(0.5, 1, s); return Math.max(0.012, rand(s) * (1 - (1 - v(s, y)) ** p) ** (1 / p)); };
  const laengs = (s, y) => (s - 0.5) * L - (1 - v(s, y)) ** 1.1 * rake * klemm((s - 0.55) / 0.45) ** 2 + heckrake * (1 - v(s, y)) * klemm((0.25 - s) / 0.25);
  /** Punkt auf der Bordwand, d = nach innen versetzt */
  const punkt = (s, y, seite, d = 0) => [seite * Math.max(0, halb(s, y) - d), y, laengs(s, y)];
  /** Stelle s zu einem z auf Höhe y */
  const bei = (z, y) => { let a = 0; let b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (laengs(m, y) < z) a = m; else b = m; } return (a + b) / 2; };
  /** halbe Breite innen auf Höhe y bei z */
  const breiteBei = (z, y, d = 0) => Math.max(0, halb(bei(z, y), y) - d);
  return { M, oben, kiel, halb, laengs, punkt, bei, breiteBei };
}

/** Alle Boote: Rumpf, Deckshöhe D, Pforten in der Bordwand [z0, z1], feste Körper [x0, x1, z0, z1, y0, y1, Kamera?] über dem Wasser */
export const BOOTE = {
  kutter: {
    M: { L: 12, B: 4.2, T: 0.85, h: 1.26, bug: 1.1, heckauf: 0.2, heck: 0.8, rake: 1.3 }, D: 0.72, pforten: [[-2.95, -1.95]], schwanken: [0.05, 0.012, 0.75],
    haus: { b: 1.1, z0: -1.65, z1: 1.3, h: 2.16, tuer: [0.12, 0.98] },
  },
  krabbe: {
    M: { L: 13.6, B: 4.6, T: 0.95, h: 1.34, bug: 1.4, heckauf: 0.3, heck: 0.78, rake: 1.6 }, D: 0.8, pforten: [[1.25, 2.25]], schwanken: [0.05, 0.011, 0.7],
    haus: { b: 1.2, z0: -4.75, z1: -1.75, h: 2.2, tuer: [-0.98, -0.12] },
  },
  kajuet: {
    M: { L: 7.8, B: 2.8, T: 0.5, h: 0.98, bug: 0.46, heck: 0.9, rake: 1.5, voll: 2.3, spitz: 1.08, pow: 2.5, heckrake: 0.1 }, D: 0.44, pforten: [[-2.35, -1.5]], schwanken: [0.045, 0.02, 0.95],
  },
  schlauch: { M: { L: 5.2, B: 1.5, T: 0.35, h: 0.3, bug: 0.32, heck: 0.94, rake: 0.7, voll: 1.7, spitz: 1.05 }, D: 0.2, schwanken: [0.05, 0.028, 1.2] },
  motor: { M: { L: 5.5, B: 2.15, T: 0.34, h: 0.68, bug: 0.34, heck: 0.9, rake: 1.0, voll: 2.2, spitz: 1.08, heckrake: 0.08 }, D: 0.24, schwanken: [0.045, 0.026, 1.15] },
  jolle: { M: { L: 6.4, B: 2.15, T: 0.42, h: 0.7, bug: 0.32, heckauf: 0.08, heck: 0.66, rake: 1.0, voll: 2.3, spitz: 1.15, heckrake: 0.3 }, D: 0.28, schwanken: [0.045, 0.03, 1.05] },
  ruder: { M: { L: 3.7, B: 1.42, T: 0.16, h: 0.42, bug: 0.2, heckauf: 0.06, heck: 0.7, rake: 0.55, voll: 2.1, spitz: 1.15, heckrake: 0.15 }, D: 0.12, schwanken: [0.04, 0.03, 1.35] },
};
for (const k of Object.keys(BOOTE)) BOOTE[k].f = form(BOOTE[k].M);

const kasten = (x0, x1, z0, z1, y0, y1, e = {}) => ({ P: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, ...e });
const EINBAUTEN = {
  kutter: (D) => [
    ...steuerhaus(BOOTE.kutter.haus, D),
    kasten(-0.12, 0.12, 1.68, 1.92, D, 6.2), kasten(-0.72, 0.72, 2.45, 3.6, D, D + 0.42),
    kasten(-0.62, 0.62, 3.75, 4.15, D, D + 0.62),
    kasten(-1.02, 1.02, -4.85, -3.75, D, D + 1.2),
    kasten(-1.42, -1.22, -5.5, -5.25, D, D + 2.9), kasten(1.22, 1.42, -5.5, -5.25, D, D + 2.9),
    kasten(-1.75, -1.0, 1.6, 2.05, D, D + 0.52),
  ],
  krabbe: (D) => [
    ...steuerhaus(BOOTE.krabbe.haus, D),
    kasten(-0.85, 0.85, -1.4, -0.7, D, D + 0.85),
    kasten(-0.14, 0.14, 0.45, 0.75, D, 7.5),
    kasten(-1.75, -1.0, 0.22, 0.98, D, D + 1.05), kasten(0.95, 1.7, -0.5, 0.95, D, D + 1.1),
    kasten(-0.75, 0.75, 2.8, 3.9, D, D + 0.44), kasten(-0.62, 0.62, 4.25, 4.65, D, D + 0.62), kasten(-1.5, -0.95, 2.5, 3.2, D, D + 0.5), kasten(0.95, 1.5, 2.6, 3.3, D, D + 0.5),
  ],
  kajuet: (D) => [
    kasten(-1.25, 1.25, -3.72, -3.15, D, D + 0.46),
    kasten(-1.2, -0.3, 0.2, 0.72, D, D + 1.02), kasten(0.98, 1.2, 0.2, 0.72, D, D + 1.02),
    kasten(-1.0, -0.45, -0.72, -0.18, D, D + 0.62), kasten(0.55, 1.2, -1.1, 0.2, D, D + 0.46),
    { ...kasten(-1.2, 1.2, -1.55, 0.95, D + 1.98, D + 2.08), oben: true },
  ],
  schlauch: (D) => [kasten(-0.36, 0.36, 0.05, 0.62, D, D + 0.98), kasten(-0.3, 0.3, -0.95, -0.05, D, D + 0.72)],
  motor: (D) => [kasten(-0.9, 0.9, -2.2, -1.62, D, D + 0.42), kasten(-0.75, -0.15, 0.38, 1.1, D, D + 0.62), kasten(0.15, 0.75, 0.38, 1.1, D, D + 0.62), kasten(-0.75, -0.25, -0.52, -0.06, D, D + 0.42), kasten(0.25, 0.75, -0.52, -0.06, D, D + 0.42)],
  jolle: (D) => [kasten(-0.68, 0.68, 0.12, 1.85, D, 1.04), kasten(-0.83, -0.49, -2.65, -0.05, D, D + 0.36), kasten(0.49, 0.83, -2.65, -0.05, D, D + 0.36), kasten(-0.07, 0.07, 0.75, 0.9, D, 7.6)],
  ruder: () => [],
};

/** Wände des Steuerhauses mit offener Tür hinten */
function steuerhaus({ b, z0, z1, h, tuer }, D) {
  const d = 0.08; const o = { cam: true };
  return [
    kasten(-b, b, z1 - 0.42, z1, D, D + 1.0, o), kasten(-b, b, z1 - d, z1, D + 1.0, D + h, o),
    kasten(-b, -b + d, z0, z1, D, D + h, o), kasten(b - d, b, z0, z1, D, D + h, o),
    kasten(-b, tuer[0], z0, z0 + d, D, D + h, o), kasten(tuer[1], b, z0, z0 + d, D, D + h, o),
    { ...kasten(tuer[0], tuer[1], z0, z0 + d, D, D + h, o), blick: true }, // nur für die Kamera: bleibt mit im Steuerhaus
    { ...kasten(-b - 0.12, b + 0.12, z0 - 0.3, z1 + 0.25, D + h, D + h + 0.12, o), oben: true },
  ];
}

/** Feste Körper eines Bootes: [{ P: [[x, z], …], y0, y1, cam?, oben? (Dach), bord? (Bordwand), blick? (hält nur die Kamera auf) }] */
export function festes(kind) {
  const { f, D, pforten = [], M } = BOOTE[kind]; const out = [];
  if (kind === 'schlauch') { // Schläuche statt Bordwand
    const U = [[0.98, -2.75], [1.05, -1], [1.02, 0.6], [0.82, 1.7], [0.42, 2.55], [0, 2.85]];
    out.push({ P: [...U, ...U.slice(0, -1).reverse().map(([x, z]) => [-x, z])], y0: -0.8, y1: D });
    for (const s of [1, -1]) for (let i = 0; i < U.length - 1; i++) { const a = U[i]; const c = U[i + 1]; out.push({ P: [[s * a[0], a[1]], [s * c[0], c[1]], [s * Math.max(0, c[0] - 0.42), c[1] - (i > 2 ? 0.25 : 0)], [s * (a[0] - 0.42), a[1] - (i > 3 ? 0.25 : 0)]], y0: -0.4, y1: 0.56 + i * 0.02, bord: true }); }
    return [...out, ...EINBAUTEN.schlauch(D)];
  }
  const N = kind === 'ruder' ? 6 : 10; const st = Array.from({ length: N + 1 }, (_, i) => 1 - (1 - i / N) ** 1.25);
  // Deck
  const U = st.map((s) => { const p = f.punkt(s, Math.max(D, 0.3), 1); return [p[0], p[2]]; });
  out.push({ P: [...U, ...[...U].reverse().map(([x, z]) => [-x, z])], y0: -0.9, y1: D });
  // Bordwand in Stücken, Pforten bleiben offen
  const d = 0.12;
  const wand = (za, zb) => { // zwei Stellen längs auf der Oberkante
    const sa = f.bei(za, 9); const sb = f.bei(zb, 9); const y = (f.oben(sa) + f.oben(sb)) / 2;
    for (const s of [1, -1]) { const a = f.halb(sa, 9); const c = f.halb(sb, 9); out.push({ P: [[s * a, za], [s * c, zb], [s * Math.max(0, c - d), zb], [s * Math.max(0, a - d), za]], y0: -0.5, y1: y, bord: true }); }
  };
  const Z = [...new Set([...st.map((s) => (s - 0.5) * M.L), ...pforten.flat()])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < Z.length; i++) { const m = (Z[i] + Z[i + 1]) / 2; if (Z[i + 1] - Z[i] > 0.05 && !pforten.some(([a, b]) => m > a && m < b)) wand(Z[i], Z[i + 1]); }
  const hb = f.halb(0, 9); const z0 = -M.L / 2;
  out.push({ P: [[-hb, z0], [hb, z0], [hb, z0 + d], [-hb, z0 + d]], y0: -0.5, y1: f.oben(0), bord: true });
  // geschlossenes Vorschiff, steigt mit der Bordkante an
  const vorschiff = (V, tief) => { for (let i = 0; i + 1 < V.length; i++) { const [za, zb] = [V[i], V[i + 1]]; const a = f.breiteBei(za, 9); const c = f.breiteBei(zb, 9); const y = (f.oben(f.bei(za, 9)) + f.oben(f.bei(zb, 9))) / 2 - tief; out.push({ P: [[-a, za], [a, za], [c, zb], [-c, zb]], y0: -0.5, y1: y }); } };
  if (kind === 'kajuet') { vorschiff([0.72, 1.6, 2.4, 3.1, 3.75], 0.02); out.push(kasten(-0.9, 0.9, 0.72, 2.35, 1.0, 1.42)); }
  if (kind === 'jolle') vorschiff([0.15, 0.9, 1.7, 2.4, 3.0], 0.0);
  if (kind === 'motor') vorschiff([1.1, 1.7, 2.2, 2.6], 0.0);
  return [...out, ...EINBAUTEN[kind](D)];
}
