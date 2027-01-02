import { FARBE } from './hafenteile.js';
import { rgb } from './builder.js';
import { CDZ } from './hafenplan.js';

// Containerbrücke auf dem Südpier, zum Hinaufgehen: Treppenturm am landseitigen Bein, Laufsteg am Träger entlang
// bis zur Laufkatze und hinunter in die Fahrerkabine über dem Schiff.
// Wasser liegt bei −z. Schienen: z0 (Wasserseite) und z1 (Landseite).

const Z0 = 396.5 + CDZ; const Z1 = 415 + CDZ;
const BEIN = 7;            // halber Abstand der Beine entlang der Schiene
const HOCH = 27;           // Unterkante der Träger über dem Kai

/** o: { x, t (Stelle der Laufkatze), last (Höhe des Greifers über dem Kai), nr, farbe, container } */
export function buildCrane(kit, T, S, Y, o) {
  const { B, colliders, tone, live } = kit;
  const { x, t } = o;
  const top = Y + HOCH;
  const C = o.farbe; const D = tone(C, 0.72); const W = FARBE.weiss;
  const hit = (cx, cz, w, d, y0, y1, extra = {}) => colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, minY: y0, maxY: y1, ...extra });
  const bx = (cx, cz, w, d, y0, y1, c, e = {}) => T.block('stahl', cx, cz, 1, 0, w, d, y0, y1, c, { bottom: true, ...e });

  // ---------------------------------------------------------- Fahrwerke
  for (const z of [Z0, Z1]) for (const s of [-1, 1]) {
    const cx = x + s * BEIN; B.at(cx, z);
    for (const k of [-1, 1]) {
      const wx = cx + k * 1.15;
      bx(wx, z, 1.9, 0.5, Y + 0.42, Y + 0.95, D);                                   // Radschwinge
      for (const j of [-0.52, 0.52]) { T.pipe('stahl', [wx + j, Y + 0.33, z - 0.16], [wx + j, Y + 0.33, z + 0.16], 0.33, 14, FARBE.eisen, { ends: true }); for (const q of [-1, 1]) T.pipe('stahl', [wx + j, Y + 0.33, z + q * 0.16], [wx + j, Y + 0.33, z + q * 0.3], 0.12, 8, FARBE.gelb, { ends: true, key: 'hDH' }); }
      T.pipe('stahl', [wx, Y + 0.95, z - 0.3], [wx, Y + 0.95, z + 0.3], 0.16, 10, FARBE.zink, { ends: true, key: 'hDH' });
      bx(wx + k * 1.0, z, 0.12, 0.9, Y + 0.3, Y + 0.85, W, { key: 'hDH' }); T.pipe('stahl', [wx + k * 1.05, Y + 0.6, z], [wx + k * 1.3, Y + 0.6, z], 0.1, 8, FARBE.gummi, { ends: true, key: 'hDH' });
    }
    bx(cx, z, 3.4, 0.7, Y + 0.95, Y + 1.5, C); bx(cx, z, 1.7, 1.2, Y + 1.5, Y + 2.7, C); // Ausgleichsträger, Fuß
    bx(cx, z, 1.74, 1.24, Y + 1.72, Y + 2.02, [1, 1, 1], { key: 'hDH' });
    T.block('streif', cx, z, 1, 0, 1.76, 1.26, Y + 1.72, Y + 2.02, [1, 1, 1], { key: 'hDH' });
    hit(cx, z, 4.4, 1.0, Y - 1, Y + 1.5); hit(cx, z, 1.7, 1.2, Y + 1.5, Y + 12);
    // Bein mit Flanschen und Steigeisen
    bx(cx, z, 1.25, 1.35, Y + 2.7, top - 1.4, C);
    for (const h of [Y + 8, Y + 15.5, Y + 21]) bx(cx, z, 1.5, 1.6, h, h + 0.14, D, { key: 'hDH' });
  }
  B.at(x, 404 + CDZ);
  for (const z of [Z0, Z1]) { // Riegel an der Schiene, Portal- und Kopfriegel
    bx(x, z, 2 * BEIN - 1.6, 0.9, Y + 2.7, Y + 3.9, C); bx(x, z, 2 * BEIN, 1.0, Y + 11, Y + 12.4, C); bx(x, z, 2 * BEIN + 1.6, 1.2, top - 1.4, top, C);
    hit(x, z, 2 * BEIN - 1.6, 0.9, Y + 2.7, Y + 3.9); hit(x, z, 2 * BEIN, 1, Y + 11, Y + 12.4, { cam: false }); hit(x, z, 2 * BEIN + 1.6, 1.2, top - 1.4, top - 0.02, { cam: false });
  }
  for (const s of [-1, 1]) { // Seiten: Portalriegel und Streben
    const cx = x + s * BEIN;
    bx(cx, (Z0 + Z1) / 2, 0.9, Z1 - Z0, Y + 11, Y + 12.4, C); hit(cx, (Z0 + Z1) / 2, 0.9, Z1 - Z0, Y + 11, Y + 12.4, { cam: false });
    T.pipe('stahl', [cx, Y + 12.4, Z1 - 0.5], [cx, top - 1.2, Z0 + 0.5], 0.3, 10, C);
    T.pipe('stahl', [cx, Y + 12.4, Z0 + 0.6], [cx, Y + 19.2, (Z0 + Z1) / 2 + 0.2], 0.2, 8, C);
    // Aufschrift am Portalriegel
    T.decal('terminal', [cx + s * 0.47, Y + 11.7, (Z0 + Z1) / 2], [0, 0, -s], [0, 1, 0], 9.6, 1.15, [0.95, 0.95, 0.92]);
  }
  T.number(o.nr, [x, Y + 11.7, Z1 + 0.52], [1, 0, 0], [0, 1, 0], 1.3, [0.95, 0.95, 0.92]); T.number(o.nr, [x, Y + 11.7, Z0 - 0.52], [-1, 0, 0], [0, 1, 0], 1.3, [0.95, 0.95, 0.92]);
  for (const s of [-1, 1]) { T.decal('lasten', [x + s * 5.2, Y + 3.3, Z1 + 0.47], [1, 0, 0], [0, 1, 0], 1.4, 0.95); }

  // ---------------------------------------------------------- Träger, Ausleger, Abspannung
  const za = 345 + CDZ; const ze = 426 + CDZ;
  for (const s of [-1, 1]) {
    const gx = x + s * 2.2;
    for (let z = za; z < ze; z += 13.5) { const e = Math.min(ze, z + 13.5); B.at(x, (z + e) / 2); bx(gx, (z + e) / 2, 0.9, e - z, top, top + 1.7, C); bx(gx, e - 0.1, 1.06, 0.16, top - 0.06, top + 1.76, D, { key: 'hDH' }); }
    bx(gx - s * 0.52, (za + ze) / 2, 0.16, ze - za - 1, top + 0.02, top + 0.14, FARBE.zink, { key: 'hDH' }); // Katzschiene
    hit(gx, (za + ze) / 2, 0.9, ze - za, top, top + 1.7, { cam: false });
    // Pylon und Seile
    const P = [x + s * 1.1, top + 14, Z0 + 1.5];
    T.pipe('stahl', [gx, top + 1.6, Z0], P, 0.34, 10, C); T.pipe('stahl', [gx, top + 1.6, Z1], P, 0.26, 10, C);
    for (const z of [350 + CDZ, 372 + CDZ, 423 + CDZ]) { T.pipe('stahl', P, [gx, top + 1.7, z], 0.09, 6, FARBE.zink); bx(gx, z, 0.3, 0.9, top + 1.7, top + 2.1, D, { key: 'hDH' }); }
  }
  for (const [z, w] of [[za, 5.4], [355 + CDZ, 3.6], [387 + CDZ, 3.6], [ze, 5.4]]) bx(x, z, w, 0.5, top + 0.3, top + 1.4, C);
  bx(x, Z0 + 1.5, 3.2, 0.7, top + 13.6, top + 14.4, C); bx(x, Z0 + 0.7, 3.4, 0.35, top + 7.4, top + 7.9, C);
  T.pipe('stahl', [x, top + 14.4, Z0 + 1.5], [x, top + 16.4, Z0 + 1.5], 0.05, 6, W); live.beacons.push({ x, y: top + 16.5, z: Z0 + 1.5 }, { x, y: top + 2.2, z: za });

  // ---------------------------------------------------------- Maschinenhaus
  {
    const mz = 409.6 + CDZ; B.at(x, mz); const y0 = top + 1.7; const w = 5.6; const d = 9.4; const mx = x - 0.35;
    T.block('blech', mx, mz, 1, 0, w, d, y0, y0 + 3.5, W, { top: 'cdach', topColor: rgb('#8f9599'), bottom: true });
    bx(mx, mz, w + 0.08, d + 0.08, y0, y0 + 0.5, C); bx(mx, mz, w + 0.3, d + 0.3, y0 + 3.5, y0 + 3.64, D);
    for (const z of [-2.6, 0, 2.6]) for (let k = 0; k < 6; k++) bx(mx - w / 2 - 0.03, mz + z, 0.05, 1.5, y0 + 1.4 + k * 0.2, y0 + 1.52 + k * 0.2, FARBE.eisen, { key: 'hDH' }); // Lüftungslamellen
    bx(mx + w / 2 + 0.03, mz + 2.4, 0.06, 0.95, y0 + 0.5, y0 + 2.6, C, { key: 'hDH' });
    for (const z of [-2.5, 1]) T.drum('stahl', mx + 0.6, mz + z, [[0.5, y0 + 3.6], [0.5, y0 + 4.1], [0.62, y0 + 4.14], [0.62, y0 + 4.3], [0, y0 + 4.42]], 12, FARBE.zink);
    T.decal('terminal', [mx, y0 + 2.2, mz + d / 2 + 0.03], [1, 0, 0], [0, 1, 0], 5, 0.62, [0.16, 0.34, 0.5]);
    hit(mx, mz, w, d, y0, y0 + 3.5, { cam: false });
  }

  // ---------------------------------------------------------- Laufkatze, Kabine, Greifer
  const kx = x + 5; const ky = top - 2.85; // Kabine: Mitte und Boden
  B.at(x, t);
  for (const s of [-1, 1]) { bx(x + s * 2.2, t, 0.7, 4.6, top + 1.78, top + 2.2, FARBE.gelb); for (const d of [-1.7, 1.7]) T.pipe('stahl', [x + s * 2.0, top + 1.95, t + d], [x + s * 2.5, top + 1.95, t + d], 0.24, 10, FARBE.eisen, { ends: true, key: 'hDH' }); }
  for (const d of [-1.9, 1.9]) bx(x, t + d, 3.8, 0.4, top + 1.8, top + 2.25, FARBE.gelb);
  for (const d of [-0.9, 0.9]) T.pipe('stahl', [x - 1.2, top + 2.4, t + d], [x + 1.2, top + 2.4, t + d], 0.42, 14, FARBE.zink, { ends: true });
  // Aufhängung der Kabine über den Laufsteg hinweg
  for (const z of [t + 1.9, t + 3.9]) { bx((x + 2.2 + kx + 0.9) / 2, z, kx + 0.9 - x - 2.2, 0.24, top + 2.45, top + 2.75, FARBE.gelb); for (const u of [-0.95, 0.95]) bx(kx + u, z, 0.14, 0.14, ky + 2.35, top + 2.5, FARBE.gelb); }
  for (const z of [t + 1.9]) bx(x + 2.2, z, 0.3, 0.3, top + 2.2, top + 2.5, FARBE.gelb);
  cabin(kit, T, S, { x: kx, y: ky, z0: t + 1.4, z1: t + 4.1, C: W });
  // Greifer mit Seilen
  const h = Y + o.last;
  for (const [u, v] of [[-1.15, -0.85], [1.15, -0.85], [-1.15, 0.85], [1.15, 0.85]]) T.pipe('stahl', [x + u, h + 0.95, t + v], [x + u * 0.9, top + 2.3, t + v], 0.022, 4, FARBE.eisen);
  bx(x, t, 3.2, 1.5, h + 0.5, h + 0.95, FARBE.gelb); bx(x, t, 6, 0.9, h + 0.3, h + 0.6, FARBE.rot); bx(x, t, 12.1, 0.4, h + 0.16, h + 0.42, FARBE.rot);
  for (const s of [-1, 1]) { bx(x + s * 5.95, t, 0.3, 2.42, h, h + 0.36, FARBE.rot); for (const v of [-1.16, 1.16]) bx(x + s * 5.95, t + v, 0.34, 0.16, h - 0.24, h + 0.3, FARBE.gelb, { key: 'hDH' }); }
  if (o.container) T.container(x, t, false, h - 2.6, o.container);
  hit(x, t, 12.2, 2.44, o.container ? h - 2.6 : h, h + 0.5, { cam: false });

  // ---------------------------------------------------------- Treppenturm am Landbein (Ostseite)
  const ax = [x + 8.0, x + 9.15]; const bxs = [x + 9.25, x + 10.4]; const nz = [404.6 + CDZ, 405.7 + CDZ]; const sz = [410.2 + CDZ, 411.4 + CDZ];
  for (let k = 0; k < 9; k++) {
    const y0 = Y + k * 3; const up = k % 2 === 0; const L = up ? ax : bxs;
    if (up) S.flight(L[0], L[1], sz[0], nz[1], y0, y0 + 3); else S.flight(L[0], L[1], nz[1], sz[0], y0, y0 + 3);
    if (k < 8) { const q = up ? nz : sz; S.plate([ax[0], q[0], bxs[1], q[1]], y0 + 3, { zu: up ? 'wno' : 'wso' }); }
  }
  // Pfosten: hinten an den Ecken, vorn seitlich neben den Läufen – vor dem Antritt bleibt es frei. Jeder endet unter dem
  // obersten Absatz seiner Seite. Die vorderen Absätze liegen auf Kragarmen und hängen am Kranbein.
  const vz = sz[0] - 1.0; const vx = [ax[0] - 0.14, bxs[1] + 0.14];
  for (const [px, pz, y1] of [[ax[0], nz[0], top - 0.14], [bxs[1], nz[0], top - 0.14], [vx[0], vz, Y + 23.86], [vx[1], vz, Y + 23.86]]) {
    bx(px, pz, 0.16, 0.16, Y + 0.02, y1, C); hit(px, pz, 0.2, 0.2, Y - 1, y1, { cam: false });
    bx(px, pz, 0.36, 0.36, Y, Y + 0.03, D, { key: 'hDH' }); for (const u of [-0.13, 0.13]) for (const v of [-0.13, 0.13]) T.pipe('stahl', [px + u, Y + 0.02, pz + v], [px + u, Y + 0.06, pz + v], 0.018, 6, FARBE.zink, { ends: true, key: 'hDH' });
  }
  for (let k = 6; k <= 24; k += 6) {
    const h = Y + k - 0.21; const vorn = sz[1] - 0.08;
    for (const px of vx) { T.balken('stahl', [px, h, vz], [px, h, vorn], 0.12, 0.14, C); T.balken('stahl', [px, h - 1.25, vz + 0.04], [px, h - 0.05, vorn - 0.12], 0.09, 0.09, C); }
    T.balken('stahl', [vx[0], h, vorn], [vx[1], h, vorn], 0.12, 0.14, C);
    T.balken('stahl', [vx[0], h, vorn], [x + BEIN + 0.45, h, Z1 - 0.66], 0.12, 0.14, C); bx(x + BEIN + 0.42, Z1 - 0.69, 0.36, 0.05, h - 0.2, h + 0.2, D, { key: 'hDH' });
  }
  bx((x + BEIN + ax[0]) / 2 + 0.2, nz[0], ax[0] - x - BEIN - 0.4, 0.14, Y + 11.7, Y + 11.84, C); // hinten am Portalriegel
  // Hinweis neben dem Antritt, auf eigenen Pfosten
  { const u = x + 9.88; const v = sz[0] + 0.1; T.tafel('zutritt', [u, Y + 1.62, v + 0.06], [1, 0, 0], 1.0, 0.68); for (const s of [-1, 1]) { T.pipe('stahl', [u + s * 0.36, Y, v], [u + s * 0.36, Y + 1.9, v], 0.028, 7, FARBE.zink, { ends: true }); bx(u + s * 0.36, v, 0.16, 0.16, Y, Y + 0.02, FARBE.zink, { key: 'hDH' }); } hit(u, v, 1.0, 0.1, Y - 1, Y + 1.96, { cam: false }); }
  // oberer Absatz und Übergang zum Laufsteg
  const wx0 = x + 2.72; const wx1 = x + 3.85;
  S.plate([ax[0], nz[0], bxs[1], nz[1]], top, { zu: 'no' });
  S.plate([wx1, nz[0], ax[0], nz[1]], top, { zu: 'ns' });
  S.rail([[bxs[0] - 0.05, top, nz[1]], [bxs[1], top, nz[1]]]);
  // Laufsteg außen am Träger: hinten bis zum Trägerende, vorn bis zur Kabinentreppe
  const pz0 = t + 8.6; const pz1 = t + 9.8;
  for (let z = pz0; z < ze - 0.5; z += 14) S.plate([wx0, z, wx1, Math.min(ze - 0.5, z + 14)], top, {});
  S.plate([wx0, za + 1, wx1, pz0], top, {});
  S.rail([[wx1, top, za + 1], [wx1, top, t + 4.6]]); S.rail([[wx1, top, pz1], [wx1, top, nz[0]]]); S.rail([[wx1, top, nz[1]], [wx1, top, ze - 0.5]]); S.rail([[wx0, top, za + 1], [wx1, top, za + 1]]); S.rail([[wx0, top, ze - 0.5], [wx1, top, ze - 0.5]]);
  S.rail([[wx1, top, t + 4.6], [wx1, top, pz0]]);
  for (let z = za + 3; z < ze; z += 6) bx((x + 2.6 + wx1) / 2, z, wx1 - x - 2.6, 0.1, top - 0.24, top - 0.14, D, { key: 'hDH' });
  // Podest, Treppe und Balkon der Kabine
  S.plate([wx1, pz0, x + 5.6, pz1], top, { zu: 'so' });
  S.rail([[wx1, top, pz0], [x + 4.5, top, pz0]]);
  S.flight(x + 4.5, x + 5.55, t + 5.2, pz0, ky, top);
  S.plate([kx - 1.1, t + 4.1, kx + 1.1, t + 5.25], ky, { zu: 'wo' });
  S.rail([[kx - 1.1, ky, t + 5.25], [x + 4.5, ky, t + 5.25]]); S.rail([[x + 5.55, ky, t + 5.25], [kx + 1.1, ky, t + 5.25]]);
  for (const u of [-1, 1]) bx(kx + u * 1.02, t + 5.15, 0.1, 0.1, ky, top + 0.05, FARBE.gelb, { key: 'hDH' });
  // hier klingen Schritte nach Metall: [x0, z0, x1, z1, y0]
  (live.metall ||= []).push([ax[0], nz[0], bxs[1], sz[1], Y + 0.1], [wx0 - 2, za, ax[0], ze, Y + 12]);
  return { hoch: top, kabine: [kx, ky, t + 2.7] };
}

