import * as THREE from 'three';
import { imNebel } from './nebellicht.js';
import { RIMS, LOWERING } from './tuning.js';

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
