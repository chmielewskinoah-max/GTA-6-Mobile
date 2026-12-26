// Hindernisse mit beliebigem Grundriss (Vieleck) und festen Höhen: Häuser an krummen Straßen, runde Türme.
// Ein solcher Collider hat zusätzlich zu min/max das Feld poly = Float64Array [x0, z0, x1, z1, …].

/** Collider aus einem Vieleck [[x, z], …] */
export function polyCollider(P, minY, maxY, extra = {}) {
  let minX = Infinity; let maxX = -Infinity; let minZ = Infinity; let maxZ = -Infinity;
  const poly = new Float64Array(P.length * 2);
  let a = 0;
  P.forEach((p, i) => {
    poly[i * 2] = p[0];
    poly[i * 2 + 1] = p[1];
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]);
    const q = P[(i + 1) % P.length];
    a += p[0] * q[1] - q[0] * p[1];
  });
  // sign: +1, wenn (dz, −dx) nach außen zeigt
  return { minX, maxX, minZ, maxZ, minY, maxY, poly, sign: a > 0 ? 1 : -1, cam: true, ...extra };
}

export function insidePoly(c, x, z) {
  const P = c.poly;
  let r = false;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
    if ((P[i + 1] > z) !== (P[j + 1] > z) && x < ((P[j] - P[i]) * (z - P[i + 1])) / (P[j + 1] - P[i + 1]) + P[i]) r = !r;
  }
  return r;
}

const near = { x: 0, z: 0, d2: 0, nx: 0, nz: 0 };
/** nächster Punkt auf dem Umriss */
function nearest(c, x, z) {
  const P = c.poly;
  near.d2 = Infinity;
  for (let i = 0; i < P.length; i += 2) {
    const j = (i + 2) % P.length;
    const vx = P[j] - P[i];
    const vz = P[j + 1] - P[i + 1];
    const l2 = vx * vx + vz * vz || 1;
    const t = Math.max(0, Math.min(1, ((x - P[i]) * vx + (z - P[i + 1]) * vz) / l2));
    const px = P[i] + vx * t;
    const pz = P[i + 1] + vz * t;
    const d2 = (x - px) ** 2 + (z - pz) ** 2;
    if (d2 < near.d2) {
      const l = Math.sqrt(l2) * c.sign;
      near.d2 = d2; near.x = px; near.z = pz; near.nx = vz / l; near.nz = -vx / l;
    }
  }
  return near;
}

/** Steht der Punkt auf dem Grundriss (bis r über den Rand hinaus)? */
export const overPoly = (c, x, z, r = 0) => insidePoly(c, x, z) || (r > 0 && nearest(c, x, z).d2 < r * r);

/** Kreis aus dem Vieleck schieben (wie pushOutOfBox) */
export function pushOutOfPoly(c, pos, radius, overhead) {
  if (pos.x < c.minX - radius || pos.x > c.maxX + radius || pos.z < c.minZ - radius || pos.z > c.maxZ + radius) return false;
  const ins = insidePoly(c, pos.x, pos.z);
  if (ins && overhead) return false;
  const n = nearest(c, pos.x, pos.z);
  if (!ins && n.d2 >= radius * radius) return false;
  const d = Math.sqrt(n.d2);
  let nx = n.nx;
  let nz = n.nz;
  if (d > 1e-5) { const s = ins ? -1 : 1; nx = (s * (pos.x - n.x)) / d; nz = (s * (pos.z - n.z)) / d; }
  pos.x = n.x + nx * radius;
  pos.z = n.z + nz * radius;
  return true;
}

/** Strecke o + d·t (0 ≤ t ≤ T): erster Treffer als t, sonst −1 */
export function rayPoly(c, ox, oy, oz, dx, dy, dz, T) {
  // in der Höhe eingrenzen
  let t0 = 0;
  let t1 = T;
  if (Math.abs(dy) < 1e-9) { if (oy < c.minY || oy > c.maxY) return -1; } else {
    let a = (c.minY - oy) / dy;
    let b = (c.maxY - oy) / dy;
    if (a > b) [a, b] = [b, a];
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return -1;
  }
  if (insidePoly(c, ox + dx * t0, oz + dz * t0)) return t0;
  const P = c.poly;
  let best = -1;
  for (let i = 0; i < P.length; i += 2) {
    const j = (i + 2) % P.length;
    const vx = P[j] - P[i];
    const vz = P[j + 1] - P[i + 1];
    const det = dx * vz - dz * vx;
    if (Math.abs(det) < 1e-12) continue;
    const wx = P[i] - ox;
    const wz = P[i + 1] - oz;
    const t = (wx * vz - wz * vx) / det;
    const u = (wx * dz - wz * dx) / det;
    if (u >= 0 && u <= 1 && t >= t0 && t <= t1 && (best < 0 || t < best)) best = t;
  }
  return best;
}
