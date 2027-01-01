// Nachtlicht: Laternen, Scheinwerfer, Rücklichter, Ampeln und Schaufenster beleuchten die Umgebung wirklich.
//
//  - Lichtkarte: eine kleine Textur mit dem Licht von oben gesehen, in jedem Bild neu gezeichnet (nah: 224 m mit 0,44 m
//    je Punkt, auf Ultra 0,29 m; fern: 1536 m). Jedes beleuchtete Material liest daraus, wie viel Licht an seiner Stelle ankommt –
//    Gehweg, Hauswand, Auto und Person werden also von derselben Laterne angestrahlt, ohne hunderte echte Lampen.
//    Gespeichert sind Farbe und (Helligkeit × Höhe), damit ein Licht nicht zwei Stockwerke höher oder unter der Brücke ankommt.
//  - Spiegelstreifen auf nasser Straße: dieselbe Textur enthält eine zweite Karte rund um die Kamera (Winkel × Abstand).
//    Ein Streifen läuft immer genau auf den Betrachter zu, ist dort also ein schmaler senkrechter Strich.
//  - Lichtschein um Lampen und Lichtkegel im Dunst: je ein Netz aus Flächen, die zur Kamera zeigen.
//
// Die Lichtmuster (img/licht.webp) sind mit Blender gerechnet: werkzeug/licht/licht.py.
// Dieses Modul muss vor allen Materialien geladen werden (erste Zeile in main.js).

import * as THREE from 'three';
import { imNebel } from './nebellicht.js';
import { WET } from './wet.js';

const GR = { on: 1024, ultra: 1536 }; // Kantenlänge der Textur
const NAH = 224;            // m
const FERN = 1536;          // m
const VOR = 70;             // die nahe Karte liegt so weit vor der Kamera
const FELD = { modern: 0, alt: 1, laden: 2, auto: 3, kegel: 4, schein: 5, autokegel: 6, mast: 7, weich: -1, halle: -2 }; // weich: runder Fleck, halle: Rechteck, am Rand auf 1,4 m weich

// ---------------------------------------------------------------- Zusatz in allen beleuchteten Materialien

