// Skifahren: Trick-Namen und Punkte. Tricks gehen bei jedem Sprung (skiing.js), Punkte gibt es nur
// im Funpark: Trick + Flugzeit, mehrere Elemente in einem Sprung (Kombi) zählen mehr, der gleiche
// Trick direkt noch einmal nur halb. Eine Runde läuft vom Einfahren bis zum Verlassen des Funparks;
// gespeichert werden die beste Runde und der beste einzelne Sprung.

const RECORD_KEY = 'opencity.skirecord.v1';

// ---------- Punkte (Stellschrauben)
const PTS = {
  SPIN: { 180: 100, 360: 250, 540: 450, 720: 700 },
  FLIP: 500,            // je Salto (Doppelsalto = 2 × und Kombi)
  GRAB: 100,            // Grab, dazu GRAB_S je Sekunde (höchstens 1,5 s)
  GRAB_S: 150,
  RAIL: 150,            // Box/Rail, dazu RAIL_M je Meter
  RAIL_M: 50,
  AIR_S: 80,            // je Sekunde Flugzeit (ab 0,5 s)
  COMBO: 0.25,          // jedes weitere Element im selben Sprung: +25 %
  SLOPPY: 0.6,          // wacklig gelandet
  REPEAT: 0.5,          // gleicher Trick direkt noch einmal
};

const fmt = (n) => Math.round(n).toLocaleString('de-DE');

function load() {
  try {
    const r = JSON.parse(localStorage.getItem(RECORD_KEY) || 'null');
    if (r && Number.isFinite(r.round) && Number.isFinite(r.jump)) return r;
  } catch { /* leer */ }
  return { round: 0, jump: 0 };
}

/** Name und Punkte eines Sprungs aus dem Landeereignis (skiing.js). */
export function scoreJump(ev) {
  const T = ev.tricks || {};
  const parts = [];
  let pts = 0;
  if (ev.rail) {
    parts.push(ev.rail.kind === 'box' ? 'Boxslide' : 'Railslide');
    pts += PTS.RAIL + PTS.RAIL_M * Math.max(0, ev.rail.len);
  }
  if (T.spin >= 180) {
    parts.push(String(T.spin));
    pts += PTS.SPIN[T.spin] ?? PTS.SPIN[720] + (T.spin - 720) * 1.5;
  }
  if (T.flips > 0) {
    const name = T.flipDir < 0 ? 'Backflip' : 'Frontflip';
    parts.push(T.flips > 1 ? `Double ${name}` : name);
    pts += PTS.FLIP * T.flips;
  }
  if (T.grabT > 0.15) {
    parts.push('Grab');
    pts += PTS.GRAB + PTS.GRAB_S * Math.min(1.5, T.grabT);
  }
  const elements = parts.length + (T.flips > 1 ? 1 : 0);
  if (elements > 1) pts *= 1 + PTS.COMBO * (elements - 1);
  if (ev.air > 0.5) pts += PTS.AIR_S * ev.air;
  if (!parts.length && ev.air > 0.7) parts.push(T.pipe ? 'Pipe-Air' : 'Air');
  if (ev.switchLand && parts.length && T.spin % 360 === 180) parts[parts.length - 1] += ' (Switch)';
  return { name: parts.join(' + '), pts, elements };
}

export class SkiScore {
  constructor({ skiing }) {
    this.skiing = skiing;
    this.record = load();
    this.round = null;      // { pts, out }
    this.lastName = '';
    this.popT = 0;
    const el = (id, cls) => {
      const d = document.createElement('div');
      d.id = id;
      if (cls) d.className = cls;
      document.body.appendChild(d);
      return d;
    };
    this.elRound = el('ski-score', 'hidden');
    this.elTrick = el('ski-trick');
    this.elTrick.innerHTML = '<b></b><span></span>';
    this.shownRound = '';
    skiing.listeners.push((ev) => this.onEvent(ev));
  }

