// Handy-Nachrichten. Von allein schreibt niemand: Was in der Stadt passiert, läuft nur als Zeile im Fernseher
// (addTicker). Nachrichten kommen erst mit Aufträgen, Missionen, neuen Leveln und Autoangeboten – über push(),
// auf Wunsch mit Antworten (opts/re) und Route zum Ort (go).
// Gespeichert werden die letzten Nachrichten im Browser. Anzeige: phone.js.

const KEY = 'opencity.messages.v3';
const ALT = ['opencity.messages.v1', 'opencity.messages.v2']; // bis 0.80.1 schrieb ständig jemand: weg damit
const KEEP = 60;

// Sender: erfunden, keine echten Firmen
export const CONTACTS = {
  news: { name: 'Kanal 6 Eilmeldung', icon: '📺', color: '#c0392b' },
  police: { name: 'Polizei Open City', icon: '🚓', color: '#2456b8' },
  rescue: { name: 'Bergwacht Firngrat', icon: '⛑️', color: '#d3541f' },
  tower: { name: 'Tower Open City', icon: '🗼', color: '#3b6f8f' },
  weather: { name: 'Wetterdienst', icon: '⛅', color: '#3e8ed0' },
  village: { name: 'Skidorf Firngrat', icon: '🎿', color: '#2f7f78' },
  parcel: { name: 'Paket-Käfer', icon: '📦', color: '#e8722a' },
  house: { name: 'Skyline Residenz', icon: '🏙️', color: '#6b5bb0' },
  mila: { name: 'Mila', icon: '👩🏽‍🦱', color: '#c2588f' },
  jonas: { name: 'Jonas (Werkstatt)', icon: '👨🏼‍🔧', color: '#4b7d3a' },
  oma: { name: 'Oma Trudi', icon: '👵🏻', color: '#a5793a' },
  bank: { name: 'Deine Bank', icon: '🏦', color: '#2e6b4f' },
};

export const SPOTS = {
  viewpoint: null,   // setzt main.js aus der Karte (Aussichtspunkt an der Bergstraße)
  diner: null,
  airport: { x: -1000, z: 10, name: 'Flugplatz' },
  village: { x: -1745, z: 20, name: 'Skidorf' },
  farm: { x: -650, z: -168, name: 'Bauernhof' },
  home: null,
  workshop: null,
};

const m = (v) => Math.round(v);

// Zeilen für den Nachrichten-Ticker im Fernseher
const ZEILE = {
  carJump: (e) => `Unbekannter springt mit dem Auto ${m(e.dist)} m weit ${e.at.at}`,
  skiJump: (e) => `Skiclub sucht unbekannten Springer: ${m(e.dist)} m ${e.at.at}`,
  speeding: (e) => `Raser ${e.at.at}: ${e.kmh} km/h gemessen`,
  drift: (e) => `${m(e.dist)} m lange Reifenspur ${e.at.at}`,
  wreck: (e) => `Fahrzeugbrand ${e.at.at} – Ursache unklar`,
  lowFly: () => 'Tiefflieger über der Innenstadt – Behörde ermittelt',
  planeCrash: (e) => `Flugzeug ${e.at.at} verunglückt`,
  shots: (e) => `Schüsse ${e.at.at} gemeldet – Lage ruhig`,
};

export class Messages {
  constructor({ stats, weather, dayNight, garage, skiScore, player, world }) {
    Object.assign(this, { stats, weather, dayNight, garage, skiScore, player, world });
    this.list = this.load();
    this.onNew = null;      // (Nachricht) → Hinweis im Spiel
    this.queue = [];
    this.gap = 12;          // Pause bis zur nächsten Meldung
    this.cool = {};         // Ereignis → Zeit bis zur nächsten Meldung dieser Art
    this.wx = { city: weather.city.kind, ski: weather.ski.kind };
    this.wxT = 0;
    this.ticker = [];
    this.shots = 0;
    stats.on((ev) => this.onEvent(ev));
  }

