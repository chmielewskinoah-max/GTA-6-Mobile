import { passCount } from './instpool.js';
import * as THREE from 'three';
import { imNebel } from './nebellicht.js';
import { LICHT } from './nachtlicht.js';
import { bewegeKlappe, klappenWinkel } from './frencini.js';
import { RadInstanzen, radDrehung, zufallsFelge } from './raeder.js';
import { Schilder, ausFeld, zufallsSatz } from './kennzeichen.js';
import { applyTune } from './tuning.js';
import { buildCarTypes, carMaterials, driverGeometries, wheelLoGeometry, DRIVER_SCALE } from './cars.js';
import { beamTexture, glowTexture } from './textures.js';
import { mulberry32 } from './textures.js';
import { CarDamage } from './damage.js';
import { TireMarks } from './marks.js';
import { segBox } from './combat.js';
import { nearCity, bridgeAt } from './city/plan.js';
import { CityDrivers } from './city/drivers.js';

// Parkende Autos am Straßenrand + fließender Verkehr (Rechtsverkehr).

export const MAX_TRAFFIC = 30;
const DESPAWN = 150;
const ACCEL = 3.5;
const BRAKE = 9;
// Detailstufen: nahe Autos mit vollem Modell (Schatten an), alle anderen vereinfacht.
const HI_CAP = 12;         // detaillierte Autos pro Modell gleichzeitig
const HI_CAP_MAX = 20;     // ... beim Detailgrad Ultra
const LOD_IN = 45;         // ab dieser Entfernung zur Kamera detailliert ...
const LOD_OUT = 52;        // ... und erst ab dieser wieder vereinfacht (kein Flackern)
const LOD_FAR = 120;       // ab hier nur noch eine einfache Hülle
const LOD_STEP = 0.2;      // Sekunden zwischen zwei Prüfungen
const PARTS = ['paint', 'glass', 'trim', 'lights'];
// Gelände und Highway
const GRAV = 16;           // Schwerkraft für Autos (m/s², etwas mehr als echt – Sprünge wirken satter)
const KANTE = 1.3;         // steiler als das (gut 50°) ist keine Rampe mehr, sondern eine Wand oder Kante
const MAX_STEIG = 14;      // schneller geht es über keine Kuppe nach oben (m/s)
const ECKEN = [[-1, 1], [0, 1], [1, 1], [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0]]; // Ecken und Kanten des Autos (quer, längs)
const HW_SPAWN_MIN = 70;   // Highway-Verkehr erscheint in diesem Abstand ...
const HW_SPAWN_MAX = 280;
const HW_DESPAWN = 340;    // ... und verschwindet erst weiter weg (lange Sichtachsen)
const HW_LAT = 6;          // erlaubte Querbeschleunigung in Kurven (m/s²)
const HW_BRAKE = 3.5;      // vorausschauendes Bremsen vor Kurven (m/s²)

// Fahrphysik für vom Spieler gesteuerte / rollende Autos.
// Leistung und Fahrverhalten stehen pro Modell in cars.js (perf / handling).
/** Tacho zeigt 1,5-mal die Geschwindigkeit in der Spielwelt (300 km/h Anzeige = 200 km/h in der Welt). */
export const SPEED_DISPLAY = 1.5;
/** Was Tacho, Menüs und Meldungen anzeigen: nur die Hälfte des inneren Tachowerts (0.81.1). Die Physik rechnet weiter mit SPEED_DISPLAY. */
export const TACHO = 0.5;
/** m/s in der Spielwelt → angezeigte km/h */
export const ANZEIGE = 3.6 * SPEED_DISPLAY * TACHO;
/** Beschleunigung: echte Zeiten × 0,7 auf dem Tacho (etwas kräftiger als in echt). */
const TIME_SCALE = 0.7;
export const ACCEL_SCALE = TIME_SCALE * SPEED_DISPLAY;
const MAX_REV = 12.5; // rückwärts höchstens (Spielwelt; ≈ 68 km/h auf dem Tacho)
const HB_DECEL = 5;        // Verzögerung mit blockierten Hinterrädern (m/s²)
/** Bremse des gefahrenen Autos: 1,5 × der Modellwert aus cars.js (perf.brake) – kürzerer Bremsweg. */
export const BRAKE_GAIN = 1.5;
const MAX_SKIDS = 700;     // Bremsspur-Segmente (Ringpuffer)
const SKIN_TONES = ['#f2cdb0', '#e5b48f', '#d09a72', '#b57d56', '#8d5b3c', '#634029'];
const SHIRTS = ['#c0392b', '#2c6fbb', '#f2f2f0', '#222326', '#e3b23c', '#5b8c5a', '#8e44ad', '#16a085', '#7f8c8d', '#1f3a5f'];

const TOP_STEP = 0.2;       // Auflösung des Dachprofils (m)
const DONUT_W = 2.4;       // Drehrate beim Donut (rad/s, Vollgas + voller Einschlag)
const LAUNCH_GAIN = 0.33;  // Launch Control: so viel mehr Vortrieb (bis ca. 150 km/h voll, aus bei 210)
const SNOW_GRIP = 0.71;    // Haftung im Schnee (1 = trockener Asphalt)
const SNOW_GRIP_ROAD = 0.825; // geräumte, festgefahrene Schneefahrbahn
const MAX_SNOW_TRACKS = 2000; // Reifenspuren im Schnee (Ringpuffer)

/**
 * Oberkante der Karosserie entlang der Länge (Mitte des Autos): Haube, Scheibe, Dach, Heck.
 * Daraus ergibt sich, wo man auf einem Auto steht.
 */
function topProfile(t) {
  const n = Math.ceil(t.length / TOP_STEP) + 1;
  const prof = new Float32Array(n).fill(-1);
  const z0 = -t.length / 2;
  for (const part of ['paint', 'glass', 'trim']) {
    const pos = t.hi[part]?.attributes.position;
    if (!pos) continue;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getX(i)) > t.width * 0.3) continue;
      const k = Math.round((pos.getZ(i) - z0) / TOP_STEP);
      if (k >= 0 && k < n && pos.getY(i) > prof[k]) prof[k] = pos.getY(i);
    }
  }
  // Abschnitte ohne eigene Ecke zwischen den Nachbarn auffüllen
  let last = -1;
  for (let k = 0; k < n; k++) {
    if (prof[k] < 0) continue;
    if (last < 0) for (let q = 0; q < k; q++) prof[q] = prof[k];
    else for (let q = last + 1; q < k; q++) prof[q] = prof[last] + ((prof[k] - prof[last]) * (q - last)) / (k - last);
    last = k;
  }
  for (let q = last + 1; q < n; q++) prof[q] = last >= 0 ? prof[last] : 1.2;
  return prof;
}

/**
 * Drittes Automodell für die Ferne (~130 Dreiecke statt ~900): Querschnitte durch das vereinfachte Modell,
 * zu einer Hülle verbunden. Vertexfarbe: hell = Lack (× Wagenfarbe), dunkel = Glas, Schweller, Räder.
 */
