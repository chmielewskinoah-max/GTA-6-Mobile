// Ruckel-Protokoll (Menü → Grafik): läuft nur, wenn man es dort startet. Merkt sich bei jedem Ruckler Ort,
// Situation, Einstellungen und womit das Bild beschäftigt war; „Kopieren“ gibt alles als Text aus.
// Ist es aus, kostet es nichts (jeder Aufruf kehrt sofort zurück). Gespeichert bleibt es auch über Neuladen.

const KEY = 'opencity-protokoll';
const MAX = 80;          // so viele Ruckler werden behalten
const FENSTER = 500;     // ms Messfenster
const HAENGER = 120;     // ms: ein einzelnes so langes Bild zählt immer
const FELD = 60;         // m: Raster für „schon einmal hier gewesen“

const rund = (v) => Math.round(v);
const min = (s) => `${Math.floor(s / 60)}:${String(rund(s % 60)).padStart(2, '0')}`;

export class Protokoll {
  /** o: renderer, ctx() → Lage jetzt, ziel() → angestrebte FPS, kopfzeilen() → Zeilen zu Gerät und Einstellungen */
  constructor(o) {
    Object.assign(this, o);
    this.an = false;
    this.d = { ein: [], zahl: 0, sek: 0, minuten: [] };
    try {
      const g = JSON.parse(localStorage.getItem(KEY));
      if (g?.d?.ein) { this.d = g.d; this.an = !!g.an; }
    } catch { /* leer anfangen */ }
    this.t0 = performance.now(); // seit dem Laden des Spiels
    this.felder = new Map();     // Feld → erstmals betreten (ms)
    this.neuGeladen = this.an;
    this.marken = [];
    this.reset();
    this.anzeige = document.createElement('div');
    this.anzeige.id = 'protokoll-punkt';
    this.anzeige.textContent = '● Protokoll';
    document.body.appendChild(this.anzeige);
    this.schalte(this.an);
    window.addEventListener('pagehide', () => this.sichern());
    document.addEventListener('visibilitychange', () => { this.reset(); if (document.hidden) this.sichern(); });
  }

  /** Pause, Menü, Hintergrund: nicht als Ruckler zählen */
  reset() {
    if (this.ep) this.ende();
    this.zuletzt = 0;
    this.f = { t: 0, n: 0 };
    this.gut = 0;
    this.vorher = null;
  }

  schalte(an) {
    if (!an) this.reset();
    this.an = an;
    this.renderer.info.autoReset = !an; // beim Aufzeichnen alle Durchgänge eines Bilds zusammenzählen
    this.anzeige.classList.toggle('an', an);
    this.sichern();
  }

  loeschen() {
    this.ep = null;
    this.d = { ein: [], zahl: 0, sek: 0, minuten: [] };
    this.felder.clear();
    this.reset();
    this.sichern();
  }

  sichern() {
    try { localStorage.setItem(KEY, JSON.stringify({ an: this.an, d: this.d })); } catch { /* Speicher voll: nur im Arbeitsspeicher */ }
  }

  /** Anfang des Bilds */
  beginn() {
    if (!this.an) return;
    this.renderer.info.reset();
    this.marken.length = 0;
    this.mt = this.start = performance.now();
  }

  /** Abschnitt des Bilds ist fertig: Zeit seit der letzten Marke */
  marke(name) {
    if (!this.an) return;
    const t = performance.now();
    this.marken.push([name, t - this.mt]);
    this.mt = t;
  }

  /** Ende des Bilds */
  bild() {
    if (!this.an) return;
    const jetzt = performance.now();
    const info = this.renderer.info;
    const stand = { prog: info.programs?.length || 0, tex: info.memory.textures, geo: info.memory.geometries };
    const v = this.vorher;
    this.vorher = stand;
    const dt = jetzt - this.zuletzt;
    const erstes = !this.zuletzt;
    this.zuletzt = jetzt;
    if (erstes || !v) return;
    const neu = { prog: Math.max(0, stand.prog - v.prog), tex: Math.max(0, stand.tex - v.tex), geo: Math.max(0, stand.geo - v.geo) };
    this.d.sek += dt / 1000;

    const f = this.f;
    if (!f.n) { f.t = 0; f.prog = f.tex = f.geo = 0; f.wert = null; }
    f.t += dt; f.n++;
    f.prog += neu.prog; f.tex += neu.tex; f.geo += neu.geo;
    if (!f.wert || dt > f.wert.dt) {
      // das langsamste Bild im Fenster genau merken (nur dafür wird kopiert)
      f.wert = { dt, code: jetzt - this.start, marken: this.marken.map(([n, t]) => [n, t]), calls: info.render.calls, tri: info.render.triangles };
    }
    if (dt > HAENGER && !this.ep) this.auf();
    if (this.ep) {
      const e = this.ep;
      e.t += dt; e.n++;
      e.prog += neu.prog; e.tex += neu.tex; e.geo += neu.geo;
      if (!e.wert || dt > e.wert.dt) e.wert = f.wert;
    }
    if (f.t < FENSTER) return;

    const fps = (f.n * 1000) / f.t;
    const ziel = this.ziel();
    this.minute(fps);
    this.feld();
    if (this.ep) {
      this.ep.tief = Math.min(this.ep.tief, fps);
      this.gut = fps >= ziel * 0.8 ? this.gut + 1 : 0;
      if (this.gut >= 3 || this.ep.t > 30000) this.ende();
    } else if (fps < ziel * 0.65) {
      this.auf();
      const e = this.ep;
      e.t = f.t; e.n = f.n; e.tief = fps; e.prog = f.prog; e.tex = f.tex; e.geo = f.geo; e.wert = f.wert;
    }
    f.n = 0;
  }

