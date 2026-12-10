import * as THREE from 'three';

// Heuballen: lose Rundballen mit einfacher Starrkörper-Physik.
// Langsam angeschoben rollen sie (quer zur Achse) bzw. rutschen kurz (längs zur Achse),
// schnell getroffen heben sie ab, überschlagen sich und kullern aus. Sie stoßen sich
// gegenseitig an, prallen von Wänden und Autos ab, werden von Explosionen weggeschleudert
// und schlafen wieder ein, sobald sie still liegen (dann kosten sie nichts).

const G = 14;              // Schwerkraft (etwas kräftiger als echt – wirkt im Spiel besser)
const MASS = 250;          // kg
const CELL = 8;
const E_CAR = 0.25;        // Abprall Auto ↔ Ballen
const ROLL_RES = 2.2;      // Rollwiderstand auf Wiese/Stoppeln (m/s²) …
const ROLL_DRAG = 0.04;    // … plus Holpern bei hohem Tempo (· v², m/s² pro (m/s)²)
const SLIDE = 5;           // Rutschen längs der Achse / stehender Ballen (m/s²)
const HAY = 0xd8bb68;
const UP = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);
const rnd = Math.random;
const key = (i, j) => i * 100003 + j;

const _a = new THREE.Vector3();
const _a2 = new THREE.Vector3();
const _t = new THREE.Vector3();
const _u = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _vc = { x: 0, z: 0 };
const _n = { x: 0, z: 0 };
const _near1 = [];
const _near2 = [];
const _near3 = [];

