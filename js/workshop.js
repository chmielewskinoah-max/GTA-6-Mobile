import * as THREE from 'three';
import { gateTexture } from './shopfronts.js';

// Werkstätten mit Rolltor (Stadt, Flugplatz, Tankstelle).
// Langsam mit dem Auto aufs Tor zufahren: die Kamera wechselt nach draußen, das Tor rollt hoch, das Auto
// fährt von selbst hinein, das Tor geht zu, das Bild wird kurz schwarz – und man steht in der Halle
// (halls.js: großer eigener Raum, Mechaniker, Hebebühne). Er begrüßt einen, dann öffnet sich das Menü
// (tuningui.js: Reparatur, Upgrades, Verkauf). „Rausfahren“: schwarz, Kamera draußen, Tor auf, das Auto
// fährt vorwärts hinaus und biegt ab; wer will, übernimmt noch im Rollen.
// Die Bauten liefern world.bays: { door: {x, z, y, nx, nz, w, h}, stop: {x, z}, room: {...}, col }.

const DOOR_TIME = 1.6;      // s zum Öffnen / Schließen
const TRIGGER_DIST = 14;    // so weit vor dem Tor reagiert es (m)
const TRIGGER_SPEED = 9;    // nur langsamer als das (m/s, ≈ 49 km/h auf dem Tacho)
const CRUISE_IN = 4.2;      // Tempo beim Hineinfahren (m/s)
const CRUISE_OUT = 4.6;     // Tempo beim Rausfahren (vorwärts)
const DECEL = 3.2;          // sanftes Abbremsen
const GAP_WAIT = 5;         // so lange wartet das Auto am Tor höchstens auf eine Lücke im Verkehr (s)
const APPROACH = 90;        // ab hier (m) wird die Halle im Hintergrund aufgebaut
// Abbiegen beim Rausfahren: Radius und Abstand der Fahrspur vom Tor (m)
const TURN = { city: { r: 4.7, a: 6.9 }, airfield: { r: 6, a: 9.4 }, gas: { r: 5.6, a: 8.6 } };
const ORBIT = { dist: 6.6, min: 0.9, max: 8.5, pitch: 0.24 }; // min: Abstand zum Auto

