import { Bau, F, blech, bogen, rund, schale } from './maschinen.js';

// Containerheber (Greifstapler): schwerer Unterwagen mit Zwillingsreifen, Kabine unter dem Ausleger, Teleskoparm,
// zwei Hubzylinder und Greifrahmen für 40-Fuß-Container. Nullpunkt in der Mitte auf dem Boden, z nach vorn, x nach links.

export const GELENK = { y: 4.35, z: -3.5 };                      // Drehpunkt des Auslegers
export const KNIE = 0.75;                                        // so weit hängt der Kopf unter der Achse des Auslegers
export const GREIF = 1.05;                                       // vom Kopfgelenk bis zur Oberkante des Containers
export const ZYL = { x: 0.98, y: 1.5, z: 1.35, s: 5.5, t: 0.5 }; // Hubzylinder: Fuß am Rahmen, oben am Ausleger (s längs, t darunter)
export const ACHSE = { vorn: { z: 2.3, r: 0.86, x: 1.52, w: 0.54 }, hinten: { z: -3.0, r: 0.8, x: 1.28, w: 0.52 } };
export const SITZ = { y: 2.24, z: -0.42 };
const LACK = '#b5321f'; const GELB = '#dca31d'; const S = F.schwarz; const D = F.dunkel; const EISEN = '#34393c'; const BLECH = '#5d6468';
const FELGE = '#d9d4c6';

/** Warnstreifen schräg auf einer ebenen Fläche nach hinten oder vorn (dir −1/+1) */
function warnband(b, x0, x1, y0, y1, z, dir) {
  const h = y1 - y0; const n = Math.round((x1 - x0) / (h * 0.9)); const w = (x1 - x0) / n;
  b.kiste(x1 - x0, h, 0.012, (x0 + x1) / 2, (y0 + y1) / 2, z, GELB, 'lack');
  for (let i = 0; i < n; i++) { const x = x0 + i * w; b.add(schale([{ z: z + dir * 0.002, P: [[x, y0], [x + w * 0.5, y0], [x + w, y1], [x + w * 0.5, y1]] }, { z: z + dir * 0.009, P: [[x, y0], [x + w * 0.5, y0], [x + w, y1], [x + w * 0.5, y1]] }]), S, 'lack'); }
}

/** Geländer aus Rohr: Punkte [x, z], Höhe über y */
function gelaender(b, P, y, h = 0.95) {
  const c = GELB;
  for (const [x, z] of P) b.stab([x, y, z], [x, y + h, z], 0.02, c, 'lack', 7);
  for (let i = 0; i + 1 < P.length; i++) for (const k of [1, 0.52]) b.stab([P[i][0], y + h * k, P[i][1]], [P[i + 1][0], y + h * k, P[i + 1][1]], 0.019, c, 'lack', 7);
}

