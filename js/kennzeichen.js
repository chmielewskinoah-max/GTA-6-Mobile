import * as THREE from 'three';

// Kennzeichen des (erfundenen) Staats Solmara: neun Schilder, jede Nummer wird aus geprägten Zeichen zusammengesetzt.
// Alle Schilder in der Nähe stecken in einem einzigen Netz (ein Zeichenaufruf); Bilder: tools/auto/kennzeichen_spiel.py.

/** Zeichen in der Reihenfolge des Bildes (8 × 5) mit ihrer Breite (in Zeichenhöhen). */
const FOLGE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-*';
const BREITE = [0.56, 0.5, 0.5, 0.5, 0.47, 0.46, 0.5, 0.5, 0.3, 0.48, 0.52, 0.45, 0.62, 0.52, 0.5, 0.49, 0.5, 0.51, 0.5, 0.5, 0.5, 0.54, 0.68, 0.54, 0.54, 0.49,
  0.5, 0.34, 0.5, 0.5, 0.52, 0.5, 0.5, 0.48, 0.5, 0.5, 0.3, 0.34];
const LEER = 0.24;       // Breite des Leerzeichens
const LUFT = 0.13;       // Abstand zwischen zwei Zeichen
export const MAX_ZEICHEN = 8;

const SILBER = '#d9dbdd';
const GELB = '#f5bd16';
const WEISS = '#f3f3ee';
const SCHWARZ = '#111214';

/**
 * Die Schilder (Maße in Schildhöhen, 0 = Oberkante): h = Zeichenhöhe, y = Mitte der Nummer, x = Mitte (1 = Schildmitte),
 * quer = Zeichen breiter, breit = Platz. art: L Buchstabe, D Ziffer. neu / alt: so oft an neuen bzw. alten Autos.
 */
export const SCHILDER = [
  { name: 'Mitternacht', farbe: SILBER, h: 305, y: 318, art: 'DLL DDDD', neu: 3 },
  { name: 'Klassik 63', farbe: GELB, h: 330, y: 344, quer: 1.12, art: 'LLL DDD', alt: 3 },
  { name: 'Nachtküste', farbe: WEISS, h: 280, y: 312, art: 'LLL DDDD', neu: 4 },
  { name: 'Weite Straßen', farbe: GELB, h: 310, y: 300, quer: 1.1, art: 'DDD LLL', neu: 1.5, alt: 2 },
  { name: 'Ozean', farbe: WEISS, h: 285, y: 306, art: 'LLD DLDD', neu: 4 },
  { name: 'Sterne', farbe: SILBER, h: 315, y: 320, quer: 1.2, art: null, neu: 1 },
  { name: 'Rostgelb 58', farbe: SCHWARZ, h: 330, y: 268, quer: 1.12, art: 'LL DDDD', alt: 3 },
  { name: 'Sonnenuntergang', farbe: SCHWARZ, h: 290, y: 306, quer: 1.05, art: 'DLL DDD', neu: 3 },
  { name: 'Truck', farbe: SCHWARZ, h: 300, y: 314, x: 664, quer: 1.05, breit: 860, art: 'LDD DDD' },
];
export const LKW_SCHILD = 8;

/** Wunschtexte, die im Verkehr vorkommen (Schild „Sterne“). */
const WUNSCH = ['SUNNY 1', 'NO RUSH', 'GOLDEN', 'BEACH 4', 'LUCKY 7', 'VROOM', 'MY TOY', 'WAVES', 'NITE OWL', 'FAST 1', 'COFFEE', 'PALMS', 'ROLLIN', 'SALTY', 'WHY NOT', 'ZOOM 2', 'OCEAN 9', 'BYE BYE', 'TAXED', 'WEEKEND'];

const rnd = Math.random;
const aus = (s) => s[(rnd() * s.length) | 0];
// ohne Selbstlaute (keine zufälligen Wörter); in Deutschland verbotene Buchstabenpaare kommen auch hier nicht vor
const VERBOTEN = /SS|NS|KZ|HJ|KKK/;

/** Zufällige Nummer, wie sie zu diesem Schild gehört. */
export function zufallsNummer(design) {
  const art = SCHILDER[design]?.art;
  if (!art) return aus(WUNSCH);
  for (;;) {
    const t = art.replace(/[LD]/g, (c) => (c === 'L' ? aus('BCDFGHJKLMNPRSTVWXZ') : aus('0123456789')));
    if (!VERBOTEN.test(t.replace(/[^A-Z]/g, ''))) return t;
  }
}

