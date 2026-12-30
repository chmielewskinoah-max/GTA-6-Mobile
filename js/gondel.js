import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, cyl } from './geom.js';
import { quads } from './liftstation.js';

// Fahrbetriebsmittel und Stützen der beiden Kuppelbahnen (Gondel, Sessel), in den Farben der Stationen:
//   Kabine: runde Ecken, weiße Wände, dunkle Schürze, getöntes Fensterband rundum, schmale rote Linie,
//           Polstersitze, Lichtleiste an der Decke, Skiköcher außen an den Türen.
//   Stütze: Betonsockel, Rohrschaft mit Flanschen, Leiter mit Rückenschutz auf der Talseite, Querhaupt,
//           Rollenbatterien und innen daneben je ein schmaler Wartungssteg längs zum Seil.
//
// Kabine: Ursprung an der Klemme, z = Fahrtrichtung, Tür auf der rechten Seite (lokal −x).

const WEISS = '#dde1e3';
const HELL = '#c2c7ca';
const GRAU = '#83898e';
const STAHL = '#a2a9ae';
const DUNKEL = '#4a5056';
const ANTHRAZIT = '#33383d';
const SCHWARZ = '#1f2225';
const ROT = '#b3222b';
const BETON = '#a7a39b';

const quader = (w, h, d, hex, x, y, z) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
const rohr = (pts, r, hex, n = 10, seg = 8) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, seg), hex);
const walze = (r, w, hex, seg = 16) => paint(new THREE.CylinderGeometry(r, r, w, seg).rotateZ(Math.PI / 2), hex);
/** gerader Stab zwischen zwei Punkten */
function stab(a, b, r, hex, seg = 6) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L)));
  return paint(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), hex);
}
/** Leuchtfläche (Farbe über Weiß, siehe stationMats) */
function leuchte(w, h, d, x, y, z) {
  const g = quader(w, h, d, '#ffffff', x, y, z);
  g.attributes.color.array.fill(7);
  return g;
}

// ---------------------------------------------------------------- Kabine

const YB = -5.1; // Unterkante
const TOR = 0.52; // halbe Türöffnung
const TOR_U = -4.94;
const TOR_O = -3.24;
/** Halbe Breite (x) und halbe Länge (z) je Höhe */
const FORM = [[-5.1, 0.78, 0.84], [-4.94, 0.9, 0.95], [-4.84, 0.93, 0.98], [-4.3, 0.95, 1.0], [-4.13, 0.95, 1.0], [-4.09, 0.95, 1.0], [-3.34, 0.9, 0.95], [-3.24, 0.89, 0.94], [-3.14, 0.87, 0.92]];
const halb = (y) => {
  let k = 0;
  while (k < FORM.length - 2 && y > FORM[k + 1][0]) k++;
  const [a, b] = [FORM[k], FORM[k + 1]];
  const t = (y - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};

/** Umriss mit runden Ecken (gegen den Uhrzeigersinn von oben), an der Türseite mit den beiden Türkanten. */
function umriss(hx, hz, r, seg) {
  const p = [];
  for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    if (sx < 0 && sz < 0) p.push([-hx, TOR], [-hx, -TOR]); // Türkanten auf der −x-Seite
    for (let k = 0; k <= seg; k++) {
      const a = (a0 + k / seg) * (Math.PI / 2);
      p.push([sx * (hx - r) + r * Math.cos(a), sz * (hz - r) + r * Math.sin(a)]);
    }
  }
  return p;
}