function unterwagen(b) {
  const fein = b.fein; const V = ACHSE.vorn; const H = ACHSE.hinten;
  // Rahmen: zwei Kastenträger, Querträger, Achsen
  b.beide((s) => {
    b.add(schale([[-4.2, 0.95, 1.6], [-3.7, 1.2, 1.7], [-2.2, 1.15, 1.7], [-1.7, 0.78, 1.62], [1.3, 0.72, 1.62], [2.0, 0.98, 1.66], [2.9, 1.05, 1.6], [3.12, 1.2, 1.5]].map(([z, y0, y1]) => ({ z, P: rund(0.3, 0.3, y0, y1, 0.03, 0.03, 1, s * 0.78) }))), LACK, 'lack');
    b.rolle(0.3, 0.44, 'x', s * 0.98, V.r, V.z, EISEN, 'matt', 18); b.rolle(0.2, 0.5, 'x', s * 0.86, H.r, H.z, EISEN, 'matt', 16);
  });
  for (const [z, y] of [[2.85, 1.3], [1.0, 1.15], [-1.4, 1.2], [-4.0, 1.3]]) b.kiste(1.3, 0.34, 0.24, 0, y, z, LACK, 'lack');
  b.rolle(0.34, 0.7, 'z', 0, V.r, V.z - 0.1, EISEN, 'matt', 18); b.stab([0, 0.9, 1.9], [0, 1.2, -1.6], 0.06, BLECH, 'stahl', 10);
  // Tanks an den Seiten: Diesel links, Hydrauliköl rechts, mit Stufen und Leiter
  b.beide((s) => {
    b.add(schale([[-1.75, 0.96], [-1.7, 1], [0.95, 1], [1.0, 0.96]].map(([z, k]) => ({ z, P: rund(0.62 * k, 0.62 * k, 1.1 - 0.5 * k, 1.1 + 0.5 * k, 0.09, 0.09, 3, s * 1.27) }))), s > 0 ? D : LACK, s > 0 ? 'matt' : 'lack');
    for (const z of [-1.2, 0.45]) b.add(schale([z - 0.04, z + 0.04].map((q) => ({ z: q, P: rund(0.65, 0.65, 0.585, 1.615, 0.1, 0.1, 3, s * 1.27) }))), BLECH, 'stahl');
    b.rolle(0.07, 0.07, 'y', s * 1.3, 1.62, s > 0 ? 0.1 : -0.3, s > 0 ? S : F.rot, 'plastik', 14);
    if (fein) b.weich(0.02, 0.3, 0.08, 0.01, s * 1.585, 1.2, -0.4, F.birne, 'plastik').kiste(0.022, 0.18, 0.05, s * 1.588, 1.14, -0.4, s > 0 ? '#c98a2a' : '#7a2f1c', 'plastik'); // Schauglas
    // Laufbleche neben der Kabine
    b.weich(0.9, 0.05, 3.1, 0.015, s * 1.18, 1.69, -0.28, BLECH, 'stahl');
    if (fein) for (let i = 0; i < 24; i++) for (let k = 0; k < 5; k++) b.kiste(0.1, 0.007, 0.022, s * 1.18 + (k - 2) * 0.17, 1.718, -1.72 + i * 0.125, '#6e767a', 'stahl', 0, (i + k) % 2 ? 0.7 : -0.7);
    // Aufstieg: drei Stufen vor dem Hinterrad, Handläufe
    for (let i = 0; i < 3; i++) { b.weich(0.3, 0.04, 0.5, 0.012, s * (1.72 - i * 0.02), 0.5 + i * 0.4, -1.45, BLECH, 'stahl'); if (fein) for (let k = 0; k < 4; k++) b.kiste(0.26, 0.01, 0.02, s * (1.72 - i * 0.02), 0.524 + i * 0.4, -1.62 + k * 0.115, GELB, 'stahl'); }
    for (const z of [-1.72, -1.18]) { b.kiste(0.035, 0.95, 0.05, s * 1.6, 1.0, z, D, 'stahl'); b.rohr([[s * 1.62, 1.1, z], [s * 1.68, 1.5, z], [s * 1.6, 2.2, z], [s * 1.6, 2.62, z]], 0.019, GELB, 'lack', 7); }
    gelaender(b, [[s * 1.6, -1.1], [s * 1.6, -0.2], [s * 1.6, 0.75]], 1.7);
    // Kotflügel vorn über den Zwillingsreifen, Schmutzfänger, Warnkante, Scheinwerfer
    b.add(blech(bogen(V.r, V.z, V.r + 0.14, 0.12, 2.75, 12), s * 1.52 - 0.6, s * 1.52 + 0.6, 0.045), LACK, 'lack');
    b.weich(1.18, 0.05, 0.05, 0.015, s * 1.52, V.r + 0.12, V.z + 1.0, GELB, 'lack'); b.kiste(1.12, 0.5, 0.02, s * 1.52, 0.86, V.z - 1.0, S, 'gummi');
    b.weich(0.3, 0.2, 0.14, 0.04, s * 1.86, 1.96, 2.72, D, 'plastik'); b.rolle(0.075, 0.02, 'z', s * 1.79, 1.96, 2.795, F.birne, 'licht', 18); b.kiste(0.08, 0.12, 0.02, s * 1.95, 1.96, 2.79, F.amber, 'sanft');
    b.kiste(0.05, 0.2, 0.05, s * 1.86, 1.86, 2.7, D, 'stahl');
    // Kotflügel hinten
    b.add(blech(bogen(H.r, H.z, H.r + 0.1, 0.5, 2.4, 8), s * 1.28 - 0.3, s * 1.28 + 0.36, 0.035), LACK, 'lack');
  });
  // Motorhaube mit Lüftungsschlitzen, Luftfilter, Auspuff
  b.add(schale([[-3.55, 1.62], [-3.5, 1.7], [-1.72, 1.7], [-1.62, 1.6]].map(([z, w]) => ({ z, P: rund(w, w * 0.94, 1.55, 2.62, 0.05, 0.12, 3) }))), LACK, 'lack');
  if (fein) b.beide((s) => { for (const z of [-3.0, -2.2]) { b.weich(0.02, 0.6, 0.66, 0.01, s * 0.835, 2.1, z, S, 'plastik', 0, 0, s * 0.05); for (let i = 0; i < 9; i++) b.kiste(0.03, 0.022, 0.6, s * (0.85 - i * 0.003), 1.86 + i * 0.062, z, '#8f2718', 'lack', 0, 0, s * 0.5); } for (const z of [-3.38, -2.6, -1.82]) b.kiste(0.02, 0.07, 0.05, s * 0.84, 1.72, z, F.chrom, 'chrom'); });
  b.weich(1.2, 0.03, 0.6, 0.01, 0, 2.625, -2.1, S, 'plastik'); if (fein) for (let i = 0; i < 8; i++) b.kiste(1.1, 0.016, 0.03, 0, 2.645, -2.34 + i * 0.07, BLECH, 'stahl');
  b.dreh([[0.05, 0], [0.13, 0.03], [0.14, 0.1], [0.14, 0.72], [0.12, 0.78], [0.07, 0.82], [0.065, 1.4], [0.075, 1.42]], 'y', -1.0, 1.95, -1.95, '#8d8a84', 'stahl', 18);
  if (fein) { for (let i = 0; i < 7; i++) b.dreh([[0.15, 0], [0.155, 0.01], [0.155, 0.03], [0.15, 0.04]], 'y', -1.0, 2.1 + i * 0.07, -1.95, BLECH, 'stahl', 16); b.kiste(0.12, 0.012, 0.14, -1.0, 3.4, -1.99, BLECH, 'stahl', -0.7); }
  b.dreh([[0.02, 0], [0.16, 0.02], [0.17, 0.06], [0.17, 0.42], [0.12, 0.46], [0.1, 0.62], [0.17, 0.66], [0.17, 0.74], [0.02, 0.8]], 'y', 1.02, 1.72, -2.05, S, 'plastik', 18);
  // Gegengewicht: gegossen, hinten rund, mit Rückleuchten, Warnband und Kühlergitter
  const gg = (z, w, y0, y1, r) => ({ z, P: rund(w, w * 0.96, y0, y1, r, r, 4) });
  b.add(schale([gg(-4.86, 2.5, 0.95, 2.22, 0.14), gg(-4.82, 2.82, 0.86, 2.32, 0.16), gg(-4.68, 3.1, 0.78, 2.4, 0.16), gg(-4.4, 3.2, 0.75, 2.45, 0.14), gg(-3.75, 3.2, 1.75, 2.45, 0.1), gg(-3.7, 3.1, 1.8, 2.4, 0.1)], { knick: 0.7 }), LACK, 'lack');
  warnband(b, -1.2, 1.2, 0.98, 1.2, -4.862, -1);
  b.weich(1.5, 0.62, 0.05, 0.03, 0, 1.76, -4.86, S, 'plastik'); if (fein) { for (let i = 0; i < 10; i++) b.kiste(1.4, 0.018, 0.03, 0, 1.49 + i * 0.06, -4.888, EISEN, 'stahl', 0.5); for (let i = 0; i < 5; i++) b.kiste(0.02, 0.6, 0.02, -0.56 + i * 0.28, 1.76, -4.895, EISEN, 'stahl'); }
  b.beide((s) => {
    b.weich(0.16, 0.44, 0.05, 0.02, s * 1.0, 1.76, -4.858, S, 'plastik'); for (const [y, c, st] of [[1.9, F.rot, 'licht'], [1.76, F.amber, 'sanft'], [1.62, F.birne, 'sanft']]) b.weich(0.11, 0.1, 0.03, 0.015, s * 1.0, y, -4.884, c, st);
    b.rohr([[s * 0.85, 2.44, -4.5], [s * 0.85, 2.6, -4.5], [s * 0.6, 2.6, -4.5], [s * 0.6, 2.44, -4.5]], 0.03, EISEN, 'stahl', 8); // Hebeösen
    b.weich(0.16, 0.12, 0.1, 0.03, s * 1.2, 2.52, -4.62, S, 'plastik'); b.rolle(0.05, 0.02, 'z', s * 1.2, 2.52, -4.68, F.birne, 'licht', 14);
  });
  b.rolle(0.05, 0.22, 'y', 0, 0.82, -4.78, BLECH, 'stahl', 12); b.weich(0.4, 0.07, 0.3, 0.02, 0, 0.78, -4.7, EISEN, 'matt');

  // Lagerbock des Auslegers: zwei kräftige Bleche mit Versteifung, Bolzen
  b.beide((s) => {
    const X = s * 0.66;
    b.add(platte(X - 0.06, X + 0.06, [[-4.35, 2.3], [-2.55, 2.3], [-3.02, 3.9], [-3.1, 4.5], [-3.3, 4.75], [-3.7, 4.75], [-3.92, 4.5], [-4.0, 4.0]]), LACK, 'lack');
    b.add(platte(X + s * 0.06 - 0.05, X + s * 0.06 + 0.05, bogen(GELENK.y, GELENK.z, 0.3, 0, Math.PI * 2 * 15 / 16, 15).map(([y, z]) => [z, y])), LACK, 'lack');
    b.rolle(0.15, 0.16, 'x', X + s * 0.13, GELENK.y, GELENK.z, F.chrom, 'stahl', 18); if (fein) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.rolle(0.022, 0.03, 'x', X + s * 0.215, GELENK.y + Math.sin(a) * 0.1, GELENK.z + Math.cos(a) * 0.1, D, 'stahl', 6); }
    b.kiste(0.16, 1.5, 0.05, X + s * 0.08, 3.1, -3.95, LACK, 'lack', -0.1);
    // Fuß der Hubzylinder
    for (const k of [-0.17, 0.17]) b.add(platte(s * ZYL.x + k - 0.03, s * ZYL.x + k + 0.03, [[ZYL.z - 0.3, 1.2], [ZYL.z + 0.3, 1.2], [ZYL.z + 0.15, ZYL.y + 0.12], [ZYL.z, ZYL.y + 0.2], [ZYL.z - 0.15, ZYL.y + 0.12]]), LACK, 'lack');
    b.rolle(0.075, 0.46, 'x', s * ZYL.x, ZYL.y, ZYL.z, F.chrom, 'stahl', 14);
    // Schläuche vom Ventilblock zum Zylinder und zum Ausleger
    for (let i = 0; i < 2; i++) b.rohr([[s * (0.5 + i * 0.06), 1.75, 1.0], [s * (0.6 + i * 0.06), 1.95, 1.15], [s * (0.78 + i * 0.05), 1.9, 1.25], [s * (0.86 + i * 0.05), 1.72, 1.32]], 0.022, S, 'gummi', 6);
    b.rohr([[s * 0.4, 2.62, -3.0], [s * 0.42, 3.4, -3.2], [s * 0.46, 4.0, -3.0], [s * 0.45, 4.3, -2.75]], 0.026, S, 'gummi', 6);
  });
  b.kiste(1.3, 0.3, 0.12, 0, 2.62, -4.1, LACK, 'lack'); b.weich(0.5, 0.26, 0.4, 0.03, 0, 1.78, 1.05, EISEN, 'stahl');
  // Rundumleuchte und Kamera auf dem Lagerbock, Feuerlöscher am Laufblech
  b.rolle(0.07, 0.05, 'y', 0.95, 2.72, -3.9, S, 'plastik', 14); b.stab([0.95, 2.4, -3.9], [0.95, 2.72, -3.9], 0.03, D, 'stahl', 8); b.dreh([[0.065, 0], [0.063, 0.1], [0.045, 0.15], [0.001, 0.16]], 'y', 0.95, 2.745, -3.9, F.amber, 'licht', 18);
  b.dreh([[0.001, 0], [0.075, 0.01], [0.08, 0.04], [0.08, 0.4], [0.05, 0.46], [0.025, 0.48], [0.025, 0.54], [0.001, 0.55]], 'y', -1.45, 1.73, -1.5, F.rot, 'lack', 14);
}

