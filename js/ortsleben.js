import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildTemplate } from './character.js';
import { box, cyl, tint, beam, at as move } from './carkit.js';
import { SEA } from './city/plan.js';
import { canvasTexture } from './textures.js';

// Figuren mit festem Platz (Hafen: hafenleben.js, Seebrücke: stegleben.js): Bewegungen, Dinge in der Hand und die
// Klasse Ortsleben, die Plätze nach Uhrzeit, Wetter und Entfernung besetzt und wieder räumt. Figuren kommen und
// gehen außer Sicht, erschrecken, laufen weg und kehren an ihren Platz zurück.

const HIN = 82;          // so nah werden Plätze besetzt
const WEG = 105;         // so weit weg werden sie geräumt
export const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
export const pick = (a) => a[(Math.random() * a.length) | 0];
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const { sin, max } = Math;

// ---------------------------------------------------------------- Bewegungen
// Jede Funktion füllt P (nur genannte Winkel gelten); t läuft je Figur mit eigenem Versatz.

const P = {};
export const neu = (o) => { for (const k in P) P[k] = undefined; return Object.assign(P, o); };
export const POSE = {
  verkauf(t, A) {
    if (A.wink > 0) return neu({ aR: -2.75, eR: -0.35 + sin(t * 9) * 0.35, zR: -0.22, aL: -0.55, eL: -0.5, upX: 0.04 });
    const c = (t % 16) / 16;
    if (c < 0.42) return neu({ upX: 0.12, aL: -0.66, aR: -0.66, eL: -0.45, eR: -0.45, zL: 0.2, zR: -0.2 });
    if (c < 0.68) return neu({ upX: 0.26, upY: sin(t * 0.9) * 0.28, headX: 0.3, headY: sin(t * 0.9) * 0.2, aR: -0.95 + sin(t * 3) * 0.12, eR: -0.4 + sin(t * 3 + 1) * 0.2, aL: -0.8 + sin(t * 2.3) * 0.1, eL: -0.45 });
    if (c < 0.8) return neu({ upX: -0.04, headX: -0.1, aR: -1.35, eR: -1.95, zR: 0.12, aL: -0.4, eL: -0.6 }); // ruft über den Markt
    return neu({ aL: -0.4, aR: -0.4, eL: -1.75, eR: -1.65, zL: -0.12, zR: 0.12 }); // Arme verschränkt
  },
  filet: (t) => neu({ upX: 0.2, headX: 0.42, headY: sin(t * 0.5) * 0.08, aL: -0.72, eL: -0.7, zL: -0.02, aR: -0.68 + sin(t * 5.2) * 0.1, eR: -0.72 + sin(t * 5.2 + 0.8) * 0.16, zR: 0.02 + sin(t * 2.6) * 0.07 }),
  fegen: (t) => neu({ upX: 0.16, upY: sin(t * 2.1) * 0.3, headX: 0.26, headY: -sin(t * 2.1) * 0.12, aL: -0.95, eL: -0.6, zL: -0.12, aR: -0.55, eR: -1.05, zR: -0.05, thL: -0.12, thR: 0.1 }),
  netz: (t) => neu({ upX: 0.16, headX: 0.42, headY: sin(t * 0.7) * 0.12, aL: -0.6 + sin(t * 2.1) * 0.05, eL: -1.05, zL: 0.02, aR: -0.72 + sin(t * 3.4) * 0.17, eR: -1.1 + sin(t * 3.4 + 1) * 0.25, zR: 0 }),
  angeln(t, A) { const j = A.zug = max(0, sin(t * 0.23 + 2)) ** 30; return neu({ upX: 0.03 - 0.14 * j, headX: 0.12 - j * 0.1, headY: sin(t * 0.21) * 0.25, aL: -0.9 - j * 0.25, eL: -0.42, zL: -0.22, aR: -0.5 - j * 0.3, eR: -1.0, zR: -0.02, thL: -0.1, thR: 0.08 }); },
  schweissen: (t) => neu({ hips: 0.53, thL: -1.5, knL: 1.5, thR: -0.06, knR: 1.56, upX: 0.24, headX: 0.22, headY: 0, aR: -0.95 + sin(t * 1.1) * 0.05, eR: -0.45, zR: 0.1, aL: -0.85, eL: -0.6, zL: -0.08 }),
  streichen: (t) => { const s = sin(t * 1.7); return neu({ upX: 0.04, headX: 0.02 - 0.14 * s, headY: 0, aR: -1.2 + s * 0.38, eR: -0.45 - s * 0.25, zR: -0.05 + sin(t * 0.4) * 0.12, aL: 0.02, eL: -0.12, zL: 0.14 }); },
  liste(t) { const auf = sin(t * 0.42) > 0.45; return neu({ aL: -0.62, eL: -1.45, zL: -0.08, aR: auf ? -0.2 : -0.72 + sin(t * 6) * 0.02, eR: auf ? -0.5 : -1.3 + sin(t * 7) * 0.05, zR: auf ? -0.1 : 0.16, headX: auf ? -0.3 : 0.45, headY: auf ? sin(t * 0.8) * 0.5 : 0.1 }); },
  funk(t) { const z = sin(t * 0.7) > 0.25; return neu({ aR: -0.95, eR: -2.15, zR: -0.05, aL: z ? -1.45 + sin(t * 3) * 0.1 : -0.1, eL: z ? -0.25 : -0.3, zL: z ? 0.3 : 0.1, headX: -0.05, headY: z ? 0.35 : sin(t * 0.5) * 0.4 }); },
  essen(t, A) { const b = sin(t * 0.8) > 0.35; return neu({ aR: b ? -0.95 : -0.62, eR: b ? -2.0 : -1.25, zR: 0.06, aL: A.kind === 'sit' ? -0.72 : -0.5, eL: A.kind === 'sit' ? -0.75 : -1.2, headX: b ? 0.16 : 0.05 + sin(t * 7) * 0.02, headY: b ? 0 : sin(t * 0.5) * 0.45 }); },
  kaffee(t) { const b = sin(t * 0.47) > 0.72; return neu({ aR: b ? -0.95 : -0.42, eR: b ? -1.95 : -1.35, zR: 0.02, aL: -0.06, eL: -0.25, headX: b ? -0.12 : 0, headY: b ? 0 : sin(t * 0.31) * 0.7 }); },
  steuer: (t) => neu({ aL: -0.82 + sin(t * 0.9) * 0.04, aR: -0.82 - sin(t * 0.9) * 0.04, eL: -0.6, eR: -0.6, upX: 0.05, headY: sin(t * 0.33) * 0.7, headX: 0 }),
  schauen: (t) => neu({ upX: 0.02, headX: -0.06, headY: sin(t * 0.27) * 0.75, aL: -0.4, aR: -0.4, eL: -1.75, eR: -1.65, zL: -0.12, zR: 0.12 }),
  lehnen: (t) => neu({ upX: 0.34, aL: -1.0, aR: -1.0, eL: -0.62, eR: -0.62, zL: -0.1, zR: 0.1, headX: -0.2, headY: sin(t * 0.29) * 0.7, thL: -0.16, thR: 0.12, hips: 0.94 }),
  ducken: (t) => neu({ hips: 0.62, thL: -1.35, thR: -1.1, knL: 1.95, knR: 1.75, upX: 0.55, headX: 0.45, headY: sin(t * 1.3) * 0.3, aL: -2.3, aR: -2.3, eL: -1.9, eR: -1.9, zL: -0.1, zR: 0.1 }),
  tippen(t) { const l = (t % 13) > 10; return neu({ upX: l ? -0.06 : 0.1, headX: l ? -0.05 : 0.2, headY: l ? 0.5 : sin(t * 0.6) * 0.12, aL: l ? -0.5 : -0.78, eL: (l ? -1.3 : -0.92) + sin(t * 11) * (l ? 0 : 0.04), aR: l ? -0.95 : -0.78, eR: l ? -2.0 : -0.92 + sin(t * 9 + 1) * 0.04, zL: -0.06, zR: 0.06 }); },
  einweisen(t) { const c = (t % 15) / 15; const h = c < 0.4; const s = c > 0.72; return neu({ headX: s ? 0 : -0.42, headY: sin(t * 0.4) * 0.15, upX: -0.04, aR: h ? -2.75 + sin(t * 3.4) * 0.12 : s ? -0.2 : -1.5, eR: h ? -0.35 + sin(t * 3.4 + 0.8) * 0.3 : -0.25, zR: h ? -0.1 : -0.2 - (s ? 0 : 0.5 + sin(t * 2.6) * 0.25), aL: h ? -0.1 : s ? -0.25 : -1.5, eL: -0.25, zL: s ? 0.1 : h ? 0.1 : 0.7 + sin(t * 2.6) * 0.25 }); },
  // sitzt im Stapler: linke Hand am Lenkrad, rechte am Lenkrad oder beim Heben am Hebel, sieht beim Rückwärtsfahren über die Schulter
  fahrer(t, A) { const l = clamp(A.lenk || 0, -0.6, 0.6); const h = A.hebel || 0; const r = A.rueck ? 1 : 0; return neu({ hips: 0.94, thL: -1.4, thR: -1.4, knL: 1.3, knR: 1.22, upX: 0.03, upY: r * 0.1, aL: -0.66 - l * 0.22, eL: -0.75 + l * 0.2, zL: 0.02, aR: (-0.66 + l * 0.22) * (1 - h) - 0.3 * h, eR: (-0.75 - l * 0.2) * (1 - h) - 1.15 * h, zR: -0.02 - 0.2 * h, headX: 0.05 + h * 0.06 - (A.hoch || 0) * 0.55, headY: r ? 1.1 : clamp(A.blick || 0, -0.7, 0.7) }); },
};

