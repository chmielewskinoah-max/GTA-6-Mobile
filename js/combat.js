// Treffer- und Schadenssystem (allgemein, für spätere Mitspieler vorbereitet).
//
// Alles, was getroffen werden kann, meldet sich als Trefferziel an:
//   combat.add({ kind, id, test(S) → t (0..1) oder -1, hit(info) })
// test prüft die Strecke S (Start ax/ay/az, Richtung dx/dy/dz = Ende − Start) gegen die eigene
// Form und darf S.part (Körperteil o. Ä.) und S.ref (das getroffene Objekt) setzen. hit bekommt
// den Treffer: { dmg, x, y, z, dx, dy, dz (Schussrichtung), part, ref, force, weapon, source,
// sx, sz (Standort des Schützen) }.
// Passanten melden sich einzeln an, der Verkehr als ein Ziel für alle Autos, der Spieler als eines.
// Ein Mitspieler würde später genauso ein Ziel (und eine source) sein.
//
// Heat zählt Straftaten mit – noch ohne Polizei und ohne Anzeige; hier kann später ein
// Fahndungslevel andocken.

import { falloff } from './weapons.js';

const CHUNK = 40;        // lange Schüsse in Stücken prüfen (kleinere Rasterbereiche)
const _S = { ax: 0, ay: 0, az: 0, dx: 0, dy: 0, dz: 0, len: 1, part: null, ref: null };

// ---------------------------------------------------------------- Formen

/** Senkrechter Zylinder (Mitte x/z, Radius r, Höhe y0..y1): Anteil t oder -1. */
export function segCylinder(S, x, z, r, y0, y1) {
  // waagerecht: |a + t·d − c|² = r²
  const ox = S.ax - x;
  const oz = S.az - z;
  const A = S.dx * S.dx + S.dz * S.dz;
  const B = ox * S.dx + oz * S.dz;
  const C = ox * ox + oz * oz - r * r;
  let t0;
  let t1;
  if (A < 1e-9) {
    if (C > 0) return -1;
    t0 = 0;
    t1 = 1;
  } else {
    const disc = B * B - A * C;
    if (disc < 0) return -1;
    const q = Math.sqrt(disc);
    t0 = (-B - q) / A;
    t1 = (-B + q) / A;
  }
  // senkrecht: y0..y1
  if (Math.abs(S.dy) < 1e-9) {
    if (S.ay < y0 || S.ay > y1) return -1;
  } else {
    let u0 = (y0 - S.ay) / S.dy;
    let u1 = (y1 - S.ay) / S.dy;
    if (u0 > u1) [u0, u1] = [u1, u0];
    if (u0 > t0) t0 = u0;
    if (u1 < t1) t1 = u1;
  }
  if (t0 > t1 || t1 < 0 || t0 > 1) return -1;
  return Math.max(0, t0);
}

/** Kugel: Anteil t oder -1. */
export function segSphere(S, x, y, z, r) {
  const ox = S.ax - x;
  const oy = S.ay - y;
  const oz = S.az - z;
  const A = S.dx * S.dx + S.dy * S.dy + S.dz * S.dz;
  const B = ox * S.dx + oy * S.dy + oz * S.dz;
  const C = ox * ox + oy * oy + oz * oz - r * r;
  const disc = B * B - A * C;
  if (disc < 0 || A < 1e-9) return -1;
  const t = (-B - Math.sqrt(disc)) / A;
  if (t > 1) return -1;
  if (t < 0) return C <= 0 ? 0 : -1;
  return t;
}

/** Gedrehter Quader (Mitte x/z, Drehung heading, halbe Breite hw (lokal x), halbe Länge hl (lokal z), Höhe y0..y1). */
export function segBox(S, x, z, heading, hw, hl, y0, y1) {
  const cs = Math.cos(heading);
  const sn = Math.sin(heading);
  const rx = S.ax - x;
  const rz = S.az - z;
  // in Autokoordinaten (x links, z vorne)
  const ox = rx * cs - rz * sn;
  const oz = rx * sn + rz * cs;
  const ddx = S.dx * cs - S.dz * sn;
  const ddz = S.dx * sn + S.dz * cs;
  let t0 = 0;
  let t1 = 1;
  const axis = (o, d, mn, mx) => {
    if (Math.abs(d) < 1e-9) return o >= mn && o <= mx;
    let a = (mn - o) / d;
    let b = (mx - o) / d;
    if (a > b) [a, b] = [b, a];
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    return t0 <= t1;
  };
  if (!axis(ox, ddx, -hw, hw) || !axis(S.ay, S.dy, y0, y1) || !axis(oz, ddz, -hl, hl)) return -1;
  return t0;
}

