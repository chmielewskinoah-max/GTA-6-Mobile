import * as THREE from 'three';
import { mulberry32 } from './textures.js';

/** Ein Büschel Dünengras: n schmale Halme, die nach außen überhängen (je zwei Vierecke). dick: Breite für die Ferne */
export function halmGeometrie(n, dick = 1) {
  const R = mulberry32(417); const P = []; const C = []; const N = [];
  const unten = [0.2, 0.19, 0.085]; const oben = [0.55, 0.52, 0.26];
  const ecke = (p, t) => { P.push(...p); N.push(0, 1, 0); const k = 0.9 + 0.2 * t; C.push(...unten.map((u, i) => (u + (oben[i] - u) * t) * k)); };
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 * 3.2 + R() * 0.6; const ca = Math.cos(a); const sa = Math.sin(a);
    const r = 0.03 + R() * 0.24; const l = 0.5 + R() * 0.55; const f = l * (0.22 + R() * 0.42); const w = 0.016 * dick;
    const q = (d, y, s, g) => [ca * d - sa * w * s * g, y, sa * d + ca * w * s * g];
    const m = [r + f * 0.36, l * 0.66]; const e = [r + f, l * 0.93];
    for (const [d, y, s, g, t] of [[r, -0.06, 1, 1, 0], [r, -0.06, -1, 1, 0], [...m, -1, 0.85, 0.7], [r, -0.06, 1, 1, 0], [...m, -1, 0.85, 0.7], [...m, 1, 0.85, 0.7], [...m, 1, 0.85, 0.7], [...m, -1, 0.85, 0.7], [...e, 0, 0, 1]]) ecke(q(d, y, s, g), t);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
