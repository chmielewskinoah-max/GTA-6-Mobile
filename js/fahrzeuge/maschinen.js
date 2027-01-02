import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { at, beam, box, clean, cyl, rbox, smooth } from '../carkit.js';
import { reifenRing, reifenStoff } from '../reifen.js';
import { teileEcken } from '../sparsam.js';

// Baukasten für Lastwagen, Gabelstapler und andere Maschinen. Ein ganzes Fahrzeug ist ein einziges Netz mit einem
// gemeinsamen Material: Farbe, Rauheit, Metall und Leuchten stehen an den Ecken (Lack, Chrom, Gummi, Lampen …),
// dazu ein zweites Netz für die Scheiben. Maße in Metern, y oben, z nach vorn, x nach links (vom Fahrer aus gesehen).

/** Stoffe: [Rauheit, Metall, Leuchten bei Nacht] */
export const STOFF = {
  lack: [0.27, 0.12, 0], matt: [0.72, 0, 0], plastik: [0.5, 0, 0], gummi: [0.88, 0, 0], chrom: [0.12, 0.88, 0],
  alu: [0.3, 0.85, 0], stahl: [0.46, 0.62, 0], stoff: [0.95, 0, 0], leder: [0.42, 0, 0], licht: [0.2, 0, 1], sanft: [0.3, 0, 0.45], innen: [0.7, 0, 0.14],
};
export const F = { schwarz: '#141617', dunkel: '#23272a', grau: '#5b6165', hell: '#c9ced1', chrom: '#dfe3e6', alu: '#c6cbce', gummi: '#17181a', gelb: '#e0a81c', amber: '#ff9a1a', rot: '#d0101c', weiss: '#f3f1ea', birne: '#fff1cf' };

/** 0 = Tag, 1 = Nacht: so hell leuchten die Lampen */
export const LAMPEN = { value: 0 };

let mat = null;
let glas = null;
export function maschinenMaterial() {
  if (mat) return mat;
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uLampen = LAMPEN;
    sh.vertexShader = 'attribute vec4 aStoff;\nvarying vec3 vStoff;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvStoff = aStoff.xyz;');
    sh.fragmentShader = 'uniform float uLampen;\nvarying vec3 vStoff;\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vStoff.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vStoff.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vStoff.z * (0.12 + 2.6 * uLampen);');
  };
  return reifenStoff(mat, 'maschine'); // Profil und Seitenwand der Reifen
}
export function scheibenMaterial() {
  return (glas ||= new THREE.MeshStandardMaterial({ color: 0x1b262b, roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.42, depthWrite: false }));
}

const _c = new THREE.Color();

/** Ring aus Punkten eines abgerundeten Rechtecks (x, y), gegen den Uhrzeigersinn von vorn; b/t = Breite unten/oben, r0/r1 = Rundung */
export function rund(b, t, y0, y1, r0 = 0.05, r1 = r0, n = 3, cx = 0) {
  const P = [];
  const ecke = (x, y, r, a0) => { for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * Math.PI / 2; P.push([cx + x + Math.cos(a) * r, y + Math.sin(a) * r]); } };
  ecke(b / 2 - r0, y0 + r0, r0, -Math.PI / 2);
  ecke(t / 2 - r1, y1 - r1, r1, 0);
  ecke(-t / 2 + r1, y1 - r1, r1, Math.PI / 2);
  ecke(-b / 2 + r0, y0 + r0, r0, Math.PI);
  return P;
}

/** Körper aus Querschnitten: [{ z, P: [[x, y], …] }] (gleich viele Punkte je Schnitt) */
export function schale(S, { knick = 0.6, vorn = true, hinten = true } = {}) {
  const p = [];
  const V = (s, i) => { const q = s.P[i % s.P.length]; return [q[0], q[1], q[2] ?? s.z]; };
  const n = S[0].P.length;
  for (let k = 0; k < S.length - 1; k++) for (let i = 0; i < n; i++) {
    const a = V(S[k], i); const b = V(S[k], i + 1); const c = V(S[k + 1], i + 1); const d = V(S[k + 1], i);
    p.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const deckel = (s, um) => {
    let mx = 0; let my = 0; let mz = 0;
    for (let i = 0; i < n; i++) { const v = V(s, i); mx += v[0] / n; my += v[1] / n; mz += v[2] / n; }
    for (let i = 0; i < n; i++) { const a = V(s, i); const b = V(s, i + 1); if (um) p.push(mx, my, mz, ...b, ...a); else p.push(mx, my, mz, ...a, ...b); }
  };
  if (hinten) deckel(S[0], true);
  if (vorn) deckel(S[S.length - 1], false);
  // Umlaufsinn prüfen (Rauminhalt muss positiv sein)
  let vol = 0;
  for (let i = 0; i < p.length; i += 9) vol += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) + p[i + 1] * (p[i + 5] * p[i + 6] - p[i + 3] * p[i + 8]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
  if (vol < 0) for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; }
  return smooth(p, knick);
}

