import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, cyl } from './geom.js';
import { quads, haeuschen } from './liftstation.js';

// Schlepplift: schräge Mittelstütze mit Ausleger, waagrechtem Umlenkrad und Antriebskasten, Rollenbatterien
// auf Seilhöhe und einem Rahmen darüber. Die Bügel hängen an einem gebogenen Arm mit Seiltrommel:
// eingezogen hängt nur der Stiel herunter, beim Ziehen läuft ein dünnes Seil schräg nach hinten.
//
// Stations-Koordinaten wie in liftstation.js: Ursprung im Umlenkrad am Boden, +z zur Strecke,
// −x Bergauf-Seite, +x Rückkehr. Die Arme der Bügel stehen immer nach außen, innen ist Platz für die Technik.

const FURN = { cam: false };
const HELL = '#c2c7ca';
const STAHL = '#a2a9ae';
const GRAU = '#7d848a';
const DUNKEL = '#4a5056';
const SCHWARZ = '#1f2225';
const ROT = '#c4302b';
const BETON = '#a7a39b';

/** Maße des Bügels: Trommel neben dem Seil (aus), Seilauslass darunter, Stiellänge, Weg hinter der Klemme. */
export const BUEGEL = { aus: 0.3, auslass: 1.52, stiel: 1.2, zug: 2.6, hoehe: 0.82, vor: 0.2 };

/**
 * Lage des Bügels zur Klemme o (x, y, z, Fahrtrichtung h): Seilauslass o*, Mitte des Querholzes a*, Richtung vom
 * Querholz zum Auslass d*, Abstand lang. ex = 0 eingezogen (hängt senkrecht) … 1 gezogen (schräg hinten, am Boden).
 */
export function buegelLage(o, ex, boden, out) {
  const B = BUEGEL;
  const ch = Math.cos(o.h);
  const sh = Math.sin(o.h);
  const k = Math.max(0, ex);
  out.ox = o.x - B.aus * ch;
  out.oy = o.y - B.auslass;
  out.oz = o.z + B.aus * sh;
  out.ax = out.ox - sh * B.zug * k;
  out.az = out.oz - ch * B.zug * k;
  const y0 = out.oy - B.stiel - 0.02;
  out.ay = y0 + (ex > 0.02 ? (boden(out.ox - sh * B.zug, out.oz - ch * B.zug) + B.hoehe - y0) * ex : 0);
  const dx = out.ox - out.ax;
  const dy = out.oy - out.ay;
  const dz = out.oz - out.az;
  out.lang = Math.hypot(dx, dy, dz);
  out.dx = dx / out.lang;
  out.dy = dy / out.lang;
  out.dz = dz / out.lang;
  return out;
}

const rohr = (pts, r, hex, n = 10, seg = 6) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, seg), hex);
const walze = (r, w, hex, seg = 16) => paint(new THREE.CylinderGeometry(r, r, w, seg).rotateZ(Math.PI / 2), hex);

/** Klemme, gebogener Arm und Seiltrommel. Ursprung am Seil, Arm nach −x. */
export function trommelGeo() {
  const x = -BUEGEL.aus;
  const y = -1.12;
  const p = [
    paint(new THREE.BoxGeometry(0.1, 0.1, 0.3).translate(-0.01, 0.05, 0), DUNKEL),
    walze(0.045, 0.2, STAHL, 8).translate(-0.06, 0.08, 0.08),
    walze(0.045, 0.2, STAHL, 8).translate(-0.06, 0.08, -0.08),
    rohr([[-0.04, 0.08, 0], [-0.2, 0.08, 0], [-0.4, -0.08, 0], [-0.5, -0.36, 0], [-0.47, -0.66, 0], [x - 0.02, -0.88, 0]], 0.034, STAHL),
    walze(0.25, 0.17, GRAU, 20).translate(x, y, 0), // Trommelgehäuse
    walze(0.262, 0.04, STAHL, 20).translate(x - 0.06, y, 0),
    walze(0.262, 0.04, STAHL, 20).translate(x + 0.06, y, 0),
    walze(0.09, 0.23, DUNKEL, 12).translate(x, y, 0),
    paint(new THREE.CylinderGeometry(0.06, 0.09, 0.12, 10).translate(x, y - 0.29, 0), DUNKEL), // Seilauslass
    paint(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 10).translate(x, y - 0.37, 0), SCHWARZ),
  ];
  for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; p.push(walze(0.02, 0.21, HELL, 6).translate(x, y + 0.18 * Math.cos(a), 0.18 * Math.sin(a))); }
  return mergeGeometries(p);
}