/** Fahrerkabine: vorn und unten verglast, Sitz mit Steuerkonsolen, Bildschirme */
function cabin(kit, T, S, { x, y, z0, z1, C }) {
  const { B, V, colliders, tone, live } = kit;
  const w = 1.1; const h = 2.35; B.at(x, z0);
  const bx = (cx, cz, a, d, y0, y1, c, e = {}) => T.block('stahl', cx, cz, 1, 0, a, d, y0, y1, c, { bottom: true, ...e });
  const G = rgb('#a9c4cc');
  const glass = (a, b, y0, y1) => { B.quad('hX', V(b, y0), V(a, y0), V(a, y1), V(b, y1), G); B.quad('hX', V(a, y0), V(b, y0), V(b, y1), V(a, y1), G); };
  // Boden: hinten Riffelblech, vorn Glas mit Gitterstäben
  const gz = z0 + 1.25;
  T.block('deck', x, (gz + z1) / 2, 1, 0, 2 * w, z1 - gz, y - 0.12, y, rgb('#6d7377'), { bottom: true });
  B.quad('hX', V([x - w, gz], y), V([x + w, gz], y), V([x + w, z0], y), V([x - w, z0], y), G);
  for (const u of [-0.55, 0, 0.55]) bx(x + u, (z0 + gz) / 2, 0.035, gz - z0, y - 0.05, y + 0.012, FARBE.eisen, { key: 'hDH' });
  colliders.push({ minX: x - w, maxX: x + w, minZ: z0, maxZ: z1, minY: y - 0.12, maxY: y, cam: false });
  // Brüstung, Pfosten, Dach
  const rim = y + 0.85;
  T.block('blech', x - w, (gz + z1) / 2, 0, 1, z1 - gz, 0.06, y - 0.12, rim, C, { bottom: true }); T.block('blech', x + w, (gz + z1) / 2, 0, 1, z1 - gz, 0.06, y - 0.12, rim, C, { bottom: true });
  for (const [px, pz] of [[-w, z0], [w, z0], [-w, gz], [w, gz], [-w, z1], [w, z1]]) bx(x + px, pz, 0.08, 0.08, y - 0.12, y + h, tone(C, 0.8));
  T.block('stahl', x, (z0 + z1) / 2, 1, 0, 2 * w + 0.24, z1 - z0 + 0.3, y + h, y + h + 0.12, C, { bottom: true });
  T.pipe('stahl', [x - w, y - 0.08, z0], [x + w, y - 0.08, z0], 0.05, 6, FARBE.gelb);
  glass([x + w, z0], [x - w, z0], y, y + h); // vorn
  for (const s of [-1, 1]) { glass([x + s * w, z0], [x + s * w, gz], y, y + h); glass([x + s * w, gz], [x + s * w, z1], rim, y + h); }
  // Rückwand mit offener Tür (rechts), Glas daneben
  T.block('blech', x - 0.62, z1, 1, 0, 0.96, 0.06, y, y + h, C, { bottom: true }); T.block('blech', x + 0.98, z1, 1, 0, 0.24, 0.06, y, y + h, C, { bottom: true }); T.block('stahl', x + 0.36, z1, 1, 0, 1.0, 0.06, y + 2.1, y + h, C, { bottom: true });
  T.block('stahl', x + 0.88, z1 + 0.42, 0, 1, 0.84, 0.05, y + 0.03, y + 2.08, C, { bottom: true, key: 'hDH' });
  const wall = (cx, cz, a, d) => colliders.push({ minX: cx - a / 2, maxX: cx + a / 2, minZ: cz - d / 2, maxZ: cz + d / 2, minY: y - 0.1, maxY: y + h, cam: false });
  wall(x, z0 - 0.04, 2 * w, 0.1); wall(x - w - 0.03, (z0 + z1) / 2, 0.1, z1 - z0); wall(x + w + 0.03, (z0 + z1) / 2, 0.1, z1 - z0); wall(x - 0.66, z1, 0.96, 0.1); wall(x + 1.02, z1, 0.2, 0.1);
  // Sitz mit Konsolen
  T.innen(true);
  const sz = gz - 0.1; const LED = rgb('#2b2f33');
  T.block('stoff', x - 0.25, sz, 1, 0, 0.54, 0.52, y + 0.42, y + 0.56, LED, { key: 'hDH', bottom: true, top: 'beton' }); T.block('beton', x - 0.25, sz + 0.28, 1, 0, 0.52, 0.12, y + 0.5, y + 1.2, LED, { key: 'hDH', bottom: true }); T.block('beton', x - 0.25, sz + 0.28, 1, 0, 0.3, 0.1, y + 1.24, y + 1.42, LED, { key: 'hDH', bottom: true });
  T.pipe('stahl', [x - 0.25, y, sz], [x - 0.25, y + 0.44, sz], 0.07, 8, FARBE.zink, { key: 'hDH' });
  for (const s of [-1, 1]) {
    const cx = x - 0.25 + s * 0.42; T.block('stahl', cx, sz - 0.1, 1, 0, 0.22, 0.62, y + 0.62, y + 0.74, rgb('#54595e'), { key: 'hDH', bottom: true });
    T.pipe('stahl', [cx, y + 0.74, sz - 0.28], [cx, y + 0.9, sz - 0.31], 0.012, 5, FARBE.zink, { key: 'hDH' }); T.drum('stahl', cx, sz - 0.31, [[0.02, y + 0.88], [0.032, y + 0.93], [0, y + 0.965]], 8, FARBE.schwarz, { key: 'hDH' });
    for (let i = 0; i < 4; i++) B.box(cx + (i % 2 ? 0.05 : -0.05), sz + 0.02 + (i >> 1) * 0.07, 1, 0, 0.03, 0.03, y + 0.74, y + 0.755, [[0.9, 0.2, 0.1], [0.1, 0.8, 0.3], [0.95, 0.7, 0.1], [0.2, 0.5, 0.95]][i], 'hG');
  }
  // Bildschirme links und rechts vorn, Klemmbrett, Funkgerät
  for (const s of [-1, 1]) { const px = x + s * 0.86; T.pipe('stahl', [px, y + h, z0 + 0.5], [px, y + 2.08, z0 + 0.5], 0.015, 5, FARBE.schwarz, { key: 'hDH' }); B.box(px, z0 + 0.5, 1, 0, 0.3, 0.035, y + 1.86, y + 2.08, [0.06, 0.07, 0.08], 'hD', true); B.box(px, z0 + 0.52, 1, 0, 0.27, 0.004, y + 1.88, y + 2.06, [0.16, 0.42, 0.55], 'hG', true); }
  T.innen(false);
  (live.zones ||= []).push({ cx: x, cz: (z0 + z1) / 2, ux: 1, uz: 0, hl: w, hw: (z1 - z0) / 2 + 0.05, minY: y - 0.5, maxY: y + 1.2, dist: 1.9 });
  live.zones.push({ cx: x, cz: z1 + 1.1, ux: 1, uz: 0, hl: w + 0.1, hw: 1.0, minY: y - 0.5, maxY: y + 1.0, dist: 2.2 }); // Balkon unter der Treppe
  void S;
}
