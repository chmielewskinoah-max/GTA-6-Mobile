import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { spot } from './hallprops.js';
import { HALLS, dog } from './hallrooms.js';
import { Mechanic } from './mechanic.js';
import { ShopVoice } from './shopvoice.js';

// Werkstatt-Hallen: eigene, große Räume hoch über der Karte (wie die Wohnung). Beim Heranfahren wird die
// Halle im Hintergrund Stück für Stück gebaut (je Bild ein Schritt), betreten wird sie hinter der
// Schwarzblende. Drinnen gibt es die Außenwelt nicht: eigenes Licht, eigene Spiegelungen, Hebebühne,
// Mechaniker mit Stimme und die kurze Umbau-Szene. Den Ablauf (Tor, Kamera, Blende) macht workshop.js.

const H2 = Math.PI / 2;
const LIFT_H = { scissor: 0.95, posts: 1.05, piston: 0.9 };
const SHADOW_R = 8;       // Schattenkarte nur um das Auto: schärfer
// Umbau-Szene (s): hoch, arbeiten, übernehmen, runter
const UP = 0.6;
const ACT0 = 0.5;
const APPLY = 1.4;
const ACT1 = 2.0;
const END = 2.6;

const _v = new THREE.Vector3();
const _pm = new THREE.Matrix4();
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const rnd = Math.random;

export class Halls {
  /** o: renderer, scene, world, traffic, dayNight, fx, sun, hemi, kit, lamps, audio, voiceVolume, onSound */
  constructor(o) {
    Object.assign(this, o);
    this.list = {};
    this.cur = null;        // Halle, in der man gerade ist
    this.scene2 = null;     // laufende Umbau-Szene
    this.voice = new ShopVoice(this.audio, this.voiceVolume);
    this.time = 0;
    // Shader-Varianten schon beim Laden übersetzen (alle übrigen teilt sich die Halle mit den anderen Räumen)
    const px = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    px.needsUpdate = true;
    const R = this.world.rooms;
    R.warm(new THREE.MeshBasicMaterial({ map: px }));
    R.warm(new THREE.MeshBasicMaterial({ map: px, transparent: true, depthWrite: false }));
    R.warm(this.kit.M.glow);
    R.warm(this.kit.M.glass);
    const el = document.createElement('div');
    el.id = 'shop-sub';
    el.innerHTML = '<b></b><span></span>';
    document.body.append(el);
    this.sub = el;
  }

  get active() { return !!this.cur; }

  // ---------- Aufbau ----------

  record(bay) {
    return (this.list[bay.id] ||= { id: bay.id, bay, D: HALLS[bay.id], step: 0, ready: false });
  }

  /** Beim Heranfahren: je Bild ein Bauschritt. */
  approach(bay) {
    const H = this.record(bay);
    this.voice.load(H.id);
    if (!H.ready) this.build(H);
  }

  /** Nächster Bauschritt (alle: alles auf einmal, falls man sehr schnell da war). */
  build(H, all = false) {
    do {
      const D = H.D;
      const K = this.kit;
      const n = D.steps.length;
      if (H.step === 0) {
        H.rot = H.bay.hin;
        H.F = K.frame(H.bay.stop.x, H.bay.stop.z, H.rot, D.y, `halle-${H.id}`, 60);
        const atlas = K.panel(1024, 512, D.atlas);
        K.panels.splice(K.panels.indexOf(atlas), 1); // (Helligkeit regelt nicht die Wohnung)
        atlas.emissiveIntensity = 0.22;
        H.ex = { panel: atlas, glow: new THREE.MeshBasicMaterial({ map: atlas.map }) };
      } else if (H.step <= n) D.steps[H.step - 1](H.F, K, H.ex);
      else if (H.step === n + 1) this.lift(H);
      else if (H.step === n + 2) this.crew(H);
      else if (H.step === n + 3) this.mirror(H);
      else {
        const F = H.F;
        const { x0, x1, z0, z1, h } = D.size;
        const hull = [F.worldBox(x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5, -2, h + 0.6)];
        const M = K.M;
        const flat = new Set([M.glass, M.glow, H.ex.panel, H.ex.glow]);
        H.room = this.world.rooms.add({
          name: `halle-${H.id}`, show: 60, seeThrough: true, detached: true, hall: true, off: true, openings: [], boxes: hull, seals: hull, shell: [],
          vehicles: (o) => o.userData.vehicle === true || (!!this.car && o.userData.vehicle === this.car),
          // Schatten werfen nur niedrige Dinge – Wände, Decke und Lampen nicht (das Licht kommt von oben)
          inner: F.items.map((it) => ({ mat: it.mat, geo: it.geo, shadow: !it.flat && !flat.has(it.mat) && it.lb.max.y < 3.1 && it.lb.max.y > 0.05 })),
        });
        F.items = [];
        this.world.rooms.prepare(H.room);
        H.ready = true;
      }
      H.step++;
    } while (all && !H.ready);
  }

