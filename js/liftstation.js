import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, cyl } from './geom.js';
import { kasse, leitstand } from './liftraeume.js';

// Stationen der Kuppelbahnen: Umlenkung, Reifen und Klemmenöffner stecken in einer gewölbten Haube
// (helle Platten mit grauen Kanten, schmales Fensterband). Darunter sieht man nur das gelbe Umlenkrad auf
// Seilhöhe, das Seil mit seinen Ablenkrollen und den Schlitz, in dem die Gehänge laufen.
//   Sesselbahn: Haube auf zwei Pfeilern, darunter direkt der Schnee, daneben ein Wärterhäuschen.
//   Gondelbahn: Haube in einer großen, hell und grau verkleideten Halle mit gefaltetem Querschnitt; vorn ist
//   das Dach in der Mitte ausgeschnitten, dort ragt die Technik mit ihrer Wartungsbühne heraus, davor steht
//   eine schlanke Nadel. Im Tal liegt der Bahnsteig im Obergeschoss (T.deck über dem Schnee); hinauf führen eine gerade Treppe und eine Rolltreppe.
//
// Alle Maße in Stations-Koordinaten: Ursprung im Umlenkrad auf Bahnsteighöhe, +z zur Strecke,
// −x Abfahrtsseite (Einstieg), +x Ankunftsseite (Ausstieg).

const FURN = { cam: false };
const PLATTE = '#cdd1d4'; // helle Verkleidung
const GRAU = '#83898e'; // abgesetzte Flächen: Kanten, Bauch, Fensterband
const HELLGRAU = '#a9afb3'; // Pfeiler, Stützen, Geländer
const DUNKEL = '#5d6266';
const RIPPE = '#c3c8cc';
const ROT = '#b3222b';
const FUGE = '#26292c';
const RAHMEN = '#484c50';
const STAHL = '#8d939a';
const BETON = '#a7a39b';
const GELB = '#d9a514';

let glas = null;
/** Klares, leicht getöntes Hallenglas (ein Material für alle Stationen). */
export const glasMat = () => (glas ||= new THREE.MeshStandardMaterial({ color: 0x9db4c0, roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }));

/**
 * Matte und metallische Oberflächen mit etwas Grundlicht, damit es unter Dach und Haube nicht schwarz wird.
 * innen: auch nachts beleuchtet (Halle). aussen: geht nachts mit dem Tageslicht herunter (Hülle, Sesselbahn);
 * Leuchtflächen (Farbe über Weiß) strahlen in beiden Fällen voll.
 */
