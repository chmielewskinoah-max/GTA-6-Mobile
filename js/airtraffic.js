import * as THREE from 'three';
import { AIRFIELD } from './layout.js';
import { makeSink, sinkGeometry, addGeo, loft, cap, airfoil, rod } from './aircraft.js';

// Flugverkehr: Alle paar Minuten landet am Flugplatz ein Linienflugzeug, rollt über den Rollweg
// zurück und startet wieder. Dazu zieht hoch oben ab und zu ein Flieger mit Kondensstreifen vorbei.
// Das Flugzeug fährt auf einer festen Bahn (keine Flugphysik) und wartet, wenn die Bahn belegt ist.

const A = AIRFIELD;
const GY = A.y + 0.06;
const TX = A.taxiX - 1;            // Rollweg, einen Meter weg von den Abstellplätzen
const END = A.runwayHalfLen - 12;  // Abzweige an den Bahnenden
const TOUCH = -300;                // Aufsetzpunkt (z)
const SLOPE = 0.085;
const V_APP = 46;
const V_TAXI = 9.5;
// Anflug von Süden, Start nach Norden: Gerechnet wird mit Fahrtrichtung +z und am Ende gespiegelt
// (Welt-z = −z). Im Norden stehen die Berge – beim Steigflug ist man längst darüber.
const RANGE = 3200;                // weiter weg läuft nur die Uhr
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const WHITE = '#f2f3f1';
const ACC = '#e2572b';
const ACC2 = '#f3b13c';
const GLASSY = '#1b2530';
const GREY = '#c3c8cd';

