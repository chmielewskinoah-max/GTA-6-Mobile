// Meeres-Simulation: rechnet beim Laden eine nahtlose, endlos laufende Wellenfläche (Fourier-Synthese wie in Filmen)
// und daraus das Lichtmuster am Grund. Beides landet als Bildstapel (Zeit = Schicht) auf der Grafikkarte;
// im Spiel wird nur noch nachgeschlagen, das kostet fast nichts.
//
//   Wellenstapel:  R Höhe, G/B Neigung in x/z, A Schaumkamm (wo sich die Welle überschlägt)
//   Lichtstapel:   Helligkeit des Lichts, das eine gewellte Oberfläche auf den Grund bündelt (Mittel 0,25)

export const W = { n: 128, bilder: 48, dauer: 9, laenge: 24, steil: 0.55, hoehe: 0.6 }; // Punkte, Schichten, s, m, Wertebereiche
export const K = { n: 128, bilder: 32, dauer: 6, laenge: 5 };

const zufall = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Fourier-Rücktransformation n×n am Ort (re, im) */
function fft2(re, im, n, T) {
  const lauf = (o, st) => {
    for (let i = 0; i < n; i++) { const j = T.rev[i]; if (j > i) { const a = o + i * st, b = o + j * st; let t = re[a]; re[a] = re[b]; re[b] = t; t = im[a]; im[a] = im[b]; im[b] = t; } }
    for (let s = 2; s <= n; s <<= 1) {
      const h = s >> 1; const f = n / s;
      for (let i = 0; i < n; i += s) for (let k = 0; k < h; k++) {
        const c = T.cos[k * f]; const d = T.sin[k * f]; const a = o + (i + k) * st; const b = a + h * st;
        const x = re[b] * c - im[b] * d; const y = re[b] * d + im[b] * c;
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
      }
    }
  };
  for (let j = 0; j < n; j++) lauf(j * n, 1);
  for (let i = 0; i < n; i++) lauf(i, n);
}
function tafel(n) {
  const b = Math.log2(n); const rev = new Uint16Array(n); const cos = new Float64Array(n / 2); const sin = new Float64Array(n / 2);
  for (let i = 0; i < n; i++) { let r = 0; for (let k = 0; k < b; k++) if (i & (1 << k)) r |= 1 << (b - 1 - k); rev[i] = r; }
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / n); sin[i] = Math.sin((2 * Math.PI * i) / n); }
  return { rev, cos, sin };
}

/** Startwerte: welche Wellen mit welcher Stärke. wind = Laufrichtung, breit = wie stark sie auffächern */
function spektrum(P, { saat, wind, breit, lmin, lmax, potenz, g = 9.81 }) {
  const { n, laenge, dauer } = P; const r = zufall(saat); const A = [];
  const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const kx = ((i < n / 2 ? i : i - n) * 2 * Math.PI) / laenge; const kz = ((j < n / 2 ? j : j - n) * 2 * Math.PI) / laenge;
    const k = Math.hypot(kx, kz); const g1 = gauss(); const g2 = gauss(); if (k < 1e-6) continue;
    const l = (2 * Math.PI) / k; if (l < lmin || l > lmax) continue;
    const c = (kx * wind[0] + kz * wind[1]) / k;
    const richt = breit + (1 - breit) * (c > 0 ? c * c : 0);
    const a = Math.pow(k, -potenz) * richt * Math.exp(-((lmin / l) ** 2) * 0.9);
    // Kreisfrequenz so gerundet, dass sich alles nach „dauer“ genau wiederholt
    const w0 = (2 * Math.PI) / dauer; const w = Math.max(1, Math.round(Math.sqrt(g * k) / w0)) * w0;
    A.push([j * n + i, kx, kz, k, a * g1, a * g2, w]);
  }
  return A;
}

/** h, Dx, Dz zur Zeit t (reelle Felder; Dx/Dz = waagerechte Auslenkung, macht Kämme spitz und Täler flach) */
function feld(P, A, T, t, B) {
  const { n } = P; const N = n * n; B.a.fill(0); B.b.fill(0); B.c.fill(0); B.d.fill(0);
  for (const [i, kx, kz, k, p, q, w] of A) {
    const c = Math.cos(w * t); const s = Math.sin(w * t); const hr = p * c + q * s; const hi = q * c - p * s; // läuft in Richtung k
    // Realteil von h, Dx = i·kx/k·h und Dz = i·kz/k·h: zwei Transformationen für drei Felder (h + i·… wird nicht gebraucht)
    B.a[i] += hr; B.b[i] += hi;
    const u = kx / k; const v = kz / k; // Dx + i·Dz ist nicht trennbar, deshalb Real- und Imaginärteil einzeln
    B.c[i] += -hi * u; B.d[i] += hr * u; B.e[i] = -hi * v; B.f[i] = hr * v;
  }
  fft2(B.a, B.b, n, T); fft2(B.c, B.d, n, T); fft2(B.e, B.f, n, T); void N;
  const h = Float32Array.from(B.a); const dx = Float32Array.from(B.c); const dz = Float32Array.from(B.e); B.e.fill(0); B.f.fill(0);
  return { h, dx, dz };
}
const puffer = (n) => Object.fromEntries('abcdef'.split('').map((k) => [k, new Float64Array(n * n)]));