/** Zufälliges Schild für ein Auto (alte Autos tragen eher alte Schilder). */
export function zufallsDesign(alt = false) {
  const k = alt ? 'alt' : 'neu';
  let u = rnd() * SCHILDER.reduce((s, d) => s + (d[k] || 0), 0);
  for (let i = 0; i < SCHILDER.length; i++) if ((u -= SCHILDER[i][k] || 0) < 0) return i;
  return 0;
}

/** Eingabe auf erlaubte Zeichen kürzen (Großbuchstaben, Ziffern, Bindestrich, Stern, Leerzeichen). */
export function saubereNummer(text) {
  return String(text ?? '').toUpperCase().replace(/[^A-Z0-9 *-]/g, '').replace(/ {2,}/g, ' ').slice(0, MAX_ZEICHEN);
}

/** Lage der Zeichen: [{ i: Nummer im Bild, x: linke Kante in Schildhöhen }], f = Breite einer Zeichenhöhe. */
function setze(design, text) {
  const S = SCHILDER[design];
  const B = [...text].map((c) => (c === ' ' ? LEER : BREITE[FOLGE.indexOf(c)]));
  const w = B.reduce((a, b) => a + b, 0) + LUFT * Math.max(0, B.length - 1);
  const f = Math.min(S.h * (S.quer || 1), (S.breit || 980) / Math.max(w, 0.1)) / 600;
  let x = (S.x || 600) / 600 - (w * f) / 2;
  const L = [];
  [...text].forEach((c, k) => {
    L.push({ i: c === ' ' ? -1 : FOLGE.indexOf(c), x });
    x += (B[k] + LUFT) * f;
  });
  return { L, f };
}

/** Fertiger Satz für die Grafikkarte: Schild, Nummer und Lage der Zeichen. */
export function satz(design, text) {
  design = SCHILDER[design] ? design : 0;
  text = saubereNummer(text).trim();
  const { L, f } = setze(design, text);
  const d = new Float32Array(20);
  d[0] = design;
  d[1] = f;
  for (let k = 0; k < MAX_ZEICHEN; k++) {
    d[4 + k] = L[k] ? L[k].i : -1;
    d[12 + k] = L[k] ? L[k].x - (LUFT / 2) * f : 9;
  }
  return { design, text, d };
}

/** Zufälliges Kennzeichen für ein Auto des Verkehrs. */
export function zufallsSatz(t) {
  const design = zufallsDesign(!!t?.rost);
  return satz(design, zufallsNummer(design));
}

// ---------------------------------------------------------------- Wo sitzt das Schild?

const HOEHE = 0.1525; // Schild 30,5 × 15,25 cm
// y, z: Mitte des Schilds, kipp: Neigung (rad, oben nach vorn), k: Größe; vorn: Schild auch an der Front
const SITZ = {
  'Valtora Fiamma': { y: 0.7, z: -2.325 },
  'Ardenza Saetta': { y: 0.44, z: -2.495 },
  'Vossberg Sprint RS': { y: 0.67, z: -2.305 },
  'Ashcombe Apex R': { y: 0.52, z: -2.396 },
  'Lamarque Orage': { y: 0.565, z: -2.3 },
  'Ardenza Vulcano': { y: 0.48, z: -2.585 },
  'Frencini Astado': { y: 0.69, z: -2.58 },
  'Frencini Astado GT': { y: 0.69, z: -2.352 },
  'Harlan Dustcrown': { y: 0.455, z: -2.965, vorn: { y: 0.43, z: 2.965 } },
  'Nerevo Abisso': { y: 0.28, z: -2.28, k: 0.8 },
  'Kolbrand Turmalin': { y: 0.585, z: -2.134, kipp: 0.1 },
  'Perihel Komet GT': { y: 0.55, z: -2.385 },
  'Perihel Komet GT RS': { y: 0.55, z: -2.385 },
};