/** Linienflugzeug (zweistrahlig, 26 m), Nase nach +z, Räder auf y = 0. @returns { body, gear } */
export function buildAirliner() {
  const s = makeSink();
  // Rumpf: [z, Radius, Mitte y]
  const K = [[13, 0.06, 2.42], [12.75, 0.36, 2.44], [12.3, 0.66, 2.5], [11.7, 0.95, 2.58], [11.2, 1.13, 2.65], [10.5, 1.32, 2.74], [9.6, 1.45, 2.81], [8.6, 1.5, 2.85],
    [-5, 1.5, 2.85], [-7, 1.36, 2.96], [-9, 1.04, 3.16], [-11, 0.62, 3.4], [-12.5, 0.28, 3.58], [-13, 0.08, 3.64]];
  const Z = [];
  const row = [];                 // Art der Reihe: 'w' Fensterspalte, 'c' Cockpit, '' sonst
  const at = (z, kind = '') => { Z.push(z); row.push(kind); };
  for (const [z] of K.slice(0, 4)) at(z);
  row[3] = 'c';
  at(11.2, 'c'); at(10.5); at(9.6); at(8.6);
  let z = 7.9;
  at(z);
  for (let k = 0; k < 15; k++) { row[row.length - 1] = 'w'; z -= 0.36; at(z); z -= 0.46; at(z); }
  for (const [kz] of K.slice(9)) at(kz);
  const cs = (zz) => {
    let k = 0;
    while (k < K.length - 2 && zz < K[k + 1][0]) k++;
    const t = clamp((K[k][0] - zz) / (K[k][0] - K[k + 1][0]), 0, 1);
    return [K[k][1] + (K[k + 1][1] - K[k][1]) * t, K[k][2] + (K[k + 1][2] - K[k][2]) * t];
  };
  const half = [0, 22, 40, 56, 66, 77, 86, 97, 104, 122, 144, 162, 180];
  const ang = [...half, ...half.slice(1, -1).reverse().map((a) => 360 - a)];
  const rings = Z.map((zz) => {
    const [r, cy] = cs(zz);
    return ang.map((a) => [Math.sin((a * Math.PI) / 180) * r, cy + Math.cos((a * Math.PI) / 180) * r, zz]);
  });
  loft(rings, (i, j) => {
    const a0 = j < half.length - 1 ? half[j] : 360 - (j + 1 < ang.length ? ang[j + 1] : 360);
    if (row[i] === 'w' && a0 === 66) return GLASSY;
    if (row[i] === 'c' && a0 >= 22 && a0 < 56) return GLASSY;
    if (a0 === 86) return ACC;
    if (a0 === 97) return ACC2;
    if (a0 >= 144) return GREY;
    return i > Z.length - 4 ? ACC : WHITE;
  }, s, s);
  // Flügel und Leitwerke: Schnitte [quer, hoch, Nase z, Tiefe]
  const wing = (list, col, sx) => {
    const R = list.map(([x, y, le, c, t = 0.12]) => airfoil(c, t, 0.02).map(([u, v]) => [x * sx, y + v, le - u]));
    loft(R, (i) => (typeof col === 'string' ? col : col[i]), s, s);
    cap(R[R.length - 1], typeof col === 'string' ? col : col[col.length - 1], s, [sx, 0.2, 0]);
  };
  for (const sx of [1, -1]) {
    wing([[0.6, 1.86, 3.5, 5], [4.2, 2.1, 1.7, 3.5], [11.6, 2.62, -2.5, 1.5], [12.1, 2.95, -2.9, 1.25, 0.1], [12.4, 4.1, -3.9, 0.7, 0.08]], [GREY, GREY, ACC, ACC], sx);
    wing([[0.3, 3.72, -9.6, 2.7, 0.1], [4.4, 4.1, -11.9, 1.15, 0.1]], GREY, sx);
    // Triebwerk
    const ex = 4.3 * sx;
    const shell = (r0, r1, l, zc, hex, open = true) => addGeo(s, new THREE.CylinderGeometry(r0, r1, l, 18, 1, open).rotateX(Math.PI / 2).translate(ex, 1.42, zc), hex);
    shell(0.84, 0.78, 0.35, 3.35, GREY);
    shell(0.78, 0.84, 1.4, 2.5, WHITE);
    shell(0.5, 0.78, 1.5, 1.05, WHITE);
    shell(0.24, 0.46, 0.9, 0.1, '#6d7278', false);
    addGeo(s, new THREE.CircleGeometry(0.8, 18).translate(ex, 1.42, 3.34), '#20242a');
    addGeo(s, new THREE.ConeGeometry(0.24, 0.5, 12).rotateX(Math.PI / 2).translate(ex, 1.42, 3.55), '#d8dadd');
    addGeo(s, new THREE.BoxGeometry(0.16, 0.7, 2.4).translate(ex, 2.05, 1.5), GREY);
  }
  const fin = [[4.0, -7.6, 4.8, 0.09], [5.2, -9.0, 3.8, 0.09], [8.0, -11.4, 1.9, 0.09]].map(([y, le, c, t]) => airfoil(c, t, 0).map(([u, v]) => [v, y, le - u]));
  loft(fin, (i) => (i ? ACC : ACC2), s, s);
  cap(fin[2], ACC, s, [0, 1, 0]);
  for (const sx of [1, -1]) addGeo(s, new THREE.CircleGeometry(0.62, 20).rotateY((sx * Math.PI) / 2).translate(sx * 0.2, 6.2, -11.2), WHITE);
  // Fahrwerk (im Flug eingefahren)
  const g = makeSink();
  const wheel = (x, zz, r) => addGeo(g, new THREE.CylinderGeometry(r, r, 0.26, 14).rotateZ(Math.PI / 2).translate(x, r, zz), '#17181b');
  rod(g, [0, 1.6, 10.1], [0, 0.4, 10.1], 0.08, 0.08, '#aeb4ba');
  for (const e of [-0.2, 0.2]) wheel(e, 10.1, 0.36);
  for (const sx of [1, -1]) {
    rod(g, [sx * 1.9, 1.9, -1], [sx * 1.9, 0.5, -1], 0.11, 0.11, '#aeb4ba');
    for (const e of [-0.24, 0.24]) wheel(sx * 1.9 + e, -1, 0.5);
  }
  return { body: sinkGeometry(s), gear: sinkGeometry(g) };
}