// ---------------------------------------------------------------- Straftaten (Fahndung später)

const CRIMES = { shots: 2, hurt: 6, kill: 18, car: 3 };
const LEVELS = [8, 25, 50, 75, 95]; // ab diesen Werten 1 … 5 Sterne

export class Heat {
  constructor() {
    this.value = 0;
    this.level = 0;
    this.quiet = 0;          // Sekunden ohne neue Straftat
    this.last = null;        // { crime, x, z }
    this.listeners = new Set(); // (level, value, crime) → später: Polizei, Sterne-Anzeige
  }

  /** Straftat melden (crime: 'shots' | 'hurt' | 'kill' | 'car'). */
  report(crime, x, z) {
    this.value = Math.min(100, this.value + (CRIMES[crime] ?? 1));
    this.quiet = 0;
    this.last = { crime, x, z };
    this.sync(crime);
  }

  update(dt) {
    if (this.value <= 0) return;
    this.quiet += dt;
    if (this.quiet > 20) {
      this.value = Math.max(0, this.value - dt * 1.5);
      this.sync(null);
    }
  }

  sync(crime) {
    let lv = 0;
    while (lv < LEVELS.length && this.value >= LEVELS[lv]) lv++;
    if (lv !== this.level || crime) {
      this.level = lv;
      for (const fn of this.listeners) fn(lv, this.value, crime);
    }
  }

  reset() {
    this.value = 0;
    this.quiet = 0;
    this.sync(null);
  }
}

// ---------------------------------------------------------------- Trefferprüfung

export class Combat {
  constructor({ world, fx }) {
    this.world = world;
    this.fx = fx;
    this.targets = new Set();
    this.heat = new Heat();
    this.onImpact = null; // (R, weapon) → Effekte am Einschlag (setzt die Waffen-Steuerung)
    // Ergebnis der letzten Prüfung (wird wiederverwendet)
    this.R = { hit: false, t: 1, x: 0, y: 0, z: 0, dist: 0, kind: null, target: null, part: null, ref: null, collider: null };
    // Kugeln gehen durch Baumkronen und alles, was nicht fest ist
    this.skipSoft = (c) => c.solid === false;
  }

  /** Trefferziel anmelden / abmelden. */
  add(target) {
    this.targets.add(target);
    return target;
  }

  remove(target) {
    if (target) this.targets.delete(target);
  }

  /**
   * Erster Treffer auf der Strecke a → b: Trefferziele, Hindernisse (Gebäude, Bäume, Masten …),
   * Gelände und Wasser. skip: Trefferziel, das nicht zählt (der Schütze selbst).
   */
  trace(ax, ay, az, bx, by, bz, skip = null) {
    const R = this.R;
    const S = _S;
    S.ax = ax; S.ay = ay; S.az = az;
    S.dx = bx - ax; S.dy = by - ay; S.dz = bz - az;
    S.len = Math.hypot(S.dx, S.dy, S.dz) || 1e-6;
    let best = 1;
    let kind = null;
    let target = null;
    let part = null;
    let ref = null;
    let collider = null;

    // 1) Trefferziele (Personen, Autos …)
    for (const tg of this.targets) {
      if (tg === skip || tg.off) continue;
      S.part = null;
      S.ref = null;
      const t = tg.test(S);
      if (t >= 0 && t < best) {
        best = t;
        kind = tg.kind;
        target = tg;
        part = S.part;
        ref = S.ref;
      }
    }

    // 2) Hindernisse – in Stücken, damit lange Schüsse nicht riesige Rasterbereiche absuchen
    const w = this.world;
    const n = Math.max(1, Math.ceil(S.len / CHUNK));
    for (let k = 0; k < n; k++) {
      const u0 = k / n;
      if (u0 >= best) break;
      const u1 = Math.min(best, (k + 1) / n);
      const c = w.segmentHit(ax + S.dx * u0, ay + S.dy * u0, az + S.dz * u0, ax + S.dx * u1, ay + S.dy * u1, az + S.dz * u1, this.skipSoft);
      if (c) {
        const t = u0 + w.segHit.t * (u1 - u0);
        if (t < best) {
          best = t;
          kind = 'world';
          target = null;
          part = null;
          ref = null;
          collider = c;
        }
        break;
      }
    }

    // 3) Gelände (Boden, Gehweg, Dächer zählen über die Bodenhöhe): in Schritten abtasten,
    // je weiter über dem Boden, desto größer der Schritt
    const gt = this.groundHit(S, best);
    if (gt >= 0 && gt < best) {
      best = gt;
      kind = 'ground';
      target = null;
      part = null;
      ref = null;
      collider = null;
    }

    R.hit = kind !== null;
    R.t = best;
    R.x = ax + S.dx * best;
    R.y = ay + S.dy * best;
    R.z = az + S.dz * best;
    R.dist = S.len * best;
    R.kind = kind;
    R.target = target;
    R.part = part;
    R.ref = ref;
    R.collider = collider;
    if (kind === 'ground' && w.waterDepthAt && w.waterDepthAt(R.x, R.z, R.y + 0.2) > 0.08) R.kind = 'water';
    return R;
  }

