import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ALPS } from './layout.js';
import { baseHeight } from './terrain.js';
import * as TX from './textures.js';
import { paint, box, cyl, place, flatQuad } from './geom.js';

// Skigebiet hinter dem Flugplatz: Gondelbahn, Sesselbahn und Schlepplift (laufen, Kabinen und
// Sessel fahren mit), Pistenmarkierungen, Skidorf mit Hotel, Skiverleih und begehbarer Almhütte,
// Gipfelrestaurant mit Terrasse, Funpark (Schanzen, Boxen, Rails, Halfpipe), Aussichtspunkt an
// der Bergstraße und abgestellte Pistenraupen. planSki() ebnet die Bauplätze und legt die Stützen
// fest, buildSki() baut alles.

const SOLID = {};
const FURN = { cam: false };

// Lift-Arten: Spurweite, Seilhöhe in der Station, Mindestabstand Seil–Boden, Stützenabstand …
const LIFT_TYPES = {
  gondola: { label: 0, gauge: 6.4, cableH: 5.4, clear: 13, span: 190, minSpan: 40, towerMin: 10, towerMax: 34, speed: 5, spacing: 34, station: 22, width: 15.4, roof: 8.6, sag: 0.012 },
  chair: { label: 1, gauge: 4.6, cableH: 3.2, clear: 8.5, span: 105, minSpan: 26, towerMin: 7.5, towerMax: 20, speed: 2.6, spacing: 15, station: 14, width: 11.4, roof: 5.6, sag: 0.01 },
  tbar: { label: 2, gauge: 3.0, cableH: 6.2, clear: 5.8, span: 48, minSpan: 16, towerMin: 6.2, towerMax: 9, speed: 2.8, spacing: 12, station: 4, width: 6, roof: 0, sag: 0.006 },
};

const PISTE_COLORS = { blue: '#1f5fd6', red: '#d62a2a', black: '#16171a', park: '#ff8a1c' };

// ---------------------------------------------------------------- Planung

/** Chalets im Dorf: [x, z, Breite, Tiefe, Geschosse, Drehung] (Giebel zeigt nach lokal +z). */
const CHALETS = [
  [-1700, 12, 11, 10, 2, Math.PI / 2], [-1664, 48, 12, 10, 2, Math.PI / 2], [-1706, 80, 10, 9, 2, Math.PI / 2],
  [-1660, 112, 12, 11, 3, Math.PI / 2], [-1708, 146, 11, 10, 2, Math.PI / 2], [-1664, 180, 10, 9, 2, Math.PI / 2],
  [-1716, 214, 12, 10, 2, Math.PI / 2], [-1762, 186, 10, 9, 2, 0], [-1650, -30, 11, 10, 2, Math.PI / 2],
  [-1690, -206, 11, 10, 2, 0], [-1652, -250, 12, 10, 3, Math.PI / 2], [-1760, 236, 10, 9, 2, 0],
  [-1640, 222, 11, 9, 2, Math.PI / 2], [-1700, -250, 10, 9, 2, 0],
];

export function planSki(net, pads) {
  const ground = (x, z) => pads.influence(x, z, net.influence(x, z, baseHeight(x, z)));
  const ski = { lifts: [], buildings: [], features: [], obstacles: [] };
  const S = ALPS.summit;
  ski.summit = pads.add({ cx: S.x, cz: S.z, hw: S.hw, hd: S.hd, y: S.y, blend: 30 });

  // ---------- Liftstationen ----------
  for (const [key, L] of Object.entries(ALPS.lifts)) {
    const T = LIFT_TYPES[key];
    const [ax, az] = L.a;
    const [bx, bz] = L.b;
    const len = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / len;
    const uz = (bz - az) / len;
    const lift = { key, T, ax, az, bx, bz, len, ux, uz, rx: -uz, rz: ux };
    // Station reicht von 6 m hinter dem Umlenkrad bis T.station in Richtung Strecke
    const mid = (T.station - 6) / 2;
    const cA = [ax + ux * mid, az + uz * mid];
    const cB = [bx - ux * mid, bz - uz * mid];
    lift.yA = ground(cA[0], cA[1]);
    lift.yB = ground(cB[0], cB[1]);
    for (const [c, y] of [[cA, lift.yA], [cB, lift.yB]]) {
      pads.add({ cx: c[0], cz: c[1], ux, uz, hw: (T.station + 6) / 2 + 3, hd: T.width / 2 + 3, y, blend: 14 });
    }
    ski.lifts.push(lift);
  }

  // ---------- Skidorf ----------
  const road = net.byName.bergstrasse;
  const endY = road.y[road.n - 1];
  ski.parkingLot = pads.add({ cx: -1752, cz: -80, hw: 36, hd: 22, y: endY, blend: 12 });
  const gondola = ski.lifts.find((l) => l.key === 'gondola');
  ski.plaza = pads.add({ cx: -1810, cz: 8, hw: 50, hd: 60, y: gondola.yA, blend: 16 });
  const addB = (b) => {
    b.y = ground(b.x, b.z);
    pads.add({ cx: b.x, cz: b.z, ux: Math.cos(b.rot), uz: -Math.sin(b.rot), hw: b.w / 2 + 3, hd: b.d / 2 + 3, y: b.y, blend: 8 });
    ski.buildings.push(b);
    return b;
  };
  for (const [x, z, w, d, floors, rot] of CHALETS) {
    if (net.nearest(x, z, Math.hypot(w, d) / 2 + 8)) continue;
    addB({ type: 'chalet', x, z, w, d, floors, rot });
  }
  ski.hotel = addB({ type: 'hotel', x: -1746, z: -150, w: 14, d: 34, rot: Math.PI });
  ski.rental = addB({ type: 'rental', x: -1828, z: -48, w: 10, d: 16, rot: 0 });
  ski.hut = addB({ type: 'hut', x: -1812, z: 100, w: 16, d: 12, rot: Math.PI });
  ski.garage = addB({ type: 'garage', x: -1806, z: -206, w: 16, d: 12, rot: Math.PI });

  // ---------- Aussichtspunkt an der Bergstraße (östlich der letzten Kehre) ----------
  {
    let best = null;
    for (let i = 0; i < road.n; i++) {
      const d = Math.hypot(road.x[i] + 1562, road.z[i] + 336);
      if (!best || d < best.d) best = { i, d };
    }
    const i = best.i;
    const tx = road.x[Math.min(road.n - 1, i + 2)] - road.x[Math.max(0, i - 2)];
    const tz = road.z[Math.min(road.n - 1, i + 2)] - road.z[Math.max(0, i - 2)];
    const tl = Math.hypot(tx, tz);
    // nach Osten (zum Tal hin)
    let ex = tz / tl;
    let ez = -tx / tl;
    if (ex < 0) { ex = -ex; ez = -ez; }
    const off = 3.8 + 0.4 + 9;
    const v = { roadX: road.x[i], roadZ: road.z[i], y: road.y[i], tx: tx / tl, tz: tz / tl, ex, ez };
    v.cx = v.roadX + ex * off;
    v.cz = v.roadZ + ez * off;
    ski.viewPad = pads.add({ cx: v.cx, cz: v.cz, ux: v.tx, uz: v.tz, hw: 22, hd: 9, y: v.y, blend: 12 });
    ski.view = v;
  }

  // ---------- Stützen (nach allen Bauplätzen, damit das Gelände stimmt) ----------
  for (const lift of ski.lifts) layoutLift(lift, ground);

  // ---------- Funpark: Schanzen, Boxen, Rails, Halfpipe (als Höhe über dem Hang) ----------
  const park = ALPS.pistes.find((p) => p.c === 'park');
  {
    const [x0, z0] = park.pts[0];
    const [x1, z1] = park.pts[1];
    const L = Math.hypot(x1 - x0, z1 - z0);
    const P = { x0, z0, ux: (x1 - x0) / L, uz: (z1 - z0) / L, L };
    P.lx = -P.uz;
    P.lz = P.ux;
    ski.park = P;
    const F = ski.features;
    for (const [s, H, ramp, table, land, w, side] of [[52, 1.6, 6, 5, 11, 3.5, 2.6], [106, 2.2, 7, 7, 14, 4, 3], [160, 2.9, 8, 9, 17, 4.5, 3.4]]) {
      F.push({ type: 'kicker', s0: s, s1: s + ramp + table + land, l0: -(w + side), l1: w + side, H, ramp, table, land, w, side });
    }
    // Boxen und Rails sind feste Hindernisse (man kann draufspringen), keine Bodenhöhe
    for (const [s, l, type] of [[78, -10, 'box'], [132, 10, 'rail'], [186, -10, 'box'], [84, 10, 'rail'], [138, -10, 'box'], [190, 10, 'rail']]) {
      ski.obstacles.push({ type, s0: s, s1: s + 7, l, H: type === 'box' ? 0.55 : 0.85, half: type === 'box' ? 0.25 : 0.06 });
    }
    F.push({ type: 'pipe', s0: 214, s1: 300, l0: -14.4, l1: 14.4 });
    // Ausdehnung zum schnellen Verwerfen
    const R = 16;
    P.box = [Math.min(x0, x1) - R, Math.max(x0, x1) + R, Math.min(z0, z1) - R, Math.max(z0, z1) + R];
  }

  /** Geräumt: Parkplatz im Dorf, Parkbucht am Aussichtspunkt. */
  ski.plowed = (x, z) => pads.dist(ski.parkingLot, x, z) <= 0 || pads.dist(ski.viewPad, x, z) <= 0;

  /** Höhe der Funpark-Elemente über dem Hang (0 = keins). */
  ski.surfaceAt = (x, z) => {
    const P = ski.park;
    const b = P.box;
    if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) return 0;
    const dx = x - P.x0;
    const dz = z - P.z0;
    const s = dx * P.ux + dz * P.uz;
    const l = dx * P.lx + dz * P.lz;
    let best = 0;
    for (const f of ski.features) {
      if (s < f.s0 || s > f.s1 || l < f.l0 || l > f.l1) continue;
      const o = featureOffset(f, s, l);
      if (o > best) best = o;
    }
    return best;
  };

  // ---------- keine Bäume auf Pisten, Lifttrassen, im Dorf, am Gipfel ----------
  const segs = [];
  for (const p of ALPS.pistes) {
    for (let k = 0; k < p.pts.length - 1; k++) segs.push({ a: p.pts[k], b: p.pts[k + 1], r: p.w + 7 });
  }
  for (const lf of ski.lifts) segs.push({ a: [lf.ax - lf.ux * 8, lf.az - lf.uz * 8], b: [lf.bx + lf.ux * 8, lf.bz + lf.uz * 8], r: lf.T.gauge / 2 + 9 });
  for (const s of segs) {
    s.x0 = Math.min(s.a[0], s.b[0]) - s.r;
    s.x1 = Math.max(s.a[0], s.b[0]) + s.r;
    s.z0 = Math.min(s.a[1], s.b[1]) - s.r;
    s.z1 = Math.max(s.a[1], s.b[1]) + s.r;
  }
  ski.pisteSegs = segs;
  ski.noTrees = (x, z) => {
    if (x > -1600) return false;
    if (x > -1870 && x < -1625 && z > -290 && z < 262) return true;
    for (const s of segs) {
      if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
      if (segDist(x, z, s.a, s.b) < s.r) return true;
    }
    return false;
  };
  return ski;
}

function segDist(x, z, a, b) {
  const vx = b[0] - a[0];
  const vz = b[1] - a[1];
  let t = ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t);
}

