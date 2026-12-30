import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintGeo } from '../breakables.js';

// Stadtmöbel der neuen Stadt (zusätzlich zu Hydrant, Bank, Mülltonne und Schild aus breakables.js).
// Ursprung = Fußpunkt, Vorderseite = +z. Alles ist zerbrechlich (def: Tempo zum Umfahren, Masse, Maße).

const box = (w, h, d, hex, x = 0, y = 0, z = 0) => paintGeo(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex);
const cyl = (r0, r1, h, seg, hex, x = 0, y = 0, z = 0) => paintGeo(new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y + h / 2, z), hex);
const ball = (r, hex, x, y, z, d = 1) => paintGeo(new THREE.IcosahedronGeometry(r, d).translate(x, y, z), hex);
const torus = (r, t, hex, x, y, z, ry = 0) => paintGeo(new THREE.TorusGeometry(r, t, 4, 14).rotateY(ry).translate(x, y, z), hex);
/** Stange zwischen zwei Punkten */
const rod = (a, b, r, hex) => {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 5);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  return paintGeo(g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), hex);
};

/** Fahrrad längs zur z-Achse, x = Platz im Ständer */
const bike = (x, c) => [
  torus(0.33, 0.022, '#1b1c1e', x, 0.34, 0.52, Math.PI / 2), torus(0.33, 0.022, '#1b1c1e', x, 0.34, -0.52, Math.PI / 2),
  rod([x, 0.34, -0.52], [x, 0.45, -0.05], 0.018, c), rod([x, 0.45, -0.05], [x, 0.85, 0.32], 0.02, c), rod([x, 0.45, -0.05], [x, 0.86, -0.2], 0.02, c),
  rod([x, 0.8, -0.18], [x, 0.82, 0.32], 0.02, c), rod([x, 0.34, -0.52], [x, 0.8, -0.18], 0.014, c), rod([x, 0.34, 0.52], [x, 0.98, 0.3], 0.018, c),
  box(0.1, 0.05, 0.24, '#232427', x, 0.87, -0.22), box(0.46, 0.03, 0.03, '#2b2d30', x, 0.99, 0.3),
];

// ---------------------------------------------------------------- Strandmöbel