  /** Anteil t, an dem die Strecke unter den Boden taucht, oder -1. */
  groundHit(S, maxT) {
    const w = this.world;
    let t = 0;
    let prevT = 0;
    let prevAbove = Infinity;
    for (let i = 0; i < 260 && t <= maxT; i++) {
      const x = S.ax + S.dx * t;
      const y = S.ay + S.dy * t;
      const z = S.az + S.dz * t;
      const g = w.groundHeightAt(x, z, y + 0.05);
      const above = y - g;
      if (above <= 0) {
        if (i === 0) return -1; // Start schon unter der Fläche (z. B. im Raum): nicht werten
        // zwischen dem letzten Punkt darüber und diesem eingrenzen
        let lo = prevT;
        let hi = t;
        for (let k = 0; k < 6; k++) {
          const m = (lo + hi) / 2;
          const my = S.ay + S.dy * m;
          if (my - w.groundHeightAt(S.ax + S.dx * m, S.az + S.dz * m, my + 0.05) <= 0) hi = m;
          else lo = m;
        }
        void prevAbove;
        return hi;
      }
      prevT = t;
      prevAbove = above;
      // Schrittweite: halbe Höhe über dem Boden, mindestens 0,6 m, höchstens 12 m
      const step = Math.min(12, Math.max(0.6, above * 0.5));
      if (t >= maxT) break;
      t = Math.min(maxT, t + step / S.len);
    }
    return -1;
  }

  /**
   * Ein Schuss (eine Kugel). o: { ax, ay, az (Start), dx, dy, dz (Richtung, normiert), range,
   * dmg, force, weapon, source (Trefferziel des Schützen), sx, sz }.
   * Wendet den Schaden an und gibt das Ergebnis zurück.
   */
  shoot(o) {
    const R = this.trace(o.ax, o.ay, o.az, o.ax + o.dx * o.range, o.ay + o.dy * o.range, o.az + o.dz * o.range, o.source);
    if (R.target) {
      const dmg = o.dmg * (o.weapon ? falloff(o.weapon, R.dist) : 1);
      R.target.hit({
        dmg, x: R.x, y: R.y, z: R.z, dx: o.dx, dy: o.dy, dz: o.dz, part: R.part, ref: R.ref,
        force: o.force ?? 1, weapon: o.weapon, source: o.source, sx: o.sx ?? o.ax, sz: o.sz ?? o.az,
      });
    }
    if (R.hit) this.fx?.bulletImpact?.(R.x, R.y, R.z, o.dx, o.dy, o.dz, this.surface(R));
    this.onImpact?.(R, o);
    return R;
  }

  /** Oberfläche am Einschlag (für die Effekte). */
  surface(R) {
    if (R.kind === 'npc' || R.kind === 'player') return 'flesh';
    if (R.kind === 'car' || R.kind === 'water') return R.kind === 'car' ? 'metal' : 'water';
    if (R.kind === 'world') {
      const c = R.collider;
      if (c.plane || c.metal) return 'metal';
      if (!c.cam && c.camPush) return 'wood'; // Baumstamm
      return 'stone';
    }
    const w = this.world;
    if (w.snowAt && w.snowAt(R.x, R.z).snow > 0.35) return 'snow';
    return Math.abs(R.x) < 330 && Math.abs(R.z) < 330 ? 'stone' : 'dirt';
  }

  update(dt) {
    this.heat.update(dt);
  }
}
