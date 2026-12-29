import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, box, cyl } from './geom.js';
import { ALPS } from './layout.js';
import { WIND } from './nature.js';
import { LICHT } from './nachtlicht.js';
import { sesselStation, gondelStation, scheibeGeo, glasMat, stationMats, setStationNacht } from './liftstation.js';

// Lifte im Skigebiet: Gondelbahn und Sesselbahn sind kuppelbar wie echte Anlagen – in beiden
// Stationen lösen sich die Klemmen vom Seil, die Kabinen/Sessel laufen über eine Reihe sichtbar
// drehender Reifen, werden stufenlos langsamer (Gondel ~0,3 m/s, Sessel ~1 m/s), fahren um das
// Umlenkrad, beschleunigen wieder und kuppeln bei ~5 m/s sanft ans Seil an. Gondeltüren öffnen in
// der Station und schließen vor dem Beschleunigen, die Sessel-Bügel öffnen vor der Station und
// schließen danach. Der Schlepplift hat feste Klemmen; seine Bügel hängen an Seilrollen, werden
// beim Einsteigen ausgezogen und schnellen oben nach dem Loslassen zurück.
//
// Bewegung: jede Kabine folgt demselben Geschwindigkeitsprofil v(Weg). Statt zu integrieren wird
// aus dem Profil eine Zeittabelle gebaut (Weg ↔ Fahrzeit); Kabine i steht zur Zeit t dort, wo die
// Fahrzeit (t + i·Δt) erreicht ist. So bleiben die Abstände überall exakt (in der Station dicht,
// auf der Strecke weit), ohne Drift und unabhängig von der Bildrate.

const FURN = { cam: false };

/** Lift-Arten. Längen in m, Geschwindigkeiten in m/s (bei Grundtempo 1, tatsächlich × LIFT_RATE). Stationsangaben in Stations-Koordinaten (z ab Umlenkrad). */
/**
 * Grundtempo aller Lifte: Uhr der Liftlinien läuft so viel schneller als die Spielzeit (Strecke,
 * Stationen, Türen und Bügel gleichermaßen; die Abstände der Kabinen in Metern bleiben). Die
 * Tempo-Stufen beim Mitfahren (liftride.js, L.mul) kommen noch obendrauf.
 */
export const LIFT_RATE = 2;

export const LIFT_TYPES = {
  gondola: {
    key: 'gondola', label: 0, gauge: 6.4, cableH: 5.4, clear: 13, span: 190, minSpan: 40, towerMin: 10, towerMax: 34,
    length: 2.0, reach: 5.2, over: 1.3, front: 8, swing: 0.2, period: 4.2,
    speed: 5, spacing: 42, station: 22, width: 15.4, roof: 8.6, sag: 0.012,
    detach: true, slow: 0.3, turn: 1.2, house: 3.5, entry: [5.6, 8.4], exit: [6, 10], board: [9, 12.3], unload: [8.5, 11.7],
  },
  chair: {
    key: 'chair', label: 1, gauge: 4.6, cableH: 3.2, clear: 8.5, span: 105, minSpan: 26, towerMin: 7.5, towerMax: 20,
    length: 1.4, reach: 3.3, over: 0.7, front: 14, swing: 0.17, period: 3.4,
    speed: 5, spacing: 24, station: 14, width: 11.4, roof: 5.6, sag: 0.01,
    detach: true, slow: 1.0, turn: 1.0, house: 1.5, entry: [3.2, 6], exit: [2.5, 6.5], board: [2, 6], unload: [3, 6.5],
  },
  tbar: {
    key: 'tbar', label: 2, gauge: 3.0, cableH: 6.2, clear: 5.8, span: 48, minSpan: 16, towerMin: 6.2, towerMax: 9,
    speed: 2.8, spacing: 12, station: 4, width: 6, roof: 0, sag: 0.006,
    board: 3.5, release: 8,
  },
};

/** Neue Stationen (liftstation.js) – bis zur Freigabe nur mit ?lift=neu in der Adresse. */
export const NEU = /[?&]lift=neu/.test(globalThis.location?.search || '');
if (NEU) {
  // Gondel: Bahnsteig im Tal im Obergeschoss. Sessel: man steht im Schnee, Haube und Klemmen höher, Gehänge länger
  Object.assign(LIFT_TYPES.gondola, { deck: 4.25 });
  Object.assign(LIFT_TYPES.chair, { cableH: 3.93, hang: 0.8, reach: 4.1, clear: 9.3, floor: 0 });
}

const ARC = 28; // Stützpunkte des Halbkreises um ein Umlenkrad
const DROP = 0.7; // so weit taucht das Seil in der Station unter die abgekuppelten Klemmen

const sstep = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerpAngle = (a, b, t) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};
const hash = (a, b) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ---------------------------------------------------------------- Fahrprofil der Station

/**
 * Geschwindigkeit entlang des Stationswegs sd (Ankunft an der Einfahrt = 0, Halbkreis ab L,
 * Abfahrtsseite ab L + U, Ausfahrt bei 2L + U). Stützstellen [sd, v], dazwischen weich (smoothstep).
 */
function stationKnots(T, L, U) {
  const V = T.speed;
  const S = T.slow;
  const D = L + U;
  if (T.key === 'gondola') {
    // abkuppeln bei 1,5 m, bis 10 m auf 0,3 m/s (Ausstieg), Umlauf mit 1,2 m/s, Einstieg mit 0,3 m/s,
    // Türen zu, ab D+13,5 beschleunigen, bei D+20,5 mit 5 m/s ankuppeln
    return [[0, V], [1, V], [10.3, S], [13.5, S], [16, T.turn], [D + 6, T.turn], [D + 9, S], [D + 13.5, S], [D + 21, V], [2 * L + U, V]];
  }
  return [[0, V], [0.5, V], [7.5, S], [D + 6, S], [D + 13, V], [2 * L + U, V]];
}

class Profile {
  constructor(knots, h = 0.05) {
    this.k = knots;
    this.len = knots[knots.length - 1][0];
    const N = Math.ceil(this.len / h);
    this.h = this.len / N;
    this.tau = new Float64Array(N + 1);
    for (let i = 1; i <= N; i++) this.tau[i] = this.tau[i - 1] + this.h / this.v((i - 0.5) * this.h);
    this.T = this.tau[N];
  }

  v(s) {
    const k = this.k;
    let j = 0;
    while (j < k.length - 2 && s > k[j + 1][0]) j++;
    const [s0, v0] = k[j];
    const [s1, v1] = k[j + 1];
    // v² weich überblenden: annähernd gleichmäßige Verzögerung, ohne Sprung in der Beschleunigung
    return Math.sqrt(v0 * v0 + (v1 * v1 - v0 * v0) * sstep(s0, s1, s));
  }

  /** Weg zur Fahrzeit t (0 … T). */
  at(t) {
    const tau = this.tau;
    let hi = tau.length - 1;
    if (t <= 0) return 0;
    if (t >= tau[hi]) return this.len;
    let lo = 0;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (tau[m] <= t) lo = m;
      else hi = m;
    }
    return (lo + (t - tau[lo]) / (tau[hi] - tau[lo])) * this.h;
  }
}

// ---------------------------------------------------------------- Geometrien

function rod(ax, ay, az, bx, by, bz, w, h, hex) {
  const d = new THREE.Vector3(bx - ax, by - ay, bz - az);
  const L = d.length();
  const g = new THREE.BoxGeometry(w, h, L);
  const up = Math.abs(d.y) > 0.95 * L ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const m = new THREE.Matrix4().lookAt(d, new THREE.Vector3(), up);
  g.applyMatrix4(m);
  g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return paint(g, hex);
}

/** Gondelkabine (8er) ohne Türblätter, Ursprung an der Klemme, Tür auf der rechten Seite (lokal −x). */
function gondolaBodyGeo(glassOut = null) {
  const RED = '#c51f2a';
  const GLASS = '#22303b';
  const WHITE = '#e9ecee';
  const yb = -5.1; // Unterkante Boden
  const W = 1.9;
  const D = 2.0;
  const p = [
    // Gehänge: vom Gelenk der Klemme (gripGeo) nach außen gekröpft (läuft an Rollen und Querträger vorbei), dann zur Dachmitte
    rod(-0.28, -0.14, 0, -0.55, -0.6, 0, 0.12, 0.12, '#8d939a'),
    rod(-0.55, -0.58, 0, -0.55, -2.3, 0, 0.12, 0.12, '#8d939a'),
    rod(-0.55, -2.3, 0, 0, -2.95, 0, 0.12, 0.12, '#8d939a'),
    box(1.3, 0.1, 0.14, '#8d939a').translate(0, -3.0, 0),
    box(W, 0.12, D, '#3a3d42').translate(0, yb, 0), // Boden
    box(W - 0.1, 0.06, D - 0.1, '#5a5f66').translate(0, yb + 0.12, 0),
    box(W + 0.04, 0.26, D + 0.04, WHITE).translate(0, -3.32, 0), // Dach
    box(W - 0.3, 0.12, D - 0.3, '#f4f6f7').translate(0, -3.06, 0),
  ];
  const wall = (x, z, w, d) => {
    p.push(box(w, 0.95, d, RED).translate(x, yb + 0.12, z));
    (glassOut || p).push(box(w, 0.85, d, GLASS).translate(x, yb + 1.07, z));
  };
  wall(0, D / 2 - 0.03, W, 0.06);
  wall(0, -D / 2 + 0.03, W, 0.06);
  wall(W / 2 - 0.03, 0, 0.06, D);
  // Türseite: zwei Wandstücke links und rechts der Öffnung (1,04 m)
  wall(-W / 2 + 0.03, 0.76, 0.06, 0.48);
  wall(-W / 2 + 0.03, -0.76, 0.06, 0.48);
  p.push(box(0.08, 0.2, 1.1, RED).translate(-W / 2 + 0.03, -3.52, 0)); // Türsturz
  // Eckpfosten
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(box(0.08, 1.85, 0.08, RED).translate(sx * (W / 2 - 0.02), yb + 0.12, sz * (D / 2 - 0.02)));
  // Sitzbänke innen an Front und Rückwand
  for (const sz of [-1, 1]) {
    p.push(box(W - 0.2, 0.08, 0.42, '#8b5a33').translate(0, yb + 0.5, sz * (D / 2 - 0.27)));
    p.push(box(W - 0.2, 0.42, 0.06, '#8b5a33').translate(0, yb + 0.58, sz * (D / 2 - 0.07)));
  }
  return mergeGeometries(p);
}

/** Ein Türblatt (Schiebetür), Mittelpunkt im Ursprung, Fläche in der y-z-Ebene. */
function gondolaDoorGeo(glassOut = null) {
  const p = [
    box(0.05, 0.9, 0.52, '#c51f2a').translate(0, -0.86, 0),
    box(0.06, 0.06, 0.52, '#c51f2a').translate(0, 0.84, 0),
    box(0.07, 0.04, 0.3, '#c9ccd0').translate(-0.02, -0.1, 0),
  ];
  (glassOut || p).push(box(0.05, 0.8, 0.52, '#2a3a46').translate(0, 0.04, 0));
  return mergeGeometries(p);
}

/**
 * Seilklemme (Gondel, Sessel): sitzt über dem Seil und greift außen herum, läuft also an den Rollen
 * der Stützen vorbei. Eigenes Teil, weil sie der Seilneigung folgt, während die Kabine lotrecht hängt.
 */
function gripGeo(k) {
  const D = '#3a3f45';
  return mergeGeometries([
    box(0.46, 0.08, 0.34 * k, D).translate(-0.05, -0.005, 0), // Backe über dem Seil
    box(0.2, 0.2, 0.66 * k, D).translate(-0.28, -0.24, 0), // Federkasten außen
    box(0.08, 0.24, 0.14, D).translate(0.18, -0.22, 0), // Bügel innen
    box(0.06, 0.12, 0.86 * k, '#c9ccd0').translate(0.2, -0.3, 0), // Reibbelag
    paint(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 10).rotateZ(Math.PI / 2).translate(-0.3, -0.14, 0), '#c9a227'), // Gelenk
  ]);
}

