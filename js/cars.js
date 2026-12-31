import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  BLACK, DARK, UNDER, CARBON, CHROME, HEAD, TAIL, AMBER,
  clean, box, rbox, cyl, at, beam, tint, plate, sideExtrude, ellipse, mirrorX,
  tab, Surface, vSamples, zSamples, Parts, surfaceMesh, cap, patchZ, patchV, patchEllipse, stripe,
} from './carkit.js';
import { frenciniTypen } from './frencini.js';
import { nerevoTypen, nerevoFelgen } from './nerevo.js';
import { kolbrandTypen } from './kolbrand.js';
import { kometTypen } from './komet.js';
import { klarGlas } from './klarglas.js';
import { teileStoff, radStoff } from './raeder.js';
import { reifenRing, reifenStoff, mitReifen } from './reifen.js';
import { harlanTypen, altLack, altTeile } from './harlan.js';

// Sechs eigene Sportwagen. Jedes Modell hat seine eigene Karosserieform (Querschnitte entlang z),
// eigene Kabine, Lichter, Lufteinlässe, Flügel und Felgen. Gebaut wird jedes Modell zweimal:
// detailliert (für Autos in der Nähe) und vereinfacht (für ferne Autos).
// Modelle stehen auf y = 0 und schauen nach +Z. Lokales +X = links (Fahrerseite).
//
// Fahrleistungen: an echten Daten der jeweiligen Fahrzeugklasse orientiert
// (Leistungsgewicht, 0–100, Vmax). Der Tacho zeigt 1,5-mal die Geschwindigkeit
// in der Spielwelt (SPEED_DISPLAY in traffic.js).

// Fahrerfigur: Oberkante des Kopfes (in Modellmaßen) und Skalierung im Auto
export const DRIVER_TOP = 0.83;
export const DRIVER_SCALE = 0.9;

const INTERIOR = '#1f1c1b';
const SEAT = '#2a2624';
const KB = [0, 0.1, 0.32, 0.56, 0.78, 1];  // Karosserie: Boden, Unterkante, breiteste Stelle, Schulter, Kotflügel, Mitte
const KG = [0, 0.5, 1];                     // Kabine: Gürtellinie, Dachkante, Dachmitte
const sm = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

// =====================================================================================
// Grundaufbau eines Autos
// =====================================================================================

function buildCar(d, hi, ohneFluegel = false) {
  const parts = new Parts();
  const { L, W } = d;
  const zF = d.axleF;
  const zR = d.axleF - d.base;
  const gap = d.archGap ?? 0.035;
  const arches = [
    { z: zF, r: d.rF, R: d.rF + gap },
    { z: zR, r: d.rR, R: d.rR + gap },
  ];
  const archY = (z) => {
    let y = -1;
    for (const a of arches) {
      const u = Math.abs(z - a.z) / a.R;
      if (u >= 1) continue;
      const h = d.arch === 'hex' ? (u < 0.4 ? 0.97 : 0.97 - ((u - 0.4) / 0.6) * 0.75) : Math.sqrt(1 - u * u);
      y = Math.max(y, a.r + a.R * h);
    }
    return y;
  };

  // ----- Karosserie
  // Haube gewölbt: vor der Frontscheibe liegt die Mitte nie tiefer als die Kotflügelkuppen
  // (sonst wirkt die Haube eingedrückt). hoodCrown = Überhöhung der Mitte in m.
  const crown = d.hoodCrown ?? 0.015;
  const hoodFrom = d.cabin.ws - 0.45;
  const bodyCtrl = (z) => {
    const b = d.body(z);
    const ay = archY(z);
    const ys = Math.max(b.ys, ay);
    const p2 = Math.max(b.yw, ys + 0.035);
    const p3 = Math.max(b.yB, p2 + 0.03);
    const p4 = Math.max(b.yF, p2 + 0.01);
    let yT = b.yT;
    const wHood = sm(Math.min(1, Math.max(0, (z - hoodFrom) / 0.45)));
    if (wHood > 0 && yT < p4 + crown) yT += wHood * (p4 + crown - yT);
    // Unterboden bleibt unten – an den Radhäusern entsteht so eine schräge, dunkle Radhausschale
    return [[0, b.yb], [b.wl - 0.025, ys], [b.wl, p2], [b.wb, p3], [b.wf, p4], [0, Math.max(yT, b.yb + 0.1)]];
  };
  const B = new Surface(bodyCtrl, KB, [false, true, false, !!d.crease, !!d.fenderCrease, false]);
  const vy = (z, y) => B.vAt(z, KB[1], KB[3], y, 1);   // v an Höhe y (Flanke)
  const vx = (z, x) => B.vAt(z, KB[3], 1, x, 0);       // v an Breite x (Oberseite)
  const topY = (z, x) => B.xy(z, vx(z, x))[1];

  // ----- Kabine (Glas), sitzt auf der Karosserie
  const greenCtrl = (z) => {
    const g = d.green(z);
    const yb = topY(z, g.gb) - 0.012;
    const yr = Math.max(g.yr, yb + 0.002);
    return [[g.gb, yb], [g.gr, yr], [0, Math.max(g.yc, yr + 0.001)]];
  };
  const G = new Surface(greenCtrl, KG, [true, false, false]);
  const c = d.cabin; // { ws, rf, rr, re }: Scheibenfuß, Dach vorne, Dach hinten, Kabinenende

  const steps = [...d.body.steps];
  for (const a of arches) steps.push(a.z - a.R, a.z + a.R);
  const archMust = [];
  for (const a of arches) for (const f of [-0.8, -0.55, -0.3, 0, 0.3, 0.55, 0.8]) archMust.push(a.z + f * a.R);
  const zsB = hi
    ? zSamples(-L / 2, L / 2, 0.065, [...d.body.zs, ...(d.mustZ || [])], steps)
    : zSamples(-L / 2, L / 2, 0.3, archMust, steps);
  const vsB = hi ? vSamples(KB, [2, 4, 5, 5, 6]) : vSamples(KB, [1, 1, 2, 1, 2]);
  const floor = d.floor || [c.re, c.ws];
  surfaceMesh(parts, B, zsB, vsB, (zc, vc) => {
    if (vc < KB[1]) return 'trim:' + UNDER;
    if (vc > KB[3] && zc > floor[0] && zc < floor[1] && B.xy(zc, vc)[0] < d.green(zc).gb - 0.02) return 'trim:' + INTERIOR;
    return 'paint';
  }, { crease: d.creaseAngle ?? 0.55 });
  cap(parts, B, L / 2, vsB, d.frontCap || 'paint', true);
  cap(parts, B, -L / 2, vsB, d.rearCap || 'paint', false);

  const zsG = hi ? zSamples(d.green.z0, d.green.z1, 0.05, [c.ws, c.rf, c.rr, c.re, ...d.green.zs]) : zSamples(d.green.z0, d.green.z1, 0.32, [c.rf, c.rr, ...d.green.zs]);
  const vsG = hi ? vSamples(KG, [4, 7]) : vSamples(KG, [1, 2]);
  surfaceMesh(parts, G, zsG, vsG, (zc, vc) => (hi || !d.greenLo ? 'glass' : d.greenLo(zc, vc)), { crease: 0.7 });

  // ----- Kontext für die modellspezifischen Details
  const k = {
    d, hi, parts, B, G, L, W, zF, zR, arches, vy, vx, topY, ohneFluegel,
    add: (key, g) => parts.add(key, g),
    bz: (key, o) => patchZ(parts, B, key, o),
    bv: (key, o) => patchV(parts, B, key, o),
    be: (key, o) => patchEllipse(parts, B, key, o),
    bs: (key, o) => stripe(parts, B, key, o),
    gz: (key, o) => patchZ(parts, G, key, o),
    gv: (key, o) => patchV(parts, G, key, o),
    gs: (key, o) => stripe(parts, G, key, o),
    /** Punkt seitlich auf der Karosserie in Höhe y (+x-Seite). */
    side: (z, y, off = 0) => B.p(z, vy(z, y), 1, off),
    /** Außenspiegel: Arm von der Tür / dem Fensterrahmen, Gehäuse in Lackfarbe oder schwarz. */
    mirrors({ z, y, reach = 0.17, size = [0.1, 0.085, 0.19], key = 'paint', arm = BLACK }) {
      const p = B.p(z, vy(z, Math.min(y, B.xy(z, KB[3])[1] - 0.01)), 1);
      const hx = p[0] + reach;
      const a = beam([p[0] - 0.04, p[1], z], [hx - 0.02, y + 0.07, z - 0.03], 0.035, 0.05);
      k.add('trim:' + arm, a);
      k.add('trim:' + arm, mirrorX(a));
      const housing = at(rbox(size[0] + 0.04, size[1], size[2], 0.035), hx + 0.01, y + 0.09, z - 0.06, 0, 0.12, 0);
      k.mirrorPos = { x: hx + 0.01, y: y + 0.09, z: z - 0.06, root: p[0] - 0.04 };
      k.add(key, housing);
      k.add(key, mirrorX(housing));
      const mg = at(box(size[0], size[1] - 0.025, 0.01), hx + 0.012, y + 0.09, z - 0.06 - size[2] / 2 - 0.002, 0, 0.12, 0);
      k.add('trim:#4a5058', mg);
      k.add('trim:#4a5058', mirrorX(mg));
    },
    /** Platte auf dem Front- (front=true) oder Heckdeckel. */
    capPlate(key, pts, front, depth = 0.012, inset = 0) {
      const z = front ? L / 2 - inset : -L / 2 + inset;
      k.add(key, plate(pts, z, depth, front ? 1 : -1));
    },
    /** symmetrisch: Punkte für die +x-Seite, gespiegelt dazu. */
    capPlate2(key, pts, front, depth = 0.012, inset = 0) {
      k.capPlate(key, pts, front, depth, inset);
      k.capPlate(key, pts.map(([x, y]) => [-x, y]).reverse(), front, depth, inset);
    },
    /** Rechteck auf Front-/Heckdeckel. */
    capRect(key, x0, y0, x1, y1, front, depth = 0.014, sym = false) {
      const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      if (sym) k.capPlate2(key, pts, front, depth); else k.capPlate(key, pts, front, depth);
    },
    /** Leuchte in Y-Form auf dem Deckel (symmetrisch), Mittelpunkt (cx, cy). */
    yLight(key, cx, cy, size, front, w = 0.022, depth = 0.02) {
      const arm = (a, len) => {
        const dx = Math.cos(a), dy = Math.sin(a), nx = -dy * w / 2, ny = dx * w / 2;
        return [[cx + nx, cy + ny], [cx + dx * len + nx, cy + dy * len + ny], [cx + dx * len - nx, cy + dy * len - ny], [cx - nx, cy - ny]];
      };
      for (const [a, l] of [[Math.PI * 0.2, size], [-Math.PI * 0.2, size], [Math.PI, size * 1.1]]) k.capPlate2(key, arm(a, l), front, depth);
    },
    /**
     * Heckflügel: Profil mit Anstellwinkel, Endplatten, Halter.
     * mounts: [{ x, y0, z0, type: 'post' | 'swan' }] (je Seite gespiegelt)
     */
    wing({ z, y, span, chord, t = 0.04, aoa = 0.12, key = 'trim:' + BLACK, plates = true, plateH = 0.16, mounts = [], mountKey }) {
      if (ohneFluegel) return; // Werkstatt: macht Platz für einen anderen Spoiler (spoiler.js)
      const prof = [[0, 0], [0.12, t * 0.85], [0.45, t], [1, t * 0.25], [1, 0], [0.5, -t * 0.15], [0.12, -t * 0.25]];
      const pts = prof.map(([u, h]) => {
        const lz = chord / 2 - u * chord;
        return [z + lz * Math.cos(aoa) - h * Math.sin(aoa), y + h * Math.cos(aoa) + lz * Math.sin(aoa) * -1];
      });
      k.add(key, sideExtrude(pts, span));
      if (plates) {
        for (const sx of [1, -1]) k.add(key, at(rbox(0.014, plateH, chord * 1.15, 0.006, 1), sx * (span / 2 + 0.007), y + t * 0.3 - plateH * 0.2, z - chord * 0.05));
      }
      for (const m of mounts) {
        const mk = mountKey || key;
        if (m.type === 'swan') {
          const pts2 = [[m.x, m.y0, m.z0], [m.x, y + t + 0.1, z - chord * 0.35], [m.x, y + t + 0.08, z + chord * 0.05], [m.x, y + t, z + chord * 0.1]];
          for (let i = 0; i < pts2.length - 1; i++) {
            const g = beam(pts2[i], pts2[i + 1], 0.025, 0.06);
            k.add(mk, g);
            k.add(mk, mirrorX(g));
          }
        } else {
          const g = beam([m.x, m.y0, m.z0], [m.x, y - 0.005, z], 0.025, m.depth || 0.12);
          k.add(mk, g);
          k.add(mk, mirrorX(g));
        }
      }
    },
    lamps: null,
  };
  d.details(k);

  // ----- Innenraum (nur detailliert): Sitze, Armaturenbrett
  const seatZ = d.seat.z;
  const seatX = d.seat.x;
  const gSeat = d.green(seatZ);
  const roofAtSeat = G.xy(seatZ, G.vAt(seatZ, KG[1], KG[2], Math.min(seatX, gSeat.gr - 0.01), 0))[1];
  const seatY = roofAtSeat - 0.075 - DRIVER_TOP * DRIVER_SCALE;
  const belt = topY(seatZ, seatX);
  if (hi) {
    const back = Math.max(0.3, Math.min(0.5, roofAtSeat - belt - 0.1));
    for (const x of [seatX, -seatX]) {
      k.add('trim:' + SEAT, at(rbox(0.44, back, 0.12, 0.05), x, belt + back / 2 - 0.05, seatZ - 0.22, -0.22));
      k.add('trim:' + SEAT, at(rbox(0.12, back * 0.9, 0.16, 0.04), x + 0.2, belt + back / 2 - 0.08, seatZ - 0.16, -0.22));
      k.add('trim:' + SEAT, at(rbox(0.12, back * 0.9, 0.16, 0.04), x - 0.2, belt + back / 2 - 0.08, seatZ - 0.16, -0.22));
    }
    const dz0 = seatZ + 0.42 * DRIVER_SCALE + 0.1;
    const dz1 = c.ws - 0.02;
    if (dz1 - dz0 > 0.08) {
      // Armaturenbrett: ragt nur wenig über die Gürtellinie (sonst wirkt es durch die Scheibe wie ein Balken)
      const gw = d.green((dz0 + dz1) / 2).gb * 1.7;
      k.add('trim:#191818', at(rbox(gw, 0.12, dz1 - dz0, 0.04), 0, topY((dz0 + dz1) / 2, 0.2) - 0.01, (dz0 + dz1) / 2));
    }
    if (d.rearSeats) {
      const rz = d.rearSeats;
      k.add('trim:' + SEAT, at(rbox(d.green(rz).gb * 1.6, back, 0.12, 0.05), 0, topY(rz, 0.3) + back / 2 - 0.05, rz - 0.15, -0.2));
    }
  }

  parts.flushTris();
  const wheels = [];
  for (const s of [1, -1]) {
    wheels.push({ x: s * d.trackF / 2, z: zF, r: d.rF, w: d.tireF, front: true });
    wheels.push({ x: s * d.trackR / 2, z: zR, r: d.rR, w: d.tireR, front: false });
  }
  const merge = (arr) => (arr.length ? mergeGeometries(arr) : null);
  return {
    geos: { paint: merge(parts.paint), glass: merge(parts.glass), trim: merge(parts.trim), lights: merge(parts.lights) },
    meta: {
      seat: { x: seatX, y: seatY, z: seatZ },
      door: { x: W / 2 + 0.75, z: seatZ },
      windowPos: { x: W / 2 - 0.05, y: belt + (roofAtSeat - belt) * 0.45, z: seatZ + 0.1 },
      lamps: k.lamps,
      wheels,
      // für das Schadensmodell: Achsen, Radhäuser, Kabine, Gürtellinie, Spiegel
      body: {
        zF, zR, rF: d.rF, rR: d.rR, gap, ws: c.ws, rf: c.rf, rr: c.rr, re: c.re, belt,
        mirror: k.mirrorPos || null,
      },
    },
  };
}