  /** Bewegliche Teile sammeln und als Gruppe in die Halle stellen. */
  part(H, build, parent = null) {
    const items = [];
    const F = { M: this.kit.M, geo(g, mat = this.M.int) { items.push({ g: g.index ? g.toNonIndexed() : g, mat }); } };
    build(spot(F, 0, 0), F);
    const by = new Map();
    for (const { g, mat } of items) { if (!by.has(mat)) by.set(mat, []); by.get(mat).push(g); }
    const G = new THREE.Group();
    for (const [mat, list] of by) {
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = mat !== this.kit.M.glow && mat !== this.kit.M.glass;
      m.receiveShadow = true;
      G.add(m);
    }
    (parent || H.group).add(G);
    return G;
  }

  lift(H) {
    const D = H.D;
    const G = (H.group = new THREE.Group());
    G.position.set(H.bay.stop.x, D.y, H.bay.stop.z);
    G.rotation.y = H.rot;
    G.visible = false;
    this.scene.add(G);
    H.h = 0;
    const M = this.kit.M;
    const kind = D.lift;
    const arms = [];
    if (kind === 'scissor') {
      // zwei Fahrschienen mit Leuchtkante, darunter Scherenarme in einer Grube
      this.part(H, (P) => { for (const s of [-1, 1]) { P.box(s * 0.8, 0.007, 0, 0.7, 0.004, 5.0, '#060607'); for (const e of [-1, 1]) P.box(s * 0.8 + e * 0.37, 0.004, 0, 0.05, 0.012, 5.1, '#f5b21b', M.gloss); } });
      H.top = this.part(H, (P) => {
        for (const s of [-1, 1]) {
          P.box(s * 0.8, -0.1, 0, 0.62, 0.115, 4.9, '#2c2f35', M.steel);
          for (let i = 0; i < 24; i++) P.box(s * 0.8, 0.015, -2.3 + i * 0.2, 0.5, 0.004, 0.05, '#575c64', M.steel);
          for (const e of [-1, 1]) P.box(s * 0.8 + e * 0.317, -0.06, 0, 0.012, 0.035, 4.8, '#ff8a3c', M.glow);
          for (const e of [-1, 1]) P.box(s * 0.8, 0, e * 2.42, 0.6, 0.045, 0.06, '#f5b21b', M.gloss);
        }
      });
      for (const s of [-1, 1]) for (const e of [-1, 1]) arms.push([this.part(H, (P) => { P.box(0, -0.045, 0, 0.07, 0.09, 2.7, e > 0 ? '#ff8a3c' : '#d96a20', M.gloss); P.rod(0, 0, 0, 0.05, 0.2, 'x', '#c9ced4'); }), s * 0.8 + e * 0.09, e]);
      H.setLift = (h) => { for (const [a, x, e] of arms) { a.position.set(x, (h - 0.12) / 2, 0); a.rotation.x = e * Math.asin(Math.min(0.9, Math.max(0, h - 0.12) / 2.7)); a.visible = h > 0.1; } };
    } else if (kind === 'posts') {
      // Vier-Säulen-Bühne mit Auffahrrampen
      this.part(H, (P) => {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          P.round(sx * 1.62, 0, sz * 2.75, 0.2, 2.5, 0.2, '#f5c21b', M.gloss, 0.02);
          P.box(sx * 1.62, 0, sz * 2.75, 0.4, 0.03, 0.4, '#3a3e45', M.steel);
          P.box(sx * 1.515, 0.1, sz * 2.75, 0.012, 2.3, 0.08, '#2a2d31', M.gloss);
          P.cyl(sx * 1.62, 2.5, sz * 2.75, 0.03, 0.05, 0.06, 10, '#ff5a3c', M.glow);
        }
        P.round(1.75, 0.95, 2.75, 0.12, 0.34, 0.24, '#22252a', M.gloss, 0.02);
        P.box(1.815, 1.18, 2.7, 0.01, 0.05, 0.05, '#7fe08a', M.glow); P.box(1.815, 1.06, 2.7, 0.01, 0.05, 0.05, '#ff5a4a', M.glow);
      });
      H.top = this.part(H, (P) => {
        for (const s of [-1, 1]) {
          P.box(s * 0.8, 0, 0, 0.56, 0.13, 5.0, '#1d5a96', M.gloss);
          P.box(s * 0.8, 0.13, 0, 0.44, 0.004, 4.9, '#8f979e', M.steel);
          for (const e of [-1, 1]) P.box(s * 0.8 + e * 0.26, 0.13, 0, 0.04, 0.03, 5.0, '#f5c21b', M.gloss);
          P.box(s * 0.8, 0.12, 2.47, 0.5, 0.1, 0.05, '#c62828', M.gloss);
          P.box(s * 0.8, 0.02, -2.86, 0.5, 0.03, 0.84, '#8f979e', M.steel, -0.15);
        }
        for (const e of [-1, 1]) P.box(0, 0.01, e * 2.75, 3.1, 0.11, 0.2, '#16456f', M.gloss);
      });
    } else {
      // alter Hydraulikstempel mit Kreuzträger
      this.part(H, (P) => { P.cyl(0, 0.004, 0, 0.34, 0.36, 0.014, 26, '#4c4a46', M.steel); P.ring(0, 0.016, 0, 0.24, 0.02, '#8f8a80', M.steel, 'y', 26); for (const s of [-1, 1]) P.box(s * 0.78, 0.004, 0, 0.5, 0.008, 4.4, '#2b2622'); });
      H.top = this.part(H, (P) => {
        for (const s of [-1, 1]) { P.box(s * 0.78, -0.09, 0, 0.42, 0.115, 4.3, '#9c2b20', M.gloss); P.box(s * 0.78, 0.024, 0, 0.32, 0.005, 4.2, '#6d6a62', M.steel); for (const e of [-1, 1]) P.box(s * 0.78, 0.02, e * 2.13, 0.4, 0.05, 0.05, '#c9a13b', M.gloss); }
        for (const e of [-0.8, 0.8]) P.box(0, -0.1, e, 1.8, 0.1, 0.18, '#7a2219', M.gloss);
        P.box(0, -0.1, 0, 0.3, 0.1, 1.8, '#7a2219', M.gloss);
      });
      H.rod = this.part(H, (P) => { P.cyl(0, -1.4, 0, 0.15, 0.15, 1.35, 20, '#d5dade', M.steel); P.ring(0, -0.1, 0, 0.16, 0.02, '#8f8a80', M.steel, 'y', 20); });
      H.setLift = (h) => { H.rod.position.y = h; H.rod.visible = h > 0.05; };
    }
    if (H.id === 'gas') {
      // Deckenventilator und Hund
      H.fan = this.part(H, (P) => { for (let i = 0; i < 4; i++) { const a = i * H2; P.box(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62, 0.95, 0.02, 0.17, '#6b4527', M.gloss, 0, 0, -a); P.box(Math.cos(a) * 0.18, -0.005, Math.sin(a) * 0.18, 0.2, 0.02, 0.05, '#c9a24a', M.steel, 0, 0, -a); } P.cyl(0, -0.06, 0, 0.1, 0.13, 0.14, 16, '#c9a24a', M.steel); P.cyl(0, 0.08, 0, 0.018, 0.018, 0.5, 8, '#c9a24a', M.steel); P.ball(0, -0.09, 0, 0.09, '#fff0c8', M.glow, 1, 0.7, 1, 12); });
      H.fan.position.set(0, 3.42, 0);
      H.dog = this.part(H, (P) => dog(P));
      H.dog.position.set(5.05, 0.05, 3.72);
      H.dog.rotation.y = -2.2;
    }
    H.setLift?.(0);
  }

  crew(H) {
    H.mech = new Mechanic(H.id, this.kit.M.gloss);
    H.mech.hasBoard = true;
    this.scene.add(H.mech.obj);
  }

  /** Spiegelungen auf dem Lack: Lichtstreifen der Halle, einmal aufgenommen. */
  mirror(H) {
    const D = H.D;
    const S = new THREE.Scene();
    const made = [];
    const face = (w, d, c, k = 1) => {
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
      made.push(p);
      S.add(p);
      return p;
    };
    const { x0, x1, z0, z1, h } = D.size;
    const y0 = -0.9;
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    const [wc, fc] = D.walls;
    face(x1 - x0, h, wc).position.set(mx, y0 + h / 2, z0);
    let p = face(x1 - x0, h, wc); p.position.set(mx, y0 + h / 2, z1); p.rotation.y = Math.PI;
    p = face(z1 - z0, h, wc); p.position.set(x0, y0 + h / 2, mz); p.rotation.y = H2;
    p = face(z1 - z0, h, wc); p.position.set(x1, y0 + h / 2, mz); p.rotation.y = -H2;
    p = face(x1 - x0, z1 - z0, fc); p.position.set(mx, y0, mz); p.rotation.x = -H2;
    p = face(x1 - x0, z1 - z0, wc, 0.5); p.position.set(mx, y0 + h, mz); p.rotation.x = H2;
    for (const [x, y, z, w, d, tilt, k, c] of D.strips) {
      p = face(w, d, c, k);
      p.position.set(x, y + y0, z);
      p.rotation.set(H2, 0, 0);
      if (tilt) p.rotation.set(0, x < 0 ? H2 : -H2, 0);
    }
    const root = new THREE.Scene();
    S.rotation.y = H.rot;
    root.add(S);
    H.env = this.dayNight.pmrem.fromScene(root, 0.015);
    for (const m of made) { m.geometry.dispose(); m.material.dispose(); }
  }

  // ---------- Hinein und hinaus (hinter der Schwarzblende) ----------

  enter(bay, car) {
    const H = this.record(bay);
    if (!H.ready) this.build(H, true);
    this.cur = H;
    this.car = car;
    H.h = 0;
    H.setLift?.(0);
    H.top.position.y = 0;
    H.group.visible = true;
    const R = this.world.rooms;
    H.room.off = false;
    R.prepare(H.room);
    _v.set(bay.stop.x, H.D.y + 1.5, bay.stop.z);
    R.update(0, _v, true);
    this.place(car);
    const m = H.mech;
    const [gx, gz] = H.D.mech.greet;
    const [x, z] = H.F.W(gx, gz);
    m.put(x, H.D.y, z, H.rot + 0.72);
    m.face = H.rot + 0.72;
    m.obj.visible = true;
    m.hasBoard = true;
    this.K0 = this.kit.fill.value;
    this.light();
  }

  leave() {
    const H = this.cur;
    if (!H) return;
    this.scene2 = null;
    this.cur = null;
    this.car = null;
    H.room.off = true;
    for (const m of H.room.innerMeshes) m.visible = false;
    H.room.want = false;
    H.room.shown = false;
    H.group.visible = false;
    H.mech.obj.visible = false;
    this.scene.environment = this.dayNight.envTarget.texture;
    const sc = this.sun.shadow.camera;
    if (this.range) { sc.left = sc.bottom = -this.range; sc.right = sc.top = this.range; sc.updateProjectionMatrix(); this.range = 0; }
    this.world.instPools.force = true;
    this.fx.gy = null;
  }

  /** Auto auf der Bühne: Lage folgt der Hebebühne. */
  place(c) {
    const H = this.cur;
    c.x = H.bay.stop.x;
    c.z = H.bay.stop.z;
    c.y = H.D.y + H.D.floorY + H.h;
    c.heading = H.rot;
    c.pitch = c.groll = c.steer = c.speed = c.slip = c.yawRate = c.vy = 0;
    c.air = false;
    c.onRoof = false;
  }

  /** Kamera-Grenzen: Abstand vom Auto in Richtung dir (Welt), höchstens max. */
  reach(target, dir, max) {
    const { D, F, rot } = this.cur;
    const b = D.cam;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const px = target.x - F.x0;
    const pz = target.z - F.z0;
    const lx = px * c - pz * s;
    const lz = px * s + pz * c;
    const dx = dir.x * c - dir.z * s;
    const dz = dir.x * s + dir.z * c;
    let d = max;
    if (Math.abs(dx) > 1e-4) d = Math.min(d, ((dx > 0 ? b.x : -b.x) - lx) / dx);
    if (Math.abs(dz) > 1e-4) d = Math.min(d, ((dz > 0 ? b.z1 : b.z0) - lz) / dz);
    if (dir.y > 1e-4) d = Math.min(d, (D.y + b.y1 - target.y) / dir.y);
    return Math.max(1.4, d);
  }

  // ---------- Mechaniker ----------

  /** Satz sagen (mit Untertitel). */
  say(key) {
    const id = this.cur?.id || this.lastId;
    const l = this.voice.say(id, key);
    if (!l) return null;
    this.lastId = id;
    this.sub.firstChild.textContent = l.name;
    this.sub.lastChild.textContent = l.text;
    this.sub.classList.add('on');
    return l;
  }

  greet(key) {
    const H = this.cur;
    if (!H) return;
    H.mech.wave();
    this.say(key);
    H.walkT = Math.max(2.2, (this.voice.line?.dur || 2) + 0.2); // danach an seinen Platz auf der anderen Seite
  }

  toPlace(quick = 1) {
    const H = this.cur;
    H.walkT = 0;
    const m = H.mech;
    m.quick = quick;
    const W = (p) => H.F.W(p[0], p[1]);
    const M = H.D.mech;
    m.go([...M.route.map(W), W(M.idle)], H.rot + H2 * 0.95, 'idle');
  }

  // ---------- Umbau-Szene ----------

  /**
   * kind: 'repair' | 'engine' | 'wheels' | 'exhaust' | 'body' (Schrauben mit Funken) | 'paint' | 'glass' |
   * 'software' (Laptop am Auto: keine Bühne, keine Funken, nur Piepen).
   * apply() übernimmt den Umbau mitten in der Szene, done() am Ende.
   */
  work(kind, color, apply, done) {
    const H = this.cur;
    if (!H || this.scene2) return false;
    const spray = kind === 'paint' || kind === 'glass';
    const soft = kind === 'software';
    this.scene2 = { kind, spray, soft, color: new THREE.Color(color || '#dfe6ee'), t: 0, apply, done, speed: 1, next: 0, snd: 0, lift: soft ? 0 : spray ? 0.28 : 1 };
    const m = H.mech;
    H.walkT = 0;
    const [x, z] = H.F.W(...H.D.mech.work);
    // zu weit weg (steht noch bei der Begrüßung): gleich hinstellen, die Kamera schwenkt ohnehin
    if (Math.hypot(m.obj.position.x - x, m.obj.position.z - z) > 2) { const p = H.F.W(...H.D.mech.idle); m.put(p[0], H.D.y, p[1], H.rot + H2); }
    m.quick = 1.5;
    m.go([[x, z]], H.rot + H2 * 0.92, 'work');
    m.shake = false;
    if (!this.voice.talking && rnd() < 0.6) this.say('work');
    if (!soft) this.onSound?.('liftUp');
    return true;
  }

  /** Tippen: Rest der Szene im Schnelldurchlauf. */
  skip() {
    if (this.scene2) this.scene2.speed = 7;
  }

  runWork(dt) {
    const S = this.scene2;
    const H = this.cur;
    S.t += dt * S.speed;
    const top = LIFT_H[H.D.lift] * S.lift;
    H.h = top * (S.t < ACT1 ? smooth(S.t / UP) : 1 - smooth((S.t - ACT1) / (END - ACT1)));
    const act = S.t > ACT0 && S.t < ACT1;
    H.mech.shake = act && !S.spray && !S.soft;
    if (S.soft) this.typing(S, act, dt);
    else if (act && S.speed < 2) {
      S.next -= dt;
      if (S.next <= 0) { S.next = S.spray ? 0.03 : 0.055; this.burst(S, H); }
      S.snd -= dt;
      if (S.snd <= 0) { S.snd = S.spray ? 9 : 0.62 + rnd() * 0.2; this.onSound?.(S.spray ? 'spray' : S.kind === 'repair' && rnd() < 0.5 ? 'hammer' : 'wrench'); }
    }
    if (S.apply && S.t >= APPLY) { const f = S.apply; S.apply = null; f(); }
    if (!S.down && S.t >= ACT1) { S.down = true; if (S.speed < 2 && !S.soft) this.onSound?.('liftDown'); }
    if (S.t >= END) {
      this.scene2 = null;
      H.h = 0;
      H.mech.quick = 1;
      H.mech.go([H.F.W(...H.D.mech.idle)], H.rot + H2 * 0.95, 'idle');
      S.done?.();
    }
  }

  /** Software aufspielen: Tastatur-Piepen, am Ende eine Bestätigung. */
  typing(S, act, dt) {
    if (S.speed > 2) return;
    if (act && (S.snd -= dt) <= 0) { S.snd = 0.13 + rnd() * 0.1; this.audio?.beep([900 + rnd() * 500], 0.03, 0.1, 'square', 0.03); }
    if (!S.ok && S.t >= ACT1) { S.ok = true; this.audio?.beep([1050, 1400, 2100], 0.08, 0.09, 'sine', 0.1); }
  }

  /** Funken am Schrauber und an wechselnden Stellen bzw. Farbnebel ums Auto. */
  burst(S, H) {
    const c = this.car;
    const t = this.traffic.types[c.type];
    const W = (lx, lz) => H.F.W(lx, lz);
    const y0 = c.y;
    this.fx.gy = H.D.y + 0.01;
    if (S.spray) {
      const L = t.length / 2;
      const w = t.width / 2;
      for (let i = 0; i < 2; i++) {
        const a = rnd() * Math.PI * 2;
        const lx = Math.max(-w - 0.25, Math.min(w + 0.25, Math.cos(a) * 1.7));
        const lz = Math.max(-L, Math.min(L, Math.sin(a) * 3.4));
        const [x, z] = W(lx, lz);
        const c1 = S.kind === 'glass' ? _w1.setRGB(0.75, 0.82, 0.88) : _w1.copy(S.color).lerp(_w2.setRGB(1, 1, 1), 0.18);
        this.fx.soft.emit({
          x, y: y0 + 0.35 + rnd() * 0.85, z, vx: (rnd() - 0.5) * 1.6, vy: 0.2 + rnd() * 0.5, vz: (rnd() - 0.5) * 1.6,
          life: 0.7 + rnd() * 0.5, s0: 0.3, s1: 1.35, c0: c1, c1, a: 0.42, drag: 2, acc: 0, spin: rnd() - 0.5, fade: 0.12,
        });
      }
      return;
    }
    const wh = t.wheels;
    if (rnd() < 0.62) H.mech.tip(_v);
    else {
      const k = wh[(rnd() * 4) | 0];
      const p = S.kind === 'exhaust' ? [(rnd() - 0.5) * 0.9, -t.length / 2 + 0.25 + rnd() * 0.5, 0.28 + rnd() * 0.12] : S.kind === 'engine' ? [(rnd() - 0.5) * 0.9, wh[0].z + (rnd() - 0.5) * 0.6, 0.12] : S.kind === 'wheels' ? [k.x * 1.02, k.z, k.r] : [(rnd() < 0.5 ? -1 : 1) * t.width * 0.48, (rnd() - 0.5) * t.length * 0.85, 0.45 + rnd() * 0.3];
      const [x, z] = W(p[0], p[1]);
      _v.set(x, y0 + p[2], z);
    }
    this.fx.sparks(_v.x, _v.y, _v.z, 7, { speed: 3.4, up: 0.6 });
    if (rnd() < 0.4) this.fx.flash(_v.x, _v.y + 0.2, _v.z, 5 + rnd() * 5);
  }

  // ---------- pro Bild ----------

  update(dt) {
    this.time += dt;
    this.voice.update(dt);
    if (!this.voice.line && this.subOn !== false) { this.sub.classList.remove('on'); this.subOn = false; }
    if (this.voice.line) this.subOn = true;
    const H = this.cur;
    if (!H) return;
    if (this.scene2) this.runWork(dt);
    H.top.position.y = H.h;
    H.setLift?.(H.h);
    this.place(this.car);
    const m = H.mech;
    m.talking = this.voice.talking && !!this.voice.line;
    if (H.walkT > 0) { H.walkT -= dt; if (H.walkT <= 0 && m.mode === 'idle') this.toPlace(); }
    m.look = this.camera.position;
    m.update(dt);
    // Kamera direkt vor seinem Kopf: ausblenden
    m.obj.visible = m.obj.position.distanceToSquared(_v.copy(this.camera.position).setY(m.obj.position.y)) > 0.8;
    if (H.fan) H.fan.rotation.y = this.time * 2.6;
    if (H.dog) { const b = 1 + Math.sin(this.time * 1.7) * 0.035; H.dog.scale.set(1, b, 1); }
    // Lampen: ruhig, nur Neon und Ofen flackern ein wenig
    const T = this.time;
    const L = H.D.lamps;
    for (let i = 0; i < L.length; i++) {
      const [, , , , s, c] = L[i];
      let v = s;
      if (H.id === 'gas' && i === 9) v *= 0.8 + 0.14 * Math.sin(T * 11) + 0.1 * Math.sin(T * 23.7);
      if (H.id === 'gas' && i === 8) v *= Math.sin(T * 1.3) > 0.985 ? 0.3 : 1;
      this.lamps.col.value[i].set(c[0] * v, c[1] * v, c[2] * v);
    }
    for (let i = L.length; i < this.lamps.col.value.length; i++) this.lamps.col.value[i].set(0, 0, 0);
  }

  /** Licht der Halle statt Sonne und Himmel (nach dayNight.update, das die Werte jedes Bild neu setzt). */
  light() {
    const H = this.cur;
    if (!H) return;
    const { sun, hemi, scene, renderer } = this;
    const L = H.D.light;
    const F = H.F;
    const [dx, dy, dz] = L.sun;
    const [tx, tz] = F.W(0, 0);
    const [sx, sz] = F.W(dx * 26, dz * 26);
    sun.target.position.set(tx, H.D.y, tz);
    sun.position.set(sx, H.D.y + dy * 26, sz);
    sun.color.set(L.sunC);
    sun.intensity = L.sunI;
    hemi.color.set(L.sky);
    hemi.groundColor.set(L.ground);
    hemi.intensity = L.hemiI;
    renderer.toneMappingExposure = L.exposure;
    scene.fog.density = 0;
    scene.environment = H.env.texture;
    scene.environmentIntensity = L.env;
    this.kit.fill.value = L.fill;
    const sc = sun.shadow.camera;
    const r = H.D.schatten || SHADOW_R;
    if (sc.right !== r) {
      this.range = sc.right;
      sc.left = sc.bottom = -r;
      sc.right = sc.top = r;
      sc.updateProjectionMatrix();
    }
  }

  /** Sichtkegel für die Autos: nur bis zur Hallenwand (die Karte liegt weit darunter). */
  frustum(camera) {
    camera.updateMatrixWorld();
    const n = camera.near;
    const f = 45;
    _pm.copy(camera.projectionMatrix);
    _pm.elements[10] = -(f + n) / (f - n);
    _pm.elements[14] = (-2 * f * n) / (f - n);
    return _pm.multiply(camera.matrixWorldInverse);
  }

  /** Raumlicht für Figuren. */
  get roomLight() { return this.cur ? this.cur.D.light.room : 0; }

  /** Vor dem Zeichnen: Lampen in Kamerakoordinaten (der Shader rechnet darin). */
  beforeDraw(camera) {
    const H = this.cur;
    if (!H) return;
    camera.updateMatrixWorld();
    const P = this.lamps.pos.value;
    H.D.lamps.forEach(([x, y, z, r], i) => {
      const [wx, wz] = H.F.W(x, z);
      _v.set(wx, H.D.y + y, wz).applyMatrix4(camera.matrixWorldInverse);
      P[i].set(_v.x, _v.y, _v.z, 1 / (r * r));
    });
  }
}
const _w1 = new THREE.Color();
const _w2 = new THREE.Color();