/** Blech mit Umriss P = [[z, y], …] zwischen x0 und x1 */
function platte(x0, x1, P) {
  const g = schale([{ z: 0, P: P.map(([z, y]) => [z, y]) }, { z: x1 - x0, P: P.map(([z, y]) => [z, y]) }], { knick: 0.5 });
  // (z, y, x) → (x, y, z): Achsen tauschen
  g.rotateY(-Math.PI / 2);
  return g.translate(x1, 0, 0);
}

function kabine(b) {
  const fein = b.fein; const Y0 = 1.72; const Y1 = 3.6; const X = 0.72; const X1 = 0.68;
  const vorn = (y) => (y < 2.2 ? 0.55 + (y - Y0) * 0.52 : 0.8 - (y - 2.2) * 0.12); const hint = (y) => -1.12 + (y - Y0) * 0.05;
  const x = (y) => X + ((X1 - X) * (y - Y0)) / (Y1 - Y0);
  // Boden, Rückwand unten, Türunterteile, Dach mit Fenster
  b.weich(1.5, 0.08, 1.75, 0.03, 0, Y0 + 0.02, -0.28, D, 'matt'); b.kiste(1.36, 0.02, 1.5, 0, Y0 + 0.07, -0.25, '#26282a', 'gummi');
  b.weich(1.4, 0.72, 0.06, 0.02, 0, Y0 + 0.38, hint(2.1), F.weiss, 'lack');
  b.weich(1.44, 0.09, 1.86, 0.04, 0, Y1 + 0.02, -0.22, F.weiss, 'lack'); b.weich(0.86, 0.02, 0.8, 0.008, 0, Y1 + 0.066, 0.05, '#1b262b', 'chrom');
  if (fein) for (let i = 0; i < 6; i++) b.stab([-0.4 + i * 0.16, Y1 + 0.1, -0.36], [-0.4 + i * 0.16, Y1 + 0.1, 0.46], 0.012, S, 'stahl', 6);
  b.beide((s) => {
    const P = (y, z) => [s * x(y), y, z];
    b.stab(P(Y0, vorn(Y0)), P(2.2, vorn(2.2)), 0.035, S, 'lack'); b.stab(P(2.2, vorn(2.2)), P(Y1, vorn(Y1)), 0.035, S, 'lack'); b.stab(P(Y0, hint(Y0)), P(Y1, hint(Y1)), 0.04, S, 'lack'); b.stab(P(Y0, -0.62), P(Y1, -0.6), 0.026, S, 'lack');
    b.stab(P(Y1 - 0.02, hint(Y1)), P(Y1 - 0.02, vorn(Y1)), 0.035, S, 'lack'); b.stab(P(Y0 + 0.05, hint(Y0)), P(Y0 + 0.05, vorn(Y0)), 0.035, S, 'lack');
    b.weich(0.04, 0.4, 1.1, 0.012, s * 0.712, Y0 + 0.27, -0.04, F.weiss, 'lack'); b.weich(0.045, 0.03, 1.2, 0.01, s * 0.712, Y0 + 0.48, -0.03, S, 'gummi');
    const q = (y, z) => [s * (x(y) + 0.004), y, z]; const flaeche = (za, zb, y0, y1) => { const A = [q(y0, za(y0)), q(y0, zb(y0)), q(y1, zb(y1)), q(y1, za(y1))]; b.scheibe(...(s > 0 ? A : [A[1], A[0], A[3], A[2]])); };
    flaeche(() => -0.6, vorn, Y0 + 0.5, 2.2); flaeche(() => -0.6, vorn, 2.2, Y1 - 0.03); flaeche(hint, () => -0.62, Y0 + 0.06, Y1 - 0.03);
    // Türgriff, Haltestange, Spiegel
    b.weich(0.045, 0.04, 0.16, 0.012, s * 0.745, Y0 + 0.4, -0.45, F.chrom, 'chrom'); b.rohr([[s * 0.72, 2.3, -0.7], [s * 0.78, 2.32, -0.7], [s * 0.77, 3.0, -0.69], [s * 0.71, 3.02, -0.69]], 0.016, GELB, 'lack', 7);
    b.rohr([[s * 0.68, 3.42, 0.55], [s * 0.95, 3.4, 0.75], [s * 1.02, 3.3, 0.8]], 0.014, S, 'stahl', 6); b.weich(0.24, 0.36, 0.05, 0.03, s * 1.08, 3.12, 0.8, S, 'plastik', 0, s * 0.25); b.kiste(0.2, 0.31, 0.006, s * 1.075, 3.12, 0.772, '#aebfc8', 'chrom', 0, s * 0.25);
    // Arbeitsscheinwerfer am Dach
    b.weich(0.18, 0.12, 0.1, 0.03, s * 0.56, Y1 + 0.12, 0.66, S, 'plastik'); b.kiste(0.14, 0.085, 0.012, s * 0.56, Y1 + 0.12, 0.712, F.birne, 'licht');
    b.weich(0.18, 0.12, 0.1, 0.03, s * 0.56, Y1 + 0.12, -1.06, S, 'plastik'); b.kiste(0.14, 0.085, 0.012, s * 0.56, Y1 + 0.12, -1.114, F.birne, 'licht');
  });
  const w = (y) => x(y) - 0.02;
  b.scheibe([-w(1.8), 1.8, vorn(1.8)], [w(1.8), 1.8, vorn(1.8)], [w(2.2), 2.2, vorn(2.2)], [-w(2.2), 2.2, vorn(2.2)]); b.scheibe([-w(2.2), 2.2, vorn(2.2)], [w(2.2), 2.2, vorn(2.2)], [w(3.47), 3.47, vorn(3.47)], [-w(3.47), 3.47, vorn(3.47)]);
  b.scheibe([w(2.5), 2.5, hint(2.5)], [-w(2.5), 2.5, hint(2.5)], [-w(3.47), 3.47, hint(3.47)], [w(3.47), 3.47, hint(3.47)]);
  b.stab([-x(2.2), 2.2, vorn(2.2)], [x(2.2), 2.2, vorn(2.2)], 0.022, S, 'lack'); b.stab([-X1, Y1 - 0.02, vorn(Y1)], [X1, Y1 - 0.02, vorn(Y1)], 0.035, S, 'lack'); b.stab([-X1, Y1 - 0.02, hint(Y1)], [X1, Y1 - 0.02, hint(Y1)], 0.035, S, 'lack');
  // Wischer, Klimagerät, Antenne
  b.weich(0.16, 0.08, 0.06, 0.02, 0.12, 2.25, vorn(2.25) + 0.03, S, 'plastik'); b.stab([0.12, 2.27, vorn(2.27) + 0.05], [-0.15, 2.75, vorn(2.75) + 0.04], 0.009, S, 'plastik', 5); b.stab([-0.02, 2.4, vorn(2.4) + 0.02], [-0.26, 3.08, vorn(3.08) + 0.02], 0.011, S, 'gummi');
  b.weich(0.8, 0.4, 0.24, 0.04, 0, 2.02, hint(2.0) - 0.16, F.weiss, 'lack'); if (fein) for (let i = 0; i < 6; i++) b.kiste(0.6, 0.016, 0.02, 0, 1.9 + i * 0.045, hint(2) - 0.285, S, 'plastik');
  b.stab([0.6, Y1 + 0.06, -0.95], [0.62, Y1 + 0.3, -1.05], 0.006, S, 'plastik', 4);
  // Innen: Sitz auf Federung, Lenkrad, Pult, Bildschirme, Steuerhebel an der rechten Lehne, Pedale
  b.weich(0.42, 0.14, 0.4, 0.03, 0, Y0 + 0.13, SITZ.z, S, 'gummi'); if (fein) for (let i = 0; i < 4; i++) b.weich(0.46, 0.022, 0.43, 0.008, 0, Y0 + 0.21 + i * 0.045, SITZ.z, D, 'gummi');
  b.weich(0.44, 0.06, 0.44, 0.02, 0, SITZ.y - 0.14, SITZ.z, D, 'plastik'); b.sitz(0, SITZ.y, SITZ.z, '#2b3338', { gurt: '#d8481f' });
  b.beide((s) => { b.weich(0.1, 0.06, 0.38, 0.025, s * 0.33, SITZ.y + 0.2, SITZ.z + 0.06, S, 'leder'); b.kiste(0.04, 0.22, 0.06, s * 0.33, SITZ.y + 0.08, SITZ.z - 0.1, D, 'plastik'); });
  b.weich(0.15, 0.08, 0.2, 0.03, -0.34, SITZ.y + 0.2, SITZ.z + 0.32, D, 'plastik'); b.stab([-0.34, SITZ.y + 0.22, SITZ.z + 0.33], [-0.34, SITZ.y + 0.32, SITZ.z + 0.35], 0.014, S, 'plastik', 8); b.weich(0.05, 0.12, 0.05, 0.02, -0.34, SITZ.y + 0.37, SITZ.z + 0.355, S, 'gummi', 0.15); b.rolle(0.01, 0.012, 'y', -0.34, SITZ.y + 0.435, SITZ.z + 0.365, F.rot, 'plastik', 8);
  b.stab([0, Y0 + 0.06, 0.5], [0, 2.44, 0.12], 0.045, S, 'plastik', 10); b.lenkrad(0, 2.52, 0.04, 0.19, 0.42);
  b.weich(0.62, 0.16, 0.16, 0.04, 0, 2.26, 0.44, S, 'plastik', -0.3); b.weich(0.34, 0.2, 0.03, 0.02, -0.44, 2.52, 0.5, S, 'plastik', -0.15, 0.5); b.kiste(0.3, 0.165, 0.006, -0.432, 2.522, 0.482, '#6fb6c9', 'sanft', -0.15, 0.5);
  b.stab([-0.5, 2.0, 0.55], [-0.45, 2.45, 0.52], 0.014, S, 'stahl', 6); b.weich(0.2, 0.14, 0.03, 0.015, 0.46, 3.2, 0.5, S, 'plastik', 0.15, -0.5); b.kiste(0.17, 0.11, 0.006, 0.452, 3.2, 0.482, '#8fc79a', 'sanft', 0.15, -0.5);
  b.beide((s) => b.weich(0.1, 0.02, 0.16, 0.006, s * 0.13 - 0.02, Y0 + 0.13, 0.36, S, 'gummi', -0.6));
  if (fein) { b.rolle(0.04, 0.1, 'y', 0.5, 2.24, 0.2, '#e8e2d2', 'plastik', 12); b.weich(0.2, 0.28, 0.015, 0.006, 0.6, 2.35, -0.95, '#d9c79a', 'matt', 0, 0.3); }
}