// =====================================================================================
// Felgen
// =====================================================================================

/**
 * Rad mit Radius 1 und Breite 1 (Achse entlang X, x = ±0,5). Wird pro Instanz auf
 * (Breite, Radius, Radius) skaliert. Felgendesign pro Modell.
 */
export function wheelGeometry(style, hi) {
  const parts = new Parts();
  const rimR = style.rim ?? 0.74;
  if (!hi) { // Ferne: glatter Reifen als Drehkörper
    const tire = new THREE.LatheGeometry([[rimR, -0.5], [1, -0.45], [1, 0.45], [rimR, 0.5]].map(([r, x]) => new THREE.Vector2(r, x)), 10);
    parts.add('trim:#1c1c1e', tire.rotateZ(-Math.PI / 2));
    for (const s of [1, -1]) parts.add('trim:' + (style.loColor || '#55585e'), at(new THREE.CircleGeometry(rimR + 0.03, 10), s * 0.47, 0, 0, 0, s * Math.PI / 2, 0));
    return mergeGeometries(parts.trim);
  }
  const col = style.color;
  // Felgenbett (dunkel, gibt Tiefe), Felgenhorn, Bremsscheibe, Nabe
  parts.add('trim:#0d0d0e', at(cyl(rimR - 0.02, rimR - 0.02, 0.86, 24), 0, 0, 0, 0, 0, Math.PI / 2));
  for (const s of [1, -1]) {
    const lip = new THREE.TorusGeometry(rimR - 0.02, 0.025, 3, 28);
    parts.add('trim:' + (style.lip || col), at(lip, s * 0.47, 0, 0, 0, Math.PI / 2, 0));
    parts.add('trim:#5d6066', at(cyl(rimR * 0.62, rimR * 0.62, 0.05, 20), s * 0.24, 0, 0, 0, 0, Math.PI / 2));
    if (style.caliper) parts.add('trim:' + style.caliper, at(rbox(0.1, rimR * 0.42, rimR * 0.5, 0.03, 1), s * 0.31, rimR * 0.36, 0, 0.5, 0, 0));
    parts.add('trim:' + (style.hub || col), at(cyl(0.15, 0.17, 0.1, 12), s * 0.42, 0, 0, 0, 0, s * Math.PI / 2));
    if (style.lock) parts.add('trim:' + style.lock, at(cyl(0.08, 0.1, 0.06, 6), s * 0.48, 0, 0, 0, 0, s * Math.PI / 2));
  }
  // Speichen: radialer Balken in der Felgenebene, a = Winkel um die Achse
  const spoke = (a, s, r0, r1, w, depth = 0.08, twist = 0) => {
    const g = clean(box(depth, r1 - r0, w));
    g.translate(0, (r0 + r1) / 2, 0);
    if (twist) g.rotateY(twist);
    g.rotateX(a);
    g.translate(s * 0.44, 0, 0);
    parts.add('trim:' + col, g);
  };
  const n = style.spokes;
  const R1 = rimR - 0.03;
  for (const s of [1, -1]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (style.type === 'double') {
        spoke(a - 0.12, s, 0.15, R1, 0.07);
        spoke(a + 0.12, s, 0.15, R1, 0.07);
      } else if (style.type === 'y') {
        spoke(a, s, 0.15, R1 * 0.58, 0.11);
        for (const b of [-0.2, 0.2]) {
          const g = clean(box(0.07, R1 * 0.5, 0.065));
          g.translate(0, R1 * 0.25, 0);
          g.rotateX(b * 1.6);
          g.translate(0, R1 * 0.52, 0);
          g.rotateX(a);
          g.translate(s * 0.44, 0, 0);
          parts.add('trim:' + col, g);
        }
      } else if (style.type === 'turbine') {
        spoke(a, s, 0.15, R1, 0.09, 0.08, 0.35 * s);
      } else {
        spoke(a, s, 0.15, R1, style.width || 0.075);
      }
    }
  }
  // Reifen mit Profil und Seitenwand je nach Fahrzeugart (reifen.js)
  return mitReifen(mergeGeometries(parts.trim), reifenRing(style.reifen || 'sport', { felge: rimR }));
}

// =====================================================================================
// Modelle
// =====================================================================================

// Spalten der Karosserietabelle:
//  z   Position entlang der Länge (hinten negativ)
//  yb  Unterboden in der Mitte      ys  Unterkante der Flanke (Schweller / Schürzen)
//  wl  halbe Breite unten (breiteste Stelle)   yw  Höhe der breitesten Stelle
//  wb  halbe Breite an der Schulter            yB  Höhe der Schulter (Gürtellinie)
//  wf  halbe Breite der Kotflügelkuppe          yF  Höhe der Kotflügelkuppe
//  yT  Höhe in der Mitte (Haube / Karosserie unter der Kabine / Heckdeckel)
const BODY = 'z yb ys wl yw wb yB wf yF yT';
// Kabine: gb halbe Breite an der Gürtellinie, gr halbe Breite an der Dachkante, yr Höhe Dachkante, yc Höhe Dachmitte
const GREEN = 'z gb gr yr yc';

const MODELS = [];

