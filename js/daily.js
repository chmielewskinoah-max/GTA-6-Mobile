import * as THREE from 'three';
import { imNebel } from './nebellicht.js';
import { carsAt, peopleAt, liftsRun, groomersRun } from './schedule.js';
import { ALPS } from './layout.js';
import { beamTexture } from './textures.js';

// Tagesablauf: Berufsverkehr und leere Nächte, Lifte mit Betriebszeiten, Pistenraupen in der Nacht.
// Die Uhr wird nur alle zwei Sekunden abgefragt; bewegt wird nur, was in der Nähe ist.

const CHECK = 2;
const GROOM_SPEED = 5.4;      // m/s
const NEAR = 900;             // bis hierhin wird eine Raupe richtig ans Gelände gesetzt
// Welche Raupe (Reihenfolge in ski.groomers) welche Piste präpariert
const ROUTES = [6, 2, 4, 1];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Kante glätten (Chaikin) und in gleichmäßige Stücke teilen. */
function resample(pts, step) {
  let p = pts;
  for (let k = 0; k < 3; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i];
      const [bx, bz] = p[i + 1];
      q.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  const out = [p[0]];
  let left = step;
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, az] = p[i];
    const [bx, bz] = p[i + 1];
    const l = Math.hypot(bx - ax, bz - az);
    let t = left;
    while (t <= l) {
      out.push([ax + ((bx - ax) * t) / l, az + ((bz - az) * t) / l]);
      t += step;
    }
    left = t - l;
  }
  return out;
}

/** Geschlossene Runde: auf einer Seite hinunter, wenden, auf der anderen wieder hinauf. */
export function groomLoop(piste) {
  const line = resample(piste.pts, 4).slice(6, -5);
  const off = clamp(piste.w * 0.38, 4.6, 7);
  const n = line.length;
  const side = (s) => line.map((p, i) => {
    const a = line[Math.max(0, i - 2)];
    const b = line[Math.min(n - 1, i + 2)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / l) * off * s, p[1] + ((b[0] - a[0]) / l) * off * s];
  });
  const turn = (c, from) => {
    const a0 = Math.atan2(from[1] - c[1], from[0] - c[0]);
    const out = [];
    for (let k = 1; k < 7; k++) out.push(a0 + (k / 7) * Math.PI);
    return out.map((a) => [c[0] + Math.cos(a) * off, c[1] + Math.sin(a) * off]);
  };
  const down = side(1);
  const up = side(-1).reverse();
  // Drehsinn der Wende so wählen, dass sie nach außen (über das Ende hinaus) geht
  const arc = (c, from, dirX, dirZ) => {
    const t = turn(c, from);
    const m = t[3];
    if ((m[0] - c[0]) * dirX + (m[1] - c[1]) * dirZ >= 0) return t;
    const a0 = Math.atan2(from[1] - c[1], from[0] - c[0]);
    return Array.from({ length: 6 }, (_, k) => a0 - ((k + 1) / 7) * Math.PI).map((a) => [c[0] + Math.cos(a) * off, c[1] + Math.sin(a) * off]);
  };
  const e = line[n - 1];
  const e1 = line[n - 3];
  const s = line[0];
  const s1 = line[2];
  const pts = [...down, ...arc(e, down[n - 1], e[0] - e1[0], e[1] - e1[1]), ...up, ...arc(s, up[n - 1], s[0] - s1[0], s[1] - s1[1])];
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return { pts, cum, len: cum[pts.length], n: pts.length };
}

export class Daily {
  constructor({ scene, world, dayNight, traffic, npcs, rides, ambience, carCtl, player, camera, dots, survival }) {
    Object.assign(this, { world, dayNight, traffic, npcs, rides, ambience, carCtl, player, camera, survival });
    this.t = 0;
    this.lines = world.ski?.liftSys?.lines || [];
    for (const L of this.lines) L.run = 1;
    this.told = new Set();
    this.frustum = new THREE.Frustum();
    this.m = new THREE.Matrix4();
    // Pistenraupen
    this.crew = [];
    const list = rides?.list.filter((r) => r.kind === 'groomer') || [];
    this.beamMat = imNebel(new THREE.MeshBasicMaterial({ map: beamTexture(), color: 0xfff0cf, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }));
    const beamGeo = new THREE.PlaneGeometry(11, 24, 1, 6).rotateX(-Math.PI / 2).translate(0, 0.3, 14.6);
    list.forEach((r, i) => {
      const piste = ALPS.pistes.find((p) => p.n === ROUTES[i % ROUTES.length]);
      const beam = new THREE.Mesh(beamGeo, this.beamMat);
      beam.renderOrder = 2;
      beam.visible = false;
      r.tilt.add(beam);
      this.crew.push({ r, piste, loop: null, s: 0, v: 0, i, beam });
    });
    this.src = this.crew.map(() => ({ x: 0, y: 0, z: 0, level: 0, kind: 'prop', r: 150 }));
    for (const s of this.src) ambience.sources.push(s);
    dots.sources.push((d) => this.lights(d));
    this.apply(true);
  }

