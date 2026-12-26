import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SPEED_DISPLAY } from './traffic.js';
import { AIRFIELD, PLAY } from './layout.js';
import { buildLightPlane, PLANE_LIVERIES, PLANE_BOXES } from './aircraft.js';
import { buildLuxuryJet, JET_LIVERY, jetLayout } from './jets.js';

// Fliegbare Flugzeuge: Kleinflugzeug (Hochdecker mit Propeller) und zwei Privatjets (Hecktriebwerke,
// T-Leitwerk): groß und ruhig (jet) bzw. sportlich und wendig (jetS), Modelle in jets.js.
// Eigenes, einfaches Flugmodell:
//   – Auftrieb wächst mit dem Quadrat der Geschwindigkeit und mit dem Anstellwinkel; über dem
//     kritischen Anstellwinkel reißt die Strömung ab (Auftrieb bricht ein, die Nase fällt)
//   – Widerstand (Form + induziert + Fahrwerk), Schub (Propeller lässt mit dem Tempo nach);
//     Schub = Grundschub × POWER × Gashebel – bei halbem Gas so viel wie früher bei Vollgas
//   – Steigen kostet Tempo, Sinken bringt Tempo (Schwerkraft entlang der Bahn)
//   – Höhenruder wählt das Lastvielfache (losgelassen: Bahn halten), Querruder die Rollrate,
//     automatisches Seitenruder hält den Schiebewinkel bei null
// Am Boden: Bugradlenkung, Bremsen, Rollwiderstand; ab der Rotationsgeschwindigkeit hebt das
// Höhenruder die Nase, abgehoben wird, wenn der Auftrieb das Gewicht trägt.
// Aufsetzen nur mit ausgefahrenem Fahrwerk, mäßiger Sinkrate und fast waagerechten Flügeln –
// sonst Absturz.

const G = 9.8;
const kmhToMs = (k) => k / 3.6 / SPEED_DISPLAY;
// Leistungsfaktor: Vollgas liefert das Doppelte des Grundschubs (vref ist das Höchsttempo mit
// einfachem Grundschub; daraus wird der Formwiderstand bestimmt)
const POWER = 2;

export const PLANE_TYPES = {
  prop: {
    key: 'prop', name: 'Kleinflugzeug', brand: 'Vireon', model: 'Lerche S4',
    vs: kmhToMs(90), vref: kmhToMs(290), rotate: kmhToMs(98),
    thrust: 3.6, fade: 0.45, spool: 2.8,
    clMax: 1.55, cl0: 0.28, clA: 5, alphaStall: 0.255, incidence: 0.035,
    cdi: 0.004, gearDrag: 0.00012, kY: 0.0016, nMax: 4.2,
    pitchRate: 1.1, rollRate: 1.5, kAlpha: 3.4, kBeta: 2.4, stallDrop: 0.9,
    pitchMaxGround: 0.2, mainZ: 0.55, noseZ: 3.95, track: 2.56, wheelBase: 3.4,
    brakeAcc: 4.2, roll: 0.18, gearTime: 1.8, sinkMax: 3.6,
    seat: [0.34, 1.18, 1.2], eye: [0.34, 2.08, 1.5],
    doors: [{ x: 0.95, z: 1.35 }, { x: -0.95, z: 1.35 }],
    boxes: PLANE_BOXES, hl: 4.8, hw: 6.4,
    belly: [[0, 0.82, 3.2], [0, 0.8, 0.6], [0, 1.25, -3.6]],
    strikes: [[6.4, 2.5, 1.2], [-6.4, 2.5, 1.2], [0, 1.6, -4.9], [0, 1.72, -4.4], [2, 1.72, -4.5], [-2, 1.72, -4.5]],
    // Prüfpunkte gegen Hindernisse in der Luft (Nase, Flügel, Leitwerk, Bauch, Kabinendach)
    probes: [[0, 1.3, 4.75], [6.4, 2.5, 1.2], [-6.4, 2.5, 1.2], [3.2, 2.55, 1.25], [-3.2, 2.55, 1.25], [0, 3.3, -4.5],
      [2, 1.72, -4.5], [-2, 1.72, -4.5], [0, 0.75, 1.2], [0, 2.4, 2.2]],
    cam: { dist: 12.5, height: 3.2 }, boom: 1.6,
  },
  // großer Langstreckenjet: ruhig, etwas träger
  jet: {
    key: 'jet', name: 'Privatjet', brand: 'Aurex', model: 'Empyra 12', lux: true,
    vs: kmhToMs(150), vref: kmhToMs(560), rotate: kmhToMs(168),
    thrust: 4.3, fade: 0.05, spool: 0.9,
    clMax: 1.5, cl0: 0.22, clA: 5.2, alphaStall: 0.245, incidence: 0.03,
    cdi: 0.0022, gearDrag: 0.00009, kY: 0.0012, nMax: 3.4,
    pitchRate: 0.8, rollRate: 1.0, kAlpha: 3.0, kBeta: 2.2, stallDrop: 0.8,
    pitchMaxGround: 0.19, brakeAcc: 5.0, roll: 0.15, gearTime: 2.6, sinkMax: 4.0,
    ...jetLayout('jet'),
    cam: { dist: 22, height: 5.4 }, boom: 2.4,
  },
  // sportlicher Midsize-Jet: kräftiger, schneller, wendiger
  jetS: {
    key: 'jetS', name: 'Privatjet', brand: 'Aurex', model: 'Velura S', lux: true,
    vs: kmhToMs(140), vref: kmhToMs(585), rotate: kmhToMs(156),
    thrust: 4.8, fade: 0.05, spool: 1.15,
    clMax: 1.5, cl0: 0.22, clA: 5.2, alphaStall: 0.245, incidence: 0.03,
    cdi: 0.0022, gearDrag: 0.00009, kY: 0.0012, nMax: 4.2,
    pitchRate: 1.0, rollRate: 1.45, kAlpha: 3.2, kBeta: 2.3, stallDrop: 0.8,
    pitchMaxGround: 0.19, brakeAcc: 5.2, roll: 0.15, gearTime: 2.2, sinkMax: 4.0,
    ...jetLayout('jetS'),
    cam: { dist: 19, height: 4.8 }, boom: 2.1,
  },
};
// Grenzen: über warnAlt „Kehre um!“ und nach breakT Sekunden bricht das Flugzeug auseinander
// (über maxAlt sofort); am Kartenrand kehrt der Autopilot um (edgeWarn = Mindestabstand)
export const FLIGHT_LIMITS = { warnAlt: 950, maxAlt: 1150, edgeWarn: 320, breakT: 7 };

// abgeleitete Größen: Auftriebsfaktor (bei vs und clMax trägt der Flügel genau das Gewicht),
// Formwiderstand (bei vref und einfachem Grundschub sind Schub und Widerstand gleich) und das
// echte Höchsttempo mit vollem Schub (Geradeausflug, Fahrwerk eingefahren) für die Anzeige
for (const T of Object.values(PLANE_TYPES)) {
  T.power ??= POWER;
  T.kL = G / (T.vs * T.vs * T.clMax);
  const clV = G / (T.kL * T.vref * T.vref);
  T.cd0 = (T.thrust * (1 - T.fade)) / (T.vref * T.vref) - T.cdi * clV * clV;
  let v = T.vref;
  for (let i = 0; i < 40; i++) {
    const cl = G / (T.kL * v * v);
    v = (v + Math.sqrt((T.thrust * T.power * Math.max(0.2, 1 - (T.fade * v) / T.vref)) / (T.cd0 + T.cdi * cl * cl))) / 2;
  }
  T.vmax = v;
}

const _F = new THREE.Vector3();
const _U = new THREE.Vector3();
const _L = new THREE.Vector3();
const _a = new THREE.Vector3();
const _t = new THREE.Vector3();
const _w = new THREE.Vector3();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _m = new THREE.Matrix4();
const rnd = Math.random;