// -------------------------------------------------------------------------------------
// 1) Valtora Fiamma – Mittelmotor-Sportwagen, Heckantrieb.
//    Flache Schnauze mit schmalen, nach hinten gezogenen Scheinwerfern, Luftkanal in der Haube,
//    große Lufteinlässe vor den Hinterrädern, Lamellen auf der Motorabdeckung,
//    Abrisskante statt Flügel, je zwei runde Rückleuchten.
// -------------------------------------------------------------------------------------
MODELS.push({
  brand: 'Valtora', model: 'Fiamma', engine: 'mid', mass: 1450,
  L: 4.61, W: 1.98, base: 2.65, axleF: 1.275,
  rF: 0.34, rR: 0.35, trackF: 1.68, trackR: 1.64, tireF: 0.245, tireR: 0.3,
  body: tab(BODY, [
    [-2.305, 0.28, 0.28, 0.88, 0.6, 0.85, 0.9, 0.64, 0.95, 0.955],
    [-2.25, 0.2, 0.22, 0.94, 0.61, 0.905, 0.92, 0.69, 0.962, 0.952],
    [-2.0, 0.14, 0.18, 0.975, 0.64, 0.935, 0.935, 0.72, 0.955, 0.945],
    [-1.375, 0.12, 0.17, 0.99, 0.77, 0.94, 0.955, 0.74, 0.96, 0.935],
    [-0.95, 0.12, 0.16, 0.975, 0.6, 0.91, 0.93, 0.74, 0.935, 0.925],
    [-0.45, 0.12, 0.15, 0.945, 0.46, 0.88, 0.885, 0.72, 0.9, 0.9],
    [0.1, 0.12, 0.15, 0.95, 0.44, 0.9, 0.86, 0.74, 0.865, 0.865],
    [0.65, 0.12, 0.15, 0.965, 0.52, 0.925, 0.82, 0.77, 0.83, 0.83],
    [1.275, 0.12, 0.15, 0.985, 0.745, 0.93, 0.78, 0.73, 0.79, 0.7],
    [1.8, 0.12, 0.14, 0.955, 0.52, 0.88, 0.66, 0.62, 0.675, 0.6],
    [2.1, 0.13, 0.14, 0.88, 0.38, 0.82, 0.56, 0.52, 0.565, 0.52],
    [2.25, 0.15, 0.16, 0.8, 0.34, 0.74, 0.48, 0.46, 0.485, 0.465],
    [2.305, 0.17, 0.18, 0.72, 0.3, 0.66, 0.42, 0.4, 0.425, 0.415],
  ]),
  green: tab(GREEN, [
    [-1.98, 0.5, 0.48, 0.9, 0.9],
    [-1.6, 0.58, 0.5, 1.0, 1.01],
    [-1.15, 0.63, 0.52, 1.08, 1.1],
    [-0.62, 0.68, 0.54, 1.165, 1.19],
    [-0.2, 0.71, 0.555, 1.19, 1.21],
    [0.02, 0.72, 0.57, 1.18, 1.205],
    [0.4, 0.735, 0.63, 1.055, 1.075],
    [0.78, 0.745, 0.71, 0.82, 0.82],
  ]),
  cabin: { ws: 0.78, rf: 0.02, rr: -0.62, re: -1.98 },
  floor: [-0.75, 0.78],
  seat: { z: -0.32, x: 0.36 },
  greenLo: (z, v) => (z < -0.66 ? (v > 0.5 ? 'trim:#141414' : 'paint') : v > 0.5 && z < 0.04 ? 'paint' : 'glass'),
  details(k) {
    const { hi, zF, zR, vy, vx } = k;
    const n = hi ? 1 : 0;
    // --- Kabine: Dach, A-Säulen, Fensterrahmen, Buttresses, Motorabdeckung mit Lamellen
    if (hi) {
      k.gz('paint', { z0: -0.66, z1: 0.06, vA: 0.46, vB: 1, n: 14, m: 6 });
      k.gs('paint', { line: (t) => [lerp(0.7, 0.02, t), 0.5], w: 0.07, n: 10 });
      k.gz('trim:' + BLACK, { z0: 0.760, z1: 0.79, vA: 0, vB: 1, n: 2, m: 8, off: 0.004 });
      k.gz('trim:' + BLACK, { z0: -0.64, z1: 0.7, vA: 0, vB: (z) => k.G.vStep(z, 0, 0.022), n: 14, m: 1, off: 0.004 });
      // Seitenfenster hinten abgerundet, dahinter die Buttresses in Lackfarbe
      k.gv('paint', { v0: 0, v1: 0.53, zA: -2.0, zB: (v) => -0.74 + 0.26 * Math.sqrt(v / 0.53), n: 14, m: 6 });
      // Motorabdeckung: dunkel mit hellen Lamellen
      k.gz('trim:#101112', { z0: -1.95, z1: -0.64, vA: 0.5, vB: 1, n: 10, m: 4, off: 0.005 });
      for (let i = 0; i < 7; i++) {
        const z = -1.82 + i * 0.165;
        k.gz('trim:#3a3c40', { z0: z, z1: z + 0.05, vA: 0.56, vB: 1, n: 1, m: 4, off: 0.011 });
      }
    }
    // --- Front: Luftkanal in der Haube, Scheinwerfer, Einlässe, Splitter
    // S-Kanal: ein breiter, flacher Schlitz kurz hinter der Haubenkante
    k.bz('trim:' + BLACK, { z0: 1.9, z1: 2.07, vA: (z) => vx(z, 0.36 + (z - 1.9) * 0.6), vB: 1, n: 3 * n + 1, m: 3 * n + 1 });
    if (hi) k.bz('trim:#2b2d31', { z0: 1.93, z1: 1.95, vA: (z) => vx(z, 0.36), vB: 1, n: 1, m: 3, off: 0.01 });
    // Scheinwerfer: schmale, nach hinten oben gezogene Schlitze an den Kotflügelecken
    const hv0 = KB[3] - 0.07;
    const hv1 = KB[3] + 0.09;
    const hz = (v, front) => (front ? 2.24 - (v - hv0) * 0.55 : 1.84 - (v - hv0) * 1.1);
    k.bv('trim:' + DARK, { v0: hv0 - 0.012, v1: hv1 + 0.012, zA: (v) => hz(v, false) - 0.02, zB: (v) => hz(v, true) + 0.01, n: 6 * n + 2, m: 3 * n + 1, off: 0.006 });
    k.bv('light:' + HEAD, { v0: hv0 + 0.02, v1: hv1 - 0.03, zA: (v) => hz(v, false) + 0.1, zB: (v) => hz(v, true) - 0.04, n: 5 * n + 1, m: 2 * n + 1, off: 0.01 });
    if (hi) k.bs('light:#ffffff', { line: (t) => [lerp(1.86, 2.2, t), hv1 - 0.01 - t * 0.02], w: 0.018, n: 8, off: 0.012 });
    // große Einlässe an den Ecken der Front und mittiger Grill
    k.bv('trim:' + BLACK, { v0: KB[1] + 0.02, v1: KB[2] + 0.06, zA: (v) => 2.02 + (v - KB[1]) * 0.25, zB: 2.305, n: 4 * n + 1, m: 3 * n + 1 });
    // breiter Mittel-Einlass mit Querflügel in Wagenfarbe
    k.capPlate('trim:' + BLACK, [[-0.6, 0.19], [0.6, 0.19], [0.62, 0.25], [0.5, 0.34], [-0.5, 0.34], [-0.62, 0.25]], true);
    k.capPlate('paint', [[-0.56, 0.255], [0.56, 0.255], [0.56, 0.272], [-0.56, 0.272]], true, 0.02);
    if (hi) {
      for (let i = 0; i < 3; i++) k.capPlate('trim:#2b2d31', [[-0.5, 0.205 + i * 0.016], [0.5, 0.205 + i * 0.016], [0.5, 0.211 + i * 0.016], [-0.5, 0.211 + i * 0.016]], true, 0.016);
    }
    k.add('trim:' + CARBON, sideExtrude([[1.98, 0.1], [2.34, 0.1], [2.34, 0.125], [2.0, 0.135]], 1.62));
    // --- Seite: Schweller, Lufteinlass vor dem Hinterrad, Türfuge, Spiegel
    k.bz('trim:' + CARBON, { z0: zR + 0.42, z1: zF - 0.42, vA: KB[1], vB: (z) => vy(z, 0.235), n: 6 * n + 1, m: 1 });
    k.bz('trim:' + BLACK, {
      z0: -1.0, z1: -0.46, n: 8 * n + 1, m: 3 * n + 1,
      vA: (z) => vy(z, 0.5 + 0.3 * sm(Math.min(1, (-0.46 - z) / 0.54))),
      vB: (z) => vy(z, 0.84),
    });
    if (hi) {
      for (const z of [0.64, -0.47]) k.bv('trim:#0c0c0d', { v0: KB[1] + 0.03, v1: KB[3] - 0.01, zA: z - 0.004, zB: z + 0.004, n: 1, m: 8, off: 0.003 });
      k.mirrors({ z: 0.56, y: 0.86, reach: 0.11, size: [0.08, 0.07, 0.15] });
    }
    // --- Heck: Gitter, Rückleuchten (je zwei rund), Diffusor, Endrohre
    k.capPlate('trim:' + BLACK, [[-0.82, 0.31], [0.82, 0.31], [0.78, 0.62], [-0.78, 0.62]], false);
    if (hi) for (let i = 0; i < 5; i++) k.capPlate('trim:#2e3034', [[-0.72, 0.37 + i * 0.05], [0.72, 0.37 + i * 0.05], [0.72, 0.382 + i * 0.05], [-0.72, 0.382 + i * 0.05]], false, 0.02);
    for (const x of [0.5, 0.71]) {
      k.capPlate2('trim:' + DARK, ellipse(x, 0.79, 0.085, 0.085, hi ? 18 : 8), false, 0.014);
      k.capPlate2('light:' + TAIL, ellipse(x, 0.79, 0.066, 0.066, hi ? 18 : 8), false, 0.022);
      if (hi) k.capPlate2('trim:' + DARK, ellipse(x, 0.79, 0.03, 0.03, 12), false, 0.026);
    }
    k.add('trim:' + CARBON, sideExtrude([[-2.33, 0.12], [-1.9, 0.12], [-2.31, 0.32]], 1.5));
    if (hi) for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) k.add('trim:' + CARBON, sideExtrude([[-2.32, 0.12], [-2.0, 0.12], [-2.32, 0.27]], 0.018, x));
    for (const x of [0.28, -0.28]) {
      k.add('trim:#2d2f33', at(cyl(0.055, 0.055, 0.1, hi ? 14 : 6), x, 0.42, -2.32, Math.PI / 2));
      if (hi) k.add('trim:#060606', at(cyl(0.04, 0.04, 0.02, 12), x, 0.42, -2.372, Math.PI / 2));
    }
    k.lamps = { hx: 0.68, hy: 0.6, hz: 2.12, tx: 0.6, ty: 0.79, tz: -2.36 };
  },
  wheel: { type: 'double', spokes: 5, color: '#9a9ea4', lip: '#b8bcc2', caliper: '#d4af00' },
  palette: ['#f5c400', '#f5c400', '#c1121f', '#c1121f', BLACK, '#f2f2f0', '#a9adb2', '#1e4fb8'],
  perf: { Pw: 299, aT: 9.7, vmax: 330, brake: 16.5 },
  // V8 hinter den Sitzen, hell und kreischend
  motor: { cyl: 8, idle: 1000, red: 8000, launch: 4500, gears: 7, sub: 0.28, rasp: 0.55, bright: 1.1, box: 'dct' },
  tips: [[0.28, 0.42, -2.38], [-0.28, 0.42, -2.38]], // Endrohre: x, y, z (und wie steil nach oben)
  handling: { grip: 25, maxSteer: 0.6, steerRate: 15, yawResp: 22, driftYaw: 2.5, driftHold: 0.6, driftLose: 2.0, slideGrip: 1.0, power: 0.5, roll: 0.005 },
});

