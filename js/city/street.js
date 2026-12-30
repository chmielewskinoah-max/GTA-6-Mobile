import { TYPES, CURB, bridgeAt, whatAt, riverDist, coastX } from './plan.js';
import { PLOTS } from './plots.js';
import { mulberry32 } from '../textures.js';
import { vorEinfahrt } from './garageneinfahrt.js';

// Was an den Straßen steht: Laternen, Bäume, Palmen, Ampeln, Haltestellen, Stadtmöbel – nur die
// Plätze dafür (Lage, Höhe, Drehung). Gebaut wird es in world.js mit den vorhandenen Bausteinen.

/** Bäume je Straße: [Art, Abstand] */
const GREEN = {
  hauptallee: ['laub', 13], diagonale: ['laub', 13], ring2: ['laub', 15], suedring: ['laub', 18], west: ['laub', 16], westpark: ['laub', 17],
  parksued: ['laub', 14], parknord: ['laub', 17], parkost: ['laub', 14], hoehenweg: ['laub', 16], weinberg: ['laub', 17], nordtor: ['laub', 22], westufer: ['laub', 15],
  altstadtnord: ['laub', 17], theater: ['laub', 20], ostufer: ['laub', 18],
  meerallee: ['palme', 13], promenade: ['palme', 12], palmen: ['palme', 13], lagune: ['palme', 19], muschel: ['palme', 20], sonnen: ['palme', 17],
};
/** Straßen mit alten Laternen */
const OLD = new Set(['hauptallee', 'sternplatz', 'westufer', 'promenade', 'altstadtnord', 'parksued', 'parkost']);
/** Stadtmöbel mit Gewicht, je Gegend */
const MIX = {
  zentrum: ['trash', 3, 'bench', 3, 'kuebel', 4, 'saeule', 1.4, 'raeder', 2.4, 'poller', 1, 'roller', 2, 'hydrant', 1.4, 'uhr', 1.5, 'post', 1],
  altstadt: ['trash', 2, 'bench', 2, 'kuebel', 4, 'raeder', 2, 'poller', 3, 'post', 0.8],
  strand: ['trash', 3, 'bench', 4, 'kuebel', 2, 'raeder', 2.4, 'roller', 3, 'hydrant', 1.4, 'uhr', 1.4],
  hang: ['trash', 2, 'hydrant', 1.6, 'kasten', 1.5, 'post', 1.2, 'bench', 1],
  fabrik: ['trash', 3, 'hydrant', 2, 'kasten', 2.4, 'sign', 2, 'raeder', 1.6, 'uhr', 1],
};
MIX.mitte = MIX.zentrum;
MIX.west = ['trash', 3, 'bench', 1.6, 'hydrant', 2, 'kasten', 1.6, 'sign', 2, 'raeder', 2, 'post', 1.2, 'uhr', 1.4, 'saeule', 0.5];
MIX.hafen = MIX.fabrik;

const STOP_NAMES = {
  hauptallee: 'Hauptallee', ring2: 'Uferring', meerallee: 'Meerallee', promenade: 'Strandpromenade', palmen: 'Palmenstraße', parksued: 'Parkstraße', parknord: 'Nordpark', west: 'Weststraße',
  westufer: 'Westufer', hoehenweg: 'Höhenweg', suedring: 'Südring', speicherstr: 'Münzstraße', diagonale: 'Observatorium', altstadtnord: 'Stadtgraben', borsen: 'Börse', gleisstr: 'Alte Fabrik', nordtor: 'Nordtor', lagune: 'Lagune',
};

/**
 * lanes = Fahrspurnetz (lanes.js), H = Straßenhöhe, houses = Ergebnis aus houses.js, home = Eingang der Wohnung.
 * zoneOf(x, z) = Viertel. Ergebnis: { lamps, trees, palms, props, signals, stops }
 */
