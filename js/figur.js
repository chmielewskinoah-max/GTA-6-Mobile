import * as THREE from 'three';
import { roomFill } from './character.js';

// Die realistische Spielfigur: Körper, Kopf, Haare und Kleidung aus eigenen Dateien (Ordner figur/).
//
// - *.fig  = kleines Binärformat („OCF1“): Länge + JSON-Kopf + gepackte Werte (16/8 Bit), wird hier entpackt
// - st_*   = Stoffe: je Bild drei Graustufen-Felder nebeneinander (Relief x, Relief y, Helligkeit)
// - Kleidung ist EIN Netz mit EINEM Material (Stoffe liegen als Schichten in einer Texturreihe),
//   dadurch kostet die ganze Figur nur sechs Zeichenaufrufe.
//
// Bewegt wird sie nicht hier, sondern über figrig.js (überträgt die Haltung des Spielgerüsts).

const DIR = 'figur/';
const F = 512; // Kantenlänge der Stoffbilder

// ---------------------------------------------------------------- Dateien

const TYPES = { uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, uint32: Uint32Array };
const files = new Map();

/** .fig laden und entpacken → { meta…, parts: { name: { n, attr: { … } } } } (bleibt im Speicher) */
export function loadFig(name) {
  if (!files.has(name)) {
    files.set(name, fetch(`${DIR}${name}.fig`).then((r) => {
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      return r.arrayBuffer();
    }).then(unpack).catch((e) => { files.delete(name); throw e; }));
  }
  return files.get(name);
}

function unpack(buf) {
  const len = new DataView(buf).getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len)));
  const at = 8 + len;
  const parts = {};
  for (const p of head.parts) {
    const attr = {};
    for (const [k, [off, type, size, count, lo, scale]] of Object.entries(p.attr)) {
      let a = new TYPES[type](buf, at + off, count);
      if (lo) { // Lage, Textur-Koordinaten, Verformungen: zurück in Kommazahlen
        const f = new Float32Array(count);
        for (let i = 0; i < count; i++) f[i] = lo[i % size] + a[i] * scale[i % size];
        a = f;
      }
      attr[k] = { a, size };
    }
    parts[p.name] = { n: p.n, attr };
  }
  return { ...head, parts };
}

const images = new Map();
function image(name) {
  if (!images.has(name)) {
    images.set(name, new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => { images.delete(name); no(new Error(name)); };
      i.src = `${DIR}${name}.webp`;
    }));
  }
  return images.get(name);
}

const texs = new Map();
async function texture(name, { srgb = false, format = null } = {}) {
  if (texs.has(name)) return texs.get(name);
  const t = new THREE.Texture(await image(name));
  if (texs.has(name)) return texs.get(name);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (format) t.format = format;
  t.anisotropy = 4;
  t.needsUpdate = true;
  texs.set(name, t);
  return t;
}