/** Bügel: Ursprung in der Mitte des Querholzes, Stiel nach +y. Querholz geschwungen, Enden nach oben. */
export function buegelGeo() {
  const S = BUEGEL.stiel;
  return mergeGeometries([
    paint(new THREE.CylinderGeometry(0.02, 0.02, S - 0.1, 8).translate(0, S / 2, 0), '#c8552c'),
    paint(new THREE.CylinderGeometry(0.036, 0.03, 0.14, 8).translate(0, S - 0.06, 0), SCHWARZ),
    paint(new THREE.CylinderGeometry(0.026, 0.05, 0.16, 8).translate(0, 0.08, 0), SCHWARZ),
    rohr([[-0.62, 0.1, 0], [-0.46, 0.035, 0], [-0.22, 0.005, 0], [0, 0.01, 0], [0.22, 0.005, 0], [0.46, 0.035, 0], [0.62, 0.1, 0]], 0.034, SCHWARZ, 16, 8),
  ]);
}

/** Umlenkrad: zwei schlanke Ringe übereinander, dünne Speichen, kräftige Nabe. */
export function radGeo(R) {
  const p = [
    paint(new THREE.TorusGeometry(R - 0.02, 0.05, 8, 44).rotateX(Math.PI / 2), SCHWARZ),
    paint(new THREE.TorusGeometry(R + 0.03, 0.028, 6, 44).rotateX(Math.PI / 2).translate(0, -0.1, 0), DUNKEL),
    paint(new THREE.TorusGeometry(R - 0.12, 0.03, 6, 40).rotateX(Math.PI / 2).translate(0, -0.18, 0), DUNKEL),
    paint(new THREE.CylinderGeometry(0.24, 0.3, 0.3, 18).translate(0, -0.06, 0), GRAU),
    paint(new THREE.CylinderGeometry(0.13, 0.13, 0.2, 14).translate(0, 0.16, 0), HELL),
  ];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    p.push(paint(new THREE.BoxGeometry(R - 0.24, 0.07, 0.09).translate(0.22 + (R - 0.24) / 2, -0.03, 0).rotateY(a), k % 3 ? GRAU : HELL));
    p.push(paint(new THREE.BoxGeometry(0.05, 0.16, 0.05).translate(R - 0.1, -0.09, 0).rotateY(a), DUNKEL));
  }
  return mergeGeometries(p);
}

/** Seilrolle (Achse x): dunkler Gummi, helle Felge, Nabe; am Ende der Batterie rot. */
function rolleGeo(r, rot = false) {
  return [walze(r, 0.09, SCHWARZ, 16), walze(r * 0.74, 0.12, rot ? ROT : '#dfe2e3', 14), walze(r * 0.24, 0.16, DUNKEL, 8)];
}

/** Körper mit vier Ecken oben und unten: Halbbreite x und Spanne z je Höhe. */
function keil(xa, [za0, za1], ya, xb, [zb0, zb1], yb, hex, cx = 0) {
  const U = [[-xa, za0], [xa, za0], [xa, za1], [-xa, za1]].map(([x, z]) => [cx + x, ya, z]);
  const O = [[-xb, zb0], [xb, zb0], [xb, zb1], [-xb, zb1]].map(([x, z]) => [cx + x, yb, z]);
  const q = [[O[3], O[2], O[1], O[0]], [U[0], U[1], U[2], U[3]]];
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; q.push([U[n], U[i], O[i], O[n]]); }
  return quads(q, hex);
}

