// Wasser: Meer, Fluss, Parksee und Hafen aus einem Guss, in drei Stufen (Einstellung „Wasser“).
//
//  - Wellen: fertig gerechnete Meeres-Simulation (wellen.js) für alles Feine, dazu fünf lange Dünungswellen und die
//    Brandung als Formel. Dieselben Formeln kann auch die Spielwelt benutzen (Boote, Schwimmen).
//  - Farbe: Das Wasser selbst färbt, was darin liegt. Jedes Material weiß, wie tief es unter der Oberfläche ist, und
//    verliert auf dem Weg zum Auge zuerst Rot, dann Grün (Zusatz in opaque_fragment). Heller Sand + klares Wasser = Türkis.
//  - Karte: Bodenhöhe, Seegang, Trübung und Flusswasser an jeder Stelle der Küste (4-m-Raster, genau wie das Gelände).
//  - Ultra: Spiegelbild der Umgebung in kleiner Auflösung, nur wenn Wasser zu sehen ist.
//  - Sparen: Der Wellenstapel wird je Bild einmal in vier kleine Kacheln umgerechnet (Kacheln), das Wasser liest nur
//    noch diese. Grund, den man durch trübes Wasser nicht sieht, wird gar nicht erst beleuchtet.

import * as THREE from 'three';
import { U } from './nachtlicht.js';
import { alsBoden } from './nebellicht.js';
import { W, K } from './wellen.js';

export const PEGEL = -4;
const KX = 556, KZ = -1000, KW = 112, KH = 480, KR = 4; // Karte: Ursprung, Punkte, Raster in m
const NETZ = { a: 176, r: 92, R: 4600 };                // Netz rund um die Kamera: Strahlen, Ringe, Reichweite
const RN = 256; const RW = 64;                           // Ringe: Punkte und Breite des Felds in m
const TAKT = 6.4;                                        // s zwischen zwei Brandungswellen
// Dünung: Richtung (Grad, 180 = auf den Strand zu), Wellenlänge, Höhe, Startphase
const DUENUNG = [[186, 34, 1.0, 0.3], [168, 22, 0.62, 2.1], [201, 14.5, 0.42, 4.4], [150, 9.4, 0.26, 1.2], [214, 6.6, 0.17, 5.3]].map(([w, l, a, p]) => {
  const k = (2 * Math.PI) / l; const r = (w * Math.PI) / 180; return { kx: Math.cos(r) * k, kz: Math.sin(r) * k, w: Math.sqrt(9.81 * k), a, p };
});

export const WU = {
  uWK: { value: null }, uWL: { value: null }, uWB: { value: new THREE.Vector4(KX - KR / 2, KZ - KR / 2, 1 / (KW * KR), 1 / (KH * KR)) },
  uWZ: { value: new THREE.Vector4(0, 0, PEGEL, 1) }, // Schicht im Lichtstapel, Stärke des Lichtmusters, Pegel, an
  uWE: { value: new THREE.Color(1, 1, 1) },           // Licht, das im Wasser gestreut wird
  uWR: { value: 0 },                                  // aufgewühlt (Sturm)
  uWS: { value: new THREE.Vector4(0, 0.35, 0.3, 0) }, // Brandung: Takt, Höhe der Brecher, Auflaufhöhe, Unterwasser
};
Object.assign(U, WU);

const LIT = '#if defined( STANDARD ) || defined( PHONG ) || defined( LAMBERT )';
const C = THREE.ShaderChunk;
C.fog_pars_fragment += `
${LIT}
uniform sampler2D uWK; uniform sampler2DArray uWL; uniform vec4 uWB, uWZ, uWS; uniform vec3 uWE; uniform float uWR;
// Bodenhöhe, Seegang, Hafen, Fluss
vec4 wKarte( vec2 p ) {
  vec2 u = ( p - uWB.xy ) * uWB.zw;
  vec4 k = textureLod( uWK, u, 0.0 );
  return mix( vec4( - 6.6, 0.0, 0.0, 1.0 ), k, smoothstep( 0.0, 0.03, u.x ) );
}
// ab = Lichtverlust je Meter (rot, grün, blau), innen = Eigenfarbe
void wFarbe( vec4 k, out vec3 ab, out vec3 innen ) {
  ab = mix( vec3( 0.42, 0.062, 0.052 ), vec3( 1.25, 0.72, 0.88 ), k.b ); ab = mix( ab, vec3( 1.05, 0.55, 0.85 ), k.a );
  innen = mix( mix( vec3( 0.004, 0.105, 0.120 ), vec3( 0.003, 0.048, 0.098 ), smoothstep( 2.5, 7.9, - 4.0 - k.r ) ), vec3( 0.016, 0.040, 0.034 ), k.b ); innen = mix( innen, vec3( 0.018, 0.050, 0.030 ), k.a );
  ab += vec3( 0.25, 0.30, 0.30 ) * uWR; innen = mix( innen, vec3( 0.030, 0.062, 0.066 ), uWR * 0.7 );
}
const vec3 SAND = vec3( 0.55, 0.45, 0.31 );
// Lichtstrahlen unter Wasser: das Lichtmuster entlang des Blicks aufsammeln
float wStrahl( vec3 p, vec2 px ) {
  vec3 d = p - cameraPosition; float l = min( length( d ), 22.0 ); d = normalize( d ); float s = 0.0, g = 0.0; float j = fract( 52.98 * fract( dot( px, vec2( 0.0671, 0.00584 ) ) ) );
  float wf = floor( uWZ.x );
  for ( int i = 0; i < 9; i ++ ) { float t = l * ( float( i ) + 0.25 + 0.5 * j ) / 9.0; vec3 q = cameraPosition + d * t; float k = exp( - t * 0.10 ); s += k * smoothstep( 0.22, 0.46, textureLod( uWL, vec3( ( q.xz + vec2( 0.42, 0.25 ) * q.y ) / 9.0, wf ), 2.0 ).r ); g += k; }
  return uWZ.y * s / g;
}
float wZufall( float n ) { return fract( abs( sin( n * 1.71 + 0.3 ) ) * 91.37 ); }
float wVers( float z ) { return 0.30 * sin( z * 0.031 + 1.3 ) + 0.17 * sin( z * 0.083 + 4.1 ) + 0.05 * sin( z * 0.21 + 0.7 ); }
float wGr( float n ) { return 0.55 + 0.45 * wZufall( n ); }
float wZunge( float z, float n ) { return 1.0 + 0.17 * sin( z * 0.47 + n * 2.1 ) + 0.10 * sin( z * 1.13 + n * 4.7 ) + 0.05 * sin( z * 2.6 + n ); }
// Auflaufen am Strand: Höhe über dem Pegel, Fortschritt 0…1, höchster Stand dieser Welle, Nummer
vec4 wLauf( float z ) {
  float f = uWS.x + wVers( z ); float n = floor( f ); float p = f - n;
  float up = uWS.z * wGr( n ) * wZunge( z, n );
  return vec4( up * smoothstep( 0.0, 0.32, p ) * ( 1.0 - smoothstep( 0.30, 0.98, p ) ), p, up, n );
}
#endif
`;
C.opaque_fragment += `
${LIT}
#ifndef WASSER
if ( uWZ.w > 0.5 ) {
  vec3 wP = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz;
  float wT = uWZ.z - wP.y;
  #ifdef STRAND
    wT += wNass.x;
  #endif
  if ( ( wT > 0.0 || uWS.w > 0.5 ) && wP.x > - 172.0 && wT < 30.0 ) {
    vec4 wk = wKarte( wP.xz );
    vec3 wa, wi; wFarbe( uWS.w > 0.5 ? wKarte( cameraPosition.xz ) : wk, wa, wi );
    vec3 wv = wP - cameraPosition; float wl = length( wv );
    float weg = uWS.w > 0.5 ? wl : wT / clamp( - wv.y / wl, 0.45, 1.0 ); // von oben gebrochen: der Weg im Wasser ist nie sehr flach
    // Lichtmuster: tanzende Linien, tiefer unten schwächer
    float ws = uWZ.y * smoothstep( 0.02, 0.55, wT ) * exp( - wT * 0.24 ) * smoothstep( 90.0, 30.0, wl ) * ( 1.0 - 0.75 * max( wk.b, wk.a ) );
    if ( ws > 0.01 ) {
      float lo = max( 0.0, log2( wl * 0.05 ) ); vec2 wq = ( wP.xz + vec2( 0.35, 0.2 ) * wP.y ) / ${K.laenge.toFixed(1)}; float wf = floor( uWZ.x );
      float c = mix( textureLod( uWL, vec3( wq, wf ), lo ).r, textureLod( uWL, vec3( wq, mod( wf + 1.0, ${K.bilder.toFixed(1)} ) ), lo ).r, uWZ.x - wf ) * 4.0;
      gl_FragColor.rgb *= 1.0 + 0.75 * ws * ( c - 1.0 );
    }
    #ifdef STRAND
      gl_FragColor.rgb = mix( gl_FragColor.rgb, SAND * uWE * ( 0.35 + 0.65 * min( 1.0, dot( gl_FragColor.rgb, vec3( 1.0 ) ) * 1.6 ) ), 0.85 * smoothstep( - 0.05, 0.35, wT ) * wk.g ); // heller Meeresgrund
    #endif
    vec3 wt = exp( - wa * weg );
    gl_FragColor.rgb = gl_FragColor.rgb * wt * exp( - wa * max( wT, 0.0 ) * 0.45 ) + wi * uWE * ( 1.0 - wt ) * ( uWS.w > 0.5 ? 0.75 + 2.2 * wStrahl( wP, gl_FragCoord.xy ) : 1.0 );
  }
}
#endif
#endif
`;