/** Band mit Dicke entlang eines Linienzugs (y, z) quer über x0…x1: Kotflügel, Bleche */
export function blech(L, x0, x1, d = 0.02, knick = 0.7) {
  const p = [];
  const N = L.map((q, i) => { const a = L[Math.max(0, i - 1)]; const b = L[Math.min(L.length - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
  const O = L.map((q, i) => [q[0] + N[i][0] * d, q[1] + N[i][1] * d]);
  const quad = (a, b, c, e) => p.push(...a, ...b, ...c, ...a, ...c, ...e);
  const V = (x, q) => [x, q[0], q[1]];
  for (let i = 0; i < L.length - 1; i++) {
    quad(V(x0, O[i]), V(x1, O[i]), V(x1, O[i + 1]), V(x0, O[i + 1]));
    quad(V(x1, L[i]), V(x0, L[i]), V(x0, L[i + 1]), V(x1, L[i + 1]));
    quad(V(x0, L[i]), V(x0, O[i]), V(x0, O[i + 1]), V(x0, L[i + 1]));
    quad(V(x1, O[i]), V(x1, L[i]), V(x1, L[i + 1]), V(x1, O[i + 1]));
  }
  const e = L.length - 1;
  quad(V(x0, L[0]), V(x1, L[0]), V(x1, O[0]), V(x0, O[0]));
  quad(V(x1, L[e]), V(x0, L[e]), V(x0, O[e]), V(x1, O[e]));
  // zeigt die Oberseite wirklich nach außen? sonst alles umdrehen
  const u = [p[3] - p[0], p[4] - p[1], p[5] - p[2]]; const v = [p[6] - p[0], p[7] - p[1], p[8] - p[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (n[1] * N[0][0] + n[2] * N[0][1] < 0) for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; }
  return smooth(p, knick);
}

/** Kreisbogen als Linienzug (y, z) um (y, z) mit Radius r von a0 bis a1 (0 = vorn, π/2 = oben) */
export const bogen = (y, z, r, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [y + Math.sin(a) * r, z + Math.cos(a) * r]; });

export class Bau {
  /** fein = false: vereinfachte Fassung für die Ferne */
  constructor(fein = true) {
    this.fein = fein;
    this.teile = [];
    this.scheiben = [];
  }

  /** beliebige Geometrie mit Farbe und Stoff aufnehmen */
  add(g, farbe, stoff = 'matt', x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g = at(g, x, y, z, rx, ry, rz);
    _c.set(farbe);
    const n = g.attributes.position.count;
    const c = new Float32Array(n * 3);
    const s = new Uint8Array(n * 4);
    const [r, m, l] = STOFF[stoff];
    for (let i = 0; i < n; i++) { c[i * 3] = _c.r; c[i * 3 + 1] = _c.g; c[i * 3 + 2] = _c.b; s[i * 4] = r * 255; s[i * 4 + 1] = m * 255; s[i * 4 + 2] = l * 255; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.setAttribute('aStoff', new THREE.BufferAttribute(s, 4, true));
    this.teile.push(g);
    return this;
  }

  /** Quader, Maße (Breite x, Höhe y, Tiefe z), Mitte */
  kiste(w, h, d, x, y, z, farbe, stoff, rx = 0, ry = 0, rz = 0) { return this.add(box(w, h, d), farbe, stoff, x, y, z, rx, ry, rz); }

  /** abgerundeter Quader */
  weich(w, h, d, r, x, y, z, farbe, stoff, rx = 0, ry = 0, rz = 0) { return this.add(this.fein ? rbox(w, h, d, r, r < 0.05 ? 1 : 2) : box(w, h, d), farbe, stoff, x, y, z, rx, ry, rz); }

  /** Zylinder längs einer Achse ('x', 'y', 'z') */
  rolle(r, l, achse, x, y, z, farbe, stoff, n = 16, r2 = r) {
    const g = cyl(r2, r, l, this.fein ? n : Math.max(6, n >> 1));
    return this.add(g, farbe, stoff, x, y, z, achse === 'z' ? Math.PI / 2 : 0, 0, achse === 'x' ? -Math.PI / 2 : 0);
  }

  /** Stab von a nach b, rund (n > 0) oder eckig */
  stab(a, b, r, farbe, stoff, n = 0) {
    if (!n) return this.add(beam(a, b, r * 2), farbe, stoff);
    const A = new THREE.Vector3(...a); const d = new THREE.Vector3(...b).sub(A); const l = d.length();
    const g = clean(cyl(r, r, l, this.fein ? n : 4)).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(l)));
    return this.add(g, farbe, stoff, A.x + d.x * l / 2, A.y + d.y * l / 2, A.z + d.z * l / 2);
  }

  /** gebogenes Rohr oder Schlauch durch Punkte */
  rohr(P, r, farbe, stoff, n = 7, stufen = 0) {
    const k = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
    return this.add(new THREE.TubeGeometry(k, stufen || (this.fein ? P.length * 4 : P.length * 2), r, this.fein ? n : 4), farbe, stoff);
  }

  /** gewendelter Schlauch von a nach b, der durchhängt */
  wendel(a, b, r, windungen, dick, farbe, hang = 0.12) {
    const P = []; const n = windungen * (this.fein ? 8 : 3);
    for (let i = 0; i <= n; i++) { const t = i / n; const w = t * windungen * Math.PI * 2; P.push([a[0] + (b[0] - a[0]) * t + Math.cos(w) * r, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * hang + Math.sin(w) * r, a[2] + (b[2] - a[2]) * t]); }
    return this.rohr(P, dick, farbe, 'gummi', 5, n);
  }

  /** Drehkörper: Profil [[Radius, Höhe], …] um die Achse */
  dreh(P, achse, x, y, z, farbe, stoff, n = 24) {
    if (P[P.length - 1][1] < P[0][1]) P = [...P].reverse(); // von unten nach oben, sonst zeigt die Fläche nach innen
    const g = new THREE.LatheGeometry(P.map((p) => new THREE.Vector2(...p)), this.fein ? n : Math.max(8, n >> 1));
    return this.add(g, farbe, stoff, x, y, z, achse === 'z' ? Math.PI / 2 : 0, 0, achse === 'x' ? -Math.PI / 2 : 0);
  }

  /** Lampe: Gehäuse und Glas, zeigt nach dir ('z+', 'z-', 'x+', 'x-') */
  lampe(w, h, x, y, z, dir, farbe, d = 0.03, stoff = 'licht') {
    const l = dir[0] === 'x'; const s = dir[1] === '+' ? 1 : -1;
    if (this.fein) this.kiste(l ? d : w + 0.025, h + 0.025, l ? w + 0.025 : d, x, y, z, F.schwarz, 'plastik');
    return this.weich(l ? d : w, h, l ? w : d, 0.012, x + (l ? s * 0.008 : 0), y, z + (l ? 0 : s * 0.008), farbe, stoff);
  }

  /** Scheibe: Viereck a, b, c, d (von außen gegen den Uhrzeigersinn), von beiden Seiten sichtbar */
  scheibe(a, b, c, d) {
    const p = [...a, ...b, ...c, ...a, ...c, ...d, ...b, ...a, ...c, ...c, ...a, ...d];
    this.scheiben.push(smooth(p, 0.1));
    return this;
  }

  /**
   * Rad auf der x-Achse. s = Außenseite (+1/−1). art: 'vorn' (Nabe steht vor), 'zwilling' (zwei Reifen, tiefe Schüssel), 'stapler'; reifen: Art aus reifen.js
   */
  rad(x, y, z, r, w, s, art = 'vorn', felge = F.alu, stoff = 'alu', reifen = art === 'stapler' ? 'bau' : 'lkw') {
    const fein = this.fein; const n = fein ? 26 : 28; // (einfache Fassung: dreh halbiert)
    const ring = (cx, profil = fein) => {
      if (profil) { // Profil und Seitenwand aus reifen.js
        const g = reifenRing(reifen, { r, w, felge: 0.6, seg: 32 }); const u = g.attributes.aReifen;
        this.add(g, F.gummi, 'gummi', cx, y, z); this.teile[this.teile.length - 1].setAttribute('aReifen', u);
        return;
      }
      const h = w / 2; const innen = r * 0.6;
      this.dreh([[innen, -h * 0.86], [r * 0.78, -h * 0.98], [r * 0.93, -h * 0.95], [r * 0.985, -h * 0.82], [r, -h * 0.6], [r, h * 0.6], [r * 0.985, h * 0.82], [r * 0.93, h * 0.95], [r * 0.78, h * 0.98], [innen, h * 0.86]], 'x', cx, y, z, F.gummi, 'gummi', n);
    };
    const paar = art === 'zwilling';
    if (paar) { ring(x - s * w * 0.54, false); ring(x + s * w * 0.54); } else ring(x);
    // Felge: Schüssel, Rand, Nabe, Muttern (Achse zeigt nach außen)
    const X = (d) => x + s * ((paar ? w * 0.54 : 0) + d); const k = r * 0.61; const h = w / 2;
    const P = art === 'vorn' ? [[k, h * 0.88], [k * 0.94, h * 0.86], [k * 0.9, h * 0.5], [k * 0.7, h * 0.44], [k * 0.52, h * 0.62], [k * 0.42, h * 0.64], [0.001, h * 0.64]] : art === 'stapler' ? [[k, h * 0.9], [k * 0.92, h * 0.88], [k * 0.86, h * 0.4], [k * 0.4, h * 0.36], [0.001, h * 0.36]] : [[k, h * 0.88], [k * 0.94, h * 0.86], [k * 0.88, -h * 0.55], [k * 0.7, -h * 0.72], [0.001, -h * 0.72]];
    const g = new THREE.LatheGeometry(P.map(([a, b]) => new THREE.Vector2(a, b)), fein ? 26 : 12);
    this.add(g, felge, stoff, X(0), y, z, 0, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    this.rolle(k * 0.98, 0.02, 'x', X(-h * 0.9), y, z, F.schwarz, 'matt', 16);
    const nabe = art === 'vorn' ? [h * 0.64, k * 0.27, 0.1] : art === 'stapler' ? [h * 0.36, k * 0.3, 0.05] : [-h * 0.72, k * 0.34, h * 1.25];
    this.dreh([[nabe[1], 0], [nabe[1], nabe[2] * 0.8], [nabe[1] * 0.75, nabe[2]], [0.001, nabe[2]]].map(([a, b]) => [a, s > 0 ? b : -b]), 'x', X(nabe[0]), y, z, art === 'stapler' ? F.dunkel : F.chrom, art === 'stapler' ? 'stahl' : 'chrom', 14);
    if (!fein) return this;
    const m = art === 'stapler' ? 6 : 10; const mr = art === 'stapler' ? k * 0.55 : k * 0.62;
    for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2; this.rolle(r * 0.028, 0.045, 'x', X(nabe[0] + (art === 'vorn' ? -h * 0.12 : 0.02)), y + Math.sin(a) * mr, z + Math.cos(a) * mr, F.chrom, 'chrom', 6); }
    if (art !== 'stapler') for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; this.rolle(k * 0.11, 0.006, 'x', X(art === 'vorn' ? h * 0.46 : -h * 0.7), y + Math.sin(a) * k * 0.8, z + Math.cos(a) * k * 0.8, F.schwarz, 'matt', 10); } // Lüftungslöcher
    return this;
  }

  /** Lenkrad: Mitte, Radius, Neigung (0 = flach, π/2 = steht) */
  lenkrad(x, y, z, r, neig, farbe = F.schwarz) {
    this.add(new THREE.TorusGeometry(r, r * 0.075, this.fein ? 8 : 4, this.fein ? 26 : 10), farbe, 'leder', x, y, z, neig - Math.PI / 2);
    this.add(cyl(r * 0.24, r * 0.2, 0.03, 12), farbe, 'plastik', x, y, z, neig);
    const u = [0, Math.sin(neig), -Math.cos(neig)]; // im Rad nach oben
    for (const [a, b] of [[0.86, 0.1], [-0.86, 0.1], [0, -0.86]]) this.stab([x, y, z], [x + a * r, y + u[1] * b * r, z + u[2] * b * r], r * 0.055, farbe, 'plastik');
    return this;
  }

  /** Sitz mit Lehne: Mitte der Sitzfläche oben */
  sitz(x, y, z, farbe, { kopf = true, gurt = '#c0392b', b = 0.5 } = {}) {
    this.weich(b, 0.13, 0.5, 0.05, x, y - 0.065, z, farbe, 'leder', -0.05);
    this.weich(b * 0.96, 0.6, 0.12, 0.05, x, y + 0.27, z - 0.29, farbe, 'leder', -0.16);
    if (kopf) this.weich(b * 0.52, 0.18, 0.09, 0.04, x, y + 0.66, z - 0.36, farbe, 'leder', -0.16);
    if (this.fein) {
      for (const s of [-1, 1]) this.weich(0.09, 0.09, 0.46, 0.04, x + s * b * 0.44, y + 0.005, z + 0.01, farbe, 'leder', -0.05).weich(0.08, 0.5, 0.08, 0.035, x + s * b * 0.42, y + 0.27, z - 0.245, farbe, 'leder', -0.16);
      this.kiste(0.045, 0.62, 0.012, x + b * 0.2, y + 0.3, z - 0.215, gurt, 'stoff', -0.16, 0, 0.2);
    }
    return this;
  }

  /** beide Seiten: fn(+1), fn(−1) */
  beide(fn) { fn(1); fn(-1); return this; }

  fertig() {
    if (this.teile.some((g) => g.attributes.aReifen)) for (const g of this.teile) if (!g.attributes.aReifen) g.setAttribute('aReifen', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
    const koerper = teileEcken(mergeGeometries(this.teile), true);
    const scheiben = this.scheiben.length ? teileEcken(mergeGeometries(this.scheiben), true) : null;
    this.teile.forEach((g) => g.dispose());
    return { koerper, scheiben };
  }
}