  feld() {
    const p = this.ctx.pos();
    const k = `${Math.floor(p.x / FELD)},${Math.floor(p.z / FELD)}`;
    if (!this.felder.has(k)) this.felder.set(k, performance.now());
    return k;
  }

  minute(fps) {
    const i = Math.floor(this.d.sek / 60);
    const m = this.d.minuten;
    const e = m[m.length - 1];
    if (e && e.i === i) { e.s += fps; e.n++; } else { m.push({ i, s: fps, n: 1 }); if (m.length > 90) m.shift(); }
  }

  auf() {
    const k = this.feld();
    const frueher = this.d.ein.filter((e) => e.feld === k).length;
    this.ep = {
      ...this.ctx.lage(), feld: k, frueher,
      neuHier: performance.now() - this.felder.get(k) < 8000,
      seit: rund((performance.now() - this.t0) / 1000),
      nachLaden: this.neuGeladen,
      t: 0, n: 0, tief: 999, prog: 0, tex: 0, geo: 0, wert: null,
    };
    this.gut = 0;
  }

  ende() {
    const e = this.ep;
    this.ep = null;
    this.gut = 0;
    if (!e || !e.wert) return;
    const w = e.wert;
    delete e.wert;
    e.dauer = +(e.t / 1000).toFixed(1);
    e.fps = rund((e.n * 1000) / e.t);
    e.tief = rund(Math.min(e.tief, e.fps));
    e.bild = rund(w.dt);
    e.code = rund(w.code);
    e.teile = w.marken.filter(([, t]) => t >= 3).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, t]) => `${n} ${rund(t)}`).join(', ');
    e.calls = w.calls;
    e.tri = +(w.tri / 1e6).toFixed(2);
    delete e.t; delete e.n;
    this.d.ein.push(e);
    this.d.zahl++;
    if (this.d.ein.length > MAX) this.d.ein.shift();
    this.sichern();
  }

  get status() {
    const n = this.d.zahl;
    return `${this.an ? 'läuft' : this.d.sek ? 'pausiert' : 'aus'}${this.d.sek ? ` · ${min(this.d.sek)} min · ${n} Ruckler` : ''}`;
  }

  text() {
    const d = this.d;
    const z = ['OPEN CITY – RUCKEL-PROTOKOLL', ...this.kopfzeilen(), `Aufgezeichnet: ${min(d.sek)} min, ${d.zahl} Ruckler${d.zahl > d.ein.length ? ` (die letzten ${d.ein.length})` : ''}`];
    if (d.minuten.length) z.push(`FPS je Minute: ${d.minuten.map((m) => rund(m.s / m.n)).join(' ')}`);
    z.push('');
    d.ein.forEach((e, i) => {
      z.push(`#${i + 1} nach ${min(e.seit)}${e.nachLaden ? ' (nach Neuladen)' : ''} · ${e.ort} (${e.x}, ${e.z}) Blick ${e.blick} · ${e.art}${e.tempo ? ` ${e.tempo} km/h` : ''} · ${e.uhr} ${e.wetter}${e.blende ? ' · während Schwarzblende' : ''}`);
      z.push(`   ${e.dauer} s, Ø ${e.fps} FPS, tief ${e.tief} · längstes Bild ${e.bild} ms, davon Spielcode ${e.code} ms (${e.teile || '–'}) · ${e.calls} Aufrufe, ${e.tri} Mio Dreiecke`);
      z.push(`   neu: ${e.prog} Effekte, ${e.tex} Bilder, ${e.geo} Formen · ${e.neuHier ? 'gerade erst hier angekommen' : 'schon länger hier'} · früher hier gehakt: ${e.frueher}×${e.stufe < 100 ? ` · Auflösung auf ${e.stufe} %` : ''}`);
    });
    return z.join('\n');
  }
}