/** Stoffe eines Outfits als Texturreihe: Rot/Grün = Relief, Blau = Helligkeit (bunte Stoffe: eigene Schicht). */
async function fabricArray(names) {
  const list = await Promise.all(names.map((n) => image(`st_${n}`)));
  const data = new Uint8Array(F * F * 4 * names.length);
  const cv = document.createElement('canvas');
  cv.width = F * 3; cv.height = F;
  const g = cv.getContext('2d', { willReadFrequently: true });
  list.forEach((img, l) => {
    const color = img.width === img.height;
    g.clearRect(0, 0, F * 3, F);
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, F * 3, F).data;
    for (let y = 0; y < F; y++) {
      const row = (F - 1 - y) * F * 3 * 4; // Bildzeilen stehen auf dem Kopf
      let o = (l * F + y) * F * 4;
      for (let x = 0; x < F; x++, o += 4) {
        const i = row + x * 4;
        if (color) { data[o] = px[i]; data[o + 1] = px[i + 1]; data[o + 2] = px[i + 2]; }
        else { data[o] = px[i]; data[o + 1] = px[i + F * 4]; data[o + 2] = px[i + F * 8]; }
        data[o + 3] = 255;
      }
    }
  });
  const t = new THREE.DataArrayTexture(data, F, F, names.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- Materialien

// Aufhellung: das Umgebungslicht der Stadt ist kräftig gefärbt und schwach – auf Haut und Stoff wirkt
// das fleckig. Die Figur bekommt davon etwas mehr, aber in milderen Farben.
const SOFT = ['#include <lights_fragment_end>', `#include <lights_fragment_end>
  { vec3 alb = max(diffuseColor.rgb, vec3(.012)); vec3 irr = reflectedLight.indirectDiffuse / alb; reflectedLight.indirectDiffuse = mix(vec3(dot(irr, vec3(.3, .5, .2))), irr, .62) * alb * 1.55; }`];
// Glanz begrenzen: an den Umrissen blitzen sonst einzelne weiße Punkte auf
const EDGE = ['#include <opaque_fragment>', '{ float nv = smoothstep(0., .22, dot(normal, normalize(vViewPosition))); reflectedLight.directSpecular = min(reflectedLight.directSpecular * nv, vec3(.4)); reflectedLight.indirectSpecular = min(reflectedLight.indirectSpecular * nv, vec3(.25)); outgoingLight = totalEmissiveRadiance + reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular; }\n#include <opaque_fragment>'];
const ROOM = 'totalEmissiveRadiance += diffuseColor.rgb * uRoom * vec3(1.0, 0.94, 0.84);';
// Die Schattenkarte des Spiels ist für ein Gesicht zu grob (ein Punkt = 4 cm): Kopf und Haare werfen
// keinen Schatten auf sich selbst, der Schatten von Häusern, Bäumen und Autos fällt weiter darauf.
const NOSELF = ['#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias', 'getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias - .002')];
const patch = (src, ...pairs) => pairs.reduce((s, [a, b]) => s.replace(a, b), src);