/** Vierersessel (ohne Bügel), Ursprung an der Klemme, Blick in Fahrtrichtung (+z). */
function chairBodyGeo(h = 0) {
  const SEAT = '#1f3c6e';
  const FR = '#8d939a';
  const p = [
    rod(-0.26, -0.13, 0, -0.45, -0.55, -0.05, 0.1, 0.1, FR),
    rod(-0.45, -0.53, -0.05, -0.45, -1.55 - h, -0.42, 0.1, 0.1, FR),
    rod(-0.45, -1.55 - h, -0.42, 0, -1.98 - h, -0.42, 0.1, 0.1, FR),
  ];
  const q = [
    box(2.4, 0.09, 0.09, FR).translate(0, -2.03, -0.42),
    box(2.3, 0.14, 0.58, SEAT).translate(0, -2.72, 0.04), // Sitzfläche (Oberkante −2,58)
    box(2.3, 0.62, 0.09, SEAT).rotateX(-0.18).translate(0, -2.6, -0.34), // Lehne
  ];
  for (const sx of [-1.16, 1.16]) {
    q.push(rod(sx, -2.0, -0.42, sx, -2.7, -0.3, 0.07, 0.07, FR));
    q.push(box(0.06, 0.06, 0.66, FR).translate(sx, -2.62, 0.02));
    q.push(box(0.06, 0.24, 0.06, FR).translate(sx, -2.62, 0.3));
  }
  // Sitzteiler
  for (const sx of [-0.56, 0, 0.56]) q.push(box(0.03, 0.03, 0.5, '#16233a').translate(sx, -2.58, 0.06));
  return mergeGeometries([...p, ...q.map((g) => g.translate(0, -h, 0))]);
}

/** Sicherheitsbügel mit Fußraste; Ursprung im Drehpunkt (oben an der Lehne), geschlossen. */
function chairBarGeo() {
  const FR = '#b8bdc3';
  const p = [];
  for (const sx of [-1.12, 1.12]) p.push(rod(sx, 0, 0, sx, -0.24, 0.82, 0.06, 0.06, FR));
  p.push(box(2.3, 0.06, 0.06, FR).translate(0, -0.27, 0.82));
  for (const sx of [-0.62, 0.62]) p.push(rod(sx, -0.24, 0.82, sx, -1.12, 0.86, 0.05, 0.05, FR));
  p.push(box(1.6, 0.05, 0.22, '#2d3136').translate(0, -1.16, 0.9));
  return mergeGeometries(p);
}

/** Schlepplift: Klemme mit Seilrolle (Federkasten), Ursprung am Seil. */
function tbarReelGeo() {
  return mergeGeometries([
    box(0.3, 0.07, 0.24, '#3a3f45').translate(-0.08, -0.01, 0),
    box(0.14, 0.24, 0.34, '#3a3f45').translate(-0.22, -0.24, 0),
    rod(-0.22, -0.2, 0, -0.32, -0.45, 0, 0.08, 0.08, '#3a3f45'),
    box(0.3, 0.5, 0.38, '#e0a020').translate(-0.32, -0.95, 0),
    paint(new THREE.CylinderGeometry(0.16, 0.16, 0.32, 12).rotateZ(Math.PI / 2).translate(-0.32, -0.72, 0), '#c98a12'),
  ]);
}
/** Seil von 0 bis −1 (wird in der Länge skaliert). */
function tbarRopeGeo() {
  return paint(new THREE.BoxGeometry(0.03, 1, 0.03).translate(0, -0.5, 0), '#2b2e33');
}
/** T-Bügel, Ursprung oben am Stiel. */
function tbarBarGeo() {
  return mergeGeometries([
    box(0.06, 0.5, 0.06, '#5f656c').translate(0, -0.5, 0),
    box(1.1, 0.07, 0.08, '#e0a020').translate(0, -0.56, 0),
    box(0.3, 0.09, 0.1, '#2d3136').translate(-0.38, -0.57, 0),
    box(0.3, 0.09, 0.1, '#2d3136').translate(0.38, -0.57, 0),
  ]);
}

/** Sitzende Skifahrer-Puppe; Ursprung auf der Sitzfläche, Blick +z. Jacke und Helm weiß (wird pro Instanz eingefärbt). */
function seatedSkierGeo() {
  const PANTS = '#30333a';
  const p = [
    box(0.36, 0.52, 0.26, '#ffffff').rotateX(-0.08).translate(0, 0.02, -0.1),
    box(0.25, 0.25, 0.27, '#f2f2f2').translate(0, 0.56, -0.08),
    box(0.2, 0.07, 0.05, '#15171a').translate(0, 0.68, 0.06),
  ];
  for (const sx of [-0.1, 0.1]) {
    p.push(box(0.14, 0.14, 0.46, PANTS).translate(sx, 0.0, 0.16));
    p.push(box(0.13, 0.46, 0.13, PANTS).translate(sx, -0.44, 0.38));
    p.push(box(0.15, 0.13, 0.3, '#1f2125').translate(sx, -0.54, 0.43));
    p.push(box(0.09, 0.03, 1.65, '#3c4048').translate(sx, -0.58, 0.55));
    p.push(box(0.1, 0.36, 0.1, '#ffffff').translate(0, -0.36, 0).rotateX(-0.9).translate(sx * 2.2, 0.42, -0.08));
  }
  return mergeGeometries(p);
}

/** Stehende Skifahrer-Puppe am Schleppbügel; Ursprung auf dem Boden zwischen den Skiern, Blick +z. */
function standingSkierGeo() {
  const PANTS = '#30333a';
  const p = [
    box(0.38, 0.56, 0.26, '#ffffff').rotateX(0.12).translate(0, 0.98, -0.12),
    box(0.25, 0.25, 0.27, '#f2f2f2').translate(0, 1.58, -0.06),
    box(0.2, 0.07, 0.05, '#15171a').translate(0, 1.7, 0.08),
  ];
  for (const sx of [-0.12, 0.12]) {
    p.push(box(0.09, 0.03, 1.65, '#3c4048').translate(sx, 0, 0.1));
    p.push(box(0.15, 0.14, 0.3, '#1f2125').translate(sx, 0.03, 0.02));
    p.push(box(0.13, 0.5, 0.13, PANTS).rotateX(0.22).translate(sx, 0.16, 0.0));
    p.push(box(0.15, 0.46, 0.15, PANTS).rotateX(-0.28).translate(sx, 0.6, 0.1));
    p.push(box(0.1, 0.44, 0.1, '#ffffff').translate(0, -0.44, 0).rotateX(-0.6).translate(sx * 2, 1.44, -0.08));
  }
  return mergeGeometries(p);
}

/** Förderreifen (Achse lokal x) mit hellen Markierungen, damit man das Drehen sieht. */
function tireGeo() {
  // schlank: Reifen 12-eckig, eine durchgehende Nabe statt zwei Kappen
  const p = [
    paint(new THREE.CylinderGeometry(0.22, 0.22, 0.13, 12).rotateZ(Math.PI / 2), '#1b1c1e'),
    paint(new THREE.CylinderGeometry(0.1, 0.1, 0.15, 8).rotateZ(Math.PI / 2), '#9aa1a8'),
  ];
  for (const sx of [-1, 1]) p.push(box(0.02, 0.05, 0.16, '#f0c020').translate(sx * 0.075, -0.025, 0.09));
  return mergeGeometries(p);
}

/**
 * Stütze: verjüngter Rohrmast, Querträger, Rollenbatterien unter dem Seil, Wartungssteg.
 * wT, wB = Neigung des Seils (Bogenmaß, bergauf positiv) auf der Tal- und der Bergseite: Jede Hälfte
 * der Schwinge kippt um das Gelenk in der Mitte, alle Rollen liegen dadurch am Seil an.
 */
function towerGeo(key, T, H, wT = 0, wB = 0) {
  const g2 = T.gauge / 2;
  const big = key === 'gondola';
  const chair = key === 'chair';
  const r0 = big ? 0.75 : chair ? 0.45 : 0.28;
  const armH = big ? 0.55 : chair ? 0.42 : 0.32;
  const rs = big ? 0.2 : chair ? 0.16 : 0.12;
  const nS = big ? 8 : chair ? 6 : 4;
  const pitch = rs * 2 + 0.1;
  const trainL = nS * pitch;
  const sheaveY = H - rs - 0.03; // Seil liegt oben auf den Rollen
  const beamY = sheaveY - rs - 0.16;
  const armY = beamY - (big ? 0.9 : chair ? 0.7 : 0.5);
  const parts = [
    box(r0 * 3, 2, r0 * 3, '#a9a49b').translate(0, -1.8, 0),
    cyl(r0 * 0.6, r0, armY, 10, '#8d939a'),
    box(T.gauge - 0.2, armH, big ? 0.6 : 0.42, '#8d939a').translate(0, armY, 0),
  ];
  for (const sx of [-1, 1]) {
    const x = sx * g2;
    // Hänger vom Querträger (innen) zur Schwinge
    parts.push(box(0.16, beamY - armY - armH + 0.05, 0.16, '#5f656c').translate(x - sx * 0.14, armY + armH, 0));
    // Schwinge (je Hälfte zwei Seitenbleche) und Rollen, beides entlang des Seils
    for (const [sz, w] of [[-1, wT], [1, wB]]) {
      const cs = Math.cos(w);
      const sn = Math.sin(w);
      // u = Weg am Seil ab Stützenmitte, q = Abstand senkrecht unter dem Seil
      const at = (g, u, q) => g.rotateX(-w).translate(x, H + sz * u * sn - q * cs, sz * u * cs + q * sn);
      for (const o of [-0.1, 0.1]) parts.push(at(paint(new THREE.BoxGeometry(0.04, 0.22, trainL / 2 + 0.05).translate(o, 0, 0), '#2d3136'), trainL / 4 + 0.025, 2 * rs + 0.08));
      for (let k = 0; k < nS / 2; k++) {
        const u = pitch * (k + 0.5);
        parts.push(at(paint(new THREE.CylinderGeometry(rs, rs, 0.12, 10).rotateZ(Math.PI / 2), '#1e1f22'), u, rs + 0.03));
        parts.push(at(paint(new THREE.CylinderGeometry(rs * 0.45, rs * 0.45, 0.14, 8).rotateZ(Math.PI / 2), '#c9a227'), u, rs + 0.03));
      }
    }
    parts.push(paint(new THREE.CylinderGeometry(0.13, 0.13, 0.32, 10).rotateZ(Math.PI / 2).translate(x, beamY + 0.08, 0), '#c9a227')); // Gelenk
  }
  if (key !== 'tbar') {
    parts.push(box(T.gauge - 0.6, 0.08, 0.9, '#c9a227').translate(0, armY - 0.45, big ? 0.85 : 0.65));
    parts.push(box(T.gauge - 0.6, 0.5, 0.04, '#c9a227').translate(0, armY - 0.37, big ? 1.3 : 1.1));
    parts.push(box(0.4, armY - 1.5, 0.05, '#6c737a').translate(0, 0.8, r0 + 0.06));
  }
  return mergeGeometries(parts);
}

/** Umlenkrad (waagrecht), Radius R. */
function bullwheelGeo(R) {
  const parts = [
    paint(new THREE.TorusGeometry(R, 0.14, 6, 40).rotateX(Math.PI / 2), '#2b2e33'),
    paint(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 12).translate(0, 0.1, 0), '#5f656c'),
  ];
  for (let k = 0; k < 8; k++) {
    parts.push(paint(new THREE.BoxGeometry(R, 0.12, 0.16), k % 2 ? '#c9a227' : '#8d939a').translate(R / 2, 0, 0).rotateY((k * Math.PI) / 4));
  }
  return mergeGeometries(parts);
}

