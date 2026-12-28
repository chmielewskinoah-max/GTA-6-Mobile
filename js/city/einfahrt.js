// Einfahrten der Grundstücke an der Panoramastraße: von der Terrasse bis genau an die Hinterkante des Gehwegs –
// auch wenn die Straße dort einen Bogen macht oder steigt. planEinfahrt rechnet die Fläche aus (auch für Gelände und
// Bodenabfrage), baueEinfahrt baut sie: Belag, Pflasterstreifen, Randsteine, Seitenmauern, an Abhängen eine Brüstung.

import { rgb, G } from './builder.js';

const GEHWEG = 2.6;   // Breite des Gehwegs (roads.js)
const GEH_Y = 0.075;  // seine Höhe über der Straßenlinie (LAYER_Y[2] + 0.035)
const SPALTEN = 8;
const RAND = 0.2;     // Randstein
const STEIN_H = 0.07;
const STEIN = { layer: G.stein[0], off: G.stein[1], plain: true, seed: 5, tint: rgb('#d6c9ad') }; // wie die Stützmauern der Terrassen

const lerp = (a, b, t) => a + (b - a) * t;
const klemm = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Abstand zur Straßenmitte (auf den Linienstücken) und Straßenhöhe dort; nur die Stützpunkte i0 … i1 */
function zurStrasse(road, x, z, i0, i1) {
  let d = Infinity; let y = 0; let hw = 5; let k = i0;
  for (let i = i0; i < i1; i++) {
    const ax = road.x[i]; const az = road.z[i]; const bx = road.x[i + 1] - ax; const bz = road.z[i + 1] - az;
    const t = klemm(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1));
    const e = Math.hypot(ax + bx * t - x, az + bz * t - z);
    if (e < d) { d = e; y = lerp(road.y[i], road.y[i + 1], t); hw = lerp(road.hw[i], road.hw[i + 1], t); k = i; }
  }
  return { d: d - hw, y, i: k };
}

/**
 * Fläche der Einfahrt. l: Grundstück { F, d, y }, u: Mitte, e: halbe Breite am Tor, E: halbe Breite am Gehweg.
 * Örtlich: k = −1 … 1 quer, t = 0 (Terrasse) … 1 (Gehweg).
 */
export function planEinfahrt(l, road, u, e, E) {
  const { F, d, y } = l;
  const c = road.closest(...F.p(u, -d / 2 - 4)).i;
  const i0 = Math.max(0, c - Math.ceil(30 / road.ds)); const i1 = Math.min(road.n - 1, c + Math.ceil(30 / road.ds));
  const nah = (x, z) => zurStrasse(road, x, z, i0, i1);
  const len = []; const hoch = [];
  for (let n = 0; n <= SPALTEN; n++) {
    const uu = u + lerp(-E, E, n / SPALTEN); const rest = (s) => nah(...F.p(uu, -d / 2 - s)).d - GEHWEG + 0.1;
    let b = 0.6; while (b < 15 && rest(b) > 0) b += 0.3;
    let a = b - 0.3; for (let q = 0; q < 8; q++) { const m = (a + b) / 2; if (rest(m) > 0) a = m; else b = m; }
    len.push(b); hoch.push(nah(...F.p(uu, -d / 2 - b)).y + GEH_Y - 0.008);
  }
  const an = (L, k) => { const f = klemm((k + 1) / 2) * SPALTEN; const n = Math.min(SPALTEN - 1, Math.floor(f)); return lerp(L[n], L[n + 1], f - n); };
  const breite = (t) => e + (E - e) * t * t;
  const h = (k, t) => { const s = t * t * (3 - 2 * t); return lerp(y + 0.02, an(hoch, k), lerp(t, s, 0.5)); };
  /** örtlicher Punkt [u, v] zu (k, t) */
  const ort = (k, t) => [u + k * breite(t), -d / 2 - an(len, k) * t];
  /** (k, t) zu örtlichem Punkt; außerhalb sind die Werte größer als 1 bzw. kleiner als 0 */
  const kt = (uu, v) => { let t = 0.5; let k = 0; for (let n = 0; n < 5; n++) { k = (uu - u) / breite(klemm(t)); t = (-d / 2 - v) / an(len, k); } return [k, t]; };
  const max = Math.max(...len);
  const mitte = F.p(u, -d / 2 - max / 2);
  return { u, e, E, len, max, h, ort, kt, nah, x: mitte[0], z: mitte[1], r: Math.max(E, max / 2) + 0.6, at: (uu, v) => { const [k, t] = kt(uu, v); return Math.abs(k) > 1 || t < 0 || t > 1 ? null : h(k, t); } };
}

/** Gelände an die Einfahrt anpassen: Hang abtragen, kleine Mulden auffüllen; die Straße selbst bleibt unberührt */
export function gelaendeEinfahrt(l, r) {
  const { F, d } = l; const SAUM = 4.2; const AUS = 5;
  const hw = r.E + SAUM; const hd = r.max / 2 + 1;
  return { x: r.x, z: r.z, r: Math.hypot(hw, hd) + AUS,
    form(x, z, h) {
      const dx = x - F.cx; const dz = z - F.cz; const u = dx * F.c + dz * F.s; const v = -dx * F.s + dz * F.c;
      const dist = Math.hypot(Math.max(0, Math.abs(u - r.u) - hw), Math.max(0, Math.abs(v + d / 2 + r.max / 2) - hd));
      if (dist >= AUS || v > -d / 2 + 1) return h;
      const w = r.nah(x, z).d - GEHWEG + 1.6; if (w <= 0) return h; // unter Fahrbahn und Gehweg nichts ändern
      const [k, t] = r.kt(u, v); const q = klemm(t);
      const ziel = r.h(klemm(k, -1, 1), q) - lerp(0.3, 0.14, q);
      const s = dist / AUS; let g = klemm(w) * (1 - s * s * (3 - 2 * s));
      if (ziel > h) g *= (1 - klemm((ziel - h - 0.8) / 0.8)) * klemm(1 - ((Math.abs(k) - 1) * r.E) / 1.5); // tiefe Abhänge nicht zuschütten: dort steht die Einfahrt auf Mauern
      return h + (ziel - h) * g;
    } };
}

