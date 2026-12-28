// Minimap oben links: dreht sich mit der Kamera, zoomt mit dem Tempo heraus.
//
// Aufbau in drei Schichten:
//  1. Bodenfarbe der ganzen Welt in 8-m-Pixeln (Gelände, Wald, Fels, Schnee, mit Schummerung).
//     Wird im Hintergrund in kleinen Häppchen berechnet – das Gebiet um den Spieler zuerst.
//  2. Kartenkacheln (200 m): Bodenfarbe + Wasser, Felder, Stadt, Plätze, Straßen, Gebäude, Pisten.
//     Entstehen erst, wenn sie gebraucht werden, und bleiben im Zwischenspeicher.
//  3. Pro Bild: Kacheln gedreht zeichnen, dazu Pfeil, Norden und Symbole.

import { RAND, PIER } from './city/stegplan.js';
import { BOX, RIVER_LINE, RIVER_HW, LAKE, coastX, riverDist, lakeDist, nearCity } from './city/plan.js';
import { drawWaypoint, ROUTE_COLOR, ROUTE_EDGE } from './navi.js';
import { WORLD, AIRFIELD, POND, GORGE, ALPS } from './layout.js';

const BASE_M = 8;                                          // Meter pro Pixel der Bodenfarbe
const BW = Math.round((WORLD.x1 - WORLD.x0) / BASE_M) + 1; // 626
const BH = Math.round((WORLD.z1 - WORLD.z0) / BASE_M) + 1; // 376
const BLK = 25;                                            // Arbeitspaket: 25 × 25 Pixel (200 m)
const BLK_X = Math.ceil(BW / BLK);
const BLK_Z = Math.ceil(BH / BLK);
const TILE_M = 200;                                        // Kachelgröße in Metern
const PAD_M = 3;                                           // Überlappung (keine Nähte zwischen Kacheln)
const TILES_X = Math.ceil((WORLD.x1 - WORLD.x0) / TILE_M);
const MAX_TILES = 40;

/** Blöcke, die auf der Karte grün sind */
const GREEN = new Set(['park', 'gruen', 'flusspark', 'ufer']);

export const MAP_CONST = { BASE_M, BW, BH, TILE_M, PAD_M };

const COL = {
  void: '#1b2026',
  road: '#e2e0d8',
  roadCase: '#2f3236',
  highway: '#f2cf6b',
  highwayCase: '#6f5a22',
  dirt: '#b49c70',
  dirtCase: '#5f4f35',
  walk: '#9c9a93',
  block: '#8e8c86',
  lot: '#696c71',
  dirtLot: '#8c7656',
  building: '#575c63',
  buildingEdge: '#2c2f33',
  lawn: '#5d8c43',
  water: '#3e84c4',
  waterEdge: '#2a5e8e',
  lift: '#2a2d31',
  fields: ['#c4a64f', '#5f7a35', '#6e5338', '#4d6c2b'],
  piste: { blue: '#2f78e0', red: '#d9433a', black: '#1d1f22', park: '#ef8a22' },
};

// lineare Farbe (Three.js-Farbraum) -> sRGB 0..255
const toSRGB = (c) => {
  c = Math.max(0, Math.min(1, c));
  return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
};

/**
 * Ist von einem deckend gemalten Bild nichts mehr da? Gelesen wird über ein eigenes 1-Pixel-Bild: Direktes Auslesen
 * würde der Browser nach dem zweiten Mal damit beantworten, die Kachel nicht mehr auf der Grafikkarte zu halten.
 */
let probe = null;
export function leer(canvas) {
  if (!canvas.width || !canvas.height) return true;
  const x = canvas.width >> 1; const y = canvas.height >> 1;
  if (!probe) { const c = document.createElement('canvas'); c.width = c.height = 1; probe = c.getContext('2d', { willReadFrequently: true }); }
  probe.clearRect(0, 0, 1, 1); probe.drawImage(canvas, x, y, 1, 1, 0, 0, 1, 1);
  if (probe.getImageData(0, 0, 1, 1).data[3] >= 128) return false;
  return canvas.getContext('2d').getImageData(x, y, 1, 1).data[3] < 128; // Verdacht: am Bild selbst nachsehen
}

export class Minimap {
  constructor({ world, player, carCtl, garage, camera }) {
    this.world = world;
    this.spawnPoint = null; // (main.js) Spawnpunkt-Symbol
    this.map = world.map;
    this.player = player;
    this.carCtl = carCtl;
    this.garage = garage;
    this.camera = camera;

    this.wrap = document.getElementById('minimap');
    this.canvas = this.wrap.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.shape = 'round';
    this.scale = 1;
    this.enabled = true;
    this.cssSize = 0;
    this.dpr = 1;

    // ---------- Bodenfarbe (ganze Welt, wird nach und nach gefüllt) ----------
    this.base = document.createElement('canvas');
    this.base.width = BW;
    this.base.height = BH;
    // willReadFrequently: bleibt im Hauptspeicher – iOS wirft gemalte Bilder im Grafikspeicher manchmal weg (Karte war dann schwarz)
    this.baseCtx = this.base.getContext('2d', { willReadFrequently: true });
    this.raw = this.baseCtx.createImageData(BW, BH); // dieselben Farben noch einmal, zum Wiederherstellen
    new Uint32Array(this.raw.data.buffer).fill(0xff3f6856); // #56683f
    this.baseCtx.putImageData(this.raw, 0, 0);
    this.H = new Float32Array(BW * BH);
    this.hDone = new Uint8Array(BW * BH);
    this.blockDone = new Uint8Array(BLK_X * BLK_Z);
    this.blocksLeft = BLK_X * BLK_Z;
    this.job = null;
    // Höhenraster des Geländes (4 m) – gleiche Kacheleinteilung wie hier (200 m)
    const T = world.terrain;
    this.grids = T && T.grids instanceof Map && BLK * BASE_M === 200 ? T.grids : null;
    this.img = this.baseCtx.createImageData(BLK, BLK);
    this.col = { r: 0, g: 0, b: 0 };
    // ---------- Kacheln ----------
    this.tiles = new Map();
    this.pool = [];
    this.buildIndex();

    // ---------- Symbole ----------
    this.blips = this.collectBlips();

    // Zustand für die Anzeige
    this.radius = 110;
    this.yawX = 0;
    this.yawZ = -1;
    this.acc = 1;
    this.camDir = null;
  }

  // ======================================================== Einstellungen
  setShape(v) {
    this.enabled = v !== 'off';
    this.shape = v === 'square' ? 'square' : 'round';
    this.wrap.classList.toggle('hidden', !this.enabled);
    this.wrap.classList.toggle('mm-square', this.shape === 'square');
    this.layout();
  }

  setSize(pct) {
    this.scale = pct / 100;
    this.layout();
  }