  /** Verkehr und Fußgänger nach der Uhr; Einstellung = Stand am Mittag. */
  apply(first = false) {
    const h = this.dayNight.hour;
    const cars = Math.round((0.22 + 1.02 * carsAt(h)) * 20) / 20;
    const people = Math.round((0.16 + 0.9 * peopleAt(h)) * (1 - 0.35 * (this.npcs.acts.rain || 0)) * 20) / 20;
    this.traffic.setScale(cars);
    this.npcs.setScale(people);
    if (first) { this.traffic.soft = false; this.npcs.soft = false; }
    this.night = groomersRun(h);
    this.closed = !liftsRun(h);
  }

  update(dt) {
    this.t -= dt;
    if (this.t <= 0) {
      this.t = CHECK;
      this.apply();
    }
    this.liftHours(dt);
    this.groomers(dt);
  }

  seen(x, y, z, r = 6) {
    _s.center.set(x, y + 2, z);
    _s.radius = r;
    return this.frustum.intersectsSphere(_s);
  }

  // ---------------------------------------------------------------- Lifte

  /** Nachts stehen die Lifte. Kommt jemand an die Station, läuft der Lift für ihn wieder an. */
  liftHours(dt) {
    const p = this.player.position;
    let running = false;
    for (const L of this.lines) {
      let want = 1;
      if (this.closed && this.carCtl.state !== 'lift') {
        want = 0;
        for (const F of L.frames) if (Math.hypot(p.x - F.x, p.z - F.z) < 38 && Math.abs(p.y - F.y) < 12) want = 1;
        if (want && !this.told.has(L)) {
          this.told.add(L);
          if (this.carCtl.state === 'foot' || this.carCtl.state === 'ski') this.survival.flash('Nachtbetrieb – der Lift läuft für dich an', 3);
        }
      } else if (!this.closed) this.told.clear();
      // sanft anlaufen und ausrollen
      L.run = clamp(L.run + Math.sign(want - L.run) * dt * (want ? 0.45 : 0.16), 0, 1);
      if (!this.closed) L.empty = false;
      else if (!L.empty && Math.hypot(this.camera.position.x - L.cx, this.camera.position.z - L.cz) - L.rad > 160) L.empty = true; // Fahrgäste sind längst oben
      if (L.run > 0.2) running = true;
    }
    this.ambience.liftsOff = !running;
  }

  // ---------------------------------------------------------------- Pistenraupen