export const U = {
  uNL: { value: null },
  uNLn: { value: new THREE.Vector4(0, 0, 1 / NAH, 0) },  // nahe Karte: Mitte, 1 / Länge, Stärke
  uNLf: { value: new THREE.Vector4(0, 0, 1 / FERN, 0) }, // ferne Karte: Mitte, 1 / Länge, Stärke der Streifen
  uNLk: { value: new THREE.Vector4(0, 1, 0, 0) },        // Blickrichtung (x, z)
};
{
  const P = THREE.Material.prototype;
  const basis = function (sh) { Object.assign(sh.uniforms, U); };
  basis.toString = () => 'nl';
  Object.defineProperty(P, 'onBeforeCompile', {
    configurable: true,
    get() { return this.eigenerShader || basis; },
    set(f) {
      const g = function (sh, r) { f.call(this, sh, r); Object.assign(sh.uniforms, U); };
      g.toString = () => f.toString(); // three.js unterscheidet Shader am Text der Funktion
      Object.defineProperty(this, 'eigenerShader', { value: g, writable: true, configurable: true, enumerable: false });
    },
  });

  const C = THREE.ShaderChunk;
  C.lights_pars_begin += `
uniform sampler2D uNL;
uniform vec4 uNLn, uNLf, uNLk;
vec4 nlLicht( vec2 q ) {
  vec2 a = ( q - uNLn.xy ) * uNLn.z;
  float m = max( abs( a.x ), abs( a.y ) );
  float w = 1.0 - smoothstep( 0.42, 0.485, m );
  vec4 s = vec4( 0.0 );
  if ( w > 0.0 ) s = textureLod( uNL, ( a + 0.5 ) * 0.5, 0.0 ) * w;
  if ( w < 1.0 ) {
    vec2 b = ( q - uNLf.xy ) * uNLf.z;
    float k = 1.0 - smoothstep( 0.45, 0.495, max( abs( b.x ), abs( b.y ) ) );
    if ( k > 0.0 ) s += textureLod( uNL, vec2( 0.5, 0.0 ) + ( b + 0.5 ) * 0.5, 0.0 ) * ( ( 1.0 - w ) * k );
  }
  return s;
}
`;
  C.lights_fragment_end += `
if ( uNLn.w > 0.001 ) {
  #ifdef NASS
    // helle Platten und Zebrastreifen nehmen vom Nachthimmel nicht so viel Licht an, sonst leuchten sie im Dunkeln
    float nlY = dot( material.diffuseColor, vec3( 0.2, 0.7, 0.1 ) );
    float nlM = 1.0 - 0.5 * min( 1.0, uNLn.w * 0.25 ) * smoothstep( 0.06, 0.4, nlY );
    reflectedLight.indirectDiffuse *= nlM; reflectedLight.directDiffuse *= nlM;
  #endif
  vec3 nlN = inverseTransformDirection( geometryNormal, viewMatrix );
  vec3 nlP = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz;
  vec4 nlL = nlLicht( nlP.xz + nlN.xz * 1.5 );
  float nlS = nlL.r + nlL.g + nlL.b;
  if ( nlS > 0.0015 ) {
    float nlH = nlP.y - nlL.a / nlS; // Höhe über dem Boden, auf den das Licht fällt
    float nlF = ( 0.88 * smoothstep( 8.5, 0.8, nlH ) + 0.12 * smoothstep( 24.0, 5.0, nlH ) ) * smoothstep( -7.0, -1.5, nlH );
    nlF *= nlN.y > 0.0 ? mix( 0.7, 1.0, nlN.y ) : mix( 0.7, 0.12, - nlN.y );
    #ifdef NASS
      nlF *= 2.1 - 1.1 * smoothstep( 0.03, 0.22, nlY ); // Asphalt glänzt flach angestrahlt heller als er am Tag aussieht
    #endif
    reflectedLight.directDiffuse += nlL.rgb * ( uNLn.w * nlF ) * BRDF_Lambert( material.diffuseColor );
    #ifdef STANDARD
      reflectedLight.directSpecular += nlL.rgb * material.specularColor * ( uNLn.w * nlF * 0.1 * ( 1.0 - material.roughness ) );
    #endif
  }
  #ifdef NASS
    if ( uNLf.w * uWet > 0.01 && nlN.y > 0.8 ) {
      vec2 nlD = nlP.xz - cameraPosition.xz;
      float nlR = length( nlD );
      float nlQ = smoothstep( 45.0, 10.0, nlR ); // feine Körnung nur nah an der Kamera, sonst flimmert sie
      float nlG = ( wetN( nlP.xz * 4.3 ) - 0.5 ) * ( 1.0 - 0.8 * wetPud );
      float nlB = mix( 0.5, wetN( nlP.xz * 19.0 + 5.0 ), nlQ );
      vec2 nlV = uNLk.xy;
      // Winkel zur Blickrichtung, am rauen Belag leicht verwackelt
      float nlA = atan( nlV.y * nlD.x - nlV.x * nlD.y, dot( nlD, nlV ) ) + ( nlG * 0.012 + ( nlB - 0.5 ) * 0.014 ) * nlQ;
      if ( abs( nlA ) < 1.55 ) {
        float nlE = nlR * ( 1.0 + nlG * 0.2 );
        vec3 nlT = textureLod( uNL, vec2( 0.5 + nlA * 0.3183, 0.5 + 0.5 * nlE / ( nlE + 6.0 ) ), 0.0 ).rgb;
        float nlC = 1.0 - clamp( ( cameraPosition.y - nlP.y ) / length( nlP - cameraPosition ), 0.0, 1.0 );
        nlC = 0.1 + 0.9 * nlC * nlC * nlC;
        reflectedLight.directSpecular += nlT * ( uNLf.w * uWet * nlC * mix( 0.15 + 0.95 * nlB, 1.2, wetPud ) );
        // was weiter vorn hell beleuchtet ist, schimmert im nassen Belag
        vec4 nlW = nlLicht( nlP.xz + nlD * ( 0.45 + 5.0 / max( nlR, 1.0 ) ) );
        reflectedLight.directSpecular += nlW.rgb * ( uNLf.w * uWet * nlC * mix( 0.05 + 0.05 * nlB, 0.22, wetPud ) );
      }
    }
  #endif
}
`;
}

