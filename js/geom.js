import * as THREE from 'three';

// Kleine Geometrie-Helfer für Umland und Innenräume (Vertexfarben, Drehen/Verschieben, flache Rechtecke).

const tmpColor = new THREE.Color();

/** Einfarbig (Vertexfarbe), nicht-indiziert, mit UV und Normalen. */
export function paint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  tmpColor.set(hex);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = tmpColor.r;
    col[i * 3 + 1] = tmpColor.g;
    col[i * 3 + 2] = tmpColor.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
export const box = (w, h, d, hex) => paint(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), hex);
export const cyl = (rt, rb, h, seg, hex) => paint(new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, h / 2, 0), hex);
/** Drehen (um y), dann verschieben. */
export const place = (geo, x, y, z, rot = 0) => {
  if (rot) geo.rotateY(rot);
  return geo.translate(x, y, z);
};

/** Flaches Rechteck (Mittelpunkt, Richtung u, halbe Länge/Breite), UV in Metern / uvs. */
export function flatQuad(cx, cz, ux, uz, hl, hw, y, uvs = 8) {
  const vx = -uz;
  const vz = ux;
  const P = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([a, b]) => [cx + ux * a + vx * b, cz + uz * a + vz * b]);
  const pos = [];
  const uv = [];
  for (const k of [0, 2, 1, 0, 3, 2]) {
    pos.push(P[k][0], y, P[k][1]);
    uv.push(P[k][0] / uvs, P[k][1] / uvs);
  }
  // Wicklung so, dass die Fläche nach oben zeigt
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      const x = p.getX(i + 1); const yy = p.getY(i + 1); const z = p.getZ(i + 1);
      p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
      p.setXYZ(i + 2, x, yy, z);
      const u = g.attributes.uv;
      const a = u.getX(i + 1); const b = u.getY(i + 1);
      u.setXY(i + 1, u.getX(i + 2), u.getY(i + 2));
      u.setXY(i + 2, a, b);
    }
    g.computeVertexNormals();
  }
  return g;
}