const _r = new THREE.Matrix4();
const _s = new THREE.Matrix4();
/** Matrix eines Schilds im Fahrzeug: S = { x, y, z, kipp, k }, hinten = nach hinten gerichtet. */
export function lage(S, hinten) {
  const m = new THREE.Matrix4().makeTranslation(S.x || 0, S.y, S.z);
  if (hinten) m.multiply(_r.makeRotationY(Math.PI));
  m.multiply(_r.makeRotationX(-(S.kipp || 0)));
  const k = HOEHE * (S.k || 1);
  return m.multiply(_s.makeScale(k, k, k));
}

/** Schilder eines Modells als Matrizen im Wagen (hinten, eventuell vorn). */
export function sitzVon(t) {
  if (t.kzSitz) return t.kzSitz;
  const S = SITZ[t.name] || { y: 0.55, z: -t.length / 2 - 0.01 };
  t.kzSitz = [lage(S, true)];
  if (S.vorn) t.kzSitz.push(lage(S.vorn, false));
  return t.kzSitz;
}

/** Leere Schilder, die in den gebauten Modellen stecken (Farbe „schild“), entfernen – oder mit neu umfärben (Halter bleibt). */
export function ohneLeerschild(geo, farbe = [0.597, 0.604, 0.565], neu = null) {
  const c = geo.attributes.color;
  const I = geo.index;
  if (!c) return geo;
  const n = I ? I.count : c.count;
  const weg = (i) => { const k = I ? I.getX(i) : i; return Math.abs(c.getX(k) - farbe[0]) + Math.abs(c.getY(k) - farbe[1]) + Math.abs(c.getZ(k) - farbe[2]) < 0.012; };
  if (neu) {
    for (let i = 0; i < c.count; i++) if (Math.abs(c.getX(i) - farbe[0]) + Math.abs(c.getY(i) - farbe[1]) + Math.abs(c.getZ(i) - farbe[2]) < 0.012) c.setXYZ(i, ...neu);
    return geo;
  }
  const bleibt = [];
  for (let i = 0; i < n; i += 3) if (!(weg(i) && weg(i + 1) && weg(i + 2))) for (let e = 0; e < 3; e++) bleibt.push(I ? I.getX(i + e) : i + e);
  if (bleibt.length === n) return geo;
  geo.setIndex(bleibt);
  return I ? geo : geo.toNonIndexed(); // mit Index bleibt mit Index (Teile werden später zusammengefügt)
}

/** Kennzeichenleuchte: 1 = LED-Leiste (neutralweiß), 2 = zwei warme Lämpchen wie bei alten Autos. 0 = aus. */
export const lampenArt = (t) => (t.name === 'Harlan Dustcrown' ? 2 : 1);

// ---------------------------------------------------------------- Netz mit allen Schildern

const PLATZ = 110;   // Schilder gleichzeitig im Bild
const FEST_WEIT = 60; // Schilder stehender Lkw (m)

function form() {
  const r = 0.057;
  const s = new THREE.Shape();
  s.moveTo(-1 + r, -0.5).lineTo(1 - r, -0.5).absarc(1 - r, -0.5 + r, r, -Math.PI / 2, 0).lineTo(1, 0.5 - r).absarc(1 - r, 0.5 - r, r, 0, Math.PI / 2)
    .lineTo(-1 + r, 0.5).absarc(-1 + r, 0.5 - r, r, Math.PI / 2, Math.PI).lineTo(-1, -0.5 + r).absarc(-1 + r, -0.5 + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: false, curveSegments: 3 });
  g.deleteAttribute('uv');
  g.clearGroups();
  return g;
}

const bild = (datei, farbe) => {
  const t = new THREE.TextureLoader().load(`./img/${datei}`);
  t.flipY = false;
  t.anisotropy = 8;
  t.colorSpace = farbe ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
};