/** Dünnes Seil als vierkantiger Strang entlang einer Punktliste. */
function cableTube(pts, r, hex) {
  const pos = [];
  const v = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  for (let k = 0; k < pts.length - 1; k++) {
    const [x0, y0, z0] = pts[k];
    const [x1, y1, z1] = pts[k + 1];
    v.set(x1 - x0, y1 - y0, z1 - z0).normalize();
    side.set(-v.z, 0, v.x).normalize();
    up.crossVectors(side, v).normalize();
    const ring = (x, y, z) => [
      [x + side.x * r, y + side.y * r, z + side.z * r],
      [x + up.x * r, y + up.y * r, z + up.z * r],
      [x - side.x * r, y - side.y * r, z - side.z * r],
      [x - up.x * r, y - up.y * r, z - up.z * r],
    ];
    const a = ring(x0, y0, z0);
    const b = ring(x1, y1, z1);
    for (let q = 0; q < 4; q++) {
      const q1 = (q + 1) % 4;
      pos.push(...a[q], ...b[q], ...b[q1], ...a[q], ...b[q1], ...a[q1]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return paint(g, hex);
}

// ---------------------------------------------------------------- Laufzeit je Lift

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _q3 = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);
const _zero = new THREE.Vector3(0, 0, 0);
const _up = new THREE.Vector3(0, 1, 0);
const _ax = new THREE.Vector3(1, 0, 0);
const _eu = new THREE.Euler(0, 0, 0, 'YXZ');
const _o = { x: 0, y: 0, z: 0, h: 0, sl: 0, neig: 0, roll: 0 };
const _e = { e: 0, st: -1, sd: 0 };

export class LiftLine {
  constructor(lift, H) {
    this.lift = lift;
    const T = (this.T = lift.T);
    this.key = lift.key;
    this.H = H;
    const { ax, az, ux, uz, rx, rz, len } = lift;
    const g2 = T.gauge / 2;
    const s0 = T.station;
    this.g2 = g2;

    // ---------- Fahrweg (Schiene in den Stationen = Seil auf der Strecke), Seil zum Zeichnen ----------
    const prof = [];
    for (let s = 0; s < s0; s += 1) prof.push([s, lift.hA]);
    for (const [s, h] of lift.prof) if (s >= s0 && s <= len - s0) prof.push([s, h]);
    for (let s = Math.ceil(len - s0) + 1; s < len; s += 1) prof.push([s, lift.hB]);
    prof.push([len, lift.hB]);
    const nR = prof.length;
    const dropAt = (s) => (T.detach ? DROP * (1 - sstep(s0 - 4, s0 - 0.6, Math.min(s, len - s))) : 0);
    const loop = [];
    const cab = [];
    const add = (x, y, z, drop) => {
      loop.push([x, y, z]);
      cab.push([x, y - drop, z]);
    };
    for (const [s, h] of prof) add(ax + ux * s + rx * g2, h, az + uz * s + rz * g2, dropAt(s));
    const { bx, bz } = lift;
    for (let k = 1; k < ARC; k++) {
      const th = (k / ARC) * Math.PI;
      add(bx + (rx * Math.cos(th) + ux * Math.sin(th)) * g2, lift.hB, bz + (rz * Math.cos(th) + uz * Math.sin(th)) * g2, T.detach ? DROP : 0);
    }
    for (let k = nR - 1; k >= 0; k--) {
      const [s, h] = prof[k];
      add(ax + ux * s - rx * g2, h, az + uz * s - rz * g2, dropAt(s));
    }
    for (let k = 1; k < ARC; k++) {
      const th = (k / ARC) * Math.PI;
      add(ax + (-rx * Math.cos(th) - ux * Math.sin(th)) * g2, lift.hA, az + (-rz * Math.cos(th) - uz * Math.sin(th)) * g2, T.detach ? DROP : 0);
    }
    add(...loop[0], cab[0][1] === loop[0][1] ? 0 : DROP);
    this.loop = loop;
    this.cablePts = cab;
    const cum = new Float64Array(loop.length);
    const hd = new Float64Array(loop.length - 1);
    const sl = new Float64Array(loop.length - 1);
    for (let k = 1; k < loop.length; k++) {
      const [x0, y0, z0] = loop[k - 1];
      const [x1, y1, z1] = loop[k];
      cum[k] = cum[k - 1] + Math.hypot(x1 - x0, y1 - y0, z1 - z0);
      hd[k - 1] = Math.atan2(x1 - x0, z1 - z0);
      sl[k - 1] = Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0));
    }
    this.cum = cum;
    this.hd = hd;
    this.sl = sl;
    const total = (this.total = cum[cum.length - 1]);
    const iTopR = nR - 1;
    const iTopL = nR + ARC - 1;
    const iValL = iTopL + nR - 1;
    this.R = cum[iTopR];
    const dTopL = cum[iTopL];
    const Ub = dTopL - this.R;
    const Ua = total - cum[iValL];

    // ---------- Zeitplan ----------
    const V = T.speed;
    if (T.detach) {
      this.profA = new Profile(stationKnots(T, s0, Ua));
      this.profB = new Profile(stationKnots(T, s0, Ub));
      this.dA0 = total - Ua - s0; // Einfahrt Talstation (Ankunftsseite)
      this.SA = this.profA.len;
      this.SB = this.profB.len;
      const Lup = this.R - 2 * s0;
      const Ldown = this.dA0 - (dTopL + s0);
      this.eB = this.SA + Lup;
      this.eDown = this.eB + this.SB;
      this.tUp = this.profA.T;
      this.tB = this.tUp + Lup / V;
      this.tDown = this.tB + this.profB.T;
      this.Tcyc = this.tDown + Ldown / V;
    } else {
      this.dA0 = 0;
      this.Tcyc = total / V;
    }
    const n = (this.n = Math.max(2, Math.round(this.Tcyc / (T.spacing / V))));
    this.dt = this.Tcyc / n;
    this.buildSwing();
    this.clock = H.rand() * this.Tcyc;
    this.d = new Float64Array(n);
    this.e = new Float64Array(n);
    this.st = new Int8Array(n);
    this.sd = new Float32Array(n);
    this.seg = new Int32Array(n);
    this.open = new Float32Array(n);
    this.occ = new Uint8Array(n);
    this.ext = new Float32Array(n);
    this.extV = new Float32Array(n);
    this.lap = new Int32Array(n);
    this.player = null; // { i, seat } – Spieler fährt mit (A5)
    this.pending = 0;
    this.cx = (lift.ax + lift.bx) / 2;
    this.cz = (lift.az + lift.bz) / 2;
    this.rad = len / 2 + 60;
    this.sphere = new THREE.Sphere(new THREE.Vector3(this.cx, (lift.hA + lift.hB) / 2, this.cz), Math.hypot(len / 2, (lift.hB - lift.hA) / 2) + 40);
    this.wheels = [];
    this.tires = [];
    this.gates = [];
    this.frames = [this.frameOf(0), this.frameOf(1)];
  }

  /**
   * Pendeln in Fahrtrichtung: Alle Fahrzeuge folgen demselben Zeitplan, also hat auch jedes an
   * derselben Stelle denselben Ausschlag. Der wird einmal als Tabelle über die Fahrzeit gerechnet
   * (gedämpftes Pendel, angestoßen von Beschleunigung und Seilneigung); in den langsamen Zonen der
   * Stationen halten Führungsschienen die Fahrzeuge ruhig.
   */
  buildSwing() {
    const T = this.T;
    this.windT = 0;   // Uhr und Stärke des Windpendelns
    this.windA = 0;
    this.swayK = 1;   // schnelle Tempo-Stufen pendeln schwächer
    this.swing = null;
    if (!T.swing) return;
    const n = Math.round(this.Tcyc / 0.1);
    const h = this.Tcyc / n;
    const vx = new Float32Array(n);
    const free = new Float32Array(n);
    const o = {};
    for (let k = 0; k < n; k++) {
      const q = this.eOf(k * h, _e);
      const v = q.st < 0 ? T.speed : (q.st === 0 ? this.profA : this.profB).v(q.sd);
      this.sample((q.e + this.dA0) % this.total, null, 0, o);
      vx[k] = v * Math.cos(o.sl);
      free[k] = sstep(T.slow * 1.3, T.speed * 0.5, v);
    }
    const w = (2 * Math.PI) / (T.period * LIFT_RATE);
    const tab = new Float32Array(n + 1);
    let a = 0;
    let av = 0;
    let max = 1e-6;
    for (let lap = 0; lap < 2; lap++) {
      for (let k = 0; k < n; k++) {
        const acc = (vx[(k + 1) % n] - vx[k]) / h;
        av += (acc - w * w * a - 2 * (0.8 - 0.71 * free[k]) * w * av) * h;
        a += av * h;
        tab[k] = a;
        if (lap) max = Math.max(max, Math.abs(a));
      }
    }
    for (let k = 0; k < n; k++) tab[k] *= T.swing / max;
    // Beim Abbremsen dicht hinter der nächsten Kabine: nur so weit nach vorn, dass sie sich nicht berühren
    const H0 = 5;
    const lag = this.dt / h;
    const eK = (k) => this.eOf((k % n) * h, _e).e + (k >= n ? this.total : 0);
    const lim = tab.slice();
    for (let k = 0; k < n; k++) {
      const j = Math.round(k + lag);
      const need = T.length + 0.15 - (eK(j) - eK(k)) + H0 * lim[j % n];
      if (H0 * tab[k] < need) lim[k] = need / H0;
    }
    for (let k = 0; k < n; k++) {
      let m = 0;
      for (let q = -3; q <= 3; q++) m += lim[(k + q + n) % n];
      tab[k] = m / 7;
    }
    tab[n] = tab[0];
    this.swing = tab;
    this.swingH = h;
  }

  /**
   * Ausschlag eines Fahrzeugs: out.neig (Drehung um die Querachse, + = Kabine hängt nach hinten) und
   * out.roll (quer, nur im Schneesturm). q = { e, st } aus eOf, t = Uhr des Windes.
   */
  sway(i, tau, q, t, out) {
    out.neig = out.roll = 0;
    const S = this.swing;
    if (!S) return out;
    const f = tau / this.swingH;
    const k = Math.min(S.length - 2, Math.floor(f));
    out.neig = (S[k] + (S[k + 1] - S[k]) * (f - k)) * this.swayK;
    if (this.windA > 1e-4 && q.st < 0) {
      const e = q.e;
      const d = e < this.eB ? Math.min(e - this.SA, this.eB - e) : Math.min(e - this.eDown, this.total - e);
      const A = this.windA * sstep(0, 25, d);
      const w = (2 * Math.PI) / this.T.period;
      const p = hash(i, 3.7) * 6.283;
      out.roll = A * (0.7 * Math.sin(w * t + p) + 0.3 * Math.sin(w * 0.61 * t + p * 2.3));
      out.neig += A * 0.3 * Math.sin(w * 0.83 * t + p * 1.7);
    }
    return out;
  }

  /** Weg e (ab Einfahrt Talstation) zur Fahrzeit τ; setzt st/sd. */
  eAt(tau, i) {
    const o = this.eOf(tau, _e);
    this.st[i] = o.st;
    if (o.st >= 0) this.sd[i] = o.sd;
    return o.e;
  }

  /** wie eAt, aber ohne Fahrzeug-Felder zu ändern: { e, st, sd }. */
  eOf(tau, o) {
    const V = this.T.speed;
    o.st = -1;
    o.sd = 0;
    if (!this.T.detach) {
      o.e = tau * V;
      return o;
    }
    if (tau < this.tUp) {
      o.st = 0;
      o.e = o.sd = this.profA.at(tau);
    } else if (tau < this.tB) {
      o.e = this.SA + (tau - this.tUp) * V;
    } else if (tau < this.tDown) {
      o.st = 1;
      o.sd = this.profB.at(tau - this.tB);
      o.e = this.eB + o.sd;
    } else o.e = this.eDown + (tau - this.tDown) * V;
    return o;
  }

  /**
   * Lage eines Fahrzeugs `ahead` Sekunden nach dem aktuellen Stand (für Mitfahrende im selben Bild,
   * bevor die Lifte weiterrücken; dt = dieselbe Spanne in Spielzeit für den Wind). Ändert keine
   * Fahrzeug-Felder.
   */
  poseAhead(i, ahead, out, dt = 0) {
    const tau = (((this.clock + ahead + i * this.dt) % this.Tcyc) + this.Tcyc) % this.Tcyc;
    const q = this.eOf(tau, _e);
    out.e = q.e;
    out.st = q.st;
    out.sd = q.sd;
    out.v = q.st < 0 ? this.T.speed : (q.st === 0 ? this.profA : this.profB).v(q.sd);
    this.sway(i, tau, q, this.windT + dt, out);
    this.sample((q.e + this.dA0) % this.total, null, 0, out);
    return out;
  }

  /** Stationsrahmen (Ursprung im Umlenkrad, +z zur Strecke, −x Abfahrtsseite). */
  frameOf(end) {
    const lift = this.lift;
    const top = end === 1;
    const rot = Math.atan2(lift.ux, lift.uz) + (top ? Math.PI : 0);
    return { x: top ? lift.bx : lift.ax, z: top ? lift.bz : lift.az, y: top ? lift.yB : lift.yA, rot, c: Math.cos(rot), s: Math.sin(rot) };
  }

  /** Weltpunkt → Stationskoordinaten. */
  toLocal(end, x, z, out = {}) {
    const F = this.frames[end];
    const dx = x - F.x;
    const dz = z - F.z;
    out.x = dx * F.c - dz * F.s;
    out.z = dx * F.s + dz * F.c;
    return out;
  }

  /** Stationskoordinaten → Weltpunkt. */
  toWorld(end, lx, lz, out = {}) {
    const F = this.frames[end];
    out.x = F.x + lx * F.c + lz * F.s;
    out.z = F.z - lx * F.s + lz * F.c;
    return out;
  }

  /**
   * Lage eines Fahrzeugs in der Station: { side: 1 Ankunft (+x) / −1 Abfahrt (−x) / 0 Wende, z }.
   * Kuppelbahn: aus st/sd; Schlepplift: aus dem Weg e (nur Talseite bergauf und Bergseite).
   */
  stationSpot(st, sd, out) {
    const Ls = this.T.station;
    const U = Math.PI * this.g2;
    if (sd <= Ls) {
      out.side = 1;
      out.z = Ls - sd;
    } else if (sd >= Ls + U) {
      out.side = -1;
      out.z = sd - Ls - U;
    } else {
      out.side = 0;
      out.z = 0;
    }
    return out;
  }

  /** Geschwindigkeit eines Fahrzeugs (m/s). */
  speedOf(i) {
    const st = this.st[i];
    if (st < 0) return this.T.speed;
    return (st === 0 ? this.profA : this.profB).v(this.sd[i]);
  }

  /** Position, Fahrtrichtung (h) und Seilneigung (sl) zum Weg d (Segment-Cache je Fahrzeug). */
  sample(d, cache, ci, out) {
    const cum = this.cum;
    let k = cache ? cache[ci] : 0;
    if (!(cum[k] <= d && d < cum[k + 1])) {
      let lo = 0;
      let hi = cum.length - 1;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (cum[m] <= d) lo = m;
        else hi = m;
      }
      k = lo;
      if (cache) cache[ci] = k;
    }
    const a = this.loop[k];
    const b = this.loop[k + 1];
    const L = cum[k + 1] - cum[k] || 1;
    const t = (d - cum[k]) / L;
    out.x = a[0] + (b[0] - a[0]) * t;
    out.y = a[1] + (b[1] - a[1]) * t;
    out.z = a[2] + (b[2] - a[2]) * t;
    // Richtung an den Knicken weich überblenden
    const hd = this.hd;
    const ns = hd.length;
    const bl = Math.min(0.5, L * 0.5);
    const da = d - cum[k];
    const db = cum[k + 1] - d;
    const sl = this.sl;
    let h = hd[k];
    let w = sl[k];
    if (da < bl) {
      const j = (k - 1 + ns) % ns;
      const u = 0.5 + (0.5 * da) / bl;
      h = lerpAngle(hd[j], hd[k], u);
      w = sl[j] + (sl[k] - sl[j]) * u;
    } else if (db < bl) {
      const j = (k + 1) % ns;
      const u = 0.5 - (0.5 * db) / bl;
      h = lerpAngle(hd[k], hd[j], u);
      w = sl[k] + (sl[j] - sl[k]) * u;
    }
    out.h = h;
    out.sl = w;
    return out;
  }

  /** Stationsweg sd → Laufweg d (Station 0 = Tal, 1 = Berg). */
  dOfStation(st, sd) {
    const base = st === 0 ? this.dA0 : this.R - this.T.station;
    return (base + sd) % this.total;
  }

  /** Pose eines Fahrzeugs (Klemme) für Mitfahrende. */
  pose(i, out = {}) {
    this.sample(this.d[i], this.seg, i, out);
    out.st = this.st[i];
    out.sd = this.sd[i];
    out.e = this.e[i];
    out.v = this.speedOf(i);
    out.open = this.open[i];
    return out;
  }

  /** Mitfahrende (Puppen) für Fahrzeug i in dieser Runde. */
  riders(i) {
    if (this.empty) return 0; // nach Betriebsschluss (daily.js)
    const T = this.T;
    const e = this.e[i];
    if (T.key === 'tbar') {
      if (e < T.board || e > this.R - T.release) return 0;
      const v = hash(i, this.lap[i]);
      return v < 0.4 ? 0 : v < 0.85 ? 1 : 2;
    }
    if (T.key === 'chair') {
      const s0 = T.station;
      const e0 = this.SA - s0 + T.board[1];
      const e1 = this.eB + (s0 - (T.unload[0] + T.unload[1]) / 2);
      if (e < e0 || e > e1) return 0;
      const v = hash(i, this.lap[i]);
      return v < 0.3 ? 0 : v < 0.6 ? 1 : v < 0.85 ? 2 : 3;
    }
    return 0;
  }

  /** Bügel-/Türöffnung (0 zu … 1 offen) aus der Lage im Umlauf. */
  openOf(i, occupied) {
    const T = this.T;
    const st = this.st[i];
    if (T.key === 'gondola') {
      if (st < 0) return 0;
      const sd = this.sd[i];
      const Dloc = (st === 0 ? this.SA : this.SB) - T.station; // Beginn der Abfahrtsseite
      return sstep(9.4, 10.6, sd) * (1 - sstep(Dloc + 12.4, Dloc + 13.4, sd));
    }
    if (T.key === 'chair') {
      if (!occupied) return 1;
      const e = this.e[i];
      const tot = this.total;
      // vor der Ankunft öffnen, nach der Abfahrt schließen
      const near = (a, b) => sstep(a - 18, a - 12, e) * (1 - sstep(b + 6, b + 12, e));
      let o = Math.max(near(this.eB, this.eDown), near(0, this.SA));
      if (e > tot - 20) o = Math.max(o, sstep(tot - 18, tot - 12, e));
      return o;
    }
    return 0;
  }
}