const sstep = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Höhe eines Funpark-Elements an (s entlang, l quer) relativ zum Hang. */
function featureOffset(f, s, l) {
  const r = s - f.s0;
  if (f.type === 'kicker') {
    let o;
    if (r < f.ramp) o = f.H * Math.pow(r / f.ramp, 1.7);
    else if (r < f.ramp + f.table) o = f.H;
    else o = f.H * Math.pow(Math.max(0, 1 - (r - f.ramp - f.table) / f.land), 1.25);
    return o * (1 - sstep(f.w, f.w + f.side, Math.abs(l)));
  }
  if (f.type === 'box' || f.type === 'rail') {
    // kleine Rampe davor (nur bei der Box)
    if (f.type === 'box' && r < 1.5) return f.H * (r / 1.5);
    return f.H;
  }
  // Halfpipe: flacher Boden 6 m, Rundung bis 4 m Höhe, 2,5 m Plattform, Außenböschung
  const d = Math.abs(l) - 3;
  let o;
  if (d <= 0) o = 0;
  else if (d < 4.9) o = 5 - Math.sqrt(25 - d * d);
  else if (d < 7.4) o = 4;
  else o = Math.max(0, 4 * (1 - (d - 7.4) / 4));
  const fade = sstep(0, 12, r) * (1 - sstep(f.s1 - f.s0 - 8, f.s1 - f.s0, r));
  return o * fade;
}

/** Stützen eines Lifts so setzen, dass das Seil überall genug Abstand zum Boden hat. */
function layoutLift(lift, ground) {
  const { T, ax, az, ux, uz, rx, rz, len } = lift;
  const g2 = T.gauge / 2;
  const gAt = (s) => {
    const x = ax + ux * s;
    const z = az + uz * s;
    return Math.max(ground(x + rx * g2, z + rz * g2), ground(x - rx * g2, z - rz * g2), ground(x, z));
  };
  const hA = lift.yA + T.cableH;
  const hB = lift.yB + T.cableH;
  const s0 = T.station;
  const s1 = len - T.station;
  const nearC = Math.min(T.cableH - 0.3, T.clear);
  const req = (s) => {
    const near = Math.max(0, Math.min(1, (s - s0) / 35, (s1 - s) / 35));
    return gAt(s) + nearC + (T.clear - nearC) * near;
  };
  const sagAt = (span, t) => 4 * T.sag * span * t * (1 - t);
  const lineOK = (sa, ha, sb, hb) => {
    for (let s = sa + 2; s < sb; s += 2) {
      const t = (s - sa) / (sb - sa);
      if (ha + (hb - ha) * t - sagAt(sb - sa, t) < req(s)) return false;
    }
    return true;
  };
  const needH = (sa, ha, sb) => {
    let hb = req(sb);
    for (let s = sa + 2; s < sb; s += 2) {
      const t = (s - sa) / (sb - sa);
      hb = Math.max(hb, ha + (req(s) + sagAt(sb - sa, t) - ha) / t);
    }
    return hb;
  };
  const towers = [];
  let sc = s0;
  let hc = hA;
  for (let guard = 0; guard < 80; guard++) {
    if (lineOK(sc, hc, s1, hB) || sc > s1 - T.minSpan * 0.75) break;
    let best = null;
    for (let s = Math.min(s1 - T.minSpan * 0.6, sc + T.span); s >= sc + T.minSpan; s -= 2) {
      const gb = gAt(s);
      const hb = Math.max(gb + T.towerMin, needH(sc, hc, s));
      if (hb - gb <= T.towerMax) { best = { s, h: hb, g: gb }; break; }
    }
    if (!best) {
      const s = Math.min(s1 - 2, sc + T.minSpan);
      const gb = gAt(s);
      best = { s, h: Math.max(gb + T.towerMin, needH(sc, hc, s)), g: gb };
    }
    towers.push(best);
    sc = best.s;
    hc = best.h;
  }
  // Seilverlauf entlang der Strecke (s, Höhe), Spannfelder mit leichtem Durchhang
  const prof = [[0, hA], [s0, hA]];
  const knots = [[s0, hA], ...towers.map((t) => [t.s, t.h]), [s1, hB]];
  for (let k = 0; k < knots.length - 1; k++) {
    const [sa, ha] = knots[k];
    const [sb, hb] = knots[k + 1];
    const n = Math.max(2, Math.ceil((sb - sa) / 12));
    for (let q = 1; q <= n; q++) {
      const t = q / n;
      prof.push([sa + (sb - sa) * t, ha + (hb - ha) * t - sagAt(sb - sa, t)]);
    }
  }
  prof.push([len, hB]);
  lift.towers = towers.map((t) => ({ ...t, ground: ground(ax + ux * t.s, az + uz * t.s) }));
  lift.prof = prof;
  lift.hA = hA;
  lift.hB = hB;
}

// ---------------------------------------------------------------- Bauen