/** Ausleger, äußerer Kasten: Nullpunkt im Drehpunkt, z nach vorn längs des Arms */
function ausleger(b) {
  const fein = b.fein; const q = (z, w, y0, y1) => ({ z, P: rund(w, w, y0, y1, 0.035, 0.035, 1) });
  b.add(schale([q(-0.42, 0.62, -0.2, 0.2), q(-0.3, 0.72, -0.34, 0.34), q(0.6, 0.84, -0.42, 0.46), q(3.4, 0.86, -0.5, 0.5), q(6.0, 0.86, -0.5, 0.5), q(7.7, 0.84, -0.44, 0.48)], { vorn: false }), LACK, 'lack');
  b.add(schale([[7.52, 0], [7.56, 0.04], [7.86, 0.04], [7.9, 0]].map(([z, d]) => q(z, 0.9 + d, -0.49 - d / 2, 0.53 + d / 2)), { vorn: false, hinten: false }), '#8f2718', 'lack'); b.add(schale([q(7.88, 0.88, -0.48, 0.52), q(7.9, 0.88, -0.48, 0.52)]), S, 'matt');
  b.beide((s) => {
    b.rolle(0.26, 0.1, 'x', s * 0.4, 0, 0, LACK, 'lack', 22);
    // Auge der Hubzylinder: Querrohr unter dem Arm
    b.add(platte(s * 0.45 - 0.03, s * 0.45 + 0.03, [[ZYL.s - 0.75, -0.3], [ZYL.s + 0.75, -0.3], [ZYL.s + 0.2, -ZYL.t - 0.2], [ZYL.s - 0.2, -ZYL.t - 0.2]]), LACK, 'lack');
    if (fein) { b.kiste(0.02, 0.05, 6.6, s * 0.435, 0.36, 4.0, '#8f2718', 'lack'); b.kiste(0.02, 0.05, 6.6, s * 0.435, -0.36, 4.0, '#8f2718', 'lack'); for (const z of [1.0, 2.6, 4.2, 6.6]) b.kiste(0.022, 0.72, 0.05, s * 0.435, 0, z, '#8f2718', 'lack'); }
    // Leitungen oben auf dem Arm
    for (let i = 0; i < 2; i++) b.rohr([[s * (0.18 + i * 0.07), 0.3, -0.45], [s * (0.18 + i * 0.07), 0.53, 0.1], [s * (0.18 + i * 0.07), 0.545, 1.0], [s * (0.18 + i * 0.07), 0.545, 4.0], [s * (0.18 + i * 0.07), 0.53, 7.0]], 0.02, i ? S : BLECH, i ? 'gummi' : 'stahl', 6);
    b.weich(0.1, 0.12, 0.16, 0.03, s * 0.5, -0.3, 7.0, S, 'plastik'); b.rolle(0.045, 0.015, 'z', s * 0.5, -0.3, 7.085, F.birne, 'licht', 14);
  });
  b.rolle(0.09, 2.3, 'x', 0, -ZYL.t, ZYL.s, EISEN, 'stahl', 16);
  if (fein) for (let i = 0; i < 7; i++) b.kiste(0.36, 0.03, 0.06, 0, 0.53, 0.6 + i * 1.0, D, 'stahl'); // Halter der Leitungen
  // Kabelkette, die beim Ausfahren mitläuft (Kasten oben)
  b.weich(0.2, 0.1, 5.4, 0.02, 0, 0.56, 4.7, D, 'plastik'); if (fein) for (let i = 0; i < 34; i++) b.kiste(0.21, 0.105, 0.03, 0, 0.56, 2.1 + i * 0.155, S, 'plastik');
}