function stoff(uNacht) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.05 });
  const F = SCHILDER.map((s) => new THREE.Color(s.farbe));
  const U = {
    kzBild: { value: bild('schilder.webp', true) },
    kzNorm: { value: bild('schilder-n.png') },
    kzZeichen: { value: bild('zeichen.png') },
    kzFarbe: { value: F },
    kzMass: { value: SCHILDER.map((s) => new THREE.Vector2(s.h / 600, s.y / 600)) },
    kzNacht: uNacht,
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aS; attribute vec4 aZ1; attribute vec4 aZ2; attribute vec4 aX1; attribute vec4 aX2;
varying vec4 kzS; varying vec4 kzZ1; varying vec4 kzZ2; varying vec4 kzX1; varying vec4 kzX2; varying vec2 kzP; varying vec3 kzTx; varying vec3 kzTy;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  kzS = aS; kzZ1 = aZ1; kzZ2 = aZ2; kzX1 = aX1; kzX2 = aX2; kzP = vec2(position.x + 1.0, 0.5 - position.y);
  { mat3 kzM = mat3(instanceMatrix); kzTx = normalize(normalMatrix * kzM[0]); kzTy = normalize(normalMatrix * kzM[1]); }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D kzBild; uniform sampler2D kzNorm; uniform sampler2D kzZeichen; uniform vec3 kzFarbe[9]; uniform vec2 kzMass[9]; uniform float kzNacht;
varying vec4 kzS; varying vec4 kzZ1; varying vec4 kzZ2; varying vec4 kzX1; varying vec4 kzX2; varying vec2 kzP; varying vec3 kzTx; varying vec3 kzTy;`)
      .replace('#include <map_fragment>', `
  int kzD = clamp(int(kzS.x + 0.5), 0, 8);
  vec2 kzA = (vec2(mod(float(kzD), 3.0), floor(float(kzD) / 3.0)) + vec2(0.015625, 0.03125) + clamp(kzP * vec2(0.5, 1.0), 0.0, 1.0) * vec2(0.96875, 0.9375)) / 3.0;
  vec3 kzN = texture2D(kzNorm, kzA).rgb;
  diffuseColor.rgb = texture2D(kzBild, kzA).rgb;
  vec2 kzB = kzN.rg * 2.0 - 1.0;
  {
    // welches Zeichen liegt hier? (kzX: linke Grenzen, aufsteigend)
    vec4 e = vec4(1.0);
    float n = dot(step(kzX1, vec4(kzP.x)), e) + dot(step(kzX2, vec4(kzP.x)), e) - 1.0;
    if (n > -0.5) {
      bool zwei = n > 3.5;
      vec4 w = 1.0 - step(0.5, abs(vec4(0.0, 1.0, 2.0, 3.0) - (zwei ? n - 4.0 : n)));
      float z = floor(dot(zwei ? kzZ2 : kzZ1, w) + 0.5);
      vec2 k = kzMass[kzD];
      vec2 g = vec2((kzP.x - dot(zwei ? kzX2 : kzX1, w)) / kzS.y - ${(LUFT / 2).toFixed(4)}, (kzP.y - k.y) / k.x + 0.5);
      vec2 q = vec2((g.x + 0.2) * 0.923077, (g.y + 0.15) / 1.3);
      vec2 gx = dFdx(kzP) / vec2(kzS.y, k.x) * vec2(0.115385, 0.153846);
      vec2 gy = dFdy(kzP) / vec2(kzS.y, k.x) * vec2(0.115385, 0.153846);
      if (z > -0.5 && q.y > 0.01 && q.y < 0.99) {
        vec3 t = textureGrad(kzZeichen, (vec2(mod(z, 8.0), floor(z / 8.0)) + vec2(clamp(q.x, 0.01, 0.99), q.y)) / vec2(8.0, 5.0), gx, gy).rgb;
        float px = max(length(vec2(length(gx * vec2(8.667, 6.5)), length(gy * vec2(8.667, 6.5)))) * 0.7, 0.004);
        float da = clamp((t.b - 0.5) * 0.2 / px + 0.5, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, kzFarbe[kzD], da * (1.0 - kzN.b));
        kzB += t.rg * 2.0 - 1.0;
      }
    }
  }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize(normal * sqrt(max(0.05, 1.0 - dot(kzB, kzB))) + (kzTx * kzB.x + kzTy * kzB.y));`)
      // Kennzeichenleuchte: versteckt über der Oberkante, Licht fällt schräg auf Blech und geprägte Zeichen (kzS.z: 1 LED, 2 warm)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if (kzS.z > 0.5) {
    bool warm = kzS.z > 1.5;
    float h = warm ? 0.42 : 0.27;
    vec3 n = normalize(vec3(kzB.x, kzB.y, 0.8));
    float l = 0.0;
    if (warm) {
      for (int i = 0; i < 2; i++) {
        vec3 d = vec3((i == 0 ? 0.52 : 1.48) - kzP.x, kzP.y + 0.07, h);
        float r = length(d);
        l += pow(h / r, 2.2) * max(0.0, dot(n, d / r)) * 1.25;
      }
    } else {
      vec3 d = vec3(clamp(kzP.x, 0.3, 1.7) - kzP.x, kzP.y + 0.07, h);
      float r = length(d);
      l = pow(h / r, 1.7) * max(0.0, dot(n, d / r)) * 1.35;
    }
    vec3 f = warm ? vec3(1.0, 0.80, 0.52) : vec3(1.0, 0.95, 0.86);
    totalEmissiveRadiance += (diffuseColor.rgb + 0.02) * f * (l * 4.6 + 0.10) * kzNacht;
  }`);
  };
  m.customProgramCacheKey = () => 'kennzeichen';
  return m;
}