/** Weg nach der Landung: Bahn hinunter, abbiegen, Rollweg zurück, wieder auf die Bahn. */
function taxiPath() {
  const R = 13;
  const pts = [];
  const arc = (cx, cz, a0, a1) => { for (let k = 0; k <= 10; k++) { const a = a0 + ((a1 - a0) * k) / 10; pts.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]); } };
  const x0 = A.runwayX;
  pts.push([x0, 60]);
  for (let z = 80; z < END - R; z += 20) pts.push([x0, z]);
  arc(x0 + R, END - R, Math.PI, Math.PI / 2);
  arc(TX - R, END - R, Math.PI / 2, 0);
  for (let z = END - R - 20; z > -END + R; z -= 20) pts.push([TX, z]);
  arc(TX - R, -END + R, 0, -Math.PI / 2);
  arc(x0 + R, -END + R, -Math.PI / 2, -Math.PI);
  pts.push([x0, -END + R + 12]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, len: cum[cum.length - 1] };
}

export class AirTraffic {
  constructor({ scene, world, planes, carCtl, player, camera, dayNight, dots, ambience }) {
    Object.assign(this, { world, planes, carCtl, player, camera, dayNight });
    const G = buildAirliner();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.12 });
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.root.userData.outdoor = true;
    this.body = new THREE.Mesh(G.body, mat);
    this.gear = new THREE.Mesh(G.gear, mat);
    this.body.castShadow = true;
    this.root.add(this.body, this.gear);
    this.root.visible = false;
    scene.add(this.root);
    this.path = taxiPath();
    this.phase = 'wait';
    this.t = 40;               // Sekunden bis zum nächsten Anflug
    this.pos = new THREE.Vector3(A.runwayX, 400, -4000); // Bahn-Koordinaten (Fahrtrichtung +z)
    this.w = new THREE.Vector3();                         // Weltposition
    this.v = V_APP;
    this.h = 0;
    this.pitch = 0;
    this.s = 0;
    this.src = { x: 0, y: 0, z: 0, level: 0, kind: 'jet', r: 1500 };
    ambience.sources.push(this.src);
    dots.sources.push((d) => this.lights(d));
    // Rumpf als festes Hindernis (Spieler, Autos, andere Flugzeuge)
    this.col = { obb: true, cx: 0, cz: 0, ux: 0, uz: 1, hl: 12.5, hw: 1.7, minX: 0, maxX: 0, minZ: 0, maxZ: 0, minY: -50, maxY: -49, cam: false, camPush: false };
    world.addDynamic?.(this.col);
    this.trail = new SkyTrail(scene, dayNight);
  }

  /** Steht jemand auf der Piste (oder kurz davor)? */
  runwayBusy() {
    const on = (x, y, z) => Math.abs(x - A.runwayX) < A.runwayHalfW + 8 && Math.abs(z) < A.runwayHalfLen + 40 && y < GY + 60;
    const p = this.player.position;
    if (on(p.x, p.y, p.z)) return true;
    return this.planes.list.some((o) => !o.destroyed && on(o.pos.x, o.pos.y, o.pos.z));
  }

  /** Hindernis auf dem Rollweg voraus? */
  blocked() {
    const fx = Math.sin(this.h);
    const fz = Math.cos(this.h);
    const ahead = (x, y, wz) => {
      if (y > GY + 9) return false;
      const z = -wz;
      const lz = (x - this.pos.x) * fx + (z - this.pos.z) * fz;
      const lx = (x - this.pos.x) * fz - (z - this.pos.z) * fx;
      return lz > 0 && lz < 13 + 12 + this.v * 1.6 && Math.abs(lx) < 8;
    };
    const p = this.player.position;
    if (ahead(p.x, p.y, p.z)) return true;
    return this.planes.list.some((o) => ahead(o.pos.x, o.pos.y, o.pos.z));
  }

  update(dt) {
    const cam = this.camera.position;
    this.trail.update(dt, this.camera);
    const far = Math.hypot(cam.x - A.runwayX, cam.z) > RANGE;
    if (this.phase === 'wait') {
      this.src.level = 0;
      this.t -= dt;
      if (this.t > 0) return;
      if (far) { this.t = 20; return; }
      this.phase = 'approach';
      this.pos.set(A.runwayX, 0, -2300);
      this.v = V_APP;
      this.h = 0;
      this.spool = 0.55;
    } else if (far) { this.reset(30); return; }
    this[this.phase](dt);
    if (this.phase === 'wait') return;
    this.place(dt, cam);
  }

  reset(t) {
    this.phase = 'wait';
    this.t = t;
    this.root.visible = false;
    this.src.level = 0;
    this.col.minY = -50;
    this.col.maxY = -49;
  }

  approach(dt) {
    const p = this.pos;
    p.z += this.v * dt;
    const d = TOUCH - p.z;
    // flacher Endanflug, weiter draußen steiler (über die Hügel am Kartenrand)
    const out = Math.max(0, d - 380);
    p.y = GY + Math.max(0, d) * SLOPE + 1.2 * smooth(0, 120, d) + out * out * 0.00014;
    // Ausschweben: Nase etwas hoch
    this.pitch = 0.035 + 0.05 * (1 - smooth(20, 160, d)) - Math.min(0.12, out * 0.00014);
    if (d < 520 && d > 380 && this.runwayBusy()) { this.phase = 'around'; this.vy = -V_APP * SLOPE; return; }
    if (d <= 0) { this.phase = 'rollout'; p.y = GY; this.touched = 1; }
  }

  /** Durchstarten: Bahn ist belegt. */
  around(dt) {
    const p = this.pos;
    this.v = Math.min(60, this.v + 4 * dt);
    this.vy += clamp(9 - this.vy, -4 * dt, 4 * dt);
    p.z += this.v * dt;
    p.y = Math.max(GY + 12, p.y + this.vy * dt);
    this.pitch += (0.2 - this.pitch) * Math.min(1, dt);
    if (p.z > 2600) this.reset(45);
  }

  rollout(dt) {
    this.pitch += (0 - this.pitch) * Math.min(1, dt * 1.2);
    this.v = Math.max(13, this.v - 3 * dt);
    this.pos.z += this.v * dt;
    if (this.pos.z >= 60) { this.phase = 'taxi'; this.s = this.pos.z - 60; this.hold = 3; }
  }

  taxi(dt) {
    const P = this.path;
    const left = P.len - this.s;
    const straight = this.s < 330;
    let want = this.blocked() ? 0 : straight ? 13 : V_TAXI;
    // vor der Bahn anhalten, solange dort etwas los ist
    const gate = left - 74;
    if (gate > 0 && gate < 30 && this.runwayBusy()) want = Math.min(want, gate < 4 ? 0 : 3);
    if (left < 40) want = Math.min(want, 4 + left * 0.1);
    this.v += clamp(want - this.v, -4 * dt, 1.4 * dt);
    this.s += this.v * dt;
    if (this.s >= P.len) {
      this.phase = 'lineup';
      this.t = 3.5;
      this.s = P.len;
      this.v = 0;
    }
    const at = (s) => {
      s = clamp(s, 0, P.len);
      let i = 0;
      let j = P.cum.length - 1;
      while (j - i > 1) { const m = (i + j) >> 1; if (P.cum[m] <= s) i = m; else j = m; }
      const t = (s - P.cum[i]) / (P.cum[i + 1] - P.cum[i]);
      return [P.pts[i][0] + (P.pts[i + 1][0] - P.pts[i][0]) * t, P.pts[i][1] + (P.pts[i + 1][1] - P.pts[i][1]) * t];
    };
    // Hauptfahrwerk auf der Linie, Nase zeigt zum Punkt davor
    const [x, z] = at(this.s);
    const [ax, az] = at(Math.min(P.len, this.s + 9));
    if (Math.hypot(ax - x, az - z) > 1) {
      let d = Math.atan2(ax - x, az - z) - this.h;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.h += d * Math.min(1, dt * 1.6);
    } else this.h += Math.atan2(Math.sin(-this.h), Math.cos(-this.h)) * Math.min(1, dt * 1.6);
    this.pos.set(x, GY, z);
  }

  lineup(dt) {
    this.h += Math.atan2(Math.sin(-this.h), Math.cos(-this.h)) * Math.min(1, dt * 1.8);
    this.t -= dt;
    if (this.t <= 0) {
      if (this.runwayAhead()) { this.t = 2; return; }
      this.phase = 'takeoff';
      this.h = 0;
      this.vy = 0;
    }
  }

  runwayAhead() {
    const on = (x, y, z) => Math.abs(x - A.runwayX) < A.runwayHalfW + 4 && -z > this.pos.z + 8 && -z < A.runwayHalfLen + 40 && y < GY + 60;
    const p = this.player.position;
    return on(p.x, p.y, p.z) || this.planes.list.some((o) => !o.destroyed && on(o.pos.x, o.pos.y, o.pos.z));
  }

  takeoff(dt) {
    const p = this.pos;
    this.v = Math.min(68, this.v + (this.v < 50 ? 5 : 2.2) * dt);
    p.z += this.v * dt;
    if (this.v > 44) this.pitch += (0.2 - this.pitch) * Math.min(1, dt * 0.9);
    if (this.v > 48) {
      this.vy += clamp(11.5 - this.vy, 0, 4 * dt);
      p.y += this.vy * dt;
    }
    if (p.z > 2900) this.reset(80 + Math.random() * 90);
  }

  place(dt, cam) {
    const p = this.w.set(this.pos.x, this.pos.y, -this.pos.z);
    const wh = Math.PI - this.h;
    const d = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z);
    const air = p.y > GY + 14;
    this.root.visible = d < 2400;
    this.root.position.copy(p);
    this.root.rotation.set(-this.pitch, wh, 0);
    this.gear.visible = !air || this.phase === 'approach';
    this.body.castShadow = d < 160;
    const loud = this.phase === 'takeoff' || this.phase === 'around' ? 1 : this.phase === 'approach' ? 0.55 : this.phase === 'rollout' ? 0.75 : this.phase === 'lineup' ? 0.5 : 0.3;
    this.src.level += (loud - this.src.level) * Math.min(1, dt * 0.7);
    this.src.x = p.x; this.src.y = p.y; this.src.z = p.z;
    const c = this.col;
    const fx = Math.sin(wh);
    const fz = Math.cos(wh);
    c.cx = p.x; c.cz = p.z; c.ux = fx; c.uz = fz;
    const ex = Math.abs(fx) * c.hl + Math.abs(fz) * c.hw;
    const ez = Math.abs(fz) * c.hl + Math.abs(fx) * c.hw;
    c.minX = p.x - ex; c.maxX = p.x + ex; c.minZ = p.z - ez; c.maxZ = p.z + ez;
    c.minY = p.y; c.maxY = p.y + 4.4;
  }

  /** Positionslichter, Blitzer, Landescheinwerfer. */
  lights(d) {
    if (this.phase === 'wait' || !this.root.visible) { this.trail.lights(d); return; }
    const n = this.dayNight.night || 0;
    const t = this.dayNight.time || 0;
    const p = this.w;
    const fx = Math.sin(this.h);
    const fz = -Math.cos(this.h);
    const sp = Math.sin(this.pitch);
    const put = (lx, ly, lz, r, g, b, s) => d.add(p.x + lx * fz + lz * fx, p.y + ly + lz * sp, p.z - lx * fx + lz * fz, r, g, b, s);
    const k = 0.35 + n * 0.65;
    put(12.4, 4, -4, k, 0.05 * k, 0.04 * k, 1.8);
    put(-12.4, 4, -4, 0.05 * k, k, 0.25 * k, 1.8);
    const c = t % 1.3;
    if (c < 0.06 || (c > 0.16 && c < 0.22)) for (const s of [-1, 1]) put(s * 12.4, 4.1, -4.2, 1.6, 1.6, 1.7, 4.5);
    if (t % 1.1 < 0.14) put(0, 4.55, -1, 1.4, 0.08, 0.05, 3);
    if (this.phase !== 'taxi') { put(1.6, 1.9, 4, 1.2, 1.15, 1.0, 2 + n * 2.4); put(-1.6, 1.9, 4, 1.2, 1.15, 1.0, 2 + n * 2.4); }
    if (n > 0.05) put(0, 1.4, 10.2, 1.1 * n, 1.05 * n, 0.9 * n, 2.6);
    this.trail.lights(d);
  }
}

