import { CONTACTS, SPOTS } from './messages.js';
import { AWARDS } from './stats.js';
import { formatMoney } from './garage.js';
import { FESTS, festToday, nextFest } from './festive.js';
import { CharApp } from './charapp.js';

// Handy: Knopf oben rechts (Taste H), Startbildschirm mit Apps, Nachrichten mit Antworten,
// Statistik, Erfolge, Wetter, Kalender, Fotos. Solange es offen ist, pausiert das Spiel. Während des
// Spiels gibt es nur eine kleine Einblendung oben (antippen öffnet den Verlauf).
// Am Schreibtisch in der Wohnung (wohnen.js) läuft dasselbe als Computer („pc“): breiter Bildschirm mit
// Symbolen, Fenstern und Leiste; später kommen dort Internetseiten zum Einkaufen dazu.

const PHOTOS = 'opencity.photos.v1';
const MAX_PHOTOS = 12;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Kleine Töne der Bedienung: eigener Tonkanal, weil der des Spiels in der Pause ruht. */
class UiSound {
  constructor() { this.ctx = null; this.volume = 0.6; }

  play(name) {
    if (this.volume <= 0) return;
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      this.ctx = this.ctx || new C();
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      const c = this.ctx;
      const t = c.currentTime + 0.01;
      const tone = (f, at, len, v) => {
        const o = c.createOscillator();
        const g = c.createGain();
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t + at);
        g.gain.linearRampToValueAtTime(v * this.volume, t + at + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
        o.connect(g).connect(c.destination);
        o.start(t + at);
        o.stop(t + at + len + 0.02);
      };
      if (name === 'camera') {
        const n = c.createBufferSource();
        const b = c.createBuffer(1, c.sampleRate * 0.16, c.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) { const s = i / c.sampleRate; d[i] = (Math.random() * 2 - 1) * (Math.exp(-s * 160) + (s > 0.075 ? Math.exp(-(s - 0.075) * 130) * 0.8 : 0)); }
        n.buffer = b;
        const g = c.createGain();
        g.gain.value = 0.25 * this.volume;
        n.connect(g).connect(c.destination);
        n.start(t);
      } else if (name === 'tap') tone(1900, 0, 0.03, 0.05);
      else if (name === 'send') { tone(900, 0, 0.08, 0.07); tone(1350, 0.06, 0.1, 0.07); }
      else if (name === 'message') { tone(1175, 0, 0.12, 0.09); tone(1568, 0.11, 0.25, 0.09); }
    } catch { /* kein Ton – nicht schlimm */ }
  }
}

const APPS = [
  ['msgs', 'Nachrichten', '💬', '#35b85a'],
  ['camera', 'Kamera', '📷', '#4a4f58'],
  ['photos', 'Fotos', '🖼️', '#d8823a'],
  ['stats', 'Statistik', '📊', '#2f6fd0'],
  ['awards', 'Erfolge', '🏆', '#c99a1e'],
  ['weather', 'Wetter', '🌤️', '#3f9bd8'],
  ['calendar', 'Kalender', '📅', '#d2453d'],
  ['map', 'Karte', '🗺️', '#3b9a6d'],
  ['cars', 'Fahrzeuge', '🚗', '#7b56c4'],
  ['char', 'Charakter', '🧑🏻‍🦱', '#c2557a'],
];
const TITLES = Object.fromEntries(APPS.map((a) => [a[0], a[1]]));

export class Phone {
  constructor({ messages, stats, weather, dayNight, navi, photo, garage, player, settings, ambience, studio, canOpen, onOpen, onClose, openMap, openCars }) {
    Object.assign(this, { messages, stats, weather, dayNight, navi, photo, garage, player, settings, ambience, studio, canOpen, onOpen, onClose, openMap, openCars });
    this.isOpen = false;
    this.view = 'home';
    this.arg = null;
    this.sound = new UiSound();
    this.photos = this.loadPhotos();
    this.timers = [];
    this.notes = [];       // wartende Einblendungen
    this.noteT = 0;
    this.build();
    messages.onNew = (msg) => { this.badge(); this.note({ from: msg.from, text: msg.text }); this.ambience.event('message'); };
    this.badge();
  }

  // ---------------------------------------------------------------- Aufbau

