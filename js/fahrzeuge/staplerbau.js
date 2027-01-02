import { Bau, F, blech, bogen, rund, schale } from './maschinen.js';

// Gabelstapler in zwei Ausführungen: offen mit Schutzdach (Halle, Gasflasche) und mit geschlossener Kabine (Kai, Diesel).
// Nullpunkt in der Mitte auf dem Boden, z nach vorn, x nach links. Alles Bewegliche ist ein eigenes Teil.

export const VORN = { r: 0.34, z: 0.62, x: 0.47 };
export const HINTEN = { r: 0.27, z: -0.85, x: 0.44 };
export const KIPP = { y: 0.34, z: 0.8 };       // Drehpunkt des Hubmasts
export const SITZ = { y: 1.1, z: -0.42 };      // Oberkante Sitzkissen
const RAD = { x: 0, y: 1.39, z: 0.0, r: 0.165, neig: 0.45 };
const DACH = 2.42; // Helm des Fahrers reicht bis 2,3 m

function rumpf(b, kabine, lack) {
  const S = F.schwarz; const D = F.dunkel; const fein = b.fein;
  // Rahmen und Gegengewicht (gegossen, hinten rund)
  b.weich(0.98, 0.34, 1.55, 0.04, 0, 0.43, -0.08, lack, 'lack');
  const gg = (z, w, y0, y1, r) => ({ z, P: rund(w, w * 0.97, y0, y1, r, r, 4) });
  b.add(schale([gg(-1.36, 0.72, 0.42, 0.9, 0.09), gg(-1.33, 0.9, 0.34, 0.98, 0.1), gg(-1.24, 1.06, 0.28, 1.03, 0.1), gg(-1.08, 1.12, 0.26, 1.05, 0.08), gg(-0.72, 1.12, 0.5, 1.05, 0.05)], { knick: 0.8 }), kabine ? '#3a3f42' : D, 'matt');
  b.weich(0.56, 0.26, 0.03, 0.02, 0, 0.72, -1.355, S, 'plastik'); for (let i = 0; i < (fein ? 6 : 0); i++) b.kiste(0.5, 0.014, 0.02, 0, 0.62 + i * 0.04, -1.372, '#4a5053', 'matt');
  b.rolle(0.035, 0.1, 'y', 0, 0.44, -1.36, F.grau, 'stahl', 10); // Zugbolzen
  b.beide((s) => {
    b.weich(0.085, 0.2, 0.03, 0.012, s * 0.42, 0.82, -1.315, S, 'plastik', 0, s * -0.5); for (const [y, c, st] of [[0.875, F.rot, 'licht'], [0.82, F.amber, 'sanft'], [0.765, F.birne, 'sanft']]) b.weich(0.06, 0.045, 0.02, 0.008, s * 0.425, y, -1.33, c, st, 0, s * -0.5);
    for (let i = 0; i < 5; i++) b.kiste(0.07, 0.07, 0.006, s * (0.05 + i * 0.075), 0.52, -1.366 + Math.max(0, i - 3) * 0.02, i % 2 ? S : F.gelb, 'plastik');
    // Radkästen, Trittstufe, Bodenblech
    b.add(blech(bogen(VORN.r, VORN.z, VORN.r + 0.05, 0.35, 2.7, 9), s * 0.47 - 0.15, s * 0.47 + 0.15, 0.03), lack, 'lack');
    b.weich(0.16, 0.04, 0.42, 0.015, s * 0.55, 0.36, 0.0, S, 'gummi'); b.weich(0.05, 0.3, 0.46, 0.02, s * 0.5, 0.5, 0.0, lack, 'lack');
    if (fein) for (let i = 0; i < 6; i++) b.kiste(0.14, 0.008, 0.02, s * 0.555, 0.384, -0.16 + i * 0.064, F.grau, 'stahl');
    b.weich(0.03, 0.055, 0.55, 0.01, s * 0.5, 0.88, -0.45, S, 'plastik');
  });
  b.kiste(0.98, 0.03, 0.62, 0, 0.605, 0.12, '#2c2f31', 'gummi'); if (fein) for (let i = 0; i < 9; i++) b.kiste(0.02, 0.008, 0.5, -0.36 + i * 0.09, 0.622, 0.12, S, 'gummi');
  // Motorhaube mit Sitz
  b.add(schale([{ z: -0.94, P: rund(1.0, 0.92, 0.55, 0.98, 0.04, 0.07, 3) }, { z: -0.14, P: rund(1.0, 0.92, 0.55, 0.95, 0.04, 0.07, 3) }, { z: -0.09, P: rund(0.96, 0.86, 0.57, 0.9, 0.04, 0.07, 3) }]), lack, 'lack');
  if (fein) b.beide((s) => { for (let i = 0; i < 6; i++) b.weich(0.012, 0.022, 0.3, 0.004, s * 0.494 - s * i * 0.003, 0.62 + i * 0.038, -0.62, S, 'plastik'); });
  b.weich(0.44, 0.1, 0.42, 0.03, 0, 0.98, SITZ.z + 0.02, S, 'gummi'); if (fein) for (let i = 0; i < 3; i++) b.weich(0.47, 0.018, 0.44, 0.008, 0, 0.955 + i * 0.03, SITZ.z + 0.02, D, 'gummi');
  b.sitz(0, SITZ.y, SITZ.z, '#26292c', { gurt: '#e0681c', b: 0.46, kopf: kabine }); b.kiste(0.36, 0.045, 0.012, 0, SITZ.y + 0.02, SITZ.z + 0.16, '#e0681c', 'stoff', 0.1);
  if (fein) b.weich(0.045, 0.07, 0.09, 0.015, -0.24, SITZ.y - 0.0, SITZ.z - 0.12, '#c0262c', 'plastik');
  // Armlehne mit Hydraulikhebeln (rechte Hand)
  b.weich(0.09, 0.05, 0.36, 0.02, -0.33, SITZ.y + 0.2, SITZ.z + 0.12, S, 'leder'); b.stab([-0.33, SITZ.y - 0.08, SITZ.z - 0.02], [-0.33, SITZ.y + 0.18, SITZ.z + 0.02], 0.02, D, 'stahl', 8);
  // Armaturenträger, Säule, Pedale, Anzeige
  b.add(schale([{ z: 0.4, P: rund(0.94, 0.8, 0.5, 1.12, 0.03, 0.06, 3) }, { z: 0.56, P: rund(0.96, 0.84, 0.5, 1.16, 0.03, 0.06, 3) }, { z: 0.64, P: rund(0.96, 0.84, 0.5, 1.12, 0.03, 0.05, 3) }]), lack, 'lack');
  b.weich(0.72, 0.05, 0.24, 0.02, 0, 1.16, 0.51, S, 'plastik', 0.12); b.weich(0.17, 0.11, 0.05, 0.02, 0.24, 1.25, 0.44, S, 'plastik', -0.4); b.kiste(0.14, 0.08, 0.006, 0.24, 1.253, 0.413, '#8fd0a8', 'sanft', -0.4);
  b.stab([0, 1.1, 0.46], [RAD.x, RAD.y - 0.03, RAD.z + 0.02], 0.032, S, 'plastik', 10); b.weich(0.1, 0.09, 0.2, 0.03, 0, 1.2, 0.36, S, 'plastik', 0.5);
  // drei kurze Hebel vorn an der Armlehne: Heben, Neigen, Schieben
  b.weich(0.12, 0.09, 0.12, 0.025, -0.33, SITZ.y + 0.19, SITZ.z + 0.33, S, 'plastik'); [['#c8202a', 0.036], [S, 0], [S, -0.036]].forEach(([c, x]) => { b.stab([-0.33 + x, SITZ.y + 0.22, SITZ.z + 0.34], [-0.33 + x, SITZ.y + 0.29, SITZ.z + 0.35], 0.006, F.chrom, 'chrom', 6); b.dreh([[0.001, -0.018], [0.013, -0.01], [0.015, 0.004], [0.009, 0.02], [0.001, 0.023]], 'y', -0.33 + x, SITZ.y + 0.3, SITZ.z + 0.352, c, 'plastik', 10); });
  b.beide((s) => b.weich(0.09, 0.015, 0.13, 0.006, s * 0.15 - 0.05, 0.68, 0.33, S, 'gummi', -0.7)); b.stab([0.2, 0.68, 0.36], [0.2, 0.82, 0.4], 0.01, D, 'stahl', 6);

  const PV = [[0.47, 1.1, 0.6], [0.45, DACH, 0.26]]; const PH = [[0.46, 1.03, -0.98], [0.45, DACH, -0.86]];
  b.beide((s) => {
    const m = (p) => [p[0] * s, p[1], p[2]];
    b.stab(m(PV[0]), m(PV[1]), 0.034, S, 'lack'); b.stab(m(PH[0]), m(PH[1]), 0.034, S, 'lack'); b.stab([s * 0.45, DACH, 0.3], [s * 0.45, DACH, -0.9], 0.034, S, 'lack');
    b.stab([s * 0.475, 0.6, 0.62], m(PV[0]), 0.036, S, 'lack');
    b.rohr([[s * 0.47, 1.3, 0.5], [s * 0.53, 1.32, 0.5], [s * 0.525, 1.62, 0.405], [s * 0.465, 1.64, 0.4]], 0.013, F.gelb, 'plastik', 7); // Haltegriff
    // Scheinwerfer, Blinker, Rückfahrlampe
    b.weich(0.14, 0.12, 0.09, 0.03, s * 0.39, DACH - 0.1, 0.4, S, 'plastik'); b.rolle(0.05, 0.02, 'z', s * 0.39, DACH - 0.1, 0.448, F.birne, 'licht', 16); b.weich(0.05, 0.1, 0.05, 0.012, s * 0.49, DACH - 0.1, 0.36, F.amber, 'sanft');
    // Rückspiegel
    b.stab([s * 0.44, 1.95, 0.36], [s * 0.5, 1.98, 0.42], 0.009, S, 'stahl', 6); b.weich(0.15, 0.1, 0.03, 0.025, s * 0.54, 1.98, 0.43, S, 'plastik', 0, s * 0.3); b.kiste(0.12, 0.075, 0.004, s * 0.535, 1.98, 0.413, '#aebfc8', 'chrom', 0, s * 0.3);
    // Neigezylinder zum Mast
    b.stab([s * 0.36, 0.62, 0.45], [s * 0.36, 0.76, 0.76], 0.034, D, 'lack', 10); b.stab([s * 0.36, 0.76, 0.76], [s * 0.36, 0.84, 0.93], 0.018, F.chrom, 'chrom', 8);
    b.rohr([[s * 0.36, 0.67, 0.5], [s * 0.3, 0.78, 0.52], [s * 0.22, 0.72, 0.6]], 0.011, S, 'gummi', 5);
  });
  b.weich(0.92, 0.06, 0.07, 0.02, 0, DACH, 0.28, S, 'lack'); b.weich(0.92, 0.06, 0.07, 0.02, 0, DACH, -0.87, S, 'lack');
  // Rundumleuchte und Hupe
  b.rolle(0.05, 0.035, 'y', 0.3, DACH + 0.05, -0.76, S, 'plastik', 14); b.dreh([[0.046, 0], [0.044, 0.07], [0.03, 0.1], [0.001, 0.105]], 'y', 0.3, DACH + 0.065, -0.76, F.amber, 'licht', 16);
  b.dreh([[0.02, 0], [0.025, 0.04], [0.045, 0.07]], 'z', -0.3, 0.98, 0.64, S, 'plastik', 12);

  if (!kabine) {
    // Schutzdach aus Streben, Gasflasche mit Spannbändern, Feuerlöscher, blaues Warnlicht nach hinten
    for (let i = 0; i < 7; i++) b.kiste(0.045, 0.035, 1.12, -0.36 + i * 0.12, DACH + 0.012, -0.3, S, 'lack', 0.0);
    b.dreh([[0.001, -0.36], [0.08, -0.35], [0.135, -0.3], [0.142, -0.26], [0.142, 0.24], [0.13, 0.29], [0.07, 0.33], [0.045, 0.34], [0.045, 0.37], [0.001, 0.37]], 'x', 0.0, 1.22, -1.08, '#b9c0c4', 'alu', 22);
    b.beide((s) => { b.dreh([[0.144, -0.02], [0.149, -0.016], [0.149, 0.016], [0.144, 0.02]], 'x', s * 0.16, 1.22, -1.08, D, 'stahl', 20); b.weich(0.05, 0.12, 0.26, 0.015, s * 0.16, 1.07, -1.08, D, 'matt'); });
    b.rolle(0.03, 0.05, 'x', -0.4, 1.22, -1.08, F.rot, 'plastik', 12); b.rohr([[-0.42, 1.22, -1.08], [-0.5, 1.22, -1.05], [-0.49, 1.05, -0.92], [-0.46, 0.92, -0.86]], 0.012, S, 'gummi', 6);
    b.weich(0.06, 0.06, 0.05, 0.015, -0.3, DACH - 0.06, -0.92, S, 'plastik'); b.rolle(0.022, 0.012, 'z', -0.3, DACH - 0.06, -0.95, '#3f8cff', 'licht', 12);
    return;
  }
  // Kabine: Tür, Scheiben, Dach mit Fenster, Wischer, Auspuff
  const U = 1.12; const O = DACH - 0.05; const x0 = 0.485; const x1 = 0.462;
  const za = (y) => 0.6 - (0.34 * (y - 1.1)) / (DACH - 1.1); const zb = (y) => -0.98 + (0.12 * (y - 1.03)) / (DACH - 1.03);
  b.beide((s) => {
    const [a, c, d, e] = s > 0 ? [zb(U) + 0.05, za(U) - 0.05, za(O) - 0.05, zb(O) + 0.05] : [za(U) - 0.05, zb(U) + 0.05, zb(O) + 0.05, za(O) - 0.05];
    b.scheibe([s * x0, U, a], [s * x0, U, c], [s * x1, O, d], [s * x1, O, e]);
    b.weich(0.035, 0.5, 0.64, 0.015, s * 0.49, 0.87, 0.18, lack, 'lack'); b.weich(0.04, 0.05, 1.5, 0.012, s * 0.485, U, -0.19, S, 'gummi'); b.stab([s * 0.487, U, -0.16], [s * 0.464, O, -0.16], 0.018, S, 'plastik');
    b.weich(0.04, 0.05, 0.14, 0.012, s * 0.515, 1.05, 0.02, F.chrom, 'chrom'); if (fein) { for (const y of [0.75, 1.0]) b.rolle(0.016, 0.08, 'y', s * 0.51, y, 0.5, S, 'stahl', 8); b.rohr([[s * 0.5, 1.2, -0.12], [s * 0.54, 1.22, -0.12], [s * 0.53, 1.75, -0.12], [s * 0.48, 1.77, -0.12]], 0.011, F.gelb, 'plastik', 6); }
    b.weich(0.09, 0.09, 0.07, 0.02, s * 0.3, DACH + 0.1, -0.86, S, 'plastik'); b.rolle(0.034, 0.012, 'z', s * 0.3, DACH + 0.1, -0.897, F.birne, 'licht', 14);
  });
  b.scheibe([-0.42, U + 0.08, za(U + 0.08)], [0.42, U + 0.08, za(U + 0.08)], [0.42, O, za(O)], [-0.42, O, za(O)]);
  b.scheibe([0.42, U, zb(U)], [-0.42, U, zb(U)], [-0.42, O, zb(O)], [0.42, O, zb(O)]);
  b.stab([0.1, U + 0.1, za(U + 0.1) + 0.025], [-0.12, U + 0.52, za(U + 0.52) + 0.03], 0.008, S, 'plastik', 5); b.stab([-0.02, U + 0.16, za(U + 0.16) + 0.02], [-0.22, U + 0.74, za(U + 0.74) + 0.022], 0.01, S, 'gummi'); b.weich(0.13, 0.07, 0.05, 0.02, 0.1, U + 0.08, za(U + 0.08) + 0.03, S, 'plastik');
  if (fein) for (let i = 0; i < 6; i++) b.kiste(0.8, 0.012, 0.012, 0, 1.3 + i * 0.13, zb(1.3 + i * 0.13) - 0.03, S, 'stahl'); // Schutzgitter hinten
  b.weich(0.98, 0.07, 1.26, 0.03, 0, DACH + 0.05, -0.3, lack, 'lack'); b.weich(0.5, 0.02, 0.42, 0.008, 0, DACH + 0.085, -0.12, '#1b262b', 'chrom');
  b.rohr([[-0.46, 0.95, -1.02], [-0.5, 1.1, -1.04], [-0.5, 1.4, -1.04]], 0.028, F.grau, 'stahl', 10); b.dreh([[0.03, 0], [0.055, 0.03], [0.055, 0.48], [0.03, 0.52], [0.028, 0.82], [0.024, 0.83]], 'y', -0.5, 1.4, -1.04, F.grau, 'stahl', 16);
}

