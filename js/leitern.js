import { SPROSSE, OBEN, ABSTAND, weg } from './klettern.js';

// Leitern der Spielwelt: Lage, Suche in der Nähe und der Zustand, während die Figur daran klettert.
// Eine Leiter: { x, z = Mitte der Sprossen, nx, nz = Richtung zum Kletternden (von der Mauer weg),
//                y0 = unterste Sprosse, y1 = Oberkante, käfig?: true,
//                griff?: Höhe der Handläufe, hin?: wie weit sie zurückreichen,
//                klappe?: { t } = Bodenklappe über der Leiter (0 zu … 1 offen; bewegt sie: drehkran.js) }

export const LADDERS = [];
const TEMPO = 1.05;      // m/s
const SCHNELL = 1.8;

/** Leiter anmelden; das Aussehen baut city/ladders.js */
export function addLadder(x, z, nx, nz, y0, y1, extra = {}) {
  const l = Math.hypot(nx, nz) || 1;
  const n = Math.max(3, Math.floor((y1 - y0) / SPROSSE));
  const L = { x, z, nx: nx / l, nz: nz / l, y0: y1 - n * SPROSSE, y1, n, ...extra };
  LADDERS.push(L);
  return L;
}

export class Leitern {
  constructor(list) {
    this.list = list;
    this.cells = new Map();
    for (const L of list) {
      const k = this.key(L.x, L.z);
      if (!this.cells.has(k)) this.cells.set(k, []);
      this.cells.get(k).push(L);
    }
  }
  key(x, z) { return `${Math.floor(x / 40)}|${Math.floor(z / 40)}`; }

  /** nächste Leiter (waagerecht) bis r Meter: { L, d } oder null */
  nearest(x, z, r, ok = null) {
    let best = null;
    const m = Math.ceil(r / 40);
    const i0 = Math.floor(x / 40);
    const j0 = Math.floor(z / 40);
    for (let i = i0 - m; i <= i0 + m; i++) {
      for (let j = j0 - m; j <= j0 + m; j++) {
        for (const L of this.cells.get(`${i}|${j}`) || []) {
          if (ok && !ok(L)) continue;
          const d = Math.hypot(L.x + L.nx * ABSTAND - x, L.z + L.nz * ABSTAND - z);
          if (d < r && (!best || d < best.d)) best = { L, d };
        }
      }
    }
    return best;
  }

  /** Leiter, deren oberes Ende man von der Fläche aus erreicht */
  top(p) {
    const f = this.nearest(p.x, p.z, 2.4, (L) => Math.abs(p.y - L.y1) < 0.5);
    if (!f) return null;
    const { L } = f;
    const s = -((p.x - L.x) * L.nx + (p.z - L.z) * L.nz);
    const q = (p.x - L.x) * L.nz - (p.z - L.z) * L.nx;
    return s > (L.klappe ? -1.2 : -0.25) && s < 1.5 && Math.abs(q) < 0.8 ? L : null;
  }

  /** Leiter, an die man von vorn herangeht oder schwimmt */
  front(p, reach) {
    const f = this.nearest(p.x, p.z, reach, (L) => p.y > L.y0 - 1.6 && p.y < L.y1 - 0.6);
    if (!f) return null;
    const { L } = f;
    return (p.x - L.x) * L.nx + (p.z - L.z) * L.nz > -0.1 ? L : null;
  }
}

/** Die Figur an einer Leiter: u = Höhe in Sprossen unter (−) oder über (+) der Oberkante */
export class Aufstieg {
  constructor(L, u) {
    this.L = L;
    this.u = u;
    this.v = 0;
    this.up = 0;
    this.off = { y: 0, z: 0 };
  }

  /** Lage des Fußpunkts der Figur */
  place(out) {
    const { L } = this;
    const o = weg(this.u, this.off);
    return out.set(L.x - L.nx * o.z, L.y1 + o.y, L.z - L.nz * o.z);
  }

  /**
   * @param want  −1 … 1 (runter … hoch)
   * @returns 'top' | 'bottom' | null
   */
  move(dt, want, fast) {
    const lo = -this.L.n;
    let v = want * (fast ? SCHNELL : TEMPO) / SPROSSE;
    if (Math.abs(want) < 0.15) {
      // angehalten: den angefangenen Griff in Ruhe zu Ende führen
      const to = this.u > -0.6 ? (this.v >= 0 ? OBEN : -1) : this.v >= 0 ? Math.ceil(this.u - 0.02) : Math.floor(this.u + 0.02);
      const d = to - this.u;
      v = Math.abs(d) < 0.02 ? 0 : Math.sign(d) * Math.min(TEMPO / SPROSSE, 0.8 + Math.abs(d) * 6);
      if (Math.abs(d) < 0.02) { this.u = to; this.v = 0; }
    } else if (this.u > -1) v = Math.sign(v) * Math.min(Math.abs(v), 3.6); // über die Kante mit Bedacht
    this.v += (v - this.v) * (1 - Math.exp(-12 * dt));
    const K = this.L.klappe; // vor der Bodenklappe warten, bis sie offen ist
    if (K && K.t < 0.75 && (this.v > 0 ? this.u > -6.5 && this.u < -1 : this.u > 1)) { this.v = 0; this.rung = false; return null; }
    const before = this.u;
    this.u = Math.min(OBEN, this.u + this.v * dt);
    this.rung = Math.floor(this.u) !== Math.floor(before);
    if (this.u >= OBEN - 0.03 && this.v >= 0) return 'top';
    if (this.u <= lo) { this.u = lo; return 'bottom'; }
    return null;
  }
}
export { OBEN, ABSTAND, SPROSSE };