/** Stütze der Strecke: schlankes Rohr, Querarm, je Seite vier Rollen, die sich ans Seil legen. */
export function stuetzeGeo(T, H, wT, wB) {
  const g2 = T.gauge / 2;
  const r = 0.14;
  const pitch = 0.4;
  const armY = H - 0.86;
  const p = [
    paint(new THREE.BoxGeometry(1.0, 2, 1.0).translate(0, -0.8, 0), BETON),
    paint(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 16).translate(0, 0.225, 0), GRAU),
    cyl(0.17, 0.25, armY - 0.24, 14, HELL).translate(0, 0.2, 0),
    cyl(0.23, 0.23, 0.12, 14, GRAU).translate(0, armY - 0.12, 0),
    paint(new THREE.BoxGeometry(0.9, 0.34, 0.4).translate(0, armY + 0.12, 0), STAHL),
  ];
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; p.push(paint(new THREE.CylinderGeometry(0.025, 0.025, 0.07, 6).translate(0.3 * Math.cos(a), 0.27, 0.3 * Math.sin(a)), DUNKEL)); }
  // Steigleiter
  for (const s of [-1, 1]) p.push(paint(new THREE.BoxGeometry(0.035, armY - 2.0, 0.035).translate(s * 0.17, 1.8 + (armY - 2.0) / 2, 0.34), GRAU));
  for (let y = 1.95; y < armY - 0.25; y += 0.3) p.push(paint(new THREE.BoxGeometry(0.34, 0.028, 0.028).translate(0, y, 0.34), GRAU));
  for (const y of [2.2, armY - 0.5]) p.push(paint(new THREE.BoxGeometry(0.06, 0.05, 0.3).translate(0, y, 0.2), GRAU));
  for (const s of [-1, 1]) {
    p.push(keil(0.1, [-0.13, 0.13], -0.17, 0.17, [-0.19, 0.19], 0.17, STAHL).rotateZ(-s * Math.PI / 2).scale((g2 - 0.52) / 0.34, 1, 1).translate(s * (0.45 + (g2 - 0.52) / 2 - 0.04), armY + 0.13, 0));
    const x = s * (g2 - 0.14);
    p.push(paint(new THREE.BoxGeometry(0.1, 0.62, 0.22).translate(x, H - 0.52, 0), GRAU));
    p.push(walze(0.09, 0.3, DUNKEL, 12).translate(s * (g2 - 0.06), H - 2 * r - 0.12, 0));
    for (const [sz, w] of [[-1, wT], [1, wB]]) {
      const cs = Math.cos(w);
      const sn = Math.sin(w);
      const at = (g, u, q) => g.rotateX(-w).translate(s * g2, H + sz * u * sn - q * cs, sz * u * cs + q * sn);
      p.push(at(paint(new THREE.BoxGeometry(0.035, 0.12, 2 * pitch - 0.02).translate(-s * 0.1, 0, 0), GRAU), pitch, r + 0.05));
      for (let k = 0; k < 2; k++) for (const q of rolleGeo(r, k === 1)) p.push(at(q, pitch * (k + 0.5), r + 0.03));
    }
    // Fangbügel außen, falls das Seil springt
    p.push(rohr([[x, H - 0.24, 0.05], [x - s * 0.06, H + 0.1, 0.05], [x - s * 0.02, H + 0.26, 0.05]], 0.02, GRAU, 6, 5));
  }
  return mergeGeometries(p);
}

