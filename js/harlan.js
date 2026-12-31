import * as THREE from 'three';
import { ladeModelle, teilAus } from './ocm.js';
import { mitReifen, ohneReifen, reifenRing } from './reifen.js';
import { ohneLeerschild } from './kennzeichen.js';

// Marke Harlan: Dustcrown, ein altes, langes V8-Coupé (tools/auto/dustcrown.py → export_dust.py → packen.py).
// Der Rost ist kein Bild, sondern entsteht im Shader: Rauschen plus Zonen, an denen Blech zuerst rostet
// (Schweller, Radläufe, Nase, Heck, je ein Fleck auf Haube und Kofferdeckel). aRost trägt dafür je Ecke die
// ursprüngliche Lage am Auto (bleibt bei Dellen und losen Teilen gleich) und den Werkstoff.

const D = await ladeModelle('modelle/dustcrown.ocm');

const RAD_R = 0.375;
const RAD_B = 0.262;
const ZF = 1.69;
const ZR = -1.53;

// Werkstoffe der Anbauteile, erkennbar an der Dateifarbe (export_dust.py)
const CHROM = 1;      // Zierleisten: kaum Rost
const CHROMROST = 2;  // Stoßstangen, Grill, Rahmen
const STAHL = 3;      // Auspuff
const VINYL = 4;      // Dachbezug
const KENNUNG = new Map([[0xc8cacb, CHROM], [0xc8cbc8, CHROMROST], [0x3d3c3e, STAHL], [0x1c1b1a, VINYL]]);

const srgb8 = (c) => Math.round(255 * (c < 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));

/** Ergänzt das Attribut aRost (Lage am Auto, Werkstoff). */
export function rostAttribut(g) {
  const p = g.attributes.position.array;
  const c = g.attributes.color?.array;
  const n = p.length / 3;
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    a[i * 4] = p[i * 3]; a[i * 4 + 1] = p[i * 3 + 1]; a[i * 4 + 2] = p[i * 3 + 2];
    if (c) a[i * 4 + 3] = KENNUNG.get((srgb8(c[i * 3]) << 16) | (srgb8(c[i * 3 + 1]) << 8) | srgb8(c[i * 3 + 2])) || 0;
  }
  g.setAttribute('aRost', new THREE.BufferAttribute(a, 4));
  return g;
}

/** Zweitfarbe fürs Dach (Werkstatt): färbt den Vinylbezug. */
export function vinylFarbe(rost, col, farbe) {
  for (let i = 0; i < rost.length / 4; i++) if (rost[i * 4 + 3] === VINYL) farbe.toArray(col, i * 3);
}

// ---------------------------------------------------------------- Rost

