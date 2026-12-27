import { F, blech, bogen, rund, schale } from './maschinen.js';

// Lastwagen: eine Zugmaschine mit langer Haube (amerikanische Bauart) und eine Frontlenker-Zugmaschine (europäische Bauart),
// dazu Tankauflieger und Containerauflieger. Nullpunkt = Sattelplatte auf Bodenhöhe, z nach vorn, x nach links.

export const SATTEL = 1.22; // Höhe der Sattelplatte
const LEDER = '#4a3527'; const NACHTBLAU = '#16222c';

/** Rahmen, Sattelplatte, Schmutzfänger, Rückleuchten: gleich für beide Zugmaschinen */
function rahmen(b, z0, z1, achsen, r) {
  b.beide((s) => {
    b.kiste(0.09, 0.27, z1 - z0, s * 0.42, 0.9, (z0 + z1) / 2, F.dunkel, 'matt');
    b.kiste(0.13, 0.03, z1 - z0, s * 0.44, 1.03, (z0 + z1) / 2, F.dunkel, 'matt');
    b.kiste(0.03, 0.42, 0.5, s * 0.98, 0.55, z0 - 0.02, F.schwarz, 'gummi', Math.PI / 2 - 1.52);
    for (const z of achsen) { // Luftbälge und Stoßdämpfer
      b.rolle(0.13, 0.24, 'y', s * 0.42, 0.7, z - 0.34, F.schwarz, 'gummi', 12);
      if (b.fein) b.stab([s * 0.5, 0.5, z + 0.2], [s * 0.5, 0.98, z + 0.4], 0.035, F.grau, 'stahl', 8);
    }
    for (const [dx, c] of [[0, F.rot], [0.15, F.rot], [-0.15, F.amber]]) b.lampe(0.12, 0.12, s * (0.6 + dx), 0.92, z0 - 0.04, 'z-', c);
  });
  for (let z = z0 + 0.3; z < z1; z += 1.1) b.kiste(0.86, 0.16, 0.08, 0, 0.9, z, F.dunkel, 'matt');
  b.kiste(1.6, 0.18, 0.06, 0, 0.92, z0 - 0.01, F.dunkel, 'matt');
  for (const z of achsen) { b.rolle(0.09, 1.7, 'x', 0, r, z, F.dunkel, 'matt', 10); b.weich(0.34, 0.34, 0.4, 0.1, 0, r, z, F.dunkel, 'matt'); }
  b.stab([0, r + 0.1, achsen[0]], [0, 0.85, z1 - 1.2], 0.055, F.grau, 'stahl', 10);
  // Sattelplatte mit Schlitz, leicht geneigt, geschmiert
  b.beide((s) => { b.weich(0.38, 0.06, 0.92, 0.02, s * 0.26, SATTEL - 0.04, 0.02, '#3a3431', 'stahl', 0.02); b.kiste(0.34, 0.05, 0.3, s * 0.2, SATTEL - 0.07, -0.5, '#3a3431', 'stahl', 0.3); b.kiste(0.12, 0.15, 0.2, s * 0.42, SATTEL - 0.13, 0.02, F.dunkel, 'matt'); });
  b.kiste(0.24, 0.05, 0.34, 0, SATTEL - 0.04, 0.3, '#3a3431', 'stahl', 0.02);
}

/** Luft- und Stromleitungen als Wendel zum Auflieger */
function leitungen(b, z0, y0, z1, y1) {
  [[-0.16, '#b5281f'], [0, '#1f4fa8'], [0.16, F.schwarz]].forEach(([x, c], i) => { b.wendel([x, y0, z0], [x * 1.3, y1, z1], 0.045, 9 + i, 0.012, c, 0.2); b.rolle(0.03, 0.07, 'z', x, y0, z0 + 0.02, i ? F.chrom : c, 'stahl', 8); });
}

/** Fahrerplatz: Boden, Armaturentafel, Lenkrad, Sitze. x > 0 ist links (Fahrer) */
function platz(b, { y, zr, zf, w, polster, tafel, neig = 0.75, rad = 0.23 }) {
  b.kiste(w, 0.04, zf - zr, 0, y, (zr + zf) / 2, '#2b2c2d', 'stoff');
  b.weich(w, 0.42, 0.42, 0.1, 0, y + 0.72, zf - 0.24, tafel, 'plastik', -0.12);
  b.weich(0.62, 0.3, 0.16, 0.05, w * 0.24, y + 0.86, zf - 0.47, F.schwarz, 'plastik', -0.35);
  b.beide((s) => { b.sitz(s * w * 0.27, y + 0.56, zr + 0.52, polster); b.kiste(0.36, 0.34, 0.38, s * w * 0.27, y + 0.24, zr + 0.5, F.dunkel, 'plastik'); });
  b.lenkrad(w * 0.27, y + 0.93, zf - 0.68, rad, neig);
  b.stab([w * 0.27, y + 0.92, zf - 0.67], [w * 0.27, y + 0.55, zf - 0.35], 0.035, F.schwarz, 'plastik', 8);
  if (!b.fein) return;
  for (const [dx, r] of [[-0.14, 0.055], [0, 0.06], [0.14, 0.055], [-0.24, 0.03], [0.24, 0.03]]) b.rolle(r, 0.012, 'z', w * 0.24 + dx, y + 0.89, zf - 0.555, F.birne, 'sanft', 14); // Rundinstrumente
  b.kiste(0.3, 0.18, 0.012, -0.06, y + 0.8, zf - 0.47, '#7fb4d8', 'sanft', -0.2);
  b.stab([w * 0.02, y + 0.05, zf - 0.85], [w * 0.04, y + 0.72, zf - 0.98], 0.014, F.chrom, 'chrom', 7);
  b.rolle(0.035, 0.07, 'y', w * 0.04, y + 0.75, zf - 0.985, F.schwarz, 'leder', 10);
}