/** Haut: weiches Licht an der Schattengrenze; am Kopf zusätzlich Brauen, Stoppeln und kurze Haare. */
function skinMaterial(tex, U, hair) {
  const m = new THREE.MeshStandardMaterial({ map: tex.c, normalMap: tex.n, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.52, metalness: 0 });
  m.customProgramCacheKey = () => (hair ? 'fig-kopf' : 'fig-haut'); // sonst teilen sich beide ein Programm
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uRoom: roomFill }, hair ? { uHair: { value: tex.h } } : {});
    if (hair) {
      sh.vertexShader = `attribute vec2 mask; varying vec2 vMask; varying vec3 vSoft;\n${patch(sh.vertexShader, ['#include <begin_vertex>', '#include <begin_vertex>\nvMask = mask;'], ['#include <skinnormal_vertex>', '#include <skinnormal_vertex>\nvSoft = normalMatrix * (skinMatrix * vec4(normalize(position - vec3(0., 1.655, .015)), 0.)).xyz;'])}`;
    }
    sh.fragmentShader = `uniform vec3 uTone; uniform float uRoom;\n${hair ? 'uniform sampler2D uHair; uniform vec3 uHairCol; uniform vec3 uBrowCol; varying vec2 vMask; varying vec3 vSoft;\n' : ''}${patch(sh.fragmentShader,
      ['#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb *= uTone;
${hair ? `  { float br = texture2D(uHair, vec2(vMapUv.x, vMapUv.y * .5 + .5)).r, st = texture2D(uHair, vec2(vMapUv.x, vMapUv.y * .5)).r;
    diffuseColor.rgb = mix(diffuseColor.rgb, uBrowCol, smoothstep(.04, .76, br) * .92);
    float d = clamp(vMask.x, 0., 1.7); float k = clamp(st * min(d, 1.) * 1.1 + d * d * .34, 0., .95); // Bart
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(uHairCol, uBrowCol, min(d, 1.) * .55), k);
    // Kopfhaar: erst einzelne Härchen auf der Haut, dann immer dichter, unter den langen Haaren ganz dunkel
    d = clamp(vMask.y, 0., 1.7); st = smoothstep(.08, .7, st); k = smoothstep(.08, 1.1, d) * .92; k = max(k, st * smoothstep(0., .45, d) * mix(.75, .97, k));
    vec3 hc = uHairCol * mix(.5, 1.15, st) * (1. - .55 * smoothstep(1.15, 1.7, d));
    diffuseColor.rgb *= pow(clamp(hc / max(diffuseColor.rgb, vec3(.004)), vec3(.004), vec3(4.)), vec3(k)); }` : ''}`],
      ...(hair ? [['#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ float d = clamp(vMask.x + vMask.y, 0., 1.); roughnessFactor = mix(roughnessFactor, .95, d); }']] : []), // Stoppeln glänzen nicht
      ['#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${ROOM}`],
      ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= .6;'],
      ...(hair ? [NOSELF] : []),
      SOFT,
      EDGE,
      ['#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        /float dotNL = saturate\( dot\( geometryNormal, directLight\.direction \) \);\s*vec3 irradiance = dotNL \* directLight\.color;/,
        `float rawNL = dot( ${hair ? 'normalize( geometryNormal + vSoft * .55 )' : 'geometryNormal'}, directLight.direction ); float dotNL = saturate( rawNL ); vec3 wr = vec3(.26, .15, .12); vec3 irradiance = saturate( (vec3(rawNL) + wr) / (1. + wr) ) * directLight.color;`)])}`;
  };
  return m;
}

/** Augen, Wimpern und Mundinnenraum in einem Netz (Bild: links Auge, rechts dunkel; Wimpern sind echte Härchen ohne Bild). */
function eyeMaterial(map, U) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.2, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uRoom: roomFill });
    sh.fragmentShader = `uniform vec3 uIris; uniform vec3 uLash; uniform float uRoom;\n${patch(sh.fragmentShader,
      ['#include <map_fragment>', `#include <map_fragment>
  { vec2 q = (vMapUv - vec2(.25, .5)) * vec2(4., 2.); float r = length(q), l = dot(diffuseColor.rgb, vec3(.33));
    if (vMapUv.x < .5) diffuseColor.rgb = mix(diffuseColor.rgb, uIris * l / .075, (1. - smoothstep(.31, .35, r)) * (1. - smoothstep(.35, .6, l)));
    else if (vMapUv.x < .8) diffuseColor = vec4(uLash, 1.); }`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = vMapUv.x < .5 ? .14 : .95;'],
      NOSELF,
      SOFT,
      ['#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${ROOM}`])}`;
  };
  return m;
}

/** Haare: Strähnen mit Glanz quer zur Faser; Deckung bleibt auch aus der Ferne erhalten. */
function hairMaterial(map, U) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.38, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.7 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uRoom: roomFill });
    sh.vertexShader = `attribute vec3 tan; attribute float ao; varying vec3 vTan; varying float vAo;\n${patch(sh.vertexShader, ['#include <begin_vertex>', '#include <begin_vertex>\nvTan = normalMatrix * tan; vAo = ao;'])}`;
    sh.fragmentShader = `uniform vec3 uHairCol; uniform float uRoom; varying vec3 vTan; varying float vAo; vec3 hairT; vec3 hairC; float hairS;\n${patch(sh.fragmentShader,
      ['#include <map_fragment>', `#include <map_fragment>
  { vec2 q = vMapUv * 1024.; vec2 a = dFdx(q), b = dFdy(q); float mip = max(0., .5 * log2(max(dot(a, a), dot(b, b)))); diffuseColor.a *= 1. + mip * .30; hairS = sampledDiffuseColor.g; hairT = normalize(vTan); diffuseColor.rgb *= uHairCol * vAo; }`],
      ['#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')], // Rückseiten nicht umdrehen, sonst steht am Umriss ein schwarzer Rand
      ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nhairC = diffuseColor.rgb;'],
      NOSELF,
      SOFT,
      ['#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${ROOM}`],
      ['#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );', `
    vec3 hH = normalize(directLight.direction + geometryViewDir); float sh_ = (hairS - .7) * .35; float t1 = dot(normalize(hairT + geometryNormal * (.06 + sh_)), hH), t2 = dot(normalize(hairT - geometryNormal * (.12 - sh_)), hH);
    float s1 = pow(sqrt(max(0., 1. - t1 * t1)), 70.), s2 = pow(sqrt(max(0., 1. - t2 * t2)), 14.); reflectedLight.directSpecular += irradiance * (s1 * .035 + s2 * .42 * hairC) * smoothstep(-.1, .4, dot(geometryNormal, directLight.direction));`)])}`;
  };
  return m;
}

const MAXM = 18; // so viele Stoffe/Farben kann ein Outfit haben
/** Kleidung: ein Material für alles, Farbe und Eigenschaften kommen je Stoff-Nummer aus Tabellen. */
function clothMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uRoom: roomFill });
    sh.vertexShader = `attribute vec4 stoff; uniform vec3 uFarbe[${MAXM}]; uniform vec4 uArt[${MAXM}]; uniform vec4 uLage[${MAXM}]; uniform vec3 uNaht[${MAXM}];