// -------------------------------------------------------------------------------------
// 2) Ardenza Saetta – V12-Keil, Allrad.
//    Extrem flach und kantig, Frontscheibe in einer Linie mit der Haube, eckige Radhäuser,
//    riesige dreieckige Einlässe vorne, Lufthutzen auf den hinteren Kotflügeln,
//    Y-Scheinwerfer und Y-Rückleuchten, großer Flügel, offenes schwarzes Heck.
// -------------------------------------------------------------------------------------
MODELS.push({
  brand: 'Ardenza', model: 'Saetta', engine: 'mid', mass: 1550,
  L: 4.94, W: 2.1, base: 2.7, axleF: 1.37,
  rF: 0.33, rR: 0.355, trackF: 1.72, trackR: 1.7, tireF: 0.255, tireR: 0.345,
  arch: 'hex', archGap: 0.045, crease: true, fenderCrease: true, creaseAngle: 0.42,
  body: tab(BODY, [
    [-2.47, 0.3, 0.32, 0.95, 0.6, 0.92, 0.93, 0.76, 0.94, 0.935],
    [-2.35, 0.22, 0.26, 1.0, 0.6, 0.96, 0.955, 0.8, 0.965, 0.955],
    [-2.0, 0.13, 0.2, 1.04, 0.64, 0.99, 0.975, 0.82, 0.99, 0.975],
    [-1.33, 0.11, 0.17, 1.05, 0.79, 1.0, 0.98, 0.8, 1.0, 0.975],
    [-0.75, 0.11, 0.15, 1.0, 0.5, 0.95, 0.93, 0.78, 0.94, 0.925],
    [-0.4, 0.11, 0.15, 0.97, 0.42, 0.93, 0.9, 0.78, 0.91, 0.9],
    [0.3, 0.11, 0.14, 0.95, 0.42, 0.9, 0.84, 0.74, 0.85, 0.84],
    [0.9, 0.11, 0.14, 0.98, 0.52, 0.93, 0.8, 0.74, 0.81, 0.78],
    [1.37, 0.11, 0.13, 1.0, 0.72, 0.95, 0.755, 0.72, 0.76, 0.69],
    [2.0, 0.1, 0.12, 0.99, 0.42, 0.94, 0.55, 0.66, 0.56, 0.52],
    [2.3, 0.1, 0.11, 0.86, 0.3, 0.8, 0.45, 0.5, 0.46, 0.45],
    [2.47, 0.12, 0.13, 0.6, 0.22, 0.54, 0.34, 0.33, 0.355, 0.35],
  ]),
  green: tab(GREEN, [
    [-2.25, 0.55, 0.47, 0.97, 0.97],
    [-1.6, 0.62, 0.5, 1.03, 1.035],
    [-1.0, 0.68, 0.53, 1.07, 1.08],
    [-0.5, 0.7, 0.55, 1.125, 1.135],
    [0.0, 0.72, 0.56, 1.12, 1.135],
    [0.6, 0.74, 0.62, 0.98, 1.0],
    [1.08, 0.76, 0.72, 0.775, 0.775],
  ]),
  cabin: { ws: 1.08, rf: 0.0, rr: -0.5, re: -2.25 },
  floor: [-0.62, 1.08],
  seat: { z: -0.18, x: 0.38 },
  greenLo: (z, v) => (z < -0.55 ? (v > 0.5 ? 'trim:#141414' : (z < -0.9 ? 'paint' : 'glass')) : v > 0.5 && z < 0.03 ? 'trim:' + BLACK : 'glass'),
  details(k) {
    const { hi, zF, zR, vy, vx } = k;
    const n = hi ? 1 : 0;
    // --- Kabine: schwarzes Dach, schwarze A-Säulen, kleines Dreiecksfenster hinter der Tür
    k.gz('trim:' + BLACK, { z0: -0.55, z1: 0.04, vA: 0.46, vB: 1, n: 8 * n + 2, m: 4 * n + 1, off: 0.006 });
    if (hi) {
      k.gs('trim:' + BLACK, { line: (t) => [lerp(1.0, 0.0, t), 0.5], w: 0.065, n: 12 });
      k.gz('trim:' + BLACK, { z0: 1.055, z1: 1.085, vA: 0, vB: 1, n: 2, m: 8, off: 0.004 });
      k.gz('trim:' + BLACK, { z0: -0.9, z1: 1.0, vA: 0, vB: (z) => k.G.vStep(z, 0, 0.02), n: 16, m: 1, off: 0.004 });
      // Türfenster endet schräg, dahinter Dreiecksfenster, dann Lack
      k.gv('trim:' + BLACK, { v0: 0, v1: 0.53, zA: (v) => -0.52 - v * 0.3, zB: (v) => -0.47 - v * 0.3, n: 1, m: 6, off: 0.006 });
      k.gv('paint', { v0: 0, v1: 0.53, zA: -2.27, zB: (v) => -0.95 + v * 0.55, n: 14, m: 6 });
      // Motorabdeckung: schwarz mit Sechseck-Lamellen (als Querstreben angedeutet)
      k.gz('trim:#101112', { z0: -2.22, z1: -0.53, vA: 0.48, vB: 1, n: 12, m: 4, off: 0.005 });
      for (let i = 0; i < 8; i++) {
        const z = -2.1 + i * 0.19;
        k.gz('trim:#34363a', { z0: z, z1: z + 0.035, vA: 0.55, vB: 1, n: 1, m: 4, off: 0.011 });
      }
      k.gs('trim:#34363a', { line: (t) => [lerp(-2.15, -0.6, t), 0.995], w: 0.04, n: 6, off: 0.011, mirror: false });
    }
    // --- Haube: zwei schwarze Luftauslässe, Mittelkante
    for (const [x0, x1] of [[0.12, 0.42]]) {
      k.bz('trim:' + BLACK, { z0: 1.55, z1: 1.9, vA: (z) => vx(z, x1 - (1.9 - z) * 0.35), vB: (z) => vx(z, x0), n: 3 * n + 1, m: 2 * n + 1 });
    }
    // --- Scheinwerfer: kantiges Gehäuse mit Y-Tagfahrlicht
    const hv0 = KB[3] - 0.05;
    const hv1 = KB[3] + 0.1;
    k.bv('trim:' + DARK, { v0: hv0, v1: hv1, zA: (v) => 1.88 - (v - hv0) * 1.4, zB: (v) => 2.33 - (v - hv0) * 0.9, n: 5 * n + 2, m: 3 * n + 1, off: 0.006 });
    k.bv('light:' + HEAD, { v0: hv0 + 0.04, v1: hv1 - 0.03, zA: (v) => 2.12 - (v - hv0) * 1.3, zB: (v) => 2.27 - (v - hv0) * 0.9, n: 2 * n + 1, m: 1 * n + 1, off: 0.01 });
    if (hi) {
      k.bs('light:#ffffff', { line: (t) => [lerp(1.92, 2.12, t), hv1 - 0.02 - t * 0.05], w: 0.016, n: 6, off: 0.012 });
      k.bs('light:#ffffff', { line: (t) => [lerp(2.04, 2.2, t), hv0 + 0.075 - t * 0.04], w: 0.016, n: 6, off: 0.012 });
    }
    // --- Front: riesige dreieckige Einlässe, Splitter
    k.bv('trim:' + BLACK, { v0: KB[1] + 0.01, v1: KB[3] - 0.03, zA: (v) => 1.9 + (v - KB[1]) * 1.2, zB: 2.47, n: 12 * n + 2, m: 6 * n + 1, off: 0.008 });
    k.capPlate2('trim:' + BLACK, [[0.1, 0.13], [0.56, 0.13], [0.53, 0.27], [0.24, 0.27]], true);
    if (hi) for (let i = 0; i < 3; i++) k.capPlate2('trim:#2e3034', [[0.16 + i * 0.02, 0.16 + i * 0.04], [0.52, 0.16 + i * 0.04], [0.52, 0.17 + i * 0.04], [0.17 + i * 0.02, 0.17 + i * 0.04]], true, 0.02);
    k.add('trim:' + CARBON, sideExtrude([[2.05, 0.09], [2.5, 0.09], [2.5, 0.115], [2.1, 0.13]], 1.62));
    // --- Seite: Schweller, Einlass vor dem Hinterrad, Hutze auf dem Kotflügel, Türfuge
    k.bz('trim:' + CARBON, { z0: zR + 0.45, z1: zF - 0.45, vA: KB[1], vB: (z) => vy(z, 0.24), n: 5 * n + 1, m: 1 });
    k.bv('trim:' + BLACK, { v0: KB[1] + 0.02, v1: (KB[2] + KB[3]) / 2, zA: (v) => -0.92 + (v - KB[1]) * 0.3, zB: (v) => -0.48 - (v - KB[1]) * 0.75, n: 6 * n + 1, m: 3 * n + 1 });
    k.bz('trim:' + BLACK, { z0: -1.02, z1: -0.5, vA: (z) => KB[3] - 0.035, vB: (z) => KB[3] + 0.07 * sm(Math.min(1, (-0.5 - z) / 0.35)) + 0.01, n: 6 * n + 1, m: 2 * n + 1 });
    if (hi) {
      for (const z of [0.98, -0.45]) k.bv('trim:#0c0c0d', { v0: KB[1] + 0.03, v1: KB[3] - 0.01, zA: z - 0.004, zB: z + 0.004, n: 1, m: 8, off: 0.003 });
      k.mirrors({ z: 0.88, y: 0.83, reach: 0.12, size: [0.08, 0.06, 0.16], key: 'trim:' + BLACK });
    }
    // --- Heck: offenes schwarzes Gitter, Y-Rückleuchten, Sechseck-Endrohre, Diffusor, Flügel
    k.capPlate('trim:#151618', [[-0.9, 0.33], [0.9, 0.33], [0.88, 0.86], [-0.88, 0.86]], false, 0.006);
    if (hi) for (let i = 0; i < 9; i++) k.capRect('trim:#2a2c30', -0.84, 0.36 + i * 0.054, 0.84, 0.368 + i * 0.054, false, 0.012);
    k.yLight('light:' + TAIL, 0.72, 0.8, 0.13, false, 0.03);
    k.capRect('light:' + TAIL, 0.52, 0.86, 0.93, 0.885, false, 0.02, true);
    for (const x of [0.14, -0.14]) {
      k.add('trim:#3a3c40', at(cyl(0.075, 0.075, 0.12, 6), x, 0.6, -2.48, Math.PI / 2, 0, Math.PI / 6));
      if (hi) k.add('trim:#050505', at(cyl(0.058, 0.058, 0.02, 6), x, 0.6, -2.543, Math.PI / 2, 0, Math.PI / 6));
    }
    k.add('trim:' + CARBON, sideExtrude([[-2.52, 0.1], [-2.0, 0.1], [-2.48, 0.34]], 1.7));
    if (hi) for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) k.add('trim:' + CARBON, sideExtrude([[-2.52, 0.1], [-2.1, 0.1], [-2.52, 0.3]], 0.018, x));
    k.wing({ z: -2.22, y: 1.14, span: 1.92, chord: 0.33, t: 0.04, aoa: 0.1, plateH: 0.2, mounts: hi ? [{ x: 0.36, y0: 0.96, z0: -2.15 }] : [] });
    k.lamps = { hx: 0.74, hy: 0.5, hz: 2.2, tx: 0.72, ty: 0.8, tz: -2.52 };
  },
  wheel: { type: 'y', spokes: 5, color: '#2c2e33', lip: '#3d4046', caliper: '#e0b400', lock: '#55585e' },
  palette: ['#4cc21a', '#4cc21a', '#ff7a00', '#f2c200', BLACK, '#f2f2f0', '#5b2a86'],
  perf: { Pw: 267, aT: 10.0, vmax: 350, brake: 16.5 },
  // V12, sehr hoch drehend und glatt
  motor: { cyl: 12, idle: 950, red: 8700, launch: 4200, gears: 7, sub: 0.14, rasp: 0.4, bright: 1.25, box: 'single' },
  tips: [[0.14, 0.6, -2.55], [-0.14, 0.6, -2.55]], // Endrohre: x, y, z (und wie steil nach oben)
  handling: { grip: 26, maxSteer: 0.58, steerRate: 13, yawResp: 20, driftYaw: 2.1, driftHold: 1.1, driftLose: 2.6, slideGrip: 1.6, power: 0, roll: 0.005 },
});