let rauschBild = null;
/** Kachelbares Rauschen: R mit 8, G mit 16 Grundzellen je Kachel (Mittel 0,5, Streuung 0,1). */
function rauschen() {
  if (rauschBild) return rauschBild;
  const N = 256;
  let s = 4711;
  const zufall = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const kanal = (zellen) => {
    const w = new Float32Array(N * N);
    let amp = 1;
    for (let z = zellen; z <= N / 2; z *= 2, amp *= 0.62) {
      const gx = new Float32Array(z * z);
      const gy = new Float32Array(z * z);
      for (let i = 0; i < z * z; i++) { const a = zufall() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
      const st = z / N;
      for (let y = 0; y < N; y++) {
        const fy = y * st; const y0 = fy | 0; const v = fy - y0; const y1 = (y0 + 1) % z; const ev = v * v * v * (v * (v * 6 - 15) + 10);
        for (let x = 0; x < N; x++) {
          const fx = x * st; const x0 = fx | 0; const u = fx - x0; const x1 = (x0 + 1) % z; const eu = u * u * u * (u * (u * 6 - 15) + 10);
          const a = y0 * z + x0; const b = y0 * z + x1; const c = y1 * z + x0; const d = y1 * z + x1;
          const o = gx[a] * u + gy[a] * v + (gx[b] * (u - 1) + gy[b] * v - gx[a] * u - gy[a] * v) * eu;
          const m = gx[c] * u + gy[c] * (v - 1) + (gx[d] * (u - 1) + gy[d] * (v - 1) - gx[c] * u - gy[c] * (v - 1)) * eu;
          w[y * N + x] += (o + (m - o) * ev) * amp;
        }
      }
    }
    let q = 0;
    for (const x of w) q += x * x;
    const k = 0.1 / Math.sqrt(q / w.length);
    return w.map((x) => Math.max(0, Math.min(1, 0.5 + x * k)));
  };
  const R = kanal(8);
  const G = kanal(16);
  const px = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { px[i * 4] = R[i] * 255; px[i * 4 + 1] = G[i] * 255; px[i * 4 + 3] = 255; }
  rauschBild = new THREE.DataTexture(px, N, N);
  rauschBild.wrapS = rauschBild.wrapT = THREE.RepeatWrapping;
  rauschBild.magFilter = THREE.LinearFilter;
  rauschBild.minFilter = THREE.LinearMipmapLinearFilter;
  rauschBild.generateMipmaps = true;
  rauschBild.anisotropy = 4;
  rauschBild.needsUpdate = true;
  return rauschBild;
}

const ZONEN = `
uniform sampler2D uRausch;
varying vec4 vRost;
float hZone(vec3 p) {
  float ax = abs(p.x);
  float r = smoothstep(0.52, 0.28, p.y) * 0.95;
  float d = min(length(p.zy - vec2(${ZF}, ${RAD_R})), length(p.zy - vec2(${ZR}, ${RAD_R})));
  if (p.y > 0.33 && ax > 0.6) r = max(r, smoothstep(0.655, 0.465, d));
  r = max(r, smoothstep(2.45, 2.8, abs(p.z + 0.01)) * 0.7);
  float oben = smoothstep(0.8, 0.92, p.y);
  r = max(r, 0.55 * exp(-((p.z + 2.0) * (p.z + 2.0) / 0.3 + (p.x - 0.55) * (p.x - 0.55) / 0.22)) * oben);
  r = max(r, 0.65 * exp(-((p.z - 2.05) * (p.z - 2.05) / 0.28 + (p.x + 0.3) * (p.x + 0.3) / 0.2)) * oben);
  return mix(r, -0.6, step(1.0, p.y));
}`;

/**
 * Lässt ein Material rosten. art: 'lack' (Karosserie) oder 'trim' (Anbauteile je nach Werkstoff).
 * innen: Rückseiten abdunkeln (eigenes Modell bei Schaden und Werkstatt-Optik).
 */
function rostig(m, art, innen) {
  const lack = art === 'lack';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRausch = { value: rauschen() };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aRost;\nvarying vec4 vRost;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRost = aRost;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${ZONEN}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float hRost = 0.0;
  float hR = ${lack ? 'roughness' : '0.75'};
  float hM = ${lack ? 'metalness' : '0.0'};
  {
    // schräge Abwicklung: läuft ohne Naht von der Flanke über Kotflügel und Haube
    vec2 hP = vec2(vRost.z + 0.9 * vRost.x, vRost.y - 0.85 * abs(vRost.x));
    vec2 hA = texture2D(uRausch, hP * 0.2875).rg;
    float hF = texture2D(uRausch, hP * 0.6875).g;
    vec2 hB = texture2D(uRausch, hP.yx * 2.4 + 0.37).rg;
    ${lack ? `float hW = hA.r + (hF - 0.5) * 0.6 + (hB.g - 0.5) * 0.3 + hZone(vRost.xyz) * 0.3 - 0.03;
    // ausgeblichene Stellen im alten Lack
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.15 + 0.03, smoothstep(0.42, 0.62, hA.g));`
    : `float hK = vRost.w;
    float hW = -1.0;
    if (hK > 0.5 && hK < 1.5) { hW = hA.r + (hF - 0.5) * 0.62 - 0.13; hR = 0.2; hM = 0.9; }
    else if (hK > 1.5 && hK < 2.5) { hW = hA.r + (hF - 0.5) * 0.6 + (hB.g - 0.5) * 0.3 + 0.03; hR = 0.22; hM = 0.9; }
    else if (hK > 2.5 && hK < 3.5) { hW = hA.r + (hF - 0.5) * 0.62 + 0.25; hR = 0.5; hM = 0.4; }`}
    hRost = smoothstep(0.672, 0.718, hW);
    float hSaum = smoothstep(0.62, 0.7, hW);
    vec3 hC = mix(vec3(0.045, 0.017, 0.008), vec3(0.17, 0.056, 0.016), smoothstep(0.36, 0.66, hB.r));
    hC = mix(hC, vec3(0.28, 0.115, 0.035), smoothstep(0.57, 0.74, hB.g) * 0.7);
    diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(0.1, 0.043, 0.017), hSaum${lack ? '' : ' * 0.6'}), hC, hRost);
    hR = mix(hR, 0.93, hRost);
    hM = mix(hM, 0.08, hRost);
  }${innen ? '\n  if (!gl_FrontFacing) diffuseColor.rgb *= 0.15;' : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = hR;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = hM;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n  material.clearcoat *= 1.0 - hRost;\n#endif');
  };
  m.customProgramCacheKey = () => `harlan-${art}${innen ? '-i' : ''}`;
  return m;
}

