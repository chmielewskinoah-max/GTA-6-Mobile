import * as THREE from 'three';

// Werkstätten mit Rolltor (Stadt, Flugplatz, Tankstelle).
// Langsam mit dem Auto aufs Tor zufahren: das Tor rollt hoch, das Auto fährt von selbst hinein
// und hält auf der Hebebühne, das Tor schließt sich. Dann öffnet sich das Werkstatt-Menü
// (tuningui.js: Reparatur, Upgrades, Verkauf). „Rausfahren“: Tor auf, das Auto setzt rückwärts
// hinaus und schwenkt auf die Straße, das Tor geht wieder zu.
// Die Bauten liefern world.bays: { door: {x, z, y, nx, nz, w, h}, stop: {x, z}, room: {...}, col }.

const DOOR_TIME = 1.6;      // s zum Öffnen / Schließen
const TRIGGER_DIST = 14;    // so weit vor dem Tor reagiert es (m)
const TRIGGER_SPEED = 9;    // nur langsamer als das (m/s, ≈ 49 km/h auf dem Tacho)
const CRUISE_IN = 4.2;      // Tempo beim Hineinfahren (m/s)
const CRUISE_OUT = 3.3;     // Tempo beim Rausfahren (rückwärts)
const DECEL = 3.2;          // sanftes Abbremsen
const ARC_R = 5;            // Radius beim Rausschwenken
const RIBS_PER_M = 5.5;     // Lamellen des Tors je Meter
const ORBIT = { dist: 6.6, min: 3, max: 8.5, pitch: 0.3 };