// ---------------------------------------------------------------- Netze der Lichtkarte

const viereck = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = 0;
  return g;
};

const KACHEL = `
vec2 kachel(float t, vec2 u) { return (vec2(mod(t, 4.0), t < 3.5 ? 1.0 : 0.0) + clamp(u, 0.006, 0.994)) * vec2(0.25, 0.5); }`;

const KARTE_V = `
attribute vec4 a; attribute vec4 b; attribute vec3 c; // Ort x, z, Drehung, Höhe | halbe Breite, halbe Länge, Muster, Stärke | Farbe
uniform vec4 uFeld; uniform vec4 uTeil;
varying vec2 vU; varying vec2 vN; varying vec3 vC; varying float vT; varying float vY; varying vec2 vR;
void main() {
  vec2 p = position.xy * b.xy;
  float s = sin(a.z), k = cos(a.z);
  vec2 w = a.xy + p.x * vec2(k, -s) + p.y * vec2(s, k);
  vN = (w - uFeld.xy) * uFeld.z * 2.0;
  vU = position.xy * 0.5 + 0.5; vC = c * b.w; vT = b.z; vY = a.w; vR = b.xy;
  gl_Position = b.w > 0.0 ? vec4(uTeil.xy + vN * uTeil.zw, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const KARTE_F = `