const HOLZ1 = '#b08a5a';
const TEAK = '#8f6a45';
/** Flächen aus Vierecken [a, b, c, d, Farbe] (gegen den Uhrzeigersinn von der sichtbaren Seite) */
const flaechen = (L) => {
  const P = []; const C = []; const c = new THREE.Color();
  for (const [a, b, d, e, hex, k = 1] of L) { c.set(hex).multiplyScalar(k); for (const p of [a, b, d, a, d, e]) { P.push(...p); C.push(c.r, c.g, c.b); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
};
/** Schirmtuch aus Ringen [Radius, Höhe] von außen nach innen, n Bahnen abwechselnd in c und w, dazu ein Volant */
const tuch = (n, dreh, ringe, c, w, volant, fern) => {
  const L = []; const p = (i, [r, y], x = 0, z = 0) => { const a = ((i + dreh) / n) * Math.PI * 2; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; };
  for (let i = 0; i < n; i++) {
    const f = i % 2 ? w : c;
    for (let k = 0; k + 1 < ringe.length; k++) {
      const A = p(i, ringe[k]); const B = p(i + 1, ringe[k]); const D = p(i + 1, ringe[k + 1]); const E = p(i, ringe[k + 1]);
      L.push([B, A, E, D, f]); if (!fern || !k) L.push([A, B, D, E, f, 1.5].map((v) => (Array.isArray(v) ? [v[0], v[1] - 0.012, v[2]] : v)));
    }
    if (fern) continue;
    const A = p(i, ringe[0]); const B = p(i + 1, ringe[0]); const m = [(A[0] + B[0]) / 2, A[1], (A[2] + B[2]) / 2]; const t = (q, d) => [q[0] * 1.012, q[1] - d, q[2] * 1.012];
    for (const [u, v, du, dv] of [[A, m, volant * 0.55, volant], [m, B, volant, volant * 0.55]]) { L.push([t(v, dv), t(u, du), u, v, f, 0.95], [t(u, du), t(v, dv), v, u, f, 1.1]); }
  }
  return flaechen(L);
};
function rundschirm(x, z, r, h, c, w, fern = false) {
  const n = fern ? 8 : 10;
  const T = tuch(n, 0, fern ? [[r, h - 0.42], [0, h]] : [[r, h - 0.42], [r * 0.6, h - 0.15], [0, h]], c, w, 0.17, fern).translate(x, 0, z);
  if (fern) return [T, box(0.05, h, 0.05, '#e8dfcc', x, 0, z)];
  return [T, cyl(0.022, 0.028, h, 6, '#e9e0cd', x, 0, z), ball(0.05, '#e9e0cd', x, h + 0.04, z, 0), cyl(0.045, 0.045, 0.09, 6, '#8d8a83', x, 1.12, z), cyl(0.2, 0.3, 0.1, 8, '#cdbb91', x, -0.03, z)];
}
function eckschirm(x, z, r, h, fern = false) {
  const R = r * Math.SQRT2; const c = '#f3eee2'; const w = '#ece5d5';
  const T = tuch(4, 0.5, fern ? [[R, h - 0.34], [0, h]] : [[R, h - 0.34], [R * 0.45, h - 0.1], [0, h]], c, w, 0.2, fern).translate(x, 0, z);
  if (fern) return [T, box(0.06, h, 0.06, TEAK, x, 0, z)];
  const st = [0.5, 1.5, 2.5, 3.5].map((i) => { const a = (i / 4) * Math.PI * 2; return rod([x, h - 0.12, z], [x + Math.cos(a) * R * 0.97, h - 0.37, z + Math.sin(a) * R * 0.97], 0.016, TEAK); });
  return [T, ...st, cyl(0.03, 0.034, h + 0.08, 7, TEAK, x, 0, z), box(0.62, 0.07, 0.62, '#d9d4c8', x, -0.01, z)];
}
/** Liege: Holzrahmen mit Latten, geneigte Lehne, Auflage mit Streifen und Kissen */
function liege(x, holz, stoff, streifen, fern = false) {
  const lehne = (g) => g.rotateX(0.72).translate(x, 0.35, -0.22); const L = (w, h, d, hex, a, y, z) => paintGeo(lehne(new THREE.BoxGeometry(w, h, d).translate(a, y, z)), hex);
  if (fern) return [box(0.64, 0.09, 1.2, stoff, x, 0.3, 0.38), L(0.64, 0.09, 0.8, stoff, 0, 0.04, -0.4), box(0.6, 0.3, 0.06, holz, x, 0, 0.86), box(0.6, 0.3, 0.06, holz, x, 0, -0.1)];
  return [
    ...[-0.32, 0.32].flatMap((a) => [box(0.05, 0.07, 1.3, holz, x + a, 0.27, 0.36), L(0.05, 0.06, 0.86, holz, a, 0, -0.43), box(0.055, 0.29, 0.055, holz, x + a, 0, 0.88), box(0.055, 0.29, 0.055, holz, x + a, 0, -0.12)]),
    ...[0.94, 0.72, -0.2].map((z) => box(0.62, 0.025, 0.08, holz, x, 0.3, z)), L(0.62, 0.025, 0.08, holz, 0, 0.01, -0.82), rod([x - 0.3, 0.3, -0.52], [x - 0.3, 0.62, -0.62], 0.014, holz), rod([x + 0.3, 0.3, -0.52], [x + 0.3, 0.62, -0.62], 0.014, holz),
    box(0.56, 0.08, 1.12, stoff, x, 0.335, 0.36), L(0.56, 0.08, 0.76, stoff, 0, 0.055, -0.42),
    ...[-0.14, 0.14].flatMap((a) => [box(0.07, 0.006, 1.125, streifen, x + a, 0.413, 0.36), L(0.07, 0.006, 0.765, streifen, a, 0.098, -0.42)]),
    L(0.44, 0.09, 0.2, streifen, 0, 0.13, -0.66),
  ];
}
/** Hocker zwischen den Liegen mit Glas und Buch */
const kistchen = (x, z, holz = HOLZ1) => [box(0.4, 0.03, 0.36, holz, x, 0.32, z), ...[-0.15, 0.15].map((a) => box(0.04, 0.32, 0.3, holz, x + a, 0, z)), cyl(0.034, 0.026, 0.12, 6, '#f0a23c', x + 0.08, 0.35, z + 0.05), box(0.13, 0.025, 0.19, '#3f6f8f', x - 0.08, 0.35, z - 0.02)];
/** Himmelbett am Beachclub: Podest, vier Pfosten, Stoffdach, an den Ecken geraffte Vorhänge */
function tagesbett(fern = false) {
  const G = [box(2.1, 0.3, 2.1, TEAK, 0, 0.02), box(1.94, 0.2, 1.94, '#f6f2ea', 0, 0.32)]; const h = 2.25; const e = 1.0;
  const y = (u, v) => h + 0.02 - 0.13 * (1 - u * u) * (1 - v * v); const n = fern ? 1 : 4; const D = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = (a, b) => { const u = (a / n) * 2 - 1; const v = (b / n) * 2 - 1; return [u * e, y(u, v), v * e]; }; const a = q(i, j); const b = q(i + 1, j); const c = q(i + 1, j + 1); const d = q(i, j + 1); D.push([a, d, c, b, '#f8f5ee'], [a, b, c, d, '#d9d2c2', 1.7]); }
  G.push(flaechen(D));
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    G.push(box(0.08, h, 0.08, TEAK, s * e, 0, t * e));
    if (!fern) G.push(cyl(0.07, 0.15, 0.95, 6, '#f7f3ea', s * (e - 0.1), 1.24, t * (e - 0.1)), cyl(0.17, 0.07, 0.86, 6, '#efe9dc', s * (e - 0.1), 0.38, t * (e - 0.1)), cyl(0.078, 0.078, 0.05, 6, '#b9a98c', s * (e - 0.1), 1.215, t * (e - 0.1)));
  }
  for (const s of [-1, 1]) G.push(box(0.07, 0.07, 2.0, TEAK, s * e, h - 0.08, 0), box(2.0, 0.07, 0.07, TEAK, 0, h - 0.08, s * e));
  if (!fern) {
    const K = (x, z, r, c) => paintGeo(new THREE.BoxGeometry(0.56, 0.38, 0.17, 2, 2, 1).rotateX(-0.5).rotateY(r).translate(x, 0.68, z), c);
    G.push(K(-0.55, -0.72, 0.1, '#2f8f83'), K(0.05, -0.74, -0.05, '#f1e9d6'), K(0.6, -0.7, -0.15, '#d9a441'), box(0.5, 0.05, 1.6, '#cdbb9b', 0.55, 0.515, 0.1), box(0.44, 0.06, 0.3, '#ffffff', -0.5, 0.52, 0.55));
  }
  return G;
}