// gemeinsame Materialien
let MATS = null;
function mats() {
  if (MATS) return MATS;
  MATS = {
    body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x1d2b37, roughness: 0.12, metalness: 0.6, side: THREE.DoubleSide }),
    wreck: new THREE.MeshStandardMaterial({ color: 0x23201e, roughness: 0.95, metalness: 0.1 }),
    disc: new THREE.MeshBasicMaterial({ color: 0x2a2b2d, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
    // Cockpitansicht: Innenwände beidseitig, Scheiben fast durchsichtig
    bodyIn: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide }),
    glassIn: new THREE.MeshBasicMaterial({ color: 0xa8cde4, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }),
    // Privatjets: Metallic-Lack mit Klarlack, getönte (durchsichtige) Scheiben, matte Kabine
    paint: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.08 }),
    tint: new THREE.MeshStandardMaterial({ color: 0x1a2630, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }),
    cabin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 }),
  };
  // Kabinenbeleuchtung: der Innenraum leuchtet etwas in seiner eigenen Farbe (warm statt im
  // bläulichen Himmelslicht, auch nachts durch die Fenster zu sehen)
  MATS.cabin.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * 0.42;');
  };
  return MATS;
}

// ---------------------------------------------------------------- Flugzeug

export class Plane {
  constructor(kind, stand, livery, ctx) {
    this.kind = kind;
    this.T = PLANE_TYPES[kind];
    this.world = ctx.world;
    this.fx = ctx.fx;
    this.stand = stand;
    this.livery = livery;
    const M = mats();
    const lux = !!this.T.lux;
    const built = lux ? buildLuxuryJet(kind, livery) : buildLightPlane(livery, true);
    this.paint = lux ? M.paint : M.body;
    this.tint = lux ? M.tint : M.glass;
    // geparkt (Motor aus, Fahrwerk unten, niemand drin): Rumpf, Fahrwerk und Propeller als ein
    // Objekt – spart Draw-Calls auf dem Vorfeld (Jets: Tür offen, Treppe ausgeklappt)
    const parkParts = [built.bodyPark || built.body, ...built.gear.map((gp) => gp.geo.clone())];
    if (built.prop) parkParts.push(built.prop.clone().translate(...built.propAxis));
    // Treppe zuletzt: solange sie sich bewegt, wird dieses Ende weggelassen und durch die
    // beweglichen Teile ersetzt (setStair)
    const ST = built.stairs;
    if (ST) parkParts.push(...ST.down);
    this.geoFly = built.body;
    this.geoPark = mergeGeometries(parkParts, false);
    this.stairVerts = ST ? ST.down.reduce((n, g) => n + g.attributes.position.count, 0) : 0;
    this.stairs = ST || null;
    this.stairObj = null; // bewegliche Teile (erst beim ersten Bewegen angelegt)
    this.stairT = 1; // 1 = unten, 0 = eingeklappt (Tür zu)
    for (const g of parkParts.slice(1)) g.dispose();
    if (built.bodyPark) built.bodyPark.dispose();
    this.parked = false;
    this.root = new THREE.Group();
    this.body = new THREE.Mesh(built.body, this.paint);
    this.body.castShadow = true;
    this.glass = new THREE.Mesh(built.glass, this.tint);
    this.root.add(this.body, this.glass);
    // Innenraum der Jets (Kabine + Cockpit): nur aus der Nähe sichtbar
    this.cabin = null;
    if (built.cabin) {
      this.cabin = new THREE.Mesh(built.cabin, M.cabin);
      this.root.add(this.cabin);
    }
    // Fahrwerk: Teile an ihren Drehpunkten
    this.gearParts = built.gear.map((gp) => {
      const pivot = new THREE.Group();
      pivot.position.set(...gp.pivot);
      gp.geo.translate(-gp.pivot[0], -gp.pivot[1], -gp.pivot[2]);
      const mesh = new THREE.Mesh(gp.geo, this.paint);
      mesh.castShadow = true;
      pivot.add(mesh);
      this.root.add(pivot);
      return { pivot, axis: gp.axis, angle: gp.angle, hide: gp.hide };
    });
    // Propeller + Scheibe bei hoher Drehzahl
    if (built.prop) {
      this.prop = new THREE.Mesh(built.prop, M.body);
      this.prop.position.set(...built.propAxis);
      this.disc = new THREE.Mesh(new THREE.CircleGeometry(built.propR, 24), M.disc);
      this.disc.position.set(built.propAxis[0], built.propAxis[1], built.propAxis[2] + 0.02);
      this.disc.renderOrder = 3;
      this.root.add(this.prop, this.disc);
    }
    ctx.scene.add(this.root);
    // Kollisionskästen (für Spieler, Autos, Passanten und die anderen Flugzeuge)
    this.cols = this.T.boxes.map((b) => ({
      obb: true, cx: 0, cz: 0, ux: 0, uz: 1, hl: 1, hw: 1, minX: 0, maxX: 0, minZ: 0, maxZ: 0, minY: 0, maxY: 0,
      cam: false, camPush: false, plane: this, box: b,
    }));
    for (const c of this.cols) this.world.addDynamic?.(c);
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.quat = new THREE.Quaternion();
    this.reset();
  }

  /** Auf den Abstellplatz: Fahrwerk unten, Motor aus, Bremse an. */
  reset() {
    const s = this.stand;
    this.inAirBreak = false;
    this.probeOk = false;
    this.gh = s.heading;
    this.gp = 0;
    this.gr = 0;
    this.onGround = true;
    this.vel.set(0, 0, 0);
    this.thr = 0;
    this.rpm = 0;
    this.propAng = 0;
    this.gearDown = true;
    this.gearT = 1;
    this.brake = true;
    this.alpha = 0;
    this.stalled = false;
    this.wobble = 0;
    this.airT = 0;
    this.gHold = null;
    this.outT = 0;
    this.warnText = '';
    this.autoTurn = false;
    this.edgeNear = false;
    this.idleT = 0;
    this.probePrev = null;
    this.destroyed = false;
    this.wreckT = 0;
    this.load = 1;
    this.driven = false;
    this.boarding = false;
    // der zweite Jet steht mit geschlossener Tür da (beim Einsteigen kommt die Treppe erst herunter)
    this.stairT = this.stairs && !this.stand.stairDown ? 0 : 1;
    this.body.material = this.paint;
    this.glass.material = this.tint;
    for (const g of this.gearParts) g.pivot.children[0].material = this.paint;
    this.root.visible = true;
    this.glass.visible = true;
    if (this.cabin) this.cabin.visible = true;
    for (const g of this.gearParts) g.pivot.visible = true;
    if (this.prop) this.prop.visible = true;
    this.placeOnGround(s.x, s.z);
    this.place();
    this.setStair(this.stairT);
    this.updateColliders();
  }

  /** Cockpitansicht an/aus: Innenraum sichtbar und hell, Scheiben durchsichtig. */
  setInside(on) {
    if (this.destroyed) return;
    const M = mats();
    this.body.material = on ? M.bodyIn : this.paint;
    this.glass.material = on ? M.glassIn : this.tint;
  }

  get V() {
    return this.vel.length();
  }

  get kmh() {
    return Math.round(this.vel.length() * 3.6 * SPEED_DISPLAY);
  }

  /** Steht still am Boden (nur dann darf man aussteigen). */
  get canExit() {
    return this.onGround && !this.destroyed && this.vel.length() < 0.5;
  }

  /** Abstand der Figur zur nächsten Tür (für den Einsteigen-Button). */
  distTo(pos) {
    if (this.destroyed || !this.onGround) return Infinity;
    if (Math.abs(pos.y - this.pos.y) > 2.5) return Infinity;
    const fx = Math.sin(this.gh);
    const fz = Math.cos(this.gh);
    const dx = pos.x - this.pos.x;
    const dz = pos.z - this.pos.z;
    const lz = dx * fx + dz * fz;
    const lx = dx * fz - dz * fx;
    let best = Infinity;
    for (const d of this.T.doors) best = Math.min(best, Math.hypot(lx - d.x, lz - d.z));
    return best;
  }

  /** Auftriebsbeiwert über dem Anstellwinkel (Flügel), mit Strömungsabriss. */
  cl(a) {
    const T = this.T;
    if (a <= T.alphaStall) return Math.max(T.cl0 + T.clA * a, -0.9);
    return Math.max(T.clMax * 0.55, T.clMax - (a - T.alphaStall) * 4);
  }

  thrust(V) {
    const T = this.T;
    return T.thrust * T.power * this.rpm * Math.max(0.2, 1 - (T.fade * V) / T.vref);
  }

  // ------------------------------------------------------------ Bodenlage

