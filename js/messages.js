// Handy-Nachrichten: bewusst wenige. Von allein melden sich nur
//  - der Wetterdienst bei einer Unwetterwarnung und
//  - Kanal 6, wenn man seinen eigenen Rekord im Autosprung deutlich überbietet.
// Alles andere läuft nur noch als Zeile im Fernseher (addTicker). Aufträge und Missionen können über push()
// jederzeit schreiben, auch mit Antworten (opts/re) und Route zum Ort (go).
// Gespeichert werden die letzten Nachrichten im Browser. Anzeige: phone.js.

const KEY = 'opencity.messages.v2';
const ALT = 'opencity.messages.v1';   // bis 0.80.0: alle 30 s eine Nachricht – wird beim ersten Start geleert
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

const pick = (a) => a[(Math.random() * a.length) | 0];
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

const REKORD = [
  (e) => `Neuer Stadtrekord: Unbekannter springt mit dem Auto ${m(e.dist)} m weit ${e.at.at}! „Ich dachte erst, das ist ein Film“, sagt eine Augenzeugin.`,
  (e) => `Fliegendes Auto ${e.at.at}! ${m(e.dist)} m – so weit ist hier noch niemand gesprungen. Die Redaktion sucht Videos.`,
];

const STURM = {
  city: ['⚠️ Unwetterwarnung für Stadt und Umland: Blitz, Donner, starker Regen und Böen. Auf dem Wasser wird es rau.', '⚠️ Gewitter über der Stadt! Bremsweg länger, Boote bitte im Hafen lassen.'],
  ski: ['⚠️ Schneesturm am Gipfel. Sicht schlecht, Wind stark – besser unten bleiben.'],
};

const HELLO = {
  id: 'hello', from: 'mila', text: 'Neues Handy? Endlich! 📱 Hier findest du Nachrichten, deine Statistik, Erfolge, das Wetter und die Kamera. Mach mal ein Foto!',
  opts: ['Mach ich!', 'Wer ist da?'], re: ['Aber nicht wieder dein Daumen im Bild!', 'MILA. Unverschämt.'],
};

export class Messages {
  constructor({ stats, weather, dayNight, garage, skiScore, player, world }) {
    Object.assign(this, { stats, weather, dayNight, garage, skiScore, player, world });
    this.list = this.load();
    this.onNew = null;      // (Nachricht) → Hinweis im Spiel
    this.enabled = true;    // Nachrichten, die von allein kommen (Einstellung)
    this.queue = [];
    this.gap = 12;          // Pause bis zur nächsten Meldung
    this.cool = {};         // Ereignis → Zeit bis zur nächsten Meldung dieser Art
    this.wx = { city: weather.city.kind, ski: weather.ski.kind };
    this.wxT = 0;
    this.rekord = stats.data?.max?.carJump || 0; // zuletzt gemeldeter oder schon bekannter Rekord
    this.ticker = [];
    this.shots = 0;
    stats.on((ev) => this.onEvent(ev));
    if (this.neu) this.queue.push(HELLO);
  }

  load() {
    try {
      const alt = localStorage.getItem(ALT) !== null;
      if (alt) { localStorage.removeItem(ALT); if (localStorage.getItem(KEY) === null) localStorage.setItem(KEY, '[]'); }
      this.neu = !alt && localStorage.getItem(KEY) === null; // zum ersten Mal im Spiel: Mila erklärt das Handy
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
    if (ev.type === 'carJump') {
      if (ev.dist > 22) this.melde('carJump', ev, 150);
      if (ev.record && ev.dist > 30 && ev.dist > this.rekord * 1.1) {
        this.rekord = ev.dist;
        if (this.enabled && !(this.cool.rekord > 0)) { this.cool.rekord = 900; this.push('news', pick(REKORD)(ev)); }
      }
    } else if (ev.type === 'skiJump') { if (ev.dist > (ev.at.id === 'park' ? 18 : 24)) this.melde('skiJump', ev, 200); }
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

  /** Unwetterwarnung: höchstens alle 15 Minuten, nur für die Gegend, in der man gerade ist */
  watchWeather() {
    for (const id of ['city', 'ski']) {
      const k = this.weather[id].kind;
      if (k === this.wx[id]) continue;
      this.wx[id] = k;
      if (k !== 'storm') continue;
      this.addTicker(id === 'ski' ? 'Schneesturm am Firngrat: Bergwacht mahnt zur Vorsicht' : 'Unwetter über Open City: Böen, Blitz und Donner');
      const here = (this.weather.local === this.weather.ski) === (id === 'ski');
      if (!here || !this.enabled || this.cool.wx > 0) continue;
      this.cool.wx = 900;
      this.push(id === 'ski' ? 'rescue' : 'weather', pick(STURM[id]));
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

