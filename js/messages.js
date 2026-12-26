// Handy-Nachrichten: Sender, Texte und wann sie kommen. Reagiert auf Ereignisse aus stats.js, auf
// Wetter und Uhrzeit; dazwischen melden sich Bekannte mit Tipps (oft mit Route zum Ort).
// Gespeichert werden die letzten Nachrichten im Browser. Anzeige: phone.js.

const KEY = 'opencity.messages.v1';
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

// ---------------------------------------------------------------- Texte zu Ereignissen
// je Ereignis eine Liste von [Sender, Text(ev), Ticker-Zeile(ev)|null, { opts, re }]
const T = {
  carJump: [
    ['news', (e) => `Unbekannter springt mit dem Auto ${m(e.dist)} m weit – ${e.at.at}. „Ich dachte erst, das ist ein Film“, sagt eine Augenzeugin.`, (e) => `Unbekannter springt mit dem Auto ${m(e.dist)} m weit ${e.at.at}`],
    ['news', (e) => `Fliegendes Auto ${e.at.at}! Rund ${m(e.dist)} m war der Wagen in der Luft. Die Redaktion sucht Videos.`, (e) => `Fliegendes Auto ${e.at.at}: ${m(e.dist)} m Luftlinie`],
    ['mila', (e) => `Sag mal, warst DU das eben ${e.at.at}?? ${m(e.dist)} Meter!!`, null, { opts: ['Vielleicht 😇', 'Kein Kommentar'], re: ['Ich wusste es. Das nächste Mal filme ich mit!', 'Also ja. 😂'] }],
    ['jonas', (e) => `Kunde hat gerade erzählt, jemand ist ${m(e.dist)} m weit gesprungen. Falls du das warst: Fahrwerk checken lassen!`, null, { opts: ['Hält noch', 'Komme vorbei'], re: ['Das sagen sie alle.', 'Hebebühne ist frei. 👍'] }],
  ],
  skiJump: [
    ['news', (e) => `Unbekannter springt ${m(e.dist)} m weit ${e.at.at}. Der Skiclub Firngrat will ihn sofort verpflichten.`, (e) => `Skiclub sucht unbekannten Springer: ${m(e.dist)} m ${e.at.at}`],
    ['village', (e) => `Unsere Pistenkamera hat einen ${m(e.dist)}-m-Sprung ${e.at.at} gefilmt. Respekt – und bitte Rücksicht auf andere Gäste! 🎿`, null],
    ['mila', (e) => `Hab dich vom Lift aus gesehen, ${m(e.dist)} m! Ich hab geschrien 😂`, null, { opts: ['Komm runter, nochmal!', 'War Zufall'], re: ['Bin gleich unten!', 'Klar. „Zufall“.'] }],
  ],
  speeding: [
    ['news', (e) => `Raser ${e.at.at}: Messgerät zeigte ${e.kmh} km/h, bevor es ausfiel. Die Polizei bittet um Hinweise.`, (e) => `Raser ${e.at.at}: ${e.kmh} km/h gemessen`],
    ['police', (e) => `Hinweis an alle: ${e.at.at} wurde ein Fahrzeug mit ${e.kmh} km/h gemessen. Bitte halten Sie Abstand.`, null],
    ['oma', (e) => `Eben ist einer an meinem Fenster vorbeigerast, das waren bestimmt ${e.kmh} km/h! Fahr du bitte vorsichtig, Schatz.`, null, { opts: ['Mach ich, Oma ❤️', 'Ähm … ja'], re: ['Braves Kind. Es gibt Apfelkuchen.', 'Warum zögerst du??'] }],
    ['jonas', (e) => `${e.kmh} km/h?! Bei dem Tempo solltest du mal über bessere Bremsen nachdenken. Nur so. 😅`, null],
  ],
  drift: [
    ['news', (e) => `Anwohner klagen über Qualm: ${m(e.dist)} m lange Reifenspur ${e.at.at} entdeckt.`, (e) => `${m(e.dist)} m lange Reifenspur ${e.at.at}`],
    ['jonas', (e) => `${m(e.dist)} m quer?! Deine Reifen haben mich gerade weinend angerufen.`, null, { opts: ['Neue bitte!', 'Die halten'], re: ['Griffige sind da, komm rum.', 'Noch. 😄'] }],
  ],
  wreck: [
    ['news', (e) => `Fahrzeugbrand ${e.at.at}. Die Feuerwehr spricht von „sehr kreativer Fahrweise“.`, (e) => `Fahrzeugbrand ${e.at.at} – Ursache unklar`],
    ['police', (e) => `Brennendes Fahrzeug ${e.at.at} gemeldet. Bitte umfahren Sie den Bereich weiträumig.`, null],
    ['jonas', () => 'Das kann ich NICHT mehr reparieren. Nur damit du’s weißt.', null],
  ],
  landing: [
    ['tower', (e) => `Schöne Landung ${e.at.at}! ${e.time > 90 ? 'Nach dem langen Flug ist' : 'Jetzt ist'} der Kaffee im Terminal fällig.`, null, { opts: ['Danke, Tower', 'War knapp'], re: ['Jederzeit. Schönen Tag noch!', 'Haben wir gesehen. 👀'] }],
  ],
  lowFly: [
    ['tower', () => 'An den Piloten über der Innenstadt: Das sind Hochhäuser, keine Slalomstangen! Bitte Mindesthöhe einhalten.', null, { opts: ['Verstanden', 'Tolle Aussicht!'], re: ['Danke. Sicheren Flug.', '… Wir reden noch.'] }],
    ['news', () => 'Tiefflieger über der Innenstadt! Im 20. Stock wackelten die Kaffeetassen.', () => 'Tiefflieger über der Innenstadt – Behörde ermittelt'],
  ],
  planeCrash: [
    ['news', (e) => `Flugzeug ${e.at.at} verunglückt. Wie durch ein Wunder gab es nur einen Kratzer am Stolz des Piloten.`, (e) => `Flugzeug ${e.at.at} verunglückt`],
    ['tower', () => 'Das war … keine Landung im klassischen Sinn. Die Flugschule im Terminal hat noch Plätze.', null],
  ],
  skiFall: [
    ['rescue', (e) => `Sturz ${e.at.at} gemeldet. Falls Sie das waren: Knochen durchzählen, dann langsam weiter.`, null, { opts: ['Alles heil', 'Aua'], re: ['Prima. Helm bleibt auf!', 'Heiße Schokolade in der Hütte hilft.'] }],
  ],
  death: [
    ['oma', () => 'Ich hab ganz schlecht geträumt. Geht es dir gut?', null, { opts: ['Alles gut, Oma', 'Lange Geschichte'], re: ['Gott sei Dank. Iss was!', 'Erzähl sie mir beim Kuchen.'] }],
    ['house', () => 'Ihre Wohnung vermisst Sie. Wir haben schon mal gelüftet.', null],
  ],
  sale: [
    ['bank', (e) => `Zahlungseingang: ${e.text}. Verwendungszweck: „Auto, frag nicht“.`, null],
  ],
  shots: [
    ['police', (e) => `Schüsse ${e.at.at} gemeldet. Bitte bleiben Sie in den Häusern, bis Entwarnung kommt.`, null],
    ['news', (e) => `Lauter Knall ${e.at.at}: Anwohner berichten von Schüssen, die Lage ist inzwischen ruhig.`, (e) => `Schüsse ${e.at.at} gemeldet – Lage ruhig`],
  ],
};

