import * as THREE from 'three';
import { teileEcken } from './sparsam.js';

// Viele gleiche Dinge, die stehen bleiben (Palmen, Bäume, Laternen, Bänke …): alle Lagen liegen in
// eigenen Puffern; an die Grafikkarte gehen vor dem Zeichnen nur die Instanzen im Bild – nahe als
// volles Modell, ferne vereinfacht – und dahinter die, von denen nur der Schatten zu sehen sein kann.
// Neu gepackt wird nur, wenn sich die Kamera spürbar bewegt hat.

const MOVE = 1.5;      // Meter, ab denen neu sortiert wird
const TURN = 0.99905;  // Kosinus des halben Drehwinkels (~5° Drehung)
const SLACK = 0.09;    // Spielraum am Bildrand (rad) – größer als die Drehung oben

/** Instanzen, von denen im Bild (nView) und im Schatten (nShadow) verschieden viele gezeichnet werden. */
export function passCount(m) {
  m.nView = 0;
  m.nShadow = 0;
  m.onBeforeRender = () => { m.count = m.nView; };
  m.onBeforeShadow = () => { m.count = m.nShadow; };
  return m;
}

const _pv = new THREE.Matrix4();
const _F = new THREE.Frustum();

export class InstPools {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.pos = new THREE.Vector3(Infinity, 0, 0);
    this.quat = new THREE.Quaternion();
    this.fov = 0;
    this.detail = 1;
    this.fern = Infinity; // dahinter wird nichts mehr gezeigt (Sichtweite)
    this.shadowRange = 72;
    this.narrow = false;
    this.sealed = false;
    this.force = true;
  }

  /**
   * parts: [{ hi, lo (sonst = hi), xs (dritte Stufe), mat, shadow, colored }], n = Anzahl, cy/r = Hüllkugel (Mitte über dem Fuß, Radius)
   * bei Maßstab 1, lod = ab hier vereinfacht (0 = keine Stufen), lod2 = ab hier dritte Stufe, far = ab hier gar nicht mehr.
   */
  add({ parts, n, cy = 0, r = 1, lod = 0, lod2 = 0, far = Infinity, receive = true }) {
    const P = new Pool(this, parts, n, cy, r, lod, lod2, far, receive);
    this.list.push(P);
    return P;
  }

  /** sealed: in einem Raum ohne Fensterblick – nur noch Schatten, die hineinfallen könnten. */
  cull(cam, narrow = null, sealed = false, sicht = null) {
    if (sealed !== this.sealed || !sicht !== !this.sicht) this.force = true;
    this.sealed = sealed;
    this.sicht = sicht; // was hinter Häusern liegt (sicht.js)
    const q = cam.quaternion;
    const c = Math.abs(this.quat.x * q.x + this.quat.y * q.y + this.quat.z * q.z + this.quat.w * q.w);
    const still = !narrow && !this.narrow && !this.force && c > TURN && this.pos.distanceToSquared(cam.position) < MOVE * MOVE && Math.abs(cam.fov - this.fov) < 1;
    if (still) {
      for (const P of this.list) if (P.dirty || (sicht && P.frei(sicht.horizont))) P.pack(this, narrow);
      return;
    }
    this.force = false;
    this.narrow = !!narrow;
    this.pos.copy(cam.position);
    this.quat.copy(q);
    this.fov = cam.fov;
    cam.updateMatrixWorld();
    if (narrow) _pv.copy(narrow);
    else _pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    _F.setFromProjectionMatrix(_pv);
    for (const P of this.list) P.pack(this, narrow);
  }
}

class Pool {
  constructor(owner, parts, n, cy, r, lod, lod2, far, receive) {
    this.n = n;
    this.src = new Float32Array(n * 16);
    this.on = new Uint8Array(n);
    this.sph = new Float32Array(n * 4);  // x, y, z, r der Hüllkugel
    this.col = null;
    this.cy = cy;
    this.r = r;
    this.lod = lod;
    this.lod2 = lod2;
    this.far = far;
    this.dirty = true;
    this.cast = parts.some((p) => p.shadow);
    // breakables.js setzt nach setMatrixAt nur instanceMatrix.needsUpdate – hier: neu packen
    const self = this;
    this.instanceMatrix = { set needsUpdate(v) { self.dirty = true; } };
    this.instanceColor = this.instanceMatrix;
    this.zu = [];            // Instanzen im Bild, aber hinter Häusern
    const mk = (geo, p, shadow) => {
      const m = new THREE.InstancedMesh(teileEcken(geo, true), p.mat, n);
      m.castShadow = shadow;
      m.receiveShadow = receive;
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.renderOrder = p.order || 0;
      m.userData.pooled = true; // rooms.js: schon passend ausgesiebt
      owner.scene.add(m);
      return m;
    };
    this.hi = parts.map((p) => passCount(mk(p.hi, p, !!p.shadow)));
    this.lo = lod ? parts.map((p) => mk(p.lo || p.hi, p, false)) : [];
    this.xs = lod2 ? parts.map((p) => mk(p.xs || p.lo || p.hi, p, false)) : [];
    for (const set of [this.hi, this.lo, this.xs]) {
      if (!set.length) continue;
      set[0].instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (const m of set) m.instanceMatrix = set[0].instanceMatrix;
      let color = null;
      parts.forEach((p, i) => {
        if (!p.colored) return;
        if (!color) {
          color = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
          color.setUsage(THREE.DynamicDrawUsage);
        }
        set[i].instanceColor = color;
      });
      set.color = color;
    }
    if (parts.some((p) => p.colored)) this.col = new Float32Array(n * 3).fill(1);
  }