  groomers(dt) {
    const cam = this.camera;
    let any = this.night;
    for (const c of this.crew) any ||= !!c.r.auto;
    if (!any) return;
    this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.m);
    const nightK = this.dayNight.night || 0;
    this.beamMat.opacity = Math.min(1, nightK * 1.3) * 0.75;
    this.crew.forEach((c, i) => {
      const r = c.r;
      const S = this.src[i];
      if (this.rides.active === r) { r.auto = false; c.off = true; } // jemand fährt selbst
      const d = Math.hypot(r.x - cam.position.x, r.z - cam.position.z);
      if (!r.auto) {
        S.level = 0;
        c.beam.visible = this.rides.active === r && nightK > 0.05;
        // Schicht beginnt, sobald niemand hinsieht
        if (this.night && this.rides.active !== r && !c.lock && (d > 420 || !this.seen(r.x, r.y, r.z)) && d > 45) this.start(c);
        return;
      }
      if (!this.night && (d > 420 || !this.seen(r.x, r.y, r.z)) && d > 45) { this.home(c); return; }
      this.drive(c, dt, d);
      S.x = r.x; S.y = r.y + 1; S.z = r.z;
      S.level = 0.5 + (c.v / GROOM_SPEED) * 0.35;
      c.beam.visible = nightK > 0.05;
    });
  }

  start(c) {
    c.loop ||= groomLoop(c.piste);
    // nächste Stelle der Runde
    let best = 0;
    let bd = Infinity;
    c.loop.pts.forEach(([x, z], k) => {
      const d = Math.hypot(x - c.r.x, z - c.r.z);
      if (d < bd) { bd = d; best = k; }
    });
    const [x, z] = c.loop.pts[best];
    if (bd > 60 && this.seen(x, this.world.groundHeightAt(x, z), z) && Math.hypot(x - this.camera.position.x, z - this.camera.position.z) < 420) return; // würde im Bild auftauchen
    c.s = c.loop.cum[best];
    c.v = GROOM_SPEED * 0.6;
    c.off = false;
    c.r.auto = true;
    c.r.speed = 0;
    c.r.slip = 0;
    c.r.air = false;
    this.pose(c, true);
  }

  home(c) {
    const r = c.r;
    r.auto = false;
    r.x = r.home.x;
    r.z = r.home.z;
    r.heading = r.home.rot;
    r.speed = 0;
    r.steer = 0;
    r.y = this.world.groundHeightAt(r.x, r.z);
    r.ground(0, true);
    r.updateCollider();
    r.place();
    c.beam.visible = false;
  }

  at(loop, s, out) {
    s = ((s % loop.len) + loop.len) % loop.len;
    // Stücke sind fast gleich lang: Index schätzen und nachziehen
    let i = Math.min(loop.n - 1, Math.floor((s / loop.len) * loop.n));
    while (i > 0 && loop.cum[i] > s) i--;
    while (i < loop.n - 1 && loop.cum[i + 1] < s) i++;
    const a = loop.pts[i];
    const b = loop.pts[(i + 1) % loop.n];
    const t = (s - loop.cum[i]) / (loop.cum[i + 1] - loop.cum[i] || 1);
    out.x = a[0] + (b[0] - a[0]) * t;
    out.z = a[1] + (b[1] - a[1]) * t;
    return out;
  }

  pose(c, snap, dt = 0) {
    const r = c.r;
    const p = this.at(c.loop, c.s, _a);
    const x = p.x;
    const z = p.z;
    const f = this.at(c.loop, c.s + 5, _b);
    const want = Math.atan2(f.x - x, f.z - z);
    let diff = want - r.heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    r.heading += snap ? diff : diff * Math.min(1, dt * 2.2);
    r.x = x;
    r.z = z;
    const y = r.ground(dt, snap);
    r.y = snap ? y : r.y + (y - r.y) * Math.min(1, dt * 12);
    r.updateCollider();
    r.place();
  }

  drive(c, dt, d) {
    const r = c.r;
    // steht jemand (oder etwas) im Weg?
    let want = GROOM_SPEED;
    const fx = Math.sin(r.heading);
    const fz = Math.cos(r.heading);
    const block = (x, z, reach) => {
      const lz = (x - r.x) * fx + (z - r.z) * fz;
      const lx = (x - r.x) * fz - (z - r.z) * fx;
      return lz > 0 && lz < reach && Math.abs(lx) < 4;
    };
    const p = this.player.position;
    if (d < 200 && Math.abs(p.y - r.y) < 5 && block(p.x, p.z, 13)) want = 0;
    for (const o of this.crew) if (o.i < c.i && o.r.auto && block(o.r.x, o.r.z, 16)) want = 0;
    c.v += clamp(want - c.v, -6 * dt, 1.5 * dt);
    c.s += c.v * dt;
    if (c.s > c.loop.len) c.s -= c.loop.len;
    if (d > NEAR) {
      // weit weg: nur die Lage für die Lichter
      const q = this.at(c.loop, c.s, _a);
      r.x = q.x;
      r.z = q.z;
      r.y = this.world.groundHeightAt(q.x, q.z);
      const f = this.at(c.loop, c.s + 5, _b);
      r.heading = Math.atan2(f.x - r.x, f.z - r.z);
      return;
    }
    const h0 = r.heading;
    this.pose(c, false, dt);
    const turn = dt > 0 ? Math.atan2(Math.sin(r.heading - h0), Math.cos(r.heading - h0)) * r.dims.hw * 0.75 : 0;
    r.trackL += c.v * dt - turn;
    r.trackR += c.v * dt + turn;
  }

  /** Scheinwerfer, Dachstrahler, Rücklichter und zwei gelbe Rundumleuchten je Raupe. */
  lights(d) {
    const k = Math.min(1, (this.dayNight.night || 0) * 1.4);
    if (k < 0.04) return;
    const t = this.dayNight.time || 0;
    for (const c of this.crew) {
      const r = c.r;
      if (!r.auto && this.rides.active !== r) continue;
      const fx = Math.sin(r.heading);
      const fz = Math.cos(r.heading);
      const sp = Math.sin(r.pitch);
      const put = (lx, ly, lz, R, G, B, s) => d.add(r.x + lx * fz + lz * fx, r.y + ly + lz * sp, r.z - lx * fx + lz * fz, R * k, G * k, B * k, s);
      for (const s of [-1, 1]) {
        put(s * 0.72, 0.95, 2.45, 1, 0.92, 0.72, 1.1);
        put(s * 0.6, 3.05, 1.9, 0.9, 0.85, 0.72, 1.15);
        put(s * 0.95, 1.5, -2.45, 0.9, 0.06, 0.05, 0.7);
        const f = Math.max(0, Math.sin(t * 7 + c.i * 2 + s)) ** 3;
        put(s * 0.85, 3.2, 0.1, 1.4 * f, 0.6 * f, 0.05 * f, 1.7);
      }
    }
  }
}

const _a = { x: 0, z: 0 };
const _b = { x: 0, z: 0 };
const _s = new THREE.Sphere();