  /** Lage am Boden aus Hauptfahrwerk-Mitte (x, z), Kurs gh und Nickwinkel gp. */
  placeOnGround(cx, cz) {
    const T = this.T;
    const W = this.world;
    const fx = Math.sin(this.gh);
    const fz = Math.cos(this.gh);
    const ref = (this.pos.y || AIRFIELD.y) + 2;
    const hM = W.groundHeightAt(cx, cz, ref);
    const hN = W.groundHeightAt(cx + fx * T.wheelBase, cz + fz * T.wheelBase, ref);
    const hl = W.groundHeightAt(cx + fz * T.track * 0.5, cz - fx * T.track * 0.5, ref);
    const hr = W.groundHeightAt(cx - fz * T.track * 0.5, cz + fx * T.track * 0.5, ref);
    this.slope = Math.atan2(hN - hM, T.wheelBase);
    this.gr = Math.atan2(hr - hl, T.track) * 0.9; // rechts tiefer = nach rechts geneigt
    const pitch = this.slope + this.gp;
    this.quat.setFromEuler(_e.set(-pitch, this.gh, this.gr, 'YXZ'));
    _F.set(0, 0, 1).applyQuaternion(this.quat);
    this.pos.set(cx, hM, cz).addScaledVector(_F, -T.mainZ);
    this.contactY = hM;
  }

  /** Mitte des Hauptfahrwerks am Boden. */
  mainPoint(out) {
    _F.set(0, 0, 1).applyQuaternion(this.quat);
    return out.copy(this.pos).addScaledVector(_F, this.T.mainZ);
  }

  // ------------------------------------------------------------ Fliegen

  /**
   * Ein Bild. ctl: { pitch −1..1 (+ = ziehen), roll −1..1 (+ = rechts), throttle 0..1, brake }.
   * @returns Ereignis oder null: { type: 'land', sink } | { type: 'crash', reason, detail, speed }
   */
  fly(dt, ctl) {
    if (this.destroyed) return null;
    const T = this.T;
    this.thr = THREE.MathUtils.clamp(ctl.throttle ?? 0, 0, 1);
    this.brake = !!ctl.brake;
    this.rpm += (this.thr - this.rpm) * (1 - Math.exp(-dt * T.spool));
    // Fahrwerk fährt aus bzw. ein (am Boden bleibt es unten)
    if (this.onGround) this.gearDown = true;
    const gt = this.gearDown ? 1 : 0;
    if (this.gearT !== gt) this.gearT = gt > this.gearT ? Math.min(1, this.gearT + dt / T.gearTime) : Math.max(0, this.gearT - dt / T.gearTime);
    let ev = null;
    if (this.onGround) {
      ev = this.stepGround(dt, ctl);
      this.probeOk = false;
      this.outT = 0;
      this.warnText = '';
    } else {
      const n = Math.max(1, Math.ceil(dt * 90));
      const h = dt / n;
      ctl = this.edgeAssist(ctl);
      for (let i = 0; i < n && !ev; i++) ev = this.stepAir(h, ctl);
      if (!ev && !this.onGround) ev = this.airHit() || this.limits(dt);
    }
    if (this.destroyed) return ev;
    this.propAng += this.rpm * dt * 60;
    this.place();
    this.updateColliders();
    return ev;
  }

  /** Rollen am Boden (ein Schritt pro Bild). */
  stepGround(h, ctl) {
    const T = this.T;
    let fx = Math.sin(this.gh);
    let fz = Math.cos(this.gh);
    let u = this.vel.x * fx + this.vel.z * fz;
    const V = Math.abs(u);
    // Auftrieb: Anstellwinkel = Nicklage gegenüber der (waagerechten) Bahn
    const alpha = this.gp + T.incidence;
    const cl = this.cl(alpha);
    const lift = T.kL * cl * V * V;
    const drag = (T.cd0 + T.cdi * cl * cl + T.gearDrag) * V * V;
    const load = Math.max(0, G * Math.cos(this.slope) - lift);
    const acc = this.thrust(V) - drag * Math.sign(u) - G * Math.sin(this.slope);
    // außerhalb des Flugplatzes (Wiese, Acker) rollt es deutlich schwerer
    const A = AIRFIELD;
    this.surface = this.pos.x > A.x0 && this.pos.x < A.x1 && this.pos.z > A.z0 && this.pos.z < A.z1 ? 1 : 3;
    const fric = T.roll * this.surface * (load / G) + (this.brake ? (T.brakeAcc * load) / G : 0);
    // Haftreibung: steht es, bleibt es stehen, bis der Schub die Rollreibung überwindet; mit
    // getretener Bremse hält es auch bei Vollgas (Triebwerke vor dem Start hochfahren)
    if (Math.abs(u) < 0.05 && (this.brake || Math.abs(acc) <= fric)) u = 0;
    else {
      const s = Math.sign(u) || Math.sign(acc);
      const nu = u + (acc - s * fric) * h;
      u = Math.sign(nu) !== s && Math.abs(u) < 1 ? 0 : nu;
    }
    u = Math.max(-1.5, u);
    // Bugradlenkung (bei Tempo feiner) – Kurve wie ein Auto mit dem Radstand
    const steerMax = 0.55 / (1 + (V / 9) ** 2) + 0.035;
    this.gh -= ((u * Math.tan((ctl.roll || 0) * steerMax)) / T.wheelBase) * h;
    // Nase heben ab Rotationsgeschwindigkeit
    const auth = THREE.MathUtils.clamp((V - T.rotate * 0.7) / (T.rotate * 0.3), 0, 1);
    const want = Math.max(0, ctl.pitch || 0) * T.pitchMaxGround * auth;
    this.gp += (want - this.gp) * (1 - Math.exp(-h * (want > this.gp ? 2.2 : 1.6)));
    fx = Math.sin(this.gh);
    fz = Math.cos(this.gh);
    // weiterrollen (Hauptfahrwerk-Mitte), dann Lage aus dem Gelände
    const m = this.mainPoint(_p);
    const prevY = this.contactY;
    m.x += fx * u * h;
    m.z += fz * u * h;
    this.vel.set(fx * u, 0, fz * u);
    this.placeOnGround(m.x, m.z);
    const ev = this.collide(h);
    if (ev) return ev;
    // Abheben: Auftrieb trägt das Gewicht
    if (lift > G * Math.cos(this.slope) && this.gp > 0.01) {
      this.takeOff(0.6);
      return null;
    }
    // über eine Kante gerollt (Gelände fällt weg)
    if (this.contactY < prevY - 0.6 && V > 5) this.takeOff(0);
    return null;
  }

  takeOff(vy) {
    this.onGround = false;
    this.gHold = null;
    this.airT = 0;
    this.vel.y = vy;
    this.wobble = 0;
  }