let stoff = null;
const nachtLicht = { value: 1 };
const hallenLicht = { value: 1.7 }; // am Tag kräftiger: gegen den Schnee draußen wirkt die Halle sonst dunkel
export const setStationNacht = (n) => { nachtLicht.value = 1 - 0.74 * n; hallenLicht.value = 1.7 - 0.7 * n; };
export function stationMats() {
  if (stoff) return stoff;
  const licht = (m, aussen) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTag = aussen ? nachtLicht : hallenLicht;
      sh.fragmentShader = 'uniform float uTag;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vec3(0.2, 0.172, 0.128) * (diffuseColor.r > 2.0 ? 1.0 : uTag);');
    };
    m.customProgramCacheKey = () => 'liftGrundlicht';
    return m;
  };
  const matt = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide });
  const metall = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide });
  stoff = {
    innen: { matt: licht(matt(), false), metall: licht(metall(), false) },
    aussen: { matt: licht(matt(), true), metall: licht(metall(), true) },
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
export function quads(list, hex) {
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
    p.push(paint(new THREE.CylinderGeometry(R * 0.1, R * 0.1, 0.12, 14).translate(R * 0.66, -0.02, 0).rotateY(a + Math.PI / n), '#22262b'));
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
  const BAND = 3; // zwischen Q[3] und Q[4]: Fensterband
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
  const idxU = []; // Bauch unter der roten Linie
  for (let i = 0; i < nW - 1; i++) {
    for (let j = 0; j < nQ - 1; j++) {
      const a = i * nQ + j;
      const b = a + nQ;
      const vorn = i === 0 || i === nW - 2; // vorderstes Feld ohne Fenster
      (j < 2 ? idxU : j === BAND && !vorn && i % 4 !== 3 ? idxG : idx).push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const voll = new THREE.BufferGeometry();
  voll.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  voll.setIndex([...idx, ...idxG, ...idxU]);
  voll.computeVertexNormals();
  const teil = (ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', voll.attributes.position.clone()); g.setAttribute('normal', voll.attributes.normal.clone()); g.setIndex(ix); return g; };
  F.geo(paint(teil(idx), PLATTE));
  F.geo(paint(teil(idxU), GRAU));
  F.geo(paint(teil(idxG), '#20252a'), true);
  // Fugen zwischen den Platten und Rahmen ums Fensterband
  const fug = [];
  const quer = [];
  weg.forEach((w, i) => {
    if (i === 0 || i === nW - 1) return;
    if (i > nG && i < nG + nB && i % 2) return;
    const tx = -w[3] * 0.022;
    const tz = w[2] * 0.022;
    for (let j = 0; j < nQ - 1; j++) {
      const a = P(w, ...Q[j], 0.02);
      const b = P(w, ...Q[j + 1], 0.02);
      if (j === nQ - 2) { a[1] += 0.012; b[1] += 0.012; }
      const q = [[a[0] - tx, a[1], a[2] - tz], [a[0] + tx, a[1], a[2] + tz], [b[0] + tx, b[1], b[2] + tz], [b[0] - tx, b[1], b[2] - tz]];
      quer.push(q);
    }
  });
  for (let i = 0; i < nW - 1; i++) {
    for (const [j, h] of [[BAND, 0.035], [BAND + 1, 0.035]]) {
      const [o, y] = Q[j];
      fug.push([P(weg[i], o, y - h, 0.03), P(weg[i], o, y + h, 0.03), P(weg[i + 1], o, y + h, 0.03), P(weg[i + 1], o, y - h, 0.03)]);
    }
  }
  F.geo(quads(fug, FUGE));
  F.geo(quads(quer, '#8f959a'));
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
    F.box(s * g2, yo - 0.03, zf - 0.52, 1.34, 0.04, 0.96, '#0d0f11', true);
    F.box(s * g2, CH - 0.1, zf - 1.6, 1.3, 0.9, 0.05, '#0d0f11', true);
    F.box(s * g2, yo, zf + 0.03, 1.5, 0.07, 0.07, GELB, true);
    for (const o of [-0.68, 0.74]) F.box(s * (g2 + o), CH + yL, zf + 0.03, 0.07, 1.25, 0.07, GELB, true);
    F.rod(s * (g2 + 0.34), CH - 0.2, zf - 0.4, s * (g2 + 0.52), CH - 0.02, zf + 1.1, 0.1, STAHL);
    F.rod(s * (g2 - 0.5), CH - 0.2, zf - 0.4, s * (g2 - 0.62), CH - 0.02, zf + 1.1, 0.1, STAHL);
  }
  F.geo(quads(st, HELLGRAU));
  // Visier: die Verkleidung läuft vorn schräg über die Öffnungen hinaus (oben weit, unten kaum)
  const vis = [];
  const kante = [];
  for (const s of [-1, 1]) {
    const a = Q.map(([o, y]) => [s * (g2 + o), CH + (y > 0 ? y * w0[4] : y)]);
    a.push([0, a[nQ - 1][1] + 0.12]);
    const vz = (y) => zf + 0.15 + 1.75 * Math.max(0, (y - CH + 0.5) / 2.4);
    for (let j = 0; j < a.length - 1; j++) {
      const [xa, ya] = a[j];
      const [xb, yb] = a[j + 1];
      vis.push([[xa, ya, zf], [xb, yb, zf], [xb, yb + 0.05, vz(yb)], [xa, ya + 0.05, vz(ya)]]);
      const ein = (x, y) => [x * 0.94, CH + 0.5 + (y - CH - 0.5) * 0.88];
      const [ia, ja] = ein(xa, ya);
      const [ib, jb] = ein(xb, yb);
      kante.push([[xa, ya + 0.05, vz(ya)], [xb, yb + 0.05, vz(yb)], [ib, jb, vz(yb) - 0.06], [ia, ja, vz(ya) - 0.06]]);
      kante.push([[ia, ja, vz(ya) - 0.06], [ib, jb, vz(yb) - 0.06], [ib, jb, zf], [ia, ja, zf]]);
    }
  }
  F.geo(quads(vis, PLATTE));
  F.geo(quads(kante, GRAU));
  // rote Linie unter dem Fensterband
  const rot = [];
  for (let i = 0; i < nW - 1; i++) rot.push([P(weg[i], 1.37, 0.24, 0.02), P(weg[i], 1.37, 0.34, 0.02), P(weg[i + 1], 1.37, 0.34, 0.02), P(weg[i + 1], 1.37, 0.24, 0.02)]);
  F.geo(quads(rot, ROT));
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

/** Schneeauflage: Flächen (Oberseite) mit Rand nach unten, damit sie von der Seite nicht hauchdünn aussieht. */
function schnee(F, list, dick = 0.16) {
  const q = [];
  for (const f of list) {
    q.push(f);
    for (let i = 0; i < 4; i++) { const a = f[i]; const b = f[(i + 1) % 4]; q.push([a, b, [b[0], b[1] - dick, b[2]], [a[0], a[1] - dick, a[2]]]); }
  }
  F.aussen(quads(q, '#fbfcfd'));
}

/** Stab aus vier Kanten zwischen Querschnitten [y, Mitte z, halbe Breite, Tiefe vorn, Tiefe hinten]. */
function loft(F, lv, hex, aussen = false) {
  const q = [];
  const ring = ([y, z, w, d, e]) => [[-w, y, z], [0, y, z + d], [w, y, z], [0, y, z - e]];
  for (let k = 0; k < lv.length - 1; k++) {
    const a = ring(lv[k]);
    const b = ring(lv[k + 1]);
    for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; q.push([a[i], a[n], b[n], b[i]]); }
  }
  (aussen ? F.aussen : F.geo)(quads(q, hex));
}

/** Wartungsbühne auf der Haube und weißes Fachwerk an der Nase: Gitterboden, Geländer, Leiter, Antennen. */
function buehne(F, T, zf, za) {
  const g2 = T.gauge / 2;
  const y = T.cableH + 2.42;
  const b = g2 - 0.15;
  const zb = zf + 1.9;
  F.box(0, y, (za + zb) / 2, 2 * b, 0.08, zb - za, '#9ba1a6', true);
  for (let z = za + 0.6; z < zb; z += 0.6) F.box(0, y + 0.075, z, 2 * b - 0.1, 0.02, 0.05, '#6f757a', true);
  for (const s of [-1, 1]) {
    F.box(s * b, y - 0.1, (za + zb) / 2, 0.1, 0.24, zb - za, HELLGRAU);
    for (const h of [0.55, 1.05]) F.rod(s * b, y + h, za, s * b, y + h, zb, 0.05, HELLGRAU);
    const n = Math.round((zb - za) / 1.5);
    for (let k = 0; k <= n; k++) {
      const z = za + ((zb - za) * k) / n;
      F.box(s * b, y, z, 0.05, 1.08, 0.05, HELLGRAU);
      F.rod(s * b, y, z, s * (b - 0.35), y - 0.75, z, 0.08, HELLGRAU);
    }
    // Fachwerk: vom Kopf der Haube schräg nach außen unter die Bühne
    const f = (x0, y0, z0, x1, y1, z1, t = 0.11) => F.rod(s * x0, y0, z0, s * x1, y1, z1, t, HELLGRAU);
    const yu = T.cableH - 0.55;
    f(0.55, yu, zf + 0.1, 1.0, y, zb, 0.16);
    f(0.55, yu, zf + 0.1, b, y, zf + 0.4, 0.13);
    f(1.0, y, zb, b, y - 0.05, zf + 0.4);
    f(0.72, yu + 1.05, zf + 0.72, b - 0.5, y - 0.6, zf + 0.34);
  }
  F.rod(-0.6, T.cableH - 0.5, zf + 0.12, 0.6, T.cableH - 0.5, zf + 0.12, 0.13, HELLGRAU);
  F.rod(-0.8, T.cableH + 0.9, zf + 0.98, 0.8, T.cableH + 0.9, zf + 0.98, 0.1, HELLGRAU);
  for (const h of [0.08, 0.55, 1.05]) for (const z of [za, zb]) F.rod(-b, y + h, z, b, y + h, z, 0.05, HELLGRAU);
  // Schaltschrank, Lüfter, Windmesser, Warnleuchte
  F.box(-b + 0.6, y + 0.08, za + 1.2, 0.7, 0.95, 1.1, '#b9bec2');
  F.box(-b + 0.96, y + 0.3, za + 1.2, 0.02, 0.5, 0.8, DUNKEL);
  for (const z of [za + 2.6, za + 3.8]) { F.geo(cyl(0.38, 0.42, 0.34, 14, '#aeb4b8').translate(b - 0.75, y + 0.08, z)); F.geo(cyl(0.3, 0.3, 0.03, 12, '#2a2e31').translate(b - 0.75, y + 0.42, z)); }
  F.rod(b, y + 1.0, za, b, y + 2.3, za, 0.04, STAHL);
  for (let k = 0; k < 3; k++) { const a = (k * 2 * Math.PI) / 3; F.rod(b, y + 2.3, za, b + 0.24 * Math.cos(a), y + 2.3, za + 0.24 * Math.sin(a), 0.025, DUNKEL); F.box(b + 0.26 * Math.cos(a), y + 2.26, za + 0.26 * Math.sin(a), 0.09, 0.09, 0.09, ROT); }
  F.geo(cyl(0.08, 0.08, 0.2, 10, '#e2861a').translate(-b, y + 1.08, zb));
}

/**
 * Gefaltete Hülle aus weißen Platten. prof = rechte Hälfte des Querschnitts [x, y] von unten zur Mitte,
 * zs = Teilung in z, vorn(j) = z der Vorderkante am Punkt j (schräger Abschluss, letztes Feld).
 * loch(j, za, zb, s) = Feld weglassen; fenster(j, k, za, zb, s) = vier Ecken [t, u] der Scheibe im Feld.
 */
function huelle(F, { prof, zs, vorn, loch = () => false, fenster = () => null, rippe = 1.9, farben = [], band = null }) {
  const n = zs.length;
  const m = prof.length;
  const zAt = (j, k) => (k < n ? zs[k] : vorn(j));
  const innen = (j) => { // Richtung nach innen (Winkelhalbierende)
    const d = [0, 0];
    for (const [a, b] of [[j - 1, j], [j, j + 1]]) {
      if (a < 0 || b >= m) continue;
      const ex = prof[b][0] - prof[a][0];
      const ey = prof[b][1] - prof[a][1];
      const L = Math.hypot(ex, ey);
      d[0] -= ey / L; d[1] += ex / L;
    }
    const L = Math.hypot(...d);
    return [d[0] / L, d[1] / L];
  };
  const nI = prof.map((_, j) => innen(j));
  const lagen = {};
  const in_ = (hex) => (lagen[hex] ||= []);
  const fug = [];
  const rip = [];
  const haut = []; // Innenseite (nachts beleuchtet)
  const scheiben = [];
  for (const s of [-1, 1]) {
    for (let j = 0; j < m - 1; j++) {
      const pt = (k, t, u, off = 0) => {
        const z = (zAt(j, k) * (1 - t) + zAt(j, k + 1) * t) * (1 - u) + (zAt(j + 1, k) * (1 - t) + zAt(j + 1, k + 1) * t) * u;
        const nx = nI[j][0] * (1 - u) + nI[j + 1][0] * u;
        const ny = nI[j][1] * (1 - u) + nI[j + 1][1] * u;
        return [s * (prof[j][0] * (1 - u) + prof[j + 1][0] * u + nx * off), prof[j][1] * (1 - u) + prof[j + 1][1] * u + ny * off, z];
      };
      for (let k = 0; k < n; k++) {
        const za = zAt(j, k);
        const zb = zAt(j, k + 1);
        const L = loch(j, za, zb, s); // true = ganz offen, Zahl = offen bis u
        if (L === true) continue;
        const c = L ? null : fenster(j, k, za, zb, s);
        const farbe = farben[j] || PLATTE;
        const bd = !L && band && band.j === j ? band : null;
        const feld = (u0, u1, hex, off) => {
          in_(hex).push([pt(k, 0, u0), pt(k, 1, u0), pt(k, 1, u1), pt(k, 0, u1)]);
          haut.push([pt(k, 0, u0, off), pt(k, 1, u0, off), pt(k, 1, u1, off), pt(k, 0, u1, off)]);
        };
        if (bd) { feld(0, bd.u0, farbe, 0.12); feld(bd.u1, 1, farbe, 0.12); if (!c) feld(bd.u0, bd.u1, bd.hex, 0.12); }
        if (c) {
          const R = [[0, 0], [1, 0], [1, 1], [0, 1]];
          if (bd) { R[0][1] = R[1][1] = bd.u0; R[2][1] = R[3][1] = bd.u1; }
          const hex = bd ? bd.hex : farbe;
          for (let e = 0; e < 4; e++) { const g = (e + 1) % 4; in_(hex).push([pt(k, ...R[e]), pt(k, ...R[g]), pt(k, ...c[g]), pt(k, ...c[e])]); haut.push([pt(k, ...R[e], 0.12), pt(k, ...R[g], 0.12), pt(k, ...c[g], 0.12), pt(k, ...c[e], 0.12)]); }
          scheiben.push(c.map((q) => pt(k, ...q, 0.03)));
          for (let e = 0; e < 4; e++) { const g = (e + 1) % 4; F.rod(...pt(k, ...c[e]), ...pt(k, ...c[g]), 0.1, RAHMEN); }
        } else if (!bd) feld(L || 0, 1, farbe, k === n - 1 && !L ? 0.1 : 0.12);
        // Fugen: quer zwischen den Feldern und eine Längsfuge in der Mitte hoher Flächen
        const du = 0.02;
        const dt = 0.02 / Math.max(0.3, Math.abs(zb - za));
        for (const o of [-0.022]) {
          fug.push([pt(k, 0, L || 0, o), pt(k, dt, L || 0, o), pt(k, dt, 1, o), pt(k, 0, 1, o)]);
          fug.push([pt(k, 0, 1 - du, o), pt(k, 1, 1 - du, o), pt(k, 1, 1, o), pt(k, 0, 1, o)]);
        }
        // Spanten innen
        const nr = Math.max(1, Math.round(Math.abs(zb - za) / rippe));
        for (let i = 0; i < nr; i++) {
          const t = (i + 0.5) / nr;
          if (c && t > Math.min(c[0][0], c[3][0]) && t < Math.max(c[1][0], c[2][0])) {
            for (const [u0, u1] of [[0, Math.min(c[0][1], c[1][1]) - 0.012], [Math.max(c[2][1], c[3][1]) + 0.012, 1]]) rip.push([pt(k, t, u0, 0.01), pt(k, t, u1, 0.01), pt(k, t, u1, 0.24), pt(k, t, u0, 0.24)]);
          } else rip.push([pt(k, t, L || 0, 0.01), pt(k, t, 1, 0.01), pt(k, t, 1, 0.24), pt(k, t, L || 0, 0.24)]);
        }
      }
      // breiter Rahmen an der Vorderkante, innen eine Lichtlinie
      const R0 = 0.62;
      const A = (jj, off, z) => [s * (prof[jj][0] + nI[jj][0] * off), prof[jj][1] + nI[jj][1] * off, vorn(jj) + z];
      in_(GRAU).push([A(j, 0, 0), A(j + 1, 0, 0), A(j + 1, R0, 0.1), A(j, R0, 0.1)]);
      in_(GRAU).push([A(j, R0, 0.1), A(j + 1, R0, 0.1), A(j + 1, R0, -0.7), A(j, R0, -0.7)]);
      in_(GRAU).push([A(j, R0, -0.7), A(j + 1, R0, -0.7), A(j + 1, 0, -0.75), A(j, 0, -0.75)]);
      fug.push([A(j, R0 - 0.1, 0.09), A(j + 1, R0 - 0.1, 0.09), A(j + 1, R0 - 0.04, 0.105), A(j, R0 - 0.04, 0.105)]);
    }
  }
  for (const [hex, l] of Object.entries(lagen)) F.aussen(quads(l, hex));
  F.aussen(quads(fug, '#8f959a'));
  F.geo(quads(haut, PLATTE));
  F.geo(quads(rip, RIPPE));
  if (scheiben.length) F.glas(quads(scheiben, '#ffffff'));
}

/** Tragpfeiler: breiter Betonpfeiler hinter dem Umlenkrad, schlanke Stahlstütze vorn. */
function pfeiler(F, T, y0) {
  const g2 = T.gauge / 2;
  const CH = T.cableH;
  const L = T.station;
  const z1 = g2 + 1.35;
  const bx = Math.min(1.7, T.gauge * 0.3);
  F.box(0, y0 - 1.5, z1, bx, CH - 1.5 - y0 + 1.5, 1.35, HELLGRAU);
  F.box(0, y0 - 1.5, z1, bx + 0.12, 1.85, 1.47, BETON);
  for (const s of [-1, 1]) F.box((s * bx) / 4, y0 + 0.35, z1 - 0.68, 0.03, CH - 1.9 - y0, 0.02, '#8f959a');
  F.box(0, y0 + 0.95, z1 - 0.7, 0.62, 1.0, 0.05, '#b9bec2'); // Schaltkasten
  F.box(0, y0 + 1.7, z1 - 0.735, 0.4, 0.1, 0.02, ROT);
  F.box(0, CH - 1.5, z1, bx + 0.3, 0.72, 1.5, RAHMEN, true);
  F.box(bx / 2 + 0.07, y0 + 0.1, z1 + 0.35, 0.12, CH - 1.7 - y0, 0.22, STAHL, true); // Kabelkanal
  F.col(0, z1, bx / 2, 0.68, y0 - 1, CH);
  const z2 = L - 2.4;
  loft(F, [[y0 - 1, z2, 0.62, 0.6, 0.4], [y0 + 0.5, z2, 0.56, 0.52, 0.36], [CH - 2.0, z2, 0.34, 0.3, 0.26], [CH - 0.78, z2, 0.72, 0.42, 0.42]], HELLGRAU);
  F.box(0, CH - 0.95, z2, 1.5, 0.22, 0.7, RAHMEN, true);
  F.box(0, y0 - 0.2, z2, 1.1, 0.32, 1.1, BETON);
  F.col(0, z2, 0.4, 0.4, y0 - 1, CH);
}

/** Wärterhäuschen: weiß verkleidet, schräge Stirn mit Sichtfenster zur Spur (Seite tuer), flaches Dach mit Schnee. */
export function haeuschen(F, x, z, w, d, y0, tuer) {
  const y = y0 + 0.15;
  const t = tuer;
  F.box(x, y0 - 0.6, z, w + 0.3, 0.75, d + 0.3, BETON);
  // Querschnitt: Wand zur Spur lehnt sich nach außen
  const xs = (h) => x + t * (w / 2 + 0.32 * (h / 2.5));
  const xr = x - t * (w / 2);
  const P = (h0, h1, zz, hex) => quads([[[xr, y + h0, zz], [xs(h0), y + h0, zz], [xs(h1), y + h1, zz], [xr, y + h1, zz]]], hex);
  for (const q of [-1, 1]) {
    const zz = z + (q * d) / 2;
    F.geo(P(0, 0.95, zz, GRAU));
    F.geo(P(2.05, 2.5, zz, PLATTE));
    F.win(x - t * 0.02, y + 0.95, zz - q * 0.05, w - 0.1, 1.1, 0.04);
    for (const o of [-0.5, 0, 0.5]) F.box(x + o * (w - 0.1), y + 0.9, zz, 0.1, 1.2, 0.08, PLATTE);
  }
  F.geo(quads([[[xs(0), y, z - d / 2], [xs(0), y, z + d / 2], [xs(0.95), y + 0.95, z + d / 2], [xs(0.95), y + 0.95, z - d / 2]], [[xs(2.05), y + 2.05, z - d / 2], [xs(2.05), y + 2.05, z + d / 2], [xs(2.5), y + 2.5, z + d / 2], [xs(2.5), y + 2.5, z - d / 2]]], PLATTE));
  F.fenster(quads([[[xs(0.95), y + 0.95, z - d / 2], [xs(0.95), y + 0.95, z + d / 2], [xs(2.05), y + 2.05, z + d / 2], [xs(2.05), y + 2.05, z - d / 2]]], '#ffffff'));
  for (const o of [-0.5, 0.1, 0.5]) F.rod(xs(0.9) + t * 0.02, y + 0.9, z + o * (d - 0.1), xs(2.1) + t * 0.02, y + 2.1, z + o * (d - 0.1), 0.1, PLATTE);
  F.box(xr, y, z, 0.1, 2.5, d, PLATTE);
  F.box(xr - t * 0.06, y, z - d * 0.15, 0.05, 2.05, 0.9, '#8b9196'); // Tür hinten
  F.box(xr - t * 0.1, y + 1.0, z - d * 0.15 + 0.34, 0.05, 0.04, 0.14, '#c9ced3', true);
  F.box(xr - t * 0.5, y0 - 0.1, z - d * 0.15, 0.8, 0.22, 1.2, BETON);
  F.box(xs(0.75) + t * 0.03, y + 0.7, z, 0.05, 0.08, d + 0.02, ROT);
  F.box(x + t * 0.18, y + 2.5, z, w + 1.0, 0.18, d + 0.7, GRAU);
  F.box(x + t * 0.18, y + 2.46, z, w + 0.9, 0.05, d + 0.6, RIPPE);
  F.box(x + t * 0.18, y + 2.68, z, w + 0.8, 0.14, d + 0.5, '#fbfcfd');
  // Ofenrohr, Antenne, Lautsprecher, Scheinwerfer
  F.geo(cyl(0.09, 0.09, 0.9, 10, STAHL).translate(xr + t * 0.5, y + 2.6, z + d * 0.3), true);
  F.geo(cyl(0.15, 0.15, 0.08, 10, DUNKEL).translate(xr + t * 0.5, y + 3.5, z + d * 0.3));
  F.rod(xr + t * 0.4, y + 2.7, z - d * 0.35, xr + t * 0.4, y + 4.6, z - d * 0.35, 0.03, STAHL);
  F.box(xs(2.3) + t * 0.3, y + 2.2, z + d * 0.35, 0.3, 0.24, 0.26, '#30353b');
  F.box(xs(2.3) + t * 0.3, y + 2.2, z - d * 0.35, 0.26, 0.2, 0.3, '#30353b');
  // Schneeschaufeln und Kiste an der Rückwand
  F.box(xr - t * 0.4, y0, z + d * 0.32, 0.6, 0.6, 0.9, '#d28a1e');
  F.box(xr - t * 0.4, y0 + 0.6, z + d * 0.32, 0.64, 0.06, 0.94, '#b8761a');
  F.rod(xr - t * 0.16, y0 + 0.1, z - d * 0.42, xr - t * 0.08, y0 + 1.5, z - d * 0.42, 0.04, '#8a5a33');
  F.box(xr - t * 0.18, y0, z - d * 0.42, 0.04, 0.42, 0.36, '#c9ced3');
  F.col(x, z, w / 2 + 0.1, d / 2, y0 - 1, y + 2.6);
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
  buehne(F, T, L + 0.9, 6.4);
  // Leiter von der Bühne herunter (unteres Stück hochgezogen)
  for (const o of [-0.2, 0.2]) F.rod(-g2 + 0.75 + o, 2.7, g2 + 2.15, -g2 + 0.75 + o, T.cableH - 0.4, g2 + 2.15, 0.05, GELB);
  for (let k = 0; k < 3; k++) F.box(-g2 + 0.75, 2.75 + k * 0.3, g2 + 2.15, 0.4, 0.04, 0.04, GELB);
  // Scheinwerfer unter der Haube, Leuchtband im Bauch
  for (const z of [5.2, 9.4]) leuchte(F, 0, T.cableH - 0.6, z, 1.6, 0.06, 0.16);
  // gelb-schwarze Warnkanten an den Pfeilern
  for (let k = 0; k < 5; k++) F.box(0, 0.4 + k * 0.1, g2 + 1.35 + 0.745, 1.4, 0.1, 0.02, k % 2 ? FUGE : GELB);
  // Name der Bahn auf der Kehre und an der Stirn
  F.box(0, T.cableH + 0.55, -(g2 + 1.36), 2.36, 0.68, 0.3, RAHMEN);
  F.sign(T.label, 0, T.cableH + 0.89, -(g2 + 1.52), Math.PI, 2.2, 0.55);
  // … vorn als Tafel am Geländer der Bühne
  F.box(0, T.cableH + 2.66, L + 2.84, 3.0, 0.78, 0.06, RAHMEN);
  F.sign(T.label, 0, T.cableH + 3.05, L + 2.89, 0, 2.8, 0.7);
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
    // Netzzaun hinter dem Umlenkrad, Ampel und Skispitzen-hoch-Balken vor der Kante
    for (let k = 0; k <= 5; k++) { const x = -5 + k * 2; F.box(x, -0.3, -(g2 + 4.2), 0.08, 1.7, 0.08, ROT); F.col(x, -(g2 + 4.2), 0.06, 0.06, -1, 1.4, FURN); }
    for (const h of [0.25, 0.7, 1.15]) F.box(0, h, -(g2 + 4.2), 10, 0.1, 0.02, h > 1 ? ROT : '#e2861a');
    F.box(g2 + 2.6, 0, 7.6, 0.1, 2.6, 0.1, RAHMEN);
    F.box(g2 + 2.6, 2.1, 7.6, 0.26, 0.7, 0.2, '#30353b');
    F.box(g2 + 2.6, 2.5, 7.71, 0.14, 0.14, 0.03, '#c4202a');
    F.box(g2 + 2.6, 2.22, 7.71, 0.14, 0.14, 0.03, '#35d05a');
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
  // Gummimatten zum Anstellen, Ampel am Einstieg
  F.box(-(g2 + 0.2), 0, (T.board[0] + T.board[1]) / 2, 2.3, 0.012, T.board[1] - T.board[0] + 0.8, '#4d5154');
  F.box(-(g2 + 1.9), 0, T.board[1] + 0.6, 0.1, 2.4, 0.1, RAHMEN);
  F.box(-(g2 + 1.9), 1.9, T.board[1] + 0.6, 0.26, 0.62, 0.2, '#30353b');
  F.box(-(g2 + 1.9), 2.02, T.board[1] + 0.71, 0.14, 0.14, 0.03, '#35d05a');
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
export function gondelStation({ F, line, end, H, T, rot, drop, barrier, bench, outside, portalSign }) {
  const top = end === 1;
  const D = top ? 0 : T.deck; // Bahnsteig so hoch über dem Schnee
  const L = T.station;
  const g2 = T.gauge / 2;
  const hw = T.width / 2;
  const E = 0.25; // Oberkante Bahnsteig
  const back = -8.6; // Ende des Bahnsteigs
  const zE = -23; // Eingangsfront (Tal)
  const zM = L + 1.2; // Vorderkante Boden
  const CH = T.cableH;
  const atlas = H.atlas;

  haube(F, T, L + 0.4, 1);
  ablenkung(F, T, drop);
  pfeiler(F, T, E);

  // ---------- Querschnitt der Halle: gefaltet wie ein Schiffsrumpf, Dach steigt flach zur Mitte ----------
  const yW = D ? -0.35 : -0.8;
  const prof = [[hw + 0.55, yW], [hw + 1.0, 6.5], [hw + 0.1, 7.7], [4.1, 8.8]];
  if (D) prof.unshift([5.4, -1.65]); // Kiel
  const w = D ? 1 : 0; // Kante der Seitenwand
  const dachY = (x) => 8.8 - ((Math.abs(x) - 4.1) * 1.1) / (hw - 4.0);
  const zD = 12.6; // bis hier ist die Halle auch in der Mitte gedeckt
  const vorn = (k) => [zM + 0.5, zM + 1.3, zM + 4.2, zM + 3.7, zM - 2.6][k + (D ? 0 : 1)];
  const ein = top ? T.entry : null;
  const aus = top ? T.exit : null;
  const zs = top ? [back, -4.4, -0.6, 2.8, T.entry[0], T.exit[0], T.entry[1], T.exit[1], 13.4, 16.8, 20.2] : [back, -4.8, -1, 2.8, 6.6, 10.4, 14.2, 17.4, 20.4];
  const TUER = (3.95 - yW) / (6.5 - yW);
  huelle(F, {
    prof, zs, vorn,
    farben: D ? [GRAU, null, GRAU] : [null, GRAU],
    band: { j: w, u0: (1.2 - yW) / (6.5 - yW), u1: (3.25 - yW) / (6.5 - yW), hex: GRAU },
    loch: (k, za, zb, s) => {
      const t = s < 0 ? ein : aus;
      return k === w && t && za >= t[0] - 0.05 && zb <= t[1] + 0.05 ? TUER : false;
    },
    fenster: (k, i, za, zb) => {
      if (k !== w || i === 0 || zb > 20.6 || zb - za < 2) return null;
      const u = (y) => (y - yW) / (6.5 - yW);
      return [[0.1, u(1.45)], [0.78, u(1.45)], [0.9, u(3.0)], [0.22, u(3.0)]]; // schräge Scheiben
    },
  });
  // Dachmitte über Umlenkung und Bahnsteig, davor bleibt es offen
  const M = [];
  const fugM = [];
  const zR = [back, -4, 0, 4, 8.4, zD];
  for (const s of [-1, 1]) for (let k = 0; k < zR.length - 1; k++) {
    M.push([[s * 4.1, 8.8, zR[k]], [0, 9.05, zR[k]], [0, 9.05, zR[k + 1]], [s * 4.1, 8.8, zR[k + 1]]]);
    fugM.push([[s * 4.1, 8.815, zR[k]], [0, 9.065, zR[k]], [0, 9.065, zR[k] + 0.03], [s * 4.1, 8.815, zR[k] + 0.03]]);
  }
  // Blende um den Ausschnitt
  for (const s of [-1, 1]) {
    M.push([[s * 4.1, 8.8, zD], [0, 9.05, zD], [0, 8.45, zD], [s * 4.1, 8.25, zD]]);
    M.push([[s * 4.1, 8.8, zD], [s * 4.1, 8.8, vorn(w + 3)], [s * 4.1, 8.25, vorn(w + 3)], [s * 4.1, 8.25, zD]]);
  }
  F.aussen(quads(M, PLATTE));
  F.geo(quads(M.map((q) => q.map(([x, y, z]) => [x * 0.985, y - 0.12, z - 0.1])), PLATTE));
  F.aussen(quads(fugM, '#8f959a'));
  // Schnee auf dem Dach (hält Abstand zu den Kanten)
  const sch = [];
  for (const s of [-1, 1]) {
    const y = (x) => dachY(x) + 0.13;
    sch.push([[s * (hw - 0.3), y(hw - 0.3), back + 0.4], [s * 4.5, y(4.5), back + 0.4], [s * 4.5, y(4.5), 18.6], [s * (hw - 0.3), y(hw - 0.3), 21.5]]);
    sch.push([[s * 4.5, y(4.5), back + 0.4], [0, 9.19, back + 0.4], [0, 9.19, zD - 0.5], [s * 4.5, y(4.5), zD - 0.5]]);
  }
  schnee(F, sch);
  // Dachträger und Leuchtbänder
  for (const z of zR.slice(1, -1).concat(zD)) F.box(0, 8.45, z - 0.15, 8.3, 0.3, 0.2, RIPPE);
  for (const s of [-1, 1]) for (let z = -5; z < L; z += 6.5) { leuchte(F, s * 6.0, dachY(6) - 0.42, z, 0.2, 0.06, 2.6); F.rod(s * 6, dachY(6) - 0.36, z, s * 6, dachY(6), z, 0.03, STAHL); F.glow(s * 6.0, dachY(6) - 0.5, z); }
  // Hallenlicht für alles, was sich hier bewegt (Figuren, Kabinen, Boden): Fläche mit weichem Rand in der Lichtkarte
  const halle = (x, z, r, rl, y, k) => { const [wx, wz] = F.W(x, z); H.nightLights.licht.lampe({ x: wx, y: F.y + y, z: wz, rot, art: 'halle', r, rl, farbe: [1, 0.91, 0.78], k }); };
  halle(0, (back + zM) / 2, hw + 0.8, (zM - back) / 2 + 0.6, E, 0.3);
  for (const s of [-1, 1]) for (let z = -5; z < L; z += 6.5) { const [wx, wz] = F.W(s * 5.4, z); H.nightLights.licht.lampe({ x: wx, y: F.y + E, z: wz, rot, art: 'weich', r: 3.4, rl: 4.4, farbe: [1, 0.91, 0.78], k: 0.16 }); }
  if (D) { halle(0, (zE + back) / 2, hw + 0.6, (back - zE) / 2 + 0.5, -D + 0.12, 0.32); halle(0, back + 0.95, 2.6, 1.3, -D + 0.12, 0.3); }
  F.col(0, (back + zD) / 2, hw + 0.9, (zD - back) / 2, 8.3, 9.2, { cam: true });
  for (const s of [-1, 1]) F.col(s * 6.4, (zD + zM + 2) / 2, 2.3, (zM + 2 - zD) / 2, 7.8, 9.0, { cam: true });

  // ---------- Boden und Untergeschoss ----------
  const mz = (zM + back) / 2;
  const lz = zM - back;
  const B0 = hw + 0.55;
  F.box(0, E - 0.3, mz, 2 * B0, 0.3, lz, '#a3a29e');
  F.col(0, mz, B0, lz / 2, -D - 1, E, FURN);
  for (let z = back + 2; z < zM; z += 2.4) F.box(0, E - 0.002, z, 2 * B0, 0.008, 0.025, '#83827e'); // Plattenfugen
  for (const s of [-1, 1]) { // Sockelleiste, offen an den Türen
    const tor = s < 0 ? ein : aus;
    for (const [a, b] of tor ? [[back + 0.02, tor[0] - 0.15], [tor[1] + 0.15, zM]] : [[back + 0.02, zM]]) F.box(s * (hw + 0.42), E, (a + b) / 2, 0.26, 0.34, b - a, DUNKEL);
  }
  {
    const xo = hw + 0.44; // Stirnbalken: bleibt innerhalb der Hülle, unten schräg wie der Kiel
    const xu = D ? hw - 0.45 : xo;
    const za = zM - 0.05;
    const zv = zM + 0.25;
    const [yo, ym, yu] = [E - 0.02, -0.34, E - 0.95];
    const q = [[[-xo, ym, zv], [xo, ym, zv], [xo, yo, zv], [-xo, yo, zv]], [[-xu, yu, zv], [xu, yu, zv], [xo, ym, zv], [-xo, ym, zv]], [[-xo, yo, zv], [xo, yo, zv], [xo, yo, za], [-xo, yo, za]], [[-xu, yu, za], [xu, yu, za], [xu, yu, zv], [-xu, yu, zv]]];
    F.geo(quads(q, GRAU));
    F.box(0, E - 0.52, zM + 0.255, 2 * xo - 0.1, 0.12, 0.03, ROT);
    if (D) {
      // Querbalken schließt den Rahmen unten zwischen den beiden Kielspitzen
      const [a, b, c] = [zM + 0.5, zM + 0.6, zM - 0.27];
      const [x0, x1, y0, y1] = [5.4, 5.15, -1.65, -1.09];
      F.aussen(quads([[[-x0, y0, a], [x0, y0, a], [x1, y1, b], [-x1, y1, b]], [[-x1, y1, b], [x1, y1, b], [x1, y1, c], [-x1, y1, c]], [[-x0, y0, c], [x0, y0, c], [x0, y0, a], [-x0, y0, a]], [[-x1, y1, c], [x1, y1, c], [x0, y0, c], [-x0, y0, c]]], GRAU));
    }
  }
  if (D) {
    // Untergeschoss: zurückgesetzt, weiße Platten, darüber ein Streifen Fenster; davor schräge V-Stützen
    F.box(0, -1.7, mz, 11.4, 0.2, lz - 0.6, RIPPE);
    const zk = back + 1.98; // davor liegt in der Mitte der Kassenraum
    const ze = mz - 0.9 + (lz - 3.4) / 2;
    F.box(0, -D - 1, (zk + ze) / 2, 10.4, D - 0.6, ze - zk, HELLGRAU);
    F.box(0, -D - 1, (zk + ze + 0.1) / 2, 10.6, 1.5, ze - zk + 0.1, BETON);
    for (const s of [-1, 1]) {
      F.box(s * 3.75, -D - 1, (back + 0.8 + zk) / 2, 2.9, D - 0.6, zk - back - 0.8, HELLGRAU);
      F.box(s * 3.8, -D - 1, (back + 0.7 + zk) / 2, 3.0, 1.5, zk - back - 0.7, BETON);
    }
    for (const s of [-1, 1]) {
      F.win(s * 5.2, -D + 1.15, mz - 0.9, 0.06, 0.95, lz - 7);
      for (let z = back + 3.4; z < zM - 4; z += 2.2) F.box(s * 5.23, -D + 1.1, z, 0.1, 1.05, 0.12, PLATTE);
      for (let z = back + 3; z < zM - 1; z += 7.4) {
        for (const o of [-1.7, 1.7]) F.rod(s * 6.3, -D - 0.6, z, s * 7.5, -0.75, z + o, 0.34, GRAU);
        F.geo(cyl(0.5, 0.62, 0.6, 12, BETON).translate(s * 6.3, -D - 0.35, z));
        F.col(s * 6.45, z, 0.45, 0.45, -D - 1, -0.6);
      }
    }
    // Betriebsebene an der Stirn: Fenster, Tor, kleine Terrasse mit Glasgeländer
    const zT = zM - 2.55;
    F.win(-3.0, -D + 0.7, zT - 0.02, 3.4, 1.5, 0.06);
    F.win(3.0, -D + 0.7, zT - 0.02, 3.4, 1.5, 0.06);
    for (const x of [-4.72, -3.0, -1.28, 1.28, 3.0, 4.72]) F.box(x, -D + 0.6, zT, 0.1, 1.7, 0.12, PLATTE);
    F.box(0, -D + 0.12, zT + 0.02, 1.9, 2.15, 0.08, DUNKEL);
    for (let k = 1; k < 5; k++) F.box(0, -D + 0.12 + k * 0.42, zT + 0.07, 1.9, 0.03, 0.02, FUGE);
    F.box(0, -D - 0.6, zM - 0.6, 12.4, 0.74, 3.8, '#c6c4be');
    F.col(0, zM - 0.6, 6.2, 1.9, -D - 2, -D + 0.14, FURN);
    glasGelaender(F, -6.1, -D + 0.14, zM + 1.2, -1.3, -D + 0.14, zM + 1.2);
    glasGelaender(F, 1.3, -D + 0.14, zM + 1.2, 6.1, -D + 0.14, zM + 1.2);
    for (const s of [-1, 1]) F.glow(s * 3, -1.9, zM - 1.6, [1, 0.9, 0.7]);
  }
  // weiße Nadel vor der Einfahrt, trägt die Wartungsbühne
  const zN = zM + 2.7;
  loft(F, [[-D - 4, zN + 0.5, 1.0, 1.1, 0.7], [-D + 0.4, zN + 0.35, 0.92, 1.0, 0.66], [1.5, zN + 0.1, 0.6, 0.66, 0.46], [CH + 1.6, zN - 0.3, 0.42, 0.44, 0.34], [CH + 5.0, zN - 0.75, 0.1, 0.1, 0.08]], HELLGRAU, true);
  F.box(0, -D - 1, zN + 0.4, 2.7, 1.25, 2.5, BETON);
  F.rod(0, CH + 2.2, zN - 0.4, 0, CH + 2.2, L + 1.9, 0.3, PLATTE);
  F.box(0, CH + 2.05, zN - 0.4, 2.2, 0.26, 0.34, PLATTE);
  F.glow(0, CH + 5.1, zN - 0.75, [1, 0.3, 0.25]);
  F.col(0, zN + 0.4, 0.95, 0.95, -D - 3, CH + 3);
  buehne(F, T, L + 0.4, 9.2);

  // ---------- Wände: Hindernisse, Portale am Berg, Rückwand ----------
  for (const s of [-1, 1]) {
    const x = s * (hw + 0.45);
    const tor = s < 0 ? ein : aus;
    for (const [za, zb] of tor ? [[back, tor[0]], [tor[1], zM]] : [[back, zM]]) F.col(x, (za + zb) / 2, 0.25, (zb - za) / 2, -D - 0.5, 8.0);
    if (!tor) continue;
    const [a, b] = tor;
    F.col(x, (a + b) / 2, 0.25, (b - a) / 2, 3.95, 8.0);
    // weißes Portal, steht nach außen vor
    for (const z of [a - 0.02, b + 0.02]) F.box(s * (hw + 0.72), -1.3, z, 1.35, 5.5, 0.26, GRAU);
    F.box(s * (hw + 0.72), 3.95, (a + b) / 2, 1.35, 0.3, b - a + 0.3, GRAU);
    F.box(s * (hw + 1.41), 3.98, (a + b) / 2, 0.03, 0.1, b - a, ROT);
    leuchte(F, s * (hw + 0.6), 3.88, (a + b) / 2, 0.16, 0.05, b - a - 0.5);
  }
  {
    const zW = back + 0.1;
    const x = hw + 0.98;
    const y0 = top ? -0.6 : 4.3;
    const [f0, f1] = top ? [1.45, 3.0] : [5.75, 6.4];
    const bf = top ? hw - 0.6 : 5.4;
    const xw = (y) => hw + 0.56 + (0.45 * (y - yW)) / (6.5 - yW); // Seitenwand steht schräg
    const kante = (v, y) => (Math.abs(v) === x ? Math.sign(v) * xw(y) : v);
    const Q4 = (xa, xb, ya, yb) => [[kante(xa, ya), ya, zW], [kante(xb, ya), ya, zW], [kante(xb, yb), yb, zW], [kante(xa, yb), yb, zW]];
    F.geo(quads([Q4(-x, x, y0, f0), Q4(-x, -bf, f0, f1), Q4(bf, x, f0, f1), Q4(-x, x, f1, 6.5),
      [[-xw(6.5), 6.5, zW], [xw(6.5), 6.5, zW], [hw + 0.1, 7.7, zW], [-hw - 0.1, 7.7, zW]], [[-hw - 0.1, 7.7, zW], [hw + 0.1, 7.7, zW], [4.1, 8.8, zW], [-4.1, 8.8, zW]], [[-4.1, 8.8, zW], [4.1, 8.8, zW], [0, 9.05, zW], [0, 9.05, zW]]], PLATTE));
    F.aussen(quads([Q4(-x, x, y0, f0), Q4(-x, -bf, f0, f1), Q4(bf, x, f0, f1), Q4(-x, x, f1, 6.5),
      [[-xw(6.5), 6.5, zW], [xw(6.5), 6.5, zW], [hw + 0.1, 7.7, zW], [-hw - 0.1, 7.7, zW]], [[-hw - 0.1, 7.7, zW], [hw + 0.1, 7.7, zW], [4.1, 8.8, zW], [-4.1, 8.8, zW]], [[-4.1, 8.8, zW], [4.1, 8.8, zW], [0, 9.05, zW], [0, 9.05, zW]]].map((q) => q.map(([a, b, c]) => [a, b, c - 0.14])), PLATTE));
    F.glas(quads([Q4(-bf, bf, f0, f1)], '#ffffff'));
    for (let k = 0; k <= 5; k++) F.box(-bf + (k * 2 * bf) / 5, f0, zW, 0.1, f1 - f0, 0.14, RAHMEN);
    for (const y of [f0, f1]) F.box(0, y - 0.05, zW, 2 * bf + 0.1, 0.1, 0.14, RAHMEN);
    for (let k = -5; k <= 5; k++) F.box((k * x) / 5.5, f1 + 0.1, zW - 0.02, 0.03, dachY(Math.max(4.1, Math.abs((k * x) / 5.5))) - f1 - 0.3, 0.02, '#8f959a');
    if (top) {
      F.col(0, zW, hw + 0.6, 0.14, -0.5, 8.6);
      F.box(0, 4.7, back - 0.07, 5.7, 1.5, 0.12, RAHMEN);
      F.sign(T.label, 0, 5.45, back - 0.14, Math.PI, 5.4, 1.35);
    }
  }
  // Schild über der Ausfahrt an der Dachblende
  F.box(0, 7.72, zD + 0.18, 4.8, 1.2, 0.08, RAHMEN);
  F.sign(T.label, 0, 8.32, zD + 0.24, 0, 4.6, 1.15);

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
  leitstand(F, E, leuchte, atlas.slots.leitstand);
  einrichtung();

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
  for (const o of [-0.9, 0.9]) F.rod(-(rx + hw) / 2 + o, 3.6, -2.6, -(rx + hw) / 2 + o, dachY(5.2) - 0.1, -2.6, 0.03, RAHMEN);
  F.plate(atlas.slots.exitOut, (rx + hw) / 2, 3.0 + E, -2.6, 0, 2.2, 0.55);
  for (const o of [-0.9, 0.9]) F.rod((rx + hw) / 2 + o, 3.6, -2.6, (rx + hw) / 2 + o, dachY(5.2) - 0.1, -2.6, 0.03, RAHMEN);

  // ---------- Eingangshalle ----------
  const B = -D + 0.12; // Fußboden unten
  F.box(0, -D - 1, (zE + back) / 2 + 0.03, T.width, 1.12, back - zE - 0.06, '#9a9995');
  F.col(0, (zE + back) / 2, hw, (back - zE) / 2, -D - 2, B, FURN);
  F.box(0, B, zE + 1.7, 4.6, 0.012, 2.6, '#4a4f55'); // Schmutzfangmatte
  kasse(F, { back, B, E, leuchte, atlas, tafel });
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
      F.box(xT, B - 0.02, za + tief / 2, bT, yo - B + 0.02, tief, k % 2 ? '#b4b2ac' : '#bab8b2');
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

  // Hülle der Eingangshalle: gleiche Faltung, vorn als weit vorgezogenes Visier
  const pE = [[hw - 0.45, -D - 0.5], [hw + 1.0, -D + 2.5], [hw + 1.0, 3.5], [hw + 0.05, 4.55], [0, 5.35]];
  const hoehe = (z) => B + (E - B) * Math.min(1, Math.max(0, (z - z0) / LT));
  huelle(F, {
    prof: pE, zs: [back + 0.05, -11.4, -14.2, -17, -20, zE], vorn: (k) => zE - [0.4, 1.9, 3.0, 3.2, 4.2][k], rippe: 1.45, farben: [GRAU, null, GRAU],
    fenster: (k, i, za, zb) => {
      if (k !== 1 || i > 2) return null; // Fensterband läuft schräg mit der Treppe hinauf
      const u = (z, h) => (hoehe(z) + h + D - 2.5) / (1.0 + D);
      return [[0.06, u(za, 1.75)], [0.94, u(zb, 1.75)], [0.94, u(zb, 2.95)], [0.06, u(za, 2.95)]];
    },
  });
  const dE = (x) => 5.35 - (Math.abs(x) * 0.8) / (hw + 0.05);
  schnee(F, [-1, 1].map((s) => [[s * (hw - 0.5), dE(hw - 0.5) + 0.13, back + 0.4], [0, 5.48, back + 0.4], [0, 5.48, zE - 3.4], [s * (hw - 0.5), dE(hw - 0.5) + 0.13, zE - 2.5]]));
  F.col(0, (zE + back) / 2 - 1, hw + 0.9, (back - zE) / 2 + 1.6, 4.7, 5.5, { cam: true });
  // Stirn: weiße Flügel außen, Glas nur in der Mitte um das Portal
  const yT = B + 3.0;
  const front = (x0, x1, y0, y1, z) => F.glas(quads([[[x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]]], '#ffffff'));
  front(-4.4, -2.6, B, yT, zE);
  front(2.6, 4.4, B, yT, zE);
  F.box(0, yT, zE, 8.8, 0.3, 0.24, PLATTE);
  F.box(0, yT + 0.3, zE, 8.8, 2.1, 0.14, GRAU);
  front(-4.4, 4.4, yT + 2.4, 4.0, zE);
  for (const x of [-4.4, -2.2, 0, 2.2, 4.4]) F.box(x, yT + 2.4, zE, 0.12, 4.0 - yT - 2.4, 0.16, RAHMEN);
  for (const x of [-4.4, -2.6, 2.6, 4.4]) F.box(x, B - 0.1, zE, 0.2, yT - B + 0.1, 0.24, PLATTE);
  for (const s of [-1, 1]) {
    F.geo(quads([
      [[s * 4.4, -D - 0.5, zE], [s * (hw - 0.45), -D - 0.5, zE], [s * (hw + 1), -D + 2.5, zE], [s * 4.4, -D + 2.5, zE]],
      [[s * 4.4, -D + 2.5, zE], [s * (hw + 1), -D + 2.5, zE], [s * (hw + 1), 3.5, zE], [s * 4.4, 3.5, zE]],
      [[s * 4.4, 3.5, zE], [s * (hw + 1), 3.5, zE], [s * (hw + 0.05), 4.55, zE], [s * 4.4, dE(4.4), zE]],
      [[s * 4.4, 4.0, zE], [s * 4.4, dE(4.4), zE], [0, 5.35, zE], [0, 4.0, zE]],
    ], PLATTE));
    for (const x of [5.5, 6.6]) F.box(s * x, -D + 0.1, zE - 0.02, 0.03, 8.0, 0.02, '#8f959a');
    // Pistenplan mit Leuchtrahmen am Flügel
    F.box(s * 6.05, -D + 1.0, zE - 0.06, 1.9, 2.2, 0.08, RAHMEN);
    leuchte(F, s * 6.05, -D + 3.24, zE - 0.14, 1.9, 0.05, 0.12);
    tafel(s * 6.05, -D + 2.8, zE - 0.115, Math.PI, 1.6);
    F.col(s * (hw + 3.4) / 2 + s * 0.45, zE, (hw - 2.6) / 2 + 0.4, 0.12, -D - 1, 4.6);
    // Schiebetüren stehen offen
    F.glas(quads([[[s * 2.5, B, zE + 0.16], [s * 1.5, B, zE + 0.16], [s * 1.5, yT, zE + 0.16], [s * 2.5, yT, zE + 0.16]]], '#ffffff'));
    F.box(s * 1.5, B, zE + 0.16, 0.07, yT - B, 0.06, STAHL, true);
    F.col(s * 2.05, zE + 0.1, 0.55, 0.08, -D - 1, yT);
    F.col(s * (hw + 0.1), (zE + back) / 2, 0.14, (back - zE) / 2, -D - 1, 4.8);
    // Abschluss neben den Treppen zum zurückgesetzten Untergeschoss
    F.aussen(quads([
      [[s * 5, -D - 0.6, back + 0.045], [s * (hw - 0.5), -D - 0.6, back + 0.045], [s * (hw + 1), -D + 2.5, back + 0.045], [s * 5, -D + 2.5, back + 0.045]],
      [[s * 5, -D + 2.5, back + 0.045], [s * (hw + 1), -D + 2.5, back + 0.045], [s * (hw + 1), -0.2, back + 0.045], [s * 5, -0.2, back + 0.045]],
      [[s * (hw + 0.4), -0.2, back + 0.045], [s * (hw + 1), -0.2, back + 0.045], [s * (hw + 1), 3.5, back + 0.045], [s * (hw + 0.72), 3.82, back + 0.045]]], PLATTE));
  }
  for (let z = zE + 3; z < back - 1; z += 4) for (const s of [-1, 1]) { leuchte(F, s * 3.4, dE(3.4) - 0.34, z, 0.2, 0.06, 2.4); F.glow(s * 3.4, dE(3.4) - 0.4, z); }
  // Vordach und Name über dem Portal
  F.box(0, yT + 0.1, zE - 1.1, 6.4, 0.18, 2.3, GRAU);
  F.box(0, yT + 0.08, zE - 2.26, 6.4, 0.06, 0.03, ROT);
  F.box(0, yT + 0.3, zE - 1.1, 6.2, 0.1, 2.1, '#fbfcfd');
  for (const s of [-1, 1]) { F.rod(s * 2.9, yT + 0.2, zE - 2.0, s * 2.9, yT + 1.9, zE - 0.05, 0.05, STAHL); leuchte(F, s * 1.6, yT + 0.05, zE - 1.1, 0.9, 0.05, 0.16); F.glow(s * 1.8, yT, zE - 1.2); }
  F.box(0, yT + 0.52, zE - 0.12, 7.0, 1.76, 0.1, RAHMEN);
  F.sign(T.label, 0, yT + 1.4, zE - 0.19, Math.PI, 6.6, 1.65);
  // Vorplatz: Bänke, Lampen, Skiständer
  for (const s of [-1, 1]) {
    bench(F, s * 6.0, zE - 1.5, Math.PI, -D);
    F.lamp(s * 8.0, zE - 5.2, 3.8);
    staender(s * 5.6, zE + 1.5);
  }
  line.queueEntry = F.W(0, zE - 3);
  aufzug(1);
  aufzug(-1);

  /** Tafel mit den Pisten, die an dieser Bahn beginnen. */
  function tafel(x, yo, z, face, b) {
    let k = 0;
    for (const n of [1, 2, 3, 4, 6]) {
      const slot = atlas.slots['piste' + n];
      if (slot === undefined || k > 3) continue;
      F.sign(slot, x, yo - k * (b / 4 + 0.04), z, face, b, b / 4);
      k++;
    }
  }

  /** Bahnsteig: Mülleimer, Feuerlöscher, Uhr, Lautsprecher, Kameras, Bank, Bodenmarken. */
  function einrichtung() {
    for (const s of [-1, 1]) {
      const x = s * (hw + 0.05);
      const zone = s < 0 ? T.board : T.unload;
      F.box(s * (hw - 0.2), E, 3.2 - (top ? 6 : 0), 0.36, 0.85, 0.36, DUNKEL);
      F.box(s * (hw - 0.2), E + 0.85, 3.2 - (top ? 6 : 0), 0.4, 0.06, 0.4, STAHL, true);
      F.geo(cyl(0.09, 0.09, 0.5, 10, ROT).translate(x + s * 0.18, E + 0.75, -2.6));
      F.box(x + s * 0.2, E + 1.4, -2.6, 0.03, 0.3, 0.3, ROT);
      for (const z of [-3.4, 5, 16]) { F.box(s * 6.9, dachY(6.9) - 0.75, z, 0.26, 0.3, 0.2, '#30353b'); F.rod(s * 6.9, dachY(6.9) - 0.5, z, s * 6.9, dachY(6.9), z, 0.04, STAHL); }
      // Pfeile auf dem Boden, Laufstreifen, Knopf für den Halt an der Spur
      for (let z = 0; z < zone[0] - 1; z += 2.2) for (const o of [-0.16, 0.16]) F.geo(paint(new THREE.BoxGeometry(0.1, 0.012, 0.5).rotateY(s < 0 ? -Math.sign(o) * 0.75 : Math.sign(o) * 0.75).translate(s * 6.2 + o, E + 0.006, z), '#e9edef'));
      F.box(s * (rx + 0.22), E, zone[1] + 1.0, 0.16, 1.15, 0.16, GELB);
      F.box(s * (rx + 0.22), E + 1.15, zone[1] + 1.0, 0.24, 0.26, 0.2, '#30353b');
      F.geo(paint(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10).rotateZ(Math.PI / 2).translate(s * (rx + 0.36), E + 1.29, zone[1] + 1.0), ROT));
      // Anzeige über der Einstiegszone: grün = einsteigen, weiß = aussteigen
      const zm = (zone[0] + zone[1]) / 2;
      F.box(s * 5.5, 3.35, zm, 1.5, 0.42, 0.12, RAHMEN);
      for (let k = -2; k <= 2; k++) F.box(s * 5.5 + k * 0.26, 3.46, zm, 0.16, 0.2, 0.15, s < 0 ? '#35d05a' : '#e9edef');
      for (const o of [-0.6, 0.6]) F.rod(s * 5.5 + o, 3.75, zm, s * 5.5 + o, dachY(5.5), zm, 0.03, STAHL);
    }
    // Uhr hinten über der Kehre
    const zU = back + (top ? 0.24 : 0.24);
    F.geo(paint(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 28).rotateX(Math.PI / 2).translate(0, 7.35, zU), '#f4f6f7'));
    F.geo(paint(new THREE.TorusGeometry(0.5, 0.05, 8, 28).translate(0, 7.35, zU + 0.04), RAHMEN));
    F.geo(paint(new THREE.BoxGeometry(0.05, 0.28, 0.02).translate(0, 0.14, 0).rotateZ(1.05).translate(0, 7.35, zU + 0.06), FUGE));
    F.geo(paint(new THREE.BoxGeometry(0.035, 0.4, 0.02).translate(0, 0.2, 0).rotateZ(-1.05).translate(0, 7.35, zU + 0.07), FUGE));
  }

  /** Gläserner Aufzugsturm mit weißem Fachwerk (Kabine steht oben, noch nicht benutzbar). */
  function aufzug(s) {
    const x = s * (hw - 1.05);
    const z = zM - 2.0;
    const h = 1.05;
    const y0 = -D - 0.3;
    const y1 = 4.6;
    for (const ax of [-1, 1]) for (const az of [-1, 1]) F.box(x + ax * h, y0, z + az * h, 0.13, y1 - y0, 0.13, HELLGRAU);
    const lv = [E, 2.4, y1];
    for (const y of lv) for (const q of [-1, 1]) { F.box(x, y - 0.1, z + q * h, 2 * h, 0.12, 0.1, HELLGRAU); F.box(x + q * h, y - 0.1, z, 0.1, 0.12, 2 * h, HELLGRAU); }
    F.box(x, y1, z, 2 * h + 0.3, 0.16, 2 * h + 0.3, HELLGRAU);
    for (const q of [-1, 1]) {
      F.glas(quads([[[x - h, y0, z + q * h], [x + h, y0, z + q * h], [x + h, y1, z + q * h], [x - h, y1, z + q * h]], [[x + q * h, y0, z - h], [x + q * h, y0, z + h], [x + q * h, y1, z + h], [x + q * h, y1, z - h]]], '#ffffff'));
      for (let k = 0; k < 2; k++) F.rod(x - h, lv[k], z + q * h, x + h, lv[k + 1], z + q * h, 0.06, HELLGRAU);
      F.rod(x + q * h, E, z - h, x + q * h, 2.4, z + h, 0.06, HELLGRAU);
      for (const y of [-D + 0.1, -2]) F.box(x, y, z + q * h, 2 * h, 0.1, 0.09, HELLGRAU);
      F.rod(x - h, -2, z + q * h, x + h, -D + 0.1, z + q * h, 0.06, HELLGRAU);
      F.rod(x - h, E - 0.2, z + q * h, x + h, -2, z + q * h, 0.06, HELLGRAU);
      F.rod(x + q * h, -2, z - h, x + q * h, -D + 0.1, z + h, 0.06, HELLGRAU);
    }
    F.box(x, E + 0.02, z, 1.7, 0.08, 1.7, DUNKEL); // Kabine
    F.box(x, E + 2.2, z, 1.7, 0.12, 1.7, '#b9bec2');
    leuchte(F, x, E + 2.16, z, 0.9, 0.04, 0.9);
    F.box(x, E + 0.1, z + 0.82, 1.6, 2.1, 0.04, '#9ba1a6', true);
    for (const o of [-0.4, 0.4]) F.box(x + o, E, z - h - 0.03, 0.76, 2.15, 0.05, '#b3b8bc', true); // Türen
    F.box(x + 0.98, E + 1.05, z - h - 0.06, 0.12, 0.24, 0.04, FUGE);
    F.col(x, z, h + 0.1, h + 0.1, -D - 1, y1);
  }

  /** Drehkreuze: quer = Durchgang in z-Richtung (im Tal), sonst in x-Richtung. */
  function kreuze(x, z, breite, quer) {
    const n = Math.max(1, Math.round(breite / 0.95));
    const p = breite / n;
    for (let k = 0; k <= n; k++) {
      const o = -breite / 2 + k * p;
      const [cx, cz] = quer ? [x + o, z] : [x, z + o];
      const [bx, bz] = quer ? [0.18, 0.8] : [0.8, 0.18];
      F.box(cx, E, cz, bx, 1.0, bz, '#aeb4ba', true);
      F.box(cx, E + 1.0, cz, bx + 0.04, 0.065, bz + 0.04, '#23272c', true);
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
      F.box(x, yo - hub, za + tief / 2, b, hub, tief, k % 2 ? '#6d747b' : '#7a8188', true);
      F.box(x, yo - 0.004, za + 0.025, b, 0.01, 0.045, '#e0b020');
      for (const o of [-0.3, -0.1, 0.1, 0.3]) F.box(x + o, yo - 0.002, za + tief / 2, 0.05, 0.008, tief, '#596067');
      F.col(x, za + tief / 2, b / 2 + 0.02, tief / 2, -D - 1, yo, FURN);
    }
    F.box(x, B, z0 + flach / 2, b, 0.015, flach, '#8b9299', true);
    F.box(x, E + 0.004, back - 0.2, b, 0.014, 1.0, '#8b9299', true);
    for (const o of [-1, 1]) {
      const xs = x + o * (b / 2 + 0.11);
      // Verkleidung der Seite bis zum Boden: helle Bleche mit Fugen, dunkle Fußleiste; Glas, Handlauf
      F.geo(quads([[[xs, B, z0], [xs, B, back], [xs, E + 0.12, back], [xs, B + 0.12, zu]]], '#b3b9bd'), true);
      F.box(xs, B, (zu + back) / 2, 0.03, 0.14, back - zu, DUNKEL);
      for (let k = 1; k < 7; k++) { const z = zu + (k * (zo - zu)) / 7; F.box(xs, B + 0.14, z, 0.012, ((E - B) * k) / 7 - 0.02, 0.018, '#858b90'); }
      F.box(xs, B, z0 + flach / 2, 0.16, 0.14, flach, '#9aa1a8', true);
      F.rod(xs, B + 0.13, zu, xs, E + 0.13, zo, 0.16, '#9aa1a8');
      F.box(xs, E, back - flach / 2, 0.16, 0.14, flach + 0.6, '#9aa1a8', true);
      const V = [[z0 + 0.05, B], [zu, B], [zo, E], [back + 0.35, E]];
      for (let k = 0; k < 3; k++) {
        const [za, ya] = V[k];
        const [zb, yb] = V[k + 1];
        F.glas(quads([[[xs, ya + 0.14, za], [xs, yb + 0.14, zb], [xs, yb + 0.95, zb], [xs, ya + 0.95, za]]], '#ffffff'));
        F.rod(xs, ya + 0.98, za, xs, yb + 0.98, zb, 0.09, '#17191c');
      }
      for (const [z, y] of [[z0 + 0.05, B], [back + 0.35, E]]) F.geo(paint(new THREE.TorusGeometry(0.4, 0.045, 6, 12, Math.PI).rotateZ(Math.PI / 2).rotateY(z < back ? -Math.PI / 2 : Math.PI / 2).translate(xs, y + 0.58, z), '#17191c'), true);
      // Hindernis folgt dem Handlauf; frei: man kann nicht darauf stehen, sondern rutscht zur Seite ab
      const n = 24;
      const [zv, zh] = [z0 - 0.3, back + 0.7];
      for (let k = 0; k < n; k++) {
        const z = zv + ((k + 0.5) * (zh - zv)) / n;
        F.col(xs, z, 0.07, (zh - zv) / n / 2, -D - 1, B + (E - B) * Math.min(1, Math.max(0, (z - zu) / (zo - zu))) + 1.0, { cam: false, frei: true });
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
