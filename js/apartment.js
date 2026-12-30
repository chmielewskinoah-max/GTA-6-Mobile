import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { paint } from './geom.js';
import { createInteriorKit } from './interiors.js';
import { signTexture } from './textures.js';
import { drawChannel, CHANNELS } from './tv.js';
import { HOME_AT } from './city/streets.js';
import { Wohnlicht, Lichttafel, wohnShader, SPOTS, FARBEN } from './wohnlicht.js';
import { Kueche, Wohnen, SITZORTE, STUHL_Z } from './wohnen.js';

// Eigene Wohnung im Hochhaus: draußen nur das Portal, der Raum selbst entsteht erst beim ersten
// Betreten (hinter der Schwarzblende) hoch über der Stadt. Drinnen wird die Außenwelt gar nicht
// gezeichnet; hinter den Scheiben liegt ein Bild der echten Stadt, aufgenommen aus der Höhe der
// Wohnung – nach Blickrichtung abgetastet, damit es wie echte Ferne wirkt.

const HOME = { x: HOME_AT.x, z: HOME_AT.z + 20 }; // hier steht der Raum (hoch über dem Hochhaus)
const Y0 = 600;      // hier steht der Raum (weit über allem)
const X0 = -9;       // Westfenster
const X1 = 7;
const Z0 = -8;       // Nordfenster
const Z1 = 6;
const H = 3.3;

// ---------------------------------------------------------------- Portal am Hochhaus

/**
 * Eingang am Sockelbau. put/mats = Töpfe der Stadt (world.js). Gibt die Lage zurück.
 * site: { x, z, y, nx, nz (nach außen), eye }, hoehe(x, z): Gelände (der Gehweg liegt am Hang)
 */
export function buildEntrance({ put: putRaw, propMat, lightMat, colliders, renderer, nightLights, site, hoehe }) {
  // gebaut wird mit der Wand bei x = 0 und der Straße in −x, dann an die Stelle gedreht
  const wall = 0;
  const z = 0;
  const y = site.y;
  const turn = Math.atan2(site.nz, -site.nx);
  const cs = Math.cos(turn);
  const sn = Math.sin(turn);
  const put = (key, mat, g) => putRaw(key, mat, g.rotateY(turn).translate(site.x, 0, site.z));
  const solid = (c) => {
    const lx = (c.minX + c.maxX) / 2;
    const lz = (c.minZ + c.maxZ) / 2;
    const hl = (c.maxX - c.minX) / 2;
    const hw = (c.maxZ - c.minZ) / 2;
    const cx = site.x + lx * cs + lz * sn;
    const cz = site.z - lx * sn + lz * cs;
    const ex = Math.abs(cs) * hl + Math.abs(sn) * hw;
    const ez = Math.abs(sn) * hl + Math.abs(cs) * hw;
    colliders.push({ obb: true, cx, cz, ux: cs, uz: -sn, hl, hw, minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, minY: y - 1, maxY: c.maxY, cam: c.cam });
  };
  const B = (sx, sy, sz, color, lx, ly, lz, key = 'props', mat = propMat) => put(key, mat, paint(new THREE.BoxGeometry(sx, sy, sz), color).translate(wall - lx, y + ly + sy / 2, z + lz));
  const C = (rt, rb, h, seg, color, lx, ly, lz) => put('props', propMat, paint(new THREE.CylinderGeometry(rt, rb, h, seg), color).translate(wall - lx, y + ly + h / 2, z + lz));
  const stone = '#d8d0c0';
  const dark = '#23262b';
  const gold = '#c9a24a';
  const boden = (lx, lz) => hoehe(site.x - lx * cs + lz * sn, site.z + lx * sn + lz * cs) - hoehe(site.x - 1.5 * cs, site.z + 1.5 * sn); // Gehweg gegenüber der Türmitte
  const TIEF = 0.4; // so weit reichen Pfeiler, Kübel und Stützen in den Hang
  const STUFE = Math.max(boden(0.05, -1.9), boden(0.62, -1.9), boden(0.05, 1.9), boden(0.62, 1.9)) + 0.015; // ebene Schwelle in der Türnische
  // Rahmen aus hellem Stein, Vordach, Stufe, Glastüren
  for (const s of [-1, 1]) {
    B(0.62, 3.7 + TIEF, 0.9, stone, 0.31, -TIEF, s * 2.35);
    B(0.66, 0.24 + TIEF, 0.98, '#b9b09d', 0.33, -TIEF, s * 2.35);
    B(0.1, 3.0, 0.06, gold, 0.66, 0.4, s * 1.95);
    // Wandleuchte: Wandplatte, Glaskörper davor, Deckel und Boden aus Metall
    B(0.03, 0.5, 0.2, dark, 0.635, 2.0, s * 2.35);
    B(0.11, 0.36, 0.13, '#fff2d6', 0.705, 2.07, s * 2.35, 'homeLight', lightMat);
    for (const h of [2.03, 2.43]) B(0.15, 0.04, 0.17, dark, 0.725, h, s * 2.35);
    B(0.012, 0.36, 0.012, dark, 0.767, 2.07, s * 2.35);
    // Buchsbaumkugeln in Kübeln
    B(0.62, 0.6 + TIEF, 0.62, '#3a3d42', 1.35, -TIEF, s * 2.45);
    put('props', propMat, paint(new THREE.IcosahedronGeometry(0.4, 2), '#3f6a35').translate(wall - 1.35, y + 0.95, z + s * 2.45));
    solid({ minX: wall - 1.7, maxX: wall - 1.0, minZ: z + s * 2.45 - 0.34, maxZ: z + s * 2.45 + 0.34, maxY: y + 1.3, cam: false });
    solid({ minX: wall - 0.66, maxX: wall, minZ: z + s * 2.35 - 0.47, maxZ: z + s * 2.35 + 0.47, maxY: y + 3.7, cam: true });
    // Türflügel
    B(0.05, 2.96 - STUFE, 1.5, '#1b2c38', 0.16, STUFE, s * 0.8);
    B(0.07, 2.96 - STUFE, 0.08, gold, 0.17, STUFE, s * 0.07);
    B(0.07, 0.1, 1.5, gold, 0.17, STUFE, s * 0.8);
    B(0.07, 0.1, 1.5, gold, 0.17, 2.85, s * 0.8);
    B(0.06, 0.7, 0.05, gold, 0.24, 1.05, s * 0.2);
  }
  B(0.62, 0.75, 3.8, stone, 0.31, 2.95, 0);
  B(0.14, 0.62, 3.9, dark, 0.07, 2.95, 0);
  B(2.6, 0.16, 5.2, dark, 1.3, 3.7, 0);
  B(2.64, 0.05, 5.24, gold, 1.3, 3.66, 0);
  for (const s of [-1, 0, 1]) B(1.6, 0.03, 0.12, '#fff2d6', 1.3, 3.635, s * 1.4, 'homeLight', lightMat);
  for (const s of [-1, 1]) C(0.05, 0.05, 3.66 + TIEF, 8, gold, 2.4, -TIEF, s * 2.4);
  // roter Läufer, Klingeltafel
  B(0.6, STUFE + TIEF, 3.82, '#b9b09d', 0.3, -TIEF, 0);
  solid({ minX: wall - 0.6, maxX: wall, minZ: z - 1.9, maxZ: z + 1.9, maxY: y + STUFE, cam: false });
  {
    // Läufer: liegt auf der Schwelle, fällt an der Kante herab und folgt dann dem Gehweg
    const reihen = [0.21, 0.615, 0.62, 0.9, 1.2, 1.5, 1.8, 2.1, 2.5];
    const g = new THREE.PlaneGeometry(1, 1, 10, reihen.length - 1);
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const k = Math.floor(i / 11);
      const lz = ((i % 11) / 10 - 0.5) * 1.9;
      P.setXYZ(i, -reihen[k], y + (k < 2 ? STUFE + 0.012 : boden(reihen[k], lz) + 0.045), lz);
    }
    g.setIndex([...g.index.array].map((v, i, a) => a[i - (i % 3) + [0, 2, 1][i % 3]]));
    g.computeVertexNormals();
    if (g.attributes.normal.getY(P.count - 1) < 0) { g.setIndex([...g.index.array].map((v, i, a) => a[i - (i % 3) + [0, 2, 1][i % 3]])); g.computeVertexNormals(); }
    put('props', propMat, paint(g, '#7d1f24'));
  }
  // (Klingel frei auf dem Stein, zwischen Messingleiste und Leuchte: Platte, Anzeige, Sprechschlitze, Knöpfe)
  B(0.03, 0.44, 0.24, '#8f969d', 0.635, 1.24, 2.24);
  B(0.012, 0.4, 0.2, dark, 0.653, 1.26, 2.24);
  B(0.01, 0.09, 0.15, '#7fd0ff', 0.662, 1.54, 2.24, 'homeLight', lightMat);
  for (let i = 0; i < 3; i++) B(0.008, 0.008, 0.13, '#8f969d', 0.661, 1.475 + i * 0.018, 2.24);
  for (let i = 0; i < 3; i++) for (const q of [-1, 1]) { B(0.012, 0.03, 0.03, '#d9dde1', 0.663, 1.29 + i * 0.055, 2.24 + q * 0.05); }
  const t = signTexture(renderer, 'SKYLINE', { bg: '#23262b', fg: '#e6c26a', glow: '#ffdf9a', border: '#c9a24a' });
  const sign = new THREE.MeshStandardMaterial({ map: t.map, emissive: 0xffffff, emissiveMap: t.emit, emissiveIntensity: 0, roughness: 0.6 });
  nightLights.windows.push(sign);
  put('homeSign', sign, new THREE.PlaneGeometry(2.5, 0.62).rotateY(-Math.PI / 2).translate(wall - 0.635, y + 3.32, z));
  return {
    rot: Math.atan2(site.nx, site.nz), // Blick aus der Tür auf die Straße
    door: { x: site.x + site.nx * 1.5, y, z: site.z + site.nz * 1.5 },
    // Aufnahmepunkt für den Fensterblick: knapp vor der Nordwest-Ecke des Turms
    eye: new THREE.Vector3(...site.eye),
  };
}

// ---------------------------------------------------------------- Fensterblick

const FACES = [
  { id: 'tW', d: [-1, 0, 0], up: [0, 1, 0], q: 1 },
  { id: 'tN', d: [0, 0, -1], up: [0, 1, 0], q: 1 },
  { id: 'tD', d: [0, -1, 0], up: [0, 0, -1], q: 0.6 },
  { id: 'tS', d: [0, 0, 1], up: [0, 1, 0], q: 0.5 },
  { id: 'tE', d: [1, 0, 0], up: [0, 1, 0], q: 0.5 },
  { id: 'tU', d: [0, 1, 0], up: [0, 0, 1], q: 0.25 },
];
const FOV = 91; // etwas mehr als 90°: keine Naht zwischen den Bildern

/** Bild der Stadt nach Blickrichtung (sechs Aufnahmen wie die Seiten eines Würfels). */
class CityView {
  constructor() {
    const u = { uK: { value: 0.5 / Math.tan((FOV * Math.PI) / 360) }, uDim: { value: 1 } };
    for (const f of FACES) u[f.id] = { value: null };
    this.mat = new THREE.ShaderMaterial({
      uniforms: u,
      side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `
        varying vec3 vW;
        uniform sampler2D tW, tN, tE, tS, tD, tU;
        uniform float uK, uDim;
        void main() {
          vec3 d = vW - cameraPosition;
          vec3 a = abs(d);
          vec3 c;
          if (a.x >= a.y && a.x >= a.z) {
            vec2 p = 0.5 + uK * vec2(d.x < 0.0 ? -d.z : d.z, d.y) / a.x;
            c = d.x < 0.0 ? texture2D(tW, p).rgb : texture2D(tE, p).rgb;
          } else if (a.z >= a.y) {
            vec2 p = 0.5 + uK * vec2(d.z < 0.0 ? d.x : -d.x, d.y) / a.z;
            c = d.z < 0.0 ? texture2D(tN, p).rgb : texture2D(tS, p).rgb;
          } else {
            vec2 p = 0.5 + uK * vec2(d.x, d.y < 0.0 ? -d.z : d.z) / a.y;
            c = d.y < 0.0 ? texture2D(tD, p).rgb : texture2D(tU, p).rgb;
          }
          gl_FragColor = vec4(c * uDim, 1.0); // schon fertige Bildfarben: kein Tonemapping mehr
        }`,
    });
    this.cam = new THREE.PerspectiveCamera(FOV, 1, 0.5, 800);
    this.tex = {};
    this.size = 0;
    this.next = -1; // laufende Erneuerung: nächste Seite
    this.hour = null;
  }

  /**
   * Kantenlänge der Seite: so fein wie der Bildschirm (Sichtfeld 62°, bei 91° der Aufnahme das 1,7-Fache der Höhe),
   * auf schwachen Geräten durch deren kleinere Leinwand von selbst weniger
   */
  kante(f, cv, max) { return Math.max(64, Math.round(Math.min(2560, max, cv.height * 1.7) * f.q)); }