const seite = (innen) => (innen ? { vertexColors: true, side: THREE.DoubleSide } : {});
/** Alter, matt gewordener Lack mit Rost. */
export const altLack = (innen = false) => rostig(new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.25, ...seite(innen) }), 'lack', innen);
/** Lackarten aus der Werkstatt: neuer Glanz, der Rost bleibt. */
export const neuLack = (o) => rostig(new THREE.MeshPhysicalMaterial({ ...o, ...seite(true) }), 'lack', true);
/** Chrom, Vinyl, Sitze, Gummi. */
export const altTeile = (innen = false) => rostig(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'trim', innen);

// ---------------------------------------------------------------- Modell

const gefaerbt = new Map();
/** Serienrad mit Speichen und Rand in Wunschfarbe. */
function radFarbe(rad, hex) {
  let g = gefaerbt.get(hex);
  if (!g) {
    g = rad.clone();
    const c = new THREE.Color(hex);
    const a = g.attributes.color.array;
    for (let i = 0; i < a.length; i += 3) if (srgb8(a[i]) === 150 && srgb8(a[i + 1]) === 151) c.toArray(a, i);
    gefaerbt.set(hex, g);
  }
  return g;
}

/** Fertiger Fahrzeugtyp für traffic.js (gleiche Felder wie buildType in cars.js). */
export function harlanTypen() {
  if (!D) return [];
  const g = (n, farbe) => rostAttribut(teilAus(D, n, farbe));
  const o = (n, farbe) => teilAus(D, n, farbe);
  // Reifen mit Weißring und weißer Schrift aus reifen.js statt des mitgelieferten
  const GUMMI = new Set([29, 13, 196]);
  const rad = mitReifen(ohneReifen(teilAus(D, 'rad', true, [1 / RAD_B, 1 / RAD_R, 1 / RAD_R]), ([r], q) => GUMMI.has(r) && q > 0.55), reifenRing('ami', { felge: 0.615 }));
  const wheels = [];
  for (const s of [1, -1]) for (const z of [ZF, ZR]) wheels.push({ x: s * 0.855, z, r: RAD_R, w: RAD_B, front: z > 0 });
  return [{
    name: 'Harlan Dustcrown', brand: 'Harlan', model: 'Dustcrown', length: 5.94, width: 2.05, mass: 1950,
    seat: { x: 0.45, y: 0.5, z: 0.2 }, door: { x: 1.78, z: 0.2 }, windowPos: { x: 0.9, y: 1.1, z: 0.2 },
    lamps: { hx: 0.735, hy: 0.665, hz: 2.85, tx: 0.53, ty: 0.71, tz: -2.86 },
    engine: 'front', wheelR: RAD_R, base: ZF - ZR, wheels,
    body: { zF: ZF, zR: ZR, rF: RAD_R, rR: RAD_R, gap: 0.08, ws: 0.97, rf: 0.33, rr: -1.03, re: -1.65, belt: 0.93, mirror: { x: 1.05, y: 0.96, z: 0.79, root: 0.97 } },
    palette: ['#1b1b1e', '#1b1b1e', '#1b1b1e', '#1b1b1e', '#5b2320', '#2f4a45', '#8a8064', '#4a3322', '#34455c'],
    tips: [[0.66, 0.29, -3.0], [-0.66, 0.29, -3.0]],
    // alter, großer V8: viel Drehmoment von unten, geht oben die Puste aus
    perf: { Pw: 84, aT: 6.6, vmax: 238, brake: 11 },
    motor: { cyl: 8, idle: 620, red: 5200, launch: 2600, gears: 3, sub: 0.75, rasp: 0.35, bright: 0.5, box: 'auto' },
    // weich: Karosserie wankt und nickt an langen Federn und schwingt nach (traffic.physics, driving.js)
    handling: { grip: 14.5, maxSteer: 0.6, steerRate: 6, yawResp: 5.5, driftYaw: 1.6, driftHold: 0.9, driftLose: 1.7, slideGrip: 1.5, power: 0.25, roll: 0.03, weich: 1 },
    hi: { paint: g('nah_lack', false), glass: o('nah_glas', false), trim: ohneLeerschild(g('nah_trim'), [0.552, 0.509, 0.402]), lights: o('nah_licht') },
    lo: { paint: g('fern_lack', false), glass: o('fern_glas', false), trim: g('fern_trim'), lights: o('fern_licht') },
    stoffe: { paint: 'harlanLack', trim: 'harlanTrim' }, rost: true,
    wheelHi: rad, radFarbe: (hex) => radFarbe(rad, hex), wheelStyle: { color: '#96979a' },
    selten: 0.5, ohneLaunch: true, // keine Launch Control im alten Wagen
  }];
}