/** Rundballen-Geometrie: Achse = lokale x-Achse, Länge 1, Radius 1. Streifen zeigen das Rollen. */
function baleGeometry() {
  const g = new THREE.CylinderGeometry(1, 1, 1, 20, 1).toNonIndexed();
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color(HAY);
  const dark = new THREE.Color(0xb39550);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    if (Math.abs(nor.getY(i)) > 0.9) {
      // Stirnseite: innen dunkler (aufgewickelt)
      const r = Math.hypot(x, z);
      tmp.copy(dark).lerp(c, 0.5 + 0.5 * r).multiplyScalar(1.08);
    } else {
      // Mantel: breite helle/dunkle Bahnen – so sieht man das Rollen
      const ang = Math.atan2(z, x);
      tmp.copy(c).multiplyScalar(0.84 + 0.16 * (0.5 + 0.5 * Math.cos(ang * 3)));
    }
    col[i * 3] = tmp.r;
    col[i * 3 + 1] = tmp.g;
    col[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  g.rotateZ(Math.PI / 2);
  return g;
}

const approach0 = (v, d) => (v > d ? v - d : v < -d ? v + d : 0);

export class Bales {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.awake = [];
    this.grid = new Map();
    this.mesh = null;
    this.fx = null;
    this.traffic = null;
    this.ground = () => 0;
    this.water = () => 0;
    this.resolve = null;
    this.dirty = false;
  }

  /** Ballen eintragen: Mittelpunkt am Boden (x, gy, z), Achse um rot gedreht, Radius R, halbe Länge H. */
  add(x, gy, z, rot, R, H) {
    const b = {
      idx: this.list.length, R, H, I: 0.5 * MASS * R * R,
      p: new THREE.Vector3(x, gy + R, z), v: new THREE.Vector3(), w: new THREE.Vector3(),
      q: new THREE.Quaternion().setFromAxisAngle(UP, rot),
      home: null, awake: false, rest: 0, support: false, stand: false, onCar: false, cell: 0, slam: 0,
    };
    b.home = { p: b.p.clone(), q: b.q.clone() };
    this.list.push(b);
    this.insert(b);
    return b;
  }

  init({ groundHeightAt, waterDepthAt, resolveCollisions }) {
    this.ground = groundHeightAt;
    this.water = waterDepthAt || (() => 0);
    this.resolve = resolveCollisions;
  }

  build() {
    if (!this.list.length) return;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const mesh = new THREE.InstancedMesh(baleGeometry(), mat, this.list.length);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh = mesh;
    for (const b of this.list) this.write(b);
    this.scene.add(mesh);
  }

  write(b) {
    this.mesh.setMatrixAt(b.idx, _m.compose(b.p, b.q, _s.set(b.H * 2, b.R, b.R)));
    this.dirty = true;
  }

  // ---------------------------------------------------------------- Raster

  insert(b) {
    const k = key(Math.floor(b.p.x / CELL), Math.floor(b.p.z / CELL));
    b.cell = k;
    if (!this.grid.has(k)) this.grid.set(k, []);
    this.grid.get(k).push(b);
  }

  regrid(b) {
    const k = key(Math.floor(b.p.x / CELL), Math.floor(b.p.z / CELL));
    if (k === b.cell) return;
    const old = this.grid.get(b.cell);
    const i = old.indexOf(b);
    if (i >= 0) old.splice(i, 1);
    this.insert(b);
  }

  /** Ballen, deren Mittelpunkt höchstens r (+ Ballengröße) von (x, z) entfernt sein kann */
  near(x, z, r, out) {
    out.length = 0;
    const i0 = Math.floor((x - r - 1) / CELL);
    const i1 = Math.floor((x + r + 1) / CELL);
    const j0 = Math.floor((z - r - 1) / CELL);
    const j1 = Math.floor((z + r + 1) / CELL);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const l = this.grid.get(key(i, j));
        if (l) for (const b of l) out.push(b);
      }
    }
    return out;
  }

  // ---------------------------------------------------------------- Form

  axis(b, out) {
    return out.copy(X).applyQuaternion(b.q);
  }

  /** halbe Höhe des Ballens bei Achsrichtung a */
  ext(b, ay) {
    const s = Math.abs(ay);
    return b.H * s + b.R * Math.sqrt(Math.max(0, 1 - s * s));
  }

  /** Abstand des Ballen-Umrisses (von oben gesehen) zum Punkt; _n = Richtung vom Ballen zum Punkt. */
  dist2D(b, a, x, z) {
    const dx = x - b.p.x;
    const dz = z - b.p.z;
    const ah = Math.hypot(a.x, a.z);
    if (ah < 0.35) {
      // steht auf der Stirnseite: Kreis
      const d = Math.hypot(dx, dz) || 1e-6;
      _n.x = dx / d;
      _n.z = dz / d;
      return d - b.R;
    }
    const ux = a.x / ah;
    const uz = a.z / ah;
    const hl = b.H * ah + b.R * Math.abs(a.y);
    const hw = b.R;
    const lx = dx * ux + dz * uz;
    const lz = -dx * uz + dz * ux;
    const cx = Math.max(-hl, Math.min(hl, lx));
    const cz = Math.max(-hw, Math.min(hw, lz));
    let ex = lx - cx;
    let ez = lz - cz;
    let d = Math.hypot(ex, ez);
    if (d < 1e-6) {
      // Punkt im Umriss: kürzester Weg hinaus
      const px = hl - Math.abs(lx);
      const pz = hw - Math.abs(lz);
      if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; d = -px; } else { ex = 0; ez = Math.sign(lz) || 1; d = -pz; }
      _n.x = ex * ux - ez * uz;
      _n.z = ex * uz + ez * ux;
      return d;
    }
    _n.x = (ex * ux - ez * uz) / d;
    _n.z = (ex * uz + ez * ux) / d;
    return d;
  }

  /** Ausdehnung in Richtung u (Stützfunktion des Zylinders) */
  support(b, a, u) {
    const c = Math.abs(u.dot(a));
    return b.H * c + b.R * Math.sqrt(Math.max(0, 1 - c * c));
  }

  wake(b) {
    b.rest = 0;
    if (b.awake) return;
    b.awake = true;
    this.awake.push(b);
    // Ballen, die obendrauf liegen, fallen mit
    for (const o of this.near(b.p.x, b.p.z, 1.6, _near3)) {
      if (!o.awake && o.p.y > b.p.y + 0.6 && Math.hypot(o.p.x - b.p.x, o.p.z - b.p.z) < 1.6) {
        o.awake = true;
        o.rest = 0;
        this.awake.push(o);
      }
    }
  }

  // ---------------------------------------------------------------- Auto ↔ Ballen

  /**
   * Auto (Kreis um p mit Radius r) trifft Ballen: Kraftstoß mit Masse und Hebelarm.
   * KI-Autos (feste Spur, keine eigene Stoßphysik) schieben den Ballen nur weg.
   */
  sweepCar(c, p, r, traffic, ai = false) {
    const cand = this.near(p.x, p.z, r + 1, _near1);
    if (!cand.length) return;
    const cy = c.y || 0;
    for (const b of cand) {
      const a = this.axis(b, _a);
      const ey = this.ext(b, a.y);
      if (b.p.y - ey > cy + 1.35 || b.p.y + ey < cy + 0.05) continue;
      let pen = r - this.dist2D(b, a, p.x, p.z);
      if (pen <= 0) continue;
      const nx = _n.x;
      const nz = _n.z;
      this.wake(b);
      // Kontaktpunkt an der Autohaut
      const px = p.x - nx * r;
      const pz = p.z - nz * r;
      const { m: M, I } = traffic.massOf(c);
      const rx = px - c.x;
      const rz = pz - c.z;
      const vc = traffic.pointVel(c, rx, rz, _vc);
      const vrel = (vc.x - b.v.x) * nx + (vc.z - b.v.z) * nz; // < 0: Auto fährt in den Ballen
      if (vrel < -0.05) {
        const rn = rz * nx - rx * nz;
        const k = (ai ? 0 : 1 / M + (rn * rn) / I) + 1 / MASS;
        const j = (-(1 + E_CAR) * vrel) / k;
        if (!ai) traffic.applyImpulse(c, rx, rz, j * nx, j * nz, M, I);
        const dv = j / MASS;
        b.v.x -= nx * dv;
        b.v.z -= nz * dv;
        const hard = -vrel;
        // schneller Treffer: die Stoßstange packt den Ballen unten – er hebt ab und überschlägt sich
        if (hard > 4) b.v.y = Math.max(b.v.y, (hard - 4) * 0.4 + rnd() * 0.6);
        // Drall aus dem Hebelarm (Stoß unterhalb der Mitte, seitlich versetzt) + etwas Zufall
        _t.set(px - b.p.x, cy + 0.45 - b.p.y, pz - b.p.z);
        _u.set(-nx * j, 0, -nz * j);
        _w.crossVectors(_t, _u).multiplyScalar(0.6 / b.I);
        b.w.add(_w);
        if (hard > 5) b.w.add(_w.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(hard * 0.35));
        // fürs Auto ist Heu weich: höchstens eine kleine Delle
        const sev = j / (M * (1 + E_CAR));
        if (sev > 1.5 && !ai) {
          const ev = { speed: sev * 0.7, x: px, z: pz, nx, nz, scrape: 0, source: 'prop', y: 0.5 };
          traffic.damage.impact(c, ev);
          traffic.onImpact?.(c, ev);
        }
        if (hard > 4 && this.fx) this.fx.leaves(b.p.x, b.p.y, b.p.z, Math.min(30, 6 + hard * 1.2), HAY);
      }
      // Überlappung: der Ballen weicht aus; klemmt er (Wand, Ballen dahinter), bleibt das Auto davor
      b.p.x -= nx * pen;
      b.p.z -= nz * pen;
      this.collideWorld(b, a);
      pen = r - this.dist2D(b, a, p.x, p.z);
      if (pen > 0.02 && !ai) {
        c.x += _n.x * pen;
        c.z += _n.z * pen;
        p.x += _n.x * pen;
        p.z += _n.z * pen;
      }
    }
  }

  // ---------------------------------------------------------------- Spieler zu Fuß

  /** Die Figur kann nicht durch Ballen laufen, schiebt sie aber langsam an (quer zur Achse rollen sie). */
  pushPlayer(player, dt) {
    const P = player.position;
    const cand = this.near(P.x, P.z, 1.5, _near1);
    for (const b of cand) {
      const a = this.axis(b, _a);
      const ey = this.ext(b, a.y);
      if (P.y > b.p.y + ey - 0.3 || P.y + 1.8 < b.p.y - ey) continue;
      const pen = 0.36 - this.dist2D(b, a, P.x, P.z);
      if (pen <= 0) continue;
      const nx = _n.x;
      const nz = _n.z;
      P.x += nx * pen;
      P.z += nz * pen;
      const vin = -(player.velocity.x * nx + player.velocity.z * nz);
      if (vin < 0.3) continue;
      // quer zur Achse lässt er sich gut rollen, längs kaum schieben
      const ah = Math.hypot(a.x, a.z);
      const across = ah > 0.35 ? Math.abs(nx * a.z - nz * a.x) / ah : 0;
      const target = vin * (0.15 + 0.4 * across * across);
      const cur = -(b.v.x * nx + b.v.z * nz);
      if (cur < target) {
        const add = Math.min(target - cur, dt * 6);
        this.wake(b);
        b.v.x -= nx * add;
        b.v.z -= nz * add;
      }
    }
  }

  /** Oberseite eines Ballens unter den Füßen (draufstehen), höchstens yMax; sonst -Infinity. */
  supportAt(x, z, yMax) {
    let best = -Infinity;
    for (const b of this.near(x, z, 1, _near2)) {
      const a = this.axis(b, _a);
      const top = b.p.y + this.ext(b, a.y);
      if (top > yMax || top <= best) continue;
      if (this.dist2D(b, a, x, z) > -0.1) continue;
      best = top;
    }
    return best;
  }

  // ---------------------------------------------------------------- Explosion

  blast(x, y, z, R, power = 1) {
    for (const b of this.near(x, z, R, _near2)) {
      const dx = b.p.x - x;
      const dz = b.p.z - z;
      const d = Math.hypot(dx, dz, b.p.y - y);
      if (d > R) continue;
      const k = 1 - d / R;
      const h = Math.hypot(dx, dz) || 1;
      this.wake(b);
      b.v.x += (dx / h) * k * 13 * power;
      b.v.z += (dz / h) * k * 13 * power;
      b.v.y += (3 + k * 7) * power;
      b.w.add(_w.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(k * 14 * power));
    }
  }

  // ---------------------------------------------------------------- Welt

  /** aus Wänden, Zäunen, Gebäuden schieben; Geschwindigkeit in die Wand hinein wird zum Abprall */
  collideWorld(b, a) {
    if (!this.resolve) return;
    const ey = this.ext(b, a.y);
    const ah = Math.hypot(a.x, a.z);
    const rr = ah < 0.35 ? b.R : (b.H * ah + b.R * Math.abs(a.y) + b.R) * 0.5;
    _t.set(b.p.x, b.p.y - ey + 0.15, b.p.z);
    this.resolve(_t, rr, Math.max(0.3, ey * 2 - 0.3));
    const dx = _t.x - b.p.x;
    const dz = _t.z - b.p.z;
    if (!dx && !dz) return;
    b.p.x = _t.x;
    b.p.z = _t.z;
    const l = Math.hypot(dx, dz);
    const nx = dx / l;
    const nz = dz / l;
    const vn = b.v.x * nx + b.v.z * nz;
    if (vn < 0) {
      b.v.x -= 1.3 * vn * nx;
      b.v.z -= 1.3 * vn * nz;
      if (vn < -6 && this.fx) this.fx.leaves(b.p.x, b.p.y, b.p.z, 10, HAY);
    }
  }

  /** fliegende/rollende Ballen gegen Autos: Abprall, Landung auf dem Dach */
  collideCars(b, a) {
    const T = this.traffic;
    if (!T) return null;
    let roof = null;
    const ey = this.ext(b, a.y);
    const rr = (b.R + b.H) * 0.5;
    for (const list of [T.parked, T.cars]) {
      for (const c of list) {
        if (!T.constructor.present(c)) continue;
        const dx = b.p.x - c.x;
        const dz = b.p.z - c.z;
        if (Math.abs(dx) > 4.5 || Math.abs(dz) > 4.5) continue;
        const cy = c.y || 0;
        if (b.p.y - ey > cy + 1.5 || b.p.y + ey < cy + 0.1) continue;
        const t = T.types[c.type];
        const fx = Math.sin(c.heading);
        const fz = Math.cos(c.heading);
        const lz = dx * fx + dz * fz;
        const lx = dx * fz - dz * fx;
        const hl = t.length / 2;
        const hw = t.width / 2;
        if (Math.abs(lz) > hl + rr || Math.abs(lx) > hw + rr) continue;
        // von oben: aufs Dach
        if (b.p.y - ey > cy + 0.95 && Math.abs(lz) < hl && Math.abs(lx) < hw) {
          roof = Math.max(roof ?? -Infinity, cy + 1.45);
          continue;
        }
        // seitlich: aus dem Auto schieben (kürzester Weg)
        const px = hw + rr - Math.abs(lx);
        const pz = hl + rr - Math.abs(lz);
        let nx; let nz; let pen;
        if (px < pz) { const s = Math.sign(lx) || 1; nx = fz * s; nz = -fx * s; pen = px; } else { const s = Math.sign(lz) || 1; nx = fx * s; nz = fz * s; pen = pz; }
        b.p.x += nx * pen;
        b.p.z += nz * pen;
        const cv = T.damage.velocity(c, _t);
        const vn = (b.v.x - cv.x) * nx + (b.v.z - cv.z) * nz;
        if (vn < 0) {
          b.v.x -= 1.3 * vn * nx;
          b.v.z -= 1.3 * vn * nz;
          if (vn < -5) {
            const ev = { speed: -vn * MASS / (MASS + T.massOf(c).m) * 0.6, x: b.p.x - nx * rr, z: b.p.z - nz * rr, nx: -nx, nz: -nz, scrape: 0, source: 'prop', y: 0.7 };
            T.damage.impact(c, ev);
            if (this.fx) this.fx.leaves(b.p.x, b.p.y, b.p.z, 10, HAY);
          }
        }
      }
    }
    return roof;
  }

  // ---------------------------------------------------------------- Simulation

  step(b, dt) {
    const sup = b.support;
    b.support = false;
    b.v.y -= G * dt;
    b.p.addScaledVector(b.v, dt);
    // Drehung
    const wl = b.w.length();
    if (wl > 1e-4) {
      _q.setFromAxisAngle(_w.copy(b.w).divideScalar(wl), wl * dt);
      b.q.premultiply(_q).normalize();
    }
    let a = this.axis(b, _a);
    this.collideWorld(b, a);
    const roof = this.collideCars(b, a);
    // Boden (oder Autodach)
    let g = this.ground(b.p.x, b.p.z, b.p.y);
    // auf einem Autodach schläft er nicht ein (das Auto kann wegfahren)
    b.onCar = roof !== null && roof > g;
    if (b.onCar) g = roof;
    const wd = roof === null ? this.water(b.p.x, b.p.z) : 0;
    let ey = this.ext(b, a.y);
    let onGround = false;
    if (wd > 0.4) {
      // Heu schwimmt (eine Weile)
      const surf = g + wd - b.R * 0.35;
      if (b.p.y < surf) {
        b.v.y += (surf - b.p.y) * 30 * dt;
        b.v.y *= Math.exp(-3 * dt);
      }
      const k = Math.exp(-1.2 * dt);
      b.v.x *= k;
      b.v.z *= k;
      b.w.multiplyScalar(Math.exp(-2 * dt));
      if (b.p.y - ey < g) b.p.y = g + ey;
    } else if (b.p.y - ey <= g + 0.03) {
      onGround = true;
      if (b.p.y - ey < g) b.p.y = g + ey;
      if (b.v.y < 0) {
        if (b.v.y < -3.5) {
          // Aufschlag: springt etwas, bremst, Heu staubt
          const s = -b.v.y;
          b.v.y = s * 0.28;
          b.v.x *= 0.7;
          b.v.z *= 0.7;
          b.w.multiplyScalar(0.6);
          if (this.fx && s > 5 && b.slam <= 0) {
            this.fx.leaves(b.p.x, g + 0.3, b.p.z, Math.min(24, 4 + s * 1.5), HAY);
            this.fx.dust(b.p.x, g, b.p.z, 3, 1.2);
            b.slam = 0.25;
          }
        } else b.v.y = 0;
      }
    }
    if (b.slam > 0) b.slam -= dt;
    if ((onGround || sup) && b.v.y <= 0.5) {
      // stabile Lage: auf der Rundung liegend oder auf der Stirnseite stehend
      if (b.stand && Math.abs(a.y) < 0.55) b.stand = false;
      else if (!b.stand && Math.abs(a.y) > 0.85) b.stand = true;
      if (b.stand) _a2.set(0, Math.sign(a.y) || 1, 0);
      else {
        _a2.set(a.x, 0, a.z);
        if (_a2.lengthSq() < 1e-6) _a2.set(1, 0, 0);
        _a2.normalize();
      }
      _q.setFromUnitVectors(a, _a2);
      _q2.copy(_q).multiply(b.q);
      b.q.slerp(_q2, 1 - Math.exp(-dt * 9));
      a = this.axis(b, _a);
      if (!b.stand) {
        const ux = _a2.x;
        const uz = _a2.z;
        const dx = uz;
        const dz = -ux;
        let vAx = b.v.x * ux + b.v.z * uz;
        let vRoll = b.v.x * dx + b.v.z * dz;
        // Hangabtrieb (rollender Vollzylinder: 2/3 g sin α)
        let slope = 0;
        if (onGround) {
          const gx = this.ground(b.p.x + 0.5, b.p.z, b.p.y) - this.ground(b.p.x - 0.5, b.p.z, b.p.y);
          const gz = this.ground(b.p.x, b.p.z + 0.5, b.p.y) - this.ground(b.p.x, b.p.z - 0.5, b.p.y);
          slope = -G * (2 / 3) * Math.max(-0.6, Math.min(0.6, gx * dx + gz * dz));
          if (Math.abs(slope) < ROLL_RES * 1.2 && Math.abs(vRoll) < 0.3) slope = 0;
        }
        vRoll = approach0(vRoll + slope * dt, (ROLL_RES + ROLL_DRAG * vRoll * vRoll) * dt);
        vAx = approach0(vAx, SLIDE * dt);
        b.v.x = ux * vAx + dx * vRoll;
        b.v.z = uz * vAx + dz * vRoll;
        // Rollen ohne Rutschen: Drehung um die eigene Achse, Drehen um die Hochachse klingt ab
        const wy = b.w.y * Math.exp(-5 * dt);
        b.w.copy(_a2).multiplyScalar(-vRoll / b.R);
        b.w.y += wy;
      } else {
        const k = Math.max(0, 1 - (SLIDE * dt) / (Math.hypot(b.v.x, b.v.z) || 1));
        b.v.x *= k;
        b.v.z *= k;
        b.w.set(0, b.w.y * Math.exp(-4 * dt), 0);
      }
    } else if (!onGround) {
      b.w.multiplyScalar(Math.exp(-0.15 * dt));
      // Luftwiderstand (Heu ist rau und sperrig)
      b.v.multiplyScalar(Math.max(0, 1 - 0.004 * b.v.length() * dt));
    }
    ey = this.ext(b, a.y);
    if (!Number.isFinite(b.p.x + b.p.y + b.p.z + b.q.x + b.w.x) || b.p.y < g - 6) {
      b.p.copy(b.home.p);
      b.q.copy(b.home.q);
      b.v.set(0, 0, 0);
      b.w.set(0, 0, 0);
    }
    if (b.v.lengthSq() > 3600) b.v.setLength(60);
  }

  /** Ballen untereinander: Überlappung auflösen, Schwung austauschen */
  pairs(b) {
    const a = this.axis(b, _a);
    for (const o of this.near(b.p.x, b.p.z, 2.2, _near2)) {
      if (o === b || (o.awake && o.idx < b.idx)) continue;
      _u.subVectors(o.p, b.p);
      const d = _u.length();
      if (d > 2.4 || d < 1e-5) continue;
      _u.divideScalar(d);
      const a2 = this.axis(o, _a2);
      const over = this.support(b, a, _u) + this.support(o, a2, _u) - d;
      if (over <= 0) continue;
      const vrel = (o.v.x - b.v.x) * _u.x + (o.v.y - b.v.y) * _u.y + (o.v.z - b.v.z) * _u.z;
      if (!o.awake && vrel > -0.3 && Math.abs(_u.y) < 0.5 && over < 0.03) continue;
      this.wake(o);
      if (_u.y > 0.55) {
        // o liegt auf b
        o.p.addScaledVector(_u, over);
        o.support = true;
      } else if (_u.y < -0.55) {
        b.p.addScaledVector(_u, -over);
        b.support = true;
      } else {
        b.p.addScaledVector(_u, -over * 0.5);
        o.p.addScaledVector(_u, over * 0.5);
      }
      if (vrel < 0) {
        const j = (-(1.2) * vrel) / 2;
        b.v.addScaledVector(_u, -j);
        o.v.addScaledVector(_u, j);
      }
      if (o.support && o.v.y < 0 && _u.y > 0.55) o.v.y = 0;
      if (b.support && b.v.y < 0 && _u.y < -0.55) b.v.y = 0;
    }
  }

  /** KI-Verkehr fährt ohne eigene Kollision: Ballen auf der Fahrbahn werden weggestoßen. */
  sweepAI() {
    const T = this.traffic;
    for (const c of T.cars) {
      if (!c.ai || !c.active) continue;
      if (!this.near(c.x, c.z, 3, _near2).length) continue;
      const t = T.types[c.type];
      const r = t.width * 0.48;
      const fx = Math.sin(c.heading);
      const fz = Math.cos(c.heading);
      for (const off of [t.length / 2 - r, 0, -(t.length / 2 - r)]) {
        _p.set(c.x + fx * off, (c.y || 0) + 0.5, c.z + fz * off);
        this.sweepCar(c, _p, r, T, true);
      }
    }
  }

  update(dt, player = null, onFoot = false) {
    if (!this.mesh) return;
    if (onFoot && player) this.pushPlayer(player, dt);
    if (this.traffic) this.sweepAI();
    if (this.awake.length) {
      for (let i = 0; i < this.awake.length; i++) this.step(this.awake[i], dt);
      for (let i = 0; i < this.awake.length; i++) this.pairs(this.awake[i]);
      for (let i = this.awake.length - 1; i >= 0; i--) {
        const b = this.awake[i];
        this.regrid(b);
        this.write(b);
        const still = !b.onCar && b.v.lengthSq() < 0.02 && b.w.lengthSq() < 0.1;
        b.rest = still ? b.rest + dt : 0;
        if (b.rest > 0.4) {
          b.v.set(0, 0, 0);
          b.w.set(0, 0, 0);
          b.awake = false;
          this.awake.splice(i, 1);
        }
      }
    }
    if (this.dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.dirty = false;
    }
  }
}