// -------------------------------------------------------------------------------------
// 3) Vossberg Sprint RS – Heckmotor-Coupé, Heckantrieb.
//    Hohe, runde vordere Kotflügel mit ovalen Scheinwerfern, tiefe Haube dazwischen,
//    hohe Kabine mit gerundetem Fließheck, breite Hüften hinten, Leuchtband über das
//    ganze Heck, riesiger Schwanenhals-Flügel, Felgen mit Zentralverschluss.
// -------------------------------------------------------------------------------------
MODELS.push({
  brand: 'Vossberg', model: 'Sprint RS', engine: 'rear', mass: 1450,
  L: 4.57, W: 1.9, base: 2.457, axleF: 1.315,
  rF: 0.35, rR: 0.367, trackF: 1.62, trackR: 1.58, tireF: 0.275, tireR: 0.335,
  body: tab(BODY, [
    [-2.285, 0.3, 0.3, 0.82, 0.58, 0.76, 0.84, 0.58, 0.86, 0.86],
    [-2.15, 0.22, 0.25, 0.88, 0.6, 0.83, 0.87, 0.64, 0.885, 0.885],
    [-1.6, 0.15, 0.2, 0.935, 0.64, 0.885, 0.92, 0.72, 0.94, 0.94],
    [-1.142, 0.13, 0.16, 0.95, 0.8, 0.9, 0.93, 0.75, 0.955, 0.95],
    [-0.6, 0.13, 0.15, 0.925, 0.5, 0.885, 0.9, 0.74, 0.915, 0.91],
    [0.0, 0.13, 0.15, 0.9, 0.42, 0.86, 0.88, 0.72, 0.89, 0.89],
    [0.55, 0.13, 0.15, 0.91, 0.46, 0.855, 0.855, 0.7, 0.875, 0.865],
    [0.9, 0.13, 0.15, 0.925, 0.62, 0.86, 0.82, 0.66, 0.85, 0.75],
    [1.315, 0.13, 0.15, 0.935, 0.76, 0.86, 0.8, 0.62, 0.86, 0.66],
    [1.7, 0.13, 0.15, 0.93, 0.56, 0.86, 0.75, 0.62, 0.82, 0.6],
    [2.0, 0.14, 0.15, 0.91, 0.45, 0.85, 0.68, 0.62, 0.74, 0.56],
    [2.2, 0.16, 0.17, 0.85, 0.36, 0.79, 0.56, 0.6, 0.6, 0.5],
    [2.285, 0.2, 0.2, 0.74, 0.3, 0.68, 0.48, 0.52, 0.5, 0.46],
  ]),
  green: tab(GREEN, [
    [-1.95, 0.46, 0.42, 0.9, 0.9],
    [-1.5, 0.56, 0.49, 1.04, 1.05],
    [-1.2, 0.61, 0.52, 1.12, 1.13],
    [-0.8, 0.66, 0.54, 1.24, 1.26],
    [-0.45, 0.69, 0.55, 1.3, 1.322],
    [-0.15, 0.7, 0.56, 1.28, 1.31],
    [0.3, 0.72, 0.62, 1.08, 1.1],
    [0.6, 0.74, 0.7, 0.86, 0.86],
  ]),
  cabin: { ws: 0.6, rf: -0.15, rr: -0.75, re: -1.95 },
  hoodCrown: -0.03,
  floor: [-0.9, 0.6],
  seat: { z: -0.38, x: 0.37 },
  greenLo: (z, v) => (v > 0.5 && z > -0.8 && z < -0.12 ? 'paint' : v < 0.5 && z < -1.1 ? 'paint' : 'glass'),
  details(k) {
    const { hi, zF, zR, vy, vx } = k;
    const n = hi ? 1 : 0;
    // --- Kabine: Dach in Lackfarbe, schmale Säulen, hinteres Seitenfenster mit runder Spitze
    if (hi) {
      k.gz('paint', { z0: -0.8, z1: -0.1, vA: 0.46, vB: 1, n: 12, m: 6 });
      k.gs('paint', { line: (t) => [lerp(0.52, -0.15, t), 0.5], w: 0.06, n: 10 });
      k.gz('trim:' + BLACK, { z0: 0.575, z1: 0.605, vA: 0, vB: 1, n: 2, m: 8, off: 0.004 });
      k.gz('trim:' + BLACK, { z0: -1.15, z1: 0.54, vA: 0, vB: (z) => k.G.vStep(z, 0, 0.02), n: 14, m: 1, off: 0.004 });
      // B-Säule (schwarz) und C-Säule (Lack) mit gerundetem Fensterende
      k.gv('trim:' + BLACK, { v0: 0, v1: 0.52, zA: (v) => -0.6 - v * 0.1, zB: (v) => -0.54 - v * 0.1, n: 1, m: 6, off: 0.006 });
      k.gv('paint', { v0: 0, v1: 0.53, zA: -1.97, zB: (v) => -1.12 + 0.3 * Math.pow(v / 0.53, 0.7), n: 12, m: 6 });
      // Heckscheibe endet, darunter Motordeckel mit Lamellen (auf der Karosserie)
    }
    // Motordeckel-Gitter und Abrisskante
    k.bz('trim:#111214', { z0: -2.2, z1: -1.92, vA: (z) => vx(z, 0.55), vB: 1, n: 3 * n + 1, m: 2 * n + 1 });
    if (hi) for (let i = 0; i < 4; i++) {
      const z = -2.16 + i * 0.065;
      k.bz('trim:#3c3e42', { z0: z, z1: z + 0.02, vA: (zz) => vx(zz, 0.5), vB: 1, n: 1, m: 3, off: 0.01 });
    }
    // --- Haube: zwei große Luftauslässe, Lamellen auf den vorderen Kotflügeln
    k.bz('trim:' + BLACK, { z0: 1.35, z1: 1.72, vA: (z) => vx(z, 0.42), vB: (z) => vx(z, 0.1), n: 3 * n + 1, m: 2 * n + 1 });
    if (hi) {
      k.bz('trim:#0d0d0e', { z0: 0.98, z1: 1.5, vA: (z) => vx(z, 0.86), vB: (z) => vx(z, 0.7), n: 6, m: 2, off: 0.006 });
      for (let i = 0; i < 7; i++) {
        const z = 1.02 + i * 0.065;
        k.bz('trim:#3a3c40', { z0: z, z1: z + 0.022, vA: (zz) => vx(zz, 0.85), vB: (zz) => vx(zz, 0.71), n: 1, m: 2, off: 0.01 });
      }
    }
    // --- ovale Scheinwerfer vorne auf den Kotflügeln, mit vier Leuchtpunkten
    const hc = { zc: 2.05, vc: KB[3] + 0.13, az: 0.1, bv: 0.12 };
    k.be('trim:' + DARK, { ...hc, az: hc.az + 0.02, bv: hc.bv + 0.02, n: 8 * n + 4, m: 6 * n + 2, off: 0.007 });
    k.be('light:' + HEAD, { ...hc, n: 8 * n + 4, m: 6 * n + 2, off: 0.012 });
    if (hi) for (const [dz, dv] of [[0.05, 0.05], [-0.05, 0.05], [0.05, -0.05], [-0.05, -0.05]]) {
      k.be('light:#ffffff', { zc: hc.zc + dz, vc: hc.vc + dv * 0.6, az: 0.018, bv: 0.018, n: 4, m: 3, off: 0.016 });
    }
    // --- Front: drei Lufteinlässe, Splitter
    k.capPlate('trim:' + BLACK, [[-0.46, 0.2], [0.46, 0.2], [0.42, 0.36], [-0.42, 0.36]], true);
    k.bv('trim:' + BLACK, { v0: KB[1] + 0.02, v1: KB[2] + 0.05, zA: (v) => 2.06 + (v - KB[1]) * 0.2, zB: 2.285, n: 3 * n + 1, m: 3 * n + 1 });
    if (hi) for (let i = 0; i < 4; i++) k.capRect('trim:#2e3034', -0.42, 0.225 + i * 0.035, 0.42, 0.233 + i * 0.035, true, 0.02);
    if (hi) for (const x of [-0.16, 0.16]) k.capRect('trim:#2e3034', x - 0.008, 0.2, x + 0.008, 0.36, true, 0.022);
    k.add('trim:' + CARBON, sideExtrude([[2.0, 0.11], [2.33, 0.11], [2.33, 0.135], [2.05, 0.145]], 1.55));
    // --- Seite: Auslass hinter dem Vorderrad, Schweller, Türfuge, Spiegel
    k.bv('trim:' + BLACK, { v0: KB[2] - 0.04, v1: KB[3] - 0.06, zA: 0.86, zB: (v) => 0.93 + (v - KB[2]) * 0.2, n: 2 * n + 1, m: 2 * n + 1 });
    k.bz('trim:' + CARBON, { z0: zR + 0.42, z1: zF - 0.42, vA: KB[1], vB: (z) => vy(z, 0.23), n: 5 * n + 1, m: 1 });
    if (hi) {
      for (const z of [0.6, -0.62]) k.bv('trim:#0c0c0d', { v0: KB[1] + 0.03, v1: KB[3] - 0.01, zA: z - 0.004, zB: z + 0.004, n: 1, m: 8, off: 0.003 });
      k.mirrors({ z: 0.42, y: 0.88, reach: 0.12, size: [0.08, 0.07, 0.16] });
    }
    // --- Heck: Leuchtband, schwarzer Unterteil, mittige Doppel-Endrohre, Flügel
    k.capRect('light:' + TAIL, -0.72, 0.76, 0.72, 0.785, false, 0.02);
    k.capRect('light:' + TAIL, 0.6, 0.64, 0.74, 0.78, false, 0.016, true);
    if (hi) for (let i = 0; i < 10; i++) k.capRect('trim:#4a0d10', -0.66 + i * 0.145, 0.762, -0.645 + i * 0.145, 0.783, false, 0.024);
    k.capPlate('trim:' + BLACK, [[-0.76, 0.3], [0.76, 0.3], [0.72, 0.5], [-0.72, 0.5]], false);
    for (const x of [0.09, -0.09]) {
      k.add('trim:#4a4c50', at(cyl(0.06, 0.06, 0.12, hi ? 14 : 6), x, 0.4, -2.3, Math.PI / 2));
      if (hi) k.add('trim:#050505', at(cyl(0.045, 0.045, 0.02, 12), x, 0.4, -2.355, Math.PI / 2));
    }
    k.add('trim:' + CARBON, sideExtrude([[-2.33, 0.12], [-1.95, 0.12], [-2.3, 0.3]], 1.4));
    k.wing({ z: -2.07, y: 1.34, span: 1.62, chord: 0.38, t: 0.045, aoa: 0.14, plateH: 0.22, mounts: hi ? [{ x: 0.3, y0: 0.89, z0: -1.9, type: 'swan' }] : [] });
    k.lamps = { hx: 0.72, hy: 0.72, hz: 2.08, tx: 0.66, ty: 0.72, tz: -2.34 };
  },
  wheel: { type: 'spoke', spokes: 10, width: 0.06, color: '#c3c7cd', lip: '#d3d6db', caliper: '#c8102e', lock: '#d01818' },
  palette: ['#b9bdc2', '#b9bdc2', '#f2f2f0', '#c8102e', '#1f6fd1', '#3a8f3a', BLACK, '#f2d000'],
  perf: { Pw: 192, aT: 9.1, vmax: 296, brake: 17 },
  // Sechszylinder-Boxer im Heck, metallisch, dreht bis 9000
  motor: { cyl: 6, idle: 900, red: 9000, launch: 5200, gears: 7, sub: 0.35, rasp: 0.75, bright: 1.0, box: 'dct' },
  tips: [[0.09, 0.4, -2.37], [-0.09, 0.4, -2.37]], // Endrohre: x, y, z (und wie steil nach oben)
  handling: { grip: 27, maxSteer: 0.6, steerRate: 17, yawResp: 24, driftYaw: 2.3, driftHold: 0.65, driftLose: 2.1, slideGrip: 1.0, power: 0.35, roll: 0.004 },
});