/** Nasser Sand am Strand (Geländematerial) */
export function strand(mat) {
  mat.defines = { ...mat.defines, STRAND: '' };
  const alt = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    alt?.call(mat, sh, r);
    sh.uniforms.uWSch = SCH; for (const k of ['uSp', 'uSpM', 'uSpA']) sh.uniforms[k] = EIGEN[k];
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if ( uWZ.w > 0.5 && uWS.w < 0.5 ) { // so tief, dass man ihn nicht sieht (oder so fern, dass das Wasser ihn deckt)
        vec3 p = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz; float t = uWZ.z - p.y;
        if ( t > 1.2 && p.x > - 172.0 ) { vec3 a, i; wFarbe( wKarte( p.xz ), a, i ); float l = length( vViewPosition ); if ( l * ( cameraPosition.y - uWZ.z ) > 290.0 * ( cameraPosition.y - p.y ) || dot( exp( - a * t / clamp( ( cameraPosition.y - p.y ) / l, 0.45, 1.0 ) ), vec3( 0.25, 0.4, 0.35 ) ) < 0.015 ) { gl_FragColor = vec4( i, 1.0 ); return; } }
      }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      vec4 wNass = vec4( 0.0 ); // Wasserstand hier, Schaumrest, Film
      if ( uWZ.w > 0.5 ) {
        vec3 wp = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz; float e = wp.y - uWZ.z;
        if ( e < 1.4 && e > - 0.7 && wp.x > 560.0 ) {
          float of = wKarte( wp.xz ).g;
          if ( of > 0.02 ) {
            vec4 L = wLauf( wp.z ); float up2 = uWS.z * wGr( L.w - 1.0 ) * wZunge( wp.z, L.w - 1.0 );
            float r1 = sin( wp.x * 0.9 + sin( wp.z * 0.7 ) * 2.0 ) * sin( wp.z * 0.53 + 2.0 );
            float film = max( L.y < 0.31 ? L.x : L.z * ( 1.0 - 0.5 * ( L.y - 0.31 ) / 0.69 ), up2 * 0.5 * ( 1.0 - L.y * 1.6 ) );
            float dunkel = smoothstep( 1.55, 1.0, e / uWS.z + 0.12 * r1 ) * of * smoothstep( - 0.35, 0.05, e );
            float gl = smoothstep( - 0.01, 0.05, film - e ) * of * smoothstep( - 0.7, - 0.15, e );
            diffuseColor.rgb *= mix( 1.0, 0.66, dunkel ) * mix( 1.0, 0.84, gl );
            roughnessFactor = mix( mix( roughnessFactor, 0.62, dunkel ), 0.13, gl * 0.95 );
            wNass = vec4( min( L.x, 0.0 ), 0.0, gl, 0.0 );
            // Schaumrest, den die Welle an ihrem höchsten Punkt liegen lässt
            float lin = smoothstep( 0.05, 0.0, abs( e - L.z * 0.95 ) ) * step( 0.3, L.y ) * ( 1.0 - L.y ) + smoothstep( 0.04, 0.0, abs( e - up2 * 0.95 ) ) * max( 0.0, 0.25 - L.y );
            if ( lin * of > 0.02 ) { vec2 t = texture2D( uWSch, wp.zx * 0.42 ).rg; float f = smoothstep( 0.62, 0.8, t.r + lin * 0.25 ) * lin * of; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.85 ), min( 1.0, f * 1.2 ) ); roughnessFactor = mix( roughnessFactor, 0.8, f ); }
          }
        }
      }`)
      .replace('#include <common>', '#include <common>\nuniform sampler2D uWSch, uSp; uniform mat4 uSpM; uniform float uSpA;')
      .replace('#include <opaque_fragment>', `
        if ( wNass.z * uSpA > 0.02 ) { // Spiegelbild im Wasserfilm
          vec3 p = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz; vec3 v = normalize( p - cameraPosition ); float f = 0.03 + 0.8 * pow( 1.0 - max( 0.0, - v.y ), 4.0 );
          vec4 q = uSpM * vec4( p.x + v.x * 8.0, p.y - v.y * 8.0, p.z + v.z * 8.0, 1.0 ); vec4 b = textureLod( uSp, q.xy / q.w, 1.6 );
          outgoingLight = mix( outgoingLight, b.rgb / max( b.a, 0.01 ), min( 1.0, b.a ) * f * wNass.z );
        }
        #include <opaque_fragment>`);
  };
  const key = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => `strand${key ? key() : ''}`;
  return mat;
}

const SCH = { value: null };
const EIGEN = {
  uW1: { value: null }, uW2: { value: null }, uW3: { value: null }, uW4: { value: null }, uWSch: SCH, uWH: { value: new THREE.Color() }, // Himmelslicht
  uWD: { value: DUENUNG.map(() => new THREE.Vector4()) }, // Dünung: k, Phase, Höhe
  uWF: { value: new THREE.Vector4(1, 0, 0, 0) },   // Kräuselung, Schaumkämme, Boote in der Nähe, Nacht
  uWG: { value: new THREE.Vector4(0, 0, 1, 100) }, // Netz: Mitte, innerer Abstand, Wachstum
  uWSo: { value: new THREE.Vector3(0, 1, 0) }, uWSk: { value: new THREE.Color() },
  uWRi: { value: null }, uWRc: { value: new THREE.Vector4(0, 0, 1 / RW, 0) }, // Ringe: Bild, Ecke, 1 / Breite, an
  uWBo: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, // Kielwasser: Ort und Fahrt der nächsten Boote
  uSp: { value: null }, uSpM: { value: new THREE.Matrix4() }, uSpA: { value: 0 },
};

const FORM = `
uniform sampler2D uW1, uW2, uW3, uW4; uniform vec4 uWF; uniform vec4 uWD[5]; // Wellenkacheln: 58, 21, 4,7 und 10,3 m
const mat2 WR1 = mat2( 0.891, 0.454, -0.454, 0.891 ); const mat2 WR3 = mat2( 0.788, -0.616, 0.616, 0.788 );
// Brecher vor dem Strand. s = Abstand zur Wasserlinie. Höhe, Steigung nach s, Schaum am Kamm, Schaumteppich dahinter
vec4 wBrecher( float s, float z ) {
  if ( s > 118.0 || s < - 12.0 ) return vec4( 0.0 );
  float f = uWS.x + wVers( z ) + 4.0 * log( 1.0 + max( s, - 10.0 ) / 36.0 );
  float n = floor( f ), p = f - n; float a1 = wGr( n ), a2 = wGr( n + 1.0 ); float dp = 4.0 / ( 36.0 + max( s, - 10.0 ) );
  float hs = 0.75 + 0.25 * sin( z * 0.061 + n * 2.4 ); a1 *= hs; a2 *= 0.75 + 0.25 * sin( z * 0.061 + ( n + 1.0 ) * 2.4 );
  float env = uWS.y * smoothstep( 118.0, 42.0, s ) * mix( 0.42, 1.0, smoothstep( 48.0, 15.0, s ) ) * mix( 0.12, 1.0, smoothstep( 1.0, 13.0, s ) );
  float vo = pow( p, 11.0 ), hi = exp( - p * 4.6 ) * ( 1.0 - p );
  // Bruchstelle: mal weiter draußen, mal erst kurz vor dem Ufer – so reißt die weiße Linie auf
  float bs = 10.0 * sin( z * 0.043 + n * 1.9 ) + 5.0 * sin( z * 0.117 + n * 5.3 ) + 2.5 * sin( z * 0.31 + n );
  float br = smoothstep( 21.0 + 24.0 * uWS.y, 8.0 + 14.0 * uWS.y, s - bs * smoothstep( 4.0, 16.0, s ) ) * smoothstep( - 2.0, 1.0, s );
  float ka = max( smoothstep( 0.80, 0.97, p ) * a2, exp( - p * 9.0 ) * a1 );
  return vec4( env * ( a2 * vo + a1 * hi - 0.17 ), env * dp * ( a2 * 11.0 * pow( p, 10.0 ) - a1 * exp( - p * 4.6 ) * ( 5.6 - 4.6 * p ) ), br * ka, br * exp( - p * 2.1 ) * a1 );
}
`;