  /** Größe an Bildschirm und Einstellung anpassen (auch bei Drehung/Größenänderung). */
  layout() {
    const vmin = Math.min(window.innerWidth, window.innerHeight);
    const base = Math.max(100, Math.min(160, vmin * 0.3));
    const size = Math.round(Math.min(base * this.scale, vmin * 0.62, window.innerWidth * 0.5));
    this.cssSize = size;
    this.wrap.style.width = `${size}px`;
    this.wrap.style.height = `${size}px`;
    document.documentElement.style.setProperty('--mm-h', this.enabled ? `${size + 10}px` : '0px');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const px = Math.round(size * this.dpr);
    if (this.canvas.width !== px) {
      this.canvas.width = px;
      this.canvas.height = px;
    }
    // Kachelauflösung: auf scharfen Bildschirmen etwas feiner
    const ppm = this.dpr >= 1.75 ? 1.5 : 1;
    if (ppm !== this.ppm) {
      this.ppm = ppm;
      this.dropTiles();
    }
    this.acc = 1; // beim nächsten Bild neu zeichnen
    // im Pausenmenü läuft kein Bild – dann gleich hier (Größe/Form live sehen)
    if (this.enabled && this.last) this.draw(this.last.x, this.last.z, this.last.car);
  }

  /** Stadt: Meer, Fluss, Straßen, Blöcke (Parks grün) – aus dem Stadtplan. */
  drawCity(g, hit) {
    const C = this.map.city;
    if (!hit(BOX.x0, WORLD.x1, WORLD.z0, WORLD.z1)) return;
    const path = (P, close) => {
      g.beginPath();
      P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      if (close) g.closePath();
    };
    // Meer und Fluss
    if (!this.sea) {
      this.sea = [[WORLD.x1 + 50, WORLD.z1 + 50], [WORLD.x1 + 50, WORLD.z0 - 50]];
      for (let z = WORLD.z0 - 50; z <= WORLD.z1 + 50; z += 14) this.sea.push([coastX(z), z]);
      this.shapes = C.blocks.map((b) => {
        const P = b.inner || b.poly;
        const xs = b.poly.map((p) => p[0]);
        const zs = b.poly.map((p) => p[1]);
        return { b, P, minX: Math.min(...xs) - 2, maxX: Math.max(...xs) + 2, minZ: Math.min(...zs) - 2, maxZ: Math.max(...zs) + 2 };
      });
    }
    const near = hit(BOX.x0 - 30, BOX.x1 + 30, BOX.z0 - 30, BOX.z1 + 30);
    path(RIVER_LINE, false);
    g.strokeStyle = COL.waterEdge;
    g.lineWidth = RIVER_HW * 2 + 2;
    g.stroke();
    g.strokeStyle = COL.water;
    g.lineWidth = RIVER_HW * 2 - 1;
    g.stroke();
    // Meer obenauf: Uferlinie nur, wo kein Fluss mündet
    path(this.sea, true);
    g.fillStyle = COL.water;
    g.fill();
    g.beginPath();
    let run = false;
    for (const [x, z] of this.sea.slice(2)) {
      if (Math.abs(riverDist(x, z)) < RIVER_HW + 3) { run = false; continue; }
      run ? g.lineTo(x, z) : g.moveTo(x, z);
      run = true;
    }
    g.strokeStyle = COL.waterEdge;
    g.lineWidth = 1.6;
    g.stroke();
    if (!near) return;
    if (hit(PIER.x0, PIER.x1, PIER.z - 31, PIER.z + 31)) { // Seebrücke
      path([...RAND.map(([x, v]) => [x, PIER.z + v]), ...[...RAND].reverse().map(([x, v]) => [x, PIER.z - v])], true);
      g.fillStyle = '#c8a878';
      g.fill();
      g.strokeStyle = '#7d6242';
      g.lineWidth = 1.2;
      g.stroke();
    }
    // Straßen: erst alle Ränder, dann die Fahrbahnen
    for (const pass of [0, 1]) {
      g.strokeStyle = pass ? COL.road : COL.roadCase;
      for (const e of C.lanes.edges) {
        if (e.road || !hit(e.x0 - 14, e.x1 + 14, e.z0 - 14, e.z1 + 14)) continue;
        g.beginPath();
        const m = e.port ? Math.min(e.n, Math.round((e.len - 58) / e.ds)) : e.n;
        for (let i = 0; i < m; i += 2) (i ? g.lineTo(e.x[i], e.z[i]) : g.moveTo(e.x[i], e.z[i]));
        g.lineTo(e.x[m - 1], e.z[m - 1]);
        g.lineWidth = e.hw * 2 + (pass ? 0 : 2.4);
        g.lineCap = 'round';
        g.stroke();
      }
      // kurze Anschlüsse an die Landstraßen (Highway, Panoramastraße)
      for (const e of C.net.edges) {
        if (!e.line.stub) continue;
        path(e.P, false);
        g.lineWidth = e.line.hw * 2 + (pass ? 0 : 2.4);
        g.stroke();
      }
    }
    g.lineCap = 'butt';
    for (const s of this.shapes) {
      if (!hit(s.minX, s.maxX, s.minZ, s.maxZ)) continue;
      path(s.b.poly, true);
      g.fillStyle = GREEN.has(s.b.use) || s.b.zone === 'hang' ? COL.lawn : COL.block;
      g.fill();
      g.strokeStyle = COL.roadCase;
      g.lineWidth = 0.8;
      g.stroke();
    }
    if (hit(LAKE.x - 90, LAKE.x + 90, LAKE.z - 90, LAKE.z + 90)) {
      g.beginPath();
      for (let k = 0; k <= 48; k++) {
        const a = (k / 48) * Math.PI * 2;
        let r = 4;
        while (r < 120 && lakeDist(LAKE.x + Math.cos(a) * r, LAKE.z + Math.sin(a) * r) < 0) r += 1.5;
        const x = LAKE.x + Math.cos(a) * r;
        const z = LAKE.z + Math.sin(a) * r;
        k ? g.lineTo(x, z) : g.moveTo(x, z);
      }
      g.fillStyle = COL.water;
      g.fill();
      g.strokeStyle = COL.waterEdge;
      g.lineWidth = 1.4;
      g.stroke();
    }
  }