const _m = new THREE.Matrix4();
const _w = new THREE.Matrix4();
const _k = new THREE.Vector3();

/** Streulicht auf dem Blech rund ums Schild: hellt auf, was dort ist. Nach oben nichts – dort verdeckt die Kante die Leuchte. */
function streulicht(form, uNacht) {
  const q = new THREE.PlaneGeometry(4.4, 3.2).translate(0, -0.25, 0.02);
  q.setAttribute('aS', form.attributes.aS);
  const m = new THREE.ShaderMaterial({
    uniforms: { kzNacht: uNacht }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `attribute vec4 aS; varying vec2 vP; varying float vArt;
void main() {
  vP = position.xy; vArt = aS.z;
  vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  p.xyz *= 1.0 - 0.06 / max(0.3, length(p.xyz)); // ein Stück zur Kamera, damit das Blech nicht hindurchsticht
  gl_Position = aS.z > 0.5 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0);
}`,
    fragmentShader: `uniform float kzNacht; varying vec2 vP; varying float vArt;
void main() {
  if (abs(vP.x) < 1.0 && abs(vP.y) < 0.5) discard; // das Schild selbst leuchtet schon richtig
  bool warm = vArt > 1.5;
  vec2 a = max(abs(vP) - vec2(1.0, 0.5), 0.0);
  float d = length(a * vec2(1.0, vP.y > 0.0 ? 1.6 : 1.5));
  vec2 p = vec2(vP.x + 1.0, 0.5 - vP.y);
  float h = warm ? 0.42 : 0.27; float e = 0.0;
  if (warm) { for (int i = 0; i < 2; i++) { float r = length(vec3((i == 0 ? 0.52 : 1.48) - p.x, p.y + 0.07, h)); e += pow(h / r, 3.0); } }
  else { float r = length(vec3(clamp(p.x, 0.3, 1.7) - p.x, p.y + 0.07, h)); e = pow(h / r, 2.4); }
  float k = e * smoothstep(-0.12, 0.1, p.y) * smoothstep(1.1, 0.1, d) * 0.55;
  gl_FragColor = vec4((warm ? vec3(1.0, 0.72, 0.42) : vec3(1.0, 0.95, 0.88)) * (k * kzNacht), 1.0);
}`,
  });
  return { q, m };
}