const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _t = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Lamellen-Textur (eine Lamelle, wiederholt). */
function shutterTexture() {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, '#7b8289');
  gr.addColorStop(0.1, '#d2d6da');
  gr.addColorStop(0.5, '#bfc4c9');
  gr.addColorStop(0.82, '#a3a9af');
  gr.addColorStop(0.92, '#5c6268');
  gr.addColorStop(1, '#6f757b');
  g.fillStyle = gr;
  g.fillRect(0, 0, 16, 64);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Workshops {
  constructor({ scene, camera, world, traffic, carCtl, controls, survival, garage, tpCam, dayNight }) {
    this.dayNight = dayNight;
    this.scene = scene;
    this.camera = camera;
    this.world = world;
    this.traffic = traffic;
    this.carCtl = carCtl;
    this.controls = controls;
    this.survival = survival;
    this.garage = garage;
    this.tpCam = tpCam;
    this.state = null;     // null | 'enter' | 'inside' | 'exit'
    this.bay = null;
    this.car = null;
    this.path = null;
    this.onArrive = null;  // (bay, car) – Menü öffnen
    this.onLeave = null;   // () – nach dem Rausfahren
    this.viewShift = 0;    // Bildverschiebung (Anteil der Breite), solange das Menü rechts offen ist
    this.cam = { mode: null, t: 0, T: 1, from: new THREE.Vector3(), fromQ: new THREE.Quaternion(), via: null, shift0: 0 };
    this.orbit = { yaw: 0, pitch: ORBIT.pitch, dist: ORBIT.dist };
    this.handoff = null;

    const tex = shutterTexture();
    const railMat = new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.5, metalness: 0.6 });
    this.bays = (world.bays || []).map((b) => this.makeDoor(b, tex, railMat));
    // Tippen während der Ein-/Ausfahrt: schneller
    document.getElementById('touch-layer')?.addEventListener('pointerdown', () => {
      if (this.state === 'enter' || this.state === 'exit') this.fast = true;
    });
  }

  // ---------- Tor ----------

  makeDoor(b, tex, railMat) {
    const d = b.door;
    const map = tex.clone();
    map.repeat.set(1, d.h * RIBS_PER_M);
    map.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.35 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(d.w, d.h, 0.06).translate(0, -d.h / 2, 0), mat);
    const yaw = Math.atan2(d.nx, d.nz);
    mesh.position.set(d.x, d.y + d.h, d.z);
    mesh.rotation.y = yaw;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // Abschlussleiste unten (fährt mit der Unterkante hoch)
    const rail = new THREE.Mesh(new THREE.BoxGeometry(d.w + 0.02, 0.09, 0.1).translate(0, 0.045, 0), railMat);
    rail.position.set(d.x, d.y, d.z);
    rail.rotation.y = yaw;
    rail.castShadow = true;
    this.scene.add(mesh, rail);
    const n = Math.hypot(d.nx, d.nz) || 1;
    return {
      ...b,
      nx: d.nx / n, nz: d.nz / n,
      hin: Math.atan2(-d.nx, -d.nz), // Blickrichtung beim Hineinfahren
      mesh, rail, map, ribs: d.h * RIBS_PER_M,
      open: 0, k: 0, target: 0, solid: true, lock: false,
      colSave: b.col ? { minY: b.col.minY, maxY: b.col.maxY, cam: b.col.cam, solid: b.col.solid } : null,
    };
  }

  /** Lage relativ zum Tor: a = Abstand vor dem Tor (draußen +), l = seitlich. */
  rel(b, x, z) {
    const dx = x - b.door.x;
    const dz = z - b.door.z;
    return { a: dx * b.nx + dz * b.nz, l: dx * -b.nz + dz * b.nx };
  }

  /** Liegt der Punkt in der Halle? */
  inRoom(b, x, z, m = 0) {
    const R = b.room;
    const dx = x - R.cx;
    const dz = z - R.cz;
    return Math.abs(dx * R.ux + dz * R.uz) < R.hl + m && Math.abs(-dx * R.uz + dz * R.ux) < R.hw + m;
  }

  animateDoor(b, dt) {
    const dir = b.target > b.open ? 1 : b.target < b.open ? -1 : 0;
    if (dir) b.open = THREE.MathUtils.clamp(b.open + (dir * dt) / DOOR_TIME, 0, 1);
    const k = smooth(b.open);
    if (k !== b.k) {
      b.k = k;
      const rest = Math.max(0.02, 1 - k);
      b.mesh.scale.y = rest;
      b.map.repeat.y = b.ribs * rest;
      b.rail.position.y = b.door.y + b.door.h * k;
      b.mesh.visible = k < 0.995;
    }
    // Kollision nur, solange das Tor (fast) zu ist
    const solid = k < 0.82;
    if (solid !== b.solid && b.col) {
      b.solid = solid;
      const c = b.col;
      if (solid) Object.assign(c, b.colSave);
      else Object.assign(c, { minY: -1e6, maxY: -1e6 + 1, cam: false, solid: false });
    }
  }

  // ---------- pro Bild (nach carCtl.update) ----------

  update(dt) {
    const C = this.carCtl;
    // unterbrochen (Tod, Spiel geladen, Auto weg): Werkstatt-Modus beenden
    if (this.state && (C.state !== 'drive' || C.car !== this.car || this.survival.dead)) this.abort();
    if (!this.state) {
      const car = C.driving && !C.auto ? C.car : null;
      const pp = C.state === 'foot' ? C.player.position : null;
      for (const b of this.bays) {
        let want = 0;
        if (car) {
          const { a, l } = this.rel(b, car.x, car.z);
          const zone = a > 0.3 && a < TRIGGER_DIST && Math.abs(l) < b.door.w / 2 + 4 && Math.abs((car.y || 0) - b.door.y) < 2.5;
          if (!zone) b.lock = b.warned = false;
          else if (!b.lock && !(car.dmg && car.dmg.dead) && !this.survival.dead) {
            const facing = Math.cos(car.heading - b.hin) > 0.5;
            if (facing && !car.air && car.speed > -0.5) {
              if (Math.abs(car.speed) < TRIGGER_SPEED) this.begin(b, car);
              else if (!b.warned && a < 11) {
                b.warned = true;
                this.survival.flash?.('Werkstatt: langsamer ranfahren', 1.8);
              }
            }
          }
        } else if (pp) {
          // zu Fuß in der Halle (z. B. nach einem Verkauf): Tor auf, bis man draußen ist
          const { a, l } = this.rel(b, pp.x, pp.z);
          if (Math.abs(pp.y - b.door.y) < 3 && (this.inRoom(b, pp.x, pp.z, 0.3) || (a > -0.5 && a < 2.5 && Math.abs(l) < b.door.w / 2 + 0.5))) want = 1;
        }
        if (b !== this.bay) b.target = want;
      }
    }
    for (const b of this.bays) this.animateDoor(b, dt);
    // Hallenlicht, solange die Kamera in der Halle ist
    if (this.dayNight) {
      const want = this.cam.mode === 'orbit' ? 1 : 0;
      const D = this.dayNight;
      D.studio = (D.studio || 0) + (want - (D.studio || 0)) * Math.min(1, dt * 2.2);
      if (D.studio < 0.002 && !want) D.studio = 0;
    }
    if (this.state && this.path?.done) this.pathDone();
  }

  // ---------- Einfahren ----------

  begin(b, car) {
    this.state = 'enter';
    this.bay = b;
    this.car = car;
    this.fast = false;
    b.target = 1;
    this.path = this.enterPath(b, car);
    this.v = Math.max(0, car.speed);
    this.s = 0;
    this.carCtl.auto = (dt) => this.drive(dt);
    this.controls.reset?.();
    this.controls.setLookAll?.(true);
    document.body.classList.add('in-shop', 'shop-anim');
    // Kamera: von hinter dem Auto zu einer festen Einstellung vor dem Tor
    const side = this.rel(b, car.x, car.z).l > 0.5 ? -1 : 1;
    this.shotSide = side;
    this.camTo('shot', 1.1);
  }

  /** Weg vom Auto bis vor das Tor (Bogen) und geradeaus bis zum Halteplatz. */
  enterPath(b, car) {
    const t = this.traffic.types[car.type];
    const L2 = t.length / 2;
    const pd = { x: b.door.x + b.nx * (L2 + 0.6), z: b.door.z + b.nz * (L2 + 0.6) };
    const p0 = { x: car.x, z: car.z };
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    const dist = Math.hypot(pd.x - p0.x, pd.z - p0.z);
    const k = Math.max(0.4, dist * 0.42);
    const c1 = { x: p0.x + fx * k, z: p0.z + fz * k };
    const c2 = { x: pd.x + b.nx * k, z: pd.z + b.nz * k };
    const pts = [];
    const N = Math.max(8, Math.ceil(dist / 0.25));
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const a = (1 - u) ** 3;
      const bb = 3 * (1 - u) ** 2 * u;
      const c = 3 * (1 - u) * u * u;
      const d = u ** 3;
      pts.push({ x: a * p0.x + bb * c1.x + c * c2.x + d * pd.x, z: a * p0.z + bb * c1.z + c * c2.z + d * pd.z });
    }
    const gate = this.pathLen(pts);
    const sx = b.stop.x;
    const sz = b.stop.z;
    const m = Math.ceil(Math.hypot(sx - pd.x, sz - pd.z) / 0.25);
    for (let i = 1; i <= m; i++) pts.push({ x: pd.x + ((sx - pd.x) * i) / m, z: pd.z + ((sz - pd.z) * i) / m });
    const P = this.buildPath(pts, 1, car.heading);
    P.cruise = CRUISE_IN;
    P.gate = gate; // bis hierhin nur, wenn das Tor offen ist
    return P;
  }

  pathLen(pts) {
    let s = 0;
    for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    return s;
  }

  /** Punkte → Weg mit Länge, Richtung je Punkt (dir −1: rückwärts, die Nase zeigt entgegen). */
  buildPath(pts, dir, h0) {
    const s = [0];
    const seg = [];
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].x - pts[i - 1].x;
      const dz = pts[i].z - pts[i - 1].z;
      s.push(s[i - 1] + Math.hypot(dx, dz));
      seg.push(Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dir * dx, dir * dz) : null);
    }
    // Richtung je Punkt: Mittel der angrenzenden Abschnitte (Lücken füllen)
    for (let i = 0; i < seg.length; i++) if (seg[i] === null) seg[i] = i ? seg[i - 1] : h0;
    const h = pts.map((_, i) => {
      if (i === 0) return h0 ?? seg[0];
      if (i === pts.length - 1) return seg[seg.length - 1];
      return seg[i - 1] + wrap(seg[i] - seg[i - 1]) / 2;
    });
    return { pts, s, h, len: s[s.length - 1], dir, done: false, i: 0 };
  }

  /** Lage auf dem Weg bei Strecke s. */
  poseAt(P, s, out) {
    let i = Math.min(P.i, P.pts.length - 2);
    while (i > 0 && P.s[i] > s) i--;
    while (i < P.pts.length - 2 && P.s[i + 1] < s) i++;
    P.i = i;
    const a = P.pts[i];
    const b = P.pts[i + 1] || a;
    const L = P.s[i + 1] - P.s[i] || 1;
    const u = THREE.MathUtils.clamp((s - P.s[i]) / L, 0, 1);
    out.x = a.x + (b.x - a.x) * u;
    out.z = a.z + (b.z - a.z) * u;
    out.h = P.h[i] + wrap(P.h[i + 1] - P.h[i]) * u;
    out.curv = wrap(P.h[i + 1] - P.h[i]) / L;
    return out;
  }

  /** Fährt das Auto auf dem Weg (statt der Fahrphysik, aufgerufen von driving.js). */
  drive(dt) {
    const c = this.car;
    const P = this.path;
    if (!P || P.done) {
      c.speed = 0;
      c.autoGas = 0;
      c.autoBrake = true;
      return;
    }
    const b = this.bay;
    const t = this.traffic.types[c.type];
    const f = this.fast ? 3 : 1;
    const remain = P.len - this.s;
    let vt = Math.min(P.cruise * f, Math.sqrt(2 * DECEL * f * Math.max(0, remain)) + 0.05);
    if (P.gate !== undefined && b.k < 0.92) vt = Math.min(vt, Math.sqrt(2 * DECEL * Math.max(0, P.gate - this.s)));
    if (P.waitDoor && b.k < 0.9) vt = 0;
    const dv = vt - this.v;
    this.v = Math.max(0, this.v + THREE.MathUtils.clamp(dv, -8 * f * dt, 2.6 * f * dt));
    this.s = Math.min(P.len, this.s + this.v * dt);
    const p = this.poseAt(P, this.s, this._pose || (this._pose = {}));
    const h0 = c.heading;
    c.x = p.x;
    c.z = p.z;
    c.heading = p.h;
    c.speed = this.v * P.dir;
    c.slip = 0;
    c.drift = 0;
    c.yawRate = dt > 0 ? wrap(p.h - h0) / dt : 0;
    const steer = THREE.MathUtils.clamp(Math.atan(t.base * p.curv), -t.handling.maxSteer, t.handling.maxSteer);
    c.steer = (c.steer || 0) + (steer - (c.steer || 0)) * Math.min(1, dt * 8);
    c.spin += (c.speed * dt) / t.wheelR;
    this.traffic.vertical(c, dt);
    c.air = false;
    c.autoGas = dv > 0.05 && this.v > 0.1 ? 0.3 : 0;
    c.autoBrake = dv < -0.1 && this.v > 0.2;
    if (remain < 0.01 && this.v < 0.06) {
      P.done = true;
      c.speed = 0;
      this.v = 0;
    }
  }

  pathDone() {
    const P = this.path;
    this.path = null;
    if (this.state === 'enter') {
      this.state = 'inside';
      document.body.classList.remove('shop-anim');
      // Kamera durchs Tor in die Halle, dann Tor zu und Menü auf
      const c = this.car;
      this.orbit.yaw = c.heading + Math.PI + 0.7;
      this.orbit.pitch = ORBIT.pitch;
      this.orbit.dist = ORBIT.dist;
      this.camTo('orbit', 1.4, true);
      this.closeT = 1.1;
      this.onArrive?.(this.bay, c);
    } else if (this.state === 'exit' && P) {
      this.finish();
    }
  }

  // ---------- Rausfahren ----------

  /** Aus dem Menü: Tor auf, rückwärts hinaus. */
  leave() {
    if (this.state !== 'inside') return;
    const b = this.bay;
    const c = this.car;
    this.state = 'exit';
    this.fast = false;
    b.target = 1;
    this.closeT = 0;
    this.path = this.exitPath(b, c);
    this.v = 0;
    this.s = 0;
    document.body.classList.add('shop-anim');
    this.setShift(0);
    this.camTo('shot', 1.5, true);
  }

  exitPath(b, c) {
    const t = this.traffic.types[c.type];
    const L2 = t.length / 2;
    const e1 = { x: b.door.x + b.nx * (L2 + 1.2), z: b.door.z + b.nz * (L2 + 1.2) };
    const pts = [];
    const m = Math.ceil(Math.hypot(e1.x - c.x, e1.z - c.z) / 0.25);
    for (let i = 0; i <= m; i++) pts.push({ x: c.x + ((e1.x - c.x) * i) / m, z: c.z + ((e1.z - c.z) * i) / m });
    // Bogen: das Heck schwenkt zu einer Seite, am Ende steht das Auto quer vor dem Tor
    let arc = null;
    for (const sg of [this.shotSide || 1, -(this.shotSide || 1)]) {
      const sx = -b.nz * sg;
      const sz = b.nx * sg;
      const ex = e1.x + (b.nx + sx) * ARC_R;
      const ez = e1.z + (b.nz + sz) * ARC_R;
      const he = Math.atan2(-sx, -sz);
      const ok = !this.garage?.fits || this.garage.fits(c.type, ex, ez, he, { ignore: c });
      if (ok) { arc = { sx, sz }; break; }
    }
    if (arc) {
      const cx = e1.x + arc.sx * ARC_R;
      const cz = e1.z + arc.sz * ARC_R;
      const n = 24;
      for (let i = 1; i <= n; i++) {
        const phi = (i / n) * (Math.PI / 2);
        pts.push({
          x: cx - arc.sx * ARC_R * Math.cos(phi) + b.nx * ARC_R * Math.sin(phi),
          z: cz - arc.sz * ARC_R * Math.cos(phi) + b.nz * ARC_R * Math.sin(phi),
        });
      }
    } else {
      for (let i = 1; i <= 12; i++) pts.push({ x: e1.x + b.nx * 0.3 * i, z: e1.z + b.nz * 0.3 * i });
    }
    const P = this.buildPath(pts, -1, c.heading);
    P.cruise = CRUISE_OUT;
    P.waitDoor = true;
    return P;
  }

  finish() {
    const b = this.bay;
    const c = this.car;
    b.target = 0;
    b.lock = true;
    this.state = null;
    this.bay = null;
    this.carCtl.auto = null;
    c.autoGas = 0;
    c.autoBrake = false;
    c.speed = 0;
    this.controls.setLookAll?.(false);
    this.controls.reset?.();
    document.body.classList.remove('in-shop', 'shop-anim');
    this.setShift(0);
    this.applyShift(0);
    this.carCtl.refreshTune?.();
    // Kamera: hinter das Auto, weich von der festen Einstellung überblenden
    this.tpCam.yaw = c.heading + Math.PI;
    this.tpCam.pitch = 0.26;
    this.handoff = { t: 0, T: 0.9, from: this.camera.position.clone(), fromQ: this.camera.quaternion.clone() };
    this.cam.mode = null;
    this.onLeave?.();
  }

  /** Geklautes Auto verkauft: man steigt in der Halle aus, die Kamera geht zurück zur Figur. */
  endForSale() {
    if (!this.state) return;
    const c = this.car;
    this.state = null;
    this.bay = null;
    this.path = null;
    this.carCtl.auto = null;
    c.speed = 0;
    c.autoGas = 0;
    c.autoBrake = false;
    this.controls.setLookAll?.(false);
    this.controls.reset?.();
    document.body.classList.remove('in-shop', 'shop-anim');
    this.setShift(0);
    this.applyShift(0);
    this.tpCam.yaw = c.heading + Math.PI * 0.6;
    this.tpCam.pitch = 0.3;
    this.handoff = { t: 0, T: 1.1, from: this.camera.position.clone(), fromQ: this.camera.quaternion.clone() };
    this.cam.mode = null;
  }

  /** Spiel neu gestartet / gestorben o. Ä.: Werkstatt-Modus sofort beenden. */
  abort() {
    if (!this.state) return;
    const b = this.bay;
    if (b) { b.target = 0; b.lock = true; }
    this.state = null;
    this.bay = null;
    this.path = null;
    this.carCtl.auto = null;
    this.controls.setLookAll?.(false);
    document.body.classList.remove('in-shop', 'shop-anim');
    this.setShift(0);
    this.applyShift(0);
    this.cam.mode = null;
    this.onLeave?.();
  }

  // ---------- Kamera ----------

  get camActive() {
    return !!this.cam.mode;
  }

  /** Neue Einstellung, weich vom aktuellen Bild aus (via: durch das Tor). */
  camTo(mode, T, via = false) {
    const C = this.cam;
    C.from.copy(this.camera.position);
    C.fromQ.copy(this.camera.quaternion);
    C.mode = mode;
    C.t = 0;
    C.T = T;
    C.via = via;
  }

  /** Feste Einstellung draußen vor dem Tor (schräg, etwas erhöht). */
  shotPose(pos, target) {
    const b = this.bay;
    const d = b.door;
    const side = this.shotSide || 1;
    const sx = -b.nz * side;
    const sz = b.nx * side;
    _v.set(d.x + b.nx * 2, d.y + 2.4, d.z + b.nz * 2);
    _v2.set(b.nx * 9.5 + sx * 5.2, 1.2, b.nz * 9.5 + sz * 5.2);
    const len = _v2.length();
    _v2.divideScalar(len);
    const hit = this.world.raycast ? this.world.raycast(_v, _v2, len) : null;
    const dist = hit !== null && hit !== undefined ? Math.max(2, hit - 0.4) : len;
    pos.copy(_v).addScaledVector(_v2, dist);
    const c = this.car;
    target.set(c.x * 0.7 + d.x * 0.3, (c.y || d.y) + 0.9, c.z * 0.7 + d.z * 0.3);
  }

  /** Kreisende Kamera in der Halle (durch die Wände begrenzt). */
  orbitPose(pos, target) {
    const c = this.car;
    const R = this.bay.room;
    const o = this.orbit;
    target.set(c.x, (c.y || 0) + 0.7, c.z);
    const cp = Math.cos(o.pitch);
    _v2.set(Math.sin(o.yaw) * cp, Math.sin(o.pitch), Math.cos(o.yaw) * cp);
    // Abstand bis zur Hallenwand / Decke
    let maxD = o.dist;
    const lx = (target.x - R.cx) * R.ux + (target.z - R.cz) * R.uz;
    const lz = -(target.x - R.cx) * R.uz + (target.z - R.cz) * R.ux;
    const dx = _v2.x * R.ux + _v2.z * R.uz;
    const dz = -_v2.x * R.uz + _v2.z * R.ux;
    if (Math.abs(dx) > 1e-4) maxD = Math.min(maxD, ((dx > 0 ? R.hl : -R.hl) - lx) / dx);
    if (Math.abs(dz) > 1e-4) maxD = Math.min(maxD, ((dz > 0 ? R.hw : -R.hw) - lz) / dz);
    if (_v2.y > 1e-4) maxD = Math.min(maxD, (R.y1 - target.y) / _v2.y);
    pos.copy(target).addScaledVector(_v2, Math.max(1.2, maxD));
  }

  /** Kamera im Werkstatt-Modus (statt der normalen Verfolgerkamera). */
  updateCamera(dt, input) {
    const C = this.cam;
    if (this.state === 'inside' && input) {
      // Wischen: um das Auto herum; zwei Finger / Mausrad: Abstand
      const o = this.orbit;
      o.yaw -= input.lookX * 1.0;
      o.pitch = THREE.MathUtils.clamp(o.pitch + input.lookY * 0.8, 0.02, 0.95);
      if (input.zoom && input.zoom !== 1) o.dist = THREE.MathUtils.clamp(o.dist / input.zoom, ORBIT.min, ORBIT.max);
      if (this.focus) {
        // Vorgabe beim Wechsel der Kategorie (z. B. Felgen: von der Seite) – weich anfahren
        const F = this.focus;
        const k = 1 - Math.exp(-dt * 3);
        o.yaw += wrap(F.yaw - o.yaw) * k;
        o.pitch += (F.pitch - o.pitch) * k;
        o.dist += (F.dist - o.dist) * k;
        F.t -= dt;
        if (F.t <= 0 || input.lookX || input.lookY) this.focus = null;
      }
      if (this.closeT > 0) {
        this.closeT -= dt;
        if (this.closeT <= 0) this.bay.target = 0;
      }
    }
    C.t += dt * (this.fast ? 2 : 1);
    const pos = _v.set(0, 0, 0);
    const target = _t;
    if (C.mode === 'orbit') this.orbitPose(pos, target);
    else this.shotPose(pos, target);
    _m.lookAt(pos, target, UP);
    _q.setFromRotationMatrix(_m);
    const e = smooth(Math.min(1, C.t / C.T));
    if (e >= 1) {
      this.camera.position.copy(pos);
      this.camera.quaternion.copy(_q);
    } else if (C.via) {
      // quer durchs Tor: Zwischenpunkt mittig in der Toröffnung
      const d = this.bay.door;
      const vx = d.x + this.bay.nx * 0.2;
      const vy = d.y + Math.min(d.h - 0.6, 2.4);
      const vz = d.z + this.bay.nz * 0.2;
      const u = e;
      const a = (1 - u) * (1 - u);
      const b2 = 2 * (1 - u) * u;
      const c2 = u * u;
      this.camera.position.set(a * C.from.x + b2 * vx + c2 * pos.x, a * C.from.y + b2 * vy + c2 * pos.y, a * C.from.z + b2 * vz + c2 * pos.z);
      this.camera.quaternion.slerpQuaternions(C.fromQ, _q, e);
    } else {
      this.camera.position.lerpVectors(C.from, pos, e);
      this.camera.quaternion.slerpQuaternions(C.fromQ, _q, e);
    }
    // Menü rechts: Bild nach links schieben (Auto mittig im freien Bereich)
    this.applyShift(C.mode === 'orbit' ? this.viewShift * e : 0);
  }

  /** Nach der normalen Kamera: weiche Übergabe zurück an die Verfolgerkamera. */
  postCamera(dt) {
    const H = this.handoff;
    if (!H) return;
    H.t += dt;
    const e = smooth(Math.min(1, H.t / H.T));
    _v.copy(this.camera.position);
    _q.copy(this.camera.quaternion);
    this.camera.position.lerpVectors(H.from, _v, e);
    this.camera.quaternion.slerpQuaternions(H.fromQ, _q, e);
    if (e >= 1) this.handoff = null;
  }

  /** Kategorie gewählt: Kamera auf die passende Ansicht (relativ zum Auto). */
  look(view) {
    if (this.state !== 'inside' || !this.car) return;
    const h = this.car.heading;
    const V = {
      rear: { yaw: h + Math.PI + 0.55, pitch: 0.3, dist: 6.4 },
      front: { yaw: h + 0.65, pitch: 0.26, dist: 6.2 },
      side: { yaw: h + Math.PI / 2 + 0.15, pitch: 0.14, dist: 5.6 },
      low: { yaw: h + 0.8, pitch: 0.07, dist: 6 },
      top: { yaw: h + Math.PI + 0.9, pitch: 0.6, dist: 6.6 },
    }[view];
    if (V) this.focus = { ...V, t: 1.6 };
  }

  setShift(f) {
    this.viewShift = f;
  }

  applyShift(f) {
    const cam = this.camera;
    if (Math.abs(f) < 1e-3) {
      if (cam.view && cam.view.enabled) {
        cam.clearViewOffset();
      }
      return;
    }
    const h = 1000;
    const w = h * cam.aspect;
    cam.setViewOffset(w, h, w * f, 0, w, h);
  }
}