  /** Ein Teilschritt in der Luft. */
  stepAir(h, ctl) {
    const T = this.T;
    this.airT += h;
    const q = this.quat;
    _F.set(0, 0, 1).applyQuaternion(q);
    _U.set(0, 1, 0).applyQuaternion(q);
    _L.set(1, 0, 0).applyQuaternion(q);
    const v = this.vel;
    const V = v.length();
    const vf = v.dot(_F);
    const vu = v.dot(_U);
    const vl = v.dot(_L);
    const alpha = THREE.MathUtils.clamp(Math.atan2(-vu, Math.max(0.5, vf)), -1, 1.2) + T.incidence;
    const beta = Math.atan2(vl, Math.max(0.5, Math.abs(vf)));
    if (alpha > T.alphaStall) this.stalled = true;
    else if (alpha < T.alphaStall - 0.02) this.stalled = false;
    const cl = this.cl(alpha);
    this.alpha = alpha;
    _a.set(0, -G, 0);
    let liftAcc = 0;
    let qPath = 0;
    if (V > 0.5) {
      // Auftrieb senkrecht zur Anströmung, in der Ebene aus Hochachse und Bahn
      _t.copy(_U).addScaledVector(v, -_U.dot(v) / (V * V));
      const tl = _t.length();
      liftAcc = T.kL * cl * V * V;
      if (tl > 1e-4) {
        _a.addScaledVector(_t, liftAcc / tl);
        // so schnell dreht sich die Bahn in der Nickebene (Auftrieb gegen Schwerkraft) – die Nase
        // dreht mit, damit der Anstellwinkel und damit die Last in Kurven gehalten werden
        if (V > 5) qPath = THREE.MathUtils.clamp((liftAcc - (G * _t.y) / tl) / V, -1, 1);
      }
      // Autopilot am Kartenrand: Luftbremsen aus, damit der Wendekreis kleiner wird
      const cd = T.cd0 + T.cdi * cl * cl + T.gearDrag * this.gearT + (this.stalled ? T.cd0 * 3 : 0) + (this.autoTurn ? T.cd0 * 1.5 : 0);
      _a.addScaledVector(v, -cd * V);
      _a.addScaledVector(_L, -T.kY * beta * V * V);
    }
    _a.addScaledVector(_F, this.thrust(V));
    v.addScaledVector(_a, h);
    this.pos.addScaledVector(v, h);
    this.load = liftAcc / G;

    // --- Steuerung
    const auth = THREE.MathUtils.clamp(V / T.vs, 0.25, 1.4);
    _e.setFromQuaternion(q, 'YXZ');
    const bank = _e.z;
    const gamma = V > 1 ? Math.asin(THREE.MathUtils.clamp(v.y / V, -1, 1)) : 0;
    const sp = THREE.MathUtils.clamp(ctl.pitch || 0, -1, 1);
    // Lastvielfaches: losgelassen Bahn halten (in Kurven etwas mehr), gezogen bis nMax, gedrückt bis −1 g
    let nNeutral = Math.cos(gamma) / Math.max(0.6, Math.cos(bank));
    // losgelassen: Bahnwinkel vom Loslassen halten; steile Sturz- und Steigflüge flachen langsam ab
    if (Math.abs(sp) < 0.04 && !this.stalled) {
      if (this.gHold == null) this.gHold = gamma;
      const lim = 0.2;
      if (Math.abs(this.gHold) > lim) this.gHold -= Math.sign(this.gHold) * Math.min(Math.abs(this.gHold) - lim, h * 0.12);
      // Tempo-Schutz: wird es im Steigflug zu langsam, senkt sich die Nase von selbst (bis knapp
      // unter den Horizont), statt bis zum Strömungsabriss weiter zu steigen
      const slow = THREE.MathUtils.clamp((1.4 - V / T.vs) / 0.35, 0, 1);
      if (slow > 0 && this.gHold > -0.04) this.gHold = Math.max(-0.04, this.gHold - h * 0.3 * slow);
      // über der Höhengrenze: losgelassen sinkt es langsam wieder
      if (this.pos.y > FLIGHT_LIMITS.warnAlt && this.gHold > -0.1) this.gHold = Math.max(-0.1, this.gHold - h * 0.3);
      nNeutral += THREE.MathUtils.clamp(((this.gHold - gamma) * V) / (G * 1.5), -0.35, 0.35) * Math.max(0.3, Math.cos(bank));
    } else this.gHold = null;
    const nCmd = sp >= 0 ? nNeutral + sp * (T.nMax - nNeutral) : nNeutral + sp * (nNeutral + 1);
    let aCmd = V > 2 ? ((nCmd * G) / (T.kL * V * V) - T.cl0) / T.clA : T.alphaStall;
    // Abrissschutz: leichtes Ziehen bleibt knapp unter dem Abriss; erst kräftiges Ziehen oder
    // viel zu wenig Tempo bringt die Strömung zum Abreißen
    const cap = T.alphaStall - 0.035 + (sp > 0.6 ? (0.15 * (sp - 0.6)) / 0.4 : 0) + Math.max(0, 0.9 - V / T.vs) * 0.6;
    aCmd = THREE.MathUtils.clamp(aCmd, -0.28, cap);
    let pitchUp = THREE.MathUtils.clamp(qPath + T.kAlpha * (aCmd - alpha), -T.pitchRate * auth, T.pitchRate * auth);
    if (this.stalled) pitchUp -= T.stallDrop * Math.min(1, (alpha - T.alphaStall) / 0.06 + 0.3);
    const sr = THREE.MathUtils.clamp(ctl.roll || 0, -1, 1);
    let rollRight = sr * T.rollRate * Math.min(1, auth);
    // Schräglage: bis ~70° frei, darüber nur mit vollem Ausschlag (Rolle); losgelassen richten sich
    // die Flügel aus jeder Lage wieder gerade
    const BANK_MAX = 1.22;
    if (Math.abs(sr) < 0.9 && bank * sr > 0 && Math.abs(bank) > BANK_MAX - 0.25) {
      rollRight *= THREE.MathUtils.clamp((BANK_MAX - Math.abs(bank)) / 0.25, -1, 1);
    }
    if (Math.abs(sr) < 0.12) rollRight -= THREE.MathUtils.clamp(bank * 1.1, -1.3, 1.3);
    if (this.stalled) {
      this.wobble += (rnd() - 0.5) * h * 14;
      this.wobble *= 1 - h * 1.5;
      rollRight += this.wobble * 1.4;
    }
    const yawRight = -T.kBeta * beta * auth; // automatisches Seitenruder
    _w.set(-pitchUp, -yawRight, rollRight);
    const ang = _w.length() * h;
    if (ang > 1e-7) {
      _q.setFromAxisAngle(_w.normalize(), ang);
      q.multiply(_q).normalize();
    }
    return this.contact();
  }

  /**
   * In der Luft gegen Hindernisse: Jeder Prüfpunkt fährt die Strecke seit dem letzten Bild ab
   * (Gebäude, Bäume, Masten, Liftstützen, andere Flugzeuge). Dazu die Liftseile gegen die vom
   * Flügel und vom Rumpf überstrichenen Flächen.
   */
  airHit() {
    const T = this.T;
    const W = this.world;
    _m.makeRotationFromQuaternion(this.quat);
    const n = T.probes.length;
    if (!this.probePrev) this.probePrev = T.probes.map(() => new THREE.Vector3());
    const prev = this.probePrev;
    const fresh = !this.probeOk;
    const cur = (this.probeCur ||= T.probes.map(() => new THREE.Vector3()));
    for (let i = 0; i < n; i++) cur[i].set(T.probes[i][0], T.probes[i][1], T.probes[i][2]).applyMatrix4(_m).add(this.pos);
    let res = null;
    if (!fresh && W.segmentHit) {
      const skip = (c) => c.plane === this;
      let best = 1;
      let hitC = null;
      for (let i = 0; i < n; i++) {
        const a = prev[i];
        const b = cur[i];
        const c = W.segmentHit(a.x, a.y, a.z, b.x, b.y, b.z, skip);
        if (c && W.segHit.t < best) {
          best = W.segHit.t;
          hitC = c;
        }
      }
      if (hitC) {
        const kmhV = Math.round(this.vel.length() * 3.6 * SPEED_DISPLAY);
        const tall = hitC.maxY - hitC.minY;
        const wide = hitC.obb ? 2 * Math.max(hitC.hl, hitC.hw) : Math.max(hitC.maxX - hitC.minX, hitC.maxZ - hitC.minZ);
        const tree = !hitC.cam && hitC.camPush && (hitC.solid === false || wide < 2);
        const what = hitC.plane ? 'in ein anderes Flugzeug' : tree ? 'in einen Baum'
          : wide < 2.5 && tall > 6 ? 'gegen einen Mast' : tall > 3 ? 'in ein Gebäude' : 'gegen ein Hindernis';
        res = this.crash('obstacle', `${what[0].toUpperCase()}${what.slice(1)} geflogen (${kmhV} km/h)`);
      } else if (this.cableHit(prev, cur)) {
        const kmhV = Math.round(this.vel.length() * 3.6 * SPEED_DISPLAY);
        res = this.crash('cable', `In ein Liftseil geflogen (${kmhV} km/h)`);
      }
    }
    if (!res) {
      for (let i = 0; i < n; i++) prev[i].copy(cur[i]);
      this.probeOk = true;
    }
    return res;
  }

