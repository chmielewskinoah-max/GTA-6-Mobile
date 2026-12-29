import * as THREE from 'three';
import { Horizont } from './horizont.js';
import { Portionen } from './portionen.js';

// Nur zeichnen, was man sieht: Vor jedem Bild wird alles weggelassen, was ganz hinter Häusern (horizont.js) oder hinter
// dem Dunst liegt. Schatten bleiben: Verdecktes liegt so lange auf einer eigenen Ebene, die nur das Schattenbild kennt.

const EBENE = 1 << 1;
const _pv = new THREE.Matrix4();
const _F = new THREE.Frustum();
const _k = new THREE.Sphere();
const _p = new THREE.Vector3();

export class Sicht {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.horizont = new Horizont();
    this.kacheln = [];       // Einträge aus outer.meshes mit Portionen
    this.an = true;          // Einstellung „Verdecktes weglassen“
    this.fern = Infinity;    // dahinter ist nur noch Dunst
    this.schatten = 72;      // so weit können Schatten ins Bild fallen
    this.weg = [];           // Netze auf der Schatten-Ebene
    this.aus = [];           // ganz ausgeblendete Gruppen
    this.sonne = null;       // Schattenlicht (setzt main.js)
    this.L = { an: false, x: 0, y: 1, z: 0, ax: 1, az: 0, bx: 0, by: 0, bz: 1, tx: 0, tz: 0, r: 0 };
  }

  /** Verdecktes liegt auf einer eigenen Ebene – fürs Schattenbild schaltet die Kamera sie ein */
  schattenbild() {
    const S = this.renderer.shadowMap;
    if (S.sicht) return;
    S.sicht = true;
    const alt = S.render;
    S.render = (lichter, szene, kamera) => {
      const m = kamera.layers.mask;
      if (Portionen.an) kamera.layers.mask |= EBENE;
      alt.call(S, lichter, szene, kamera);
      kamera.layers.mask = m;
    };
  }

  /** Lage der Schattenkarte in diesem Bild */
  licht() {
    const L = this.L;
    const s = this.sonne;
    L.an = !!s?.castShadow;
    if (!L.an) return;
    const p = s.position; const t = s.target.position;
    const l = p.distanceTo(t);
    L.x = (p.x - t.x) / l; L.y = (p.y - t.y) / l; L.z = (p.z - t.z) / l;
    const h = Math.hypot(L.x, L.z) || 1;
    L.ax = L.z / h; L.az = -L.x / h;                      // quer zum Licht (waagerecht)
    L.bx = -L.y * L.x / h; L.by = h; L.bz = -L.y * L.z / h; // und nach oben
    L.tx = t.x; L.ty = t.y; L.tz = t.z;
    L.r = s.shadow.camera.right;
  }

  /** Könnte man den Schatten dieser Kugel im Bild sehen? rand: Spielraum am Bildrand */
  wirft(x, y, z, r, rand = 0) {
    const L = this.L;
    if (!L.an) return false;
    const dx = x - L.tx; const dy = y - L.ty; const dz = z - L.tz;
    const w = L.r + r + rand;
    if (Math.abs(dx * L.ax + dz * L.az) > w || Math.abs(dx * L.bx + dy * L.by + dz * L.bz) > w) return false;
    const t = Math.min(60, (r * 2 + 2) / Math.max(0.12, L.y)) / 2; // so weit läuft der Schatten bis zum Boden
    x -= L.x * t; y -= L.y * t; z -= L.z * t; r += t;
    for (const e of _F.planes) if (e.normal.x * x + e.normal.y * y + e.normal.z * z + e.constant < -r - rand) return false;
    return rand > 0 || !this.horizont.kugel(x, y, z, r);
  }

  /** Vor dem Zeichnen */
  vor(cam) {
    this.nach();
    if (!this.an) return;
    this.schattenbild();
    Portionen.an = true;
    const H = this.horizont;
    const p = cam.position;
    H.messen(p.x, p.y, p.z, Math.min(this.fern, 500));
    H.aktiv = true;
    cam.updateMatrixWorld();
    _F.setFromProjectionMatrix(_pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    this.licht();
    for (const P of this.kacheln) if (P.mesh.visible && !P.sammeln(P.bild, _F.planes, H)) this.verstecken(P.mesh);
    for (const o of this.scene.children) if (o.visible) this.einzeln(o, p, H);
  }

  verstecken(m, schatten = true) {
    m.layers.mask = schatten ? EBENE : 0;
    this.weg.push(m);
  }

  /** Alles andere, was einzeln in der Szene steht */
  einzeln(o, p, H) {
    const u = o.userData;
    if (u.pooled || u.vehicle || u.portionen || o.isLight) return;
    if (o.isMesh) {
      if (!o.frustumCulled || o.layers.mask !== 1) return;
      const m = o.material;
      if (m.depthTest === false || (m.length && m.some((q) => q.depthTest === false))) return;
      let s;
      if (o.isInstancedMesh || o.isSkinnedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); s = o.boundingSphere; } else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); s = o.geometry.boundingSphere; }
      if (!(s.radius >= 0)) return;
      if (o.matrixAutoUpdate) o.updateWorldMatrix(false, false); // Lage von diesem Bild, nicht vom letzten
      _k.copy(s).applyMatrix4(o.matrixWorld);
      const c = _k.center;
      const d = Math.hypot(c.x - p.x, c.z - p.z) - _k.radius;
      if (d > this.fern && m.fog !== false && !m.length) { this.verstecken(o, false); return; }
      if (d <= 0) return;
      if (_F.intersectsSphere(_k)) {
        const b = fest(o);
        if (b ? !H.kasten(b.min.x, b.min.z, b.max.x, b.max.z, b.max.y) : !H.kugel(c.x, c.y, c.z, _k.radius)) return;
      } else if (!o.castShadow) return;
      this.verstecken(o, o.castShadow && (_k.radius > 30 || this.wirft(c.x, c.y, c.z, _k.radius)));
      return;
    }
    if (!o.isGroup && o.type !== 'Object3D') return;
    let g = o.sicht;
    if (!g || g.n !== o.children.length) g = o.sicht = gruppe(o);
    if (!g.r) return;
    o.getWorldPosition(_p);
    const d = Math.hypot(_p.x - p.x, _p.z - p.z) - g.r;
    if (d <= 0) return;
    if (d > this.fern) { if (g.dunst) { o.visible = false; this.aus.push(o); } return; }
    _k.center.copy(_p); _k.radius = g.r;
    if (_F.intersectsSphere(_k) && !H.kugel(_p.x, _p.y, _p.z, g.r)) return;
    if (d > this.schatten || !this.wirft(_p.x, _p.y, _p.z, g.r)) { o.visible = false; this.aus.push(o); } else for (const m of g.netze) if (m.layers.mask === 1) this.verstecken(m);
  }

  /** Nach dem Zeichnen: alles wieder wie vorher */
  nach() {
    Portionen.an = false;
    this.horizont.aktiv = false;
    for (const m of this.weg) m.layers.mask = 1;
    for (const o of this.aus) o.visible = true;
    this.weg.length = this.aus.length = 0;
  }
}