// ---------------------------------------------------------------- Kondensstreifen

/** Ferner Flieger mit Kondensstreifen am Himmel: ein schmales Band, das der Kamera folgt. */
export class SkyTrail {
  constructor(scene, dayNight) {
    this.dayNight = dayNight;
    this.t = 25;
    this.on = false;
    const N = 28;
    const pos = [];
    const idx = [];
    for (let i = 0; i <= N; i++) for (const s of [-1, 1]) pos.push(i / N, s, 0);
    for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uHead: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(1, 0, 0) }, uLen: { value: 1 }, uR: { value: 500 }, uCol: { value: new THREE.Color(1, 1, 1) }, uK: { value: 1 } },
      vertexShader: `uniform vec3 uHead, uDir; uniform float uLen, uR; varying float vT; varying float vS;
        void main() {
          vT = position.x; vS = position.y;
          vec3 p = uHead - uDir * (uLen * vT);
          vec3 side = normalize(cross(p, uDir));
          p += side * position.y * (0.0035 + 0.014 * vT);
          vec4 mv = viewMatrix * vec4(cameraPosition + normalize(p) * uR, 1.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform vec3 uCol; uniform float uK; varying float vT; varying float vS;
        void main() {
          float a = (1.0 - vS * vS) * smoothstep(0.0, 0.025, vT) * pow(1.0 - vT, 1.4) * uK;
          gl_FragColor = vec4(uCol, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.userData.outdoor = true;
    this.mesh.name = 'kondensstreifen';
    scene.add(this.mesh);
  }

  start() {
    this.on = true;
    this.p = 0;
    const a = Math.random() * Math.PI * 2;
    this.dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    // seitlich versetzt, damit er nicht genau über einem steht
    const off = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.8);
    this.base = new THREE.Vector3(this.dir.z * off, 0.62, -this.dir.x * off);
    this.mat.uniforms.uDir.value.copy(this.dir);
  }

  update(dt, camera) {
    if (!this.on) {
      this.t -= dt;
      this.mesh.visible = false;
      if (this.t <= 0) this.start();
      return;
    }
    this.p += dt / 95;
    if (this.p > 1.35) { this.on = false; this.t = 60 + Math.random() * 120; this.mesh.visible = false; return; }
    const U = this.mat.uniforms;
    const x = -3 + Math.min(this.p, 1.3) * 6;
    U.uHead.value.copy(this.base).addScaledVector(this.dir, x);
    U.uLen.value = Math.min(2.6, 0.1 + this.p * 4);
    U.uR.value = Math.min(camera.far * 0.8, 1400);
    const day = 1 - (this.dayNight.night || 0);
    U.uK.value = 0.62 * (0.1 + 0.9 * day) * Math.min(1, this.p * 12) * (1 - smooth(1.05, 1.3, this.p));
    const h = this.dayNight.hour;
    const low = Math.max(1 - Math.abs(h - 6.6) / 1.3, 1 - Math.abs(h - 19.4) / 1.5, 0); // Morgen- und Abendrot
    U.uCol.value.setRGB(1.15, 1.15 - low * 0.35, 1.18 - low * 0.62);
    this.mesh.visible = U.uK.value > 0.01;
    this.cam = camera.position;
  }

  /** Der Flieger selbst: ein blinkender Punkt an der Spitze. */
  lights(d) {
    if (!this.on || !this.cam || this.p > 1.05) return;
    const U = this.mat.uniforms;
    const n = this.dayNight.night || 0;
    _h.copy(U.uHead.value).normalize().multiplyScalar(U.uR.value * 0.98).add(this.cam);
    const s = U.uR.value * 0.006;
    d.add(_h.x, _h.y, _h.z, 0.8, 0.8, 0.82, s);
    if (n > 0.1 && (this.dayNight.time || 0) % 1.2 < 0.1) d.add(_h.x, _h.y, _h.z, 1.5, 0.3, 0.2, s * 2.2);
  }
}

const _h = new THREE.Vector3();