const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _t = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Workshops {
  constructor({ scene, camera, world, traffic, carCtl, controls, survival, garage, tpCam, halls, fader }) {
    this.halls = halls;
    this.fader = fader;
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
    this.onSound = null;   // (name) – Rolltor: 'gateUp' | 'gateDown'
    this.viewShift = 0;    // Bildverschiebung (Anteil der Breite), solange das Menü rechts offen ist
    this.cam = { mode: null, t: 0, T: 1, from: new THREE.Vector3(), fromQ: new THREE.Quaternion() };
    this.orbit = { yaw: 0, pitch: ORBIT.pitch, dist: ORBIT.dist };
    this.handoff = null;

    const railMat = new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.5, metalness: 0.6 });
    this.bays = (world.bays || []).map((b) => this.makeDoor(b, railMat));
    // Tippen während der Ein-/Ausfahrt: schneller
    document.getElementById('touch-layer')?.addEventListener('pointerdown', () => {
      if (this.state === 'enter' || this.state === 'exit') this.fast = true;
      else if (this.state === 'inside') {
        if (this.working) this.halls.skip();
        else if (this.menuT > 0) this.menuT = 0.01; // gleich zum Menü
      }
    });
  }

  // ---------- Tor ----------

  makeDoor(b, railMat) {
    const d = b.door;
    const map = gateTexture(b.id, d.w, d.h); // eigenes Bild je Werkstatt (shopfronts.js)
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0.15, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.2 }); // (etwas Eigenlicht: die Tore liegen im Schatten)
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
      mesh, rail, map,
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
    if (dir && dir !== b.dir && b === this.bay) this.onSound?.(dir > 0 ? 'gateUp' : 'gateDown');
    b.dir = dir;
    if (dir) b.open = THREE.MathUtils.clamp(b.open + (dir * dt) / DOOR_TIME, 0, 1);
    const k = smooth(b.open);
    if (k !== b.k) {
      b.k = k;
      const rest = Math.max(0.02, 1 - k);
      b.mesh.scale.y = rest;
      b.map.repeat.y = rest; // unterer Teil des Bildes: das Tor läuft als Ganzes nach oben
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
    if (this.state && !this.sale && (C.state !== 'drive' || C.car !== this.car || this.survival.dead)) this.abort();
    if (!this.state) {
      const car = C.driving && !C.auto ? C.car : null;
      const pp = C.state === 'foot' ? C.player.position : null;
      this.buildT = (this.buildT || 0) - 1;
      for (const b of this.bays) {
        let want = 0;
        if (car) {
          // in der Nähe: Halle Stück für Stück vorbereiten (alle paar Bilder ein Schritt)
          if (this.buildT <= 0 && Math.abs(car.x - b.door.x) + Math.abs(car.z - b.door.z) < APPROACH) { this.halls.approach(b); this.buildT = 5; }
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
    if (this.state === 'enter') {
      this.shutBehind(dt);
      if ((this.buildT = (this.buildT || 0) - 1) <= 0) { this.halls.approach(this.bay); this.buildT = 5; } // Rest der Halle während der Einfahrt
    }
    if (this.state === 'inside') this.stay(dt);
    if (this.state === 'exit') this.gap(dt);
    if (this.state && this.path?.done) this.pathDone();
  }

  // ---------- Einfahren ----------

  begin(b, car) {
    this.state = 'enter';
    this.bay = b;
    this.car = car;
    this.fast = false;
    this.shutT = 0;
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
    let vt = P.roll ? P.cruise * f : Math.min(P.cruise * f, Math.sqrt(2 * DECEL * f * Math.max(0, remain)) + 0.05);
    if (P.hold !== undefined && this.s < P.hold + 0.3) vt = Math.min(vt, Math.sqrt(2 * DECEL * f * Math.max(0, P.hold - this.s))); // Lücke im Verkehr abwarten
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
    if (P.roll ? P.len - this.s < 0.02 : remain < 0.01 && this.v < 0.06) {
      P.done = true;
      if (!P.roll) c.speed = this.v = 0;
    }
  }

  pathDone() {
    this.path = null;
    if (this.state === 'exit') this.finish();
  }

  /** Auto ist durchs Tor: Tor zu, kurz danach schwarz. */
  shutBehind(dt) {
    const b = this.bay;
    const c = this.car;
    const L2 = this.traffic.types[c.type].length / 2;
    if (this.rel(b, c.x, c.z).a > -(L2 + 0.3)) return;
    b.target = 0;
    this.shutT += dt * (this.fast ? 3 : 1);
    if (this.shutT > 0.55 && !this.arriving) {
      this.arriving = this.fader.run(() => { this.arriving = false; if (this.state === 'enter') this.arrive(); }, { hold: 0.12, done: () => this.greet() });
    }
  }

  // ---------- In der Halle ----------

  /** Hinter der Schwarzblende: Auto auf die Bühne der Halle stellen. */
  arrive() {
    const b = this.bay;
    const c = this.car;
    const L2 = this.traffic.types[c.type].length / 2;
    this.path = null;
    this.v = 0;
    b.target = 0;
    b.open = 0;
    // hier stünde es, wenn das Spiel jetzt geschlossen würde (garage.js)
    c.shopPos = { x: b.door.x + b.nx * (L2 + 1.6), y: b.door.y, z: b.door.z + b.nz * (L2 + 1.6), heading: b.hin };
    c.indoor = true;
    if (c.dmg && c.dmg.fire > 0 && !c.dmg.dead) { c.dmg.fire = 0; c.dmg.hp = Math.max(1, c.dmg.hp); } // gelöscht
    this.state = 'inside';
    this.carCtl.stopEngine();
    this.halls.enter(b, c);
    this.carCtl.player.position.set(c.x, c.y, c.z);
    document.body.classList.remove('shop-anim');
    // Kamera schräg von vorne: Auto und Mechaniker im Bild, langsamer Schwenk
    const o = this.orbit;
    o.yaw = c.heading + 0.2;
    o.pitch = 0.16;
    o.dist = 7.4;
    this.focus = { yaw: c.heading + this.frontYaw, pitch: 0.2, dist: 6.3, t: 4, k: 0.9 };
    this.cam.mode = 'orbit';
    this.cam.t = this.cam.T = 1;
    this.shift = 0;
    this.menuT = 0;
    this.greeted = false;
  }

  /** Bild wieder da: der Mechaniker begrüßt einen, kurz danach kommt das Menü. */
  greet() {
    if (this.state !== 'inside' || this.greeted) return;
    this.greeted = true;
    this.menuT = 1.5;
    this.halls.greet(this.onGreet?.(this.bay, this.car) || 'back');
  }

  stay(dt) {
    if (!this.greeted && !this.fader.active) this.greet();
    if (this.menuT > 0 && (this.menuT -= dt) <= 0) this.onArrive?.(this.bay, this.car);
    const J = this.fadeJob;
    if (J && (J.t -= dt) <= 0 && this.fader.run(J.work, { hold: 0.15 })) this.fadeJob = null;
  }

  /** Umbau-Szene: Menü weg, Bühne hoch, Arbeit, fertig. apply() übernimmt den Kauf mittendrin. */
  work(kind, color, apply, done) {
    if (this.state !== 'inside' || this.working) return false;
    this.working = true;
    document.body.classList.add('shop-work');
    const h = this.car.heading;
    const spray = kind === 'paint' || kind === 'glass';
    const rear = kind === 'exhaust' || kind === 'software';
    if (rear) this.look('rear');
    else this.focus = { yaw: h + (spray ? 0.75 : -0.95), pitch: spray ? 0.24 : 0.12, dist: spray ? 6.8 : 6, t: 2.6, k: 3.4 };
    const ok = this.halls.work(kind, color, apply, () => {
      this.working = false;
      document.body.classList.remove('shop-work');
      done?.();
    });
    if (!ok) { this.working = false; document.body.classList.remove('shop-work'); }
    return ok;
  }

  // ---------- Rausfahren ----------

  /** Aus dem Menü: Abschied, schwarz, draußen vor dem Tor weiter. */
  leave() {
    if (this.state !== 'inside' || this.leaving) return;
    this.halls.say('bye');
    this.menuT = 0;
    this.leaving = true;
    this.setShift(0);
    this.fadeTo(0.5, () => { if (this.state === 'inside') this.depart(); });
  }

  /** In t Sekunden abblenden und im Schwarzen work ausführen (läuft gerade noch eine Blende: gleich danach). */
  fadeTo(t, work) {
    this.fadeJob = { t, work };
  }

  /** Auto zurück in das echte Gebäude, Nase zum Tor. */
  backToBay(heading) {
    const b = this.bay;
    const c = this.car;
    this.halls.leave();
    c.indoor = false;
    c.x = b.stop.x;
    c.z = b.stop.z;
    c.y = b.door.y;
    c.heading = heading;
    c.pitch = c.groll = c.steer = c.speed = c.vy = 0;
    this.traffic.vertical(c, 0.016);
    this.carCtl.player.position.set(c.x, c.y, c.z);
  }

  /** Hinter der Schwarzblende: Kamera draußen, Tor geht auf, vorwärts hinaus. */
  depart() {
    const b = this.bay;
    const c = this.car;
    this.leaving = false;
    this.state = 'exit';
    this.fast = false;
    this.waitT = 0;
    this.backToBay(b.hin + Math.PI);
    this.carCtl.startEngine();
    b.open = 0;
    b.target = 1;
    this.path = this.exitPath(b, c);
    this.v = 0;
    this.s = 0;
    document.body.classList.add('shop-anim');
    this.camTo('shot', 0.01);
    this.cam.t = 1;
    this.shift = 0;
    this.updateCamera(0, null);
    this.settle();
  }

  /** Nach dem Ortswechsel: Umgebung sofort für die neue Kamera aufbauen (noch hinter der Blende). */
  settle() {
    const p = this.camera.position;
    this.world.update(0, p);
    this.world.rooms.update(0, p, true);
    this.traffic.updateLod(p);
  }

  /** Vorwärts durchs Tor, dann im Bogen auf die Straße (rechts, sonst links, sonst geradeaus). */
  exitPath(b, c) {
    const T = TURN[b.id] || TURN.city;
    const A = T.a - T.r; // hier beginnt der Bogen (Abstand vom Tor)
    const pt = (a, l) => ({ x: b.door.x + b.nx * a - b.nz * l, z: b.door.z + b.nz * a + b.nx * l }); // l: + = rechts
    const a0 = this.rel(b, c.x, c.z).a;
    const pts = [];
    const n0 = Math.ceil((A - a0) / 0.25);
    for (let i = 0; i <= n0; i++) pts.push(pt(a0 + ((A - a0) * i) / n0, 0));
    let turn = 0;
    const free = (a, l, h) => {
      const q = pt(a, l);
      const conflicts = [];
      // (fahrende Autos stören nicht: auf die wird gewartet)
      return !!this.garage.fits(c.type, q.x, q.z, h, { self: c, yHint: b.door.y + 3, restore: true, conflicts }) && !conflicts.some((o) => !o.ai);
    };
    for (const sg of [1, -1]) {
      const h = Math.atan2(-b.nz * sg, b.nx * sg);
      if (free(T.a, sg * T.r, h) && free(T.a, sg * (T.r + 4), h)) { turn = sg; break; }
    }
    if (turn) for (let i = 1; i <= 26; i++) { const f = (i / 26) * (Math.PI / 2); pts.push(pt(A + T.r * Math.sin(f), turn * T.r * (1 - Math.cos(f)))); }
    if (turn) for (let i = 1; i <= 6; i++) pts.push(pt(T.a, turn * (T.r + i * 0.25)));
    else for (let i = 1; i <= 12; i++) pts.push(pt(A + i * 0.25, 0));
    this.shotSide = turn ? -turn : 1; // Kamera auf der anderen Seite
    const P = this.buildPath(pts, 1, c.heading);
    P.cruise = CRUISE_OUT;
    P.waitDoor = true;
    P.roll = true; // rollt am Ende weiter
    P.hold = Math.max(0, -a0 - this.traffic.types[c.type].length / 2 + 0.6); // Nase am Tor
    P.end = pt(T.a, turn * T.r);
    return P;
  }

  /** Vor dem Rausrollen kurz warten, wenn auf der Spur gerade jemand kommt. */
  gap(dt) {
    const P = this.path;
    if (!P || P.hold === undefined || this.bay.k < 0.9) return;
    this.waitT += dt;
    const clear = !this.traffic.cars.some((o) => {
      if (!o.active || o === this.car || Math.abs(o.speed) < 1 || Math.abs((o.y || 0) - this.bay.door.y) > 3) return false;
      const dx = P.end.x - o.x;
      const dz = P.end.z - o.z;
      const f = dx * Math.sin(o.heading) + dz * Math.cos(o.heading);
      const l = Math.abs(dx * Math.cos(o.heading) - dz * Math.sin(o.heading));
      return f > -7 && f < 8 + o.speed * 2.2 && l < 3.2;
    });
    if (clear || this.waitT > GAP_WAIT || this.fast) P.hold = undefined;
  }

  /** Aufräumen: Steuerung zurück an den Spieler. */
  release() {
    const c = this.car;
    if (c) { c.shopPos = null; c.indoor = false; c.autoGas = 0; c.autoBrake = false; }
    this.state = null;
    this.bay = null;
    this.path = null;
    this.focus = null;
    this.working = this.leaving = this.arriving = this.sale = false;
    this.menuT = 0;
    this.fadeJob = null;
    this.carCtl.auto = null;
    this.controls.setLookAll?.(false);
    this.controls.reset?.();
    document.body.classList.remove('in-shop', 'shop-anim', 'shop-work');
    this.setShift(0);
    this.shift = 0;
    this.applyShift(0);
    this.cam.mode = null;
  }

  finish() {
    const b = this.bay;
    const c = this.car;
    const v = this.v;
    b.target = 0;
    b.lock = true;
    this.release();
    c.speed = v; // rollt weiter, der Spieler übernimmt
    this.carCtl.refreshTune?.();
    // Kamera: hinter das Auto, weich von der festen Einstellung überblenden
    this.tpCam.yaw = c.heading + Math.PI;
    this.tpCam.pitch = 0.26;
    this.handoff = { t: 0, T: 1.1, from: this.camera.position.clone(), fromQ: this.camera.quaternion.clone() };
    this.onLeave?.();
    this.garage?.save?.();
  }

  /** Geklautes Auto verkauft: der Mechaniker bedankt sich, danach steht man zu Fuß vor dem geschlossenen Tor. */
  endForSale(done) {
    if (this.state !== 'inside' || this.sale) return;
    this.sale = true;
    this.setShift(0);
    this.halls.say('sold');
    this.fadeTo(2, () => {
      if (!this.sale) return;
      const b = this.bay;
      const c = this.car;
      this.backToBay(b.hin);
      b.lock = true;
      this.release();
      this.carCtl.forceExit(true);
      this.traffic.removeCar(c);
      c.sold = false;
      // zu Fuß neben dem Tor, Blick zur Straße
      const l = b.door.w / 2 + 0.4;
      const x = b.door.x + b.nx * 1.9 - b.nz * l;
      const z = b.door.z + b.nz * 1.9 + b.nx * l;
      const P = this.carCtl.player;
      const h = b.hin + Math.PI - 0.5;
      P.position.set(x, this.world.groundHeightAt(x, z, b.door.y + 1.5), z);
      P.velocity.set(0, 0, 0);
      P.onGround = true;
      P.heading = h;
      P.object.rotation.set(0, h, 0);
      this.tpCam.yaw = h + Math.PI;
      this.tpCam.pitch = 0.2;
      this.tpCam.initialized = false;
      this.tpCam.update(0.016, P.position);
      this.settle();
      done?.();
    });
  }

  /** Spiel neu gestartet / gestorben o. Ä.: Werkstatt-Modus sofort beenden. */
  abort() {
    if (!this.state) return;
    const b = this.bay;
    const c = this.car;
    if (b) { b.target = 0; b.lock = true; }
    if (this.halls.active) {
      this.halls.leave();
      // das Auto steht dann vor dem Tor
      const p = c.shopPos;
      if (p) { c.x = p.x; c.y = p.y; c.z = p.z; c.heading = p.heading; c.speed = 0; }
      c.indoor = false;
      this.traffic.writeMatrices(c);
      this.halls.voice.stop();
    }
    this.release();
    this.onLeave?.();
  }

  // ---------- Kamera ----------

  /** Blick schräg von vorn; am Flugplatz steiler, sonst steht eine Säule der Hebebühne vor dem Auto. */
  get frontYaw() {
    return this.bay?.id === 'airfield' ? 0.32 : 0.66;
  }

  get camActive() {
    return !!this.cam.mode;
  }

  /** Neue Einstellung, weich vom aktuellen Bild aus. */
  camTo(mode, T) {
    const C = this.cam;
    C.from.copy(this.camera.position);
    C.fromQ.copy(this.camera.quaternion);
    C.mode = mode;
    C.t = 0;
    C.T = T;
  }

  /** Feste Einstellung draußen vor dem Tor (schräg, etwas erhöht). */
  shotPose(pos, target) {
    const b = this.bay;
    const d = b.door;
    const side = this.shotSide || 1;
    const sx = -b.nz * side;
    const sz = b.nx * side;
    _v.set(d.x + b.nx * 2, d.y + 2.6, d.z + b.nz * 2);
    _v2.set(b.nx * 9.2 + sx * 5.4, 1.5, b.nz * 9.2 + sz * 5.4);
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
    const o = this.orbit;
    target.set(c.x, (c.y || 0) + 0.7, c.z);
    const cp = Math.cos(o.pitch);
    _v2.set(Math.sin(o.yaw) * cp, Math.sin(o.pitch), Math.cos(o.yaw) * cp);
    // nur so weit weg, wie die Halle Platz lässt
    pos.copy(target).addScaledVector(_v2, this.halls.active ? this.halls.reach(target, _v2, o.dist) : o.dist);
  }

  /** Kamera im Werkstatt-Modus (statt der normalen Verfolgerkamera). */
  updateCamera(dt, input) {
    const C = this.cam;
    if (this.state === 'inside' && input) {
      // Wischen: um das Auto herum; zwei Finger / Mausrad: Abstand
      const o = this.orbit;
      if (!input.lookX && !this.focus) o.yaw += dt * 0.012; // ganz leichte Bewegung
      o.yaw -= input.lookX * 1.0;
      o.pitch = THREE.MathUtils.clamp(o.pitch + input.lookY * 0.8, 0.02, 0.95);
      if (input.zoom && input.zoom !== 1) o.dist = Math.min(o.dist * input.zoom, ORBIT.max); // (zoom < 1 = näher heran)
      if (this.focus) {
        // Vorgabe beim Wechsel der Kategorie (z. B. Felgen: von der Seite) – weich anfahren
        const F = this.focus;
        const k = 1 - Math.exp(-dt * (F.k || 3));
        o.yaw += wrap(F.yaw - o.yaw) * k;
        o.pitch += (F.pitch - o.pitch) * k;
        o.dist += (F.dist - o.dist) * k;
        F.t -= dt;
        if (F.t <= 0 || input.lookX || input.lookY || (input.zoom && input.zoom !== 1)) this.focus = null;
      }
      // nah heran, aber nicht in das Auto hinein
      const T = this.traffic.types[this.car.type];
      const w = o.yaw - this.car.heading;
      o.dist = Math.max(o.dist, Math.abs(Math.cos(w)) * T.length * 0.5 + Math.abs(Math.sin(w)) * T.width * 0.5 + ORBIT.min);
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
    } else {
      this.camera.position.lerpVectors(C.from, pos, e);
      this.camera.quaternion.slerpQuaternions(C.fromQ, _q, e);
    }
    // Menü rechts: Bild nach links schieben (Auto mittig im freien Bereich)
    this.shift = (this.shift || 0) + ((C.mode === 'orbit' && !this.working ? this.viewShift : 0) - (this.shift || 0)) * (1 - Math.exp(-dt * 5));
    this.applyShift(this.shift);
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
      front: { yaw: h + this.frontYaw, pitch: 0.26, dist: 6.2 },
      side: { yaw: h + 0.72, pitch: 0.08, dist: 5.1 },
      low: { yaw: h + 0.85, pitch: 0.06, dist: 6 },
      plate: { yaw: h + Math.PI + 0.12, pitch: 0.05, dist: this.traffic.types[this.car.type].length / 2 + 2 },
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