export function rechneWellen() {
  const P = W; const { n, bilder, laenge } = P; const T = tafel(n); const B = puffer(n); const z = laenge / n; const m = n - 1;
  const A = spektrum(P, { saat: 7, wind: [-0.94, 0.34], breit: 0.12, lmin: 0.42, lmax: 15, potenz: 1.95 });
  const roh = []; let sq = 0;
  for (let f = 0; f < bilder; f++) { const F = feld(P, A, T, (f / bilder) * P.dauer, B); roh.push(F); for (let i = 0; i < n * n; i += 7) sq += F.h[i] ** 2; }
  const norm = 0.085 / Math.sqrt(sq / (bilder * Math.ceil((n * n) / 7))); // mittlere Höhe 8,5 cm
  const aus = new Uint8Array(n * n * 4 * bilder); const G = 1.05; // Schärfe der Kämme
  const schaum = new Float32Array(n * n); const hole = (a, x, y) => { const i = Math.floor(x); const j = Math.floor(y); const p = x - i; const q = y - j; const i0 = i & m; const i1 = (i + 1) & m; const j0 = (j & m) * n; const j1 = ((j + 1) & m) * n; return (a[j0 + i0] * (1 - p) + a[j0 + i1] * p) * (1 - q) + (a[j1 + i0] * (1 - p) + a[j1 + i1] * p) * q; };
  for (let f = -bilder; f < bilder; f++) { // zwei Runden: der Schaum der ersten geht nahtlos in die zweite über
    const F = roh[(f + bilder) % bilder]; const h = new Float32Array(n * n); const s = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const o = j * n + i; const l = j * n + ((i - 1) & m); const r = j * n + ((i + 1) & m); const u = ((j - 1) & m) * n + i; const d = ((j + 1) & m) * n + i; const e = (norm * G) / (2 * z);
      const jac = (1 + (F.dx[r] - F.dx[l]) * e) * (1 + (F.dz[d] - F.dz[u]) * e) - (F.dx[d] - F.dx[u]) * (F.dz[r] - F.dz[l]) * e * e;
      s[o] = Math.min(1, Math.max(0, (0.82 - jac) * 2.6));
    }
    if (f >= 0) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { // Fläche an der ausgelenkten Stelle ablesen
      let x = i; let y = j; for (let k = 0; k < 4; k++) { const a = (hole(F.dx, x, y) * norm * G) / z; const b = (hole(F.dz, x, y) * norm * G) / z; x = i - a; y = j - b; }
      h[j * n + i] = hole(F.h, x, y) * norm; schaum[j * n + i] = Math.max(schaum[j * n + i] * 0.8, hole(s, x, y));
    } else for (let i = 0; i < n * n; i++) schaum[i] = Math.max(schaum[i] * 0.8, s[i]);
    if (f < 0) continue;
    const b = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const o = j * n + i; const p = (f * n * n + o) * 4;
      aus[p] = b(h[o] / P.hoehe / 2 + 0.5);
      aus[p + 1] = b((h[j * n + ((i + 1) & m)] - h[j * n + ((i - 1) & m)]) / (2 * z) / P.steil / 2 + 0.5);
      aus[p + 2] = b((h[((j + 1) & m) * n + i] - h[((j - 1) & m) * n + i]) / (2 * z) / P.steil / 2 + 0.5);
      aus[p + 3] = b(schaum[o]);
    }
  }
  return aus;
}

/** Licht am Grund: viele Strahlen an der gewellten Oberfläche brechen und zählen, wo sie auftreffen */
export function rechneLicht() {
  const P = K; const { n, bilder, laenge } = P; const T = tafel(n); const B = puffer(n); const z = laenge / n; const m = n - 1;
  const A = spektrum(P, { saat: 23, wind: [1, 0.2], breit: 0.6, lmin: 0.34, lmax: 2.4, potenz: 1.75, g: 0.9 }); // langsamer als in echt: ruhiges Tanzen statt Flimmern
  const aus = new Uint8Array(n * n * bilder); let norm = 0; const S = 4; // S×S Strahlen je Punkt
  for (let f = 0; f < bilder; f++) {
    const h = feld(P, A, T, (f / bilder) * P.dauer, B).h;
    const gx = new Float32Array(n * n); const gz = new Float32Array(n * n); let sq = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i; gx[o] = h[j * n + ((i + 1) & m)] - h[j * n + ((i - 1) & m)]; gz[o] = h[((j + 1) & m) * n + i] - h[((j - 1) & m) * n + i]; sq += gx[o] ** 2 + gz[o] ** 2; }
    norm ||= 0.105 / Math.sqrt(sq / (n * n)) / z; // Ablenkung des Lichts am Grund im Mittel 10 cm
    const L = new Float32Array(n * n);
    for (let j = 0; j < n * S; j++) for (let i = 0; i < n * S; i++) {
      const x = (i + 0.5) / S; const y = (j + 0.5) / S; const i0 = Math.floor(x); const j0 = Math.floor(y); const p = x - i0; const q = y - j0; const a = (j0 & m) * n; const b = ((j0 + 1) & m) * n; const c = i0 & m; const d = (i0 + 1) & m;
      const g = (F) => (F[a + c] * (1 - p) + F[a + d] * p) * (1 - q) + (F[b + c] * (1 - p) + F[b + d] * p) * q;
      const u = x - g(gx) * norm; const v = y - g(gz) * norm; const iu = Math.floor(u); const iv = Math.floor(v); const pu = u - iu; const pv = v - iv; const k = 1 / (S * S); const y0 = (iv & m) * n; const y1 = ((iv + 1) & m) * n; const x0 = iu & m; const x1 = (iu + 1) & m;
      L[y0 + x0] += (1 - pu) * (1 - pv) * k; L[y0 + x1] += pu * (1 - pv) * k; L[y1 + x0] += (1 - pu) * pv * k; L[y1 + x1] += pu * pv * k;
    }
    for (let i = 0; i < n * n; i++) aus[f * n * n + i] = Math.min(255, Math.round(L[i] * 64)); // 1,0 (Mittel) = 64
  }
  return aus;
}