/** innerer Arm mit abgeknicktem Kopf: Nullpunkt = Stelle über dem Kopfgelenk auf der Achse */
function innenarm(b) {
  const q = (z, w, y0, y1) => ({ z, P: rund(w, w, y0, y1, 0.03, 0.03, 1) });
  b.add(schale([q(-7.0, 0.66, -0.37, 0.4), q(-0.75, 0.66, -0.37, 0.4), q(-0.45, 0.68, -0.4, 0.4)]), GELB, 'lack');
  b.add(schale([{ z: -0.5, P: [[-0.36, -0.42], [0.36, -0.42], [0.36, 0.42], [-0.36, 0.42]] }, { z: 0.0, P: [[-0.36, -0.62, -0.28], [0.36, -0.62, -0.28], [0.36, 0.3], [-0.36, 0.3]] }, { z: 0.24, P: [[-0.34, -0.62, 0.2], [0.34, -0.62, 0.2], [0.34, -0.06], [-0.34, -0.06]] }], { knick: 0.4 }), GELB, 'lack');
  b.beide((s) => { b.add(platte(s * 0.27 - 0.05, s * 0.27 + 0.05, [[-0.3, -0.5], [0.24, -0.5], [0.2, -KNIE - 0.02], [0.1, -KNIE - 0.17], [-0.1, -KNIE - 0.17], [-0.2, -KNIE - 0.02]]), GELB, 'lack'); b.rolle(0.11, 0.06, 'x', s * 0.35, -KNIE, 0, F.chrom, 'stahl', 16); });
  b.beide((s) => { b.rohr([[s * 0.3, 0.44, -1.2], [s * 0.32, 0.5, -0.5], [s * 0.36, 0.3, 0.12], [s * 0.36, -0.3, 0.42], [s * 0.3, -0.95, 0.35], [s * 0.22, -1.2, 0.2]], 0.026, S, 'gummi', 6); b.rohr([[s * 0.2, 0.44, -1.2], [s * 0.22, 0.52, -0.5], [s * 0.26, 0.36, 0.2], [s * 0.26, -0.3, 0.52], [s * 0.2, -0.95, 0.42], [s * 0.14, -1.2, 0.24]], 0.022, S, 'gummi', 6); });
}

