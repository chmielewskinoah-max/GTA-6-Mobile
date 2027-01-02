import * as THREE from 'three';

/**
 * Reifenspuren als durchgehende Bänder (Ringpuffer aus Vierecken). Jedes neue Stück schließt
 * nahtlos an das vorige derselben Spur an: keine Zacken in Kurven, keine dunkleren
 * Überlappungen an den Stoßstellen (wie bei einzelnen Rechtecken).
 */
export class TireMarks {
  /**
   * @param max    so viele Stücke insgesamt (danach werden die ältesten überschrieben)
   * @param width  Breite der Spur
   * @param minLen kürzestes Stück (kürzere Bewegungen werden gesammelt)
   */
  constructor(scene, material, max, width, minLen) {
    this.max = max;
    this.hw = width / 2;
    this.minLen = minLen;
    const idx = new Uint32Array(max * 6);
    for (let k = 0; k < max; k++) {
      const b = k * 4;
      // Reihenfolge so, dass die Vorderseite nach oben zeigt
      idx.set([b, b + 1, b + 2, b + 1, b + 3, b + 2], k * 6);
    }
    this.pos = new THREE.BufferAttribute(new Float32Array(max * 12), 3).setUsage(THREE.DynamicDrawUsage);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', this.pos);
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.next = 0;
    this.used = 0; // so viele Plätze wurden schon einmal belegt (nur die werden gezeichnet)
    this.prev = [];
    this.lo = Infinity; // geänderte Stücke seit dem letzten flush()
    this.hi = -1;
  }

  /** Spur von Rad i unterbrechen (das nächste Stück beginnt neu). */
  cut(i) {
    this.prev[i] = null;
  }

  cutAll() {
    this.prev.length = 0;
  }

  /** Rad i ist jetzt bei (x, y, z): ein Stück anhängen, sobald es weit genug gerollt ist. */
  add(i, x, y, z) {
    const p = this.prev[i];
    if (!p) {
      this.prev[i] = { x, y, z, ex: 0, ez: 0, edge: false };
      return;
    }
    const dx = x - p.x;
    const dz = z - p.z;
    const len = Math.hypot(dx, dz);
    if (len < this.minLen) return;
    // Sprung (Teleport, Kante): neu ansetzen statt ein langes Stück quer durchs Bild
    if (len > 4 || Math.abs(y - p.y) > 0.6) {
      p.x = x;
      p.y = y;
      p.z = z;
      p.edge = false;
      return;
    }
    // Querkante am Ende; der Anfang übernimmt die Endkante des vorigen Stücks
    const ex = (-dz / len) * this.hw;
    const ez = (dx / len) * this.hw;
    const sx = p.edge ? p.ex : ex;
    const sz = p.edge ? p.ez : ez;
    const a = this.pos.array;
    const o = this.next * 12;
    a[o] = p.x - sx; a[o + 1] = p.y; a[o + 2] = p.z - sz;
    a[o + 3] = p.x + sx; a[o + 4] = p.y; a[o + 5] = p.z + sz;
    a[o + 6] = x - ex; a[o + 7] = y; a[o + 8] = z - ez;
    a[o + 9] = x + ex; a[o + 10] = y; a[o + 11] = z + ez;
    this.lo = Math.min(this.lo, this.next);
    this.hi = Math.max(this.hi, this.next);
    this.next = (this.next + 1) % this.max;
    this.used = Math.max(this.used, this.next || this.max);
    p.x = x;
    p.y = y;
    p.z = z;
    p.ex = ex;
    p.ez = ez;
    p.edge = true;
  }

  /** Geänderte Stücke an die Grafikkarte geben und den Zeichenbereich setzen (einmal pro Bild). */
  flush() {
    if (this.hi >= 0) {
      // (Bereiche sammeln sich, bis gezeichnet wird – Three fasst sie zusammen und leert sie
      // nach dem Hochladen selbst; so geht nichts verloren, wenn zwischendurch nicht gezeichnet wird)
      this.pos.addUpdateRange(this.lo * 12, (this.hi - this.lo + 1) * 12);
      this.pos.needsUpdate = true;
      this.lo = Infinity;
      this.hi = -1;
    }
    this.mesh.geometry.setDrawRange(0, this.used * 6);
    this.mesh.visible = this.used > 0;
  }
}