// ---------------------------------------------------------------- Dinge in der Hand oder am Platz
// bone: 'root' = steht am Platz, sonst Gelenk der Figur (Unterarm zeigt nach −y, Hand bei y ≈ −0,32)

export const T = (g, c) => tint(g, c);
export const BAU = {
  kiste: ['root', () => {
    const g = [T(move(box(0.62, 0.03, 0.42), 0, 0.02, 0), '#2f6ea3'), T(move(box(0.56, 0.14, 0.36), 0, 0.12, 0), '#e8f1f3')];
    for (const s of [-1, 1]) g.push(T(move(box(0.62, 0.22, 0.025), 0, 0.11, s * 0.2), '#2f6ea3'), T(move(box(0.025, 0.22, 0.42), s * 0.3, 0.11, 0), '#2a6293'));
    for (let i = 0; i < 6; i++) g.push(T(move(new THREE.SphereGeometry(0.05, 6, 4).scale(0.7, 0.6, 2.6), -0.22 + i * 0.09, 0.2, (i % 2) * 0.06 - 0.03, 0, (i % 3) * 0.3 - 0.3), i % 2 ? '#8fa3ad' : '#b9c4c9'));
    return mergeGeometries(g).translate(0, 1.02, 0.44); // nicht move(): das wirft die Farben weg
  }],
  karton: ['root', () => mergeGeometries([T(move(box(0.58, 0.4, 0.42), 0, 0.2, 0), '#c49a62'), T(move(box(0.585, 0.403, 0.07), 0, 0.2, 0), '#e2d0a6'), T(move(box(0.16, 0.12, 0.424), 0.16, 0.14, 0), '#f1eee4')]).translate(0, 0.98, 0.44)],
  messer: ['armR', () => mergeGeometries([T(move(box(0.022, 0.12, 0.03), 0, -0.36, 0.02), '#1d1f20'), T(move(box(0.006, 0.22, 0.032), 0, -0.52, 0.02), '#dfe5e8')])],
  besen: ['upper', () => {
    const g = [T(beam([-0.12, 0.42, 0.26], [0.04, -0.86, 0.74], 0.028), '#c79a5c'), T(move(box(0.42, 0.05, 0.08), 0.045, -0.87, 0.75, 0.3), '#7a4b2a'), T(move(box(0.41, 0.07, 0.07), 0.05, -0.92, 0.77, 0.3), '#c23a26')];
    return mergeGeometries(g);
  }],
  netz: ['root', () => mergeGeometries([T(move(box(0.5, 0.42, 0.42), 0, 0.23, -0.06), '#2f6ea3'), T(move(box(0.44, 0.03, 0.36), 0, 0.45, -0.06), '#24557f'), ...[0, 1, 2, 3, 4].map((i) => T(move(new THREE.SphereGeometry(0.05, 8, 6), -0.42 + i * 0.2, 0.09 + (i % 2) * 0.03, 1.02 + (i % 3) * 0.14), i % 2 ? '#e2782a' : '#e8c23a'))])],
  angel: ['root', (o) => {
    const spitze = [0.02, 2.35, 3.0];
    const g = [T(beam([-0.1, 0.92, 0.2], [-0.05, 1.28, 0.8], 0.032), '#2b2320'), T(beam([-0.05, 1.28, 0.8], spitze, 0.014), '#394b57'), T(move(cyl(0.05, 0.05, 0.05, 10), -0.08, 1.02, 0.42, 0, 0, Math.PI / 2), '#8c9196')];
    const w = SEA - o.y; g.push(T(beam(spitze, [0.02, w + 0.05, 4.1], 0.007), '#e8ecee'), T(move(new THREE.SphereGeometry(0.07, 8, 6), 0.02, w + 0.03, 4.1), '#e2402a'));
    return mergeGeometries(g);
  }],
  eimer: ['root', () => mergeGeometries([T(move(cyl(0.16, 0.12, 0.3, 12), 0.62, 0.16, 0.1), '#e9e6dc'), T(move(cyl(0.145, 0.145, 0.02, 12), 0.62, 0.27, 0.1), '#5f8796'), T(move(box(0.36, 0.16, 0.22), 0.72, 0.09, -0.35), '#c23a26'), T(move(box(0.37, 0.03, 0.23), 0.72, 0.18, -0.35), '#8f2b1e')])],
  rolle: ['armR', () => mergeGeometries([T(beam([0, -0.3, 0.01], [0, -0.52, 0.03], 0.022), '#c23a26'), T(beam([0, -0.52, 0.03], [0, -0.6, 0.08], 0.012), '#9aa1a6'), T(move(cyl(0.035, 0.035, 0.2, 10), 0, -0.62, 0.1, 0, 0, Math.PI / 2), '#e9f0ee')])],
  farbe: ['armL', () => mergeGeometries([T(move(cyl(0.1, 0.09, 0.2, 12), 0, -0.52, 0.02), '#8c9196'), T(move(cyl(0.09, 0.09, 0.01, 12), 0, -0.415, 0.02), '#3f8a5c'), T(beam([-0.09, -0.42, 0.02], [0, -0.32, 0.02], 0.008), '#55595c'), T(beam([0.09, -0.42, 0.02], [0, -0.32, 0.02], 0.008), '#55595c')])],
  brett: ['armL', () => mergeGeometries([T(move(box(0.24, 0.33, 0.012), -0.06, -0.36, 0.055), '#8a5f36'), T(move(box(0.2, 0.27, 0.006), -0.06, -0.37, 0.064), '#f4f3ec'), T(move(box(0.09, 0.03, 0.02), -0.06, -0.215, 0.064), '#9aa1a6')])],
  stift: ['armR', () => T(beam([0, -0.33, 0.02], [0.03, -0.43, 0.0], 0.012), '#1f4f8a')],
  funk: ['armR', () => mergeGeometries([T(move(box(0.06, 0.15, 0.036), 0, -0.36, 0.04), '#1d1f20'), T(beam([-0.02, -0.43, 0.04], [-0.02, -0.55, 0.04], 0.012), '#1d1f20'), T(move(box(0.04, 0.03, 0.004), 0, -0.34, 0.06), '#e2782a')])],
  brot: ['armR', () => mergeGeometries([T(move(new THREE.SphereGeometry(0.06, 8, 6).scale(1.5, 0.6, 1), 0, -0.35, 0.09), '#d79a4e'), T(move(new THREE.SphereGeometry(0.06, 8, 5).scale(1.55, 0.35, 1.05), 0, -0.335, 0.075), '#dfe6e4'), T(move(box(0.13, 0.05, 0.1), 0, -0.34, 0.04), '#f3f1ea')])],
  lampe: ['armR', () => mergeGeometries([T(move(cyl(0.022, 0.022, 0.16, 8), 0, -0.38, 0.02), '#1d1f20'), T(move(cyl(0.036, 0.026, 0.05, 10), 0, -0.47, 0.02), '#2b2e30'), T(move(cyl(0.03, 0.03, 0.006, 10), 0, -0.497, 0.02), '#fff3cf')])],
  becher: ['armR', () => mergeGeometries([T(move(cyl(0.04, 0.03, 0.1, 10), 0, -0.34, 0.08, Math.PI / 2), '#f3f1ea'), T(move(cyl(0.043, 0.043, 0.014, 10), 0, -0.34, 0.135, Math.PI / 2), '#4a3323')])],
  brenner: ['armR', () => mergeGeometries([T(beam([0, -0.28, 0.02], [0, -0.42, 0.03], 0.035), '#1d1f20'), T(beam([0, -0.42, 0.03], [0, -0.52, -0.03], 0.018), '#c98a4a')])],
  maske: ['head', () => mergeGeometries([T(move(box(0.3, 0.32, 0.05), 0, -0.01, 0.18), '#23272a'), T(move(box(0.03, 0.3, 0.2), 0.145, 0, 0.09), '#23272a'), T(move(box(0.03, 0.3, 0.2), -0.145, 0, 0.09), '#23272a'), T(move(box(0.17, 0.07, 0.01), 0, 0.05, 0.207), '#1c3a2c'), T(move(box(0.31, 0.03, 0.34), 0, 0.17, 0.02), '#c23a26')])],
};