// -------------------------------------------------------------------------------------
// 4) Ashcombe Apex R – Track-Hypercar, Heckantrieb.
//    Tropfenförmige Glaskuppel mit Dachhutze, Glasfenster unten in den Türen,
//    Scheinwerfer in großen schwarzen Kanälen, Kiemen hinter den Vorderrädern,
//    tiefer Lufteinlass in der Flanke, Carbon-Unterteil, riesiger hoher Flügel,
//    Endrohre oben aus dem Heck.
// -------------------------------------------------------------------------------------
MODELS.push({
  brand: 'Ashcombe', model: 'Apex R', engine: 'mid', mass: 1400,
  L: 4.744, W: 1.958, base: 2.67, axleF: 1.372,
  rF: 0.327, rR: 0.348, trackF: 1.66, trackR: 1.62, tireF: 0.245, tireR: 0.315,
  crease: true, creaseAngle: 0.5,
  body: tab(BODY, [
    [-2.372, 0.32, 0.34, 0.88, 0.56, 0.82, 0.83, 0.62, 0.85, 0.8],
    [-2.25, 0.24, 0.27, 0.93, 0.58, 0.87, 0.85, 0.68, 0.87, 0.82],
    [-1.9, 0.14, 0.2, 0.97, 0.6, 0.9, 0.86, 0.72, 0.88, 0.84],
    [-1.298, 0.1, 0.13, 0.979, 0.75, 0.9, 0.88, 0.74, 0.9, 0.86],
    [-0.6, 0.1, 0.12, 0.94, 0.45, 0.87, 0.86, 0.74, 0.87, 0.85],
    [-0.0, 0.1, 0.12, 0.92, 0.42, 0.85, 0.83, 0.72, 0.84, 0.82],
    [0.6, 0.1, 0.12, 0.93, 0.46, 0.86, 0.8, 0.7, 0.81, 0.76],
    [0.95, 0.1, 0.12, 0.95, 0.55, 0.87, 0.77, 0.68, 0.79, 0.68],
    [1.372, 0.1, 0.12, 0.97, 0.71, 0.88, 0.74, 0.66, 0.76, 0.6],
    [2.0, 0.1, 0.11, 0.95, 0.4, 0.89, 0.56, 0.66, 0.6, 0.48],
    [2.25, 0.1, 0.11, 0.88, 0.28, 0.82, 0.42, 0.55, 0.43, 0.4],
    [2.372, 0.12, 0.13, 0.74, 0.22, 0.68, 0.32, 0.4, 0.33, 0.32],
  ]),
  green: tab(GREEN, [
    [-1.9, 0.3, 0.2, 0.86, 0.86],
    [-1.4, 0.42, 0.26, 0.98, 0.99],
    [-0.8, 0.58, 0.34, 1.12, 1.14],
    [-0.35, 0.66, 0.4, 1.2, 1.225],
    [0.1, 0.7, 0.44, 1.19, 1.22],
    [0.6, 0.72, 0.56, 1.0, 1.03],
    [1.05, 0.72, 0.68, 0.74, 0.74],
  ]),
  cabin: { ws: 1.05, rf: 0.1, rr: -0.4, re: -1.9 },
  floor: [-0.55, 1.05],
  seat: { z: -0.08, x: 0.34 },
  greenLo: (z, v) => (z < -0.45 ? 'trim:' + BLACK : v > 0.6 && z < 0.12 ? 'trim:' + BLACK : 'glass'),
  details(k) {
    const { hi, zF, zR, vy, vx } = k;
    const n = hi ? 1 : 0;
    // --- Kuppel: schwarzes Dach mit Hutze, schwarze Struktur hinter der Kabine
    k.gz('trim:' + BLACK, { z0: -0.45, z1: 0.14, vA: 0.6, vB: 1, n: 6 * n + 2, m: 4 * n + 1, off: 0.006 });
    if (hi) {
      k.gs('trim:' + BLACK, { line: (t) => [lerp(1.0, 0.1, t), 0.55], w: 0.06, n: 12 });
      k.gz('trim:' + BLACK, { z0: 1.025, z1: 1.055, vA: 0, vB: 1, n: 2, m: 8, off: 0.004 });
      k.gz('trim:' + BLACK, { z0: -1.92, z1: -0.42, vA: 0, vB: 1, n: 12, m: 7, off: 0.006 });
      for (let i = 0; i < 6; i++) {
        const z = -1.75 + i * 0.2;
        k.gz('trim:#34363a', { z0: z, z1: z + 0.04, vA: 0.6, vB: 1, n: 1, m: 3, off: 0.012 });
      }
      // Dachhutze
      k.add('trim:' + CARBON, sideExtrude([[-0.42, 1.2], [0.02, 1.2], [-0.02, 1.27], [-0.4, 1.27]], 0.26));
      k.add('trim:#050505', at(box(0.2, 0.055, 0.02), 0, 1.24, 0.005));
    }
    // --- Glasfenster unten in der Tür
    k.bv('glass', { v0: KB[2] - 0.005, v1: KB[3] - 0.045, zA: (v) => 0.15 + (v - KB[2]) * 0.4, zB: (v) => 0.75 - (v - KB[2]) * 0.5, n: 4 * n + 1, m: 2 * n + 1, off: 0.009 });
    // --- Front: Scheinwerfer in schwarzen Kanälen, Haubenauslässe, Splitter
    k.bv('trim:' + BLACK, { v0: KB[2] + 0.02, v1: KB[4], zA: (v) => 1.86 + (v - KB[2]) * 0.6, zB: 2.372, n: 4 * n + 2, m: 4 * n + 1 });
    k.bv('light:' + HEAD, { v0: KB[3] + 0.04, v1: KB[3] + 0.11, zA: (v) => 2.08 + (v - KB[3]) * 0.4, zB: (v) => 2.22 + (v - KB[3]) * 0.2, n: 2 * n + 1, m: n + 1, off: 0.012 });
    if (hi) k.bs('light:#ffffff', { line: (t) => [lerp(2.02, 2.2, t), KB[3] + 0.13 - t * 0.02], w: 0.014, n: 6, off: 0.014 });
    k.bz('trim:' + BLACK, { z0: 1.48, z1: 2.0, vA: (z) => vx(z, 0.3 + (z - 1.48) * 0.25), vB: 1, n: 3 * n + 1, m: 2 * n + 1 });
    if (hi) for (let i = 0; i < 4; i++) k.bz('trim:#2b2d31', { z0: 1.56 + i * 0.11, z1: 1.575 + i * 0.11, vA: (z) => vx(z, 0.3), vB: 1, n: 1, m: 3, off: 0.01 });
    k.capPlate('trim:' + BLACK, [[-0.5, 0.14], [0.5, 0.14], [0.42, 0.3], [-0.42, 0.3]], true);
    k.add('trim:' + CARBON, sideExtrude([[1.95, 0.08], [2.47, 0.08], [2.47, 0.105], [2.0, 0.125]], 1.8));
    // --- Seite: Kiemen hinter dem Vorderrad, großer Kanal vor dem Hinterrad, Carbon unten
    k.bv('trim:' + BLACK, { v0: KB[1] + 0.02, v1: KB[3] - 0.02, zA: 0.86, zB: (v) => 0.98 + (v - KB[1]) * 0.15, n: 2 * n + 1, m: 3 * n + 1 });
    if (hi) for (let i = 0; i < 4; i++) k.bv('trim:#3a3c40', { v0: KB[1] + 0.06 + i * 0.09, v1: KB[1] + 0.075 + i * 0.09, zA: 0.87, zB: 1.0, n: 1, m: 1, off: 0.01 });
    k.bz('trim:' + BLACK, { z0: -0.98, z1: -0.3, vA: (z) => vy(z, 0.5 + 0.12 * sm(Math.min(1, (-0.3 - z) / 0.68))), vB: (z) => vy(z, 0.79), n: 6 * n + 1, m: 3 * n + 1 });
    k.bz('trim:' + CARBON, { z0: -2.372, z1: 2.372, vA: KB[1], vB: (z) => vy(z, 0.3), n: 12 * n + 2, m: 1, off: 0.004 });
    if (hi) k.mirrors({ z: 0.92, y: 0.8, reach: 0.15, size: [0.08, 0.06, 0.15], key: 'trim:' + CARBON });
    // --- Heck: offenes Gitter, schmale Leuchtstreifen, Endrohre oben, Diffusor, großer Flügel
    k.capPlate('trim:#141517', [[-0.86, 0.34], [0.86, 0.34], [0.8, 0.78], [-0.8, 0.78]], false, 0.006);
    if (hi) for (let i = 0; i < 7; i++) k.capRect('trim:#2a2c30', -0.8, 0.38 + i * 0.055, 0.8, 0.39 + i * 0.055, false, 0.012);
    k.capRect('light:' + TAIL, 0.32, 0.79, 0.84, 0.81, false, 0.02, true);
    for (const x of [0, 0.11, -0.11]) {
      k.add('trim:#4a4c50', at(cyl(0.05, 0.05, 0.22, hi ? 12 : 6), x, 0.86, -2.15, -0.5));
      if (hi) k.add('trim:#050505', at(cyl(0.036, 0.036, 0.02, 10), x, 0.95, -2.2, -0.5));
    }
    k.add('trim:' + CARBON, sideExtrude([[-2.45, 0.09], [-1.9, 0.09], [-2.4, 0.36]], 1.7));
    if (hi) for (const x of [-0.65, -0.33, 0, 0.33, 0.65]) k.add('trim:' + CARBON, sideExtrude([[-2.45, 0.09], [-2.0, 0.09], [-2.45, 0.32]], 0.018, x));
    k.wing({ z: -2.2, y: 1.24, span: 1.78, chord: 0.42, t: 0.045, aoa: 0.2, plateH: 0.26, key: 'trim:' + CARBON, mounts: hi ? [{ x: 0.34, y0: 0.84, z0: -1.95, type: 'swan' }] : [] });
    k.lamps = { hx: 0.7, hy: 0.52, hz: 2.2, tx: 0.6, ty: 0.8, tz: -2.4 };
  },
  wheel: { type: 'spoke', spokes: 10, width: 0.055, color: '#3a3c41', lip: '#4a4d53', caliper: '#ff6a13', lock: '#ff6a13' },
  palette: ['#ff6a13', '#ff6a13', '#f2f2f0', BLACK, '#1a4fd6', '#5b5f66', '#e8c51a'],
  perf: { Pw: 354, aT: 10.0, vmax: 335, brake: 18 },
  // V8 mit zwei Turbos, rau und aggressiv
  motor: { cyl: 8, idle: 1050, red: 8200, launch: 4000, gears: 7, sub: 0.3, rasp: 0.7, bright: 0.95, box: 'dct' },
  tips: [[0.11, 0.97, -2.22, 0.9], [-0.11, 0.97, -2.22, 0.9]], // Endrohre: x, y, z (und wie steil nach oben)
  handling: { grip: 29, maxSteer: 0.6, steerRate: 16, yawResp: 24, driftYaw: 2.2, driftHold: 0.7, driftLose: 2.2, slideGrip: 1.1, power: 0.3, roll: 0.003 },
});