export function buildSki(scene, renderer, ctx) {
  const { plan: ski, heightFn, put, colliders, K, propMat, propMatInst, metalMat, mats, parking, walks, updaters, glows, nightLights } = ctx;
  const rand = TX.mulberry32(4711);

  // ---------- Materialien ----------
  const winMat = new THREE.MeshStandardMaterial({ color: 0x2b3540, roughness: 0.15, metalness: 0.4, emissive: 0xffb45e, emissiveIntensity: 0 });
  nightLights.windows.push(winMat);
  const snowMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const atlas = signAtlas(renderer);
  nightLights.windows.push(atlas.mat);
  const cableMat = new THREE.LineBasicMaterial({ color: 0x23262a });

  const obb = (cx, cz, ux, uz, hl, hw, minY, maxY, o = {}) => {
    const ex = Math.abs(ux) * hl + Math.abs(uz) * hw;
    const ez = Math.abs(uz) * hl + Math.abs(ux) * hw;
    colliders.push({ obb: true, cx, cz, ux, uz, hl, hw, minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, minY, maxY, cam: o.cam ?? true, camPush: !(o.cam ?? true), ...(o.ceil ? { ceil: true, noPush: true } : {}) });
  };
  /** Geometrie in einem gedrehten Rahmen (lokal +z → (sin rot, cos rot)) an Weltposition setzen. */
  const putLocal = (x, y, z, rot, key, mat, geos) => {
    if (!geos.length) return;
    const g = mergeGeometries(geos.map((q) => (q.index ? q.toNonIndexed() : q)));
    put(x, z, key, mat, place(g, x, y, z, rot));
  };
  /** Schild aus dem Atlas (beidseitig), Mitte (x, y, z), Blick nach face. */
  const signAt = (slot, x, y, z, face, w, h, both = true) => {
    const g = [atlas.quad(slot, w, h).rotateY(face)];
    if (both) g.push(atlas.quad(slot, w, h).rotateY(face + Math.PI).translate(-Math.sin(face) * 0.02, 0, -Math.cos(face) * 0.02));
    put(x, z, 'skiSigns', atlas.mat, mergeGeometries(g).translate(x, y, z));
  };
  const lampPost = (x, z, h = 4.2) => {
    const y = heightFn(x, z);
    put(x, z, 'metal', metalMat, mergeGeometries([cyl(0.07, 0.1, h, 6, '#2e3236'), box(0.5, 0.12, 0.5, '#2e3236').translate(0, h, 0), box(0.36, 0.3, 0.36, '#fff1cf').translate(0, h - 0.3, 0)]).translate(x, y, z));
    glows.push({ x, y: y + h - 0.15, z, c: [1, 0.86, 0.6] });
    colliders.push({ minX: x - 0.12, maxX: x + 0.12, minZ: z - 0.12, maxZ: z + 0.12, minY: y - 1, maxY: y + h, cam: false, camPush: true });
  };

  buildLifts();
  buildPisteMarkers();
  buildVillage();
  buildSummit();
  buildFunpark();
  buildViewpoint();
  buildGroomers();

  // ================================================================ Lifte
  function buildLifts() {
    const carrierGeo = { gondola: gondolaCabin(), chair: chairGeo(), tbar: tbarGeo() };
    const cablePos = [];
    const wheels = [];
    const live = [];
    for (const lift of ski.lifts) {
      const { T, ax, az, bx, bz, ux, uz, rx, rz, len } = lift;
      const g2 = T.gauge / 2;
      const rot = Math.atan2(ux, uz);

      // Stützen
      for (const t of lift.towers) {
        const x = ax + ux * t.s;
        const z = az + uz * t.s;
        const H = t.h - t.ground;
        put(x, z, 'metal', metalMat, place(towerGeo(lift.key, T, H), x, t.ground, z, rot));
        const r = lift.key === 'gondola' ? 0.9 : 0.6;
        colliders.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, minY: t.ground - 1, maxY: t.h, cam: true, camPush: false });
      }
      // Stationen: Tal (Strecke Richtung +u) und Berg (Strecke Richtung −u)
      buildStation(lift, ax, az, lift.yA, rot, false);
      buildStation(lift, bx, bz, lift.yB, rot + Math.PI, true);

      // Seilschleife: rechts hinauf, um das Bergrad, links hinunter, um das Talrad
      const loop = [];
      for (const [s, h] of lift.prof) loop.push([ax + ux * s + rx * g2, h, az + uz * s + rz * g2]);
      const ARC = 14;
      for (let k = 1; k < ARC; k++) {
        const th = (k / ARC) * Math.PI;
        loop.push([bx + (rx * Math.cos(th) + ux * Math.sin(th)) * g2, lift.hB, bz + (rz * Math.cos(th) + uz * Math.sin(th)) * g2]);
      }
      for (let k = lift.prof.length - 1; k >= 0; k--) {
        const [s, h] = lift.prof[k];
        loop.push([ax + ux * s - rx * g2, h, az + uz * s - rz * g2]);
      }
      for (let k = 1; k < ARC; k++) {
        const th = (k / ARC) * Math.PI;
        loop.push([ax + (-rx * Math.cos(th) - ux * Math.sin(th)) * g2, lift.hA, az + (-rz * Math.cos(th) - uz * Math.sin(th)) * g2]);
      }
      loop.push(loop[0]);
      const cum = [0];
      for (let k = 1; k < loop.length; k++) {
        const [x0, y0, z0] = loop[k - 1];
        const [x1, y1, z1] = loop[k];
        cum.push(cum[k - 1] + Math.hypot(x1 - x0, y1 - y0, z1 - z0));
        cablePos.push(x0, y0 + 0.05, z0, x1, y1 + 0.05, z1);
      }
      const total = cum[cum.length - 1];
      const n = Math.max(2, Math.round(total / T.spacing));
      const mesh = new THREE.InstancedMesh(carrierGeo[lift.key], propMatInst, n);
      mesh.castShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
      const L = { lift, loop, cum, total, n, gap: total / n, phase: rand() * total, mesh, wheels: [], cx: (ax + bx) / 2, cz: (az + bz) / 2, rad: len / 2 + 60, seg: new Int32Array(n) };
      // Umlenkräder (drehen sich mit)
      for (const [x, z, y] of [[ax, az, lift.hA], [bx, bz, lift.hB]]) {
        const m = new THREE.Mesh(bullwheelGeo(g2), metalMat);
        m.position.set(x, y + 0.12, z);
        m.castShadow = true;
        scene.add(m);
        L.wheels.push(m);
        wheels.push(m);
      }
      placeCarriers(L, 0);
      mesh.computeBoundingSphere();
      live.push(L);
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(cablePos, 3));
    const cables = new THREE.LineSegments(cg, cableMat);
    scene.add(cables);

    let acc = 0;
    updaters.push((dt, cam) => {
      acc += dt;
      for (const L of live) {
        L.phase = (L.phase + dt * L.lift.T.speed) % L.total;
        const w = dt * L.lift.T.speed / (L.lift.T.gauge / 2);
        for (const m of L.wheels) m.rotation.y += w;
        // nur in der Nähe jedes Bild, weiter weg seltener
        const d = cam ? Math.hypot(cam.x - L.cx, cam.z - L.cz) - L.rad : 0;
        if (d > 1400) continue;
        if (d > 450 && acc < 0.1) continue;
        placeCarriers(L);
      }
      if (acc >= 0.1) acc = 0;
    });
  }

  function placeCarriers(L) {
    const { loop, cum, total, n, gap, mesh } = L;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) {
      const d = (L.phase + i * gap) % total;
      // Abschnitt suchen (meist der gleiche wie im letzten Bild)
      let k = L.seg[i];
      if (!(cum[k] <= d && d < cum[k + 1])) {
        let lo = 0;
        let hi = cum.length - 1;
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          if (cum[mid] <= d) lo = mid;
          else hi = mid;
        }
        k = lo;
        L.seg[i] = k;
      }
      const a = loop[k];
      const b = loop[k + 1];
      const t = (d - cum[k]) / (cum[k + 1] - cum[k] || 1);
      p.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
      q.setFromAxisAngle(up, Math.atan2(b[0] - a[0], b[2] - a[2]));
      mesh.setMatrixAt(i, m.compose(p, q, one));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** Station: Ursprung im Umlenkrad, lokal +z zeigt zur Strecke, reicht von −6 bis T.station. */
  function buildStation(lift, x, z, y, rot, top) {
    const T = lift.T;
    const g = [];
    const m = [];
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const W = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const col = (lx, lz, hx, hz, ya, yb, o) => {
      const [cx, cz] = W(lx, lz);
      obb(cx, cz, c, -s, hx, hz, y + ya, y + yb, o);
    };
    const red = '#b3202a';
    if (lift.key === 'tbar') {
      // Portal mit Umlenkrad, daneben ein Holzhäuschen (Antrieb / Liftwart)
      for (const sx of [-1, 1]) {
        m.push(box(0.35, T.cableH + 0.6, 0.35, '#8d939a').translate(sx * (T.gauge / 2 + 1.1), 0, -0.2));
        col(sx * (T.gauge / 2 + 1.1), -0.2, 0.2, 0.2, -1, T.cableH + 0.6);
      }
      m.push(box(T.gauge + 2.6, 0.45, 0.6, '#8d939a').translate(0, T.cableH + 0.5, -0.2));
      m.push(box(0.5, 0.6, 0.5, '#2d3136').translate(0, T.cableH + 0.05, 0));
      if (!top) {
        const hx = -(T.gauge / 2 + 4.2);
        g.push(box(3.2, 2.6, 3.4, '#8a5a33').translate(hx, 0, 1.5));
        g.push(box(3.9, 0.3, 4.1, '#f2f5f8').translate(hx, 2.6, 1.5));
        col(hx, 1.5, 1.6, 1.7, -1, 2.9);
        const [wx, wz] = W(hx + 1.62, 1.5);
        put(wx, wz, 'skiWin', winMat, place(box(0.06, 0.9, 1.4, '#ffffff').translate(0, 1.1, 0), wx, y, wz, rot));
        const [sx, sz] = W(0, -0.2);
        signAt(T.label, sx, y + T.cableH + 1.5, sz, rot + Math.PI, 3.2, 0.8);
      }
      putLocal(x, y, z, rot, 'props', propMat, g);
      putLocal(x, y, z, rot, 'metal', metalMat, m);
      return;
    }
    const L = T.station;
    const hw = T.width / 2;
    const R = T.roof;
    // Boden (Bahnsteig), Maschinenhaus hinten, Stützen, Dach
    g.push(box(T.width, 0.3, L + 6, '#b9b4ab').translate(0, -0.05, (L - 6) / 2));
    col(0, (L - 6) / 2, hw, (L + 6) / 2, -1, 0.25, FURN);
    const back = -6;
    g.push(box(T.width, R, 0.3, '#c8c4bc').translate(0, 0, back + 0.15));
    g.push(box(T.width + 0.05, R * 0.45, 0.32, red).translate(0, R * 0.55, back + 0.15));
    col(0, back + 0.15, hw, 0.2, -1, R);
    for (const sx of [-1, 1]) {
      // Seitenwände am Maschinenhaus (bis 3 m vor das Rad), dann offene Stützen
      g.push(box(0.3, R, 9, '#c8c4bc').translate(sx * (hw - 0.15), 0, back + 4.5));
      g.push(box(0.32, R * 0.45, 9.02, red).translate(sx * (hw - 0.15), R * 0.55, back + 4.5));
      col(sx * (hw - 0.15), back + 4.5, 0.2, 4.5, -1, R);
      const nC = Math.max(1, Math.ceil((L - 5.3) / 6));
      for (let k = 0; k <= nC; k++) {
        const lz = 5 + (k * (L - 5.3)) / nC;
        m.push(box(0.35, R, 0.35, '#5f656c').translate(sx * (hw - 0.3), 0, lz));
        col(sx * (hw - 0.3), lz, 0.2, 0.2, -1, R);
      }
      // Führungsschiene der Kabinen / Sessel
      m.push(box(0.25, 0.3, L, '#3a3f45').translate(sx * T.gauge / 2, T.cableH + 0.25, L / 2));
    }
    // Dach mit rotem Rand und Schnee
    g.push(box(T.width + 1.2, 0.5, L + 7, '#3b4046').translate(0, R, (L - 6) / 2));
    g.push(box(T.width + 1.3, 0.45, L + 7.1, red).translate(0, R - 0.25, (L - 6) / 2));
    g.push(box(T.width + 0.9, 0.22, L + 6.7, '#f2f5f8').translate(0, R + 0.5, (L - 6) / 2));
    col(0, (L - 6) / 2, hw + 0.6, (L + 7) / 2, R - 0.25, R + 0.75, { cam: true });
    // Welle vom Dach zum Rad
    m.push(cyl(0.22, 0.22, R - T.cableH - 0.2, 8, '#5f656c').translate(0, T.cableH + 0.2, 0));
    // Drehkreuze am Einstieg (nur Talstation)
    if (!top) {
      for (let k = -2; k <= 2; k++) {
        m.push(box(0.12, 1.0, 0.8, '#9aa1a8').translate(k * 1.4, 0.25, L - 1.2));
        m.push(box(0.9, 0.05, 0.05, '#c9ced3').translate(k * 1.4 + 0.45, 1.05, L - 1.2));
      }
    }
    // Schild über der Einfahrt
    const sw = T.width * 0.48;
    const [sx, sz] = W(0, L + 0.62);
    signAt(T.label, sx, y + R + 0.1, sz, rot, sw, sw / 4, false);
    const [bx2, bz2] = W(0, back - 0.02);
    signAt(T.label, bx2, y + R * 0.72, bz2, rot + Math.PI, sw, sw / 4, false);
    // Licht im Bahnhof
    for (let lz = 2; lz < L; lz += 7) {
      const [gx, gz] = W(0, lz);
      glows.push({ x: gx, y: y + R - 0.4, z: gz, c: [1, 0.95, 0.85] });
    }
    putLocal(x, y, z, rot, 'props', propMat, g);
    putLocal(x, y, z, rot, 'metal', metalMat, m);
  }

  // ================================================================ Pisten
  function buildPisteMarkers() {
    const geos = [];
    const onOther = (x, z, self) => {
      for (const p of ALPS.pistes) {
        if (p === self) continue;
        for (let k = 0; k < p.pts.length - 1; k++) if (segDist(x, z, p.pts[k], p.pts[k + 1]) < p.w + 2) return true;
      }
      return false;
    };
    let slot = 9;
    for (const p of ALPS.pistes) {
      const pts = p.pts;
      const color = PISTE_COLORS[p.c];
      const pole = mergeGeometries([box(0.09, 1.55, 0.09, color), box(0.1, 0.35, 0.1, p.c === 'black' ? '#f2b318' : '#f07c1c').translate(0, 1.55, 0)]);
      let total = 0;
      const lens = [];
      for (let k = 0; k < pts.length - 1; k++) { lens.push(Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1])); total += lens[k]; }
      const at = (s) => {
        let k = 0;
        while (k < lens.length - 1 && s > lens[k]) { s -= lens[k]; k++; }
        const [x0, z0] = pts[k];
        const [x1, z1] = pts[k + 1];
        const t = Math.min(1, s / lens[k]);
        return { x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, tx: (x1 - x0) / lens[k], tz: (z1 - z0) / lens[k] };
      };
      for (let s = 30; s < total - 25; s += 42) {
        const q = at(s);
        for (const side of [-1, 1]) {
          const x = q.x - q.tz * side * (p.w + 1.5);
          const z = q.z + q.tx * side * (p.w + 1.5);
          if (onOther(x, z, p)) continue;
          geos.push(pole.clone().translate(x, heightFn(x, z) - 0.25, z));
        }
      }
      // Tafel am Start: Nummer und Name
      const q = at(8);
      const sx = q.x - q.tz * (p.w + 4);
      const sz = q.z + q.tx * (p.w + 4);
      const sy = heightFn(sx, sz);
      const face = Math.atan2(-q.tx, -q.tz);
      if (p.c === 'park') continue;
      signAt(slot++, sx, sy + 2.1, sz, face, 2.8, 0.7);
      for (const o of [-1.1, 1.1]) geos.push(box(0.1, 2.6, 0.1, '#6b4a2e').translate(sx + Math.cos(face) * o, sy - 0.3, sz - Math.sin(face) * o));
    }
    for (const g of geos) put(g.attributes.position.getX(0), g.attributes.position.getZ(0), 'props', propMat, g);
  }

  // ================================================================ Skidorf
  function buildVillage() {
    const shutterCols = ['#3f6b3a', '#7a2e22', '#2f4f6e', '#6b4a2e'];
    for (const b of ski.buildings) {
      if (b.type === 'chalet') {
        const c = chaletGeo({ w: b.w, d: b.d, floors: b.floors === 3 ? 'ppw' : 'pw', shutters: shutterCols[(rand() * 4) | 0], rand });
        putLocal(b.x, b.y, b.z, b.rot, 'props', propMat, c.body);
        putLocal(b.x, b.y, b.z, b.rot, 'skiWin', winMat, c.win);
        obb(b.x, b.z, Math.cos(b.rot), -Math.sin(b.rot), b.w / 2, b.d / 2, b.y - 1, b.y + c.top);
        const [fx, fz] = [Math.sin(b.rot), Math.cos(b.rot)];
        if (rand() < 0.6) parking.push({ x: b.x + fx * (b.d / 2 + 5) + Math.cos(b.rot) * (b.w / 2 - 1.5), z: b.z + fz * (b.d / 2 + 5) - Math.sin(b.rot) * (b.w / 2 - 1.5), heading: b.rot + (rand() < 0.5 ? Math.PI : 0) });
      } else if (b.type === 'hotel') {
        const c = chaletGeo({ w: b.w, d: b.d, floors: 'ppw', shutters: '#7a2e22', rand, sideBalconies: true, front: false });
        putLocal(b.x, b.y, b.z, b.rot, 'props', propMat, c.body);
        putLocal(b.x, b.y, b.z, b.rot, 'skiWin', winMat, c.win);
        obb(b.x, b.z, Math.cos(b.rot), -Math.sin(b.rot), b.w / 2, b.d / 2, b.y - 1, b.y + c.top);
        // Schild am Nordgiebel (zum Parkplatz), zwischen den Fensterreihen
        signAt(3, b.x, b.y + 5.4, b.z - b.d / 2 - 0.12, Math.PI, 6.4, 1.6, false);
        // Vordach und Eingang an der Nordseite
        put(b.x, b.z, 'props', propMat, mergeGeometries([
          box(5, 0.25, 2.6, '#6b4225').translate(0, 2.7, -b.d / 2 - 1.3),
          box(5.1, 0.12, 2.7, '#f2f5f8').translate(0, 2.95, -b.d / 2 - 1.3),
          box(0.18, 2.7, 0.18, '#6b4225').translate(-2.3, 0, -b.d / 2 - 2.4),
          box(0.18, 2.7, 0.18, '#6b4225').translate(2.3, 0, -b.d / 2 - 2.4),
        ]).translate(b.x, b.y, b.z));
        lampPost(b.x - 5, b.z - b.d / 2 - 4);
        lampPost(b.x + 5, b.z - b.d / 2 - 4);
      } else if (b.type === 'rental') {
        buildRental(b);
      } else if (b.type === 'hut') {
        buildHut(b);
      } else if (b.type === 'garage') {
        buildGarage(b);
      }
    }
    // Parkplatz am Ende der Bergstraße
    const P = ski.parkingLot;
    put(P.cx, P.cz, 'lot', mats.lot, flatQuad(P.cx, P.cz, 1, 0, P.hw - 1, P.hd - 1, P.y + 0.03, 8));
    for (const [z, head] of [[P.cz - P.hd + 6, 0], [P.cz + P.hd - 6, Math.PI]]) {
      for (let k = 0; k < 18; k++) {
        const x = P.cx - P.hw + 5 + k * 3.4;
        if (x > P.cx + P.hw - 5) break;
        put(x, z, 'markW', mats.markWhite, flatQuad(x - 1.7, z, 0, 1, 2.6, 0.07, P.y + 0.045, 8));
        if (rand() < 0.55) parking.push({ x, z, heading: head });
      }
    }
    for (const x of [P.cx - P.hw + 2, P.cx + P.hw - 2]) for (const z of [P.cz - P.hd + 2, P.cz + P.hd - 2]) lampPost(x, z, 5.2);
    // Dorfplatz: geräumter Weg vom Parkplatz zu Liften und Hütte
    const pl = ski.plaza;
    for (const [x, z] of [[-1780, -40], [-1780, 40], [-1835, 30], [-1835, -20], [-1810, 60], [-1760, 70]]) lampPost(x, z);
    // Pistenplan
    {
      const mat = K.panel(512, 384, drawTrailMap);
      const F = K.frame(-1790, 20, -Math.PI / 2, heightFn(-1790, 20));
      F.panel(mat, 0, 1.1, 0.06, 3.2, 2.4, 0);
      F.panel(mat, 0, 1.1, -0.06, 3.2, 2.4, Math.PI);
      F.box(-1.75, -0.3, 0, 0.14, 4.1, 0.14, '#6b4a2e', { mat: propMat, col: FURN });
      F.box(1.75, -0.3, 0, 0.14, 4.1, 0.14, '#6b4a2e', { mat: propMat, col: FURN });
      F.box(0, 3.55, 0, 4, 0.12, 0.6, '#f2f5f8', { mat: propMat });
    }
    walks.push([[-1798, -50], [-1798, 62], [-1742, 62], [-1742, -50], [-1798, -50]]);
    walks.push([[-1730, -55], [-1730, 250]]);
  }

  function buildRental(b) {
    const c = chaletGeo({ w: b.w, d: b.d, floors: 'p', shutters: '#2f4f6e', rand, shop: true });
    putLocal(b.x, b.y, b.z, b.rot, 'props', propMat, c.body);
    putLocal(b.x, b.y, b.z, b.rot, 'skiWin', winMat, c.win);
    obb(b.x, b.z, Math.cos(b.rot), -Math.sin(b.rot), b.w / 2, b.d / 2, b.y - 1, b.y + c.top);
    // Schild über den Schaufenstern (Ostseite = lokal +x bei Drehung 0)
    signAt(4, b.x + b.w / 2 + 0.12, b.y + 2.55, b.z, Math.PI / 2, 5, 1.25, false);
    // Skiständer mit bunten Skiern
    const geos = [];
    const cols = ['#e63946', '#1d7bd8', '#f4d03f', '#2ecc71', '#111111', '#ff7a1c', '#9b59b6'];
    for (const z0 of [-5, 3]) {
      const x0 = b.x + b.w / 2 + 2.2;
      geos.push(box(0.1, 0.1, 4, '#5f656c').translate(x0, 0.9, b.z + z0));
      for (let k = 0; k < 9; k++) {
        const ski = box(0.09, 1.75, 0.04, cols[(rand() * cols.length) | 0]);
        ski.rotateZ(-0.18).translate(x0 - 0.15, 0, b.z + z0 - 1.8 + k * 0.45);
        geos.push(ski);
      }
    }
    put(b.x, b.z, 'props', propMat, mergeGeometries(geos).translate(0, b.y, 0));
  }

  function buildGarage(b) {
    // offene Halle für die Pistenraupe (Tor zur Straße, lokal +z)
    const F = K.frame(b.x, b.z, b.rot, b.y);
    const X = b.w / 2;
    const Z = b.d / 2;
    const sk = (side) => ({ side, color: '#8a5a33', mat: propMat });
    F.wall(-X, -Z, X, -Z, { h: 6, color: '#cfc8bd', skin: sk(-1), holes: [{ s: 4, w: 1.6, y0: 2.6, y1: 3.6, glass: true }, { s: 12, w: 1.6, y0: 2.6, y1: 3.6, glass: true }] });
    F.wall(-X, -Z, -X, Z, { h: 6, color: '#cfc8bd', skin: sk(1) });
    F.wall(X, -Z, X, Z, { h: 6, color: '#cfc8bd', skin: sk(-1) });
    F.wall(-X, Z, -X + 1.2, Z, { h: 6, color: '#cfc8bd', skin: sk(1) });
    F.wall(X - 1.2, Z, X, Z, { h: 6, color: '#cfc8bd', skin: sk(1) });
    F.box(0, 5.2, Z - 0.1, b.w - 2.4, 0.8, 0.25, '#8a5a33', { mat: propMat });
    F.floor(-X + 0.2, -Z + 0.2, X - 0.2, Z - 0.2, 0.02, K.M.concrete, 3);
    F.box(0, 6, 0, b.w + 1.2, 0.4, b.d + 1.6, '#4a4f55', { mat: propMat });
    F.box(0, 6.4, 0, b.w + 1.0, 0.2, b.d + 1.4, '#f2f5f8', { mat: propMat });
    F.ceiling(-X, -Z, X, Z, 6, '#d8d4cc', true);
    F.box(-X + 1.2, 0, -Z + 1, 2, 1.0, 0.8, '#b0362f', { mat: K.M.gloss, col: FURN });
    F.box(X - 1, 0, -Z + 1.5, 0.8, 2.2, 2.6, '#6c737a', { mat: K.M.steel, col: FURN });
    F.lamp(0, 5.98, 0, 2.4, 0.4);
    F.zone(-X, -Z, X, Z, -0.5, 6, 3.2);
    ski.garageSpot = { x: b.x, z: b.z, rot: b.rot, y: b.y };
  }

  function buildHut(b) {
    const F = K.frame(b.x, b.z, b.rot, b.y);
    const M = K.M;
    const FL = 0.5;
    const CE = 3.7;
    const X = 8;
    const Z = 6;
    const woodIn = '#d2a874';
    const woodOut = '#7a4c2a';
    const sk = (side) => ({ side, color: woodOut, mat: propMat });
    // Steinsockel, Stufen
    F.box(0, 0, 0, 16.4, FL, 12.4, '#8f8a82', { mat: propMat });
    F.col(0, 0, 8.2, 6.2, -1, FL, FURN);
    F.stairs(0, 7.4, 0, -1, 2.2, 3, FL / 3, 0.36, 0, '#8f8a82', { mat: propMat });
    // Wände: Tür vorne (lokal +z), Fenster ringsum
    const win = (s) => ({ s, w: 1.2, y0: 1.0, y1: 2.3, glass: true });
    F.wall(-X, Z, X, Z, { y: FL, h: CE - FL, color: woodIn, skin: sk(1), holes: [win(2.4), win(5), { s: 8, w: 1.4, y1: 2.3 }, win(11), win(13.6)] });
    F.wall(-X, -Z, X, -Z, { y: FL, h: CE - FL, color: woodIn, skin: sk(-1), holes: [win(4.5), win(13.8)] });
    F.wall(-X, -Z, -X, Z, { y: FL, h: CE - FL, color: woodIn, skin: sk(1), holes: [win(3.5), win(8.5)] });
    F.wall(X, -Z, X, Z, { y: FL, h: CE - FL, color: woodIn, skin: sk(-1), holes: [win(3.5), win(8.5)] });
    F.floor(-X + 0.1, -Z + 0.1, X - 0.1, Z - 0.1, FL + 0.005, M.wood, 2);
    F.ceiling(-X, -Z, X, Z, CE, '#b78b58');
    // Satteldach (First entlang x) mit Schnee, Giebel aus Holz
    const rise = 3.2;
    const over = 1.0;
    const half = Z + over;
    const ang = Math.atan2(rise, Z);
    const slope = half / Math.cos(ang);
    for (const sd of [-1, 1]) {
      const cz = sd * half / 2;
      const cy = CE + 0.1 + rise - (half / 2) * (rise / Z);
      F.geo(paint(new THREE.BoxGeometry(2 * X + 2 * over, 0.42, slope), '#f2f5f8').rotateX(sd * ang).translate(0, cy + 0.12, cz), propMat);
      F.geo(paint(new THREE.BoxGeometry(2 * X + 2 * over + 0.05, 0.18, slope + 0.05), '#5b3a22').rotateX(sd * ang).translate(0, cy - 0.14, cz), propMat);
    }
    for (const sx of [-1, 1]) {
      const tri = new THREE.BufferGeometry();
      tri.setAttribute('position', new THREE.Float32BufferAttribute([sx * X, CE, -Z, sx * X, CE, Z, sx * X, CE + rise, 0], 3));
      tri.computeVertexNormals();
      F.geo(paint(tri, woodOut), propMat);
      F.box(sx * (X + 0.06), CE + 0.8, 0, 0.08, 1.0, 1.0, '#ffffff', { mat: winMat });
    }
    F.col(0, 0, X + over, Z + over, CE, CE + rise + 0.5, { cam: true, ceil: true, noPush: true });
    // Kamin
    F.box(4.5, CE + 1.2, -2.2, 0.8, 3.4, 0.8, '#8f8a82', { mat: propMat });
    F.box(4.5, CE + 4.6, -2.2, 1.0, 0.18, 1.0, '#f2f5f8', { mat: propMat });

    // Theke hinten mit Zapfhahn, Kuchenvitrine, Kasse
    F.box(1.5, FL, -4.3, 7, 1.05, 0.7, '#8b5a33', { mat: M.int, col: FURN });
    F.box(1.5, FL + 1.05, -4.3, 7.2, 0.06, 0.85, '#5b3a22', { mat: M.gloss });
    F.box(1.5, FL, -5.75, 7, 0.95, 0.45, '#a8784a', { mat: M.int });
    for (const [x, c2] of [[-1.2, '#c9ced3'], [3.8, '#2f3135']]) F.box(x, FL + 1.11, -4.3, 0.5, 0.35, 0.4, c2, { mat: M.steel });
    F.box(1.6, FL + 1.11, -4.3, 1.2, 0.45, 0.5, '#ffffff', { mat: M.glass });
    F.box(1.6, FL + 1.12, -4.3, 1.0, 0.12, 0.35, '#e8c07a', { mat: M.int });
    for (let x = -1.5; x < 4.6; x += 0.5) F.box(x, FL + 1.75, -5.85, 0.3, 0.08, 0.2, '#e6dccb', { mat: M.int });
    const menu = K.panel(512, 256, (g2, w, h) => {
      g2.fillStyle = '#2a2a24';
      g2.fillRect(0, 0, w, h);
      g2.strokeStyle = '#c9a66b';
      g2.lineWidth = 8;
      g2.strokeRect(8, 8, w - 16, h - 16);
      g2.fillStyle = '#f3e6c8';
      g2.font = 'bold 34px serif';
      g2.textAlign = 'center';
      g2.fillText('ALMHÜTTE', w / 2, 52);
      g2.font = '26px serif';
      g2.textAlign = 'left';
      const L = ['Kaiserschmarrn', 'Gulaschsuppe', 'Kasnocken', 'Apfelstrudel', 'Heiße Schokolade'];
      const P = ['9,50', '7,80', '10,20', '5,40', '3,90'];
      L.forEach((t, i) => { g2.fillText(t, 40, 96 + i * 32); g2.fillText(P[i], 400, 96 + i * 32); });
    });
    F.panel(menu, 1.5, FL + 2.0, -5.84, 2.4, 1.2, 0);
    F.interact(0, -3.1, FL, 2.4, 'Essen bestellen', 'hut');
    F.interact(3.2, -3.1, FL, 2.4, 'Essen bestellen', 'hut');
    // Kachelofen mit Bank
    F.box(-6.5, FL, -4.4, 1.6, 1.9, 1.6, '#3e7a5a', { mat: M.gloss, col: FURN });
    F.box(-6.5, FL + 1.9, -4.4, 1.7, 0.12, 1.7, '#e8e1d2', { mat: M.int });
    F.box(-5.25, FL, -4.4, 0.9, 0.45, 1.6, '#8b5a33', { mat: M.int });
    // Tische mit Bänken, Hirschgeweih-Lampen nur angedeutet (Leuchten)
    for (const [x, z] of [[-5, 1.6], [-5, -1.2], [5.2, 2.4], [5.6, -1.0], [-1.6, 2.6], [1.8, 1.2]]) {
      F.box(x, FL, z, 1.9, 0.76, 0.9, '#9a6a3c', { mat: M.int, col: FURN });
      F.box(x, FL + 0.72, z, 2.0, 0.06, 1.0, '#b27c48', { mat: M.int });
      for (const sd of [-1, 1]) {
        F.box(x, FL, z + sd * 0.85, 1.9, 0.45, 0.36, '#7d5230', { mat: M.int });
        F.col(x, z + sd * 0.85, 0.95, 0.18, FL, FL + 0.45, FURN);
      }
      F.cyl(x, CE - 0.7, z, 0.18, 0.28, 0.24, 10, '#ffe2a8', { mat: M.lamp });
      F.box(x, CE - 0.46, z, 0.03, 0.46, 0.03, '#333333');
    }
    F.zone(-X, -Z, X, Z + 1.2, FL - 0.7, CE, 2.6);
    // Draußen: Liegestühle, Bänke, Skiständer, Schild
    const W = F.W;
    const [sx, sz] = W(0, Z + 0.14);
    signAt(5, sx, b.y + FL + 2.75, sz, b.rot, 3.2, 0.8, false);
    const outs = [];
    const cols = ['#e63946', '#1d7bd8', '#f4d03f', '#2ecc71'];
    for (let k = 0; k < 6; k++) {
      const lx = -7 + k * 2.6;
      if (Math.abs(lx) < 2) continue;
      const g2 = mergeGeometries([
        box(0.7, 0.08, 1.6, cols[k % 4]).rotateX(-0.12).translate(0, 0.38, 0),
        box(0.7, 0.9, 0.08, cols[k % 4]).rotateX(-0.6).translate(0, 0.4, -0.75),
        box(0.06, 0.38, 0.06, '#6b4a2e').translate(-0.3, 0, 0.6),
        box(0.06, 0.38, 0.06, '#6b4a2e').translate(0.3, 0, 0.6),
      ]);
      const [x2, z2] = W(lx, Z + 4.5);
      outs.push(g2.rotateY(b.rot).translate(x2, heightFn(x2, z2), z2));
    }
    put(b.x, b.z, 'props', propMat, mergeGeometries(outs));
    lampPost(...W(-3, Z + 2.2));
    lampPost(...W(3, Z + 2.2));
  }

  // ================================================================ Gipfel
  function buildSummit() {
    const S = ski.summit;
    const F = K.frame(-2938, -35, Math.PI / 2, S.y);
    const M = K.M;
    const FL = 0.4;
    const CE = 3.6;
    const X = 9;
    const Z = 6;
    const sk = (side) => ({ side, color: '#6b4225', mat: propMat });
    F.box(0, 0, 0, 2 * X + 0.4, FL, 2 * Z + 0.4, '#8f8a82', { mat: propMat });
    F.col(0, 0, X + 0.2, Z + 0.2, -1, FL, FURN);
    // Panoramafenster nach Osten (lokal +z), Tür zur Terrasse
    const big = (s, w) => ({ s, w, y0: 0.5, y1: 2.9, glass: true });
    F.wall(-X, Z, X, Z, { y: FL, h: CE - FL, color: '#d8c3a0', skin: sk(1), holes: [big(2.6, 4.2), big(6.6, 2.4), { s: 9, w: 1.6, y1: 2.4 }, big(11.4, 2.4), big(15.4, 4.2)] });
    F.wall(-X, -Z, X, -Z, { y: FL, h: CE - FL, color: '#d8c3a0', skin: sk(-1), holes: [{ s: 14, w: 1.2, y1: 2.3 }] });
    F.wall(-X, -Z, -X, Z, { y: FL, h: CE - FL, color: '#d8c3a0', skin: sk(1), holes: [big(6, 6)] });
    F.wall(X, -Z, X, Z, { y: FL, h: CE - FL, color: '#d8c3a0', skin: sk(-1), holes: [big(6, 6)] });
    F.floor(-X + 0.1, -Z + 0.1, X - 0.1, Z - 0.1, FL + 0.005, M.wood, 2);
    F.ceiling(-X, -Z, X, Z, CE, '#c49a68');
    // Flachdach mit Schnee
    F.box(0, CE, 0, 2 * X + 1.6, 0.45, 2 * Z + 1.6, '#4a4f55', { mat: propMat });
    F.box(0, CE + 0.45, 0, 2 * X + 1.3, 0.3, 2 * Z + 1.3, '#f2f5f8', { mat: propMat });
    F.col(0, 0, X + 0.8, Z + 0.8, CE, CE + 0.75, { cam: true, ceil: true, noPush: true });
    // Ausgabe (Selbstbedienung) an der Westwand, Tische an den Fenstern
    F.box(-2, FL, -4.6, 9, 1.0, 0.75, '#8b5a33', { mat: M.int, col: FURN });
    F.box(-2, FL + 1.0, -4.6, 9.2, 0.06, 0.9, '#d9dde0', { mat: M.steel });
    F.box(-2, FL + 1.06, -4.6, 3, 0.4, 0.55, '#ffffff', { mat: M.glass });
    for (let k = 0; k < 4; k++) F.box(-5.5 + k * 1.2, FL + 1.06, -4.5, 0.5, 0.1, 0.4, ['#e8c07a', '#b5562b', '#7fa650', '#f4f0e6'][k], { mat: M.int });
    F.box(-2, FL, -5.75, 9, 2.4, 0.45, '#a8784a', { mat: M.int });
    const menu = K.panel(512, 160, (g2, w, h) => {
      g2.fillStyle = '#1f2a33';
      g2.fillRect(0, 0, w, h);
      g2.fillStyle = '#ffffff';
      g2.font = 'bold 30px sans-serif';
      g2.textAlign = 'center';
      g2.fillText('GIPFELRESTAURANT · 552 m', w / 2, 44);
      g2.font = '24px sans-serif';
      g2.fillText('Germknödel 8,90 · Suppe 6,50 · Tee 3,20', w / 2, 92);
      g2.fillText('Kuchen 4,20 · Kakao 3,90', w / 2, 128);
    });
    F.panel(menu, -2, FL + 2.45, -5.5, 3.4, 1.06, 0);
    F.interact(-3.5, -3.3, FL, 2.4, 'Essen holen', 'hut');
    F.interact(0.5, -3.3, FL, 2.4, 'Essen holen', 'hut');
    for (const [x, z] of [[-6.2, 3.8], [-2.6, 3.8], [2.6, 3.8], [6.2, 3.8], [6.6, -2.2], [4, 0.6], [-6.4, 0.2]]) {
      F.box(x, FL, z, 1.1, 0.75, 1.1, '#9a6a3c', { mat: M.int, col: FURN });
      F.box(x, FL + 0.72, z, 1.2, 0.05, 1.2, '#b27c48', { mat: M.int });
      for (const sd of [-1, 1]) F.box(x + sd * 0.95, FL, z, 0.45, 0.46, 0.45, '#5b3a22', { mat: M.int, col: FURN });
    }
    for (const x of [-5, 0, 5]) F.lamp(x, CE, 1, 1.6, 0.5);
    F.zone(-X, -Z, X, Z, FL - 0.7, CE, 2.6);
    // Terrasse (Holzdeck) mit Geländer, Sonnenschirmen und Fernrohr
    const TZ = Z + 9;
    F.box(0, 0, (Z + TZ) / 2, 2 * X + 2, FL, TZ - Z, '#8a6a4a', { mat: propMat });
    F.col(0, (Z + TZ) / 2, X + 1, (TZ - Z) / 2, -1, FL, FURN);
    const rail = (ax, az, bx, bz) => {
      const L = Math.hypot(bx - ax, bz - az);
      const ry = Math.atan2(-(bz - az), bx - ax);
      F.geo(paint(new THREE.BoxGeometry(L, 0.08, 0.08), '#5b3a22').rotateY(ry).translate((ax + bx) / 2, FL + 1.05, (az + bz) / 2), propMat);
      F.geo(paint(new THREE.BoxGeometry(L, 0.06, 0.06), '#5b3a22').rotateY(ry).translate((ax + bx) / 2, FL + 0.55, (az + bz) / 2), propMat);
      const n = Math.max(1, Math.round(L / 1.8));
      for (let k = 0; k <= n; k++) F.box(ax + ((bx - ax) * k) / n, FL, az + ((bz - az) * k) / n, 0.1, 1.08, 0.1, '#5b3a22', { mat: propMat });
      F.colDir((ax + bx) / 2, (az + bz) / 2, (bx - ax) / L, (bz - az) / L, L / 2, 0.08, FL - 1, FL + 1.1, FURN);
    };
    rail(-X - 1, TZ, X + 1, TZ);
    rail(-X - 1, Z + 0.3, -X - 1, TZ);
    rail(X + 1, Z + 0.3, X + 1, TZ);
    for (const [x, z, c2] of [[-5.5, 9.5, '#c8202a'], [0, 11.5, '#1d5fbf'], [5.5, 9.5, '#c8202a']]) {
      F.box(x, FL, z, 1.4, 0.74, 1.4, '#9a6a3c', { mat: propMat, col: FURN });
      F.cyl(x, FL, z, 0.04, 0.04, 2.5, 6, '#dddddd', { mat: propMat });
      F.geo(paint(new THREE.ConeGeometry(1.8, 0.7, 8).translate(x, FL + 2.6, z), c2), propMat);
      for (const sd of [-1, 1]) F.box(x + sd * 1.1, FL, z, 0.5, 0.46, 0.5, '#5b3a22', { mat: propMat });
    }
    // Fernrohr
    F.cyl(7.5, FL, 13.6, 0.06, 0.08, 1.2, 8, '#5f656c', { mat: metalMat });
    F.geo(paint(new THREE.CylinderGeometry(0.1, 0.13, 0.7, 10).rotateX(Math.PI / 2 - 0.15).translate(7.5, FL + 1.35, 13.6), '#2b2e33'), metalMat);
    const [sx, sz] = F.W(0, Z + 0.95);
    signAt(6, sx, S.y + CE + 0.3, sz, Math.PI / 2, 5.2, 1.3, false);
    // Gipfelfahne und Wegweiser
    put(-2946, -12, 'metal', metalMat, cyl(0.07, 0.09, 9, 8, '#dddddd').translate(-2946, S.y, -12));
    put(-2946, -12, 'props', propMat, box(0.04, 1.2, 1.9, '#c8202a').translate(-2946, S.y + 7.6, -12 + 1.0));
    walks.push([[-2944, -15], [-2920, -12], [-2890, -15]]);
    for (const [x, z] of [[-2925, -14], [-2895, -14], [-2895, -52]]) lampPost(x, z, 3.6);
  }

  // ================================================================ Funpark
  function buildFunpark() {
    const P = ski.park;
    const W = (s, l) => [P.x0 + P.ux * s + P.lx * l, P.z0 + P.uz * s + P.lz * l];
    const SNOWC = new THREE.Color('#d2d8e2');
    const DYE = new THREE.Color('#2f66d0');
    const RED = new THREE.Color('#d03a3a');
    // Boxen und Rails: dem Hang folgend, in Stücken (jedes Stück ein eigenes Hindernis zum Draufstehen)
    for (const f of ski.obstacles) {
      const geos = [];
      const n = 7;
      for (let k = 0; k < n; k++) {
        const sa = f.s0 + (k / n) * (f.s1 - f.s0);
        const sb = f.s0 + ((k + 1) / n) * (f.s1 - f.s0);
        const [xa, za] = W(sa, f.l);
        const [xb, zb] = W(sb, f.l);
        const ga = heightFn(xa, za);
        const gb = heightFn(xb, zb);
        const ya = ga + featureOffset(f, sa + 0.001, 0);
        const yb = gb + featureOffset(f, sb, 0);
        if (f.type === 'box') {
          geos.push(segBox(xa, ya - 0.08, za, xb, yb - 0.08, zb, f.half * 2, 0.08, '#c9ced3'));
          geos.push(segBox(xa, ya - 0.08, za, xb, yb - 0.08, zb, f.half * 2 - 0.04, f.H - 0.08, k % 2 ? '#2f66d0' : '#f4f4f4', true));
        } else {
          geos.push(segBox(xa, ya - 0.1, za, xb, yb - 0.1, zb, 0.1, 0.1, '#d8dde2'));
        }
        const cx = (xa + xb) / 2;
        const cz = (za + zb) / 2;
        obb(cx, cz, P.ux, P.uz, (sb - sa) / 2, Math.max(0.12, f.half), Math.min(ga, gb) - 0.5, Math.max(ya, yb), { cam: false });
      }
      if (f.type === 'rail') {
        for (const s of [f.s0 + 0.4, (f.s0 + f.s1) / 2, f.s1 - 0.4]) {
          const [x, z] = W(s, f.l);
          geos.push(box(0.08, f.H, 0.08, '#5f656c').translate(x, heightFn(x, z) - 0.1, z));
        }
      }
      const [cx, cz] = W(f.s0, f.l);
      put(cx, cz, 'metal', metalMat, mergeGeometries(geos));
    }
    for (const f of ski.features) {
      // Schanzen und Halfpipe: Gitter über dem Hang
      const ds = f.type === 'pipe' ? 1 : 0.5;
      const dl = f.type === 'pipe' ? 0.35 : 0.5;
      const ns = Math.ceil((f.s1 - f.s0) / ds);
      const nl = Math.ceil((f.l1 - f.l0) / dl);
      const pos = [];
      const colr = [];
      const idx = [];
      for (let i = 0; i <= ns; i++) {
        const s = f.s0 + ((f.s1 - f.s0) * i) / ns;
        for (let j = 0; j <= nl; j++) {
          const l = f.l0 + ((f.l1 - f.l0) * j) / nl;
          const [x, z] = W(s, l);
          const o = featureOffset(f, s, l);
          pos.push(x, heightFn(x, z) + o + 0.04, z);
          let c = SNOWC;
          if (f.type === 'kicker') {
            const r = s - f.s0;
            if (r > f.ramp - 0.5 && r < f.ramp + 0.1 && Math.abs(l) < f.w) c = DYE;
          } else {
            const d = Math.abs(l) - 3;
            if (d > 4.6 && d < 5.1 && o > 1) c = DYE;
            else if (Math.abs(l) < 0.2 && o === 0) c = RED;
          }
          const sh = 0.96 + 0.04 * Math.sin(i * 1.7 + j * 0.9);
          colr.push(c.r * sh, c.g * sh, c.b * sh);
        }
      }
      for (let i = 0; i < ns; i++) {
        for (let j = 0; j < nl; j++) {
          const a = i * (nl + 1) + j;
          const b2 = a + nl + 1;
          idx.push(a, a + 1, b2, a + 1, b2 + 1, b2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      // Dreiecke nach oben drehen, falls die Wicklung falsch herum ist
      if (g.attributes.normal.getY(Math.floor(pos.length / 6)) < 0) {
        g.index.array.reverse();
        g.computeVertexNormals();
      }
      const ng = g.toNonIndexed();
      ng.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2));
      const [cx, cz] = W((f.s0 + f.s1) / 2, 0);
      put(cx, cz, 'skiSnow', snowMat, ng);
    }
    // Eingangstor mit Schild oben am Funpark
    const [gx, gz] = W(6, 0);
    const gy = heightFn(gx, gz);
    const face = Math.atan2(-P.ux, -P.uz);
    const geos = [];
    for (const l of [-7, 7]) {
      const [x, z] = W(6, l);
      geos.push(box(0.35, 5, 0.35, '#2b2e33').translate(x, heightFn(x, z) - 0.3, z));
    }
    const [ax, az] = W(6, -7);
    const [bx, bz] = W(6, 7);
    geos.push(segBox(ax, gy + 4.4, az, bx, gy + 4.4, bz, 0.3, 0.3, '#2b2e33'));
    put(gx, gz, 'metal', metalMat, mergeGeometries(geos));
    signAt(8, gx, gy + 3.7, gz, face, 5, 1.25);
  }

  // ================================================================ Aussichtspunkt
  function buildViewpoint() {
    const v = ski.view;
    const rot = Math.atan2(v.ex, v.ez); // lokal +z = Blick ins Tal
    const F = K.frame(v.cx, v.cz, rot, v.y);
    // gepflasterte Fläche, Parkbuchten an der Straße
    put(v.cx, v.cz, 'lot', mats.lot, flatQuad(v.cx - v.ex * 4.5, v.cz - v.ez * 4.5, v.tx, v.tz, 20, 4.2, v.y + 0.035, 8));
    for (let k = -2; k <= 2; k++) {
      const x = v.cx - v.ex * 4.5 + v.tx * k * 6;
      const z = v.cz - v.ez * 4.5 + v.tz * k * 6;
      if (k !== 0) parking.push({ x, z, heading: Math.atan2(v.ex, v.ez) });
    }
    F.floor(-18, -0.5, 18, 8.6, 0.03, K.M.concrete, 3);
    // Holzsteg ins Freie mit Geländer
    const DZ0 = 8.6;
    const DZ1 = 16;
    F.slab(-7, DZ0, 7, DZ1, 0.25, 0.3, '#8a6a4a', { mat: propMat });
    for (const x of [-6.5, 0, 6.5]) for (const z of [DZ0 + 0.5, DZ1 - 0.5]) {
      F.box(x, -12, z, 0.3, 12, 0.3, '#5b3a22', { mat: propMat });
    }
    const rail = (ax, az, bx, bz) => {
      const L = Math.hypot(bx - ax, bz - az);
      const ry = Math.atan2(-(bz - az), bx - ax);
      F.geo(paint(new THREE.BoxGeometry(L, 0.1, 0.1), '#4a3020').rotateY(ry).translate((ax + bx) / 2, 1.2, (az + bz) / 2), propMat);
      F.geo(paint(new THREE.BoxGeometry(L, 0.06, 0.06), '#4a3020').rotateY(ry).translate((ax + bx) / 2, 0.7, (az + bz) / 2), propMat);
      const n = Math.max(1, Math.round(L / 1.6));
      for (let k = 0; k <= n; k++) F.box(ax + ((bx - ax) * k) / n, 0.2, az + ((bz - az) * k) / n, 0.1, 1.05, 0.1, '#4a3020', { mat: propMat });
      F.colDir((ax + bx) / 2, (az + bz) / 2, (bx - ax) / L, (bz - az) / L, L / 2, 0.08, -1, 1.3, FURN);
    };
    rail(-7, DZ1, 7, DZ1);
    rail(-7, DZ0, -7, DZ1);
    rail(7, DZ0, 7, DZ1);
    rail(-18, DZ0, -7, DZ0);
    rail(7, DZ0, 18, DZ0);
    // Fernrohre, Bänke, Panoramatafel
    for (const x of [-4, 4]) {
      F.cyl(x, 0.25, DZ1 - 1.2, 0.06, 0.08, 1.2, 8, '#2f6b4a', { mat: metalMat });
      F.geo(paint(new THREE.CylinderGeometry(0.1, 0.14, 0.75, 10).rotateX(Math.PI / 2 - 0.1).translate(x, 1.65, DZ1 - 1.1), '#2f6b4a'), metalMat);
    }
    for (const x of [-13, 13]) {
      F.box(x, 0, 6.6, 2.2, 0.45, 0.5, '#8a6a4a', { mat: propMat, col: FURN });
      F.box(x, 0.45, 6.4, 2.2, 0.5, 0.08, '#8a6a4a', { mat: propMat });
    }
    const board = K.panel(512, 256, drawPanorama);
    F.panel(board, 0, 0.9, 7.6, 3.2, 1.6, Math.PI);
    F.box(0, 0, 7.75, 3.4, 0.9, 0.12, '#4a3020', { mat: propMat, col: FURN });
    const [sx, sz] = F.W(-12, 0.3);
    signAt(7, sx, v.y + 2.6, sz, rot + Math.PI, 4.2, 1.05);
    F.box(-13.9, 0, 0.3, 0.12, 3.2, 0.12, '#4a3020', { mat: propMat, col: FURN });
    F.box(-10.1, 0, 0.3, 0.12, 3.2, 0.12, '#4a3020', { mat: propMat, col: FURN });
    lampPost(...F.W(-17, 7));
    lampPost(...F.W(17, 7));
  }

  // ================================================================ Pistenraupen
  function buildGroomers() {
    const geo = groomerGeo();
    const spots = [];
    if (ski.garageSpot) spots.push({ x: ski.garageSpot.x, z: ski.garageSpot.z, rot: ski.garageSpot.rot });
    // eine am Rand der Panorama-Piste, eine an der Bergstation der Sesselbahn
    const p2 = ALPS.pistes.find((p) => p.n === 2);
    const k = Math.floor(p2.pts.length * 0.55);
    const [x0, z0] = p2.pts[k];
    const [x1, z1] = p2.pts[k + 1];
    const tl = Math.hypot(x1 - x0, z1 - z0);
    spots.push({ x: x0 - ((z1 - z0) / tl) * (p2.w - 3), z: z0 + ((x1 - x0) / tl) * (p2.w - 3), rot: Math.atan2(x1 - x0, z1 - z0) + 0.3 });
    const ch = ski.lifts.find((l) => l.key === 'chair');
    spots.push({ x: ch.bx - ch.ux * 4 + ch.rx * 14, z: ch.bz - ch.uz * 4 + ch.rz * 14, rot: Math.atan2(-ch.ux, -ch.uz) + 0.6 });
    spots.push({ x: -1880, z: 60, rot: Math.PI / 2 + 0.4 });
    for (const s of spots) {
      const y = heightFn(s.x, s.z);
      // dem Hang folgend leicht kippen
      const e = 2.5;
      const fx = Math.sin(s.rot);
      const fz = Math.cos(s.rot);
      const pitch = Math.atan2(heightFn(s.x + fx * e, s.z + fz * e) - heightFn(s.x - fx * e, s.z - fz * e), 2 * e);
      const g = geo.clone().rotateX(-pitch).rotateY(s.rot).translate(s.x, y + 0.02, s.z);
      put(s.x, s.z, 'props', propMat, g);
      obb(s.x, s.z, fx, fz, 4.1, 2.5, y - 1, y + 3.1);
    }
  }

  return {};
}

