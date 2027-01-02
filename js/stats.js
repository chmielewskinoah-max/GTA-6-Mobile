import { SPEED_DISPLAY, TACHO } from './traffic.js';
import { formatMoney } from './garage.js';
import { placeAt } from './places.js';

// Statistik und Erfolge: misst mit, was der Spieler tut (Strecken, Höchsttempo, Sprünge, Drifts …),
// speichert im Browser und meldet Besonderes als Ereignis (stats.on(fn) → phone/messages.js).
// Je Bild nur ein paar Vergleiche; gespeichert wird alle 20 s und beim Verlassen der Seite.

const KEY = 'opencity.stats.v1';
const DISP = 3.6 * SPEED_DISPLAY; // innerer Tachowert: so sind die Rekorde gespeichert, angezeigt wird × TACHO (fmtV)
const MODES = { foot: 'foot', drive: 'car', ski: 'ski', ride: 'ride', fly: 'fly', lift: 'lift' };

const fresh = () => ({
  v: 1,
  time: 0,
  dist: { foot: 0, car: 0, ski: 0, ride: 0, fly: 0, lift: 0 },
  top: { car: 0, ski: 0, fly: 0, ride: 0 },
  max: { carJump: 0, carAir: 0, skiJump: 0, skiAir: 0, drift: 0, height: 0, alt: 0, money: 0 },
  n: { carJumps: 0, skiJumps: 0, falls: 0, wrecks: 0, deaths: 0, landings: 0, lifts: 0, rad: 0, photos: 0, sleeps: 0, coffee: 0 },
  far: { rain: 0, night: 0 },
  lifts: [],
  days: [],          // besondere Tage, an denen man dabei war
  where: {},         // Ort des jeweiligen Rekords
  done: {},          // Erfolg → Zeitpunkt (ms)
});

function merge(into, from) {
  for (const k in from) {
    const a = into[k];
    const b = from[k];
    if (b && typeof b === 'object' && !Array.isArray(b) && a && typeof a === 'object') merge(a, b);
    else if (typeof a === 'number' ? Number.isFinite(b) : b !== undefined && b !== null) into[k] = b;
  }
  return into;
}

