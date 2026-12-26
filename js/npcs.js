import * as THREE from 'three';
import { BLOCK, ROAD, HALF_BLOCKS } from './world.js';
import { NEU } from './city/flag.js';
import { nearCity } from './city/plan.js';
import { buildTemplate, instantiate, animateRig, randomSpec } from './character.js';
import { mulberry32 } from './textures.js';
import * as Rag from './ragdoll.js';
import { segCylinder, segSphere } from './combat.js';
import { Acts } from './npcacts.js';

// Passanten, die auf den Gehwegen um die Blöcke laufen und an den
// Zebrastreifen die Straße überqueren. Im Umland laufen sie auf Wegen
// (Gehwege an den Straßen, Runden um Tankstelle, Diner, Hof, Flugplatz).

export const MAX_NPCS = 40;
const TEMPLATE_COUNT = 18;          // verschiedene Outfits (halb Männer, halb Frauen)
const RING = (BLOCK - ROAD) / 2 - 1.9; // Abstand des Laufwegs von der Blockmitte
const SPAWN_MIN = 28;
const SPAWN_MAX = 85;
const DESPAWN = 115;
const NPC_RADIUS = 0.3;
const ROUTE_STEP = 4;      // Wege im Umland werden in höchstens so lange Stücke geteilt
const ROUTE_SPACING = 22;  // im Umland höchstens ein Passant pro so viel Meter Weg in der Nähe
const MIN_GAP = 3.5;       // Mindestabstand beim Einsetzen

// Ecken eines Blocks (Vorzeichen), im Uhrzeigersinn von oben gesehen
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const cornerIndex = (sx, sz) => CORNERS.findIndex(([a, b]) => a === sx && b === sz);
const CITY_LIMIT = HALF_BLOCKS * BLOCK + ROAD / 2;
const _Y = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();
const outsideCity = (x, z) => NEU ? !nearCity(x, z, 14) : Math.max(Math.abs(x), Math.abs(z)) > CITY_LIMIT + 20;
const BODY_H = 1.98;       // Größe einer Figur (bei Maßstab 1), Kopf ab HEAD_Y, Beine bis LEGS_Y
const HEAD_Y = 1.66;
const LEGS_Y = 0.86;
const SHOT_LIE = 22;       // erschossene Passanten liegen so lange, bevor sie versinken
const MAX_BODIES = 10;     // mehr Tote auf einmal: die ältesten versinken früher
let targetId = 0;

