import * as THREE from 'three';
import { imNebel } from './nebellicht.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RIMS, SPOILERS, LOWERING } from './tuning.js';

// Sichtbare Werkstatt-Optik eines Autos (Lackart, Zweifarb-Dach, Felgen, Spoiler, Tieferlegung,
// Scheibentönung, Neon). Gebaut wird sie im eigenen Modell des Schadensmodells (damage.js,
// DamageVisual), das ein getuntes Auto statt der Instanzen bekommt.

/** Braucht diese Ausstattung ein eigenes Modell? (alles Serie: nein) */
export function lookActive(up) {
  if (!up) return false;
  return (up.finish && up.finish !== 'gloss') || !!up.roof || up.rims > 0 || !!up.rimColor
    || up.spoiler > 0 || up.lower > 0 || up.tint > 0 || !!up.neon;
}

/** Nur die Optik-Felder (Vergleich, ob sich etwas geändert hat). */
export function lookKey(up) {
  if (!lookActive(up)) return '';
  return [up.finish, up.roof, up.rims, up.rimColor, up.spoiler, up.lower, up.tint, up.neon].join('|');
}

/** Wie weit die Karosserie sichtbar tiefer kommt (Reifen tauchen höchstens etwas ins Radhaus). */
export function lowerDrop(t, up) {
  const d = LOWERING[up?.lower || 0]?.drop || 0;
  if (!d) return 0;
  const gap = t.body?.gap ?? 0.035;
  return Math.min(d, gap + 0.018);
}

/** Felgen-Stil für wheelGeometry (cars.js): Serien-Stil des Modells mit Design / Farbe überschrieben. */
export function rimStyle(t, up) {
  const base = t.wheelStyle || {};
  const R = RIMS[up?.rims || 0];
  const style = { ...base, ...(R?.style || {}) };
  if (up?.rimColor) {
    style.color = up.rimColor;
    if (base.hub && !R?.style) style.hub = up.rimColor;
  }
  return style;
}

// ---------------------------------------------------------------- Zweifarb-Dach

/** Ecken der Lackschicht, die zum Dach gehören (über der Gürtellinie, zwischen Front- und Heckscheibe). */
export function roofMask(t, orig, n) {
  const b = t.body;
  const mask = new Uint8Array(n);
  if (!b) return mask;
  const z0 = Math.min(b.ws, b.re) - 0.02;
  const z1 = Math.max(b.ws, b.re) + 0.02;
  const y0 = b.belt + 0.06;
  for (let i = 0; i < n; i++) {
    const y = orig[i * 3 + 1];
    const z = orig[i * 3 + 2];
    if (y > y0 && z > z0 && z < z1) mask[i] = 1;
  }
  return mask;
}

// ---------------------------------------------------------------- Spoiler

function colored(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function boxAt(w, h, d, x, y, z, rx = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  g.translate(x, y, z);
  return g;
}

/**
 * Spoiler-Geometrie (Modellkoordinaten). topAt(lz) = Höhe der Karosserie an der Stelle lz.
 * Gibt { paint, trim } zurück: paint in Wagenfarbe (Farbe kommt aus col), trim in Karbon-Schwarz.
 */
export function spoilerGeometry(t, kind, topAt, color) {
  if (!kind || !SPOILERS[kind]) return null;
  const W = t.width;
  const zr = -t.length / 2;
  const paint = [];
  const trim = [];
  const CARBON = '#1b1c1f';
  if (kind === 1) {
    // Abrisskante: flache Lippe auf der Heckkante
    const z = zr + 0.17;
    const y = topAt(z);
    paint.push(boxAt(W * 0.74, 0.04, 0.17, 0, y + 0.03, z, 0.28));
  } else if (kind === 2) {
    // Heckflügel auf zwei Stützen
    const z = zr + 0.3;
    const y = topAt(z);
    const h = 0.2;
    for (const s of [1, -1]) trim.push(boxAt(0.035, h, 0.11, s * W * 0.27, y + h / 2, z + 0.02, -0.12));
    paint.push(boxAt(W * 0.84, 0.03, 0.3, 0, y + h + 0.01, z, 0.12));
    for (const s of [1, -1]) paint.push(boxAt(0.02, 0.07, 0.3, s * W * 0.42, y + h + 0.02, z, 0.12));
  } else {
    // GT-Flügel: hoch, breit, mit Endplatten
    const z = zr + 0.24;
    const y = topAt(z + 0.12);
    const h = 0.36;
    for (const s of [1, -1]) trim.push(boxAt(0.03, h, 0.09, s * W * 0.22, y + h / 2, z + 0.1, -0.22));
    trim.push(boxAt(W * 0.96, 0.034, 0.36, 0, y + h + 0.02, z, 0.16));
    trim.push(boxAt(W * 0.9, 0.012, 0.06, 0, y + h + 0.09, z - 0.14, 0.5));
    for (const s of [1, -1]) paint.push(boxAt(0.022, 0.2, 0.42, s * W * 0.48, y + h + 0.02, z - 0.01, 0.1));
  }
  const merge = (arr, hex) => (arr.length ? mergeGeometries(arr.map((g) => colored(g, hex))) : null);
  return { paint: merge(paint, '#' + color.getHexString()), trim: merge(trim, CARBON) };
}

// ---------------------------------------------------------------- Neon

let glowTex = null;
/** Weicher, abgerundeter Lichtfleck (weiß, wird per Materialfarbe eingefärbt). */
function neonTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 64, 128);
  g.shadowColor = '#fff';
  g.shadowBlur = 22;
  g.fillStyle = '#fff';
  const r = 10;
  const x0 = 18; const y0 = 26; const w = 28; const h = 76;
  g.beginPath();
  g.moveTo(x0 + r, y0);
  g.arcTo(x0 + w, y0, x0 + w, y0 + h, r);
  g.arcTo(x0 + w, y0 + h, x0, y0 + h, r);
  g.arcTo(x0, y0 + h, x0, y0, r);
  g.arcTo(x0, y0, x0 + w, y0, r);
  g.closePath();
  for (let i = 0; i < 3; i++) g.fill();
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

/**
 * Unterbodenbeleuchtung: Lichtschein auf dem Boden + zwei Leuchtstäbe unter den Schwellern.
 * Gibt { group, glow, tubes, dispose } zurück; glow/tubes sind Materialien (Helligkeit je nach Tageszeit).
 */
export function neonGroup(t, hex) {
  const W = t.width;
  const L = t.length;
  const group = new THREE.Group();
  const col = new THREE.Color(hex);
  const glow = imNebel(new THREE.MeshBasicMaterial({
    map: neonTexture(), color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, toneMapped: false,
  }));
  const plane = new THREE.PlaneGeometry(W * 2.3, L * 1.6);
  plane.rotateX(-Math.PI / 2);
  const pm = new THREE.Mesh(plane, glow);
  pm.position.y = 0.025;
  pm.renderOrder = 2;
  group.add(pm);
  const tubes = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.6), toneMapped: false });
  const tube = new THREE.BoxGeometry(0.035, 0.03, L * 0.68);
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(tube, tubes);
    m.position.set(s * (W / 2 - 0.14), 0.12, 0);
    group.add(m);
  }
  return {
    group, glow, tubes,
    dispose() {
      plane.dispose();
      tube.dispose();
      glow.dispose();
      tubes.dispose();
    },
  };
}