/** Greifrahmen, hängt immer waagerecht: Nullpunkt im Kopfgelenk, unten (−GREIF) sitzen die Verriegelungen auf dem Container */
function greifer(b) {
  const fein = b.fein; const G = -GREIF; const L = 12.19 / 2 - 0.1; const W = 1.13;
  b.rolle(0.09, 0.44, 'x', 0, 0, 0, EISEN, 'stahl', 14); b.weich(0.4, 0.3, 0.36, 0.05, 0, -0.14, 0, GELB, 'lack');
  // Dämpfer, Drehkranz, Drehmotor
  b.beide((s) => { b.stab([0, 0.02, s * 0.16], [0, -0.32, s * 0.55], 0.045, EISEN, 'lack', 10); b.stab([0, -0.2, s * 0.4], [0, -0.36, s * 0.6], 0.028, F.chrom, 'chrom', 8); });
  b.dreh([[0.001, 0], [0.62, 0], [0.64, 0.02], [0.64, 0.09], [0.6, 0.11], [0.5, 0.12], [0.46, 0.2], [0.001, 0.2]], 'y', 0, -0.5, 0, EISEN, 'stahl', 30); if (fein) for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; b.rolle(0.02, 0.03, 'y', Math.cos(a) * 0.55, -0.385, Math.sin(a) * 0.55, F.chrom, 'chrom', 6); }
  b.rolle(0.09, 0.3, 'y', 0.36, -0.22, 0.3, D, 'lack', 12);
  // Mittelkasten mit Hydraulikblock, Lampen und Laufgitter
  b.weich(2.6, 0.26, 1.3, 0.04, 0, -0.62, 0, GELB, 'lack'); b.weich(0.8, 0.22, 0.4, 0.03, 0.8, -0.42, 0.25, D, 'plastik'); b.weich(0.5, 0.2, 0.34, 0.03, -0.85, -0.42, -0.2, BLECH, 'stahl');
  // Teleskopträger zu beiden Seiten
  for (const z of [-0.32, 0.32]) { b.weich(7.2, 0.3, 0.3, 0.025, 0, -0.75, z, GELB, 'lack'); b.kiste(2 * L, 0.2, 0.2, 0, -0.76, z, '#c08c17', 'lack'); }
  b.beide((s) => {
    for (const z of [-0.32, 0.32]) b.kiste(0.08, 0.34, 0.34, s * 3.58, -0.75, z, D, 'lack');
    // Endträger mit Verriegelungen in den vier Ecken, Führungsklappen
    b.weich(0.3, 0.26, 2 * W + 0.22, 0.03, s * L, -0.8, 0, GELB, 'lack'); if (fein) b.weich(0.31, 0.1, 0.5, 0.01, s * L, -0.8, 0, S, 'lack');
    for (const z of [-1, 1]) {
      b.weich(0.2, 0.2, 0.2, 0.02, s * L, G + 0.1, z * W, EISEN, 'stahl'); b.dreh([[0.001, 0], [0.03, 0.02], [0.045, 0.06], [0.03, 0.08], [0.03, 0.14]], 'y', s * L, G - 0.07, z * W, F.chrom, 'stahl', 10);
      b.weich(0.03, 0.34, 0.2, 0.01, s * (L + 0.17), G + 0.06, z * (W - 0.1), F.rot, 'lack', 0, 0, s * 0.25);
      b.rohr([[s * (L - 0.1), -0.62, z * 0.5], [s * (L - 0.05), -0.6, z * 0.8], [s * L, -0.72, z * (W - 0.05)]], 0.015, S, 'gummi', 5);
    }
    // Schläuche und Zylinder zum Ausfahren, Leuchte
    b.stab([s * 0.9, -0.6, 0], [s * 3.6, -0.68, 0], 0.05, EISEN, 'lack', 10); b.stab([s * 3.6, -0.68, 0], [s * (L - 0.15), -0.74, 0], 0.03, F.chrom, 'chrom', 8);
    b.rohr([[s * 0.4, -0.45, 0.12], [s * 1.2, -0.4, 0.1], [s * 2.2, -0.5, 0.12], [s * 3.5, -0.56, 0.1]], 0.018, S, 'gummi', 5);
    b.weich(0.2, 0.1, 0.12, 0.02, s * 2.8, -0.55, -0.42, S, 'plastik'); b.kiste(0.15, 0.012, 0.08, s * 2.8, -0.606, -0.42, F.birne, 'licht');
    if (fein) for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { const x = s * (1.55 + i * 0.32); b.add(schale([0.468, 0.477].map((z) => ({ z: q * z, P: [[x - 0.13, -0.89], [x + 0.02, -0.89], [x + 0.13, -0.61], [x - 0.02, -0.61]] }))), S, 'lack'); }
  });
}