varying vec2 vU; varying vec3 vF; varying vec3 vNa; varying vec4 vA; varying vec4 vL; varying vec2 vAE;\n${patch(sh.vertexShader, ['#include <begin_vertex>', `#include <begin_vertex>
int mi = int(stoff.x + .5); vF = uFarbe[mi]; vA = uArt[mi]; vL = uLage[mi]; vNa = uNaht[mi]; vU = uv; vAE = vec2(stoff.y / 150., stoff.z / 5.);`])}`;
    sh.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray uStoffe; uniform float uRoom;
varying vec2 vU; varying vec3 vF; varying vec3 vNa; varying vec4 vA; varying vec4 vL; varying vec2 vAE;\n${patch(sh.fragmentShader,
      ['#include <map_fragment>', `
  vec4 sx = vL.x < -.5 ? vec4(.5, .5, 1., 1.) : texture(uStoffe, vec3(vU, floor(vL.x + .5)));
  diffuseColor.rgb = vF * vAE.x * (vL.y < -.5 ? vec3(pow(sx.b, 2.2)) : pow(texture(uStoffe, vec3(vU, floor(vL.y + .5))).rgb, vec3(2.2)));
  if (vL.z > .5) { float e = abs(vAE.y - vL.z); diffuseColor.rgb *= 1. - .16 * smoothstep(3.2, 0., e);
    diffuseColor.rgb = mix(diffuseColor.rgb, vNa, smoothstep(.9, .3, e) * smoothstep(.25, .4, abs(fract((vU.x + vU.y) * vL.w) - .5)) * .85); }`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = vA.x;'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor = vA.y;'],
      ['#include <normal_fragment_maps>', `
  if (vL.x > -.5) { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vU), s1 = dFdy(vU); vec3 a = cross(q1, normal), b = cross(normal, q0);
    vec3 T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float det = max(dot(T, T), dot(B, B)); float k = det == 0. ? 0. : inversesqrt(det);
    vec2 n2 = (sx.rg * 2. - 1.) * vA.w; normal = normalize(T * (k * n2.x) + B * (k * n2.y) + normal * sqrt(max(.05, 1. - dot(n2, n2)))); }`],
      ['#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${ROOM}`],
      ['#include <lights_fragment_end>', `${SOFT[1]}
  { float f = 1. + vA.z * 1.6 * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); reflectedLight.directDiffuse *= f; reflectedLight.indirectDiffuse *= f; }`])}`;
  };
  return m;
}

// ---------------------------------------------------------------- Auswahl

export const HAUT = [ // Farbton relativ zum gemalten Hautbild
  { name: 'Hell', ton: [1.12, 1.16, 1.2] }, { name: 'Natur', ton: [1, 1, 1] }, { name: 'Sonne', ton: [0.88, 0.82, 0.76] },
  { name: 'Oliv', ton: [0.76, 0.72, 0.62] }, { name: 'Braun', ton: [0.55, 0.47, 0.4] }, { name: 'Dunkel', ton: [0.33, 0.27, 0.23] },
];
export const FRISUREN = [['curls', 'Locken'], ['crop', 'Kurz mit Übergang'], ['flow', 'Mittellang'], ['slick', 'Nach hinten'], ['surf', 'Surfer'], ['buzz', 'Raspelkurz'], ['none', 'Glatze']];
export const HAARFARBEN = [['Schwarz', '#17100c'], ['Dunkelbraun', '#2a1c13'], ['Braun', '#4a321f'], ['Hellbraun', '#6b4a2c'], ['Dunkelblond', '#96703f'], ['Blond', '#c29a5c'], ['Rot', '#7c3f1e'], ['Grau', '#7d7b78']];
export const BAERTE = [['none', 'Glatt rasiert'], ['stubble', '3-Tage-Bart'], ['short', 'Kurzer Bart'], ['full', 'Vollbart'], ['goatee', 'Kinnbart'], ['tache', 'Schnurrbart']];
export const AUGEN = [['Braun', '#5c3e26'], ['Hellbraun', '#8a5f34'], ['Grün', '#4f6a3c'], ['Blau', '#3f6584'], ['Grau', '#68747a'], ['Dunkel', '#2c1d14']];
export const OUTFITS = [['laessig', 'Lässig'], ['street', 'Streetwear'], ['strand', 'Sommer und Strand'], ['leder', 'Lederjacke und Jeans'], ['schick', 'Schick'], ['oldmoney', 'Old Money']];
// Regler für Gesicht und Körper: [Schlüssel, Name, links, rechts, Stärke bei −1, Stärke bei +1]
export const GESICHT = [
  ['kiefer', 'Kiefer', 'schmal', 'breit', 1, 1.1], ['kinn', 'Kinn', 'klein', 'markant', 1, 1], ['wangen', 'Wangen', 'schmal', 'voll', 0.7, 1],
  ['nasebreit', 'Nase', 'schmal', 'breit', 1.2, 1.4], ['naselang', 'Nasenlänge', 'kurz', 'lang', 1.2, 1.2], ['lippen', 'Lippen', 'schmal', 'voll', 0.8, 1.5],
  ['augen', 'Augen', 'schmal', 'groß', 0.9, 1.1], ['brauen', 'Augenbrauen', 'tief', 'hoch', 1.1, 1.2],
];
export const KOERPER = [['kraft', 'Muskeln', 'schlank', 'kräftig', 2.6, 3], ['masse', 'Statur', 'schmal', 'breit', 1.3, 2.1]];
const STAERKE = Object.fromEntries([...GESICHT, ...KOERPER].map(([k, , , , a, b]) => [k, (w) => w * (w < 0 ? a : b)]));
export const START = { frisur: 'curls', haarfarbe: '#17100c', bart: 'none', haut: 1, augen: '#5c3e26', gesicht: {}, koerper: {}, outfit: 'laessig' };

// ---------------------------------------------------------------- Figur

const I4 = new THREE.Matrix4();
const BRUST = /^(upper|chest|neck|head|clav|shoulder)/; // Knochen, deren Dreiecke in der Ich-Sicht aus dem Stuhl fehlen

export class Figur extends THREE.Group {
  constructor(look = START) {
    super();
    this.look = { ...START, ...look };
    this.ready = false;
    this.froh = 0;      // Gesicht: 0 = ernst, 1 = glücklich
    this.frohZiel = 0;
    this.blinkT = 2;
    this.meshes = {};
    this.U = {
      uTone: { value: new THREE.Color(1, 1, 1) }, uHairCol: { value: new THREE.Color() }, uBrowCol: { value: new THREE.Color() }, uLash: { value: new THREE.Color() }, uIris: { value: new THREE.Color() },
    };
  }

  /** Alles für das aktuelle Aussehen laden und zusammensetzen. */
  async load() {
    const L = this.look;
    const [kopf, outfit, haar, bart, kc, kn, kh, hc, hn, au, hr] = await Promise.all([
      loadFig('kopf'), loadFig(`outfit-${L.outfit}`), this.hairFile(L.frisur), this.beardFile(L.bart),
      texture('kopf_c', { srgb: true }), texture('kopf_n'), texture('kopf_h', { format: THREE.RedFormat }),
      texture('haut_c', { srgb: true }), texture('haut_n'), texture('auge', { srgb: true }), texture('haar', { srgb: true }),
    ]);
    this.data = kopf;
    this.mats = {
      kopf: skinMaterial({ c: kc, n: kn, h: kh }, this.U, true),
      haut: skinMaterial({ c: hc, n: hn }, this.U, false),
      auge: eyeMaterial(au, this.U),
      haar: hairMaterial(hr, this.U),
    };
    this.buildSkeleton();
    this.buildHead();
    await this.wear(L.outfit, outfit);
    this.setHair(L.frisur, haar);
    this.setBeard(L.bart, bart);
    this.colors();
    this.shape();
    this.ready = true;
    return this;
  }

  hairFile(id) { return id === 'none' ? null : loadFig(`haar-${id}`); }

  beardFile(id) { return id === 'full' || id === 'tache' ? loadFig(`bart-${id}`) : null; }

  // ---------- Aufbau

  buildSkeleton() {
    const K = this.data;
    this.bones = K.bones.map((n) => { const b = new THREE.Bone(); b.name = n; return b; });
    this.bone = Object.fromEntries(this.bones.map((b) => [b.name, b]));
    this.bones.forEach((b, i) => (K.parent[i] < 0 ? this : this.bones[K.parent[i]]).add(b));
    this.joints = K.joints.map((j) => new THREE.Vector3(...j));
    this.skeleton = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
    this.placeBones();
    // Haare, Bart und Augen hängen starr am Kopf (kein Verformen nötig)
    this.headHolder = new THREE.Group();
    this.bone.head.add(this.headHolder);
  }

  placeBones() {
    const K = this.data;
    this.bones.forEach((b, i) => {
      const j = this.joints[i];
      const p = K.parent[i];
      b.position.copy(j);
      if (p >= 0) b.position.sub(this.joints[p]);
      this.skeleton.boneInverses[i].makeTranslation(-j.x, -j.y, -j.z);
    });
    if (this.headHolder) this.headHolder.position.copy(this.joints[K.bones.indexOf('head')]).negate();
  }

  geometry(part, morphs = []) {
    const g = new THREE.BufferGeometry();
    const A = part.attr;
    g.setIndex(new THREE.BufferAttribute(A.index.a, 1));
    g.setAttribute('position', new THREE.BufferAttribute(A.position.a.slice(), 3));
    const n = new Float32Array(A.normal.a.length);
    for (let i = 0; i < n.length; i++) n[i] = A.normal.a[i] / 127;
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(A.uv.a, 2));
    if (A.skinIndex) {
      g.setAttribute('skinIndex', new THREE.BufferAttribute(A.skinIndex.a, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(A.skinWeight.a, 4, true));
    }
    if (A.tan) g.setAttribute('tan', new THREE.BufferAttribute(A.tan.a, 3, true));
    if (A.ao) g.setAttribute('ao', new THREE.BufferAttribute(A.ao.a, 1, true));
    if (A.stoff) g.setAttribute('stoff', new THREE.BufferAttribute(A.stoff.a, 4));
    if (morphs.length) {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = morphs.map((m) => new THREE.BufferAttribute(A[`d_${m}`].a, 3));
      if (A[`d_n_${morphs[0]}`]) g.morphAttributes.normal = morphs.map((m) => new THREE.BufferAttribute(A[`d_n_${m}`].a, 3));
    }
    return g;
  }

  mesh(name, geo, mat, parent = this) {
    const old = this.meshes[name];
    if (old) { old.removeFromParent(); old.geometry.dispose(); }
    const skinned = !!geo.attributes.skinIndex;
    const m = skinned ? new THREE.SkinnedMesh(geo, mat) : new THREE.Mesh(geo, mat);
    if (skinned) m.bind(this.skeleton, I4);
    m.name = name;
    m.frustumCulled = false; // die Hülle wandert mit den Knochen, die Kamera ist ohnehin immer bei der Figur
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    this.meshes[name] = m;
    return m;
  }

  buildHead() {
    const P = this.data.parts;
    const E = ['froh', 'blink'];
    const k = this.mesh('kopf', this.geometry(P.kopf, E), this.mats.kopf);
    k.geometry.setAttribute('mask', new THREE.BufferAttribute(new Float32Array(P.kopf.n * 2), 2));
    // Augen, Wimpern, Mund in ein Netz; Textur-Koordinaten in das gemeinsame Bild umrechnen
    const src = [[P.auge, (u, v) => [u * 0.5, v]], [P.wimpern, (u, v) => [0.5 + Math.min(1, Math.max(0, u)) * 0.248, 0.502 + Math.min(1, Math.max(0, v)) * 0.496]], [P.mund, () => [0.875, 0.75]]];
    const attr = {};
    const total = src.reduce((s, [p]) => s + p.n, 0);
    for (const key of ['position', 'normal', 'd_froh', 'd_blink', ...this.data.formen.map((f) => `d_${f}`)]) {
      const T = src[0][0].attr[key].a.constructor;
      const a = new T(total * 3);
      let o = 0;
      for (const [p] of src) { a.set(p.attr[key].a, o); o += p.n * 3; }
      attr[key] = { a, size: 3 };
    }
    const uv = new Float32Array(total * 2);
    const idx = [];
    let o = 0;
    for (const [p, f] of src) {
      for (let i = 0; i < p.n; i++) uv.set(f(p.attr.uv.a[i * 2], p.attr.uv.a[i * 2 + 1]), (o + i) * 2);
      for (const i of p.attr.index.a) idx.push(i + o);
      o += p.n;
    }
    attr.uv = { a: uv, size: 2 };
    attr.index = { a: new Uint16Array(idx), size: 1 };
    this.eyes = { n: total, attr };
    const e = this.mesh('auge', this.geometry(this.eyes, E), this.mats.auge, this.headHolder);
    e.castShadow = false;
  }

  /** Outfit anziehen (lädt nach, bis dahin bleibt das alte an). */
  async wear(id, file = null) {
    const O = file || await loadFig(`outfit-${id}`);
    const names = [...new Set(O.mats.map((m) => m.stoff).filter(Boolean))];
    if (names.includes('print')) names.push('print_c');
    const arr = await fabricArray(names);
    const c = (h) => new THREE.Color(h || '#000');
    const fill = (f) => Array.from({ length: MAXM }, (_, i) => f(O.mats[i] || O.mats[0]));
    const U = {
      uStoffe: { value: arr },
      uFarbe: { value: fill((m) => c(m.farbe)) },
      uNaht: { value: fill((m) => c(m.naht)) },
      uArt: { value: fill((m) => new THREE.Vector4(m.rau, m.metall, m.glanz, m.ns)) },
      uLage: { value: fill((m) => new THREE.Vector4(m.stoff ? names.indexOf(m.stoff) : -1, m.stoff === 'print' ? names.indexOf('print_c') : -1, m.naht ? m.nahtmm : 0, 9.6)) },
    };
    this.outfit = O;
    this.look.outfit = id;
    const mat = clothMaterial(U);
    const old = this.meshes.kleid && this.meshes.kleid.material;
    this.mesh('kleid', this.geometry(O.parts.kleid), mat);
    this.mesh('haut', this.geometry(O.parts.haut, ['griffL', 'griffR']), this.mats.haut);
    if (this.stoffe) this.stoffe.dispose();
    if (old) old.dispose();
    this.stoffe = arr;
    this.lift = O.lift || 0;
    this.shape();
  }

  setHair(id, file) {
    this.look.frisur = id;
    if (file) this.mesh('haar', this.geometry(file.parts.haar), this.mats.haar, this.headHolder);
    else if (this.meshes.haar) { this.meshes.haar.removeFromParent(); this.meshes.haar.geometry.dispose(); delete this.meshes.haar; }
    this.maskFor();
  }

  setBeard(id, file) {
    this.look.bart = id;
    this.beard = file;
    if (file) this.mesh('bart', this.geometry(file.parts.haar, ['froh']), this.mats.haar, this.headHolder);
    else if (this.meshes.bart) { this.meshes.bart.removeFromParent(); this.meshes.bart.geometry.dispose(); delete this.meshes.bart; }
    this.maskFor();
  }

  /** Gemalte Dichte für Bartstoppeln und kurz rasierte Seiten */
  maskFor() {
    const P = this.data.parts.kopf.attr;
    const b = P[`m_b_${this.look.bart}`];
    const h = P[`m_h_${this.look.frisur}`];
    const a = this.meshes.kopf.geometry.attributes.mask;
    for (let i = 0; i < a.count; i++) a.setXY(i, b ? b.a[i] / 150 : 0, h ? h.a[i] / 150 : 0);
    a.needsUpdate = true;
  }

  colors() {
    const { U, look } = this;
    U.uTone.value.setRGB(...HAUT[look.haut].ton);
    U.uHairCol.value.set(look.haarfarbe);
    const c = new THREE.Color(look.haarfarbe).getHex(THREE.SRGBColorSpace);
    U.uBrowCol.value.setRGB(((c >> 16) & 255) / 510, ((c >> 8) & 255) / 510, (c & 255) / 510, THREE.SRGBColorSpace);
    U.uLash.value.set(look.haarfarbe).lerp(new THREE.Color('#0d0907'), 0.8); // auch bei hellem Haar kräftig dunkel
    U.uIris.value.set(look.augen);
  }

  /** Gesichts- und Körperformen (−1…1) in die Netze einrechnen; nur = 'gesicht' oder 'koerper' spart die andere Hälfte */
  shape(nur = '') {
    const { gesicht, koerper } = this.look;
    const add = (mesh, part, set, normals) => {
      if (!mesh) return;
      const pos = mesh.geometry.attributes.position;
      pos.array.set(part.attr.position.a);
      const nor = mesh.geometry.attributes.normal;
      for (let i = 0; i < nor.array.length; i++) nor.array[i] = part.attr.normal.a[i] / 127;
      for (const [k, v] of Object.entries(set)) {
        const d = part.attr[`d_${k}`];
        if (!v || !d) continue;
        const w = STAERKE[k](v);
        for (let i = 0; i < pos.array.length; i++) pos.array[i] += d.a[i] * w;
        const dn = normals && part.attr[`d_n_${k}`];
        if (dn) for (let i = 0; i < nor.array.length; i++) nor.array[i] += dn.a[i] * w;
      }
      pos.needsUpdate = nor.needsUpdate = true;
    };
    const P = this.data.parts;
    if (nur !== 'koerper') {
      add(this.meshes.kopf, P.kopf, gesicht, true);
      add(this.meshes.auge, this.eyes, gesicht);
      if (this.beard) add(this.meshes.bart, this.beard.parts.haar, gesicht);
      if (nur) return;
    }
    if (this.outfit) {
      add(this.meshes.haut, this.outfit.parts.haut, koerper);
      add(this.meshes.kleid, this.outfit.parts.kleid, koerper);
    }
    // Gelenke wandern mit (breitere Schultern …)
    this.joints.forEach((j, i) => {
      j.set(...this.data.joints[i]);
      for (const [k, v] of Object.entries(koerper)) {
        const q = this.data.koerper[k];
        const w = q ? STAERKE[k](v) : 0;
        if (w) for (const [n, ax] of ['x', 'y', 'z'].entries()) j[ax] += (q[i][n] - this.data.joints[i][n]) * w;
      }
    });
    this.placeBones();
    this.onShape?.(); // Längen im FigRig neu messen
  }

  // ---------- Leben

  /** Blinzeln und Gesichtsausdruck */
  animateFace(dt) {
    if (!this.ready) return;
    this.froh += (this.frohZiel - this.froh) * (1 - Math.exp(-dt * 6));
    this.blinkT -= dt;
    if (this.blinkT < -0.16) this.blinkT = 2 + Math.random() * 4;
    const b = this.blinkT < 0 ? Math.sin(Math.PI * Math.min(1, -this.blinkT / 0.16)) : 0;
    for (const n of ['kopf', 'auge']) {
      const m = this.meshes[n].morphTargetInfluences;
      m[0] = this.froh * (1 - 0.6 * b);
      m[1] = b;
    }
    if (this.meshes.bart) this.meshes.bart.morphTargetInfluences[0] = this.froh;
  }

  /** Blick aus den eigenen Augen: Kopf, Haare und Bart weglassen, der Körper bleibt zu sehen */
  ohneKopf(an, brust = true) {
    for (const n of ['kopf', 'auge', 'haar', 'bart']) if (this.meshes[n]) this.meshes[n].visible = !an;
    for (const n of ['haut', 'kleid']) if (this.meshes[n]) this.ohneBrust(this.meshes[n].geometry, an && !brust);
  }

  /** Dreiecke an Brust, Schultern und Hals weglassen (angelehnt im Stuhl stehen sie vor dem Auge); nur die Liste der Dreiecke wird getauscht */
  ohneBrust(g, an) {
    const U = g.userData; if (!an === !U.ohne) return;
    if (!U.teil) {
      const weg = this.bones.map((b) => BRUST.test(b.name)); const I = g.index.array; const S = g.attributes.skinIndex; const W = g.attributes.skinWeight; const out = [];
      const viel = (v) => { let s = 0; for (let c = 0; c < 4; c++) if (weg[S.getComponent(v, c)]) s += W.getComponent(v, c); return s > 0.5; };
      for (let i = 0; i < I.length; i += 3) if (!viel(I[i]) && !viel(I[i + 1]) && !viel(I[i + 2])) out.push(I[i], I[i + 1], I[i + 2]);
      U.voll = g.index; U.teil = new THREE.BufferAttribute(new I.constructor(out), 1);
    }
    U.ohne = an; g.setIndex(an ? U.teil : U.voll);
  }

  /** Finger schließen (0 = locker, 1 = Faust um einen Griff) */
  grip(l, r, dt) {
    const m = this.meshes.haut.morphTargetInfluences;
    const k = 1 - Math.exp(-dt * 12);
    m[0] += (l - m[0]) * k;
    m[1] += (r - m[1]) * k;
  }

  dispose() {
    for (const m of Object.values(this.meshes)) m.geometry.dispose();
    if (this.meshes.kleid) this.meshes.kleid.material.dispose();
    if (this.stoffe) this.stoffe.dispose();
    this.removeFromParent();
  }
}