/** Hülle eines Netzes, das ohne eigene Lage fest in der Welt steht (sonst null) */
function fest(o) {
  if (o.sichtKasten === undefined) {
    const e = o.matrixWorld.elements;
    const ruht = !o.matrixAutoUpdate && !o.isInstancedMesh && !o.isSkinnedMesh && e[0] === 1 && e[5] === 1 && e[10] === 1 && !e[12] && !e[13] && !e[14];
    if (ruht && !o.geometry.boundingBox) o.geometry.computeBoundingBox();
    o.sichtKasten = ruht ? o.geometry.boundingBox : null;
  }
  return o.sichtKasten;
}

/** Umkreis einer Gruppe um ihren Ursprung (gilt auch, wenn sie sich dreht) und ihre Netze */
function gruppe(o) {
  const g = { n: o.children.length, r: 0, dunst: true, netze: [] };
  let licht = false;
  o.traverse((c) => {
    if (c.isLight) licht = true;
    if (c.isMesh) g.netze.push(c);
    const m = c.material;
    if (m && (m.fog === false || m.depthTest === false)) g.dunst = false;
    if (m && m.depthTest === false) licht = true;
  });
  if (licht || !g.netze.length) return g;
  o.updateWorldMatrix(true, true);
  o.getWorldPosition(_p);
  let r = 0;
  for (const m of g.netze) {
    const geo = m.geometry;
    if (!geo?.attributes?.position) return g; // noch nicht gebaut
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    if (m.isInstancedMesh) { // viele gleiche Teile: ihre gemeinsame Hülle; bewegen sie sich einzeln, bleibt die Gruppe immer im Bild
      if (m.instanceMatrix.usage !== THREE.StaticDrawUsage || !m.frustumCulled) return g;
      if (!m.boundingSphere) m.computeBoundingSphere();
    } else if (!m.frustumCulled && !m.isSkinnedMesh) return g; // Hülle stimmt nicht
    _k.copy(m.isInstancedMesh ? m.boundingSphere : geo.boundingSphere).applyMatrix4(m.matrixWorld);
    r = Math.max(r, _k.center.distanceTo(_p) + _k.radius);
  }
  g.r = r * 1.1 + 0.6;
  return g;
}