// -------------------------------------------------------------------------------------
// 5) Lamarque Orage – Luxus-Hypercar, Allrad.
//    Hufeisen-Grill, je vier kleine Scheinwerfer, rundliche kräftige Form,
//    geschwungene Chrom-Seitenlinie als Trennung zur dunklen Heckpartie,
//    Mittelfinne über Dach und Heck, durchgehendes Leuchtband, versenkter Flügel.
// -------------------------------------------------------------------------------------
const ORAGE_DARK = '#16181d';
const cLine = (t) => {
  // Chrom-Bogen: von der Dachkante hinter der Tür nach unten und nach vorne bis zur Tür
  const pts = [[-0.62, 0.92], [-0.88, 0.8], [-0.95, 0.58], [-0.82, 0.38], [-0.45, 0.31], [0.35, 0.3]];
  const f = t * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(f));
  const u = f - i;
  return [lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)];
};
MODELS.push({
  brand: 'Lamarque', model: 'Orage', engine: 'mid', mass: 1950,
  L: 4.544, W: 2.038, base: 2.711, axleF: 1.332,
  rF: 0.34, rR: 0.355, trackF: 1.74, trackR: 1.68, tireF: 0.285, tireR: 0.345,
  body: tab(BODY, [
    [-2.272, 0.3, 0.32, 0.9, 0.56, 0.86, 0.92, 0.72, 0.94, 0.935],
    [-2.2, 0.22, 0.26, 0.95, 0.58, 0.9, 0.95, 0.76, 0.965, 0.955],
    [-1.9, 0.14, 0.2, 1.0, 0.64, 0.95, 0.97, 0.8, 0.985, 0.97],
    [-1.379, 0.12, 0.15, 1.019, 0.78, 0.96, 0.975, 0.8, 0.99, 0.97],
    [-0.4, 0.12, 0.14, 0.99, 0.5, 0.93, 0.915, 0.78, 0.93, 0.92],
    [0.3, 0.12, 0.14, 0.97, 0.46, 0.91, 0.865, 0.76, 0.88, 0.87],
    [0.8, 0.12, 0.14, 0.99, 0.58, 0.93, 0.825, 0.74, 0.84, 0.8],
    [1.332, 0.12, 0.14, 1.0, 0.745, 0.93, 0.79, 0.72, 0.81, 0.7],
    [1.9, 0.12, 0.13, 0.98, 0.5, 0.92, 0.72, 0.7, 0.74, 0.64],
    [2.2, 0.13, 0.14, 0.9, 0.38, 0.84, 0.6, 0.62, 0.62, 0.58],
    [2.272, 0.16, 0.17, 0.78, 0.32, 0.7, 0.52, 0.5, 0.54, 0.53],
  ]),
  green: tab(GREEN, [
    [-1.95, 0.44, 0.38, 0.97, 0.97],
    [-1.5, 0.55, 0.46, 1.03, 1.04],
    [-1.0, 0.64, 0.52, 1.12, 1.13],
    [-0.6, 0.7, 0.55, 1.19, 1.212],
    [-0.15, 0.73, 0.57, 1.19, 1.21],
    [0.3, 0.75, 0.64, 1.0, 1.02],
    [0.6, 0.76, 0.72, 0.8, 0.8],
  ]),
  cabin: { ws: 0.6, rf: -0.15, rr: -0.6, re: -1.95 },
  hoodCrown: 0.02,
  floor: [-0.72, 0.6],
  seat: { z: -0.4, x: 0.38 },
  greenLo: (z, v) => (z < -0.62 ? (v > 0.5 ? 'trim:#141414' : 'trim:' + ORAGE_DARK) : v > 0.5 && z < -0.12 ? 'trim:' + ORAGE_DARK : 'glass'),
  details(k) {
    const { hi, zF, zR, vy, vx, topY } = k;
    const n = hi ? 1 : 0;
    // --- Zweifarbig: Dach und alles hinter dem Chrom-Bogen dunkel
    k.gz('trim:' + ORAGE_DARK, { z0: -0.65, z1: -0.12, vA: 0.46, vB: 1, n: 6 * n + 2, m: 4 * n + 1, off: 0.006 });
    k.gv('trim:' + ORAGE_DARK, { v0: 0, v1: 0.53, zA: -1.97, zB: (v) => -0.58 - (0.53 - v) * 0.3, n: 8 * n + 2, m: 3 * n + 1 });
    k.bv('trim:' + ORAGE_DARK, { v0: (KB[2] + KB[3]) / 2, v1: 1, zA: -2.272, zB: (v) => (v > KB[3] ? -0.95 : -0.86 + (v - KB[3]) * 0.6), n: 10 * n + 2, m: 5 * n + 2, off: 0.005 });
    // Seitlicher Lufteinlass im Bogen
    k.bz('trim:#0a0a0b', { z0: -0.84, z1: -0.6, vA: (z) => vy(z, 0.52), vB: (z) => vy(z, 0.82), n: 3 * n + 1, m: 3 * n + 1, off: 0.007 });
    if (hi) {
      k.gs('trim:' + ORAGE_DARK, { line: (t) => [lerp(0.55, -0.15, t), 0.5], w: 0.06, n: 10 });
      k.gz('trim:' + BLACK, { z0: 0.575, z1: 0.605, vA: 0, vB: 1, n: 2, m: 8, off: 0.004 });
      k.gz('trim:' + CHROME, { z0: -0.6, z1: 0.54, vA: 0, vB: (z) => k.G.vStep(z, 0, 0.018), n: 14, m: 1, off: 0.004 });
      // Chrom-Bogen auf Kabine (oben) und Karosserie
      k.bs('trim:' + CHROME, { line: (t) => { const [z, y] = cLine(t); return [z, Math.min(KB[3] - 0.012, vy(z, y))]; }, w: 0.065, n: 28, off: 0.012 });
      k.gs('trim:' + CHROME, { line: (t) => [lerp(-0.6, -0.5, t), lerp(0.03, 0.52, t)], w: 0.065, n: 5, off: 0.014 });
      k.gs('trim:' + CHROME, { line: (t) => [lerp(-0.5, 0.0, t), 0.52], w: 0.03, n: 5, off: 0.014 });
      // Motorabdeckung (Glas) mit Gitter
      k.gz('trim:#0f1012', { z0: -1.93, z1: -0.63, vA: 0.52, vB: 0.97, n: 10, m: 4, off: 0.006 });
      for (let i = 0; i < 7; i++) k.gz('trim:#2c2e33', { z0: -1.85 + i * 0.17, z1: -1.83 + i * 0.17, vA: 0.55, vB: 0.97, n: 1, m: 3, off: 0.011 });
      // Mittelfinne
      for (let i = 0; i < 8; i++) {
        const z0 = -0.15 - i * 0.24;
        const z1 = z0 - 0.24;
        const y0 = k.G.xy(Math.max(z0, -1.95), 1)[1];
        const y1 = k.G.xy(Math.max(z1, -1.95), 1)[1];
        k.add('trim:' + CHROME, beam([0, y0 + 0.025, z0], [0, y1 + 0.025, Math.max(z1, -1.95)], 0.03, 0.05));
      }
      k.add('trim:' + CHROME, beam([0, 0.97, -1.95], [0, 0.955, -2.2], 0.03, 0.05));
    }
    // --- Front: Hufeisen-Grill, je vier Scheinwerfer, große Seiteneinlässe, Splitter
    // Hufeisen: gerade Flanken, oben halbrund, unten gerade; Chromrahmen + dunkles Gitter
    const shoe = (r, y0, y1) => {
      const pts = [[-r, y0], [r, y0]];
      for (let i = 0; i <= 14; i++) { const a = (Math.PI * i) / 14; pts.push([Math.cos(a) * r, y1 + Math.sin(a) * r * 0.85]); }
      return pts;
    };
    k.capPlate('trim:' + CHROME, shoe(0.2, 0.15, 0.36), true, 0.014);
    k.capPlate('trim:#111214', shoe(0.17, 0.175, 0.36), true, 0.024);
    if (hi) {
      for (let i = 0; i < 6; i++) k.capRect('trim:#33363b', -0.16, 0.2 + i * 0.05, 0.16, 0.208 + i * 0.05, true, 0.03);
      for (const x of [-0.08, 0, 0.08]) k.capRect('trim:#33363b', x - 0.005, 0.18, x + 0.005, 0.47, true, 0.03);
      // Mittelgrat über die Haube bis zur Frontscheibe
      for (let i = 0; i < 6; i++) {
        const z0 = 2.2 - i * 0.27, z1 = z0 - 0.27;
        k.add('paint', beam([0, topY(z0, 0) + 0.012, z0], [0, topY(z1, 0) + 0.012, z1], 0.035, 0.03));
      }
    }
    const hv = KB[3] + 0.03;
    k.bv('trim:' + DARK, { v0: hv - 0.06, v1: hv + 0.07, zA: (v) => 1.88 - (v - hv) * 0.8, zB: (v) => 2.2 - (v - hv) * 0.6, n: 4 * n + 2, m: 2 * n + 1, off: 0.006 });
    for (const [z, v] of [[2.12, hv - 0.025], [2.02, hv - 0.005], [1.92, hv + 0.015], [2.1, hv + 0.035]].slice(0, hi ? 4 : 2)) {
      k.bv('light:' + HEAD, { v0: v - 0.016, v1: v + 0.016, zA: z - 0.04, zB: z + 0.04, n: 1, m: 1, off: 0.011 });
    }
    k.bv('trim:' + BLACK, { v0: KB[1] + 0.02, v1: KB[2] + 0.08, zA: (v) => 1.98 + (v - KB[1]) * 0.3, zB: 2.272, n: 4 * n + 1, m: 3 * n + 1 });
    k.capPlate2('trim:' + BLACK, [[0.3, 0.18], [0.7, 0.18], [0.66, 0.33], [0.34, 0.33]], true);
    k.add('trim:' + CARBON, sideExtrude([[1.95, 0.1], [2.31, 0.1], [2.31, 0.125], [2.0, 0.14]], 1.65));
    // --- Seite: Schweller, Spiegel
    k.bz('trim:' + CARBON, { z0: zR + 0.43, z1: zF - 0.43, vA: KB[1], vB: (z) => vy(z, 0.22), n: 5 * n + 1, m: 1 });
    if (hi) k.mirrors({ z: 0.42, y: 0.86, reach: 0.12, size: [0.08, 0.07, 0.16], key: 'trim:' + CHROME });
    // --- Heck: dunkle Schürze, durchgehendes Leuchtband, großes mittiges Endrohr, versenkter Flügel
    k.capPlate('trim:' + ORAGE_DARK, [[-0.88, 0.32], [0.88, 0.32], [0.86, 0.93], [-0.86, 0.93]], false, 0.006);
    k.capRect('trim:#050506', -0.84, 0.8, 0.84, 0.88, false, 0.012);
    k.capRect('light:' + TAIL, -0.8, 0.82, 0.8, 0.86, false, 0.02);
    if (hi) for (let i = 0; i < 16; i++) k.capRect('trim:#3d0b0e', -0.78 + i * 0.104, 0.818, -0.77 + i * 0.104, 0.862, false, 0.024);
    k.capRect('trim:#0b0b0c', -0.78, 0.38, 0.78, 0.72, false, 0.012);
    if (hi) for (let i = 0; i < 5; i++) k.capRect('trim:#2a2c31', -0.76, 0.41 + i * 0.06, 0.76, 0.42 + i * 0.06, false, 0.018);
    k.add('trim:' + CHROME, at(rbox(0.5, 0.11, 0.1, 0.04), 0, 0.33, -2.26));
    if (hi) for (const x of [-0.17, -0.06, 0.06, 0.17]) k.add('trim:#050505', at(cyl(0.035, 0.035, 0.02, 10), x, 0.33, -2.315, Math.PI / 2));
    k.add('trim:' + CARBON, sideExtrude([[-2.32, 0.11], [-1.9, 0.11], [-2.3, 0.3]], 1.6));
    // fester Heckflügel auf zwei breiten Stützen über den hinteren Kotflügeln
    const wz = -1.98;
    k.wing({ z: wz, y: 1.16, span: 1.96, chord: 0.38, t: 0.045, aoa: 0.1, plateH: 0.2, key: 'trim:' + ORAGE_DARK,
      mounts: [{ x: 0.74, y0: topY(wz + 0.06, 0.74) - 0.02, z0: wz + 0.06, type: 'post', depth: hi ? 0.26 : 0.2 }] });
    if (hi && !k.ohneFluegel) k.add('trim:' + CARBON, sideExtrude([[wz - 0.17, 1.14], [wz + 0.19, 1.14], [wz + 0.19, 1.15], [wz - 0.17, 1.15]], 1.9));
    k.lamps = { hx: 0.72, hy: 0.7, hz: 2.05, tx: 0.7, ty: 0.84, tz: -2.32 };
  },
  wheel: { type: 'turbine', spokes: 10, color: '#b8bcc2', lip: '#d5d8dc', caliper: '#1d3fb0' },
  palette: ['#1d3fb0', '#1d3fb0', '#4a6fd8', '#f2f2f0', '#b0b4b8', '#a3101c', '#d9d3c4'],
  perf: { Pw: 398, aT: 11.6, vmax: 420, brake: 16 },
  // 16 Zylinder, tief und mächtig, dreht nicht so hoch
  motor: { cyl: 16, idle: 850, red: 6800, launch: 3400, gears: 7, sub: 0.22, rasp: 0.35, bright: 0.8, box: 'dct' },
  tips: [[0.12, 0.33, -2.33], [-0.12, 0.33, -2.33]], // Endrohre: x, y, z (und wie steil nach oben)
  handling: { grip: 24, maxSteer: 0.58, steerRate: 12, yawResp: 17, driftYaw: 1.8, driftHold: 1.2, driftLose: 2.8, slideGrip: 1.7, power: 0, roll: 0.004 },
});