// ---------------------------------------------------------------- Aufbau aller Lifte

/**
 * Baut Stützen, Stationen, Seile und alle beweglichen Teile. H enthält die Hilfen aus ski.js
 * (put, putLocal, obb, signAt, lampPost, glows, Materialien, heightFn, updaters …).
 * @returns { lines, update(dt, cam) }
 */
export function buildLiftSystem(ski, H) {
  const lines = [];
  const cableLines = [];
  const cableTubes = [];
  const geo = {
    gondola: gondolaBodyGeo(), door: gondolaDoorGeo(), chair: chairBodyGeo(LIFT_TYPES.chair.hang), bar: chairBarGeo(),
    gripG: gripGeo(1), gripC: gripGeo(0.85), reel: tbarReelGeo(), rope: tbarRopeGeo(), tbar: tbarBarGeo(), seated: seatedSkierGeo(), standing: standingSkierGeo(), tire: tireGeo(),
  };
  const mat = H.propMatInst;
  const inst = (g, n, shadow = false) => {
    const m = new THREE.InstancedMesh(g, mat, n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = shadow;
    H.scene.add(m);
    return m;
  };
  const jackets = ['#d6262f', '#1d6fd8', '#f2c21a', '#22a35a', '#ff7a1c', '#8a3fc4', '#f4f4f4', '#18b5c9', '#e84a9a'].map((c) => new THREE.Color(c));

  for (const lift of ski.lifts) {
    const L = new LiftLine(lift, H);
    const T = L.T;
    const { ax, az, ux, uz } = lift;
    const rot = Math.atan2(ux, uz);

    // Stützen
    for (const t of lift.towers) {
      const x = ax + ux * t.s;
      const z = az + uz * t.s;
      const Ht = t.h - t.ground;
      const g = towerGeo(lift.key, T, Ht, t.wT, t.wB);
      g.rotateY(rot).translate(x, t.ground, z);
      H.put(x, z, 'metal', H.metalMat, g);
      const r = lift.key === 'gondola' ? 0.9 : 0.6;
      H.colliders.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, minY: t.ground - 1, maxY: t.h, cam: true, camPush: false });
    }

    // Stationen
    if (T.detach) {
      for (const end of [0, 1]) (NEU ? buildNeueStation : buildDetachStation)(L, end, H);
    } else {
      buildTbarStation(L, 0, H);
      buildTbarStation(L, 1, H);
    }

    // Seil (dünner Strang nah, Linie für die Ferne)
    const cp = L.cablePts;
    for (let k = 0; k < cp.length - 1; k++) cableLines.push(cp[k][0], cp[k][1] + 0.05, cp[k][2], cp[k + 1][0], cp[k + 1][1] + 0.05, cp[k + 1][2]);
    cableTubes.push(cableTube(cp, lift.key === 'gondola' ? 0.035 : 0.028, '#23262a'));

    // Umlenkräder (drehen sich mit dem Seil)
    for (const [x, z, y] of [[lift.ax, lift.az, lift.hA], [lift.bx, lift.bz, lift.hB]]) {
      const m = new THREE.Mesh(NEU && T.detach ? scheibeGeo(L.g2) : bullwheelGeo(L.g2), NEU ? stationMats().innen.metall : H.metalMat);
      m.position.set(x, y - (T.detach ? DROP : 0) + 0.02, z);
      H.scene.add(m);
      L.wheels.push(m);
    }

    // Bewegliche Teile (instanziert)
    const n = L.n;
    const M = (L.meshes = {});
    if (lift.key === 'gondola') {
      M.body = inst(geo.gondola, n, true);
      M.door = inst(geo.door, n * 2);
      M.grip = inst(geo.gripG, n);
    } else if (lift.key === 'chair') {
      M.body = inst(geo.chair, n, true);
      M.bar = inst(geo.bar, n);
      M.grip = inst(geo.gripC, n);
      M.dummy = inst(geo.seated, n * 4);
    } else {
      M.body = inst(geo.reel, n, true);
      M.rope = inst(geo.rope, n);
      M.bar = inst(geo.tbar, n);
      M.dummy = inst(geo.standing, n * 2);
    }
    if (M.dummy) {
      for (let k = 0; k < M.dummy.count; k++) M.dummy.setColorAt(k, jackets[(k * 7 + lift.key.length) % jackets.length]);
      M.dummy.instanceColor.needsUpdate = true;
    }
    if (L.tires.length) {
      M.tire = inst(geo.tire, L.tires.length);
      M.tire.boundingSphere = new THREE.Sphere().setFromPoints(L.tires.map((t) => new THREE.Vector3(t.x, t.y, t.z)));
      M.tire.boundingSphere.radius += 2;
      placeTires(L, 0);
    }
    for (const [k, m] of Object.entries(M)) if (k !== 'tire') m.boundingSphere = L.sphere.clone();
    placeCarriers(L, 0, true);
    lines.push(L);
  }

  // Seile
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(cableLines, 3));
  H.scene.add(new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0x23262a })));
  const tube = new THREE.Mesh(mergeGeometries(cableTubes), H.metalMat);
  H.scene.add(tube);

  // Drehkreuz-Arme (A5 lässt sie beim Durchgehen drehen)
  const gates = [];
  for (const L of lines) for (const g of L.gates) gates.push(g);
  let gateMesh = null;
  if (gates.length) {
    const g = mergeGeometries([
      box(0.05, 0.05, 0.62, '#c9ced3').translate(0, 0, 0.36),
      paint(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 8), '#5f656c'),
    ]);
    gateMesh = new THREE.InstancedMesh(g, mat, gates.length);
    gateMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    H.scene.add(gateMesh);
    gates.forEach((gt, k) => {
      gt.k = k;
      gt.ang = 0;
      gt.target = 0;
    });
    placeGates(gates, gateMesh);
  }

  let acc = 0;
  let cabin = null;
  const sys = {
    lines,
    gates,
    /** Eigene Gondelkabine mit durchsichtigem Glas (eine für alle Fahrten, bei Bedarf gebaut). */
    cabin() {
      if (cabin) return cabin;
      const glassB = [];
      const glassD = [];
      const body = gondolaBodyGeo(glassB);
      const door = gondolaDoorGeo(glassD);
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x9ec4d8, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
      cabin = new THREE.Group();
      const bm = new THREE.Mesh(body, H.propMat);
      bm.castShadow = true;
      cabin.add(bm);
      const gm = new THREE.Mesh(mergeGeometries(glassB), glassMat);
      gm.renderOrder = 2;
      cabin.add(gm);
      const dg = mergeGeometries(glassD);
      cabin.userData.doors = [-1, 1].map(() => {
        const d = new THREE.Group();
        d.add(new THREE.Mesh(door, H.propMat));
        const g = new THREE.Mesh(dg, glassMat);
        g.renderOrder = 2;
        d.add(g);
        cabin.add(d);
        return d;
      });
      cabin.visible = false;
      H.scene.add(cabin);
      return cabin;
    },
    byKey: Object.fromEntries(lines.map((l) => [l.key, l])),
    /** Seilstücke [x1, y1, z1, x2, y2, z2, …] (Flugzeuge prüfen, ob sie hineinfliegen). */
    cables: Float32Array.from(cableLines),
    update(dt, cam) {
      acc += dt;
      // Schneesturm: Kabinen und Sessel pendeln im Wind, mit den Böen stärker und schwächer
      const wind = sstep(0.45, 1, WIND.storm) * (0.45 + 0.75 * WIND.gust) * 0.08;
      for (const L of lines) {
        // LIFT_RATE: Grundtempo; L.mul: Tempo-Stufe beim Mitfahren (liftride.js) – das ganze Seil läuft schneller
        const dl = dt * LIFT_RATE * (L.mul || 1) * (L.run ?? 1); // L.run: nachts steht der Lift (daily.js)
        L.clock = (L.clock + dl) % L.Tcyc;
        L.pending += dl;
        L.windT += dt;
        L.windA += (wind - L.windA) * Math.min(1, dt * 0.7);
        L.swayK += (1 / Math.sqrt(L.mul || 1) - L.swayK) * Math.min(1, dt * 3);
        const w = (dl * L.T.speed) / L.g2;
        for (const m of L.wheels) m.rotation.y += w;
        const d = cam ? Math.hypot(cam.x - L.cx, cam.z - L.cz) - L.rad : 0;
        if (d > 1400 && !L.player) continue;
        if (d > 450 && acc < 0.1 && !L.player) continue;
        placeCarriers(L, L.pending);
        if (L.meshes.tire && d < 120) placeTires(L, L.pending);
        L.pending = 0;
      }
      if (gateMesh) {
        let moved = false;
        for (const g of gates) {
          const t = g.target;
          if (Math.abs(g.ang - t) > 1e-3) {
            g.ang += (t - g.ang) * Math.min(1, dt * 8);
            moved = true;
          }
        }
        if (moved) placeGates(gates, gateMesh);
      }
      if (acc >= 0.1) acc = 0;
    },
  };
  H.updaters.push((dt, cam) => sys.update(dt, cam));
  if (NEU) H.updaters.push(() => setStationNacht(H.nightLights.night ?? 0));
  return sys;

  // ---------------------------------------------------------------- Platzieren

  function placeCarriers(L, dtDyn, init = false) {
    const T = L.T;
    const M = L.meshes;
    const n = L.n;
    const o = _o;
    const key = T.key;
    let dummies = 0;
    for (let i = 0; i < n; i++) {
      const tau = (L.clock + i * L.dt) % L.Tcyc;
      L.lap[i] = Math.floor((L.clock + i * L.dt) / L.Tcyc);
      const e = L.eAt(tau, i);
      L.e[i] = e;
      const d = (e + L.dA0) % L.total;
      L.d[i] = d;
      L.sample(d, L.seg, i, o);
      _e.e = e;
      _e.st = L.st[i];
      L.sway(i, tau, _e, L.windT, o);
      _p.set(o.x, o.y, o.z);
      if (M.grip) M.grip.setMatrixAt(i, _m.compose(_p, _q.setFromEuler(_eu.set(-o.sl, o.h, 0)), _one));
      _q.setFromEuler(_eu.set(o.neig, o.h, o.roll));
      M.body.setMatrixAt(i, _m.compose(_p, _q, _one));
      const ch = Math.cos(o.h);
      const sh = Math.sin(o.h);
      // lokaler Versatz (lx, ly, lz) → Welt, mit dem Pendeln
      const W = (lx, ly, lz) => {
        _p.set(lx, ly, lz).applyQuaternion(_q);
        _p.x += o.x;
        _p.y += o.y;
        _p.z += o.z;
      };
      const pl = L.player && L.player.i === i ? L.player : null;
      const nr = L.riders(i); // Puppen
      if (key === 'gondola') {
        const op = (L.open[i] = L.openOf(i, false));
        // Kabine des Spielers: eigene Kabine mit durchsichtigem Glas (liftride.js), Instanz ausblenden
        const own = pl && pl.cabin;
        if (own) M.body.setMatrixAt(i, _m.compose(_zero, _q, _zero));
        for (const s of [-1, 1]) {
          W(-1.0, -4.12, s * (0.26 + op * 0.5));
          M.door.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), own ? _m.compose(_zero, _q, _zero) : _m.compose(_p, _q, _one));
        }
        if (own) {
          pl.cabin.position.set(o.x, o.y, o.z);
          pl.cabin.quaternion.copy(_q);
          for (const s of [-1, 1]) pl.cabin.userData.doors[s > 0 ? 1 : 0].position.set(-1.0, -4.12, s * (0.26 + op * 0.5));
        }
      } else if (key === 'chair') {
        const op = (L.open[i] = L.openOf(i, nr > 0 || !!pl));
        W(0, -1.98 - (T.hang || 0), -0.42);
        _q2.setFromAxisAngle(_ax, -1.75 * op);
        _q3.copy(_q).multiply(_q2);
        M.bar.setMatrixAt(i, _m.compose(_p, _q3, _one));
        const off = Math.floor(hash(i + 0.5, L.lap[i]) * 4);
        const ps = pl ? pl.seat : -1;
        let shown = 0;
        for (let k = 0; k < 4; k++) {
          const seat = (k + off) % 4;
          const show = shown < nr && seat !== ps;
          if (show) {
            shown++;
            W(-0.84 + seat * 0.56, -2.58 - (T.hang || 0), 0.06);
            M.dummy.setMatrixAt(i * 4 + k, _m.compose(_p, _q, _one));
            dummies++;
          } else M.dummy.setMatrixAt(i * 4 + k, _m.compose(_zero, _q, _zero));
        }
      } else {
        // Schlepplift: Bügel ausziehen, wenn jemand dran hängt; oben loslassen → zurückschnellen
        const target = nr > 0 || pl ? 1 : 0;
        if (init) {
          L.ext[i] = target;
          L.extV[i] = 0;
        } else if (dtDyn > 0) {
          const steps = Math.min(8, Math.ceil(dtDyn / 0.02));
          const h = dtDyn / steps;
          for (let s = 0; s < steps; s++) {
            const K = target > L.ext[i] ? 28 : 110;
            const C = target > L.ext[i] ? 10 : 7;
            L.extV[i] += (-K * (L.ext[i] - target) - C * L.extV[i]) * h;
            L.ext[i] = Math.max(-0.2, Math.min(1.05, L.ext[i] + L.extV[i] * h));
          }
        }
        const ex = L.ext[i];
        // oberer Seilpunkt (unter der Rolle), eingezogen 1 m tiefer; ausgezogen hinter der Klemme am Boden
        const topY = o.y - 1.1;
        const rx0 = o.x - 0.32 * ch;
        const rz0 = o.z + 0.32 * sh;
        const bx = rx0 - sh * 1.3;
        const bz = rz0 - ch * 1.3;
        const gy = ex > 0.02 ? H.heightFn(bx, bz) : 0;
        const pX = rx0 + (bx - rx0) * Math.max(0, ex);
        const pZ = rz0 + (bz - rz0) * Math.max(0, ex);
        const pY = topY - 1.0 + (gy + 1.32 - (topY - 1.0)) * ex;
        const dx = pX - rx0;
        const dy = pY - topY;
        const dz = pZ - rz0;
        const len = Math.hypot(dx, dy, dz);
        _p.set(rx0, topY, rz0);
        // Seil: lokale −y zeigt zur Spitze
        _q2.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
        _s.set(1, len, 1);
        M.rope.setMatrixAt(i, _m.compose(_p, _q2, _s));
        _p.set(pX, pY, pZ);
        M.bar.setMatrixAt(i, _m.compose(_p, _q, _one));
        for (let k = 0; k < 2; k++) {
          const show = pl ? k === 1 && nr > 0 : k < nr;
          if (show && ex > 0.6) {
            const side = k === 0 ? -0.3 : 0.3;
            const fx = pX + side * ch - sh * 0.15;
            const fz = pZ - side * sh - ch * 0.15;
            _p.set(fx, H.heightFn(fx, fz) + 0.07, fz); // Ski nicht im Schnee versenken
            M.dummy.setMatrixAt(i * 2 + k, _m.compose(_p, _q, _one));
            dummies++;
          } else M.dummy.setMatrixAt(i * 2 + k, _m.compose(_zero, _q, _zero));
        }
      }
    }
    for (const m of Object.values(M)) if (m !== M.tire) m.instanceMatrix.needsUpdate = true;
    L.dummies = dummies;
  }

  function placeTires(L, dtDyn) {
    const m = L.meshes.tire;
    for (let k = 0; k < L.tires.length; k++) {
      const t = L.tires[k];
      t.ang -= ((t.st === 0 ? L.profA : L.profB).v(t.sd) * dtDyn) / 0.22; // Unterseite läuft mit der Klemme vorwärts
      _p.set(t.x, t.y, t.z);
      _q.setFromAxisAngle(_up, t.h);
      _q2.setFromAxisAngle(_ax, t.ang);
      _q.multiply(_q2);
      m.setMatrixAt(k, _m.compose(_p, _q, _one));
    }
    m.instanceMatrix.needsUpdate = true;
  }

  function placeGates(list, mesh) {
    for (const g of list) {
      _p.set(g.x, g.y, g.z);
      _q.setFromAxisAngle(_up, g.h + g.ang);
      mesh.setMatrixAt(g.k, _m.compose(_p, _q, _one));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- Stationen

/** Lokaler Rahmen einer Station: Ursprung im Umlenkrad am Boden, +z zur Strecke, −x = Abfahrtsseite. */
function frame(H, x, z, y, rot, neu = null) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const W = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const g = [];
  const m = [];
  const w = [];
  const k = [];
  const a = [];
  return {
    x, z, y, rot, c, s, W,
    box(lx, ly, lz, bw, bh, bd, hex, metal = false) {
      (metal ? m : g).push(box(bw, bh, bd, hex).translate(lx, ly, lz));
    },
    geo(q, metal = false) {
      (metal ? m : g).push(q);
    },
    win(lx, ly, lz, bw, bh, bd) {
      w.push(box(bw, bh, bd, '#ffffff').translate(lx, ly, lz));
    },
    rod(ax, ay, az, bx, by, bz, t, hex, metal = true) {
      (metal ? m : g).push(rod(ax, ay, az, bx, by, bz, t, t, hex));
    },
    col(lx, lz, hx, hz, ya, yb, o) {
      const [cx, cz] = W(lx, lz);
      H.obb(cx, cz, c, -s, hx, hz, y + ya, y + yb, o);
    },
    /** dünnes Hindernis entlang einer Strecke (lokal). */
    colSeg(ax, az, bx, bz, t, ya, yb, o) {
      const [wa, wb] = W(ax, az);
      const [va, vb] = W(bx, bz);
      const L = Math.hypot(va - wa, vb - wb);
      H.obb((wa + va) / 2, (wb + vb) / 2, (va - wa) / L, (vb - wb) / L, L / 2, t, y + ya, y + yb, o);
    },
    sign(slot, lx, ly, lz, face, sw, sh, both = false) {
      const [wx, wz] = W(lx, lz);
      H.signAt(slot, wx, y + ly, wz, rot + face, sw, sh, both);
    },
    /**
     * Schild auf einer Platte mit Rahmen (Dicke t), von beiden Seiten lesbar; Mitte (lx, ly, lz),
     * Blick nach face (0, ±π/2 oder π im Stationsrahmen).
     */
    plate(slot, lx, ly, lz, face, sw, sh, t = 0.06, hex = '#2d3136') {
      const nx = Math.round(Math.sin(face));
      const nz = Math.round(Math.cos(face));
      const across = Math.abs(nx) > 0;
      this.box(lx, ly - sh / 2 - 0.05, lz, across ? t : sw + 0.1, sh + 0.1, across ? sw + 0.1 : t, hex, true);
      const o = t / 2 + 0.02;
      this.sign(slot, lx + nx * o, ly, lz + nz * o, face, sw, sh);
      this.sign(slot, lx - nx * o, ly, lz - nz * o, face + Math.PI, sw, sh);
    },
    glow(lx, ly, lz, col = [1, 0.95, 0.85]) {
      const [wx, wz] = W(lx, lz);
      H.glows.push({ x: wx, y: y + ly, z: wz, c: col });
    },
    /** Außenhaut: nachts dunkel (nur neue Stationen) */
    aussen(q) {
      a.push(q);
    },
    /** durchsichtiges Hallenglas */
    glas(q) {
      k.push(q);
    },
    /** fertige Geometrie mit Fensterlicht */
    fenster(q) {
      w.push(q);
    },
    lamp(lx, lz, h = 3.8) {
      const [wx, wz] = W(lx, lz);
      H.lampPost(wx, wz, h);
    },
    flush() {
      H.putLocal(x, y, z, rot, neu ? (neu === stationMats().innen ? 'liftMatt' : 'liftMattA') : 'props', neu ? neu.matt : H.propMat, g);
      H.putLocal(x, y, z, rot, neu ? (neu === stationMats().innen ? 'liftMetall' : 'liftMetallA') : 'metal', neu ? neu.metall : H.metalMat, m);
      H.putLocal(x, y, z, rot, 'skiWin', H.winMat, w);
      if (a.length) H.putLocal(x, y, z, rot, 'liftHuelle', stationMats().aussen.matt, a);
      if (k.length) H.putLocal(x, y, z, rot, 'liftGlas', glasMat(), k);
    },
  };
}

/**
 * Schilderrahmen über einer Lücke in der Seitenwand (Ein- bzw. Ausgang): zwei Pfosten wachsen aus den
 * Brüstungsenden, oben ein Querträger, darunter hängt das Schild an zwei kurzen Stangen – deutlich über
 * Kopfhöhe und von innen wie außen lesbar.
 */
function portalSign(F, slot, sx, gap, hw) {
  const STEEL = '#4a5058';
  const x = sx * (hw - 0.12);
  const z0 = gap[0] - 0.07;
  const z1 = gap[1] + 0.07;
  const zm = (z0 + z1) / 2;
  const top = 3.75;
  for (const z of [z0, z1]) {
    F.box(x, 0, z, 0.14, top, 0.14, STEEL, true);
    F.col(x, z, 0.08, 0.08, -1, top);
  }
  F.box(x, top - 0.14, zm, 0.16, 0.14, z1 - z0 + 0.14, STEEL, true);
  const sw = Math.min(2.6, gap[1] - gap[0] - 0.3);
  const sh = sw / 4;
  const hang = top - 0.14;
  const cy = hang - 0.16 - 0.05 - sh / 2;
  for (const o of [-1, 1]) F.rod(x, cy + sh / 2 + 0.05, zm + o * sw * 0.36, x, hang, zm + o * sw * 0.36, 0.025, STEEL);
  F.plate(slot, x, cy, zm, (sx * Math.PI) / 2, sw, sh);
}

/** Absperrung aus Pfosten und zwei Stangen zwischen zwei Punkten (lokal), mit Kollision. */
function barrier(F, ax, az, bx, bz, y = 0.25) {
  const L = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.round(L / 1.6));
  for (let k = 0; k <= n; k++) {
    const x = ax + ((bx - ax) * k) / n;
    const z = az + ((bz - az) * k) / n;
    F.geo(cyl(0.045, 0.06, 1.0, 6, '#6c737a').translate(x, y, z), true);
    F.geo(cyl(0.12, 0.12, 0.05, 8, '#3a3f45').translate(x, y, z), true);
  }
  F.rod(ax, y + 0.93, az, bx, y + 0.93, bz, 0.05, '#e0b020');
  F.rod(ax, y + 0.53, az, bx, y + 0.53, bz, 0.04, '#9aa1a8');
  F.colSeg(ax, az, bx, bz, 0.06, y - 0.75, y + 1, FURN);
}