/** Fischernetz über den Knien des Netzflickers bis auf den Boden (Maschen als Bild mit Löchern). */
function netzTuch(renderer) {
  const bild = canvasTexture(renderer, 128, 128, (g, w) => {
    g.clearRect(0, 0, w, w);
    g.strokeStyle = '#ffffff'; g.lineWidth = 3.4;
    for (let i = -8; i < 17; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 128, 128); g.moveTo(i * 16 + 128, 0); g.lineTo(i * 16, 128); g.stroke(); }
  });
  bild.wrapS = bild.wrapT = THREE.RepeatWrapping;
  // Verlauf von der Hand über Schoß und Knie zum Boden, dort in Falten
  const lauf = [[0.2, 0.86], [0.3, 0.72], [0.42, 0.68], [0.58, 0.63], [0.68, 0.42], [0.74, 0.18], [0.82, 0.07], [0.98, 0.1], [1.12, 0.04], [1.3, 0.08], [1.46, 0.03]];
  const lagen = [];
  for (const [dreh, dy, b0] of [[0, 0, 0.34], [0.16, 0.015, 0.3]]) {
    const n = 9; const g = new THREE.PlaneGeometry(1, 1, n, lauf.length - 1); const p = g.attributes.position; const uv = g.attributes.uv;
    for (let r = 0; r < lauf.length; r++) for (let c = 0; c <= n; c++) {
      const i = r * (n + 1) + c; const u = c / n - 0.5; const [z, y] = lauf[r]; const k = r / (lauf.length - 1);
      const b = b0 + 0.75 * Math.max(0, k - 0.35);
      p.setXYZ(i, u * 2 * b + Math.sin(r * 1.7) * 0.03, y + dy + Math.sin(c * 2.1 + r * 1.3) * 0.022 - (r < 5 ? Math.abs(u) ** 2 * 0.5 : 0), z + Math.sin(c * 1.7) * 0.03 * k * 2);
      uv.setXY(i, u * 2 * b * 2.4, k * 4.4);
    }
    g.computeVertexNormals();
    lagen.push(g.rotateY(dreh));
  }
  const m = new THREE.Mesh(mergeGeometries(lagen), new THREE.MeshStandardMaterial({ map: bild, color: 0x5fae95, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 }));
  m.userData.outdoor = true;
  return m;
}