  /** Im Funpark (Funpark-Bereich inkl. Halfpipe)? */
  inPark() {
    const K = this.skiing.skier;
    const c = K.parkCoords(K.pos.x, K.pos.z, this._pc || (this._pc = { s: 0, l: 0 }));
    const P = this.skiing.world.ski?.park;
    return !!c && c.s > -4 && c.s < P.L + 4 && Math.abs(c.l) < 16;
  }

  onEvent(ev) {
    if (ev.type === 'crash') {
      if (this.round) this.pop('Sturz', '', 'bad');
      return;
    }
    if (ev.type !== 'land' || ev.micro) return;
    const park = this.inPark();
    const j = scoreJump(ev);
    if (!j.name) return;
    if (ev.quality === 'crash') return; // (der Sturz meldet sich selbst)
    // außerhalb des Funparks: nur der Name
    if (!park) {
      if (!j.elements) return; // ein einfacher Sprung neben der Piste braucht keine Anzeige
      this.pop(j.name, ev.quality === 'sloppy' ? 'Wacklig' : '', ev.quality === 'sloppy' ? 'meh' : '');
      return;
    }
    let pts = j.pts;
    const notes = [];
    if (ev.quality === 'sloppy') {
      pts *= PTS.SLOPPY;
      notes.push('wacklig');
    } else if (j.elements > 1) notes.push(`Kombi ×${(1 + PTS.COMBO * (j.elements - 1)).toFixed(2).replace('.', ',')}`);
    if (j.name === this.lastName) {
      pts *= PTS.REPEAT;
      notes.push('wiederholt ½');
    }
    this.lastName = j.name;
    pts = Math.round(pts / 10) * 10;
    if (!this.round) this.round = { pts: 0, out: 0 };
    this.round.pts += pts;
    let best = '';
    if (pts > this.record.jump) {
      this.record.jump = pts;
      this.save();
      best = 'Bester Sprung!';
    }
    this.pop(j.name, `+${fmt(pts)}${notes.length ? ' · ' + notes.join(' · ') : ''}${best ? ' · ' + best : ''}`, ev.quality === 'sloppy' ? 'meh' : best ? 'best' : '');
  }

  save() {
    try { localStorage.setItem(RECORD_KEY, JSON.stringify(this.record)); } catch { /* voll/gesperrt */ }
  }

  pop(name, line, kind = '') {
    this.elTrick.firstChild.textContent = name;
    this.elTrick.lastChild.textContent = line;
    this.elTrick.className = 'show' + (kind ? ' ' + kind : '');
    this.popT = 1.9;
  }

  /** Runde beenden: Rekord? */
  endRound() {
    const r = this.round;
    this.round = null;
    this.lastName = '';
    if (!r || r.pts <= 0) return;
    if (r.pts > this.record.round) {
      this.record.round = r.pts;
      this.save();
      this.pop('Neuer Rekord!', `Runde ${fmt(r.pts)}`, 'best');
    } else this.pop('Runde vorbei', `${fmt(r.pts)} · Rekord ${fmt(this.record.round)}`, '');
  }

  /** Jedes Bild. */
  update(dt) {
    const S = this.skiing;
    if (this.popT > 0) {
      this.popT -= dt;
      if (this.popT <= 0) this.elTrick.className = '';
    }
    // Runde: läuft, solange man im Funpark ist (kurz draußen, z. B. nach einem Sturz, zählt nicht)
    const active = S.active; // (nach einem Sturz: kurz zu Fuß – die Runde läuft weiter)
    const park = S.active && this.inPark();
    if (park && !this.round) this.round = { pts: 0, out: 0 };
    if (this.round) {
      if (park) this.round.out = 0;
      else {
        this.round.out += dt;
        if (this.round.out > (active ? 1.5 : 6)) this.endRound();
      }
    }
    const txt = this.round ? `Runde ${fmt(this.round.pts)} · Rekord ${fmt(Math.max(this.record.round, this.round.pts))}` : '';
    if (txt !== this.shownRound) {
      this.shownRound = txt;
      this.elRound.textContent = txt;
      this.elRound.classList.toggle('hidden', !txt);
    }
  }
}