/** Hubmast: äußeres Gerüst (kippt nur), inneres Gerüst (fährt halb mit) und Gabelträger */
function mastAussen(b) {
  const S = '#202426';
  b.beide((s) => { b.kiste(0.035, 2.02, 0.13, s * 0.37, 1.16, 0.98, S, 'lack'); for (const z of [0.925, 1.035]) b.kiste(0.07, 2.02, 0.02, s * 0.35, 1.16, z, S, 'lack'); b.stab([s * 0.31, 0.2, 0.9], [s * 0.31, 1.5, 0.9], 0.032, '#3a4043', 'lack', 12); b.rolle(0.042, 0.06, 'y', s * 0.31, 1.5, 0.9, '#3a4043', 'lack', 12); });
  for (const [y, z] of [[0.24, 0.94], [1.02, 0.88], [2.12, 0.92]]) b.weich(0.76, 0.09, 0.05, 0.015, 0, y, z, S, 'lack');
  b.beide((s) => b.rohr([[s * 0.2, 0.72, 0.62], [s * 0.2, 0.6, 0.76], [s * 0.29, 0.42, 0.88], [s * 0.3, 0.3, 0.9]], 0.012, S, 'gummi', 5));
}
function mastInnen(b) {
  const S = '#2b3033';
  b.beide((s) => {
    b.kiste(0.03, 1.98, 0.09, s * 0.305, 1.13, 0.985, S, 'stahl'); b.kiste(0.05, 1.98, 0.018, s * 0.285, 1.13, 0.945, S, 'stahl'); b.stab([s * 0.31, 1.0, 0.9], [s * 0.31, 2.06, 0.9], 0.018, F.chrom, 'chrom', 10);
    b.rolle(0.055, 0.03, 'x', s * 0.13, 2.02, 0.985, F.grau, 'stahl', 18); b.rolle(0.05, 0.05, 'x', s * 0.05, 1.98, 0.985, F.schwarz, 'plastik', 16);
    // Kette: über die Rolle nach hinten zum festen Gerüst
    for (const [z, y0] of [[0.935, 1.02], [1.035, 0.5]]) { b.kiste(0.018, 2.02 - y0, 0.012, s * 0.13, (2.02 + y0) / 2, z, '#6d6a62', 'stahl'); if (b.fein) for (let y = y0 + 0.03; y < 2.0; y += 0.048) b.kiste(0.024, 0.036, 0.018, s * 0.13, y, z, '#7d786d', 'stahl'); }
    b.rohr([[s * 0.05, 1.0, 0.93], [s * 0.05, 1.7, 0.93], [s * 0.05, 1.98, 0.93], [s * 0.05, 2.035, 0.985], [s * 0.05, 1.98, 1.04], [s * 0.05, 1.5, 1.04], [s * 0.05, 0.55, 1.04]], 0.013, F.schwarz, 'gummi', 6);
  });
  for (const y of [0.2, 2.08]) b.weich(0.62, 0.07, 0.05, 0.015, 0, y, 0.95, S, 'stahl');
}
function gabel(b) {
  const S = '#262a2c';
  for (const y of [0.14, 0.5]) b.weich(1.0, 0.09, 0.045, 0.012, 0, y, 1.085, S, 'stahl');
  b.beide((s) => { b.weich(0.05, 0.5, 0.07, 0.015, s * 0.25, 0.32, 1.03, S, 'stahl'); for (const y of [0.16, 0.46]) b.rolle(0.045, 0.04, 'x', s * 0.27, y, 0.99, F.grau, 'stahl', 14); });
  // Lastschutzgitter
  b.beide((s) => b.weich(0.035, 0.74, 0.035, 0.01, s * 0.46, 0.9, 1.09, S, 'lack')); b.weich(0.95, 0.04, 0.035, 0.01, 0, 1.26, 1.09, S, 'lack'); for (let i = 0; i < 5; i++) b.kiste(0.022, 0.72, 0.022, -0.3 + i * 0.15, 0.89, 1.09, S, 'lack');
  // Zinken: Rücken, Knick, spitz zulaufend
  b.beide((s) => {
    b.weich(0.11, 0.56, 0.045, 0.012, s * 0.27, 0.29, 1.13, '#4b5154', 'stahl');
    b.add(schale([[1.108, 0.048, 0], [1.75, 0.04, 0], [2.18, 0.022, 0.0], [2.24, 0.014, 0.004]].map(([z, h, y], i) => ({ z, P: rund(i === 3 ? 0.07 : 0.11, i === 3 ? 0.07 : 0.11, 0.012 + y, 0.012 + y + h, 0.005, 0.005, 1, s * 0.27) }))), '#5a6063', 'stahl');
    b.kiste(0.03, 0.05, 0.03, s * 0.27, 0.57, 1.11, F.gelb, 'lack');
  });
}