function farGeometry(t) {
  const K = 13;
  const L = t.length - 0.06;
  const S = Array.from({ length: K }, () => ({ b: [], g: [] }));
  for (const part of ['paint', 'trim', 'glass']) {
    const geo = t.lo[part];
    const pos = geo?.attributes.position;
    if (!pos) continue;
    const ix = geo.index;
    const n = ix ? ix.count : pos.count;
    const v = (i) => { const k = ix ? ix.getX(i) : i; return [pos.getX(k), pos.getY(k), pos.getZ(k)]; };
    for (let i = 0; i < n; i += 3) {
      const T = [v(i), v(i + 1), v(i + 2)];
      const z0 = Math.min(T[0][2], T[1][2], T[2][2]);
      const z1 = Math.max(T[0][2], T[1][2], T[2][2]);
      for (let k = Math.max(0, Math.ceil(((z0 + L / 2) / L) * (K - 1))); k < K; k++) {
        const z = -L / 2 + (k / (K - 1)) * L;
        if (z > z1) break;
        for (let e = 0; e < 3; e++) {
          const a = T[e];
          const b = T[(e + 1) % 3];
          if ((a[2] - z) * (b[2] - z) > 0 || a[2] === b[2]) continue;
          const u = (z - a[2]) / (b[2] - a[2]);
          S[k][part === 'glass' ? 'g' : 'b'].push([Math.abs(a[0] + (b[0] - a[0]) * u), a[1] + (b[1] - a[1]) * u]);
        }
      }
    }
  }
  // Querschnitt: Schweller, Gürtellinie (Glasunterkante) und Dach
  const Q = [];
  S.forEach((s, k) => {
    if (!s.b.length) return;
    const all = [...s.b, ...s.g];
    const mid = all.filter((p) => p[0] < t.width * 0.22);
    const yt = Math.max(...(mid.length ? mid : all).map((p) => p[1]));
    const yb = Math.max(0.2, Math.min(...s.b.map((p) => p[1])));
    const gy = s.g.length ? Math.min(...s.g.map((p) => p[1])) : Infinity;
    const cabin = yt - gy > 0.16;
    const y1 = cabin ? Math.max(gy, yb + 0.2) : yb + (yt - yb) * 0.72;
    const w1 = Math.max(0.3, ...s.b.filter((p) => p[1] <= y1 + 0.05).map((p) => p[0]));
    const wt = Math.min(w1, Math.max(0.25, ...all.filter((p) => p[1] > yt - 0.12).map((p) => p[0])));
    const top = s.g.length && Math.max(...s.g.map((p) => p[1])) > yt - 0.03;
    Q.push({ z: -L / 2 + (k / (K - 1)) * L, yb, y1: Math.min(y1, yt - 0.01), yt, w1, wt, cabin, top });
  });
  const pos = [];
  const col = [];
  const LACK = [1, 1, 1];
  const GLAS = [0.05, 0.06, 0.08];
  const DARK = [0.06, 0.06, 0.07];
  const quad = (a, b, c, d, f) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) col.push(...f); };
  const ring = (q) => [[-q.w1, q.yb, q.z], [-q.w1, q.y1, q.z], [-q.wt, q.yt, q.z], [q.wt, q.yt, q.z], [q.w1, q.y1, q.z], [q.w1, q.yb, q.z]];
  for (let i = 0; i + 1 < Q.length; i++) {
    const a = ring(Q[i]);
    const b = ring(Q[i + 1]);
    const side = Q[i].cabin && Q[i + 1].cabin ? GLAS : LACK;
    const roof = Q[i].cabin !== Q[i + 1].cabin || (Q[i].top && Q[i + 1].top) ? GLAS : LACK;
    for (let e = 0; e < 5; e++) quad(a[e], b[e], b[e + 1], a[e + 1], e === 2 ? roof : e === 1 || e === 3 ? side : LACK);
  }
  for (const [q, s] of [[Q[0], 0], [Q[Q.length - 1], 1]]) {
    const r = ring(q);
    for (const [a, b, c, d] of [[0, 1, 4, 5], [1, 2, 3, 4]]) s ? quad(r[a], r[d], r[c], r[b], LACK) : quad(r[a], r[b], r[c], r[d], LACK);
  }
  const w = t.width / 2 + 0.01;
  for (const z of [-0.29, 0.31]) for (const s of [-1, 1]) {
    const p = [[s * w, 0.02, z * L - 0.32], [s * w, 0.66, z * L - 0.32], [s * w, 0.66, z * L + 0.32], [s * w, 0.02, z * L + 0.32]];
    s > 0 ? quad(p[0], p[1], p[2], p[3], DARK) : quad(p[3], p[2], p[1], p[0], DARK);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const _m = new THREE.Matrix4();
const _w = new THREE.Matrix4();
const _mb = new THREE.Matrix4();
const _r = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const UP = new THREE.Vector3(0, 1, 0);
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const _pv = new THREE.Matrix4();
const _sph = new THREE.Sphere();
/** Nimmt Matrizen wie InstancedMesh.setMatrixAt entgegen, schreibt sie aber in einen eigenen Puffer. */
function matrixStore(n) {
  const src = new Float32Array(n * 16);
  const hidden = new Uint8Array(n).fill(1);
  return {
    src,
    hidden,
    setMatrixAt(i, m) {
      if (m === HIDDEN) hidden[i] = 1;
      else { hidden[i] = 0; m.toArray(src, i * 16); }
    },
  };
}
const _flags = [];
const _pose = { y: 0, pitch: 0, roll: 0, roof: false, stufe: false };
const NO_BREAK = [0, 0, 0, 0];
const _v1 = { x: 0, z: 0 };
const _v2 = { x: 0, z: 0 };
const _smp = {};
const _smp2 = {};

export class Traffic {
  constructor(scene, world, fx) {
    this.world = world;
    this.scene = scene;
    this.fx = fx;
    this.camPos = null;
    this.breakables = world.breakables || null; // zerbrechliche Objekte (Laternen, Zäune, ...)
    this.bales = world.bales || null;           // lose Heuballen
    this.signals = world.signals || null;       // Ampeln
    this.onImpact = null;     // (car, { speed, source, other }) – für Spieler-Leben
    this.onHitPerson = null;  // (pos, car, speed) – Auto erfasst Passanten (pos = npc.obj.position)
    this.rand = mulberry32(777);
    this.steerGripScale = 1.25; // aus der Einstellung „Lenkbegrenzung bei Tempo“ (80 % → 1,25)
    this.hiCap = HI_CAP;
    this.shadowRange = 72;  // so weit weg kann ein Auto noch einen Schatten in die Schattenkarte werfen
    this.driverRange = 75;
    this.lodIn = LOD_IN;        // Detailgrad (Einstellung): ab hier detaillierte Modelle
    this.lodOut = LOD_OUT;
    const rand = this.rand;
    this.types = buildCarTypes();
    const mats = carMaterials();
    this.mats = mats; // auch für die Vorschaubilder im Fahrzeug-Menü
    this.target = 0;
    this.frustum = new THREE.Frustum();
    this.projScreen = new THREE.Matrix4();

    // seltene Modelle (t.selten < 1) kommen im Verkehr und auf Parkplätzen entsprechend weniger oft vor
    const summe = this.types.reduce((s, t) => s + (t.selten ?? 1), 0);
    const pickType = () => {
      let u = rand() * summe;
      for (let i = 0; i < this.types.length; i++) if ((u -= this.types[i].selten ?? 1) < 0) return i;
      return 0;
    };
    // jede Marke hat ihre typischen Farben (die Signaturfarbe kommt doppelt so oft vor)
    const color = (type) => {
      const p = this.types[type].palette;
      return new THREE.Color(p[(rand() * p.length) | 0]);
    };

    // ---------- parkende Autos ----------
    this.parked = [];
    const H = world.city.H;
    this.city = new CityDrivers(this, world.city.lanes, H);
    for (const [x, z, heading] of this.parkingSpots(world)) {
      const type = pickType();
      const col = color(type);
      const c = { type, x, y: 0, z, heading, color: col, baseColor: col, parked: true, locked: true, ai: false, driver: false, speed: 0, spin: 0, steer: 0 };
      const g = this.groundPose(c, H(x, z) + 1);
      c.y = g.y;
      c.pitch = g.pitch;
      c.groll = g.roll;
      this.parked.push(c);
    }

    // ---------- parkende Autos im Umland (Einfahrten, Tankstelle, Diner, Hof, Flugplatz) ----------
    for (const p of world.parking || []) {
      const type = pickType();
      const c = { type, x: p.x, y: 0, z: p.z, heading: p.heading, color: color(type), parked: true, locked: true, ai: false, driver: false, speed: 0, spin: 0, steer: 0 };
      c.baseColor = c.color;
      const g = this.groundPose(c, p.y !== undefined ? p.y + 1 : -10);
      c.y = g.y;
      c.pitch = g.pitch;
      c.groll = g.roll;
      this.parked.push(c);
    }
    for (const c of this.parked) c.heim = { x: c.x, y: c.y, z: c.z, heading: c.heading, pitch: c.pitch, groll: c.groll }; // eigener Parkplatz

    // ---------- Privatfahrzeuge (gekaufte Autos des Spielers, verwaltet von garage.js) ----------
    // Je Modell ein fester Platz. Anfangs in der Garage (unsichtbar); draußen gelten sie als geparkt –
    // sie verschwinden also nie von selbst. Nur diese Autos können je dem Spieler gehören.
    this.personal = this.types.map((t, type) => {
      const col = new THREE.Color(t.palette[0]);
      return {
        type, x: 0, y: 0, z: 0, heading: 0, color: col, baseColor: col, parked: false, active: false, locked: true,
        ai: false, driver: false, speed: 0, spin: 0, steer: 0, personal: true, pvId: null, blinkT: 0,
      };
    });
    this.parked.push(...this.personal);

    // ---------- Highway: Geschwindigkeitsprofil (Auf- und Abfahrten: city/drivers.js) ----------
    this.highway = world.roads?.byName?.highway || null;
    this.hwNear = { i: 0, d: Infinity };
    if (this.highway) this.prepRoad(this.highway);

    // ---------- Verkehrs-Pool ----------
    this.cars = [];
    for (let i = 0; i < MAX_TRAFFIC; i++) {
      const type = pickType();
      const col = color(type);
      this.cars.push({
        type, color: col, baseColor: col, active: false, parked: false, ai: false, driver: false,
        x: 0, y: 0, z: 0, heading: 0, speed: 0, spin: 0, steer: 0, poolIndex: i,
      });
    }
    for (const c of [...this.parked, ...this.cars]) if (!c.personal) c.kz = zufallsSatz(this.types[c.type]); // Kennzeichen
    // Autos, die sich bewegen können (Verkehr + vom Spieler bewegte Parker)
    this.dynamic = [...this.cars, ...this.personal];
    // Frencini, Nerevo: jedes Auto bekommt eine zufällige Felge (Privatfahrzeuge: Serie bzw. Werkstatt, setLook)
    for (const c of [...this.parked, ...this.cars]) { const t = this.types[c.type]; if (t.felgen) c.felge = c.personal ? t.serie : zufallsFelge(t); }
    this.playerCar = null;

    // ---------- Instanced Meshes ----------
    // Pro Modell zwei Sätze (Lack, Glas, Anbauteile, Leuchten):
    //  lo – vereinfacht, ein fester Platz pro Auto, ohne Schatten
    //  hi – volles Modell für die nächsten Autos, Plätze werden dicht vergeben (count = belegt)
    const all = [...this.parked, ...this.cars];
    this.all = all;
    const perType = this.types.map(() => 0);
    for (const c of all) { c.slot = perType[c.type]++; c.hiSlot = -1; }
    all.forEach((c, i) => { c.wheelSlot = i * 4; });

    this.meshes = [];
    const mk = (geo, mat, n, shadow, culled = false) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.castShadow = shadow;
      m.receiveShadow = true;
      m.frustumCulled = false; // Instanzen bewegen sich – Hülle wäre sonst veraltet
      m.userData.vehicle = true; // auch in den Werkstatt-Hallen zeichnen (rooms.js)
      m.matrixAutoUpdate = false; // das Objekt selbst bleibt im Ursprung
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(m);
      // vereinfachte Autos füllt cull() vor jedem Bild selbst (nur die im Bild)
      if (!culled) this.meshes.push(m);
      return m;
    };
    const white = new THREE.Color(1, 1, 1);
    const farMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.42, side: THREE.DoubleSide });
    this.lodFar = LOD_FAR;
    this.types.forEach((t, ti) => {
      t.top = topProfile(t);
      t.topMax = Math.max(...t.top);
      const n = Math.max(1, perType[ti]);
      // Vereinfachte Autos: Matrizen und Farben erst in eigenen Puffern sammeln (fester Platz pro Auto).
      // Vor dem Zeichnen kommen nur die Autos im Bild – dicht gepackt – in die Instanzen (cull()).
      // Alle Teile (Lack, Glas, Anbauteile, Leuchten) teilen sich dieselben Matrizen.
      const stoff = (part) => mats[t.stoffe?.[part] || part];
      t.loMesh = PARTS.map((part) => mk(t.lo[part], stoff(part), n, false, true));
      for (const m of t.loMesh) {
        m.instanceMatrix = t.loMesh[0].instanceMatrix;
        m.count = 0;
      }
      t.loMesh[0].setColorAt(0, white);
      t.loMesh[0].instanceColor.setUsage(THREE.DynamicDrawUsage);
      t.farMesh = mk(farGeometry(t), farMat, n, false, true);
      t.farMesh.count = 0;
      t.farMesh.setColorAt(0, white);
      t.farMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      t.loStore = matrixStore(n);
      t.loCol = new Float32Array(n * 3).fill(1);
      t.loCars = [];
      // Detaillierte Autos ebenso: zuerst die im Bild, dahinter die, von denen man nur den Schatten
      // sehen kann. Bild und Schatten zeichnen dann verschieden viele Instanzen (passCount).
      t.hiMesh = PARTS.map((part) => passCount(mk(t.hi[part], stoff(part), HI_CAP_MAX, part !== 'lights', true)));
      for (const m of t.hiMesh) m.instanceMatrix = t.hiMesh[0].instanceMatrix;
      t.hiWheels = t.felgen ? null : passCount(mk(t.wheelHi, mats.wheel, HI_CAP_MAX * 4, true, true));
      // Instanzfarbe von Anfang an anlegen (sonst späteres Neukompilieren des Shaders)
      for (let i = 0; i < HI_CAP_MAX; i++) t.hiMesh[0].setColorAt(i, white);
      t.hiMesh[0].instanceColor.setUsage(THREE.DynamicDrawUsage);
      t.hiStore = matrixStore(HI_CAP_MAX);
      t.hiWheelStore = matrixStore(HI_CAP_MAX * 4);
      t.hiCars = [];
    });
    const fz = this.types.filter((t) => t.felgen);
    this.radNetze = fz.length ? new RadInstanzen(fz, (geo, mat, n, schatten) => passCount(mk(geo, mat, n, schatten, true)), mats.frenciniRad, mats.paint, HI_CAP_MAX) : null;
    this.schilder = new Schilder(scene); // Kennzeichen aller Autos in der Nähe
    this.wheels = mk(wheelLoGeometry(), mats.wheel, all.length * 4, false, true);
    this.wheels.count = 0;
    this.wheelStore = matrixStore(all.length * 4);
    for (const c of all) this.types[c.type].loCars[c.slot] = c;
    this.cullFrustum = new THREE.Frustum();
    this.lodTimer = 0;
    this.lightsMat = mats.lights;
    // Scheinwerferkegel auf der Straße (nachts) – ein Platz pro Auto
    this.beamMat = imNebel(new THREE.MeshBasicMaterial({
      map: beamTexture(), color: 0xffe9c4, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    }));
    // Kegel beginnt an der Stoßstange und reicht 18 m nach vorne
    this.beams = new THREE.InstancedMesh(new THREE.PlaneGeometry(7, 18).rotateX(-Math.PI / 2).translate(0, 0.05, 9), this.beamMat, all.length);
    this.beams.frustumCulled = false;
    this.beams.visible = false;
    this.beams.renderOrder = 2;
    this.beams.matrixAutoUpdate = false;
    this.beams.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.beams);
    this.meshes.push(this.beams);

    // Echtes Scheinwerferlicht für das Auto des Spielers: beleuchtet Straße, Häuser, Autos, Passanten.
    // Bleibt immer in der Szene (Stärke 0 am Tag), damit beim Umschalten nichts neu kompiliert wird.
    this.headSpot = new THREE.SpotLight(0xffe6bf, 0, 60, 0.62, 0.75, 1.3);
    this.headSpot.castShadow = false;
    scene.add(this.headSpot, this.headSpot.target);

    // Leuchtpunkte: Scheinwerfer (warmweiß) und Rücklichter (rot, beim Bremsen heller)
    const maxGlows = (MAX_TRAFFIC + 2) * 4;
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxGlows * 3), 3).setUsage(THREE.DynamicDrawUsage));
    gGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(maxGlows * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.glowMat = imNebel(new THREE.PointsMaterial({
      map: glowTexture(), size: 1.1, sizeAttenuation: true, vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 1,
    }));
    this.glows = new THREE.Points(gGeo, this.glowMat);
    this.glows.frustumCulled = false;
    this.glows.renderOrder = 3;
    this.glows.matrixAutoUpdate = false;
    scene.add(this.glows);
    this.night = 0;
    world.nachtlicht?.quellen.push((N) => this.leuchten(N));

    // Bremsspuren (Drift / Handbremse): dunkle Streifen hinter den Hinterrädern
    // (liegen etwas über dem sichtbaren Belag; stärkerer Tiefenversatz als Fahrbahn und Markierungen)
    this.skidMat = new THREE.MeshBasicMaterial({
      color: 0x0c0c0c, transparent: true, opacity: 0.5, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12,
    });
    this.skids = new TireMarks(scene, this.skidMat, MAX_SKIDS, 0.24, 0.35);
    // Reifenspuren im Schnee: graublaue Rinnen hinter den Hinterrädern, folgen dem Hang
    this.snowMat = new THREE.MeshBasicMaterial({
      color: 0x8793a3, transparent: true, opacity: 0.42, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12,
    });
    this.snowTracks = new TireMarks(scene, this.snowMat, MAX_SNOW_TRACKS, 0.34, 0.7);
    all.forEach((c, i) => { c.beamSlot = i; });

    // Fahrer (Oberkörper + Kopf) – ein Platz pro Verkehrsauto + einer für das Spielerauto
    const dg = driverGeometries();
    const dmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    this.driverTorso = new THREE.InstancedMesh(dg.torso, dmat, MAX_TRAFFIC + 1);
    this.driverHead = new THREE.InstancedMesh(dg.head, dmat, MAX_TRAFFIC + 1);
    const tmpC = new THREE.Color();
    // Farben und Matrizen je Fahrer; cull() packt nur die in der Nähe und im Bild in die Instanzen
    // (Schatten braucht es keinen: die Figur sitzt im Auto, das selbst einen wirft)
    this.driverStore = matrixStore(MAX_TRAFFIC + 1);
    this.driverCol = [new Float32Array((MAX_TRAFFIC + 1) * 3), new Float32Array((MAX_TRAFFIC + 1) * 3)];
    for (let i = 0; i <= MAX_TRAFFIC; i++) {
      const own = i === MAX_TRAFFIC;
      tmpC.set(own ? '#7a7d55' : SHIRTS[(rand() * SHIRTS.length) | 0]).toArray(this.driverCol[0], i * 3);
      tmpC.set(own ? '#c08a62' : SKIN_TONES[(rand() * SKIN_TONES.length) | 0]).toArray(this.driverCol[1], i * 3);
    }
    this.driverHead.instanceMatrix = this.driverTorso.instanceMatrix;
    for (const m of [this.driverTorso, this.driverHead]) {
      m.setColorAt(0, tmpC);
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = false;
      m.matrixAutoUpdate = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(m);
    }

    for (const c of all) {
      c.color.toArray(this.types[c.type].loCol, c.slot * 3);
      this.writeMatrices(c);
    }
    this.flush();
    // Schadensmodell (eigene Modelle für beschädigte Autos, Rauch, Feuer, Explosionen)
    this.damage = new CarDamage(scene, this, fx);
  }

  /** Lackfarbe neu setzen (z. B. ausgebranntes Wrack). */
  /**
   * Werkstatt-Optik (Lackart, Felgen, Spoiler, … – carlook.js) für ein Auto setzen.
   * color (optional): Lackfarbe, z. B. für die Vorschau im Werkstatt-Menü.
   */
  setLook(c, up, color) {
    if (color) {
      const col = new THREE.Color(color);
      if (!c.color.equals(col)) {
        c.color = col;
        this.recolor(c);
      }
    }
    const F = this.types[c.type].felgen;
    if (F) c.felge = (F[up?.rims || 0] || F[0]).nr;
    c.klappeFest = !!up?.spoiler; // nachgerüsteter Spoiler: die Klappe darunter bleibt eingefahren
    this.damage.setLook(c, up);
    this.writeMatrices(c);
  }

  recolor(c) {
    const t = this.types[c.type];
    c.color.toArray(t.loCol, c.slot * 3);
  }

  /** Schaden vergessen (Auto wird für einen neuen Verkehrsteilnehmer wiederverwendet). */
  resetDamage(c) {
    if (c.dmg) {
      this.damage.dropVisual(c);
      this.damage.list.delete(c);
      c.dmg = null;
    }
    if (c.baseColor && c.color !== c.baseColor) {
      c.color = c.baseColor;
      this.recolor(c);
    }
    c.spinOut = 0;
    c.slip = 0;
    c.yawRate = 0;
    c.drift = 0;
    c.klappe = 0;
    c.klappeAuf = false;
    if (c.personal) return;
    // anderes Auto: neues Kennzeichen, neue Felge, Umbauten aus der Werkstatt weg (nur auf Zeit, garage.js)
    const t = this.types[c.type];
    c.kz = zufallsSatz(t);
    if (c.temp) {
      c.temp = null;
      applyTune(c, t, null);
      c.klappeFest = false;
      this.damage.setLook(c, null);
    }
    if (t.felgen) c.felge = zufallsFelge(t);
  }

  /** Umgebautes fremdes Auto weit weg: wieder Serie; war es geparkt, steht es wieder an seinem Platz. */
  vergiss(c, heim) {
    if (c.player || c.personal) return;
    this.resetDamage(c);
    if (heim && c.heim && !this.all.some((o) => o !== c && Traffic.present(o) && Math.hypot(o.x - c.heim.x, o.z - c.heim.z) < 4)) Object.assign(c, c.heim, { speed: 0, slip: 0, yawRate: 0, roll: 0, squat: 0, steer: 0, locked: true, broken: false });
    this.writeMatrices(c);
    this.lodTimer = 0;
  }

  /** 0 = kein Verkehr, 1 = maximal */
  setDensity(d) {
    this.base = THREE.MathUtils.clamp(d, 0, 1);
    this.soft = false;
    this.retarget();
  }

  /** Tageszeit: 1 = so viele Autos wie eingestellt (daily.js). */
  setScale(f) {
    if (f === this.scale) return;
    this.scale = f;
    this.soft = true;
    this.retarget();
  }

  retarget() {
    this.target = Math.min(MAX_TRAFFIC, Math.round((this.base ?? 0) * MAX_TRAFFIC * (this.scale ?? 1)));
  }

  get activeCount() {
    return this.cars.filter((c) => c.active && c.ai).length;
  }

  /** Sichtbar in der Welt (parkend oder im Verkehr). */
  static present(c) {
    return c.parked || c.active;
  }

  // ---------- Matrizen ----------

  writeMatrices(c) {
    const t = this.types[c.type];
    if (!c.parked && !c.active) {
      if (c.hiSlot >= 0) this.releaseHi(c);
      if (c.vis) this.damage.dropVisual(c);
      t.loStore.setMatrixAt(c.slot, HIDDEN);
      this.beams.setMatrixAt(c.beamSlot, HIDDEN);
      for (let i = 0; i < 4; i++) this.wheelStore.setMatrixAt(c.wheelSlot + i, HIDDEN);
      if (c.poolIndex !== undefined) this.writeDriver(c.poolIndex, null);
      return;
    }
    const D = c.dmg;
    const sag = D ? D.sag : null;
    // Gierwinkel, dann Längsneigung (Nase hoch = positiv) und Querneigung des Geländes
    // (platter Reifen / fehlendes Rad: das Auto hängt an der Ecke herunter)
    _m.compose(
      _p.set(c.x, (c.y || 0) + (sag ? sag.y : 0), c.z),
      _q.setFromEuler(_e.set(-(c.pitch || 0) - (sag ? sag.pitch : 0), c.heading, (c.groll || 0) + (sag ? sag.roll : 0), 'YXZ')),
      _s.set(1, 1, 1),
    );
    // Karosserie mit Seitenneigung (um eine Achse auf Radnabenhöhe), Räder ohne
    _mb.copy(_m);
    const roll = (c.roll || 0) + (D ? D.flip : 0);
    if (roll) _mb.multiply(_r.makeTranslation(0, t.wheelR, 0)).multiply(_r.makeRotationZ(roll)).multiply(_r.makeTranslation(0, -t.wheelR, 0));
    // Längsneigung der Karosserie (Spielerauto): beim Beschleunigen geht das Heck runter und die
    // Nase leicht hoch, beim Bremsen taucht die Nase ein – Drehpunkt kurz vor der Wagenmitte
    if (c.squat) {
      const zp = t.wheels[0].z * 0.35;
      _mb.multiply(_r.makeTranslation(0, t.wheelR, zp)).multiply(_r.makeRotationX(-c.squat)).multiply(_r.makeTranslation(0, -t.wheelR, -zp));
    }
    // Licht an, wenn jemand fährt (Verkehr oder Spieler) – nicht bei zerstörten Scheinwerfern / Wracks
    const lit = !c.indoor && (c.player || (c.active && c.driver)) && !(D && (D.dead || (D.light[0] && D.light[1])));
    this.beams.setMatrixAt(c.beamSlot, lit ? _w.copy(_m).setPosition(c.x + Math.sin(c.heading) * (t.length / 2 - 0.1), (c.y || 0) + Math.sin(c.pitch || 0) * (t.length / 2), c.z + Math.cos(c.heading) * (t.length / 2 - 0.1)) : HIDDEN);
    (c.mbody ||= new THREE.Matrix4()).copy(_mb); // Lage der Karosserie (autolicht.js)
    if (c.vis) {
      // beschädigt in der Nähe: eigenes, verformtes Modell statt der Instanzen
      if (c.hiSlot >= 0) this.releaseHi(c);
      t.loStore.setMatrixAt(c.slot, HIDDEN);
      for (let i = 0; i < 4; i++) this.wheelStore.setMatrixAt(c.wheelSlot + i, HIDDEN);
      c.vis.sync(_mb, _m);
    } else {
      const hi = c.hiSlot >= 0;
      const slot = hi ? c.hiSlot : c.slot;
      const wheels = hi ? t.hiWheelStore : this.wheelStore;
      const wheelSlot = hi ? c.hiSlot * 4 : c.wheelSlot;
      (hi ? t.hiStore : t.loStore).setMatrixAt(slot, _mb);
      if (hi && t.felgen) {
        // Eigener Radsatz: drehendes Rad, dazu Nabenkappe und Sattel nur mit Lenkeinschlag; Heckspoiler je nach Tempo
        t.wheels.forEach((wh, i) => {
          const k = slot * 4 + i;
          t.radAus[k] = D && D.tire[i] === 2 ? 1 : 0;
          const dreh = wh.front ? c.spin : c.spin + (c.spinR || 0);
          _w.compose(_p.set(wh.x, wh.r, wh.z), radDrehung(_q, wh, dreh, c.steer, true), _s.set(wh.w, wh.r, wh.r)).premultiply(_m).toArray(t.radS, k * 16);
          _w.compose(_p, radDrehung(_q, wh, 0, c.steer, false), _s).premultiply(_m).toArray(t.festS, k * 16);
        });
        if (t.klappe) _w.makeRotationX(klappenWinkel(t, c)).setPosition(0, t.klappe.y, t.klappe.z).premultiply(_mb).toArray(t.klappeS, slot * 16);
      }
      // Räder: Geometrie hat Radius 1 und Breite 1 → pro Rad skalieren (vorne/hinten verschieden)
      t.wheels.forEach((wh, i) => {
        if (D && D.tire[i] === 2) { wheels.setMatrixAt(wheelSlot + i, HIDDEN); return; }
        _e.set(wh.front ? c.spin : c.spin + (c.spinR || 0), wh.front ? c.steer : 0, 0, 'YXZ');
        _w.compose(_p.set(wh.x, wh.r, wh.z), _q.setFromEuler(_e), _s.set(wh.w, wh.r, wh.r));
        _w.premultiply(_m);
        wheels.setMatrixAt(wheelSlot + i, _w);
      });
    }
    // Fahrer
    const dslot = c.player ? MAX_TRAFFIC : c.poolIndex;
    if (dslot !== undefined) {
      if ((c.driver || c.player) && !(D && D.dead)) {
        _w.makeScale(DRIVER_SCALE, DRIVER_SCALE, DRIVER_SCALE).setPosition(t.seat.x, t.seat.y, t.seat.z).premultiply(_mb);
        this.writeDriver(dslot, _w);
      } else if (c.poolIndex !== undefined) {
        this.writeDriver(c.poolIndex, null);
      }
    }
  }

  // ---------- Detailstufen ----------

  /** Auto bekommt das volle Modell (falls ein Platz frei ist). */
  takeHi(c) {
    const t = this.types[c.type];
    if (c.vis || t.hiCars.length >= this.hiCap) return false;
    c.hiSlot = t.hiCars.length;
    t.hiCars.push(c);
    t.loStore.setMatrixAt(c.slot, HIDDEN);
    for (let i = 0; i < 4; i++) this.wheelStore.setMatrixAt(c.wheelSlot + i, HIDDEN);
    this.writeMatrices(c);
    return true;
  }

  /** Volles Modell freigeben; der letzte belegte Platz rückt nach, damit die Liste dicht bleibt. */
  releaseHi(c) {
    const t = this.types[c.type];
    const s = c.hiSlot;
    c.hiSlot = -1;
    const last = t.hiCars.pop();
    if (last !== c) {
      t.hiCars[s] = last;
      last.hiSlot = s;
      this.writeMatrices(last);
    }
  }

  /** Detailgrad: f = 1 Standard; kleiner = Autos früher vereinfacht. */
  setLodScale(f) {
    this.lodIn = LOD_IN * f;
    this.lodOut = LOD_OUT * f;
    this.lodFar = LOD_FAR * f;
    this.hiCap = f > 1 ? HI_CAP_MAX : HI_CAP;
    this.lodTimer = 0;
  }

  /** Verteilt die detaillierten Plätze an die Autos, die der Kamera am nächsten sind. */
  updateLod(focus) {
    const fx = focus.x, fz = focus.z;
    const want = [];
    for (const c of this.all) {
      const present = Traffic.present(c);
      const d = present ? Math.hypot(c.x - fx, c.z - fz) : Infinity;
      c.lodDist = d;
      if (c.vis) continue; // hat ein eigenes Modell
      if (c.hiSlot >= 0) {
        if (d > this.lodOut) { this.releaseHi(c); this.writeMatrices(c); }
      } else if (d < this.lodIn) want.push(c);
    }
    want.sort((a, b) => a.lodDist - b.lodDist);
    for (const c of want) {
      if (this.takeHi(c)) continue;
      // Modell voll: das fernste detaillierte Auto abgeben, wenn dieses deutlich näher ist
      const t = this.types[c.type];
      let far = null;
      for (const o of t.hiCars) if (!o.player && (!far || o.lodDist > far.lodDist)) far = o;
      if (far && far.lodDist > c.lodDist + 6) {
        this.releaseHi(far);
        this.writeMatrices(far);
        this.takeHi(c);
      }
    }
    this.damage.updateVisuals(focus);
  }

  writeDriver(slot, matrix) {
    this.driverStore.setMatrixAt(slot, matrix || HIDDEN);
  }

  flush() {
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
  }

  /**
   * Direkt vor dem Zeichnen: vereinfachte Autos nur dann an die Grafikkarte geben, wenn sie im
   * Kamerabild liegen (inkl. Sichtweite) – dicht gepackt, damit unsichtbare Autos nichts kosten.
   * Am Bild ändert sich nichts: was außerhalb liegt, wäre ohnehin nicht zu sehen.
   */
  /** Detaillierte Autos: erst die im Bild, dann die, die nur einen Schatten ins Bild werfen können. */
  cullHi(camera, F, H) {
    const cx = camera.position.x;
    const cz = camera.position.z;
    this.radNetze?.beginne();
    const K = this.schilder;
    K.beginne();
    for (const t of this.types) {
      const list = t.hiCars;
      const im = t.hiMesh[0].instanceMatrix;
      const wm = t.hiWheels?.instanceMatrix;
      const ic = t.hiMesh[0].instanceColor;
      const S = t.hiStore;
      const W = t.hiWheelStore;
      let k = 0;
      let seen = 0;
      if (list.length) {
        _sph.radius = t.length * 0.6 + 1.5;
        _flags.length = 0;
        for (let s = 0; s < list.length; s++) {
          const o = s * 16;
          _sph.center.set(S.src[o + 12], S.src[o + 13] + 0.7, S.src[o + 14]);
          const f = S.hidden[s] ? 0 : F.intersectsSphere(_sph) && !(H && H.kugel(_sph.center.x, _sph.center.y, _sph.center.z, _sph.radius)) ? 2
            : Math.hypot(_sph.center.x - cx, _sph.center.z - cz) < this.shadowRange && Math.abs(_sph.center.y - camera.position.y) < 250 && (!H || this.sicht.wirft(_sph.center.x, _sph.center.y, _sph.center.z, _sph.radius)) ? 1 : 0;
          _flags.push(f);
        }
        for (let pass = 2; pass > 0; pass--) {
          for (let s = 0; s < list.length; s++) {
            if (_flags[s] !== pass) continue;
            const a = s * 16;
            for (let i = 0; i < 16; i++) im.array[k * 16 + i] = S.src[a + i];
            list[s].color.toArray(ic.array, k * 3);
            if (pass === 2 && (list[s].lodDist < 60 || list[s].player)) K.dazu(t, list[s], ausFeld(S.src, a), this.faehrt(list[s]));
            if (!wm) this.radNetze.dazu(t, list[s], s, pass);
            else for (let w = 0; w < 4; w++) {
              const b = (k * 4 + w) * 16;
              const wa = (s * 4 + w) * 16;
              const off = W.hidden[s * 4 + w];
              for (let i = 0; i < 16; i++) wm.array[b + i] = off ? 0 : W.src[wa + i];
            }
            k++;
          }
          if (pass === 2) seen = k;
        }
      }
      for (const m of t.hiMesh) {
        m.visible = m.castShadow ? k > 0 : seen > 0;
        m.nView = seen;
        m.nShadow = k;
        m.count = k;
      }
      if (wm) {
        t.hiWheels.visible = k > 0;
        t.hiWheels.nView = seen * 4;
        t.hiWheels.nShadow = k * 4;
        t.hiWheels.count = k * 4;
      }
      if (!k) continue;
      for (const [a, n] of [[im, k * 16], [wm, k * 64], [ic, k * 3]]) {
        if (!a) continue;
        a.clearUpdateRanges();
        a.addUpdateRange(0, n);
        a.needsUpdate = true;
      }
    }
    this.radNetze?.packe();
    // beschädigte und umgebaute Autos haben ihr eigenes Modell
    for (const c of this.damage.visuals) {
      _sph.center.set(c.x, (c.y || 0) + 0.7, c.z);
      _sph.radius = 3.5;
      if (F.intersectsSphere(_sph)) c.vis.schilder(K, this.faehrt(c));
    }
    K.packe(camera.position, this.fx?.night ?? 0);
  }

  /** Licht an? (jemand fährt, Scheinwerfer heil) */
  faehrt(c) {
    return !c.indoor && (c.player || (c.active && c.driver)) && !(c.dmg && (c.dmg.dead || (c.dmg.light[2] && c.dmg.light[3])));
  }

  /** Fahrer: nur in der Nähe und im Bild (hinter Glas, klein – weiter weg nicht zu erkennen). */
  cullDrivers(camera, F, H) {
    const S = this.driverStore;
    const im = this.driverTorso.instanceMatrix;
    const c0 = this.driverTorso.instanceColor;
    const c1 = this.driverHead.instanceColor;
    let k = 0;
    _sph.radius = 1.2;
    for (let s = 0; s <= MAX_TRAFFIC; s++) {
      if (S.hidden[s]) continue;
      const o = s * 16;
      _sph.center.set(S.src[o + 12], S.src[o + 13] + 0.5, S.src[o + 14]);
      if (_sph.center.distanceToSquared(camera.position) > this.driverRange * this.driverRange || !F.intersectsSphere(_sph) || (H && H.kugel(_sph.center.x, _sph.center.y, _sph.center.z, _sph.radius))) continue;
      for (let i = 0; i < 16; i++) im.array[k * 16 + i] = S.src[o + i];
      for (let i = 0; i < 3; i++) {
        c0.array[k * 3 + i] = this.driverCol[0][s * 3 + i];
        c1.array[k * 3 + i] = this.driverCol[1][s * 3 + i];
      }
      k++;
    }
    for (const m of [this.driverTorso, this.driverHead]) {
      m.count = k;
      m.visible = k > 0;
    }
    if (!k) return;
    for (const [a, n] of [[im, k * 16], [c0, k * 3], [c1, k * 3]]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n);
      a.needsUpdate = true;
    }
  }

  /** narrow: engerer Sichtkegel (Blick aus einem Raum durchs Fenster), sonst null. */
  cull(camera, narrow = null) {
    camera.updateMatrixWorld();
    if (narrow) _pv.copy(narrow);
    else _pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const F = this.cullFrustum.setFromProjectionMatrix(_pv);
    const H = this.sicht?.horizont.aktiv ? this.sicht.horizont : null; // hinter Häusern (sicht.js)
    const ws = this.wheelStore;
    const wsrc = ws.src;
    const whid = ws.hidden;
    const wdst = this.wheels.instanceMatrix.array;
    let kw = 0;
    for (const t of this.types) {
      const im = t.loMesh[0].instanceMatrix;
      const ic = t.loMesh[0].instanceColor;
      const dst = im.array;
      const cdst = ic.array;
      const { src, hidden } = t.loStore;
      const col = t.loCol;
      const fm = t.farMesh.instanceMatrix;
      const fc = t.farMesh.instanceColor;
      const far2 = this.lodFar * this.lodFar;
      _sph.radius = t.length * 0.6 + 1.5;
      let k = 0;
      let kf = 0;
      for (const c of t.loCars) {
        const s = c.slot;
        if (hidden[s]) continue;
        const o = s * 16;
        _sph.center.set(src[o + 12], src[o + 13] + 0.7, src[o + 14]);
        if (!F.intersectsSphere(_sph) || (H && H.kugel(_sph.center.x, _sph.center.y, _sph.center.z, _sph.radius))) continue;
        if (_sph.center.distanceToSquared(camera.position) > far2) {
          for (let i = 0; i < 16; i++) fm.array[kf * 16 + i] = src[o + i];
          for (let i = 0; i < 3; i++) fc.array[kf * 3 + i] = col[s * 3 + i];
          kf++;
          continue;
        }
        const d = k * 16;
        for (let i = 0; i < 16; i++) dst[d + i] = src[o + i];
        cdst[k * 3] = col[s * 3];
        cdst[k * 3 + 1] = col[s * 3 + 1];
        cdst[k * 3 + 2] = col[s * 3 + 2];
        for (let w = c.wheelSlot, e = w + 4; w < e; w++) {
          if (whid[w]) continue;
          const a = w * 16;
          const b = kw * 16;
          for (let i = 0; i < 16; i++) wdst[b + i] = wsrc[a + i];
          kw++;
        }
        k++;
      }
      // ohne Auto im Bild gar keinen Draw-Call absetzen
      for (const m of t.loMesh) { m.count = k; m.visible = k > 0; }
      t.farMesh.count = kf;
      t.farMesh.visible = kf > 0;
      if (kf) {
        fm.clearUpdateRanges();
        fm.addUpdateRange(0, kf * 16);
        fm.needsUpdate = true;
        fc.clearUpdateRanges();
        fc.addUpdateRange(0, kf * 3);
        fc.needsUpdate = true;
      }
      if (k) {
        im.clearUpdateRanges();
        im.addUpdateRange(0, k * 16);
        im.needsUpdate = true;
        ic.clearUpdateRanges();
        ic.addUpdateRange(0, k * 3);
        ic.needsUpdate = true;
      }
    }
    this.cullHi(camera, F, H);
    this.cullDrivers(camera, F, H);
    this.wheels.count = kw;
    this.wheels.visible = kw > 0;
    if (kw) {
      const wm = this.wheels.instanceMatrix;
      wm.clearUpdateRanges();
      wm.addUpdateRange(0, kw * 16);
      wm.needsUpdate = true;
    }
    // Spuren: nur die schon einmal belegten Plätze zeichnen – solange es keine gibt, gar nichts
    this.skids.flush();
    this.snowTracks.flush();
  }

  /** Parkplätze am Straßenrand der Stadt: [x, z, Richtung] */
  parkingSpots(world) {
    const out = [];
    const r = this.rand;
    const p = {};
    for (const L of world.city.lanes.edges) {
      const park = L.line.park;
      if (!park || L.line.stub || L.road || L.line.id === 'sternplatz') continue;
      for (const side of [1, -1]) {
        let run = r() < 0.5;
        for (let s = L.m0 + 11; s < L.len - L.m1 - 11; s += 6.6) {
          if (r() < 0.3) run = !run; // Gruppen und Lücken statt gleichmäßiger Reihen
          if (r() > (run ? 0.46 : 0.07)) continue;
          this.city.net.at(L, s + (r() - 0.5) * 1.1, side, park, p);
          if (world.noParking?.(p.x, p.z) || bridgeAt(p.x, p.z, 7)) continue;
          out.push([p.x, p.z, Math.atan2(p.tx, p.tz)]);
        }
      }
    }
    return out;
  }

  // ---------- Spawnen ----------

  trySpawn(car, pp, requireHidden) {
    const r = this.rand;
    // in der Nähe des Highways (vor allem außerhalb der Stadt) dort einsetzen
    if (this.highway && this.hwNear.d < HW_SPAWN_MAX) {
      const inCity = nearCity(pp.x, pp.z, 40);
      if ((!inCity || r() < 0.2) && this.spawnPath(car, pp, requireHidden)) return true;
    }
    return this.city.spawn(car, pp, requireHidden, (x, y, z) => this.frustum.containsPoint(_p.set(x, y, z)));
  }

  /** Auto auf dem Highway einsetzen (Abschnitt in der Nähe des Spielers, möglichst außer Sicht). */
  spawnPath(car, pp, requireHidden) {
    const R = this.highway;
    const r = this.rand;
    for (let tries = 0; tries < 12; tries++) {
      const ps = THREE.MathUtils.clamp(this.hwNear.i * R.ds + (r() - 0.5) * 2 * HW_SPAWN_MAX, 40, R.len - 40);
      const pdir = r() < 0.5 ? 1 : -1;
      const lane = r() < 0.6 ? 1 : 0;
      const tmp = { road: R, ps, pdir, lane, laneF: lane };
      this.placeOnPath(tmp);
      const d = Math.hypot(tmp.x - pp.x, tmp.z - pp.z);
      if (d < (requireHidden ? HW_SPAWN_MIN : 25) || d > HW_SPAWN_MAX) continue;
      if (!this.pathFree(R, pdir, ps, 30)) continue;
      if (requireHidden && this.frustum.containsPoint(_p.set(tmp.x, tmp.y + 1, tmp.z)) && tries < 9) continue;
      this.resetDamage(car);
      const speedF = 0.82 + r() * 0.2 + (lane ? 0 : 0.08);
      Object.assign(car, tmp, {
        active: true, ai: true, driver: true, locked: false, broken: false, player: false,
        air: false, vy: 0, groll: 0, mode: 'path', plan: null, steer: 0, speedF, maxSpeed: 40,
        laneTimer: 2 + r() * 3,
      });
      car.speed = this.pathLimit(car) * speedF * 0.9;
      return true;
    }
    return false;
  }

  /** Kein anderes Highway-Auto in derselben Richtung näher als minGap? */
  pathFree(road, pdir, ps, minGap, lane = -1, skip = null) {
    for (const o of this.cars) {
      if (o === skip || !o.active || !o.ai || o.mode !== 'path' || o.road !== road || o.pdir !== pdir) continue;
      if (lane >= 0 && Math.round(o.laneF) !== lane && o.lane !== lane) continue;
      if (Math.abs(o.ps - ps) < minGap) return false;
    }
    return true;
  }

  /** Kurvengeschwindigkeit + vorausschauendes Bremsen, einmal pro Straße berechnet. */
  prepRoad(R) {
    const n = R.n;
    const lim = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 3);
      const b = Math.min(n - 1, i + 3);
      const ang = Math.atan2(R.tx[a] * R.tz[b] - R.tz[a] * R.tx[b], R.tx[a] * R.tx[b] + R.tz[a] * R.tz[b]);
      const k = Math.abs(ang) / Math.max(1e-3, (b - a) * R.ds);
      const vRoad = 12.5 + (26 - 12.5) * R.wide[i];
      lim[i] = Math.min(vRoad, Math.sqrt(HW_LAT / Math.max(k, 1e-5)));
    }
    const fwd = Float32Array.from(lim);
    const back = Float32Array.from(lim);
    const dv = 2 * HW_BRAKE * R.ds;
    for (let i = n - 2; i >= 0; i--) fwd[i] = Math.min(fwd[i], Math.sqrt(fwd[i + 1] ** 2 + dv));
    for (let i = 1; i < n; i++) back[i] = Math.min(back[i], Math.sqrt(back[i - 1] ** 2 + dv));
    R.trafficLim = { fwd, back };
  }

  pathLimit(car) {
    const R = car.road;
    const i = THREE.MathUtils.clamp(Math.round(car.ps / R.ds), 0, R.n - 1);
    return (car.pdir > 0 ? R.trafficLim.fwd : R.trafficLim.back)[i];
  }

  /** Position, Richtung und Neigung aus der Bogenlänge auf dem Highway (Rechtsverkehr). */
  placeOnPath(car) {
    const R = car.road;
    const q = R.sample(car.ps, _smp);
    const lf = car.laneF ?? car.lane ?? 0;
    // innere Spur (0) 3,1 m, äußere Spur (1) 6,7 m neben der Mitte; zweispurig beide 2,7 m
    const off = (2.7 + q.wide * (0.4 + 3.6 * lf)) * car.pdir;
    car.x = q.x - q.tz * off;
    car.z = q.z + q.tx * off;
    car.heading = Math.atan2(q.tx * car.pdir, q.tz * car.pdir);
    car.y = q.y + 0.05;
    const a = R.sample(car.ps - 3, _smp2).y;
    const b = R.sample(car.ps + 3, _smp2).y;
    car.pitch = Math.atan2((b - a) * car.pdir, 6);
    car.groll = 0;
    return car;
  }

  deactivate(car) {
    this.release(car);
    car.active = false;
    car.ai = false;
    this.resetDamage(car);
    this.writeMatrices(car);
  }

  release(car) {
    this.city.release(car);
  }

  // ---------- Update ----------

  update(dt, player, npcs, camera, driving = false) {
    this.camPos = camera.position;
    this.projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreen);
    const pp = player.position;
    if (this.highway) this.hwNear = this.highway.closest(pp.x, pp.z);
    for (const c of this.dynamic) if (this.types[c.type].klappe && (c.active || c.parked) && bewegeKlappe(c, Math.abs(c.speed || 0) * ANZEIGE, dt)) this.writeMatrices(c);
    this.lodTimer -= dt;
    if (this.lodTimer <= 0) {
      this.lodTimer = LOD_STEP;
      this.updateLod(camera.position);
    }

    // Anzahl anpassen
    let active = this.activeCount;
    let budget = 3;
    for (const car of this.cars) {
      if (active >= this.target || budget <= 0) break;
      if (!car.active && !car.scene) {
        budget--;
        if (this.trySpawn(car, pp, true)) active++;
      }
    }
    if (active > this.target) {
      const sorted = this.cars.filter((c) => c.active && c.ai).sort((a, b) => Math.hypot(b.x - pp.x, b.z - pp.z) - Math.hypot(a.x - pp.x, a.z - pp.z));
      for (let i = 0, n = active - this.target; i < sorted.length && n > 0; i++) {
        const c = sorted[i];
        // weniger Verkehr wegen der Uhrzeit: nur weit weg oder außer Sicht verschwinden lassen
        if (this.soft && Math.hypot(c.x - pp.x, c.z - pp.z) < 95 && (Math.hypot(c.x - pp.x, c.z - pp.z) < 30 || this.frustum.containsPoint(_p.set(c.x, (c.y || 0) + 1, c.z)))) continue;
        this.deactivate(c);
        n--;
      }
    }

    const people = driving && !this.playerOnSkis ? [] : [pp];
    for (const n of npcs.npcs) people.push(n.obj.position);

    for (const car of this.dynamic) {
      if (!Traffic.present(car)) continue;
      if (car.player) { this.writeMatrices(car); continue; } // fährt der Spieler selbst
      if (!car.parked && Math.hypot(car.x - pp.x, car.z - pp.z) > (car.mode === 'path' ? HW_DESPAWN : DESPAWN)) {
        this.release(car);
        if (!car.ai || !this.trySpawn(car, pp, true)) this.deactivate(car);
        continue;
      }
      if (car.ai) {
        this.drive(car, dt, people);
        car.stuck = car.speed < 0.05 ? (car.stuck || 0) + dt : 0;
        if (car.stuck > 25 && !this.frustum.containsPoint(_p.set(car.x, 1, car.z))) {
          // Sicherheitsnetz gegen Dauerstau: unsichtbar woanders neu einsetzen
          this.release(car);
          car.stuck = 0;
          if (!this.trySpawn(car, pp, true)) { this.deactivate(car); continue; }
        }
      } else if (Math.abs(car.speed) > (car.rempler ? 0.3 : 0.01) || car.air || Math.abs(car.slip || 0) > (car.rempler ? 0.2 : 0.01) || Math.abs(car.yawRate || 0) > (car.rempler ? 0.1 : 0.01)) {
        // verlassenes / angefahrenes Auto rollt aus (in Teilschritten, damit es nicht durch Wände rutscht)
        const v = Math.hypot(car.speed, car.slip || 0);
        const steps = Math.min(4, Math.max(1, Math.ceil((v * dt) / 0.8)));
        for (let i = 0; i < steps; i++) this.physics(car, dt / steps, 0, 0, true);
        if (v > 2.5) this.hitPeople(car, npcs);
      } else if (car.rempler && car.driver && !car.parked && !car.scene && !(car.dmg && (car.dmg.dead || car.dmg.fire))) {
        car.speed = car.slip = car.yawRate = 0; // Fuß auf der Bremse
        this.city.resume(car, dt); // Fahrer fährt nach dem Schreck weiter
        if (!car.ai && car.versuch > 12 && !this.frustum.containsPoint(_p.set(car.x, 1, car.z))) { // hängt fest: außer Sicht neu einsetzen
          car.versuch = 0;
          if (!this.trySpawn(car, pp, true)) this.deactivate(car);
          continue;
        }
      }
      this.writeMatrices(car);
    }
    this.damage.update(dt);

    if (!driving) {
      const hit = this.collidePlayer(pp, player.onGround ? 0.3 : 0.6);
      if (hit && this.onHitPerson) this.onHitPerson(pp, hit.car, hit.speed, true);
    }
    if (this.playerCar) {
      this.updateSkids(this.playerCar, dt);
      this.updateSnowTracks(this.playerCar, dt);
    } else {
      this.skids.cutAll();
      this.snowTracks.cutAll();
    }
    for (const c of this.dynamic) if (c.blinkT > 0) c.blinkT = Math.max(0, c.blinkT - dt);
    this.updateLights(pp);
    this.flush();
  }

  /** Bremsspuren hinter den Hinterrädern, solange das Spielerauto rutscht; Qualm beim Burnout. */
  updateSkids(c, dt = 0) {
    const t = this.types[c.type];
    // Qualm: Burnout kräftig, Launch-Start nur ein Hauch
    const smokeK = Math.max(c.burn || 0, (c.lspin || 0) * 0.75);
    if (smokeK > 0.05 && !c.air && this.fx) {
      c.smokeAcc = (c.smokeAcc || 0) + dt * 30 * smokeK;
      const fx = Math.sin(c.heading);
      const fz = Math.cos(c.heading);
      while (c.smokeAcc > 1) {
        c.smokeAcc--;
        const rw = t.rearW || (t.rearW = t.wheels.filter((wh) => !wh.front));
        const w = rw[Math.floor(Math.random() * rw.length)];
        const p = this.toWorld(c, w.x, w.z - w.r * 0.6, { x: 0, z: 0 });
        const gy = this.world.groundHeightAt(p.x, p.z, (c.y || 0) + 1);
        // Qualm quillt nach hinten und zur Seite weg
        const lite = c.burn < 0.05;
        this.fx.smoke(p.x, gy + 0.25, p.z, { dark: 0.08, s0: 0.45, s1: lite ? 2.2 : 3.2 + c.burn, life: lite ? 1.6 : 2.4, a: lite ? 0.32 : 0.5, vy: 0.45, spread: 0.5, vx: -fx * 1.6, vz: -fz * 1.6, drag: 1.4, acc: 0.25 });
      }
    }
    // im Schnee gibt es Rinnen statt schwarzer Striche (siehe updateSnowTracks)
    const skidding = !c.air && (c.onSnow || 0) < 0.35 && (c.handbrake ? Math.abs(c.speed) > 1.5 || Math.abs(c.slip) > 1 : Math.abs(c.slip || 0) > 2.2 || (c.lspin || 0) > 0.2);
    const rear = t.wheels.filter((w) => !w.front);
    rear.forEach((w, i) => {
      if (!skidding) { this.skids.cut(i); return; }
      const p = this.toWorld(c, w.x, w.z, { x: 0, z: 0 });
      this.skids.add(i, p.x, this.markY(p.x, p.z, c, 0.03), p.z);
    });
  }

  /**
   * Höhe für Reifenspuren: knapp über dem sichtbaren Belag. Der liegt über der Bodenhöhe der
   * Physik – Fahrbahnen je nach Ebene 2–6 cm, Hallenböden und Vorfelder 3–4 cm –, sonst
   * verschwänden die Spuren stückweise darunter. Dächer zählen mit (Auto auf einem Gebäude).
   */
  markY(x, z, c, lift) {
    const g = this.groundAt(x, z, (c.y || 0) + 1.2, c.onRoof ? 1 : 0);
    let y = g + 0.04 + lift;
    const s = this.world.roads?.surfaceAt?.(x, z);
    if (s != null && Math.abs(s - g) < 0.4) y = Math.max(y, s + lift);
    return y;
  }


  /** Reifenspuren und Schneestaub, solange das Spielerauto auf Schnee fährt. */
  updateSnowTracks(c, dt) {
    const t = this.types[c.type];
    const onSnow = !c.air && (c.onSnow || 0) > 0.35;
    const rear = t.rearW || (t.rearW = t.wheels.filter((wh) => !wh.front));
    const v = Math.hypot(c.speed || 0, c.slip || 0);
    rear.forEach((w, i) => {
      if (i > 1) return;
      if (!onSnow) { this.snowTracks.cut(i); return; }
      const p = this.toWorld(c, w.x, w.z, { x: 0, z: 0 });
      this.snowTracks.add(i, p.x, this.markY(p.x, p.z, c, 0.03), p.z);
    });
    // Schneestaub: beim Rutschen, Durchdrehen und bei schneller Fahrt im Tiefschnee
    if (!onSnow || !this.fx) return;
    const kick = Math.max(Math.abs(c.slip || 0) / 4, (c.burn || 0), (c.lspin || 0), c.snowDeep ? (v - 8) / 20 : 0);
    if (kick <= 0.05) return;
    c.snowAcc = (c.snowAcc || 0) + dt * 26 * Math.min(1.5, kick);
    const fx = Math.sin(c.heading);
    const fz = Math.cos(c.heading);
    while (c.snowAcc > 1) {
      c.snowAcc--;
      const w = rear[Math.floor(Math.random() * rear.length)];
      const p = this.toWorld(c, w.x, w.z - w.r * 0.8, { x: 0, z: 0 });
      const gy = this.world.groundHeightAt(p.x, p.z, (c.y || 0) + 1);
      this.fx.smoke(p.x, gy + 0.2, p.z, { dark: 0, s0: 0.35, s1: 1.6, life: 0.9, a: 0.5, vy: 0.9, spread: 0.6, vx: -fx * 2.2, vz: -fz * 2.2, drag: 1.8, acc: -0.4 });
    }
  }

  /** Nachts: Licht aller fahrenden Autos für die Lichtkarte (nachtlicht.js) */
  leuchten(N) {
    if (!(this.night > 0.02)) return;
    const c = N.camPos;
    const p = { x: 0, z: 0 };
    for (const o of this.dynamic) {
      if (!Traffic.present(o) || !(o.player || (o.active && o.driver)) || (o.dmg && o.dmg.dead)) continue;
      const dx = c.x - o.x; const dz = c.z - o.z; const d = Math.hypot(dx, dz);
      if (d > 220) continue;
      const t = this.types[o.type];
      const L = t.lamps;
      const bl = o.dmg ? o.dmg.light : NO_BREAK;
      const fx = Math.sin(o.heading); const fz = Math.cos(o.heading);
      const y = o.y || 0; const st = Math.sin(o.pitch || 0);
      const vorn = d > 0.1 ? (dx * fx + dz * fz) / d : 0; // 1 = die Kamera schaut genau in die Scheinwerfer
      const E = N.stufe === 'ultra' ? N.extra : null; // zusätzliche Ultra-Effekte (Einstellungen „Licht & Scheinwerfer“)
      const an = (bl[0] ? 0 : 0.5) + (bl[1] ? 0 : 0.5);
      if (an) {
        const lang = E?.weit ? 29 : 20;
        const v = t.length / 2 + lang;
        N.boden(o.x + fx * v, y + st * 8, o.z + fz * v, o.heading, 'auto', E?.weit ? 10.5 : 8.5, lang, LICHT.auto, (o.player ? 2.5 : 2.0) * an * (E?.weit ? 1.45 : 1));
      }
      // Bremslicht auf Ultra: roter Schein auf Straße und Wänden hinter dem Auto
      if (E?.brems && o.braking && (!bl[2] || !bl[3])) N.boden(o.x - fx * (t.length / 2 + 2.4), y, o.z - fz * (t.length / 2 + 2.4), o.heading, 'weich', 5, 5.5, LICHT.rueck, 0.62);
      const hell = o.braking ? 1 : 0.32;
      if (!bl[2] || !bl[3]) N.boden(o.x - fx * (t.length / 2 + 1.2), y, o.z - fz * (t.length / 2 + 1.2), o.heading, 'weich', o.braking ? 3.2 : 2.4, o.braking ? 3.8 : 2.6, LICHT.rueck, hell * 0.3);
      for (const s of [1, -1]) {
        if (!bl[s > 0 ? 0 : 1]) {
          this.toWorld(o, s * L.hx, L.hz, p);
          const k = vorn > 0 ? 0.3 + 0.8 * vorn * vorn : 0.3 + 0.3 * vorn;
          if (k > 0.03) N.schein(p.x, y + L.hy + L.hz * st, p.z, 1.1 + 1.5 * Math.max(0, vorn) ** 3, LICHT.auto, k);
          if (vorn > 0.15) N.streif(p.x, y, p.z, L.hy, LICHT.auto, 1.25 * vorn, 0.2);
          if (d < 80 && (N.dunst > 0.12 || E?.strahl)) {
            // bei klarem Wetter (nur Ultra) dezent: die gemeinsame Kegelstärke ist dann sehr klein
            const ks = N.dunst > 0.12 ? 0.5 : Math.min(3, 0.11 / Math.max(N.kegel, 0.03));
            N.strahl(p.x, y + L.hy + L.hz * st, p.z, fx, fz, 7, 1.75, LICHT.auto, ks);
          }
        }
        if (!bl[s > 0 ? 2 : 3]) {
          this.toWorld(o, s * L.tx, L.tz, p);
          const k = hell * (vorn < 0 ? 0.45 - 0.6 * vorn : 0.45 - 0.5 * vorn);
          if (k > 0.02) N.schein(p.x, y + L.ty + L.tz * st, p.z, o.braking ? 1.5 : 1.0, LICHT.rueck, k);
          if (vorn < -0.15) N.streif(p.x, y, p.z, L.ty, LICHT.rueck, -1.5 * vorn * (o.braking ? 1 : 0.6), 0.2);
        }
      }
    }
  }

  /** Scheinwerfer des Spielerautos + Leuchtpunkte aller fahrenden Autos. */
  updateLights(pp) {
    const karte = !!this.world.nachtlicht?.an && this.night > 0.02; // dann übernimmt leuchten()
    const n = this.night;
    // Spot vor dem Spielerauto
    const pc = this.playerCar;
    if (pc && n > 0.02) {
      const t = this.types[pc.type];
      const fx = Math.sin(pc.heading);
      const fz = Math.cos(pc.heading);
      const y = pc.y || 0;
      this.headSpot.position.set(pc.x + fx * (t.length / 2 - 0.3), y + t.lamps.hy, pc.z + fz * (t.length / 2 - 0.3));
      this.headSpot.target.position.set(pc.x + fx * 16, y + Math.sin(pc.pitch || 0) * 16, pc.z + fz * 16);
      const bl = pc.dmg ? pc.dmg.light : NO_BREAK;
      this.headSpot.intensity = 70 * n * ((bl[0] ? 0 : 0.5) + (bl[1] ? 0 : 0.5)) * (pc.dmg && pc.dmg.dead ? 0 : 1);
    } else {
      this.headSpot.intensity = 0;
    }

    // Leuchtpunkte (nachts alle Lichter, tagsüber nur Bremslichter)
    const pos = this.glows.geometry.attributes.position;
    const col = this.glows.geometry.attributes.color;
    let k = 0;
    const p = { x: 0, z: 0 };
    const add = (c, lx, ly, lz, r, g, b) => {
      this.toWorld(c, lx, lz, p);
      pos.setXYZ(k, p.x, (c.y || 0) + ly + lz * Math.sin(c.pitch || 0), p.z);
      col.setXYZ(k, r, g, b);
      k++;
    };
    for (const c of this.dynamic) {
      if (!Traffic.present(c)) continue;
      const lit = c.player || (c.active && c.driver);
      const blink = c.blinkT > 0;
      if (!lit && !blink) continue;
      if (Math.abs(c.x - pp.x) > 160 || Math.abs(c.z - pp.z) > 160) continue;
      if (k > pos.count - 4) break;
      const L = this.types[c.type].lamps;
      const brake = c.braking ? 1 : 0;
      const bl = c.dmg ? c.dmg.light : NO_BREAK;
      if (c.dmg && c.dmg.dead) continue;
      if (blink) {
        // Auf-/Zuschließen: Blinker vorne und hinten leuchten kurz orange auf
        if (c.blinkT % 0.5 > 0.22) {
          if (!bl[0]) add(c, L.hx, L.hy, L.hz, 1.3, 0.62, 0.05);
          if (!bl[1]) add(c, -L.hx, L.hy, L.hz, 1.3, 0.62, 0.05);
          if (!bl[2]) add(c, L.tx, L.ty, L.tz, 1.3, 0.55, 0.04);
          if (!bl[3]) add(c, -L.tx, L.ty, L.tz, 1.3, 0.55, 0.04);
        }
        if (!lit || k > pos.count - 4) continue;
      }
      if (n > 0.02 && !karte) {
        const hb = 0.9 * n;
        if (!bl[0]) add(c, L.hx, L.hy, L.hz, hb, hb * 0.92, hb * 0.78);
        if (!bl[1]) add(c, -L.hx, L.hy, L.hz, hb, hb * 0.92, hb * 0.78);
      }
      const tb = karte ? 0 : Math.max(n * 0.45, brake * (0.35 + n * 0.55));
      if (tb > 0.01) {
        if (!bl[2]) add(c, L.tx, L.ty, L.tz, tb, tb * 0.08, tb * 0.08);
        if (!bl[3]) add(c, -L.tx, L.ty, L.tz, tb, tb * 0.08, tb * 0.08);
      }
    }
    this.glows.geometry.setDrawRange(0, k);
    this.glows.visible = k > 0;
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }

  // ---------- Übernahme durch den Spieler ----------

  /** Weltposition eines Punktes im Auto-Koordinatensystem (x links, z vorne). */
  toWorld(c, lx, lz, out = { x: 0, z: 0 }) {
    const sn = Math.sin(c.heading);
    const cs = Math.cos(c.heading);
    out.x = c.x + lx * cs + lz * sn;
    out.z = c.z - lx * sn + lz * cs;
    return out;
  }

  /** Punkt vor der Tür: side 1 = Fahrerseite (links), -1 = Beifahrerseite. */
  doorPoint(c, out, side = 1) {
    const t = this.types[c.type];
    return this.toWorld(c, side * t.door.x, t.door.z, out);
  }

  /**
   * Autos, an deren Tür (Fahrer- oder Beifahrerseite) der Spieler steht – je Auto die nähere Tür,
   * nach Abstand sortiert, höchstens zwei. Gibt ein wiederverwendetes Array zurück.
   */
  doorsNear(pos, maxDist = 1.7) {
    const list = (this._doors ||= []);
    list.length = 0;
    const p = { x: 0, z: 0 };
    const check = (c) => {
      if (!Traffic.present(c) || c.player) return;
      if (c.dmg && (c.dmg.dead || c.dmg.fire > 0)) return;
      if (Math.abs(c.x - pos.x) > 6 || Math.abs(c.z - pos.z) > 6) return;
      if (Math.abs(c.speed) > 3) return;
      if (Math.abs(pos.y - (c.y || 0)) > 1) return; // z. B. auf dem Dach stehend
      let best = null;
      for (const side of [1, -1]) {
        this.doorPoint(c, p, side);
        const d = Math.hypot(p.x - pos.x, p.z - pos.z);
        if (d < maxDist && (!best || d < best.d)) best = { car: c, side, d };
      }
      if (best) list.push(best);
    };
    for (const c of this.parked) check(c);
    for (const c of this.cars) check(c);
    list.sort((a, b) => a.d - b.d);
    if (list.length > 2) list.length = 2;
    return list;
  }

  /** Nächstes Auto, an dessen Tür der Spieler steht (oder null). */
  carAtDoor(pos, maxDist = 1.7) {
    const l = this.doorsNear(pos, maxDist);
    return l.length ? l[0].car : null;
  }

  /** KI abschalten: das Auto gehört ab jetzt dem Spieler (oder steht verlassen herum). */
  takeOver(c) {
    this.release(c);
    c.ai = false;
    c.mode = 'free';
    c.plan = null;
    c.speed = 0;
    c.rempler = false;
    if (c.parked && !this.dynamic.includes(c)) this.dynamic.push(c);
  }

  setPlayerCar(c) {
    if (this.playerCar && this.playerCar !== c) {
      this.playerCar.player = false;
      this.writeDriver(MAX_TRAFFIC, null);
    }
    this.playerCar = c;
    if (c) {
      c.player = true;
      c.driver = false;
      c.locked = false;
    }
  }

  /**
   * Privatfahrzeug abstellen: sichtbar, abgeschlossen, Motor aus, ohne Schwung. Lackfarbe nach Wahl.
   * pose: { x, z, heading } – Höhe und Neigung kommen vom Gelände.
   */
  placePersonal(c, pose, color) {
    if (!c.personal || c.player) return false;
    if (c.hiSlot >= 0) this.releaseHi(c);
    Object.assign(c, {
      x: pose.x, z: pose.z, heading: pose.heading, parked: true, active: false, ai: false, driver: false, locked: true,
      mode: 'free', plan: null, speed: 0, slip: 0, yawRate: 0, drift: 0, spinOut: 0, spin: 0, spinR: 0, steer: 0,
      vy: 0, air: false, roll: 0, squat: 0, squatV: 0, hold: false, launchK: 0, lspin: 0, braking: false, stuck: 0,
    });
    if (color) {
      c.color = new THREE.Color(color);
      c.baseColor = c.color;
      this.recolor(c);
    }
    const g = this.groundPose(c, pose.y ?? this.world.groundHeightAt(pose.x, pose.z, 1e4));
    c.y = g.y;
    c.pitch = g.pitch;
    c.groll = g.roll;
    if (c.vis) this.damage.dropVisual(c); // eigenes Modell wird am neuen Ort neu aufgebaut
    if (c.look) this.damage.wantVisual(c, true); // Werkstatt-Optik
    this.writeMatrices(c);
    this.lodTimer = 0;
    return true;
  }

  /** Auto aus der Welt nehmen (Privatfahrzeug in die Garage, verkauftes Auto abgeholt). */
  removeCar(c) {
    if (c.player) return false;
    this.release(c);
    this.resetDamage(c);
    c.parked = false;
    c.active = false;
    c.ai = false;
    c.driver = false;
    c.speed = 0;
    c.slip = 0;
    c.yawRate = 0;
    c.blinkT = 0;
    this.writeMatrices(c);
    return true;
  }

  leavePlayerCar() {
    const c = this.playerCar;
    if (!c) return;
    c.player = false;
    this.playerCar = null;
    // Launch Control / Karosserieneigung zurücksetzen
    c.hold = false;
    c.launchK = 0;
    c.shiftK = 1;
    c.lspin = 0;
    c.squat = 0;
    c.squatV = 0;
    this.writeDriver(MAX_TRAFFIC, null);
    this.writeMatrices(c);
  }

  // ---------- Fahrphysik (Spielerauto und rollende Autos) ----------

  /**
   * Fahrphysik mit Querrutschen.
   * Das Auto hat eine Längsgeschwindigkeit (c.speed) und eine Quergeschwindigkeit (c.slip,
   * positiv = nach links). Mit Grip folgt die Bewegung der Fahrzeugnase, mit gezogener
   * Handbremse blockieren die Hinterräder: das Heck bricht aus, das Auto dreht stärker ein,
   * während es in die alte Richtung weiterrutscht (Drift). Gegenlenken fängt es wieder.
   * @param throttle  -1..1 (Gas / Bremse+Rückwärts)
   * @param steerIn   -1..1 (links / rechts)
   * @param coast     true = niemand am Steuer: stark abbremsen
   * @param handbrake true = Hinterräder blockiert
   * @returns Aufprallstärke (0 = keine Kollision)
   */
  physics(c, dt, throttle, steerIn, coast = false, handbrake = false) {
    const t = this.types[c.type];
    // Absicherung: ungültige Werte (NaN) würden das Auto – und die Kamera – ins Nichts schicken
    if (!Number.isFinite(c.steer)) c.steer = 0;
    if (!Number.isFinite(c.yawRate)) c.yawRate = 0;
    if (!Number.isFinite(c.slip)) c.slip = 0;
    if (!Number.isFinite(c.drift)) c.drift = 0;
    if (!Number.isFinite(c.speed)) c.speed = 0;
    if (!Number.isFinite(steerIn)) steerIn = 0;
    if (!Number.isFinite(throttle)) throttle = 0;
    const safe = { x: c.x, z: c.z, heading: c.heading, y: c.y || 0 };
    const air = !!c.air;
    // Schaden: Wrack fährt nicht mehr, stotternder Motor setzt aus
    const D = c.dmg;
    if (D) {
      if (D.dead) { throttle = 0; steerIn = 0; coast = true; handbrake = false; }
      else if (D.cut > 0 && throttle > 0) throttle *= 0.1;
    }
    const powerF = D ? D.powerF : 1;
    const gripF = D ? D.gripF : 1;
    const rollRes = D ? D.rollRes : 0;
    // Schnee unter den Rädern: weniger Haftung beim Lenken, Anfahren und Bremsen
    // (geräumte Straße etwas besser als Tiefschnee); sanft überblendet
    let snowG = 1;
    if (this.world.snowAt) {
      c.snowT = (c.snowT || 0) - dt;
      if (c.snowT <= 0) {
        c.snowT = 0.1;
        const sn = this.world.snowAt(c.x, c.z);
        c.onSnow = sn.snow;
        c.snowDeep = sn.snow > 0.35 && !sn.plowed;
        // (bessere Reifen: weniger Haftungsverlust – c.snowK aus tuning.js)
        c.snowTarget = 1 - sn.snow * (1 - (sn.plowed ? SNOW_GRIP_ROAD : SNOW_GRIP)) * (c.snowK ?? 1);
        if (this.wet) c.snowTarget *= 1 - 0.09 * this.wet * (1 - sn.snow); // nasse Straße (weather.js)
      }
      c.snowG = c.snowG === undefined ? c.snowTarget : c.snowG + (c.snowTarget - c.snowG) * Math.min(1, dt * 5);
      snowG = c.snowG;
    }
    const brakeG = Math.pow(snowG, 0.8);
    let sp = c.speed;
    let slip = c.slip || 0;
    let drift = c.drift || 0;
    const hb = handbrake && !coast;
    // Burnout: Handbremse + Gas im Stand (oder ganz langsam) – die Hinterräder drehen qualmend
    // durch; mit Einschlag dreht sich das Auto um die Vorderachse (Donut in Lenkrichtung)
    const burn = hb && !air && throttle > 0.3 && Math.hypot(c.speed || 0, c.slip || 0) < 7;
    const burnK = burn ? Math.min(1, 0.45 + (throttle - 0.3) * 0.8) * Math.max(0.35, powerF) : 0;
    // nach einem harten Seitentreffer dreht sich das Auto frei weiter (Reifen verlieren den Halt)
    const spinK = c.spinOut > 0 ? Math.min(1, c.spinOut / 0.5) : 0;
    if (c.spinOut > 0) c.spinOut -= dt;

    // eigene Autos mit Upgrades (Werkstatt): getunte Fahrwerte statt der Serienwerte
    const P = c.perfT || t.perf;
    const H = c.handT || t.handling;
    const vmax = (P.vmax / 3.6 / SPEED_DISPLAY) * (D ? D.vmaxF : 1); // Höchstgeschwindigkeit in der Spielwelt (m/s)
    const spStart = sp;
    // Beschleunigung aus echtem Modell: Traktionsgrenze, dann Leistungsgrenze, Luftwiderstand
    // (berechnet in "Tacho-Geschwindigkeit", umgerechnet auf die Spielwelt)
    const vdMax3 = (P.vmax / 3.6) ** 3;
    const drag = (v) => (P.Pw * (v * SPEED_DISPLAY) ** 2) / vdMax3 / ACCEL_SCALE;
    // Launch Control (nur Spielerauto): optimaler Schlupf beim Start = etwas mehr Vortrieb
    // Schalten (nur Spielerauto, engine.js): kurze Zugpause, danach schiebt es wieder an
    const boost = (1 + LAUNCH_GAIN * (c.launchK || 0)) * (c.shiftK ?? 1);
    // Turbo (Upgrade): beim Beschleunigen baut sich Ladedruck auf (kurzes Turboloch), mehr Schub
    // oberhalb der Traktionsgrenze; Gas weg = Druck fällt schnell ab
    let turbo = 1;
    if (c.turbo) {
      const want = throttle > 0.5 && !air && !coast && sp > 1.5 ? Math.min(1, 0.35 + throttle * 0.65) : 0;
      c.boost = (c.boost || 0) + (want - (c.boost || 0)) * Math.min(1, dt * (want > (c.boost || 0) ? 1.7 : 4.5));
      turbo = 1 + c.turbo * c.boost;
    }
    const accel = (v) => {
      const vd = Math.max(v * SPEED_DISPLAY, 0.5);
      return Math.max(0, (Math.min(P.aT * snowG, (P.Pw * turbo) / vd) / ACCEL_SCALE) * powerF * boost - drag(v));
    };

    // --- Längs: Gas, Bremse, Handbremse, Ausrollen (in der Luft nur Luftwiderstand)
    if (air) {
      sp -= Math.sign(sp) * Math.min(Math.abs(sp), drag(Math.abs(sp)) * 0.5 * dt);
    } else if (coast) {
      sp -= Math.sign(sp) * Math.min(Math.abs(sp), 6 * dt);
    } else if (burn) {
      // langsames Vorwärtskriechen auf dem Kreis (mit Einschlag), sonst auf der Stelle
      const creep = 1.2 * burnK * Math.min(1, Math.abs(c.steer || 0) / (H.maxSteer * 0.6));
      sp += (creep - sp) * Math.min(1, dt * 3);
    } else if (hb) {
      sp -= Math.sign(sp) * Math.min(Math.abs(sp), HB_DECEL * brakeG * dt);
    } else if (c.hold) {
      // Launch Control scharf: das Auto steht auf der Bremse, Gas dreht nur den Motor hoch
      sp -= Math.sign(sp) * Math.min(Math.abs(sp), P.brake * dt);
    } else if (throttle > 0.05) {
      if (sp < -0.3) sp += P.brake * BRAKE_GAIN * brakeG * throttle * dt;
      else {
        // wenig Gas = niedrige Endgeschwindigkeit (halbes Gas ≈ halbe Höchstgeschwindigkeit)
        const limit = vmax * throttle;
        if (sp < limit) sp += accel(sp) * throttle * Math.min(1, (limit - sp) / 1.5 + 0.15) * dt;
        else sp -= Math.min(sp - limit, (1.4 + drag(sp)) * dt); // Motorbremse bis aufs Limit
      }
    } else if (throttle < -0.05) {
      if (sp > 0.3) sp += P.brake * BRAKE_GAIN * brakeG * throttle * dt;
      else sp = Math.max(sp + 6 * throttle * dt, Math.min(sp, -MAX_REV * -throttle));
    } else {
      // kein Gas: zügig ausrollen (Rollwiderstand + Luftwiderstand)
      sp -= Math.sign(sp) * Math.min(Math.abs(sp), (3.0 + drag(Math.abs(sp))) * dt);
    }
    if (!air) {
      // platter Reifen / fehlendes Rad bremst
      if (rollRes) sp -= Math.sign(sp) * Math.min(Math.abs(sp), rollRes * dt);
      // Hangabtrieb (bergauf langsamer, bergab schneller)
      sp -= GRAV * 0.8 * Math.sin(c.pitch || 0) * dt;
      // flaches Wasser bremst stark
      const wet = this.world.waterDepthAt ? this.world.waterDepthAt(c.x, c.z, c.y) : 0;
      if (wet > 0.15) sp *= Math.exp(-dt * wet * 2.2);
    }
    // Begrenzung nur für den Antrieb: wer durch einen Stoß schneller ist, wird nicht abrupt gebremst
    sp = THREE.MathUtils.clamp(sp, Math.min(-MAX_REV, spStart), Math.max(vmax * 1.01, spStart));

    // --- Driftzustand: Handbremse lässt das Heck sofort los, danach greifen die Reifen
    //     langsam wieder (mit Gas hält der Drift länger). Heckantrieb: bei Vollgas und
    //     vollem Einschlag in langsamen Kurven kommt das Heck ein wenig.
    const moving = Math.hypot(sp, slip);
    const powerSlide = H.power > 0 && !hb && throttle > 0.9 && Math.abs(steerIn) > 0.8 && sp > 4 && sp < 14;
    if (hb && moving > 3) drift = Math.min(1, drift + dt * 7);
    else if (powerSlide && drift < 0.3) drift = Math.min(0.3, drift + dt * H.power);
    else drift = Math.max(0, drift - dt * (throttle > 0.3 && moving > 6 ? H.driftHold : H.driftLose) * (0.45 + 0.55 * snowG));
    if (moving < 1.5) drift = Math.max(0, drift - dt * 4);

    // --- Lenkung: Radeinschlag durch Reifenhaftung begrenzt; im Drift mehr erlaubt (Gegenlenken)
    const v = Math.max(Math.abs(sp), 0.1);
    // (Einstellung „Lenkbegrenzung bei Tempo“: weniger Begrenzung = mehr Einschlag bei hoher Geschwindigkeit)
    const gripLimit = Math.min(H.maxSteer, Math.atan((H.grip * gripF * snowG * this.steerGripScale * t.base) / (v * v)));
    const maxSteer = Math.max(gripLimit, gripLimit + (H.maxSteer * 0.7 - gripLimit) * drift);
    // verzogene Lenkung / platter Reifen: das Auto zieht zu einer Seite
    const pull = D && !coast && Math.abs(sp) > 1 ? (D.pull + D.tirePull) * Math.min(0.07, 0.35 * gripLimit) : 0;
    c.steer += (-steerIn * maxSteer + pull - c.steer) * Math.min(1, dt * H.steerRate);

    if (burn) {
      // Donut: Drehrate folgt dem Einschlag, Drehpunkt nahe der Vorderachse – das Heck schwenkt aus
      const steerK = THREE.MathUtils.clamp(c.steer / (H.maxSteer * 0.8), -1, 1);
      const wT = steerK * DONUT_W * burnK;
      c.yawRate = (c.yawRate || 0) + (wT - (c.yawRate || 0)) * Math.min(1, dt * 2.2);
      c.heading += c.yawRate * dt;
      slip += (-t.base * 0.45 * c.yawRate - slip) * Math.min(1, dt * 6);
      drift = 1;
    } else {
      // --- Drehung: mit Grip direkt aus dem Einschlag; im Drift lenkt man die Drehrate
      //     (Heck schwenkt aus, Gegenlenken dreht zurück), begrenzt auf driftYaw
      const yawGrip = (sp / t.base) * Math.tan(c.steer);
      const steerNorm = THREE.MathUtils.clamp(c.steer / (H.maxSteer * 0.7), -1, 1);
      const yawDrift = steerNorm * H.driftYaw * Math.min(1, moving / 8) * (sp < 0 ? -1 : 1);
      const yawTarget = yawGrip + (yawDrift - yawGrip) * drift;
      const yawResp = (H.yawResp - (H.yawResp - 5) * drift) * (1 - 0.88 * spinK); // mit Grip direkt, im Drift träge
      // in der Luft wirkt die Lenkung nicht: nur der Drehschwung vom Absprung klingt aus
      if (air) c.yawRate = (c.yawRate || 0) * Math.exp(-dt * 6);
      else c.yawRate = (c.yawRate || 0) + (yawTarget - (c.yawRate || 0)) * Math.min(1, dt * yawResp);
      const dTheta = c.yawRate * dt;
      c.heading += dTheta;

      // --- Bewegungsrichtung: mit Grip dreht sie mit der Nase, im Drift bleibt sie zurück.
      //     In der Luft fliegt das Auto geradeaus weiter (keine Kurve ohne Bodenkontakt).
      const lag = air ? dTheta : dTheta * drift * 0.88;
      if (lag) {
        const cs = Math.cos(lag);
        const sn = Math.sin(lag);
        const nsp = sp * cs + slip * sn;
        slip = -sp * sn + slip * cs;
        sp = nsp;
      }
      // Querhaftung baut das Rutschen ab (mit Grip schnell, im Drift langsam)
      const latGrip = air ? 0 : (12 - (12 - H.slideGrip) * drift) * gripF * snowG * (1 - 0.75 * spinK) * (H.latK || 1);
      slip *= Math.exp(-latGrip * dt);
      if (Math.abs(slip) < 0.02) slip = 0;
    }

    const fx = Math.sin(c.heading);
    const fz = Math.cos(c.heading);
    c.x += (fx * sp + fz * slip) * dt;
    c.z += (fz * sp - fx * slip) * dt;
    c.spin += hb && !air ? 0 : (sp * dt) / t.wheelR;
    // Hinterräder drehen beim Burnout durch
    if (burn) c.spinR = ((c.spinR || 0) + dt * 38 * burnK) % (Math.PI * 2);
    // Launch: Hinterräder drehen beim Start kurz etwas durch
    else if (c.lspin > 0.02 && !air) c.spinR = ((c.spinR || 0) + dt * 30 * c.lspin) % (Math.PI * 2);
    c.burn = burn ? Math.min(1, (c.burn || 0) + dt * 2.5) : Math.max(0, (c.burn || 0) - dt * 3);
    c.speed = sp;
    c.slip = slip;
    c.drift = drift;
    c.handbrake = hb;
    // Seitenneigung (SUV deutlich, Sportwagen kaum)
    const rollMax = H.weich ? 0.1 : 0.07;
    const rollTarget = THREE.MathUtils.clamp(H.roll * 0.25 * sp * c.yawRate, -rollMax, rollMax);
    if (H.weich) {
      // weiche Federn, müde Dämpfer: legt sich verzögert in die Kurve und schwingt beim Geradestellen nach
      c.rollV = (c.rollV || 0) + ((rollTarget - (c.roll || 0)) * 30 - (c.rollV || 0) * 3.4) * Math.min(dt, 0.05);
      c.roll = THREE.MathUtils.clamp((c.roll || 0) + c.rollV * Math.min(dt, 0.05), -0.14, 0.14);
    } else c.roll = (c.roll || 0) + (rollTarget - (c.roll || 0)) * Math.min(1, dt * 6);
    this.wand(c, t, safe, dt);
    // Boden: Hügel, Brücken, Bordsteine – über Kuppen hebt das Auto ab
    const land = this.vertical(c, dt);
    if (land > 7.5) this.landed(c, land);
    // unter einer Brücke: wo das Dach nicht mehr unter den Überbau passt, ist Schluss
    // (erst direkt darunter – an der Böschung kann man bis knapp unter die Fahrbahn fahren)
    if (!c.onRoof && this.ceilingHit(c, t)) {
      const mx = c.x - safe.x;
      const mz = c.z - safe.z;
      const ml = Math.hypot(mx, mz);
      c.x = safe.x;
      c.z = safe.z;
      c.y = safe.y;
      c.vy = Math.min(0, c.vy || 0);
      const nx = ml > 1e-4 ? -mx / ml : -fx * Math.sign(c.speed || 1);
      const nz = ml > 1e-4 ? -mz / ml : -fz * Math.sign(c.speed || 1);
      this.contact(c, null, c.x - nx * t.length * 0.45, c.z - nz * t.length * 0.45, nx, nz);
    }
    const impact = this.collideCar(c, safe);
    if (!Number.isFinite(c.x + c.z + c.heading + c.y)) {
      Object.assign(c, safe, { y: this.world.groundHeightAt(safe.x, safe.z, (c.y || 0) + 1), speed: 0, slip: 0, yawRate: 0, drift: 0, steer: 0, vy: 0, air: false, pitch: 0, groll: 0 });
      return 0;
    }
    return impact;
  }

  /**
   * Auto (als drei Kreise) aus Gebäuden, Palmen und anderen Autos schieben.
   * Bei Kontakt: Stoß mit Masse und Hebelarm (das Auto prallt ab, dreht sich, schiebt andere Autos an)
   * und Schaden an beiden Beteiligten.
   * @returns stärkster Aufprall (Geschwindigkeitsänderung, m/s)
   */
  collideCar(c, prev = null) {
    const t = this.types[c.type];
    // dünne Hindernisse schieben das ganze Auto auf die Seite, auf der seine Mitte vorher war
    const ref = prev || c;
    const r = t.width * 0.48;
    const fx = Math.sin(c.heading);
    const fz = Math.cos(c.heading);
    let worst = 0;
    for (const off of [t.length / 2 - r, 0, -(t.length / 2 - r)]) {
      _p.set(c.x + fx * off, (c.y || 0) + 0.5, c.z + fz * off);
      // zerbrechliche Dinge (Laternen, Zäune, ...) geben bei genug Tempo nach
      if (this.breakables) this.breakables.sweepCar(c, _p, r, this);
      if (this.bales) this.bales.sweepCar(c, _p, r, this);
      let ox = _p.x;
      let oz = _p.z;
      this.world.resolveCollisions(_p, r, 1, 0, ref);
      let dx = _p.x - ox;
      let dz = _p.z - oz;
      if (dx || dz) {
        c.x += dx;
        c.z += dz;
        const len = Math.hypot(dx, dz);
        const nx = dx / len;
        const nz = dz / len;
        worst = Math.max(worst, this.contact(c, null, _p.x - nx * r, _p.z - nz * r, nx, nz));
      }
      for (const list of [this.parked, this.cars]) {
        for (const o of list) {
          if (o === c || !Traffic.present(o)) continue;
          if (Math.abs(o.x - _p.x) > 7 || Math.abs(o.z - _p.z) > 7) continue;
          if (Math.abs((o.y || 0) - (c.y || 0)) > 3) continue;
          ox = _p.x;
          oz = _p.z;
          if (!this.pushOut(o, _p, r)) continue;
          dx = _p.x - ox;
          dz = _p.z - oz;
          const len = Math.hypot(dx, dz);
          if (len < 1e-6) continue;
          c.x += dx;
          c.z += dz;
          const nx = dx / len;
          const nz = dz / len;
          worst = Math.max(worst, this.contact(c, o, _p.x - nx * r, _p.z - nz * r, nx, nz));
        }
      }
    }
    return worst;
  }

  /**
   * Senkrechte Wände im Gelände (Kaimauer, Flussmauer, Stützmauer) von unten: Ragt eine Ecke des Autos in
   * Boden, der weit über den Rädern liegt, prallt es ab, statt hinaufzuspringen.
   */
  wand(c, t, safe, dt) {
    const W = this.world;
    const yh = (c.y || 0) + 1.2;
    const hoch = (c.y || 0) + 1.1;
    const fx = Math.sin(c.heading);
    const fz = Math.cos(c.heading);
    const l = t.length / 2 - 0.15;
    const w = t.width / 2 - 0.1;
    // Wand heißt: Boden weit über den Rädern, und auf dem Weg von der Wagenmitte dorthin geht es senkrecht hinauf
    const mitte = W.groundHeightAt(c.x, c.z, yh);
    const zu = (x, z) => {
      const g = W.groundHeightAt(x, z, yh);
      if (g <= hoch) return false;
      let vor = mitte;
      for (let i = 1; i <= 5; i++) {
        const q = i === 5 ? g : W.groundHeightAt(c.x + (x - c.x) * i * 0.2, c.z + (z - c.z) * i * 0.2, yh);
        if (q - vor > 0.8) return true;
        vor = q;
      }
      return false;
    };
    if (mitte > hoch + 0.3) { // Mitte schon in der Wand (sehr schnell): zurück auf die letzte freie Stelle
      if (W.groundHeightAt(safe.x, safe.z, yh) > hoch + 0.3) { // von etwas anderem hineingeschoben: nächste freie Stelle
        for (let q = 0.5; q < 5; q += 0.5) {
          for (let k = 0; k < 12; k++) {
            const x = c.x + Math.sin(k * 0.5236) * q;
            const z = c.z + Math.cos(k * 0.5236) * q;
            if (W.groundHeightAt(x, z, yh) > hoch) continue;
            c.x = x; c.z = z; c.speed *= 0.5; c.slip = 0;
            return;
          }
        }
        return;
      }
      const nx = safe.x - c.x;
      const nz = safe.z - c.z;
      const n = Math.hypot(nx, nz) || 1;
      c.x = safe.x; c.z = safe.z;
      this.contact(c, null, c.x - (nx / n) * l, c.z - (nz / n) * l, nx / n, nz / n);
      return;
    }
    for (const [a, b] of ECKEN) {
      const lx = a * w;
      const lz = b * l;
      const px = c.x + fx * lz + fz * lx;
      const pz = c.z + fz * lz - fx * lx;
      if (!zu(px, pz)) continue;
      // Richtung ins Freie: dorthin, wo der Boden rundum tief liegt
      let nx = 0;
      let nz = 0;
      for (let k = 0; k < 8; k++) {
        const ex = Math.sin(k * 0.7854);
        const ez = Math.cos(k * 0.7854);
        if (!zu(px + ex * 0.8, pz + ez * 0.8)) { nx += ex; nz += ez; }
      }
      let n = Math.hypot(nx, nz);
      if (n < 0.3) { nx = c.x - px; nz = c.z - pz; n = Math.hypot(nx, nz) || 1; }
      nx /= n;
      nz /= n;
      let tief = 0.1;
      const max = 0.15 + Math.hypot(c.speed, c.slip || 0) * dt * 1.5;
      while (tief < max && zu(px + nx * tief, pz + nz * tief)) tief += 0.1;
      c.x += nx * tief;
      c.z += nz * tief;
      this.contact(c, null, px, pz, nx, nz);
    }
    // enger Spalt: nicht von der einen Wand in die andere schieben
    if (W.groundHeightAt(c.x, c.z, yh) > hoch + 0.3) { c.x = safe.x; c.z = safe.z; }
  }

  /** Dach/Haube berührt die Unterseite einer Brücke (vorne, Mitte oder hinten)? */
  ceilingHit(c, t) {
    const W = this.world;
    if (!W.ceilingAt) return false;
    const fx = Math.sin(c.heading);
    const fz = Math.cos(c.heading);
    const y = c.y || 0;
    // vorne/hinten zählt die Höhe der Haube bzw. des Hecks, in der Mitte das Dach (+ etwas Luft)
    for (const off of [t.length / 2 - 0.3, t.length / 4, 0, -t.length / 4, -(t.length / 2 - 0.3)]) {
      const px = c.x + fx * off;
      const pz = c.z + fz * off;
      const ceil = W.ceilingAt(px, pz, y);
      if (ceil === Infinity) continue;
      if (Math.max(y, W.groundHeightAt(px, pz, y + 1)) + this.carTopAt(t, off) + 0.25 > ceil) return true;
    }
    return false;
  }

  /** Höhe der Karosserie über dem Boden an der Längsposition lz (lokal, vorne +). */
  carTopAt(t, lz) {
    const k = THREE.MathUtils.clamp((lz + t.length / 2) / TOP_STEP, 0, t.top.length - 1.001);
    const i = Math.floor(k);
    return t.top[i] + (t.top[i + 1] - t.top[i]) * (k - i);
  }

  /**
   * Auto unter den Füßen: höchste Karosseriestelle unter (x, z), die nicht höher als yMax liegt.
   * Gibt { y, car } zurück (wiederverwendetes Objekt) oder null.
   */
  carSupportAt(x, z, yMax) {
    let best = null;
    const out = this._sup || (this._sup = { y: 0, car: null });
    const check = (c) => {
      if (!Traffic.present(c)) return; // z. B. Privatfahrzeug in der Garage
      const dx = x - c.x;
      const dz = z - c.z;
      if (Math.abs(dx) > 6 || Math.abs(dz) > 6) return;
      const t = this.types[c.type];
      const sn = Math.sin(c.heading);
      const cs = Math.cos(c.heading);
      const lx = dx * cs - dz * sn;
      const lz = dx * sn + dz * cs;
      if (Math.abs(lx) > t.width / 2 - 0.12 || Math.abs(lz) > t.length / 2 - 0.08) return;
      const y = (c.y || 0) + this.carTopAt(t, lz);
      if (y > yMax || (best && y <= best.y)) return;
      out.y = y;
      out.car = c;
      best = out;
    };
    for (const c of this.parked) check(c);
    for (const c of this.cars) if (c.active) check(c);
    return best;
  }

  /**
   * Steht/schwebt die Figur über der Karosserie an ihrer Stelle (dann nicht seitlich wegschieben)?
   * slack: so weit darf die Karosserie über den Füßen liegen (im Sprung mehr – man kommt noch hinauf).
   */
  aboveCar(c, pos, slack = 0.3) {
    const t = this.types[c.type];
    const lz = (pos.x - c.x) * Math.sin(c.heading) + (pos.z - c.z) * Math.cos(c.heading);
    return pos.y >= (c.y || 0) + this.carTopAt(t, lz) - slack;
  }

  /** Masse und Trägheitsmoment um die Hochachse */
  massOf(c) {
    const t = this.types[c.type];
    const m = t.mass;
    return { m, I: (m * (t.length * t.length + t.width * t.width)) / 12 };
  }

  /** Geschwindigkeit eines Punktes (Welt) am Auto: Fahrt + Rutschen + Drehung. */
  pointVel(c, rx, rz, out) {
    const fx = Math.sin(c.heading);
    const fz = Math.cos(c.heading);
    const sp = c.ai ? c.speed : c.speed || 0;
    const sl = c.ai ? 0 : c.slip || 0;
    const w = c.ai ? 0 : c.yawRate || 0;
    out.x = fx * sp + fz * sl + w * rz;
    out.z = fz * sp - fx * sl - w * rx;
    return out;
  }

  /** Kraftstoß J (Welt) am Hebelarm r auf das Auto anwenden. */
  applyImpulse(c, rx, rz, jx, jz, m, I) {
    const fx = Math.sin(c.heading);
    const fz = Math.cos(c.heading);
    const dvx = jx / m;
    const dvz = jz / m;
    c.speed = (c.speed || 0) + dvx * fx + dvz * fz;
    c.slip = (c.slip || 0) + dvx * fz - dvz * fx;
    const dw = (rz * jx - rx * jz) / I;
    c.yawRate = (c.yawRate || 0) + dw;
    return dw;
  }

  /** Angefahrenes Verkehrs- oder Parkauto: KI aus, ab jetzt rollt es frei. */
  freeCar(o) {
    if (o.player) return;
    if (o.ai) {
      this.release(o);
      o.rempler = true;
      o.schreck = undefined;
      o.ai = false;
      o.mode = 'free';
      o.plan = null;
      o.slip = 0;
      o.yawRate = 0;
      o.drift = 0;
      o.vy = 0;
      o.braking = false;
    }
    if (o.parked && !this.dynamic.includes(o)) this.dynamic.push(o);
  }

  /** Auto von außen anstoßen (Druckwelle): Weltgeschwindigkeit dazu, evtl. kurz in die Luft. */
  pushCar(o, vx, vz, vy = 0) {
    this.freeCar(o);
    const fx = Math.sin(o.heading);
    const fz = Math.cos(o.heading);
    o.speed = (o.speed || 0) + vx * fx + vz * fz;
    o.slip = (o.slip || 0) + vx * fz - vz * fx;
    o.yawRate = (o.yawRate || 0) + (Math.random() - 0.5) * Math.hypot(vx, vz) * 0.5;
    o.spinOut = Math.max(o.spinOut || 0, 1);
    if (vy > 0) {
      o.air = true;
      o.vy = Math.max(o.vy || 0, vy);
    }
    if (o.parked) this.writeMatrices(o);
  }

  /**
   * Stoß zwischen Auto c und Hindernis (o = anderes Auto, null = Wand) am Kontaktpunkt (px, pz).
   * n zeigt vom Hindernis zum Auto c.
   */
  contact(c, o, px, pz, nx, nz) {
    const { m: m1, I: I1 } = this.massOf(c);
    const r1x = px - c.x;
    const r1z = pz - c.z;
    const v1 = this.pointVel(c, r1x, r1z, _v1);
    let v2x = 0;
    let v2z = 0;
    let m2 = Infinity;
    let I2 = Infinity;
    let r2x = 0;
    let r2z = 0;
    if (o) {
      ({ m: m2, I: I2 } = this.massOf(o));
      r2x = px - o.x;
      r2z = pz - o.z;
      const v2 = this.pointVel(o, r2x, r2z, _v2);
      v2x = v2.x;
      v2z = v2.z;
    }
    const rvx = v1.x - v2x;
    const rvz = v1.z - v2z;
    const vrel = rvx * nx + rvz * nz;
    if (vrel >= -0.3) return 0; // trennt sich schon / liegt nur an
    const e = o ? 0.12 : 0.18;
    const rn1 = r1z * nx - r1x * nz;
    const rn2 = r2z * nx - r2x * nz;
    const k = 1 / m1 + (rn1 * rn1) / I1 + (o ? 1 / m2 + (rn2 * rn2) / I2 : 0);
    const j = (-(1 + e) * vrel) / k;
    // Reibung entlang der Kontaktfläche
    const tvx = rvx - vrel * nx;
    const tvz = rvz - vrel * nz;
    const vt = Math.hypot(tvx, tvz);
    let jt = 0;
    let tx = 0;
    let tz = 0;
    if (vt > 0.05) {
      tx = -tvx / vt;
      tz = -tvz / vt;
      const rt1 = r1z * tx - r1x * tz;
      const rt2 = r2z * tx - r2x * tz;
      const kt = 1 / m1 + (rt1 * rt1) / I1 + (o ? 1 / m2 + (rt2 * rt2) / I2 : 0);
      jt = Math.min(0.35 * j, vt / kt);
    }
    const Jx = j * nx + jt * tx;
    const Jz = j * nz + jt * tz;
    const dw1 = this.applyImpulse(c, r1x, r1z, Jx, Jz, m1, I1);
    // harter Treffer: Reifen verlieren kurz den Halt, das Auto dreht sich weiter
    const sev1 = j / (m1 * (1 + e));
    if (Math.abs(dw1) > 0.6 || sev1 > 6) {
      c.spinOut = Math.max(c.spinOut || 0, Math.min(1.4, Math.abs(dw1) * 0.35 + sev1 * 0.04));
      c.drift = Math.max(c.drift || 0, Math.min(0.8, Math.abs(dw1) * 0.2));
    }
    const ev = { speed: sev1, x: px, z: pz, nx, nz, scrape: vt, tx: vt > 0.05 ? tvx / vt : 0, tz: vt > 0.05 ? tvz / vt : 0, source: o ? 'car' : 'wall', other: o };
    this.damage.impact(c, ev);
    this.onImpact?.(c, ev);
    if (o) {
      this.freeCar(o);
      const dw2 = o.ai ? 0 : this.applyImpulse(o, r2x, r2z, -Jx, -Jz, m2, I2);
      const sev2 = j / (m2 * (1 + e));
      if (Math.abs(dw2) > 0.6 || sev2 > 6) o.spinOut = Math.max(o.spinOut || 0, Math.min(1.4, Math.abs(dw2) * 0.35 + sev2 * 0.04));
      const ev2 = { speed: sev2, x: px, z: pz, nx: -nx, nz: -nz, scrape: vt, tx: -ev.tx, tz: -ev.tz, source: 'car', other: c };
      this.damage.impact(o, ev2);
      this.onImpact?.(o, ev2);
      if (o.parked) this.writeMatrices(o);
    }
    return sev1;
  }

  /** Harte Landung nach einem Sprung: Fahrwerk und Reifen leiden. */
  landed(c, v) {
    const ev = { speed: v - 4, x: c.x, z: c.z, nx: 0, nz: 0, scrape: 0, source: 'ground' };
    this.damage.impact(c, ev);
    this.onImpact?.(c, ev);
  }

  /** Rollendes Auto ohne Fahrer erfasst Passanten (und den Spieler zu Fuß). */
  hitPeople(car, npcs) {
    const sp = Math.hypot(car.speed, car.slip || 0);
    for (const npc of npcs.npcs) {
      const rd = npc.obj.userData.rd;
      const pos = rd && rd.phase !== 'getup' ? _p2.copy(rd.c) : npc.obj.position;
      if (Math.abs(pos.x - car.x) > 4 || Math.abs(pos.z - car.z) > 4) continue;
      if (this.pushOut(car, pos, 0.32) && this.onHitPerson) this.onHitPerson(pos, car, sp, false, npc);
    }
  }

  /** Schiebt einen Kreis aus dem gedrehten Rechteck eines Autos. Gibt true bei Kontakt zurück. */
  pushOut(c, pos, R) {
    const t = this.types[c.type];
    const dx = pos.x - c.x;
    const dz = pos.z - c.z;
    const reach = t.length / 2 + R;
    if (dx * dx + dz * dz > reach * reach) return false;
    const sn = Math.sin(c.heading);
    const cs = Math.cos(c.heading);
    const lx = dx * cs - dz * sn;
    const lz = dx * sn + dz * cs;
    const hw = t.width / 2;
    const hl = t.length / 2;
    const nx = THREE.MathUtils.clamp(lx, -hw, hw);
    const nz = THREE.MathUtils.clamp(lz, -hl, hl);
    const ox = lx - nx;
    const oz = lz - nz;
    const d = Math.hypot(ox, oz);
    let px;
    let pz;
    if (d > 1e-6) {
      if (d >= R) return false;
      px = nx + (ox / d) * R;
      pz = nz + (oz / d) * R;
    } else {
      // im Auto: zur nächsten Seite hinaus
      const ex = hw + R - Math.abs(lx);
      const ez = hl + R - Math.abs(lz);
      if (ex < ez) { px = Math.sign(lx || 1) * (hw + R); pz = lz; } else { px = lx; pz = Math.sign(lz || 1) * (hl + R); }
    }
    pos.x = c.x + px * cs + pz * sn;
    pos.z = c.z - px * sn + pz * cs;
    return true;
  }

  /** Verkehr ohne Spieler: in der Stadt fährt city/drivers.js, hier nur der Highway (mode „path“). */
  drive(car, dt, people) {
    if (car.mode !== 'path') return this.city.drive(car, dt, people);
    const type = this.types[car.type];
    let target = this.pathLimit(car) * car.speedF;
    const free = target;

    // Hindernisse voraus: andere Autos und Personen
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    const look = type.length / 2 + 5 + car.speed * 1.4;
    for (const o of this.dynamic) {
      if (o === car || !Traffic.present(o)) continue;
      if (Math.abs((o.y || 0) - (car.y || 0)) > 3) continue; // Brücke darüber / Straße darunter
      const dx = o.x - car.x;
      const dz = o.z - car.z;
      const fwd = dx * fx + dz * fz;
      if (fwd <= 0 || fwd > look + 4) continue;
      const lat = Math.abs(dx * fz - dz * fx);
      if (lat > 1.7) continue;
      const gap = fwd - (type.length + this.types[o.type].length) / 2 - 1.8;
      target = Math.min(target, Math.max(0, gap) * 1.2);
    }
    for (const p of people) {
      const dx = p.x - car.x;
      const dz = p.z - car.z;
      const fwd = dx * fx + dz * fz;
      if (fwd <= 0 || fwd > look) continue;
      const lat = Math.abs(dx * fz - dz * fx);
      if (lat > 1.5) continue;
      const gap = fwd - type.length / 2 - 2;
      target = Math.min(target, Math.max(0, gap) * 1.1);
    }

    this.laneChange(car, dt, target < free - 2);

    const rate = target < car.speed ? BRAKE : ACCEL;
    car.braking = target < car.speed - 0.4 || car.speed < 0.3;
    car.speed += THREE.MathUtils.clamp(target - car.speed, -rate * dt, rate * dt);
    const dist = car.speed * dt;
    car.spin += dist / type.wheelR;
    const prevHeading = car.heading;
    car.ps += car.pdir * dist;
    if (!this.city.fromHighway(car)) this.placeOnPath(car); // am Ende zurück in die Stadt
    this.steerFrom(car, prevHeading, dt);
  }

  /** Lenkeinschlag der Vorderräder aus der Kursänderung */
  steerFrom(car, prevHeading, dt) {
    let dh = car.heading - prevHeading;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    if (dt <= 0) return; // erstes Bild (dt = 0): sonst 0/0 = NaN im Lenkwinkel
    const steer = car.speed > 0.5 ? THREE.MathUtils.clamp((dh / dt) * 2.8 / car.speed, -0.6, 0.6) : car.steer;
    car.steer += (steer - car.steer) * Math.min(1, dt * 8);
    if (!Number.isFinite(car.steer)) car.steer = 0;
  }

  /**
   * Spurwechsel auf dem vierspurigen Abschnitt: links überholen, wenn die eigene Spur
   * zugestaut ist, danach wieder nach rechts. Die Querbewegung ist weich (laneF).
   */
  laneChange(car, dt, blocked) {
    const R = car.road;
    const step = dt * 0.45;
    const lf = car.laneF ?? car.lane;
    car.laneF = lf + THREE.MathUtils.clamp(car.lane - lf, -step, step);
    car.laneTimer = (car.laneTimer || 0) - dt;
    if (car.laneTimer > 0 || Math.abs(car.laneF - car.lane) > 0.01) return;
    car.laneTimer = 1.5;
    // genug Platz: der vierspurige Teil reicht noch mindestens 120 m weit
    const ahead = R.sample(car.ps + car.pdir * 120, _smp2).wide;
    if (R.sample(car.ps, _smp2).wide < 0.95 || ahead < 0.95) return;
    const other = 1 - car.lane;
    const want = car.lane === 1 ? blocked : !blocked && this.rand() < 0.5;
    if (!want) return;
    // Zielspur frei: niemand 25 m dahinter bis 35 m davor
    for (const o of this.cars) {
      if (o === car || !o.active || o.mode !== 'path' || o.road !== R || o.pdir !== car.pdir) continue;
      if (o.lane !== other && Math.round(o.laneF ?? o.lane) !== other) continue;
      const d = (o.ps - car.ps) * car.pdir;
      if (d > -25 && d < 35) return;
    }
    car.lane = other;
    car.laneTimer = 4;
  }

  /**
   * Boden unter den Rädern: Höhe, Längs- und Querneigung (aus vier Punkten um das Auto).
   * yHint wählt bei Brücken zwischen Fahrbahn oben und Boden darunter.
   */
  groundPose(c, yHint = c.y) {
    const t = this.types[c.type];
    const fx = Math.sin(c.heading);
    const fz = Math.cos(c.heading);
    const hb = t.base / 2;
    const ht = t.width * 0.4;
    const w = this.world;
    const yh = (yHint || 0) + 1.2;
    _pose.roof = false;
    const ramp = c.onRoof ? 1 : 0;
    let gF = this.groundAt(c.x + fx * hb, c.z + fz * hb, yh, ramp);
    let gR = this.groundAt(c.x - fx * hb, c.z - fz * hb, yh, ramp);
    let gL = this.groundAt(c.x + fz * ht, c.z - fx * ht, yh, ramp);
    let gRt = this.groundAt(c.x - fz * ht, c.z + fx * ht, yh, ramp);
    _pose.stufe = false;
    const lo = Math.min(gF, gR, gL, gRt);
    const hi = Math.max(gF, gR, gL, gRt);
    if (hi - lo > 0.3) {
      // Kaikante, Mauer, Absatz: Was höher als erreichbar oder viel tiefer als die Wagenmitte liegt,
      // trägt kein Rad – sonst gälte die Kante als Rampe und das Auto flöge in den Himmel.
      const gM = this.groundAt(c.x, c.z, yh, ramp);
      const kante = (g, d) => (Math.abs(g - gM) > KANTE * d + 0.5 ? gM + (g < gM ? -0.12 : 0) : g);
      gF = kante(gF, hb); gR = kante(gR, hb); gL = kante(gL, ht); gRt = kante(gRt, ht);
      // ein senkrechter Absatz (hoher Bordstein, Terrassenrand) ist keine Sprungschanze
      const d = Math.abs(gF - gR);
      if (d > 0.3) {
        let vor = gR;
        for (let i = -3; i <= 4; i++) {
          const q = i === 4 ? gF : i === 0 ? gM : kante(this.groundAt(c.x + fx * hb * i * 0.25, c.z + fz * hb * i * 0.25, yh, ramp), hb * Math.abs(i) * 0.25);
          if (Math.abs(q - vor) > Math.max(0.3, 0.45 * d)) _pose.stufe = true;
          vor = q;
        }
      }
    }
    _pose.y = Math.max((gF + gR) / 2, (gL + gRt) / 2);
    _pose.pitch = Math.atan2(gF - gR, t.base);
    _pose.roll = Math.atan2(gL - gRt, 2 * ht);
    return _pose;
  }

  /**
   * Boden unter einem Rad: Gelände, Brücke – und, wenn das Auto deutlich darüber ist, Dächer
   * (Flachdächer, Hangar-Bogendach): dort landet es nach einem Sprung und kann darauf fahren.
   * yh = Autohöhe + 1,2 m; Dächer zählen bis einen halben Meter über dem Unterboden.
   * ramp: auf einem gewölbten Dach (Hangar) darf es so viel weiter hinaufgehen – nur wer schon
   * oben ist; seitlich gegen die Wölbung zu fliegen ist ein Aufprall wie an einer Wand.
   */
  groundAt(x, z, yh, ramp = 0) {
    const w = this.world;
    const g = w.groundHeightAt(x, z, yh);
    if (yh - g < 1.6 || !w.supportAt) return g;
    const r = w.supportAt(x, z, yh - 0.7, 0, 1.2, ramp);
    if (r <= g) return g;
    _pose.roof = true;
    return r;
  }

  /**
   * Höhe des frei gefahrenen Autos: folgt dem Gelände, solange der Boden nicht schneller
   * wegfällt, als die Schwerkraft das Auto nach unten zieht – über Kuppen hebt es ab.
   * @returns Aufprallgeschwindigkeit bei der Landung (0 = keine)
   */
  vertical(c, dt) {
    const g = this.groundPose(c, c.y);
    c.onRoof = g.roof;
    const y0 = c.y || 0;
    let vy = Number.isFinite(c.vy) ? c.vy : 0;
    if (!Number.isFinite(c.pitch)) c.pitch = 0;
    if (!Number.isFinite(c.groll)) c.groll = 0;
    let slopeVy = c.speed * Math.tan(g.pitch);
    // steile Dachwölbung ist keine Sprungschanze
    if (g.roof) slopeVy = THREE.MathUtils.clamp(slopeVy, -8, 8);
    else if (g.stufe) slopeVy = THREE.MathUtils.clamp(slopeVy, -3, 3);
    else if (slopeVy > MAX_STEIG) slopeVy = MAX_STEIG;
    let impact = 0;
    const k = Math.min(1, dt * 14);
    if (c.air) {
      vy -= GRAV * dt;
      c.y = y0 + vy * dt;
      // in der Luft neigt sich die Nase langsam in Flugrichtung
      const flight = Math.atan2(vy, Math.max(6, Math.abs(c.speed))) * 0.6;
      c.pitch += (flight - c.pitch) * Math.min(1, dt * 1.6);
      c.groll += -c.groll * Math.min(1, dt * 1.5);
      if (c.y <= g.y) {
        impact = Math.max(0, slopeVy - vy);
        c.y = g.y;
        vy = slopeVy;
        c.air = false;
        if (impact > 4) c.speed *= 1 - Math.min(0.2, (impact - 4) * 0.03);
      }
    } else if (slopeVy >= vy - GRAV * dt) {
      // Räder bleiben am Boden. Kleine Stufen (Bordsteine) werden weich genommen – aber nur der
      // Teil des Anstiegs, den die Steigung nicht erklärt. Sonst hinkt das Auto bergauf bis zu
      // 30 cm hinter dem Boden her und schnellt dann ruckartig hoch.
      vy = slopeVy;
      const expect = Math.max(0, slopeVy * dt);
      const step = g.y - y0 - expect;
      c.y = step > 0.01 && step < 0.3 ? y0 + expect + step * Math.min(1, dt * 16) : g.y;
      c.pitch += (g.pitch - c.pitch) * k;
      c.groll += (g.roll - c.groll) * k;
    } else {
      // Boden fällt schneller weg, als das Auto fallen kann
      vy -= GRAV * dt;
      c.y = Math.max(g.y, y0 + vy * dt);
      if (c.y > g.y + 0.06) c.air = true;
      c.pitch += (g.pitch - c.pitch) * k * 0.5;
      c.groll += (g.roll - c.groll) * k * 0.5;
    }
    c.vy = vy;
    return impact;
  }

  /** Schiebt den Spieler aus allen Autos heraus (gedrehte Rechtecke). */
  collidePlayer(pos, slack = 0.3) {
    const near = (c) => Traffic.present(c) && Math.abs(c.x - pos.x) < 6 && Math.abs(c.z - pos.z) < 6 && Math.abs((c.y || 0) - pos.y) < 3;
    let hit = null;
    const check = (c) => {
      if (!near(c) || this.aboveCar(c, pos, slack) || !this.pushOut(c, pos, 0.35)) return;
      const sp = Math.hypot(c.speed || 0, c.slip || 0);
      if (sp > 3 && (!hit || sp > hit.speed)) hit = { car: c, speed: sp };
    };
    for (const c of this.parked) check(c);
    for (const c of this.cars) if (c.active) check(c);
    return hit;
  }
}