uniform sampler2D uB;
varying vec2 vU; varying vec2 vN; varying vec3 vC; varying float vT; varying float vY; varying vec2 vR;
${KACHEL}
void main() {
  if (max(abs(vN.x), abs(vN.y)) > 1.0) discard;
  float l;
  if (vT < -1.5) { vec2 q = smoothstep(vec2(0.0), vec2(1.4), (1.0 - abs(vU * 2.0 - 1.0)) * vR); l = q.x * q.y; }
  else if (vT < -0.5) { vec2 q = vU * 2.0 - 1.0; l = max(0.0, 1.0 - dot(q, q)); l = l * l * l; }
  else { l = texture2D(uB, kachel(floor(vT + 0.5), vU)).r; l *= l; }
  vec3 f = vC * l;
  gl_FragColor = vec4(f, (f.r + f.g + f.b) * vY);
}`;
const STREIF_V = `
attribute vec4 a; attribute vec3 c; // Winkel, Abstand nah, Abstand fern, halbe Breite | Farbe
varying vec2 vU; varying vec3 vC;
float t(float r) { return r / (r + 6.0); }
void main() {
  vU = position.xy; vC = c;
  gl_Position = vec4((a.x + position.x * a.w) * 0.6366, mix(t(a.y), t(a.z), position.y * 0.5 + 0.5), 0.0, 1.0);
}`;
const STREIF_F = `
varying vec2 vU; varying vec3 vC;
void main() {
  float x = 1.0 - vU.x * vU.x;
  float y = vU.y * 0.5 + 0.5;
  gl_FragColor = vec4(vC * x * x * smoothstep(0.0, 0.3, y) * smoothstep(1.0, 0.45, y), 0.0);
}`;

// Lichtschein: Fläche zur Kamera. Im Dunst streut er weiter, leuchtet an der Lampe selbst aber schwächer (sonst wird dort alles weiß)
const SCHEIN_V = `
attribute vec4 a; attribute vec4 c; // Ort, Durchmesser | Farbe, an
uniform float uPx, uStark, uDunst;
varying vec2 vU; varying vec3 vC; varying float vK;
#include <fog_pars_vertex>
void main() {
  vec4 mvPosition = viewMatrix * vec4(a.xyz, 1.0);
  float d = max(-mvPosition.z, 0.01);
  float g = a.w * (1.0 + 0.8 * uDunst);
  float px = g * uPx / d;
  float klein = min(1.0, px / 4.0);
  vU = position.xy;
  vK = 1.0 - 0.58 * uDunst * smoothstep(20.0, 110.0, px); // heller Kern: aus der Ferne bleibt er
  vC = c.rgb * (c.w * uStark * (1.25 + 0.12 * uDunst) * pow(klein, 1.3) * smoothstep(0.5, 6.0, d) * (1.0 + 1.8 * smoothstep(30.0, 7.0, px))); // ferne Lampen als Lichterkette
  mvPosition.xyz *= 1.0 - min(0.45, 0.5 * d) / d;
  mvPosition.xy += position.xy * (0.5 * g / klein);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
  if (c.w < 0.004 || -mvPosition.z < 0.12) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const SCHEIN_F = `
varying vec2 vU; varying vec3 vC; varying float vK;
#include <fog_pars_fragment>
void main() {
  float r = length(vU);
  if (r >= 1.0) discard;
  float f = 1.0 - r;
  f = f * f * (0.16 + 0.3 * f * f * vK) + exp(-r * r * 60.0) * 0.6 * vK;
  gl_FragColor = vec4(vC * f, 1.0);
  #include <fog_fragment>
}`;

// Lichtkegel im Dunst: aufrechte Fläche durch die Laterne (a.w = Drehung egal), beim Auto entlang der Fahrtrichtung
const KEGEL_V = `
attribute vec4 a; attribute vec4 b; attribute vec4 c; // Fußpunkt, Muster | halbe Breite, halbe Höhe, Richtung x, z | Farbe, Stärke
uniform float uStark;
varying vec2 vU; varying vec3 vC; varying float vT;
#include <fog_pars_vertex>
void main() {
  vec3 m = a.xyz;
  vec3 z = cameraPosition - m;
  float d = length(z);
  vec3 r, h = vec3(0.0, 1.0, 0.0);
  float k = 1.0;
  if (a.w > 5.5) { // Auto: liegt auf der Achse des Scheinwerfers und dreht sich um sie zur Kamera
    r = vec3(b.z, 0.0, b.w);
    vec3 s = cross(r, z / d);
    k = smoothstep(0.12, 0.6, length(s));
    h = normalize(s + vec3(0.0, 1e-4, 0.0)); if (h.y < 0.0) h = -h;
    m += r * b.x;
  } else { r = normalize(vec3(z.z, 0.0, -z.x) + vec3(1e-4, 0.0, 0.0)); if (a.w > 4.5) h = normalize(cross(z / d, r)); }
  vec4 mvPosition = viewMatrix * vec4(m + r * position.x * b.x + h * position.y * b.y, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  vU = position.xy * 0.5 + 0.5; vT = a.w;
  vC = c.rgb * (c.w * uStark * k * smoothstep(2.0, 9.0, d) * smoothstep(130.0, 70.0, d));
  #include <fog_vertex>
  if (c.w < 0.004 || d > 130.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const KEGEL_F = `
uniform sampler2D uB;
varying vec2 vU; varying vec3 vC; varying float vT;
${KACHEL}
#include <fog_pars_fragment>
void main() {
  float l;
  if (vT > 5.5 && vT < 6.5) { // Auto: gerechnet statt aus dem Bild – der Kegel muss genau mittig auf der Achse liegen,
    // sonst steht er (von hinten oben gesehen) neben dem Auto und springt beim Drehen auf die andere Seite
    float t = (vU.y * 2.0 - 1.0) / (0.07 + 0.55 * vU.x);
    l = exp(-2.5 * t * t) * pow(1.0 - vU.x, 1.6) / (1.0 + 2.0 * vU.x) * smoothstep(0.0, 0.03, vU.x);
  } else { l = texture2D(uB, kachel(floor(vT + 0.5), vU)).r; l *= l; }
  gl_FragColor = vec4(vC * (l * 1.5 / (1.0 + 0.8 * l)), 1.0); // dicht an der Lampe gedämpft
  #include <fog_fragment>
}`;

const inst = (n, s, dyn) => { const q = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); if (dyn) q.setUsage(THREE.DynamicDrawUsage); return q; };
const DYN = 420;
const STREIFEN = 260;

// Farben der Lichter
export const LICHT = {
  modern: [1.0, 0.72, 0.42], alt: [1.0, 0.63, 0.3], steg: [1.0, 0.74, 0.46], mast: [0.9, 0.93, 1.0], laden: [1.0, 0.82, 0.58],
  auto: [0.98, 0.94, 0.86], rueck: [1.0, 0.05, 0.03], rot: [1.0, 0.1, 0.05], gelb: [1.0, 0.62, 0.06], gruen: [0.12, 1.0, 0.45], blinker: [1.0, 0.5, 0.04],
};

export class Nachtlicht {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.stufe = 'on'; // off | on | ultra
    this.lampen = [];  // { x, y, z, rot, art, r, farbe, k, kopf: [[x, y, z, Durchmesser]] }
    this.nacht = 0; this.dunst = 0; this.nass = 0;
    this.quellen = []; // fn(nachtlicht) meldet je Bild bewegte Lichter mit boden(), schein(), streif() an
    const ladeBild = new THREE.TextureLoader().load('./img/licht.webp');
    ladeBild.colorSpace = THREE.NoColorSpace;
    this.bildU = { value: ladeBild };
    this.ziel = new THREE.WebGLRenderTarget(GR.on, GR.on, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    U.uNL.value = this.ziel.texture;
    this.karte = new THREE.Scene();
    this.karte.matrixWorldAutoUpdate = false;
    this.cam = new THREE.Camera();
    this.scene = scene;
    // bewegte Lichter
    const D = this.dyn = { n: 0, a: inst(DYN, 4, true), b: inst(DYN, 4, true), c: inst(DYN, 3, true) };
    this.teile(D);
    const S = this.str = { n: 0, a: inst(STREIFEN, 4, true), c: inst(STREIFEN, 3, true) };
    S.geo = viereck(); S.geo.setAttribute('a', S.a); S.geo.setAttribute('c', S.c);
    this.netz(S.geo, STREIF_V, STREIF_F, {});
    const G = this.sdyn = { n: 0, a: inst(DYN, 4, true), c: inst(DYN, 4, true) };
    this.scheinNetz(G);
    const K = this.kdyn = { n: 0, a: inst(64, 4, true), b: inst(64, 4, true), c: inst(64, 4, true) };
    this.kegelNetz(K);
  }

  netz(geo, vertexShader, fragmentShader, uniforms) {
    const m = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    });
    const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.matrixAutoUpdate = false;
    this.karte.add(o);
    return o;
  }

  /** Lichter in die nahe und die ferne Karte zeichnen */
  teile(L) {
    L.geo = viereck();
    for (const k of ['a', 'b', 'c']) L.geo.setAttribute(k, L[k]);
    this.netz(L.geo, KARTE_V, KARTE_F, { uB: this.bildU, uFeld: U.uNLn, uTeil: { value: new THREE.Vector4(-0.5, -0.5, 0.5, 0.5) } });
    this.netz(L.geo, KARTE_V, KARTE_F, { uB: this.bildU, uFeld: U.uNLf, uTeil: { value: new THREE.Vector4(0.5, -0.5, 0.5, 0.5) } });
  }

  additiv(geo, vertexShader, fragmentShader, eigene, ordnung) {
    const u = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...eigene };
    const m = imNebel(new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true, side: THREE.DoubleSide }));
    const o = new THREE.Mesh(geo, m);
    o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = ordnung; o.visible = false; o.userData.outdoor = true;
    this.scene.add(o);
    return o;
  }

  scheinNetz(G) {
    G.geo = viereck(); G.geo.setAttribute('a', G.a); G.geo.setAttribute('c', G.c);
    this.uS ||= { uPx: { value: 400 }, uStark: { value: 0 }, uDunst: { value: 0 } };
    G.mesh = this.additiv(G.geo, SCHEIN_V, SCHEIN_F, this.uS, 4);
    G.mesh.name = 'lichtschein';
  }

  kegelNetz(K) {
    K.geo = viereck(); for (const k of ['a', 'b', 'c']) K.geo.setAttribute(k, K[k]);
    this.uK ||= { uB: this.bildU, uStark: { value: 0 } };
    K.mesh = this.additiv(K.geo, KEGEL_V, KEGEL_F, this.uK, 5);
    K.mesh.name = 'lichtkegel';
  }

  /**
   * Feste Lampe. y = Boden unter der Lampe; r = halbe Kantenlänge des Lichtmusters; koepfe = [[x, y, z, Durchmesser des Scheins]].
   * Rückgabe: Nummer (schalte).
   */
  lampe({ x, y, z, rot = 0, art = 'weich', r = 14, rl = r, farbe = LICHT.modern, k = 1, koepfe = [], kegel = null, fuss = null }) {
    return this.lampen.push({ x, y, z, rot, art, r, rl, farbe, k, koepfe, kegel, fuss, an: 1 }) - 1;
  }

  /** Verweis für breakables.js: Wird die Laterne umgefahren, geht ihr Licht aus. */
  get schalter() {
    return (this._schalter ||= {
      instanceMatrix: {},
      getMatrixAt: (i, m) => m.identity(),
      setMatrixAt: (i, m) => { const L = this.lampen[i]; L.an = m.elements[0] ? 1 : 0; this.setze(L); },
    });
  }

  setze(L) {
    const F = this.fest;
    if (!F) return;
    F.b.setW(L.nr, L.k * L.an); F.b.needsUpdate = true;
    for (const i of L.sNr) this.sfest.c.setW(i, L.an);
    this.sfest.c.needsUpdate = true;
    if (L.kNr >= 0) { this.kfest.c.setW(L.kNr, L.an); this.kfest.c.needsUpdate = true; }
  }

  /** Alle festen Lampen sind angemeldet: Netze anlegen */
  fertig() {
    const n = this.lampen.length;
    const F = this.fest = { n, a: inst(n, 4), b: inst(n, 4), c: inst(n, 3) };
    const kn = this.lampen.reduce((s, L) => s + L.koepfe.length, 0);
    const G = this.sfest = { n: kn, a: inst(kn, 4), c: inst(kn, 4) };
    const mitKegel = this.lampen.filter((L) => L.kegel);
    const K = this.kfest = { n: mitKegel.length, a: inst(mitKegel.length, 4), b: inst(mitKegel.length, 4), c: inst(mitKegel.length, 4) };
    let j = 0; let q = 0;
    this.lampen.forEach((L, i) => {
      L.nr = i;
      F.a.setXYZW(i, L.x, L.z, L.rot, L.y);
      F.b.setXYZW(i, L.r, L.rl, FELD[L.art], L.k);
      F.c.setXYZ(i, ...L.farbe);
      L.sNr = L.koepfe.map(([x, y, z, d]) => { G.a.setXYZW(j, x, y, z, d); G.c.setXYZW(j, L.farbe[0], L.farbe[1], L.farbe[2], 1); return j++; });
      L.kNr = -1;
      if (L.kegel) {
        const [x, y, z] = L.fuss; const [art, w, h, my] = L.kegel;
        K.a.setXYZW(q, x, y + my, z, FELD[art]); K.b.setXYZW(q, w, h, 0, 0); K.c.setXYZW(q, L.farbe[0], L.farbe[1], L.farbe[2], 1);
        L.kNr = q++;
      }
    });
    this.teile(F); F.geo.instanceCount = n;
    this.scheinNetz(G); G.geo.instanceCount = kn;
    this.kegelNetz(K); K.geo.instanceCount = K.n;
  }

  // ---------------------------------------------------------------- bewegte Lichter (je Bild)

  /** Licht auf den Boden: Muster, Mitte (bei „auto“ die Mitte des Feldes), Drehung, halbe Breite und Länge */
  boden(x, y, z, rot, art, w, l, f, k) {
    const D = this.dyn;
    if (D.n >= DYN) return;
    const i = D.n++;
    D.a.setXYZW(i, x, z, rot, y); D.b.setXYZW(i, w, l, FELD[art], k); D.c.setXYZ(i, f[0], f[1], f[2]);
  }

  schein(x, y, z, d, f, k) {
    const G = this.sdyn;
    if (G.n >= DYN) return;
    const i = G.n++;
    G.a.setXYZW(i, x, y, z, d); G.c.setXYZW(i, f[0], f[1], f[2], k);
  }

  /** Lichtkegel des Autos ab (x, y, z) in Richtung (fx, fz) */
  strahl(x, y, z, fx, fz, l, h, f, k) {
    const K = this.kdyn;
    if (K.n >= 64) return;
    const i = K.n++;
    K.a.setXYZW(i, x, y, z, FELD.autokegel); K.b.setXYZW(i, l, h, fx, fz); K.c.setXYZW(i, f[0], f[1], f[2], k);
  }

  /** Spiegelstreifen auf nassem Boden: Licht in Höhe h über dem Boden y */
  streif(x, y, z, h, f, k, breit = 0.24) {
    const S = this.str;
    if (S.n >= STREIFEN || !this.streifen) return;
    const c = this.camPos;
    const dx = x - c.x; const dz = z - c.z;
    const D = Math.hypot(dx, dz);
    if (D < 1.5 || D > 150) return;
    const vor = dx * this.bx + dz * this.bz;
    if (vor < -0.2 * D) return;
    if (this.sicht?.horizont.aktiv && this.sicht.horizont.kugel(x, y + h, z, 0.3)) return; // hinter einem Haus
    const auge = Math.max(0.6, c.y - y);
    const i = S.n++;
    const w = Math.atan2(this.bz * dx - this.bx * dz, vor);
    const mitte = (D * auge) / (auge + h);
    S.a.setXYZW(i, w, mitte * 0.5, Math.min(D * 0.985, mitte * 0.5 + (D - mitte * 0.5) * 1.15), (breit * 1.5) / D + 0.007);
    const q = k * Math.min(1, 1.25 - D / 125);
    S.c.setXYZ(i, f[0] * q, f[1] * q, f[2] * q);
  }

  // ---------------------------------------------------------------- je Bild

  /** Regen und Nebel an der Kamera (weather.js) */
  wetter(w) {
    const n = w.now;
    this.dunst = Math.min(1, n.fall * (w.snow > 0.5 ? 0.35 : 0.55) + n.fog * 0.2);
    this.nass = WET.wet.value;
  }

  /** Vor rooms.js: Netze ein- oder ausschalten (drinnen ohne Fenster blendet rooms.js sie wieder aus) */
  zeigen() {
    const an = this.aktiv;
    for (const G of [this.sfest, this.sdyn]) if (G) G.mesh.visible = an;
    this.kegel = an ? (this.dunst + (this.stufe === 'ultra' ? 0.05 : 0)) * this.nacht : 0;
    for (const K of [this.kfest, this.kdyn]) if (K) K.mesh.visible = this.kegel > 0.02;
  }

  get aktiv() { return this.stufe !== 'off' && this.nacht > 0.01 && !!this.fest; }

  /** Vor dem Zeichnen des Bildes. sicht = Verdeckung (sicht.js) */
  vor(cam, sicht) {
    const an = this.aktiv;
    U.uNLn.value.w = U.uNLf.value.w = 0;
    if (!an) return;
    this.sicht = sicht;
    const e = cam.matrixWorld.elements;
    const c = (this.camPos ||= new THREE.Vector3()).setFromMatrixPosition(cam.matrixWorld);
    const l = Math.hypot(e[8], e[10]) || 1;
    // senkrecht nach unten geblickt: Oberkante des Bildes ist „vorn“
    const steil = l < 0.05;
    const fx = steil ? e[4] : -e[8]; const fz = steil ? e[6] : -e[10];
    const n = Math.hypot(fx, fz) || 1;
    this.bx = fx / n; this.bz = fz / n;
    U.uNLk.value.set(this.bx, this.bz, 0, 0);
    const g = this.ziel.width / 2; const p = NAH / g; const q = FERN / g; const v = VOR * Math.min(1, l * 1.3);
    U.uNLn.value.set(Math.round((c.x + this.bx * v) / p) * p, Math.round((c.z + this.bz * v) / p) * p, 1 / NAH, 0);
    U.uNLf.value.set(Math.round(c.x / q) * q, Math.round(c.z / q) * q, 1 / FERN, 0);
    this.streifen = this.nass > 0.05;
    this.dyn.n = this.str.n = this.sdyn.n = this.kdyn.n = 0;
    for (const f of this.quellen) f(this);
    if (this.streifen) {
      for (const L of this.lampen) {
        if (!L.an || !L.koepfe.length || Math.abs(L.x - c.x) > 130 || Math.abs(L.z - c.z) > 130) continue;
        const [x, y, z] = L.koepfe[0];
        this.streif(x, L.y, z, y - L.y, L.farbe, 0.95, 0.3);
      }
    }
    for (const [T, namen] of [[this.dyn, ['a', 'b', 'c']], [this.str, ['a', 'c']], [this.sdyn, ['a', 'c']], [this.kdyn, ['a', 'b', 'c']]]) {
      T.geo.instanceCount = T.n;
      if (T.n) for (const k of namen) { const A = T[k]; A.clearUpdateRanges(); A.addUpdateRange(0, T.n * A.itemSize); A.needsUpdate = true; }
    }
    const R = this.renderer;
    this.uS.uPx.value = R.domElement.height * 0.5 * cam.projectionMatrix.elements[5];
    this.uS.uStark.value = this.nacht; this.uS.uDunst.value = this.dunst;
    this.uK.uStark.value = this.kegel;
    const alt = R.getRenderTarget();
    const klar = R.getClearAlpha(); R.getClearColor(_f);
    R.setRenderTarget(this.ziel);
    R.setClearColor(0, 0);
    R.render(this.karte, this.cam);
    R.setRenderTarget(alt);
    R.setClearColor(_f, klar);
    U.uNLn.value.w = this.nacht * this.staerke;
    U.uNLf.value.w = this.nacht * 1.6;
  }

  /** Nach dem Bild: andere Bilder (Vorschau, Handy) bekommen kein Straßenlicht */
  nach() { U.uNLn.value.w = U.uNLf.value.w = 0; }

  get staerke() { return this._st ?? 5.5; }

  get an() { return this.stufe !== 'off'; }

  /** Einstellung „Nachtlicht“ */
  setStufe(v) {
    this.stufe = v;
    const g = GR[v] || GR.on;
    if (this.ziel.width !== g) this.ziel.setSize(g, g);
  }
}
const _f = new THREE.Color();