/** Holzbank (Blick lokal +z). */
function bench(F, lx, lz, face = 0, y = 0.25) {
  const p = [
    box(1.7, 0.07, 0.44, '#9a6a3c').translate(0, 0.45, 0),
    box(1.7, 0.4, 0.06, '#9a6a3c').rotateX(-0.12).translate(0, 0.55, -0.22),
  ];
  for (const sx of [-0.7, 0.7]) p.push(box(0.08, 0.45, 0.4, '#3a3f45').translate(sx, 0, 0));
  F.geo(mergeGeometries(p).rotateY(face).translate(lx, y, lz));
  F.col(lx, lz, Math.abs(Math.cos(face)) * 0.85 + Math.abs(Math.sin(face)) * 0.25, Math.abs(Math.sin(face)) * 0.85 + Math.abs(Math.cos(face)) * 0.25, y - 0.75, y + 0.45, FURN);
}

/** Kleines Glashäuschen (Liftwart), Mitte lx/lz, Bodenhöhe 0,25. */
function booth(F, lx, lz, w, d, door = 0) {
  F.box(lx, 0.25, lz, w, 1.0, d, '#d8d2c6');
  F.win(lx, 1.25, lz, w + 0.03, 1.05, d + 0.03);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) F.box(lx + sx * (w / 2 - 0.03), 0.25, lz + sz * (d / 2 - 0.03), 0.08, 2.1, 0.08, '#3b4046', true);
  F.box(lx, 2.3, lz, w + 0.4, 0.16, d + 0.4, '#3b4046');
  F.box(lx, 2.46, lz, w + 0.3, 0.1, d + 0.3, '#f2f5f8');
  if (door) F.box(lx + door * (w / 2 + 0.01), 0.25, lz, 0.04, 2.0, 0.8, '#6c737a');
  F.col(lx, lz, w / 2, d / 2, -1, 2.5);
  F.glow(lx, 2.1, lz, [1, 0.9, 0.7]);
}