/** Zugmaschine mit langer Haube: Chromgrill, freistehende Kotflügel, zwei hohe Auspuffrohre, Schlafkabine */
export function hauber(b, { lack = '#1b4f7d', streif = '#e9e2cf', polster = LEDER } = {}) {
  const Z0 = -1.35; const ZF = 6.0; const VA = 5.02; const R = 0.52; const C = F.chrom;
  rahmen(b, Z0, ZF - 0.2, [0.66, -0.66], R);
  b.beide((s) => { for (const z of [0.66, -0.66]) b.rad(s * 0.92, R, z, R, 0.27, s, 'zwilling'); b.rad(s * 1.0, R, VA, R, 0.29, s, 'vorn'); });
  b.rolle(0.07, 1.8, 'x', 0, R - 0.06, VA, F.dunkel, 'matt', 8);
  b.beide((s) => { // blanke Kotflügel über den Hinterrädern
    for (const z of [0.66, -0.66]) b.add(blech(bogen(R, z, R + 0.09, z > 0 ? 0.5 : 1.45, z > 0 ? 1.75 : 2.7, 8), s * 0.92 - 0.3, s * 0.92 + 0.3, 0.012), C, 'chrom');
    b.stab([s * 0.45, 1.0, 0], [s * 0.7, 1.12, 0], 0.03, F.dunkel, 'matt', 6);
  });

  // Haube: schmal, nach vorn leicht fallend, mit Mittelsicke
  const hz = (z, w, y1, r) => ({ z, P: rund(w * 1.04, w, 0.98, y1, 0.04, r, 5) });
  b.add(schale([hz(3.86, 1.5, 2.02, 0.2), hz(4.5, 1.34, 1.99, 0.19), hz(5.3, 1.18, 1.94, 0.18), hz(5.83, 1.1, 1.89, 0.17)], { vorn: false }), lack, 'lack');
  b.weich(0.12, 0.05, 1.9, 0.02, 0, 1.99, 4.86, lack, 'lack', 0.066);
  b.weich(0.035, 0.03, 1.86, 0.012, 0, 2.015, 4.86, C, 'chrom', 0.066);
  b.beide((s) => {
    b.weich(0.02, 0.11, 1.75, 0.008, s * 0.645, 1.62, 4.86, streif, 'lack', 0.012, -s * 0.103);
    if (b.fein) for (let i = 0; i < 7; i++) b.weich(0.016, 0.03, 0.42, 0.007, s * (0.655 - 0.001 * i), 1.2 + i * 0.047, 4.62, F.schwarz, 'plastik', 0, -s * 0.103); // Luftschlitze
    b.stab([s * 0.62, 1.82, 5.72], [s * 0.63, 1.98, 5.72], 0.012, C, 'chrom', 6);
  });

  // Kühler: großer Chromrahmen mit senkrechten Stäben
  const gz = 5.86;
  b.add(schale([{ z: gz - 0.08, P: rund(1.2, 1.16, 0.74, 1.98, 0.05, 0.16, 5) }, { z: gz + 0.07, P: rund(1.2, 1.16, 0.74, 1.98, 0.05, 0.16, 5) }, { z: gz + 0.09, P: rund(1.14, 1.1, 0.77, 1.95, 0.05, 0.14, 5) }], { vorn: false }), C, 'chrom');
  b.add(schale([{ z: gz + 0.02, P: rund(1.08, 1.04, 0.8, 1.9, 0.04, 0.12, 4) }, { z: gz + 0.035, P: rund(1.08, 1.04, 0.8, 1.9, 0.04, 0.12, 4) }]), '#0e1011', 'matt');
  for (let i = 0; i < (b.fein ? 17 : 7); i++) { const u = -0.48 + (0.96 * i) / (b.fein ? 16 : 6); const oben = 1.88 - Math.max(0, Math.abs(u) - 0.4) * 0.8; b.kiste(0.024, oben - 0.82, 0.04, u, (0.82 + oben) / 2, gz + 0.055, C, 'chrom'); }
  b.weich(1.06, 0.03, 0.05, 0.01, 0, 1.36, gz + 0.06, C, 'chrom');
  // Kühlerfigur: kleine Welle
  b.rohr([[0, 1.98, gz - 0.12], [0, 2.05, gz - 0.02], [0, 2.09, gz + 0.09], [0, 2.045, gz + 0.13]], 0.016, C, 'chrom', 8);

  // Kotflügel vorn: geschwungen, laufen in die Trittstufe aus
  const kf = [[0.66, ZF + 0.02], [0.86, ZF + 0.0], [1.06, ZF - 0.12], [1.18, ZF - 0.32], [1.24, ZF - 0.62], [1.245, VA], [1.2, VA - 0.34], [1.08, VA - 0.62], [0.9, VA - 0.82], [0.7, VA - 0.94], [0.56, VA - 1.0]];
  b.beide((s) => {
    const x0 = s * 0.56; const x1 = s * 1.2;
    b.add(blech(kf, Math.min(x0, x1), Math.max(x0, x1), 0.03, 0.9), lack, 'lack');
    b.rohr(kf.map(([y, z]) => [x1, y - 0.005, z]), 0.03, lack, 'lack', 8, 40);
    b.add(blech(kf.map(([y, z]) => [y - 0.03, z + (z > VA ? -0.03 : 0.03)]), Math.min(x0, x1), Math.max(x0, x1), 0.005), F.schwarz, 'matt');
    // Scheinwerfer: Doppelrechteck im Chromgehäuse, Blinker auf dem Kotflügel
    b.weich(0.46, 0.27, 0.24, 0.05, s * 0.86, 1.36, ZF - 0.22, C, 'chrom'); b.stab([s * 0.62, 1.3, ZF - 0.24], [s * 0.7, 1.33, ZF - 0.24], 0.03, C, 'chrom', 8);
    b.stab([s * 0.86, 1.13, ZF - 0.28], [s * 0.86, 1.24, ZF - 0.24], 0.035, C, 'chrom', 8);
    b.beide((t) => b.lampe(0.185, 0.17, s * 0.86 + t * 0.105, 1.36, ZF - 0.1, 'z+', F.birne, 0.02));
    b.rolle(0.05, 0.05, 'y', s * 1.08, 1.28, ZF - 0.42, C, 'chrom', 12); b.dreh([[0.045, 0], [0.04, 0.05], [0.02, 0.075], [0.001, 0.08]], 'y', s * 1.08, 1.3, ZF - 0.42, F.amber, 'licht', 12);
  });

  // Stoßstange: hoch, blank, mit Nebellampen und Abschlepphaken
  b.add(schale([{ z: ZF - 0.1, P: rund(2.4, 2.4, 0.34, 0.8, 0.06, 0.06, 4) }, { z: ZF + 0.12, P: rund(2.4, 2.4, 0.34, 0.8, 0.06, 0.06, 4) }, { z: ZF + 0.17, P: rund(2.3, 2.3, 0.39, 0.75, 0.05, 0.05, 4) }]), C, 'chrom');
  b.beide((s) => { b.lampe(0.2, 0.13, s * 0.82, 0.58, ZF + 0.175, 'z+', F.birne, 0.02); b.lampe(0.13, 0.06, s * 1.08, 0.58, ZF + 0.17, 'z+', F.amber, 0.02); b.weich(0.09, 0.15, 0.07, 0.02, s * 0.4, 0.5, ZF + 0.19, F.schwarz, 'matt'); });
  b.weich(0.5, 0.13, 0.012, 0.004, 0, 0.58, ZF + 0.175, '#f0eee6', 'plastik');
  for (let i = 0; i < 6 && b.fein; i++) b.kiste(0.045, 0.075, 0.006, -0.17 + i * 0.068, 0.58, ZF + 0.183, '#23418a', 'plastik'); // Kennzeichen

  // Fahrerhaus: Türen, Säulen, geteilte Scheibe, Dach
  const ZR = 2.62; const ZV = 3.92; const B0 = 1.0; const GU = 1.98; const GO = 2.72; const wo = 0.94;
  b.beide((s) => {
    b.add(schale([ZR, ZV].map((z) => ({ z, P: rund(0.09, 0.05, B0, GU, 0.02, 0.02, 2, s * (B0 - 0.03)) }))), lack, 'lack');
    b.weich(0.018, 0.11, 1.28, 0.006, s * 1.02, 1.62, 3.27, streif, 'lack');
    for (const [z, d] of [[ZR + 0.03, 0.1], [ZV - 0.03, 0.09]]) b.stab([s * 0.985, GU - 0.02, z], [s * wo, GO + 0.03, z - (z > 3 ? 0.14 : 0)], d / 2, lack, 'lack');
    b.stab([s * 0.98, GU, ZV - 0.36], [s * wo, GO, ZV - 0.4], 0.016, F.schwarz, 'gummi');
    b.weich(0.04, 0.035, 1.24, 0.012, s * 0.99, GU + 0.005, 3.27, F.schwarz, 'gummi');
    b.scheibe([s * 0.985, GU, s > 0 ? ZR + 0.08 : ZV - 0.09], [s * 0.985, GU, s > 0 ? ZV - 0.09 : ZR + 0.08], [s * wo, GO, s > 0 ? ZV - 0.2 : ZR + 0.08], [s * wo, GO, s > 0 ? ZR + 0.08 : ZV - 0.2]);
    // Türgriff, Haltestange, Fuge, Scharniere
    b.weich(0.03, 0.035, 0.17, 0.012, s * 1.03, 1.86, ZR + 0.24, C, 'chrom');
    b.rohr([[s * 1.0, 1.25, ZR - 0.02], [s * 1.07, 1.28, ZR - 0.02], [s * 1.07, 2.35, ZR - 0.02], [s * 1.0, 2.38, ZR - 0.02]], 0.016, C, 'chrom', 7);
    if (b.fein) { for (const z of [ZR + 0.07, ZV - 0.07]) b.kiste(0.006, 0.95, 0.012, s * 1.012, 1.5, z, F.schwarz, 'matt'); b.kiste(0.006, 0.012, 1.17, s * 1.013, 1.05, 3.27, F.schwarz, 'matt'); for (const y of [1.2, 1.7]) b.rolle(0.018, 0.1, 'y', s * 1.018, y, ZV - 0.055, C, 'chrom', 8); }
    // Spiegel: Rahmen mit zwei Streben
    const mx = s * 1.34; const mz = ZV + 0.08;
    b.weich(0.2, 0.46, 0.06, 0.03, mx, 2.3, mz, C, 'chrom', 0, s * 0.12); b.kiste(0.17, 0.42, 0.005, mx, 2.3, mz - 0.033, '#aebfc8', 'chrom', 0, s * 0.12); b.weich(0.18, 0.15, 0.05, 0.02, mx, 1.97, mz, C, 'chrom', 0, s * 0.12);
    b.rohr([[s * 1.0, 1.8, ZV - 0.08], [mx, 1.85, mz], [mx, 2.3, mz + 0.02], [mx, 2.62, mz], [s * 0.96, 2.66, ZV - 0.14]], 0.014, C, 'chrom', 7);
    // Tritte und runde Tanks aus poliertem Blech
    b.dreh([[0.001, 0], [0.24, 0.0], [0.31, 0.05], [0.33, 0.1], [0.33, 1.42], [0.31, 1.47], [0.24, 1.52], [0.001, 1.52]], 'z', s * 0.9, 0.74, 1.62, F.alu, 'alu', 28);
    for (const z of [1.95, 2.75]) b.dreh([[0.335, 0], [0.345, 0.01], [0.345, 0.07], [0.335, 0.08]], 'z', s * 0.9, 0.74, z, C, 'chrom', 28);
    b.rolle(0.06, 0.06, 'y', s * 0.98, 1.08, 2.45, C, 'chrom', 12);
    b.weich(0.5, 0.4, 0.55, 0.04, s * 0.92, 0.72, 3.52, F.alu, 'alu'); for (const [y, x] of [[0.5, 1.2], [0.92, 1.12]]) b.kiste(0.1, 0.03, 0.5, s * x, y, 3.52, C, 'chrom');
    // Luftfilter: Chromdosen neben der Haube
    b.dreh([[0.001, 0], [0.12, 0], [0.19, 0.06], [0.2, 0.1], [0.2, 0.62], [0.18, 0.68], [0.06, 0.74], [0.001, 0.74]], 'y', s * 0.96, 1.32, 4.12, C, 'chrom', 24);
    for (const y of [1.46, 1.88]) b.dreh([[0.203, 0], [0.212, 0.01], [0.212, 0.04], [0.203, 0.05]], 'y', s * 0.96, y, 4.12, F.alu, 'alu', 24);
    b.rohr([[s * 0.93, 2.02, 4.12], [s * 0.86, 2.1, 4.12], [s * 0.72, 2.04, 4.14], [s * 0.64, 1.88, 4.16]], 0.07, F.schwarz, 'gummi', 10);
  });
  b.add(schale([{ z: ZV - 0.06, P: rund(2.0, 1.92, B0, GU, 0.05, 0.06, 2) }, { z: ZV + 0.04, P: rund(1.96, 1.84, B0 + 0.02, GU + 0.02, 0.05, 0.12, 2) }]), lack, 'lack');
  // Frontscheibe zweigeteilt
  b.stab([0, GU, ZV + 0.02], [0, GO + 0.02, ZV - 0.13], 0.022, lack, 'lack');
  b.beide((s) => { const i = s * 0.025; const a = s * 0.94; const e = s * 0.9; const [p, q, u, v] = s > 0 ? [i, a, e, i] : [a, i, i, e]; b.scheibe([p, GU + 0.02, ZV + 0.02], [q, GU + 0.02, ZV + 0.02], [u, GO, ZV - 0.12], [v, GO, ZV - 0.12]); b.stab([s * 0.52, GU + 0.03, ZV + 0.045], [s * 0.18, GU + 0.36, ZV - 0.02], 0.008, F.schwarz, 'plastik', 5); b.stab([s * 0.42, GU + 0.1, ZV + 0.04], [s * 0.05, GU + 0.42, ZV - 0.03], 0.01, F.schwarz, 'gummi'); });
  // Dach, Sonnenblende, Positionslampen, Hörner
  const dach = (z, y, r = 0.2) => ({ z, P: rund(2.0, 1.86, GO - 0.02, y, 0.03, r, 5) });
  b.add(schale([dach(ZR - 0.05, 3.06), dach(3.3, 3.05), dach(ZV - 0.2, 2.98), { z: ZV - 0.06, P: rund(1.94, 1.7, GO, 2.85, 0.03, 0.1, 5) }]), lack, 'lack');
  b.add(blech([[GO + 0.12, ZV - 0.06], [GO + 0.09, ZV + 0.12], [GO - 0.03, ZV + 0.27]], -0.97, 0.97, 0.014), C, 'chrom');
  for (let i = -2; i <= 2; i++) { b.weich(0.13, 0.05, 0.13, 0.02, i * 0.36, 3.0 - Math.abs(i) * 0.008, ZV - 0.24, C, 'chrom'); b.weich(0.1, 0.055, 0.08, 0.02, i * 0.36, 3.015 - Math.abs(i) * 0.008, ZV - 0.2, F.amber, 'licht'); }
  b.beide((s) => b.dreh([[0.02, 0], [0.022, 0.42], [0.035, 0.52], [0.075, 0.6], [0.08, 0.61], [0.03, 0.56]], 'z', s * 0.54, 3.13, 3.02, C, 'chrom', 14));
  platz(b, { y: 1.12, zr: ZR + 0.02, zf: ZV - 0.02, w: 1.86, polster, tafel: '#3c2a20', neig: 0.85 });

  // Schlafkabine mit hohem Dach, Fenster, Lüfter, Staufach
  const SK = 1.2; const sk = (z, y1, w = 2.16) => ({ z, P: rund(w, w - 0.12, 0.98, y1, 0.05, 0.26, 6) });
  b.add(schale([sk(SK, 3.34, 2.12), sk(SK + 0.05, 3.39), sk(1.9, 3.4), sk(2.35, 3.3), sk(ZR - 0.02, 3.12)]), lack, 'lack');
  b.beide((s) => {
    b.weich(0.02, 0.11, 1.38, 0.006, s * 1.074, 1.62, 1.91, streif, 'lack', 0, 0, s * 0.024);
    b.weich(0.03, 0.4, 0.5, 0.02, s * 1.044, 2.42, 2.0, F.schwarz, 'gummi', 0, 0, s * 0.024); b.weich(0.034, 0.33, 0.43, 0.02, s * 1.046, 2.42, 2.0, '#20303a', 'chrom', 0, 0, s * 0.024);
    if (b.fein) { b.weich(0.022, 0.4, 0.6, 0.015, s * 1.078, 1.3, 1.62, lack, 'lack', 0, 0, s * 0.024); b.weich(0.03, 0.035, 0.1, 0.01, s * 1.094, 1.44, 1.62, C, 'chrom'); }
    b.lampe(0.08, 0.04, s * 1.085, 1.1, 1.9, s > 0 ? 'x+' : 'x-', F.amber, 0.02);
    // Auspuff: gelochter Hitzeschutz, Rohr mit schräg abgeschnittenem Ende
    const ax = s * 0.92; const az = 1.02;
    b.rohr([[s * 0.5, 0.9, 1.35], [s * 0.8, 0.86, 1.1], [ax, 1.0, az], [ax, 1.3, az]], 0.065, C, 'chrom', 10);
    b.dreh([[0.066, 0], [0.12, 0.05], [0.125, 0.1], [0.125, 1.35], [0.12, 1.4], [0.075, 1.48]], 'y', ax, 1.25, az, C, 'chrom', 20);
    b.rolle(0.076, 1.45, 'y', ax, 3.35, az, C, 'chrom', 18); b.rohr([[ax, 4.05, az], [ax, 4.16, az - 0.01], [ax, 4.27, az - 0.07], [ax, 4.33, az - 0.17]], 0.076, C, 'chrom', 18); b.rolle(0.068, 0.012, 'z', ax, 4.335, az - 0.175, '#0a0a0a', 'matt', 14);
    if (b.fein) for (let i = 0; i < 9; i++) for (let k = -2; k <= 2; k++) { const w = -Math.PI / 2 + k * 0.42; b.kiste(0.02, 0.09, 0.012, ax + Math.cos(w) * 0.125 * 1, 1.5 + i * 0.13, az + Math.sin(w) * 0.125, '#26292b', 'matt', 0, Math.PI / 2 - w); }
    b.stab([ax, 2.9, az + 0.05], [s * 0.86, 2.9, SK + 0.02], 0.02, C, 'chrom', 8); b.stab([ax, 1.9, az + 0.05], [s * 0.86, 1.9, SK + 0.02], 0.02, C, 'chrom', 8);
  });
  // Arbeitsbühne, Leitungen, Rückwandlampe
  b.weich(0.9, 0.03, 0.55, 0.01, 0, 1.06, 0.92, F.alu, 'alu'); if (b.fein) for (let i = 0; i < 7; i++) b.kiste(0.86, 0.012, 0.018, 0, 1.08, 0.72 + i * 0.065, F.grau, 'stahl');
  b.lampe(0.16, 0.1, 0.4, 2.7, SK - 0.02, 'z-', F.birne);
  leitungen(b, SK - 0.03, 1.75, 0.72, 1.62);
  return b;
}