/** Nachtstärke 0..1 vom Tag-Nacht-Zyklus: Scheinwerfer an/aus. */
Traffic.prototype.setNight = function setNight(n) {
  this.night = n;
  this.lightsMat.color.setScalar(0.8 + n * 2.2);
  this.beamMat.opacity = n * 0.7;
  this.beams.visible = n > 0.02 && !this.world.nachtlicht?.an;
};

/**
 * Alle Autos als ein Trefferziel (combat.js): Kugeln bleiben an der Karosserie hängen
 * (Form: Quader bis zur Dachlinie), beschädigen Scheiben, Reifen und den Zustand.
 */
Traffic.prototype.shotTarget = function shotTarget() {
  const lists = [this.parked, this.cars];
  const box = (S, c, t, y0) => {
    const tb = segBox(S, c.x, c.z, c.heading, t.width / 2, t.length / 2, y0 + 0.12, y0 + t.topMax);
    if (tb < 0) return -1;
    // über Haube und Kofferraum ist die Karosserie niedriger: bis unter die Dachlinie weitergehen
    const sn = Math.sin(c.heading);
    const cs = Math.cos(c.heading);
    const step = 0.12 / S.len;
    for (let k = 0, u = tb; k < 60 && u <= 1; k++, u += step) {
      const x = S.ax + S.dx * u - c.x;
      const z = S.az + S.dz * u - c.z;
      const lx = x * cs - z * sn;
      const lz = x * sn + z * cs;
      if (Math.abs(lx) > t.width / 2 + 0.01 || Math.abs(lz) > t.length / 2 + 0.01) {
        if (k > 0) return -1; // wieder draußen, ohne die Karosserie zu berühren
        continue;
      }
      if (S.ay + S.dy * u <= y0 + this.carTopAt(t, lz)) return u;
    }
    return -1;
  };
  return {
    kind: 'car',
    id: 'traffic',
    test: (S) => {
      // grobe Vorauswahl: Bereich der Strecke (+ Autolänge)
      const x0 = Math.min(S.ax, S.ax + S.dx) - 3.5;
      const x1 = Math.max(S.ax, S.ax + S.dx) + 3.5;
      const z0 = Math.min(S.az, S.az + S.dz) - 3.5;
      const z1 = Math.max(S.az, S.az + S.dz) + 3.5;
      let best = -1;
      for (const list of lists) {
        for (const c of list) {
          if (!Traffic.present(c) || c.x < x0 || c.x > x1 || c.z < z0 || c.z > z1) continue;
          const t = this.types[c.type];
          const u = box(S, c, t, c.y || 0);
          if (u >= 0 && (best < 0 || u < best)) {
            best = u;
            S.ref = c;
            S.part = 'car';
          }
        }
      }
      return best;
    },
    hit: (info) => {
      const c = info.ref;
      if (!c) return;
      this.damage.shot(c, info.x, info.y, info.z, info.dmg);
      this.onShotCar?.(c, info);
    },
  };
};
