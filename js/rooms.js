import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Innenräume in Stufen:
//  1. Von weitem steht nur die Hülle des Gebäudes (Wände, Decke, Dach – sie liegt in den Umland-Kacheln).
//  2. Nähert man sich, wird die Einrichtung im Hintergrund zusammengesetzt (je Bild nur ein Stück) und
//     gezeigt; aus einer Richtung ohne Fenster und Türen bleibt sie ausgeblendet. Weit weg wird der
//     Grafikspeicher wieder frei.
//  3. Steht die Kamera im Raum, wird draußen nur gezeichnet, was man durch Fenster und Türen sieht
//     (sichtbares Fensterrechteck als enger Sichtkegel) – ohne Fenster im Bild gar nichts.

const PREP = 70;       // so viele Meter vor dem Einblenden wird schon vorbereitet
const FREE = 420;      // ab hier wird der Grafikspeicher freigegeben
const NEAR = 0.05;

const _v = new THREE.Vector3();
const _pv = new THREE.Matrix4();
const _crop = new THREE.Matrix4();
const _sph = new THREE.Sphere();
const _poly = [];
const _clip = [];
for (let i = 0; i < 12; i++) { _poly.push(new THREE.Vector3()); _clip.push(new THREE.Vector3()); }

/** Punkt in einem gedrehten Kasten { cx, cz, ux, uz, hl, hw, minY, maxY } (m = Rand)? */
const inBox = (b, x, y, z, m = 0) => {
  if (y < b.minY - m || y > b.maxY + m) return false;
  const dx = x - b.cx;
  const dz = z - b.cz;
  return Math.abs(dx * b.ux + dz * b.uz) <= b.hl + m && Math.abs(-dx * b.uz + dz * b.ux) <= b.hw + m;
};