/** Frontlenker-Zugmaschine: hohes Fahrerhaus über dem Motor, große Scheibe, Dachspoiler, Seitenschürzen */
export function frontlenker(b, { lack = '#eceeec', zier = '#1f6b57', polster = NACHTBLAU } = {}) {
  const ZF = 4.16; const ZR = 1.92; const VA = 2.86; const HA = -0.62; const R = 0.51; const P = '#2b2f32';
  rahmen(b, -1.25, 3.5, [HA], R);
  b.beide((s) => { b.rad(s * 0.92, R, HA, R, 0.28, s, 'zwilling'); b.rad(s * 1.06, R, VA, R, 0.31, s, 'vorn'); });
  b.rolle(0.08, 1.9, 'x', 0, R - 0.05, VA, F.dunkel, 'matt', 8);
  b.beide((s) => { const x = s * 0.94; b.add(blech(bogen(R, HA, R + 0.1, 0.12, 3.0, 12), x - 0.31, x + 0.31, 0.03), P, 'plastik'); b.stab([s * 0.45, 1.0, HA], [s * 0.7, 1.09, HA], 0.03, F.dunkel, 'matt', 6); });

  // Unterbau: Radkasten, Einstieg, Stoßfänger
  const Y0 = 1.32; const GU = 2.02; const GO = 2.84; const W = 2.44;
  b.beide((s) => {
    const x0 = s > 0 ? 0.72 : -1.23; const x1 = x0 + 0.51;
    b.add(blech(bogen(R, VA, R + 0.13, 0.0, Math.PI, 16), x0, x1, 0.05, 0.9), P, 'plastik');
    b.weich(0.5, 0.42, 0.42, 0.05, s * 0.975, 1.12, 3.78, lack, 'lack'); b.weich(0.5, 0.5, 0.34, 0.04, s * 0.97, 1.09, 2.09, P, 'plastik');
    // Trittstufen vor dem Rad
    b.weich(0.46, 0.62, 0.5, 0.05, s * 0.98, 0.66, 3.77, P, 'plastik'); for (const y of [0.46, 0.8]) { b.kiste(0.1, 0.2, 0.36, s * 1.185, y + 0.06, 3.74, F.schwarz, 'matt'); b.kiste(0.12, 0.025, 0.36, s * 1.18, y - 0.04, 3.74, F.alu, 'alu'); }
  });
  b.weich(1.7, 0.34, 2.2, 0.05, 0, 1.2, 3.0, F.dunkel, 'matt'); // Motorkasten unter dem Boden
  const st = (z, w, y0, y1, r) => ({ z, P: rund(w, w, y0, y1, r, r, 4) });
  b.add(schale([st(ZF - 0.36, 2.46, 0.36, 0.92, 0.06), st(ZF - 0.02, 2.46, 0.36, 0.92, 0.08), st(ZF + 0.12, 2.36, 0.4, 0.9, 0.1), st(ZF + 0.17, 2.1, 0.46, 0.86, 0.12)]), lack, 'lack');
  b.weich(1.3, 0.2, 0.05, 0.03, 0, 0.6, ZF + 0.16, F.schwarz, 'plastik'); for (let i = 0; i < 4 && b.fein; i++) b.kiste(1.24, 0.014, 0.012, 0, 0.54 + i * 0.042, ZF + 0.19, P, 'plastik');
  b.weich(0.54, 0.13, 0.014, 0.005, 0, 0.78, ZF + 0.176, '#f0eee6', 'plastik'); if (b.fein) for (let i = 0; i < 7; i++) b.kiste(0.045, 0.075, 0.006, -0.2 + i * 0.066, 0.78, ZF + 0.186, '#17191b', 'plastik');
  b.weich(2.3, 0.16, 0.3, 0.05, 0, 0.4, ZF + 0.03, P, 'plastik');
  b.beide((s) => { // Scheinwerfer: um die Ecke gezogenes Gehäuse mit zwei Linsen, Tagfahrlicht als Winkel
    const y = 0.8; const v = (u, d = 0) => [s * (1.02 + Math.cos(0.42) * u), ZF + 0.1 - Math.sin(0.42) * u + d];
    { const [x, z] = v(-0.06); b.weich(0.62, 0.31, 0.12, 0.05, x, y, z, F.schwarz, 'plastik', 0, s * 0.42); }
    for (const [u, r] of [[-0.2, 0.085], [0.02, 0.085]]) { const [x, z] = v(u, 0.055); b.dreh([[0.001, 0], [r * 0.7, 0], [r, 0.03], [r * 0.94, 0.035], [r * 0.6, 0.012], [0.001, 0.012]], 'z', x, y - 0.01, z, C2, 'chrom', 20); b.rolle(r * 0.7, 0.014, 'z', x, y - 0.01, z + 0.026, F.birne, 'licht', 18); }
    { const [x, z] = v(-0.06, 0.06); b.weich(0.54, 0.024, 0.03, 0.01, x, y + 0.115, z, '#ffffff', 'licht', 0, s * 0.42); } { const [x, z] = v(-0.33, 0.055); b.weich(0.024, 0.2, 0.03, 0.01, x, y + 0.02, z, '#ffffff', 'licht', 0, s * 0.42); }
    { const [x, z] = v(0.18, 0.045); b.weich(0.1, 0.15, 0.04, 0.02, x, y - 0.01, z, F.amber, 'licht', 0, s * 0.42); }
    b.lampe(0.17, 0.08, s * 0.8, 0.5, ZF + 0.165, 'z+', F.birne, 0.02);
    b.weich(0.03, 0.8, 0.02, 0.008, s * 0.9, 1.44, ZF + 0.055, P, 'plastik'); // Fuge zum Eckblech
    for (let i = 0; i < 3 && b.fein; i++) b.weich(0.2, 0.03, 0.03, 0.01, s * 1.045, 1.72 - i * 0.07, ZF + 0.026, F.schwarz, 'plastik', 0, s * 0.75);
  });

  // Fahrerhaus: vorn gewölbt, Kühlergrill bis unter die Scheibe
  const vorn = (z, w, y0, y1, r = 0.1) => ({ z, P: rund(w, w, y0, y1, r, r, 4) });
  b.add(schale([vorn(ZF - 0.5, W, Y0 - 0.42, GU, 0.04), vorn(ZF - 0.16, W, Y0 - 0.42, GU, 0.05), vorn(ZF - 0.02, W - 0.12, Y0 - 0.4, GU - 0.005, 0.07), vorn(ZF + 0.06, W - 0.38, Y0 - 0.37, GU - 0.02, 0.09)]), lack, 'lack');
  b.weich(1.72, 0.84, 0.07, 0.05, 0, 1.42, ZF + 0.05, F.schwarz, 'plastik');
  for (let i = 0; i < (b.fein ? 6 : 3); i++) { const y = 1.12 + i * (b.fein ? 0.122 : 0.26); b.weich(1.6 - Math.abs(i - 2.5) * 0.02, 0.055, 0.05, 0.02, 0, y, ZF + 0.085, i === 5 ? C2 : P, i === 5 ? 'chrom' : 'plastik', 0.5); }
  b.add(wappen(), C2, 'chrom', 0, 1.88, ZF + 0.075);
  b.beide((s) => {
    // Türen, Säulen, Fenster
    b.add(schale([ZR, ZF - 0.44].map((z) => ({ z, P: rund(0.09, 0.05, Y0 - 0.42, GU, 0.02, 0.02, 2, s * (W / 2 - 0.045)) }))), lack, 'lack');
    for (const [z, zo, d] of [[ZR + 0.06, ZR + 0.06, 0.12], [2.62, 2.62, 0.1], [ZF - 0.19, ZF - 0.38, 0.11]]) b.stab([s * (W / 2 - 0.06), GU - 0.02, z], [s * (W / 2 - 0.09), GO + 0.02, zo], d / 2, z > 3 ? F.schwarz : lack, z > 3 ? 'plastik' : 'lack');
    b.kiste(0.04, GO - GU + 0.02, 0.56, s * (W / 2 - 0.075), (GU + GO) / 2, 2.31, lack, 'lack', 0, 0, s * 0.036);
    const x0 = s * (W / 2 - 0.045); const x1 = s * (W / 2 - 0.075); const [a, e, g, h] = s > 0 ? [2.67, ZF - 0.24, ZF - 0.42, 2.67] : [ZF - 0.24, 2.67, 2.67, ZF - 0.42];
    b.scheibe([x0, GU, a], [x0, GU, e], [x1, GO, g], [x1, GO, h]); b.weich(0.03, 0.035, 1.3, 0.012, s * (W / 2 - 0.035), GU, 3.28, F.schwarz, 'gummi');
    if (b.fein) { for (const z of [2.62, ZF - 0.36]) b.kiste(0.006, 1.06, 0.012, s * (W / 2 + 0.002), 1.47, z, F.schwarz, 'matt'); b.kiste(0.006, 0.012, 1.18, s * (W / 2 + 0.002), 0.945, 3.21, F.schwarz, 'matt'); b.weich(0.022, 0.42, 0.52, 0.015, s * (W / 2 + 0.001), 1.3, 2.26, lack, 'lack'); b.weich(0.026, 0.03, 0.09, 0.01, s * (W / 2 + 0.008), 1.44, 2.26, P, 'plastik'); }
    b.weich(0.035, 0.05, 0.2, 0.015, s * (W / 2 + 0.012), 1.78, 2.78, P, 'plastik');
    b.rohr([[s * (W / 2 - 0.02), 1.55, 2.56], [s * (W / 2 + 0.05), 1.58, 2.56], [s * (W / 2 + 0.05), 2.5, 2.56], [s * (W / 2 - 0.05), 2.53, 2.56]], 0.015, P, 'plastik', 7);
    // Zierstreifen: breiter Bogen von der Tür zum Dach
    b.weich(0.012, 0.12, 2.0, 0.004, s * (W / 2 + 0.003), 1.1, 2.94, zier, 'lack'); b.weich(0.012, 0.045, 2.0, 0.004, s * (W / 2 + 0.003), 1.22, 2.94, zier, 'lack');
    // Spiegel: großes Gehäuse mit zwei Gläsern, Rampenspiegel
    b.weich(0.25, 0.72, 0.13, 0.06, s * (W / 2 + 0.22), 2.36, ZF - 0.02, P, 'plastik', 0, s * 0.1); b.kiste(0.2, 0.4, 0.006, s * (W / 2 + 0.22), 2.47, ZF - 0.09, '#aebfc8', 'chrom', 0, s * 0.1); b.kiste(0.2, 0.2, 0.006, s * (W / 2 + 0.22), 2.14, ZF - 0.09, '#aebfc8', 'chrom', 0, s * 0.1);
    for (const y of [2.12, 2.64]) b.stab([s * (W / 2 - 0.08), y, ZF - 0.2], [s * (W / 2 + 0.16), y, ZF - 0.04], 0.02, P, 'plastik', 6); b.lampe(0.1, 0.03, s * (W / 2 + 0.24), 2.36, ZF + 0.045, 'z+', F.amber, 0.02);
    // Seitenschürzen mit Tank
    b.add(schale([{ z: 0.62, P: rund(0.62, 0.6, 0.34, 1.06, 0.12, 0.08, 4, s * 0.92) }, { z: 1.86, P: rund(0.62, 0.6, 0.34, 1.06, 0.12, 0.08, 4, s * 0.92) }]), s > 0 ? F.alu : P, s > 0 ? 'alu' : 'plastik');
    if (s > 0) { for (const z of [0.86, 1.6]) b.kiste(0.64, 0.75, 0.05, s * 0.92, 0.7, z, P, 'plastik'); b.rolle(0.07, 0.06, 'y', s * 1.02, 1.08, 1.24, F.schwarz, 'plastik', 14); } else { b.lampe(0.14, 0.05, s * 1.235, 0.88, 1.24, 'x-', F.amber, 0.02); b.rolle(0.12, 0.6, 'z', s * 0.8, 1.2, 1.25, F.alu, 'alu', 16); }
    b.lampe(0.1, 0.04, s * (W / 2 + 0.005), 0.99, 2.12, s > 0 ? 'x+' : 'x-', F.amber, 0.02);
  });
  // Scheibe: in der Mitte vorgewölbt, drei Felder ohne Steg; Wischer
  const fu = [[-1.1, ZF - 0.17], [-0.62, ZF + 0.02], [0.62, ZF + 0.02], [1.1, ZF - 0.17]]; const fo = [[-1.06, ZF - 0.37], [-0.6, ZF - 0.2], [0.6, ZF - 0.2], [1.06, ZF - 0.37]];
  for (let i = 0; i < 3; i++) b.scheibe([fu[i][0], GU, fu[i][1]], [fu[i + 1][0], GU, fu[i + 1][1]], [fo[i + 1][0], GO, fo[i + 1][1]], [fo[i][0], GO, fo[i][1]]);
  for (const [x, d] of [[-0.72, 0.6], [0.05, 0.6], [0.72, 0.42]]) { b.stab([x, GU + 0.0, ZF + 0.03], [x + d * 0.7, GU + 0.2, ZF - 0.01], 0.01, F.schwarz, 'plastik', 5); b.stab([x + d * 0.05, GU + 0.09, ZF + 0.015], [x + d, GU + 0.17, ZF - 0.01], 0.011, F.schwarz, 'gummi'); }
  // Hochdach mit Spoiler, Sonnenblende, Lampenreihe
  const da = (z, y0, y1, w, r) => ({ z, P: rund(w, w - 0.18, y0, y1, 0.04, r, 6) });
  b.add(schale([da(ZR, GO - 0.02, 3.72, W, 0.3), da(2.5, GO - 0.02, 3.72, W, 0.3), da(3.05, GO - 0.02, 3.62, W, 0.3), da(3.5, GO - 0.02, 3.34, W - 0.02, 0.24), da(ZF - 0.32, GO - 0.01, 3.02, W - 0.12, 0.12)]), lack, 'lack');
  b.kiste(W - 0.1, GO - GU + 0.9, 0.05, 0, (GO + GU) / 2 - 0.4, ZR + 0.03, lack, 'lack');
  b.add(blech([[2.98, ZF - 0.34], [2.93, ZF - 0.08], [2.8, ZF + 0.12]], -1.1, 1.1, 0.02), '#1c2326', 'plastik');
  b.beide((s) => { b.lampe(0.16, 0.07, s * 0.86, 3.2, 3.62, 'z+', F.birne, 0.05); b.lampe(0.16, 0.07, s * 0.56, 3.2, 3.64, 'z+', F.birne, 0.05); b.dreh([[0.05, 0], [0.06, 0.02], [0.055, 0.09], [0.03, 0.13], [0.001, 0.135]], 'y', s * 0.78, 3.69, 2.6, F.amber, 'licht', 14);
b.weich(0.035, 2.15, 0.46, 0.015, s * (W / 2 - 0.05), 2.36, ZR - 0.2, lack, 'lack', 0, s * -0.07); b.weich(0.04, 2.15, 0.05, 0.015, s * (W / 2 - 0.068), 2.36, ZR - 0.44, F.schwarz, 'gummi', 0, s * -0.07); });
  platz(b, { y: 1.42, zr: 2.5, zf: ZF - 0.12, w: W - 0.24, polster, tafel: '#2f3336', neig: 0.62 });
  // Liege hinter den Sitzen
  b.weich(W - 0.2, 0.18, 0.52, 0.06, 0, 1.92, ZR + 0.32, '#3a4a58', 'stoff'); b.weich(0.5, 0.1, 0.32, 0.05, 0.72, 2.05, ZR + 0.32, '#e8e6de', 'stoff');
  // Bühne, Leitungen
  b.weich(0.9, 0.03, 0.8, 0.01, 0, 1.06, 1.3, F.alu, 'alu'); if (b.fein) for (let i = 0; i < 9; i++) b.kiste(0.86, 0.012, 0.018, 0, 1.08, 0.97 + i * 0.08, F.grau, 'stahl');
  leitungen(b, ZR - 0.04, 1.8, 0.96, 1.5);
  return b;
}
const C2 = F.chrom;

