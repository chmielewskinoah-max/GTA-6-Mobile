import * as THREE from 'three';
import { imNebel } from './nebellicht.js';

// Lichtschein kleiner Glühbirnen (Lichterketten, Riesenrad): ein weicher Leuchtpunkt je Birne, der auf das
// Bild addiert wird. Ein einziges Netz für beliebig viele Birnen, nur nachts gezeichnet. Aus der Ferne werden
// die Punkte nicht kleiner als ein Bildpunkt, sondern schwächer – so flimmert nichts.
//
// Mit `muster` spielt das Riesenrad seine Lichterfolge: a = Winkel (0…1), r = Abstand von der Nabe (0…1).

const VERT = `
attribute vec3 farbe; attribute vec3 art; // art: Größe (m), Winkel 0…1, Abstand 0…1
uniform float px; uniform float nacht; uniform float zeit;
varying vec3 vC;
#include <fog_pars_vertex>
#ifdef MUSTER
  // vier Lichtbilder, die ineinander übergehen
  vec3 bild(float k, float a, float r, vec3 warm) {
    float t = zeit;
    if (k < 0.5) return warm;                                                     // ruhig warm
    if (k < 1.5) { float w = fract(a * 6.0 - t * 0.22); return mix(warm * 0.22, vec3(1.25, 1.1, 0.8), smoothstep(0.55, 1.0, w)); }  // Lauflicht im Kreis
    if (k < 2.5) { float w = fract(r * 1.6 - t * 0.3); vec3 f = mix(vec3(1.2, 0.42, 0.2), vec3(0.25, 0.85, 0.75), step(0.5, fract((r * 1.6 - t * 0.3) * 0.5))); return mix(f * 0.2, f * 1.15, smoothstep(0.35, 0.95, w)); } // Wellen von der Nabe nach außen
    float s = floor(mod(a * 12.0 + t * 0.35, 12.0)); float m = mod(s, 3.0);       // farbige Felder drehen sich
    return m < 0.5 ? vec3(1.2, 0.3, 0.2) : m < 1.5 ? vec3(1.15, 0.85, 0.5) : vec3(0.2, 0.75, 0.85);
  }
#endif
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float d = max(1.0, -mvPosition.z);
  float g = art.x * px / d;
  float klein = min(1.0, g / 3.0);
  gl_PointSize = clamp(g, 3.0, 64.0);
  vec3 c = farbe;
  #ifdef MUSTER
    float p = zeit / 16.0; float k = mod(floor(p), 4.0);
    c = mix(bild(k, art.y, art.z, c), bild(mod(k + 1.0, 4.0), art.y, art.z, c), smoothstep(0.9, 1.0, fract(p)));
  #endif
  vC = c * nacht * pow(klein, 1.25);
  // ganz nah: Schein zurücknehmen, sonst verdeckt er die Birne
  vC *= smoothstep(0.6, 4.0, d);
  #include <fog_vertex>
}`;
const FRAG = `
varying vec3 vC;
#include <fog_pars_fragment>
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r >= 1.0) discard;
  float f = 1.0 - r; f = f * f * f * 0.75 + smoothstep(0.34, 0.12, r) * 0.6;
  gl_FragColor = vec4(vC * f, 1.0);
  #include <fog_fragment>
}`;

export class Glimmer {
  /** punkte: [x, y, z, Größe, [r, g, b], Winkel, Abstand] */
  constructor(punkte, { muster = false } = {}) {
    const n = punkte.length; const pos = new Float32Array(n * 3); const farbe = new Float32Array(n * 3); const art = new Float32Array(n * 3);
    punkte.forEach(([x, y, z, s, c, a = 0, r = 0], i) => { pos.set([x, y, z], i * 3); farbe.set(c, i * 3); art.set([s, a, r], i * 3); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('farbe', new THREE.BufferAttribute(farbe, 3)); g.setAttribute('art', new THREE.BufferAttribute(art, 3));
    g.computeBoundingSphere();
    this.u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { px: { value: 400 }, nacht: { value: 0 }, zeit: { value: 0 } }]);
    const mat = imNebel(new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }));
    if (muster) mat.defines.MUSTER = '';
    this.mesh = new THREE.Points(g, mat);
    this.mesh.visible = false; this.mesh.renderOrder = 3;
    // Meter → Bildpunkte: halbe Bildhöhe × Brennweite der Kamera, die gerade zeichnet
    const v = new THREE.Vector4(); this.mesh.onBeforeRender = (r, s, cam) => { r.getCurrentViewport(v); this.u.px.value = v.w * 0.5 * cam.projectionMatrix.elements[5]; };
  }

  update(zeit, nacht, da = true) {
    this.mesh.visible = da && nacht > 0.02;
    if (!this.mesh.visible) return;
    this.u.zeit.value = zeit % 6400; this.u.nacht.value = nacht;
  }
}