  /** Liftseile: von Flügel (Spitze–Spitze) und Rumpf (Nase–Leitwerk) überstrichene Flächen. */
  cableHit(prev, cur) {
    const segs = this.world.ski?.liftSys?.cables;
    if (!segs) return false;
    const x = this.pos.x;
    const z = this.pos.z;
    const y = this.pos.y;
    // Paare: Flügelspitzen, Bauch–Seitenleitwerk, Nase–Bauch, Höhenleitwerk
    const pairs = [[1, 2], [8, 5], [0, 8], [6, 7]];
    for (let k = 0; k < segs.length; k += 6) {
      const x1 = segs[k];
      const y1 = segs[k + 1];
      const z1 = segs[k + 2];
      const x2 = segs[k + 3];
      const y2 = segs[k + 4];
      const z2 = segs[k + 5];
      if (Math.min(x1, x2) > x + 14 || Math.max(x1, x2) < x - 14 || Math.min(z1, z2) > z + 14 || Math.max(z1, z2) < z - 14) continue;
      if (Math.min(y1, y2) > y + 14 || Math.max(y1, y2) < y - 14) continue;
      _t.set(x1, y1, z1);
      _w.set(x2, y2, z2);
      for (const [a, b] of pairs) {
        if (segTri(_t, _w, prev[a], prev[b], cur[b]) || segTri(_t, _w, prev[a], cur[b], cur[a])) return true;
      }
    }
    return false;
  }

  /** Kartenrand und Höhengrenze: warnen, dann bricht das Flugzeug auseinander. */
  /**
   * Kartenrand: Fliegt das Flugzeug darauf zu, kommt erst „KEHRE UM!“, dann übernimmt der
   * Autopilot und fliegt eine Kurve zur Kartenmitte; danach steuert man wieder selbst. Der Bereich
   * wächst mit dem Tempo (Wendekreis), damit es auch mit Höchsttempo noch reicht.
   */
  edgeAssist(ctl) {
    const p = this.pos;
    const v = this.vel;
    const vh = Math.hypot(v.x, v.z);
    const dx0 = p.x - PLAY.x0;
    const dx1 = PLAY.x1 - p.x;
    const dz0 = p.z - PLAY.z0;
    const dz1 = PLAY.z1 - p.z;
    const edge = Math.min(dx0, dx1, dz0, dz1);
    // Richtung zum nächsten Rand und wie schnell es darauf zufliegt
    const ex = edge === dx0 ? -1 : edge === dx1 ? 1 : 0;
    const ez = ex ? 0 : edge === dz0 ? -1 : 1;
    const closing = v.x * ex + v.z * ez;
    const zone = Math.max(FLIGHT_LIMITS.edgeWarn * 0.6, vh * 2 + (vh * vh) / (G * 2.8));
    const want = Math.atan2((PLAY.x0 + PLAY.x1) / 2 - p.x, (PLAY.z0 + PLAY.z1) / 2 - p.z);
    let d = want - Math.atan2(v.x, v.z);
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (this.autoTurn && (Math.abs(d) < 0.5 || edge > zone + 200 || vh < 1)) {
      // Übergabe: Gas wie vorher, losgelassen fliegt es danach geradeaus weiter
      this.autoTurn = false;
      this.gHold = 0;
    }
    else if (!this.autoTurn && edge < zone && closing > vh * 0.1) this.autoTurn = true;
    this.edgeNear = !this.autoTurn && edge < zone + vh * 2.5 && closing > vh * 0.1;
    if (!this.autoTurn) return ctl;
    // Kurve zur Mitte: rechts herum, wenn der Kurs dafür kleiner werden muss
    _e.setFromQuaternion(this.quat, 'YXZ');
    const bank = _e.z;
    const tb = d < 0 ? 1.2 : -1.2;
    const roll = THREE.MathUtils.clamp((tb - bank) * 1.8, -0.85, 0.85);
    // kräftig ziehen (bei wenig Tempo nur so weit, dass der Abrissschutz greift); nahe der
    // Höhengrenze nicht weiter steigen
    const vyMax = p.y > FLIGHT_LIMITS.warnAlt - 250 ? -3 : 15;
    const base = vh > this.T.vs * 1.7 ? 0.9 : 0.6;
    const pull = THREE.MathUtils.clamp(base - Math.max(0, v.y - vyMax) * 0.06, -0.2, base);
    const pitch = Math.abs(bank) > 0.5 ? pull : THREE.MathUtils.clamp(-v.y * 0.03, -0.3, 0.3);
    // Gas weg (dazu die Luftbremsen in stepAir): langsamer wird der Wendekreis kleiner
    return { ...ctl, roll, pitch, throttle: Math.min(ctl.throttle ?? 0, 0.15) };
  }

  limits(dt) {
    const L = FLIGHT_LIMITS;
    const p = this.pos;
    const edge = Math.min(p.x - PLAY.x0, PLAY.x1 - p.x, p.z - PLAY.z0, PLAY.z1 - p.z);
    if (edge < 25) {
      this.warnText = '';
      return this.crash('breakup', 'Am Kartenrand auseinandergebrochen', true);
    }
    if (p.y <= L.warnAlt) {
      this.outT = Math.max(0, this.outT - dt * 2);
      this.warnText = this.autoTurn ? 'KARTENRAND – Autopilot kehrt um' : this.edgeNear ? 'KEHRE UM! Kartenrand' : '';
      return null;
    }
    this.outT += dt;
    const left = Math.max(0, Math.ceil(L.breakT - this.outT));
    this.warnText = `KEHRE UM! Zu hoch – ${left} s`;
    if (this.outT >= L.breakT || p.y > L.maxAlt) {
      this.warnText = '';
      return this.crash('breakup', 'In zu großer Höhe auseinandergebrochen', true);
    }
    return null;
  }

  /** Bodenberührung in der Luft: Landung oder Absturz. */
  contact() {
    if (this.airT < 0.3 && this.vel.y > -0.5) return null;
    const T = this.T;
    const W = this.world;
    // nur nahe am Boden genau prüfen
    const g0 = W.groundHeightAt(this.pos.x, this.pos.z, this.pos.y + 2);
    if (this.pos.y - g0 > 14) return null;
    _m.makeRotationFromQuaternion(this.quat);
    const below = (lp) => {
      _p.set(lp[0], lp[1], lp[2]).applyMatrix4(_m).add(this.pos);
      return _p.y < W.groundHeightAt(_p.x, _p.z, _p.y + 3) - 0.02;
    };
    const wheels = [[0, 0, T.noseZ], [T.track / 2, 0, T.mainZ], [-T.track / 2, 0, T.mainZ]];
    const gearOut = this.gearT > 0.98;
    const wheelHit = gearOut && wheels.some(below);
    const bellyHit = T.belly.some(below);
    const strike = T.strikes.some(below);
    if (!wheelHit && !bellyHit && !strike) return null;
    const sink = -this.vel.y;
    const kmhV = Math.round(this.vel.length() * 3.6 * SPEED_DISPLAY);
    // Gelände unter dem Flugzeug zu steil (Hang, Berg) oder viel zu schnell hinein: Absturz
    _e.setFromQuaternion(this.quat, 'YXZ');
    const heading = _e.y;
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const hA = W.groundHeightAt(this.pos.x + fx * 4, this.pos.z + fz * 4, this.pos.y + 3);
    const hB = W.groundHeightAt(this.pos.x - fx * 4, this.pos.z - fz * 4, this.pos.y + 3);
    const hC = W.groundHeightAt(this.pos.x + fz * 3, this.pos.z - fx * 3, this.pos.y + 3);
    const hD = W.groundHeightAt(this.pos.x - fz * 3, this.pos.z + fx * 3, this.pos.y + 3);
    if (Math.abs(hA - hB) / 8 > 0.2 || Math.abs(hC - hD) / 6 > 0.25) return this.crash('terrain', `Ins Gelände geflogen (${kmhV} km/h)`);
    if (sink > T.sinkMax * 2.2) return this.crash('terrain', `Am Boden zerschellt (${kmhV} km/h)`);
    if (!gearOut || (!wheelHit && bellyHit)) {
      return this.crash('belly', this.gearT < 0.02 ? 'Bauchlandung – Fahrwerk war eingefahren' : 'Aufgesetzt, bevor das Fahrwerk ganz ausgefahren war');
    }
    const pitch = -_e.x;
    const bank = _e.z;
    const hv = Math.hypot(this.vel.x, this.vel.z);
    let drift = Math.atan2(this.vel.x, this.vel.z) - heading;
    drift = Math.atan2(Math.sin(drift), Math.cos(drift));
    if (strike && Math.abs(bank) > 0.15) return this.crash('wing', `Mit der Tragfläche aufgesetzt (${kmhV} km/h)`);
    if (strike) return this.crash('tail', `Mit dem Heck aufgeschlagen (${kmhV} km/h)`);
    if (sink > T.sinkMax) return this.crash('hard', `Zu harte Landung: ${sink.toFixed(1)} m/s Sinkrate`);
    if (this.vel.length() > T.vs * 1.9) return this.crash('fast', `Viel zu schnell aufgesetzt (${kmhV} km/h)`);
    if (Math.abs(bank) > 0.22) return this.crash('wing', `Mit der Tragfläche aufgesetzt (${kmhV} km/h)`);
    if (pitch < -0.1) return this.crash('nose', `Mit der Nase zuerst aufgeschlagen (${kmhV} km/h)`);
    if (hv > 3 && Math.abs(drift) > 0.4) return this.crash('drift', `Quer aufgesetzt (${kmhV} km/h)`);
    if (W.waterDepthAt && W.waterDepthAt(this.pos.x, this.pos.z, this.pos.y) > 0.4) return this.crash('water', 'Im Wasser notgelandet');
    // aufgesetzt
    this.onGround = true;
    this.gh = heading;
    this.gp = THREE.MathUtils.clamp(pitch, 0, T.pitchMaxGround);
    const u = hv * Math.cos(drift);
    this.vel.set(fx * u, 0, fz * u);
    this.stalled = false;
    const m = this.mainPoint(_p);
    this.placeOnGround(m.x, m.z);
    return { type: 'land', sink };
  }