export class Schilder {
  constructor(scene) {
    this.nacht = { value: 0 };
    const g = form();
    this.daten = new THREE.InstancedInterleavedBuffer(new Float32Array(PLATZ * 20), 20);
    this.daten.setUsage(THREE.DynamicDrawUsage);
    for (const [k, n] of [['aS', 0], ['aZ1', 4], ['aZ2', 8], ['aX1', 12], ['aX2', 16]]) g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.daten, 4, n));
    const m = this.netz = new THREE.InstancedMesh(g, stoff(this.nacht), PLATZ);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = false;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    m.userData.vehicle = true; // auch in den Werkstatt-Hallen zeichnen
    m.count = 0;
    scene.add(m);
    const S = streulicht(g, this.nacht);
    const o = this.streu = new THREE.InstancedMesh(S.q, S.m, PLATZ);
    o.instanceMatrix = m.instanceMatrix;
    o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 1; o.visible = false;
    o.userData.vehicle = true;
    scene.add(o);
    this.n = 0;
    this.feste = []; // Schilder stehender Lkw: { m: Matrix, d: Satz }
  }

  beginne() {
    this.n = 0;
  }

  /** Ein Schild mit Weltmatrix m (Matrix4). */
  setze(m, d, licht) {
    if (this.n >= PLATZ) return;
    m.toArray(this.netz.instanceMatrix.array, this.n * 16);
    const o = this.n * 20;
    this.daten.array.set(d.d, o);
    this.daten.array[o + 2] = licht; // Leuchtenart, 0 = aus
    this.n++;
  }

  /** Alle Schilder eines Autos; wagen = Matrix der Karosserie. */
  dazu(t, c, wagen, licht) {
    if (!c.kz) return;
    sitzVon(t).forEach((s, i) => this.setze(_w.multiplyMatrices(wagen, s), c.kz, licht && i === 0 ? lampenArt(t) : 0)); // Leuchte nur hinten
  }

  /** Stehendes Fahrzeug (Lkw): Schild fest in der Welt. */
  fest(m, d) {
    this.feste.push({ m, d });
  }

  packe(cam, nacht) {
    for (const f of this.feste) if (_k.setFromMatrixPosition(f.m).distanceToSquared(cam) < FEST_WEIT * FEST_WEIT) this.setze(f.m, f.d, 0);
    this.nacht.value = nacht;
    const M = this.netz;
    M.count = this.n;
    M.visible = this.n > 0;
    this.streu.count = this.n;
    this.streu.visible = this.n > 0 && nacht > 0.02;
    if (!this.n) return;
    for (const [a, n] of [[M.instanceMatrix, 16], [this.daten, 20]]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * n);
      a.needsUpdate = true;
    }
  }
}

/** Matrix aus einem Zahlenfeld (für die gepackten Autos). */
export const ausFeld = (a, o) => _m.fromArray(a, o);

// ---------------------------------------------------------------- Bild für die Menüs

const lade = (u) => new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nein; i.src = u; });
let bilder = null;
const holBilder = () => (bilder ||= Promise.all(['schilder.webp', 'zeichen.png'].map((d) => lade(`./img/${d}`))).then(([s, z]) => {
  // Zeichen als Maske (Deckkraft aus dem Abstand zum Rand)
  const c = document.createElement('canvas');
  c.width = z.width; c.height = z.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(z, 0, 0);
  const D = g.getImageData(0, 0, c.width, c.height);
  const E = c.height / 5 / 1.3;
  for (let i = 0; i < D.data.length; i += 4) {
    const a = Math.max(0, Math.min(1, (D.data[i + 2] / 255 - 0.5) * 0.2 * E + 0.5));
    D.data[i] = D.data[i + 1] = D.data[i + 2] = 255;
    D.data[i + 3] = a * 255;
  }
  g.putImageData(D, 0, 0);
  return { s, maske: c, farben: new Map() };
}));

function gefaerbt(B, farbe) {
  let c = B.farben.get(farbe);
  if (!c) {
    c = document.createElement('canvas');
    c.width = B.maske.width; c.height = B.maske.height;
    const g = c.getContext('2d');
    g.drawImage(B.maske, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = farbe;
    g.fillRect(0, 0, c.width, c.height);
    B.farben.set(farbe, c);
  }
  return c;
}

/** Schild mit Nummer in ein <canvas> zeichnen (Werkstatt, Fahrzeug-Menü). */
export async function maleSchild(canvas, design, text) {
  const auftrag = (canvas.kzAuftrag = `${design}|${text}`);
  const B = await holBilder();
  if (canvas.kzAuftrag !== auftrag) return; // inzwischen etwas anderes gewünscht
  const S = SCHILDER[design] || SCHILDER[0];
  const W = canvas.width;
  const H = canvas.height;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.save();
  g.beginPath();
  g.roundRect?.(0, 0, W, H, H * 0.06);
  if (g.roundRect) g.clip();
  g.drawImage(B.s, (design % 3) * 512 + 8, Math.floor(design / 3) * 256 + 8, 496, 240, 0, 0, W, H);
  const z = gefaerbt(B, S.farbe);
  const cw = z.width / 8;
  const ch = z.height / 5;
  const { L, f } = setze(design, saubereNummer(text).trim());
  const h = (S.h / 600) * H;
  for (const { i, x } of L) {
    if (i < 0) continue;
    g.drawImage(z, (i % 8) * cw, Math.floor(i / 8) * ch, cw, ch, (x - 0.2 * f) * H, (S.y / 600) * H - h * 0.65, f * H * 1.08333, h * 1.3);
  }
  g.restore();
}