const eins = (fn, fein = true) => { const b = new Bau(fein); fn(b); return b.fertig(); };
const alles = (b) => { unterwagen(b); kabine(b); };

/** Hubzylinder: Rohr (Nullpunkt unten) und Stange (Nullpunkt oben), beide längs +y bzw. −y */
const ROHR = 2.36; const STANGE = 2.75;
function rohre(b) { b.beide((s) => { b.rolle(0.13, 0.24, 'x', s * ZYL.x, 0, 0, EISEN, 'stahl', 16); b.dreh([[0.1, 0.06], [0.155, 0.12], [0.155, ROHR - 0.12], [0.175, ROHR - 0.1], [0.175, ROHR], [0.1, ROHR + 0.02]], 'y', s * ZYL.x, 0, 0, D, 'lack', 20); b.rohr([[s * (ZYL.x + 0.17), 0.3, 0], [s * (ZYL.x + 0.19), 0.6, 0], [s * (ZYL.x + 0.19), 1.9, 0], [s * (ZYL.x + 0.17), 2.15, 0]], 0.018, BLECH, 'stahl', 6); }); }
function stangen(b) { b.beide((s) => { b.rolle(0.13, 0.2, 'x', s * ZYL.x, 0, 0, EISEN, 'stahl', 16); b.rolle(0.09, STANGE, 'y', s * ZYL.x, -STANGE / 2, 0, F.chrom, 'chrom', 18); }); }

