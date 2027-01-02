import * as THREE from 'three';
import { fernrand } from './nebellicht.js';

// Bewegte Lichtpunkte (Positionslichter, Pistenraupen in der Nacht, Blaulicht, Warnblinker):
// ein einziges Points-Objekt für alle. Wer etwas leuchten lassen will, meldet sich mit
// `sources.push(fn)`; fn(dots) ruft je Bild dots.add(…) auf. Bleibt auch aus großer Entfernung
// als kleiner Punkt sichtbar (kein Nebel, Mindestgröße in Pixeln).

export class Dots {
  constructor(scene, max = 96) {
    this.max = max;
    this.n = 0;
    this.sources = [];
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.BufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('aC', this.col);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uH: { value: 800 }, uFar: { value: 900 } },
      vertexShader: `attribute vec4 aC; uniform float uH, uFar; varying vec3 vC;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          ${fernrand('mv')}
          float d = -mv.z;
          float px = aC.w * uH * projectionMatrix[1][1] * 0.5 / max(d, 1.0);
          vC = aC.rgb * (1.0 - smoothstep(uFar * 1.6, uFar * 3.0, d)) * min(1.0, 0.35 + px / 6.0);
          gl_PointSize = clamp(px, 4.0, 220.0);
        }`,
      fragmentShader: `varying vec3 vC;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float a = pow(max(1.0 - r, 0.0), 2.4) + smoothstep(0.32, 0.12, r);
          gl_FragColor = vec4(vC * a, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.name = 'lichtpunkte';
    this.points.userData.outdoor = true;
    scene.add(this.points);
  }

  /** Lichtpunkt in Weltkoordinaten; size = Durchmesser des Scheins in m. */
  add(x, y, z, r, g, b, size) {
    if (this.n >= this.max) return;
    this.pos.setXYZ(this.n, x, y, z);
    this.col.setXYZW(this.n, r, g, b, size);
    this.n++;
  }

  update(height, viewDist) {
    this.n = 0;
    for (const f of this.sources) f(this);
    const U = this.mat.uniforms;
    U.uH.value = height;
    U.uFar.value = viewDist;
    this.points.visible = this.n > 0;
    if (!this.n) return;
    this.points.geometry.setDrawRange(0, this.n);
    for (const a of [this.pos, this.col]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