  /** Welche Stücke hat eine Seite? Größer als die Leinwand kann nicht auf einmal gezeichnet werden. */
  plan(renderer) {
    const cv = renderer.domElement; const L = [];
    FACES.forEach((f, k) => { const s = this.kante(f, cv, renderer.capabilities.maxTextureSize); const nx = Math.ceil(s / cv.width); const ny = Math.ceil(s / cv.height); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) L.push({ k, s, x: Math.floor((i * s) / nx), y: Math.floor((j * s) / ny), x1: Math.floor(((i + 1) * s) / nx), y1: Math.floor(((j + 1) * s) / ny), letzte: i === nx - 1 && j === ny - 1 }); });
    return L;
  }

  /** Ein Stück aufnehmen: Stadt in die Ecke der Leinwand zeichnen und in die Textur kopieren. */
  shoot(T, { renderer, scene, camera, traffic, world, dayNight, hide }, eye) {
    const f = FACES[T.k]; const { s } = T; const w = T.x1 - T.x; const h = T.y1 - T.y;
    let t = this.tex[f.id];
    if (!t || t.image.width !== s) { // neue Größe: erst zeigen, wenn alle Stücke da sind
      t = this.neu?.image.width === s && this.neu.name === f.id ? this.neu : null;
      if (!t) {
        this.neu?.dispose();
        t = this.neu = new THREE.FramebufferTexture(s, s);
        t.name = f.id;
        t.minFilter = t.magFilter = THREE.LinearFilter;
        t.generateMipmaps = false;
        renderer.initTexture(t);
      }
    }
    const cam = this.cam;
    cam.far = camera.far;
    cam.position.copy(eye);
    cam.up.set(...f.up);
    cam.lookAt(eye.x + f.d[0], eye.y + f.d[1], eye.z + f.d[2]);
    cam.setViewOffset(s, s, T.x, s - T.y1, w, h); // (Ausschnitt zählt von oben, die Textur von unten)
    cam.updateMatrixWorld();
    const was = hide.filter((o) => o.visible);
    for (const o of was) o.visible = false;
    const pr = renderer.getPixelRatio();
    const vp = renderer.getViewport(new THREE.Vector4());
    const sh = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false; // Straßenschatten sieht man von hier oben nicht
    dayNight.follow(eye);
    world.instPools.force = true;
    traffic.cull(cam, world.preRender(cam));
    renderer.setViewport(0, 0, w / pr, h / pr);
    renderer.render(scene, cam);
    const gl = renderer.getContext();
    renderer.state.activeTexture(gl.TEXTURE0);
    renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(t).__webglTexture);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, T.x, T.y, 0, 0, w, h);
    renderer.state.unbindTexture();
    renderer.setViewport(vp);
    renderer.shadowMap.autoUpdate = sh;
    world.postRender();
    world.instPools.force = true;
    for (const o of was) o.visible = true;
    if (T.letzte && t === this.neu) { this.tex[f.id]?.dispose(); this.tex[f.id] = t; this.neu = null; this.mat.uniforms[f.id].value = t; }
  }
}

// ---------------------------------------------------------------- Einrichtung

const box = (sx, sy, sz, r) => (r ? new RoundedBoxGeometry(sx, sy, sz, 2, Math.min(r, sx / 2.01, sy / 2.01, sz / 2.01)) : new THREE.BoxGeometry(sx, sy, sz));

/** Bilder, Teppich, Bildschirm, Fotos: ein gemeinsames Texturblatt (4 × 2 Felder à 256 px). */
function drawAtlas(g, w, h, rand) {
  const cell = (i, fn) => {
    g.save();
    g.beginPath();
    g.rect((i % 4) * 256, Math.floor(i / 4) * 256, 256, 256);
    g.clip();
    g.translate((i % 4) * 256, Math.floor(i / 4) * 256);
    fn();
    g.restore();
  };
  // 0: abstrakter Sonnenuntergang
  cell(0, () => {
    const s = g.createLinearGradient(0, 0, 0, 256);
    s.addColorStop(0, '#2a2f52'); s.addColorStop(0.45, '#c4576a'); s.addColorStop(0.62, '#f0a35c'); s.addColorStop(1, '#1f3a4b');
    g.fillStyle = s; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#ffe2a6'; g.beginPath(); g.arc(150, 140, 30, 0, 7); g.fill();
    g.fillStyle = '#1b2533';
    for (let i = 0; i < 14; i++) g.fillRect(i * 19, 160 - rand() * 46, 13, 120);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,210,150,${rand() * 0.35})`; g.fillRect(rand() * 256, 200 + rand() * 56, 20 + rand() * 40, 1.5); }
  });
  // 1: Bergplakat
  cell(1, () => {
    g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#7fb0c9'; g.fillRect(14, 14, 228, 190);
    g.fillStyle = '#f2f5f8'; g.beginPath(); g.moveTo(14, 170); g.lineTo(80, 60); g.lineTo(118, 112); g.lineTo(164, 44); g.lineTo(242, 160); g.lineTo(242, 204); g.lineTo(14, 204); g.fill();
    g.fillStyle = '#5a7c93'; g.beginPath(); g.moveTo(80, 60); g.lineTo(118, 112); g.lineTo(96, 204); g.lineTo(60, 204); g.fill();
    g.beginPath(); g.moveTo(164, 44); g.lineTo(242, 160); g.lineTo(242, 204); g.lineTo(178, 204); g.fill();
    g.strokeStyle = '#c0392b'; g.lineWidth = 5; g.beginPath(); g.moveTo(40, 196); g.bezierCurveTo(90, 180, 70, 150, 130, 140); g.stroke();
    g.fillStyle = '#23303c'; g.font = '900 30px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('FIRNGRAT', 128, 236);
  });
  // 2: Geometrie
  cell(2, () => {
    g.fillStyle = '#efe9dd'; g.fillRect(0, 0, 256, 256);
    const c = ['#d2694a', '#2f5d62', '#e0b04e', '#22303c', '#a7c1b9'];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = 20 + i * 56; const y = 20 + j * 56;
      g.fillStyle = c[(i * 3 + j * 2) % 5];
      g.beginPath();
      if ((i + j) % 3 === 0) g.arc(x + 24, y + 24, 24, 0, 7);
      else if ((i + j) % 3 === 1) { g.moveTo(x, y); g.arc(x, y, 48, 0, Math.PI / 2); } else g.rect(x, y, 48, 48);
      g.fill();
    }
  });
  // 3: Bauplan-Stadt
  cell(3, () => {
    g.fillStyle = '#12304a'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(190,220,255,.75)'; g.lineWidth = 1.4;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if (rand() < 0.85) g.strokeRect(14 + i * 39, 14 + j * 39, 18 + rand() * 14, 18 + rand() * 14);
    g.lineWidth = 3; g.beginPath(); g.moveTo(0, 128); g.lineTo(256, 118); g.stroke();
  });
  // 4: Teppich
  cell(4, () => {
    g.fillStyle = '#cfc6b4'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#5d6b70'; g.lineWidth = 3;
    for (let i = -256; i < 512; i += 42) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.stroke(); g.beginPath(); g.moveTo(i + 256, 0); g.lineTo(i, 256); g.stroke(); }
    g.strokeStyle = '#3f4a50'; g.lineWidth = 12; g.strokeRect(6, 6, 244, 244);
    for (let i = 0; i < 2600; i++) { g.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.07)'; g.fillRect(rand() * 256, rand() * 256, 2, 2); }
  });
  // 5: Bildschirm am Computer (Oberfläche wie in phone.js, „pc“)
  cell(5, () => {
    const b = g.createLinearGradient(0, 0, 60, 256); b.addColorStop(0, '#1b3f73'); b.addColorStop(0.55, '#3f7fb4'); b.addColorStop(1, '#d99a6c');
    g.fillStyle = b; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(16,34,58,.75)'; g.beginPath(); g.moveTo(0, 236); g.lineTo(0, 190); g.lineTo(46, 138); g.lineTo(82, 178); g.lineTo(130, 116); g.lineTo(178, 176); g.lineTo(212, 150); g.lineTo(256, 196); g.lineTo(256, 236); g.fill();
    ['#35b85a', '#4a4f58', '#d8823a', '#2f6fd0', '#c99a1e', '#3f9bd8', '#d2453d', '#3b9a6d', '#7b56c4', '#c2557a'].forEach((c, i) => { const x = 12 + Math.floor(i / 5) * 26; const y = 16 + (i % 5) * 40; g.fillStyle = c; g.beginPath(); g.roundRect(x, y, 15, 25, 4); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(x + 1, y + 29, 13, 2.5); });
    g.fillStyle = 'rgba(12,17,26,.88)'; g.fillRect(0, 236, 256, 20);
    ['#6fb1ff', '#35b85a', '#4a4f58', '#d8823a', '#2f6fd0', '#c99a1e', '#3f9bd8'].forEach((c, i) => { g.fillStyle = c; g.fillRect(78 + i * 15, 240, 8, 12); });
  });
  // 6: Fotowand
  cell(6, () => {
    g.fillStyle = '#e4dfd4'; g.fillRect(0, 0, 256, 256);
    for (const [x, y, a, b, k] of [[10, 10, 110, 80, 0], [132, 10, 110, 130, 1], [10, 102, 110, 140, 2], [132, 152, 110, 90, 3]]) {
      g.fillStyle = '#1d1f22'; g.fillRect(x, y, a, b);
      g.fillStyle = ['#c9b38a', '#7fa6bd', '#d08a6a', '#8c9a86'][k]; g.fillRect(x + 6, y + 6, a - 12, b - 12);
      g.fillStyle = 'rgba(25,30,35,.7)';
      if (k === 0) { g.fillRect(x + 20, y + 44, 70, 14); g.beginPath(); g.arc(x + 34, y + 60, 8, 0, 7); g.arc(x + 76, y + 60, 8, 0, 7); g.fill(); g.fillRect(x + 36, y + 32, 36, 14); }
      if (k === 1) { g.beginPath(); g.moveTo(x + 6, y + 124); g.lineTo(x + 50, y + 50); g.lineTo(x + 104, y + 124); g.fill(); }
      if (k === 2) { g.fillRect(x + 52, y + 50, 5, 84); for (let q = 0; q < 6; q++) { g.save(); g.translate(x + 54, y + 50); g.rotate(q); g.fillRect(0, -3, 38, 6); g.restore(); } }
      if (k === 3) { g.fillRect(x + 14, y + 40, 80, 6); g.fillRect(x + 48, y + 26, 12, 34); }
    }
  });
  // 7: Marmor-Muster / Wandbild lang
  cell(7, () => {
    g.fillStyle = '#23262b'; g.fillRect(0, 0, 256, 256);
    g.lineWidth = 2;
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(214,170,92,${0.2 + rand() * 0.6})`; g.beginPath(); let x = rand() * 256; let y = 0; g.moveTo(x, y); while (y < 256) { x += (rand() - 0.5) * 60; y += 20 + rand() * 24; g.lineTo(x, y); } g.stroke(); }
  });
}