/** alle Teile: Geometrien, jeweils { koerper, scheiben } */
export function heberTeile() {
  const V = ACHSE.vorn; const H = ACHSE.hinten;
  return {
    rumpf: eins(alles), fern: eins(alles, false),
    arm: eins(ausleger), armFern: eins(ausleger, false), innen: eins(innenarm), greifer: eins(greifer), greiferFern: eins(greifer, false), rohre: eins(rohre), stangen: eins(stangen),
    vorn: eins((b) => b.beide((s) => b.rad(s * V.x, 0, 0, V.r, V.w, s, 'zwilling', FELGE, 'lack', 'bau'))),
    hinten: [1, -1].map((s) => eins((b) => b.rad(0, 0, 0, H.r, H.w, s, 'vorn', FELGE, 'lack', 'bau'))),
  };
}

/** Winkel und Länge des Auslegers für ein Kopfgelenk bei (r vor der Mitte, h über dem Boden) */
export function armStellung(r, h) {
  const dx = r - GELENK.z; const dy = h - GELENK.y;
  const L = Math.sqrt(Math.max(1, dx * dx + dy * dy - KNIE * KNIE));
  return { a: Math.atan2(dy, dx) + Math.atan2(KNIE, L), L };
}

/** Lage der beweglichen Teile setzen (T = Netze aus heberTeile als Gruppen) */
export function stelleArm(T, r, h) {
  const { a, L } = armStellung(r, h); const c = Math.cos(a); const s = Math.sin(a);
  T.arm.rotation.x = -a; T.innen.position.z = L; T.greifer.position.set(0, h, r);
  const py = GELENK.y + s * ZYL.s - c * ZYL.t; const pz = GELENK.z + c * ZYL.s + s * ZYL.t; // Bolzen oben
  const w = Math.atan2(pz - ZYL.z, py - ZYL.y);
  T.rohre.rotation.x = w; T.stangen.rotation.x = w; T.stangen.position.set(0, py, pz);
  return a;
}

/** Ansicht im Modell-Labor (mlab.js): r und Höhe fest */
export function labor(scene, THREE, was) {
  const [r, h] = was.split('/').map(Number); const t = heberTeile(); const n = {};
  return import('../hafenfahrzeuge.js').then(({ maschinenNetz }) => { const g = new THREE.Group(); scene.add(g); return g && maschinenNetz && baue(g, t, maschinenNetz, THREE, n, r, h); });
}
function baue(g, t, netz, THREE, n, r, h) { const T = teileNetz(t, g, netz, THREE); T.armFern.visible = T.fern.visible = T.greiferFern.visible = false; stelleArm(T, r, h); return n; }

/** Netze anlegen und an die richtigen Gelenke hängen */
export function teileNetz(t, g, netz, THREE) {
  const T = { rumpf: netz(t.rumpf, g), fern: netz(t.fern, g) };
  T.arm = new THREE.Group(); T.arm.position.set(0, GELENK.y, GELENK.z); g.add(T.arm);
  T.armNah = netz(t.arm, T.arm); T.armFern = netz(t.armFern, T.arm); T.innen = netz(t.innen, T.arm);
  T.greifer = new THREE.Group(); g.add(T.greifer); T.greiferNah = netz(t.greifer, T.greifer); T.greiferFern = netz(t.greiferFern, T.greifer);
  T.rohre = netz(t.rohre, g); T.rohre.position.set(0, ZYL.y, ZYL.z); T.stangen = netz(t.stangen, g);
  T.vorn = netz(t.vorn, g); T.vorn.position.set(0, ACHSE.vorn.r, ACHSE.vorn.z);
  T.hinten = t.hinten.map((q, i) => { const m = netz(q, g); m.position.set((i ? -1 : 1) * ACHSE.hinten.x, ACHSE.hinten.r, ACHSE.hinten.z); m.rotation.order = 'YXZ'; return m; });
  return T;
}