/** Schmuckstück am Grill: drei Wellen in einem Ring (erfunden) */
function wappen() { return schale([{ z: 0, P: rund(0.2, 0.2, -0.07, 0.07, 0.06, 0.06, 4) }, { z: 0.02, P: rund(0.17, 0.17, -0.055, 0.055, 0.05, 0.05, 4) }]); }

/** Achsen des Aufliegers mit Kotflügeln und Schmutzfängern */
function auflieger(b, achsen, x, r = 0.5) {
  for (const z of achsen) { b.rolle(0.075, 2.0, 'x', 0, r, z, F.dunkel, 'matt', 10); b.beide((s) => { b.rad(s * x, r, z, r, 0.36, s, 'vorn', F.alu, 'alu'); b.rolle(0.12, 0.26, 'y', s * 0.5, 0.78, z - 0.32, F.schwarz, 'gummi', 12); b.stab([s * 0.5, 0.52, z], [s * 0.5, 0.82, z + 0.42], 0.05, F.dunkel, 'matt'); }); }
}
function stuetzen(b, z, y1, x = 0.86) {
  b.beide((s) => { b.kiste(0.15, y1 - 0.5, 0.15, s * x, (y1 + 0.5) / 2, z, F.grau, 'stahl'); b.kiste(0.11, 0.5, 0.11, s * x, 0.36, z, F.hell, 'stahl'); b.weich(0.3, 0.04, 0.3, 0.01, s * x, 0.12, z, F.grau, 'stahl'); });
  b.rolle(0.025, x * 2, 'x', 0, y1 - 0.35, z, F.grau, 'stahl', 8);
  if (b.fein) b.rohr([[-x - 0.08, y1 - 0.35, z], [-x - 0.16, y1 - 0.35, z], [-x - 0.16, y1 - 0.62, z], [-x - 0.28, y1 - 0.62, z]], 0.014, F.grau, 'stahl', 6);
}
function heck(b, z, y = 0.8) {
  b.weich(2.44, 0.12, 0.1, 0.03, 0, 0.5, z + 0.1, F.grau, 'stahl'); b.weich(2.44, 0.2, 0.06, 0.02, 0, y, z, F.dunkel, 'matt');
  b.beide((s) => { b.kiste(0.08, y - 0.5, 0.08, s * 0.6, (y + 0.5) / 2, z + 0.1, F.grau, 'stahl'); for (const [d, c, st] of [[0, F.rot, 'licht'], [0.16, F.amber, 'licht'], [-0.16, F.birne, 'sanft']]) b.lampe(0.13, 0.12, s * (0.94 + d), y, z - 0.035, 'z-', c); for (let i = 0; i < 5; i++) b.kiste(0.1, 0.1, 0.006, s * (0.72 - i * 0.11), y - 0.0, z - 0.033, i % 2 ? '#f0f0ec' : '#c8202a', 'plastik'); });
  b.weich(0.5, 0.12, 0.012, 0.005, 0, y - 0.2, z - 0.01, '#f0eee6', 'plastik');
}

