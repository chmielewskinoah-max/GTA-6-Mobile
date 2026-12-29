import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, cyl } from './geom.js';

// Stationen der Kuppelbahnen: Umlenkung, Reifen und Klemmenöffner stecken in einer gewölbten Haube
// (dunkelgraue Platten, umlaufendes Fensterband). Darunter sieht man nur das gelbe Umlenkrad auf
// Seilhöhe, das Seil mit seinen Ablenkrollen und den Schlitz, in dem die Gehänge laufen.
//   Sesselbahn: Haube auf zwei Pfeilern, darunter direkt der Schnee, daneben ein Wärterhäuschen.
//   Gondelbahn: Haube in einer großen Glashalle. Im Tal liegt der Bahnsteig im Obergeschoss
//   (T.deck über dem Schnee); hinauf führen eine gerade Treppe und eine Rolltreppe.
//
// Alle Maße in Stations-Koordinaten: Ursprung im Umlenkrad auf Bahnsteighöhe, +z zur Strecke,
// −x Abfahrtsseite (Einstieg), +x Ankunftsseite (Ausstieg).

const FURN = { cam: false };
const PLATTE = '#686d72';
const FUGE = '#26292c';
const RAHMEN = '#484c50';
const STAHL = '#8d939a';
const BETON = '#a7a39b';
const GELB = '#d9a514';

let glas = null;
/** Klares, leicht getöntes Hallenglas (ein Material für alle Stationen). */
export const glasMat = () => (glas ||= new THREE.MeshStandardMaterial({ color: 0x9db4c0, roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }));

/** Matte und metallische Oberflächen mit etwas Grundlicht, damit es unter Dach und Haube nicht schwarz wird. */
let stoff = null;
export function stationMats() {
  if (stoff) return stoff;
  const licht = (m) => {
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vec3(0.17, 0.155, 0.135);');
    };
    m.customProgramCacheKey = () => 'liftGrundlicht';
    return m;
  };
  stoff = {
    matt: licht(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide })),
    metall: licht(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide })),
  };
  return stoff;
}

/** Leuchtfläche: Farbe weit über Weiß, leuchtet über das Grundlicht von selbst. */
const leuchte = (F, x, y, z, w, h, d) => {
  const g = paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), '#ffffff');
  const c = g.attributes.color.array;
  for (let i = 0; i < c.length; i++) c[i] = 7;
  F.geo(g);
};

/** Vierecke [a, b, c, d] (gegen den Uhrzeigersinn von außen) → Geometrie mit flachen Normalen. */
function quads(list, hex) {
  const pos = [];
  for (const [a, b, c, d] of list) pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return paint(g, hex);
}

/** Umlenkrad: gelbe Scheibe mit Rippen und Löchern, dunkle Seilrille am Rand (Radius bis Seilmitte R). */
export function scheibeGeo(R) {
  const ring = (r0, r1, y0, y1, hex) => paint(new THREE.LatheGeometry([[r0, y0], [r1, y0], [r1, y1], [r0, y1], [r0, y0]].map(([x, y]) => new THREE.Vector2(x, y)), 48), hex);
  const p = [
    ring(R - 0.34, R + 0.06, -0.13, -0.05, GELB), // Flansche ober- und unterhalb des Seils
    ring(R - 0.34, R + 0.06, 0.05, 0.13, GELB),
    ring(R - 0.3, R - 0.03, -0.06, 0.06, '#17191c'), // Rille mit Gummifutter
    ring(0.42, R - 0.3, -0.05, 0.03, GELB),
    paint(new THREE.CylinderGeometry(0.46, 0.46, 0.5, 20).translate(0, 0.02, 0), '#8a6a10'),
    paint(new THREE.CylinderGeometry(0.3, 0.3, 0.62, 16).translate(0, -0.02, 0), '#4b5158'),
  ];
  const n = 10;
  for (let k = 0; k < n; k++) {
    const a = (k * 2 * Math.PI) / n;
    p.push(paint(new THREE.BoxGeometry(R - 0.7, 0.13, 0.07).translate(0.4 + (R - 0.7) / 2, -0.1, 0).rotateY(a), '#b98a0e'));
    p.push(paint(new THREE.CylinderGeometry(R * 0.1, R * 0.1, 0.1, 14).translate(R * 0.66, -0.02, 0).rotateY(a + Math.PI / n), '#22262b'));
  }
  for (let k = 0; k < 10; k++) { // Schrauben am Nabenflansch
    const a = (k * 2 * Math.PI) / 10;
    p.push(paint(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 6).translate(0.38 * Math.cos(a), -0.26, 0.38 * Math.sin(a)), '#23272c'));
  }
  return mergeGeometries(p);
}

/**
 * Haube über Schiene, Reifen und Umlenkung. zf = vorderes Ende; F = Stationsrahmen, CH = Höhe der Klemmen.
 * Liefert die Gesamthöhe.
 */