  // ======================================================== Kartendaten vorbereiten
  buildIndex() {
    const idx = (this.index = new Map());
    const add = (minX, maxX, minZ, maxZ, kind, item) => {
      const i0 = Math.floor((minX - WORLD.x0 - PAD_M) / TILE_M);
      const i1 = Math.floor((maxX - WORLD.x0 + PAD_M) / TILE_M);
      const j0 = Math.floor((minZ - WORLD.z0 - PAD_M) / TILE_M);
      const j1 = Math.floor((maxZ - WORLD.z0 + PAD_M) / TILE_M);
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const k = j * TILES_X + i;
          let e = idx.get(k);
          if (!e) idx.set(k, (e = { buildings: [], lot: [], dirt: [], walk: [] }));
          e[kind].push(item);
        }
      }
    };

    // Gebäude: alle festen, mannshohen Kollisionskästen mit nennenswerter Grundfläche
    // (keine Bäume, Laternen, Zäune, Leitplanken)
    for (const c of this.world.colliders) {
      if (c.solid === false || c.ceil || c.soft || c.map === false) continue;
      const h = c.maxY - (c.minY ?? 0);
      if (h < 2.2) continue;
      let poly;
      if (c.poly) poly = Array.from(c.poly);
      else if (c.obb) {
        const long = Math.max(c.hl, c.hw) * 2;
        if (long < 1.6 || c.hl * c.hw * 4 < 1.2) continue;
        const vx = -c.uz;
        const vz = c.ux;
        poly = [
          c.cx + c.ux * c.hl + vx * c.hw, c.cz + c.uz * c.hl + vz * c.hw,
          c.cx + c.ux * c.hl - vx * c.hw, c.cz + c.uz * c.hl - vz * c.hw,
          c.cx - c.ux * c.hl - vx * c.hw, c.cz - c.uz * c.hl - vz * c.hw,
          c.cx - c.ux * c.hl + vx * c.hw, c.cz - c.uz * c.hl + vz * c.hw,
        ];
      } else {
        const w = c.maxX - c.minX;
        const d = c.maxZ - c.minZ;
        if (Math.max(w, d) < 1.6 || w * d < 3) continue;
        poly = [c.minX, c.minZ, c.maxX, c.minZ, c.maxX, c.maxZ, c.minX, c.maxZ];
      }
      add(c.minX, c.maxX, c.minZ, c.maxZ, 'buildings', poly);
    }
    // Innenräume (Grundriss der Räume füllt die Gebäude aus)
    for (const z of this.map.zones || []) {
      const vx = -z.uz;
      const vz = z.ux;
      const poly = [
        z.cx + z.ux * z.hl + vx * z.hw, z.cz + z.uz * z.hl + vz * z.hw,
        z.cx + z.ux * z.hl - vx * z.hw, z.cz + z.uz * z.hl - vz * z.hw,
        z.cx - z.ux * z.hl - vx * z.hw, z.cz - z.uz * z.hl - vz * z.hw,
        z.cx - z.ux * z.hl + vx * z.hw, z.cz - z.uz * z.hl + vz * z.hw,
      ];
      const e = Math.abs(z.ux) * z.hl + Math.abs(z.uz) * z.hw;
      const f = Math.abs(z.uz) * z.hl + Math.abs(z.ux) * z.hw;
      add(z.cx - e, z.cx + e, z.cz - f, z.cz + f, 'buildings', poly);
    }
    // Flächen (Parkplätze, Hofplatz, Gehwege)
    for (const kind of ['lot', 'dirt', 'walk']) {
      for (const s of this.map.surfaces[kind] || []) add(s.minX, s.maxX, s.minZ, s.maxZ, kind, s.t);
    }

    // Straßen als Linienzüge (Abschnitte mit gleicher Breite; Brücken extra, die liegen obenauf)
    this.roads = [];
    this.caps = [];
    const atCity = (x, z) => nearCity(x, z, 30);
    for (const r of this.world.roads.list) {
      const kind = r.def.kind;
      // freie Enden (nicht an der Stadt, nicht an einer anderen Straße) bekommen eine runde Kappe
      // bzw. einen Wendehammer
      for (const i of [0, r.n - 1]) {
        const x = r.x[i];
        const z = r.z[i];
        if (atCity(x, z)) continue;
        if (this.world.roads.list.some((o) => o !== r && distToRoad(o, x, z) < Math.max(...o.hw) + 2)) continue;
        const rad = Math.max(r.hw[i], r.def.culdesac || 0);
        this.caps.push({ kind, x, z, r: rad, minX: x - rad - 3, maxX: x + rad + 3, minZ: z - rad - 3, maxZ: z + rad + 3 });
      }
      let run = null;
      for (let i = 0; i < r.n; i++) {
        const hw = r.hw[i];
        const br = !!(r.bridge && r.bridge[i]);
        if (!run || Math.abs(hw - run.hw) > 0.35 || br !== run.bridge) {
          if (run) {
            run.pts.push(r.x[i], r.z[i]);
            this.finishRun(run);
          }
          run = { kind, hw, bridge: br, pts: i > 0 ? [r.x[i - 1], r.z[i - 1]] : [] };
        }
        run.pts.push(r.x[i], r.z[i]);
      }
      if (run) this.finishRun(run);
    }
    this.roads.sort((a, b) => (a.bridge - b.bridge) || (KIND_ORDER[a.kind] - KIND_ORDER[b.kind]));
  }

  /** Kartendaten für ein größeres Rechteck (mehrere 200-m-Fächer zusammengefasst, ohne Doppelte). */
  indexFor(x0, z0, size) {
    const sets = { buildings: new Set(), lot: new Set(), dirt: new Set(), walk: new Set() };
    const i0 = Math.max(0, Math.floor((x0 - PAD_M - WORLD.x0) / TILE_M));
    const i1 = Math.floor((x0 + size + PAD_M - WORLD.x0) / TILE_M);
    const j0 = Math.max(0, Math.floor((z0 - PAD_M - WORLD.z0) / TILE_M));
    const j1 = Math.floor((z0 + size + PAD_M - WORLD.z0) / TILE_M);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1 && i < TILES_X; i++) {
        const e = this.index.get(j * TILES_X + i);
        if (!e) continue;
        for (const kind in sets) for (const item of e[kind]) sets[kind].add(item);
      }
    }
    const out = {};
    for (const kind in sets) out[kind] = [...sets[kind]];
    return out;
  }

  finishRun(run) {
    if (run.pts.length < 4) return;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < run.pts.length; i += 2) {
      minX = Math.min(minX, run.pts[i]); maxX = Math.max(maxX, run.pts[i]);
      minZ = Math.min(minZ, run.pts[i + 1]); maxZ = Math.max(maxZ, run.pts[i + 1]);
    }
    const m = run.hw + 3;
    Object.assign(run, { minX: minX - m, maxX: maxX + m, minZ: minZ - m, maxZ: maxZ + m });
    this.roads.push(run);
  }

  collectBlips() {
    const w = this.world;
    const list = [];
    const near = (x, z, type) => list.some((b) => b.type === type && Math.hypot(b.x - x, b.z - z) < 40);
    const add = (type, x, z, name) => { if (Number.isFinite(x) && Number.isFinite(z) && !near(x, z, type)) list.push({ type, x, z, name }); };
    // Werkstätten mit Rolltor (Reparatur, Tuning, Ankauf)
    for (const b of w.bays || []) add('repair', b.door.x, b.door.z, b.name);
    if (w.dealer) add('dealer', w.dealer.x, w.dealer.z);
    for (const g of w.gunShops || []) add('gun', g.x, g.z, `Waffenladen „${g.name}“`);
    if (w.home) add('home', w.home.door.x, w.home.door.z, 'Eigene Wohnung');
    const gas = w.sites?.gas;
    if (gas) add('gas', gas.cx, gas.cz);
    for (const it of this.mapInteractions()) {
      if (it.id === 'eat' || it.id === 'hut') add('food', it.x, it.z);
      else if (it.id === 'coffee') add('coffee', it.x, it.z);
      else if (it.id === 'skishop') add('ski', it.x, it.z, 'Sporthaus Firngrat');
    }
    return list;
  }

  mapInteractions() {
    return this.map.interactions || [];
  }

  // ======================================================== Bodenfarbe im Hintergrund
  /** Höhe am Rasterpunkt (gemerkt). */
  hAt(i, j) {
    i = Math.max(0, Math.min(BW - 1, i));
    j = Math.max(0, Math.min(BH - 1, j));
    const k = j * BW + i;
    if (!this.hDone[k]) {
      // Gelände-Raster (4 m) schon berechnet? Dann von dort übernehmen (Kachel = 25 Kartenpixel)
      const ci = Math.floor(i / BLK);
      const cj = Math.floor(j / BLK);
      const grid = this.grids?.get(ci * 1000 + cj);
      this.H[k] = grid
        ? grid[(j - cj * BLK) * 2 * (BLK * 2 + 1) + (i - ci * BLK) * 2]
        : this.map.heightFn(WORLD.x0 + i * BASE_M, WORLD.z0 + j * BASE_M);
      this.hDone[k] = 1;
    }
    return this.H[k];
  }

  /**
   * Nächstes offenes Arbeitspaket: das dem Spieler am nächsten liegende.
   * prefer(x0, z0, x1, z1): Gebiete, die gerade wichtiger sind (z. B. entdeckte Teile auf der großen Karte).
   */
  nextJob(px, pz, prefer = null) {
    if (this.blocksLeft <= 0) return null;
    const ci = (px - WORLD.x0) / (BLK * BASE_M);
    const cj = (pz - WORLD.z0) / (BLK * BASE_M);
    let best = -1;
    let bd = Infinity;
    for (const pass of prefer ? [true, false] : [false]) {
      for (let bj = 0; bj < BLK_Z; bj++) {
        for (let bi = 0; bi < BLK_X; bi++) {
          if (this.blockDone[bj * BLK_X + bi]) continue;
          const d = (bi + 0.5 - ci) ** 2 + (bj + 0.5 - cj) ** 2;
          if (d >= bd) continue;
          if (pass) {
            const x0 = WORLD.x0 + bi * BLK * BASE_M;
            const z0 = WORLD.z0 + bj * BLK * BASE_M;
            if (!prefer(x0, z0, x0 + BLK * BASE_M, z0 + BLK * BASE_M)) continue;
          }
          bd = d;
          best = bj * BLK_X + bi;
        }
      }
      if (best >= 0) break;
    }
    if (best < 0) return null;
    const bi = best % BLK_X;
    const bj = (best / BLK_X) | 0;
    return {
      k: best, i0: bi * BLK, j0: bj * BLK, w: Math.min(BLK, BW - bi * BLK), h: Math.min(BLK, BH - bj * BLK), row: 0,
      far: Math.sqrt(bd) * BLK * BASE_M > 650, // weit weg: kann gemächlich nebenher laufen
    };
  }

  /** Bodenfarbe für eine Zeile eines Arbeitspakets berechnen. */
  workRow(job) {
    const data = this.img.data;
    const j = job.j0 + job.row;
    // Licht von Nordwesten (wie üblich auf Karten)
    const lx = -0.55, ly = 0.75, lz = -0.37;
    for (let ii = 0; ii < job.w; ii++) {
      const i = job.i0 + ii;
      const x = WORLD.x0 + i * BASE_M;
      const z = WORLD.z0 + j * BASE_M;
      const o = (job.row * BLK + ii) * 4;
      const h = this.hAt(i, j);
      const dx = (this.hAt(i + 1, j) - this.hAt(i - 1, j)) / (2 * BASE_M);
      const dz = (this.hAt(i, j + 1) - this.hAt(i, j - 1)) / (2 * BASE_M);
      const inv = 1 / Math.sqrt(1 + dx * dx + dz * dz);
      const ny = inv;
      this.map.colorFn(x, z, h, ny, this.col);
      // Schummerung: Hänge zum Licht heller, abgewandte dunkler
      const lit = (-dx * lx + ly - dz * lz) * inv / ly;
      const shade = Math.max(0.55, Math.min(1.3, 0.3 + 0.7 * lit));
      const k = 0.86 * shade;
      data[o] = toSRGB(this.col.r * k);
      data[o + 1] = toSRGB(this.col.g * k);
      data[o + 2] = toSRGB(this.col.b * k);
      data[o + 3] = 255;
    }
    job.row++;
    if (job.row >= job.h) {
      this.baseCtx.putImageData(this.img, job.i0, job.j0, 0, 0, job.w, job.h);
      for (let r = 0; r < job.h; r++) this.raw.data.set(this.img.data.subarray(r * BLK * 4, (r * BLK + job.w) * 4), ((job.j0 + r) * BW + job.i0) * 4);
      this.blockDone[job.k] = 1;
      this.blocksLeft--;
      // betroffene Kacheln neu zeichnen lassen
      const x0 = WORLD.x0 + job.i0 * BASE_M - BASE_M * 2;
      const z0 = WORLD.z0 + job.j0 * BASE_M - BASE_M * 2;
      const x1 = x0 + (job.w + 4) * BASE_M;
      const z1 = z0 + (job.h + 4) * BASE_M;
      for (const [k, t] of this.tiles) {
        if (t.x0 < x1 && t.x0 + TILE_M > x0 && t.z0 < z1 && t.z0 + TILE_M > z0) t.stale = true;
      }
      this.onBaseBlock?.(x0, z0, x1, z1);
      return true;
    }
    return false;
  }

  /** Bodenfarbe weiterrechnen, höchstens budget ms (für ferne Gebiete weniger). */
  work(budget, px, pz, farBudget = budget, prefer = null) {
    const t0 = performance.now();
    for (;;) {
      if (!this.job) {
        this.job = this.nextJob(px, pz, prefer);
        if (!this.job) return;
      }
      if (performance.now() - t0 >= (this.job.far ? farBudget : budget)) return;
      if (this.workRow(this.job)) this.job = null;
    }
  }

  /** Beim Laden: Gebiet um den Startpunkt vorab berechnen. */
  prime(px, pz, ms = 150) {
    this.work(ms, px, pz);
  }

  /** Sind gemalte Bilder verloren gegangen (iOS bei knappem Speicher)? Dann neu anlegen. Gibt true zurück, wenn etwas fehlte. */
  pruefen() {
    const boden = leer(this.base);
    if (boden) {
      this.base.width = BW; // neuer, leerer Bildspeicher
      this.baseCtx.putImageData(this.raw, 0, 0);
    }
    let weg = boden;
    for (const t of this.tiles.values()) weg = weg || leer(t.canvas);
    if (weg) {
      for (const t of this.tiles.values()) t.canvas.width = t.canvas.height = 0;
      this.tiles.clear();
      this.pool.length = 0;
      this.acc = 1;
    }
    return weg;
  }

  // ======================================================== Kacheln
  dropTiles() {
    for (const t of this.tiles.values()) this.pool.push(t.canvas);
    this.tiles.clear();
  }

  tile(i, j, px, pz, allowBuild) {
    const k = j * TILES_X + i;
    let t = this.tiles.get(k);
    if (t && !t.stale) return t;
    if (!allowBuild) return t || null;
    if (!t) {
      // Platz schaffen: die am weitesten entfernte Kachel fliegt raus
      if (this.tiles.size >= MAX_TILES) {
        let far = null;
        let fd = -1;
        for (const [kk, tt] of this.tiles) {
          const d = Math.hypot(tt.x0 + TILE_M / 2 - px, tt.z0 + TILE_M / 2 - pz);
          if (d > fd) { fd = d; far = kk; }
        }
        this.pool.push(this.tiles.get(far).canvas);
        this.tiles.delete(far);
      }
      const size = Math.ceil((TILE_M + PAD_M * 2) * this.ppm);
      let canvas = this.pool.pop();
      if (!canvas) canvas = document.createElement('canvas');
      if (canvas.width !== size) { canvas.width = size; canvas.height = size; }
      t = { canvas, x0: WORLD.x0 + i * TILE_M, z0: WORLD.z0 + j * TILE_M, stale: true };
      this.tiles.set(k, t);
    }
    this.drawTile(t, this.index.get(k));
    t.stale = false;
    return t;
  }

  /**
   * Eine Kachel zeichnen. t: { canvas, x0, z0 } – optional size (Meter, sonst 200) und ppm
   * (Pixel pro Meter, sonst die der Minimap); so zeichnet auch die große Karte ihre Kacheln.
   */
  drawTile(t, idx) {
    const g = t.canvas.getContext('2d');
    const s = t.ppm || this.ppm;
    const ox = t.x0 - PAD_M;
    const oz = t.z0 - PAD_M;
    const ext = (t.size || TILE_M) + PAD_M * 2;
    const x1 = ox + ext;
    const z1 = oz + ext;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = COL.void;
    g.fillRect(0, 0, t.canvas.width, t.canvas.height);
    g.setTransform(s, 0, 0, s, -ox * s, -oz * s);
    g.lineJoin = 'round';
    g.lineCap = 'butt';

    // 1) Bodenfarbe (8-m-Pixel, weich vergrößert); Pixelmitte i ↔ Welt x0 + i·8
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    const si = (ox - WORLD.x0) / BASE_M + 0.5 - 2;
    const sj = (oz - WORLD.z0) / BASE_M + 0.5 - 2;
    const sw = ext / BASE_M + 4;
    const a0 = Math.max(0, si);
    const b0 = Math.max(0, sj);
    const a1 = Math.min(BW, si + sw);
    const b1 = Math.min(BH, sj + sw);
    if (a1 > a0 && b1 > b0) {
      g.drawImage(this.base, a0, b0, a1 - a0, b1 - b0,
        WORLD.x0 + (a0 - 0.5) * BASE_M, WORLD.z0 + (b0 - 0.5) * BASE_M, (a1 - a0) * BASE_M, (b1 - b0) * BASE_M);
    }

    const hit = (minX, maxX, minZ, maxZ) => maxX > ox && minX < x1 && maxZ > oz && minZ < z1;

    // 2) Wasser: Bach in der Schlucht, der in den Teich mündet
    if (hit(GORGE_BOX.x0, GORGE_BOX.x1, GORGE_BOX.z0, GORGE_BOX.z1)) {
      g.beginPath();
      GORGE.pts.forEach(([x, z], n) => (n ? g.lineTo(x, z) : g.moveTo(x, z)));
      g.lineWidth = GORGE.halfW * 2 + 1.5;
      g.strokeStyle = COL.waterEdge;
      g.stroke();
      g.lineWidth = GORGE.halfW * 2 - 1;
      g.strokeStyle = COL.water;
      g.stroke();
    }
    if (hit(POND.x - 70, POND.x + 70, POND.z - 70, POND.z + 70)) {
      g.beginPath();
      g.arc(POND.x, POND.z, POND.r * 1.02, 0, Math.PI * 2);
      g.fillStyle = COL.water;
      g.fill();
      g.lineWidth = 1.6;
      g.strokeStyle = COL.waterEdge;
      g.stroke();
      // Mündung: Bach ohne Uferlinie ins Wasser führen
      const [ax, az] = GORGE.pts[GORGE.pts.length - 2];
      const [bx, bz] = GORGE.pts[GORGE.pts.length - 1];
      g.beginPath();
      g.moveTo(ax, az);
      g.lineTo(bx, bz);
      g.lineTo(bx + (bx - ax) * 0.3, bz + (bz - az) * 0.3);
      g.lineWidth = GORGE.halfW * 2 - 1;
      g.strokeStyle = COL.water;
      g.stroke();
    }

    // 3) Felder
    for (const f of this.map.fields || []) {
      if (!hit(f.x0, f.x1, f.z0, f.z1)) continue;
      g.fillStyle = COL.fields[f.kind % 4];
      g.fillRect(f.x0, f.z0, f.x1 - f.x0, f.z1 - f.z0);
      // Ackerfurchen
      g.strokeStyle = 'rgba(0,0,0,0.13)';
      g.lineWidth = 1.6;
      g.beginPath();
      for (let x = f.x0 + 4; x < f.x1 - 1; x += 6) { g.moveTo(x, f.z0 + 1); g.lineTo(x, f.z1 - 1); }
      g.stroke();
    }

    // 4) Stadt: Asphalt, Blöcke, Parks
    this.drawCity(g, hit);

    // 5) Flächen: Gehwege, Parkplätze, Hofplatz
    if (idx) {
      this.fillTris(g, idx.walk, COL.walk);
      this.fillTris(g, idx.dirt, COL.dirtLot);
      this.fillTris(g, idx.lot, COL.lot);
    }
    // Flugplatz: Mittellinie und Schwellen der Landebahn
    const A = AIRFIELD;
    if (hit(A.runwayX - 20, A.runwayX + 20, -A.runwayHalfLen, A.runwayHalfLen)) {
      g.strokeStyle = 'rgba(245,245,240,0.9)';
      g.lineWidth = 1.2;
      g.setLineDash([14, 12]);
      g.beginPath();
      g.moveTo(A.runwayX, -A.runwayHalfLen + 40);
      g.lineTo(A.runwayX, A.runwayHalfLen - 40);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = 'rgba(245,245,240,0.9)';
      for (const e of [-1, 1]) {
        const z = e * (A.runwayHalfLen - 14);
        for (let k = -4; k <= 4; k++) if (k) g.fillRect(A.runwayX + k * 2.8 - 0.7, z - 9, 1.4, 18);
      }
    }

    // 6) Straßen: erst alle Ränder, dann die Fahrbahnen (Kreuzungen verschmelzen); Brücken zuletzt
    for (const bridge of [false, true]) {
      for (const pass of [0, 1]) {
        for (const r of this.roads) {
          if (r.bridge !== bridge || !hit(r.minX, r.maxX, r.minZ, r.maxZ)) continue;
          const hw = r.hw;
          if (pass === 0) {
            g.strokeStyle = r.kind === 'highway' ? COL.highwayCase : r.kind === 'dirt' ? COL.dirtCase : COL.roadCase;
            g.lineWidth = hw * 2 + 2.4;
          } else {
            g.strokeStyle = r.kind === 'highway' ? COL.highway : r.kind === 'dirt' ? COL.dirt : COL.road;
            g.lineWidth = hw * 2;
          }
          g.beginPath();
          const p = r.pts;
          g.moveTo(p[0], p[1]);
          for (let q = 2; q < p.length; q += 2) g.lineTo(p[q], p[q + 1]);
          g.stroke();
        }
        if (bridge) continue;
        for (const e of this.caps) {
          if (!hit(e.minX, e.maxX, e.minZ, e.maxZ)) continue;
          g.beginPath();
          g.arc(e.x, e.z, e.r + (pass ? 0 : 1.2), 0, Math.PI * 2);
          g.fillStyle = pass
            ? (e.kind === 'highway' ? COL.highway : e.kind === 'dirt' ? COL.dirt : COL.road)
            : (e.kind === 'highway' ? COL.highwayCase : e.kind === 'dirt' ? COL.dirtCase : COL.roadCase);
          g.fill();
        }
      }
    }

    // 7) Gebäude
    if (idx && idx.buildings.length) {
      g.beginPath();
      for (const p of idx.buildings) {
        g.moveTo(p[0], p[1]);
        for (let q = 2; q < p.length; q += 2) g.lineTo(p[q], p[q + 1]);
        g.closePath();
      }
      g.fillStyle = COL.building;
      g.fill();
      g.strokeStyle = COL.buildingEdge;
      g.lineWidth = 0.9;
      g.stroke();
    }

    // 8) Skigebiet: Pisten als farbige Linien, Lifte als dunkle Seile
    if (hit(WORLD.x0, -1500, WORLD.z0, WORLD.z1)) {
      for (const p of ALPS.pistes) {
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const [x, z] of p.pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
        if (!hit(minX - 30, maxX + 30, minZ - 30, maxZ + 30)) continue;
        g.beginPath();
        p.pts.forEach(([x, z], n) => (n ? g.lineTo(x, z) : g.moveTo(x, z)));
        g.strokeStyle = 'rgba(255,255,255,0.55)';
        g.lineWidth = p.w * 1.5;
        g.stroke();
        g.strokeStyle = COL.piste[p.c] || COL.piste.blue;
        g.lineWidth = 3.2;
        g.setLineDash(p.c === 'park' ? [6, 5] : []);
        g.stroke();
        g.setLineDash([]);
      }
      for (const L of Object.values(ALPS.lifts)) {
        const [ax, az] = L.a;
        const [bx, bz] = L.b;
        if (!hit(Math.min(ax, bx) - 20, Math.max(ax, bx) + 20, Math.min(az, bz) - 20, Math.max(az, bz) + 20)) continue;
        g.strokeStyle = COL.lift;
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(ax, az);
        g.lineTo(bx, bz);
        g.stroke();
        // Querstriche wie auf Pistenplänen
        const len = Math.hypot(bx - ax, bz - az);
        const ux = (bx - ax) / len;
        const uz = (bz - az) / len;
        g.beginPath();
        for (let d = 20; d < len - 10; d += 40) {
          const x = ax + ux * d;
          const z = az + uz * d;
          g.moveTo(x - uz * 4, z + ux * 4);
          g.lineTo(x + uz * 4, z - ux * 4);
        }
        g.stroke();
        g.fillStyle = COL.lift;
        for (const [x, z] of [L.a, L.b]) g.fillRect(x - 5, z - 5, 10, 10);
      }
    }
  }

  fillTris(g, list, color) {
    if (!list || !list.length) return;
    g.beginPath();
    for (const t of list) {
      for (let i = 0; i < t.length; i += 6) {
        g.moveTo(t[i], t[i + 1]);
        g.lineTo(t[i + 2], t[i + 3]);
        g.lineTo(t[i + 4], t[i + 5]);
        g.closePath();
      }
    }
    g.fillStyle = color;
    g.fill();
    // feine Kante gegen Haarrisse zwischen den Dreiecken
    g.strokeStyle = color;
    g.lineWidth = 0.4;
    g.stroke();
  }

  // ======================================================== pro Bild
  update(dt) {
    if (!this.enabled) return;
    const p = this.player.position;
    // Bodenfarbe nebenbei weiterrechnen (im Stand etwas mehr)
    if (this.blocksLeft > 0) this.work(this.carCtl.driving ? 1.2 : 2, p.x, p.z, 0.5);

    // Zoom: zu Fuß nah, mit Tempo weiter heraus
    const car = this.carCtl.driving ? this.carCtl.car : null;
    const speed = car ? Math.abs(car.speed) : 0;
    const want = (105 + Math.min(1, speed / 60) * 135) * Math.sqrt(this.scale);
    this.radius += (want - this.radius) * Math.min(1, dt * 1.2);

    // Kamera-Richtung (Karte dreht mit)
    // Blickrichtung aus der Drehung der Kamera (-z lokal), ohne auf die Weltmatrix zu warten
    const q = this.camera.quaternion;
    const fx = -2 * (q.x * q.z + q.w * q.y);
    const fz = -(1 - 2 * (q.x * q.x + q.y * q.y));
    const fl = Math.hypot(fx, fz);
    if (fl > 1e-3) {
      this.yawX = fx / fl;
      this.yawZ = fz / fl;
    }

    // höchstens ~30 Bilder pro Sekunde zeichnen
    this.acc += dt;
    if (this.acc < 1 / 30) return;
    this.acc = 0;
    this.last = { x: p.x, z: p.z, car };
    this.draw(p.x, p.z, car);
  }

  draw(px, pz, car) {
    const g = this.ctx;
    const W = this.canvas.width;
    const S = W / 2;
    const round = this.shape === 'round';
    const R = this.radius;
    const k = S / R; // Pixel pro Meter
    const fx = this.yawX;
    const fz = this.yawZ;

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = COL.void;
    g.fillRect(0, 0, W, W);

    // Welt -> Bildschirm: vorne (Kamerablick) ist oben
    const a = -k * fz;
    const c = k * fx;
    const b = -k * fx;
    const d = -k * fz;
    g.setTransform(a, b, c, d, S - a * px - c * pz, S - b * px - d * pz);
    g.imageSmoothingEnabled = true;

    // Kacheln im Sichtbereich (Ecken des Quadrats: Radius · √2)
    const reach = R * 1.42 + 2;
    const i0 = Math.max(0, Math.floor((px - reach - WORLD.x0) / TILE_M));
    const i1 = Math.min(TILES_X - 1, Math.floor((px + reach - WORLD.x0) / TILE_M));
    const j0 = Math.max(0, Math.floor((pz - reach - WORLD.z0) / TILE_M));
    const j1 = Math.min(Math.ceil((WORLD.z1 - WORLD.z0) / TILE_M) - 1, Math.floor((pz + reach - WORLD.z0) / TILE_M));
    // Kacheln nachzeichnen: fehlende zuerst (höchstens zwei pro Bild, die nächsten zuerst),
    // veraltete (Bodenfarbe inzwischen fertig) gemächlich eine nach der anderen
    const missing = [];
    let stale = null;
    let staleD = Infinity;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const t = this.tiles.get(j * TILES_X + i);
        const dist = Math.hypot(WORLD.x0 + (i + 0.5) * TILE_M - px, WORLD.z0 + (j + 0.5) * TILE_M - pz);
        if (!t) missing.push([i, j, dist]);
        else if (t.stale && dist < staleD) { staleD = dist; stale = [i, j]; }
      }
    }
    missing.sort((u, v) => u[2] - v[2]);
    const t0 = performance.now();
    let builds = 0;
    for (const [i, j] of missing) {
      if (builds >= 2 || (builds && performance.now() - t0 > 5)) break;
      this.tile(i, j, px, pz, true);
      builds++;
    }
    this.staleWait = (this.staleWait || 0) + 1;
    if (!builds && stale && this.staleWait > 6) {
      this.staleWait = 0;
      this.tile(stale[0], stale[1], px, pz, true);
    }
    if (missing.length > builds) {
      // Platzhalter: nur die Bodenfarbe (weich), bis alle Kacheln da sind
      g.drawImage(this.base, 0, 0, BW, BH, WORLD.x0 - BASE_M / 2, WORLD.z0 - BASE_M / 2, BW * BASE_M, BH * BASE_M);
    }
    const ext = TILE_M + PAD_M * 2;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const t = this.tiles.get(j * TILES_X + i);
        if (t) g.drawImage(t.canvas, t.x0 - PAD_M, t.z0 - PAD_M, ext, ext);
      }
    }

    // Navi-Route (in Weltkoordinaten; Linienbreite in Pixeln / Maßstab)
    const nv = this.navi;
    if (nv?.route) {
      g.beginPath();
      if (nv.tracePath(g)) {
        g.lineJoin = 'round';
        g.lineCap = 'round';
        g.strokeStyle = ROUTE_EDGE;
        g.lineWidth = (6.5 * this.dpr) / k;
        g.stroke();
        g.strokeStyle = ROUTE_COLOR;
        g.lineWidth = (3.6 * this.dpr) / k;
        g.stroke();
      }
    }

    // ---------- Symbole (aufrecht, feste Größe) ----------
    g.setTransform(1, 0, 0, 1, 0, 0);
    const u = this.dpr * Math.max(0.85, Math.min(1.25, this.cssSize / 150));
    const toScreen = (x, z) => [S + a * (x - px) + c * (z - pz), S + b * (x - px) + d * (z - pz)];
    const inside = (sx, sy, m) => (round ? Math.hypot(sx - S, sy - S) < S - m : Math.abs(sx - S) < S - m && Math.abs(sy - S) < S - m);
    // Rand-Position für Symbole außerhalb (Kreis oder Quadrat)
    const clampEdge = (sx, sy, m) => {
      const dx = sx - S;
      const dy = sy - S;
      if (round) {
        const l = Math.hypot(dx, dy) || 1;
        const r = S - m;
        return [S + (dx / l) * r, S + (dy / l) * r];
      }
      const r = S - m;
      const f = r / Math.max(Math.abs(dx), Math.abs(dy), 1e-3);
      return [S + dx * f, S + dy * f];
    };

    for (const bl of this.blips) {
      const [sx, sy] = toScreen(bl.x, bl.z);
      if (!inside(sx, sy, 7 * u)) continue;
      drawBlip(g, bl.type, sx, sy, 7.5 * u);
    }

    // eigenes Auto (auch am Rand, wenn weiter weg)
    const out = this.garage?.outVehicle?.();
    const pc = out && out.status === 'out' ? this.garage.carOf(out) : null;
    if (pc && pc.parked !== false && this.carCtl.car !== pc) {
      let [sx, sy] = toScreen(pc.x, pc.z);
      const edge = !inside(sx, sy, 10 * u);
      if (edge) [sx, sy] = clampEdge(sx, sy, 10 * u);
      g.globalAlpha = edge ? 0.85 : 1;
      drawBlip(g, 'car', sx, sy, 8.5 * u);
      g.globalAlpha = 1;
    }

    // Spawnpunkt (nur wenn er im Ausschnitt liegt)
    if (this.spawnPoint) {
      const sp = this.spawnPoint.point;
      const [sx, sy] = toScreen(sp.x, sp.z);
      if (inside(sx, sy, 8 * u)) drawBlip(g, 'spawn', sx, sy, 7.5 * u);
    }

    // Wegpunkt (auch am Rand, wenn weiter weg)
    if (nv?.target) {
      let [sx, sy] = toScreen(nv.target.x, nv.target.z);
      if (!inside(sx, sy, 10 * u)) [sx, sy] = clampEdge(sx, sy, 10 * u);
      drawWaypoint(g, sx, sy, 8 * u);
    }

    // Norden am Rand
    {
      // Richtung Norden (-z) im Bild
      const dx = c * -1;
      const dy = d * -1;
      const l = Math.hypot(dx, dy) || 1;
      const m = 9 * u;
      let ex, ey;
      if (round) {
        ex = S + (dx / l) * (S - m);
        ey = S + (dy / l) * (S - m);
      } else {
        const f = (S - m) / Math.max(Math.abs(dx / l), Math.abs(dy / l));
        ex = S + (dx / l) * f;
        ey = S + (dy / l) * f;
      }
      g.fillStyle = 'rgba(14,16,20,0.85)';
      g.beginPath();
      g.arc(ex, ey, 7.5 * u, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      g.font = `800 ${Math.round(10 * u)}px system-ui, -apple-system, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('N', ex, ey + 0.5 * u);
    }

    // Spielerpfeil in der Mitte (Blickrichtung der Figur bzw. des Autos)
    const h = car ? car.heading : this.player.heading;
    const hx = Math.sin(h);
    const hz = Math.cos(h);
    // Richtung im Bild (ohne Maßstab)
    const vx = (-fz * hx + fx * hz);
    const vy = (-fx * hx - fz * hz);
    const ang = Math.atan2(vx, -vy);
    g.save();
    g.translate(S, S);
    g.rotate(ang);
    const s = 8 * u;
    g.beginPath();
    g.moveTo(0, -s * 1.15);
    g.lineTo(s * 0.8, s * 0.85);
    g.lineTo(0, s * 0.42);
    g.lineTo(-s * 0.8, s * 0.85);
    g.closePath();
    g.lineJoin = 'round';
    g.lineWidth = 2.4 * this.dpr;
    g.strokeStyle = 'rgba(10,12,16,0.9)';
    g.stroke();
    g.fillStyle = '#ffffff';
    g.fill();
    g.restore();
  }
}

const KIND_ORDER = { dirt: 0, street: 1, country: 2, highway: 3 };

/** Abstand eines Punkts zur Mittellinie einer Straße. */
function distToRoad(r, x, z) {
  let best = Infinity;
  for (let i = 0; i + 1 < r.n; i++) {
    const ax = r.x[i];
    const az = r.z[i];
    const dx = r.x[i + 1] - ax;
    const dz = r.z[i + 1] - az;
    const l2 = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z));
  }
  return best;
}
const GORGE_BOX = (() => {
  const xs = GORGE.pts.map((p) => p[0]);
  const zs = GORGE.pts.map((p) => p[1]);
  return { x0: Math.min(...xs) - 10, x1: Math.max(...xs) + 10, z0: Math.min(...zs) - 10, z1: Math.max(...zs) + 10 };
})();

/** Rundes Symbol mit kleinem Bildchen. */
export function drawBlip(g, type, x, y, r) {
  const bg = { repair: '#e2852a', dealer: '#2f9b58', gas: '#d24a3c', food: '#3f7fd1', coffee: '#8a5a3c', car: '#18a8e8', gun: '#353b47', spawn: '#f0b400', ski: '#c0392b', home: '#7a4fc4' }[type] || '#555';
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = bg;
  g.fill();
  g.lineWidth = Math.max(1.2, r * 0.18);
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.stroke();
  const s = r * 0.62;
  g.save();
  g.translate(x, y);
  g.fillStyle = '#fff';
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (type === 'repair') {
    // Schraubenschlüssel
    g.rotate(-Math.PI / 4);
    g.lineWidth = s * 0.42;
    g.beginPath();
    g.moveTo(0, s * 0.95);
    g.lineTo(0, -s * 0.25);
    g.stroke();
    g.beginPath();
    g.arc(0, -s * 0.55, s * 0.48, Math.PI * 0.62, Math.PI * 2.38);
    g.lineWidth = s * 0.34;
    g.stroke();
  } else if (type === 'dealer') {
    g.font = `900 ${Math.round(r * 1.35)}px system-ui, -apple-system, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('$', 0, r * 0.06);
  } else if (type === 'gas') {
    // Zapfsäule
    g.fillRect(-s * 0.62, -s * 0.8, s * 0.86, s * 1.6);
    g.fillStyle = bg;
    g.fillRect(-s * 0.45, -s * 0.6, s * 0.52, s * 0.42);
    g.lineWidth = s * 0.2;
    g.beginPath();
    g.moveTo(s * 0.24, -s * 0.2);
    g.lineTo(s * 0.62, -s * 0.2);
    g.lineTo(s * 0.62, s * 0.5);
    g.stroke();
  } else if (type === 'food') {
    // Gabel und Messer
    g.lineWidth = s * 0.2;
    g.beginPath();
    g.moveTo(-s * 0.42, -s * 0.85); g.lineTo(-s * 0.42, s * 0.9);
    g.moveTo(-s * 0.72, -s * 0.85); g.lineTo(-s * 0.72, -s * 0.25);
    g.moveTo(-s * 0.12, -s * 0.85); g.lineTo(-s * 0.12, -s * 0.25);
    g.moveTo(-s * 0.72, -s * 0.25); g.lineTo(-s * 0.12, -s * 0.25);
    g.stroke();
    g.beginPath();
    g.moveTo(s * 0.5, s * 0.9);
    g.lineTo(s * 0.5, -s * 0.85);
    g.quadraticCurveTo(s * 0.9, -s * 0.4, s * 0.55, s * 0.05);
    g.lineWidth = s * 0.26;
    g.stroke();
  } else if (type === 'coffee') {
    // Tasse
    g.fillRect(-s * 0.7, -s * 0.35, s * 1.05, s * 0.95);
    g.lineWidth = s * 0.2;
    g.beginPath();
    g.arc(s * 0.42, s * 0.1, s * 0.3, -Math.PI / 2, Math.PI / 2);
    g.stroke();
    g.beginPath();
    g.moveTo(-s * 0.4, -s * 0.6); g.lineTo(-s * 0.4, -s * 0.95);
    g.moveTo(0, -s * 0.6); g.lineTo(0, -s * 0.95);
    g.stroke();
  } else if (type === 'gun') {
    // Pistole (Lauf nach rechts)
    g.beginPath();
    g.moveTo(-s * 0.9, -s * 0.52);
    g.lineTo(s * 0.92, -s * 0.52);
    g.lineTo(s * 0.92, -s * 0.12);
    g.lineTo(-s * 0.05, -s * 0.12);
    g.lineTo(-s * 0.12, s * 0.08);
    g.lineTo(-s * 0.3, s * 0.08);
    g.lineTo(-s * 0.22, s * 0.88);
    g.lineTo(-s * 0.7, s * 0.88);
    g.lineTo(-s * 0.84, s * 0.1);
    g.lineTo(-s * 0.9, -s * 0.12);
    g.closePath();
    g.fill();
    g.lineWidth = s * 0.13;
    g.beginPath();
    g.arc(-s * 0.15, s * 0.08, s * 0.2, 0, Math.PI);
    g.stroke();
  } else if (type === 'ski') {
    // zwei gekreuzte Ski
    g.lineWidth = s * 0.26;
    for (const sd of [-1, 1]) {
      g.beginPath();
      g.moveTo(-sd * s * 0.7, s * 0.85);
      g.lineTo(sd * s * 0.62, -s * 0.72);
      g.quadraticCurveTo(sd * s * 0.78, -s * 0.92, sd * s * 0.95, -s * 0.8);
      g.stroke();
    }
  } else if (type === 'home') {
    // Eigene Wohnung: Hochhaus mit Fenstern
    g.fillRect(-s * 0.55, -s * 0.9, s * 1.1, s * 1.8);
    g.fillStyle = bg;
    for (let i = 0; i < 3; i++) for (const k of [-0.32, 0.08]) g.fillRect(s * k, -s * 0.66 + i * s * 0.44, s * 0.24, s * 0.24);
    g.fillRect(-s * 0.16, s * 0.62, s * 0.32, s * 0.28);
  } else if (type === 'spawn') {
    // Spawnpunkt: Haus (dunkel auf Gelb)
    g.fillStyle = '#1b1f26';
    g.beginPath();
    g.moveTo(0, -s * 0.92);
    g.lineTo(s * 0.92, -s * 0.05);
    g.lineTo(s * 0.62, -s * 0.05);
    g.lineTo(s * 0.62, s * 0.8);
    g.lineTo(-s * 0.62, s * 0.8);
    g.lineTo(-s * 0.62, -s * 0.05);
    g.lineTo(-s * 0.92, -s * 0.05);
    g.closePath();
    g.fill();
    g.fillStyle = bg;
    g.fillRect(-s * 0.2, s * 0.22, s * 0.4, s * 0.58);
  } else if (type === 'car') {
    // Auto von oben
    const w = s * 0.95;
    const l = s * 1.6;
    roundRect(g, -w / 2, -l / 2, w, l, w * 0.3);
    g.fill();
    g.fillStyle = bg;
    roundRect(g, -w * 0.36, -l * 0.26, w * 0.72, l * 0.2, w * 0.1);
    g.fill();
    roundRect(g, -w * 0.36, l * 0.16, w * 0.72, l * 0.14, w * 0.1);
    g.fill();
  }
  g.restore();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}