/** Wandring zwischen zwei Höhen, weiche Normalen an den Ecken; ohne = Türöffnung aussparen. */
function ring(y0, y1, hex, { r = 0.24, seg = 3, ohne = false, plus = 0, form = null } = {}) {
  const [a, b] = [y0, y1].map((y, k) => { const [hx, hz] = form ? form[k] : halb(y); return umriss(hx + plus, hz + plus, r, seg); });
  const n = a.length;
  const pos = [];
  const idx = [];
  for (let i = 0; i < n; i++) pos.push(a[i][0], y0, a[i][1], b[i][0], y1, b[i][1]);
  const tor = 2 * (seg + 1);
  for (let i = 0; i < n; i++) {
    if (ohne && i === tor) continue;
    const j = (i + 1) % n;
    idx.push(2 * i, 2 * i + 1, 2 * j + 1, 2 * i, 2 * j + 1, 2 * j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return paint(g, hex);
}

/** Deckel (waagrechte Fläche mit runden Ecken) */
function deckel(y, hx, hz, r, seg, hex, oben) {
  const p = umriss(hx, hz, r, seg);
  const q = [];
  for (let i = 0; i < p.length; i++) {
    const j = (i + 1) % p.length;
    const [a, b] = oben ? [p[j], p[i]] : [p[i], p[j]];
    q.push(0, y, 0, a[0], y, a[1], b[0], y, b[1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
  g.computeVertexNormals();
  return paint(g, hex);
}

/**
 * Kabine ohne Türblätter: { koerper, glas }. fern = einfache Form für die Strecke in der Ferne (dunkle
 * Scheiben, ohne Innenleben, glas = null).
 */
export function kabineGeo(fern = false) {
  const seg = fern ? 1 : 3;
  const o = { seg, ohne: !fern };
  const p = [
    ring(YB, TOR_U, ANTHRAZIT, { seg }),
    ring(TOR_U, -4.84, ANTHRAZIT, o),
    ring(-4.84, -4.3, WEISS, o),
    ring(-4.3, -4.13, WEISS, o),
    ring(-4.13, -4.09, ROT, o),
    ring(-3.34, TOR_O, WEISS, o),
    ring(TOR_O, -3.14, WEISS, { seg }),
    // Dach: dunkle Kante, flache Kuppel
    ring(-3.15, -3.08, ANTHRAZIT, { seg, form: [[0.92, 0.97], [0.92, 0.97]] }),
    ring(-3.08, -2.98, HELL, { seg, form: [[0.92, 0.97], [0.74, 0.79]] }),
    deckel(-2.98, 0.74, 0.79, 0.24, seg, HELL, true),
    deckel(YB, 0.78, 0.84, 0.24, seg, DUNKEL, false),
  ];
  if (fern) {
    p.push(ring(-4.09, -3.34, '#27323b', { seg }));
    p.push(stab([-0.3, -0.16, 0], [-0.56, -0.7, 0], 0.08, STAHL, 4), stab([-0.56, -0.7, 0], [-0.56, -2.25, 0], 0.08, STAHL, 4), stab([-0.56, -2.25, 0], [0, -2.86, 0], 0.08, STAHL, 4));
    p.push(quader(1.2, 0.1, 0.62, DUNKEL, 0, -2.9, 0));
    return { koerper: mergeGeometries(p), glas: null };
  }
  const glas = [ring(-4.09, -3.34, '#ffffff', { seg, ohne: true })];
  // Fensterpfosten an den Ecken der Stirnseiten und in der Mitte der Rückseite
  for (const z of [-1, 1]) for (const x of [-0.66, 0.66]) { const b = z * 0.03; p.push(quads([[[x - b, -4.09, z * 1.004], [x + b, -4.09, z * 1.004], [x + b, -3.34, z * 0.954], [x - b, -3.34, z * 0.954]]], ANTHRAZIT)); }
  for (const z of [-0.7, 0, 0.7]) p.push(quads([[[0.954, -4.09, z + 0.03], [0.954, -4.09, z - 0.03], [0.904, -3.34, z - 0.03], [0.904, -3.34, z + 0.03]]], ANTHRAZIT));
  // Rammleiste rundum (Gummi), Lüftungsschlitze unter dem Dach, Griffstangen und Rückstrahler an den Stirnseiten
  p.push(ring(-4.62, -4.54, SCHWARZ, { seg, ohne: true, plus: 0.012 }));
  for (const z of [-1, 1]) {
    for (const x of [-0.3, 0, 0.3]) p.push(quader(0.22, 0.022, 0.012, ANTHRAZIT, x, -3.21, z * 0.945));
    p.push(quader(0.5, 0.1, 0.012, HELL, 0, -4.4, z * 1.002));
    for (const x of [-0.6, 0.6]) p.push(quader(0.12, 0.05, 0.014, ROT, x, -4.72, z * 0.99));
  }
  // Türrahmen mit Laufschienen
  for (const s of [-1, 1]) p.push(quads([[[-0.975, TOR_U, s * TOR - 0.03], [-0.975, TOR_U, s * TOR + 0.03], [-0.93, TOR_O, s * TOR + 0.03], [-0.93, TOR_O, s * TOR - 0.03]]], ANTHRAZIT));
  p.push(quader(0.09, 0.07, 1.62, ANTHRAZIT, -0.95, TOR_O + 0.035, 0));
  p.push(quader(0.08, 0.04, 1.6, STAHL, -0.94, TOR_U - 0.02, 0));
  // Boden: Gummimatte
  p.push(deckel(-4.92, 0.87, 0.92, 0.24, seg, '#4d5257', true)); // folgt den runden Ecken
  p.push(quader(1.5, 0.012, 0.86, '#3c4145', -0.1, -4.914, 0));
  // Bänke an Front und Rückwand: Sockel, je vier Sitz- und Lehnenpolster
  for (const s of [-1, 1]) {
    p.push(quader(1.34, 0.34, 0.3, HELL, 0, -4.75, s * 0.79));
    for (let k = 0; k < 4; k++) {
      const x = -0.63 + k * 0.42;
      p.push(quader(0.39, 0.08, 0.42, '#565c63', x, -4.545, s * 0.71));
      p.push(paint(new THREE.BoxGeometry(0.39, 0.4, 0.06).rotateX(s * 0.1).translate(x, -4.29, s * 0.9), '#565c63'));
    }
    p.push(paint(new THREE.BoxGeometry(1.66, 0.035, 0.07).translate(0, -4.08, s * 0.9), ROT));
  }
  // Decke mit zwei Lichtleisten und Haltestange
  p.push(deckel(-3.18, 0.85, 0.9, 0.24, seg, '#e9ecee', false));
  for (const x of [-0.46, 0.46]) p.push(leuchte(0.07, 0.02, 1.3, x, -3.19, 0));
  p.push(stab([0, -3.26, -0.55], [0, -3.26, 0.55], 0.016, STAHL), stab([0, -3.18, -0.5], [0, -3.26, -0.5], 0.012, STAHL, 5), stab([0, -3.18, 0.5], [0, -3.26, 0.5], 0.012, STAHL, 5));
  // Gehänge: gebogener Arm außen an Rollen und Querhaupt vorbei, Tragrahmen auf vier Gummipuffern
  p.push(rohr([[-0.29, -0.14, 0], [-0.44, -0.32, 0], [-0.55, -0.62, 0], [-0.56, -1.0, 0], [-0.56, -2.0, 0], [-0.5, -2.34, 0], [-0.3, -2.6, 0], [-0.08, -2.72, 0], [0, -2.76, 0]], 0.075, HELL, 18));
  p.push(quader(0.3, 0.18, 0.24, STAHL, 0, -2.76, 0));
  for (const z of [-0.34, 0.34]) p.push(quader(1.16, 0.07, 0.09, STAHL, 0, -2.87, z));
  for (const x of [-0.12, 0.12]) p.push(quader(0.09, 0.06, 0.68, STAHL, x, -2.83, 0));
  for (const x of [-0.5, 0.5]) for (const z of [-0.34, 0.34]) p.push(cyl(0.055, 0.065, 0.1, 10, SCHWARZ).translate(x, -3.0, z));
  p.push(quader(0.2, 0.09, 0.3, DUNKEL, 0.5, -2.95, 0)); // Batterie der Innenbeleuchtung
  return { koerper: mergeGeometries(p), glas: mergeGeometries(glas) };
}

/** Ein Türblatt: { koerper, glas }. Mitte des Blatts im Ursprung, steht bei x = −1,0, y = −4,12; außen ein Skiköcher. */
export function kabinenTuerGeo() {
  const x = (y) => 1.0 - halb(y)[0] - 0.045;
  const hb = 0.258;
  const flach = (y0, y1, hex, dx = 0, b = hb) => quads([[[x(y0) - dx, y0 + 4.12, -b], [x(y0) - dx, y0 + 4.12, b], [x(y1) - dx, y1 + 4.12, b], [x(y1) - dx, y1 + 4.12, -b]]], hex);
  const p = [flach(-4.92, -4.84, ANTHRAZIT), flach(-4.84, -4.3, WEISS), flach(-4.3, -4.13, WEISS), flach(-4.13, -4.09, ROT), flach(-3.34, -3.26, WEISS)];
  // Rahmen um die Scheibe, Kanten des Blatts
  for (const s of [-1, 1]) p.push(quads([[[x(-4.92) - 0.012, -0.8, s * hb - 0.018], [x(-4.92) - 0.012, -0.8, s * hb + 0.018], [x(-4.3) - 0.012, -0.18, s * hb + 0.018], [x(-4.3) - 0.012, -0.18, s * hb - 0.018]], [[x(-4.3) - 0.012, -0.18, s * hb - 0.018], [x(-4.3) - 0.012, -0.18, s * hb + 0.018], [x(-3.26) - 0.012, 0.86, s * hb + 0.018], [x(-3.26) - 0.012, 0.86, s * hb - 0.018]]], ANTHRAZIT));
  p.push(flach(-4.62, -4.54, SCHWARZ, 0.008));
  // Skiköcher: Korb unten, Bügel mit Zinken oben
  const a = x(-4.72) - 0.075;
  p.push(quader(0.12, 0.05, 0.4, DUNKEL, a, -0.7, 0), quader(0.02, 0.12, 0.4, STAHL, a - 0.055, -0.62, 0));
  const b = x(-4.2) - 0.03;
  p.push(quader(0.03, 0.045, 0.4, STAHL, b, -0.02, 0));
  for (let k = 0; k < 5; k++) p.push(quader(0.09, 0.022, 0.018, SCHWARZ, b - 0.05, -0.02, -0.18 + k * 0.09));
  const glas = flach(-4.09, -3.34, '#ffffff');
  return { koerper: mergeGeometries(p), glas };
}

let stoff = null;
const innenLicht = { value: 0 };
export const setKabinenNacht = (n) => { innenLicht.value = n; };
/** Kabinenstoffe: Innenseiten bekommen nachts das warme Licht der Deckenleiste, außen nur einen Hauch Grundlicht. */
export function kabinenMats() {
  if (stoff) return stoff;
  const koerper = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.08, side: THREE.DoubleSide });
  koerper.onBeforeCompile = (sh) => {
    sh.uniforms.uInnen = innenLicht;
    sh.vertexShader = 'varying vec3 vOrt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvOrt = position;');
    sh.fragmentShader = 'uniform float uInnen;\nvarying vec3 vOrt;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	float kDrin = max(gl_FrontFacing ? 0.0 : 1.0, step(abs(vOrt.x), 0.86) * step(abs(vOrt.z), 0.93) * step(vOrt.y, -3.12)) * step(-4.98, vOrt.y); // Türblätter liegen um den Ursprung
	totalEmissiveRadiance += diffuseColor.rgb * (diffuseColor.r > 2.0 ? vec3(0.2, 0.18, 0.15) * (0.4 + 0.6 * uInnen) : vec3(1.0, 0.86, 0.66) * (0.05 + 0.02 * uInnen + kDrin * (0.05 + 0.3 * uInnen)));`);
  };
  koerper.customProgramCacheKey = () => 'kabine';
  const glas = new THREE.MeshStandardMaterial({ color: 0x18222a, roughness: 0.07, metalness: 0.45, transparent: true, opacity: 0.58, depthWrite: false, side: THREE.DoubleSide });
  const klar = new THREE.MeshStandardMaterial({ color: 0x9ec4d8, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
  return (stoff = { koerper, glas, klar });
}

// ---------------------------------------------------------------- Stützen

/** Seilrolle (Achse x): dunkler Gummi, helle Felge, Nabe; am Ende der Batterie rot. */
const rolle = (r, rot) => [walze(r, 0.11, SCHWARZ, 16), walze(r * 0.74, 0.14, rot ? ROT : '#dfe2e3', 12), walze(r * 0.24, 0.19, DUNKEL, 8)];

/** Körper mit vier Ecken links und rechts: [x, halbe Tiefe z, Unterkante, Oberkante]. */
function arm([xa, za, ua, oa], [xb, zb, ub, ob], hex) {
  const A = [[xa, ua, -za], [xa, ua, za], [xa, oa, za], [xa, oa, -za]];
  const B = [[xb, ub, -zb], [xb, ub, zb], [xb, ob, zb], [xb, ob, -zb]];
  const q = [[B[3], B[2], B[1], B[0]]];
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; q.push([A[i], A[n], B[n], B[i]]); }
  return quads(xb > xa ? q : q.map((v) => [...v].reverse()), hex);
}

/** Fuß des Schafts (Radius) – auch für die Kollision */
export const TURM_FUSS = { gondola: 1.25, chair: 0.8 };

/**
 * Stütze bis zur Seilhöhe H über dem Boden. wT / wB = Neigung des Seils tal- und bergseitig. −z = Talseite (Leiter).
 */
export function turmGeo(key, T, H, wT = 0, wB = 0) {
  const g2 = T.gauge / 2;
  const big = key === 'gondola';
  const m = big ? 1 : 0.68; // Maßstab der Querschnitte
  const rs = big ? 0.2 : 0.16;
  const nS = big ? 8 : 6;
  const pitch = rs * 2 + 0.1;
  const trainL = nS * pitch;
  const r0 = 0.98 * m;
  const r1 = 0.6 * m;
  const oben = H - (big ? 1.0 : 0.8); // Oberkante des Querhaupts
  const uk = oben - 1.0 * m; // Unterkante in der Mitte
  const y0 = 0.42; // Oberkante Sockel
  const rad = (y) => r0 + ((r1 - r0) * (y - y0)) / (uk - y0);
  const p = [];

  // ---------- Sockel mit Fußplatte, Rippen und Schrauben ----------
  p.push(cyl(1.62 * m, 1.72 * m, 3.0, 8, BETON).rotateY(Math.PI / 8).translate(0, -2.7, 0));
  p.push(cyl(1.48 * m, 1.62 * m, 0.12, 8, '#b5b1a9').rotateY(Math.PI / 8).translate(0, 0.3, 0));
  p.push(cyl(r0 + 0.32 * m, r0 + 0.32 * m, 0.1, 24, GRAU).translate(0, y0, 0));
  const nR = big ? 12 : 8;
  for (let k = 0; k < nR; k++) {
    const a = (k * 2 * Math.PI) / nR;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const P = (r, y, q) => [r * c - q * s, y, r * s + q * c];
    for (const q of [-0.025, 0.025]) p.push(quads([[P(r0 - 0.04, y0 + 0.1, q), P(r0 + 0.28 * m, y0 + 0.1, q), P(r0 + 0.28 * m, y0 + 0.2, q), P(r0 - 0.04, y0 + 0.66 * m, q)]], GRAU));
    p.push(quads([[P(r0 + 0.28 * m, y0 + 0.2, -0.025), P(r0 + 0.28 * m, y0 + 0.2, 0.025), P(r0 - 0.04, y0 + 0.66 * m, 0.025), P(r0 - 0.04, y0 + 0.66 * m, -0.025)]], GRAU));
    const b = a + Math.PI / nR;
    p.push(cyl(0.05 * m, 0.05 * m, 0.09, 6, DUNKEL).translate((r0 + 0.2 * m) * Math.cos(b), y0 + 0.1, (r0 + 0.2 * m) * Math.sin(b)));
  }

  // ---------- Schaft in Schüssen, dazwischen Flansche ----------
  const n = Math.max(1, Math.round((uk - y0) / 9));
  for (let k = 0; k < n; k++) {
    const a = y0 + ((uk - y0) * k) / n;
    const b = y0 + ((uk - y0) * (k + 1)) / n;
    p.push(paint(new THREE.CylinderGeometry(rad(b), rad(a), b - a, 20, 1, true).translate(0, (a + b) / 2, 0), HELL));
    if (k) for (const [dy, d] of [[-0.09, 0.09], [0.0, 0.09]]) p.push(cyl(rad(a) + d * m + 0.02, rad(a) + d * m + 0.02, 0.075, 20, GRAU).translate(0, a + dy, 0));
  }
  p.push(cyl(r1 + 0.05, r1 + 0.05, 0.1, 20, ROT).translate(0, uk - 1.0 * m, 0)); // rote Linie wie an den Stationen
  p.push(cyl(r1 + 0.16 * m, r1 + 0.1 * m, 0.34 * m, 20, GRAU).translate(0, uk - 0.34 * m, 0)); // Kragen
  // Kabelrohr auf der Bergseite, mit Schellen am Schaft
  p.push(stab([0, 0.6, rad(0.6) + 0.07], [0, uk, r1 + 0.07], 0.045, DUNKEL, 6));
  for (let y = 2.4; y < uk - 1; y += 3) p.push(quader(0.2, 0.06, 0.14, STAHL, 0, y, rad(y) + 0.03));
  p.push(quader(0.5 * m, 0.7 * m, 0.2, STAHL, 0, 1.9, rad(1.9) + 0.12), quader(0.42 * m, 0.03, 0.02, DUNKEL, 0, 1.96, rad(1.9) + 0.225)); // Schaltkasten

  // ---------- Leiter auf der Talseite: zwei Holme auf Haltern, Sprossen, Rückenschutz ----------
  const ab = 0.24; // Abstand der Leiter vom Schaft
  const zl = (y) => -(rad(Math.min(y, uk)) + ab);
  const lu = 1.15;
  const lo = oben + 1.0;
  const hb = 0.23;
  for (const s of [-1, 1]) {
    p.push(stab([s * hb, lu, zl(lu)], [s * hb, uk, zl(uk)], 0.03, STAHL, 6));
    p.push(stab([s * hb, uk - 0.02, zl(uk)], [s * hb, lo, zl(uk)], 0.03, STAHL, 6));
  }
  for (let y = lu + 0.15; y < oben + 0.1; y += 0.3) p.push(quader(2 * hb, 0.03, 0.035, STAHL, 0, y, zl(y)));
  for (let y = lu + 0.4; y < uk - 0.2; y += 2.1) for (const s of [-1, 1]) p.push(stab([s * hb, y, zl(y)], [s * hb * 0.75, y, zl(y) + ab + 0.06], 0.022, GRAU, 5));
  const kr = 0.36; // Rückenschutz: Ringe und drei Längsstreben
  const bogen = [-1.25, -0.63, 0, 0.63, 1.25].map((a) => [kr * Math.sin(a), -kr * Math.cos(a) * 1.1 - 0.12]);
  bogen.unshift([-hb, 0]);
  bogen.push([hb, 0]);
  const kE = oben - 0.4;
  const kN = Math.max(1, Math.round((kE - 3.2) / 1.15));
  const yk = (k) => 3.2 + ((kE - 3.2) * k) / kN;
  const Q = [];
  for (let k = 0; k <= kN; k++) {
    const y = yk(k);
    for (let i = 0; i < bogen.length - 1; i++) { const [a, b] = [bogen[i], bogen[i + 1]]; Q.push([[a[0], y - 0.03, zl(y) + a[1]], [b[0], y - 0.03, zl(y) + b[1]], [b[0], y + 0.03, zl(y) + b[1]], [a[0], y + 0.03, zl(y) + a[1]]]); }
    if (k < kN) for (const i of [1, 2, 3, 4, 5]) { const [x, z] = bogen[i]; const y1 = yk(k + 1); Q.push([[x - 0.02, y, zl(y) + z - 0.004], [x + 0.02, y, zl(y) + z - 0.004], [x + 0.02, y1, zl(y1) + z - 0.004], [x - 0.02, y1, zl(y1) + z - 0.004]]); }
  }
  p.push(quads(Q, STAHL));

  // ---------- Querhaupt: Kasten in der Mitte, nach außen schlanker ----------
  const xi = 0.95 * m; // Kasten in der Mitte
  const xa = g2 - 0.36;
  const ue = oben - 0.42 * m;
  p.push(quader(2 * xi, oben - uk, 1.0 * m, HELL, 0, (oben + uk) / 2, 0));
  p.push(quader(2 * xi + 0.1, 0.07, 1.0 * m + 0.1, GRAU, 0, oben + 0.02, 0));
  for (const s of [-1, 1]) {
    p.push(arm([s * xi, 0.44 * m, uk + 0.1 * m, oben], [s * xa, 0.27 * m, ue, oben], HELL));
    for (const z of [-1, 1]) p.push(quads([[[s * (xi + 0.12), uk + 0.26 * m, z * 0.446 * m], [s * (xa - 0.3), ue + 0.12 * m, z * 0.31 * m], [s * (xa - 0.3), oben - 0.1 * m, z * 0.31 * m], [s * (xi + 0.12), oben - 0.1 * m, z * 0.446 * m]]], GRAU)); // abgesetztes Feld
  }

  // ---------- Rollenbatterien, Fangbügel, Wartungsstege ----------
  const wm = (wT + wB) / 2;
  for (const sx of [-1, 1]) {
    const x = sx * g2;
    const xL = x - sx * 0.2; // Lagerbock innen neben den Rollen
    const yA = H - 2 * rs - 0.2;
    p.push(arm([xL - 0.09, 0.2 * m + 0.05, oben - 0.12, yA + 0.12], [xL + 0.09, 0.2 * m + 0.05, oben - 0.12, yA + 0.12], GRAU));
    p.push(walze(0.12, 0.42, DUNKEL, 12).translate(x - sx * 0.02, yA, 0));
    for (const [sz, w] of [[-1, wT], [1, wB]]) {
      const cs = Math.cos(w);
      const sn = Math.sin(w);
      // u = Weg am Seil ab Stützenmitte, q = Abstand senkrecht unter dem Seil
      const at = (g, u, q, dx = 0) => g.rotateX(-w).translate(x + dx, H + sz * u * sn - q * cs, sz * u * cs + q * sn);
      const L = trainL / 2;
      for (const o of [-0.115, 0.115]) {
        p.push(at(paint(new THREE.BoxGeometry(0.035, 0.16, L - 0.06), GRAU), L / 2 + 0.02, 2 * rs + 0.14, o)); // Hauptwippe
        for (let k = 0; k < nS / 2; k += 2) if (k + 1 < nS / 2) p.push(at(paint(new THREE.BoxGeometry(0.03, 0.13, pitch + 0.16), STAHL), pitch * (k + 1), rs + 0.05, o)); // Paarwippe
      }
      for (let k = 0; k < nS / 2; k++) for (const g of rolle(rs, k === nS / 2 - 1)) p.push(at(g, pitch * (k + 0.5), rs + 0.03));
      p.push(rohr([[x - sx * 0.15, H + sz * L * sn - 0.2, sz * L * cs], [x - sx * 0.16, H + sz * L * sn + 0.12, sz * L * cs], [x - sx * 0.06, H + sz * L * sn + 0.24, sz * L * cs]], 0.025, GRAU, 5, 5)); // Seilfänger
    }
    // Steg innen neben den Rollen, neigt sich mit dem Seil; Geländer auf der freien Seite
    const xs = x - sx * (big ? 0.72 : 0.62);
    const b = big ? 0.62 : 0.5;
    const l = trainL + 0.5;
    const teil = [
      paint(new THREE.BoxGeometry(b, 0.035, l).translate(0, 0, 0), DUNKEL),
      paint(new THREE.BoxGeometry(0.05, 0.12, l).translate(-b / 2, -0.03, 0), STAHL),
      paint(new THREE.BoxGeometry(0.05, 0.12, l).translate(b / 2, -0.03, 0), STAHL),
    ];
    const nP = 4;
    for (let k = 0; k <= nP; k++) teil.push(stab([-sx * b / 2, 0, -l / 2 + 0.05 + ((l - 0.1) * k) / nP], [-sx * b / 2, 1.0, -l / 2 + 0.05 + ((l - 0.1) * k) / nP], 0.022, STAHL, 5));
    for (const y of [0.52, 1.0]) teil.push(stab([-sx * b / 2, y, -l / 2 + 0.03], [-sx * b / 2, y, l / 2 - 0.03], 0.022, STAHL, 5));
    for (const g of teil) p.push(g.rotateX(-wm).translate(xs, oben + 0.1, 0));
    for (const z of [-0.36 * m, 0.36 * m]) p.push(quader(b, 0.1, 0.1, GRAU, xs, oben + 0.03, z * 0.6));
  }

  // ---------- Montagebock über dem Seil ----------
  const yM = H + (big ? 1.45 : 1.15);
  const rM = big ? 0.075 : 0.055;
  for (const s of [-1, 1]) {
    p.push(stab([s * xi * 0.8, oben, 0], [s * (g2 - 0.45), yM, 0], rM, GRAU, 8));
    p.push(quader(0.12, 0.2, 0.12, DUNKEL, s * g2, yM - 0.12, 0));
  }
  p.push(stab([-g2 - 0.18, yM, 0], [g2 + 0.18, yM, 0], rM * 1.15, GRAU, 8));
  p.push(stab([0, oben, 0], [0, yM, 0], rM * 0.8, GRAU, 8));
  return mergeGeometries(p);
}