function furnish(F, K, ex) {
  const M = K.M;
  const FURN = { cam: false };
  const WOOD = '#8a6446';
  const DARK = '#26292e';
  const WALL = '#e7e1d6';
  const STONE = '#d9d6cf';
  const GOLD = '#b8954c';
  const cloth = ['#8f8b83', '#77736b'];
  /** Quader mit runden Kanten: Mitte unten (x, y, z). */
  const rb = (x, y, z, sx, sy, sz, color, o = {}) => {
    const g = paint(box(sx, sy, sz, o.r ?? 0.03), color);
    if (o.rx) g.rotateX(o.rx);
    if (o.rz) g.rotateZ(o.rz);
    if (o.ry) g.rotateY(o.ry);
    F.geo(g.translate(x, y + sy / 2, z), o.mat || M.int);
    if (o.col) F.colDir(x, z, Math.cos(o.ry || 0), -Math.sin(o.ry || 0), sx / 2, sz / 2, y, y + sy, FURN);
  };
  const ball = (x, y, z, r, color, mat = M.int, d = 2, sy = 1) => F.geo(paint(new THREE.IcosahedronGeometry(r, d).scale(1, sy, 1), color).translate(x, y, z), mat);
  const cyl = (x, y, z, rt, rbm, h, seg, color, mat = M.int) => F.cyl(x, y, z, rt, rbm, h, seg, color, { mat });
  /** Feld aus dem Texturblatt an die Wand (face wie F.panel) oder flach auf den Boden (face = null). */
  const art = (cell, x, y, z, w, h, face) => {
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    const c = cell % 4;
    const r = Math.floor(cell / 4);
    for (let i = 0; i < 4; i++) uv.setXY(i, (c + 0.01 + uv.getX(i) * 0.98) / 4, 1 - (r + 1 - 0.01 - uv.getY(i) * 0.98) / 2);
    if (face === null) g.rotateX(-Math.PI / 2);
    else g.rotateY(face);
    F.geo(g.translate(x, y, z), ex.atlas);
  };
  const frameArt = (cell, x, y, z, w, h, face) => {
    const nx = Math.sin(face);
    const nz = Math.cos(face);
    F.box(x - nx * 0.02, y - h / 2 - 0.04, z - nz * 0.02, Math.abs(nz) * (w + 0.08) + 0.03, h + 0.08, Math.abs(nx) * (w + 0.08) + 0.03, DARK);
    art(cell, x + nx * 0.004, y, z + nz * 0.004, w, h, face);
  };
  const plant = (x, z, s = 1, pot = '#e8e4dc', seed = 1) => {
    cyl(x, 0, z, 0.24 * s, 0.18 * s, 0.42 * s, 14, pot, M.gloss);
    cyl(x, 0.4 * s, z, 0.21 * s, 0.21 * s, 0.03, 12, '#3a2c20');
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + seed;
      const len = (0.75 + ((i * 7) % 5) * 0.13) * s;
      const g = new THREE.PlaneGeometry(0.17 * s, len, 2, 5);
      const p = g.attributes.position;
      const lean = 0.25 + ((i * 5) % 7) * 0.09;
      for (let k = 0; k < p.count; k++) {
        const t = p.getY(k) / len + 0.5;
        const w = Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.92));
        p.setXYZ(k, p.getX(k) * w, 0.42 * s + t * len * Math.cos(lean * t * 1.6), Math.sin(lean * t * 1.7) * len * t + Math.abs(p.getX(k)) * 0.3);
      }
      g.computeVertexNormals();
      F.geo(paint(g.rotateY(a), i % 3 ? '#4f7a45' : '#3b6338').translate(x, 0, z), M.int);
    }
    F.col(x, z, 0.24 * s, 0.24 * s, 0, 0.5 * s, FURN);
  };
  const chair = (x, z, ry, seat = '#6b6f6c') => {
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    rb(x, 0.465, z, 0.52, 0.075, 0.5, seat, { ry });
    { const [px, pz] = at(0, -0.235); rb(px, 0.6, pz, 0.5, 0.52, 0.055, seat, { ry }); for (const q of [-0.2, 0.2]) { const [bx, bz] = at(q, -0.235); cyl(bx, 0.5, bz, 0.016, 0.016, 0.14, 6, WOOD); } }
    for (const [lx, lz] of [[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]]) { const [px, pz] = at(lx, lz); cyl(px, 0, pz, 0.021, 0.016, 0.475, 8, WOOD); }
    // fest: Sitz und Lehne (hineinlaufen geht nicht, hinaufspringen schon)
    F.colDir(x, z, c, -s, 0.27, 0.26, 0, 0.54, FURN);
    { const [px, pz] = at(0, -0.235); F.colDir(px, pz, c, -s, 0.26, 0.05, 0, 1.12, FURN); }
  };
  const books = (x, y, z, len, face, seed) => {
    const cols = ['#b5452f', '#2f5d62', '#e0b04e', '#3c4a63', '#8c8577', '#e8e2d4', '#59724a', '#7b3f58'];
    let s = 0;
    let i = seed;
    while (s < len - 0.05) {
      const w = 0.025 + ((i * 13) % 5) * 0.007;
      const h = 0.2 + ((i * 7) % 6) * 0.014;
      const along = s + w / 2 - len / 2;
      F.box(x + (face ? 0 : along), y, z + (face ? along : 0), face ? 0.16 : w * 0.92, h, face ? w * 0.92 : 0.16, cols[(i * 5) % 8]);
      s += w;
      i++;
      if ((i * 11) % 9 === 0) s += 0.05;
    }
  };

  // ---------- Hülle: Böden, Decke, Wände ----------
  F.floor(X0, Z0, 1.2, Z1, 0, M.wood, 1.35);
  F.floor(1.2, Z0, X1, -2, 0, M.wood, 1.35);
  F.floor(1.2, -2, X1, Z1, 0.002, M.polish, 1.6);
  F.floor(X0, 2.35, -1.9, Z1, 0.004, M.polish, 1.6);
  F.col((X0 + X1) / 2, (Z0 + Z1) / 2, (X1 - X0) / 2 + 1, (Z1 - Z0) / 2 + 1, -1, 0, { cam: true });
  // Decke heller als Weiß gemalt: sie bekommt nur Licht vom Boden zurück und wirkte sonst braun
  const bright = (g, color, k = 1.75) => { paint(g, color); const c = g.attributes.color.array; for (let i = 0; i < c.length; i++) c[i] *= k; return g; };
  F.ceiling(X0 - 0.3, Z0 - 0.3, X1 + 0.3, Z1 + 0.3, H, '', false);
  F.geo(bright(new THREE.BoxGeometry(X1 - X0 + 0.6, 0.05, Z1 - Z0 + 0.6).toNonIndexed(), '#f3f0ea').translate((X0 + X1) / 2, H + 0.025, (Z0 + Z1) / 2), M.int);
  // Lichtvoute: abgehängter Rand mit Leuchtstreifen
  const cove = (xa, za, xb, zb) => {
    const w = 0.5;
    for (const [cx, cz, sx, sz] of [[(xa + xb) / 2, za + w / 2, xb - xa, w], [(xa + xb) / 2, zb - w / 2, xb - xa, w], [xa + w / 2, (za + zb) / 2, w, zb - za - 2 * w], [xb - w / 2, (za + zb) / 2, w, zb - za - 2 * w]]) F.geo(bright(new THREE.BoxGeometry(sx, 0.12, sz).toNonIndexed(), '#efece5', 1.5).translate(cx, H - 0.1, cz), M.int);
    for (const [cx, cz, sx, sz] of [[(xa + xb) / 2, za + w + 0.02, xb - xa - 2 * w, 0.04], [(xa + xb) / 2, zb - w - 0.02, xb - xa - 2 * w, 0.04], [xa + w + 0.02, (za + zb) / 2, 0.04, zb - za - 2 * w], [xb - w - 0.02, (za + zb) / 2, 0.04, zb - za - 2 * w]]) F.box(cx, H - 0.1, cz, sx, 0.05, sz, '#ffffff', { mat: M.decke });
  };
  cove(X0 + 0.25, Z0 + 0.25, 1.1, 2.1);
  cove(1.3, Z0 + 0.25, X1 - 0.02, -2.1);
  const spot = (x, z) => { cyl(x, H - 0.03, z, 0.09, 0.09, 0.04, 12, '#ffffff', M.decke); cyl(x, H - 0.02, z, 0.115, 0.115, 0.03, 12, DARK); };
  for (const [x, z] of SPOTS) spot(x, z);
  // Innenwände
  F.wall(1.2, Z0, 1.2, -2, { h: H, t: 0.16, color: WALL });
  F.wall(1.12, -2, X1, -2, { h: H, t: 0.16, color: WALL, holes: [{ s: 1.08, w: 1.0, y1: 2.3 }] });
  F.wall(3.6, -2, 3.6, 2, { h: H, t: 0.14, color: WALL, holes: [{ s: 3.05, w: 0.9, y1: 2.25 }] });
  F.wall(3.53, 2, X1, 2, { h: H, t: 0.14, color: WALL });
  F.wall(X0, Z1, X1, Z1, { h: H, t: 0.2, color: WALL });
  F.wall(X1, Z0, X1, Z1, { h: H, t: 0.2, color: WALL, holes: [{ s: 12, w: 1.3, y1: 2.35 }] });
  // Holzlamellen hinter dem Fernseher, Steinplatte mit Kamin
  for (let z = Z0 + 0.6; z < -2.2; z += 0.14) F.box(1.095, 0.0, z, 0.05, H - 0.16, 0.07, ((z * 50) | 0) % 3 ? WOOD : '#7c5a3e');
  // Türen (offen) und Zargen
  for (const [x, z, ry, w] of [[1.74, -2.56, Math.PI / 2, 0.95], [4.1, 0.64, 0, 0.84]]) { rb(x, 0.01, z, w, 2.24, 0.05, '#5b4636', { ry, r: 0.01, col: true }); }
  for (const [x, z, a, b] of [[1.68, -2, 0.05, 0.2], [2.72, -2, 0.05, 0.2]]) F.box(x, 0, z, a, 2.32, b, '#5b4636');
  F.box(2.2, 2.3, -2, 1.1, 0.06, 0.2, '#5b4636');
  for (const z of [0.58, 1.52]) F.box(3.6, 0, z, 0.18, 2.27, 0.05, '#5b4636');
  F.box(3.6, 2.25, 1.05, 0.18, 0.06, 1.0, '#5b4636');

  // ---------- Fensterfront West und Nord (raumhoch) mit Stadtblick ----------
  const FR = '#2a2d32';
  const front = (len, at) => {
    const n = Math.round(len / 2);
    const st = len / n;
    for (let i = 0; i <= n; i++) at(i * st, 0.0, 0.07, H, 0.12, FR, M.int);
    at(len / 2, 0, len, 0.1, 0.14, FR, M.int);
    at(len / 2, H - 0.22, len, 0.22, 0.14, FR, M.int);
    at(len / 2, 1.02, len, 0.035, 0.05, FR, M.int);
    at(len / 2, 0.1, len, H - 0.3, 0.012, '#ffffff', M.glass);
  };
  front(Z1 - Z0, (s, y, l, h, t, c, mat) => F.box(X0, y, Z0 + s, t, h, l, c, { mat }));
  front(X1 - X0, (s, y, l, h, t, c, mat) => F.box(X0 + s, y, Z0, l, h, t, c, { mat }));
  F.col(X0, (Z0 + Z1) / 2, 0.12, (Z1 - Z0) / 2 + 0.2, 0, H, { cam: true });
  F.col((X0 + X1) / 2, Z0, (X1 - X0) / 2 + 0.2, 0.12, 0, H, { cam: true });
  F.geo(new THREE.PlaneGeometry(Z1 - Z0 + 1, H + 0.6).rotateY(Math.PI / 2).translate(X0 - 0.22, H / 2, (Z0 + Z1) / 2 - 0.2), ex.view);
  F.geo(new THREE.PlaneGeometry(X1 - X0 + 1, H + 0.6).translate((X0 + X1) / 2 - 0.2, H / 2, Z0 - 0.22), ex.view);
  // Vorhänge
  const drape = (x, z, len, alongX, color) => {
    const g = new THREE.PlaneGeometry(len, H - 0.3, Math.round(len * 22), 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 34) * 0.045);
    g.computeVertexNormals();
    if (!alongX) g.rotateY(Math.PI / 2);
    F.geo(paint(g, color).translate(x, (H - 0.3) / 2 + 0.03, z), M.int);
  };
  drape(X0 + 0.22, 2.0, 0.7, false, '#b9b0a0');
  drape(0.7, Z0 + 0.22, 0.75, true, '#b9b0a0');
  drape(1.75, Z0 + 0.22, 0.8, true, '#6d7a86');
  drape(6.5, Z0 + 0.22, 0.8, true, '#6d7a86');
  for (const [x, l] of [[-3.9, 10], [4.1, 5.6]]) F.box(x, H - 0.3, Z0 + 0.22, l, 0.03, 0.03, GOLD, { mat: M.steel });

  // ---------- Wohnbereich ----------
  art(4, -2.9, 0.012, -4.9, 4.2, 4.4, null);
  {
    const [c1, c2] = cloth;
    // Ecksofa: Rücken nach Westen, Récamière zum Fernseher
    rb(-4.95, 0.12, -4.7, 1.0, 0.3, 3.8, c2, { r: 0.06, col: true });
    rb(-5.37, 0.3, -4.7, 0.24, 0.55, 3.8, c1, { r: 0.1 });
    F.col(-5.37, -4.7, 0.13, 1.9, 0, 0.85, FURN);
    for (const z of [-6.55, -2.85]) rb(-4.95, 0.3, z, 1.0, 0.34, 0.22, c1, { r: 0.09 });
    for (const z of [-5.75, -4.55]) rb(-4.83, 0.4, z, 0.82, 0.17, 1.17, c1, { r: 0.07 });
    rb(-4.83, 0.4, -3.45, 0.82, 0.17, 0.96, c1, { r: 0.07 });
    rb(-3.85, 0.12, -6.1, 1.25, 0.3, 1.1, c2, { r: 0.06, col: true });
    rb(-3.85, 0.4, -6.1, 1.25, 0.17, 1.08, c1, { r: 0.07 });
    const pil = [[-5.12, -6.2, '#c98b3a', 0.2], [-5.12, -5.7, '#2f5d62', -0.1], [-5.12, -3.25, '#d9d3c4', 0.15], [-5.12, -3.75, '#a34a34', -0.2]];
    for (const [x, z, c, a] of pil) rb(x, 0.56, z, 0.14, 0.4, 0.42, c, { r: 0.07, rz: 0.28, ry: a });
    // Decke über der Lehne
    rb(-5.37, 0.82, -4.4, 0.3, 0.05, 0.8, '#d8c7a8', { r: 0.02 });
    rb(-5.23, 0.42, -4.4, 0.03, 0.42, 0.8, '#d8c7a8', { r: 0.01 });
    for (const [x, z] of [[-5.35, -6.5], [-5.35, -2.9], [-4.55, -2.9], [-3.3, -6.55], [-3.3, -5.65]]) cyl(x, 0, z, 0.03, 0.025, 0.13, 8, GOLD, M.steel);
  }
  // Couchtisch (Glas auf Messing) mit Büchern, Kerzen, Fernbedienung
  rb(-2.75, 0.36, -4.6, 0.85, 0.035, 1.5, '#1f2226', { r: 0.015, mat: M.gloss });
  F.col(-2.75, -4.6, 0.43, 0.75, 0, 0.4, FURN);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) F.box(-2.75 + sx * 0.36, 0, -4.6 + sz * 0.68, 0.03, 0.36, 0.03, GOLD, { mat: M.steel });
  F.box(-2.75, 0.12, -4.6, 0.72, 0.02, 1.36, WOOD);
  F.box(-2.8, 0.395, -5.0, 0.3, 0.035, 0.24, '#b5452f'); F.box(-2.79, 0.43, -5.0, 0.27, 0.03, 0.21, '#e8e2d4', { ry: 0.2 }); F.box(-2.79, 0.46, -5.01, 0.24, 0.03, 0.19, '#2f5d62', { ry: -0.1 });
  F.box(-2.95, 0.395, -4.35, 0.05, 0.02, 0.18, '#15171a', { ry: 0.3 });
  cyl(-2.55, 0.395, -4.2, 0.17, 0.11, 0.07, 18, '#e8e4dc', M.gloss);
  for (const [dx, dz, c] of [[0, 0, '#d2452f'], [0.08, 0.04, '#e0a13a'], [-0.05, 0.07, '#7fa04a'], [0.02, -0.08, '#d2452f']]) ball(-2.55 + dx, 0.49, -4.2 + dz, 0.05, c, M.gloss, 1);
  for (const [z, h] of [[-4.72, 0.14], [-4.62, 0.09]]) { cyl(-2.6, 0.395, z, 0.03, 0.03, h, 10, '#efe7d8'); ball(-2.6, 0.395 + h + 0.025, z, 0.014, '#ffcf7a', M.lamp, 1, 1.8); }
  F.box(-2.95, 0.135, -4.9, 0.28, 0.02, 0.36, '#e8e2d4', { ry: 0.1 }); F.box(-2.95, 0.155, -4.88, 0.28, 0.02, 0.36, '#3c4a63', { ry: -0.15 });
  // Fernsehwand: Sideboard, Kamin, Soundbar, Fernseher
  rb(0.83, 0.16, -4.6, 0.44, 0.34, 4.0, '#2b2e33', { r: 0.02, mat: M.gloss, col: true });
  for (let i = 0; i < 4; i++) F.box(0.605, 0.19, -6.1 + i, 0.01, 0.28, 0.94, '#34383e');
  F.box(0.83, 0.02, -4.6, 0.36, 0.14, 3.8, '#141518');
  F.box(1.05, 0.62, -4.6, 0.12, 0.44, 2.3, '#141518');
  F.geo(new THREE.PlaneGeometry(2.1, 0.3).rotateY(-Math.PI / 2).translate(0.985, 0.84, -4.6), ex.fire);
  rb(1.0, 0.5, -4.6, 0.1, 0.075, 1.3, '#1a1c1f', { r: 0.03 });
  F.box(1.02, 1.18, -4.6, 0.06, 1.3, 2.28, '#101114', { mat: M.gloss });
  F.geo(new THREE.PlaneGeometry(2.2, 1.2375).rotateY(-Math.PI / 2).translate(0.985, 1.83, -4.6), ex.tv);
  for (const z of [-6.45, -2.75]) { rb(0.83, 0.5, z, 0.2, 0.42, 0.18, '#17181b', { r: 0.02 }); for (const y of [0.62, 0.78]) F.geo(paint(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 14).rotateZ(Math.PI / 2), '#4a4e54').translate(0.725, y, z), M.steel); }
  F.box(0.86, 0.5, -3.3, 0.26, 0.07, 0.3, '#e9ecef', { mat: M.gloss }); F.box(0.72, 0.53, -3.3, 0.005, 0.012, 0.08, '#7fd0ff', { mat: M.glow });
  books(0.83, 0.5, -5.95, 0.4, true, 3);
  // Sessel mit Hocker, Bogenlampe
  {
    const x = -1.7; const z = -7.05; const a = -0.5;
    rb(x, 0.16, z, 0.82, 0.26, 0.8, '#a4583c', { ry: a, r: 0.08, col: true });
    rb(x, 0.4, z + 0.03, 0.62, 0.13, 0.66, '#b0644a', { ry: a, r: 0.06 });
    const s = Math.sin(a); const c = Math.cos(a);
    rb(x - s * 0.34, 0.36, z - c * 0.34, 0.82, 0.6, 0.17, '#a4583c', { ry: a, r: 0.08, rx: 0 });
    for (const k of [-1, 1]) rb(x + k * c * 0.36, 0.36, z - k * s * 0.36, 0.14, 0.28, 0.74, '#a4583c', { ry: a, r: 0.06 });
    for (const [lx, lz] of [[-0.32, -0.3], [0.32, -0.3], [-0.32, 0.3], [0.32, 0.3]]) cyl(x + lx * c + lz * s, 0, z - lx * s + lz * c, 0.022, 0.016, 0.17, 6, WOOD);
    cyl(-6.0, 0, -6.95, 0.2, 0.2, 0.04, 18, STONE, M.gloss);
    const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(-6.0, 0.04, -6.95), new THREE.Vector3(-6.05, 2.0, -7.0), new THREE.Vector3(-5.4, 2.75, -6.6), new THREE.Vector3(-4.2, 2.1, -5.7));
    F.geo(paint(new THREE.TubeGeometry(curve, 18, 0.018, 7), GOLD), M.steel);
    F.geo(paint(new THREE.SphereGeometry(0.2, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), DARK).translate(-4.2, 1.92, -5.7), M.int);
    ball(-4.2, 1.95, -5.7, 0.09, '#ffffff', M.lamp, 2);
  }
  // Flügel in der Ecke am Fenster
  {
    const px = -7.35; const pz = -6.35; const a = 0.62;
    const sh = new THREE.Shape();
    sh.moveTo(-0.75, 0); sh.lineTo(0.75, 0); sh.lineTo(0.75, 0.55); sh.bezierCurveTo(0.7, 1.1, 0.05, 1.0, 0.0, 1.55); sh.bezierCurveTo(-0.08, 1.95, -0.75, 1.95, -0.75, 1.5); sh.lineTo(-0.75, 0);
    const body = new THREE.ExtrudeGeometry(sh, { depth: 0.28, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2).rotateY(a);
    F.geo(paint(body, '#0e0f12').translate(px, 0.66, pz), M.gloss);
    const lid = new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: false, curveSegments: 10 }).translate(0.75, 0, 0).rotateX(-Math.PI / 2).rotateZ(0.62).translate(-0.75, 0, 0).rotateY(a);
    F.geo(paint(lid, '#121317').translate(px, 0.95, pz), M.gloss);
    const c = Math.cos(a); const s = Math.sin(a);
    const at = (lx, lz) => [px + lx * c + lz * s, pz - lx * s + lz * c];
    let q = at(0, 0.14); rb(q[0], 0.66, q[1], 1.5, 0.1, 0.3, '#0e0f12', { ry: a, r: 0.02, mat: M.gloss });
    q = at(0, 0.232); F.box(q[0], 0.755, q[1], 1.5, 0.018, 0.012, '#0e0f12', { ry: a, mat: M.gloss }); // Tasten: wohnen.js
    q = at(0, 0.0); F.box(q[0], 0.95, q[1], 0.7, 0.24, 0.015, '#15161a', { ry: a, mat: M.gloss });
    q = at(0, 0.015); F.box(q[0], 0.97, q[1], 0.42, 0.21, 0.01, '#f6f2e6', { ry: a });
    for (const [lx, lz] of [[-0.66, -0.05], [0.66, -0.05], [-0.4, -1.55]]) { q = at(lx, lz); cyl(q[0], 0, q[1], 0.05, 0.035, 0.67, 10, '#0e0f12', M.gloss); }
    q = at(0, 0.75); rb(q[0], 0.42, q[1], 0.72, 0.1, 0.34, '#1a1b1f', { ry: a, r: 0.03 });
    for (const k of [-0.3, 0.3]) { q = at(k, 0.75); F.box(q[0], 0, q[1], 0.04, 0.42, 0.26, '#0e0f12', { ry: a }); }
    q = at(0, -0.6); F.colDir(q[0], q[1], c, -s, 0.75, 0.85, 0, 1.0, FURN);
    q = at(0, 0.75); F.colDir(q[0], q[1], c, -s, 0.36, 0.17, 0, 0.52, FURN);
  }
  plant(0.55, -7.35, 1.25, '#2f3237', 0.4);
  plant(-8.45, -2.2, 1.1, '#e8e4dc', 2);
  // Teleskop am Westfenster
  {
    const x = -8.2; const z = -3.6;
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + 0.4; const c = new THREE.LineCurve3(new THREE.Vector3(x, 1.4, z), new THREE.Vector3(x + Math.cos(a) * 0.44, 0, z + Math.sin(a) * 0.44)); F.geo(paint(new THREE.TubeGeometry(c, 1, 0.017, 6), WOOD), M.int); }
    const tube = (len, r, c, off, mat) => { const g = new THREE.CylinderGeometry(r, r, len, 16).translate(0, off, 0).rotateZ(Math.PI / 2 - 0.12); F.geo(paint(g, c).translate(x, 1.53, z), mat); };
    tube(0.98, 0.056, '#e9e6de', 0.05, M.gloss); tube(0.11, 0.069, GOLD, 0.5, M.steel); tube(0.14, 0.031, DARK, -0.49, M.gloss); tube(0.055, 0.067, GOLD, -0.38, M.steel);
    ball(x, 1.43, z, 0.045, DARK, M.steel);
    F.col(x, z, 0.28, 0.28, 0, 1.5, FURN);
  }

  // ---------- Essbereich ----------
  rb(-5.6, 0.805, 0.2, 2.8, 0.05, 1.1, '#6e4f38', { r: 0.02 });
  F.col(-5.6, 0.2, 1.4, 0.55, 0, 0.855, FURN);
  for (const x of [-6.6, -4.6]) { F.box(x, 0, 0.2, 0.07, 0.805, 0.8, DARK); F.box(x, 0, 0.2, 0.09, 0.03, 0.9, DARK); }
  for (const x of [-6.52, -5.6, -4.68]) { chair(x, -0.62, 0, '#59625f'); chair(x, 1.02, Math.PI, '#59625f'); }
  cyl(-5.6, 0.855, 0.2, 0.05, 0.09, 0.26, 16, '#e9e6de', M.gloss);
  for (let i = 0; i < 7; i++) { const a = i * 0.9; const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-5.6, 1.085, 0.2), new THREE.Vector3(-5.6 + Math.cos(a) * 0.05, 1.335, 0.2 + Math.sin(a) * 0.05), new THREE.Vector3(-5.6 + Math.cos(a) * 0.2, 1.465 + (i % 3) * 0.05, 0.2 + Math.sin(a) * 0.2)); F.geo(paint(new THREE.TubeGeometry(c, 5, 0.006, 4), '#5c7a48'), M.int); ball(-5.6 + Math.cos(a) * 0.2, 1.475 + (i % 3) * 0.05, 0.2 + Math.sin(a) * 0.2, 0.035, i % 2 ? '#e7c1c8' : '#f3ece2', M.int, 1); }
  for (const x of [-6.52, -4.68]) for (const s of [-1, 1]) { cyl(x, 0.855, 0.2 + s * 0.35, 0.13, 0.12, 0.012, 20, '#f2efe8', M.gloss); cyl(x + 0.2, 0.855, 0.2 + s * 0.22, 0.032, 0.026, 0.12, 12, '#cfe0e6', M.gloss); }
  F.box(-5.6, H - 0.95, 0.2, 1.7, 0.05, 0.07, DARK); F.box(-5.6, H - 0.965, 0.2, 1.64, 0.02, 0.045, '#ffffff', { mat: M.lamp });
  for (const x of [-6.2, -5.0]) F.box(x, H - 0.9, 0.2, 0.01, 0.9, 0.01, DARK);

  // ---------- Küche (Südwand) mit Insel ----------
  {
    const zc = 5.6;
    F.box(-5.9, 0.0, zc + 0.05, 6.0, 0.1, 0.5, '#1c1e21');
    F.box(-5.9, 0.1, zc, 6.0, 0.86, 0.6, '#33383d');
    F.box(-5.9, 0.96, zc, 6.04, 0.04, 0.66, STONE, { mat: M.gloss });
    F.col(-5.9, zc, 3.0, 0.33, 0, 1.0, FURN);
    for (let i = 0; i < 10; i++) { F.box(-8.6 + i * 0.6, 0.13, zc - 0.305, 0.57, 0.8, 0.015, '#3d4349'); F.box(-8.6 + i * 0.6, 0.86, zc - 0.32, 0.4, 0.015, 0.015, GOLD, { mat: M.steel }); }
    F.box(-5.9, 1, 5.885, 6.0, 0.62, 0.02, STONE, { mat: M.gloss });
    F.box(-6.5, 1.62, 5.72, 4.8, 0.72, 0.36, '#6e4f38');
    for (let i = 1; i < 8; i++) F.box(-8.9 + i * 0.6, 1.62, 5.538, 0.008, 0.72, 0.008, '#4d3727');
    F.box(-6.5, 1.605, 5.7, 4.7, 0.015, 0.05, '#ffffff', { mat: M.lamp });
    // Kochfeld mit Topf und Pfanne, Haube, Backofen, Spüle
    F.box(-6.2, 1.001, zc - 0.02, 0.78, 0.008, 0.5, '#0d0e10', { mat: M.gloss });
    cyl(-6.38, 1.01, zc + 0.08, 0.11, 0.11, 0.13, 20, '#c3c8cc', M.steel); F.box(-6.38, 1.135, zc + 0.08, 0.05, 0.03, 0.02, DARK);
    cyl(-6.0, 1.01, zc - 0.1, 0.13, 0.11, 0.045, 20, '#2b2d30', M.gloss); F.box(-6.0, 1.035, zc - 0.32, 0.03, 0.02, 0.22, '#1a1b1d');
    F.box(-6.2, 0.2, zc - 0.315, 0.58, 0.5, 0.02, '#111316', { mat: M.gloss }); F.box(-6.2, 0.71, zc - 0.33, 0.5, 0.02, 0.03, '#c3c8cc', { mat: M.steel });
    F.box(-6.2, 0.84, zc - 0.318, 0.16, 0.04, 0.01, '#7fe0ff', { mat: M.glow });
    F.box(-4.7, 0.995, zc, 0.7, 0.012, 0.42, '#aeb4b9', { mat: M.steel }); F.box(-4.7, 0.997, zc, 0.6, 0.013, 0.34, '#6f767c', { mat: M.steel });
    cyl(-4.7, 1, zc + 0.24, 0.016, 0.016, 0.3, 8, '#c3c8cc', M.steel); F.box(-4.7, 1.28, zc + 0.14, 0.025, 0.025, 0.22, '#c3c8cc', { mat: M.steel });
    // Kaffeemaschine, Toaster, Messerblock, Gewürze, Kräuter
    rb(-3.7, 1, zc + 0.05, 0.3, 0.38, 0.36, '#2a2c30', { r: 0.03, mat: M.gloss }); F.box(-3.7, 1.01, zc - 0.13, 0.22, 0.02, 0.14, '#aeb4b9', { mat: M.steel }); F.box(-3.7, 1.22, zc - 0.13, 0.1, 0.06, 0.06, '#aeb4b9', { mat: M.steel }); F.box(-3.62, 1.33, zc - 0.135, 0.05, 0.02, 0.01, '#9be28a', { mat: M.glow });
    rb(-8.3, 1, zc + 0.05, 0.3, 0.19, 0.18, '#b5452f', { r: 0.05, mat: M.gloss });
    F.box(-7.6, 1, zc + 0.1, 0.1, 0.22, 0.14, WOOD); for (let i = 0; i < 3; i++) F.box(-7.63 + i * 0.03, 1.22, zc + 0.08, 0.018, 0.08, 0.025, '#15171a');
    for (let i = 0; i < 6; i++) cyl(-5.65 + i * 0.09, 1, zc + 0.2, 0.03, 0.03, 0.1, 10, ['#a8452c', '#c98b3a', '#6b7a3a', '#d8c08a', '#5c3a2a', '#8f3a2a'][i], M.gloss);
    cyl(-8.75, 1, 5.3, 0.08, 0.06, 0.13, 12, '#c77b54'); for (let i = 0; i < 7; i++) ball(-8.75 + Math.cos(i) * 0.05, 1.18 + (i % 3) * 0.03, 5.3 + Math.sin(i) * 0.05, 0.045, '#5f8f45', M.int, 1);
    // Kühlschrank
    for (const s of [-1, 1]) { F.box(-2.45 + s * 0.42, 0.02, 5.59, 0.02, 2.05, 0.65, '#b9bfc4', { mat: M.steel }); F.box(-2.45 + s * 0.405, 0.05, 5.58, 0.01, 1.98, 0.62, '#eef1f2', { mat: M.gloss }); }
    F.box(-2.45, 0.02, 5.59, 0.86, 0.05, 0.65, '#b9bfc4', { mat: M.steel }); F.box(-2.45, 2.02, 5.59, 0.86, 0.05, 0.65, '#b9bfc4', { mat: M.steel }); F.box(-2.45, 0.05, 5.89, 0.82, 1.98, 0.02, '#eef1f2', { mat: M.gloss }); F.col(-2.45, 5.56, 0.43, 0.35, 0.02, 2.07, FURN);
    for (const y of [0.42, 0.8, 1.18, 1.56]) F.box(-2.45, y - 0.012, 5.6, 0.8, 0.012, 0.52, '#cfe0e6', { mat: M.gloss });
    // Inhalt: Gemüse unten, Dosen, Käse, Reste, Obst
    for (const s of [-1, 1]) F.box(-2.45 + s * 0.2, 0.09, 5.6, 0.37, 0.24, 0.46, '#dbe7ea', { mat: M.gloss }); for (let i = 0; i < 5; i++) ball(-2.75 + i * 0.075, 0.35, 5.45 + (i % 2) * 0.1, 0.05, ['#7cab42', '#d2452f', '#e0a13a', '#7cab42', '#8f3a5a'][i], M.gloss, 1);
    for (let i = 0; i < 4; i++) cyl(-2.76 + i * 0.075, 0.42, 5.5, 0.032, 0.032, 0.12, 12, ['#c23a26', '#2f5d62', '#c23a26', '#e8c23a'][i], M.steel); rb(-2.28, 0.42, 5.55, 0.26, 0.12, 0.2, '#e9e4d6', { r: 0.02, mat: M.gloss });
    rb(-2.7, 0.8, 5.56, 0.2, 0.09, 0.16, '#f2c545', { r: 0.02, mat: M.gloss }); cyl(-2.42, 0.8, 5.6, 0.1, 0.08, 0.11, 18, '#a9d0e8', M.gloss); rb(-2.18, 0.8, 5.55, 0.18, 0.16, 0.14, '#d8a25a', { r: 0.02 });
    cyl(-2.72, 1.18, 5.68, 0.05, 0.05, 0.2, 14, '#e9e4d6', M.gloss); rb(-2.24, 1.18, 5.6, 0.24, 0.1, 0.2, '#6b7a3a', { r: 0.03, mat: M.gloss }); cyl(-2.24, 1.28, 5.6, 0.07, 0.06, 0.07, 14, '#f1eee4', M.gloss);
    rb(-2.68, 1.56, 5.6, 0.26, 0.14, 0.2, '#f3f0e8', { r: 0.02, mat: M.gloss }); for (let i = 0; i < 3; i++) cyl(-2.4 + i * 0.09, 1.56, 5.58, 0.033, 0.033, 0.11, 12, ['#8f3a2a', '#e8c23a', '#3f7a4a'][i], M.gloss);
    F.box(-2.45, 2.07, 5.7, 0.9, 0.22, 0.4, '#6e4f38');
    // Insel mit Hockern
    F.box(-5.6, 0.0, 3.45, 3.0, 0.95, 0.85, '#6e4f38'); F.box(-5.6, 0.95, 3.4, 3.3, 0.05, 1.12, STONE, { mat: M.gloss });
    F.col(-5.6, 3.42, 1.65, 0.56, 0, 1.0, FURN);
    for (let i = 0; i < 12; i++) F.box(-6.98 + i * 0.25, 0.02, 3.02, 0.012, 0.91, 0.012, '#543c2a');
    for (const x of [-6.6, -5.6, -4.6]) { cyl(x, 0, 2.55, 0.2, 0.2, 0.02, 18, GOLD, M.steel); cyl(x, 0.02, 2.55, 0.025, 0.025, 0.66, 10, GOLD, M.steel); cyl(x, 0.68, 2.55, 0.205, 0.185, 0.09, 18, '#a4583c'); F.geo(paint(new THREE.TorusGeometry(0.16, 0.011, 6, 20).rotateX(Math.PI / 2), GOLD).translate(x, 0.28, 2.55), M.steel); for (const q of [0, Math.PI / 2]) F.box(x, 0.274, 2.55, 0.32, 0.012, 0.012, GOLD, { ry: q, mat: M.steel }); F.col(x, 2.55, 0.21, 0.21, 0, 0.77, FURN); }
    for (const x of [-6.5, -5.6, -4.7]) { F.box(x, 2.2, 3.4, 0.008, H - 2.2, 0.008, DARK); F.geo(paint(new THREE.CylinderGeometry(0.05, 0.16, 0.2, 18, 1, true), GOLD).translate(x, 2.12, 3.4), M.steel); ball(x, 2.06, 3.4, 0.05, '#ffffff', M.lamp, 2); }
    F.box(-4.6, 1, 3.3, 0.42, 0.025, 0.28, '#b98a5e', { ry: 0.2 }); for (const [dx, c] of [[-0.08, '#d2452f'], [0.05, '#d2452f'], [0.12, '#7fa04a']]) ball(-4.6 + dx, 1.06, 3.3, 0.038, c, M.gloss, 1);
    cyl(-6.6, 1, 3.45, 0.038, 0.04, 0.24, 12, '#2f4a33', M.gloss); cyl(-6.6, 1.24, 3.45, 0.013, 0.03, 0.09, 10, '#2f4a33', M.gloss);
    for (const x of [-6.42, -6.32]) { cyl(x, 1, 3.5, 0.03, 0.03, 0.004, 12, '#dfe8ec', M.gloss); cyl(x, 1.004, 3.5, 0.004, 0.004, 0.08, 6, '#dfe8ec', M.gloss); cyl(x, 1.08, 3.5, 0.036, 0.022, 0.09, 12, '#dfe8ec', M.glass); }
  }

  // ---------- Arbeitsecke und Bücherwand (Südwand) ----------
  F.box(-0.55, 0.8, 5.6, 1.9, 0.045, 0.62, '#6e4f38'); F.col(-0.55, 5.6, 0.95, 0.31, 0, 0.84, FURN);
  for (const x of [-1.45, 0.35]) F.box(x, 0, 5.6, 0.04, 0.8, 0.56, DARK);
  F.box(0.05, 0.47, 5.62, 0.56, 0.33, 0.5, '#33383d');
  F.box(-0.7, 0.845, 5.72, 0.26, 0.015, 0.18, DARK); F.box(-0.7, 0.86, 5.76, 0.04, 0.2, 0.03, DARK); F.box(-0.7, 1.02, 5.75, 0.86, 0.5, 0.03, '#121418', { mat: M.gloss });
  art(5, -0.7, 1.27, 5.733, 0.82, 0.46, Math.PI);
  F.box(-0.7, 0.845, 5.44, 0.42, 0.016, 0.13, '#1d2024'); for (let q = 0; q < 4; q++) F.box(-0.7, 0.861, 5.395 + q * 0.03, 0.4, 0.004, 0.022, '#33383f');
  F.box(-1.1, 0.845, 5.46, 0.24, 0.003, 0.2, '#2b3038'); rb(-1.1, 0.848, 5.46, 0.062, 0.028, 0.1, '#1d2024', { r: 0.013 }); cyl(-1.36, 0.845, 5.68, 0.04, 0.035, 0.09, 12, '#2f5d62', M.gloss);
  cyl(0.2, 0.845, 5.7, 0.07, 0.08, 0.02, 14, GOLD, M.steel); cyl(0.2, 0.86, 5.7, 0.01, 0.01, 0.3, 6, GOLD, M.steel); F.geo(paint(new THREE.CylinderGeometry(0.06, 0.12, 0.13, 16, 1, true), '#e8dfc8').translate(0.2, 1.18, 5.7), M.int); ball(0.2, 1.16, 5.7, 0.035, '#ffffff', M.lamp, 1);
  F.col(-0.7, STUHL_Z, 0.29, 0.29, 0, 1.0, FURN); // Bürostuhl: beweglich, siehe wohnen.js
  frameArt(3, -0.7, 2.02, 5.89, 1.1, 0.7, Math.PI);
  { // Regal mit Büchern, Modellautos und Pokal
    const x = 2.55; const w = 2.3;
    F.box(x, 0, 5.86, w, 2.6, 0.03, '#4d3727'); for (const s of [-1, -0.33, 0.33, 1]) F.box(x + (s * w) / 2, 0, 5.74, 0.04, 2.6, 0.3, '#6e4f38'); for (let i = 0; i < 7; i++) F.box(x, i * 0.42, 5.74, w, 0.035, 0.3, '#6e4f38');
    F.col(x, 5.74, w / 2, 0.17, 0, 2.6, FURN);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) {
      const cx = x - 0.76 + c * 0.76; const y = r * 0.42 + 0.036; const k = (r * 3 + c * 5) % 7;
      if (k < 4) books(cx, y, 5.75, 0.62, false, r * 7 + c * 3 + 1);
      else if (k === 4) { rb(cx, y + 0.02, 5.72, 0.34, 0.06, 0.15, ['#c0392b', '#e0b04e', '#2f6fb0'][r % 3], { r: 0.03, mat: M.gloss }); rb(cx - 0.01, y + 0.075, 5.72, 0.17, 0.05, 0.12, '#16181b', { r: 0.02, mat: M.gloss }); for (const a of [-0.11, 0.11]) for (const b of [-0.07, 0.07]) F.geo(paint(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 12).rotateX(Math.PI / 2), '#141517').translate(cx + a, y + 0.028, 5.72 + b), M.int); }
      else if (k === 5) { cyl(cx, y, 5.72, 0.05, 0.06, 0.03, 12, '#2a2320'); cyl(cx, y + 0.03, 5.72, 0.012, 0.03, 0.08, 10, '#d9b04a', M.steel); cyl(cx, y + 0.11, 5.72, 0.075, 0.03, 0.12, 14, '#d9b04a', M.steel); books(cx + 0.2, y, 5.75, 0.18, false, r); }
      else { ball(cx, y + 0.12, 5.72, 0.11, '#5d86a0', M.gloss, 2); cyl(cx, y, 5.72, 0.05, 0.06, 0.02, 12, GOLD, M.steel); }
    }
  }

  // ---------- Eingang: Aufzug, Konsole, Garderobe ----------
  // (Rahmen 4 cm vor der Wand und bis über die Laibung, sonst flimmern Wand und Rahmen ineinander)
  F.box(X1 - 0.05, 2.33, 4, 0.18, 0.14, 1.62, DARK, { mat: M.gloss }); for (const s of [-1, 1]) F.box(X1 - 0.05, 0, 4 + s * 0.72, 0.18, 2.33, 0.18, DARK, { mat: M.gloss });
  for (const s of [-1, 1]) F.box(X1 + 0.02, 0.01, 4 + s * 0.325, 0.05, 2.34, 0.64, '#c4c9cd', { mat: M.steel }); F.box(X1 - 0.012, 0.01, 4, 0.012, 2.34, 0.012, '#565c61');
  F.box(X1 + 0.11, 0, 4, 0.02, H, 1.7, WALL); // hinter den Fugen der Wand
  F.col(X1 + 0.02, 4, 0.1, 0.8, 0, 2.5, { cam: true });
  F.box(X1 - 0.145, 2.365, 4, 0.02, 0.07, 0.2, '#ffb14a', { mat: M.glow }); F.box(X1 - 0.109, 1.1, 5.05, 0.02, 0.24, 0.1, '#aeb4b9', { mat: M.steel }); for (const y of [1.16, 1.25]) F.box(X1 - 0.122, y, 5.05, 0.01, 0.04, 0.04, '#fff2c8', { mat: M.glow });
  rb(5.2, 0.005, 4, 1.6, 0.018, 1.1, '#3c4a4f', { r: 0.008 });
  F.box(5.3, 0.85, 2.28, 1.5, 0.04, 0.36, '#6e4f38'); for (const x of [4.62, 5.98]) F.box(x, 0, 2.28, 0.04, 0.85, 0.32, GOLD, { mat: M.steel }); F.col(5.3, 2.28, 0.76, 0.19, 0, 0.89, FURN);
  F.box(5.3, 1.2, 2.085, 0.95, 1.2, 0.03, GOLD, { mat: M.steel }); F.box(5.3, 1.23, 2.095, 0.89, 1.14, 0.03, '#a9bcc6', { mat: M.steel });
  cyl(4.9, 0.89, 2.3, 0.12, 0.08, 0.05, 16, '#e8e4dc', M.gloss); F.box(4.9, 0.92, 2.3, 0.08, 0.02, 0.03, '#d9b04a', { mat: M.steel, ry: 0.5 });
  cyl(5.75, 0.89, 2.26, 0.06, 0.08, 0.02, 12, DARK); cyl(5.75, 0.9, 2.26, 0.012, 0.012, 0.28, 8, DARK); F.geo(paint(new THREE.CylinderGeometry(0.08, 0.13, 0.17, 16, 1, true), '#efe6cf').translate(5.75, 1.23, 2.26), M.int); ball(5.75, 1.21, 2.26, 0.04, '#ffffff', M.lamp, 1);
  F.box(5.2, 1.77, 5.86, 1.5, 0.12, 0.04, WOOD); for (let i = 0; i < 6; i++) { F.box(4.58 + i * 0.25, 1.8, 5.8, 0.02, 0.02, 0.08, GOLD, { mat: M.steel }); }
  rb(4.83, 0.87, 5.74, 0.42, 0.95, 0.12, '#3c4a63', { r: 0.05 }); rb(5.33, 0.97, 5.75, 0.4, 0.85, 0.1, '#7a7d55', { r: 0.05 }); rb(5.83, 1.47, 5.75, 0.26, 0.34, 0.1, '#a34a34', { r: 0.04 });
  F.box(5.2, 0.42, 5.72, 1.4, 0.05, 0.32, WOOD); for (const x of [4.6, 5.8]) F.box(x, 0, 5.72, 0.05, 0.42, 0.28, WOOD); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) rb(4.75 + i * 0.32 + s * 0.055, 0.01, 5.68, 0.09, 0.09, 0.26, ['#7a4a2a', '#e8e4dc', '#23262b', '#b5452f'][i], { r: 0.03 });
  F.col(5.2, 5.72, 0.72, 0.17, 0, 0.48, FURN);
  plant(6.55, 5.5, 1.15, '#2f3237', 1.2);
  // ---------- Flur: Vitrine mit Modellautos, Bilder ----------
  F.box(3.39, 0, -0.9, 0.3, 0.42, 1.6, '#33383d'); F.box(3.39, 2.1, -0.9, 0.3, 0.06, 1.6, '#33383d'); F.box(3.52, 0.42, -0.9, 0.02, 1.68, 1.56, '#e9e3d6'); F.col(3.39, -0.9, 0.16, 0.8, 0, 2.1, FURN);
  for (const y of [0.84, 1.26, 1.68]) F.box(3.39, y, -0.9, 0.26, 0.012, 1.54, '#cfe0e6', { mat: M.gloss }); F.box(3.245, 0.42, -0.9, 0.008, 1.68, 1.58, '#ffffff', { mat: M.glass }); F.box(3.39, 2.085, -0.9, 0.08, 0.015, 1.4, '#ffffff', { mat: M.lamp });
  { const cs = ['#c0392b', '#e0b04e', '#2f6fb0', '#f2f2ef', '#1d1f22', '#3f7d4d', '#d2691e', '#8a8f96']; let i = 0; for (const y of [0.42, 0.852, 1.272, 1.692]) for (const z of [-1.42, -0.9, -0.38]) { const c = cs[(i++ * 3) % 8]; rb(3.38, y + 0.03, z, 0.15, 0.06, 0.34, c, { r: 0.03, mat: M.gloss }); rb(3.38, y + 0.08, z - 0.02, 0.12, 0.05, 0.17, '#16181b', { r: 0.02, mat: M.gloss }); for (const a of [-0.11, 0.11]) for (const b of [-0.07, 0.07]) F.geo(paint(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 12).rotateZ(Math.PI / 2), '#141517').translate(3.38 + b, y + 0.028, z + a), M.int); } }
  frameArt(1, 3.25, 1.7, -1.9, 0.62, 0.62, 0);

  // ---------- Schlafzimmer ----------
  {
    const bz = -5.0;
    art(4, 4.6, 0.012, bz, 3.4, 3.2, null);
    F.box(5.85, 0.08, bz, 2.1, 0.2, 1.86, '#4d3727'); rb(5.82, 0.26, bz, 2.05, 0.24, 1.8, '#f1ede4', { r: 0.07 }); F.col(5.85, bz, 1.05, 0.93, 0, 0.55, FURN);
    rb(5.45, 0.42, bz, 1.4, 0.13, 1.9, '#6d7a86', { r: 0.06 }); rb(4.95, 0.47, bz, 0.55, 0.1, 1.94, '#c98b3a', { r: 0.045 });
    for (const s of [-1, 1]) { rb(6.55, 0.5, bz + s * 0.44, 0.42, 0.16, 0.68, '#f7f4ec', { r: 0.075, rz: 0.25 }); rb(6.3, 0.52, bz + s * 0.44, 0.3, 0.13, 0.5, '#2f5d62', { r: 0.06, rz: 0.5 }); }
    for (let i = 0; i < 5; i++) rb(6.84, 0.1, bz - 1.2 + i * 0.6, 0.12, 1.25, 0.58, '#7b6a58', { r: 0.05 });
    for (const s of [-1, 1]) {
      const z = bz + s * 1.35; rb(6.62, 0.12, z, 0.44, 0.42, 0.5, '#6e4f38', { r: 0.02, col: true }); F.box(6.39, 0.34, z, 0.012, 0.012, 0.3, GOLD, { mat: M.steel });
      cyl(6.68, 0.54, z, 0.07, 0.08, 0.02, 14, GOLD, M.steel); cyl(6.68, 0.56, z, 0.012, 0.012, 0.2, 8, GOLD, M.steel); F.geo(paint(new THREE.CylinderGeometry(0.1, 0.14, 0.2, 18, 1, true), '#efe6cf').translate(6.68, 0.84, z), M.int); ball(6.68, 0.82, z, 0.05, '#ffffff', M.lamp, 1);
    }
    F.box(6.55, 0.54, bz - 1.2, 0.16, 0.03, 0.22, '#b5452f', { ry: 0.3 }); F.box(6.52, 0.54, bz + 1.22, 0.14, 0.05, 0.06, '#15171a'); F.box(6.449, 0.555, bz + 1.22, 0.004, 0.025, 0.045, '#ff7a5a', { mat: M.glow });
    frameArt(0, 6.89, 2.05, bz, 1.6, 0.95, -Math.PI / 2);
    // Kleiderschrank mit Spiegeltür
    F.box(5.0, 0, -2.4, 3.6, 2.5, 0.62, '#4d3727'); F.col(5.0, -2.4, 1.8, 0.31, 0, 2.5, FURN);
    for (let i = 0; i < 4; i++) { const x = 3.65 + i * 0.9; F.box(x, 0.06, -2.72, 0.87, 2.38, 0.02, i === 1 ? '#a9bcc6' : '#6e4f38', { mat: i === 1 ? M.steel : M.int }); F.box(x + (i % 2 ? -0.38 : 0.38), 1.0, -2.745, 0.02, 0.5, 0.02, GOLD, { mat: M.steel }); }
    // Kommode mit Spiegel, Lesesessel, Pflanze
    rb(1.56, 0.1, -4.6, 0.5, 0.72, 1.4, '#6e4f38', { r: 0.02, col: true }); for (let r = 0; r < 3; r++) for (const s of [-1, 1]) { F.box(1.815, 0.14 + r * 0.23, -4.6 + s * 0.34, 0.01, 0.2, 0.64, '#7d5b41'); F.box(1.83, 0.23 + r * 0.23, -4.6 + s * 0.34, 0.015, 0.015, 0.16, GOLD, { mat: M.steel }); }
    F.geo(paint(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 32).rotateZ(Math.PI / 2), GOLD).translate(1.3, 1.55, -4.6), M.steel); F.geo(paint(new THREE.CylinderGeometry(0.39, 0.39, 0.035, 32).rotateZ(Math.PI / 2), '#a9bcc6').translate(1.302, 1.55, -4.6), M.steel);
    cyl(1.55, 0.82, -5.05, 0.05, 0.07, 0.2, 14, '#2f5d62', M.gloss); for (let i = 0; i < 3; i++) cyl(1.5 + i * 0.05, 0.82, -4.2 + (i % 2) * 0.09, 0.02, 0.02, 0.07 + i * 0.02, 8, ['#c98b3a', '#a9d0e8', '#e7a1a8'][i], M.gloss);
    rb(2.6, 0.14, -7.0, 0.76, 0.26, 0.74, '#5b6b60', { ry: 0.7, r: 0.08, col: true }); rb(2.6 - Math.sin(0.7) * 0.32, 0.34, -7.0 - Math.cos(0.7) * 0.32, 0.76, 0.6, 0.16, '#5b6b60', { ry: 0.7, r: 0.08 });
    plant(1.65, -7.2, 0.9, '#e8e4dc', 3);
    F.box(4.2, H - 0.5, bz, 0.01, 0.5, 0.01, DARK); F.geo(paint(new THREE.TorusGeometry(0.42, 0.02, 8, 40).rotateX(Math.PI / 2), GOLD).translate(4.2, H - 0.5, bz), M.steel); F.geo(paint(new THREE.TorusGeometry(0.42, 0.012, 6, 40).rotateX(Math.PI / 2), '#ffffff').translate(4.2, H - 0.52, bz), M.lamp);
  }

  // ---------- Bad ----------
  {
    F.floor(3.67, -1.92, X1 - 0.1, 1.93, 0.006, M.tile, 1.2);
    for (const [x, z, sx, sz] of [[X1 - 0.11, 0, 0.02, 3.86], [5.33, -1.91, 3.3, 0.02], [5.33, 1.92, 3.3, 0.02]]) F.box(x, 0, z, sx, 2.2, sz, '#b9c6c4', { mat: M.gloss });
    // freistehende Wanne
    const tub = new THREE.CylinderGeometry(0.5, 0.42, 0.56, 28, 1, true).scale(0.78, 1, 1.65); F.geo(paint(tub, '#f6f5f1').translate(6.15, 0.3, -0.85), M.gloss); const tin = new THREE.CylinderGeometry(0.45, 0.36, 0.5, 28, 1, true).scale(0.78, 1, 1.65); F.geo(paint(tin, '#fdfcf9').translate(6.15, 0.34, -0.85), M.gloss);
    F.geo(paint(new THREE.RingGeometry(0.45, 0.5, 28).rotateX(-Math.PI / 2).scale(0.78, 1, 1.65), '#ffffff').translate(6.15, 0.585, -0.85), M.gloss); F.geo(paint(new THREE.CircleGeometry(0.42, 28).rotateX(-Math.PI / 2).scale(0.78, 1, 1.65), '#8fc4d2').translate(6.15, 0.44, -0.85), M.gloss);
    F.col(6.15, -0.85, 0.4, 0.82, 0, 0.58, FURN); cyl(6.72, 0, -0.85, 0.02, 0.02, 0.95, 8, GOLD, M.steel); F.box(6.6, 0.93, -0.85, 0.26, 0.03, 0.03, GOLD, { mat: M.steel });
    // Waschtisch mit Spiegel
    F.box(4.6, 0.44, -1.68, 1.5, 0.46, 0.46, '#6e4f38'); F.box(4.6, 0.9, -1.68, 1.54, 0.04, 0.5, STONE, { mat: M.gloss }); F.col(4.6, -1.68, 0.77, 0.25, 0, 0.94, FURN);
    for (const x of [4.25, 4.95]) { F.geo(paint(new THREE.CylinderGeometry(0.2, 0.14, 0.11, 24, 1, true), '#ffffff').translate(x, 0.995, -1.66), M.gloss); cyl(x, 0.942, -1.66, 0.15, 0.15, 0.01, 20, '#f2f2ef', M.gloss); cyl(x, 0.94, -1.86, 0.014, 0.014, 0.22, 8, GOLD, M.steel); F.box(x, 1.15, -1.79, 0.02, 0.02, 0.15, GOLD, { mat: M.steel }); }
    F.box(4.6, 1.22, -1.885, 1.5, 0.85, 0.02, '#fff5e0', { mat: M.lamp }); F.box(4.6, 1.25, -1.875, 1.44, 0.79, 0.025, '#a9bcc6', { mat: M.steel });
    // Dusche aus Glas, WC, Handtücher
    F.box(5.75, 0, 1.3, 0.02, 2.1, 1.2, '#ffffff', { mat: M.glass }); F.box(5.75, 2.1, 1.3, 0.03, 0.03, 1.2, GOLD, { mat: M.steel }); F.col(5.75, 1.3, 0.05, 0.6, 0, 2.1, FURN); F.box(6.32, 0.01, 1.3, 1.1, 0.03, 1.2, '#d9d6cf'); cyl(6.75, 0.9, 1.3, 0.014, 0.014, 1.25, 8, GOLD, M.steel); F.geo(paint(new THREE.CylinderGeometry(0.14, 0.14, 0.015, 24), GOLD).translate(6.55, 2.14, 1.3), M.steel);
    rb(4.75, 0.0, 1.62, 0.36, 0.38, 0.5, '#fbfaf7', { r: 0.1, mat: M.gloss, col: true }); rb(4.75, 0.38, 1.6, 0.38, 0.04, 0.5, '#ffffff', { r: 0.02, mat: M.gloss }); F.box(4.75, 0.9, 1.9, 0.24, 0.16, 0.02, GOLD, { mat: M.steel });
    F.box(3.72, 1.3, -0.6, 0.03, 0.03, 0.8, GOLD, { mat: M.steel }); rb(3.74, 0.78, -0.75, 0.05, 0.55, 0.34, '#c98b3a', { r: 0.02 }); rb(3.74, 0.88, -0.38, 0.05, 0.45, 0.3, '#f1ede4', { r: 0.02 });
    rb(5.35, 0.008, 0.1, 0.9, 0.02, 0.6, '#f1ede4', { r: 0.01 }); plant(3.98, 1.7, 0.6, '#e8e4dc', 5);
  }
  // Bilder und Fotowand im Wohnbereich (Rückseite der Südwand-Küche → freie Fläche neben dem Regal)
  frameArt(2, 1.29, 1.8, -2.7, 0.0001, 0.0001, Math.PI / 2);
  art(6, 3.52, 1.75, 1.78, 0.0001, 0.0001, -Math.PI / 2);

  // ---------- Zonen und Aktionspunkte ----------
  F.zone(X0, Z0, 1.2, Z1, -0.5, H + 0.2, 3.6);
  F.zone(1.2, Z0, X1, -2, -0.5, H + 0.2, 2.9);
  F.zone(1.2, 2, X1, Z1, -0.5, H + 0.2, 2.9);
  F.zone(1.2, -2, 3.6, 2, -0.5, H + 0.2, 2.2);
  F.zone(3.6, -2, X1, 2, -0.5, H + 0.2, 2.0);
  F.interact(5.9, 4, 0, 1.5, 'Aufzug', 'home:exit');
  F.interact(4.55, -5.0, 0, 1.4, 'Schlafen', 'home:sleep');
  F.interact(5.85, -3.45, 0, 1.1, 'Schlafen', 'home:sleep');
  F.interact(5.0, -3.2, 0, 1.0, 'Kleiderschrank: Outfit wechseln', 'home:outfit');
  F.interact(-1.6, -4.6, 0, 1.5, 'Fernseher', 'home:tv');
  F.interact(-3.7, 4.9, 0, 0.9, 'Espresso', 'home:coffee');
  F.interact(-2.45, 4.7, 0, 0.8, 'Kühlschrank', 'home:fridge');
  // Lichtschalter: Glasplatte mit den fünf Farben des Deckenlichts; [x, z, Richtung der Wandfläche]
  for (const [x, z, nx, nz] of SCHALTER) {
    const t = (d, k, y, w, h, tief, farbe, o = {}) => F.box(x + nx * d + (nx ? 0 : k), y, z + nz * d + (nz ? 0 : k), nx ? tief : w, h, nx ? w : tief, farbe, o);
    t(0.005, 0, 1.09, 0.1, 0.17, 0.014, '#e9ecef', { mat: M.steel }); t(0.013, 0, 1.096, 0.088, 0.158, 0.008, '#17191d', { mat: M.gloss });
    FARBEN.forEach((q, i) => t(0.018, (i - 2) * 0.0155, 1.222, 0.009, 0.009, 0.004, q.hex, { mat: M.glow }));
    for (const k of [-0.021, 0.021]) t(0.0185, k, 1.112, 0.036, 0.085, 0.006, '#2a2e34', { mat: M.gloss });
    for (const k of [-0.021, 0.021]) t(0.022, k, 1.183, 0.012, 0.003, 0.002, '#cfd6df', { mat: M.glow });
    F.interact(x + nx * 0.5, z + nz * 0.5, 0, 0.85, 'Licht einstellen', 'home:light');
  }
  F.interact(-7.7, -3.7, 0, 1.0, 'Durchs Teleskop schauen', 'home:scope');
  SITZORTE.forEach((s, i) => F.interact(s.x, s.z, 0, s.art === 'klavier' || s.art === 'pc' ? 1.0 : 0.75, { klavier: 'Klavier spielen', pc: 'An den Computer setzen' }[s.art] || 'Hinsetzen', `home:sitz:${i}`));
  F.interact(6.0, 0.5, 0, 0.9, 'Duschen', 'home:shower');
}

