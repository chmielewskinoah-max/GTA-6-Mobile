// Was steckt hinter Häusern? Häuser sind senkrechte Klötze, die bis in den Boden reichen. Von der Kamera aus gehen
// ringsum Strahlen; für jeden steht hier eine kleine Treppe [Entfernung, Steigung]: „ab dieser Entfernung ist alles
// unter dieser Blicklinie verdeckt“. Das gilt für jede Blickrichtung und hängt nur vom Standort der Kamera ab.

const N = 2048;              // Strahlen ringsum (0,18°)
const M = 10;                // höchstens so viele Stufen je Strahl
const TAU = Math.PI * 2;
const F = N / TAU;
const FACH = 128;
const NAH = 0.35;           // so dicht vor einer Wand schaut die Kamera schon hindurch
const COS = new Float32Array(N);
const SIN = new Float32Array(N);
for (let k = 0; k < N; k++) { COS[k] = Math.cos(k / F); SIN[k] = Math.sin(k / F); }

const DICHT = [];
/** Undurchsichtigen Baukörper anmelden: Grundriss [[x, z], …] und Oberkante. Er muss bis in den Boden reichen und darf keine Löcher haben. */
export const dicht = (P, y) => DICHT.push([P, y]);
/** dasselbe als Kasten */
export const dichtKasten = (x0, x1, z0, z1, y) => dicht([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y);

export class Horizont {
  constructor() {
    this.n = 0;
    this.aktiv = false;      // gilt nur zwischen world.preRender und postRender
    this.liste = [];
    this.D = new Float32Array(N * M);
    this.T = new Float32Array(N * M);
    this.z = new Uint8Array(N);
    this.x = this.y = this.h = Infinity;
    this.reich = 0;
  }

  add(P, y) {
    let a = 0;
    P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; });
    if (Math.abs(a) < 2) return;
    const Q = a > 0 ? P : [...P].reverse();
    const n = Q.length;
    let hohl = false;        // einspringende Ecken: in Dreiecke zerlegen
    for (let i = 0; i < n && !hohl; i++) hohl = dreh(Q[i], Q[(i + 1) % n], Q[(i + 2) % n]) < -0.02;
    this.haus = (this.haus || 0) + 1;
    for (const S of hohl ? ohren(Q) : [Q]) this.liste.push({ P: S, y, haus: this.haus });
  }

  /** Nach dem Aufbau der Welt: alles in flache Felder legen */
  fertig() {
    for (const [P, y] of DICHT) this.add(P, y);
    DICHT.length = 0;
    const L = this.liste;
    this.liste = null;
    this.n = L.length;
    this.ab = new Uint32Array(L.length + 1);
    this.V = new Float32Array(L.reduce((s, o) => s + o.P.length * 2, 0));
    this.K = new Float32Array(L.length * 4); // Mitte x, z, Radius, Oberkante
    let v = 0;
    L.forEach((o, i) => {
      this.ab[i] = v / 2;
      let x = 0; let z = 0;
      for (const p of o.P) { this.V[v++] = p[0]; this.V[v++] = p[1]; x += p[0] / o.P.length; z += p[1] / o.P.length; }
      this.K.set([x, z, Math.max(...o.P.map((p) => Math.hypot(p[0] - x, p[1] - z))), o.y], i * 4);
    });
    this.ab[L.length] = v / 2;
    this.ord = new Uint32Array(L.length);
    this.dist = new Float32Array(L.length);
    this.nr = Uint16Array.from(L, (e) => e.haus);
    this.offen = [];         // Häuser, in denen (oder ganz dicht vor denen) die Kamera steckt
    this.fach = new Uint32Array(FACH + 1);
    this.A = new Float32Array(Math.max(4, ...L.map((o) => o.P.length)));
  }

  /** Treppen für den Standort neu berechnen (nur wenn er sich bewegt hat) */
  messen(x, h, z, reich) {
    if (Math.abs(x - this.x) + Math.abs(z - this.y) + Math.abs(h - this.h) < 0.004 && reich === this.reich) return false;
    this.x = x; this.y = z; this.h = h; this.reich = reich;
    this.z.fill(0);
    const { K, V, ab, A, ord, dist, D, T, z: Z } = this;
    // grob nach Entfernung sortieren (8-m-Fächer): vorne anfangen, dann fallen verdeckte Häuser schnell heraus
    const { fach } = this;
    fach.fill(0);
    const top = Math.min(FACH - 1, reich >> 3);
    for (let i = 0; i < this.n; i++) {
      const dx = K[i * 4] - x; const dz = K[i * 4 + 1] - z;
      const d = Math.sqrt(dx * dx + dz * dz) - K[i * 4 + 2];
      dist[i] = d;
      if (d < reich) fach[Math.min(top, Math.max(0, d >> 3)) + 1]++;
    }
    for (let k = 1; k <= FACH; k++) fach[k] += fach[k - 1];
    const m = fach[FACH];
    for (let i = 0; i < this.n; i++) if (dist[i] < reich) ord[fach[Math.min(top, Math.max(0, dist[i] >> 3))]++] = i;
    this.offen.length = 0;
    for (let q = 0; q < m; q++) {
      const i = ord[q];
      if (dist[i] > 8) break;
      const w = K[i * 4 + 3] > h ? this.wand(i, x, z) : -1;
      if (w >= 0) return true;                  // mitten im Haus: nichts weglassen
      if (w > -NAH) this.offen.push(this.nr[i]); // die Kamera schneidet die Wand schon an
    }
    for (let q = 0; q < m; q++) {
      const i = ord[q];
      if (this.offen.length && this.offen.includes(this.nr[i])) continue;
      const a = ab[i];
      const n = ab[i + 1] - a;
      const oben = K[i * 4 + 3] - h;
      if (dist[i] > 60) { // selbst schon verdeckt?
        const r = K[i * 4 + 2]; const d = dist[i] + r;
        const m0 = Math.atan2(K[i * 4 + 1] - z, K[i * 4] - x) * F; const w = Math.asin(r / d) * F;
        if (this.zu(m0 - w, m0 + w, dist[i], oben > 0 ? oben / dist[i] : oben / (d + r))) continue;
      }
      for (let j = 0; j < n; j++) A[j] = Math.atan2(V[(a + j) * 2 + 1] - z, V[(a + j) * 2] - x) * F;
      if (dist[i] < 0 && this.wand(i, x, z) > -0.02) continue; // Kamera über dem Dach
      for (let j = 0; j < n; j++) {
        const g = (j + 1) % n;
        const p = (a + j) * 2; const r = (a + g) * 2;
        const px = V[p] - x; const pz = V[p + 1] - z;
        const ex = V[r] - V[p]; const ez = V[r + 1] - V[p + 1];
        const c = px * ez - pz * ex;
        // über Augenhöhe zählen die Wände vorne, darunter die Dachkante hinten
        if (oben >= 0 ? c >= 0 : c <= 0) continue;
        let von = oben >= 0 ? A[g] : A[j];
        let bis = oben >= 0 ? A[j] : A[g];
        if (bis < von) bis += N;
        if (bis - von > N / 2) continue;
        von = Math.ceil(von); bis = Math.ceil(bis);
        for (let k = von; k < bis; k++) {
          const s = k & (N - 1);
          const d = c / (COS[s] * ez - SIN[s] * ex);
          const t = oben / d;
          const l = s * M + Z[s] - 1;
          if (d > 0 && !(Z[s] && D[l] <= d && T[l] >= t)) this.stufe(s, d, t);
        }
      }
    }
    return true;
  }

  /** Abstand zur nächsten Wand: innen positiv, außen negativ */
  wand(i, x, z) {
    const { V } = this;
    const a = this.ab[i]; const n = this.ab[i + 1] - a;
    let w = 1e9;
    for (let j = 0; j < n; j++) {
      const p = (a + j) * 2; const r = (a + (j + 1) % n) * 2;
      const ex = V[r] - V[p]; const ez = V[r + 1] - V[p + 1];
      w = Math.min(w, ((V[p] - x) * (V[r + 1] - z) - (V[p + 1] - z) * (V[r] - x)) / (Math.hypot(ex, ez) || 1));
    }
    return w;
  }

  stufe(s, d, t) {
    const { D, T, z } = this;
    const b = s * M;
    const n = z[s];
    let i = n;
    while (i > 0 && D[b + i - 1] > d) i--;
    if (i > 0 && T[b + i - 1] >= t) return;
    let e = i;               // dahinter liegende, niedrigere Stufen fallen weg
    while (e < n && T[b + e] <= t) e++;
    const weg = e - i;
    if (!weg) {
      if (n === M) return;
      for (let k = n; k > i; k--) { D[b + k] = D[b + k - 1]; T[b + k] = T[b + k - 1]; }
      z[s] = n + 1;
    } else if (weg > 1) {
      for (let k = e; k < n; k++) { D[b + k - weg + 1] = D[b + k]; T[b + k - weg + 1] = T[b + k]; }
      z[s] = n - weg + 1;
    }
    D[b + i] = d; T[b + i] = t;
  }

  /** Sind alle Strahlen von..bis ab Entfernung d mindestens bis zur Steigung t verdeckt? */
  zu(von, bis, d, t) {
    const { D, T, z } = this;
    d -= 0.06;
    t += 0.0008;
    for (let k = Math.floor(von), e = Math.ceil(bis); k <= e; k++) {
      const s = k & (N - 1);
      const b = s * M;
      let i = z[s] - 1;
      while (i >= 0 && D[b + i] > d) i--;
      if (i < 0 || T[b + i] < t) return false;
    }
    return true;
  }

  /** Kugel ganz verdeckt? */
  kugel(x, y, z, r) {
    const dx = x - this.x; const dz = z - this.y;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d <= r + 0.5) return false;
    const h = y + r - this.h;
    const t = h > 0 ? h / (d - r) : h / (d + r);
    const a = Math.atan2(dz, dx) * F;
    const w = Math.asin(r / d) * F;
    return this.zu(a - w, a + w, d - r, t);
  }

  /** Kasten (Oberkante y) ganz verdeckt? */
  kasten(x0, z0, x1, z1, y) {
    const cx = this.x; const cz = this.y;
    const ix = cx < x0 ? -1 : cx > x1 ? 1 : 0;
    const iz = cz < z0 ? -1 : cz > z1 ? 1 : 0;
    if (!ix && !iz) return false;
    const nx = ix < 0 ? x0 - cx : ix > 0 ? cx - x1 : 0;
    const nz = iz < 0 ? z0 - cz : iz > 0 ? cz - z1 : 0;
    const d = Math.sqrt(nx * nx + nz * nz);
    const h = y - this.h;
    let t = h / d;
    if (h < 0) t = h / Math.hypot(Math.max(Math.abs(x0 - cx), Math.abs(x1 - cx)), Math.max(Math.abs(z0 - cz), Math.abs(z1 - cz)));
    // die beiden Ecken, die den Umriss begrenzen
    let ax; let az; let bx; let bz;
    if (!iz) { ax = bx = ix < 0 ? x0 : x1; az = z0; bz = z1; } else if (!ix) { az = bz = iz < 0 ? z0 : z1; ax = x0; bx = x1; } else if (ix === iz) { ax = x0; az = z1; bx = x1; bz = z0; } else { ax = x0; az = z0; bx = x1; bz = z1; }
    let a = Math.atan2(az - cz, ax - cx) * F;
    let b = Math.atan2(bz - cz, bx - cx) * F;
    if (a > b) { const q = a; a = b; b = q; }
    return b - a > N / 2 ? this.zu(b, a + N, d, t) : this.zu(a, b, d, t);
  }
}

const dreh = (a, b, c) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);

/** Vieleck (gegen den Uhrzeigersinn) in Dreiecke zerlegen */
function ohren(P) {
  const L = [...P];
  const out = [];
  let rest = L.length * L.length;
  while (L.length > 3 && rest-- > 0) {
    const i = L.findIndex((b, k) => {
      const a = L[(k + L.length - 1) % L.length]; const c = L[(k + 1) % L.length];
      if (dreh(a, b, c) <= 1e-6) return false;
      return !L.some((p) => p !== a && p !== b && p !== c && dreh(a, b, p) >= 0 && dreh(b, c, p) >= 0 && dreh(c, a, p) >= 0);
    });
    if (i < 0) return out;
    out.push([L[(i + L.length - 1) % L.length], L[i], L[(i + 1) % L.length]]);
    L.splice(i, 1);
  }
  if (L.length === 3 && dreh(L[0], L[1], L[2]) > 1e-6) out.push([...L]);
  return out;
}
