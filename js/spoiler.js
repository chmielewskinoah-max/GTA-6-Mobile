import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SPOILERS } from './tuning.js';
import { rbox, sideExtrude } from './carkit.js';

// Nachgerüstete Spoiler (Werkstatt). Sie sitzen auf dem wirklichen Blech: Das Heck wird einmal je Modell von oben
// abgetastet, daraus ergeben sich Heckkante und Standplatz der Stützen. Modelle mit fest eingebautem Serienflügel
// haben dafür eine Karosserie ohne ihn (ohneFluegel, cars.js) – sonst säßen zwei Flügel übereinander.

const DZ = 0.02;                // Raster (m)
const DX = 0.03;
const TIEFE = 1.3;              // so weit nach vorn wird abgetastet
const CARBON = '#1b1c1f';

/** Flacher Bogen a + b·x² (b ≥ min) durch f(x), Ausreißer (Auspuff, Ecken) bleiben außen vor. */
function bogen(f, halb, min = -Infinity) {
  let P = Array.from({ length: 13 }, (_, i) => [((halb * i) / 12) ** 2, f((halb * i) / 12)]);
  let a = 0; let b = 0;
  for (let lauf = 0; lauf < 3; lauf++) {
    const n = P.length; let q = 0; let qq = 0; let y = 0; let yq = 0;
    for (const [u, v] of P) { q += u; qq += u * u; y += v; yq += u * v; }
    const d = n * qq - q * q;
    b = Math.max(min, d > 1e-9 ? (n * yq - q * y) / d : 0);
    a = (y - b * q) / n;
    const fehler = P.map(([u, v]) => Math.abs(a + b * u - v)).sort((m, k) => m - k);
    const grenze = Math.max(0.012, fehler[Math.floor(n * 0.6)] * 1.6);
    const gut = P.filter(([u, v]) => Math.abs(a + b * u - v) <= grenze);
    if (gut.length < 6) break;
    P = gut;
  }
  return (x) => a + b * x * x;
}

/** Heck von oben: höchste Stelle je Rasterpunkt, dazu ob dort Glas liegt. */
function heck(t) {
  const n = Math.ceil(t.width / 2 / DX) + 1;
  const m = Math.ceil(TIEFE / DZ) + 1;
  const z0 = -t.length / 2 - 0.06;
  const top = new Float32Array(n * m).fill(-1);
  const glas = new Uint8Array(n * m);
  const nimm = (geo, istGlas, dy = 0, dz = 0) => {
    if (!geo) return;
    const p = geo.attributes.position;
    const I = geo.index;
    const zahl = I ? I.count : p.count;
    for (let i = 0; i < zahl; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => (I ? I.getX(i + k) : i + k));
      const za = p.getZ(a) + dz; const zb = p.getZ(b) + dz; const zc = p.getZ(c) + dz;
      if (Math.min(za, zb, zc) > z0 + TIEFE) continue;
      const xa = p.getX(a); const xb = p.getX(b); const xc = p.getX(c);
      const det = (xb - xa) * (zc - za) - (xc - xa) * (zb - za);
      if (Math.abs(det) < 1e-9) continue;
      const ya = p.getY(a) + dy; const yb = p.getY(b) + dy; const yc = p.getY(c) + dy;
      const i0 = Math.max(0, Math.ceil(Math.min(xa, xb, xc) / DX)); const i1 = Math.min(n - 1, Math.floor(Math.max(xa, xb, xc) / DX));
      const j0 = Math.max(0, Math.ceil((Math.min(za, zb, zc) - z0) / DZ)); const j1 = Math.min(m - 1, Math.floor((Math.max(za, zb, zc) - z0) / DZ));
      for (let ix = i0; ix <= i1; ix++) for (let j = j0; j <= j1; j++) {
        const x = ix * DX; const z = z0 + j * DZ;
        const u = ((x - xa) * (zc - za) - (xc - xa) * (z - za)) / det;
        const v = ((xb - xa) * (z - za) - (x - xa) * (zb - za)) / det;
        if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
        const y = ya + u * (yb - ya) + v * (yc - ya);
        const q = ix * m + j;
        if (y > top[q]) { top[q] = y; glas[q] = istGlas ? 1 : 0; }
      }
    }
  };
  nimm(t.hi.paint, false);
  nimm(t.hi.trim, false);
  nimm(t.hi.light, false);
  nimm(t.hi.glass, true);
  if (t.klappe) nimm(t.klappe.geo, false, t.klappe.y, t.klappe.z);

  const y = (x, z) => {
    const i = Math.min(n - 1, Math.round(Math.abs(x) / DX)) * m;
    const f = Math.max(0, Math.min(m - 1.001, (z - z0) / DZ));
    const j = Math.floor(f);
    const a = top[i + j]; const b = top[i + j + 1];
    return a < 0 || b < 0 ? Math.max(a, b) : a + (b - a) * (f - j);
  };
  // Heckkante je Querschnitt: von hinten die erste Stelle über den Rückleuchten, die flach genug ist
  const unten = t.lamps.ty - 0.06;
  const kante = (x) => {
    for (let z = z0 + DZ; z < z0 + 0.7; z += DZ) {
      const h = y(x, z);
      if (h > unten && Math.abs(y(x, z + 0.06) - h) < 0.045) return z;
    }
    return z0 + 0.14;
  };
  // … geglättet als flacher Bogen (die Kante läuft außen nach vorn)
  const halb = t.width * 0.37;
  const e = bogen(kante, halb, 0);
  const a = e(0);
  // wo fängt vorn die Scheibe an?
  let scheibe = a + 1;
  for (let z = a + 0.06; z < z0 + TIEFE - DZ; z += DZ) {
    if (glas[Math.min(n - 1, Math.round(t.width * 0.24 / DX)) * m + Math.round((z - z0) / DZ)]) { scheibe = z; break; }
  }
  return { y, e, a, scheibe };
}