/** Tankauflieger: polierter Kessel mit Bauchbinde, Laufsteg, Domdeckeln, Leiter und Armaturenkasten */
export function tankauflieger(b, { binde = '#1b4f7d', kessel = F.hell } = {}) {
  const V = 0.86; const H = -9.35; const Y = 2.34; const rx = 1.2; const ry = 1.02; const n = b.fein ? 44 : 20;
  const oval = (z, k) => ({ z, P: Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; const c = Math.cos(a); const s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.86 * rx * k, Y + Math.sign(s) * Math.abs(s) ** 0.86 * ry * k]; }) });
  b.add(schale([[H - 0.26, 0.55], [H - 0.2, 0.78], [H - 0.09, 0.94], [H, 1], [V - 0.0, 1], [V + 0.09, 0.94], [V + 0.2, 0.78], [V + 0.26, 0.55]].map(([z, k]) => oval(z, k)), { knick: 0.9 }), kessel, 'alu');
  for (const z of [H + 0.02, H + 2.1, H + 4.15, H + 6.2, H + 8.2, V - 0.02]) b.add(schale([oval(z - 0.05, 1.012), oval(z + 0.05, 1.012)]), F.chrom, 'chrom');
  // Bauchbinde seitlich
  b.beide((s) => { b.weich(0.02, 0.4, 7.9, 0.006, s * 1.196, Y, H + 4.15, binde, 'lack'); b.weich(0.022, 0.05, 7.9, 0.006, s * 1.196, Y + 0.29, H + 4.15, '#e0a81c', 'lack');
    for (const z of [H + 1.2, H + 4.6, H + 7.6]) b.lampe(0.1, 0.045, s * 1.215, Y - 0.32, z, s > 0 ? 'x+' : 'x-', F.amber, 0.02);
    b.weich(0.03, 0.42, 0.42, 0.006, s * 1.2, Y - 0.02, H + 0.62, '#e8641c', 'plastik'); b.kiste(0.034, 0.02, 0.4, s * 1.2, Y - 0.02, H + 0.62, F.schwarz, 'plastik');
    // Träger, seitlicher Schutzbügel, Schlauchrohr
    b.kiste(0.12, 0.3, 9.4, s * 0.5, 1.22, H + 5.0, F.grau, 'matt'); for (const y of [0.62, 0.92]) b.weich(0.05, 0.1, 3.3, 0.015, s * 1.17, y, -3.2, F.alu, 'alu'); for (const z of [-4.6, -3.2, -1.8]) b.kiste(0.06, 0.62, 0.06, s * 1.13, 0.94, z, F.grau, 'matt');
    b.rolle(0.09, 5.2, 'z', s * 0.98, 1.24, -3.6, F.alu, 'alu', 14);
    b.add(blech([[1.0, H + 0.0], [1.1, H + 0.25], [1.13, H + 0.5], [1.13, H + 3.9], [1.08, H + 4.1], [0.95, H + 4.3]], s * 1.02 - 0.2, s * 1.02 + 0.2, 0.03), F.alu, 'alu'); b.kiste(0.38, 0.45, 0.02, s * 1.02, 0.55, H - 0.02, F.schwarz, 'gummi'); });
  b.weich(0.9, 0.08, 1.7, 0.02, 0, SATTEL + 0.03, 0.05, F.dunkel, 'matt'); b.kiste(1.0, 0.18, 1.5, 0, SATTEL + 0.14, 0.05, F.grau, 'matt'); b.kiste(0.05, 0.5, 1.2, 0.35, SATTEL + 0.3, 0.1, F.grau, 'matt'); b.kiste(0.05, 0.5, 1.2, -0.35, SATTEL + 0.3, 0.1, F.grau, 'matt');
  auflieger(b, [H + 0.86, H + 2.14, H + 3.42], 1.0);
  stuetzen(b, -1.55, 1.3);
  heck(b, H - 0.22, 0.86);
  // Laufsteg mit Klappgeländer und Domdeckel
  const T = Y + ry;
  b.kiste(0.62, 0.03, 8.7, 0, T + 0.05, H + 4.7, F.grau, 'stahl'); b.beide((s) => { b.kiste(0.03, 0.09, 8.9, s * 0.42, T + 0.06, H + 4.7, F.alu, 'alu'); for (const y of [0.42, 0.72]) b.rolle(0.018, 8.4, 'z', s * 0.46, T + y, H + 4.6, F.hell, 'alu', 6); for (let i = 0; i < 7; i++) b.stab([s * 0.44, T, H + 0.45 + i * 1.38], [s * 0.46, T + 0.72, H + 0.45 + i * 1.38], 0.016, F.hell, 'alu', 6); });
  for (const z of [H + 1.05, H + 3.1, H + 5.2, H + 7.2, V - 0.7]) { b.dreh([[0.27, 0], [0.27, 0.12], [0.3, 0.12], [0.3, 0.15], [0.26, 0.18], [0.001, 0.2]], 'y', 0, T + 0.02, z, F.alu, 'alu', 20); if (b.fein) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.kiste(0.05, 0.07, 0.05, Math.cos(a) * 0.29, T + 0.14, z + Math.sin(a) * 0.29, F.chrom, 'chrom', 0, -a); } }
  // Leiter am Heck
  b.beide((s) => b.rohr([[s * 0.2 - 0.5, 0.95, H - 0.36], [s * 0.2 - 0.5, 2.2, H - 0.4], [s * 0.2 - 0.5, T + 0.0, H - 0.3], [s * 0.2 - 0.5, T + 0.7, H - 0.05], [s * 0.2 - 0.5, T + 0.72, H + 0.3]], 0.018, F.hell, 'alu', 7)); for (let i = 0; i < 8; i++) b.rolle(0.013, 0.4, 'x', -0.5, 1.1 + i * 0.29, H - 0.38, F.hell, 'alu', 6);
  // Armaturenkasten rechts mit Hähnen und Anschlüssen
  b.weich(0.36, 0.56, 1.7, 0.03, -1.02, 0.86, -5.05 + 3.0 - 1.0 + 0.3, F.alu, 'alu');
  if (b.fein) for (let i = 0; i < 4; i++) { const z = -3.4 + i * 0.42; b.rolle(0.075, 0.08, 'x', -1.23, 0.76, z, F.chrom, 'chrom', 16); b.rolle(0.085, 0.03, 'x', -1.28, 0.76, z, ['#c8202a', '#2a9d4a', '#e0a81c', '#2a62b8'][i], 'plastik', 16); b.stab([-1.21, 1.0, z], [-1.21, 1.1, z + 0.09], 0.012, F.rot, 'plastik', 6); }
  b.weich(0.5, 0.3, 0.012, 0.004, 0.55, 1.12, H - 0.27, '#e8641c', 'plastik'); b.kiste(0.48, 0.012, 0.006, 0.55, 1.12, H - 0.279, F.schwarz, 'plastik');
  b.beide((s) => { b.dreh([[0.001, 0], [0.07, 0], [0.075, 0.05], [0.075, 0.42], [0.05, 0.47], [0.001, 0.47]], 'y', s * 0.72, 1.35, 0.98, '#c8202a', 'lack', 14); });
  return b;
}