// ---------------------------------------------------------------- Kleidung

const hose = (c) => ({ type: 'pants', color: c });
const st = (c = '#2a2c2e') => ({ type: 'boots', color: c, sole: '#17181a' });
const haar = (style, color) => ({ style, color });
/** Bausteine für Kleidung: m/f = Figur aus Grundform und Abweichungen */
export const KLEID = {
  hose, st, haar,
  m: (o) => buildTemplate({ body: 'm', height: 1, skin: '#d9a47c', hair: haar('short', '#2b1d14'), beard: null, shoes: st(), bottom: hose('#2d3440'), ...o }),
  f: (o) => KLEID.m({ body: 'f', height: 0.95, ...o }),
};

// ---------------------------------------------------------------- Plätze besetzen

export class Ortsleben {
  /** teile: scene, renderer, world, npcs, player, camera, dayNight …; orte: Liste der Plätze, look: () => Kleidung, Y: Bodenhöhe */
  constructor(teile, { orte, look, Y }) {
    Object.assign(this, teile);
    this.LOOK = look;
    this.look = null;       // Kleidung erst bauen, wenn der Spieler hinkommt
    this.geo = {};
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.02 });
    this.frustum = new THREE.Frustum();
    this.m = new THREE.Matrix4();
    this.orte = orte.map((o) => ({ ...o, y: o.y ?? Y, npc: null, dinge: [], sperre: 0, dabei: Math.random() < 0.9 || !!o.wichtig }));
    this.tick = 0;
    this.da = false;        // Spieler in der Nähe
    this.neu = 0;
    this.t = 0;
  }

  sieht(cam) {
    this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.m);
  }

  verborgen(x, y, z) { return !this.frustum.intersectsSphere(_s.set(_v.set(x, y + 1, z), 1.4)); }

  /** Auf dem Weg hierher schon Kleidung und Sachen bauen, je Aufruf ein Stück: sonst ruckelt es beim Ankommen. */
  vorbau() {
    if (this.fertig || (this.bild = (this.bild || 0) + 1) % 4) return;
    const L = this.look ||= this.LOOK();
    for (const k in L) if (typeof L[k] === 'function') { L[k] = L[k](); return; }
    for (const k in L) if (L[k].fernDa && !L[k].fernDa()) { L[k].fern(); return; }
    for (const o of this.orte) for (const n of [...(o.ding || []), ...(o.traegt ? [o.traegt] : [])]) { const k = this.schluessel(n, o); if (!this.geo[k]) { this.geo[k] = BAU[n][1](o); return; } }
    this.fertig = true;
  }

  schluessel(name, o) { return name === 'angel' ? name + Math.round(o.y * 10) : name; }

  ding(name, o) {
    const [bone, bau] = BAU[name];
    const key = this.schluessel(name, o);
    const geo = this.geo[key] || (this.geo[key] = bau(o));
    const m = new THREE.Mesh(geo, this.mat);
    m.userData.outdoor = true;
    m.castShadow = bone === 'root';
    return [m, bone];
  }

  besetze(o) {
    this.look ||= this.LOOK();
    let tpl = null;
    if (o.wer) { const L = this.look[o.wer]; tpl = typeof L === 'function' ? (this.look[o.wer] = L()) : L; }
    const start = o.weg ? o.start || pick(o.weg) : [o.x, o.z];
    const act = { kind: o.art || 'job', ph: rnd(0, 40) };
    if (o.fn) act.fn = POSE[o.fn];
    if (o.weg) {
      Object.assign(act, { path: o.weg, i: o.weg.indexOf(start), pause: 0, next: false, free: !o.traegt, v: o.v, y: o.hoch ? o.y : undefined });
      if (act.i === 0) { act.pause = 0.5; }
      act.back = act.i > 0 && Math.random() < 0.5;
      if (act.i > 0 && act.i < o.weg.length - 1) act.i += act.back ? -1 : 1;
    } else if (!o.art && o.fn !== 'fahrer') act.home = [o.x, o.z];
    const n = this.npcs.place(start[0], start[1], o.h ?? 0, act, tpl);
    n.obj.position.y = o.y;
    n.umb = 0;
    n.heim = o;
    o.npc = n;
    o.akt = act;
    o.zurueck = 0;
    o.dinge = [];
    for (const name of [...(o.ding || []), ...(o.traegt ? [o.traegt] : [])]) {
      const [m, bone] = this.ding(name, o);
      const ziel = bone === 'root' ? n.obj : bone === 'armL' || bone === 'armR' ? n.rig[bone].elbow : n.rig[bone];
      const fest = bone === 'root' && !o.weg; // steht am Boden und bleibt dort, auch wenn die Figur wegläuft
      if (fest) { this.scene.add(m); m.position.set(o.x, o.y, o.z); m.rotation.y = n.heading; } else ziel.add(m);
      o.dinge.push({ m, name, fest });
      if (name === o.traegt) { m.visible = false; o.kiste = m; }
      if (name === 'netz') m.add(this.tuch ||= netzTuch(this.renderer));
      if (name === 'angel') { o.angel = m; m.rotation.order = 'YXZ'; }
    }
  }

  /** Platz freigeben. gehen = Figur entfernen, sonst läuft sie als Passant weiter. */
  raeume(o, gehen) {
    const n = o.npc;
    o.npc = null;
    for (const d of o.dinge) d.m.removeFromParent();
    o.dinge = [];
    o.kiste = o.angel = null;
    if (!n || n.gone) return;
    n.staff = false;
    n.heim = null;
    if (gehen && !n.dead) this.npcs.remove(n);
  }

  dienst(o) {
    const h = this.dayNight.hour;
    if (o.von < o.bis ? h < o.von || h >= o.bis : h < o.von && h >= o.bis) return false;
    if (!o.dabei) return false;
    if (!o.nass && (this.npcs.acts.rain || 0) > 0.22) return false;
    if (!o.wichtig && this.npcs.base < 0.3) return false; // Einstellung „wenig Passanten“
    return true;
  }

  plaetze(pp, cam) {
    this.sieht(cam);
    let bau = this.neu < 1.5 ? 40 : 2; // beim Ankommen alle, danach höchstens zwei je Runde
    for (const o of this.orte) {
      const n = o.npc;
      if (!n && o.weg) o.start = pick(o.weg); // irgendwo auf dem Weg anfangen
      const x = n ? n.obj.position.x : o.weg ? o.start[0] : o.x;
      const z = n ? n.obj.position.z : o.weg ? o.start[1] : o.z;
      const d = Math.hypot(x - pp.x, z - pp.z);
      if (n) {
        if (n.gone || n.dead) { this.raeume(o, false); o.sperre = rnd(60, 140); continue; }
        this.heimweg(o, n, x, z);
        if (d > (o.hin ? o.hin + 18 : WEG) || (!this.dienst(o) && (this.verborgen(x, o.y, z) || d > 70))) this.raeume(o, true);
        continue;
      }
      if (o.sperre > 0) { o.sperre -= 0.5; continue; }
      if (bau <= 0 || d > (o.hin || HIN) || !this.dienst(o)) continue;
      if (this.neu > 1.5 && d < 55 && !this.verborgen(x, o.y, z)) continue;
      if (this.neu > 1.5 && d < 6) continue;
      this.besetze(o);
      bau--;
    }
  }

  /** Nach einem Schreck: kurz stehen, dann zurück an den Platz (alle 0,5 s). */
  heimweg(o, n, x, z) {
    if (n.state === 'act' || n.state === 'rag' || n.state === 'flee') { if (n.state !== 'act') o.zurueck = 0; return; }
    o.zurueck += 0.5;
    if (n.state === 'idle') {
      if (o.zurueck < (o.kurz ? 2 : 7)) return;
      if (o.weg) { // der nächste Punkt auf dem Weg
        let best = Infinity;
        o.weg.forEach(([wx, wz], i) => { const d = Math.hypot(wx - x, wz - z); if (d < best) { best = d; o.wi = i; } });
      }
      const [hx, hz] = this.platz(o);
      n.via = null;
      n.route = null;
      n.tx = hx + (hx - x) * 0.2; // knapp dahinter, angekommen wird vorher
      n.tz = hz + (hz - z) * 0.2;
      n.state = 'walk';
    } else if (o.zurueck > 34 && (this.verborgen(x, o.y, z) || o.zurueck > 80)) this.zurueck(o, n);
  }

  /** Wohin eine Figur nach einem Schreck zurückkehrt */
  platz(o) { return o.weg ? o.weg[o.wi || 0] : [o.x, o.z]; }

  /** Wieder an die Arbeit. */
  zurueck(o, n) {
    const [hx, hz] = this.platz(o);
    n.state = 'act';
    n.act = o.akt;
    n.act.t = 1e9;
    n.panic = false;
    n.curSpeed = 0;
    n.route = null;
    n.via = null;
    if (o.weg) { const i = o.wi || 0; const back = i === o.weg.length - 1; Object.assign(n.act, { i: back ? i - 1 : i + 1, back, pause: 0, next: false }); }
    o.kurz = false; o.wi = 0;
    n.heading = o.h ?? n.heading;
    n.obj.position.set(hx, o.y, hz);
    o.zurueck = 0;
    for (const q of o.dinge) q.m.visible = q.name !== o.traegt;
  }

  /** Sachen in der Hand zeigen oder verstecken */
  zeig(o, an) { for (const q of o.dinge) if (!q.fest) q.m.visible = an; }

  /** Je Bild: Blick zum Spieler, Gruß, Kiste, Angel, Schreck und Rückkehr */
  figuren(dt, pp) {
    for (const o of this.orte) {
      const n = o.npc;
      if (!n) continue;
      const A = n.act;
      this.mit?.(o, n);
      if (n.state === 'flee' && o.bleibt && o.weg) { // auf der Rampe: stehen bleiben, dann weiter
        n.state = 'act';
        n.act = o.akt;
        n.panic = false;
        n.curSpeed = 0;
        Object.assign(n.act, { t: 1e9, next: n.act.back, pause: rnd(4, 7) });
        continue;
      }
      if (n.state === 'flee' && o.bleibt) { // Deck oder Kabine: ducken statt weglaufen
        this.zurueck(o, n);
        n.act.fn = POSE.ducken;
        n.act.duck = rnd(6, 11);
        this.zeig(o, false);
        continue;
      }
      if (n.state === 'walk') {
        const [hx, hz] = this.platz(o);
        if (Math.hypot(n.obj.position.x - hx, n.obj.position.z - hz) < 0.7) this.zurueck(o, n);
        continue;
      }
      if (n.state !== 'act' || !A) { // getroffen oder auf der Flucht: Sachen fallen lassen
        this.zeig(o, false);
        continue;
      }
      if (A.duck > 0) {
        A.duck -= dt;
        if (A.duck <= 0) { A.fn = POSE[o.fn]; this.zeig(o, true); }
        continue;
      }
      if (o.kiste) o.kiste.visible = !!A.carry && (A.ck || 0) > 0.4;
      if (o.angel) o.angel.rotation.x = -(A.zug || 0) * 0.12 + Math.sin(this.t * 0.9 + o.x) * 0.012;
      if (A.wink > 0) A.wink -= dt;
      if (o.gruss) {
        const dx = pp.x - o.x;
        const dz = pp.z - o.z;
        const l = Math.hypot(dx, dz);
        let w = null;
        if (l < 7 && Math.abs(pp.y - o.y) < 2) {
          w = Math.atan2(dx, dz) - n.heading;
          w = Math.atan2(Math.sin(w), Math.cos(w));
          if (Math.abs(w) > 1.25) w = null;
        }
        A.look = w;
        o.gr = (o.gr ?? 0) - dt;
        if (w !== null && l < 6 && o.gr <= 0) { o.gr = 45; A.wink = 1.9; }
      }
    }
  }
}

const _v = new THREE.Vector3();
const _s = { set(c, r) { this.center = c; this.radius = r; return this; }, center: null, radius: 1 };