// Wetterwechsel: [Region][Lage]
const WX = {
  city: {
    rain: ['Regen zieht über die Stadt. Straßen nass, Bremsweg länger.', 'In den nächsten Stunden Regen in der Stadt. Schirm nicht vergessen! ☔'],
    storm: ['⚠️ Unwetterwarnung für Stadt und Umland: Blitz, Donner, starker Regen und Böen.', '⚠️ Gewitter über der Stadt! Unter Bäumen parken ist heute keine gute Idee.'],
    fog: ['Dichter Nebel in Stadt und Umland, Sicht teils unter 150 m. Licht an!'],
    clear: ['Die Wolken ziehen ab – die Sonne kommt durch. 🌤️'],
  },
  ski: {
    rain: ['Es schneit im Skigebiet: frischer Pulverschnee bis morgen früh! ❄️', 'Schneefall am Firngrat. Bergstraße: bitte mit Winterreifen.'],
    storm: ['⚠️ Schneesturm am Gipfel. Sicht schlecht, Wind stark – besser unten bleiben.'],
    fog: ['Nebel im Skigebiet. Pistenmarkierungen beachten!'],
    clear: ['Traumwetter am Firngrat: Sonne, Schnee und freie Pisten. ⛷️'],
  },
};

// Zwischendurch: [Sender, Text, Bedingung(c), { go: Ort, opts, re }]
// c = { h Stunde, city/ski Wetterlage, place id, money, cars, month, day }
const CHAT = [
  ['mila', 'Kaffee am Diner? Ich hab Hunger auf Pfannkuchen 🥞', (c) => c.h >= 8 && c.h < 13, { go: 'diner', opts: ['Bin unterwegs', 'Später'], re: ['Ich sitz am Fenster!', 'Okay, dann ess ich deinen mit.'] }],
  ['mila', 'Der Sonnenuntergang vom Aussichtspunkt an der Bergstraße soll heute irre sein.', (c) => c.h >= 16 && c.h < 19 && c.ski !== 'storm' && c.ski !== 'fog', { go: 'viewpoint' }],
  ['mila', 'Kannst du nicht schlafen? Die Stadt sieht von deinem Dach aus bestimmt mega aus.', (c) => c.h >= 22 || c.h < 3, { go: 'home', opts: ['Komm hoch', 'Gute Nacht'], re: ['Bring ich Pizza mit?', 'Träum was Schönes 🌙'] }],
  ['mila', 'Wetten, du schaffst keine 3.000 Punkte im Funpark?', (c) => c.h >= 8 && c.h < 17 && c.round < 3000, { go: 'village', opts: ['Wette gilt!', 'Lieber nicht'], re: ['Verlierer zahlt das Fondue 🫕', 'Hab ich mir gedacht 😏'] }],
  ['jonas', 'Hab neue Felgen reinbekommen. Die in Bronze würden dir stehen.', (c) => c.h >= 7 && c.h < 19, { go: 'workshop' }],
  ['jonas', 'Kleiner Tipp: Turbo, dann Reifen, dann Bremsen. Nicht andersrum.', () => true, { opts: ['Notiert', 'Zu spät'], re: ['👍', 'Dann viel Spaß in der ersten Kurve.'] }],
  ['jonas', 'Bei dem Wetter lieber mal vom Gas. Nasse Reifen lügen nicht.', (c) => c.city === 'rain' || c.city === 'storm'],
  ['oma', 'Hast du heute schon was Warmes gegessen?', (c) => c.h >= 11 && c.h < 20, { opts: ['Ja, Oma', 'Kaffee zählt?'], re: ['Fein. Und was?', 'NEIN.'] }],
  ['oma', 'Zieh dir eine Jacke an, es wird frisch.', (c) => c.h >= 17 || c.h < 7],
  ['oma', 'Wie macht man mit dem Telefon ein Foto? Es zeigt immer nur mein Kinn.', () => true, { opts: ['Kamera drehen!', 'Schick mal'], re: ['Jetzt ist es der Fußboden.', '[Bild: Kinn]'] }],
  ['parcel', 'Dein Paket ist unterwegs. Und unterwegs. Und unterwegs.', (c) => c.h >= 7 && c.h < 19],
  ['parcel', 'Wir haben dein Paket bei „Nachbar (nett)“ abgegeben. Genauer wissen wir es auch nicht.', (c) => c.h >= 9 && c.h < 20],
  ['tower', 'Startbahn ist frei, Wind schwach. Lust auf einen Rundflug?', (c) => c.h >= 8 && c.h < 20 && (c.city === 'clear' || c.city === 'fair'), { go: 'airport' }],
  ['tower', 'Nachtflug heute möglich, Befeuerung ist an. Von oben ist die Stadt am schönsten.', (c) => (c.h >= 21 || c.h < 4) && c.city !== 'storm' && c.city !== 'fog', { go: 'airport' }],
  ['village', 'Alle Lifte laufen, die Pisten sind frisch gewalzt. Bis gleich? 🎿', (c) => c.h >= 7 && c.h < 14 && c.ski !== 'storm', { go: 'village' }],
  ['village', 'Letzte Bergfahrt um 18:30 Uhr. Danach gehören die Pisten den Raupen.', (c) => c.h >= 15.5 && c.h < 18.2],
  ['house', 'Ihr Teleskop wurde frisch geputzt. Der Blick auf die Berge ist heute besonders gut.', (c) => c.h >= 9 && c.h < 18 && c.city !== 'fog', { go: 'home' }],
  ['house', 'Hinweis der Hausverwaltung: Klavierspielen bitte nur zwischen 0 und 24 Uhr.', () => true],
  ['bank', 'Ihr Konto ist in Bestform. Wir haben dem Berater eine Urkunde gebastelt.', (c) => c.money > 400000],
  ['bank', 'Freundlicher Hinweis: Ihr Kontostand ist jetzt sehr übersichtlich.', (c) => c.money < 3000],
  ['news', 'Umfrage des Tages: Wo ist die Stadt am schönsten? Führend: „Von oben“.', () => true],
  ['news', 'Kuh auf dem Feldweg beim Hof sorgt für kurze Sperrung. Sie hatte Vorfahrt.', (c) => c.h >= 6 && c.h < 20, { go: 'farm' }],
  ['news', 'Die Pistenraupen am Firngrat fahren wieder die ganze Nacht. Anwohner zählen sie statt Schafe.', (c) => c.h >= 20 || c.h < 5],
];