function buildDetachStation(line, end, H) {
  const { lift, T } = line;
  const top = end === 1;
  const x0 = top ? lift.bx : lift.ax;
  const z0 = top ? lift.bz : lift.az;
  const y = top ? lift.yB : lift.yA;
  const rot = Math.atan2(lift.ux, lift.uz) + (top ? Math.PI : 0);
  const F = frame(H, x0, z0, y, rot);
  const L = T.station;
  const hw = T.width / 2;
  const R = T.roof;
  const g2 = T.gauge / 2;
  const CH = T.cableH;
  const RED = '#b3202a';
  const WALL = '#c8c4bc';
  const back = -6;
  const house = T.house;
  const gondola = T.key === 'gondola';
  const hasEntry = !top || gondola; // Einstieg (Abfahrtsseite, −x)
  const hasExit = top || gondola; // Ausgang (Ankunftsseite, +x)
  const atlas = H.atlas;

  // ---------- Boden, Maschinenhaus, Seitenwände ----------
  F.box(0, -0.05, (L - 6) / 2, T.width, 0.3, L + 6, '#b9b4ab');
  F.col(0, (L - 6) / 2, hw, (L + 6) / 2, -1, 0.25, FURN);
  F.box(0, 0, back + 0.15, T.width, R, 0.3, WALL);
  F.box(0, R * 0.55, back + 0.15, T.width + 0.05, R * 0.45, 0.32, RED);
  F.col(0, back + 0.15, hw, 0.2, -1, R);
  for (const wx of [-hw * 0.55, 0, hw * 0.55]) F.win(wx, 2.0, back - 0.02, 2.4, 1.2, 0.06);
  F.box(hw * 0.78, 0, back - 0.03, 1.1, 2.1, 0.08, '#6c737a'); // Tür zum Maschinenraum
  for (const sx of [-1, 1]) {
    const len = house - back;
    F.box(sx * (hw - 0.15), 0, (back + house) / 2, 0.3, R, len, WALL);
    F.box(sx * (hw - 0.15), R * 0.55, (back + house) / 2, 0.32, R * 0.45, len + 0.02, RED);
    F.col(sx * (hw - 0.15), (back + house) / 2, 0.2, len / 2, -1, R);
    F.win(sx * (hw + 0.01), 2.0, (back + house) / 2, 0.06, 1.2, len - 2.4);
    // vorderer Teil: Brüstung mit Handlauf und Stützen, Lücke für Ein-/Ausgang
    const gap = sx < 0 ? (hasEntry ? T.entry : null) : hasExit ? T.exit : null;
    const runs = gap ? [[house, gap[0]], [gap[1], L]] : [[house, L]];
    for (const [za, zb] of runs) {
      if (zb - za < 0.2) continue;
      F.box(sx * (hw - 0.12), 0.25, (za + zb) / 2, 0.22, 1.0, zb - za, WALL);
      F.box(sx * (hw - 0.12), 1.25, (za + zb) / 2, 0.3, 0.08, zb - za, '#5f656c', true);
      F.col(sx * (hw - 0.12), (za + zb) / 2, 0.15, (zb - za) / 2, -1, 1.35);
    }
    const nC = Math.max(1, Math.ceil((L - house) / 6));
    for (let k = 0; k <= nC; k++) {
      const lz = house + (k * (L - house - 0.3)) / nC;
      if (gap && lz > gap[0] - 0.2 && lz < gap[1] + 0.2) continue;
      F.box(sx * (hw - 0.3), 0, lz, 0.35, R, 0.35, '#5f656c', true);
      F.col(sx * (hw - 0.3), lz, 0.2, 0.2, -1, R);
    }
  }

  // ---------- Dach ----------
  F.box(0, R, (L - 6) / 2, T.width + 1.2, 0.5, L + 7, '#3b4046');
  F.box(0, R - 0.25, (L - 6) / 2, T.width + 1.3, 0.45, L + 7.1, RED);
  F.box(0, R + 0.5, (L - 6) / 2, T.width + 0.9, 0.22, L + 6.7, '#f2f5f8');
  F.col(0, (L - 6) / 2, hw + 0.6, (L + 7) / 2, R - 0.25, R + 0.75, { cam: true });

  // ---------- Antrieb: Welle, Getriebe, Motor ----------
  F.geo(cyl(0.22, 0.22, R - CH + DROP - 1.6, 8, '#5f656c').translate(0, CH - DROP, 0), true);
  F.box(0, R - 1.7, 0, 1.4, 1.1, 1.2, '#2f5f8f', true);
  F.geo(paint(new THREE.CylinderGeometry(0.45, 0.45, 1.6, 12).rotateX(Math.PI / 2).translate(0, R - 1.2, -1.5), '#2f5f8f'), true);
  F.box(0, R - 0.65, -0.6, 0.3, 0.6, 2.6, '#5f656c', true);

  // ---------- Schiene, Reifenförderer mit Träger ----------
  // Fahrweg in Stations-Koordinaten: Ankunft x=+g2 (z: L→0), Halbkreis um (0,0), Abfahrt x=−g2 (z: 0→L)
  const P = (sd) => {
    const U = Math.PI * g2;
    if (sd <= L) return [g2, L - sd];
    if (sd <= L + U) {
      const a = (sd - L) / g2;
      return [g2 * Math.cos(a), -g2 * Math.sin(a)];
    }
    return [-g2, sd - L - U];
  };
  const U = Math.PI * g2;
  const S = 2 * L + U;
  const steps = Math.ceil(S / 0.8);
  for (let k = 0; k < steps; k++) {
    const [xa, za] = P((k * S) / steps);
    const [xb, zb] = P(((k + 1) * S) / steps);
    F.rod(xa, CH + 0.06, za, xb, CH + 0.06, zb, 0.12, '#3a3f45');
    F.rod(xa, CH + 0.86, za, xb, CH + 0.86, zb, 0.22, '#c9a227');
  }
  // Hänger vom Dach zum Träger
  for (let sd = 2; sd < S; sd += 4.5) {
    const [xa, za] = P(sd);
    F.rod(xa, CH + 0.95, za, xa, R - 0.05, za, 0.1, '#5f656c');
  }
  // Reifen: dort, wo die Klemme offen ist (zwischen Ab- und Ankuppeln)
  const st = end;
  const prof = st === 0 ? line.profA : line.profB;
  const k0 = prof.k[1][0];
  const k1 = prof.k[prof.k.length - 2][0];
  const o = {};
  for (let sd = k0 + 0.2; sd < k1; sd += 0.62) {
    line.sample(line.dOfStation(st, sd), null, 0, o);
    line.tires.push({ x: o.x, y: o.y + 0.4, z: o.z, h: o.h, st, sd, ang: sd * 1.7 });
  }

  // ---------- Geländer zwischen Gehweg und Fahrbahn (offen an Ein- und Ausstieg) ----------
  const cw = gondola ? 1.05 : 1.2; // halbe Breite des Fahrzeugs quer
  for (const sx of [-1, 1]) {
    const rx = sx * (g2 + cw + 0.3);
    const zone = sx < 0 ? T.board : T.unload;
    const open = (sx < 0 && hasEntry) || (sx > 0 && hasExit);
    const parts = open ? [[house + 0.3, zone[0] - 0.4], [zone[1] + 0.4, L - 0.5]] : [[house + 0.3, L - 0.5]];
    for (const [za, zb] of parts) {
      if (zb - za < 0.5) continue;
      F.box(rx, 0.25, za, 0.08, 1.0, 0.08, '#6c737a', true);
      F.box(rx, 0.25, zb, 0.08, 1.0, 0.08, '#6c737a', true);
      F.box(rx, 1.2, (za + zb) / 2, 0.07, 0.07, zb - za, '#e0b020', true);
      F.box(rx, 0.75, (za + zb) / 2, 0.05, 0.05, zb - za, '#9aa1a8', true);
      F.col(rx, (za + zb) / 2, 0.06, (zb - za) / 2, -0.5, 1.3, FURN);
    }
  }
  // gelbe Markierung an der Einstiegskante
  if (hasEntry) {
    const [za, zb] = T.board;
    F.box(-(g2 + cw + 0.15), 0.25, (za + zb) / 2, 0.25, 0.012, zb - za, '#f0c020');
  }

  // ---------- Drehkreuze im Einstieg ----------
  if (hasEntry) {
    const [e0, e1] = T.entry;
    const xw = -hw + 0.45;
    const lanes = Math.max(1, Math.floor((e1 - e0 - 0.3) / 0.95));
    const pitch = (e1 - e0 - 0.3) / lanes;
    for (let k = 0; k <= lanes; k++) {
      const lz = e0 + 0.15 + k * pitch;
      F.box(xw, 0.25, lz, 0.75, 1.0, 0.2, '#9aa1a8', true);
      F.box(xw, 1.25, lz, 0.78, 0.05, 0.24, '#2d3136', true);
      F.box(xw - 0.38, 1.0, lz + 0.11, 0.02, 0.12, 0.02, '#35d05a'); // grüne Lampe
      F.col(xw, lz, 0.38, 0.12, -0.5, 1.3, FURN);
      if (k < lanes) {
        const [gx, gz] = F.W(xw, lz + 0.1);
        line.gates.push({ x: gx, y: y + 1.1, z: gz, h: rot, lx: xw, lz: lz + 0.1 + pitch / 2, st: end, w: pitch });
      }
    }
    portalSign(F, atlas.slots.entry, -1, T.entry, hw);
  }
  if (hasExit) portalSign(F, top ? atlas.slots.exitTop : atlas.slots.exitOut, 1, T.exit, hw);

  // ---------- Liftwart-Häuschen ----------
  const bw = gondola ? 2.0 : 1.7;
  if (!top || gondola) booth(F, -hw + 0.2 + bw / 2, L - 2.2, bw, 2.2, 1);
  if (top) booth(F, hw - 0.2 - bw / 2, L - 2.2, bw, 2.2, -1);

  // ---------- Schilder, Licht ----------
  const sw = T.width * 0.48;
  F.sign(T.label, 0, R + 0.1, L + 0.62, 0, sw, sw / 4);
  F.sign(T.label, 0, R * 0.72, back - 0.05, Math.PI, sw, sw / 4);
  for (let lz = 1; lz < L; lz += 6) F.glow(0, R - 0.4, lz);

  // ---------- Außen: Tal = Warteschlange, Kasse, Bänke, Lampen; Berg = Ausstiegsplattform, Wegweiser ----------
  if (!top) {
    const [e0, e1] = T.entry;
    const X = -hw;
    const xa = X - 1.6;
    const xb = X - 3.2;
    const xc = X - 4.8;
    const zBack = e0 - 9;
    const zFront = e1 + 1.2;
    barrier(F, xc, zBack, xc, zFront);
    barrier(F, xc, zFront, X - 0.2, zFront);
    barrier(F, xb, zBack, xb, zFront - 1.5);
    barrier(F, xa, zBack + 1.5, xa, zFront);
    barrier(F, xb, zBack, X - 0.2, zBack);
    // Kasse am Eingang der Schlange
    const kx = X - 8.2;
    const kz = zBack + 0.5;
    F.box(kx, 0, kz, 2.8, 2.6, 2.4, '#8a5a33');
    F.box(kx, 2.6, kz, 3.3, 0.22, 2.9, '#3b4046');
    F.box(kx, 2.82, kz, 3.1, 0.14, 2.7, '#f2f5f8');
    F.win(kx, 1.2, kz - 1.21, 1.6, 1.0, 0.06);
    F.box(kx, 1.0, kz - 1.4, 1.8, 0.08, 0.4, '#5b3a22');
    F.col(kx, kz, 1.45, 1.25, -1, 2.9);
    F.sign(atlas.slots.tickets, kx, 2.25, kz - 1.26, Math.PI, 2.0, 0.5);
    F.glow(kx, 2.4, kz - 1.6, [1, 0.9, 0.7]);
    // Torbogen mit Liftnamen über dem Eingang der Schlange
    for (const xx of [xc - 0.15, xb + 0.15]) {
      F.box(xx, 0, zBack - 0.25, 0.14, 3.3, 0.14, '#5b3a22');
      F.col(xx, zBack - 0.25, 0.1, 0.1, -1, 3.3);
    }
    F.box((xb + xc) / 2, 3.25, zBack - 0.25, xb - xc + 0.5, 0.14, 0.16, '#5b3a22');
    F.sign(T.label, (xb + xc) / 2, 2.75, zBack - 0.25, Math.PI, 2.2, 0.55, true);
    line.queueEntry = F.W((xb + xc) / 2, zBack - 1.6);
    bench(F, X - 7.4, e0 + 0.5, Math.PI / 2);
    bench(F, X - 7.4, e0 + 3.2, Math.PI / 2);
    F.lamp(xc - 0.9, zBack - 0.8, 3.8);
    F.lamp(xc - 0.9, zFront + 0.8, 3.8);
  } else {
    const [e0, e1] = T.exit;
    const X = hw;
    F.box(X + 2, -0.3, (e0 + e1) / 2, 4, 0.55, e1 - e0 + 1, '#8a6a4a');
    F.col(X + 2, (e0 + e1) / 2, 2, (e1 - e0 + 1) / 2, -1, 0.25, FURN);
    const ramp = box(2.2, 0.08, e1 - e0 + 1, '#8a6a4a').translate(0, -0.04, 0).rotateZ(-0.11).translate(X + 5.05, 0.13, (e0 + e1) / 2);
    F.geo(ramp);
    for (const zz of [e0 - 0.5, e1 + 0.5]) {
      F.box(X + 2, 1.2, zz, 4, 0.07, 0.07, '#5b3a22');
      for (let k = 0; k <= 3; k++) F.box(X + 0.3 + k * 1.2, 0.25, zz, 0.08, 1.0, 0.08, '#5b3a22');
      F.col(X + 2, zz, 2, 0.06, -0.5, 1.3, FURN);
    }
    wegweiser(F, X + 7.5, e1 + 3, H);
    F.lamp(X + 4.6, e0 - 1.2, 3.6);
    bench(F, X + 3.5, e1 + 3.5, Math.PI);
  }
  // Bergstation der Gondel: Einstieg zur Talfahrt mit kurzer Absperrung
  if (top && gondola) {
    const [e0, e1] = T.entry;
    const X = -hw;
    barrier(F, X - 0.2, e0 - 3, X - 2.6, e0 - 3);
    barrier(F, X - 2.6, e0 - 3, X - 2.6, e1 - 0.8);
    F.lamp(X - 3.4, e1 + 1.0, 3.6);
    buildViewHut(F, hw + 15, 6, H);
  }
  F.flush();
}