// ---------------------------------------------------------------- Geometrien

/** Quader entlang einer Strecke a→b (Breite w quer, Höhe h nach oben ab der Strecke). */
function segBox(xa, ya, za, xb, yb, zb, w, h, hex, down = false) {
  const L = Math.hypot(xb - xa, zb - za);
  const ux = (xb - xa) / L;
  const uz = (zb - za) / L;
  const lx = -uz * w / 2;
  const lz = ux * w / 2;
  const y0a = down ? ya - h : ya;
  const y0b = down ? yb - h : yb;
  const c = [
    [xa - lx, y0a, za - lz], [xa + lx, y0a, za + lz], [xb + lx, y0b, zb + lz], [xb - lx, y0b, zb - lz],
    [xa - lx, y0a + h, za - lz], [xa + lx, y0a + h, za + lz], [xb + lx, y0b + h, zb + lz], [xb - lx, y0b + h, zb - lz],
  ];
  const faces = [[4, 5, 6, 7], [0, 3, 2, 1], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  const pos = [];
  for (const [a, b, cc, d] of faces) for (const k of [a, b, cc, a, cc, d]) pos.push(...c[k]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return paint(g, hex);
}

/** Rote Gondelkabine, Ursprung an der Seilklemme. */
function gondolaCabin() {
  const red = '#c51f2a';
  const parts = [
    box(0.3, 0.3, 0.6, '#3a3f45').translate(0, -0.3, 0),
    box(0.12, 2.1, 0.12, '#8d939a').translate(0, -2.5, 0),
    box(1.2, 0.1, 0.12, '#8d939a').translate(0, -2.55, 0),
    box(1.9, 1.1, 2.0, red).translate(0, -4.85, 0),
    box(1.84, 0.78, 1.94, '#22303b').translate(0, -3.77, 0),
    box(1.94, 0.3, 2.04, '#d9dde0').translate(0, -2.99, 0),
    box(1.6, 0.12, 1.7, '#e9ecee').translate(0, -2.69, 0),
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(0.1, 0.8, 0.1, red).translate(sx * 0.92, -3.77, sz * 0.97));
  parts.push(box(1.92, 0.06, 2.02, '#f2f2f2').translate(0, -4.1, 0));
  return mergeGeometries(parts);
}

/** Vierersessel, Ursprung an der Seilklemme, Blick in Fahrtrichtung (+z). */
function chairGeo() {
  const seat = '#1f3c6e';
  const frame = '#8d939a';
  const parts = [
    box(0.3, 0.28, 0.5, '#3a3f45').translate(0, -0.28, 0),
    box(0.1, 2.0, 0.1, frame).translate(0, -2.25, -0.35),
    box(2.3, 0.1, 0.1, frame).translate(0, -2.3, -0.35),
    box(2.2, 0.14, 0.6, seat).translate(0, -2.65, 0.05),
    box(2.2, 0.62, 0.1, seat).rotateX(-0.15).translate(0, -2.55, -0.3),
    box(2.25, 0.06, 0.06, frame).translate(0, -1.55, 0.55),
  ];
  for (const sx of [-1.12, 1.12]) {
    parts.push(box(0.06, 1.1, 0.06, frame).translate(sx, -2.6, 0.4));
    parts.push(box(0.06, 0.06, 0.9, frame).translate(sx, -1.55, 0.1));
  }
  return mergeGeometries(parts);
}

/** Schleppbügel (eingezogen), Ursprung am Seil. */
function tbarGeo() {
  return mergeGeometries([
    box(0.22, 0.25, 0.3, '#3a3f45').translate(0, -0.25, 0),
    box(0.3, 0.45, 0.3, '#e0a020').translate(0, -0.75, 0),
    box(0.05, 2.4, 0.05, '#5f656c').translate(0, -3.15, 0),
    box(1.1, 0.07, 0.07, '#e0a020').translate(0, -3.2, 0),
  ]);
}

/** Stütze: Mast, Querträger, Rollenbatterien (lokal +z = Fahrtrichtung). */
function towerGeo(key, T, H) {
  const g2 = T.gauge / 2;
  const big = key === 'gondola';
  const r0 = big ? 0.85 : key === 'chair' ? 0.5 : 0.3;
  const parts = [
    box(r0 * 2.6, 0.6, r0 * 2.6, '#a9a49b').translate(0, -0.4, 0),
    cyl(r0 * 0.6, r0, H - 0.9, 10, '#8d939a'),
    box(T.gauge + 1.4, big ? 0.6 : 0.4, big ? 0.7 : 0.45, '#8d939a').translate(0, H - 1.0, 0),
  ];
  for (const sx of [-1, 1]) {
    parts.push(box(0.35, 0.45, big ? 4 : key === 'chair' ? 2.4 : 1.2, '#2d3136').translate(sx * g2, H - 0.5, 0));
  }
  if (key !== 'tbar') {
    // Wartungssteg und Leiter
    parts.push(box(T.gauge + 1.2, 0.08, 0.9, '#c9a227').translate(0, H - 1.5, big ? 0.8 : 0.6));
    parts.push(box(0.4, H - 2, 0.05, '#6c737a').translate(0, 0.5, r0 + 0.05));
  }
  return mergeGeometries(parts);
}

/** Umlenkrad (waagrecht), Radius R. */
function bullwheelGeo(R) {
  const parts = [
    paint(new THREE.TorusGeometry(R, 0.14, 6, 36).rotateX(Math.PI / 2), '#2b2e33'),
    paint(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 12), '#5f656c'),
  ];
  for (let k = 0; k < 6; k++) {
    parts.push(paint(new THREE.BoxGeometry(R, 0.12, 0.16), '#c9a227').translate(R / 2, 0, 0).rotateY((k * Math.PI) / 3));
  }
  return mergeGeometries(parts);
}

/** Pistenraupe: rotes Führerhaus, Ketten, Schild vorne, Fräse hinten (lokal +z = vorne). */
function groomerGeo() {
  const red = '#c8202a';
  const parts = [];
  for (const sx of [-1, 1]) {
    parts.push(box(1.0, 0.95, 4.2, '#1e1f22').translate(sx * 1.75, 0, 0));
    for (const sz of [-1, 1]) parts.push(paint(new THREE.CylinderGeometry(0.47, 0.47, 1.0, 12).rotateZ(Math.PI / 2).translate(sx * 1.75, 0.47, sz * 2.1), '#1e1f22'));
    for (let k = -2; k <= 2; k++) parts.push(paint(new THREE.CylinderGeometry(0.36, 0.36, 1.04, 10).rotateZ(Math.PI / 2).translate(sx * 1.75, 0.42, k * 0.9), '#5f656c'));
  }
  parts.push(box(2.5, 0.65, 4.4, red).translate(0, 0.55, 0));
  parts.push(box(2.2, 1.5, 2.0, red).translate(0, 1.2, 0.7));
  parts.push(box(2.24, 0.85, 1.7, '#1d2a35').translate(0, 1.75, 0.72));
  parts.push(box(2.0, 0.85, 0.06, '#1d2a35').translate(0, 1.75, 1.72));
  parts.push(box(2.3, 0.12, 2.1, '#e7e7e2').translate(0, 2.7, 0.7));
  parts.push(box(1.6, 0.14, 0.25, '#ff9a1a').translate(0, 2.82, 0.7));
  parts.push(box(2.4, 0.9, 1.8, red).translate(0, 1.2, -1.2));
  parts.push(box(0.2, 0.7, 0.2, '#3a3a3a').translate(0.8, 2.1, -1.6));
  // Schild vorne an zwei Armen
  parts.push(box(4.8, 1.15, 0.22, '#7a7f86').rotateX(-0.2).translate(0, 0.15, 3.25));
  for (const sx of [-0.8, 0.8]) parts.push(box(0.2, 0.2, 1.4, '#4a4f55').translate(sx, 0.6, 2.4));
  // Fräse und Finisher hinten
  parts.push(box(4.5, 0.6, 1.0, '#7a7f86').translate(0, 0.12, -2.95));
  parts.push(box(4.5, 0.05, 1.3, '#26282b').translate(0, 0.04, -4.05));
  for (const sx of [-0.6, 0.6]) parts.push(box(0.2, 0.2, 1.2, '#4a4f55').translate(sx, 0.5, -2.3));
  return mergeGeometries(parts);
}

/**
 * Chalet: Sockel, Geschosse (p = Putz, w = Holz), Giebel nach ±z, Schneedach, Balkon vorne,
 * Fenster mit Läden. Gibt { body, win, top } in lokalen Koordinaten zurück.
 */
function chaletGeo({ w, d, floors, shutters, rand, sideBalconies = false, front = true, shop = false }) {
  const FH = 2.9;
  const body = [];
  const win = [];
  const PLASTER = '#efe8dc';
  const WOOD = '#8b5a33';
  const DARK = '#6b4225';
  body.push(box(w + 0.3, 0.6, d + 0.3, '#8f8a82').translate(0, -0.4, 0));
  for (let k = 0; k < floors.length; k++) {
    const wood = floors[k] === 'w';
    body.push(box(w + (wood ? 0.14 : 0), FH, d + (wood ? 0.14 : 0), wood ? WOOD : PLASTER).translate(0, k * FH + 0.2, 0));
  }
  const H = floors.length * FH + 0.2;
  const pitch = 0.55;
  const rise = (w / 2) * pitch;
  const over = 0.9;
  // Giebel
  for (const sz of [-1, 1]) {
    const t = new THREE.BufferGeometry();
    const z = sz * (d / 2 + 0.07);
    t.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2 - 0.07, H, z, w / 2 + 0.07, H, z, 0, H + rise, z], 3));
    t.computeVertexNormals();
    body.push(paint(t, WOOD));
    win.push(box(0.9, 0.9, 0.08, '#ffffff').translate(0, H + rise * 0.25, z));
  }
  // Dach: zwei Schneeflächen mit dunkler Unterkante
  const ang = Math.atan(pitch);
  const half = w / 2 + over;
  const slope = half / Math.cos(ang);
  for (const sx of [-1, 1]) {
    const cx = sx * half / 2;
    const cy = H + rise - (half / 2) * pitch;
    body.push(paint(new THREE.BoxGeometry(slope, 0.4, d + 2 * over), '#f2f5f8').rotateZ(-sx * ang).translate(cx, cy + 0.22, 0));
    body.push(paint(new THREE.BoxGeometry(slope + 0.05, 0.16, d + 2 * over + 0.05), '#5b3a22').rotateZ(-sx * ang).translate(cx, cy - 0.05, 0));
  }
  const top = H + rise + 0.5;
  // Kamin
  body.push(box(0.7, 1.9, 0.7, '#8f8a82').translate(w * 0.22, H + rise - w * 0.22 * pitch - 0.3, -d * 0.2));
  body.push(box(0.9, 0.16, 0.9, '#f2f5f8').translate(w * 0.22, H + rise - w * 0.22 * pitch + 1.6, -d * 0.2));
  // Fenster (vorne/hinten und an den Seiten), Läden an verputzten Geschossen
  const winBand = (k, len, place2) => {
    const n = Math.max(1, Math.floor(len / 3.2));
    for (let i = 0; i < n; i++) {
      const o = (i + 0.5) * (len / n) - len / 2;
      place2(o, k);
    }
  };
  for (let k = 0; k < floors.length; k++) {
    const y = k * FH + 0.2 + 0.85;
    const plaster = floors[k] === 'p';
    for (const sz of [-1, 1]) {
      winBand(k, w, (o) => {
        if (k === 0 && sz > 0 && Math.abs(o) < 1.1 && !shop) return;
        win.push(box(1.05, 1.25, 0.1, '#ffffff').translate(o, y, sz * (d / 2 + 0.03)));
        if (plaster) for (const s of [-1, 1]) body.push(box(0.5, 1.25, 0.05, shutters).translate(o + s * 0.82, y, sz * (d / 2 + 0.06)));
      });
    }
    for (const sx of [-1, 1]) {
      if (shop && k === 0 && sx > 0) {
        for (const o of [-d / 4, d / 4]) win.push(box(0.1, 1.9, d / 2 - 1.2, '#ffffff').translate(sx * (w / 2 + 0.03), 0.6, o));
        continue;
      }
      winBand(k, d, (o) => {
        win.push(box(0.1, 1.25, 1.05, '#ffffff').translate(sx * (w / 2 + 0.03), y, o));
        if (plaster) for (const s of [-1, 1]) body.push(box(0.05, 1.25, 0.5, shutters).translate(sx * (w / 2 + 0.06), y, o + s * 0.82));
      });
    }
  }
  // Haustür vorne
  if (!shop) body.push(box(1.1, 2.15, 0.1, '#5b3a22').translate(0, 0.2, d / 2 + 0.04));
  else body.push(box(0.1, 2.2, 1.3, '#5b3a22').translate(w / 2 + 0.04, 0.2, 0));
  // Balkon(e) im ersten Obergeschoss
  const balcony = (len, along) => {
    const parts = [
      box(len, 0.14, 1.3, DARK).translate(0, FH + 0.2, 0.65),
      box(len, 0.95, 0.07, DARK).translate(0, FH + 0.34, 1.27),
      box(0.07, 0.95, 1.3, DARK).translate(-len / 2, FH + 0.34, 0.65),
      box(0.07, 0.95, 1.3, DARK).translate(len / 2, FH + 0.34, 0.65),
    ];
    for (let k = 0; k < Math.floor(len / 0.5); k++) parts.push(box(0.06, 0.8, 0.04, DARK).translate(-len / 2 + 0.25 + k * 0.5, FH + 0.34, 1.25));
    return along(mergeGeometries(parts));
  };
  if (floors.length >= 2) {
    if (front) body.push(balcony(w * 0.86, (g) => g.translate(0, 0, d / 2)));
    if (sideBalconies) {
      for (let k = 1; k < floors.length; k++) {
        for (const sx of [-1, 1]) {
          body.push(balcony(d * 0.9, (g) => g.translate(0, (k - 1) * FH, 0).rotateY(sx * Math.PI / 2).translate(sx * w / 2, 0, 0)));
        }
      }
    }
  }
  return { body, win, top };
}

