/**
 * Verformbare Schneewälle (vom Räumen, an der Dorfstraße und am Wendeplatz).
 *
 * Alle Wälle sind ein einziges Mesh mit gemeinsamen Eckpunkten. Je Eckpunkt sind die Bodenhöhe
 * (base) und die Höhe des Walls darüber (lift) bekannt. Fährt ein Fahrzeug hinein, wird der Wall
 * unter ihm flachgedrückt und gleich daneben etwas aufgeworfen – der Schnee wird zur Seite
 * geschoben, statt dass das Fahrzeug im Wall verschwindet.
 *
 * Kosten: nur Eckpunkte in den Rasterzellen unter dem Fahrzeug werden geprüft (2-m-Raster); die
 * Normalen werden höchstens 8-mal pro Sekunde neu berechnet und nur, wenn sich etwas geändert hat.
 */
const CELL = 2;
const FLAT = 0.88;      // so weit wird der Wall unter dem Fahrzeug abgetragen (1 = ganz weg)
const RIM = 0.7;        // Breite des aufgeworfenen Randes neben dem Fahrzeug (m)
const RIM_UP = 0.35;    // so viel höher wird der Rand (Anteil der Wallhöhe)

export class SnowBanks {
  /**
   * @param {THREE.Mesh} mesh indiziertes Mesh aller Wälle
   * @param {Float32Array} base Bodenhöhe je Eckpunkt
   * @param {Float32Array} lift Wallhöhe über dem Boden je Eckpunkt
   */
  constructor(mesh, base, lift) {
    this.mesh = mesh;
    this.base = base;
    this.lift = lift;
    const n = base.length;
    this.flat = new Float32Array(n);
    this.rim = new Float32Array(n);
    this.pos = mesh.geometry.attributes.position;
    this.grid = new Map();
    let minX = Infinity; let maxX = -Infinity; let minZ = Infinity; let maxZ = -Infinity;
    const p = this.pos.array;
    for (let i = 0; i < n; i++) {
      const x = p[i * 3];
      const z = p[i * 3 + 2];
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
      if (lift[i] < 0.01) continue; // Fußpunkte: nichts zu verformen
      const k = this.key(Math.floor(x / CELL), Math.floor(z / CELL));
      let list = this.grid.get(k);
      if (!list) this.grid.set(k, (list = []));
      list.push(i);
    }
    this.box = { minX: minX - 4, maxX: maxX + 4, minZ: minZ - 4, maxZ: maxZ + 4 };
    this.dirty = false;
    this.normalT = 0;
    this.hitX = 0;
    this.hitY = 0;
    this.hitZ = 0;
  }

  key(i, j) {
    return i * 100003 + j;
  }

  /**
   * Fahrzeug (Rechteck: Mitte x/z, Fahrtrichtung ux/uz, halbe Länge hl, halbe Breite hw) schiebt
   * den Schnee beiseite. y = Unterkante des Fahrzeugs (nur was darüber in den Wall ragt, zählt).
   * @returns weggeschobene Schneemenge (≈ m Wallhöhe × Eckpunkte) – fürs Bremsen und den Effekt
   */
  plow(x, z, ux, uz, hl, hw, y = -Infinity) {
    const B = this.box;
    if (x < B.minX || x > B.maxX || z < B.minZ || z > B.maxZ) return 0;
    const r = Math.abs(ux) * hl + Math.abs(uz) * hw + RIM;
    const r2 = Math.abs(uz) * hl + Math.abs(ux) * hw + RIM;
    const i0 = Math.floor((x - r) / CELL);
    const i1 = Math.floor((x + r) / CELL);
    const j0 = Math.floor((z - r2) / CELL);
    const j1 = Math.floor((z + r2) / CELL);
    const p = this.pos.array;
    const { base, lift, flat, rim } = this;
    let moved = 0;
    let hx = 0;
    let hy = 0;
    let hz = 0;
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const list = this.grid.get(this.key(i, j));
        if (!list) continue;
        for (const v of list) {
          const dx = p[v * 3] - x;
          const dz = p[v * 3 + 2] - z;
          const along = Math.abs(dx * ux + dz * uz) - hl;
          const side = Math.abs(-dx * uz + dz * ux) - hw;
          const d = Math.max(along, side);
          if (d < 0) {
            // unter dem Fahrzeug: abtragen (nur wenn der Wall höher ist als der Unterboden);
            // zum Rand des Fahrzeugs hin weniger – sonst entstehen scharfe Stufen
            const want = FLAT * Math.min(1, 0.45 - d / 0.35);
            if (flat[v] >= want || base[v] + lift[v] * (1 - flat[v]) < y) continue;
            const m = lift[v] * (want - flat[v]);
            moved += m;
            hx += p[v * 3] * m;
            hy += p[v * 3 + 1] * m;
            hz += p[v * 3 + 2] * m;
            flat[v] = want;
            rim[v] *= 0.5;
          } else if (d < RIM && flat[v] < 0.5) {
            // gleich daneben: Schnee aufwerfen (weich auslaufend)
            const e = 1 - d / RIM;
            const t = RIM_UP * e * e * (3 - 2 * e);
            if (rim[v] >= t) continue;
            rim[v] = t;
          } else continue;
          p[v * 3 + 1] = base[v] + lift[v] * (1 - flat[v]) * (1 + rim[v]);
          this.dirty = true;
        }
      }
    }
    // Schwerpunkt des weggeschobenen Schnees (für den Effekt)
    if (moved > 0) {
      this.hitX = hx / moved;
      this.hitY = hy / moved;
      this.hitZ = hz / moved;
    }
    return moved;
  }

  /** Geänderte Eckpunkte hochladen, Normalen gedrosselt nachziehen. */
  update(dt) {
    this.normalT -= dt;
    if (!this.dirty) return;
    this.pos.needsUpdate = true;
    if (this.normalT > 0) return;
    this.normalT = 0.12;
    this.dirty = false;
    this.mesh.geometry.computeVertexNormals();
  }

  /** Alle Wälle wieder aufschütten (z. B. für Tests). */
  reset() {
    this.flat.fill(0);
    this.rim.fill(0);
    const p = this.pos.array;
    for (let v = 0; v < this.base.length; v++) p[v * 3 + 1] = this.base[v] + this.lift[v];
    this.pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}