export function baueEinfahrt(kit, l, r, farbe) {
  const { bag, B, colliders, H, V, tone, railCollider } = kit;
  const { F } = l;
  const P = (k, t, dy = 0) => { const o = r.ort(k, t); return V(F.p(o[0], o[1]), r.h(k, t) + dy); };
  const uv = (k, t) => { const o = r.ort(k, t); return [o[0] / 4, o[1] / 4]; };
  const m = r.len.reduce((a, b) => a + b, 0) / r.len.length; // mittlere Länge: Pflasterstreifen am Tor und am Gehweg
  const T = [0, 0.5 / m]; const n = Math.max(3, Math.round((m - 1) / 1.1)); for (let i = 1; i <= n; i++) T.push(lerp(0.5 / m, 1 - 0.45 / m, i / n)); T.push(1);
  B.at(r.x, r.z);
  const ks = 1 - RAND / r.e; // innerhalb der Randsteine
  for (let j = 0; j + 1 < T.length; j++) for (let i = 0; i < SPALTEN; i++) {
    const a = lerp(-ks, ks, i / SPALTEN); const b = lerp(-ks, ks, (i + 1) / SPALTEN); const s = T[j]; const t = T[j + 1]; const pflaster = j === 0 || j === T.length - 2;
    const z = pflaster ? 1.6 : 1;
    bag.quad(pflaster ? 'cCobble' : 'cApron', P(b, t), P(a, t), P(a, s), P(b, s), [...uv(b, t), ...uv(a, t), ...uv(a, s), ...uv(b, s)].map((q) => q * z));
  }
  for (const s of [-1, 1]) {
    const tief = T.map((t) => { const p = P(s, t); const o = F.p(r.ort(s, t)[0] + s * 0.6, r.ort(s, t)[1]); return p[1] - Math.min(H(p[0], p[2]), H(o[0], o[1])); });
    for (let j = 0; j + 1 < T.length; j++) {
      const a = T[j]; const b = T[j + 1];
      // Randstein: Oberseite, Innenkante, Außenseite; darunter die Mauer bis ins Gelände
      const q = [P(s * ks, a, STEIN_H), P(s * ks, b, STEIN_H), P(s, b, STEIN_H), P(s, a, STEIN_H)]; if (s > 0) q.reverse();
      bag.quad('cCurb', ...q);
      const w = [P(s * ks, a, -0.02), P(s * ks, a, STEIN_H), P(s * ks, b, STEIN_H), P(s * ks, b, -0.02)]; if (s < 0) w.reverse();
      bag.quad('cCurb', ...w);
      const A = P(s, a, STEIN_H); const C = P(s, b, STEIN_H); const ga = A[1] - Math.max(0.3, tief[j]) - 0.7; const gb = C[1] - Math.max(0.3, tief[j + 1]) - 0.7; const g = Math.min(ga, gb); const u = Math.min(A[1], C[1]) - 0.2; const e0 = s * (1 - 0.06 / r.E); const oben = tone(farbe, 1.12);
      const X = [A, [A[0], u, A[2]], [C[0], u, C[2]], C]; if (s < 0) X.reverse();
      B.quad('hP', ...X, oben);
      const M0 = P(e0, a); const M1 = P(e0, b); // Mauer etwas zurückgesetzt unter dem Randstein
      if (s > 0) B.wall([M1[0], M1[2]], [M0[0], M0[2]], g, u + 0.25, STEIN); else B.wall([M0[0], M0[2]], [M1[0], M1[2]], g, u + 0.25, STEIN);
      // Brüstung, wo es daneben hinuntergeht
      if (Math.max(tief[j], tief[j + 1]) < 0.9 || b > 0.999) continue;
      const D = 0.3 / r.e; const h = 0.72; const o = [P(s, a), P(s, b)]; const i = [P(s * (1 - D), a), P(s * (1 - D), b)]; const up = (p, y) => [p[0], p[1] + y, p[2]];
      const flaeche = (p1, p2, p3, p4, c) => { B.quad('hP', p1, p2, p3, p4, c); B.quad('hP', p2, p1, p4, p3, c); };
      flaeche(o[0], o[1], up(o[1], h), up(o[0], h), farbe); flaeche(i[0], i[1], up(i[1], h), up(i[0], h), farbe); flaeche(up(o[0], h), up(o[1], h), up(i[1], h), up(i[0], h), tone(farbe, 1.15));
      if (j === 0 || Math.max(tief[j - 1], tief[j]) < 0.9) flaeche(o[0], i[0], up(i[0], h), up(o[0], h), farbe);
      if (j + 3 > T.length - 1 || Math.max(tief[j + 1], tief[j + 2]) < 0.9) flaeche(o[1], i[1], up(i[1], h), up(o[1], h), farbe);
      const mi = (k) => [(o[k][0] + i[k][0]) / 2, (o[k][2] + i[k][2]) / 2]; railCollider(colliders, mi(0), mi(1), o[0][1], o[1][1], h, { hw: 0.15 });
    }
  }
}
