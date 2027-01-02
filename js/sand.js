import * as THREE from 'three';
import { mulberry32 } from './textures.js';
import { SEA } from './city/plan.js';

// Sand am Strand: feine Körnung, Windrippeln und Fußspuren als Relief. Ein einziges Bild (512 px = 5 m):
// Rot/Grün = Neigung der Mulden und Rippeln, Blau/Alpha = Neigung der Fußspuren.

const N = 512;

function sandBild() {
  const R = mulberry32(2207);
  /** weiches Rauschen, das an den Rändern nahtlos weiterläuft: Raster aus c × c Zufallswerten */
  const rausch = (c) => { const G = Float32Array.from({ length: c * c }, () => R() * 2 - 1); return (x, y) => { const u = (x / N) * c; const v = (y / N) * c; const i = Math.floor(u); const j = Math.floor(v); let a = u - i; let b = v - j; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); const g = (p, q) => G[((q + c) % c) * c + ((p + c) % c)]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; }; };
  const n1 = rausch(7); const n2 = rausch(19); const n3 = rausch(53); const n4 = rausch(150); const w = rausch(5); const fleck = rausch(4);
  const A = new Float32Array(N * N); const F = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const rippel = Math.sin((y / N) * Math.PI * 2 * 34 + w(x, y) * 7 + n2(x, y) * 1.3); const stark = Math.max(0, Math.min(1, fleck(x, y) * 1.6 + 0.45));
    A[y * N + x] = n1(x, y) * 5.5 + n2(x, y) * 2.6 + n3(x, y) * 1.0 + n4(x, y) * 0.55 + rippel * 0.62 * stark;
  }
  // Fußspuren: vier Wege aus versetzten Tritten, jeder Tritt aus Ballen und Ferse mit aufgeworfenem Rand
  const tritt = (cx, cy, a, l) => {
    const c = Math.cos(a); const s = Math.sin(a); const r = Math.ceil(l * 1.1);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const u = (i * c + j * s) / l; const v = (-i * s + j * c) / l;
      const q = Math.min(Math.hypot((u - 0.26) / 0.42, v / 0.27), Math.hypot((u + 0.38) / 0.26, v / 0.2));
      if (q > 1.7) continue;
      const k = q < 1 ? -5.5 * (1 - q * q) : 1.5 * Math.sin((q - 1) / 0.7 * Math.PI);
      const o = ((Math.round(cy + j) + N * 4) % N) * N + ((Math.round(cx + i) + N * 4) % N); F[o] = k < 0 ? Math.min(F[o], k) : F[o] < 0 ? F[o] : Math.max(F[o], k);
    }
  };
  for (const [x0, y0, a0, n] of [[30, 60, 0.35, 8], [480, 330, 2.5, 8], [210, 500, -1.2, 7], [90, 250, 1.75, 5]]) {
    let x = x0; let y = y0; let a = a0;
    for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; tritt(x - Math.sin(a) * 9 * s, y + Math.cos(a) * 9 * s, a + s * 0.12, 15); x += Math.cos(a) * 62; y += Math.sin(a) * 62; a += (R() - 0.5) * 0.4; }
  }
  for (let i = 0; i < 26; i++) tritt(R() * N, R() * N, R() * 7, 6 + R() * 7);
  const D = new Uint8Array(N * N * 4); const at = (Q, x, y) => Q[((y + N) % N) * N + ((x + N) % N)]; const b = (v) => Math.max(0, Math.min(255, Math.round(128 + v * 52)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4;
    D[o] = b(at(A, x - 1, y) - at(A, x + 1, y)); D[o + 1] = b(at(A, x, y - 1) - at(A, x, y + 1)); D[o + 2] = b(at(F, x - 1, y) - at(F, x + 1, y)); D[o + 3] = b(at(F, x, y - 1) - at(F, x, y + 1));
  }
  const t = new THREE.DataTexture(D, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/** Geländematerial: Wo der Boden sandfarben ist (Strand), Sand statt der Wiesenstruktur zeigen */
export function sandig(mat) {
  const bild = { value: sandBild() };
  const alt = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    alt?.call(mat, sh, r);
    sh.uniforms.uSand = bild;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uSand;')
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      vec2 sG = vec2( 0.0 ); vec3 sP = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz; float sL = 0.25 * log2( max( 1e-12, dot( dFdx( sP.xz ), dFdx( sP.xz ) ) * dot( dFdy( sP.xz ), dFdy( sP.xz ) ) ) ); // Bildstufe von Hand: textureLod ist in Verzweigungen erlaubt und günstig
      if ( sP.x > 560.0 && sP.z < 300.0 && sP.y > ${(SEA - 0.6).toFixed(2)} ) { // nur über Wasser
        float sK = smoothstep( 0.2, 0.34, vColor.r - vColor.b );
        if ( sK > 0.01 ) {
          float l = length( vViewPosition ), e = sP.y - ( ${SEA.toFixed(2)} ), h = 0.86; // e: Höhe über dem Meer
          h *= 1.0 + 0.05 * sin( sP.x * 0.31 + 2.1 * sin( sP.z * 0.083 ) ) * sin( sP.z * 0.19 + 1.7 * sin( sP.x * 0.11 ) ); // große, weiche Flecken
          if ( l < 80.0 ) {
            vec4 a = textureLod( uSand, sP.xz * 0.2, sL + 6.7 ) * 2.0 - 1.0; sG = a.rg;
            if ( l < 30.0 ) { // ganz nah: Fußspuren und eine zweite, gedrehte Lage gegen Wiederholung
              mat2 dr = mat2( 0.8, 0.6, -0.6, 0.8 ); vec4 b = textureLod( uSand, dr * sP.xz * 0.071 + 0.37, sL + 5.2 ) * 2.0 - 1.0;
              float tr = smoothstep( 1.0, 1.7, e ); // unten spült das Wasser die Spuren weg
              sG = a.rg * mix( 0.35, 1.0, tr ) + smoothstep( 30.0, 18.0, l ) * ( a.ba * 1.15 * tr * ( 0.55 + 0.45 * smoothstep( - 0.25, 0.25, b.r + b.g ) ) + b.rg * 0.6 );
              if ( l < 10.0 ) h += 0.3 * ( textureLod( uSand, sP.zx * 1.37, sL + 9.45 ).r - 0.5 ) * smoothstep( 10.0, 2.0, l );
            }
            sG *= smoothstep( 80.0, 20.0, l ) * sK; h += 0.10 * ( sG.x + sG.y );
          }
          diffuseColor.rgb = mix( diffuseColor.rgb, vColor.rgb * h * vec3( 1.02, 1.0, 0.965 ), sK );
        }
      }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n      normal = normalize( normal + ( viewMatrix * vec4( sG.x, 0.0, sG.y, 0.0 ) ).xyz * 0.55 );');
  };
  const key = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => `sand${key ? key() : ''}`;
  return mat;
}