export class NpcManager {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.walks = world.city?.walks || null; // Gehwege der neuen Stadt (city/walk.js)
    this.rand = mulberry32(4242);
    this.templates = [];
    for (let i = 0; i < TEMPLATE_COUNT; i++) {
      this.templates.push(buildTemplate(randomSpec(this.rand, i % 2 ? 'f' : 'm')));
    }
    this.npcs = [];
    this.base = 0;      // Einstellung
    this.scale = 1;     // Tageszeit (daily.js)
    this.soft = false;  // weniger nötig: nur außer Sicht entfernen
    this.target = 0;
    this.acts = new Acts(this, world, scene);
    this.frustum = new THREE.Frustum();
    this.projScreen = new THREE.Matrix4();
    this.firstFill = true;
    // Wege im Umland: geschlossene Runden laufen sie im Kreis, offene hin und zurück
    this.routes = (world.walkRoutes || []).map((raw) => {
      const a = raw[0];
      const b = raw[raw.length - 1];
      // fein unterteilen, damit Passanten überall auf dem Weg starten können (nicht nur an Ecken)
      const pts = [raw[0]];
      for (let k = 1; k < raw.length; k++) {
        const [x0, z0] = raw[k - 1];
        const [x1, z1] = raw[k];
        const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / ROUTE_STEP));
        for (let q = 1; q <= steps; q++) pts.push([x0 + ((x1 - x0) * q) / steps, z0 + ((z1 - z0) * q) / steps]);
      }
      return { pts, closed: Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5 };
    });
    this.nearRoute = [];
    this.nearLen = 0;
    this.nearTimer = 0;
    this.combat = null; // Treffer-System (combat.js): jeder Passant ist ein Trefferziel
    this.onShot = null; // (npc, info, killed) → z. B. Straftat melden
  }

  /** Treffer-System anschließen: alle Passanten (auch künftige) melden sich als Ziel an. */
  setCombat(combat) {
    this.combat = combat;
    for (const n of this.npcs) this.track(n);
  }

  /** Passant als Trefferziel anmelden. */
  track(npc) {
    if (!this.combat) return;
    if (!npc.target) {
      npc.target = {
        kind: 'npc', id: `npc${++targetId}`, npc,
        test: (S) => this.testShot(npc, S),
        hit: (info) => this.shot(npc, info),
      };
    }
    this.combat.add(npc.target);
  }

  /** Strecke gegen den Körper: Anteil t oder -1 (setzt S.part: head | body | legs). */
  testShot(npc, S) {
    if (npc.dead) return -1; // Kugeln gehen durch Tote hindurch
    const obj = npc.obj;
    const rd = obj.userData.rd;
    if (rd && rd.c) {
      // fliegt durch die Luft oder liegt: Rumpf als Kugel um den Schwerpunkt
      const t = segSphere(S, rd.c.x, rd.c.y, rd.c.z, 0.5);
      if (t >= 0) S.part = 'body';
      return t;
    }
    const p = obj.position;
    const s = obj.scale.y;
    const t = segCylinder(S, p.x, p.z, 0.32, p.y, p.y + BODY_H * s);
    if (t < 0) return -1;
    const y = S.ay + S.dy * t - p.y;
    S.part = y > HEAD_Y * s ? 'head' : y < LEGS_Y * s ? 'legs' : 'body';
    return t;
  }

  /**
   * Von einer Kugel getroffen. info: { dmg, x, y, z (Trefferpunkt), dx, dy, dz (Schussrichtung),
   * part, force, sx, sz (Schütze) }. Taumelt und flieht – oder fällt tot um.
   */
  shot(npc, info) {
    if (npc.dead) return 0;
    const mul = info.part === 'head' ? 3 : info.part === 'legs' ? 0.65 : 1;
    const dmg = info.dmg * mul;
    npc.hp = (npc.hp ?? 100) - dmg;
    const killed = npc.hp <= 0;
    this.fx?.bloodHit?.(info.x, info.y, info.z, info.dx, info.dy, info.dz, Math.min(1.5, dmg / 40));
    let dx = info.dx;
    let dz = info.dz;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    npc.fromX = info.sx;
    npc.fromZ = info.sz;
    const force = info.force ?? 1;
    // von vorne getroffen: kippt nach hinten (Überschlag negativ), von hinten nach vorne
    const facing = Math.sin(npc.heading) * dx + Math.cos(npc.heading) * dz;
    if (killed) {
      const v = 0.6 + force * 0.6;
      this.throwBody(npc, dx * v, 0.4 + force * 0.25, dz * v, (facing > 0 ? 1 : -1) * (1.4 + Math.random() * 0.8 + force * 0.4), 3, true, (Math.random() - 0.5) * 2.5);
      npc.shotDead = true;
      this.bodyLimit();
    } else if (npc.state === 'rag') {
      // liegt schon / fliegt: nur ein kleiner Stoß
      const rd = npc.obj.userData.rd;
      if (rd && rd.v && rd.phase === 'fly') {
        rd.v.x += dx * force * 0.5;
        rd.v.z += dz * force * 0.5;
      }
    } else if (dmg * force >= 40) {
      // schwerer Treffer (Schrot aus der Nähe, Gewehr): umgeworfen, steht wieder auf und flieht
      const v = 1 + force * 0.7;
      this.throwBody(npc, dx * v, 0.8, dz * v, (facing > 0 ? 1 : -1) * (1.8 + force * 0.4), 1.6 + Math.random());
    } else {
      // taumeln: kurzer Ruck im Oberkörper, ein Stück zurück, dann weglaufen
      const k = Math.min(1, 0.35 + (dmg * force) / 45);
      const r = npc.rig;
      r.upper.rotation.x += (facing > 0 ? 0.55 : -0.55) * k;
      r.upper.rotation.y += (Math.random() - 0.5) * 0.8 * k;
      r.head.rotation.x = (facing > 0 ? 0.3 : -0.3) * k;
      npc.stagT = 0.32 + 0.2 * k;
      npc.stagX = dx * (0.9 + force) * k;
      npc.stagZ = dz * (0.9 + force) * k;
      npc.curSpeed = 0;
      this.scare(npc, info.sx, info.sz, 7 + Math.random() * 4, true);
    }
    this.onShot?.(npc, info, killed);
    return dmg;
  }

  /** Schüsse in der Nähe: alle im Umkreis r um (x, z) fliehen vom Schützen (fromX, fromZ) weg. */
  panic(x, z, r, fromX, fromZ) {
    const r2 = r * r;
    for (const n of this.npcs) {
      if (n.dead || n.state === 'rag') continue;
      const p = n.obj.position;
      const dx = p.x - x;
      const dz = p.z - z;
      if (dx * dx + dz * dz > r2) continue;
      this.scare(n, fromX, fromZ, 6 + this.rand() * 5, true);
    }
  }

  /** Zu viele Tote auf einmal: die ältesten versinken früher. */
  bodyLimit() {
    const dead = this.npcs.filter((n) => n.dead);
    if (dead.length <= MAX_BODIES) return;
    dead.sort((a, b) => (b.deadT || 0) - (a.deadT || 0));
    for (let i = 0; i < dead.length - MAX_BODIES; i++) dead[i].sinkNow = true;
  }

  /** Wegpunkte in Reichweite des Spielers (alle paar Augenblicke neu gesammelt). */
  updateNearRoutes(pp, dt) {
    this.nearTimer -= dt;
    if (this.nearTimer > 0) return;
    this.nearTimer = 1;
    const list = [];
    const R2 = (SPAWN_MAX + 10) ** 2;
    let len = 0;
    for (const route of this.routes) {
      const P = route.pts;
      for (let i = 0; i < P.length - 1; i++) {
        const dx = P[i][0] - pp.x;
        const dz = P[i][1] - pp.z;
        if (dx * dx + dz * dz >= R2) continue;
        list.push({ route, i });
        len += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
      }
    }
    this.nearRoute = list;
    this.nearLen = len;
  }

  /** Steht dort schon jemand? */
  crowded(x, z) {
    for (const n of this.npcs) {
      const p = n.obj.position;
      if (Math.abs(p.x - x) < MIN_GAP && Math.abs(p.z - z) < MIN_GAP && Math.hypot(p.x - x, p.z - z) < MIN_GAP) return true;
    }
    return false;
  }

  /** Wie viele Passanten gerade sinnvoll sind (im Umland nach Weglänge in der Nähe begrenzt). */
  capFor(pp) {
    if (!outsideCity(pp.x, pp.z)) return this.target;
    return Math.min(this.target, Math.floor(this.nearLen / ROUTE_SPACING));
  }

  /** Startpunkt auf einem Weg im Umland. */
  randomRoutePoint(playerPos, requireHidden) {
    const list = this.nearRoute;
    if (!list.length) return null;
    const r = this.rand;
    let best = null;
    for (let tries = 0; tries < 16; tries++) {
      const { route, i } = list[(r() * list.length) | 0];
      // zufällige Stelle auf dem Wegstück i → i+1
      const [x0, z0] = route.pts[i];
      const [x1, z1] = route.pts[i + 1];
      const u = r();
      const x = x0 + (x1 - x0) * u;
      const z = z0 + (z1 - z0) * u;
      const d = Math.hypot(x - playerPos.x, z - playerPos.z);
      if (d < (requireHidden ? SPAWN_MIN : 6) || d > SPAWN_MAX) continue;
      if (this.crowded(x, z)) continue;
      const cand = { route, i, x, z, between: true };
      if (!requireHidden || !this.frustum.containsPoint(new THREE.Vector3(x, this.world.groundHeightAt(x, z) + 1, z))) return cand;
      best = best || cand;
    }
    return best;
  }

  /**
   * Passant auf einen Weg setzen (Richtung zufällig, leicht seitlich versetzt).
   * between = Startpunkt liegt zwischen Wegpunkt i und i+1.
   */
  joinRoute(npc, route, i, between = false) {
    const n = route.pts.length;
    npc.route = route;
    npc.ro = (this.rand() - 0.5) * 0.9;
    npc.rdir = this.rand() < 0.5 ? 1 : -1;
    if (between) {
      const next = npc.rdir > 0 ? i + 1 : i;
      npc.ri = route.closed ? next % (n - 1) : next;
      npc.state = 'walk';
      this.setRouteTarget(npc);
      return;
    }
    if (!route.closed && (i + npc.rdir < 0 || i + npc.rdir >= n)) npc.rdir = -npc.rdir;
    npc.ri = route.closed ? (i + npc.rdir + n - 1) % (n - 1) : i + npc.rdir;
    npc.state = 'walk';
    this.setRouteTarget(npc);
  }

  setRouteTarget(npc) {
    const pts = npc.route.pts;
    const n = pts.length;
    const [x, z] = pts[npc.ri];
    // Richtung des Wegs an diesem Punkt → seitlicher Versatz
    const a = pts[Math.max(0, npc.ri - 1)];
    const b = pts[Math.min(n - 1, npc.ri + 1)];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    npc.tx = x - (dz / l) * npc.ro;
    npc.tz = z + (dx / l) * npc.ro;
  }

  /** Nächsten Wegpunkt ansteuern; am Ende eines offenen Wegs umdrehen (manchmal kurz stehen bleiben). */
  onRoutePointReached(npc) {
    const route = npc.route;
    const n = route.pts.length;
    if (route.closed) {
      npc.ri = (npc.ri + npc.rdir + (n - 1)) % (n - 1);
    } else {
      const ni = npc.ri + npc.rdir;
      if (ni < 0 || ni >= n) {
        npc.rdir = -npc.rdir;
        npc.state = 'idle';
        npc.timer = 1 + this.rand() * 3;
        return;
      }
      npc.ri = ni;
    }
    if (this.rand() < 0.03) {
      npc.state = 'idle';
      npc.timer = 1.5 + this.rand() * 2.5;
      return;
    }
    this.setRouteTarget(npc);
  }

  /** Startpunkt: im Umland auf Wegen, in der Stadt auf den Gehweg-Runden. */
  pickSpot(playerPos, camera, requireHidden) {
    const outside = outsideCity(playerPos.x, playerPos.z);
    if (this.nearRoute.length && (outside || this.rand() < 0.2)) {
      const p = this.randomRoutePoint(playerPos, requireHidden);
      if (p) return p;
    }
    return this.randomRingPoint(playerPos, camera, requireHidden) || (outside ? null : this.randomRoutePoint(playerPos, requireHidden));
  }

  /** 0 = aus, 1 = maximale Anzahl */
  setDensity(d) {
    this.base = THREE.MathUtils.clamp(d, 0, 1);
    this.soft = false;
    this.retarget();
  }

  /** Tageszeit: 1 = so viele wie eingestellt. */
  setScale(f) {
    if (f === this.scale) return;
    this.scale = f;
    this.soft = true;
    this.retarget();
  }

  retarget() {
    this.target = Math.min(MAX_NPCS, Math.round(this.base * MAX_NPCS * this.scale));
  }

  get count() {
    return this.npcs.length;
  }

  // ---------- Spawnen ----------

  randomRingPoint(playerPos, camera, requireHidden) {
    const r = this.rand;
    let best = null;
    if (this.walks) {
      for (let tries = 0; tries < 48; tries++) {
        const q = this.walks.pick(playerPos.x, playerPos.z, SPAWN_MAX, r);
        if (!q) continue;
        const d = Math.hypot(q.x - playerPos.x, q.z - playerPos.z);
        if (d < (requireHidden ? SPAWN_MIN : 6) || d > SPAWN_MAX || this.crowded(q.x, q.z)) continue;
        const e = (r() - 0.5) * 1.1;
        const [nx, nz] = q.ring.n[q.i];
        const c = { ring: q.ring, wi: q.i, e, x: q.x + nx * e, z: q.z + nz * e };
        if (!requireHidden || !this.frustum.containsPoint(_v.set(c.x, this.world.groundHeightAt(c.x, c.z) + 1, c.z))) return c;
        best = best || c;
      }
      return best;
    }
    for (let tries = 0; tries < 24; tries++) {
      const bi = Math.floor(playerPos.x / BLOCK + (r() - 0.5) * 4);
      const bj = Math.floor(playerPos.z / BLOCK + (r() - 0.5) * 4);
      if (bi < -HALF_BLOCKS || bi >= HALF_BLOCKS || bj < -HALF_BLOCKS || bj >= HALF_BLOCKS) continue;
      const e = RING + (r() - 0.5) * 0.9;
      const side = (r() * 4) | 0;
      const t = r() * 2 - 1;
      const [ax, az] = CORNERS[side];
      const [bx2, bz2] = CORNERS[(side + 1) % 4];
      const cx = (bi + 0.5) * BLOCK;
      const cz = (bj + 0.5) * BLOCK;
      // Punkt auf der Kante zwischen Ecke side und side+1
      const f = (t + 1) / 2;
      const x = cx + e * (ax + (bx2 - ax) * f);
      const z = cz + e * (az + (bz2 - az) * f);
      const d = Math.hypot(x - playerPos.x, z - playerPos.z);
      const min = requireHidden ? SPAWN_MIN : 6;
      if (d < min || d > SPAWN_MAX) continue;
      if (this.crowded(x, z)) continue;
      const candidate = { bi, bj, e, x, z, side };
      if (!requireHidden) return candidate;
      const visible = this.frustum.containsPoint(new THREE.Vector3(x, 1, z));
      if (!visible) return candidate;
      best = best || candidate;
    }
    return best;
  }

  spawn(playerPos, camera, requireHidden) {
    const spot = this.pickSpot(playerPos, camera, requireHidden);
    if (!spot) return null;
    const template = this.templates[(this.rand() * this.templates.length) | 0];
    const rig = instantiate(template);
    rig.root.rotation.order = 'YXZ'; // erst drehen, dann (beim Hinfallen) kippen
    const dir = this.rand() < 0.5 ? 1 : -1;
    const npc = {
      rig,
      obj: rig.root,
      bi: spot.bi,
      bj: spot.bj,
      e: spot.e,
      dir,
      // Ziel-Ecke: bei Laufrichtung +1 die nächste Ecke, sonst die aktuelle Kante rückwärts
      corner: dir === 1 ? (spot.side + 1) % 4 : spot.side,
      state: 'walk',
      timer: 0,
      tx: 0,
      tz: 0,
      speed: 1.05 + this.rand() * 0.55,
      curSpeed: 0,
      heading: 0,
    };
    if (spot.route) this.joinRoute(npc, spot.route, spot.i, spot.between);
    else if (spot.ring) this.joinWalk(npc, spot);
    else this.setTargetToCorner(npc);
    npc.obj.position.set(spot.x, this.world.groundHeightAt(spot.x, spot.z), spot.z);
    npc.heading = Math.atan2(npc.tx - spot.x, npc.tz - spot.z);
    npc.obj.rotation.y = npc.heading;
    npc.phone = this.rand() < 0.14;
    this.scene.add(npc.obj);
    this.npcs.push(npc);
    this.track(npc);
    this.trySeat(npc, playerPos, requireHidden);
    return npc;
  }

  /**
   * Figur für eine kleine Szene (scenes.js) an eine feste Stelle setzen. Sie zählt nicht zur
   * eingestellten Passantenzahl, solange `staff` gesetzt ist; danach läuft sie als Passant weiter.
   */
  place(x, z, heading, act, template = null) {
    const rig = instantiate(template || this.templates[(Math.random() * this.templates.length) | 0]);
    rig.root.rotation.order = 'YXZ';
    const npc = {
      rig, obj: rig.root, bi: 0, bj: 0, e: RING, dir: 1, corner: 0, state: 'act', timer: 0, tx: x, tz: z,
      speed: 1.05 + Math.random() * 0.5, curSpeed: 0, heading, staff: true, act: { ph: Math.random() * 9, t: 1e9, ...act },
    };
    npc.obj.position.set(x, this.world.groundHeightAt(x, z), z);
    npc.obj.rotation.set(0, heading, 0);
    this.scene.add(npc.obj);
    this.npcs.push(npc);
    this.track(npc);
    this.acts.animate(npc, 1, true);
    return npc;
  }

  /** Manche sitzen gleich auf einer Bank oder warten an der Haltestelle. */
  trySeat(npc, pp, hidden) {
    if (this.rand() > 0.45 || this.acts.full) return;
    const s = this.acts.pickSeat(pp, hidden ? this.frustum : null, hidden ? 20 : 5, SPAWN_MAX);
    if (s) this.acts.sit(npc, s);
  }

  relocate(npc, playerPos, camera) {
    const spot = this.pickSpot(playerPos, camera, true);
    if (!spot) return false;
    if (npc.dead) return false; // Tote werden nicht neu eingesetzt, sondern entfernt
    npc.state = 'walk';
    npc.via = null;
    this.resetBody(npc);
    if (spot.route) {
      this.joinRoute(npc, spot.route, spot.i, spot.between);
    } else if (spot.ring) {
      npc.route = null;
      this.joinWalk(npc, spot);
    } else {
      npc.route = null;
      npc.bi = spot.bi;
      npc.bj = spot.bj;
      npc.e = spot.e;
      npc.corner = npc.dir === 1 ? (spot.side + 1) % 4 : spot.side;
      this.setTargetToCorner(npc);
    }
    npc.obj.position.set(spot.x, this.world.groundHeightAt(spot.x, spot.z), spot.z);
    this.trySeat(npc, playerPos, true);
    return true;
  }

  /** Passant von einer beliebigen Stelle aus zurück auf den nächsten Gehweg-Rundweg schicken. */
  rejoin(npc) {
    const pos = npc.obj.position;
    if (npc.route || outsideCity(pos.x, pos.z)) {
      // nächster Wegpunkt im Umland
      let best = null;
      let bestD = 90;
      for (const route of npc.route ? [npc.route] : this.routes) {
        route.pts.forEach(([x, z], i) => {
          const d = Math.hypot(x - pos.x, z - pos.z);
          if (d < bestD) { bestD = d; best = { route, i }; }
        });
      }
      if (best) {
        this.joinRoute(npc, best.route, best.i);
        npc.ri = best.i;
        this.setRouteTarget(npc);
      } else {
        npc.state = 'idle'; // weit weg von allen Wegen: stehen bleiben, bis er außer Sicht neu eingesetzt wird
        npc.timer = 1e9;
        npc.stranded = true;
      }
      return;
    }
    npc.route = null;
    if (this.walks) {
      const q = this.walks.near(pos.x, pos.z, 90);
      npc.state = 'walk';
      if (q) this.joinWalk(npc, { ring: q.ring, wi: q.i, e: npc.e });
      else { npc.state = 'idle'; npc.timer = 1e9; npc.stranded = true; }
      return;
    }
    npc.bi = THREE.MathUtils.clamp(Math.floor(pos.x / BLOCK), -HALF_BLOCKS, HALF_BLOCKS - 1);
    npc.bj = THREE.MathUtils.clamp(Math.floor(pos.z / BLOCK), -HALF_BLOCKS, HALF_BLOCKS - 1);
    npc.e = RING;
    let best = 0;
    let bestD = Infinity;
    CORNERS.forEach(([sx, sz], i) => {
      const d = Math.hypot((npc.bi + 0.5) * BLOCK + sx * RING - pos.x, (npc.bj + 0.5) * BLOCK + sz * RING - pos.z);
      if (d < bestD) { bestD = d; best = i; }
    });
    npc.corner = best;
    npc.state = 'walk';
    this.setTargetToCorner(npc);
  }

  /** Neuer Passant an einer bestimmten Stelle (z. B. aus dem Auto gezogener Fahrer). */
  spawnAt(x, z, heading, y = Infinity) {
    const template = this.templates[(this.rand() * this.templates.length) | 0];
    const rig = instantiate(template);
    rig.root.rotation.order = 'YXZ';
    const npc = {
      rig, obj: rig.root, bi: 0, bj: 0, e: RING, dir: 1, corner: 0, state: 'walk',
      timer: 0, tx: x, tz: z, speed: 1.05 + this.rand() * 0.55, curSpeed: 0, heading,
    };
    npc.obj.position.set(x, this.world.groundHeightAt(x, z, y), z);
    npc.obj.rotation.y = heading;
    this.scene.add(npc.obj);
    this.npcs.push(npc);
    this.track(npc);
    return npc;
  }

  /** Umgestoßen (rausgezogen, angerempelt): fällt nach hinten weg vom Punkt from, steht auf und flieht. */
  knock(npc, fromX, fromZ, strength = 3) {
    if (npc.dead) return;
    const pos = npc.obj.position;
    let ax = pos.x - fromX;
    let az = pos.z - fromZ;
    const l = Math.hypot(ax, az) || 1;
    ax /= l;
    az /= l;
    npc.heading = Math.atan2(-ax, -az); // schaut zum Auslöser, fällt also rückwärts davon weg
    const v = Math.min(strength * 0.45, 5);
    this.throwBody(npc, ax * v, 1.2 + Math.min(strength, 8) * 0.12, az * v, -(2.2 + strength * 0.25), 1.4 + Math.min(strength, 10) * 0.08);
    npc.fromX = fromX;
    npc.fromZ = fromZ;
  }

  /**
   * Von einem Auto erfasst. vx/vz: Geschwindigkeit des Autos (Welt), speed: Betrag.
   * Gibt den Schaden zurück. Hart überfahren = tot.
   */
  hit(npc, carX, carZ, vx, vz, speed) {
    if (npc.dead) return 0;
    const pos = npc.obj.position;
    const rd = npc.obj.userData.rd;
    const down = Rag.lying(rd);
    if (speed < 2.5 && !down) { this.scare(npc, carX, carZ); return 0; }
    if (rd && rd.hitCool > 0) return 0;
    // Schaden: liegend überrollt ist schlimm, sonst wächst er stark mit dem Tempo
    const dmg = down ? (speed > 3 ? 22 + speed * 5 : 0) : 1.6 * Math.pow(Math.max(0, speed - 2), 1.6);
    npc.hp = (npc.hp ?? 100) - dmg;
    const dead = npc.hp <= 0;
    // Wurfrichtung: mit dem Auto mit, etwas zur Seite (je nach Trefferpunkt), nach oben
    let sx = pos.x - carX;
    let sz = pos.z - carZ;
    const sl = Math.hypot(sx, sz) || 1;
    sx /= sl;
    sz /= sl;
    const fwd = Math.min(1, speed / 14);
    const throwV = down ? speed * 0.25 : speed * (0.55 + 0.3 * fwd);
    const dx = (vx / (speed || 1)) * (1 - 0.3) + sx * 0.3;
    const dz = (vz / (speed || 1)) * (1 - 0.3) + sz * 0.3;
    const facing = Math.sin(npc.heading) * dx + Math.cos(npc.heading) * dz; // > 0: von hinten getroffen
    const up = down ? 0.5 : Math.min(7.5, 1.3 + speed * 0.38);
    const spin = (facing > 0 ? 1 : -1) * (down ? 1 : 2.5 + speed * 0.45);
    npc.fromX = carX;
    npc.fromZ = carZ;
    this.throwBody(npc, dx * throwV, up, dz * throwV, spin, 1.5 + dmg * 0.035, dead, (Math.random() - 0.5) * speed * 0.4);
    npc.obj.userData.rd.hitCool = 0.45;
    return dmg;
  }

  /** Körper fliegen lassen (Ragdoll). */
  throwBody(npc, vx, vy, vz, spin, lieTime, dead = false, axial = 0) {
    const rd = Rag.launch(npc.obj, npc.rig, npc.heading, { vx, vy, vz, spin, axial, dead });
    rd.lieFor = lieTime;
    npc.state = 'rag';
    npc.curSpeed = 0;
    npc.rig.lookYaw = 0;
    if (dead && !npc.dead) this.kill(npc);
  }

  /** Stirbt: bleibt liegen, nach ein paar Sekunden versinkt er und verschwindet. */
  kill(npc) {
    npc.dead = true;
    npc.hp = 0;
    npc.deadT = 0;
    npc.blood = false;
    const rd = npc.obj.userData.rd;
    if (rd) rd.dead = true;
  }

  resetBody(npc) {
    Rag.clear(npc.obj, npc.rig);
    npc.obj.quaternion.setFromAxisAngle(_Y, npc.heading);
    npc.getUp = false;
    npc.hp = 100;
    npc.dead = false;
    npc.shotDead = false;
    npc.sinkNow = false;
    npc.stagT = 0;
  }

  /**
   * Erschreckt: rennt eine Weile von from weg. time: wie lange (sonst 3–5 s);
   * renew: auch wer schon flieht, läuft erneut (länger, vom neuen Auslöser weg).
   */
  scare(npc, fromX, fromZ, time = 0, renew = false) {
    if (npc.state === 'rag' || npc.dead) return;
    if (npc.state === 'flee' && !renew) return;
    npc.timer = Math.max(npc.state === 'flee' ? npc.timer : 0, time || 3 + this.rand() * 2);
    npc.state = 'flee';
    npc.panic = time > 0;
    npc.fromX = fromX;
    npc.fromZ = fromZ;
    npc.rig.lookYaw = 0;
    npc.via = null;
    npc.act = null; // aufgescheucht: Bank, Gespräch oder Arbeit ist vorbei
  }

  remove(npc) {
    npc.gone = true;
    this.combat?.remove(npc.target);
    this.scene.remove(npc.obj);
    npc.obj.skeleton.dispose();
    this.npcs.splice(this.npcs.indexOf(npc), 1);
  }

  // ---------- Gehwege der neuen Stadt: Runde (ring), Zielpunkt (wi), seitlicher Versatz (e)

  /** Auf einen Gehweg setzen: Abschnitt spot.wi, Ziel ist sein Ende in Laufrichtung. */
  joinWalk(npc, spot) {
    npc.ring = spot.ring;
    npc.e = THREE.MathUtils.clamp(spot.e, -0.6, 0.6);
    npc.wi = npc.dir > 0 ? (spot.wi + 1) % npc.ring.P.length : spot.wi;
    npc.fromLink = false;
    this.aimWalk(npc);
  }

  aimWalk(npc) {
    const p = npc.ring.P[npc.wi];
    const n = npc.ring.n[npc.wi];
    npc.tx = p[0] + n[0] * npc.e;
    npc.tz = p[1] + n[1] * npc.e;
  }

  /** nächster Punkt der Runde; an offenen Enden (Stadtrand) umkehren */
  nextWalk(npc) {
    const n = npc.ring.P.length;
    let i = npc.wi + npc.dir;
    if (npc.ring.closed) i = (i + n) % n;
    else if (i < 0 || i >= n) { npc.dir = -npc.dir; i = npc.wi + npc.dir; }
    npc.wi = i;
    npc.state = 'walk';
    this.aimWalk(npc);
  }

  /** Punkt erreicht: weiter, kurz stehen bleiben oder am Übergang die Straße überqueren. */
  onWalkPoint(npc) {
    const l = npc.ring.link.get(npc.wi);
    if (l && !npc.fromLink) {
      const r = this.rand();
      if (r < 0.12) {
        npc.state = 'idle';
        npc.timer = 1.5 + this.rand() * 3;
        return;
      }
      if (r < 0.4) {
        npc.ring = l.ring;
        npc.wi = l.i;
        npc.fromLink = true;
        npc.state = 'cross';
        this.aimWalk(npc);
        return;
      }
    }
    if (npc.state === 'cross') npc.dir = this.rand() < 0.5 ? 1 : -1; // drüben links oder rechts weiter
    npc.fromLink = false;
    this.nextWalk(npc);
  }

  setTargetToCorner(npc) {
    const [sx, sz] = CORNERS[npc.corner];
    npc.tx = (npc.bi + 0.5) * BLOCK + sx * npc.e;
    npc.tz = (npc.bj + 0.5) * BLOCK + sz * npc.e;
  }

  /** An einer Ecke angekommen: weiterlaufen, warten oder Straße überqueren. */
  onCornerReached(npc) {
    const r = this.rand();
    if (r < 0.12) {
      npc.state = 'idle';
      npc.timer = 1.5 + this.rand() * 3;
      return;
    }
    const [sx, sz] = CORNERS[npc.corner];
    if (r < 0.42) {
      // Straße überqueren: entweder in x- oder in z-Richtung zum Nachbarblock
      const alongX = this.rand() < 0.5;
      const nbi = npc.bi + (alongX ? sx : 0);
      const nbj = npc.bj + (alongX ? 0 : sz);
      if (nbi >= -HALF_BLOCKS && nbi < HALF_BLOCKS && nbj >= -HALF_BLOCKS && nbj < HALF_BLOCKS) {
        npc.bi = nbi;
        npc.bj = nbj;
        npc.corner = cornerIndex(alongX ? -sx : sx, alongX ? sz : -sz);
        this.setTargetToCorner(npc);
        npc.state = 'cross';
        return;
      }
    }
    npc.corner = (npc.corner + npc.dir + 4) % 4;
    this.setTargetToCorner(npc);
    npc.state = 'walk';
  }

  // ---------- Update ----------

  update(dt, player, camera, driving = false) {
    this.projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreen);
    const pp = player.position;
    this.updateNearRoutes(pp, dt);
    this.acts.tick(dt, pp, camera);

    // Anzahl an Zielwert anpassen (pro Frame nur wenige, um Ruckler zu vermeiden).
    // Tote zählen nicht mit: für sie kommen sofort neue Passanten (außer Sicht) nach.
    const cap = this.capFor(pp);
    let deadN = 0;
    for (const n of this.npcs) if (n.dead || n.staff) deadN++;
    let budget = this.firstFill ? MAX_NPCS : 2;
    while (this.npcs.length - deadN < cap && budget-- > 0) {
      if (!this.spawn(pp, camera, !this.firstFill)) break;
    }
    if (this.npcs.length - deadN >= cap) this.firstFill = false;
    while (this.npcs.length - deadN > this.target) {
      // die am weitesten entfernten (Lebenden) zuerst entfernen
      let far = null;
      let farD = -1;
      for (const n of this.npcs) {
        if (n.dead || n.staff) continue;
        const d = n.obj.position.distanceToSquared(pp);
        if (this.soft && d < 80 * 80 && this.frustum.containsPoint(n.obj.position)) continue; // nicht vor den Augen verschwinden
        if (this.soft && d < 25 * 25) continue;
        if (d > farD) { farD = d; far = n; }
      }
      if (!far) break;
      this.remove(far);
    }

    let excess = this.npcs.length - deadN - cap;
    let gone = null;
    for (const npc of this.npcs) {
      const pos = npc.obj.position;
      const dist = Math.hypot(pos.x - pp.x, pos.z - pp.z);
      if (npc.dead && dist > DESPAWN) { (gone ||= []).push(npc); continue; }
      if (npc.staff && dist > DESPAWN) continue; // räumt scenes.js auf
      if (dist > DESPAWN || (npc.stranded && dist > SPAWN_MIN && !this.frustum.containsPoint(pos))) {
        npc.stranded = false;
        // im Umland zu viele: nicht neu einsetzen, sondern still entfernen
        if (excess > 0) {
          excess--;
          (gone ||= []).push(npc);
          continue;
        }
        if (!this.relocate(npc, pp, camera) && dist > DESPAWN) npc.stranded = true;
        continue;
      }

      let wantSpeed = 0;
      if (npc.state === 'rag') {
        if (this.updateBody(npc, dt, dist)) (gone ||= []).push(npc);
        continue;
      }
      if (npc.state === 'act' && !(npc.stagT > 0)) {
        this.acts.step(npc, dt, pp, dist);
        continue;
      }
      if (npc.state === 'flee') {
        npc.timer -= dt;
        const desired = Math.atan2(pos.x - npc.fromX, pos.z - npc.fromZ);
        let diff = desired - npc.heading;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        npc.heading += diff * (1 - Math.exp(-5 * dt));
        wantSpeed = npc.panic ? 5.2 : 4.4;
        if (npc.timer <= 0) {
          npc.panic = false;
          this.rejoin(npc);
        }
      } else if (npc.state === 'idle') {
        npc.timer -= dt;
        npc.rig.lookYaw = Math.sin(npc.timer * 0.8) * 0.6;
        if (npc.timer <= 0) {
          npc.rig.lookYaw = 0;
          npc.state = 'walk';
          if (npc.route) {
            this.setRouteTarget(npc);
          } else if (npc.ring) this.nextWalk(npc);
          else {
            npc.corner = (npc.corner + npc.dir + 4) % 4;
            this.setTargetToCorner(npc);
          }
        }
      } else {
        const via = npc.via;
        const dx = (via ? via[0][0] : npc.tx) - pos.x;
        const dz = (via ? via[0][1] : npc.tz) - pos.z;
        const d = Math.hypot(dx, dz);
        if (d < (npc.route ? 0.5 : 0.25)) {
          if (via) {
            via.shift();
            if (!via.length) npc.via = null;
          } else if (npc.route) this.onRoutePointReached(npc);
          else if (npc.ring) this.onWalkPoint(npc);
          else this.onCornerReached(npc);
        } else {
          wantSpeed = npc.state === 'cross' ? npc.speed * 1.15 : npc.speed;
          if (this.acts.rain > 0.3 && !npc.umb) wantSpeed *= 1.5; // ohne Schirm schnell weiter
          const desired = Math.atan2(dx, dz);
          let diff = desired - npc.heading;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          npc.heading += diff * (1 - Math.exp(-8 * dt));
        }
      }

      // Spieler im Weg? Ausweichen und kurz abbremsen
      const px = pos.x - pp.x;
      const pz = pos.z - pp.z;
      const minD = NPC_RADIUS + 0.35;
      if (!driving && dist < minD && dist > 1e-4) {
        pos.x = pp.x + (px / dist) * minD;
        pos.z = pp.z + (pz / dist) * minD;
        wantSpeed *= 0.3;
      }

      // getroffen: kurz taumeln (ein Stück zurück, nicht laufen)
      if (npc.stagT > 0) {
        npc.stagT -= dt;
        wantSpeed = 0;
        const k = Math.max(0, npc.stagT) * 3;
        pos.x += npc.stagX * k * dt;
        pos.z += npc.stagZ * k * dt;
      }
      npc.curSpeed += (wantSpeed - npc.curSpeed) * (1 - Math.exp(-6 * dt));
      pos.x += Math.sin(npc.heading) * npc.curSpeed * dt;
      pos.z += Math.cos(npc.heading) * npc.curSpeed * dt;
      // nicht in Gebäude, Palmen oder Laternen geschoben werden
      if (dist < 60) {
        pos.y += 0.3;
        this.world.resolveCollisions(pos, NPC_RADIUS, 1.6);
        pos.y -= 0.3;
      }
      const g = this.world.groundHeightAt(pos.x, pos.z, pos.y + 0.5);
      pos.y += (g - pos.y) * Math.min(1, dt * 20);
      npc.obj.rotation.y = npc.heading;

      // weit entfernte Figuren nicht animieren (spart Rechenzeit)
      if (dist < 70) {
        animateRig(npc.rig, dt, npc.curSpeed, true);
        this.acts.overlay(npc, dt);
      }
    }
    if (gone) for (const npc of gone) this.remove(npc);
    this.acts.shade(dt, this.npcs, pp);
  }

  /** Liegt / fliegt / steht auf. Gibt true zurück, wenn der Passant (tot) entfernt werden soll. */
  updateBody(npc, dt, dist) {
    const obj = npc.obj;
    const rd = obj.userData.rd;
    if (rd) {
      if (rd.hitCool > 0) rd.hitCool -= dt;
      const phase = Rag.step(obj, npc.rig, dt, this.world, rd.lieFor ?? 1.6);
      if (phase === 'done') {
        npc.heading = obj.rotation.y;
        npc.state = 'walk';
        npc.hp = Math.min(100, (npc.hp ?? 100) + 30);
        this.scare(npc, npc.fromX ?? obj.position.x, npc.fromZ ?? obj.position.z);
        return false;
      }
      // im Flug durch die Luft: Blut erst, wenn er liegt
      if (npc.dead && phase === 'dead') {
        npc.deadT += dt;
        if (!npc.blood && this.fx) {
          npc.blood = true;
          const c = rd.c;
          this.fx.blood(c.x, this.world.groundHeightAt(c.x, c.z, c.y + 0.5), c.z, 1.1, 14);
        }
        // nach ein paar Sekunden langsam im Boden versinken und verschwinden
        // (Erschossene bleiben länger liegen, außer es liegen schon zu viele herum)
        const lie = npc.sinkNow ? 0 : npc.shotDead ? SHOT_LIE : 8;
        if (npc.deadT > lie) {
          rd.sink = (rd.sink || 0) + dt * 0.3;
          npc.sinkT = (npc.sinkT || 0) + dt;
        }
        if (npc.sinkT > 1.5) return true;
      }
    } else if (npc.dead) {
      return true;
    }
    void dist;
    return false;
  }
}