export class Rooms {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.list = [];
    this.queue = [];       // vorzubereitende Stücke
    this.reveal = [];      // fertige Meshes, eines je Bild einblenden
    this.shaded = [];      // im aktuellen Bild nur als Schattenwerfer
    this.hidden = [];      // im aktuellen Bild ausgeblendet (nach dem Zeichnen zurück)
    this.timer = 0;
    this.detail = 1;
    this.enabled = true;   // Außenwelt drinnen weglassen (zum Vergleichen abschaltbar)
    this.inside = null;    // Gebäude, in dem die Kamera steht
    this.sealed = false;   // drinnen und gerade kein Fenster im Bild
    this.rect = null;      // sichtbares Fensterrechteck (NDC) oder null
    this.sun = null;       // Sonne (Richtung für Schatten, die von draußen hereinfallen)
    this.frustum = new THREE.Frustum();
    this.keep = new WeakMap();
    this.litOf = new WeakMap();
    this.stats = { hidden: 0 };
    // Alle Materialien schon beim Laden übersetzen: je ein unsichtbares Dreieck
    this.warmed = new Set();
  }

  /** Material beim Laden mit übersetzen (auch wenn der Raum erst später gebaut wird). */
  warm(mat, geo = null) {
    if (this.warmed.has(mat)) return;
    this.warmed.add(mat);
    const g = new THREE.BufferGeometry();
    for (const [n, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
      const src = geo?.attributes[n];
      if (geo && !src) continue;
      const k = src ? src.itemSize : s;
      g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(9 / 3 * k), k));
    }
    const m = new THREE.Mesh(g, mat);
    m.visible = false;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.userData.roomKeep = true;
    this.scene.add(m);
  }

  /**
   * Gebäude anmelden. b: { name, inner: [{ mat, geo, shadow }], shell: [...], boxes (Innenraum-Kästen),
   * seals (Kästen, in denen die Kamera sicher drinnen ist), openings ([[Vector3 × 4], Normale nach außen]),
   * show (Meter), y0 }. detached: Raum für sich hoch über der Karte (Wohnung, Werkstatt-Hallen).
   */
  add(b) {
    const box = new THREE.Box3();
    for (const z of b.boxes) {
      const ex = Math.abs(z.ux) * z.hl + Math.abs(z.uz) * z.hw;
      const ez = Math.abs(z.uz) * z.hl + Math.abs(z.ux) * z.hw;
      box.expandByPoint(_v.set(z.cx - ex, z.minY, z.cz - ez));
      box.expandByPoint(_v.set(z.cx + ex, z.maxY, z.cz + ez));
    }
    const B = {
      ...b, box, state: 'cold', innerMeshes: [], shellMeshes: [], pending: 0, want: false, shown: false,
      center: box.getCenter(new THREE.Vector3()), radius: box.getSize(new THREE.Vector3()).length() / 2,
    };
    for (const it of [...B.inner, ...B.shell]) this.warm(it.mat, it.geo);
    this.list.push(B);
    return B;
  }

  /** Nach Material bündeln, Arbeit in Stücke teilen. */
  prepare(B) {
    if (B.state !== 'cold') return;
    B.state = 'prep';
    const jobs = (list, target) => {
      const by = new Map();
      for (const it of list) {
        const k = it.shadow ? it.mat : `${it.mat.uuid}|flat`;
        if (!by.has(k)) by.set(k, { mat: it.mat, shadow: it.shadow, geos: [] });
        by.get(k).geos.push(it.geo);
      }
      for (const j of by.values()) {
        B.pending++;
        this.queue.push(() => {
          const geo = mergeGeometries(j.geos);
          if (!geo) console.warn('Innenraum: Geometrien passen nicht zusammen', B.name);
          else {
            const m = new THREE.Mesh(geo, j.mat);
            m.castShadow = j.shadow;
            m.receiveShadow = true;
            m.matrixAutoUpdate = false;
            m.visible = false;
            m.userData.roomKeep = true; // blendet preRender nicht aus
            geo.computeBoundingSphere();
            this.scene.add(m);
            target.push(m);
            const t = j.mat.map;
            if (t && this.renderer.initTexture) this.renderer.initTexture(t);
          }
          if (--B.pending === 0) B.state = 'ready';
        });
      }
    };
    jobs(B.inner, B.innerMeshes);
    if (B.seals.length) jobs(B.shell, B.shellMeshes);
    // die Einzelteile werden nur einmal gebraucht
    if (!B.pending) B.state = 'ready';
    this.queue.push(() => { B.inner = []; B.shell = []; });
  }

  /** Grafikspeicher freigeben (die Daten bleiben im Hauptspeicher, beim nächsten Mal nur hochladen). */
  release(B) {
    if (B.state !== 'ready' || B.released) return;
    B.released = true;
    for (const m of [...B.innerMeshes, ...B.shellMeshes]) {
      m.visible = false;
      m.geometry.dispose();
    }
  }

  /** Warteschlange abarbeiten: höchstens ms Millisekunden, mindestens ein Stück. */
  work(ms = 1.5) {
    if (this.reveal.length) {
      const m = this.reveal.shift();
      if (m.B.want) m.mesh.visible = true;
      if (ms !== Infinity) return;
      for (const r of this.reveal) r.mesh.visible = r.B.want;
      this.reveal.length = 0;
    }
    if (!this.queue.length) return;
    const t0 = performance.now();
    do this.queue.shift()(); while (this.queue.length && performance.now() - t0 < ms);
  }

  /** Aus dieser Position ist durch irgendeine Öffnung etwas vom Raum zu sehen? */
  facing(B, p) {
    if (B.seeThrough) return true; // rundum verglast
    for (const z of B.boxes) if (inBox(z, p.x, p.y, p.z, 2)) return true;
    for (const o of B.openings) if ((p.x - o.c.x) * o.n.x + (p.z - o.c.z) * o.n.z > -1.5) return true;
    return false;
  }

  update(dt, cam, now = false) {
    this.timer -= dt;
    if (now || this.timer <= 0) {
      this.timer = 0.2;
      for (const B of this.list) {
        // (Werkstatt-Hallen sind ganz aus, solange man nicht drin ist – sie liegen genau über der echten Werkstatt)
        const d = B.off ? Infinity : B.box.distanceToPoint(cam);
        const show = B.show * Math.min(1.4, Math.max(0.75, this.detail));
        if (d < show + PREP) this.prepare(B);
        const want = d < show + (B.want ? 12 : 0) && this.facing(B, cam);
        if (want !== B.want) {
          B.want = want;
          if (!want) for (const m of B.innerMeshes) m.visible = false;
          B.shown = false;
        }
        if (want && !B.shown && B.state === 'ready') {
          B.shown = true;
          B.released = false;
          const near = d < 25 || now;
          for (const mesh of B.innerMeshes) {
            if (near) mesh.visible = true;
            else this.reveal.push({ mesh, B });
          }
        }
        if (d > FREE) this.release(B);
      }
    }
    this.work(now ? Infinity : 1.5);
    if (now && this.list.some((B) => B.want && !B.shown && B.state === 'ready')) this.update(0, cam, true);
  }

  /** Gebäude, in dessen Raum die Kamera sicher steht. */
  sealAt(p) {
    for (const B of this.list) {
      if (B.off || !B.seals.length || B.state !== 'ready' || !B.box.containsPoint(p)) continue;
      for (const s of B.seals) if (inBox(s, p.x, p.y, p.z)) return B;
    }
    return null;
  }

  /** Rechteck (NDC) um alle sichtbaren Öffnungen, null = keine im Bild. */
  openRect(B, cam) {
    let x0 = 1;
    let y0 = 1;
    let x1 = -1;
    let y1 = -1;
    for (const o of B.openings) {
      // in Kamerakoordinaten, an der Nahebene abschneiden
      for (let i = 0; i < 4; i++) _poly[i].copy(o.q[i]).applyMatrix4(cam.matrixWorldInverse);
      let n = 0;
      for (let i = 0; i < 4; i++) {
        const a = _poly[i];
        const b = _poly[(i + 1) % 4];
        const ia = a.z < -NEAR;
        const ib = b.z < -NEAR;
        if (ia) _clip[n++].copy(a);
        if (ia !== ib) _clip[n++].lerpVectors(a, b, (-NEAR - a.z) / (b.z - a.z));
      }
      if (n < 3) continue;
      let ax = Infinity;
      let ay = Infinity;
      let bx = -Infinity;
      let by = -Infinity;
      for (let i = 0; i < n; i++) {
        const p = _clip[i].applyMatrix4(cam.projectionMatrix);
        ax = Math.min(ax, p.x); bx = Math.max(bx, p.x);
        ay = Math.min(ay, p.y); by = Math.max(by, p.y);
      }
      if (ax >= 1 || bx <= -1 || ay >= 1 || by <= -1) continue;
      x0 = Math.min(x0, ax); x1 = Math.max(x1, bx);
      y0 = Math.min(y0, ay); y1 = Math.max(y1, by);
    }
    if (x1 <= x0 || y1 <= y0) return null;
    const m = 0.02;
    return { x0: Math.max(-1, x0 - m), y0: Math.max(-1, y0 - m), x1: Math.min(1, x1 + m), y1: Math.min(1, y1 + m) };
  }

  /** Enthält ein Licht (Anzahl der Lichter darf sich nicht ändern) oder zeichnet Effekte ohne feste Lage? */
  lit(o) {
    let k = this.litOf.get(o);
    if (k === undefined) {
      k = !!o.userData.effect;
      o.traverse((c) => { if (c.isLight) k = true; });
      this.litOf.set(o, k);
    }
    return k;
  }

  /** Muss immer gezeichnet werden (Lichter, Effekte, eigene Räume)? */
  always(o) {
    let k = this.keep.get(o);
    if (k !== undefined) return k;
    k = false;
    if (o.isLight || o.userData.roomKeep) k = true;
    else if (!o.userData.outdoor && (o.isMesh || o.isPoints || o.isLine) && !o.frustumCulled) k = true;
    else o.traverse((c) => { if (c.isLight) k = true; });
    this.keep.set(o, k);
    return k;
  }

  /** Umkugel eines Szenen-Kindes (Weltkoordinaten) in _sph. */
  sphere(o) {
    if (o.isInstancedMesh) {
      if (!o.boundingSphere) o.computeBoundingSphere();
      _sph.copy(o.boundingSphere).applyMatrix4(o.matrixWorld);
    } else if (o.geometry && !o.isSkinnedMesh) {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      _sph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    } else {
      _sph.center.copy(o.position);
      _sph.radius = o.userData.cullRadius || (o.isSkinnedMesh ? 2.5 : 14);
    }
    return _sph;
  }

  /**
   * Direkt vor dem Zeichnen: steht die Kamera in einem Raum, alles ausblenden, was man weder im Raum
   * noch durch eine Öffnung sieht. Gibt die Projektions-Matrix des engen Sichtkegels zurück (oder null).
   */
  preRender(cam) {
    this.postRender();
    const B = this.enabled ? this.sealAt(cam.position) : null;
    this.inside = B;
    this.rect = null;
    this.sealed = false;
    if (!B) return null;
    cam.updateMatrixWorld();
    const r = (this.rect = this.openRect(B, cam));
    if (r) {
      // Fensterrechteck auf den ganzen Bildschirm ziehen = enger Sichtkegel
      const sx = 2 / (r.x1 - r.x0);
      const sy = 2 / (r.y1 - r.y0);
      _crop.set(sx, 0, 0, -((r.x1 + r.x0) / 2) * sx, 0, sy, 0, -((r.y1 + r.y0) / 2) * sy, 0, 0, 1, 0, 0, 0, 0, 1);
      _pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).premultiply(_crop);
      this.frustum.setFromProjectionMatrix(_pv);
    } else {
      for (const m of B.shellMeshes) m.visible = true;
      B.shellOn = true;
    }
    this.sealed = !r;
    // Schatten von draußen: Richtung zur Sonne und wie weit sie reichen
    const s = this.sun;
    let sx = 0;
    let sz = 0;
    let reach = 0; // je Meter Höhe
    if (s) {
      sx = s.position.x - s.target.position.x;
      sz = s.position.z - s.target.position.z;
      const h = Math.hypot(sx, sz) || 1;
      reach = h / Math.max(0.15 * h, s.position.y - s.target.position.y);
      sx /= h;
      sz /= h;
    }
    // scheint die Sonne überhaupt durch eine Öffnung herein?
    const sunIn = !!s && (B.seeThrough || !B.openings.length || B.openings.some((o) => o.n.x * sx + o.n.z * sz > -0.05));
    const F = this.frustum;
    for (const o of this.scene.children) {
      if (!o.visible) continue;
      if (B.detached) {
        // Raum für sich (Wohnung): nur er selbst, Lichter und was darin ist – die Karte bleibt ganz weg
        if (o.isLight || o.userData.roomKeep || this.lit(o)) continue;
        if (B.vehicles?.(o)) continue; // Halle: Autos (ein Mesh für alle) und das eigene, verformbare Modell
        const c = this.sphere(o).center;
        if ((B.hall && o.userData.outdoor) || !B.box.containsPoint(c)) { o.visible = false; this.hidden.push(o); }
        continue;
      }
      if (this.always(o)) continue;
      const sp = this.sphere(o);
      // im Gebäude selbst (Figuren, Fahrzeuge, bewegliche Teile)
      let show = false;
      if (sp.radius < 30) for (const b of B.boxes) if (inBox(b, sp.center.x, sp.center.y, sp.center.z, 1.5)) { show = true; break; }
      if (!show && r && !o.userData.outdoor) {
        if (o.castShadow) sp.radius += 10;
        show = F.intersectsSphere(sp);
        if (o.castShadow) sp.radius -= 10;
      } else if (!show && r) show = true;
      // wirft einen Schatten in den Raum
      if (!show && sunIn && o.userData.cityMass && Math.hypot(B.center.x, B.center.z) < o.userData.cityMass) {
        // Stadt-Gebäude (ein Mesh je Material für die ganze Stadt): nur für den Schatten zeichnen
        this.shadowOnly(o);
        continue;
      }
      if (!show && sunIn && o.castShadow && sp.radius < 180) {
        const dx = sp.center.x - B.center.x;
        const dz = sp.center.z - B.center.z;
        const along = dx * sx + dz * sz;
        const side = Math.abs(-dx * sz + dz * sx);
        const R = sp.radius + B.radius;
        const len = (o.isInstancedMesh ? 11 : 45) * reach;
        if (side < R && along > -R && along < R + len) show = true;
      }
      if (!show) {
        o.visible = false;
        this.hidden.push(o);
      }
    }
    this.stats.hidden = this.hidden.length;
    return r ? _pv : null;
  }

  /** Nur im Schatten-Durchgang zeichnen (bis postRender). */
  shadowOnly(o) {
    if (!o.userData.shadowHook) {
      o.userData.shadowHook = true;
      o.onBeforeRender = () => { if (o.userData.shadowOnly) o.geometry.setDrawRange(0, 0); };
      o.onAfterRender = () => { if (o.userData.shadowOnly) o.geometry.setDrawRange(0, Infinity); };
    }
    o.userData.shadowOnly = true;
    this.shaded.push(o);
  }

  /** Nach dem Zeichnen: alles wieder wie vorher. */
  postRender() {
    if (this.shaded.length) {
      for (const o of this.shaded) o.userData.shadowOnly = false;
      this.shaded.length = 0;
    }
    if (this.hidden.length) {
      for (const o of this.hidden) o.visible = true;
      this.hidden.length = 0;
    }
    const B = this.inside;
    if (B && B.shellOn) {
      for (const m of B.shellMeshes) m.visible = false;
      B.shellOn = false;
    }
  }
}