  setMatrixAt(i, m) {
    const e = m.elements;
    m.toArray(this.src, i * 16);
    const s = Math.hypot(e[4], e[5], e[6]);
    this.on[i] = s > 1e-4 ? 1 : 0;
    this.sph[i * 4] = e[12] + (e[4] * this.cy);
    this.sph[i * 4 + 1] = e[13] + (e[5] * this.cy);
    this.sph[i * 4 + 2] = e[14] + (e[6] * this.cy);
    this.sph[i * 4 + 3] = this.r * Math.max(s, Math.hypot(e[0], e[1], e[2]), Math.hypot(e[8], e[9], e[10]));
    this.dirty = true;
  }

  getMatrixAt(i, m) {
    m.fromArray(this.src, i * 16);
  }

  setColorAt(i, c) {
    c.toArray(this.col, i * 3);
    this.dirty = true;
  }

  /** Ist eine der verdeckten Instanzen hinter ihrem Haus hervorgekommen? */
  frei(H) {
    const s = this.sph;
    for (const i of this.zu) if (!H.kugel(s[i * 4], s[i * 4 + 1], s[i * 4 + 2], s[i * 4 + 3])) return true;
    return false;
  }

  /** Sichtbare Instanzen nach vorne packen. */
  pack(O, narrow) {
    this.dirty = false;
    const H = O.sicht?.horizont;
    this.zu.length = 0;
    const { src, on, sph, n, hi, lo, xs } = this;
    const pl = _F.planes;
    const cx = O.pos.x;
    const cy = O.pos.y;
    const cz = O.pos.z;
    const lod = this.lod ? this.lod * Math.min(1.6, Math.max(0.6, O.detail)) : Infinity;
    const lod2 = this.lod2 ? this.lod2 * Math.min(1.6, Math.max(0.6, O.detail)) : Infinity;
    const far = Math.min(this.far, O.fern);
    const sr = this.cast ? O.shadowRange : 0;
    const A = hi[0].instanceMatrix;
    const B = lo.length ? lo[0].instanceMatrix : null;
    const C = xs.length ? xs[0].instanceMatrix : null;
    const cc = xs.color;
    let kx = 0;
    const ca = hi.color;
    const cb = lo.color;
    let kh = 0;
    let kl = 0;
    let later = 0;
    for (let i = 0; i < n; i++) {
      if (!on[i]) continue;
      const o = i * 4;
      const x = sph[o];
      const y = sph[o + 1];
      const z = sph[o + 2];
      const d = Math.hypot(x - cx, y - cy, z - cz);
      if (d > far) continue;
      const r = sph[o + 3] + (narrow ? 0 : MOVE + d * SLACK);
      let vis = !O.sealed;
      for (let p = 0; vis && p < 6; p++) {
        const q = pl[p];
        if (q.normal.x * x + q.normal.y * y + q.normal.z * z + q.constant < -r) vis = false;
      }
      if (vis && H && H.kugel(x, y, z, sph[o + 3])) { vis = false; this.zu.push(i); }
      if (vis) {
        if (d < lod) copy(src, i, A.array, kh, this.col, ca, kh++);
        else if (d < lod2) copy(src, i, B.array, kl, this.col, cb, kl++);
        else copy(src, i, C.array, kx, this.col, cc, kx++);
      } else if (d < sr && (!H || O.sealed || O.sicht.wirft(x, y, z, sph[o + 3], MOVE * 2 + d * SLACK))) _late[later++] = i;
    }
    const seen = kh;
    for (let q = 0; q < later; q++) copy(src, _late[q], A.array, kh, this.col, ca, kh++);
    for (const m of hi) {
      m.nView = seen;
      m.nShadow = kh;
      m.count = kh;
      m.visible = m.castShadow ? kh > 0 : seen > 0;
    }
    for (const m of lo) {
      m.count = kl;
      m.visible = kl > 0;
    }
    for (const m of xs) {
      m.count = kx;
      m.visible = kx > 0;
    }
    if (C) upload(C, cc, kx);
    upload(A, ca, kh);
    if (B) upload(B, cb, kl);
  }
}

const _late = [];
function copy(src, i, dst, k, col, cattr) {
  const a = i * 16;
  const b = k * 16;
  for (let j = 0; j < 16; j++) dst[b + j] = src[a + j];
  if (cattr) {
    const c = cattr.array;
    c[k * 3] = col[i * 3];
    c[k * 3 + 1] = col[i * 3 + 1];
    c[k * 3 + 2] = col[i * 3 + 2];
  }
}
function upload(attr, color, k) {
  if (!k) return;
  attr.clearUpdateRanges();
  attr.addUpdateRange(0, k * 16);
  attr.needsUpdate = true;
  if (color) {
    color.clearUpdateRanges();
    color.addUpdateRange(0, k * 3);
    color.needsUpdate = true;
  }
}