export function streetSide({ lanes, H, houses, home, zoneOf }) {
  const R = mulberry32(90210);
  const out = { lamps: [], trees: [], palms: [], props: [], signals: [], stops: [] };
  const p = {};
  // ---------- Türen und Einfahrten freihalten ----------
  const CELL = 8;
  const doors = new Map();
  const dk = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
  for (const [x, z] of houses.doors) { const k = dk(x, z); if (!doors.has(k)) doors.set(k, []); doors.get(k).push([x, z]); }
  const nearDoor = (x, z, r) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const d of doors.get(dk(x + i * CELL, z + j * CELL)) || []) if (Math.hypot(d[0] - x, d[1] - z) < r) return true;
    return false;
  };
  const blocked = (x, z, r) => {
    for (const q of PLOTS) {
      const dx = x - q.x; const dz = z - q.z;
      if (Math.abs(dx * q.tx + dz * q.tz) < (q.id === 'werkstatt' ? 7.5 : 5) + r && Math.abs(dx * q.nx + dz * q.nz) < 12) return true;
    }
    if (home && Math.hypot(x - home.door.x, z - home.door.z) < 7 + r) return true;
    if (vorEinfahrt(x, z, r)) return true;
    for (const s of out.stops) if (Math.hypot(x - s.x, z - s.z) < 5 + r) return true;
    return false;
  };
  const solid = (x, z) => { const w = whatAt(x, z); return w === 3 || w >= 10; };

  // ---------- Haltestellen ----------
  const cand = [];
  for (const e of lanes.edges) {
    if (!STOP_NAMES[e.line.id] || e.line.stub || e.road || e.len < 62) continue;
    const side = R() < 0.5 ? 1 : -1;
    const s = e.m0 + 20 + R() * Math.max(0, e.len - e.m0 - e.m1 - 40);
    cand.push([R() - (e.type === 'allee' ? 0.25 : 0), e, s, side]);
  }
  cand.sort((a, b) => a[0] - b[0]);
  const used = {};
  for (const [, e, s, side] of cand) {
    if (out.stops.length >= 16) break;
    const w = e.hw + 0.85;
    lanes.at(e, s, side, w, p);
    const { x, z, tx, tz } = p;
    const y = H(x, z) + CURB;
    if (Math.abs(H(x + tx * 5, z + tz * 5) - H(x - tx * 5, z - tz * 5)) > 0.38) continue;    // zu steil
    const q = lanes.at(e, s + 8, side, w, {});
    if (Math.abs(q.tx * tz - q.tz * tx) > 0.05) continue;                                      // Kurve
    if (!solid(x, z) || bridgeAt(x, z, 12) || nearDoor(x, z, 2.4) || blocked(x, z, 6)) continue;
    if (out.stops.some((o) => Math.hypot(o.x - x, o.z - z) < 125)) continue;
    const name = STOP_NAMES[e.line.id];
    if (used[name] > 1) continue;
    used[name] = (used[name] || 0) + 1;
    // Unterstand blickt zur Straße (rechts der Fahrtrichtung): Außenrichtung = −rechts
    out.stops.push({ x, z, y, rot: Math.atan2(tz, -tx), name: used[name] > 1 ? `${name} Mitte` : name });
  }

  // ---------- entlang der Straßen ----------
  let hydrants = 0;
  for (const e of lanes.edges) {
    if (e.road || e.closed || e.port) continue;
    const T = TYPES[e.type];
    const id = e.line.id;
    const narrow = e.type === 'gasse';
    const green = GREEN[id];
    const old = narrow || OLD.has(id);
    const a = e.m0 + 7.5;
    const b = e.len - e.m1 - 7.5;
    if (b - a < 4) continue;
    for (const side of [1, -1]) {
      const place = (s, off, r, out2) => {
        lanes.at(e, s, side, e.hw + off, p);
        const { x, z } = p;
        if (!solid(x, z) || bridgeAt(x, z, 1) || blocked(x, z, r)) return false;
        return out2(x, z, H(x, z) + CURB, Math.atan2(p.tz, -p.tx)); // Blick zur Straße
      };
      const takenS = [];
      // Laternen: beidseitig versetzt
      const gap = narrow ? 25 : e.type === 'allee' ? 29 : 34;
      const n = Math.max(1, Math.round((b - a) / gap));
      for (let k = 0; k < n; k++) {
        let s = a + ((k + (side > 0 ? 0.28 : 0.78)) / n) * (b - a);
        for (const d of [0, 1.8, -1.8]) {
          lanes.at(e, s + d, side, e.hw + 0.5, p);
          if (nearDoor(p.x, p.z, 2.6)) continue;
          s += d;
          break;
        }
        if (place(s, narrow ? 0.36 : 0.5, 0.5, (x, z, y, rot) => { out.lamps.push([x, z, rot, y, old ? 1 : 0]); return true; })) takenS.push([s, 2.2]);
      }
      const open = (s, r) => takenS.every(([q, w]) => Math.abs(q - s) > w + r);
      // Bäume
      if (green && T.walk > 3) {
        const [kind, step] = green;
        const m = Math.max(1, Math.floor((b - a) / step));
        for (let k = 0; k < m; k++) {
          const s = a + ((k + 0.5 + (R() - 0.5) * 0.12) / m) * (b - a);
          if (!open(s, 1.3) || R() < 0.06) continue;
          place(s, e.type === 'allee' ? 1.15 : 0.85, 0.8, (x, z, y) => {
            if (nearDoor(x, z, 1.5)) return false;
            if (kind === 'palme') out.palms.push([x, z, 0.8 + R() * 0.4, y]);
            else out.trees.push([x, z, (e.type === 'allee' ? 0.95 : 0.78) + R() * 0.3, y]);
            takenS.push([s, 1.1]);
            return true;
          });
        }
      }
      // Stadtmöbel
      for (let s = a + R() * 12; s < b; s += 13 + R() * 15) {
        if (!open(s, 1.1)) { s -= 8; continue; }
        const mix = MIX[zoneOf(p.x, p.z)] || MIX.west;
        let t = 0;
        for (let i = 1; i < mix.length; i += 2) t += mix[i];
        t *= R();
        let type = mix[0];
        for (let i = 0; i < mix.length; i += 2) { t -= mix[i + 1]; if (t <= 0) { type = mix[i]; break; } }
        if (type === 'hydrant' && hydrants > 60) type = 'trash';
        if (narrow && (type === 'bench' || type === 'raeder' || type === 'saeule')) type = 'poller';
        const count = type === 'poller' ? 3 : 1;
        for (let k = 0; k < count; k++) {
          place(s + k * 1.6, type === 'saeule' ? 1.0 : type === 'poller' ? 0.3 : narrow ? 0.42 : 0.72, 0.6, (x, z, y, rot) => {
            if (nearDoor(x, z, type === 'poller' ? 1.2 : 2)) return false;
            if (type === 'hydrant') hydrants++;
            const turn = type === 'raeder' || type === 'roller' ? 0 : 0;
            // Bänke an der Strandpromenade blicken aufs Meer
            const back = type === 'bench' && id === 'promenade' && side < 0 ? Math.PI : 0;
            out.props.push([type, x, z, rot + turn + back, y]);
            takenS.push([s + k * 1.6, 1]);
            return true;
          });
        }
      }
    }
  }
  // Tische vor Cafés und Bars
  for (const s of houses.shops) {
    if (!['café', 'cafe', 'bar', 'restaurant', 'bäckerei', 'eis'].some((q) => `${s.type}`.toLowerCase().includes(q))) continue;
    const near = lanes.near(s.door[0], s.door[1], 22);
    if (!near) continue;
    const nx = near.x - s.door[0]; const nz = near.z - s.door[1];
    const l = Math.hypot(nx, nz) || 1;
    for (const q of [-2.6, 2.6]) {
      const x = s.door[0] + (nx / l) * 1.0 - (nz / l) * q;
      const z = s.door[1] + (nz / l) * 1.0 + (nx / l) * q;
      if (solid(x, z)) out.props.push(['tisch', x, z, Math.atan2(nx, nz), H(x, z) + CURB]);
    }
  }

  // ---------- Hof- und Gartenbäume aus houses.js ----------
  for (const [x, z, s] of houses.trees) if (riverDist(x, z) > 15 && x < coastX(z) - 20) out.trees.push([x, z, s, H(x, z) + CURB]);
  for (const [x, z, s] of houses.palms) out.palms.push([x, z, s, H(x, z) + CURB]);
  if (houses.sandPalms) { out.palms.push(...houses.sandPalms); out.trees.push(...houses.sandTrees); }

  // ---------- besondere Orte ----------
  if (houses.live) { out.lamps.push(...houses.live.lamps); out.props.push(...houses.live.props); }

  // ---------- Ampeln ----------
  for (const n of lanes.nodes) {
    if (!n.signal) continue;
    const sig = { key: n.id, node: n, x: n.x, z: n.z, offset: (n.id * 7) % 23, groups: n.groups, poles: [] };
    for (const h of n.arms) {
      const s = h.stop + 0.4;
      const e = h.e;
      const dir = h.fwd ? -1 : 1; // Fahrtrichtung zur Kreuzung
      lanes.at(e, h.fwd ? s : e.len - s, dir, e.hw + 0.6, p);
      sig.poles.push({ x: p.x, z: p.z, y: H(p.x, p.z) + CURB, rot: Math.atan2(-p.tx, -p.tz), group: h.group });
    }
    out.signals.push(sig);
  }
  return out;
}
