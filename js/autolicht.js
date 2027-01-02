// Autolichter: Beim Bremsen leuchtet die ganze Rückleuchte heller (alle Grafikstufen) – Streifen, Kreuz oder
// einzelne Leuchten, so wie das Modell sie hat. Auf Ultra (Nachtlicht „Ultra“, je Effekt abschaltbar) dazu ein
// rotes Glühen entlang der Leuchte und Blendglanz, wenn man in die Scheinwerfer schaut.
import * as THREE from 'three';

const WEIT = 130;      // m: weiter weg sieht man den Unterschied nicht mehr
const PLAETZE = 24;    // Leuchtflächen gleichzeitig (links und rechts getrennt)
const GLUT = 900;      // Glühpunkte
const GLANZ = 24;

/** Rote Dreiecke hinten aus den Leuchten eines Modells, getrennt nach links (+x) und rechts. */
function heck(geo, laenge) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position; const c = g.attributes.color;
  if (!p || !c) return [null, null];
  const seiten = [[], []];
  for (let i = 0; i + 2 < p.count; i += 3) {
    let r = 0; let gr = 0; let b = 0; let x = 0; let z = 0;
    for (let k = i; k < i + 3; k++) { r += c.getX(k); gr += c.getY(k); b += c.getZ(k); x += p.getX(k); z += p.getZ(k); }
    if (z / 3 > -laenge * 0.25 || r < 0.5 || gr > r * 0.3 || b > r * 0.3) continue; // nur rot und hinten (keine Blinker)
    seiten[x >= 0 ? 0 : 1].push(i);
  }
  return seiten.map((tri) => {
    if (!tri.length) return null;
    const pos = new Float32Array(tri.length * 9); const col = new Float32Array(tri.length * 9);
    const raster = new Map();
    tri.forEach((i, n) => {
      for (let k = 0; k < 3; k++) {
        const v = [p.getX(i + k), p.getY(i + k), p.getZ(i + k)];
        pos.set(v, n * 9 + k * 3);
        col.set([c.getX(i + k), c.getY(i + k), c.getZ(i + k)], n * 9 + k * 3);
        // Stützpunkte fürs Glühen: ein Punkt je 11 cm Leuchte
        const q = `${Math.round(v[0] / 0.11)},${Math.round(v[1] / 0.11)}`;
        const m = raster.get(q);
        if (!m) raster.set(q, [v[0], v[1], v[2]]); else if (v[2] < m[2]) m[2] = v[2];
      }
    });
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geom.computeBoundingSphere();
    return { geom, punkte: [...raster.values()].slice(0, 24) };
  });
}