/** Wegweiser mit den Schildern der Pisten, die hier beginnen. */
function wegweiser(F, wx, wz, H) {
  F.box(wx, 0, wz, 0.14, 3.2, 0.14, '#5b3a22');
  F.col(wx, wz, 0.1, 0.1, -1, 3.2);
  const [gx, gz] = F.W(wx, wz);
  const near = ALPS.pistes.filter((p) => p.n && Math.hypot(p.pts[0][0] - gx, p.pts[0][1] - gz) < 110);
  near.slice(0, 4).forEach((p, k) => {
    const [px, pz] = p.pts[Math.min(2, p.pts.length - 1)];
    const a = Math.atan2(px - gx, pz - gz);
    const slot = H.atlas.slots['piste' + p.n];
    if (slot === undefined) return;
    H.signAt(slot, gx + Math.sin(a) * 0.75, F.y + 2.85 - k * 0.42, gz + Math.cos(a) * 0.75, a - Math.PI / 2, 1.5, 0.38, true);
  });
}

/** Neue Stationen: Haube (liftstation.js) und das, was draußen steht. */
function buildNeueStation(line, end, H) {
  const { lift, T } = line;
  const top = end === 1;
  const x0 = top ? lift.bx : lift.ax;
  const z0 = top ? lift.bz : lift.az;
  const y = top ? lift.yB : lift.yA;
  const rot = Math.atan2(lift.ux, lift.uz) + (top ? Math.PI : 0);
  const F = frame(H, x0, z0, y, rot, T.key === 'gondola' ? stationMats().innen : stationMats().aussen);
  const atlas = H.atlas;
  const hw = T.width / 2;
  const gondola = T.key === 'gondola';

  /** holz: Holzsteg mit Rampe am Ausgang (Gondel, Berg). */
  const outside = (_, { holz }) => {
    if (!top) {
      // Sesselbahn Tal: Warteschlange, Kasse, Lampen – alles direkt auf dem Schnee
      const [e0, e1] = T.entry;
      const X = -hw;
      const zB = e0 - 9;
      const zF = e1 + 1.2;
      for (const [q, a, b] of [[4.8, zB, zF], [3.2, zB, zF - 1.5], [1.6, zB + 1.5, zF]]) barrier(F, X - q, a, X - q, b, 0);
      barrier(F, X - 4.8, zF, X + 0.45, zF, 0);
      barrier(F, X - 3.2, zB, X + 0.45, zB, 0);
      const kx = X - 8.2;
      const kz = zB + 0.5;
      F.box(kx, 0, kz, 2.8, 2.6, 2.4, '#cdd1d4');
      F.box(kx, 2.6, kz, 3.3, 0.18, 2.9, '#83898e');
      F.box(kx, 0.72, kz - 1.215, 2.8, 0.08, 0.03, '#b3222b');
      F.box(kx, 2.78, kz, 3.1, 0.14, 2.7, '#f2f5f8');
      F.win(kx, 1.1, kz - 1.21, 1.9, 1.1, 0.06);
      F.box(kx, 1.0, kz - 1.4, 2.1, 0.07, 0.4, '#a87b4f');
      F.col(kx, kz, 1.45, 1.25, -1, 2.9);
      F.sign(atlas.slots.tickets, kx, 2.36, kz - 1.26, Math.PI, 1.6, 0.4);
      F.glow(kx, 2.3, kz - 1.6, [1, 0.9, 0.7]);
      line.queueEntry = F.W(X - 4, zB - 1.6);
      bench(F, X - 7.4, e0 + 0.5, Math.PI / 2, 0);
      F.lamp(X - 5.7, zB - 0.8, 3.8);
      F.lamp(X - 5.7, zF + 0.8, 3.8);
      return;
    }
    const [e0, e1] = T.exit;
    if (holz) {
      F.box(hw + 2, -0.3, (e0 + e1) / 2, 4, 0.55, e1 - e0 + 1, '#8a6a4a');
      F.col(hw + 2, (e0 + e1) / 2, 2, (e1 - e0 + 1) / 2, -1, 0.25, FURN);
      F.geo(box(2.2, 0.08, e1 - e0 + 1, '#8a6a4a').translate(0, -0.04, 0).rotateZ(-0.11).translate(hw + 5.05, 0.13, (e0 + e1) / 2));
    }
    wegweiser(F, hw + 7.5, e1 + 3, H);
    F.lamp(hw + 4.6, e0 - 1.2, 3.6);
    bench(F, hw + 3.5, e1 + 3.5, Math.PI, holz ? 0.25 : 0);
    if (gondola) {
      const X = -hw;
      barrier(F, X - 0.2, T.entry[0] - 3, X - 2.6, T.entry[0] - 3);
      barrier(F, X - 2.6, T.entry[0] - 3, X - 2.6, T.entry[1] - 0.8);
      F.lamp(X - 3.4, T.entry[1] + 1.0, 3.6);
      buildViewHut(F, hw + 15, 6, H);
    }
  };
  { // Lichtschein auf dem Schnee
    const licht = (lx, lz, r) => { const [wx, wz] = F.W(lx, lz); H.nightLights.licht.lampe({ x: wx, y: y - (top ? 0 : T.deck || 0), z: wz, r, farbe: LICHT.alt, k: 0.8 }); };
    if (gondola) { if (!top) licht(0, -26, 9); else { licht(hw + 4, 8, 8); licht(-hw - 3, 6, 7); } } else { licht(0, 8, 11); licht(-4, 1, 8); }
  }
  (gondola ? gondelStation : sesselStation)({ F, line, end, H, T, rot, drop: DROP, barrier, bench, booth, outside, portalSign });
  F.flush();
}