// -------------------------------------------------------------------------------------
// 6) Ardenza Vulcano – Super-SUV, Allrad.
//    Hohe, fast senkrechte Front mit schmalen Y-Scheinwerfern oben an den Ecken, großer
//    Trapez-Grill und riesige Eck-Einlässe; erhabene Haubenmitte mit zwei Kanten;
//    hohe Gürtellinie, flache Fenster, nach hinten stark abfallendes Dach mit Spoiler,
//    breite Hüften über den Hinterrädern, kantige schwarze Radläufe, Y-Rückleuchten.
// -------------------------------------------------------------------------------------
MODELS.push({
  brand: 'Ardenza', model: 'Vulcano', engine: 'front', mass: 2200,
  L: 5.112, W: 2.016, base: 3.003, axleF: 1.556,
  rF: 0.39, rR: 0.39, trackF: 1.695, trackR: 1.71, tireF: 0.285, tireR: 0.315,
  arch: 'hex', archGap: 0.05, crease: true, fenderCrease: true, creaseAngle: 0.45,
  body: tab(BODY, [
    [-2.556, 0.36, 0.38, 0.88, 0.68, 0.84, 1.03, 0.66, 1.05, 1.06],
    [-2.47, 0.3, 0.34, 0.95, 0.7, 0.91, 1.08, 0.72, 1.1, 1.11],
    [-2.1, 0.26, 0.3, 0.99, 0.74, 0.95, 1.12, 0.76, 1.14, 1.15],
    [-1.447, 0.22, 0.28, 1.008, 0.87, 0.965, 1.12, 0.78, 1.14, 1.15],
    [-0.8, 0.22, 0.27, 0.96, 0.66, 0.925, 1.09, 0.78, 1.11, 1.12],
    [0.0, 0.22, 0.27, 0.95, 0.6, 0.915, 1.07, 0.78, 1.09, 1.1],
    [0.6, 0.22, 0.27, 0.975, 0.66, 0.94, 1.055, 0.62, 1.07, 1.09],
    [1.0, 0.22, 0.27, 0.99, 0.74, 0.95, 1.04, 0.5, 1.06, 1.085],
    [1.556, 0.22, 0.27, 1.0, 0.87, 0.955, 1.02, 0.46, 1.04, 1.065],
    [2.15, 0.24, 0.27, 0.99, 0.64, 0.95, 0.97, 0.43, 1.0, 1.025],
    [2.4, 0.26, 0.29, 0.97, 0.58, 0.93, 0.93, 0.41, 0.965, 0.99],
    [2.5, 0.3, 0.32, 0.92, 0.55, 0.88, 0.9, 0.39, 0.935, 0.955],
    [2.556, 0.34, 0.36, 0.86, 0.55, 0.8, 0.86, 0.37, 0.9, 0.92],
  ]),
  green: tab(GREEN, [
    [-2.44, 0.72, 0.5, 1.13, 1.13],
    [-2.2, 0.74, 0.54, 1.29, 1.31],
    [-1.85, 0.76, 0.57, 1.44, 1.465],
    [-1.2, 0.78, 0.6, 1.555, 1.58],
    [-0.4, 0.8, 0.64, 1.615, 1.638],
    [0.15, 0.81, 0.65, 1.6, 1.625],
    [0.45, 0.815, 0.69, 1.45, 1.47],
    [0.95, 0.82, 0.78, 1.08, 1.08],
  ]),
  cabin: { ws: 0.95, rf: 0.18, rr: -1.6, re: -2.44 },
  hoodCrown: 0.025,
  floor: [-2.3, 0.95],
  seat: { z: -0.15, x: 0.42 },
  rearSeats: -1.1,
  greenLo: (z, v) => (v > 0.5 && z > -1.64 && z < 0.2 ? 'paint' : v < 0.5 && z < -1.9 ? 'paint' : 'glass'),
  details(k) {
    const { hi, zF, zR, vy, vx, arches } = k;
    const n = hi ? 1 : 0;
    // --- Kabine: Dach und D-Säule in Wagenfarbe, schwarze B-/C-Säulen und Fensterrahmen, Dachspoiler
    if (hi) {
      k.gz('paint', { z0: -1.64, z1: 0.21, vA: 0.47, vB: 1, n: 16, m: 6 });
      k.gs('paint', { line: (t) => [lerp(0.9, 0.18, t), 0.5], w: 0.07, n: 10 });
      k.gz('trim:' + BLACK, { z0: 0.925, z1: 0.955, vA: 0, vB: 1, n: 2, m: 8, off: 0.004 });
      k.gz('trim:' + BLACK, { z0: -2.0, z1: 0.9, vA: 0, vB: (z) => k.G.vStep(z, 0, 0.025), n: 18, m: 1, off: 0.004 });
      for (const z of [-0.42, -1.3]) k.gv('trim:' + BLACK, { v0: 0, v1: 0.52, zA: (v) => z - 0.05 + v * 0.1, zB: (v) => z + 0.05 + v * 0.1, n: 1, m: 6, off: 0.006 });
      // D-Säule: Fenster endet hinten spitz nach oben
      k.gv('paint', { v0: 0, v1: 0.53, zA: -2.46, zB: (v) => -1.95 + v * 0.5, n: 12, m: 6 });
    }
    if (!k.ohneFluegel) k.add('trim:' + BLACK, sideExtrude([[-1.64, 1.545], [-1.58, 1.56], [-1.9, 1.475], [-1.93, 1.44]], 1.14));
    // --- Haube: erhabene Mitte (Kante über fenderCrease), zwei feine Linien
    // --- Front: schmale Y-Scheinwerfer oben an den Ecken (laufen um die Ecke)
    const hv0 = KB[3] - 0.02;
    const hv1 = KB[3] + 0.08;
    k.bv('trim:' + DARK, { v0: hv0, v1: hv1, zA: (v) => 2.28 - (v - hv0) * 0.4, zB: 2.556, n: 3 * n + 1, m: 2 * n + 1, off: 0.006 });
    k.capPlate2('trim:' + DARK, [[0.48, 0.8], [0.82, 0.83], [0.82, 0.9], [0.52, 0.875]], true, 0.012);
    k.capPlate2('light:' + HEAD, [[0.58, 0.82], [0.8, 0.84], [0.8, 0.88], [0.6, 0.865]], true, 0.018);
    if (hi) k.yLight('light:#ffffff', 0.68, 0.85, 0.07, true, 0.012, 0.024);
    // großer Trapez-Grill mit Wabengitter, darunter Unterfahrschutz
    k.capPlate('trim:' + BLACK, [[-0.52, 0.36], [0.52, 0.36], [0.4, 0.7], [-0.4, 0.7]], true, 0.012);
    if (hi) {
      for (let i = 0; i < 6; i++) { const y = 0.39 + i * 0.05; const w = 0.5 - i * 0.02; k.capRect('trim:#2b2d31', -w, y, w, y + 0.012, true, 0.02); }
      for (let i = -4; i <= 4; i++) k.capRect('trim:#2b2d31', i * 0.1 - 0.005, 0.37, i * 0.1 + 0.005, 0.68, true, 0.02);
    }
    k.capPlate('trim:#6b6e74', [[-0.56, 0.3], [0.56, 0.3], [0.52, 0.355], [-0.52, 0.355]], true, 0.02);
    // riesige Eck-Einlässe mit Klinge in Wagenfarbe (Y-Form)
    k.capPlate2('trim:' + BLACK, [[0.56, 0.36], [0.84, 0.38], [0.84, 0.66], [0.66, 0.74], [0.44, 0.72]], true, 0.012);
    k.capPlate2('paint', [[0.5, 0.56], [0.84, 0.5], [0.84, 0.545], [0.52, 0.6]], true, 0.018);
    k.bv('trim:' + BLACK, { v0: KB[1] + 0.03, v1: KB[2] + 0.1, zA: (v) => 2.32 + (v - KB[1]) * 0.15, zB: 2.556, n: 3 * n + 1, m: 3 * n + 1 });
    // --- Seite: kantige Radlauf-Verkleidungen, schwarze Schweller, Spiegel
    for (const a of arches) {
      const R = a.R + 0.09;
      k.bz('trim:' + BLACK, {
        z0: a.z - R, z1: a.z + R, n: 6 * n + 6, m: 2,
        vA: KB[1],
        vB: (z) => {
          const u = Math.abs(z - a.z) / R;
          const h = u < 0.4 ? 0.97 : 0.97 - ((u - 0.4) / 0.6) * 0.75;
          return vy(z, Math.min(1.0, a.r + R * h));
        },
        off: 0.006,
      });
    }
    k.bz('trim:' + BLACK, { z0: zR + arches[1].R + 0.08, z1: zF - arches[0].R - 0.08, vA: KB[1], vB: (z) => vy(z, 0.42), n: 6 * n + 2, m: 2, off: 0.006 });
    if (hi) {
      for (const z of [0.92, -0.42, -1.3]) k.bv('trim:#0c0c0d', { v0: KB[1] + 0.07, v1: KB[3] - 0.01, zA: z - 0.004, zB: z + 0.004, n: 1, m: 8, off: 0.007 });
      k.mirrors({ z: 0.8, y: 1.12, reach: 0.13, size: [0.1, 0.09, 0.2], key: 'trim:' + BLACK });
    }
    // --- Heck: Y-Rückleuchten mit dunkler Verbindung, Diffusor mit vier Endrohren, Lippe
    k.capRect('trim:' + DARK, -0.6, 0.955, 0.6, 0.975, false, 0.012);
    k.yLight('light:' + TAIL, 0.7, 0.965, 0.13, false, 0.03);
    k.capRect('light:' + TAIL, 0.56, 0.955, 0.62, 0.976, false, 0.016, true);
    k.capPlate('trim:' + BLACK, [[-0.84, 0.38], [0.84, 0.38], [0.84, 0.6], [-0.84, 0.6]], false, 0.012);
    for (const x of [0.48, 0.66, -0.48, -0.66]) {
      k.add('trim:#4a4c50', at(rbox(0.14, 0.07, 0.12, 0.02, 1), x, 0.46, -2.56));
      if (hi) k.add('trim:#050505', at(box(0.11, 0.045, 0.02), x, 0.46, -2.622));
    }
    k.add('trim:#6b6e74', sideExtrude([[-2.6, 0.32], [-2.25, 0.28], [-2.56, 0.4]], 1.2));
    if (!k.ohneFluegel) k.add('trim:' + BLACK, sideExtrude([[-2.585, 1.06], [-2.45, 1.11], [-2.47, 1.13], [-2.585, 1.09]], 1.36));
    k.lamps = { hx: 0.7, hy: 0.85, hz: 2.5, tx: 0.7, ty: 0.96, tz: -2.6 };
  },
  wheel: { type: 'y', spokes: 5, color: '#2b2d31', lip: '#3b3e44', caliper: '#e0b400', rim: 0.76, reifen: 'suv' },
  palette: ['#e39a12', '#e39a12', '#f2c200', BLACK, '#f2f2f0', '#6b6f75', '#3f7f2f'],
  perf: { Pw: 164, aT: 9.5, vmax: 306, brake: 14.5 },
  // V8 vorne, blubbernd (ungleichmäßige Zündfolge)
  motor: { cyl: 8, idle: 750, red: 6800, launch: 3800, gears: 8, sub: 0.6, rasp: 0.45, bright: 0.75, box: 'auto' },
  tips: [[0.57, 0.46, -2.63], [-0.57, 0.46, -2.63]], // Endrohre: x, y, z (und wie steil nach oben)
  handling: { grip: 21, maxSteer: 0.58, steerRate: 11, yawResp: 14, driftYaw: 1.9, driftHold: 1.0, driftLose: 2.6, slideGrip: 1.5, power: 0, roll: 0.012 },
});

// =====================================================================================

function buildType(d) {
  const hiB = buildCar(d, true);
  const loB = buildCar(d, false);
  const m = hiB.meta;
  const typ = {
    name: `${d.brand} ${d.model}`,
    brand: d.brand,
    model: d.model,
    length: d.L,
    width: d.W,
    seat: m.seat,
    door: m.door,
    windowPos: m.windowPos,
    lamps: m.lamps,
    body: m.body,
    engine: d.engine || 'front',
    mass: d.mass || 1500,
    wheelR: (d.rF + d.rR) / 2,
    base: d.base,
    wheels: m.wheels,
    palette: d.palette,
    perf: d.perf,
    motor: d.motor,
    tips: d.tips,
    handling: d.handling,
    hi: hiB.geos,
    lo: loB.geos,
    wheelHi: wheelGeometry(d.wheel, true),
    wheelStyle: d.wheel, // Serien-Felge (Werkstatt: andere Designs / Farben, carlook.js)
  };
  // Karosserie ohne den Serienflügel, erst gebaut, wenn jemand einen anderen Spoiler montiert
  let kahl = null;
  typ.ohneFluegel = () => (kahl ||= Object.assign(Object.create(typ), { hi: buildCar(d, true, true).geos, dmgInfo: null }));
  return typ;
}

/** Einfaches Rad für ferne Autos (für alle Modelle gleich). */
export function wheelLoGeometry() {
  return wheelGeometry({ loColor: '#55585e' }, false);
}

/**
 * Fahrer als Oberkörper (sitzend, Hände am Lenkrad). Ursprung = Sitzfläche.
 * Weiß = wird per Instanzfarbe eingefärbt (Oberteil), feste Farben für Haut/Haare
 * stecken in einer zweiten Geometrie (Kopf), die per Hautfarbe eingefärbt wird.
 */
export function driverGeometries() {
  const torso = mergeGeometries([
    tint(at(rbox(0.42, 0.5, 0.24, 0.07), 0, 0.27, 0), '#ffffff'),
    tint(at(rbox(0.1, 0.36, 0.1, 0.04), 0.21, 0.36, 0.16, -1.1, 0, 0), '#ffffff'),
    tint(at(rbox(0.1, 0.36, 0.1, 0.04), -0.21, 0.36, 0.16, -1.1, 0, 0), '#ffffff'),
  ]);
  const head = mergeGeometries([
    tint(at(rbox(0.2, 0.24, 0.22, 0.06), 0, 0.66, 0), '#ffffff'),
    tint(at(rbox(0.1, 0.1, 0.1, 0.03), 0, 0.53, 0), '#ffffff'),
    // Haare (dunkel, Hautfarbe wirkt kaum)
    tint(at(rbox(0.22, 0.08, 0.24, 0.04), 0, 0.79, -0.01), '#2a2a2a'),
    tint(at(box(0.22, 0.16, 0.05), 0, 0.71, -0.11), '#2a2a2a'),
    // Lenkrad
    tint(at(new THREE.TorusGeometry(0.16, 0.025, 6, 16), 0, 0.42, 0.42, -0.5, 0, 0), '#1a1a1a'),
  ]);
  return { torso, head };
}

export function buildCarTypes() {
  return [...MODELS.map((d) => buildType(d)), ...frenciniTypen(), ...harlanTypen(), ...nerevoTypen(), ...kolbrandTypen(nerevoFelgen([2, 3, 4, 5, 6])), ...kometTypen(nerevoFelgen([2, 3, 4, 5, 6]))];
}

export function carMaterials() {
  return {
    paint: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.06 }),
    // spiegelt den Himmel (wirkt wie Glas), bleibt aber durchsichtig genug, um Fahrer zu erkennen
    glass: klarGlas(new THREE.MeshStandardMaterial({ color: 0x7d90a0, roughness: 0.05, metalness: 1, transparent: true, opacity: 0.68, depthWrite: false })),
    trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25 }),
    wheel: reifenStoff(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.45 })),
    // Scheinwerfer / Rücklichter: unbeleuchtet, Helligkeit steuert der Tag-Nacht-Zyklus
    lights: new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xcccccc }),
    // Frencini, Nerevo, Kolbrand und Kessburg: Anbauteile und Räder (Carbon, Klavierlack, Metall – je nach Eckenfarbe)
    frencini: teileStoff(),
    frenciniRad: radStoff(),
    // Harlan: alter Lack und Chrom mit Rost
    harlanLack: altLack(),
    harlanTrim: altTeile(),
  };
}

// für Tests / Werkzeuge
export { MODELS, buildCar };