const num = (n, d = 0) => n.toLocaleString('de-DE', { maximumFractionDigits: d, minimumFractionDigits: 0 });
export const fmtKm = (m) => (m < 1000 ? `${num(m)} m` : `${num(m / 1000, m < 1e5 ? 1 : 0)} km`);
const fmtM = (m) => `${num(m, m < 100 ? 1 : 0)} m`;
const fmtV = (v) => `${num(v * TACHO)} km/h`;
const fmtN = (n) => num(n);
const fmtT = (s) => (s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} Std. ${Math.floor((s % 3600) / 60)} min`);

/**
 * Erfolge: [id, Symbol, Name, Beschreibung, Wert(S), Ziel, Prämie, Anzeige-Format, geheim]
 * S = Statistik-Objekt (stats.data) plus .x (Werte aus anderen Speichern: Geld, Karte, Autos, Ski-Rekorde)
 */
export const AWARDS = [
  ['drive1', '🚗', 'Erste Fahrt', '1 km mit dem Auto gefahren', (S) => S.dist.car, 1000, 500, fmtKm],
  ['drive50', '🛣️', 'Vielfahrer', '50 km mit dem Auto gefahren', (S) => S.dist.car, 50000, 5000, fmtKm],
  ['drive250', '🌍', 'Fernfahrer', '250 km mit dem Auto gefahren', (S) => S.dist.car, 250000, 25000, fmtKm],
  ['v250', '💨', 'Rückenwind', '125 km/h im Auto erreicht', (S) => S.top.car, 250, 1000, fmtV],
  ['v330', '🚀', 'Jenseits der 160', '165 km/h im Auto erreicht', (S) => S.top.car, 330, 5000, fmtV],
  ['v400', '☄️', 'Zweihundert', '200 km/h im Auto erreicht', (S) => S.top.car, 400, 15000, fmtV],
  ['jump20', '🪂', 'Abgehoben', 'Mit dem Auto 20 m weit gesprungen', (S) => S.max.carJump, 20, 1000, fmtM],
  ['jump50', '🦅', 'Flugauto', 'Mit dem Auto 50 m weit gesprungen', (S) => S.max.carJump, 50, 5000, fmtM],
  ['jump100', '🎬', 'Stuntlegende', 'Mit dem Auto 100 m weit gesprungen', (S) => S.max.carJump, 100, 20000, fmtM],
  ['drift50', '🌀', 'Quer unterwegs', '50 m am Stück gedriftet', (S) => S.max.drift, 50, 1500, fmtM],
  ['drift150', '🏁', 'Driftkönig', '150 m am Stück gedriftet', (S) => S.max.drift, 150, 7500, fmtM],
  ['rain', '🌧️', 'Wetterfest', '5 km bei Regen oder Schneefall gefahren', (S) => S.far.rain, 5000, 2500, fmtKm],
  ['night', '🌙', 'Nachteule', '15 km bei Nacht gefahren', (S) => S.far.night, 15000, 3000, fmtKm],
  ['wreck', '🔥', 'Verschleiß', '5 Autos in Flammen aufgehen lassen', (S) => S.n.wrecks, 5, 1000, fmtN],
  ['walk', '👟', 'Spaziergänger', '10 km zu Fuß gegangen', (S) => S.dist.foot, 10000, 3000, fmtKm],
  ['ski1', '⛷️', 'Erste Schwünge', '1 km auf Ski gefahren', (S) => S.dist.ski, 1000, 500, fmtKm],
  ['ski25', '🏔️', 'Pistenfuchs', '25 km auf Ski gefahren', (S) => S.dist.ski, 25000, 7500, fmtKm],
  ['skiv', '🎿', 'Pfeilschnell', '65 km/h auf Ski erreicht', (S) => S.top.ski, 130, 3000, fmtV],
  ['skijump', '🐦', 'Vogelfrei', 'Auf Ski 30 m weit gesprungen', (S) => S.max.skiJump, 30, 3000, fmtM],
  ['park', '🏅', 'Parkstar', '3.000 Punkte in einer Funpark-Runde', (S) => S.x.round, 3000, 5000, fmtN],
  ['lifts', '🚠', 'Alles in Betrieb', 'Gondel, Sessellift und Schlepplift gefahren', (S) => S.lifts.length, 3, 1500, fmtN],
  ['rad', '🎡', 'Ganz oben', 'Eine Runde im Riesenrad gefahren', (S) => S.n.rad, 1, 500, fmtN],
  ['summit', '⛰️', 'Gipfelstürmer', 'Auf über 540 m gestanden', (S) => S.max.height, 540, 2000, fmtM],
  ['groom', '🚜', 'Kettenfahrzeug', '5 km mit Schneemobil oder Pistenraupe', (S) => S.dist.ride, 5000, 2500, fmtKm],
  ['pilot', '🛩️', 'Flugschein', 'Gestartet und heil gelandet', (S) => S.n.landings, 1, 2500, fmtN],
  ['pilot10', '🛬', 'Butterweich', '10-mal heil gelandet', (S) => S.n.landings, 10, 10000, fmtN],
  ['fly100', '✈️', 'Vielflieger', '100 km geflogen', (S) => S.dist.fly, 100000, 10000, fmtKm],
  ['alt', '☁️', 'Über den Dächern', '400 m über dem Boden geflogen', (S) => S.max.alt, 400, 2500, fmtM],
  ['map30', '🧭', 'Entdecker', '30 % der Karte aufgedeckt', (S) => S.x.map, 30, 2500, (v) => `${num(v)} %`],
  ['map70', '🗺️', 'Kartograf', '70 % der Karte aufgedeckt', (S) => S.x.map, 70, 15000, (v) => `${num(v)} %`],
  ['own1', '🔑', 'Eigener Schlüssel', 'Das erste eigene Fahrzeug gekauft', (S) => S.x.cars, 1, 1000, fmtN],
  ['own4', '🏎️', 'Sammler', '4 eigene Fahrzeuge gleichzeitig', (S) => S.x.cars, 4, 10000, fmtN],
  ['rich', '💰', 'Millionär', '1.000.000 $ auf dem Konto', (S) => S.max.money, 1e6, 0, (v) => formatMoney(v)],
  ['photo1', '📸', 'Schnappschuss', 'Das erste Foto gemacht', (S) => S.n.photos, 1, 500, fmtN],
  ['photo20', '🖼️', 'Fotoreporter', '20 Fotos gemacht', (S) => S.n.photos, 20, 5000, fmtN],
  ['sleep', '🛏️', 'Ausgeschlafen', 'In der eigenen Wohnung geschlafen', (S) => S.n.sleeps, 1, 500, fmtN],
  ['coffee', '☕', 'Kaffeekenner', '10 Kaffee getrunken', (S) => S.n.coffee, 10, 1000, fmtN],
  ['xmas', '🎄', 'Lichterglanz', 'Das Skidorf im Lichterschmuck besucht', (S) => (S.days.includes('xmas') ? 1 : 0), 1, 2500, fmtN, true],
  ['newyear', '🎆', 'Prosit!', 'Das Feuerwerk um Mitternacht gesehen', (S) => (S.days.includes('newyear') ? 1 : 0), 1, 5000, fmtN, true],
].map(([id, icon, name, text, get, goal, prize, fmt, secret]) => ({ id, icon, name, text, get, goal, prize, fmt, secret: !!secret }));

export class Stats {
  constructor({ world, player, carCtl, garage, skiing, skiScore, explore, weather, dayNight, survival }) {
    Object.assign(this, { world, player, carCtl, garage, skiing, skiScore, explore, weather, dayNight, survival });
    this.data = this.load();
    if (this.data.max.height > 590 && this.data.max.height < 640) this.data.max.height = 0; // bis 0.83.2 zählte die Wohnung mit
    const self = this;
    // Werte aus anderen Speichern (werden nur beim Prüfen/Anzeigen gelesen)
    Object.defineProperty(this.data, 'x', {
      enumerable: false,
      value: {
        get round() { return skiScore.record.round; },
        get jump() { return skiScore.record.jump; },
        get map() { return self.mapShare(); },
        get cars() { return garage.data.vehicles.length; },
        get sold() { return garage.data.sold || 0; },
        get earned() { return garage.data.earned || 0; },
      },
    });
    this.listeners = [];
    this.px = NaN;
    this.pz = NaN;
    this.mode = '';
    this.fast = 0;
    this.saveT = 20;
    this.checkT = 3;
    this.dirty = false;
    this.air = null;      // laufender Autosprung
    this.drift = null;    // laufender Drift
    this.spot = null;     // Stelle des letzten Tempo-Rekords
    this.rush = null;     // laufende Raserei
    this.flight = null;   // laufender Flug
    this.skiAir = null;
    this.car = null;
    skiing.listeners.push((ev) => this.onSki(ev));
    const save = () => { if (this.dirty) this.save(); };
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  }

  load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && raw.v === 1) return merge(fresh(), raw);
    } catch { /* leer oder gesperrt */ }
    return fresh();
  }

  save() {
    this.dirty = false;
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* voll/gesperrt */ }
  }

  on(fn) { this.listeners.push(fn); }

  emit(type, ev = {}) {
    ev.type = type;
    for (const fn of this.listeners) fn(ev);
  }

  place(x = this.player.position.x, z = this.player.position.z) {
    return placeAt(x, z, this.world.roads?.list);
  }

  /** Aufgedeckter Anteil der Karte in %. */
  mapShare() { return this.explore.fraction * 100; }

  count(key, n = 1) {
    this.data.n[key] = (this.data.n[key] || 0) + n;
    this.dirty = true;
    this.checkT = Math.min(this.checkT, 0.6);
  }

  /** Neuer Bestwert? Gibt true zurück, wenn der alte (ab `min`) übertroffen wurde. */
  best(group, key, v, at = null) {
    const o = this.data[group];
    if (!(v > o[key])) return false;
    const had = o[key];
    o[key] = v;
    if (at) this.data.where[key] = at.name;
    this.dirty = true;
    return had > 0;
  }

  day(id) {
    if (this.data.days.includes(id)) return;
    this.data.days.push(id);
    this.dirty = true;
    this.checkT = 0.1;
  }

  // ---------------------------------------------------------------- je Bild

  update(dt) {
    const D = this.data;
    const C = this.carCtl;
    const p = this.player.position;
    D.time += dt;
    const key = MODES[C.state];
    if (C.state !== this.mode) this.switchMode(C.state);
    // Strecke: Sprünge durch Ortswechsel (Karte, Aufzug, Respawn) zählen nicht
    const step = Math.hypot(p.x - this.px, p.z - this.pz);
    this.px = p.x;
    this.pz = p.z;
    const ok = step < 3 + dt * 170 && dt > 0;
    if (ok && key && step > 0.004 && !this.survival.dead) {
      D.dist[key] += step;
      if (key === 'car') {
        if (this.weather.now.fall > 0.15) D.far.rain += step;
        if ((this.dayNight.night ?? 0) > 0.5) D.far.night += step;
      }
    }
    if (C.state === 'drive') this.driving(dt, C.car, ok ? step : 0);
    else if (C.state === 'fly') this.flying(dt, C.plane);
    else if (C.state === 'ski') this.top('ski', this.skiing.skier.speed * DISP, dt);
    else if (C.state === 'lift') this.liftKey = C.fahrt === C.rad ? 'rad' : C.lifts?.ride?.key || this.liftKey;
    else if (C.state === 'ride') this.top('ride', Math.abs(C.ride?.speed || 0) * DISP, dt);
    if (this.rush) this.rushing(dt);

    this.saveT -= dt;
    if (this.saveT < 0) { this.saveT = 20; this.save(); }
    this.checkT -= dt;
    if (this.checkT < 0) {
      this.checkT = 2.5;
      // Höhe: Gipfel zählen nur mit festem Boden (nicht im Flugzeug und nicht in der Wohnung)
      if (C.state !== 'fly' && C.state !== 'lift' && p.y < 590 && !C.car?.shopPos && p.y > D.max.height) this.best('max', 'height', p.y);
      if (this.spot) { D.where[this.spot.key] = this.place(this.spot.x, this.spot.z).name; this.spot = null; }
      if (this.garage.money > D.max.money) D.max.money = this.garage.money;
      this.check();
    }
  }

  switchMode(state) {
    const before = this.mode;
    this.mode = state;
    this.fast = 0;
    if (before === 'drive') { this.air = null; this.endDrift(); }
    if (before === 'fly') this.endFlight();
    if (before === 'lift' && this.liftKey === 'rad') { this.count('rad'); this.liftKey = null; }
    else if (before === 'lift') {
      this.count('lifts');
      if (this.liftKey && !this.data.lifts.includes(this.liftKey)) this.data.lifts.push(this.liftKey);
    }
    this.skiAir = null;
  }

  /** Höchsttempo: muss kurz gehalten werden, damit ein Ruck beim Aufprall nicht zählt. */
  top(key, v, dt) {
    if (v > this.data.top[key] + 0.5) {
      this.fast += dt;
      if (this.fast > 0.25) {
        this.data.top[key] = v;
        this.dirty = true;
        this.spot = { key, x: this.player.position.x, z: this.player.position.z }; // der Ort dazu erst in check()
      }
    } else this.fast = 0;
  }

  driving(dt, c, step) {
    if (!c) return;
    this.car = c;
    const v = Math.abs(c.speed) * DISP;
    if (!c.air) this.top('car', v, dt);
    // Sprung
    if (c.air) {
      if (!this.air) this.air = { x: c.x, z: c.z, y: c.y, t: 0, v, top: c.y };
      this.air.t += dt;
      if (c.y > this.air.top) this.air.top = c.y;
    } else if (this.air) {
      const A = this.air;
      this.air = null;
      const d = Math.hypot(c.x - A.x, c.z - A.z);
      if (A.t > 0.35 && d > 8 && d < 900 && !(c.dmg && c.dmg.dead)) {
        const at = this.place(A.x, A.z);
        this.count('carJumps');
        const record = this.best('max', 'carJump', d, at);
        if (A.t > this.data.max.carAir) this.data.max.carAir = A.t;
        this.emit('carJump', { dist: d, air: A.t, drop: A.y - c.y, v: A.v, at, record });
      }
    }
    // Drift: Heck rutscht spürbar, dabei flott unterwegs
    const sliding = !c.air && Math.abs(c.slip || 0) > 2.4 && Math.abs(c.speed) > 5;
    if (sliding) {
      if (!this.drift) this.drift = { d: 0, gap: 0 };
      this.drift.d += step;
      this.drift.gap = 0;
    } else if (this.drift && (this.drift.gap += dt) > 0.35) this.endDrift();
    // Raserei: ab 230 km/h, vorbei unter 150 – gemeldet wird der Höchstwert
    if (v > 230 && !this.rush) this.rush = { v, x: c.x, z: c.z, t: 0, slow: 0 };
    if (this.rush && v > this.rush.v) { this.rush.v = v; this.rush.x = c.x; this.rush.z = c.z; }
  }

  rushing(dt) {
    const R = this.rush;
    R.t += dt;
    const c = this.mode === 'drive' ? this.carCtl.car : null;
    if (c && Math.abs(c.speed) * DISP > 150 && R.t < 45) return;
    this.rush = null;
    if (R.t > 1.5) this.emit('speeding', { kmh: Math.round(R.v * TACHO), at: this.place(R.x, R.z) });
  }

  endDrift() {
    const S = this.drift;
    this.drift = null;
    if (!S || S.d < 15) return;
    const at = this.place();
    const record = this.best('max', 'drift', S.d, at);
    if (S.d > 40) this.emit('drift', { dist: S.d, at, record });
  }

  flying(dt, pl) {
    if (!pl) return;
    this.top('fly', pl.vel.length() * DISP, dt);
    if (!pl.onGround && !pl.destroyed) {
      if (!this.flight) this.flight = { t: 0, x: pl.pos.x, z: pl.pos.z, low: 0 };
      const F = this.flight;
      F.t += dt;
      const agl = pl.agl();
      if (agl > this.data.max.alt) this.best('max', 'alt', agl);
      // Tiefflug über der Stadt
      if (agl < 28 && Math.abs(pl.pos.x) < 200 && Math.abs(pl.pos.z) < 200) F.low += dt;
    } else if (this.flight) this.endFlight();
  }

  endFlight() {
    const F = this.flight;
    const pl = this.carCtl.plane;
    this.flight = null;
    if (!F || F.t < 6) return;
    const at = this.place();
    if (!pl || pl.destroyed || this.survival.dead) {
      this.emit('planeCrash', { at });
      return;
    }
    if (!pl.onGround) return;
    this.count('landings');
    this.emit('landing', { at, time: F.t, low: F.low > 1.5 });
  }

  onSki(ev) {
    if (this.mode !== 'ski') return;
    const K = this.skiing.skier;
    if (ev.type === 'takeoff') this.skiAir = { x: K.pos.x, z: K.pos.z };
    else if (ev.type === 'land') {
      const A = this.skiAir;
      this.skiAir = null;
      if (!A || ev.micro || ev.quality === 'crash') return;
      const d = Math.hypot(K.pos.x - A.x, K.pos.z - A.z);
      if (d < 6 || d > 400) return;
      const at = this.place();
      this.count('skiJumps');
      if (ev.air > this.data.max.skiAir) this.data.max.skiAir = ev.air;
      const record = this.best('max', 'skiJump', d, at);
      this.emit('skiJump', { dist: d, air: ev.air, at, record, tricks: ev.tricks, quality: ev.quality });
    } else if (ev.type === 'crash') {
      this.count('falls');
      this.emit('skiFall', { at: this.place(), v: Math.round((ev.v || 0) * DISP * TACHO) });
    }
  }

  // ---------------------------------------------------------------- Erfolge

  check() {
    const D = this.data;
    for (const a of AWARDS) {
      if (D.done[a.id]) continue;
      if (!(a.get(D) >= a.goal)) continue;
      D.done[a.id] = Date.now();
      this.save();
      if (a.prize) this.garage.addMoney(a.prize);
      this.emit('award', { award: a });
      return; // höchstens einer je Prüfung – die Meldungen sollen nicht übereinander liegen
    }
  }

  get doneCount() { return AWARDS.reduce((n, a) => n + (this.data.done[a.id] ? 1 : 0), 0); }

  /** Zeilen für die Statistik-Seite: [Überschrift, [[Name, Wert, Zusatz], …]] */
  table() {
    const D = this.data;
    const w = (k) => (D.where[k] ? D.where[k] : '');
    return [
      ['Auto', [
        ['Gefahren', fmtKm(D.dist.car)],
        ['Höchsttempo', fmtV(Math.round(D.top.car)), w('car')],
        ['Weitester Sprung', fmtM(D.max.carJump), w('carJump')],
        ['Längste Flugzeit', `${num(D.max.carAir, 1)} s`],
        ['Längster Drift', fmtM(D.max.drift), w('drift')],
        ['Davon bei Nacht', fmtKm(D.far.night)],
        ['Totalschäden', fmtN(D.n.wrecks)],
      ]],
      ['Berg', [
        ['Auf Ski', fmtKm(D.dist.ski)],
        ['Höchsttempo auf Ski', fmtV(Math.round(D.top.ski)), w('ski')],
        ['Weitester Skisprung', fmtM(D.max.skiJump), w('skiJump')],
        ['Beste Funpark-Runde', `${fmtN(D.x.round)} Pkt.`],
        ['Bester Trick', `${fmtN(D.x.jump)} Pkt.`],
        ['Stürze', fmtN(D.n.falls)],
        ['Liftfahrten', fmtN(D.n.lifts)], ['Riesenradfahrten', fmtN(D.n.rad)],
        ['Schneemobil & Raupe', fmtKm(D.dist.ride)],
        ['Höchster Punkt', fmtM(D.max.height)],
      ]],
      ['Luft', [
        ['Geflogen', fmtKm(D.dist.fly)],
        ['Höchsttempo', fmtV(Math.round(D.top.fly)), w('fly')],
        ['Höchster Flug', `${fmtN(D.max.alt)} m über Grund`],
        ['Heile Landungen', fmtN(D.n.landings)],
      ]],
      ['Leben', [
        ['Spielzeit', fmtT(D.time)],
        ['Zu Fuß', fmtKm(D.dist.foot)],
        ['Karte aufgedeckt', `${num(D.x.map, 1)} %`],
        ['Eigene Fahrzeuge', fmtN(D.x.cars)],
        ['Mit Verkäufen verdient', formatMoney(D.x.earned)],
        ['Höchster Kontostand', formatMoney(D.max.money)],
        ['Fotos', fmtN(D.n.photos)],
        ['Kaffee', fmtN(D.n.coffee)],
        ['Krankenhaus', `${fmtN(D.n.deaths)}×`],
      ]],
    ];
  }
}