  /** Am Boden an Hindernisse stoßen (Hangars, Gebäude, andere Flugzeuge, Autos). */
  collide() {
    const W = this.world;
    const T = this.T;
    for (const c of this.cols) c.solid = false;
    _m.makeRotationFromQuaternion(this.quat);
    let worst = 0;
    let push = null;
    // Rumpf (vorne, Mitte, hinten) und Flügelspitzen
    const probes = [[0, 1.0, T.noseZ + 0.4, 0.9, 1.6], [0, 1.0, T.mainZ, 1.0, 1.6], [0, 1.4, -T.hl * 0.75, 0.6, 1.4], [T.hw - 0.4, T.strikes[0][1] - 0.4, T.strikes[0][2], 0.35, 0.8], [-(T.hw - 0.4), T.strikes[1][1] - 0.4, T.strikes[1][2], 0.35, 0.8]];
    for (const [lx, ly, lz, r, hgt] of probes) {
      _p.set(lx, ly, lz).applyMatrix4(_m).add(this.pos);
      const ox = _p.x;
      const oz = _p.z;
      W.resolveCollisions(_p, r, hgt, 0.3);
      const dx = _p.x - ox;
      const dz = _p.z - oz;
      const d = Math.hypot(dx, dz);
      if (d < 1e-4) continue;
      const nx = dx / d;
      const nz = dz / d;
      const vn = -(this.vel.x * nx + this.vel.z * nz);
      if (vn > worst) worst = vn;
      if (!push || d > push.d) push = { dx, dz, d, nx, nz };
    }
    for (const c of this.cols) c.solid = true;
    if (!push) return null;
    if (worst > 9) return this.crash('obstacle', `Am Boden gegen ein Hindernis gerollt (${Math.round(worst * 3.6 * SPEED_DISPLAY)} km/h)`);
    // herausschieben und anhalten
    const m = this.mainPoint(_p);
    this.placeOnGround(m.x + push.dx, m.z + push.dz);
    const fx = Math.sin(this.gh);
    const fz = Math.cos(this.gh);
    let u = this.vel.x * fx + this.vel.z * fz;
    if ((fx * push.nx + fz * push.nz) * u < 0) u *= -0.15;
    this.vel.set(fx * u, 0, fz * u);
    return null;
  }

  // ------------------------------------------------------------ Absturz

  /** inAir: bricht in der Luft auseinander (Explosion dort, Trümmer fallen, kein Wrack am Boden). */
  crash(reason, detail, inAir = false) {
    const speed = this.vel.length();
    this.destroyed = true;
    this.wreckT = 0;
    this.respawnT = 0;
    this.rpm = 0;
    this.thr = 0;
    this.warnText = '';
    this.probeOk = false;
    // Trümmerhaufen liegt am Boden
    const W = this.world;
    const gy = W.groundHeightAt(this.pos.x, this.pos.z, this.pos.y + 2);
    const y = inAir ? this.pos.y : Math.max(gy, Math.min(this.pos.y, gy + 1));
    const fx = this.fx;
    if (fx) {
      const cols = [new THREE.Color(this.livery.main).getHex(), 0xeeeeea, 0x2b2d30, 0x8a8f94];
      const s = this.T.boom;
      fx.explosion(this.pos.x, y, this.pos.z, s, cols);
      fx.debris(this.pos.x, y + 1, this.pos.z, 26, { color: cols, size: 0.45, flat: 0.12, long: 2.2, speed: 6 + speed * 0.25, up: 7, life: 25, spread: 3, vx: this.vel.x * 0.35, vz: this.vel.z * 0.35 });
      fx.debris(this.pos.x, y + 1, this.pos.z, 14, { color: cols, size: 0.9, flat: 0.1, long: 2.5, speed: 3 + speed * 0.15, up: 4, life: 40, spread: 2, vx: this.vel.x * 0.25, vz: this.vel.z * 0.25 });
    }
    // Wrack: verkohlte Hülle, schief am Boden
    const M = mats();
    this.body.material = M.wreck;
    this.body.geometry = this.geoFly;
    this.parked = false;
    if (this.stairObj) this.stairObj.visible = false;
    this.glass.visible = false;
    if (this.cabin) this.cabin.visible = false;
    for (const g of this.gearParts) g.pivot.visible = false;
    if (this.prop) {
      this.prop.visible = false;
      this.disc.visible = false;
    }
    _e.setFromQuaternion(this.quat, 'YXZ');
    this.quat.setFromEuler(_e.set(0.05 * (rnd() - 0.5), _e.y, (rnd() - 0.5) * 0.3, 'YXZ'));
    this.wreckY = y;
    this.inAirBreak = inAir;
    if (inAir) {
      // zerbrochen: nichts bleibt am Boden liegen
      this.root.visible = false;
      this.wreckT = 40;
    } else this.pos.y = y - 0.6;
    this.vel.set(0, 0, 0);
    this.place();
    this.updateColliders();
    return { type: 'crash', reason, detail, speed };
  }

  /** Brennendes Wrack, später wieder ein neues Flugzeug auf dem Abstellplatz. */
  updateWreck(dt) {
    if (this.inAirBreak) {
      this.wreckT += dt;
      return;
    }
    this.wreckT += dt;
    const fx = this.fx;
    if (fx && this.root.visible) {
      const k = Math.max(0, 1 - this.wreckT / 40);
      if (k > 0) {
        this.fireAcc = (this.fireAcc || 0) + dt * 14 * k;
        while (this.fireAcc > 1) {
          this.fireAcc--;
          fx.fire(this.pos.x + (rnd() - 0.5) * 4, this.wreckY + 0.2, this.pos.z + (rnd() - 0.5) * 4, { size: 1 + k });
        }
        if (rnd() < dt * 7) fx.smoke(this.pos.x, this.wreckY + 2, this.pos.z, { dark: 1.8, s0: 1.4, s1: 7, life: 6, a: 0.6, vy: 3 });
        fx.fireGlow(this.pos.x, this.wreckY + 1.5, this.pos.z, 0.6 + k * 0.6);
      } else if (rnd() < dt * 1.2 && this.wreckT < 90) fx.smoke(this.pos.x, this.wreckY + 1, this.pos.z, { dark: 1.2, s0: 1, s1: 5, life: 6, a: 0.35, vy: 1.5 });
    }
  }

  // ------------------------------------------------------------ Darstellung

  place() {
    this.root.position.copy(this.pos);
    this.root.quaternion.copy(this.quat);
    // Jets: hängt nur an der Tür (kein Propeller) – offen, solange die Treppe nicht ganz oben ist
    const parked = !!this.geoPark && !this.driven && !this.destroyed && this.gearT >= 1 && (this.stairs ? this.stairT > 0 : this.rpm < 0.02);
    if (parked !== this.parked) {
      this.parked = parked;
      this.body.geometry = parked ? this.geoPark : this.geoFly;
      for (const g of this.gearParts) g.pivot.visible = !parked;
      if (this.prop) {
        this.prop.visible = !parked;
        this.disc.visible = false;
      }
      if (parked) this.propAng = 0;
    }
    if (parked) return;
    // Fahrwerk (0 = eingefahren, 1 = ausgefahren)
    const r = 1 - this.gearT;
    for (const g of this.gearParts) {
      g.pivot.rotation[g.axis] = g.angle * r;
      if (!this.destroyed) g.pivot.visible = !(g.hide && r > 0.97);
    }
    if (this.prop && !this.destroyed) {
      this.prop.rotation.z = this.propAng;
      const fast = this.rpm > 0.35;
      this.disc.visible = fast;
      this.prop.visible = !fast || this.rpm < 0.5;
      mats().disc.opacity = 0.22;
    }
  }

