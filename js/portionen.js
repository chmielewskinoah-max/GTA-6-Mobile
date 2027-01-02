import * as THREE from 'three';

// Große Netze (Kacheln der Stadt und des Umlands) in kleine Portionen teilen: Die Dreiecke werden nach ihrer Lage
// sortiert, jede Portion hat eine eigene Hülle. Gezeichnet wird weiterhin ein Netz, aber nur noch die Portionen, die
// man sieht – und für das Schattenbild nur die im Bereich der Schattenkarte.

const ZIEL = 900;            // Dreiecke je Portion
const KLEIN = 14;            // Meter: feiner wird nicht geteilt
const LUECKE = 1500;         // so viele Einträge dazwischen werden mitgezeichnet statt neu anzusetzen
const VOLL = [0, Infinity];

export class Portionen {
  static an = false;         // gilt nur zwischen world.preRender und postRender

  constructor(mesh) {
    const geo = mesh.geometry;
    const I = geo.index.array;
    const P = geo.attributes.position.array;
    const n = I.length / 3;
    this.mesh = mesh;
    this.gross = I.BYTES_PER_ELEMENT;
    const teile = [];
    if (n <= ZIEL * 1.4) teile.push([0, n]);
    else {
      const mx = new Float32Array(n); const mz = new Float32Array(n);
      const ord = new Uint32Array(n);
      for (let i = 0; i < n; i++) {
        const a = I[i * 3] * 3; const b = I[i * 3 + 1] * 3; const c = I[i * 3 + 2] * 3;
        mx[i] = (P[a] + P[b] + P[c]) / 3; mz[i] = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
        ord[i] = i;
      }
      const tmp = new Uint32Array(n);
      const teilen = (v, b) => {
        let x0 = Infinity; let x1 = -Infinity; let z0 = Infinity; let z1 = -Infinity;
        for (let i = v; i < b; i++) { const x = mx[ord[i]]; const z = mz[ord[i]]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        const w = Math.max(x1 - x0, z1 - z0);
        if (b - v <= ZIEL || w < KLEIN) { teile.push([v, b]); return; }
        const F = x1 - x0 > z1 - z0 ? mx : mz;
        const m = F === mx ? (x0 + x1) / 2 : (z0 + z1) / 2;
        let l = v; let r = 0;
        for (let i = v; i < b; i++) { if (F[ord[i]] < m) ord[l++] = ord[i]; else tmp[r++] = ord[i]; } // Reihenfolge in jeder Hälfte bleibt
        for (let i = 0; i < r; i++) ord[l + i] = tmp[i];
        teilen(v, l); teilen(l, b);
      };
      teilen(0, n);
      const neu = new I.constructor(I.length);
      for (let i = 0; i < n; i++) { const o = ord[i] * 3; neu[i * 3] = I[o]; neu[i * 3 + 1] = I[o + 1]; neu[i * 3 + 2] = I[o + 2]; }
      geo.setIndex(new THREE.BufferAttribute(neu, 1));
    }
    const J = geo.index.array;
    this.n = teile.length;
    this.ab = new Uint32Array(this.n + 1);
    this.box = new Float32Array(this.n * 6);
    this.ab[this.n] = I.length;
    const G = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    teile.forEach(([v, b], q) => {
      this.ab[q] = v * 3;
      const B = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = v * 3; i < b * 3; i++) for (let k = 0, o = J[i] * 3; k < 3; k++) { const w = P[o + k]; if (w < B[k]) B[k] = w; if (w > B[k + 3]) B[k + 3] = w; }
      this.box.set(B, q * 6);
      for (let k = 0; k < 3; k++) { G[k] = Math.min(G[k], B[k]); G[k + 3] = Math.max(G[k + 3], B[k + 3]); }
    });
    this.huelle = Float32Array.from(G);
    this.bild = [...VOLL];   // Strecken [ab, Anzahl, …] im Bild
    this.schatten = [...VOLL];
    this.sz = null;
    mesh.userData.portionen = this;
    const mat = mesh.material;
    this.einzeln = mat.transparent && mat.side === THREE.DoubleSide && !mat.forceSinglePass; // wird zweimal gezeichnet
    mesh.onBeforeRender = () => { if (Portionen.an) geo.setDrawRange(this.bild[0], this.bild[1]); };
    mesh.onAfterRender = (r) => { if (Portionen.an) this.rest(r, this.bild); };
  }

  /** weitere Strecken gleich hinterher (Programm, Puffer und Material sind noch eingestellt) */
  rest(renderer, S) {
    if (S.length > 2) {
      const gl = renderer.getContext();
      const typ = this.gross === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      for (let i = 2; i < S.length; i += 2) {
        gl.drawElements(gl.TRIANGLES, S[i + 1], typ, S[i] * this.gross);
        renderer.info.update(S[i + 1], gl.TRIANGLES, 1);
      }
    }
    this.mesh.geometry.setDrawRange(0, Infinity);
  }

  /** Portionen im Sichtkegel (und nicht hinter Häusern) zu Strecken verbinden; false = nichts zu sehen */
  sammeln(S, ebenen, H) {
    S.length = 0;
    if (draussen(ebenen, this.huelle, 0)) return false;
    const { box, ab, n } = this;
    const g = this.huelle;
    if (H && n > 3 && H.kasten(g[0], g[2], g[3], g[5], g[4])) return false;
    for (let q = 0; q < n; q++) {
      const o = q * 6;
      if (n > 1 && draussen(ebenen, box, o)) continue;
      if (H && H.kasten(box[o], box[o + 2], box[o + 3], box[o + 5], box[o + 4])) continue;
      const k = S.length;
      if (k && (this.einzeln || ab[q] - S[k - 2] - S[k - 1] <= LUECKE)) S[k - 1] = ab[q + 1] - S[k - 2];
      else S.push(ab[q], ab[q + 1] - ab[q]);
    }
    return S.length > 0;
  }

  /** Schattenbild (sparsam.js): zeichne() mit den Portionen im Bereich der Schattenkarte */
  imSchatten(renderer, ebenen, zeichne) {
    if (!Portionen.an) { zeichne(); return; }
    if (!this.sammeln(this.schatten, ebenen, null)) return;
    this.mesh.geometry.setDrawRange(this.schatten[0], this.schatten[1]);
    zeichne();
    this.rest(renderer, this.schatten);
  }
}

/** Kasten B[o…] ganz auf der falschen Seite einer der sechs Ebenen? */
function draussen(E, B, o) {
  for (let i = 0; i < 6; i++) {
    const e = E[i]; const n = e.normal;
    if (n.x * (n.x > 0 ? B[o + 3] : B[o]) + n.y * (n.y > 0 ? B[o + 4] : B[o + 1]) + n.z * (n.z > 0 ? B[o + 5] : B[o + 2]) + e.constant < 0) return true;
  }
  return false;
}
