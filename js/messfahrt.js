// Testmodus (Menü → Grafik): kleines Feld am Rand. „Fahrt“ startet und stoppt das Ruckel-Protokoll (protokoll.js),
// „Stelle testen“ schaltet an Ort und Stelle Grafikeinstellungen durch und misst jede Variante – mit festem Blick
// oder mit genau gleichem Rundblick. Umgeschaltet wird nur vorübergehend (settings.probe), gespeichert wird nichts davon.

const RUHE = 1000;       // ms nach dem Umschalten nicht messen (Effekte werden neu gebaut)
const HALTEN = 2800;     // ms Messung bei festem Blick
const RUNDE = 5000;      // ms für einen Rundblick (= eine Messung)
const WEG = 3;           // m: so weit darf man sich bewegen, ohne dass es vermerkt wird

/** Varianten: nur was sich von den jetzigen Werten unterscheidet, wird getestet. */
const VARIANTEN = [
  ['Schatten aus', () => ({ shadows: 'off' })],
  ['Wasser einfach', () => ({ wasser: 'low' })],
  ['Nachtlicht aus', () => ({ nachtlicht: 'off' })],
  ['Detailgrad niedrig', () => ({ detail: 'low' })],
  ['Effekte niedrig', () => ({ effects: 'low' })],
  ['Gras & Pflanzen aus', () => ({ groundCover: 'off' })],
  ['Sichtweite 400 m', (e) => (e.viewDistance > 400 ? { viewDistance: 400 } : {})],
  ['Auflösung 75 %', (e) => ({ renderScale: Math.max(50, Math.round(Math.min(e.renderScale, 100) * 0.75)) })],
];
// kommt ganz zum Schluss (nach der Kontrolle): Autos und Leute sind danach erst nach und nach wieder da
const ZULETZT = ['Ohne Verkehr und Leute', { trafficDensity: 0, npcDensity: 0 }];

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const mittel = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);

export class Messfahrt {
  /** o: protokoll, settings, renderer, tpCam, dayNight, lage() → Ort usw., pos(), bereit() → '' oder Grund */
  constructor(o) {
    Object.assign(this, o);
    this.lauf = null;
    this.ergebnis = null;
    this.hinweis = '';
    this.baue();
    this.protokoll.beiTestmodus = () => this.zeigen();
    this.zeigen();
    setInterval(() => { if (this.protokoll.testmodus) this.zeigen(); }, 500);
  }

  get laeuft() { return !!this.lauf; }

  baue() {
    const box = el('div', 'hidden');
    box.id = 'messfeld';
    const kopf = el('button', 'mess-kopf', 'TESTMODUS ▾');
    const leib = el('div', 'mess-leib');
    this.status = el('div', 'mess-status');
    this.fahrt = el('button', 'mess-fahrt');
    this.halten = el('button', '', 'Stelle: Blick halten');
    this.rund = el('button', '', 'Stelle: Rundblick');
    this.stopp = el('button', 'mess-stopp', 'Test abbrechen');
    this.kopie = el('button', '', 'Alles kopieren');
    this.liste = el('div', 'mess-liste');
    this.text = document.createElement('textarea');
    this.text.readOnly = true;
    this.text.hidden = true;
    const taste = (b, fn) => b.addEventListener('click', () => { b.blur(); fn(); this.zeigen(); });
    taste(kopf, () => { leib.hidden = !leib.hidden; kopf.textContent = `TESTMODUS ${leib.hidden ? '▸' : '▾'}`; });
    taste(this.fahrt, () => { this.hinweis = ''; this.text.hidden = true; if (this.protokoll.an) this.protokoll.stopp(); else this.protokoll.start(); });
    taste(this.halten, () => this.beginne('halten'));
    taste(this.rund, () => this.beginne('rund'));
    taste(this.stopp, () => this.abbruch('Abgebrochen.'));
    taste(this.kopie, () => this.kopieren());
    leib.append(this.status, this.fahrt, this.halten, this.rund, this.stopp, this.kopie, this.liste, this.text);
    box.append(kopf, leib);
    // Tippen auf das Feld darf nicht als Wischen oder Schießen im Spiel ankommen
    for (const t of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) box.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
    document.body.appendChild(box);
    this.box = box;
  }

  zeigen() {
    const P = this.protokoll;
    this.box.classList.toggle('hidden', !P.testmodus);
    const L = this.lauf;
    // Hinweise verschwinden nach ein paar Sekunden wieder
    if (this.hinweis !== this.gezeigt) { this.gezeigt = this.hinweis; this.seit = performance.now(); }
    else if (this.hinweis && performance.now() - this.seit > 7000) this.hinweis = this.gezeigt = '';
    this.fahrt.textContent = P.an ? '■ Fahrt stoppen' : '▶ Fahrt starten';
    this.fahrt.classList.toggle('an', P.an);
    this.fahrt.hidden = this.halten.hidden = this.rund.hidden = this.kopie.hidden = !!L;
    this.stopp.hidden = !L;
    this.status.textContent = L ? `Nicht anfassen … ${L.i < 0 ? 'Vorlauf' : `${L.i + 1}/${L.plan.length} ${L.plan[L.i].name}`}` : this.hinweis || P.fahrtStatus;
    const E = !L && !P.an && this.ergebnis;
    this.liste.hidden = !E;
    if (E && this.liste.dataset.nr !== String(E.nr)) {
      this.liste.dataset.nr = E.nr;
      this.liste.replaceChildren(...E.zeilen.map((z) => el('div', '', `${z.name}: ${z.fps} FPS`)));
    }
  }