/** Tal- (end 0, mit Antrieb) oder Bergstation (end 1, Umlenkung mit Spannzylinder). */
export function schleppStation({ F, line, end, T, H, barrier, bench }) {
  const top = end === 1;
  const g2 = T.gauge / 2;
  const CH = T.cableH;
  const atlas = H.atlas;
  const pr = line.lift.prof;
  const nP = pr.length;
  const m = top ? (pr[nP - 3][1] - pr[nP - 2][1]) / (pr[nP - 2][0] - pr[nP - 3][0]) : (pr[2][1] - pr[1][1]) / (pr[2][0] - pr[1][0]);
  const knick = top ? pr[nP - 1][0] - pr[nP - 2][0] : pr[1][0];
  const seil = (z) => CH + 0.03 + (z > knick ? (z - knick) * m : 0); // Höhe der Seilmitte
  const metall = (g) => F.geo(g, true);

  // ---------- Schräge Stütze auf Fundament ----------
  const yK = CH - 0.78; // Unterkante Ausleger
  const zU = [1.75, 2.75];
  const zO = [2.85, 3.75];
  F.box(0, -1, 2.25, 1.7, 1.12, 2.0, BETON);
  F.box(0, 0.12, 2.25, 1.15, 0.06, 1.45, GRAU, true);
  for (const x of [-0.48, 0.48]) for (const z of [1.65, 2.05, 2.45, 2.85]) metall(cyl(0.035, 0.035, 0.08, 6, DUNKEL).translate(x, 0.18, z));
  metall(keil(0.23, [zU[0] + 0.05, zU[1] - 0.05], 0.18, 0.23, [zO[0] + 0.05, zO[1] - 0.05], yK, STAHL)); // Steg
  metall(keil(0.36, [zU[1] - 0.07, zU[1]], 0.18, 0.36, [zO[1] - 0.07, zO[1]], yK, HELL)); // Flansche vorn und hinten
  metall(keil(0.36, [zU[0], zU[0] + 0.07], 0.18, 0.36, [zO[0], zO[0] + 0.07], yK, HELL));
  metall(keil(0.25, [zU[0] + 0.3, zU[1] - 0.3], 0.5, 0.25, [zO[0] + 0.27, zO[1] - 0.27], yK - 0.35, GRAU)); // vertiefte Fläche
  const vz = (y) => zU[1] + ((zO[1] - zU[1]) * (y - 0.18)) / (yK - 0.18);
  for (const x of [-0.2, 0.2]) F.rod(x, 0.7, vz(0.7) + 0.14, x, yK - 0.1, vz(yK - 0.1) + 0.14, 0.035, GRAU); // Leiter an der Vorderseite
  for (let y = 0.85; y < yK - 0.1; y += 0.3) F.rod(-0.2, y, vz(y) + 0.14, 0.2, y, vz(y) + 0.14, 0.028, GRAU);
  for (const y of [1.0, 3.2, yK - 0.3]) for (const x of [-0.2, 0.2]) F.rod(x, y, vz(y) - 0.02, x, y, vz(y) + 0.14, 0.03, GRAU);
  F.col(0, 2.5, 0.4, 0.95, -1, CH, {});

  // ---------- Ausleger: zwei Träger vom Umlenkrad bis vor die Rollen ----------
  const zv = 6.5;
  for (const x of [-0.3, 0.3]) {
    F.box(x, yK, (zv - 0.45) / 2, 0.1, 0.4, zv + 0.45, HELL, true);
    for (const y of [yK - 0.01, yK + 0.37]) F.box(x, y, (zv - 0.45) / 2, 0.24, 0.045, zv + 0.47, STAHL, true);
  }
  for (const z of [-0.35, 1.2, 2.3, 4.4, 5.6]) F.box(0, yK + 0.05, z, 0.5, 0.28, 0.08, GRAU, true);
  F.box(0, yK - 0.1, zv + 0.03, 1.0, 0.62, 0.06, HELL, true); // Stirnplatte
  metall(cyl(0.15, 0.2, 0.42, 16, DUNKEL).translate(0, CH - 0.42, 0)); // Welle zum Rad

  // ---------- Rollenbatterien auf Seilhöhe ----------
  const r = 0.16;
  const zR = [1.95, 2.45, 2.95, 3.45, 4.35, 4.85, 5.35, 5.85];
  for (const s of [-1, 1]) {
    const xi = s * (g2 - 0.13);
    zR.forEach((z, k) => { for (const q of rolleGeo(r, k === 0 || k === zR.length - 1)) metall(q.translate(s * g2, seil(z) - r - 0.03, z)); });
    for (const [a, b] of [[0, 3], [4, 7]]) {
      const ya = seil(zR[a]) - r - 0.03;
      const yb = seil(zR[b]) - r - 0.03;
      F.rod(xi, ya, zR[a] - 0.12, xi, yb, zR[b] + 0.12, 0.11, STAHL);
      F.box(xi - s * 0.05, (ya + yb) / 2 - 0.36, (zR[a] + zR[b]) / 2, 0.12, 0.36, 0.3, GRAU, true);
    }
    for (const z of [2.7, 5.1]) F.box(s * (0.35 + (g2 - 0.45) / 2), yK + 0.12, z, g2 - 0.45, 0.2, 0.26, HELL, true); // Querarme
    // Niederhalter am Seilknick
    for (const z of [knick - 0.18, knick + 0.18]) {
      for (const q of rolleGeo(0.11)) metall(q.translate(s * g2, seil(z) + 0.24, z));
      F.rod(xi, seil(z) + 0.24, z, xi, CH + 0.52, z, 0.06, GRAU);
    }
    // Rahmen über dem Seil, Pfosten, Bügel zum Festhalten
    const xo = s * (g2 - 0.2);
    F.box(xo, CH + 0.44, 3.9, 0.12, 0.16, 4.2, STAHL, true);
    for (const z of [2.0, 2.7, 5.1, 5.8]) F.box(xo - s * 0.1, yK + 0.3, z, 0.08, CH + 0.46 - yK - 0.3, 0.1, GRAU, true);
    for (const z of [2.0, 5.95]) {
      F.rod(xo, CH + 0.6, z, xo, CH + 1.35, z, 0.045, HELL);
      F.rod(xo, CH + 1.35, z, xo - s * 0.5, CH + 1.35, z, 0.045, HELL);
      F.rod(xo - s * 0.5, CH + 1.35, z, xo - s * 0.5, CH + 0.6, z, 0.045, HELL);
      F.rod(xo, CH + 0.97, z, xo - s * 0.5, CH + 0.97, z, 0.035, HELL);
    }
  }
  for (const z of [2.0, 2.7, 3.4, 4.4, 5.1, 5.95]) {
    F.box(0, CH + 0.46, z, 2 * g2 - 0.3, 0.12, 0.14, HELL, true);
    for (const x of [-0.95, -0.55, 0.55, 0.95]) metall(cyl(0.028, 0.028, 0.05, 6, DUNKEL).translate(x, CH + 0.58, z));
  }
  F.box(0, yK + 0.42, 3.95, 1.9, 0.04, 3.9, '#8b9196', true); // Laufsteg
  for (let z = 2.15; z < 5.9; z += 0.28) F.box(0, yK + 0.455, z, 1.84, 0.015, 0.04, DUNKEL, true);
  // Aufbau in der Mitte: zwei Lagen Träger mit Kasten, Warnlampe
  for (const x of [-0.42, 0.42]) F.box(x, CH + 0.6, 3.9, 0.16, 0.22, 3.2, STAHL, true);
  for (const z of [2.9, 3.9, 4.9]) F.box(0, CH + 0.82, z, 1.2, 0.13, 0.2, HELL, true);
  F.box(0, CH + 0.62, 3.9, 0.6, 0.34, 1.5, GRAU, true);
  F.box(0, CH + 0.96, 3.75, 0.5, 0.18, 0.8, HELL, true);
  metall(cyl(0.07, 0.07, 0.18, 10, '#e2861a').translate(0, CH + 0.95, 4.9));

  // ---------- Antriebskasten (Tal) bzw. Spannzylinder (Berg) ----------
  if (!top) {
    F.box(0, yK - 0.44, 0, 1.72, 0.42, 1.6, '#2a2d30', true);
    F.box(0, yK - 0.47, 0, 1.6, 0.04, 1.48, SCHWARZ, true);
    const yo = yK - 0.46;
    const yu = yo - 1.75;
    F.geo(keil(0.48, [-0.42, 0.42], yu, 0.74, [-0.68, 0.68], yo, '#878d92'));
    F.box(0, yu - 0.05, 0, 0.9, 0.06, 0.78, DUNKEL, true);
    const xw = (y) => 0.48 + (0.26 * (y - yu)) / 1.75;
    for (const s of [-1, 1]) {
      for (const [y, w] of [[yo - 0.32, 0.12], [yo - 1.3, 0.12]]) F.box(s * (xw(y) + 0.005), y, 0, 0.03, 0.08, w, SCHWARZ, true); // Griffe
      for (const y of [yo - 0.14, yo - 1.58]) for (const z of [-0.3, 0.3]) metall(walze(0.022, 0.05, SCHWARZ, 6).translate(s * xw(y), y, z));
      for (let k = 0; k < 4; k++) F.box(s * (xw(yo - 0.7 - k * 0.09) + 0.002), yo - 0.7 - k * 0.09, 0, 0.02, 0.03, 0.5, DUNKEL, true); // Lüftung
    }
    F.box(0, yo - 0.62, -0.63, 0.55, 0.3, 0.05, '#d9a514');
    F.box(0, yo - 0.52, -0.66, 0.42, 0.1, 0.02, SCHWARZ);
    metall(rohr([[0.18, yo - 0.9, 0.6], [0.2, yo - 1.1, 1.0], [0.2, yo - 0.9, 1.6], [0.2, yo - 0.45, 2.85]], 0.05, SCHWARZ, 16, 7));
    metall(rohr([[-0.18, yo - 1.0, 0.58], [-0.2, yo - 1.3, 1.0], [-0.2, yo - 1.1, 1.6], [-0.2, yo - 0.6, 2.8]], 0.04, SCHWARZ, 16, 7));
    F.col(0, 0, 0.85, 0.8, yu, yK, { cam: true });
  } else {
    F.box(0, yK - 0.26, 0, 0.9, 0.24, 0.9, '#2a2d30', true);
    metall(cyl(0.12, 0.12, 1.7, 12, GRAU).rotateX(Math.PI / 2).translate(0, yK - 0.18, 0.55));
    metall(cyl(0.06, 0.06, 0.7, 10, '#e6e9eb').rotateX(Math.PI / 2).translate(0, yK - 0.18, 2.2));
    metall(rohr([[0.1, yK - 0.2, 0.7], [0.25, yK - 0.55, 1.5], [0.25, yK - 0.6, 2.7]], 0.035, SCHWARZ, 12, 6));
  }

  // ---------- Umgebung ----------
  if (!top) for (const x of [-0.95, 0.95]) { metall(cyl(0.07, 0.07, 0.85, 10, SCHWARZ).translate(x, 0, 1.2)); metall(cyl(0.072, 0.072, 0.1, 10, '#e0b020').translate(x, 0.62, 1.2)); F.col(x, 1.2, 0.09, 0.09, -1, 0.85, FURN); }
  if (!top) {
    const bz = T.board;
    const hx = -(g2 + 4.4);
    haeuschen(F, hx, 1.6, 2.6, 3.0, 0, 1);
    for (const sx of [-1, 1]) barrier(F, -g2 + sx * 1.25, -4.2, -g2 + sx * 1.25, sx < 0 ? bz - 0.4 : -0.2, 0);
    F.box(-g2, 0.01, bz, 1.7, 0.03, 1.2, '#2b2e33'); // Gummimatte am Einstiegspunkt
    F.box(-g2, 0.042, bz - 0.55, 1.7, 0.015, 0.12, '#f0c020');
    // Name über dem Zugang, Einstiegsschild
    for (const s of [-1, 1]) { F.box(-g2 + s * 1.55, 0, -4.4, 0.14, 3.5, 0.14, DUNKEL, true); F.col(-g2 + s * 1.55, -4.4, 0.1, 0.1, -1, 3.5); }
    F.box(-g2, 3.38, -4.4, 3.5, 0.14, 0.18, DUNKEL, true);
    F.plate(T.label, -g2, 3.92, -4.4, Math.PI, 2.9, 0.725, 0.1, DUNKEL);
    F.plate(atlas.slots.entry, -g2, 3.02, -4.4, Math.PI, 1.8, 0.45, 0.08, DUNKEL);
    for (const s of [-1, 1]) F.rod(-g2 + s * 0.7, 3.25, -4.4, -g2 + s * 0.7, 3.4, -4.4, 0.03, DUNKEL);
    // Ampel und Notaus am Einstieg
    F.box(-g2 - 1.5, 0, bz + 0.6, 0.16, 1.1, 0.16, '#d9a514');
    F.box(-g2 - 1.5, 1.1, bz + 0.6, 0.24, 0.24, 0.24, '#2a2d30');
    metall(cyl(0.06, 0.06, 0.06, 10, ROT).translate(-g2 - 1.5, 1.34, bz + 0.6));
    F.col(-g2 - 1.5, bz + 0.6, 0.12, 0.12, -1, 1.35, FURN);
    bench(F, hx, -2.2, Math.PI, 0);
    F.lamp(-g2 - 2.7, -4.6, 3.8);
  } else {
    const rz = T.release;
    F.box(g2 + 1.9, 0, rz, 0.12, 2.5, 0.12, DUNKEL, true);
    F.col(g2 + 1.9, rz, 0.1, 0.1, -1, 3.05);
    F.plate(atlas.slots.exitTop, g2 + 1.9, 2.75, rz, 0, 2.0, 0.5, 0.1, DUNKEL);
    F.box(g2, 0.02, rz, 2.0, 0.03, 0.14, '#f0c020');
    haeuschen(F, -(g2 + 3.7), 1.4, 2.2, 2.6, 0, 1);
    F.lamp(g2 + 3.2, rz + 3, 3.6);
  }
}

