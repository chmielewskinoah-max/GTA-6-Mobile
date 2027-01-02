import * as THREE from 'three';
import { inTown } from './city/where.js';
import { normUp, applyTune, perfPrice, PERF_PARTS } from './tuning.js';
import { SCHILDER, satz, saubereNummer, zufallsDesign, zufallsNummer } from './kennzeichen.js';

// Persönliche Fahrzeuge (Privatfahrzeuge) und Geld.
//
//  - Gekaufte Autos gehören dem Spieler dauerhaft (gespeichert im Browser, localStorage).
//  - Nur diese Autos lassen sich über das Fahrzeug-Menü anfordern, zurückrufen und einparken.
//    Geklaute Autos und Verkehr bleiben fremd – man kann sie aber in einer Werkstatt verkaufen.
//  - In der Welt steckt jedes Privatfahrzeug in einem festen Datensatz von traffic.js
//    (traffic.personal, je Modell einer). Es ist höchstens eines gleichzeitig draußen.
//  - Wird es zerstört, ersetzt die Versicherung es gegen eine Gebühr nach kurzer Wartezeit –
//    mit Vollkasko (Werkstatt, einmalig je Auto, v.kasko) kostenlos.

const STORAGE_KEY = 'opencity.garage.v1';
export const START_MONEY = 50000;
/** Listenpreise (auch Grundlage für Verkauf und Versicherung). */
export const PRICES = {
  'Harlan Dustcrown': 18000,
  'Vossberg Sprint RS': 120000,
  'Ardenza Vulcano': 180000,
  'Kolbrand Turmalin': 215000,
  'Perihel Komet GT': 235000,
  'Perihel Komet GT RS': 340000,
  'Valtora Fiamma': 240000,
  'Frencini Astado': 265000,
  'Frencini Astado GT': 285000,
  'Ashcombe Apex R': 320000,
  'Ardenza Saetta': 450000,
  'Lamarque Orage': 1250000,
  'Nerevo Abisso': 1650000,
};
const SALE_SHARE = 0.1;         // geklautes Auto bringt bis zu 10 % vom Listenpreis
const SALE_COOLDOWN = 60;       // Sekunden zwischen zwei Verkäufen
const INSURANCE_SHARE = 0.015;  // Versicherung: 1,5 % vom Listenpreis …
const INSURANCE_MIN = 1000;     // … mindestens so viel
const KASKO_SHARE = 0.12;       // Vollkasko: einmalig 12 % vom Listenpreis, gilt dauerhaft
const CLAIM_TIME = 30;          // Sekunden, bis das Ersatzfahrzeug bereitsteht
export const REPAINT_COST = 2500;
const NEAR = 60;                // so nah: „steht bereits in der Nähe“
const PARK_REACH = 25;          // so nah muss man zum Einparken sein
const SAVE_EVERY = 3;           // Position des Autos regelmäßig sichern (s)
const LOCK_DELAY = 0.9;         // nach dem Aussteigen: so lange, bis es sich abschließt

/** Zusatzfarben, die es für jedes Modell gibt (dazu die typischen Farben der Marke). */
const EXTRA_COLORS = ['#f2f2f0', '#151618', '#a9adb2', '#5b5f66', '#c1121f', '#ff7a00', '#f5c400', '#2e8b3a', '#1e4fb8', '#0fa3b1', '#5b2a86'];

export function formatMoney(n) {
  const v = Math.round(n);
  return `${v < 0 ? '−' : ''}$${Math.abs(v).toLocaleString('de-DE')}`;
}

/** Ungefährer Farbname für die Anzeige. */
export function colorName(hex) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl, THREE.SRGBColorSpace);
  const { h, s, l } = hsl;
  if (l > 0.88) return 'Weiß';
  if (l < 0.13) return 'Schwarz';
  if (s < 0.14) return l > 0.55 ? 'Silber' : 'Grau';
  const d = h * 360;
  if (d < 14 || d >= 340) return 'Rot';
  if (d < 40) return 'Orange';
  if (d < 64) return 'Gelb';
  if (d < 160) return 'Grün';
  if (d < 200) return 'Türkis';
  if (d < 255) return 'Blau';
  if (d < 300) return 'Violett';
  return 'Pink';
}

const DIRS = ['nördlich', 'nordöstlich', 'östlich', 'südöstlich', 'südlich', 'südwestlich', 'westlich', 'nordwestlich'];
/** Himmelsrichtung von a nach b (−z = Norden). */
export function compass(ax, az, bx, bz) {
  const a = Math.atan2(bx - ax, -(bz - az));
  return DIRS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
}

// ---------- Schaden speichern / wiederherstellen ----------

const ARRAYS = ['part', 'partState', 'angle', 'hangSide', 'paneDmg', 'pane', 'light', 'tire'];
function packDamage(D) {
  if (!D || D.dead) return null;
  const out = { hp: D.hp, eng: D.eng, burn: D.burn || 0, dents: D.dents.map((d) => ({ ...d })) };
  for (const k of ARRAYS) out[k] = Array.from(D[k]);
  return out;
}

function unpackDamage(traffic, c, s) {
  traffic.resetDamage(c);
  if (!s) return;
  const D = traffic.damage.state(c);
  D.hp = s.hp ?? 100;
  D.eng = s.eng ?? 1;
  D.burn = s.burn || 0;
  D.dents = Array.isArray(s.dents) ? s.dents.map((d) => ({ ...d })) : [];
  for (const k of ARRAYS) if (Array.isArray(s[k])) D[k].set(s[k].slice(0, D[k].length));
  D.angV.fill(0);
  D.changed = true;
  traffic.damage.derive(c);
}