  beginne(modus) {
    const grund = this.bereit();
    if (grund) { this.hinweis = grund; return; }
    if (this.protokoll.an) this.protokoll.stopp();
    this.protokoll.stumm = true;
    this.text.hidden = true;
    const S = this.settings;
    const ids = ['autoScale', 'frameCap', 'shadows', 'wasser', 'nachtlicht', 'detail', 'effects', 'groundCover', 'viewDistance', 'trafficDensity', 'npcDensity', 'renderScale'];
    const vorher = Object.fromEntries(ids.map((k) => [k, S.get(k)]));
    const basis = { ...vorher, autoScale: false, frameCap: 'max' };
    const plan = [{ name: 'Wie jetzt', set: {} }];
    for (const [name, fn] of VARIANTEN) {
      const set = fn(basis);
      if (Object.entries(set).some(([k, v]) => basis[k] !== v)) plan.push({ name, set });
    }
    plan.push({ name: 'Wie jetzt (Kontrolle)', set: {} });
    if (basis.trafficDensity || basis.npcDensity) plan.push({ name: ZULETZT[0], set: ZULETZT[1] });
    const p = this.pos();
    this.lauf = {
      modus, plan, vorher, basis, zeilen: [], i: -1, t0: performance.now(), mess: 0, bilder: 0,
      yaw: this.tpCam.yaw, pitch: this.tpCam.pitch, pos: { x: p.x, z: p.z }, bewegt: false,
      lage: this.lage(), uhrLief: this.dayNight.running,
    };
    this.dayNight.running = false; // Licht soll bei allen Varianten gleich sein
    this.renderer.info.autoReset = false;
    this.stelle(basis);
    if (modus === 'halten') this.naechste();
    this.hinweis = '';
  }

  stelle(werte) {
    for (const [k, v] of Object.entries(werte)) if (this.settings.get(k) !== v) this.settings.probe(k, v);
  }

  naechste() {
    const L = this.lauf;
    L.i++;
    if (L.i >= L.plan.length) { this.fertig(); return; }
    this.stelle({ ...L.basis, ...L.plan[L.i].set });
    L.t0 = performance.now();
    L.mess = 0;
    L.bilder = 0;
    L.dt = []; L.code = []; L.calls = []; L.tri = [];
    this.zeigen();
  }

  /** Anfang des Bilds: Zähler zurücksetzen, Kamera führen */
  beginn() {
    if (!this.lauf) return;
    const L = this.lauf;
    this.start = performance.now();
    this.renderer.info.reset();
    const grund = this.bereit(true);
    if (grund) { this.abbruch(grund); return; }
    let a = 0;
    if (L.modus === 'rund') {
      if (L.i < 0) a = (this.start - L.t0) / RUNDE; // Vorlauf: einmal rundum, damit alles geladen ist
      else if (L.mess) a = (this.start - L.mess) / RUNDE;
    }
    this.tpCam.yaw = L.yaw + Math.min(1, a) * Math.PI * 2;
    this.tpCam.pitch = L.pitch;
    this.tpCam.idle = 0; // im Auto nicht von selbst hinter den Wagen schwenken
    const p = this.pos();
    if (Math.hypot(p.x - L.pos.x, p.z - L.pos.z) > WEG) L.bewegt = true;
  }

  /** Ende des Bilds */
  bild() {
    const L = this.lauf;
    if (!L) return;
    const t = performance.now();
    const dt = t - L.letzt;
    L.letzt = t;
    if (L.i < 0) { if (t - L.t0 >= RUNDE) this.naechste(); return; }
    if (!L.mess) {
      L.bilder++;
      if (t - L.t0 >= RUHE && L.bilder >= 10) L.mess = t;
      return;
    }
    L.dt.push(dt);
    L.code.push(t - this.start);
    L.calls.push(this.renderer.info.render.calls);
    L.tri.push(this.renderer.info.render.triangles);
    if (t - L.mess < (L.modus === 'rund' ? RUNDE : HALTEN)) return;
    const sortiert = [...L.dt].sort((a, b) => a - b);
    L.zeilen.push({
      name: L.plan[L.i].name,
      fps: Math.round(1000 / mittel(L.dt)),
      schlecht: Math.round(sortiert[Math.floor((sortiert.length - 1) * 0.95)]),
      code: Math.round(mittel(L.code)),
      calls: Math.round(mittel(L.calls)),
      tri: +(mittel(L.tri) / 1e6).toFixed(2),
    });
    this.naechste();
  }

  zurueck() {
    const L = this.lauf;
    this.lauf = null;
    this.stelle(L.vorher);
    this.tpCam.yaw = L.yaw;
    this.tpCam.pitch = L.pitch;
    this.dayNight.running = L.uhrLief;
    this.renderer.info.autoReset = !this.protokoll.an;
    this.protokoll.stumm = false;
    this.protokoll.reset();
    return L;
  }

  fertig() {
    const L = this.zurueck();
    const E = { ...L.lage, modus: L.modus === 'rund' ? 'Rundblick' : 'fester Blick', bewegt: L.bewegt, einst: this.protokoll.einst(), zeilen: L.zeilen };
    this.protokoll.stelle(E);
    this.ergebnis = { ...E, nr: performance.now() };
    this.hinweis = 'Fertig – deine Einstellungen sind wieder wie vorher.';
    this.zeigen();
  }

  abbruch(grund) {
    if (!this.lauf) return;
    this.zurueck();
    this.hinweis = grund;
    this.zeigen();
  }

  async kopieren() {
    const text = this.protokoll.text();
    try {
      await navigator.clipboard.writeText(text);
      this.hinweis = 'Kopiert – jetzt im Chat einfügen.';
    } catch {
      this.text.value = text;
      this.text.hidden = false;
      this.text.select();
      this.hinweis = 'Bitte den Text unten markieren und kopieren.';
    }
    this.zeigen();
  }
}