// ---------------------------------------------------------------- Schilder

/** Ein Atlas für alle Schilder (16 Felder à 512 × 128): Text leuchtet nachts. */
function signAtlas(renderer) {
  const S = 1024;
  const items = [
    { t: 'BERGBAHN' }, { t: 'SESSELBAHN' }, { t: 'SCHLEPPLIFT' }, { t: 'HOTEL SCHNEEROSE', bg: '#5a1f22' },
    { t: 'SKIVERLEIH', bg: '#1f3c6e' }, { t: 'ALMHÜTTE' }, { t: 'GIPFELRESTAURANT' }, { t: 'AUSSICHTSPUNKT', bg: '#2f4a2a' },
    { t: 'FUNPARK', bg: '#ff8a1c', fg: '#1b1b1b' },
  ];
  for (const p of ALPS.pistes) if (p.n) items.push({ piste: p });
  const draw = (emit) => (g) => {
    g.fillStyle = emit ? '#000' : '#333';
    g.fillRect(0, 0, S, S);
    items.forEach((it, i) => {
      const x = (i % 2) * 512;
      const y = Math.floor(i / 2) * 128;
      if (it.piste) {
        const p = it.piste;
        g.fillStyle = emit ? '#000' : '#f4f6f8';
        g.fillRect(x + 4, y + 4, 504, 120);
        g.fillStyle = emit ? '#000' : PISTE_COLORS[p.c];
        g.beginPath();
        g.arc(x + 66, y + 64, 50, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = emit ? '#7a6a4a' : '#ffffff';
        g.font = 'bold 64px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(p.n), x + 66, y + 68);
        g.fillStyle = emit ? '#6a5a3a' : '#1b1b1b';
        g.font = 'bold 46px sans-serif';
        g.textAlign = 'left';
        g.fillText(p.name, x + 134, y + 68);
        return;
      }
      g.fillStyle = emit ? '#000' : it.bg || '#4a2f1d';
      g.fillRect(x + 4, y + 4, 504, 120);
      g.strokeStyle = emit ? '#000' : '#c9a66b';
      g.lineWidth = 6;
      g.strokeRect(x + 12, y + 12, 488, 104);
      g.fillStyle = emit ? '#ffd27a' : it.fg || '#f3e6c8';
      g.font = `bold ${it.t.length > 13 ? 50 : 62}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(it.t, x + 256, y + 68);
    });
  };
  const map = TX.canvasTexture(renderer, S, S, draw(false));
  const emit = TX.canvasTexture(renderer, S, S, draw(true));
  const mat = new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: emit, emissiveIntensity: 0, roughness: 0.6 });
  return {
    mat,
    quad(slot, w, h) {
      const g = new THREE.PlaneGeometry(w, h);
      const uv = g.attributes.uv;
      const u0 = (slot % 2) * 0.5;
      const row = Math.floor(slot / 2);
      const v0 = 1 - (row + 1) / 8;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * 0.5, v0 + uv.getY(i) / 8);
      return g;
    },
  };
}

/** Pistenplan für die Tafel am Dorfplatz (von Osten gesehen: Gipfel oben). */
function drawTrailMap(g, w, h) {
  g.fillStyle = '#dfe8f2';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#9fb3c8';
  g.beginPath();
  g.moveTo(0, 120);
  g.lineTo(90, 70);
  g.lineTo(170, 95);
  g.lineTo(260, 20);
  g.lineTo(350, 90);
  g.lineTo(430, 60);
  g.lineTo(512, 110);
  g.lineTo(512, 0);
  g.lineTo(0, 0);
  g.fill();
  // Weltkoordinaten → Tafel: z nach rechts, x nach oben
  const P = (x, z) => [w / 2 + (z / 1400) * w, h - 30 - ((-1820 - x) / 1150) * (h - 60)];
  g.lineCap = 'round';
  for (const p of ALPS.pistes) {
    g.strokeStyle = PISTE_COLORS[p.c];
    g.lineWidth = p.c === 'park' ? 7 : 5;
    g.beginPath();
    p.pts.forEach(([x, z], i) => { const [u, v] = P(x, z); if (i) g.lineTo(u, v); else g.moveTo(u, v); });
    g.stroke();
  }
  g.strokeStyle = '#333';
  g.lineWidth = 2;
  g.setLineDash([6, 4]);
  for (const L of Object.values(ALPS.lifts)) {
    const [u0, v0] = P(L.a[0], L.a[1]);
    const [u1, v1] = P(L.b[0], L.b[1]);
    g.beginPath();
    g.moveTo(u0, v0);
    g.lineTo(u1, v1);
    g.stroke();
  }
  g.setLineDash([]);
  g.fillStyle = '#1b1b1b';
  g.font = 'bold 22px sans-serif';
  g.textAlign = 'left';
  g.fillText('PISTENPLAN', 12, h - 10);
  g.font = 'bold 14px sans-serif';
  for (const p of ALPS.pistes) {
    if (!p.n) continue;
    const [u, v] = P(...p.pts[Math.floor(p.pts.length / 2)]);
    g.fillStyle = PISTE_COLORS[p.c];
    g.beginPath();
    g.arc(u, v, 9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.fillText(String(p.n), u, v + 5);
  }
}

/** Panoramatafel am Aussichtspunkt: Stadt, Flugplatz, Windräder. */
function drawPanorama(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#8ec3ea');
  sky.addColorStop(1, '#e4f1fb');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#7ea05a';
  g.fillRect(0, 150, w, h - 150);
  g.fillStyle = '#5a6f86';
  for (let k = 0; k < 14; k++) {
    const x = 250 + k * 16;
    const bh = 30 + ((k * 37) % 60);
    g.fillRect(x, 150 - bh, 12, bh);
  }
  g.fillStyle = '#9a9a9a';
  g.fillRect(60, 160, 150, 8);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 2;
  for (const x of [430, 470]) {
    g.beginPath();
    g.moveTo(x, 150);
    g.lineTo(x, 100);
    g.stroke();
    for (let a = 0; a < 3; a++) {
      g.beginPath();
      g.moveTo(x, 100);
      g.lineTo(x + Math.cos(a * 2.1) * 18, 100 + Math.sin(a * 2.1) * 18);
      g.stroke();
    }
  }
  g.fillStyle = '#1b1b1b';
  g.font = 'bold 18px sans-serif';
  g.textAlign = 'center';
  g.fillText('FLUGPLATZ', 135, 190);
  g.fillText('STADT', 350, 190);
  g.fillText('WINDPARK', 450, 190);
  g.font = 'bold 26px sans-serif';
  g.fillText('AUSSICHTSPUNKT · 115 m', w / 2, 236);
}