export const CITY_PROPS = {
  kuebel: { // Blumenkübel
    def: { thr: 4, mass: 90, h: 0.95, hl: 0.65, hw: 0.32 },
    geo: () => mergeGeometries([
      box(1.3, 0.5, 0.62, '#8d8a83'), box(1.36, 0.07, 0.68, '#a29e96', 0, 0.46), box(1.18, 0.04, 0.5, '#4a3a2b', 0, 0.5),
      ball(0.27, '#4f7d3c', -0.36, 0.68, 0), ball(0.3, '#5d8a43', 0.05, 0.7, 0.02), ball(0.25, '#487238', 0.42, 0.67, -0.02),
      ...[[-0.5, 0.86, 0.12, '#e05a6d'], [-0.2, 0.88, 0.2, '#f2c14b'], [0.1, 0.95, 0.12, '#e05a6d'], [0.3, 0.88, 0.2, '#f4f1ea'], [0.52, 0.84, 0.1, '#f2c14b'], [-0.35, 0.9, -0.14, '#f4f1ea'], [0.2, 0.93, -0.18, '#e05a6d']].map(([x, y, z, c]) => ball(0.07, c, x, y, z, 0)),
    ]),
  },
  poller: { // Poller
    def: { thr: 5, mass: 40, h: 0.95, hl: 0.09, hw: 0.09, metal: true },
    geo: () => mergeGeometries([cyl(0.06, 0.075, 0.85, 8, '#2e3338'), cyl(0.085, 0.085, 0.05, 8, '#3d434a', 0, 0.62), ball(0.085, '#3d434a', 0, 0.9, 0)]),
  },
  saeule: { // Litfaßsäule
    def: { thr: 9, mass: 420, h: 3.2, hl: 0.62, hw: 0.62 },
    geo: () => {
      const g = [cyl(0.66, 0.7, 0.35, 14, '#6f6a62'), cyl(0.58, 0.58, 2.2, 14, '#d9d2bf', 0, 0.35), cyl(0.72, 0.62, 0.18, 14, '#3d5548', 0, 2.55), cyl(0.08, 0.7, 0.5, 14, '#4c6b5a', 0, 2.73), ball(0.12, '#c9a24a', 0, 3.25, 0)];
      const C = ['#c8503f', '#2f6f8f', '#e3b341', '#4f8a5b', '#7a4d86', '#e8e2d2', '#d9773a'];
      let k = 0;
      for (const [y, h] of [[0.45, 0.95], [1.45, 1.0]]) for (let a = 0; a < 6; a++) {
        g.push(paintGeo(new THREE.CylinderGeometry(0.595, 0.595, h, 3, 1, true, (a / 6) * Math.PI * 2 + 0.06 + y, Math.PI / 3 - 0.12).translate(0, y + h / 2, 0), C[(k++ * 3) % 7]));
      }
      return mergeGeometries(g);
    },
  },
  raeder: { // Fahrradständer mit zwei Rädern
    def: { thr: 3, mass: 45, h: 1, hl: 0.95, hw: 0.55, metal: true },
    geo: () => mergeGeometries([
      ...[-0.7, 0, 0.7].flatMap((x) => [rod([x, 0, -0.3], [x, 0.75, -0.3], 0.022, '#9aa1a8'), rod([x, 0.75, -0.3], [x, 0.75, 0.3], 0.022, '#9aa1a8'), rod([x, 0, 0.3], [x, 0.75, 0.3], 0.022, '#9aa1a8')]),
      ...bike(-0.45, '#3a7ca5'), ...bike(0.3, '#b5483a'),
    ]),
  },
  kasten: { // Stromkasten
    def: { thr: 6, mass: 130, h: 1.25, hl: 0.55, hw: 0.2 },
    geo: () => mergeGeometries([box(1.1, 1.2, 0.36, '#9aa39a'), box(1.16, 0.06, 0.42, '#848d84', 0, 1.2), box(0.02, 1.0, 0.01, '#5f675f', 0, 0.1, 0.185), box(0.05, 0.12, 0.02, '#40463f', 0.07, 0.62, 0.19), box(0.3, 0.2, 0.01, '#e8c34a', -0.3, 0.85, 0.185)]),
  },
  uhr: { // Parkscheinautomat
    def: { thr: 4, mass: 40, h: 1.6, hl: 0.15, hw: 0.12, metal: true },
    geo: () => mergeGeometries([cyl(0.05, 0.05, 0.95, 8, '#5a6067'), box(0.3, 0.62, 0.22, '#2d4d73', 0, 0.95), box(0.2, 0.14, 0.01, '#bfe0d0', 0, 1.32, 0.115), box(0.16, 0.16, 0.01, '#d7dadd', 0, 1.06, 0.115)]),
  },
  post: { // Briefkasten
    def: { thr: 4, mass: 45, h: 1.35, hl: 0.24, hw: 0.2, metal: true },
    geo: () => mergeGeometries([cyl(0.04, 0.04, 0.65, 8, '#4a4d52', -0.14), cyl(0.04, 0.04, 0.65, 8, '#4a4d52', 0.14), box(0.48, 0.62, 0.36, '#e0a92e', 0, 0.62), box(0.5, 0.06, 0.4, '#c18f22', 0, 1.24), box(0.34, 0.03, 0.01, '#2b2d30', 0, 1.1, 0.185), box(0.24, 0.16, 0.01, '#f4f1ea', 0, 0.82, 0.185)]),
  },
  tisch: { // Kaffeehaustisch mit Stühlen und Schirm
    def: { thr: 2.5, mass: 30, h: 2.4, hl: 0.75, hw: 0.45 },
    geo: () => {
      const chair = (x, ry) => {
        const g = mergeGeometries([box(0.4, 0.04, 0.4, '#b98a58', 0, 0.44), box(0.4, 0.36, 0.035, '#b98a58', 0, 0.56, -0.2), ...[[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].map(([a, b]) => cyl(0.014, 0.014, 0.44, 4, '#2b2d30', a, 0, b))]);
        return g.rotateY(ry).translate(x, 0, 0);
      };
      return mergeGeometries([
        cyl(0.3, 0.3, 0.03, 12, '#efece4', 0, 0.72), cyl(0.03, 0.03, 2.35, 6, '#6b7076'), cyl(0.24, 0.26, 0.06, 10, '#3a3d42'),
        paintGeo(new THREE.ConeGeometry(1.15, 0.42, 8, 1, true).translate(0, 2.25, 0), '#d8c49a'), paintGeo(new THREE.ConeGeometry(1.15, 0.42, 8, 1, true).scale(-1, 1, 1).translate(0, 2.245, 0), '#a8936a'),
        chair(-0.62, Math.PI / 2), chair(0.62, -Math.PI / 2),
      ]);
    },
  },
  // Strand: zwei Liegen mit rundem Schirm (vier Farben), Beachclub: Liegen mit eckigem Schirm und Tagesbetten; Blick = +z
  ...Object.fromEntries([['#c9402f', '#f4ead6'], ['#2b7bb0', '#f2eee2'], ['#e6b23a', '#f6efdc'], ['#2f8f83', '#f3ecda']].map(([c, w], n) => [`liege${n}`, {
    def: { thr: 1.5, mass: 14, h: 2.3, hl: 1.1, hw: 0.9 },
    geo: () => mergeGeometries([...rundschirm(0, -0.3, 1.42, 2.42, c, w), ...liege(-0.76, HOLZ1, w, c), ...liege(0.76, HOLZ1, w, c), ...kistchen(0, 0.42)]),
    fern: () => mergeGeometries([...rundschirm(0, -0.3, 1.42, 2.42, c, w, true), ...liege(-0.76, HOLZ1, w, c, true), ...liege(0.76, HOLZ1, w, c, true)]),
  }])),
  clubliege: {
    def: { thr: 1.5, mass: 22, h: 2.4, hl: 1.2, hw: 0.95 },
    geo: () => mergeGeometries([...eckschirm(0, -0.35, 1.45, 2.5), ...liege(-0.85, TEAK, '#f5f1e8', '#b9a98c'), ...liege(0.85, TEAK, '#f5f1e8', '#b9a98c'), ...kistchen(0, 0.3, TEAK)]),
    fern: () => mergeGeometries([...eckschirm(0, -0.35, 1.45, 2.5, true), ...liege(-0.85, TEAK, '#f5f1e8', '#b9a98c', true), ...liege(0.85, TEAK, '#f5f1e8', '#b9a98c', true)]),
  },
  tagesbett: { def: { thr: 2.5, mass: 70, h: 2.3, hl: 1.1, hw: 1.1 }, geo: () => mergeGeometries(tagesbett()), fern: () => mergeGeometries(tagesbett(true)) },
  roller: { // Leih-Roller
    def: { thr: 2, mass: 18, h: 1.15, hl: 0.12, hw: 0.5, metal: true },
    geo: () => mergeGeometries([
      box(0.15, 0.05, 0.75, '#2a2d31', 0, 0.12, -0.02), cyl(0.028, 0.03, 0.98, 6, '#2fae7c', 0, 0.12, 0.42), box(0.44, 0.03, 0.03, '#1f2226', 0, 1.08, 0.42),
      torus(0.1, 0.03, '#17181a', 0, 0.11, 0.46, Math.PI / 2), torus(0.1, 0.03, '#17181a', 0, 0.11, -0.46, Math.PI / 2), box(0.06, 0.14, 0.06, '#2fae7c', 0, 0.9, 0.4),
    ]),
  },
};

/** Alte Laterne (4,2 m): Mast mit Sockel, Laternenkopf mit Haube. Kopf (leuchtend) getrennt. */
export function lanternGeometry() {
  return {
    pole: mergeGeometries([
      new THREE.CylinderGeometry(0.14, 0.18, 0.5, 8).translate(0, 0.25, 0), new THREE.CylinderGeometry(0.05, 0.08, 3.1, 8).translate(0, 2.05, 0),
      new THREE.CylinderGeometry(0.09, 0.09, 0.06, 8).translate(0, 0.95, 0), new THREE.BoxGeometry(0.6, 0.04, 0.04).translate(0, 3.35, 0),
      new THREE.CylinderGeometry(0.13, 0.05, 0.1, 6).translate(0, 3.64, 0), new THREE.CylinderGeometry(0.06, 0.24, 0.2, 6).translate(0, 4.2, 0),
      new THREE.SphereGeometry(0.05, 6, 4).translate(0, 4.34, 0),
    ].map((g) => g.toNonIndexed())),
    head: new THREE.CylinderGeometry(0.19, 0.12, 0.42, 6).translate(0, 3.9, 0),
  };
}

/** Laterne der Seebrücke: Gusseisen mit Sockel, zwei geschwungenen Armen und drei Milchglaskugeln (Köpfe) */
export function pierLantern() {
  const c = (r0, r1, h, y, n = 8, x = 0) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y + h / 2, 0);
  const G = [c(0.2, 0.24, 0.16, 0, 8), c(0.13, 0.19, 0.34, 0.16, 8), c(0.15, 0.15, 0.06, 0.5, 8), c(0.055, 0.085, 2.6, 0.56, 8), c(0.1, 0.1, 0.05, 1.3, 8), c(0.1, 0.06, 0.12, 3.1, 8), c(0.045, 0.05, 0.62, 3.2, 6), c(0.11, 0.05, 0.1, 3.8, 8)];
  for (const s of [-1, 1]) {
    const bogen = new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * 0.05, 3.18, 0), new THREE.Vector3(s * 0.5, 2.92, 0), new THREE.Vector3(s * 0.56, 3.42, 0));
    G.push(new THREE.TubeGeometry(bogen, 6, 0.026, 5), c(0.1, 0.05, 0.09, 3.4, 8, s * 0.56));
    G.push(new THREE.TorusGeometry(0.11, 0.018, 4, 8).translate(s * 0.2, 3.3, 0));
  }
  const kugel = (x, y, r, n = 10, m = 7) => new THREE.SphereGeometry(r, n, m).translate(x, y, 0);
  return { pole: mergeGeometries(G.map((g) => (g.index ? g.toNonIndexed() : g))), head: mergeGeometries([kugel(0, 4.08, 0.2), kugel(-0.56, 3.65, 0.17), kugel(0.56, 3.65, 0.17)]), fern: mergeGeometries([kugel(0, 4.08, 0.2, 6, 4), kugel(-0.56, 3.65, 0.17, 6, 4), kugel(0.56, 3.65, 0.17, 6, 4)]) };
}