const HELLO = {
  id: 'hello', from: 'mila', text: 'Neues Handy? Endlich! 📱 Hier findest du Nachrichten, deine Statistik, Erfolge, das Wetter und die Kamera. Mach mal ein Foto!',
  opts: ['Mach ich!', 'Wer ist da?'], re: ['Aber nicht wieder dein Daumen im Bild!', 'MILA. Unverschämt.'],
};

export class Messages {
  constructor({ stats, weather, dayNight, garage, skiScore, player, world }) {
    Object.assign(this, { stats, weather, dayNight, garage, skiScore, player, world });
    this.list = this.load();
    this.onNew = null;      // (Nachricht) → Hinweis im Spiel
    this.enabled = true;    // Reaktionen und Geplauder (Einstellung)
    this.queue = [];
    this.gap = 12;          // Pause bis zur nächsten Meldung
    this.chatT = 75;
    this.cool = {};         // Ereignis → Zeit bis zur nächsten Meldung dieser Art
    this.wx = { city: weather.city.kind, ski: weather.ski.kind };
    this.wxT = 0;
    this.last = new Set();
    this.ticker = [];
    this.shots = 0;
    stats.on((ev) => this.onEvent(ev));
    if (!this.list.length) this.queue.push(HELLO);
  }

  load() {
    try {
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

  react(kind, ev, wait) {
    if (!this.enabled || (this.cool[kind] || 0) > 0) return;
    this.cool[kind] = wait;
    const all = T[kind];
    const fresh = all.filter((q) => !this.last.has(q));
    const q = pick(fresh.length ? fresh : all);
    for (const o of all) this.last.delete(o);
    this.last.add(q);
    const [from, text, line, extra] = q;
    if (line) this.addTicker(line(ev));
    // auch wenn jemand anderes schreibt: im Fernsehen läuft es trotzdem
    else { const n = all.find((o) => o[2]); if (n) this.addTicker(n[2](ev)); }
    this.push(from, text(ev), extra);
  }

  addTicker(s) {
    this.ticker.unshift(s);
    if (this.ticker.length > 4) this.ticker.length = 4;
  }

  onEvent(ev) {
    if (ev.type === 'carJump') { if (ev.dist > 22 || (ev.record && ev.dist > 15)) this.react('carJump', ev, 150); }
    else if (ev.type === 'skiJump') { if (ev.dist > (ev.at.id === 'park' ? 18 : 24)) this.react('skiJump', ev, 200); }
    else if (ev.type === 'speeding') this.react('speeding', ev, ev.at.id === 'mountainroad' ? 120 : 260);
    else if (ev.type === 'drift') this.react('drift', ev, 260);
    else if (ev.type === 'landing') this.react(ev.low ? 'lowFly' : 'landing', ev, 240);
    else if (ev.type === 'planeCrash') this.react('planeCrash', ev, 180);
    else if (ev.type === 'skiFall') { if (Math.random() < 0.4) this.react('skiFall', ev, 420); }
    else if (ev.type === 'wreck') this.react('wreck', ev, 200);
    else if (ev.type === 'death') this.react('death', ev, 400);
    else if (ev.type === 'sale') this.react('sale', ev, 30);
  }

  /** Schuss des Spielers (main.js): erst ab ein paar Schüssen interessant. */
  shot() {
    if (++this.shots < 3) return;
    this.shots = 0;
    this.react('shots', { at: this.stats.place() }, 420);
  }

  context() {
    const d = new Date();
    return {
      h: this.dayNight.hour, city: this.weather.city.kind, ski: this.weather.ski.kind, place: this.stats.place().id,
      money: this.garage.money, cars: this.garage.data.vehicles.length, round: this.skiScore.record.round, month: d.getMonth() + 1, day: d.getDate(),
    };
  }

  chat() {
    const c = this.context();
    const near = { viewpoint: 'mountainroad', village: 'village', airport: 'airport', farm: 'farm' };
    const ok = CHAT.filter((q) => !this.last.has(q) && q[2](c) && !(q[3]?.go && (!SPOTS[q[3].go] || near[q[3].go] === c.place)));
    if (!ok.length) { for (const q of CHAT) this.last.delete(q); return; }
    const q = pick(ok);
    this.last.add(q);
    this.push(q[0], q[1], q[3] || {});
  }

  /** Wetterwechsel melden (nur die Gegend, in der man ist, und Unwetter überall). */
  watchWeather() {
    for (const id of ['city', 'ski']) {
      const k = this.weather[id].kind;
      const old = this.wx[id];
      if (k === old) continue;
      this.wx[id] = k;
      const bad = (q) => q === 'rain' || q === 'storm' || q === 'fog';
      const key = bad(k) ? k : bad(old) && (k === 'clear' || k === 'fair') ? 'clear' : null;
      const here = (this.weather.local === this.weather.ski) === (id === 'ski');
      if (!key || (!here && key !== 'storm') || (this.cool.wx || 0) > 0) continue;
      this.cool.wx = 100;
      const from = id === 'ski' && Math.random() < 0.5 ? (key === 'storm' ? 'rescue' : 'village') : 'weather';
      this.push(from, pick(WX[id][key]));
      if (key === 'storm') this.addTicker(id === 'ski' ? 'Schneesturm am Firngrat: Bergwacht mahnt zur Vorsicht' : 'Unwetter über Open City: Böen, Blitz und Donner');
    }
  }

  update(dt, busy) {
    for (const k in this.cool) if (this.cool[k] > 0) this.cool[k] -= dt;
    this.wxT -= dt;
    if (this.wxT < 0) { this.wxT = 1.5; if (this.enabled) this.watchWeather(); }
    this.chatT -= dt;
    if (this.chatT < 0) {
      this.chatT = 240 + Math.random() * 240;
      if (this.enabled && !this.queue.length) this.chat();
    }
    this.gap -= dt;
    // nicht mitten im Sprung, beim Sterben oder in einer Blende stören
    if (this.queue.length && this.gap < 0 && !busy) {
      this.gap = 9;
      this.deliver(this.queue.shift());
    }
  }
}

