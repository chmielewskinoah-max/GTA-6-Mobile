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
  // Strandliegen mit Schirm (drei Farben), Blick = +z
  ...Object.fromEntries(['#d1493a', '#2f7fb5', '#e9b53c'].map((c, n) => [`liege${n}`, {
    def: { thr: 1.5, mass: 14, h: 2.3, hl: 1.1, hw: 0.9 },
    geo: () => {
      const bed = (x) => [
        box(0.62, 0.06, 1.25, '#f3efe4', x, 0.32, 0.35), paintGeo(new THREE.BoxGeometry(0.62, 0.06, 0.75).rotateX(0.75).translate(x, 0.6, -0.52), '#f3efe4'), paintGeo(new THREE.BoxGeometry(0.5, 0.05, 1.2).translate(x, 0.385, 0.35), c),
        ...[[-0.26, -0.2], [0.26, -0.2], [-0.26, 0.9], [0.26, 0.9]].map(([a, b]) => box(0.05, 0.34, 0.05, '#c9b48a', x + a, 0, b)),
      ];
      const cone = (s, col, y) => paintGeo(new THREE.ConeGeometry(1.35, 0.5, 8, 1, true).scale(s, 1, 1).translate(0, y, -0.3), col);
      return mergeGeometries([cyl(0.03, 0.03, 2.3, 6, '#efe9da', 0, 0, -0.3), cone(1, c, 2.2), cone(-1, '#a99f8a', 2.19), ball(0.06, '#efe9da', 0, 2.47, -0.3, 0), ...bed(-0.72), ...bed(0.72)]);
    },
  }])),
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