function bild(zeichne) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  zeichne(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const fleck = (g, x, y, rx, ry, a) => {
  g.save(); g.translate(x, y); g.scale(rx, ry);
  const v = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  v.addColorStop(0, `rgba(255,255,255,${a})`); v.addColorStop(0.35, `rgba(255,255,255,${a * 0.35})`); v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v; g.fillRect(-1, -1, 2, 2); g.restore();
};

function punktwolke(scene, n, map, size) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const o = new THREE.Points(geo, new THREE.PointsMaterial({ map, size, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 4; o.visible = false; o.userData.outdoor = true;
  scene.add(o);
  return o;
}

export class AutoLicht {
  constructor({ scene, traffic, nachtlicht }) {
    this.traffic = traffic;
    this.nachtlicht = nachtlicht;
    this.heckVon = new Map();
    this.mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
    this.leer = new THREE.BufferGeometry();
    this.flaechen = Array.from({ length: PLAETZE }, () => {
      const m = new THREE.Mesh(this.leer, this.mat);
      m.matrixAutoUpdate = false; m.visible = false; m.userData.vehicle = true;
      scene.add(m);
      return m;
    });
    this.glut = punktwolke(scene, GLUT, bild((g) => fleck(g, 64, 64, 64, 64, 1)), 0.5);
    // Blendglanz: heller Kern, langer waagerechter Streifen, kleine Strahlen
    this.glanz = punktwolke(scene, GLANZ, bild((g) => {
      fleck(g, 64, 64, 20, 20, 1); fleck(g, 64, 64, 64, 5, 1); fleck(g, 64, 64, 64, 3, 1); fleck(g, 64, 64, 3.5, 34, 0.8);
      g.translate(64, 64); g.rotate(Math.PI / 4); fleck(g, 0, 0, 38, 2.4, 0.7); fleck(g, 0, 0, 2.4, 38, 0.7);
    }), 5);
  }

  /** Vor jedem Bild (auch tagsüber). */
  update(camera) {
    const N = this.nachtlicht;
    const E = N.stufe === 'ultra' ? N.extra : null;
    const nacht = this.traffic.night || 0;
    const cam = camera.position;
    let f = 0; let g = 0; let s = 0;
    const gp = this.glut.geometry.attributes.position; const gc = this.glut.geometry.attributes.color;
    const sp = this.glanz.geometry.attributes.position; const sc = this.glanz.geometry.attributes.color;
    // Rückleuchte: tags knapp über normal, nachts deutlich; Ultra noch kräftiger
    const hell = (E?.brems ? 3.2 : 2.2) + nacht * (E?.brems ? 5 : 3.2);
    this.mat.color.setRGB(hell, hell * 0.55, hell * 0.55);
    const v = _v;
    for (const c of this.traffic.dynamic) {
      if (!c.mbody || c.indoor || !(c.parked || c.active) || !(c.player || (c.active && c.driver)) || (c.dmg && c.dmg.dead)) continue;
      const dx = cam.x - c.x; const dz = cam.z - c.z; const d = Math.hypot(dx, dz);
      if (d > WEIT) continue;
      const t = this.traffic.types[c.type];
      const bl = c.dmg ? c.dmg.light : null;
      const fx = Math.sin(c.heading); const fz = Math.cos(c.heading);
      const vorn = d > 0.1 ? (dx * fx + dz * fz) / d : 0;
      if (c.braking) {
        let h = this.heckVon.get(c.type);
        if (!h) this.heckVon.set(c.type, (h = heck(t.hi.lights, t.length)));
        for (let i = 0; i < 2; i++) {
          const H = h[i];
          if (!H || (bl && bl[2 + i])) continue;
          if (f < PLAETZE) {
            const m = this.flaechen[f++];
            m.geometry = H.geom; m.matrix.copy(c.mbody); m.matrixWorldNeedsUpdate = true; m.visible = true;
          }
          if (!E?.brems || vorn > 0.35) continue;
          const k = (0.07 + nacht * 0.13) * Math.min(1, (0.35 - vorn) * 2.5);
          for (const q of H.punkte) {
            if (g >= GLUT) break;
            v.set(q[0], q[1], q[2] - 0.07).applyMatrix4(c.mbody);
            gp.setXYZ(g, v.x, v.y, v.z); gc.setXYZ(g, k * 1.6, k * 0.08, k * 0.05); g++;
          }
        }
      }
      if (E?.glanz && nacht > 0.05 && vorn > 0.45 && d > 3 && d < 110) {
        const L = t.lamps;
        const k = nacht * Math.min(1, (vorn - 0.45) * 1.8) ** 2;
        for (let i = 0; i < 2; i++) {
          if ((bl && bl[i]) || s >= GLANZ) continue;
          v.set(i ? -L.hx : L.hx, L.hy, L.hz).applyMatrix4(c.mbody);
          // ein Stück zur Kamera, damit die Stoßstange den Glanz nicht zerschneidet
          _w.copy(cam).sub(v).setLength(Math.min(0.9, d * 0.3)); v.add(_w);
          sp.setXYZ(s, v.x, v.y, v.z); sc.setXYZ(s, k, k * 0.95, k * 0.85); s++;
        }
      }
    }
    for (let i = f; i < PLAETZE; i++) this.flaechen[i].visible = false;
    for (const [o, n] of [[this.glut, g], [this.glanz, s]]) {
      o.visible = n > 0;
      o.geometry.setDrawRange(0, n);
      if (n) for (const a of [o.geometry.attributes.position, o.geometry.attributes.color]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 3); a.needsUpdate = true; }
    }
  }
}
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
