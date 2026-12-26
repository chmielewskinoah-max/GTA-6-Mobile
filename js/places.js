import { ALPS, AIRFIELD, FARMLAND, POND } from './layout.js';
import { nearestOnPolyline } from './terrain.js';
import { NEU } from './city/flag.js';
import { nearCity, zoneAt, coastX, whatAt, BLOCKS } from './city/plan.js';

// Ortsangaben für Nachrichten, Statistik und Fotos: placeAt(x, z) → { id, name, at }
// („auf der Bergstraße“, „im Funpark“ …). Wird nur bei Ereignissen gefragt, nicht je Bild.

const P = (id, name, at) => ({ id, name, at });
const CITY = P('city', 'Stadt', 'in der Innenstadt');
/** Viertel der neuen Stadt (id bleibt „city“, damit Statistik und Nachrichten weiter passen) */
const QUARTER = {
  zentrum: P('city', 'Hochhausviertel', 'im Hochhausviertel'),
  mitte: P('city', 'Innenstadt', 'in der Innenstadt'),
  altstadt: P('city', 'Altstadt', 'in der Altstadt'),
  strand: P('city', 'Strandviertel', 'im Strandviertel'),
  hafen: P('city', 'Hafen', 'am Hafen'),
  fabrik: P('city', 'Fabrikviertel', 'im Fabrikviertel'),
  west: P('city', 'Weststadt', 'in der Weststadt'),
  hang: P('city', 'Nordhang', 'am Nordhang'),
};
const CITY_PARK = P('city', 'Stadtpark', 'im Stadtpark');
const VILLAS = P('villas', 'Villenhügel', 'auf dem Villenhügel');
const BEACH = P('beach', 'Strand', 'am Strand');
const SEA_AT = P('sea', 'Meer', 'auf dem Meer');
const EDGE = P('edge', 'Stadtrand', 'am Stadtrand');
const SUBURB = P('suburb', 'Vorstadt', 'in der Vorstadt');
const FARM = P('farm', 'Hofgut', 'bei den Feldern am Hof');
const LAKE = P('lake', 'Teich', 'am Teich unter der Talbrücke');
const AIRPORT = P('airport', 'Flugplatz', 'am Flugplatz');
const RUNWAY = P('runway', 'Landebahn', 'auf der Landebahn');
const VILLAGE = P('village', 'Skidorf', 'im Skidorf');
const SUMMIT = P('summit', 'Gipfel', 'am Gipfel');
const MOUNTAIN = P('mountain', 'Berge', 'mitten in den Bergen');
const VALLEY = P('valley', 'Tal', 'im Tal hinter dem Flugplatz');
const LAND = P('land', 'Umland', 'im Umland');
const ROAD_AT = {
  highway: P('highway', 'Highway', 'auf dem Highway'),
  westallee: P('westallee', 'Westallee', 'auf der Westallee'),
  bergstrasse: P('mountainroad', 'Bergstraße', 'auf der Bergstraße'),
  dorfstrasse: VILLAGE,
  lindenweg: SUBURB,
  ahornweg: SUBURB,
  hofweg: FARM,
};
const PARK = P('park', 'Funpark', 'im Funpark');
const pistes = ALPS.pistes.map((p) => ({ p, at: p.c === 'park' ? PARK : P('piste', p.name, `auf der Piste „${p.name}“`) }));

/** Ort an (x, z). roads = world.roads.list (Landstraßen). */
export function placeAt(x, z, roads = null) {
  if (NEU) {
    if (x > coastX(z) + 6) return SEA_AT;
    if (nearCity(x, z, 6)) {
      const w = whatAt(x, z);
      return w >= 10 && BLOCKS[w - 10].use === 'park' ? CITY_PARK : QUARTER[zoneAt(x, z)] || CITY;
    }
    if (z < -440 && z > -780 && x > -190 && x < 560) return VILLAS;
    if (x > 440) return BEACH;
  } else if (Math.abs(x) < 212 && Math.abs(z) < 212) return CITY;
  if (x < -1580) {
    if (Math.hypot(x - ALPS.summit.x, z - ALPS.summit.z) < 55) return SUMMIT;
    let best = null;
    let bd = 1;
    for (const q of pistes) {
      const d = nearestOnPolyline(q.p.pts, x, z).d / (q.p.w / 2 + (q.at === PARK ? 8 : 5));
      if (d < bd) { bd = d; best = q.at; }
    }
    if (best) return best;
  }
  if (roads) {
    let best = null;
    let bd = 16;
    for (const r of roads) {
      const c = r.closest(x, z);
      if (c.d < bd && ROAD_AT[r.name]) { bd = c.d; best = ROAD_AT[r.name]; }
    }
    if (best) return best;
  }
  const v = ALPS.village;
  if (x > v.x0 && x < v.x1 && z > v.z0 && z < v.z1) return VILLAGE;
  const A = AIRFIELD;
  if (x > A.x0 && x < A.x1 + 30 && z > A.z0 && z < A.z1) return Math.abs(x - A.runwayX) < A.runwayHalfW + 6 ? RUNWAY : AIRPORT;
  if (x < -1580) return MOUNTAIN;
  if (x < A.x0) return VALLEY;
  if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 30) return LAKE;
  if (x > -430 && x < -206 && Math.abs(z) < 120) return SUBURB;
  if (Math.hypot((x - FARMLAND.x) / FARMLAND.rx, (z - FARMLAND.z) / FARMLAND.rz) < 1) return FARM;
  return Math.abs(x) < 330 && Math.abs(z) < 330 ? EDGE : LAND;
}