const LAMPEN_MAX = 16; // Lampenplätze der Werkstatt-Hallen (halls.js), gleiche Materialien
// Lichtschalter an der Wand: [x, z, Blickrichtung]: Flur, Wohnzimmer, Schlafzimmer, Eingang
const SCHALTER = [[3.53, 1.76, -1, 0], [1.12, -2.22, -1, 0], [2.95, -2.08, 0, -1], [6.9, 2.72, -1, 0]];
const _m = new THREE.Matrix4();

const FIRE_FRAG = `
  varying vec2 vUv; uniform float uT;
  float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  void main() {
    vec2 p = vec2(vUv.x * 16.0, vUv.y * 2.6 - uT * 1.9);
    float f = n(p) * 0.6 + n(p * 2.1 + 7.0) * 0.3 + n(p * 4.3) * 0.12;
    f *= 1.25 - vUv.y * 1.1;
    float k = smoothstep(0.32, 0.8, f) * smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x);
    vec3 c = mix(vec3(0.05, 0.02, 0.015), vec3(0.95, 0.32, 0.06), k);
    c = mix(c, vec3(1.0, 0.82, 0.4), smoothstep(0.55, 0.95, f * k + 0.15));
    c += vec3(0.35, 0.09, 0.02) * (1.0 - vUv.y) * (1.0 - vUv.y) * 0.8;
    gl_FragColor = vec4(c, 1.0);
  }`;