  /** Treppe stellen: 1 = unten, 0 = oben (Tür zu). Erst schiebt sich der untere Teil zusammen, dann klappt sie hoch. */
  setStair(t) {
    const S = this.stairs;
    if (!S || this.destroyed) return;
    this.stairT = t;
    const moving = t > 0 && t < 1;
    if (moving && !this.stairObj) {
      const o = new THREE.Group();
      o.position.set(S.x, S.y, S.z);
      const up = new THREE.Mesh(S.upper, this.paint);
      const low = new THREE.Mesh(S.lower, this.paint);
      up.castShadow = true;
      low.castShadow = true;
      o.add(up, low);
      this.root.add(o);
      this.stairObj = o;
    }
    if (this.stairObj) {
      this.stairObj.visible = moving;
      if (moving) {
        const ease = (v) => v * v * (3 - 2 * v);
        const slide = ease(THREE.MathUtils.clamp((1 - t) / 0.32, 0, 1));
        const fold = ease(THREE.MathUtils.clamp((0.72 - t) / 0.72, 0, 1));
        this.stairObj.children[1].position.x = -S.slide * slide;
        this.stairObj.rotation.z = S.open + (S.closed - S.open) * fold;
      }
    }
    const n = this.geoPark.attributes.position.count;
    this.geoPark.setDrawRange(0, moving ? n - this.stairVerts : n);
    this.place();
  }

  /** Punkt in Flugzeug-Koordinaten → Welt (Flugzeug steht am Boden). */
  toWorld(x, y, z, out = new THREE.Vector3()) {
    return out.set(x, y, z).applyQuaternion(this.quat).add(this.pos);
  }

  /** Kollisionskästen mitführen (nur am Boden fest – in der Luft hindern sie nichts). */
  updateColliders() {
    const solid = this.onGround || this.destroyed;
    _e.setFromQuaternion(this.quat, 'YXZ');
    const h = _e.y;
    const cs = Math.cos(h);
    const sn = Math.sin(h);
    const y = this.destroyed ? this.wreckY - 0.6 : this.pos.y;
    for (const c of this.cols) {
      c.solid = solid;
      if (!solid) continue;
      const [lx, lz, hx, hz, minY, maxY] = c.box;
      c.cx = this.pos.x + lx * cs + lz * sn;
      c.cz = this.pos.z - lx * sn + lz * cs;
      if (hz >= hx) {
        c.ux = sn; c.uz = cs; c.hl = hz; c.hw = hx;
      } else {
        c.ux = cs; c.uz = -sn; c.hl = hx; c.hw = hz;
      }
      const ex = Math.abs(c.ux) * c.hl + Math.abs(c.uz) * c.hw;
      const ez = Math.abs(c.uz) * c.hl + Math.abs(c.ux) * c.hw;
      c.minX = c.cx - ex;
      c.maxX = c.cx + ex;
      c.minZ = c.cz - ez;
      c.maxZ = c.cz + ez;
      c.minY = y + Math.max(minY, this.destroyed ? -1 : minY);
      c.maxY = y + (this.destroyed ? Math.min(maxY, 1.6) : maxY);
    }
  }

  /** Figur auf den Pilotensitz (Hände am Steuer). */
  seatPlayer(player, ctl, dt) {
    const s = this.T.seat;
    _p.set(s[0], s[1] - 0.93, s[2]).applyQuaternion(this.quat).add(this.pos);
    player.position.copy(_p);
    const o = player.object;
    o.quaternion.copy(this.quat);
    _e.setFromQuaternion(this.quat, 'YXZ');
    player.heading = _e.y;
    const rig = player.rig;
    const k = Math.min(1, dt * 10);
    const lerp = (obj, key, v) => { obj[key] += (v - obj[key]) * k; };
    lerp(rig.upper.rotation, 'x', 0.05);
    lerp(rig.upper.rotation, 'z', 0);
    lerp(rig.upper.rotation, 'y', 0);
    lerp(rig.head.rotation, 'y', 0);
    lerp(rig.hips.position, 'y', 0.95);
    for (const leg of [rig.legL, rig.legR]) {
      lerp(leg.thigh.rotation, 'x', -1.45);
      lerp(leg.knee.rotation, 'x', 1.25);
    }
    const pull = (ctl.pitch || 0) * 0.12;
    const turn = (ctl.roll || 0) * 0.1;
    lerp(rig.armL.shoulder.rotation, 'x', -0.85 + pull - turn);
    lerp(rig.armR.shoulder.rotation, 'x', -0.85 + pull + turn);
    lerp(rig.armL.shoulder.rotation, 'z', 0.12);
    lerp(rig.armR.shoulder.rotation, 'z', -0.12);
    lerp(rig.armL.elbow.rotation, 'x', -0.9);
    lerp(rig.armR.elbow.rotation, 'x', -0.9);
  }

  /** Ausstiegspunkt neben der Tür. */
  exitPoint() {
    const W = this.world;
    const fx = Math.sin(this.gh);
    const fz = Math.cos(this.gh);
    for (const d of this.T.doors) {
      for (const out of [0.9, 1.6, 2.4]) {
        const lx = d.x + Math.sign(d.x) * out;
        const x = this.pos.x + fz * lx + fx * d.z;
        const z = this.pos.z - fx * lx + fz * d.z;
        const y = W.groundHeightAt(x, z, this.pos.y + 1.5);
        _p.set(x, y, z);
        for (const c of this.cols) c.solid = false;
        const hit = W.resolveCollisions(_p, 0.35, 1.9, 0.3);
        for (const c of this.cols) c.solid = true;
        if (!hit) return { x, y, z, heading: Math.atan2(Math.sign(d.x) * fz, -Math.sign(d.x) * fx) };
      }
    }
    const d = this.T.doors[0];
    const x = this.pos.x + fz * (d.x + 1) + fx * d.z;
    const z = this.pos.z - fx * (d.x + 1) + fz * d.z;
    return { x, y: W.groundHeightAt(x, z, this.pos.y + 1.5), z, heading: this.gh + Math.PI / 2 };
  }

  /** Lage: Kurs (Weltwinkel wie heading), Nickwinkel (+ = Nase hoch), Querneigung (+ = rechts). */
  attitude() {
    _e.setFromQuaternion(this.quat, 'YXZ');
    return { heading: _e.y, pitch: -_e.x, bank: _e.z };
  }

  /** Höhe über Grund (m). */
  agl() {
    return this.pos.y - this.world.groundHeightAt(this.pos.x, this.pos.z, this.pos.y + 1);
  }
}

// ---------------------------------------------------------------- Verwaltung

export class Planes {
  constructor({ scene, world, fx }) {
    this.world = world;
    this.list = [];
    this.active = null;
    let kp = 0;
    for (const st of AIRFIELD.stands || []) {
      // Nase nach Westen zum Rollweg
      const stand = { x: st.x, z: st.z, heading: -Math.PI / 2 };
      const livery = PLANE_TYPES[st.type].lux ? JET_LIVERY[st.type] : PLANE_LIVERIES[kp++ % PLANE_LIVERIES.length];
      // Abstellplatz = Ursprung des Modells; gespeichert wird die Mitte des Hauptfahrwerks davor
      const T = PLANE_TYPES[st.type];
      stand.stairDown = st.type !== 'jetS';
      stand.x = st.x + Math.sin(stand.heading) * T.mainZ;
      stand.z = st.z + Math.cos(stand.heading) * T.mainZ;
      this.list.push(new Plane(st.type, stand, livery, { scene, world, fx }));
    }
  }