  build() {
    const el = (this.el = document.createElement('div'));
    el.id = 'phone';
    el.className = 'hidden';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Handy');
    el.innerHTML = `<div class="ph-body"><div class="ph-screen">
      <div class="ph-status"><b></b><span class="ph-net"></span></div>
      <div class="ph-head"><button class="ph-back" aria-label="Zurück">‹</button><span></span><button class="pc-x" data-pc="home" aria-label="Fenster schließen">✕</button></div>
      <div class="ph-view"></div>
      <div class="pc-bar"><button class="pc-start" data-pc="home" aria-label="Schreibtisch"><i></i><i></i><i></i><i></i></button><div class="pc-run">${APPS.map(([id, name, icon, col]) => `<button data-pc="${id}" aria-label="${name}" title="${name}"><span style="--c:${col}">${icon}</span></button>`).join('')}</div><time></time><button class="pc-off" data-pc="aus" aria-label="Computer verlassen"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 3v8M6.6 6.6a8 8 0 1 0 10.8 0"/></svg></button></div>
      <button class="ph-home" aria-label="Zum Startbildschirm"><i></i></button>
    </div></div>`;
    document.body.append(el);
    const q = (s) => el.querySelector(s);
    this.screen = q('.ph-screen');
    this.clockEl = q('.ph-status b');
    this.netEl = q('.ph-net');
    this.head = q('.ph-head');
    this.viewEl = q('.ph-view');
    q('.ph-back').addEventListener('click', () => this.back());
    q('.ph-home').addEventListener('click', () => { if (this.view === 'home') this.close(); else this.show('home'); });
    el.addEventListener('pointerdown', (e) => { if (e.target === el && this.view !== 'char' && !this.pc) this.close(); }); // (bei „Charakter“ dreht man dort die Figur)
    this.viewEl.addEventListener('click', (e) => this.onClick(e));
    this.timeEl = q('.pc-bar time');
    q('.ph-screen').addEventListener('click', (e) => {
      const v = e.target.closest('[data-pc]')?.dataset.pc;
      if (!v) return;
      this.sound.play('tap');
      if (v === 'aus') this.close();
      else if (v === 'home') this.show('home');
      else this.app(v);
    });
    this.char = new CharApp({ studio: this.studio, player: this.player, phoneEl: el, body: q('.ph-body'), view: this.viewEl });

    this.btn = document.getElementById('btn-phone');
    this.btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.open(); });
    this.badgeEl = this.btn.querySelector('.ph-badge');

    const n = (this.noteEl = document.createElement('button'));
    n.id = 'phone-note';
    n.type = 'button';
    n.className = 'hidden';
    n.innerHTML = '<span class="pn-icon"></span><span class="pn-txt"><b></b><i></i></span>';
    document.body.append(n);
    let y0 = 0;
    n.addEventListener('pointerdown', (e) => { e.stopPropagation(); y0 = e.clientY; });
    n.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      const N = this.current;
      this.hideNote();
      if (e.clientY < y0 - 12 || !N) return; // nach oben weggewischt
      this.open(N.award ? 'awards' : 'thread', N.award ? null : N.from);
    });
  }

  badge() {
    const n = this.messages.unread;
    this.badgeEl.textContent = n > 9 ? '9+' : n;
    this.badgeEl.classList.toggle('hidden', !n);
  }

  // ---------------------------------------------------------------- Einblendung im Spiel

  note(n) {
    if (this.notes.length > 3) this.notes.shift();
    this.notes.push(n);
  }

  award(a) {
    this.note({ award: a });
  }

  hideNote() {
    this.current = null;
    this.noteT = 0;
    this.noteEl.classList.remove('in');
    this.noteEl.classList.add('hidden');
  }

  /** Je Bild (nur im laufenden Spiel). */
  update(dt) {
    if (this.current) {
      this.noteT -= dt;
      if (this.noteT < 0) this.hideNote();
      return;
    }
    if (!this.notes.length) return;
    const n = (this.current = this.notes.shift());
    const el = this.noteEl;
    const a = n.award;
    const C = a ? null : CONTACTS[n.from];
    el.classList.toggle('gold', !!a);
    el.querySelector('.pn-icon').textContent = a ? a.icon : C.icon;
    el.querySelector('.pn-icon').style.background = a ? '' : C.color;
    el.querySelector('b').textContent = a ? `Erfolg: ${a.name}` : C.name;
    el.querySelector('i').textContent = a ? `${a.text}${a.prize ? ` · +${formatMoney(a.prize)}` : ''}` : n.text;
    el.classList.remove('hidden');
    void el.offsetWidth;
    el.classList.add('in');
    this.noteT = a ? 5 : 6.5;
    if (a) this.ambience.event('award');
  }

  // ---------------------------------------------------------------- Öffnen, Ansichten

  /** pc: am Computer in der Wohnung statt auf dem Handy */
  open(view = 'home', arg = null, pc = false) {
    if (this.isOpen || !this.canOpen()) return;
    this.isOpen = true;
    this.pc = pc;
    this.el.classList.toggle('pc', pc);
    this.el.setAttribute('aria-label', pc ? 'Computer' : 'Handy');
    this.onOpen?.();
    this.el.classList.remove('hidden');
    this.hideNote();
    this.sound.volume = (this.settings.get('ambience') ?? 60) / 100;
    this.sound.play('tap');
    this.show(view, arg);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.stopTimers();
    this.el.classList.add('hidden');
    this.char.close();
    this.badge();
    this.onClose?.();
  }

  stopTimers() {
    for (const t of this.timers) clearTimeout(t);
    this.timers.length = 0;
    // angefangene Antwort nicht verlieren
    if (this.pending) { const p = this.pending; this.pending = null; this.messages.deliver(p, true); }
  }

  back() {
    if (this.view === 'home') this.close();
    else this.show(this.view === 'thread' && !this.pc ? 'msgs' : this.view === 'pic' ? 'photos' : 'home');
  }

  key(code) {
    if (code === 'KeyH') this.close();
    else if (code === 'Escape' || code === 'Backspace') this.back();
  }

  /** Eine App vom Startbildschirm oder aus der Leiste */
  app(v) {
    if (v === 'camera') { this.close(); this.photo.open(); } else if (v === 'map') { this.close(); this.openMap(); } else if (v === 'cars') { this.close(); this.openCars(); } else this.show(v);
  }

  show(view, arg = null) {
    this.stopTimers();
    if (this.pc && view === 'msgs') { const T = this.messages.threads(); if (T.length) { view = 'thread'; arg = T[0].from; } } // breiter Bildschirm: Liste und Verlauf nebeneinander
    this.view = view;
    this.arg = arg;
    const D = this.dayNight;
    this.clockEl.textContent = D.clock;
    // Akku: morgens voll, abends leer; Empfang: in den Bergen dünner
    const h = (D.hour + 17) % 24;
    const bat = Math.max(6, Math.round(100 - h * 3.9));
    const bars = this.player.position.x < -2300 ? 1 : this.player.position.x < -1500 ? 3 : 4;
    this.netEl.innerHTML = `<span class="ph-bars">${[1, 2, 3, 4].map((i) => `<i class="${i <= bars ? 'on' : ''}"></i>`).join('')}</span><span class="ph-bat${bat < 20 ? ' low' : ''}"><i style="width:${bat}%"></i></span>${bat} %`;
    this.head.classList.toggle('hidden', view === 'home');
    this.head.children[1].innerHTML = view === 'thread' ? `<em style="background:${CONTACTS[arg].color}">${CONTACTS[arg].icon}</em>${esc(CONTACTS[arg].name)}` : view === 'pic' ? 'Fotos' : TITLES[view] || '';
    this.screen.dataset.view = view;
    this.screen.classList.toggle('home', view === 'home');
    const wand = view === 'home' || this.pc; // Hintergrundbild zu sehen
    this.screen.classList.toggle('wall', wand);
    const wall = this.photos.find((p) => p.id === this.wall);
    this.screen.style.backgroundImage = wand && wall ? `linear-gradient(rgba(0,0,0,.18), rgba(0,0,0,.4)), url(${wall.src})` : '';
    this.screen.dataset.sky = D.hour < 6 || D.hour >= 21 ? 'night' : D.hour < 9 ? 'dawn' : D.hour < 17.5 ? 'day' : 'dusk';
    const seite = this[`v_${view}`](arg);
    this.viewEl.innerHTML = this.pc && view === 'thread' ? `<div class="pc-mail"><div>${this.v_msgs()}</div><div>${seite}</div></div>` : seite;
    this.viewEl.scrollTop = 0;
    if (view === 'thread') this.runter();
    if (this.pc) {
      const an = view === 'thread' ? 'msgs' : view === 'pic' ? 'photos' : view;
      for (const b of this.el.querySelectorAll('.pc-run button')) b.classList.toggle('on', b.dataset.pc === an);
      this.viewEl.querySelector(`.ph-list [data-v="${arg}"]`)?.classList.add('on');
      this.timeEl.innerHTML = `<b>${D.clock}</b>${new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}`;
    }
    if (view === 'char') this.char.open();
    else this.char.close();
  }

  /** Nachrichtenverlauf ans Ende rollen */
  runter() { const e = this.viewEl.querySelector('.pc-mail > :last-child') || this.viewEl; e.scrollTop = e.scrollHeight; }

  onClick(e) {
    const b = e.target.closest('[data-do]');
    if (!b) return;
    this.sound.play('tap');
    const v = b.dataset.v;
    switch (b.dataset.do) {
      case 'app': this.app(v); break;
      case 'thread': this.show('thread', v); break;
      case 'reply': this.reply(Number(b.dataset.n), Number(v)); break;
      case 'go': {
        const s = SPOTS[v];
        const p = this.player.position;
        if (s) { this.navi.setTarget(s.x, s.z, s.name, { x: p.x, z: p.z }); this.close(); }
        break;
      }
      case 'pic': this.show('pic', v); break;
      case 'wall': this.wall = this.wall === v ? null : v; this.savePhotos(); this.show('pic', v); break;
      case 'del': this.photos = this.photos.filter((p) => p.id !== v); this.savePhotos(); this.show('photos'); break;
      case 'fest': this.settings.set('festive', v); this.show('calendar'); break;
      default: this.char.click(b);
    }
  }

  // ---------------------------------------------------------------- Startbildschirm

  v_home() {
    const D = this.dayNight;
    const d = new Date();
    const un = this.messages.unread;
    const F = festToday(this.settings.get('festive'));
    return `<div class="ph-hero"><div class="ph-big">${D.clock}</div><div class="ph-date">${d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</div>${F ? `<div class="ph-fest">${FESTS[F].icon} ${esc(FESTS[F].name)}</div>` : ''}</div>
    <div class="ph-apps">${APPS.map(([id, name, icon, col]) => `<button data-do="app" data-v="${id}"><span style="--c:${col}">${icon}${id === 'msgs' && un ? `<u>${un}</u>` : ''}</span>${name}</button>`).join('')}</div>`;
  }

  v_char() { return this.char.html(); }

  // ---------------------------------------------------------------- Nachrichten

  v_msgs() {
    const T = this.messages.threads();
    if (!T.length) return '<div class="ph-empty">Keine Nachrichten. Hier melden sich später deine Auftraggeber.</div>';
    return `<div class="ph-list">${T.map((t) => {
      const C = CONTACTS[t.from];
      return `<button data-do="thread" data-v="${t.from}" class="${t.unread ? 'un' : ''}"><em style="background:${C.color}">${C.icon}</em><span><b>${esc(C.name)}</b><i>${t.last.mine ? 'Du: ' : ''}${esc(t.last.text)}</i></span><small>${t.last.at}${t.unread ? `<u>${t.unread}</u>` : ''}</small></button>`;
    }).join('')}</div>`;
  }

  v_thread(from) {
    this.messages.read(from);
    this.badge();
    const t = this.messages.threads().find((q) => q.from === from);
    if (!t) return '<div class="ph-empty">Hier ist noch nichts.</div>';
    const last = t.items[t.items.length - 1];
    let day = '';
    const today = new Date().toISOString().slice(0, 10);
    const rows = t.items.map((x) => {
      const sep = x.day !== day ? `<div class="ph-day">${x.day === today ? 'Heute' : new Date(`${x.day}T12:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}</div>` : '';
      day = x.day;
      const s = x.go && SPOTS[x.go];
      return `${sep}<div class="ph-msg${x.mine ? ' mine' : ''}">${esc(x.text)}<small>${x.at}</small>${s ? `<button data-do="go" data-v="${x.go}">📍 Route: ${esc(s.name)}</button>` : ''}</div>`;
    }).join('');
    return `<div class="ph-chat">${rows}${last.opts ? `<div class="ph-opts">${last.opts.map((o, i) => `<button data-do="reply" data-n="${last.n}" data-v="${i}">${esc(o)}</button>`).join('')}</div>` : ''}</div>`;
  }

  reply(n, i) {
    const msg = this.messages.list.find((x) => x.n === n);
    if (!msg?.opts) return;
    const from = msg.from;
    const answer = this.messages.reply(msg, i);
    this.sound.play('send');
    this.show('thread', from);
    if (!answer) return;
    this.pending = { from, text: answer };
    this.timers.push(setTimeout(() => {
      const c = this.viewEl.querySelector('.ph-chat');
      if (c) { c.insertAdjacentHTML('beforeend', '<div class="ph-msg typing"><i></i><i></i><i></i></div>'); this.runter(); }
    }, 450));
    this.timers.push(setTimeout(() => { this.show('thread', from); this.sound.play('message'); }, 1500 + answer.length * 14)); // show() stellt die wartende Antwort zu
  }

  // ---------------------------------------------------------------- Statistik und Erfolge

  v_stats() {
    return `<div class="ph-stats">${this.stats.table().map(([h, rows]) => `<h4>${h}</h4>${rows.map(([k, v, w]) => `<div><span>${k}</span><b>${esc(v)}${w ? `<small>${esc(w)}</small>` : ''}</b></div>`).join('')}`).join('')}</div>`;
  }

  v_awards() {
    const D = this.stats.data;
    const rows = AWARDS.map((a) => {
      const done = D.done[a.id];
      const v = Math.max(0, a.get(D) || 0);
      return { a, done, k: done ? 1 : Math.min(1, v / a.goal), v };
    }).sort((x, y) => (y.done ? 1 : 0) - (x.done ? 1 : 0) || y.k - x.k);
    const n = this.stats.doneCount;
    return `<div class="ph-award-sum"><b>${n} von ${AWARDS.length}</b><div><i style="width:${(n / AWARDS.length) * 100}%"></i></div></div>
    <div class="ph-awards">${rows.map(({ a, done, k, v }) => {
      const hide = a.secret && !done;
      return `<div class="${done ? 'done' : ''}"><em>${hide ? '❔' : a.icon}</em><span><b>${hide ? 'Geheim' : esc(a.name)}</b><i>${hide ? 'Zu einem besonderen Datum' : esc(a.text)}</i>${done ? `<small>Geschafft am ${new Date(done).toLocaleDateString('de-DE')}</small>` : hide ? '' : `<div class="ph-prog"><i style="width:${(k * 100).toFixed(1)}%"></i></div><small>${esc(a.fmt(Math.min(v, a.goal)))} / ${esc(a.fmt(a.goal))}</small>`}</span>${a.prize ? `<strong>${formatMoney(a.prize)}</strong>` : ''}</div>`;
    }).join('')}</div>`;
  }

  // ---------------------------------------------------------------- Wetter

  v_weather() {
    const W = this.weather;
    const h = this.dayNight.hour;
    const night = h < 6 || h >= 20.5;
    const month = new Date().getMonth();
    const season = Math.cos(((month - 6.5) / 12) * Math.PI * 2); // +1 Sommer … −1 Winter
    const day = Math.cos(((h - 15) / 24) * Math.PI * 2);
    const ICON = { clear: night ? '🌙' : '☀️', fair: night ? '🌙' : '🌤️', cloudy: '☁️', drizzle: '🌦️', rain: '🌧️', storm: '⛈️', fog: '🌫️' };
    const card = (id, name, base, extra) => {
      const r = W[id];
      const k = r.kind;
      const t = Math.round(base + season * 6 + day * (k === 'clear' || k === 'fair' ? 4 : 2) - (k === 'rain' || k === 'storm' ? 3 : 0));
      const snow = id === 'ski' && (k === 'rain' || k === 'storm' || k === 'drizzle');
      const left = W.mode === 'auto' && Number.isFinite(r.t) ? Math.max(1, Math.round(r.t / 25)) : 0;
      return `<div class="ph-wx" data-k="${snow ? 'snow' : k}"><div class="ph-wx-i">${snow ? '🌨️' : ICON[k]}</div><div><b>${name}</b><span>${esc(W.label(id))}</span><small>${extra}${left ? ` · noch etwa ${left} Std.` : ''}</small></div><strong>${t}°</strong></div>`;
    };
    const wet = W.wet > 0.35 ? 'Straßen nass' : W.wet > 0.06 ? 'Straßen feucht' : 'Straßen trocken';
    const bad = [W.city.kind === 'storm' && 'Unwetterwarnung für Stadt und Umland: Blitz, Böen, Aquaplaning.', W.ski.kind === 'storm' && 'Schneesturm am Firngrat: Sicht stark eingeschränkt.'].filter(Boolean);
    return `${bad.map((b) => `<div class="ph-warn">⚠️ ${b}</div>`).join('')}${card('city', 'Open City', 19, wet)}${card('ski', 'Skidorf Firngrat', -3, 'Pisten offen, Pulverschnee')}
    <p class="ph-foot">Einstellbar im Pausemenü unter „Wetter“: Klar, Wechselnd, Regen, Unwetter oder Nebel.</p>`;
  }

  // ---------------------------------------------------------------- Kalender

  v_calendar() {
    const mode = this.settings.get('festive');
    const F = festToday(mode);
    const next = nextFest();
    const d = new Date();
    return `<div class="ph-cal"><div class="ph-cal-day"><small>${d.toLocaleDateString('de-DE', { month: 'long' })}</small><b>${d.getDate()}</b><span>${d.toLocaleDateString('de-DE', { weekday: 'long' })}</span></div>
      <div class="ph-cal-txt">${F ? `<b>${FESTS[F].icon} ${esc(FESTS[F].name)}</b><p>${esc(FESTS[F].text)}</p>` : `<b>Heute ist nichts Besonderes</b><p>Als Nächstes: ${esc(FESTS[next.id].name)} ${next.days === 1 ? 'morgen' : `in ${next.days} Tagen`}.</p>`}</div></div>
      <h4>Schmuck und Feuerwerk</h4>
      <div class="ph-seg">${[['auto', 'Nach Datum'], ['xmas', 'Advent'], ['newyear', 'Silvester'], ['off', 'Aus']].map(([v, n]) => `<button data-do="fest" data-v="${v}" class="${mode === v ? 'on' : ''}">${n}</button>`).join('')}</div>
      <p class="ph-foot">Advent und Silvester kannst du hier auch außer der Reihe einschalten. Das Feuerwerk beginnt immer um Mitternacht (Spielzeit).</p>`;
  }

  // ---------------------------------------------------------------- Fotos

  loadPhotos() {
    try {
      const raw = JSON.parse(localStorage.getItem(PHOTOS) || 'null');
      if (raw && Array.isArray(raw.list)) { this.wall = raw.wall || null; return raw.list.filter((p) => p && typeof p.src === 'string' && p.src.startsWith('data:image/')); }
    } catch { /* leer */ }
    this.wall = null;
    return [];
  }

  savePhotos() {
    // Speicher voll: älteste Bilder (nicht das Hintergrundbild) weglassen
    for (let i = 0; i < MAX_PHOTOS + 1; i++) {
      try {
        localStorage.setItem(PHOTOS, JSON.stringify({ wall: this.wall, list: this.photos }));
        return true;
      } catch {
        const k = this.photos.map((p) => p.id !== this.wall).lastIndexOf(true);
        if (k < 0) return false;
        this.photos.splice(k, 1);
      }
    }
    return false;
  }

  /** Neues Foto: kleines Vorschaubild im Handy behalten (das volle Bild gibt es über „Sichern“). */
  addPhoto({ canvas, place, clock }) {
    const k = Math.min(1, 560 / Math.max(canvas.width, canvas.height));
    const c = document.createElement('canvas');
    c.width = Math.round(canvas.width * k);
    c.height = Math.round(canvas.height * k);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(canvas, 0, 0, c.width, c.height);
    this.photos.unshift({ id: `p${Date.now()}`, src: c.toDataURL('image/jpeg', 0.74), place, clock, day: new Date().toISOString().slice(0, 10) });
    while (this.photos.length > MAX_PHOTOS) this.photos.splice(this.photos.map((p) => p.id !== this.wall).lastIndexOf(true), 1);
    this.savePhotos();
  }

  v_photos() {
    if (!this.photos.length) return '<div class="ph-empty">Noch keine Fotos.<br><button data-do="app" data-v="camera">📷 Kamera öffnen</button></div>';
    return `<div class="ph-grid">${this.photos.map((p) => `<button data-do="pic" data-v="${p.id}" style="background-image:url(${p.src})" aria-label="${esc(p.place)}"></button>`).join('')}</div><p class="ph-foot">Die letzten ${MAX_PHOTOS} Fotos bleiben hier als kleines Bild. Die neuesten drei hängen eingerahmt in deiner Wohnung. In voller Größe speicherst du sie direkt nach der Aufnahme über „Sichern / Teilen“.</p>`;
  }

  v_pic(id) {
    const p = this.photos.find((q) => q.id === id);
    if (!p) return this.v_photos();
    return `<div class="ph-pic"><img src="${p.src}" alt=""><div><b>${esc(p.place)}</b><small>${new Date(`${p.day}T12:00`).toLocaleDateString('de-DE')} · ${p.clock}</small></div><div class="ph-seg"><button data-do="wall" data-v="${id}" class="${this.wall === id ? 'on' : ''}">${this.wall === id ? '✓ Hintergrund' : 'Als Hintergrund'}</button><button data-do="del" data-v="${id}">Löschen</button></div></div>`;
  }
}
