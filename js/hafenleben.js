import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildTemplate } from './character.js';
import { box, cyl, tint, beam, at as move } from './carkit.js';
import { KAI } from './city/harbor.js';
import { DECK } from './city/schiff.js';
import { SEA } from './city/plan.js';
import { STEG } from './city/fischerei.js';
import { SCHIFF, TOR } from './city/hafenplan.js';
import { TANK } from './city/tanklager.js';
import { canvasTexture, glowTexture } from './textures.js';
import { Moewen } from './moewen.js';
import { SITZ, Stapler } from './stapler.js';
import { Heber, SITZ as HSITZ } from './heber.js';
import { Hafenfahrzeuge } from './hafenfahrzeuge.js';

// Leben am Hafen: Verkäufer an den Ständen, Arbeiter in der Halle und im Terminal, Besatzung auf dem
// Frachter, in der Lagerhalle, am alten Kran und im Tanklager, Angler und Besucher – jeder mit festem Platz
// und eigener Arbeitszeit. Dazu Möwen, zwei fahrende Gabelstapler, Schweißfunken, Hafenlichter und die Geräuschquellen (ambience.js).
// Gerechnet wird nur, wenn der Spieler in der Nähe ist; Figuren kommen und gehen außer Sicht.

const Y = KAI;
const FLAECHE = [[556, 300, 712, 506], [519, 338, 604, 512], [544, 512, 576, 566]]; // Hafengelände (x0, z0, x1, z1)
const HIN = 82;          // so nah werden Plätze besetzt
const WEG = 105;         // so weit weg werden sie geräumt
const MITTE = [632, 356];
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const N = 0;             // Blickrichtungen: +z, −z, +x, −x
const S = Math.PI;
const O = Math.PI / 2;
const W = -Math.PI / 2;
const { sin, max } = Math;

// ---------------------------------------------------------------- Bewegungen
// Jede Funktion füllt P (nur genannte Winkel gelten); t läuft je Figur mit eigenem Versatz.