  /** Nächstes Flugzeug mit Tür in Reichweite. */
  near(pos) {
    let best = null;
    let bd = Infinity;
    for (const p of this.list) {
      if (Math.abs(p.pos.x - pos.x) > 14 || Math.abs(p.pos.z - pos.z) > 14) continue;
      const d = p.distTo(pos);
      if (d < 1.9 && d < bd) {
        bd = d;
        best = p;
      }
    }
    return best ? { plane: best, d: bd } : null;
  }

  /** Jedes Bild: Wracks brennen, herrenlose Flugzeuge fliegen weiter, Neue auf leeren Plätzen. */
  update(dt, camPos) {
    for (const p of this.list) {
      if (p.destroyed) {
        p.updateWreck(dt);
        // nach einer Weile: Wrack weg, neues Flugzeug auf dem Platz (wenn niemand hinschaut bzw. es frei ist)
        if (p.wreckT > 75) {
          const s = p.stand;
          const seen = Math.hypot(camPos.x - s.x, camPos.z - s.z) < 60;
          if (p.root.visible && Math.hypot(camPos.x - p.pos.x, camPos.z - p.pos.z) > 150) p.root.visible = false;
          if (!seen && !this.occupied(s, p)) {
            p.reset();
          }
        }
      } else if (p !== this.active && !p.boarding && (!p.onGround || p.vel.lengthSq() > 0.01)) {
        // ohne Pilot: Gas weg, Ruder los – rollt aus bzw. gleitet zu Boden
        p.fly(dt, { pitch: 0, roll: 0, throttle: 0, brake: true });
      } else if (p !== this.active) {
        // Motor läuft nach dem Aussteigen aus (danach: Tür auf, Treppe draußen)
        if (p.rpm > 0 || (!p.parked && !p.stairs)) {
          p.thr = 0;
          p.rpm = p.rpm < 0.015 ? 0 : p.rpm * Math.exp(-dt * p.T.spool);
          p.propAng += p.rpm * dt * 60;
          p.place();
        }
        // irgendwo abgestellt: nach 2 Minuten zurück auf den Platz (wenn niemand hinschaut)
        const s = p.stand;
        const away = Math.hypot(p.pos.x - s.x, p.pos.z - s.z) > 15;
        p.idleT = away && !p.boarding ? p.idleT + dt : 0;
        if (p.idleT > 120) {
          const seen = (x, z) => Math.hypot(camPos.x - x, camPos.z - z) < 180;
          if (!seen(p.pos.x, p.pos.z) && !seen(s.x, s.z) && !this.occupied(s, p)) p.reset();
        }
      }
      const d = Math.hypot(p.pos.x - camPos.x, p.pos.z - camPos.z);
      if (!p.destroyed || (p.wreckT <= 75 && !p.inAirBreak)) p.root.visible = d < 1600;
      // Kabine nur aus der Nähe (durch die Fenster bzw. im Cockpit)
      if (p.cabin && !p.destroyed) p.cabin.visible = d < 170;
    }
  }

  /** Steht auf dem Platz schon ein anderes Flugzeug? */
  occupied(s, self) {
    return this.list.some((o) => o !== self && !o.destroyed && Math.hypot(o.pos.x - s.x, o.pos.z - s.z) < 12);
  }
}

/** Schneidet die Strecke p→q das Dreieck (a, b, c)? (Möller–Trumbore) */
const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _h = new THREE.Vector3();
const _s = new THREE.Vector3();
const _qq = new THREE.Vector3();
const _d = new THREE.Vector3();
function segTri(p, q, a, b, c) {
  _d.subVectors(q, p);
  _e1.subVectors(b, a);
  _e2.subVectors(c, a);
  _h.crossVectors(_d, _e2);
  const det = _e1.dot(_h);
  if (Math.abs(det) < 1e-9) return false;
  const inv = 1 / det;
  _s.subVectors(p, a);
  const u = inv * _s.dot(_h);
  if (u < 0 || u > 1) return false;
  _qq.crossVectors(_s, _e1);
  const v = inv * _d.dot(_qq);
  if (v < 0 || u + v > 1) return false;
  const t = inv * _e2.dot(_qq);
  return t >= 0 && t <= 1;
}

// ---------------------------------------------------------------- Kamera

/**
 * Verfolger- und Cockpitkamera. Verfolger: hinter und über dem Flugzeug, folgt der Flugrichtung
 * (der Horizont bleibt gerade). Wischen schaut sich um und schwenkt nach kurzer Zeit zurück.
 * Cockpit: am Kopf des Piloten, rollt und nickt mit dem Flugzeug.
 */
export class PlaneCam {
  constructor(camera, world) {
    this.camera = camera;
    this.world = world;
    this.mode = 'chase';
    this.yawOff = 0;
    this.pitchOff = 0;
    this.idle = 0;
    this.dir = new THREE.Vector3(0, 0, 1);
    this.pos = new THREE.Vector3();
    this.init = false;
  }

  reset() {
    this.init = false;
    this.yawOff = 0;
    this.pitchOff = 0;
  }

  toggle() {
    this.mode = this.mode === 'chase' ? 'cockpit' : 'chase';
    this.yawOff = 0;
    this.pitchOff = 0;
    this.init = false;
  }

  update(dt, plane, lookX, lookY) {
    const cam = this.camera;
    if (lookX || lookY) {
      this.idle = 0;
      this.yawOff -= lookX;
      this.pitchOff = THREE.MathUtils.clamp(this.pitchOff + lookY, -0.9, 1.2);
    } else this.idle += dt;
    if (this.idle > 1.4) {
      const k = 1 - Math.exp(-dt * 2.2);
      this.yawOff = Math.atan2(Math.sin(this.yawOff), Math.cos(this.yawOff)) * (1 - k);
      this.pitchOff *= 1 - k;
    }
    if (this.mode === 'cockpit') {
      const e = plane.T.eye;
      _p.set(e[0], e[1], e[2]).applyQuaternion(plane.quat).add(plane.pos);
      cam.position.copy(_p);
      // Kamera schaut entlang −z: um 180° drehen, dann Blick nach links/rechts/oben/unten
      const yaw = THREE.MathUtils.clamp(this.yawOff, -2.4, 2.4);
      _q.setFromEuler(_e.set(-this.pitchOff * 0.8 - (plane.T.camTilt ?? 0.06), Math.PI + yaw, 0, 'YXZ'));
      cam.quaternion.copy(plane.quat).multiply(_q);
      this.setNear(0.08);
      return;
    }
    const T = plane.T;
    // Flugrichtung: Nase, bei Tempo etwas zur Bahn hin
    _F.set(0, 0, 1).applyQuaternion(plane.quat);
    const V = plane.vel.length();
    if (V > 3) _F.lerp(_t.copy(plane.vel).divideScalar(V), 0.5).normalize();
    // Neigung der Kamera nur halb mitnehmen
    _F.y *= 0.55;
    _F.normalize();
    if (!this.init) this.dir.copy(_F);
    else this.dir.lerp(_F, 1 - Math.exp(-dt * 3.2)).normalize();
    // Wischen: um die Hochachse drehen, Blick heben/senken
    const yaw = Math.atan2(this.dir.x, this.dir.z) + this.yawOff;
    const pit = Math.asin(THREE.MathUtils.clamp(this.dir.y, -1, 1)) - this.pitchOff * 0.6;
    const cp = Math.cos(pit);
    _w.set(Math.sin(yaw) * cp, Math.sin(pit), Math.cos(yaw) * cp);
    const dist = T.cam.dist + Math.min(6, V * 0.06);
    const want = _a.copy(plane.pos).addScaledVector(_w, -dist);
    want.y += T.cam.height + this.pitchOff * 3;
    if (!this.init) {
      this.pos.copy(want);
      this.init = true;
    } else this.pos.lerp(want, 1 - Math.exp(-dt * 7));
    // nicht unter den Boden
    const gy = this.world.groundHeightAt(this.pos.x, this.pos.z, this.pos.y + 1) + 1.2;
    if (this.pos.y < gy) this.pos.y = gy;
    cam.position.copy(this.pos);
    _t.copy(plane.pos).addScaledVector(_w, 6);
    _t.y += T.cam.height * 0.45;
    cam.up.set(0, 1, 0);
    cam.lookAt(_t);
    this.setNear(0.5);
  }

  setNear(n) {
    if (Math.abs(this.camera.near - n) > 0.005) {
      this.camera.near = n;
      this.camera.updateProjectionMatrix();
    }
  }
}