function material(stufe, netz, spiegel) {
  const m = alsBoden(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0, transparent: true, side: THREE.DoubleSide }));
  m.defines = { ...m.defines, WASSER: '', WQ: stufe, ...(netz ? { NETZ: '' } : {}), ...(spiegel ? { SPIEGEL: '' } : {}) };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, EIGEN);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uWK; uniform vec4 uWB, uWZ, uWS, uWG; varying vec3 vWP; varying vec3 vWQ; varying vec2 vWD;
        ${C.fog_pars_fragment.match(/float wZufall[\s\S]*?\n}\n(?=#endif)/)[0]}
        ${FORM}`)
      .replace('#include <begin_vertex>', `vec3 transformed = position; vWQ = vec3( position.xz, 0.0 ); vWD = vec2( 0.0 );
        #ifdef NETZ
        {
          float r = uWG.z * ( pow( uWG.w, position.y ) - 1.0 ); float ab = max( r * ${(6.283 / NETZ.a).toFixed(4)}, ( r + uWG.z ) * log( uWG.w ) / ${NETZ.r.toFixed(1)} ); // Abstand der Netzpunkte
          vec2 q = uWG.xy + position.xz * r; q.x = max( q.x, 559.0 );
          float h = 0.0; vec2 v = vec2( 0.0 );
          #if WQ > 1
            vec2 u = ( q - uWB.xy ) * uWB.zw; vec4 k = textureLod( uWK, u, 0.0 ); k.g *= smoothstep( 0.0, 0.03, u.x );
            float s = ( uWZ.z - k.r ) / 0.07;
            if ( k.g > 0.003 && r < 700.0 ) {
              float tief = smoothstep( 4.0, 60.0, s );
              for ( int i = 0; i < 5; i ++ ) { vec4 d = uWD[ i ]; float kk = length( d.xy ); float a = d.w * k.g * tief * ( 1.0 - smoothstep( 0.9, 2.2, ab * kk ) ); float t = dot( d.xy, q ) - d.z; float si = sin( t ), co = cos( t ); h += a * si; v += d.xy / kk * ( a * 0.9 * co ); vWD += d.xy * ( a * co / ( 1.0 - 0.9 * a * kk * si ) ); }
              float nah = 1.0 - smoothstep( 0.8, 2.4, ab );
              if ( nah > 0.0 ) h += ( textureLod( uW1, WR1 * q / 58.0, 0.0 ).r - 0.5 ) * ${(2 * W.hoehe * (58 / W.laenge)).toFixed(3)} * 0.5 * uWF.x * nah * k.g * tief + ( textureLod( uW2, q / 21.0, 0.0 ).r - 0.5 ) * ${(2 * W.hoehe * (21 / W.laenge)).toFixed(3)} * 0.8 * uWF.x * nah * k.g * tief;
              if ( s < 118.0 ) { vec4 L = wLauf( q.y ); h = mix( L.x, h + wBrecher( s, q.y ).x, smoothstep( 0.0, 9.0, s ) ) * k.g; h = max( h, k.r + 0.035 - uWZ.z ); }
            }
          #endif
          vWQ = vec3( q, h ); transformed = vec3( q.x + v.x, uWZ.z + h, q.y + v.y );
        }
        #endif
        vWP = transformed;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>
        varying vec3 vWP; varying vec3 vWQ; varying vec2 vWD; uniform sampler2D uWSch, uWRi; uniform vec4 uWRc; uniform vec4 uWBo[ 4 ]; uniform vec3 uWSo, uWSk, uWH; uniform sampler2D uSp; uniform mat4 uSpM; uniform float uSpA;
        ${FORM}`)
      .replace('#include <normal_fragment_maps>', `
        vec2 wq = vWQ.xy; float wd = length( vViewPosition ); vec4 wk = wKarte( vWP.xz );
        float ws = ( uWZ.z - wk.r ) / 0.07; vec4 wl = vec4( 0.0 ), wb = vec4( 0.0 ); float wh = vWP.y - uWZ.z;
        vec2 ne = vec2( 0.0 ); float ruhig = mix( 1.0, 0.42, max( wk.b, wk.a ) ); float kr = uWF.x * ruhig;
        // Kräuselung in drei Größen aus der Simulation
        vec4 w2 = texture2D( uW2, wq / 21.0 );
        #if WQ > 1
          vec4 w1 = texture2D( uW1, WR1 * wq / 58.0 ); vec4 w3 = texture2D( uW3, WR3 * wq / 4.7 );
          float fe = 1.0 - smoothstep( 30.0, 120.0, wd );
          ne = ( ( w1.gb * 2.0 - 1.0 ) * WR1 * 0.55 + ( w2.gb * 2.0 - 1.0 ) * 1.05 + ( w3.gb * 2.0 - 1.0 ) * WR3 * ( 0.95 * fe )
          #if WQ > 2
            + ( texture2D( uW4, WR3 * wq / 10.3 + 0.37 ).gb * 2.0 - 1.0 ) * WR3 * 0.7
          #endif
          ) * ( ${W.steil.toFixed(2)} * kr );
        #else
          vec4 w1 = texture2D( uW3, WR3 * wq / 5.6 );
          ne = ( ( w2.gb * 2.0 - 1.0 ) * 1.15 + ( w1.gb * 2.0 - 1.0 ) * WR3 * 0.75 ) * ( ${W.steil.toFixed(2)} * kr );
        #endif
        if ( wk.g > 0.003 ) {
          #if WQ == 2
          ne += vWD;
          #elif WQ > 2 // Dünung je Bildpunkt: läuft bis zum Horizont
          float tie = smoothstep( 4.0, 60.0, ws ) * wk.g;
          for ( int i = 0; i < 5; i ++ ) { vec4 d = uWD[ i ]; float kk = length( d.xy ); float t = dot( d.xy, wq ) - d.z; float a = d.w * tie * exp( - wd * kk * 0.012 ); ne += d.xy * ( a * cos( t ) / ( 1.0 - 0.9 * a * kk * sin( t ) ) ); }
          #endif
          if ( ws < 118.0 ) {
            wl = wLauf( vWP.z ); wb = wBrecher( ws, vWP.z ) * wk.g;
            float ue = smoothstep( 0.0, 9.0, ws );
            #if WQ > 1
              wh = ws < 14.0 ? mix( wl.x, wb.x, ue ) * wk.g : wh;
            #else
              wh = ( wl.x - uWS.z * 0.85 ) * wk.g * smoothstep( 14.0, 2.0, ws );
            #endif
            vec2 zs = vec2( wKarte( vWP.xz + vec2( 3.0, 0.0 ) ).r - wk.r, wKarte( vWP.xz + vec2( 0.0, 3.0 ) ).r - wk.r ); // Gefälle des Bodens: zeigt zum Ufer
            ne += - normalize( zs + 1e-5 ) * ( wb.y * ue * ( 1.0 - smoothstep( 60.0, 200.0, wd ) ) );
            ne *= mix( 0.35, 1.0, smoothstep( 0.0, 10.0, ws ) );
          }
        }
        float wri = 0.0; // Schaum aus Ringen und Kielwasser
        #if WQ > 1
          vec2 ru = ( vWP.xz - uWRc.xy ) * uWRc.z;
          if ( uWRc.w > 0.5 && ru.x > 0.01 && ru.y > 0.01 && ru.x < 0.99 && ru.y < 0.99 ) {
            vec4 r0 = textureLod( uWRi, ru, 0.0 ); float rr = smoothstep( 0.0, 0.08, min( min( ru.x, ru.y ), min( 1.0 - ru.x, 1.0 - ru.y ) ) );
            ne += vec2( textureLod( uWRi, ru + vec2( ${(1 / 256).toFixed(6)}, 0.0 ), 0.0 ).r - r0.r, textureLod( uWRi, ru + vec2( 0.0, ${(1 / 256).toFixed(6)} ), 0.0 ).r - r0.r ) * ( 4.0 * rr ); wri = r0.b * rr;
          }
          if ( uWF.z > 0.5 && wd < 400.0 ) for ( int i = 0; i < 4; i ++ ) { // Kielwasser: Schaumstreifen in der Mitte und zwei Bugwellen
            vec4 b = uWBo[ i ]; float v = length( b.zw ); if ( v < 0.05 ) continue;
            vec2 r = b.zw / v; vec2 q = vWP.xz - b.xy; float l = - dot( q, r ), s = abs( dot( q, vec2( - r.y, r.x ) ) ); float L = 7.0 + 9.0 * v;
            if ( l < - 2.6 || l > L || s > 1.2 + l * 0.36 ) continue;
            float aus = smoothstep( L, L * 0.25, l ) * min( 1.0, v * 0.8 ); float arm = 0.55 + max( 0.0, l + 2.4 ) * 0.30;
            float bug = exp( - pow( ( s - arm ) / ( 0.16 + max( l, 0.0 ) * 0.02 ), 2.0 ) ); wri = max( wri, aus * max( 0.62 * bug, 0.6 * smoothstep( 0.8 + l * 0.05, 0.1, s ) * smoothstep( 1.6, 2.6, l ) ) );
            ne += vec2( - r.y, r.x ) * ( sign( dot( q, vec2( - r.y, r.x ) ) ) * bug * aus * 0.12 );
          }
        #endif
        vec3 wn = normalize( vec3( - ne.x, 1.0, - ne.y ) );
        float unten = cross( dFdx( vWP ), dFdy( vWP ) ).y < 0.0 ? 1.0 : 0.0; // von unten gesehen
        float sg = uWF.x * ruhig * ( 0.02 + 0.13 * ( 1.0 - exp( - wd * 0.011 ) ) ); // Streuung der Wellen, die kleiner als ein Bildpunkt sind
        normal = normalize( ( viewMatrix * vec4( wn, 0.0 ) ).xyz );
        roughnessFactor = pow( 2.0 * sg * sg + 0.00012, 0.25 );`)
      // Licht auf weißer Fläche messen: damit werden Wasserkörper und Schaum beleuchtet
      .replace('#include <lights_fragment_maps>', '')
      .replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;', `
        vec3 V = normalize( cameraPosition - vWP ); vec3 E = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
        E += uWH;
        float dicke = uWZ.z + wh - wk.r; float nv = max( dot( wn, V ), 0.0 );
        // Spiegelung (raue See spiegelt im Mittel weniger als glatte)
        float tr = max( wk.b, wk.a ); float F = mix( 0.02, 0.055, tr ) + 0.95 * pow( 1.0 - nv, mix( 5.0, 3.4, tr ) * exp( - 2.69 * sg ) ) / ( 1.0 + 22.7 * pow( sg, 1.5 ) );
        vec3 R = reflect( - V, wn ); R.y = abs( R.y ) + sg * 0.5 + 0.01; R = normalize( R );
        vec3 sp = vec3( 0.0 );
        #if defined( USE_ENVMAP )
          sp = textureCubeUV( envMap, envMapRotation * R, max( 0.05, sg * 2.2 ) ).rgb * envMapIntensity;
        #endif
        sp *= mix( mix( vec3( 1.0 ), vec3( 0.80, 0.94, 0.86 ), wk.b ), vec3( 0.42, 0.66, 0.40 ), wk.a ); // trübes Wasser färbt den Himmel ein
        // Hafen und Fluss: flach gespiegelt sieht man die Mauer gegenüber, nicht den hellen Himmel
        #ifdef SPIEGEL
          float wand = tr * ( 1.0 - uSpA );
        #else
          float wand = tr;
        #endif
        vec3 Eg = mix( vec3( dot( E, vec3( 0.3, 0.5, 0.2 ) ) ), E, 0.3 ); sp = mix( sp, vec3( 0.050, 0.064, 0.056 ) * Eg, wand * ( 1.0 - smoothstep( 0.12, 0.40, R.y + ( ne.x + ne.y ) * 0.5 ) ) * 0.92 );
        #ifdef SPIEGEL
        if ( uSpA > 0.01 ) {
          vec4 sq = uSpM * vec4( vWP + R * ( 9.0 + wd * 0.12 ), 1.0 ); vec2 su = sq.xy / sq.w; vec2 sr = smoothstep( vec2( 0.0 ), vec2( 0.03 ), su ) * smoothstep( vec2( 1.0 ), vec2( 0.97 ), su );
          vec4 sb = textureLod( uSp, su, 0.6 + 14.0 * sg ); sb.a = min( sb.a, 1.0 ); sb *= sr.x * sr.y * uSpA;
          sp = sp * ( 1.0 - sb.a ) + sb.rgb;
        }
        #endif
        vec3 wa, wi; wFarbe( wk, wa, wi );
        float weg = max( dicke, 0.0 ) / clamp( V.y, 0.45, 1.0 ); vec3 T = exp( - wa * weg );
        float deck = max( smoothstep( 0.30, 0.03, dot( T, vec3( 0.25, 0.4, 0.35 ) ) ), smoothstep( 110.0, 260.0, wd ) );
        #if WQ < 2
          deck = max( deck, 1.0 - dot( T, vec3( 0.2, 0.4, 0.4 ) ) );
        #endif
        vec3 kp = ( SAND * T * exp( - wa * dicke * 0.45 ) + wi * ( 1.0 - T ) ) * E;
        // Licht, das durch die Kämme scheint
        float kh = clamp( ( wh + ( w2.r - 0.5 ) * 0.6 * kr ) * 1.6 + 0.12, 0.0, 1.0 );
        kp += ( wi * 2.2 + vec3( 0.0, 0.05, 0.045 ) * wk.g ) * uWSk * ( kh * pow( max( 0.0, dot( normalize( vec3( - uWSo.x, 0.12, - uWSo.z ) ), V ) ), 3.0 ) * 0.55 + kh * 0.12 ) * ( 1.0 - nv * 0.5 );
        // Schaum
        float decke = 0.0; vec2 sc = vec2( 0.0 );
        #if WQ > 1
        if ( wk.g > 0.003 || wri > 0.01 ) {
          vec2 fq = vec2( vWP.z, vWP.x + wl.x * 9.0 * smoothstep( 16.0, 0.0, ws ) );
          decke = max( wb.z * 1.05, wb.w * 0.62 ) + smoothstep( 9.0, 0.0, ws ) * 0.34 * ( 1.0 - wl.y * 0.6 ) * step( ws, 118.0 );
          decke = max( decke, smoothstep( 0.075, 0.01, dicke ) * ( wl.y < 0.36 ? 0.95 : 0.5 ) * step( ws, 12.0 ) );
          float km = max( w2.a, w1.a * 0.9 ) * uWF.y * wk.g * smoothstep( 30.0, 80.0, ws );
          decke = wk.g > 0.003 ? decke : 0.0; decke = clamp( max( max( decke, km ), wri ), 0.0, 1.0 );
          if ( decke > 0.01 ) {
            sc = mix( texture2D( uWSch, fq * 0.155 ).rg, texture2D( uWSch, fq.yx * 0.41 + 0.3 ).rg, vec2( 0.42, 0.65 ) );
            float sf = smoothstep( 1.0 - decke, 1.0 - decke + mix( 0.24, 0.6, smoothstep( 20.0, 160.0, wd ) ), sc.r ) * smoothstep( 0.0, 0.16, decke );
            decke = sf * ( 0.62 + 0.38 * sc.g );
          }
        }
        #else
          if ( wk.g > 0.003 && ws < 60.0 ) {
            decke = max( max( wb.z, wb.w * 0.5 ), max( smoothstep( 11.0, 3.0, ws ) * 0.3 * ( 1.0 - wl.y * 0.6 ), smoothstep( 0.07, 0.01, dicke ) * 0.7 * step( ws, 14.0 ) ) );
            float t = texture2D( uWSch, vec2( vWP.z, vWP.x + wl.x * 9.0 ) * 0.17 ).r; decke = smoothstep( 1.0 - decke, 1.25 - decke, t ) * smoothstep( 0.0, 0.16, decke ) * 0.85;
          }
        #endif
        vec3 glanz = reflectedLight.directSpecular * ( 0.5 * smoothstep( 0.0, 0.04, dicke ) );
        vec3 ob = sp * F + glanz; float oa = 1.0 - ( 1.0 - deck ) * ( 1.0 - F );
        vec3 wf = kp * ( deck * ( 1.0 - F ) ) + ob;
        wf = mix( wf, E * 0.86, decke ); oa = mix( oa, 1.0, decke );
        oa = max( oa, min( 1.0, max( ob.r, max( ob.g, ob.b ) ) * 0.9 ) );
        vec3 outgoingLight = wf / max( oa, 0.001 );
        diffuseColor.a = oa * smoothstep( 0.0, 0.03, dicke );
        if ( unten > 0.5 && uWS.w > 0.5 ) {
          wFarbe( wKarte( cameraPosition.xz ), wa, wi ); // von unten: über einem heller Kreis (Himmel), sonst spiegelt die Oberfläche das dunkle Wasser
          vec3 rf = refract( - V, normalize( vec3( wn.x * 1.8, - wn.y, wn.z * 1.8 ) ), 1.12 ); float fe2 = dot( rf, rf ) > 0.0 ? smoothstep( 0.02, 0.5, rf.y ) : 0.0; // Fenster zum Himmel, größer als in echt
          vec3 hi = vec3( 0.0 );
          #if defined( USE_ENVMAP )
            hi = textureCubeUV( envMap, envMapRotation * normalize( rf + vec3( 0.0, 0.05, 0.0 ) ), 0.1 ).rgb * envMapIntensity * 1.3;
          #endif
          vec3 tu = exp( - wa * wd * 0.9 ); float st = 0.75 + 2.2 * wStrahl( vWP, gl_FragCoord.xy );
          vec3 dk = ( SAND * 0.35 * exp( - wa * 5.0 ) + wi * 1.1 ) * uWE * ( 0.8 + 1.4 * smoothstep( 0.1, 0.5, length( ne ) ) );
          outgoingLight = mix( mix( dk, hi * vec3( 0.75, 1.0, 1.0 ), fe2 ), E * 0.35, decke * 0.6 ) * tu + wi * uWE * st * ( 1.0 - tu ); diffuseColor.a = 1.0;
        }`);
  };
  m.customProgramCacheKey = () => `wasser${stufe}${netz ? 'n' : ''}${spiegel ? 's' : ''}`;
  return m;
}

const STUFEN = { low: 1, on: 2, ultra: 3 };
const mische = (a, b, t) => a + (b - a) * t;
const weich = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Wasser {
  /** hoehe(x, z) = Boden, flach = Netz für Fluss und See (ruhiges Wasser westlich von x = 560) */
  constructor({ renderer, scene, hoehe, flach }) {
    this.renderer = renderer; this.scene = scene; this.hoehe = hoehe; this.zeit = 0; this.ort = [0, 0, 0, 0]; this.boote = []; this.unter = false; this.see = 0.2; this.stufe = 'on'; this.U = { ...WU, ...EIGEN };
    const stapel = (daten, P, format) => { const t = new THREE.DataArrayTexture(daten, P.n, P.n, P.bilder); t.format = format; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
    this.wellen = stapel(new Uint8Array(W.n * W.n * W.bilder * 4).fill(128), W, THREE.RGBAFormat); WU.uWL.value = stapel(new Uint8Array(K.n * K.n * K.bilder).fill(64), K, THREE.RedFormat);
    this.kacheln = new Kacheln(renderer, this.wellen);
    this.bereit = Promise.all([DATEN.wellen.then((d) => { this.wellen.image.data = d; this.wellen.needsUpdate = true; this.roh = d; }), DATEN.licht.then((d) => { WU.uWL.value.image.data = d; WU.uWL.value.needsUpdate = true; })]);
    const s = new THREE.TextureLoader().load('./img/schaum.webp'); s.wrapS = s.wrapT = THREE.RepeatWrapping; s.anisotropy = 4; s.colorSpace = THREE.NoColorSpace; SCH.value = s;
    WU.uWK.value = this.karte(hoehe); this.felder(flach);
    // Netz rund um die Kamera: Richtung in x/z, Abstand 0…1 in y (der Shader zieht es auseinander)
    const pos = []; const idx = []; const { a, r } = NETZ;
    for (let j = 0; j <= r; j++) for (let i = 0; i <= a; i++) { const w = ((i + (j & 1) * 0.5) / a) * Math.PI * 2; pos.push(Math.sin(w), j / r, Math.cos(w)); }
    for (let j = 0; j < r; j++) for (let i = 0; i < a; i++) { const o = j * (a + 1) + i; idx.push(o, o + a + 1, o + 1, o + 1, o + a + 1, o + a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    this.meer = this.netz(g); this.fluss = this.netz(flach);
    // Hintergrund unter Wasser: überall dasselbe Blaugrün statt Himmel
    this.tiefe = new THREE.Mesh(new THREE.SphereGeometry(500, 12, 8), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, fog: false })); this.tiefe.renderOrder = -2; this.tiefe.frustumCulled = false; this.tiefe.visible = false; scene.add(this.tiefe);
    this.setStufe('on');
  }

  netz(g) { const o = new THREE.Mesh(g); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 1; o.name = 'cWater'; this.scene.add(o); return o; }

  karte(hoehe) {
    const d = new Uint16Array(KW * KH * 4); const h16 = THREE.DataUtils.toHalfFloat; const D = this.K = new Float32Array(KW * KH * 4);
    // Bodenhöhe erst alle 8 m; dazwischen nur dort genau, wo die Wasserlinie in der Nähe ist
    const g = new Float32Array(KW * KH); const X = (i) => KX + i * KR; const Z = (j) => KZ + j * KR;
    for (let j = 0; j < KH; j++) for (let i = 0; i < KW; i++) if ((!(j & 1) || j === KH - 1) && (!(i & 1) || i === KW - 1)) g[j * KW + i] = hoehe(X(i), Z(j));
    for (let j = 0; j < KH; j++) for (let i = 0; i < KW; i++) {
      if ((!(j & 1) || j === KH - 1) && (!(i & 1) || i === KW - 1)) continue;
      const i0 = i === KW - 1 ? i : i & ~1; const i1 = Math.min(KW - 1, i0 + 2 * (i !== i0)); const j0 = j === KH - 1 ? j : j & ~1; const j1 = Math.min(KH - 1, j0 + 2 * (j !== j0));
      const a = g[j0 * KW + i0]; const b = g[j0 * KW + i1]; const c = g[j1 * KW + i0]; const e = g[j1 * KW + i1]; const lo = Math.min(a, b, c, e); const hi = Math.max(a, b, c, e);
      g[j * KW + i] = lo > 1.5 || hi < -8.5 || hi - lo < 0.04 ? (a + b + c + e) / 4 : hoehe(X(i), Z(j));
    }
    for (let j = 0; j < KH; j++) for (let i = 0; i < KW; i++) {
      const x = KX + i * KR; const z = KZ + j * KR; const o = (j * KW + i) * 4;
      // Hafen: hinter der Seebrücke nach Süden bis zum Südufer, nach Osten offen
      const sued = weich(212, 252, z) * (1 - weich(508, 560, z)); const hafen = sued * (1 - weich(705, 850, x));
      const fluss = weich(218, 236, z) * (1 - weich(250, 264, z)) * (1 - weich(690, 740, x));
      D[o] = Math.max(-16, g[j * KW + i]); D[o + 1] = Math.max(0, 1 - sued * (1 - weich(700, 860, x)) * 0.985 - 0.985 * fluss); D[o + 2] = hafen * (1 - fluss); D[o + 3] = fluss; for (let k = 0; k < 4; k++) d[o + k] = h16(D[o + k]);
    }
    const t = new THREE.DataTexture(d, KW, KH, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }

  /** Kästen um alles offene Wasser (für die Frage: ist Wasser im Bild?) */
  felder(flach) {
    const kasten = (a, b, c, d) => new THREE.Box3(new THREE.Vector3(a, PEGEL - 1, b), new THREE.Vector3(c, PEGEL + 0.8, d));
    this.see_ = [kasten(1004, -4600, 5600, 0), kasten(1004, 0, 5600, 4600), kasten(620, -4600, 1004, KZ), kasten(620, KZ + KH * KR, 1004, 4600)];
    for (let J = 0; J < KH; J += 24) for (let I = 0; I < KW; I += 28) {
      let a = 1e9; let b = 1e9; let c = -1e9; let d = -1e9;
      for (let j = J; j < Math.min(KH, J + 25); j++) for (let i = I; i < Math.min(KW, I + 29); i++) if (this.K[(j * KW + i) * 4] < PEGEL + 0.7) { const x = KX + i * KR; const z = KZ + j * KR; a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, z); d = Math.max(d, z); }
      if (c > a) this.see_.push(kasten(a - KR, b - KR, c + KR, d + KR));
    }
    const M = new Map(); const p = flach.attributes.position; const n = flach.index ? flach.index.count : p.count;
    for (let i = 0; i < n; i += 3) {
      const v = [0, 1, 2].map((k) => (flach.index ? flach.index.getX(i + k) : i + k)); const x = v.map((k) => p.getX(k)); const z = v.map((k) => p.getZ(k));
      const key = `${Math.floor(x[0] / 80)},${Math.floor(z[0] / 80)}`; const q = kasten(Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)); if (M.has(key)) M.get(key).union(q); else M.set(key, q);
    }
    this.fluss_ = [...M.values()];
  }

  /** Bodenhöhe, Seegang, Hafen, Fluss (wie wKarte im Shader) */
  stelle(x, z) {
    const o = this.ort; const u = (x - KX) / KR; if (u < -0.5) { o[0] = -6.6; o[1] = 0; o[2] = 0; o[3] = 1; return o; }
    const a = Math.max(0, Math.min(KW - 1.001, u)); const b = Math.max(0, Math.min(KH - 1.001, (z - KZ) / KR)); const i = a | 0; const j = b | 0; const p = a - i; const q = b - j; const k = (j * KW + i) * 4; const K_ = this.K;
    for (let n = 0; n < 4; n++) o[n] = (K_[k + n] * (1 - p) + K_[k + 4 + n] * p) * (1 - q) + (K_[k + KW * 4 + n] * (1 - p) + K_[k + KW * 4 + 4 + n] * p) * q;
    return o;
  }

  /** Höhe aus dem Wellenstapel (−1…1) an Kachelstelle u, v */
  roheHoehe(u, v, s) {
    const n = W.n; const x = (u - Math.floor(u)) * n; const y = (v - Math.floor(v)) * n; const i = x | 0; const j = y | 0; const p = x - i; const q = y - j; const i1 = (i + 1) % n; const j1 = (j + 1) % n; const f = s | 0; const o = f * n * n; const R = this.roh;
    return (((R[(o + j * n + i) * 4] * (1 - p) + R[(o + j * n + i1) * 4] * p) * (1 - q) + (R[(o + j1 * n + i) * 4] * (1 - p) + R[(o + j1 * n + i1) * 4] * p) * q) / 255 - 0.5) * 2;
  }

  /** Wie hoch steht das Wasser hier gerade über (oder unter) dem Pegel? Dieselbe Rechnung wie im Shader. */
  welle(x, z) {
    if (this.stufe === 'low' || x < 556 || !this.roh || !this.schicht) return 0;
    const [boden, g] = this.stelle(x, z); if (g < 0.003) return 0;
    const s = (PEGEL - boden) / 0.07; const tief = weich(4, 60, s); let h = 0;
    for (const d of EIGEN.uWD.value) h += d.w * tief * Math.sin(d.x * x + d.y * z - d.z);
    h += tief * EIGEN.uWF.value.x * W.hoehe * (this.roheHoehe((0.891 * x - 0.454 * z) / 58, (0.454 * x + 0.891 * z) / 58, this.schicht[2]) * (58 / W.laenge) * 0.5 + this.roheHoehe(x / 21, z / 21, this.schicht[0]) * (21 / W.laenge) * 0.8);
    if (s < 118) {
      const S = WU.uWS.value; const gr = (n) => { const a = Math.abs(Math.sin(n * 1.71 + 0.3)) * 91.37; return 0.55 + 0.45 * (a - Math.floor(a)); }; const vers = 0.3 * Math.sin(z * 0.031 + 1.3) + 0.17 * Math.sin(z * 0.083 + 4.1) + 0.05 * Math.sin(z * 0.21 + 0.7);
      let f = S.x + vers; let n = Math.floor(f); let p = f - n; const zunge = 1 + 0.17 * Math.sin(z * 0.47 + n * 2.1) + 0.1 * Math.sin(z * 1.13 + n * 4.7) + 0.05 * Math.sin(z * 2.6 + n);
      const lauf = S.z * gr(n) * zunge * weich(0, 0.32, p) * (1 - weich(0.3, 0.98, p));
      const m = Math.max(s, -10); f += 4 * Math.log(1 + m / 36); n = Math.floor(f); p = f - n;
      const a1 = gr(n) * (0.75 + 0.25 * Math.sin(z * 0.061 + n * 2.4)); const a2 = gr(n + 1) * (0.75 + 0.25 * Math.sin(z * 0.061 + (n + 1) * 2.4));
      const env = S.y * (1 - weich(42, 118, s)) * mische(0.42, 1, 1 - weich(15, 48, s)) * mische(0.12, 1, weich(1, 13, s));
      h = mische(lauf, h + env * (a2 * Math.pow(p, 11) + a1 * Math.exp(-p * 4.6) * (1 - p) - 0.17), weich(0, 9, s)); h = Math.max(h, boden + 0.035 - PEGEL);
    }
    return h * g;
  }

  /** Ringe und Schaum auf dem Wasser anstoßen: r = Umkreis, kraft in m, schaum 0…1 */
  stoss(x, z, r = 0.4, kraft = 0.05, schaum = 0) { if (this.stufe !== 'low') this.ringe?.stoss(x, z, r, kraft, schaum); }

  /** Fahrende Boote melden sich hier je Bild (Kielwasser): Ort, Fahrt in m/s */
  boot(x, z, vx, vz) { this.boote.push([x, z, vx, vz]); }

  setStufe(v) {
    this.stufe = v; const q = STUFEN[v] || 2;
    this.meer.material = (this.m ||= {})[v] ||= material(q, true, q > 2); this.fluss.material = (this.f ||= {})[v] ||= material(q, false, q > 2);
    this.meer.receiveShadow = this.fluss.receiveShadow = q > 1;
    this.kacheln.setAnzahl([2, 3, 4][q - 1], [1, 2, 4][q - 1]);
    if (q > 2) this.spiegel ||= new Spiegel(this.renderer);
    if (q > 1) this.ringe ||= new Ringe(this.renderer);
  }

  /** wind 0…1 aus dem Wetter, tag = DayNight */
  update(dt, { wind = 0.2, tag, ort }) {
    const c = this.scene.userData.kamera; this.dt = dt; if (ort) this.mitte = ort;
    if (this.boote.length) { // die vier nächsten Boote bekommen Kielwasser
      const m = ort || c; if (m) this.boote.sort((a, b) => Math.hypot(a[0] - m.x, a[1] - m.z) - Math.hypot(b[0] - m.x, b[1] - m.z));
    }
    EIGEN.uWBo.value.forEach((v, i) => { const b = this.boote[i]; if (b) v.set(...b); else v.set(0, 0, 0, 0); }); this.boote.length = 0;
    this.zeit += dt; const t = this.zeit; this.see += (wind - this.see) * Math.min(1, dt * 0.15); const s = this.see;
    const schicht = (l) => ((t / (W.dauer * Math.sqrt(l / W.laenge))) % 1) * W.bilder;
    this.schicht = [schicht(21), schicht(4.7), schicht(58), schicht(10.3)];
    WU.uWR.value = weich(0.35, 1, s); const h = mische(0.12, 0.95, s); DUENUNG.forEach((d, i) => EIGEN.uWD.value[i].set(d.kx, d.kz, (d.w * t - d.p) % (Math.PI * 2), h * d.a));
    EIGEN.uWF.value.set(mische(0.72, 1.45, Math.pow(s, 0.8)), weich(0.25, 0.85, s) * 3.4, EIGEN.uWBo.value[0].z || EIGEN.uWBo.value[0].w ? 1 : 0, tag.night || 0);
    WU.uWS.value.set((t / TAKT) % 997, mische(0.34, 1.35, s), mische(0.26, 0.62, s), WU.uWS.value.w);
    const so = tag.sun; const hoch = Math.max(0.05, tag.lightDir.y); const st = tag.state;
    WU.uWZ.value.x = ((t / K.dauer) % 1) * K.bilder; WU.uWZ.value.y = Math.min(1, so.intensity * 0.42) * weich(0.02, 0.3, hoch) * (1 - (st.night || 0)) * (this.stufe === 'low' ? 0 : 1);
    EIGEN.uWSo.value.copy(tag.lightDir); EIGEN.uWSk.value.copy(so.color).multiplyScalar(so.intensity / Math.PI);
    const E = WU.uWE.value; E.copy(so.color).multiplyScalar((so.intensity * hoch) / Math.PI);
    const H = tag.hemi; const Hi = EIGEN.uWH.value.copy(st.zenith).add(st.horizon).multiplyScalar(0.8 * st.env); E.add(Hi); E.r += (H.color.r * H.intensity) / Math.PI; E.g += (H.color.g * H.intensity) / Math.PI; E.b += (H.color.b * H.intensity) / Math.PI;
  }

  /** vor dem Zeichnen: Netz unter die Kamera, Spiegelbild */
  vor(cam) {
    const P = cam.position; const pg = this.pegel?.(P.x, P.z); const u = pg === PEGEL && P.y < PEGEL + this.welle(P.x, P.z) - 0.02; this.unter = u;
    cam.updateMatrixWorld(); _f.setFromProjectionMatrix(_m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let H = this.sicht?.an ? this.sicht.horizont : null; if (H && !(Math.abs(H.x - P.x) + Math.abs(H.y - P.z) < 6)) H = null; // Verdeckung vom letzten Bild
    const da = (L) => u || L.some((b) => _f.intersectsBox(b) && !(H && H.kasten(b.min.x, b.min.z, b.max.x, b.max.z, b.max.y)));
    const drin = this.innen?.(); this.meer.visible = !drin && da(this.see_); this.fluss.visible = !drin && da(this.fluss_); const an = this.meer.visible || this.fluss.visible;
    WU.uWZ.value.w = an ? 1 : 0; WU.uWS.value.w = u ? 1 : 0; this.tiefe.visible = u; EIGEN.uSpA.value = 0;
    if (!an) return;
    if (this.himmel && u) { this.himmelAn = this.himmel.visible; this.himmel.visible = false; }
    this.kacheln.rechnen(this.schicht);
    if (this.ringe && this.stufe !== 'low') this.ringe.rechnen(this.dt, this.mitte || P); else EIGEN.uWRc.value.w = 0;
    this.dt = 0;
    const r0 = Math.max(1.2, Math.abs(cam.position.y - PEGEL) * 0.35);
    EIGEN.uWG.value.set(cam.position.x, cam.position.z, r0, NETZ.R / r0 + 1);
    if (u) { this.tiefe.position.copy(cam.position); const E = WU.uWE.value; const t = weich(2.5, 7.9, PEGEL - this.hoehe(cam.position.x, cam.position.z)); this.tiefe.material.color.setRGB(mische(0.004, 0.003, t) * E.r, mische(0.105, 0.048, t) * E.g, mische(0.12, 0.098, t) * E.b).multiplyScalar(1.1); if (this.scene.fog) { this.nebel = this.scene.fog.density; this.scene.fog.density = 0.0001; } }
    if (this.stufe === 'ultra' && !u) this.spiegel.bild(this, cam);
  }

  /** nach dem Zeichnen: Himmel und Dunst wie vorher */
  nach() {
    if (this.nebel !== undefined) { this.scene.fog.density = this.nebel; this.nebel = undefined; }
    if (this.himmelAn !== undefined) { this.himmel.visible = this.himmelAn; this.himmelAn = undefined; }
  }
}

/** Wellen und Lichtmuster kommen aus dem Hintergrundprozess (ohne ihn wird hier gerechnet) */
const DATEN = (() => {
  const R = {}; const D = { wellen: new Promise((r) => { R.wellen = r; }), licht: new Promise((r) => { R.licht = r; }) }; let da = false;
  const selbst = async () => { if (da) return; da = true; const m = await import('./wellen.js'); R.wellen(m.rechneWellen()); await new Promise((r) => { setTimeout(r, 60); }); R.licht(m.rechneLicht()); };
  try {
    const w = new Worker(new URL('./wellenwerker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { if (data.wellen) { da = true; R.wellen(data.wellen); } if (data.licht) { R.licht(data.licht); w.terminate(); } };
    w.onerror = selbst; w.postMessage(1);
  } catch { selbst(); }
  return D;
})();

/** Ringe um Schwimmer und Boote: eine kleine Wellenfläche (64 × 64 m), die mit der Figur mitwandert und nur rechnet, wenn etwas platscht */
class Ringe {
  constructor(renderer) {
    this.renderer = renderer; this.cam = new THREE.Camera(); this.szene = new THREE.Scene(); this.neu = []; this.ruhe = 99; this.rest = 0; this.x = this.z = 0;
    const ziel = () => new THREE.WebGLRenderTarget(RN, RN, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.a = ziel(); this.b = ziel();
    this.mat = new THREE.ShaderMaterial({
      uniforms: { t: { value: null }, v: { value: new THREE.Vector2() }, s: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, f: { value: new Array(8).fill(0) }, leer: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 u; void main() { u = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: `uniform sampler2D t; uniform vec2 v; uniform vec4 s[8]; uniform float f[8]; uniform float leer; varying vec2 u; void main() {
        vec2 q = u + v; const float e = ${(1 / RN).toFixed(8)}; if ( leer > 0.5 || q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 ) { gl_FragColor = vec4( 0.0 ); return; }
        vec4 c = textureLod( t, q, 0.0 ); float m = ( textureLod( t, q + vec2( e, 0.0 ), 0.0 ).r + textureLod( t, q - vec2( e, 0.0 ), 0.0 ).r + textureLod( t, q + vec2( 0.0, e ), 0.0 ).r + textureLod( t, q - vec2( 0.0, e ), 0.0 ).r ) * 0.25;
        float h = c.r + ( c.r - c.g ) * 0.978 + ( m - c.r ) * 0.36; h *= 0.996; float sch = c.b * 0.975;
        for ( int i = 0; i < 8; i ++ ) if ( s[ i ].z > 0.0 ) { float d = length( u * ${RW.toFixed(1)} - s[ i ].xy ) / s[ i ].z; h -= s[ i ].w * exp( - d * d * 2.0 ); sch = max( sch, f[ i ] * smoothstep( 1.5, 0.4, d ) ); }
        gl_FragColor = vec4( clamp( h, - 0.6, 0.6 ), c.r, sch, 1.0 ); }`,
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.szene.add(m);
  }

  stoss(x, z, r, k, f) { if (this.neu.length < 24) this.neu.push([x, z, Math.max(0.3, r), k, f]); }

  rechnen(dt, m) {
    const N = this.neu; if (this.ruhe > 9 && !N.length) { EIGEN.uWRc.value.w = 0; return; }
    const weck = this.ruhe > 9; this.ruhe = N.length ? 0 : this.ruhe + dt; this.rest = Math.min(0.1, this.rest + dt); const U_ = this.mat.uniforms;
    let n = Math.min(3, Math.floor(this.rest * 30)); this.rest -= n / 30; if (weck) n = Math.max(1, n);
    if (n) {
      const R = this.renderer; const alt = R.getRenderTarget(); const auto = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
      const x = Math.round(m.x) - RW / 2; const z = Math.round(m.z) - RW / 2;
      for (let i = 0; i < n; i++) {
        U_.leer.value = weck && !i ? 1 : 0; U_.v.value.set((x - this.x) / RW, (z - this.z) / RW); this.x = x; this.z = z; U_.t.value = this.a.texture;
        U_.s.value.forEach((v, k) => { const s = i || weck ? null : N.shift(); if (s) { v.set(s[0] - x, s[1] - z, s[2], s[3]); U_.f.value[k] = s[4]; } else v.set(0, 0, 0, 0); });
        R.setRenderTarget(this.b); R.render(this.szene, this.cam); [this.a, this.b] = [this.b, this.a];
      }
      R.setRenderTarget(alt); R.shadowMap.autoUpdate = auto;
    }
    EIGEN.uWRi.value = this.a.texture; EIGEN.uWRc.value.set(this.x, this.z, 1 / RW, 1);
  }
}

/** Aus dem Wellenstapel wird je Bild und Größe eine fertige Kachel (zwei Schichten gemischt, mit Verkleinerungen) */
class Kacheln {
  constructor(renderer, stapel) {
    this.renderer = renderer; this.cam = new THREE.Camera(); this.szene = new THREE.Scene(); this.namen = ['uW2', 'uW3', 'uW1', 'uW4']; this.ziele = []; this.n = 0;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { a: { value: stapel }, t: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 u; void main() { u = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: `uniform highp sampler2DArray a; uniform float t; varying vec2 u; void main() { float f = floor( t ); gl_FragColor = mix( textureLod( a, vec3( u, f ), 0.0 ), textureLod( a, vec3( u, mod( f + 1.0, ${W.bilder.toFixed(1)} ) ), 0.0 ), t - f ); }`,
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.szene.add(m);
  }

  setAnzahl(n, scharf) {
    if (n === this.n && scharf === this.scharf) return;
    this.ziele.forEach((z) => z.dispose()); this.n = n; this.scharf = scharf;
    this.ziele = this.namen.slice(0, n).map((k) => { const z = new THREE.WebGLRenderTarget(W.n, W.n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: scharf }); EIGEN[k].value = z.texture; return z; });
  }

  rechnen(schicht) {
    if (!schicht) return;
    const R = this.renderer; const alt = R.getRenderTarget(); const auto = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
    this.ziele.forEach((z, i) => { this.mat.uniforms.t.value = schicht[i]; R.setRenderTarget(z); R.render(this.szene, this.cam); });
    R.setRenderTarget(alt); R.shadowMap.autoUpdate = auto;
  }
}

const FLACH = /^(c(Road|Walk|Curb|Mark\w|Apron|Lawn|Set|Slab|Path|Cobble|Yard|Bed|Sand|Track)|road|sidewalk|curb|mark|apron|glassIn|in\d)/;
const _kg = new THREE.Sphere(); const _f = new THREE.Frustum(); const _m4 = new THREE.Matrix4();

/** Spiegelbild der Umgebung in der Wasseroberfläche (nur Ultra) */
class Spiegel {
  constructor(renderer) {
    this.renderer = renderer; this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = false; this.liste = []; this.takt = 0; this.anteil = 0.5; this.von = new THREE.Vector3(); this.dreh = new THREE.Quaternion();
    this.ziel = new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 0 });
    EIGEN.uSp.value = this.ziel.texture;
  }
  /** Was sich im Wasser überhaupt spiegeln kann: nichts Flaches am Boden (von unten sieht man es nicht), nichts winzig Kleines */
  auswahl(w, cam) {
    const p = cam.position; const L = this.liste; L.length = 0;
    for (const o of w.scene.children) {
      if (o === w.meer || o === w.fluss || o === w.himmel || o === w.tiefe) continue;
      if (o.isLight) { L.push(o); continue; }
      const u = o.userData; const m = o.material; if (u.vehicle) continue;
      if (o.isMesh) {
        if (FLACH.test(o.name) || (!m.length && m.depthTest === false)) continue;
        if (o.frustumCulled || u.pooled) {
          const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const s = o.isInstancedMesh && !u.pooled ? (o.boundingSphere || (o.computeBoundingSphere(), o.boundingSphere)) : g.boundingSphere;
          if (u.pooled) { if (s.radius < 2.4) continue; } else {
            if (!g.boundingBox) g.computeBoundingBox(); _kg.copy(s).applyMatrix4(o.matrixWorld); const d = _kg.center.distanceTo(p) - _kg.radius;
            if (_kg.radius < Math.max(0.25, d * 0.02) || d > 900 || _kg.center.y + _kg.radius < PEGEL) continue;
            if (o.name.startsWith('hD') && g.boundingBox.distanceToPoint(p) > 30) continue; // Kleinteile an Häusern
            if (d > 160 && o.material === w.boden && g.boundingBox.max.y < 12) continue; // flaches Land
            if (!o.isInstancedMesh && o.matrixWorld.elements[5] > 0.99 && g.boundingBox.max.y - g.boundingBox.min.y < 0.5 && _kg.center.y > PEGEL + 1) continue;
          }
        }
      } else if (o.isGroup || o.type === 'Object3D') { const r = o.sicht?.r; if (r) { const d = _kg.center.setFromMatrixPosition(o.matrixWorld).distanceTo(p) - r; if (r < d * 0.02 || d > 900) continue; } } else if (o.isPoints || o.isLine || o.isSprite) { if (!o.visible) continue; }
      L.push(o);
    }
  }

  bild(w, cam) {
    const R = this.renderer; const p0 = cam.position; const an = p0.x > 380 && p0.y < 60; EIGEN.uSpA.value = an ? 1 : 0; if (!an) { this.da = false; return; }
    // Nur jedes zweite Bild neu: Dazwischen wird das letzte Spiegelbild von seiner eigenen Kamera aus weiterbenutzt
    if (this.da && (this.wechsel = !this.wechsel) && this.von.distanceToSquared(p0) < 4 && this.dreh.angleTo(cam.quaternion) < 0.12) return;
    this.da = true; this.von.copy(p0); this.dreh.copy(cam.quaternion);
    if (this.takt-- <= 0) { this.takt = 20; this.auswahl(w, cam); }
    const b = R.domElement.width; const hh = R.domElement.height; const f = Math.min(this.anteil, 960 / b); const bw = Math.round(b * f), bh = Math.round(hh * f);
    if (this.ziel.width !== bw || this.ziel.height !== bh) this.ziel.setSize(bw, bh);
    const c = this.cam; const S = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * PEGEL, 0, 0, 1, 0, 0, 0, 0, 1); cam.updateMatrixWorld();
    // gespiegelte Kamera: Bild wird zusätzlich senkrecht gekippt, damit die Umlaufrichtung der Dreiecke stimmt
    c.matrixWorld.multiplyMatrices(S, cam.matrixWorld).multiply(new THREE.Matrix4().makeScale(1, -1, 1)); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.position.setFromMatrixPosition(c.matrixWorld); c.projectionMatrix.copy(cam.projectionMatrix); const pm = c.projectionMatrix; pm.elements[0] /= 1.25; pm.elements[5] /= 1.15; const ph = pm.elements[9]; pm.elements[9] = -ph;
    // alles unter Wasser wegschneiden (schräge Vorderebene)
    const e = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(PEGEL - 0.05)).applyMatrix4(c.matrixWorldInverse); const p = pm.elements; const q = new THREE.Vector4((Math.sign(e.normal.x) + p[8]) / p[0], (Math.sign(e.normal.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    const cl = new THREE.Vector4(e.normal.x, e.normal.y, e.normal.z, e.constant); cl.multiplyScalar(2 / cl.dot(q)); p[2] = cl.x; p[6] = cl.y; p[10] = cl.z + 1; p[14] = cl.w;
    c.projectionMatrixInverse.copy(pm).invert();
    EIGEN.uSpM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(pm).multiply(c.matrixWorldInverse);
    const alle = w.scene.children; w.scene.children = this.liste;
    const alt = R.getRenderTarget(); const auto = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; const af = R.getClearAlpha(); const bg = w.scene.background; w.scene.background = null; WU.uWZ.value.w = 0; EIGEN.uSp.value = null; EIGEN.uSpA.value = 0;
    R.setRenderTarget(this.ziel); R.setClearAlpha(0); R.clear(); R.render(w.scene, c); R.setRenderTarget(alt); R.setClearAlpha(af); w.scene.background = bg; R.shadowMap.autoUpdate = auto; WU.uWZ.value.w = 1; EIGEN.uSp.value = this.ziel.texture; EIGEN.uSpA.value = 1;
    w.scene.children = alle; this.info = R.info.render.calls;
  }
}