/** Kleine Hütte mit Aussichtsterrasse (Bergstation der Gondel), Mitte (lx, lz), Terrasse nach +z. */
function buildViewHut(F, lx, lz, H) {
  const w = 5.2;
  const d = 4.2;
  F.box(lx, -0.2, lz, w + 0.4, 0.45, d + 0.4, '#8f8a82');
  F.box(lx, 0.25, lz, w, 2.5, d, '#8b5a33');
  F.win(lx - 1.2, 1.2, lz + d / 2 + 0.01, 1.3, 1.0, 0.06);
  F.win(lx + 1.3, 1.2, lz + d / 2 + 0.01, 1.0, 1.0, 0.06);
  F.box(lx - w / 2 - 0.02, 0.25, lz, 0.06, 2.0, 0.9, '#5b3a22');
  // Satteldach (First entlang z) mit Schnee
  for (const sx of [-1, 1]) {
    const roof = box(w / 2 + 0.6, 0.16, d + 0.8, '#4a3020').rotateZ(sx * -0.5);
    roof.translate(lx + sx * (w / 4 + 0.1), 2.75 + 0.55, lz);
    F.geo(roof);
    const snow = box(w / 2 + 0.5, 0.12, d + 0.7, '#f2f5f8').rotateZ(sx * -0.5);
    snow.translate(lx + sx * (w / 4 + 0.08), 2.9 + 0.55, lz);
    F.geo(snow);
  }
  F.box(lx, 2.75, lz + d / 2 - 0.05, w, 1.3, 0.1, '#8b5a33');
  F.box(lx, 2.75, lz - d / 2 + 0.05, w, 1.3, 0.1, '#8b5a33');
  F.col(lx, lz, w / 2 + 0.1, d / 2 + 0.1, -1, 3.6);
  F.sign(H.atlas.slots.stube, lx, 2.45, lz + d / 2 + 0.08, 0, 3.4, 0.85);
  // Terrasse
  const tz0 = lz + d / 2;
  const tz1 = tz0 + 5;
  F.box(lx, -0.2, (tz0 + tz1) / 2, w + 2, 0.45, tz1 - tz0, '#8a6a4a');
  F.col(lx, (tz0 + tz1) / 2, w / 2 + 1, (tz1 - tz0) / 2, -1, 0.25, FURN);
  const rail = (ax, az, bx, bz) => {
    F.rod(ax, 1.25, az, bx, 1.25, bz, 0.07, '#5b3a22', false);
    F.rod(ax, 0.75, az, bx, 0.75, bz, 0.05, '#5b3a22', false);
    const L = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(L / 1.6));
    for (let k = 0; k <= n; k++) F.box(ax + ((bx - ax) * k) / n, 0.25, az + ((bz - az) * k) / n, 0.09, 1.05, 0.09, '#5b3a22');
    F.colSeg(ax, az, bx, bz, 0.07, -0.5, 1.3, FURN);
  };
  rail(lx - w / 2 - 1, tz1, lx + w / 2 + 1, tz1);
  rail(lx - w / 2 - 1, tz0 + 0.2, lx - w / 2 - 1, tz1);
  rail(lx + w / 2 + 1, tz0 + 0.2, lx + w / 2 + 1, tz1);
  bench(F, lx - 1.6, tz1 - 1.1, 0);
  bench(F, lx + 1.6, tz1 - 1.1, 0);
  // Fernrohr
  F.geo(cyl(0.05, 0.07, 1.15, 8, '#5f656c').translate(lx + w / 2 + 0.2, 0.25, tz1 - 0.6), true);
  F.geo(paint(new THREE.CylinderGeometry(0.09, 0.12, 0.6, 10).rotateX(Math.PI / 2 - 0.15).translate(lx + w / 2 + 0.2, 1.5, tz1 - 0.6), '#2b2e33'), true);
  F.glow(lx, 2.3, tz0 + 0.3, [1, 0.88, 0.62]);
}

function buildTbarStation(line, end, H) {
  const { lift, T } = line;
  const top = end === 1;
  const x0 = top ? lift.bx : lift.ax;
  const z0 = top ? lift.bz : lift.az;
  const y = top ? lift.yB : lift.yA;
  const rot = Math.atan2(lift.ux, lift.uz) + (top ? Math.PI : 0);
  const F = frame(H, x0, z0, y, rot);
  const g2 = T.gauge / 2;
  const CH = T.cableH;
  const atlas = H.atlas;
  // Portal mit Umlenkrad
  for (const sx of [-1, 1]) {
    F.box(sx * (g2 + 1.1), 0, -0.2, 0.35, CH + 0.6, 0.35, '#8d939a', true);
    F.col(sx * (g2 + 1.1), -0.2, 0.2, 0.2, -1, CH + 0.6);
  }
  F.box(0, CH + 0.5, -0.2, T.gauge + 2.6, 0.45, 0.6, '#8d939a', true);
  F.box(0, CH + 0.05, 0, 0.5, 0.6, 0.5, '#2d3136', true);
  // Bügel-Ablage: Schiene, an der die eingezogenen Bügel vorbeistreifen
  F.box(0, CH - 2.3, -g2 - 0.4, T.gauge + 0.6, 0.08, 0.08, '#6c737a', true);
  if (!top) {
    // Talstation: Liftwart-Häuschen (rechts = Bergauf-Seite), Einstiegsspur mit Geländer
    const hx = -(g2 + 4.2);
    F.box(hx, 0, 1.5, 3.2, 2.6, 3.4, '#8a5a33');
    F.box(hx, 2.6, 1.5, 3.9, 0.3, 4.1, '#f2f5f8');
    F.col(hx, 1.5, 1.6, 1.7, -1, 2.9);
    F.win(hx + 1.62, 1.1, 1.5, 0.06, 0.9, 1.4);
    F.win(hx, 1.1, 3.22, 1.4, 0.9, 0.06);
    F.box(hx - 1.62, 0, 1.0, 0.06, 2.0, 0.9, '#5b3a22');
    F.glow(hx + 1.7, 2.4, 1.5, [1, 0.9, 0.7]);
    F.sign(T.label, 0, CH + 1.5, -0.2, Math.PI, 3.2, 0.8, true);
    // Einstiegsbereich: gerade Spur zwischen zwei Geländern bis zum Einstiegspunkt
    const bz = T.board;
    for (const sx of [-1, 1]) {
      const xr = -g2 + sx * 1.25;
      F.rod(xr, 1.0, -4, xr, 1.0, bz - 0.4, 0.06, '#e0b020');
      for (const zz of [-4, (bz - 4.4) / 2, bz - 0.4]) {
        F.box(xr, 0, zz, 0.08, 1.05, 0.08, '#6c737a', true);
      }
      F.colSeg(xr, -4, xr, bz - 0.4, 0.06, -0.5, 1.1, FURN);
    }
    F.box(-g2, 0.01, bz, 1.6, 0.03, 1.2, '#2b2e33'); // Gummimatte am Einstiegspunkt
    F.box(-g2, 0.04, bz - 0.55, 1.6, 0.02, 0.12, '#f0c020');
    F.box(-g2 - 1.9, 0, bz - 1, 0.12, 2.95, 0.12, '#5b3a22');
    F.col(-g2 - 1.9, bz - 1, 0.1, 0.1, -1, 2.95);
    F.plate(atlas.slots.entry, -g2 - 1.9, 2.8, bz - 1, Math.PI, 1.8, 0.45, 0.16, '#5b3a22');
    bench(F, hx, -2.4, Math.PI);
    F.lamp(-g2 - 2.6, -4.6, 3.8);
  } else {
    // Bergstation: Ausstiegsstelle vor dem Rad (rechts der Spur ist die Ausfahrt)
    const rz = T.release;
    F.box(g2 + 1.9, 0, rz, 0.12, 3.05, 0.12, '#5b3a22');
    F.col(g2 + 1.9, rz, 0.1, 0.1, -1, 3.05);
    F.plate(atlas.slots.exitTop, g2 + 1.9, 2.85, rz, 0, 2.0, 0.5, 0.16, '#5b3a22');
    F.box(g2, 0.02, rz, 2.0, 0.03, 0.14, '#f0c020');
    F.lamp(g2 + 3.2, rz + 3, 3.6);
  }
  F.flush();

  // Schleppspur (festgetretener Schnee) entlang der Bergauf-Seite, oben nach rechts hinaus
  if (!top && H.pathGeo) {
    const { ax, az, ux, uz, rx, rz, len } = lift;
    const pts = [];
    for (let s = -3; s <= len - T.release; s += 6) pts.push([ax + ux * s + rx * g2, az + uz * s + rz * g2]);
    const s1 = len - T.release;
    pts.push([ax + ux * s1 + rx * g2, az + uz * s1 + rz * g2]);
    pts.push([ax + ux * (s1 + 2.5) + rx * (g2 + 3), az + uz * (s1 + 2.5) + rz * (g2 + 3)]);
    pts.push([ax + ux * (s1 + 3.5) + rx * (g2 + 9), az + uz * (s1 + 3.5) + rz * (g2 + 9)]);
    const [mx, mz] = pts[pts.length >> 1];
    H.put(mx, mz, 'lotPath', H.pathMat, H.pathGeo(pts, 2.3));
  }
}
