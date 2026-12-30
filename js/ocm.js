import * as THREE from 'three';

// Gepackte Automodelle (tools/auto/packen.py): eine Datei je Marke, darin benannte Teile mit Lage, Normale,
// Eckenfarbe und Dreiecksliste. Lädt mit Wiederholung; fehlt die Datei, läuft das Spiel mit den übrigen Autos.

const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }

export async function ladeModelle(datei) {
  for (let versuch = 0; versuch < 2; versuch++) {
    try {
      const r = await fetch(new URL(`../${datei}`, import.meta.url));
      if (!r.ok) throw new Error(r.status);
      let b = await r.arrayBuffer();
      const k = new Uint8Array(b, 0, 2);
      if (k[0] === 0x1f && k[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const n = new DataView(b).getUint32(4, true);
      return { b, start: 8 + n, kopf: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))) };
    } catch (e) {
      console.warn(`Automodelle ${datei}:`, e);
    }
  }
  return null; // ohne die Datei läuft das Spiel mit den übrigen Autos
}

/** Teil als Geometrie (mit Dreiecksliste). skal: Radmaße – Räder haben im Spiel Radius 1 und Breite 1. */
export function teilAus(D, name, farbe = true, skal = null) {
  const [n, ni, op, on, oc, oi] = D.kopf.teile[name];
  const P = new Int16Array(D.b, D.start + op, n * 3);
  const N = new Int8Array(D.b, D.start + on, n * 3);
  const C = new Uint8Array(D.b, D.start + oc, n * 3);
  const p = new Float32Array(n * 3);
  const q = new Float32Array(n * 3);
  const s = skal || [1, 1, 1];
  for (let i = 0; i < n * 3; i += 3) {
    let l = 0;
    for (let k = 0; k < 3; k++) { p[i + k] = (P[i + k] / 10000) * s[k]; q[i + k] = N[i + k] / s[k]; l += q[i + k] ** 2; }
    l = Math.sqrt(l) || 1;
    for (let k = 0; k < 3; k++) q[i + k] /= l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(q, 3));
  if (farbe) {
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) c[i] = LIN[C[i]];
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  g.setIndex(new THREE.BufferAttribute((n < 65536 ? new Uint16Array(D.b, D.start + oi, ni) : new Uint32Array(D.b, D.start + oi, ni)).slice(), 1));
  g.computeBoundingSphere();
  return g;
}