/** Containerauflieger ohne Container; der steht auf Höhe `CONTAINER_Y` von z = 0,92 bis −11,28 */
export const CONTAINER_Y = 1.42;
export function containerauflieger(b, { lack = '#38444c' } = {}) {
  const V = 0.92; const H = V - 12.2; const M = (V + H) / 2; const K = '#e0a81c';
  b.beide((s) => {
    b.kiste(0.16, 0.04, 12.1, s * 0.48, CONTAINER_Y - 0.05, M, lack, 'lack'); b.kiste(0.05, 0.36, 9.6, s * 0.48, 1.19, M - 1.2, lack, 'lack'); b.kiste(0.05, 0.16, 2.6, s * 0.48, CONTAINER_Y - 0.14, V - 1.35, lack, 'lack'); b.kiste(0.18, 0.04, 9.6, s * 0.48, 1.0, M - 1.2, lack, 'lack');
    for (const y of [0.6, 0.88]) b.weich(0.05, 0.11, 3.8, 0.015, s * 1.18, y, -4.6, F.alu, 'alu'); for (const z of [-6.2, -4.6, -3.0]) { b.kiste(0.06, 0.62, 0.06, s * 1.14, 0.94, z, lack, 'lack'); b.kiste(0.66, 0.07, 0.07, s * 0.82, 1.2, z, lack, 'lack'); }
    b.add(blech([[0.98, H + 0.3], [1.1, H + 0.55], [1.13, H + 0.8], [1.13, H + 4.3], [1.08, H + 4.5], [0.95, H + 4.7]], s * 1.02 - 0.2, s * 1.02 + 0.2, 0.03), F.schwarz, 'plastik'); b.kiste(0.38, 0.45, 0.02, s * 1.02, 0.55, H + 0.26, F.schwarz, 'gummi');
    for (const z of [V - 0.09, H + 0.09]) { b.weich(0.2, 0.14, 0.2, 0.02, s * 1.1, CONTAINER_Y - 0.09, z, K, 'lack'); b.rolle(0.035, 0.1, 'y', s * 1.1, CONTAINER_Y - 0.2, z, F.chrom, 'stahl', 10); b.stab([s * 1.1, CONTAINER_Y - 0.24, z], [s * 1.24, CONTAINER_Y - 0.24, z], 0.012, F.rot, 'plastik', 6); }
    for (const z of [-1.2, -4.1, -7.2, -9.8]) b.lampe(0.1, 0.045, s * 1.21, CONTAINER_Y - 0.12, z, s > 0 ? 'x+' : 'x-', F.amber, 0.02);
  });
  for (const z of [V - 0.09, -2.0, -5.0, -8.2, H + 0.09]) b.kiste(2.36, 0.12, 0.16, 0, CONTAINER_Y - 0.09, z, lack, 'lack');
  for (let z = -3; z > H; z -= 1.5) b.kiste(0.92, 0.22, 0.06, 0, 1.18, z, lack, 'lack');
  b.weich(1.1, 0.05, 1.7, 0.02, 0, SATTEL + 0.02, 0, F.dunkel, 'matt');
  auflieger(b, [H + 1.15, H + 2.46, H + 3.77], 1.0);
  stuetzen(b, -1.75, 1.3); heck(b, H + 0.02, 0.86);
  // Palettenkasten, Reserverad, Luftkessel, Feuerlöscher
  b.weich(0.5, 0.46, 1.1, 0.04, 0.86, 0.72, -2.55, P2, 'plastik'); b.rolle(0.5, 0.3, 'x', -0.72, 0.72, -2.7, F.gummi, 'gummi', 24); b.rolle(0.3, 0.31, 'x', -0.72, 0.72, -2.7, F.alu, 'alu', 18);
  b.beide((s) => b.rolle(0.12, 0.8, 'z', s * 0.24, 0.86, -6.0, F.dunkel, 'matt', 12));
  return b;
}
const P2 = '#2b2f32';