/** Person am Bügel (Fußpunkt am Boden, Blick +z): runde Formen, Helm mit Brille, Stöcke in der Hand. Drei Teile: Jacke (wird eingefärbt), Rest, Ski (kippen mit dem Hang). */
export function skiPersonGeos() {
  const HOSE = '#4a4f58';
  const v = (a) => new THREE.Vector3(...a);
  /** Glied zwischen zwei Punkten, vorn und hinten verschieden dick. */
  const glied = (a, b, ra, rb, hex, seg = 7) => {
    const d = v(b).sub(v(a));
    const g = new THREE.CylinderGeometry(rb, ra, d.length(), seg, 1, true); // Enden stecken in den Nachbarteilen
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    return paint(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), hex);
  };
  const kugel = (c, r, hex, sx = 1, sy = 1, sz = 1, n = 8) => paint(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(sx, sy, sz).translate(...c), hex);
  const jacke = [];
  const ski = [];
  jacke.push(paint(new THREE.LatheGeometry([[0.0, 0], [0.165, 0], [0.185, 0.07], [0.175, 0.26], [0.195, 0.42], [0.165, 0.55], [0.08, 0.63], [0, 0.64]].map(([x, y]) => new THREE.Vector2(x, y)), 14).scale(1.06, 1, 0.74).rotateX(0.13).translate(0, 0.9, -0.09), '#ffffff'));
  jacke.push(paint(new THREE.CylinderGeometry(0.075, 0.085, 0.13, 10).translate(0, 1.55, 0), '#e6e6e6')); // Kragen
  const p = [
    kugel([0, 0.92, -0.09], 0.17, HOSE, 1.02, 0.85, 0.95), // Becken
    kugel([0, 1.68, 0.03], 0.108, '#e2b190', 0.92, 1.1, 1, 12),
    kugel([0, 1.72, 0.01], 0.134, '#3b4149', 0.96, 1, 1.08, 14), // Helm
    paint(new THREE.CylinderGeometry(0.122, 0.12, 0.07, 14, 1, false, -1.25, 2.5).translate(0, 1.7, 0.03), '#15181c'), // Skibrille
  ];
  for (const s of [-1, 1]) {
    const x = s * 0.12;
    ski.push(paint(new THREE.BoxGeometry(0.085, 0.022, 1.45).translate(x, 0.0, 0.08), '#2f4a63'));
    ski.push(paint(new THREE.BoxGeometry(0.085, 0.022, 0.2).translate(0, 0, 0.09).rotateX(-0.35).translate(x, 0.0, 0.8), '#c4302b'));
    ski.push(paint(new THREE.BoxGeometry(0.1, 0.05, 0.36).translate(x, 0.035, 0.0), '#2a2d31'));
    p.push(kugel([x, 0.1, 0.05], 0.075, '#2a2d31', 0.85, 0.75, 1.7)); // Skischuh
    p.push(glied([x, 0.08, -0.02], [x, 0.36, 0.05], 0.072, 0.07, '#2a2d31'));
    p.push(glied([x, 0.3, 0.035], [x, 0.54, 0.1], 0.078, 0.076, HOSE));
    p.push(kugel([x, 0.54, 0.1], 0.078, HOSE));
    p.push(glied([x, 0.54, 0.1], [s * 0.09, 0.9, -0.06], 0.08, 0.1, HOSE));
    // Arme locker angewinkelt, Stöcke zeigen nach hinten
    jacke.push(kugel([s * 0.19, 1.41, -0.02], 0.068, '#ffffff'));
    jacke.push(glied([s * 0.19, 1.41, -0.02], [s * 0.27, 1.14, 0.0], 0.066, 0.055, '#ffffff'));
    jacke.push(kugel([s * 0.27, 1.14, 0.0], 0.056, '#ffffff'));
    jacke.push(glied([s * 0.27, 1.14, 0.0], [s * 0.24, 1.0, 0.24], 0.055, 0.045, '#ffffff'));
    p.push(kugel([s * 0.24, 0.99, 0.27], 0.052, '#23262a'));
    p.push(glied([s * 0.25, 1.1, 0.31], [s * 0.3, 0.1, -0.42], 0.011, 0.009, '#8d939a', 5));
    p.push(paint(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 8).translate(s * 0.296, 0.17, -0.37), '#23262a'));
  }
  return { jacke: mergeGeometries(jacke), rest: mergeGeometries(p), ski: mergeGeometries(ski) };
}