/** Räder eines Staplers: Profil und Felge */
export const raeder = (b, wo) => b.beide((s) => b.rad(s * wo.x, 0, 0, wo.r, wo === VORN ? 0.24 : 0.19, s, 'stapler', '#e8e4d8', 'lack'));
const eins = (fn) => { const b = new Bau(true); fn(b); return b.fertig(); };

/** Einzelteile für den fahrenden Stapler: Geometrien, jeweils { koerper, scheiben } */
export function staplerTeile(kabine, lack) {
  const grob = new Bau(false); rumpf(grob, kabine, lack);
  return {
    rumpf: eins((b) => rumpf(b, kabine, lack)), fern: grob.fertig(),
    aussen: eins(mastAussen), innen: eins(mastInnen), gabel: eins(gabel),
    vorn: eins((b) => raeder(b, VORN)), hinten: [1, -1].map((s) => eins((b) => b.rad(0, 0, 0, HINTEN.r, 0.19, s, 'stapler', '#e8e4d8', 'lack'))),
    lenkrad: eins((b) => { b.lenkrad(0, 0, 0, RAD.r, 0); b.dreh([[0.001, 0], [0.016, 0], [0.02, 0.03], [0.014, 0.05], [0.001, 0.055]], 'y', 0.11, 0.005, 0.1, F.schwarz, 'plastik', 10); }),
  };
}
export const LENKRAD = RAD;

/** geparkter Stapler als ein Stück */
export function staplerSteht(b, { kabine = false, lack = '#e0a81c' } = {}) {
  rumpf(b, kabine, lack); mastAussen(b); mastInnen(b); gabel(b);
  b.beide((s) => { b.rad(s * VORN.x, VORN.r, VORN.z, VORN.r, 0.24, s, 'stapler', '#e8e4d8', 'lack'); b.rad(s * HINTEN.x, HINTEN.r, HINTEN.z, HINTEN.r, 0.19, s, 'stapler', '#e8e4d8', 'lack'); });
  b.lenkrad(RAD.x, RAD.y, RAD.z, RAD.r, RAD.neig);
  return b;
}
export const staplerOffen = (b) => staplerSteht(b);
export const staplerKabine = (b) => staplerSteht(b, { kabine: true, lack: '#cf5a1c' });