// ---------------------------------------------------------------- Ablauf

export class Apartment {
  constructor(o) {
    Object.assign(this, o); // renderer, scene, camera, world, player, tpCam, dayNight, traffic, survival, fader, sun
    this.at = this.world.home;
    this.inside = false;
    this.built = false;
    this.licht = new Wohnlicht();
    this.lichtAuto(); // ohne Eingriff: abends an, tagsüber gedimmt
    this.tvOn = false;
    this.channel = 0;
    this.tvT = 0;
    this.view = new CityView();
    this.fire = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: FIRE_FRAG });
    // die beiden eigenen Shader schon beim Laden übersetzen – alles andere hat der Raum mit den anderen gemeinsam
    this.world.rooms.warm(this.view.mat);
    this.world.rooms.warm(this.fire);
    if (!this.at) return;
    // Bausatz mit eigenen Materialien (Licht an/aus nur hier); beim Laden mit übersetzt, gebaut wird erst beim Betreten
    const plaetze = (V) => Array.from({ length: LAMPEN_MAX }, () => new V());
    this.lamps = { pos: { value: plaetze(THREE.Vector4) }, col: { value: plaetze(THREE.Vector3) } };
    this.tafel = new Lichttafel({ hol: () => ({ ...this.an, farbe: this.licht.farbe }), tu: (was, wert) => this.lichtTu(was, wert) });
    this.colliders = [];
    this.K = createInteriorKit(this.renderer, { put() {}, colliders: this.colliders, nightLights: { windows: [] }, glows: [], parking: [], planeGlassMat: null, lamps: this.lamps, wohn: wohnShader });
    this.K.M.decke = new THREE.MeshBasicMaterial(); // Spots und Voutenbänder: Farbe wählbar
    for (const m of ['int', 'gloss', 'steel', 'wood', 'polish', 'tile']) this.world.rooms.warm(this.K.M[m]);
    const { x, y, z } = this.at.door;
    this.world.interiors.interactions.push({ x, y, z, r: 1.9, label: 'Aufzug', id: 'home:enter' });
  }

  /** Raum beim ersten Betreten bauen. */
  build() {
    if (this.built) return;
    this.built = true;
    const { world, K, colliders } = this;
    const cv = document.createElement('canvas');
    cv.width = 384;
    cv.height = 216;
    this.tvCanvas = cv;
    this.tvCtx = cv.getContext('2d');
    const t = (this.tvTex = new THREE.CanvasTexture(cv));
    t.colorSpace = THREE.SRGBColorSpace;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    this.tvMat = new THREE.MeshBasicMaterial({ map: t, color: 0x000000 });
    const atlas = K.panel(1024, 512, drawAtlas);
    this.atlas = atlas.map;
    const F = K.frame(HOME.x, HOME.z, 0, Y0, 'wohnung', 40);
    furnish(F, K, { view: this.view.mat, fire: this.fire, tv: this.tvMat, atlas });
    const flat = new Set([K.M.glass, K.M.lamp, K.M.decke, K.M.glow, this.view.mat, this.fire, this.tvMat, atlas]);
    const hull = [F.worldBox(X0 - 0.4, Z0 - 0.4, X1 + 0.4, Z1 + 0.4, -0.6, H + 0.6)];
    this.room = world.rooms.add({
      name: 'wohnung', show: 40, seeThrough: true, detached: true, openings: [], boxes: hull, seals: hull, shell: [],
      inner: F.items.map((it) => ({ mat: it.mat, geo: it.geo, shadow: !flat.has(it.mat) })),
    });
    F.items = [];
    // Bewegliches: Kühlschranktüren, Tasse, Klaviertasten (gleiche Materialien wie der Raum)
    const ort = new THREE.Vector3(HOME.x, Y0, HOME.z);
    this.gruppe = new THREE.Group();
    this.gruppe.position.copy(ort);
    this.gruppe.userData.roomKeep = true;
    this.scene.add(this.gruppe);
    this.kueche = new Kueche({ M: K.M, gruppe: this.gruppe, essen: this.essen, player: this.player, ort });
    this.wohnen = new Wohnen({ M: K.M, gruppe: this.gruppe, haltung: this.haltung, tpCam: this.tpCam, ort });
    this.wohnen.ton = (m, v) => this.onTon?.(m, v);
    this.wohnen.onPlus = () => this.action('home:tv');
    this.wohnen.onPc = () => this.onPc?.();
    this.solid = world.addStatic(colliders);
    world.interiors.zones.push(...K.zones);
    world.interiors.interactions.push(...K.interactions);
    this.labels = Object.fromEntries(K.interactions.map((i) => [i.id, i]));
    this.applyLight(1);
  }

  /** Eigene Fotos (photo.js) in die Bilderrahmen hängen: Schreibtisch, Schlafzimmer, Flur – neuestes zuerst. */
  hang() {
    const tex = this.atlas;
    if (!tex) return;
    const list = this.photos?.() || [];
    const cv = tex.image;
    const g = cv.getContext('2d');
    this.art ||= (() => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); return c; })();
    this.hung ||= [];
    [[3, 1.1 / 0.7], [0, 1.6 / 0.95], [1, 1]].forEach(([cell, ratio], i) => {
      const p = list[i];
      if ((this.hung[i] || null) === (p?.id || null)) return;
      this.hung[i] = p?.id || null;
      const x = (cell % 4) * 256;
      const y = Math.floor(cell / 4) * 256;
      if (!p) { g.drawImage(this.art, x, y, 256, 256, x, y, 256, 256); tex.needsUpdate = true; return; }
      const im = new Image();
      im.onload = () => {
        if (this.hung[i] !== p.id) return;
        // Ausschnitt im Seitenverhältnis des Rahmens, schmaler heller Rand
        const w = Math.min(im.width, im.height * ratio);
        const h = w / ratio;
        g.fillStyle = '#f4f1ea';
        g.fillRect(x, y, 256, 256);
        const b = 9;
        g.drawImage(im, (im.width - w) / 2, (im.height - h) / 2, w, h, x + b, y + b * ratio, 256 - 2 * b, 256 - 2 * b * ratio);
        tex.needsUpdate = true;
      };
      im.src = p.src;
    });
  }

  /** Alles, was beim Aufnehmen des Fensterblicks nicht im Bild sein darf. */
  get ctx() {
    return { ...this, hide: [this.player.object, this.gruppe, ...(this.room?.innerMeshes || [])] };
  }

  /** Fensterblick komplett neu (beim Betreten, hinter der Blende). */
  shootAll() {
    const c = this.ctx;
    const eye = this.at.eye;
    this.world.update(0, eye);
    this.traffic.updateLod(eye);
    for (const T of this.view.plan(this.renderer)) this.view.shoot(T, c, eye);
    this.view.hour = this.dayNight.hour;
    this.view.next = -1;
  }

  /** vorher(): im Schwarzen den alten Raum schließen (Tiefgarage) */
  enter(vorher) {
    if (!this.at || this.inside) return;
    this.fader.run(() => {
      vorher?.();
      this.build();
      this.hang();
      this.inside = true;
      this.gruppe.visible = true;
      this.solid(true);
      this.lichtAuto();
      this.shootAll();
      this.place(4.7, 0, 4, -Math.PI / 2);
      this.world.rooms.prepare(this.room);
      this.world.rooms.update(0, this.camera.position, true);
      this.world.rooms.update(0, this.player.position, true);
      this.applyLight(1);
      this.drawTv(true);
      this.onSound?.('ding');
    }, { hold: 0.25, done: () => this.survival.flash('Willkommen zu Hause') });
  }

  exit() {
    if (this.inside) this.hinaus(() => this.leave());
  }

  /** Auf die Straße vor den Hauseingang (aus der Wohnung oder der Tiefgarage) */
  hinaus(vorher) {
    this.fader.run(() => {
      vorher();
      const d = this.at.door;
      const r = this.at.rot;
      this.player.position.set(d.x + Math.sin(r) * 0.3, d.y, d.z + Math.cos(r) * 0.3);
      this.face(r);
      this.world.update(0, this.player.position);
      this.onSound?.('ding');
    }, { hold: 0.25 });
  }

  leave() {
    this.inside = false;
    this.tafel.zu();
    this.gruppe.visible = false;
    this.essen.abbruch();
    this.solid?.(false);
    this.world.instPools.force = true;
  }

  place(lx, ly, lz, heading) {
    this.player.position.set(HOME.x + lx, Y0 + ly, HOME.z + lz);
    this.face(heading);
  }

  face(heading) {
    const P = this.player;
    P.velocity.set(0, 0, 0);
    P.onGround = true;
    P.heading = heading;
    P.object.rotation.set(0, heading, 0);
    this.tpCam.yaw = heading + Math.PI;
    this.tpCam.pitch = 0.16;
    this.tpCam.initialized = false;
    this.tpCam.currentDist = 2.4;
    this.tpCam.update(0.016, P.position);
  }

  /** Licht wieder der Tageszeit überlassen */
  lichtAuto() { this.an = { decke: true, lampen: true }; this.auto = { decke: true, lampen: true }; }

  /** Lichtschalter: 'decke' | 'lampen' an/aus, 'farbe' wählen (schaltet das Deckenlicht mit ein) */
  lichtTu(was, wert) {
    if (was === 'farbe') { this.licht.waehle(wert); this.an.decke = true; this.auto.decke = this.auto.decke && (this.dayNight.night ?? 0) > 0.25; } else { this.an[was] = !this.an[was]; this.auto[was] = false; }
    this.onSound?.('click');
  }

  /** Licht des Bildes: was leuchtet wie stark (wohnlicht.js rechnet, hier nur Schalter, Flackern, Leuchtflächen) */
  applyLight(dt) {
    const K = this.K;
    if (!K) return;
    const L = this.licht;
    const night = this.dayNight.night ?? 0;
    const ziel = (n) => (this.an[n] ? (this.auto[n] ? 0.4 + 0.6 * Math.min(1, night * 4) : 1) : 0);
    L.update(dt, ziel('decke'), ziel('lampen'));
    const t = this.fire.uniforms.uT.value;
    L.setze(night, 0.8 + 0.12 * Math.sin(t * 11) + 0.08 * Math.sin(t * 23.7), this.tvOn ? 0.6 + 0.4 * Math.sin(this.tvT * 9) * Math.sin(this.tvT * 2.3) : 0);
    // Leuchtflächen selbst: heller Kern in der Farbe der Leuchte
    const kern = (m, c, v) => m.color.setRGB(0.09 + v * (0.03 + 1.15 * c[0]), 0.09 + v * (0.03 + 1.15 * c[1]), 0.09 + v * (0.03 + 1.15 * c[2]));
    kern(K.M.lamp, [1, 0.8, 0.5], L.lampen);
    kern(K.M.decke, L.c, L.decke);
    // Bilder und Schilder: in der Farbe des Raumlichts
    const f = L.figur(-3, 1.4, 1);
    const tag = 0.23 * (1 - night) + 0.02;
    for (const m of K.panels) { m.emissive.setRGB(tag + f.c[0] * 0.75, tag + f.c[1] * 0.75, tag + f.c[2] * 0.75); m.emissiveIntensity = 1; }
    this.roomLight = 0.13 * (1 - night); // Figur: bei Tag Raumlicht, nachts das Licht der Lampen (beforeDraw)
  }

  /** Vor dem Zeichnen: Raumkoordinaten für den Shader; Himmel und Mond werden zum Lampenlicht an der Figur. */
  beforeDraw(camera) {
    const U = wohnShader.uniforms;
    U.uWohn.value = this.inside && this.room ? 1 : 0;
    if (!U.uWohn.value) return;
    camera.updateMatrixWorld();
    U.uRaum.value.copy(_m.makeTranslation(-HOME.x, -Y0, -HOME.z)).multiply(camera.matrixWorld);
    const { hemi, sun, scene } = this;
    const tag = U.uAussen.value;
    const p = this.player.position;
    const f = this.licht.figur(p.x - HOME.x, p.y - Y0 + 1.25, p.z - HOME.z);
    this.vorher ||= { oben: new THREE.Color(), unten: new THREE.Color() };
    const V = this.vorher;
    V.oben.copy(hemi.color); V.unten.copy(hemi.groundColor); V.hemi = hemi.intensity; V.sun = sun.intensity; V.env = scene.environmentIntensity; V.an = true;
    const misch = (c, d) => c.multiplyScalar(V.hemi * tag / Math.PI).setRGB(c.r + d[0], c.g + d[1], c.b + d[2]);
    for (let i = 0; i < 3; i++) f.oben[i] += f.c[i] * 0.75;
    misch(hemi.color, f.oben); misch(hemi.groundColor, f.unten);
    hemi.intensity = Math.PI;
    sun.intensity = V.sun * tag;
    scene.environmentIntensity = V.env * (0.12 + 0.88 * tag);
    this.K.M.glass.color.setHex(0xb8d0dc).multiplyScalar(0.2 + 0.8 * tag); // Scheiben: nachts nicht milchig vom Raumlicht
  }

  /** Nach dem Zeichnen: Himmel zurück (der Fensterblick wird mit dem echten Licht aufgenommen) */
  afterDraw() {
    const V = this.vorher;
    if (!V?.an) return;
    V.an = false;
    this.hemi.color.copy(V.oben); this.hemi.groundColor.copy(V.unten); this.hemi.intensity = V.hemi; this.sun.intensity = V.sun; this.scene.environmentIntensity = V.env; this.K.M.glass.color.setHex(0xb8d0dc);
  }

  drawTv(force = false) {
    if (!this.tvOn) return this.tvMat.color.setRGB(0.004, 0.005, 0.007);
    this.tvMat.color.setRGB(1, 1, 1);
    drawChannel(this.tvCtx, this.channel, this.tvT, { clock: this.dayNight.clock, news: this.news?.() || null, weather: this.weather?.() || null });
    this.tvTex.needsUpdate = true;
    return force;
  }

  /** Aktionspunkte (main.js leitet alle „home:…“ hierher). */
  action(id) {
    const S = this.survival;
    const heal = (msg) => { S.hp = 100; S.sinceHurt = 999; S.flash(msg); };
    if (id === 'home:enter') this.enter();
    else if (id === 'home:exit') this.exit();
    else if (id === 'home:coffee') this.kueche.kaffee((t) => heal(`${t} – Leben voll`));
    else if (id === 'home:fridge') this.kueche.kuehlschrank((t) => heal(`${t} – Leben voll`));
    else if (id === 'home:light') { this.onSound?.('click'); this.tafel.auf(this.player.position); }
    else if (id === 'home:tv') {
      if (!this.tvOn) { this.tvOn = true; this.channel = 0; } else if (++this.channel >= CHANNELS.length) { this.tvOn = false; }
      this.drawTv();
      S.flash(this.tvOn ? `Fernseher: ${CHANNELS[this.channel]}` : 'Fernseher aus', 1.4);
      this.onSound?.('click');
    } else if (id === 'home:sleep') this.sleep();
    else if (id === 'home:outfit') this.onOutfit?.();
    else if (id.startsWith('home:sitz:')) this.onSitz?.(+id.slice(10));
    else if (id === 'home:scope') this.onScope?.();
    else if (id === 'home:shower') { this.onSound?.('shower'); this.fader.run(() => heal('Frisch geduscht – Leben voll'), { hold: 0.9, text: '' }); }
  }

  /** Schlafen: nachts bis 7:30 Uhr, tagsüber sechs Stunden – Leben voll. */
  sleep() {
    const D = this.dayNight;
    const h = D.hour;
    const to = h >= 19 || h < 6 ? 7.5 : (h + 6) % 24;
    const dur = Math.max(1, Math.round((to - h + 24) % 24));
    this.fader.run(() => {
      D.setHour(to);
      D.update(0.0001, this.player.position);
      this.survival.hp = 100;
      this.survival.sinceHurt = 999;
      this.lichtAuto();
      this.shootAll();
      this.onSleep?.(dur);
    }, { hold: 1.5, text: `${dur} ${dur === 1 ? 'Stunde' : 'Stunden'} später …`, done: () => this.survival.flash(to === 7.5 ? 'Guten Morgen – ausgeschlafen, Leben voll' : 'Ausgeruht – Leben voll') });
  }

  /** Teleskop am Westfenster: ein Platz für js/fernrohr.js */
  get teleskop() { return this.at ? { x: HOME.x - 8.2, y: Y0, z: HOME.z - 3.6, w: Math.PI, meer: false, auge: this.at.eye } : null; }

  /** Vom Teleskop zurück: der Raum ist sofort wieder da */
  zurueck() { if (this.inside) this.world.rooms.update(0, this.player.position, true); }

  update(dt) {
    if (!this.inside) return;
    // gestorben oder anderswo hingesetzt: Wohnung verlassen
    if (this.player.position.y < Y0 - 5 || this.player.position.y > Y0 + 20) {
      if (!this.fader.active) this.leave();
      return;
    }
    this.tafel.update(this.player.position);
    this.applyLight(dt);
    this.fire.uniforms.uT.value = (this.fire.uniforms.uT.value + dt) % 500;
    if (this.tvOn) {
      this.tvT += dt;
      this.tvNext = (this.tvNext || 0) - dt;
      if (this.tvNext <= 0) { this.tvNext = 0.1; this.drawTv(); }
    }
    // Fensterblick mit der Tageszeit mitziehen: alle ~20 Spielminuten, je Bild eine Seite
    const V = this.view;
    const d = Math.abs(((this.dayNight.hour - V.hour + 36) % 24) - 12);
    if (V.next < 0 && d > 0.33) { V.next = 0; V.wait = 0; V.liste = V.plan(this.renderer); }
    if (V.next >= 0 && ++V.wait % 3 === 0) {
      if (V.next === 0) { V.hour = this.dayNight.hour; this.traffic.updateLod(this.at.eye); }
      V.shoot(V.liste[V.next], this.ctx, this.at.eye);
      if (++V.next >= V.liste.length) V.next = -1;
    }
  }
}