const P = {};
const neu = (o) => { for (const k in P) P[k] = undefined; return Object.assign(P, o); };
const POSE = {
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

const T = (g, c) => tint(g, c);
const BAU = {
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

// ---------------------------------------------------------------- Plätze

const ux = (u) => SCHIFF.x + u; // Schiffsmaße wie in city/schiff.js
const vz = (v) => SCHIFF.z + v;
const BRUECKE = DECK + 3 * 2.8;
/**
 * wer: Kleidung (LOOK), fn: Bewegung, ding: Dinge, von/bis: Uhrzeit, nass: bleibt auch bei Regen,
 * bleibt: duckt sich bei Gefahr, statt wegzulaufen (Deck, Kabine), wichtig: auch bei wenig eingestellten Passanten, y: Boden, falls nicht die Kaihöhe
 */
const ORTE = [
  // Fischmarkt
  { x: 645.2, z: 306.48, h: N, wer: 'fisch1', fn: 'verkauf', von: 5.5, bis: 19, nass: 1, wichtig: 1, gruss: 1 },
  { x: 650.2, z: 306.48, h: N, wer: 'fisch2', fn: 'verkauf', von: 6, bis: 19, nass: 1, wichtig: 1, gruss: 1 },
  { x: 655.2, z: 306.48, h: N, wer: 'rauch', fn: 'verkauf', von: 6, bis: 19.5, nass: 1, gruss: 1 },
  { x: 646.6, z: 314.82, h: S, wer: 'obst', fn: 'verkauf', von: 6, bis: 19, nass: 1, gruss: 1 },
  { x: 651.6, z: 314.82, h: S, wer: 'blumen', fn: 'verkauf', von: 7, bis: 18.5, nass: 1, gruss: 1 },
  { x: 661.6, z: 307.42, h: N, y: Y + 0.13, bleibt: 1, wer: 'imbiss', fn: 'verkauf', von: 8, bis: 23, nass: 1, wichtig: 1, gruss: 1 },
  // Gäste an den Tischen
  { x: 657.1, z: 315.12, h: S, art: 'sit', fn: 'essen', ding: ['brot'], von: 10, bis: 21 },
  { x: 661.9, z: 313.68, h: N, art: 'sit', fn: 'essen', ding: ['brot'], von: 11, bis: 21.5 },
  { x: 664.8, z: 315.12, h: S, art: 'sit', fn: 'kaffee', ding: ['becher'], von: 8, bis: 19 },
  { x: 662.75, z: 311.65, h: S - 0.85, fn: 'essen', ding: ['brot'], von: 10.5, bis: 22 },
  { x: 661.75, z: 310.75, h: 0.75, fn: 'kaffee', ding: ['becher'], von: 9, bis: 22 },
  // Besucher schlendern über den Markt
  { art: 'work', weg: [[607, 318.5], [630, 319.6], [640.3, 318.4], [640.6, 311.7], [644.8, 311.7], [646, 310.4, 7], [650.4, 310.4, 6], [655.4, 309.8, 8], [655.4, 312.6], [655.4, 317.8], [657, 320.8], [676, 321, 9]], v: 0.95, von: 7, bis: 21 },
  { art: 'work', weg: [[672, 321.8, 8], [648, 321.6, 5], [644.1, 318.4], [644.1, 312.6], [646.5, 310.7, 6], [653.2, 310.8, 9]], v: 0.85, von: 8, bis: 20 },
  // Fischhalle
  { x: 619.15, z: 306.22, h: S, y: Y + 0.03, wer: 'schuerze1', fn: 'filet', ding: ['messer'], von: 4.5, bis: 15, nass: 1 },
  { x: 620.7, z: 306.22, h: S, y: Y + 0.03, wer: 'schuerze2', fn: 'filet', ding: ['messer'], von: 5, bis: 14, nass: 1 },
  { art: 'work', weg: [[624.6, 322.6], [624.6, 312.7]], traegt: 'kiste', wer: 'fischer1', von: 4.5, bis: 17, nass: 1 },
  { x: 618.3, z: 312.1, h: 2.4, y: Y + 0.03, wer: 'fischer2', fn: 'fegen', ding: ['besen'], von: 12, bis: 20, nass: 1 },
  // Arbeit am Becken und am Boot
  { x: 610.0, z: 307.9, h: W, wer: 'maler', fn: 'streichen', ding: ['rolle', 'farbe'], von: 8, bis: 17.5 },
  { x: 620.3, z: 324.3, h: 0.35, art: 'sit', wer: 'fischer3', fn: 'netz', ding: ['netz'], von: 7, bis: 18 },
  { x: 666.5, z: 303.72, h: S, wer: 'angler', fn: 'angeln', ding: ['angel', 'eimer'], von: 5.5, bis: 22 },
  // Fischer an Bord: boot = Name, p = Platz auf dem Boot (x nach links, y über dem Wasser, z zum Bug), h = Blick zum Bug (0)
  { boot: 'MÖWE', p: [1.08, 0.72, -3.2], h: -0.9, art: 'sit', wer: 'fischer3', fn: 'netz', ding: ['netz'], von: 6, bis: 19, wichtig: 1 },
  { boot: 'KLABAUTER', p: [0.25, 0.8, 1.75], h: -2.2, wer: 'fischer1', fn: 'fegen', ding: ['besen'], von: 7, bis: 20, wichtig: 1 },
  { boot: 'NORDWIND', p: [0.62, 0.8, 0.1], h: O, wer: 'fischer2', fn: 'filet', von: 5, bis: 17, nass: 1 },
  { boot: 'NORDWIND', p: [0.36, 0.84, -2.58], h: 0, wer: 'matrose', fn: 'steuer', von: 5, bis: 22, nass: 1 },
  { boot: 'FLUNDER', p: [-1.2, 0.72, -3.0], h: -2.0, wer: 'fischer2', fn: 'kaffee', ding: ['becher'], von: 6, bis: 21 },
  { boot: 'SONNTAG', p: [0.5, 0.42, -3.42], h: 0, art: 'sit', fn: 'kaffee', ding: ['becher'], von: 9, bis: 20.5 },
  { x: 623.0, z: STEG.treppe - 7.7, h: S, y: STEG.y, bleibt: 1, fn: 'angeln', ding: ['angel', 'eimer'], von: 6, bis: 12 },
  // Terminal
  { x: 561.9, z: TOR.z, h: W, y: Y + 0.16, bleibt: 1, wer: 'pfoertner', fn: 'kaffee', ding: ['becher'], von: 0, bis: 24, nass: 1, wichtig: 1 },
  { x: 569.32, z: 449.6, h: O, wer: 'schweisser', fn: 'schweissen', ding: ['maske', 'brenner'], von: 7, bis: 23, id: 'schweisser', nass: 1 },
  { x: 603.2, z: 477.0, h: -2.2, wer: 'chef', fn: 'liste', ding: ['brett', 'stift'], von: 6, bis: 22, nass: 1, wichtig: 1 },
  { x: 634.0, z: 476.6, h: -2.6, wer: 'dock1', fn: 'funk', ding: ['funk'], von: 6, bis: 23, nass: 1 },
  { x: 596.5, z: 360.5, bleibt: 1, wer: 'dock2', fn: 'fahrer', id: 'fahrer', von: 6, bis: 21.5, nass: 1, wichtig: 1 },
  { x: 597, z: 496.6, bleibt: 1, wer: 'dock1', fn: 'fahrer', id: 'fahrer3', von: 6, bis: 21.5, nass: 1, wichtig: 1 },
  { x: 639.2, z: 477.6, h: 2.2, wer: 'dock3', fn: 'liste', ding: ['brett', 'stift'], von: 7, bis: 19 },
  { art: 'work', weg: [[598, 428, 5], [598, 466], [600.6, 487.4, 4], [622.6, 488.6], [629.6, 488.2, 7]], v: 0.9, wer: 'pfoertner', ding: ['lampe'], von: 21.5, bis: 5.8, id: 'wache', nass: 1, wichtig: 1 },
  // Lagerhalle: Büro, Regale, Rampe, Stapler
  { x: 559.3, z: 355, h: W, y: Y + 0.03, art: 'sit', wer: 'buero', fn: 'tippen', von: 6.5, bis: 18.5, nass: 1, wichtig: 1 },
  { x: 544.8, z: 377, h: W, y: Y + 0.03, wer: 'lager1', fn: 'liste', ding: ['brett', 'stift'], von: 6, bis: 21, nass: 1, wichtig: 1 },
  { art: 'work', weg: [[568.4, 373.1], [559.4, 372.3]], y: Y + 1.12, hoch: 1, bleibt: 1, traegt: 'karton', wer: 'lager2', von: 6, bis: 20, nass: 1, wichtig: 1 },
  { x: 558.9, z: 379.4, h: 0.6, y: Y + 1.12, bleibt: 1, wer: 'lager3', fn: 'fegen', ding: ['besen'], von: 15, bis: 22, nass: 1 },
  { x: 550.3, z: 371, y: Y + 0.03, bleibt: 1, wer: 'lager4', fn: 'fahrer', id: 'fahrer2', von: 6, bis: 21.5, nass: 1, wichtig: 1 },
  { art: 'work', weg: [[553, 399, 5], [553, 374, 6], [553, 348], [567.5, 346.4, 3], [570.5, 366, 4]], v: 0.9, wer: 'pfoertner', ding: ['lampe'], von: 21.8, bis: 5.6, id: 'wache2', nass: 1, wichtig: 1 },
  // Mittelpier: Drehkran, Stückgut, Angler und Besucher
  { x: 639.9, z: 400.6, h: O - 0.2, y: Y + 17.2, bleibt: 1, wer: 'kranmann', fn: 'lehnen', von: 7, bis: 20 },
  { x: 643.8, z: 407, h: -2.4, wer: 'dock1', fn: 'einweisen', von: 7, bis: 18.5, nass: 1, wichtig: 1 },
  { x: 617.2, z: 388.9, h: O - 0.3, wer: 'dock3', fn: 'liste', ding: ['brett', 'stift'], von: 6.5, bis: 18 },
  { x: 667.2, z: 401.6, h: O, wer: 'angler', fn: 'angeln', ding: ['angel', 'eimer'], von: 5, bis: 21.5, wichtig: 1 },
  { x: 667.2, z: 406.8, h: O, fn: 'angeln', ding: ['angel', 'eimer'], von: 14, bis: 22 },
  { x: 646.6, z: 418.6, h: 0.15, fn: 'kaffee', ding: ['becher'], von: 9, bis: 21 },
  { x: 647.6, z: 418.7, h: -0.3, fn: 'schauen', von: 9, bis: 21 },
  { art: 'work', weg: [[605, 399.6], [630, 401.4], [658, 401.4], [664.2, 403.8, 9], [656, 396.2], [612, 396.2, 4]], v: 0.9, von: 8, bis: 20.5 },
  // Tanklager
  { x: 540.2, z: 484.45, h: N, y: Y + 0.02, wer: 'tank1', fn: 'liste', ding: ['brett', 'stift'], von: 6, bis: 20, nass: 1, wichtig: 1 },
  { x: TANK.x + 2.6, z: TANK.z + 3.4, h: 0.9, dach: 1, bleibt: 1, wer: 'tank2', fn: 'funk', ding: ['funk'], von: 8, bis: 18 },
  { x: 547.6, z: 449.8, h: -2.2, wer: 'lkw', fn: 'kaffee', ding: ['becher'], von: 5, bis: 22, nass: 1 },
  // Strandweg
  { art: 'work', weg: [[549.6, 515], [550.6, 530], [554, 543], [560.5, 556, 7], [566.4, 566, 9]], v: 0.95, von: 7, bis: 20.5 },
  { art: 'work', weg: [[552, 514], [551.8, 530], [555.2, 543], [561.6, 555.6], [568, 567, 3]], v: 2.7, wer: 'jogger', von: 6, bis: 20 },
  // Frachter
  { x: ux(-28.05), z: vz(0), h: O, y: BRUECKE + 0.04, bleibt: 1, wer: 'kapitaen', fn: 'steuer', von: 5, bis: 23.5, nass: 1, wichtig: 1 },
  { x: ux(8), z: vz(-7.35), h: S, y: DECK, bleibt: 1, wer: 'matrose', fn: 'lehnen', von: 7, bis: 22 },
];

const LOOK = () => {
  const hose = (c) => ({ type: 'pants', color: c });
  const st = (c = '#2a2c2e') => ({ type: 'boots', color: c, sole: '#17181a' });
  const haar = (style, color) => ({ style, color });
  const m = (o) => buildTemplate({ body: 'm', height: 1, skin: '#d9a47c', hair: haar('short', '#2b1d14'), beard: null, shoes: st(), bottom: hose('#2d3440'), ...o });
  const f = (o) => m({ body: 'f', height: 0.95, ...o });
  const WARN = '#e8641e';
  const GELB = '#d8dc2c';
  const gummi = '#e0b32a';
  return {
    fisch1: () => m({ height: 1.02, hair: haar('short', '#8a8580'), beard: { style: 'full', color: '#9a958e' }, top: { type: 'stripe', color: '#f1eee4', color2: '#24507a' }, extras: { apron: '#e9ecea', cap: '#1f3f63' } }),
    fisch2: () => f({ skin: '#c98f66', hair: haar('ponytail', '#5a2f1a'), top: { type: 'longsleeve', color: '#4f7f94', color2: '#4f7f94' }, extras: { apron: '#e4602c' } }),
    rauch: () => m({ skin: '#a86f4a', height: 0.98, hair: haar('bald', '#1a120c'), beard: { style: 'full', color: '#1f1712' }, top: { type: 'tee', color: '#7a3b2c', color2: '#7a3b2c' }, extras: { apron: '#3a2f28' } }),
    obst: () => f({ height: 0.93, hair: haar('bun', '#b9b4aa'), top: { type: 'blouse', color: '#c9584a', color2: '#f0e6d2' }, bottom: hose('#4a4338'), extras: { apron: '#3f7a4c' } }),
    blumen: () => f({ skin: '#8d5a3a', hair: haar('curly', '#1b120c'), top: { type: 'tee', color: '#e8b8c4', color2: '#e8b8c4' }, extras: { apron: '#4c6f5a' } }),
    imbiss: () => m({ height: 1.0, skin: '#e0b08a', hair: haar('messy', '#a5622c'), beard: { style: 'short', color: '#a5622c' }, top: { type: 'tee', color: '#f3f1ea', color2: '#f3f1ea' }, extras: { apron: '#c4412f', cap: '#c4412f' } }),
    schuerze1: () => m({ top: { type: 'longsleeve', color: '#3c5a70', color2: '#3c5a70' }, shoes: st('#e9e6dc'), extras: { apron: '#e8ecee', cap: '#e8ecee' } }),
    schuerze2: () => f({ skin: '#b87b52', top: { type: 'longsleeve', color: '#5a6f5a', color2: '#5a6f5a' }, shoes: st('#e9e6dc'), hair: haar('bun', '#2b1d14'), extras: { apron: '#e8ecee', cap: '#e8ecee' } }),
    fischer1: () => m({ height: 1.04, beard: { style: 'full', color: '#6b4326' }, hair: haar('messy', '#6b4326'), top: { type: 'longsleeve', color: gummi, color2: gummi }, bottom: hose(gummi), shoes: st('#2f5a44') }),
    fischer2: () => m({ skin: '#9a6440', top: { type: 'hoodie', color: '#3b5f78', color2: '#3b5f78' }, bottom: hose('#2f4a3c'), shoes: st('#2f5a44'), extras: { cap: '#c9a23a' } }),
    fischer3: () => m({ height: 0.98, skin: '#c99069', hair: haar('short', '#c9c4bb'), beard: { style: 'full', color: '#d6d2c9' }, top: { type: 'longsleeve', color: '#2c4258', color2: '#2c4258' }, bottom: hose('#5a5348'), extras: { cap: '#22303c' } }),
    maler: () => m({ top: { type: 'tee', color: '#f1efe8', color2: '#f1efe8' }, bottom: hose('#e3dfd3'), hair: haar('curly', '#3a2417'), extras: { cap: '#e9e6dc' } }),
    angler: () => m({ height: 0.99, skin: '#d1a07c', hair: haar('short', '#77716a'), top: { type: 'fieldjacket', color: '#c9c2ae', jacket: '#5f6b4a', jacketDark: '#454f36' }, bottom: hose('#5c4f3a'), extras: { cap: '#6f6a4c' } }),
    pfoertner: () => m({ top: { type: 'longsleeve', color: '#25405e', color2: '#25405e' }, hair: haar('short', '#6e6862'), extras: { cap: '#1c3049' } }),
    schweisser: () => m({ top: { type: 'longsleeve', color: '#47525c', color2: '#47525c' }, bottom: hose('#3b444c'), extras: { apron: '#6d4a2c' } }),
    chef: () => f({ height: 0.98, hair: haar('ponytail', '#c9a062'), top: { type: 'longsleeve', color: '#2f3f52', color2: '#2f3f52' }, extras: { vest: WARN, helm: '#f3f3ee' } }),
    dock1: () => m({ skin: '#8d5a3a', height: 1.04, top: { type: 'longsleeve', color: '#2f3b46', color2: '#2f3b46' }, extras: { vest: GELB, helm: '#e0a81c' } }),
    dock2: () => m({ skin: '#d9a47c', beard: { style: 'short', color: '#2b1d14' }, top: { type: 'longsleeve', color: '#3d4a3f', color2: '#3d4a3f' }, extras: { vest: WARN, helm: '#e0a81c' } }),
    dock3: () => f({ height: 0.96, skin: '#c98f66', hair: haar('bun', '#2b1d14'), top: { type: 'longsleeve', color: '#39454f', color2: '#39454f' }, extras: { vest: GELB, helm: '#f3f3ee' } }),
    buero: () => f({ height: 0.96, hair: haar('curly', '#6b4326'), top: { type: 'blouse', color: '#5b7f8c', color2: '#e9e6dc' }, bottom: hose('#2a3340'), shoes: st('#3a2f28') }),
    lager1: () => m({ skin: '#a86f4a', height: 1.01, hair: haar('buzz', '#1b120c'), beard: { style: 'short', color: '#1b120c' }, top: { type: 'tee', color: '#2f5f92', color2: '#2f5f92' }, extras: { vest: WARN } }),
    lager2: () => m({ height: 1.03, hair: haar('messy', '#a5622c'), top: { type: 'tee', color: '#4a5257', color2: '#4a5257' }, extras: { vest: GELB } }),
    lager3: () => m({ height: 0.97, skin: '#d9a47c', hair: haar('short', '#8a8580'), top: { type: 'longsleeve', color: '#2f5f92', color2: '#2f5f92' }, extras: { cap: '#2f5f92' } }),
    lager4: () => f({ height: 0.97, hair: haar('ponytail', '#1b120c'), skin: '#c08a63', top: { type: 'longsleeve', color: '#2f5f92', color2: '#2f5f92' }, extras: { vest: WARN, helm: '#f3f3ee' } }),
    kranmann: () => m({ height: 0.99, hair: haar('short', '#9a958e'), beard: { style: 'full', color: '#b9b4aa' }, top: { type: 'longsleeve', color: '#5a6f5a', color2: '#5a6f5a' }, bottom: hose('#3b444c'), extras: { helm: '#2f6d96' } }),
    tank1: () => m({ skin: '#8d5a3a', top: { type: 'longsleeve', color: '#2d6a78', color2: '#2d6a78' }, bottom: hose('#2d6a78'), extras: { helm: '#f3f3ee' } }),
    tank2: () => f({ hair: haar('ponytail', '#5a2f1a'), top: { type: 'longsleeve', color: '#2d6a78', color2: '#2d6a78' }, bottom: hose('#2d6a78'), extras: { vest: GELB, helm: '#e0a81c' } }),
    lkw: () => m({ height: 1.02, hair: haar('bald', '#1a120c'), beard: { style: 'full', color: '#6b4326' }, top: { type: 'stripe', color: '#8f3f32', color2: '#2a2c2e' }, bottom: hose('#3d5470'), extras: { cap: '#2a2c2e' } }),
    jogger: () => f({ height: 0.97, hair: haar('ponytail', '#c9a062'), top: { type: 'tee', color: '#d8465a', color2: '#d8465a' }, bottom: hose('#22262c'), shoes: { type: 'boots', color: '#f1eee4', sole: '#d8465a' } }),
    kapitaen: () => f({ height: 0.99, skin: '#a86f4a', hair: haar('bun', '#1b120c'), top: { type: 'longsleeve', color: '#f3f2ec', color2: '#f3f2ec' }, bottom: hose('#17202c'), extras: { cap: '#17202c' } }),
    matrose: () => m({ top: { type: 'tee', color: '#2f5f86', color2: '#2f5f86' }, bottom: hose('#e8641e'), hair: haar('buzz', '#1b120c'), skin: '#c08a63' }),
  };
};

/** Möwenplätze am Boden und auf Dächern (Poller und Pfähle kommen aus dem Hafenbau). */
const BODEN = [[609.5, 321, 1], [615, 320, 1], [630, 321.5, 1], [636.5, 318.5, 1], [641, 322.5, 1], [648, 319.5, 1], [652.2, 311, 1], [668.5, 318.8, 1], [671, 313.5, 1], [659.6, 312.6, 1], [606.5, 311, 1], [675, 325, 1]];

export class HafenLeben {
  constructor({ scene, renderer, world, npcs, player, camera, dayNight, dots, ambience, fx, carCtl, traffic }) {
    Object.assign(this, { scene, renderer, world, npcs, player, camera, dayNight, dots, ambience, fx, carCtl, traffic });
    this.look = null;       // Kleidung erst bauen, wenn der Spieler zum Hafen kommt
    this.geo = {};
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.02 });
    this.frustum = new THREE.Frustum();
    this.m = new THREE.Matrix4();
    this.orte = ORTE.map((o) => ({ ...o, y: o.y ?? Y, npc: null, dinge: [], sperre: 0, dabei: Math.random() < 0.9 || !!o.wichtig }));
    this.tick = 0;
    this.da = false;        // Spieler in der Nähe
    this.neu = 0;
    this.t = 0;
    this.lichtbogen = 0;
    this.stoer = [];
    const E = world.liveSpots;
    const feuer = E.feuer;
    const dach = [];
    for (const x of [615, 619.5, 628, 634]) dach.push([x, this.first(x, 309.6), 309.6]);
    dach.push([673.4, this.first(673.4, 307.7), 307.7], [660.4, this.first(660.4, 306.7), 306.7]);
    this.moewen = new Moewen(scene, [...(E.moewen || []), ...dach.filter((d) => d[1] > Y + 1), ...BODEN.map(([x, z]) => [x, Y, z, true])], MITTE);
    this.moewen.onFlug = (x, y, z) => { ambience.laut?.('fluegel', x, y, z, 45); if (Math.random() < 0.6) ambience.laut?.('moewe', x, y, z, 90); };
    for (const o of this.orte) if (o.dach) o.y = this.first(o.x, o.z);
    this.boote = E.sights?.boote;
    this.orte = this.orte.filter((o) => {
      if (!o.boot) return true;
      const b = o.B = this.boote?.alle.find((q) => q.name === o.boot);
      if (!b) return false;
      const c = Math.cos(b.h);
      const s = Math.sin(b.h);
      return Object.assign(o, { x: b.x + o.p[0] * c + o.p[2] * s, y: SEA + o.p[1], z: b.z - o.p[0] * s + o.p[2] * c, h: b.h + o.h, bleibt: 1 });
    });
    // Stapler am Terminal und in der Lagerhalle, jeder mit Fahrer und Motorgeräusch
    const wagen = (fahrer, opt) => {
      const s = new Stapler({ scene, world, Y, ...opt });
      s.onHupe = () => ambience.laut?.('hupe', s.x, Y + 1, s.z, 60);
      s.piep = 0;
      s.fahrer = this.orte.find((o) => o.id === fahrer);
      s.motor = { x: 0, y: Y + 1, z: 0, r: 38, f: 210, q: 1.6, am: 0.25, hz: 17, v: 0, on: () => s.an };
      s.leute = [];
      return s;
    };
    this.stapler = wagen('fahrer', { reihe: 594.3, platz: [350, 360.5, 377.5], kabine: true, lack: '#cf5a1c' });
    this.stapler2 = wagen('fahrer2', { reihe: 548.6, platz: [362.2, 371, 380], Y: Y + 0.03, ruhe: 12 });
    this.wagen = [this.stapler, this.stapler2];
    // Containerheber zwischen den Stapeln A4 und B4
    const hb = this.heber = new Heber({ scene, world, plan: world.liveSpots.heber });
    hb.fahrer = this.orte.find((o) => o.id === 'fahrer3');
    hb.piep = 0;
    hb.leute = [];
    hb.motor = { x: 0, y: Y + 2, z: hb.z, r: 62, f: 95, q: 1.9, am: 0.3, hz: 12, v: 0, on: () => hb.an };
    hb.onHupe = () => ambience.laut?.('hupe', hb.x, Y + 2, hb.z, 80);
    hb.onKlack = () => ambience.laut?.('scheppern', hb.x - hb.r, Y + hb.u, hb.z, 60, 0.7);
    this.fahrzeuge = new Hafenfahrzeuge(scene, world.liveSpots.maschinen || []);
    // Hafenlichter an den Pierköpfen (rot und grün, blinken im Takt) und Leuchtfeuer
    this.koepfe = [[711.2, Y + 3.2, 472.9, 1, 0.12, 0.08, 0], [687.2, Y + 3.2, 328.4, 0.1, 1, 0.3, 0], [667.2, Y + 3.2, 419.2, 0.1, 1, 0.3, 1.5], [667.2, Y + 3.2, 378.8, 1, 0.12, 0.08, 1.5]];
    dots.sources.push((d) => this.lichter(d, feuer));
    // Geräuschquellen: Markttreiben, Kühlcontainer, Bordgenerator, Stapler
    const an = (von, bis) => () => { const h = this.dayNight.hour; return h > von && h < bis; };
    ambience.spots.push(
      { x: 651, y: Y + 1.5, z: 310.6, r: 34, f: 470, q: 0.7, am: 0.6, hz: 3.3, v: 0.55, on: an(6.5, 19.5) },
      { x: 625, y: Y + 1.5, z: 309, r: 26, f: 240, q: 1.2, am: 0.3, hz: 5, v: 0.5, on: an(4.5, 18) },
      { x: 574, y: Y + 3, z: 460, r: 34, f: 125, q: 2.2, am: 0.12, hz: 9, v: 0.6 },
      { x: ux(-31), y: DECK + 2, z: vz(0), r: 46, f: 98, q: 1.8, am: 0.22, hz: 11, v: 0.75 },
      { x: 540, y: Y + 1, z: 486, r: 26, f: 108, q: 2.4, am: 0.18, hz: 12, v: 0.55 }, // Pumpen im Tanklager
      ...this.wagen.map((s) => s.motor), hb.motor,
    );
    for (const s of this.wagen) s.zeige(false);
  }

  /** Dachhöhe an einer Stelle. */
  first(x, z) { const y = this.world.supportAt(x, z, Y + 14); return Number.isFinite(y) ? y : Y; }

  /** Abstand des Spielers zum Hafengelände. */
  abstand(p) {
    let d = Infinity;
    for (const [x0, z0, x1, z1] of FLAECHE) d = Math.min(d, Math.hypot(Math.max(x0 - p.x, 0, p.x - x1), Math.max(z0 - p.z, 0, p.z - z1)));
    return d;
  }

  sieht(cam) {
    this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.m);
  }

  verborgen(x, y, z) { return !this.frustum.intersectsSphere(_s.set(_v.set(x, y + 1, z), 1.4)); }

  ding(name, o) {
    const [bone, bau] = BAU[name];
    const key = name === 'angel' ? name + Math.round(o.y * 10) : name;
    const geo = this.geo[key] || (this.geo[key] = bau(o));
    const m = new THREE.Mesh(geo, this.mat);
    m.userData.outdoor = true;
    m.castShadow = bone === 'root';
    return [m, bone];
  }

  besetze(o) {
    this.look ||= LOOK();
    let tpl = null;
    if (o.wer) { const L = this.look[o.wer]; tpl = typeof L === 'function' ? (this.look[o.wer] = L()) : L; }
    const start = o.weg ? pick(o.weg) : [o.x, o.z];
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
      ziel.add(m);
      o.dinge.push({ m, name });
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
      const x = n ? n.obj.position.x : o.weg ? o.weg[0][0] : o.x;
      const z = n ? n.obj.position.z : o.weg ? o.weg[0][1] : o.z;
      const d = Math.hypot(x - pp.x, z - pp.z);
      if (n) {
        if (n.gone || n.dead) { this.raeume(o, false); o.sperre = rnd(60, 140); continue; }
        this.heimweg(o, n, x, z);
        if (d > WEG || (!this.dienst(o) && (this.verborgen(x, o.y, z) || d > 70))) this.raeume(o, true);
        continue;
      }
      if (o.sperre > 0) { o.sperre -= 0.5; continue; }
      if (bau <= 0 || d > HIN || !this.dienst(o)) continue;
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
      if (o.zurueck < 7) return;
      const [hx, hz] = o.weg ? o.weg[0] : [o.x, o.z];
      n.via = null;
      n.route = null;
      n.tx = hx + (hx - x) * 0.2; // knapp dahinter, angekommen wird vorher
      n.tz = hz + (hz - z) * 0.2;
      n.state = 'walk';
    } else if (o.zurueck > 34 && (this.verborgen(x, o.y, z) || o.zurueck > 80)) this.zurueck(o, n);
  }

  /** Wieder an die Arbeit. */
  zurueck(o, n) {
    const [hx, hz] = o.weg ? o.weg[0] : [o.x, o.z];
    n.state = 'act';
    n.act = o.akt;
    n.act.t = 1e9;
    n.panic = false;
    n.curSpeed = 0;
    n.route = null;
    n.via = null;
    if (o.weg) Object.assign(n.act, { i: 1, back: false, pause: 0, next: false });
    n.heading = o.h ?? n.heading;
    n.obj.position.set(hx, o.y, hz);
    o.zurueck = 0;
    for (const q of o.dinge) q.m.visible = q.name !== o.traegt;
  }

  update(dt) {
    const pp = this.player.position;
    const cam = this.camera;
    const drin = !!this.world.rooms.inside?.detached;
    const d = this.abstand(cam.position);
    const nah = d < 130 && !drin;
    this.t += dt;
    if (nah !== this.da) {
      this.da = nah;
      this.neu = 0;
      if (!nah) for (const o of this.orte) if (o.npc) this.raeume(o, true);
    }
    const nacht = this.dayNight.night ?? 0;
    const weit = (s) => Math.hypot(cam.position.x - s.x, cam.position.z - s.z);
    this.stapler.zeige(d < 240 && !drin, weit(this.stapler));
    this.stapler2.zeige(d < 240 && !drin && weit(this.stapler2) < 110, weit(this.stapler2)); // steht in der Halle
    this.heber.zeige(d < 420 && !drin, weit(this.heber));
    this.fahrzeuge.update(cam.position, nacht, d < 420 && !drin);
    const regen = this.npcs.acts.rain || 0;
    if (!nah) {
      for (const s of this.wagen) s.an = false;
      this.heber.an = false;
      this.moewen.update(dt, cam.position, this.stoer, nacht, regen);
      return;
    }
    this.neu += dt;
    this.tick -= dt;
    if (this.tick <= 0) { this.tick = 0.5; this.plaetze(pp, cam); }

    // wer den Möwen und dem Stapler in die Quere kommt
    const st = this.stoer;
    st.length = 0;
    const own = this.carCtl.car;
    if (this.carCtl.driving && own) st.push({ x: own.x, y: own.y || pp.y, z: own.z, r: 9 });
    else st.push({ x: pp.x, y: pp.y, z: pp.z, r: this.player.velocity.lengthSq() > 16 ? 5.5 : 3.2 });
    // wer mit dem Auto durch die Halle will, soll freie Bahn haben
    this.stapler2.warte = !!(this.carCtl.driving && own && Math.abs(own.x - 553) < 22 && Math.abs(own.z - 372) < 62);
    for (const s of this.wagen) {
      s.leute.length = 0;
      s.leute.push({ x: pp.x, y: pp.y, z: pp.z, r: 0.4 });
      for (const c of this.traffic.cars) if (c.active && Math.abs(c.x - s.x) < 12 && Math.abs(c.z - s.z) < 12) s.leute.push({ x: c.x, y: c.y || Y, z: c.z, r: 1.7 });
    }
    const hb = this.heber;
    hb.leute.length = 0;
    hb.leute.push({ x: pp.x, y: pp.y, z: pp.z, r: 0.4 });
    for (const c of this.traffic.cars) if (c.active && Math.abs(c.x - hb.x) < 26 && Math.abs(c.z - hb.z) < 14) hb.leute.push({ x: c.x, y: c.y || Y, z: c.z, r: 2.1 });
    this.moewen.update(dt, cam.position, st, nacht, regen);

    // Figuren: Blick zum Spieler, Gruß, Kiste, Angel
    for (const o of this.orte) {
      const n = o.npc;
      if (!n) continue;
      const A = n.act;
      if (o.B && n.state === 'act') this.boote.ort(o.B, ...o.p, n.obj.position); // schaukelt mit dem Boot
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
        for (const q of o.dinge) q.m.visible = false;
        continue;
      }
      if (n.state === 'walk') {
        const [hx, hz] = o.weg ? o.weg[0] : [o.x, o.z];
        if (Math.hypot(n.obj.position.x - hx, n.obj.position.z - hz) < 0.7) this.zurueck(o, n);
        continue;
      }
      if (n.state !== 'act' || !A) { // getroffen oder auf der Flucht: Sachen fallen lassen
        for (const q of o.dinge) q.m.visible = false;
        if (o.id === 'schweisser') this.lichtbogen = 0;
        continue;
      }
      if (A.duck > 0) {
        A.duck -= dt;
        if (A.duck <= 0) { A.fn = POSE[o.fn]; for (const q of o.dinge) q.m.visible = true; }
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
    this.arbeit(dt);
  }

  /** Stapler mit Fahrer, Motorton und Rückfahrpiepen */
  fahren(s, dt) {
    const f = s.fahrer;
    const n = f.npc;
    s.an = !!n && n.state === 'act' && s.obj.visible;
    s.update(Math.min(dt, 0.1), s.leute);
    f.x = s.x; f.z = s.z;
    if (n?.state === 'act') {
      const fx = Math.sin(s.h);
      const fz = Math.cos(s.h);
      n.obj.position.set(s.x + fx * (SITZ.z - 0.06), s.Y + SITZ.y - 0.85, s.z + fz * (SITZ.z - 0.06)); // Gesäß auf dem Sitzkissen, Kopf unter dem Dach
      n.heading = s.h;
      n.obj.rotation.y = s.h;
      n.act.rueck = s.rueck && s.v > 0.05;
      n.act.blick = s.lenk * 1.2;
      n.act.lenk = s.lenk;
      const hebel = n.act.hebel || 0;
      n.act.hebel = hebel + ((s.v < 0.05 && Math.abs(s.hub - s.hubZiel) > 0.01 ? 1 : 0) - hebel) * Math.min(1, dt * 5);
    }
    const m = s.motor;
    m.x = s.x; m.z = s.z;
    m.v = 0.35 + clamp(s.v / 2.7) * 0.75;
    m.f = 190 + s.v * 60;
    if (s.rueck && s.v > 0.1) {
      s.piep -= dt;
      if (s.piep <= 0) { s.piep = 0.95; this.ambience.laut?.('piep', s.x, Y + 1, s.z, 48); }
    } else s.piep = 0.2;
  }

  /** Containerheber mit Fahrer; ohne Fahrer steht er mit abgesetztem Container */
  heben(dt) {
    const s = this.heber; const f = s.fahrer; const n = f.npc;
    s.an = !!n && n.state === 'act' && s.obj.visible;
    if (n) s.leer = 0; else if ((s.leer = (s.leer || 0) + dt) < 9 && s.leer > 0.5 && !s.geparkt) { s.geparkt = true; if (f.sperre <= 0) s.parke(); }
    if (n) s.geparkt = false;
    s.update(Math.min(dt, 0.1), s.leute);
    f.x = s.x; f.z = s.z;
    if (n?.state === 'act') {
      n.obj.position.set(s.x - (HSITZ.z - 0.06), s.Y + HSITZ.y - 0.85, s.z);
      n.heading = n.obj.rotation.y = s.h;
      const A = n.act; const k = Math.min(1, dt * 5);
      A.rueck = s.rueck; A.lenk = s.lenk * 3; A.blick = 0;
      A.hebel = (A.hebel || 0) + (s.arbeitet - (A.hebel || 0)) * k;
      A.hoch = (A.hoch || 0) + (clamp((s.u - 3.8) / 5) - (A.hoch || 0)) * k * 0.5;
    }
    const m = s.motor;
    m.x = s.x;
    m.v = 0.5 + clamp(Math.abs(s.v) / 2) * 0.5 + s.arbeitet * 0.35;
    m.f = 92 + Math.abs(s.v) * 22 + s.arbeitet * 34;
    if (s.rueck) {
      s.piep -= dt;
      if (s.piep <= 0) { s.piep = 1.05; this.ambience.laut?.('piep', s.x + 4, Y + 1.5, s.z, 60); }
    } else s.piep = 0.2;
  }

  arbeit(dt) {
    for (const s of this.wagen) this.fahren(s, dt);
    this.heben(dt);

    // Schweißer: Lichtbogen in Abschnitten, Funken, Knistern
    const w = this.orte.find((o) => o.id === 'schweisser');
    const an = w.npc?.state === 'act' && (this.t % 9.5) < 6.2;
    this.lichtbogen = an ? 0.55 + 0.45 * Math.abs(Math.sin(this.t * 47) * Math.sin(this.t * 31)) : 0;
    if (an) {
      const d = Math.hypot(this.camera.position.x - w.x, this.camera.position.z - w.z);
      this.funk = (this.funk ?? 0) - dt;
      if (this.funk <= 0 && d < 60) {
        this.funk = rnd(0.05, 0.16);
        this.fx.sparks(w.x + 0.62, Y + 0.62, w.z, 2, { speed: 1.8, up: 1.4, dx: -0.6 });
        if (Math.random() < 0.3) this.ambience.laut?.('knister', w.x, Y + 0.6, w.z, 30);
        if (Math.random() < 0.12) this.fx.smoke(w.x + 0.5, Y + 0.8, w.z, { s0: 0.12, s1: 0.8, life: 1.8, a: 0.22, vy: 0.7, spread: 0.1 });
      }
    }
  }

  /** Lichtfleck am Boden (Taschenlampe, Stapler): flache Scheibe, die sich aufaddiert. */
  fleck(i, x, y, z, h, b, l, k) {
    const F = this.flecken ||= [0, 1, 2].map(() => {
      this.fleckBild ||= glowTexture([[0, 1], [0.35, 0.32], [0.7, 0.02], [1, 0]]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.fleckBild, color: 0xffe9b8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false }));
      m.userData.outdoor = true;
      m.renderOrder = 3;
      this.scene.add(m);
      return m;
    });
    const m = F[i];
    m.visible = true;
    m.position.set(x, y + 0.03, z);
    m.rotation.y = h;
    m.scale.set(b, 1, l);
    m.material.opacity = k;
  }

  lichter(d, feuer) {
    const cam = this.camera.position;
    const night = this.dayNight.night || 0;
    const t = this.t;
    this.boote?.lichter(d, cam, night);
    if (this.da && this.lichtbogen > 0) {
      const w = this.orte.find((o) => o.id === 'schweisser');
      const k = this.lichtbogen;
      d.add(w.x + 0.6, Y + 0.62, w.z, 1.5 * k, 1.9 * k, 2.6 * k, 0.9 + night * 2.2);
    }
    for (const s of this.wagen) if (this.da && s.an) {
      const fx = Math.sin(s.h);
      const fz = Math.cos(s.h);
      const b = Math.max(0, Math.sin(t * 7.5));
      d.add(s.x + fz * 0.3 - fx * 0.76, s.Y + 2.55, s.z - fx * 0.3 - fz * 0.76, 1.7 * b, 0.75 * b, 0.05 * b, 0.5 + night * 1.4);
      if (night > 0.3) for (const q of [-1, 1]) d.add(s.x + fx * 0.48 + fz * 0.39 * q, s.Y + 2.32, s.z + fz * 0.48 - fx * 0.39 * q, 1.5 * night, 1.35 * night, 1.0 * night, 0.9);
    }
    const hb = this.heber;
    if (this.da && hb.an) { // Rundumleuchte hinten links, nachts Arbeitsscheinwerfer
      const b = Math.max(0, Math.sin(t * 6.3 + 1));
      d.add(hb.x + 3.9, Y + 2.84, hb.z + 0.95, 2.0 * b, 0.85 * b, 0.05 * b, 0.6 + night * 1.6);
      if (night > 0.3) for (const q of [-1, 1]) { d.add(hb.x - 0.74, Y + 3.73, hb.z + 0.56 * q, 1.7 * night, 1.55 * night, 1.2 * night, 1.0); d.add(hb.x - 2.82, Y + 1.97, hb.z + 1.79 * q, 1.7 * night, 1.55 * night, 1.2 * night, 1.0); }
    }
    for (const m of this.flecken || []) m.visible = false;
    if (night < 0.2) return;
    if (this.da && this.stapler.an) { const s = this.stapler; this.fleck(2, s.x + Math.sin(s.h) * 5, Y, s.z + Math.cos(s.h) * 5, s.h, 3.2, 5.6, 0.42 * night); }
    for (const [i, id] of ['wache', 'wache2'].entries()) {
      const wa = this.da && this.orte.find((o) => o.id === id)?.npc;
      if (!wa || wa.state !== 'act') continue;
       const q = wa.obj.position; const hx = Math.sin(wa.heading); const hz = Math.cos(wa.heading); d.add(q.x + hx * 0.35 - hz * 0.25, q.y + 1.0, q.z + hz * 0.35 + hx * 0.25, 1.3, 1.2, 0.95, 0.7); this.fleck(i, q.x + hx * 3.2, q.y, q.z + hz * 3.2, wa.heading, 1.5, 2.6, 0.5 * night);
    }
    for (const [x, y, z, r, g, b, o] of this.koepfe) if ((t + o) % 3 < 1.1) d.add(x, y, z, r * 1.6 * night, g * 1.6 * night, b * 1.6 * night, 2.2);
    // Leuchtfeuer: blitzt auf, wenn der Strahl genau zur Kamera zeigt
    if (feuer && this.world.liveSpots.sights?.beam) {
      const a = this.world.liveSpots.sights.beam.rotation.y;
      const w = Math.atan2(-(cam.z - feuer.z), cam.x - feuer.x);
      const c = Math.abs(Math.cos(a - w));
      const k = 0.35 + 3.2 * clamp((c - 0.985) / 0.015) ** 2;
      d.add(feuer.x, feuer.y, feuer.z, 1.0 * k * night, 0.86 * k * night, 0.6 * k * night, 2.2 + 9 * clamp((c - 0.985) / 0.015) ** 2);
    }
  }
}

const _v = new THREE.Vector3();
const _s = { set(c, r) { this.center = c; this.radius = r; return this; }, center: null, radius: 1 };