function haube(F, T, zf, k = 1) {
  const g2 = T.gauge / 2;
  const CH = T.cableH;
  // Querschnitt: Abstand von der Fahrspur nach außen, Höhe über den Klemmen
  const Q = [[0.82, -0.5], [1.14, -0.34], [1.36, 0.1], [1.42, 0.62], [1.38, 1.12], [1.2, 1.66], [0.78, 2.04], [0.1, 2.22]].map(([o, y]) => [o * (o > 1 ? k : 1), y]);
  const BAND = 3; // zwischen Q[3] und Q[4] … Q[5]: Fensterband
  // Umriss von vorn rechts um die Kehre nach vorn links: [Mitte x, z, Richtung nach außen nx, nz, Höhe]
  const nG = Math.round(zf / 2);
  const nB = 14;
  const weg = [];
  const hoch = (z) => 1 - 0.2 * Math.max(0, (z - zf * 0.35) / (zf * 0.65)) ** 2; // nach vorn flacher
  for (let i = 0; i <= nG; i++) { const z = zf * (1 - i / nG); weg.push([g2, z, 1, 0, hoch(z)]); }
  for (let i = 1; i < nB; i++) { const a = (i / nB) * Math.PI; weg.push([g2 * Math.cos(a), -g2 * Math.sin(a), Math.cos(a), -Math.sin(a), 1]); }
  for (let i = 0; i <= nG; i++) { const z = (zf * i) / nG; weg.push([-g2, z, -1, 0, hoch(z)]); }
  const P = (w, o, y, plus = 0) => [w[0] + w[2] * (o + plus), CH + (y > 0 ? y * w[4] : y), w[1] + w[3] * (o + plus)];
  // gewölbte Fläche mit weichen Normalen, danach in Platten und Fensterband geteilt
  const nW = weg.length;
  const nQ = Q.length;
  const pos = [];
  for (const w of weg) for (const [o, y] of Q) pos.push(...P(w, o, y));
  const idx = [];
  const idxG = [];
  for (let i = 0; i < nW - 1; i++) {
    for (let j = 0; j < nQ - 1; j++) {
      const a = i * nQ + j;
      const b = a + nQ;
      const vorn = i === 0 || i === nW - 2; // vorderstes Feld ohne Fenster
      (j >= BAND && j < BAND + 2 && !vorn ? idxG : idx).push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const voll = new THREE.BufferGeometry();
  voll.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  voll.setIndex([...idx, ...idxG]);
  voll.computeVertexNormals();
  const teil = (ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', voll.attributes.position.clone()); g.setAttribute('normal', voll.attributes.normal.clone()); g.setIndex(ix); return g; };
  F.geo(paint(teil(idx), PLATTE));
  F.fenster(paint(teil(idxG), '#ffffff'));
  // Fugen zwischen den Platten und Rahmen ums Fensterband
  const fug = [];
  weg.forEach((w, i) => {
    if (i === 0 || i === nW - 1) return;
    if (i > nG && i < nG + nB && i % 2) return;
    const tx = -w[3] * 0.022;
    const tz = w[2] * 0.022;
    for (let j = 1; j < nQ - 1; j++) {
      const a = P(w, ...Q[j], 0.012);
      const b = P(w, ...Q[j + 1], 0.012);
      if (j === nQ - 2) { a[1] += 0.012; b[1] += 0.012; }
      const q = [[a[0] - tx, a[1], a[2] - tz], [a[0] + tx, a[1], a[2] + tz], [b[0] + tx, b[1], b[2] + tz], [b[0] - tx, b[1], b[2] - tz]];
      fug.push(q, [q[3], q[2], q[1], q[0]]);
    }
  });
  for (let i = 0; i < nW - 1; i++) {
    for (const [j, h] of [[BAND, 0.05], [BAND + 2, 0.05]]) {
      const [o, y] = Q[j];
      fug.push([P(weg[i], o, y - h, 0.015), P(weg[i], o, y + h, 0.015), P(weg[i + 1], o, y + h, 0.015), P(weg[i + 1], o, y - h, 0.015)]);
    }
  }
  F.geo(quads(fug, FUGE));
  // Dach: zwischen beiden Seiten eben schließen (Kehre als Fächer)
  const dach = [];
  const oben = weg.map((w) => P(w, ...Q[nQ - 1]));
  for (let i = 0; i < nG; i++) dach.push([oben[i], oben[i + 1], oben[nW - 2 - i], oben[nW - 1 - i]]);
  const mitte = [0, oben[nG][1], 0];
  for (let i = nG; i < nW - 1 - nG; i++) dach.push([oben[i], oben[i + 1], mitte, mitte]);
  F.geo(quads(dach, PLATTE));
  // Unterseite: außen Lippe, dann der dunkle Schlitz für die Gehänge, innen Blechboden
  const lippe = [];
  const schlitz = [];
  const boden = [];
  const yL = Q[0][1];
  for (let i = 0; i < nW - 1; i++) {
    const w = weg[i];
    const v = weg[i + 1];
    lippe.push([P(w, 0.82, yL), P(v, 0.82, yL), P(v, 0.72, yL), P(w, 0.72, yL)]);
    lippe.push([P(w, 0.72, yL), P(v, 0.72, yL), P(v, 0.72, -0.14), P(w, 0.72, -0.14)]);
    lippe.push([P(w, -0.4, -0.14), P(v, -0.4, -0.14), P(v, -0.4, yL), P(w, -0.4, yL)]);
    schlitz.push([P(w, 0.72, -0.14), P(v, 0.72, -0.14), P(v, -0.4, -0.14), P(w, -0.4, -0.14)]);
  }
  const innen = weg.map((w) => P(w, -0.4, yL));
  for (let i = 0; i < nG; i++) boden.push([innen[i], innen[i + 1], innen[nW - 2 - i], innen[nW - 1 - i]].reverse());
  for (let i = nG; i < nW - 1 - nG; i++) boden.push([innen[i], innen[i + 1], [0, innen[0][1], 0], [0, innen[0][1], 0]].reverse());
  const beid = (l) => [...l, ...l.map((q) => [...q].reverse())];
  F.geo(quads(beid(lippe), FUGE), true);
  F.geo(quads(beid(schlitz), '#1c1f22'));
  F.geo(quads(beid(boden), '#7d8286'), true);
  // vordere Stirnwand mit zwei Öffnungen für Seil, Klemmen und Gehänge
  const st = [];
  const w0 = weg[0];
  const y1 = P(w0, ...Q[nQ - 1])[1];
  const yo = CH + 0.75; // Oberkante der Öffnungen
  const S = (x, y) => [x, y, zf];
  st.push([S(-g2 - 0.1, yo), S(g2 + 0.1, yo), S(g2 + 0.1, y1), S(-g2 - 0.1, y1)]);
  st.push([S(-g2 + 0.62, CH + yL), S(g2 - 0.62, CH + yL), S(g2 - 0.62, yo), S(-g2 + 0.62, yo)]);
  for (const s of [-1, 1]) {
    const rand = Q.map(([o, y]) => S(s * (g2 + o), CH + (y > 0 ? y * w0[4] : y)));
    for (let j = 0; j < nQ - 1; j++) {
      const a = rand[j];
      const b = rand[j + 1];
      const ix = s * (g2 + 0.72);
      const kx = (p) => (p[1] > yo ? s * (g2 + 0.1) : ix);
      const q = [S(kx(a), a[1]), a, b, S(kx(b), b[1])];
      st.push(s > 0 ? q : q.reverse());
    }
    // dunkle Leibung der Öffnung (einen Meter tief) und Einlauftrichter
    F.box(s * g2, yo - 0.02, zf - 0.5, 1.34, 0.04, 1.0, '#0d0f11', true);
    F.box(s * g2, CH - 0.1, zf - 1.6, 1.3, 0.9, 0.05, '#0d0f11', true);
    F.box(s * g2, yo, zf + 0.03, 1.5, 0.07, 0.07, GELB, true);
    for (const o of [-0.68, 0.74]) F.box(s * (g2 + o), CH + yL, zf + 0.03, 0.07, 1.25, 0.07, GELB, true);
    F.rod(s * (g2 + 0.34), CH - 0.2, zf - 0.4, s * (g2 + 0.52), CH - 0.02, zf + 1.1, 0.1, STAHL);
    F.rod(s * (g2 - 0.5), CH - 0.2, zf - 0.4, s * (g2 - 0.62), CH - 0.02, zf + 1.1, 0.1, STAHL);
  }
  F.geo(quads(st, PLATTE));
  // Hindernis nur für Kamera und Sprünge (unten durchlaufen geht)
  const B = g2 + 1.4 * k;
  F.col(0, (zf - B) / 2, B, (zf + B) / 2, CH + yL, CH + 2.1, { cam: true });
  return CH + 2.2;
}

/** Ablenkung des Seils unter der Haube: erst über, dann unter Rollen; Tragbalken, Kragarm des Rades. */
function ablenkung(F, T, drop) {
  const g2 = T.gauge / 2;
  const CH = T.cableH;
  const L = T.station;
  const rs = T.key === 'gondola' ? 0.21 : 0.17;
  const yS = CH - drop;
  const rolle = (x, y, z) => {
    F.geo(paint(new THREE.CylinderGeometry(rs, rs, 0.1, 14).rotateZ(Math.PI / 2).translate(x, y, z), '#17191c'), true);
    F.geo(paint(new THREE.CylinderGeometry(rs * 0.55, rs * 0.55, 0.13, 10).rotateZ(Math.PI / 2).translate(x, y, z), GELB), true);
  };
  for (const s of [-1, 1]) {
    const x = s * g2;
    // unterer Knick: vier Rollen drücken das Seil nach unten auf die Höhe des Rades
    for (let k = 0; k < 4; k++) rolle(x, yS + rs + 0.05 + [0.09, 0.02, 0, 0][k], L - 4.1 - k * (rs * 2 + 0.08));
    F.box(x - s * 0.12, yS + rs - 0.02, L - 4.1 - 1.5 * (rs * 2 + 0.08), 0.04, 0.2, 4 * (rs * 2 + 0.08), RAHMEN, true);
    // Rollen vor dem Umlenkrad tragen das Seil in die Rille
    for (let k = 0; k < 2; k++) rolle(x, yS - rs + 0.02, 1.2 + g2 * 0.5 + k * (rs * 2 + 0.08));
    F.box(x - s * 0.12, yS - rs - 0.08, 1.2 + g2 * 0.5 + rs, 0.04, 0.16, 1.1, RAHMEN, true);
    F.box(x - s * 0.16, yS - rs, 1.2 + g2 * 0.5 + rs, 0.06, drop + 0.1, 0.12, STAHL, true);
    // Längsträger unter der Haube
    F.box(s * (g2 - 0.95), CH - 0.78, (L + g2 + 1) / 2, 0.24, 0.3, L - g2 - 1.5, RAHMEN, true);
  }
  for (let z = g2 + 1.4; z < L; z += 2.6) F.box(0, CH - 0.74, z, T.gauge - 1.7, 0.16, 0.16, RAHMEN, true);
}

/** Tragpfeiler: breiter Betonpfeiler hinter dem Umlenkrad, schlanke Stahlstütze vorn. */
function pfeiler(F, T, y0) {
  const g2 = T.gauge / 2;
  const CH = T.cableH;
  const L = T.station;
  const z1 = g2 + 1.35;
  const bx = Math.min(1.7, T.gauge * 0.3);
  F.box(0, y0 - 1.5, z1, bx, CH - 1.5 - y0 + 1.5, 1.35, BETON);
  F.box(0, CH - 1.5, z1, bx + 0.3, 0.72, 1.5, RAHMEN, true);
  F.box(bx / 2 + 0.07, y0 + 0.1, z1 + 0.35, 0.12, CH - 1.7 - y0, 0.22, STAHL, true); // Kabelkanal
  F.col(0, z1, bx / 2, 0.68, y0 - 1, CH);
  const z2 = L - 2.4;
  F.geo(cyl(0.34, 0.4, CH - 0.8 - y0 + 1, 16, STAHL).translate(0, y0 - 1, z2), true);
  F.box(0, CH - 0.95, z2, 1.5, 0.22, 0.7, RAHMEN, true);
  F.box(0, y0 - 0.2, z2, 1.1, 0.32, 1.1, BETON);
  F.col(0, z2, 0.4, 0.4, y0 - 1, CH);
}

/** Wärterhäuschen: dunkle Platten, Fensterband rundum, flaches Dach mit Schnee. */
function haeuschen(F, x, z, w, d, y0, tuer) {
  F.box(x, y0 - 0.6, z, w + 0.3, 0.75, d + 0.3, BETON);
  const y = y0 + 0.15;
  F.box(x, y, z, w, 0.95, d, PLATTE);
  F.win(x, y + 0.95, z, w - 0.04, 1.15, d - 0.04);
  F.box(x, y + 2.1, z, w, 0.42, d, PLATTE);
  for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) F.box(x + (sx * (w - 0.08)) / 2, y + 0.9, z + (sz * (d - 0.04)) / 2, 0.09, 1.25, 0.09, FUGE, true);
  for (const sx of [-1, 1]) F.box(x + (sx * (w - 0.04)) / 2, y + 0.9, z, 0.09, 1.25, 0.09, FUGE, true);
  F.box(x, y + 2.52, z, w + 0.7, 0.16, d + 0.7, RAHMEN);
  F.box(x, y + 2.68, z, w + 0.6, 0.14, d + 0.6, '#f2f5f8');
  F.box(x + tuer * (w / 2 + 0.01), y, z - d * 0.2, 0.05, 2.05, 0.9, '#70777e');
  F.box(x + tuer * (w / 2 + 0.04), y + 1.0, z - d * 0.2 + 0.34, 0.05, 0.04, 0.14, '#c9ced3', true);
  F.box(x + tuer * (w / 2 + 0.45), y0 - 0.1, z - d * 0.2, 0.8, 0.22, 1.2, BETON);
  F.col(x, z, w / 2, d / 2, y0 - 1, y + 2.6);
  F.glow(x, y + 1.9, z, [1, 0.9, 0.7]);
}

/** Geländer aus Glas mit Edelstahl-Handlauf zwischen zwei Punkten (Höhe y0 → y1 am Fuß). */
function glasGelaender(F, ax, ay, az, bx, by, bz, col = true) {
  const L = Math.hypot(bx - ax, bz - az);
  if (L < 0.3) return;
  const t = [ax, bx].map((x, k) => [x, [ay, by][k], [az, bz][k]]);
  F.glas(quads([[[t[0][0], t[0][1] + 0.08, t[0][2]], [t[1][0], t[1][1] + 0.08, t[1][2]], [t[1][0], t[1][1] + 0.98, t[1][2]], [t[0][0], t[0][1] + 0.98, t[0][2]]]], '#ffffff'));
  F.rod(ax, ay + 1.03, az, bx, by + 1.03, bz, 0.06, '#c3c8cd');
  const n = Math.max(1, Math.round(L / 1.8));
  for (let k = 0; k <= n; k++) {
    const q = k / n;
    F.box(ax + (bx - ax) * q, ay + (by - ay) * q, az + (bz - az) * q, 0.05, 1.02, 0.05, '#9aa1a8', true);
  }
  if (col) F.colSeg(ax, az, bx, bz, 0.06, Math.min(ay, by) - 0.3, Math.max(ay, by) + 1.05, FURN);
}

// ---------------------------------------------------------------- Sesselbahn

/** Offene Station: Haube auf Pfeilern, man steht direkt im Schnee. */
export function sesselStation({ F, line, end, H, T, rot, drop, barrier, bench, outside }) {
  const top = end === 1;
  const L = T.station;
  const g2 = T.gauge / 2;
  const hw = T.width / 2;
  const atlas = H.atlas;
  haube(F, T, L + 0.9, 1);
  ablenkung(F, T, drop);
  pfeiler(F, T, 0);
  // Name der Bahn auf der Kehre und an der Stirn
  F.sign(T.label, 0, T.cableH + 0.86 + 0.03, -(g2 + 1.47), Math.PI, 2.2, 0.55);
  F.sign(T.label, 0, T.cableH + 1.25, L + 0.94, 0, 2.6, 0.65);
  // Wärterhäuschen auf der Seite, auf der niemand ein- oder aussteigt
  const hs = top ? -1 : 1;
  haeuschen(F, hs * (g2 + 4.1), 4.6, 2.6, 3.2, 0, -hs);
  // Not-Halt-Säule neben der Spur
  F.box(hs * (g2 + 1.9), 0, 6.8, 0.16, 1.15, 0.16, '#d9a514', true);
  F.box(hs * (g2 + 1.9), 1.15, 6.8, 0.26, 0.3, 0.2, '#30353b', true);
  F.geo(paint(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10).rotateX(Math.PI / 2).translate(hs * (g2 + 1.9), 1.32, 6.92), '#c4202a'), true);
  F.glow(0, T.cableH - 0.75, 6.5);
  F.glow(0, T.cableH - 0.75, L - 1);
  if (top) {
    // Ausstiegslinie und Wegweiser; sonst nichts – man rutscht einfach auf die Piste
    F.box(g2 + 1.45, 0.005, 4.7, 0.16, 0.02, 3.6, '#c4202a');
    outside(F, { tief: 0, holz: false });
    return;
  }
  // Einstieg: vier Drehkreuze zwischen kurzen Zäunen, dahinter die Einstiegslinie
  const [e0, e1] = T.entry;
  const xw = -hw + 0.45;
  const lanes = 3;
  const pitch = (e1 - e0) / lanes;
  for (let k = 0; k <= lanes; k++) {
    const lz = e0 + k * pitch;
    F.box(xw, 0, lz, 0.8, 1.05, 0.18, '#aeb4ba', true);
    F.box(xw, 1.05, lz, 0.84, 0.05, 0.22, '#23272c', true);
    F.box(xw - 0.41, 0.8, lz, 0.02, 0.12, 0.05, '#35d05a');
    F.col(xw, lz, 0.4, 0.1, -0.5, 1.1, FURN);
    if (k < lanes) {
      const [gx, gz] = F.W(xw, lz + 0.09);
      line.gates.push({ x: gx, y: F.y + 0.85, z: gz, h: rot, lx: xw, lz: lz + pitch / 2, st: end, w: pitch });
    }
  }
  F.box(-(g2 + 1.45), 0.005, (T.board[0] + T.board[1]) / 2, 0.16, 0.02, T.board[1] - T.board[0], '#f0c020');
  barrier(F, xw, e1 + 0.1, xw, e1 + 3.4, 0);
  barrier(F, xw, e0 - 0.1, xw, e0 - 3.4, 0);
  // Portal über den Drehkreuzen
  for (const z of [e0 - 0.25, e1 + 0.25]) { F.box(xw, 0, z, 0.12, 3.0, 0.12, RAHMEN, true); F.col(xw, z, 0.08, 0.08, -1, 3); }
  F.box(xw, 2.9, (e0 + e1) / 2, 0.14, 0.12, e1 - e0 + 0.62, RAHMEN, true);
  F.plate(atlas.slots.entry, xw, 2.5, (e0 + e1) / 2, -Math.PI / 2, 2.2, 0.55);
  outside(F, { tief: 0, holz: false });
}

// ---------------------------------------------------------------- Gondelbahn

/** Große Glashalle; im Tal mit Obergeschoss (Bahnsteig), Eingangshalle, Treppe und Rolltreppe. */
export function gondelStation({ F, line, end, H, T, rot, drop, barrier, bench, booth, outside, portalSign }) {
  const top = end === 1;
  const D = top ? 0 : T.deck; // Bahnsteig so hoch über dem Schnee
  const L = T.station;
  const g2 = T.gauge / 2;
  const hw = T.width / 2;
  const E = 0.25; // Oberkante Bahnsteig
  const back = -8.6; // Ende des Bahnsteigs
  const zE = -23; // Eingangsfront (Tal)
  const zM = L + 1.2; // Vorderkante Boden
  const rB = 8.4; // Dachunterkante hinten, vorn höher
  const rV = 10.2;
  const dach = (z) => rB + ((rV - rB) * (z - back)) / (zM + 3 - back);
  const atlas = H.atlas;

  haube(F, T, L + 0.4, 1);
  ablenkung(F, T, drop);
  pfeiler(F, T, E);

  // ---------- Boden und Untergeschoss ----------
  const mz = (zM + back) / 2;
  const lz = zM - back;
  F.box(0, E - 0.3, mz, T.width, 0.3, lz, '#b9b7b1');
  F.col(0, mz, hw, lz / 2, -D - 1, E, FURN);
  if (D) {
    F.box(0, E - 0.75, mz, T.width + 0.1, 0.5, lz + 0.1, PLATTE);
    // Untergeschoss: zurückgesetzter Betonsockel mit Fensterband, davor runde Stützen
    F.box(0, -D - 1, mz - 0.4, T.width - 1.6, D + 0.6, lz - 2.4, BETON);
    for (const s of [-1, 1]) {
      F.win(s * (hw - 0.79), -D + 1.0, mz - 0.4, 0.06, 1.7, lz - 6);
      for (let z = back + 3.2; z < zM - 3; z += 3) F.box(s * (hw - 0.76), -D + 0.9, z, 0.1, 1.9, 0.12, FUGE, true);
      for (let z = back + 1; z <= zM - 0.8; z += (lz - 1.8) / 5) F.geo(cyl(0.26, 0.26, D + 0.5, 14, BETON).translate(s * (hw - 0.35), -D - 1, z));
    }
    F.box(0, -D, zM - 1.55, 2.6, 2.5, 0.08, '#8b8f92'); // Tor zum Betriebsraum unter der Ausfahrt
    for (let k = 1; k < 6; k++) F.box(0, -D + k * 0.42, zM - 1.5, 2.6, 0.03, 0.06, FUGE, true);
  }

  // ---------- Hallenwände: Stahlrahmen und Glas ----------
  const ein = top ? T.entry : null;
  const aus = top ? T.exit : null;
  const feld = (z0, z1) => { // Stützenraster
    const n = Math.max(1, Math.round((z1 - z0) / 3.8));
    return Array.from({ length: n + 1 }, (_, k) => z0 + ((z1 - z0) * k) / n);
  };
  for (const s of [-1, 1]) {
    const x = s * (hw - 0.08);
    const tor = s < 0 ? ein : aus;
    const stuecke = tor ? [[back, tor[0]], [tor[1], zM]] : [[back, zM]];
    for (const [za, zb] of stuecke) {
      F.box(x, E, (za + zb) / 2, 0.2, 0.55, zb - za, PLATTE);
      F.box(x, E + 3.1, (za + zb) / 2, 0.14, 0.1, zb - za, RAHMEN, true);
      F.glas(quads([[[x, E + 0.55, za], [x, E + 0.55, zb], [x, dach(zb), zb], [x, dach(za), za]]], '#ffffff'));
      F.col(x, (za + zb) / 2, 0.12, (zb - za) / 2, -D - 0.5, 8.6);
      for (const z of feld(za + 0.1, zb - 0.1)) F.box(x, E, z, 0.2, dach(z) - E, 0.2, RAHMEN, true);
    }
    if (tor) {
      const [a, b] = tor;
      F.glas(quads([[[x, 4.1, a], [x, 4.1, b], [x, dach(b), b], [x, dach(a), a]]], '#ffffff'));
      F.box(x, 4.0, (a + b) / 2, 0.2, 0.14, b - a, RAHMEN, true);
      F.col(x, (a + b) / 2, 0.12, (b - a) / 2, 4.0, 8.6);
    }
  }
  // Rückwand am Berg / Oberlicht über der Eingangshalle im Tal
  const yR0 = top ? E : 4.9;
  F.glas(quads([[[-hw, yR0, back + 0.1], [hw, yR0, back + 0.1], [hw, dach(back), back + 0.1], [-hw, dach(back), back + 0.1]]], '#ffffff'));
  for (let k = 0; k <= 4; k++) F.box(-hw + 0.1 + (k * (T.width - 0.2)) / 4, yR0, back + 0.1, 0.18, dach(back) - yR0, 0.18, RAHMEN, true);
  if (top) {
    F.box(0, E, back + 0.1, T.width, 0.9, 0.2, PLATTE);
    F.col(0, back + 0.1, hw, 0.14, -0.5, 8.6);
    F.box(0, 3.35, back + 0.1, T.width, 0.12, 0.14, RAHMEN, true);
    F.sign(T.label, 0, 6.4, back - 0.02, Math.PI, 6.4, 1.6);
  }

  // ---------- Dach: steigt zur Ausfahrt hin an und kragt dort weit aus ----------
  const zv = zM + 3;
  const xD = hw + 0.7;
  const platte = (x0, x1, za, zb, d0, d1, hex) => {
    const a = dach(za);
    const b = dach(zb);
    const P = (x, y, z) => [x, y, z];
    F.geo(quads([
      [P(x0, a + d1, za), P(x0, b + d1, zb), P(x1, b + d1, zb), P(x1, a + d1, za)],
      [P(x0, a + d0, za), P(x1, a + d0, za), P(x1, b + d0, zb), P(x0, b + d0, zb)],
      [P(x0, a + d0, za), P(x0, b + d0, zb), P(x0, b + d1, zb), P(x0, a + d1, za)],
      [P(x1, a + d0, za), P(x1, a + d1, za), P(x1, b + d1, zb), P(x1, b + d0, zb)],
      [P(x0, b + d0, zb), P(x1, b + d0, zb), P(x1, b + d1, zb), P(x0, b + d1, zb)],
      [P(x0, a + d0, za), P(x0, a + d1, za), P(x1, a + d1, za), P(x1, a + d0, za)],
    ], hex));
  };
  platte(-xD, xD, back - 0.5, zv, 0, 0.55, PLATTE);
  platte(-xD + 0.25, xD - 0.25, back - 0.3, zv - 0.3, 0.55, 0.78, '#f2f5f8');
  platte(-xD + 0.5, xD - 0.5, back, zv - 0.4, -0.06, 0, '#b98a5c'); // Holzdecke
  F.col(0, (back + zv) / 2, xD, (zv - back) / 2, 8.6, 10.4, { cam: true });
  for (let z = back + 3.4; z < zv - 1; z += 3.8) F.rod(-hw + 0.2, dach(z) - 0.22, z, hw - 0.2, dach(z) - 0.22, z, 0.24, RAHMEN);
  for (const s of [-1, 1]) for (let z = -5; z < L; z += 6.5) { leuchte(F, s * 5.4, dach(z) - 0.42, z, 0.2, 0.06, 2.6); F.glow(s * 5.4, dach(z) - 0.3, z); }
  F.box(0, dach(zv) - 0.02, zv + 0.03, 2 * xD, 0.6, 0.06, RAHMEN);
  F.sign(T.label, 0, dach(zv) + 0.28 - 0.95, zv + 0.02, 0, 0.01, 0.0025);
  // Schild über der Ausfahrt, abgehängt zwischen den beiden Spuren
  F.sign(T.label, 0, 8.15, L + 0.9, 0, 5.2, 1.3);
  F.box(0, 7.45, L + 0.84, 5.4, 1.42, 0.08, RAHMEN);
  for (const s of [-1, 1]) F.box(s * 2.2, 8.8, L + 0.84, 0.08, dach(L) - 8.7, 0.08, STAHL, true);

  // ---------- Bahnsteig: Glasgeländer zur Fahrbahn, Einstiegslinie ----------
  const cw = 1.05;
  const rx = g2 + cw + 0.3;
  const zK = -(g2 + cw + 0.45); // hinter der Kehre
  glasGelaender(F, -rx, E, zK, rx, E, zK);
  for (const s of [-1, 1]) {
    const zone = s < 0 ? T.board : T.unload;
    glasGelaender(F, s * rx, E, zK, s * rx, E, zone[0] - 0.4);
    glasGelaender(F, s * rx, E, zone[1] + 0.4, s * rx, E, zM - 0.3);
    F.box(s * (rx - 0.12), E, (zone[0] + zone[1]) / 2, 0.25, 0.012, zone[1] - zone[0], s < 0 ? '#f0c020' : '#e8edf0');
    glasGelaender(F, s * rx, E, zM - 0.3, s * (hw - 0.2), E, zM - 0.3);
  }
  glasGelaender(F, -g2 + 1.35, E, zM - 0.3, g2 - 1.35, E, zM - 0.3);
  // Boden der Fahrbahn: dunkle Gummimatten, wo die Kabinen laufen
  for (const s of [-1, 1]) F.box(s * g2, E, L / 2, 2.1, 0.01, L + 1.6, '#54585c');
  booth(F, -hw + 1.25, L - 1.9, 1.9, 2.2, 1);

  if (top) {
    portalSign(F, atlas.slots.entry, -1, T.entry, hw);
    portalSign(F, atlas.slots.exitTop, 1, T.exit, hw);
    kreuze(-hw + 0.5, (T.entry[0] + T.entry[1]) / 2, T.entry[1] - T.entry[0], false);
    outside(F, { tief: 1, holz: true });
    return;
  }

  // ---------- Tal: Drehkreuze oben am Ende der Treppe, Warteschlange auf dem Bahnsteig ----------
  kreuze(-(rx + hw - 0.2) / 2, -2.6, hw - 0.2 - rx, true);
  barrier(F, -(rx + hw) / 2 + 0.05, -0.6, -(rx + hw) / 2 + 0.05, 6.2, E);
  F.plate(atlas.slots.entry, -(rx + hw) / 2, 3.0 + E, -2.6, Math.PI, 2.2, 0.55);
  for (const o of [-0.9, 0.9]) F.rod(-(rx + hw) / 2 + o, 3.6, -2.6, -(rx + hw) / 2 + o, dach(-2.6) - 0.1, -2.6, 0.03, RAHMEN);
  F.plate(atlas.slots.exitOut, (rx + hw) / 2, 3.0 + E, -2.6, 0, 2.2, 0.55);
  for (const o of [-0.9, 0.9]) F.rod((rx + hw) / 2 + o, 3.6, -2.6, (rx + hw) / 2 + o, dach(-2.6) - 0.1, -2.6, 0.03, RAHMEN);

  // ---------- Eingangshalle ----------
  const B = -D + 0.12; // Fußboden unten
  const rE = 5.0; // Dach der Eingangshalle
  F.box(0, -D - 1, (zE + back) / 2, T.width, 1.12, back - zE, '#c4c1ba');
  F.col(0, (zE + back) / 2, hw, (back - zE) / 2, -D - 2, B, FURN);
  F.box(0, B, zE + 1.7, 4.6, 0.012, 2.6, '#4a4f55'); // Schmutzfangmatte
  // Stirn des Bahnsteigs: Holzwand mit Kasse
  F.box(0, B, back - 0.06, 5.9, D + E - 0.12, 0.12, '#a87b4f');
  for (let k = -9; k <= 9; k++) F.box(k * 0.31, B, back - 0.13, 0.025, D + E - 0.14, 0.03, '#7d5836');
  F.win(0, B + 1.05, back - 0.14, 3.4, 1.15, 0.05);
  F.box(0, B, back - 0.55, 3.9, 1.02, 0.8, PLATTE);
  F.box(0, B + 1.02, back - 0.6, 4.1, 0.06, 0.95, '#d8d2c6');
  F.col(0, back - 0.55, 1.95, 0.45, -D - 1, B + 1.05, FURN);
  F.plate(atlas.slots.tickets, 0, B + 2.75, back - 0.24, Math.PI, 2.4, 0.6);
  F.glow(0, B + 2.3, back - 1.2, [1, 0.9, 0.7]);
  // Treppen (außen) und Rolltreppen (innen), links hinauf zum Einstieg, rechts vom Ausstieg herunter
  const nS = 28;
  const hub = (E - B) / nS;
  const LT = 10.4; // Länge des ganzen Aufgangs
  const z0 = back - LT;
  const tT = 0.32;
  const pod = LT - nS * tT; // Podest in der Mitte
  for (const s of [-1, 1]) {
    const xT = s * 6.05;
    const bT = 2.7;
    for (let k = 0; k < nS; k++) {
      const za = z0 + k * tT + (k >= nS / 2 ? pod : 0);
      const tief = tT + (k === nS / 2 - 1 ? pod : 0);
      const yo = B + hub * (k + 1);
      F.box(xT, B - 0.02, za + tief / 2, bT, yo - B + 0.02, tief + 0.005, k % 2 ? '#b4b2ac' : '#bab8b2');
      F.box(xT, yo - 0.005, za + 0.03, bT, 0.012, 0.05, '#e0b020');
      F.col(xT, za + tief / 2, bT / 2, tief / 2, -D - 1, yo, FURN);
    }
    // Handläufe und Mittelgeländer der Treppe, folgen dem Podest
    const zp0 = z0 + (nS / 2) * tT;
    const ym = B + hub * (nS / 2);
    for (const x of [s * (6.05 + bT / 2 - 0.05)]) {
      F.rod(x, B + 1.0, z0, x, ym + 1.0, zp0, 0.06, '#c3c8cd');
      F.rod(x, ym + 1.0, zp0, x, ym + 1.0, zp0 + pod - tT, 0.06, '#c3c8cd');
      F.rod(x, ym + 1.0, zp0 + pod - tT, x, E + 1.0, back - 0.1, 0.06, '#c3c8cd');
    }
    rolltreppe(s * 3.86, s);
  }
  // Glasgeländer am Rand des Bahnsteigs über der Kasse
  glasGelaender(F, -2.95, E, back + 0.12, 2.95, E, back + 0.12);

  // Glasfront mit Portal, Seitenwände, Dach
  const front = (x0, x1, y0, y1, z) => F.glas(quads([[[x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]]], '#ffffff'));
  const yT = B + 3.0;
  front(-hw, -2.6, B, rE, zE);
  front(2.6, hw, B, rE, zE);
  front(-2.6, 2.6, yT, rE, zE);
  for (const x of [-hw + 0.1, -5.1, -2.6, 2.6, 5.1, hw - 0.1]) F.box(x, B - 0.1, zE, 0.18, rE - B + 0.1, 0.2, RAHMEN, true);
  for (const y of [yT, B + 6]) F.box(0, y, zE, T.width, 0.14, 0.16, RAHMEN, true);
  for (const s of [-1, 1]) {
    F.box(s * (hw + 2.6) / 2, B - 0.05, zE, hw - 2.6, 0.35, 0.18, PLATTE);
    F.col(s * (hw + 2.6) / 2, zE, (hw - 2.6) / 2, 0.12, -D - 1, rE);
    // Schiebetüren stehen offen
    F.glas(quads([[[s * 2.5, B, zE + 0.16], [s * 1.5, B, zE + 0.16], [s * 1.5, yT, zE + 0.16], [s * 2.5, yT, zE + 0.16]]], '#ffffff'));
    F.box(s * 1.5, B, zE + 0.16, 0.07, yT - B, 0.06, STAHL, true);
    F.col(s * 2.05, zE + 0.1, 0.55, 0.08, -D - 1, yT);
    const x = s * (hw - 0.08);
    F.box(x, -D - 0.6, (zE + back) / 2, 0.2, 1.3, back - zE, PLATTE);
    F.glas(quads([[[x, B + 0.6, zE], [x, B + 0.6, back], [x, rE, back], [x, rE, zE]]], '#ffffff'));
    F.box(x, B + 4.4, (zE + back) / 2, 0.14, 0.12, back - zE, RAHMEN, true);
    for (const z of feld(zE + 0.1, back - 0.1)) F.box(x, B, z, 0.2, rE - B, 0.2, RAHMEN, true);
    F.col(x, (zE + back) / 2, 0.12, (back - zE) / 2, -D - 1, rE);
  }
  F.box(0, rE, (zE + back) / 2 - 0.5, T.width + 1.4, 0.5, back - zE + 2.2, PLATTE);
  F.box(0, rE + 0.5, (zE + back) / 2 - 0.5, T.width + 0.9, 0.22, back - zE + 1.6, '#f2f5f8');
  F.box(0, rE - 0.06, (zE + back) / 2, T.width - 0.6, 0.06, back - zE - 0.5, '#b98a5c');
  F.col(0, (zE + back) / 2 - 0.5, hw + 0.6, (back - zE) / 2 + 1, rE, rE + 0.7, { cam: true });
  for (let z = zE + 3; z < back - 1; z += 4) for (const s of [-1, 1]) { leuchte(F, s * 3.4, rE - 0.14, z, 0.2, 0.06, 2.4); F.glow(s * 3.4, rE - 0.2, z); }
  // Vordach und Name über dem Portal
  F.box(0, yT + 0.1, zE - 1.1, 7.2, 0.18, 2.3, PLATTE);
  F.box(0, yT + 0.28, zE - 1.1, 7.0, 0.12, 2.1, '#f2f5f8');
  for (const s of [-1, 1]) { F.rod(s * 3.2, yT + 0.2, zE - 2.0, s * 3.2, yT + 1.9, zE - 0.05, 0.05, STAHL); F.glow(s * 1.8, yT, zE - 1.2); }
  F.box(0, yT + 1.75, zE - 0.16, 7.4, 1.9, 0.1, RAHMEN);
  F.sign(T.label, 0, yT + 2.7, zE - 0.23, Math.PI, 7.0, 1.75);
  // Vorplatz: Bänke, Lampen, Skiständer
  for (const s of [-1, 1]) {
    bench(F, s * 5.4, zE - 1.1, Math.PI, -D);
    F.lamp(s * 8.6, zE - 2.6, 3.8);
    staender(s * 5.6, zE + 1.5);
  }
  line.queueEntry = F.W(0, zE - 3);

  /** Drehkreuze: quer = Durchgang in z-Richtung (im Tal), sonst in x-Richtung. */
  function kreuze(x, z, breite, quer) {
    const n = Math.max(1, Math.round(breite / 0.95));
    const p = breite / n;
    for (let k = 0; k <= n; k++) {
      const o = -breite / 2 + k * p;
      const [cx, cz] = quer ? [x + o, z] : [x, z + o];
      const [bx, bz] = quer ? [0.18, 0.8] : [0.8, 0.18];
      F.box(cx, E, cz, bx, 1.0, bz, '#aeb4ba', true);
      F.box(cx, E + 1.0, cz, bx + 0.04, 0.05, bz + 0.04, '#23272c', true);
      F.box(quer ? cx : cx - 0.41, E + 0.8, quer ? cz - 0.41 : cz, quer ? 0.05 : 0.02, 0.12, quer ? 0.02 : 0.05, '#35d05a');
      F.col(cx, cz, bx / 2, bz / 2, -0.3, E + 1.05, FURN);
      if (k < n) {
        const g = quer ? [cx + 0.09, cz] : [cx, cz + 0.09];
        const [gx, gz] = F.W(...g);
        line.gates.push({ x: gx, y: F.y + E + 0.85, z: gz, h: rot + (quer ? Math.PI / 2 : 0), lx: quer ? cx + p / 2 : cx, lz: quer ? cz : cz + p / 2, st: end, w: p, quer });
      }
    }
  }

  /** Rolltreppe (steht noch): Stufen aus Metall, Glasbalustrade, schwarzer Handlauf, Kammplatten. */
  function rolltreppe(x, s) {
    const b = 1.0;
    const flach = 1.3; // waagrechter Teil unten und oben
    const t = (LT - 2 * flach) / nS;
    const zu = z0 + flach;
    const zo = back - flach;
    for (let k = 0; k < nS; k++) {
      const yo = B + hub * (k + 1);
      const za = zu + k * t;
      const letzte = k === nS - 1;
      const tief = letzte ? back - za : t;
      F.box(x, yo - hub, za + tief / 2, b, hub, tief + 0.004, k % 2 ? '#6d747b' : '#7a8188', true);
      F.box(x, yo - 0.004, za + 0.025, b, 0.01, 0.045, '#e0b020');
      for (const o of [-0.3, -0.1, 0.1, 0.3]) F.box(x + o, yo - 0.002, za + tief / 2, 0.05, 0.008, tief, '#596067');
      F.col(x, za + tief / 2, b / 2 + 0.02, tief / 2, -D - 1, yo, FURN);
    }
    F.box(x, B, z0 + flach / 2, b, 0.015, flach, '#8b9299', true);
    F.box(x, E + 0.004, back - 0.2, b, 0.014, 1.0, '#8b9299', true);
    for (const o of [-1, 1]) {
      const xs = x + o * (b / 2 + 0.11);
      // Verkleidung der Seite bis zum Boden, Glas, Handlauf
      F.geo(quads(((q) => [q, [...q].reverse()])([[xs, B, z0], [xs, B, back], [xs, E + 0.12, back], [xs, B + 0.12, zu]]), '#4a5057'), true);
      F.box(xs, B, z0 + flach / 2, 0.16, 0.14, flach, '#9aa1a8', true);
      F.rod(xs, B + 0.13, zu, xs, E + 0.13, zo, 0.16, '#9aa1a8');
      F.box(xs, E, back - flach / 2, 0.16, 0.14, flach + 0.6, '#9aa1a8', true);
      const V = [[z0 + 0.05, B], [zu, B], [zo, E], [back + 0.35, E]];
      for (let k = 0; k < 3; k++) {
        const [za, ya] = V[k];
        const [zb, yb] = V[k + 1];
        F.glas(quads([[[xs, ya + 0.14, za], [xs, yb + 0.14, zb], [xs, yb + 0.95, zb], [xs, ya + 0.95, za]]], '#ffffff'));
        F.rod(xs, ya + 0.98, za, xs, yb + 0.98, zb, 0.09, '#17191c');
        F.colSeg(xs, za, xs, zb, 0.08, Math.min(ya, yb) - 0.4, Math.max(ya, yb) + 0.2, { cam: false, frei: true, solid: false });
      }
      for (const [z, y] of [[z0 + 0.05, B], [back + 0.35, E]]) F.geo(paint(new THREE.TorusGeometry(0.4, 0.045, 6, 12, Math.PI).rotateZ(Math.PI / 2).rotateY(z < back ? -Math.PI / 2 : Math.PI / 2).translate(xs, y + 0.58, z), '#17191c'), true);
      // Seitenwand als Hindernis in Stücken entlang der Schräge
      for (let k = 0; k < 7; k++) {
        const za = z0 + (k * LT) / 7;
        const zb = za + LT / 7;
        const q = Math.min(1, Math.max(0, (zb - zu) / (zo - zu)));
        F.col(xs, (za + zb) / 2, 0.07, LT / 14, -D - 1, B + (E - B) * q + 0.95, FURN);
      }
    }
    void s;
  }

  function staender(x, z) { // Skiständer mit Ski
    F.box(x, B, z, 1.8, 0.06, 0.5, RAHMEN, true);
    for (const h of [0.55, 1.05]) F.box(x, B + h, z, 1.8, 0.05, 0.05, STAHL, true);
    for (const o of [-0.88, 0.88]) F.box(x + o, B, z, 0.06, 1.1, 0.06, STAHL, true);
    const farben = ['#c4202a', '#1d6fd8', '#f2c21a', '#22a35a', '#e8edf0'];
    for (let k = 0; k < 5; k++) for (const o of [-0.05, 0.05]) F.geo(paint(new THREE.BoxGeometry(0.075, 1.68, 0.02).translate(0, 0.86, 0).rotateX(-0.12).translate(x - 0.68 + k * 0.34 + o, B + 0.05, z + 0.16), farben[k]));
    F.col(x, z, 0.92, 0.28, -D - 1, B + 1.1, FURN);
  }
}