function uid() {
  return `pv${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

const SEHR_WEIT = 230;          // so weit weg vergisst die Welt ein umgebautes fremdes Auto (m)
/** Kennzeichen eines eigenen Autos: v.config.plate (Nummer) und v.config.schild (Design, kennzeichen.js). */
function kennzeichen(v, alt) {
  const c = (v.config ||= {});
  if (!SCHILDER[c.schild]) c.schild = zufallsDesign(alt);
  // Nummern von früher („OC · ZC 9004“) behalten
  c.plate = saubereNummer(String(c.plate || '').replace(/^OC · /, '')).trim() || zufallsNummer(c.schild);
  return c;
}

const _p = new THREE.Vector3();
const _tmp = { type: 0, x: 0, z: 0, heading: 0 };

export class Garage {
  constructor({ traffic, world, player, carCtl, npcs, survival, audio }) {
    this.traffic = traffic;
    this.world = world;
    this.player = player;
    this.carCtl = carCtl;
    this.npcs = npcs;
    this.survival = survival;
    this.audio = audio;
    this.listeners = new Set();
    this.moneyListeners = new Set();
    this.saveT = 0;
    this.lockT = 0;
    this.lockCar = null;
    this.pendingSale = null;
    this.data = this.load();
    carCtl.onPersonal = (ev, car) => this.onPersonal(ev, car);
    this.restore();
    // beim Verlassen der Seite / App im Hintergrund sofort sichern
    window.addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
  }

  // ---------- Speichern ----------

  load() {
    const fresh = { v: 1, city: 2, money: START_MONEY, vehicles: [], selected: null, lastSale: 0, earned: 0, sold: 0, archived: [] };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fresh;
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object') return fresh;
      const out = { ...fresh, ...d };
      out.money = Number.isFinite(out.money) ? Math.max(0, out.money) : START_MONEY;
      // nur gültige, tatsächlich gekaufte Fahrzeuge übernehmen (je Modell höchstens eins).
      // Unbekannte Einträge (z. B. aus einer späteren Version) werden nicht gelöscht, nur beiseitegelegt.
      const seen = new Set();
      out.archived = Array.isArray(d.archived) ? d.archived : [];
      out.vehicles = [];
      for (const v of Array.isArray(d.vehicles) ? d.vehicles : []) {
        if (!v || typeof v !== 'object') continue;
        if (v.model === 'Kessburg Komet RS') v.model = 'Perihel Komet GT'; // seit 0.101.0 unter neuem Namen
        if (!v.purchased || !PRICES[v.model] || seen.has(v.model)) { out.archived.push(v); continue; }
        seen.add(v.model);
        if (!['garage', 'out', 'destroyed', 'claim'].includes(v.status)) v.status = 'garage';
        if (typeof v.color !== 'string') v.color = '#ffffff';
        v.up = normUp(v.up); // Werkstatt-Upgrades (tuning.js)
        if (v.model.startsWith('Perihel')) v.up.spoiler = 0; // fester Flügel, nachgerüstete aus 0.100.0 fallen weg
        kennzeichen(v, v.model === 'Harlan Dustcrown');
        v.id ||= uid();
        out.vehicles.push(v);
      }
      // Spielstand aus der alten Stadt (vor 0.51.0): dort abgestellte Autos kommen an den nächsten Straßenrand
      if (d.city !== 2) for (const v of out.vehicles) if (v.pos && Math.abs(v.pos.x) < 215 && Math.abs(v.pos.z) < 215) v.pos.drive = 1;
      out.city = 2;
      if (!out.vehicles.some((v) => v.id === out.selected)) out.selected = out.vehicles[0]?.id ?? null;
      return out;
    } catch {
      return fresh; // privater Modus o. Ä.
    }
  }

  save() {
    // Zustand der Autos, die gerade draußen sind, mitnehmen
    for (const v of this.data.vehicles) {
      if (v.status !== 'out') continue;
      const c = this.carOf(v);
      if (!c || !c.parked) continue;
      const p = c.shopPos || c; // in der Werkstatt-Halle: der Platz vor dem Tor
      v.pos = { x: +p.x.toFixed(2), y: +(p.y || 0).toFixed(2), z: +p.z.toFixed(2), heading: +p.heading.toFixed(4) };
      if (c.player) v.pos.drive = 1; // gerade gefahren (steht vermutlich mitten auf der Straße)
      v.damage = packDamage(c.dmg);
      v.health = c.dmg ? Math.round(c.dmg.hp) : 100;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Speichern nicht möglich – gilt trotzdem für diese Sitzung
    }
  }

  /**
   * Nach dem Laden: Autos, die beim letzten Mal draußen standen, wieder hinstellen –
   * genau dort, wo sie standen (auch am Hang oder auf der Wiese). Zufällig dort stehende Autos des
   * Verkehrs weichen. Wurde das Auto beim Beenden gerade gefahren, kommt es an den nächsten freien
   * Platz am Straßenrand. Nur wenn es gar nicht anders geht, landet es in der Garage.
   */
  restore() {
    const now = Date.now();
    let outSeen = false;
    for (const v of this.data.vehicles) {
      if (v.status === 'claim' && (v.claimUntil || 0) <= now) this.finishClaim(v, false);
      if (v.status !== 'out') continue;
      const c = this.carOf(v);
      const ok = v.pos && [v.pos.x, v.pos.z, v.pos.heading].every(Number.isFinite);
      const spot = !outSeen && c && ok ? this.restoreSpot(c, v.pos) : null;
      if (spot) {
        unpackDamage(this.traffic, c, v.damage); // Dellen, Teile, Scheiben wie beim Abstellen
        this.spawnAt(v, c, spot);
        outSeen = true;
      } else {
        // kein Platz mehr (z. B. Welt verändert): in die Garage gebracht (Schaden bleibt gespeichert)
        v.status = 'garage';
        v.pos = null;
      }
    }
    this.save();
  }

  /** Platz für ein gespeichertes Auto: { x, z, heading, y } oder null. */
  restoreSpot(c, p) {
    const y = Number.isFinite(p.y) ? p.y : undefined;
    // 1) beim Beenden gefahren: nächster freier Platz am Rand (nicht mitten auf der Fahrbahn)
    if (p.drive) {
      const s = this.findSpot(c, p.x, p.z, { minD: 0, rMax: 45, target: 0, noRing: true, noView: true, ignorePlayer: true, y });
      if (s) return s;
    }
    // 2) genau dort, wo es stand – nur Gebäude, Wasser, Innenräume und Brücken zählen
    const conflicts = [];
    const fit = this.fits(c.type, p.x, p.z, p.heading, { self: c, ignorePlayer: true, yHint: y !== undefined ? y + 2 : undefined, restore: true, conflicts });
    if (fit) {
      for (const oc of conflicts) this.traffic.removeCar(oc); // Verkehr/Parker an dieser Stelle weichen
      return { x: p.x, z: p.z, heading: p.heading, y: fit.y };
    }
    // 3) sonst ein freier Platz in der Nähe
    return this.findSpot(c, p.x, p.z, { minD: 0, rMax: 80, target: 0, noView: true, ignorePlayer: true, y });
  }

  // ---------- Geld ----------

  get money() {
    return this.data.money;
  }

  addMoney(n) {
    this.data.money = Math.max(0, Math.round(this.data.money + n));
    this.save();
    for (const fn of this.moneyListeners) fn(this.data.money, n);
  }

  /** Abbuchen – nur, wenn genug da ist. */
  spend(n) {
    if (n > this.data.money) return false;
    this.addMoney(-n);
    return true;
  }

  // ---------- Fahrzeuge ----------

  get vehicles() {
    return this.data.vehicles;
  }

  get selected() {
    return this.data.vehicles.find((v) => v.id === this.data.selected) || this.data.vehicles[0] || null;
  }

  byId(id) {
    return this.data.vehicles.find((v) => v.id === id) || null;
  }

  owned(model) {
    return this.data.vehicles.find((v) => v.model === model) || null;
  }

  typeIndex(model) {
    return this.traffic.types.findIndex((t) => t.name === model);
  }

  type(v) {
    return this.traffic.types[this.typeIndex(v.model)];
  }

  /** Datensatz in traffic.js, der dieses Fahrzeug in der Welt darstellt. */
  carOf(v) {
    if (v.temp) return v.car;
    const i = this.typeIndex(v.model);
    return i >= 0 ? this.traffic.personal[i] : null;
  }

  /** Gehört dieses Auto aus der Welt dem Spieler? (nur Privatfahrzeuge mit Besitzer-Eintrag) */
  ownerOf(car) {
    if (!car || !car.personal || !car.pvId) return null;
    const v = this.byId(car.pvId);
    if (v && v.status === 'garage') return car.parked ? v : null; // steht auf seinem Platz in der Tiefgarage
    return v && v.status !== 'claim' ? v : null;
  }

  /** Das Privatfahrzeug, das gerade draußen steht (höchstens eins). */
  outVehicle() {
    return this.data.vehicles.find((v) => v.status === 'out' || v.status === 'destroyed' && this.carOf(v)?.pvId === v.id && this.carOf(v)?.parked) || null;
  }

  colorsFor(model) {
    const t = this.traffic.types[this.typeIndex(model)];
    // typische Farben der Marke zuerst; fast gleiche Töne (zweimal Schwarz o. Ä.) nur einmal
    const list = [];
    const cols = [];
    for (const c of [...(t?.palette || []), ...EXTRA_COLORS]) {
      const col = new THREE.Color(c);
      if (cols.some((o) => Math.abs(o.r - col.r) + Math.abs(o.g - col.g) + Math.abs(o.b - col.b) < 0.16)) continue;
      cols.push(col);
      list.push(`#${col.getHexString()}`);
    }
    return list.slice(0, 12);
  }

  /** Was ein Totalschaden kostet, ohne Vollkasko. */
  baseFee(v) {
    return Math.max(INSURANCE_MIN, Math.round((PRICES[v.model] * INSURANCE_SHARE) / 100) * 100);
  }

  /** Was der Ersatz für dieses Auto kostet (mit Vollkasko nichts). */
  insuranceFee(v) {
    return v.kasko ? 0 : this.baseFee(v);
  }

  /** Einmaliger Preis der Vollkasko. */
  kaskoPrice(v) {
    return Math.round((this.listPrice(v.model) * KASKO_SHARE) / 100) * 100;
  }

  /** Vollkasko abschließen (Werkstatt): ab jetzt ist jeder Ersatz nach einem Totalschaden kostenlos. */
  buyKasko(v) {
    if (!v) return { ok: false, msg: 'Kein Fahrzeug.' };
    if (v.kasko) return { ok: false, msg: 'Dieses Auto hat schon Vollkasko.' };
    const price = this.kaskoPrice(v);
    if (!this.spend(price)) return { ok: false, msg: `Nicht genug Geld – die Vollkasko kostet ${formatMoney(price)}.` };
    v.kasko = true;
    this.save();
    this.changed();
    this.audio?.chime();
    return { ok: true, msg: `Vollkasko für deinen ${v.name} ist aktiv`, price };
  }

  select(id) {
    if (!this.byId(id)) return;
    this.data.selected = id;
    this.save();
    this.changed();
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  changed() {
    for (const fn of this.listeners) fn();
  }

  /**
   * Zustand für die Anzeige im Menü.
   * code: garage | out | driving | destroyed | claim | burning
   */
  status(v) {
    const c = this.carOf(v);
    const p = this.player.position;
    const info = { code: v.status, label: '', detail: '', dist: null, health: v.health ?? 100, near: false, inside: false };
    if (v.status === 'out' && c && c.parked) {
      const D = c.dmg;
      info.health = D ? Math.round(D.hp) : 100;
      info.dist = Math.hypot(c.x - p.x, c.z - p.z);
      info.near = info.dist < NEAR;
      info.inside = this.carCtl.car === c;
      if (info.inside) {
        info.code = 'driving';
        info.label = 'Du fährst es';
      } else if (D && D.fire > 0) {
        info.code = 'burning';
        info.label = 'Brennt!';
        info.detail = `${Math.round(info.dist)} m ${compass(p.x, p.z, c.x, c.z)}`;
      } else {
        info.label = 'Unterwegs abgestellt';
        info.detail = info.dist < 8 ? 'direkt bei dir' : `${Math.round(info.dist)} m ${compass(p.x, p.z, c.x, c.z)}`;
      }
    } else if (v.status === 'destroyed') {
      info.health = 0;
      info.label = 'Zerstört';
      info.detail = v.kasko ? 'Vollkasko: Ersatz kostenlos' : `Versicherung: ${formatMoney(this.insuranceFee(v))}`;
    } else if (v.status === 'claim') {
      const left = Math.max(0, Math.ceil(((v.claimUntil || 0) - Date.now()) / 1000));
      info.label = 'Versicherung bereitet es vor';
      info.detail = `noch ${left} s`;
      info.left = left;
    } else {
      info.code = 'garage';
      info.label = 'In der Garage';
      info.detail = 'bereit zum Anfordern';
    }
    info.condition = info.health >= 97 ? 'Neuwertig' : info.health >= 70 ? 'Leicht beschädigt' : info.health > 30 ? 'Beschädigt' : info.health > 0 ? 'Schwer beschädigt' : 'Zerstört';
    return info;
  }

  // ---------- Kaufen ----------

  /**
   * Fahrzeug kaufen. where: 'online' (in die Garage geliefert) oder 'dealer' (steht vor dem Autohaus).
   * @returns { ok, msg, vehicle }
   */
  buy(model, color, where = 'online') {
    const price = PRICES[model];
    if (!price || this.typeIndex(model) < 0) return { ok: false, msg: 'Dieses Modell gibt es nicht.' };
    if (this.owned(model)) return { ok: false, msg: 'Dieses Modell steht schon in deiner Garage.' };
    if (this.data.money < price) return { ok: false, msg: `Nicht genug Geld – dir fehlen ${formatMoney(price - this.data.money)}.` };
    const colors = this.colorsFor(model);
    const hex = colors.includes(color) ? color : colors[0];
    this.addMoney(-price);
    const v = {
      id: uid(),
      model,
      name: model,
      purchased: true,
      price,
      boughtAt: Date.now(),
      source: where,
      color: hex,
      config: { color: hex, colorName: colorName(hex) },
      status: 'garage',
      pos: null,
      damage: null,
      health: 100,
      claimUntil: 0,
      up: normUp(null),
    };
    kennzeichen(v, model === 'Harlan Dustcrown');
    this.data.vehicles.push(v);
    this.data.selected = v.id;
    this.save();
    this.audio?.chime();
    let msg = `${model} gekauft! Es steht in deiner Garage – im Fahrzeug-Menü kannst du es anfordern.`;
    if (where === 'dealer') {
      const r = this.deliverToDealer(v);
      if (r) msg = `${model} gekauft! Es steht draußen vor dem Autohaus bereit.`;
    }
    this.changed();
    return { ok: true, msg, vehicle: v };
  }

  /** Neues Auto direkt vor das Autohaus stellen. */
  deliverToDealer(v) {
    const d = this.world.dealer;
    if (!d) return false;
    if (!this.freeSlotFor(v)) return false;
    const c = this.carOf(v);
    let spot = null;
    for (const s of d.spots) {
      const f = this.fits(c.type, s.x, s.z, s.heading, { self: c });
      if (f) { spot = { ...s, y: f.y }; break; }
    }
    spot ||= this.findSpot(c, d.x, d.z, { minD: 0, rMax: 90, target: 10 });
    if (!spot) return false;
    unpackDamage(this.traffic, c, null);
    this.spawnAt(v, c, spot);
    this.save();
    return true;
  }

  /** Neu lackieren (Konfiguration ändern) – gilt sofort, auch für das Auto draußen. */
  repaint(v, color) {
    if (!v) return { ok: false, msg: 'Kein Fahrzeug ausgewählt.' };
    if (v.status === 'destroyed' || v.status === 'claim') return { ok: false, msg: 'Erst muss die Versicherung das Auto ersetzen.' };
    if (!this.colorsFor(v.model).includes(color)) return { ok: false, msg: 'Diese Farbe gibt es nicht.' };
    if (color === v.color) return { ok: false, msg: 'Das Auto hat schon diese Farbe.' };
    if (!this.spend(REPAINT_COST)) return { ok: false, msg: `Nicht genug Geld – Lackieren kostet ${formatMoney(REPAINT_COST)}.` };
    v.color = color;
    v.config = { ...(v.config || {}), color, colorName: colorName(color) };
    const c = this.carOf(v);
    if (c && c.pvId === v.id && c.parked) {
      c.color = new THREE.Color(color);
      c.baseColor = c.color;
      this.traffic.recolor(c);
      if (c.vis) this.traffic.damage.dropVisual(c); // eigenes Modell mit neuer Farbe neu aufbauen
      if (c.look) this.traffic.setLook(c, v.up);    // Werkstatt-Optik mit neuer Farbe
    }
    this.save();
    this.changed();
    return { ok: true, msg: `Neu lackiert in ${colorName(color)}.` };
  }

  // ---------- Werkstatt: Upgrades ----------

  /** Listenpreis eines Modells (Grundlage für Upgrade- und Reparaturpreise). */
  listPrice(model) {
    return PRICES[model] || 100000;
  }

  /** Fahrzeug-Eintrag zum Auto, in dem man gerade sitzt (nur eigene Autos). */
  vehicleOfCar(car) {
    if (!car || !car.personal || !car.pvId) return null;
    return this.byId(car.pvId);
  }

  /**
   * Fremdes (geklautes) Auto in der Werkstatt umbauen: ein Eintrag wie bei eigenen Autos, der aber nur am Auto selbst hängt.
   * Er wird nie gespeichert und verschwindet mit dem Auto (traffic.resetDamage).
   */
  tempOf(car) {
    if (!car || car.personal) return null;
    if (!car.temp) {
      const t = this.traffic.types[car.type];
      const rims = t.felgen ? Math.max(0, t.felgen.findIndex((f) => f.nr === car.felge)) : 0;
      car.temp = {
        temp: true, car, model: t.name, name: t.name, color: `#${car.color.getHexString()}`, up: normUp({ rims }), status: 'out',
        config: { plate: car.kz.text, schild: car.kz.design },
      };
    }
    return car.temp;
  }

  /** Neues Kennzeichen: Design (Nummer aus SCHILDER) und Text. */
  buyPlate(v, schild, text, price) {
    text = saubereNummer(text).trim();
    if (!v || !SCHILDER[schild] || !text) return { ok: false, msg: 'So ein Kennzeichen gibt es nicht.' };
    if (price && !this.spend(price)) return { ok: false, msg: `Nicht genug Geld – das Kennzeichen kostet ${formatMoney(price)}.` };
    v.config = { ...(v.config || {}), schild, plate: text };
    this.refreshCar(v);
    this.save();
    this.changed();
    return { ok: true, msg: `Neues Kennzeichen: ${text}`, price };
  }

  /**
   * Leistungs-, Klang- oder Schutzteil einbauen (Stufe 0 bis höchstens 3). Höhere Stufe kostet ihren Preis, eine niedrigere
   * (oder zurück auf Serie) ist kostenlos. Gilt sofort für das Auto in der Welt.
   */
  buyPerf(v, part, level) {
    const P = PERF_PARTS.find((p) => p.key === part);
    if (!v || !P || !(level >= 0 && level < P.levels.length)) return { ok: false, msg: 'Dieses Teil gibt es nicht.' };
    v.up = normUp(v.up);
    const cur = v.up[part];
    if (level === cur) return { ok: false, msg: 'Ist schon eingebaut.' };
    const price = level > cur ? perfPrice(part, level, this.listPrice(v.model)) : 0;
    if (price && !this.spend(price)) return { ok: false, msg: `Nicht genug Geld – ${P.name} ${P.levels[level]} kostet ${formatMoney(price)}.` };
    v.up[part] = level;
    this.refreshCar(v);
    this.save();
    this.changed();
    const done = P.software ? 'aufgespielt' : 'eingebaut';
    return { ok: true, msg: level ? `${P.name}: ${P.levels[level]} ${done}` : P.software ? `${P.name}: Software entfernt` : P.tab === 'guard' ? `${P.name} ausgebaut` : `${P.name}: zurück auf Serie`, price };
  }

  /** Optik ändern (patch = Felder von v.up, price = Gesamtpreis). Neue Farbe: patch.color. */
  buyLook(v, patch, price, label) {
    if (!v) return { ok: false, msg: 'Kein Fahrzeug.' };
    if (price && !this.spend(price)) return { ok: false, msg: `Nicht genug Geld – ${label} kostet ${formatMoney(price)}.` };
    const { color, ...up } = patch;
    if (color) {
      v.color = color;
      v.config = { ...(v.config || {}), color, colorName: colorName(color) };
    }
    v.up = normUp({ ...normUp(v.up), ...up });
    this.refreshCar(v);
    this.save();
    this.changed();
    return { ok: true, msg: `${label} – fertig!`, price };
  }

  /** Upgrades und Lack auf das Auto in der Welt übertragen (falls es draußen steht). */
  refreshCar(v) {
    const c = this.carOf(v);
    if (!c || (v.temp ? c.temp !== v : c.pvId !== v.id || !c.parked)) return;
    applyTune(c, this.type(v), v.up);
    c.kz = satz(v.config.schild, v.config.plate);
    const col = new THREE.Color(v.color);
    if (!c.color.equals(col)) {
      c.color = col;
      if (!v.temp) c.baseColor = col; // (fremdes Auto: die Serienfarbe kommt zurück, wenn es verschwindet)
      this.traffic.recolor(c);
    }
    this.traffic.setLook?.(c, v.up);
  }

  // ---------- Anfordern / Zurückrufen / Einparken ----------

  /** Ist der Welt-Datensatz für v frei? Ein anderes Privatfahrzeug draußen wird dafür zurückgerufen. */
  freeSlotFor(v) {
    const other = this.outVehicle();
    if (!other || other === v) return true;
    const oc = this.carOf(other);
    if (this.busyWith(oc)) return false;
    this.stash(other);
    return true;
  }

  /** Sitzt der Spieler gerade darin oder steigt ein/aus? */
  busyWith(c) {
    return !!c && (this.carCtl.car === c || this.carCtl.action?.car === c);
  }

  /**
   * „Fahrzeug anfordern“: Steht es weit weg (oder in der Garage), erscheint es an einem freien Platz
   * in der Nähe – auf einer Straße / Parkspur, nie in Gebäuden oder auf anderen Autos.
   */
  request(v = this.selected) {
    if (!v) return { ok: false, msg: 'Du besitzt noch kein eigenes Fahrzeug.' };
    if (v.status === 'destroyed') return { ok: false, msg: 'Dein Fahrzeug ist zerstört – ruf zuerst die Versicherung an.' };
    if (v.status === 'claim') return { ok: false, msg: `Die Versicherung bereitet dein Fahrzeug noch vor (${this.status(v).detail}).` };
    const c = this.carOf(v);
    if (!c) return { ok: false, msg: 'Dieses Modell gibt es nicht mehr.' };
    if (this.carCtl.car === c) return { ok: false, msg: 'Du sitzt bereits in deinem Fahrzeug.' };
    if (this.imHaus?.()) return { ok: false, msg: 'Du bist in der Tiefgarage – steig in dein Auto und gib Gas.' };
    if (this.carCtl.state === 'lift') return { ok: false, msg: 'Während der Fahrt geht das nicht – warte, bis du ausgestiegen bist.' };
    if (this.busyWith(c)) return { ok: false, msg: 'Einen Moment …' };
    if (v.status === 'out' && c.dmg && c.dmg.fire > 0) return { ok: false, msg: 'Dein Fahrzeug brennt gerade!' };
    const p = this.player.position;
    if (v.status === 'out' && c.parked) {
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d < NEAR) {
        c.blinkT = 1.0; // kurz aufblinken, damit man es findet
        this.audio?.chirp(1);
        return { ok: true, near: true, msg: `Dein Fahrzeug steht bereits in der Nähe – ${Math.round(d)} m ${compass(p.x, p.z, c.x, c.z)}.` };
      }
    }
    // höchstens ein Privatfahrzeug draußen: ein anderes wird zurückgerufen
    const other = this.outVehicle();
    if (other && other !== v && this.busyWith(this.carOf(other))) return { ok: false, msg: 'Steig zuerst aus deinem anderen Fahrzeug aus.' };
    const spot = this.findSpot(c, p.x, p.z, { minD: 9, rMax: 110 }) || this.findSpot(c, p.x, p.z, { minD: 9, rMax: 260, target: 60 });
    if (!spot) return { ok: false, msg: 'Hier ist kein freier Platz – geh näher an eine Straße und versuch es nochmal.' };
    if (other && other !== v) this.stash(other);
    // Schaden: Auto draußen behält ihn (selbes Objekt), aus der Garage kommt der gespeicherte Zustand
    if (!(v.status === 'out' && c.parked && c.pvId === v.id)) unpackDamage(this.traffic, c, v.damage);
    this.spawnAt(v, c, spot);
    this.save();
    this.changed();
    const d = Math.hypot(spot.x - p.x, spot.z - p.z);
    return { ok: true, msg: `Dein ${v.name} steht ${Math.round(d)} m ${compass(p.x, p.z, spot.x, spot.z)} von dir bereit.` };
  }

  /** „Fahrzeug zurückrufen“: verschwindet aus der Welt, bleibt aber in deinem Besitz. */
  returnVehicle(v = this.selected) {
    if (!v) return { ok: false, msg: 'Du besitzt noch kein eigenes Fahrzeug.' };
    if (v.status === 'garage') return { ok: false, msg: 'Dein Fahrzeug ist bereits in der Garage.' };
    if (v.status === 'destroyed') return { ok: false, msg: 'Ein Wrack lässt sich nicht zurückrufen – ruf die Versicherung an.' };
    if (v.status === 'claim') return { ok: false, msg: 'Die Versicherung bereitet dein Fahrzeug gerade vor.' };
    const c = this.carOf(v);
    if (this.busyWith(c)) return { ok: false, msg: 'Steig zuerst aus, dann kannst du es zurückrufen.' };
    if (c?.dmg?.fire > 0) return { ok: false, msg: 'Dein Fahrzeug brennt gerade!' };
    this.stash(v);
    this.save();
    this.changed();
    return { ok: true, msg: `${v.name} wurde zurückgerufen und steht wieder in deiner Garage.` };
  }

  /** „Hier einparken“: Motor aus, abschließen, der Platz bleibt gespeichert (auch nach einem Neustart). */
  parkHere(v = this.selected) {
    if (!v) return { ok: false, msg: 'Du besitzt noch kein eigenes Fahrzeug.' };
    if (v.status !== 'out') return { ok: false, msg: v.status === 'garage' ? 'Dein Fahrzeug steht in der Garage – fordere es zuerst an.' : 'Das geht gerade nicht.' };
    const c = this.carOf(v);
    const p = this.player.position;
    if (this.carCtl.car === c) {
      if (Math.abs(c.speed) > 1.5) return { ok: false, msg: 'Erst anhalten, dann einparken.' };
      this.carCtl.startExit();
      this.save();
      return { ok: true, msg: 'Eingeparkt – dein Fahrzeug bleibt hier stehen, auch nach einem Neustart.' };
    }
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    if (d > PARK_REACH) return { ok: false, msg: `Geh zu deinem Fahrzeug (${Math.round(d)} m ${compass(p.x, p.z, c.x, c.z)}), um es einzuparken.` };
    this.lock(c);
    this.save();
    return { ok: true, msg: 'Abgeschlossen – dein Fahrzeug bleibt hier stehen, auch nach einem Neustart.' };
  }

  /** Versicherung: zerstörtes Fahrzeug gegen Gebühr ersetzen (nach kurzer Wartezeit). */
  claimInsurance(v = this.selected) {
    if (!v || v.status !== 'destroyed') return { ok: false, msg: 'Dein Fahrzeug ist nicht zerstört.' };
    const c = this.carOf(v);
    if (this.busyWith(c)) return { ok: false, msg: 'Steig zuerst aus dem Wrack aus.' };
    const fee = this.insuranceFee(v);
    if (this.data.money < fee) return { ok: false, msg: `Die Versicherung kostet ${formatMoney(fee)} – dir fehlen ${formatMoney(fee - this.data.money)}.` };
    if (fee) this.addMoney(-fee);
    // Wrack abschleppen
    if (c && c.pvId === v.id && c.parked) this.traffic.removeCar(c);
    if (c) c.pvId = null;
    v.status = 'claim';
    v.claimUntil = Date.now() + CLAIM_TIME * 1000;
    v.damage = null;
    v.health = 100;
    v.pos = null;
    this.save();
    this.changed();
    return { ok: true, msg: `${fee ? `Versicherung bezahlt (${formatMoney(fee)})` : 'Die Vollkasko übernimmt alles'}. Dein ${v.name} ist in ${CLAIM_TIME} s wieder bereit.` };
  }

  finishClaim(v, notify = true) {
    v.status = 'garage';
    v.claimUntil = 0;
    v.damage = null;
    v.health = 100;
    if (notify) {
      this.survival?.flash(`✓ Dein ${v.name} ist wieder bereit`);
      this.audio?.chirp(1);
    }
  }

  /** In die Garage: Schaden merken, aus der Welt nehmen. */
  stash(v) {
    const c = this.carOf(v);
    if (c && c.pvId === v.id && c.parked) {
      v.damage = packDamage(c.dmg);
      v.health = c.dmg ? Math.round(c.dmg.hp) : 100;
      this.traffic.removeCar(c);
    }
    if (c && c.pvId === v.id) c.pvId = null;
    if (this.lockCar === c) this.lockCar = null;
    if (v.status === 'out') v.status = 'garage';
    v.pos = null;
  }

  spawnAt(v, c, spot) {
    c.pvId = v.id;
    this.traffic.placePersonal(c, spot, v.color);
    v.up = normUp(v.up);
    applyTune(c, this.type(v), v.up); // Upgrades wirken auf das Auto in der Welt
    c.kz = satz(v.config.schild, v.config.plate);
    this.traffic.setLook(c, v.up);    // und sind zu sehen (Optik)
    v.status = 'out';
    v.pos = { x: spot.x, y: c.y || 0, z: spot.z, heading: spot.heading };
  }

  /** In der Tiefgarage auf einen Stellplatz stellen – das Auto bleibt „in der Garage“ (tiefgarage.js). */
  hinstellen(v, spot) {
    const c = this.carOf(v);
    unpackDamage(this.traffic, c, v.damage);
    this.spawnAt(v, c, spot);
    v.status = 'garage';
    v.pos = null;
  }

  /** … und wieder wegräumen (Schaden wird gemerkt). */
  wegstellen(v) {
    const c = this.carOf(v);
    this.stash(v);
    if (c) c.indoor = false;
  }

  // ---------- Platz suchen ----------

  /**
   * Passt ein Auto dieses Modells an die Stelle? Geprüft: Boden (kein Wasser, nicht zu steil),
   * Gebäude/Mauern/Laternen, Innenräume, Brücken darüber, andere Autos, Passanten und der Spieler.
   * opts.restore: gespeichertes Auto zurückstellen – Neigung egal, Passanten egal, andere Autos
   *   werden nur in opts.conflicts gesammelt (sie weichen), Hindernisse ohne Sicherheitsabstand.
   * @returns { y } oder null
   */
  fits(type, x, z, heading, opts = {}) {
    const W = this.world;
    const T = this.traffic;
    const t = T.types[type];
    const yHint = opts.yHint ?? 1e4;
    const g = W.groundHeightAt(x, z, yHint);
    if (!Number.isFinite(g) || g < -50) return null;
    if (opts.yRef !== undefined && Math.abs(g - opts.yRef) > 7) return null;
    if (W.waterDepthAt && W.waterDepthAt(x, z) > 0.05) return null;
    if (W.interiorAt && W.interiorAt(x, z, g + 0.5)) return null;
    if (W.ceilingAt && W.ceilingAt(x, z, g) < g + 2.4) return null;
    // Neigung
    _tmp.type = type; _tmp.x = x; _tmp.z = z; _tmp.heading = heading;
    const pose = T.groundPose(_tmp, g);
    if (!opts.restore && (Math.abs(pose.pitch) > 0.2 || Math.abs(pose.roll) > 0.2)) return null;
    // Hindernisse: drei Kreise entlang des Autos
    const r = t.width / 2 + (opts.restore ? 0 : 0.3);
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const offs = [t.length / 2 - r + 0.2, 0, -(t.length / 2 - r + 0.2)];
    for (const o of offs) {
      _p.set(x + fx * o, g + 0.3, z + fz * o);
      const ox = _p.x;
      const oz = _p.z;
      W.resolveCollisions(_p, r, 1.5, 0.35);
      if (Math.hypot(_p.x - ox, _p.z - oz) > 0.02) return null;
    }
    // andere Autos (auch Verkehr, auch das eigene Auto des Spielers)
    const all = [T.parked, T.cars];
    for (const list of all) {
      for (const oc of list) {
        if (oc === opts.self || !(oc.parked || oc.active)) continue;
        if (Math.abs(oc.x - x) > 14 || Math.abs(oc.z - z) > 14) continue;
        if (Math.abs((oc.y || 0) - g) > 3) continue;
        const ot = T.types[oc.type];
        const orr = ot.width / 2 + 0.3;
        const ofx = Math.sin(oc.heading);
        const ofz = Math.cos(oc.heading);
        for (const a of offs) {
          for (const b of [ot.length / 2 - orr + 0.2, 0, -(ot.length / 2 - orr + 0.2)]) {
            const dx = x + fx * a - (oc.x + ofx * b);
            const dz = z + fz * a - (oc.z + ofz * b);
            if (dx * dx + dz * dz < (r + orr + 0.4) ** 2) {
              if (!opts.restore || oc.personal) return null;
              if (!opts.conflicts.includes(oc)) opts.conflicts.push(oc);
            }
          }
        }
        if (opts.restore) continue;
        // fährt jemand gerade darauf zu? (Verkehr auf derselben Spur)
        if (oc.ai && Math.abs(oc.speed) > 1) {
          const dx = x - oc.x;
          const dz = z - oc.z;
          const fwd = dx * ofx + dz * ofz;
          if (fwd > 0 && fwd < 40 && Math.abs(dx * ofz - dz * ofx) < 2.4) return null;
        }
      }
    }
    if (opts.restore) return { y: g };
    // Passanten nicht verdrängen
    const clear = t.length / 2 + 2.2;
    for (const n of this.npcs?.npcs || []) {
      const q = n.obj.position;
      if (Math.abs(q.y - g) < 4 && Math.hypot(q.x - x, q.z - z) < clear) return null;
    }
    if (!opts.ignorePlayer) {
      const q = this.player.position;
      if (Math.abs(q.y - g) < 4 && Math.hypot(q.x - x, q.z - z) < clear + 0.8) return null;
    }
    return { y: g };
  }

  /** Mögliche Abstellplätze rund um (cx, cz): Parkspuren in der Stadt, Straßenränder im Umland, Parkplätze. */
  candidates(cx, cz, rMax) {
    const out = [];
    // Stadt: Parkspuren wie die der geparkten Autos (nicht in Kreuzungen)
    const city = this.world.city;
    const near = (e) => e.x0 < cx + rMax && e.x1 > cx - rMax && e.z0 < cz + rMax && e.z1 > cz - rMax;
    city.lanes.kerb(6.5, 11, (e, s, side, p) => {
      if (Math.abs(p.x - cx) > rMax || Math.abs(p.z - cz) > rMax || this.world.noParking?.(p.x, p.z)) return;
      out.push({ x: p.x, z: p.z, heading: Math.atan2(p.tx, p.tz), kind: 'city', y: city.H(p.x, p.z) });
    }, near);
    // Umland: am rechten Fahrbahnrand (nicht auf dem Highway, nicht auf Brücken)
    const net = this.world.roads;
    for (const R of net?.list || []) {
      if (R.name === 'highway') continue;
      const step = Math.max(1, Math.round(9 / R.ds));
      const q = {};
      for (let i = 0; i < R.n; i += step) {
        if (Math.abs(R.x[i] - cx) > rMax || Math.abs(R.z[i] - cz) > rMax) continue;
        R.sample(i * R.ds, q);
        if (net.deckAt && net.deckAt(q.x, q.z) !== null) continue;
        for (const pdir of [1, -1]) {
          const off = (q.hw - 1.3) * pdir;
          const x = q.x - q.tz * off;
          const z = q.z + q.tx * off;
          if (inTown(x, z, 8)) continue;
          out.push({ x, z, heading: Math.atan2(q.tx * pdir, q.tz * pdir), kind: 'road', y: q.y });
        }
      }
    }
    // Parkplätze im Umland (frei geworden, z. B. weil ein Auto weggefahren wurde)
    for (const p of this.world.parking || []) {
      if (p.showroom || Math.abs(p.x - cx) > rMax || Math.abs(p.z - cz) > rMax) continue;
      out.push({ x: p.x, z: p.z, heading: p.heading, kind: 'lot' });
    }
    return out;
  }

  /**
   * Besten freien Platz in der Nähe finden.
   * opts: minD, rMax, target (Wunschabstand). Bevorzugt: nicht direkt im Blickfeld, etwa 25 m entfernt.
   */
  findSpot(c, cx, cz, opts = {}) {
    const minD = opts.minD ?? 9;
    const rMax = opts.rMax ?? 110;
    const target = opts.target ?? 26;
    const py = opts.y ?? this.player.position.y;
    const frustum = opts.noView ? null : this.traffic.frustum;
    const list = this.candidates(cx, cz, rMax);
    // Notlösung abseits der Straßen: Ringe um den Punkt (nur flach und frei)
    for (const rr of opts.noRing ? [] : [16, 24, 34, 48, 64]) {
      for (let k = 0; k < 20; k++) {
        const a = (k / 20) * Math.PI * 2 + rr;
        list.push({ x: cx + Math.sin(a) * rr, z: cz + Math.cos(a) * rr, heading: a + Math.PI / 2, kind: 'ring' });
      }
    }
    const scored = [];
    for (const s of list) {
      const d = Math.hypot(s.x - cx, s.z - cz);
      if (d < minD || d > rMax) continue;
      let score = Math.abs(d - target);
      if (s.kind === 'ring') score += 45;
      if (s.kind === 'lot') score -= 4;
      if (frustum && frustum.containsPoint(_p.set(s.x, (s.y ?? py) + 1, s.z)) && d < 70) score += 10;
      scored.push([score, s]);
    }
    scored.sort((a, b) => a[0] - b[0]);
    let tests = 0;
    for (const [, s] of scored) {
      if (++tests > 260) break;
      const f = this.fits(c.type, s.x, s.z, s.heading, { self: c, ignorePlayer: opts.ignorePlayer, yHint: (s.y ?? py) + 3, yRef: s.kind === 'ring' ? py : undefined });
      if (f) return { x: s.x, z: s.z, heading: s.heading, y: f.y, kind: s.kind };
    }
    return null;
  }

  // ---------- Auf- und Zuschließen ----------

  onPersonal(ev, car) {
    if (!this.ownerOf(car)) return;
    if (ev === 'unlock') {
      car.locked = false;
      car.blinkT = 0.5;
      this.audio?.chirp(1);
      if (this.lockCar === car) this.lockCar = null;
    } else if (ev === 'exit') {
      this.lockCar = car;
      this.lockT = LOCK_DELAY;
      this.saveT = 0.5; // gleich sichern (neuer Standort)
    }
  }

  lock(car) {
    car.locked = true;
    car.blinkT = 1.0;
    this.audio?.chirp(2);
  }

  // ---------- Geklaute Autos verkaufen ----------

  saleValue(car) {
    const t = this.traffic.types[car.type];
    const base = (PRICES[t.name] || 100000) * SALE_SHARE;
    const cond = car.dmg ? THREE.MathUtils.clamp(car.dmg.hp / 100, 0, 1) : 1;
    return Math.max(500, Math.round((base * (0.35 + 0.65 * cond)) / 100) * 100);
  }

  saleCooldown() {
    return Math.max(0, Math.ceil((this.data.lastSale + SALE_COOLDOWN * 1000 - Date.now()) / 1000));
  }

  /**
   * Angebot für ein geklautes Auto im Werkstatt-Menü (workshop.js / tuningui.js).
   * { value, wait, reason } oder null
   */
  saleOffer(car) {
    if (!car || car.sold) return null;
    if (car.personal) return { value: 0, reason: 'Eigene Fahrzeuge werden hier nicht angekauft' };
    if (car.dmg && (car.dmg.dead || car.dmg.fire > 0)) return { value: 0, reason: 'Wracks kauft hier niemand' };
    return { value: this.saleValue(car), wait: this.saleCooldown() };
  }

  /** Geklautes Auto in der Werkstatt verkaufen: Geld bekommen, der Wagen bleibt dort (weg ist er mit workshop.js endForSale). */
  sellCar(car, { stay = false } = {}) {
    const o = this.saleOffer(car);
    if (!o || !o.value) return { ok: false, msg: o?.reason || 'Hier kannst du nichts verkaufen.' };
    if (o.wait > 0) return { ok: false, msg: `Der Ankäufer hat gerade keine Zeit – noch ${o.wait} s.` };
    car.sold = true;
    this.data.lastSale = Date.now();
    this.data.earned = (this.data.earned || 0) + o.value;
    this.data.sold = (this.data.sold || 0) + 1;
    this.addMoney(o.value);
    this.onSale?.(o.value);
    this.audio?.chime();
    if (!stay) {
      this.carCtl.startExit();
      this.pendingSale = { car, t: 1.4 };
    }
    const t = this.traffic.types[car.type];
    return { ok: true, msg: `${t.name} verkauft für ${formatMoney(o.value)}` };
  }

  // ---------- pro Bild ----------

  update(dt) {
    // abschließen, sobald man ausgestiegen ist
    if (this.lockCar) {
      if (this.carCtl.state === 'foot') this.lockT -= dt;
      if (this.lockT <= 0) {
        const c = this.lockCar;
        this.lockCar = null;
        if (c.parked && !c.player && this.ownerOf(c)) this.lock(c);
      }
    }
    // verkauftes Auto wird abgeholt, sobald man draußen ist
    if (this.pendingSale && this.carCtl.state === 'foot') {
      this.pendingSale.t -= dt;
      if (this.pendingSale.t <= 0) {
        const c = this.pendingSale.car;
        this.pendingSale = null;
        if (!c.player) this.traffic.removeCar(c);
        c.sold = false; // Datensatz kann später wieder als neues Auto auftauchen
      }
    }
    let dirty = false;
    for (const v of this.data.vehicles) {
      if (v.status === 'garage' && this.imHaus?.()) { const c = this.carOf(v); if (c?.pvId === v.id && c.parked && c.dmg?.dead) v.status = 'out'; } // in der Tiefgarage zerstört
      if (v.status === 'out') {
        const c = this.carOf(v);
        if (!c || c.pvId !== v.id || !c.parked) {
          // Sicherheitsnetz: Datensatz anderweitig verloren → zurück in die Garage
          v.status = 'garage';
          v.pos = null;
          dirty = true;
        } else if (c.dmg && c.dmg.dead) {
          v.status = 'destroyed';
          v.damage = null;
          v.health = 0;
          v.pos = null;
          dirty = true;
          this.survival?.flash(`💥 Dein ${v.name} wurde zerstört – ${v.kasko ? 'Vollkasko: kostenloser Ersatz' : 'Versicherung'} im Fahrzeug-Menü`);
        }
      } else if (v.status === 'claim' && (v.claimUntil || 0) <= Date.now()) {
        this.finishClaim(v);
        dirty = true;
      }
    }
    // umgebaute fremde Autos: weit weg verschwindet der Umbau (Verkehr räumt seine Autos selbst weg)
    this.fernT = (this.fernT || 0) - dt;
    if (this.fernT <= 0) {
      this.fernT = 2;
      const P = this.player.position;
      for (const c of this.traffic.parked) {
        if (!c.temp || c.player || c.sold || Math.hypot(c.x - P.x, c.z - P.z) < SEHR_WEIT) continue;
        this.traffic.vergiss(c, c.heim && Math.hypot(c.heim.x - P.x, c.heim.z - P.z) > 120);
      }
    }
    // regelmäßig sichern, solange ein Auto draußen steht (Standort, Schaden)
    this.saveT -= dt;
    if (dirty || (this.saveT <= 0 && this.data.vehicles.some((v) => v.status === 'out'))) {
      this.saveT = SAVE_EVERY;
      this.save();
    }
    if (dirty) this.changed();
  }
}