  load() {
    try {
      for (const k of ALT) localStorage.removeItem(k);
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (Array.isArray(raw)) return raw.filter((x) => x && CONTACTS[x.from] && typeof x.text === 'string').slice(-KEEP);
    } catch { /* leer */ }
    return [];
  }

  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.list)); } catch { /* voll/gesperrt */ }
  }

  get unread() { let n = 0; for (const x of this.list) if (!x.read) n++; return n; }

  /** Nachrichtenverläufe, neueste zuerst: [{ from, last, unread, items }] */
  threads() {
    const by = new Map();
    for (const x of this.list) {
      let t = by.get(x.from);
      if (!t) by.set(x.from, (t = { from: x.from, items: [], unread: 0 }));
      t.items.push(x);
      t.last = x;
      if (!x.read) t.unread++;
    }
    return [...by.values()].sort((a, b) => b.last.n - a.last.n);
  }

  /** Nachricht einreihen (kommt mit etwas Abstand zur vorigen). */
  push(from, text, extra = {}) {
    if (this.queue.length > 4) this.queue.shift();
    this.queue.push({ from, text, ...extra });
  }

  deliver(q, quiet = false) {
    const msg = { n: (this.list[this.list.length - 1]?.n || 0) + 1, from: q.from, text: q.text, at: this.dayNight.clock, day: new Date().toISOString().slice(0, 10), read: false };
    for (const k of ['opts', 're', 'go', 'mine', 'award']) if (q[k] !== undefined) msg[k] = q[k];
    this.list.push(msg);
    if (this.list.length > KEEP) this.list.splice(0, this.list.length - KEEP);
    this.save();
    if (!quiet) this.onNew?.(msg);
    return msg;
  }

  /** Antwort-Knopf: eigene Nachricht anhängen, Antwort zurückgeben (phone.js zeigt sie nach kurzem „schreibt …“). */
  reply(msg, i) {
    const answer = msg.re?.[i];
    const mine = this.deliver({ from: msg.from, text: msg.opts[i], mine: true }, true);
    mine.read = true;
    delete msg.opts;
    delete msg.re;
    this.save();
    return answer;
  }

  read(from) {
    let any = false;
    for (const x of this.list) if (x.from === from && !x.read) { x.read = true; any = true; }
    if (any) this.save();
  }

  /** Zeilen für den Nachrichten-Ticker im Fernseher. */
  news() { return this.ticker; }

  // ---------------------------------------------------------------- Auslöser

  addTicker(s) {
    this.ticker.unshift(s);
    if (this.ticker.length > 4) this.ticker.length = 4;
  }

  /** Zeile im Fernseher, je Art nur alle `wait` Sekunden */
  melde(kind, ev, wait) {
    if ((this.cool[kind] || 0) > 0) return;
    this.cool[kind] = wait;
    this.addTicker(ZEILE[kind](ev));
  }

  onEvent(ev) {
    if (ev.type === 'carJump') { if (ev.dist > 22) this.melde('carJump', ev, 150); }
    else if (ev.type === 'skiJump') { if (ev.dist > (ev.at.id === 'park' ? 18 : 24)) this.melde('skiJump', ev, 200); }
    else if (ev.type === 'speeding') this.melde('speeding', ev, 200);
    else if (ev.type === 'drift') this.melde('drift', ev, 260);
    else if (ev.type === 'landing') { if (ev.low) this.melde('lowFly', ev, 240); }
    else if (ev.type === 'planeCrash') this.melde('planeCrash', ev, 180);
    else if (ev.type === 'wreck') this.melde('wreck', ev, 200);
  }

  /** Schuss des Spielers (main.js): erst ab ein paar Schüssen interessant. */
  shot() {
    if (++this.shots < 3) return;
    this.shots = 0;
    this.melde('shots', { at: this.stats.place() }, 420);
  }

  /** Unwetter: Zeile im Fernseher */
  watchWeather() {
    for (const id of ['city', 'ski']) {
      const k = this.weather[id].kind;
      if (k === this.wx[id]) continue;
      this.wx[id] = k;
      if (k === 'storm') this.addTicker(id === 'ski' ? 'Schneesturm am Firngrat: Bergwacht mahnt zur Vorsicht' : 'Unwetter über Open City: Böen, Blitz und Donner');
    }
  }

  update(dt, busy) {
    for (const k in this.cool) if (this.cool[k] > 0) this.cool[k] -= dt;
    this.wxT -= dt;
    if (this.wxT < 0) { this.wxT = 1.5; this.watchWeather(); }
    this.gap -= dt;
    // nicht mitten im Sprung, beim Sterben oder in einer Blende stören
    if (this.queue.length && this.gap < 0 && !busy) {
      this.gap = 9;
      this.deliver(this.queue.shift());
    }
  }
}