function farbig(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Abrisskante: Lippe, die der Heckkante folgt und nach außen ausläuft. */
function lippe(t, H) {
  const N = 24;
  const halb = t.width * 0.355;
  const [vorn, mitte, hinten] = [0.18, 0.08, 0.015].map((d) => bogen((x) => H.y(x, H.e(x) + d), halb));
  const ringe = [];
  for (let i = 0; i <= N; i++) {
    const x = -halb + (2 * halb * i) / N;
    const u = Math.abs(x) / halb;
    const hoch = 0.058 * (1 - 0.8 * u ** 5);
    const e = H.e(x);
    ringe.push([[x, vorn(x) - 0.014, e + 0.18], [x, mitte(x) + hoch * 0.3, e + 0.08], [x, hinten(x) + hoch, e - 0.018], [x, hinten(x) + hoch - 0.014, e - 0.024], [x, hinten(x) - 0.035, e + 0.014]]);
  }
  // Ober- und Rückseite je Streifen mit gemeinsamen Ecken (weicher Verlauf quer, klare Kante hinten), dazu die Enden
  const teile = [];
  const flaeche = (P, I) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3));
    g.setIndex(I);
    g.computeVertexNormals();
    teile.push(g.toNonIndexed());
  };
  for (const [von, bis] of [[0, 2], [2, 3], [3, 4]]) {
    const m = bis - von + 1; const I = [];
    for (let i = 0; i < N; i++) for (let k = 0; k < m - 1; k++) { const q = i * m + k; I.push(q, q + m + 1, q + 1, q, q + m, q + m + 1); }
    flaeche(ringe.flatMap((R) => R.slice(von, bis + 1)), I);
  }
  flaeche(ringe[0], [0, 1, 2, 0, 2, 3, 0, 3, 4]);
  flaeche(ringe[N], [0, 2, 1, 0, 3, 2, 0, 4, 3]);
  return mergeGeometries(teile);
}

/** Flügelprofil quer zum Auto (Mitte y/z, Breite, Tiefe, Dicke, Anstellwinkel). */
function profil(y, z, breite, tiefe, dicke, winkel) {
  const P = [[0, 0], [0.05, 0.6], [0.2, 0.95], [0.45, 1], [0.75, 0.62], [1, 0.12], [1, 0], [0.5, -0.18], [0.12, -0.3]];
  const s = Math.sin(winkel); const c = Math.cos(winkel);
  return sideExtrude(P.map(([u, h]) => { const lz = tiefe / 2 - u * tiefe; const q = h * dicke; return [z + lz * c + q * s, y + q * c - lz * s]; }), breite);
}

function stuetze(x, y0, z0, y1, z1, tiefe) {
  // Seitenansicht als schräges Viereck, 28 mm dick
  return sideExtrude([[z0 - tiefe / 2, y0], [z0 + tiefe / 2, y0], [z1 + tiefe * 0.36, y1], [z1 - tiefe * 0.36, y1]], 0.028, x);
}

/**
 * Spoiler-Geometrie (Modellkoordinaten), t = Modell ohne Serienflügel.
 * Gibt { paint, trim } zurück: paint in Wagenfarbe, trim in Karbon-Schwarz.
 */
export function spoilerGeometry(t, stufe, color) {
  if (!stufe || !SPOILERS[stufe]) return null;
  const H = (t.heckform ||= heck(t));
  const W = t.width;
  const paint = [];
  const trim = [];
  if (stufe === 1) {
    paint.push(lippe(t, H));
  } else {
    const gt = stufe === 3;
    const tiefe = gt ? 0.36 : 0.28;
    // Stützen auf dem Blech zwischen Heckkante und Scheibe
    const zs = H.a + Math.min(gt ? 0.3 : 0.24, Math.max(0.08, (H.scheibe - H.a) * 0.5));
    const z = Math.max(H.a + tiefe * 0.36, zs - (gt ? 0.1 : 0.02));
    const x = W * (gt ? 0.22 : 0.27);
    const fuss = H.y(x, zs);
    let y = fuss + (gt ? 0.38 : 0.2);
    // immer mit Luft über dem Blech (steile Heckscheiben)
    for (let q = z - tiefe / 2; q <= z + tiefe / 2; q += 0.04) for (const f of [0, 0.2, 0.36]) y = Math.max(y, H.y(W * f, q) + 0.1);
    const breite = W * (gt ? 0.92 : 0.82);
    for (const s of [1, -1]) trim.push(stuetze(s * x, fuss - 0.03, zs, y + 0.004, z + 0.01, gt ? 0.13 : 0.15));
    (gt ? trim : paint).push(profil(y, z, breite, tiefe, 0.04, gt ? 0.13 : 0.1));
    if (gt) trim.push(profil(y + 0.085, z - tiefe / 2 + 0.01, breite, 0.1, 0.014, 0.42)); // zweites Element an der Hinterkante
    for (const s of [1, -1]) {
      const g = rbox(0.016, gt ? 0.21 : 0.1, tiefe * (gt ? 1.18 : 1.06), 0.006, 1);
      g.rotateX(gt ? 0.06 : 0.1);
      g.translate(s * (breite / 2 + 0.007), y + (gt ? 0.02 : 0.012), z - (gt ? 0.03 : 0));
      paint.push(g);
    }
  }
  const eins = (arr, hex) => (arr.length ? mergeGeometries(arr.map((g) => farbig(g, hex))) : null);
  return { paint: eins(paint, '#' + color.getHexString()), trim: eins(trim, CARBON) };
}
