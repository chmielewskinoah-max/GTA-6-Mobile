import { HAUT, FRISUREN, HAARFARBEN, BAERTE, AUGEN, GESICHT, KOERPER, START } from './figur.js';
import { saveLook } from './outfits.js';

// Handy-App „Charakter“: Frisur, Farben, Bart, Haut, Augen, Gesicht und Körper der Spielfigur.
// Jede Änderung ist sofort an der Figur zu sehen (charstudio.js) und wird auf dem Gerät gespeichert.
// Kleidung gibt es am Kleiderschrank in der Wohnung, nicht hier.

const TABS = [['haare', 'Haare', 'kopf'], ['bart', 'Bart', 'gesicht'], ['haut', 'Haut', 'kopf'], ['augen', 'Augen', 'gesicht'], ['gesicht', 'Gesicht', 'kopf'], ['koerper', 'Körper', 'ganz']];
const HAUTGRUND = [222, 172, 142]; // mittlere Farbe des gemalten Hautbilds (für die Farbfelder)
const copy = (L) => ({ ...L, gesicht: { ...L.gesicht }, koerper: { ...L.koerper } });
/** Farbe in Richtung einer anderen (255 = weiß, 0 = schwarz) mischen */
const mix = (hex, to, k) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k)).join(',')})`;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const skin = (ton) => `rgb(${HAUTGRUND.map((v, i) => Math.round(Math.min(255, v * ton[i] ** (1 / 2.2)))).join(',')})`;
const ICON = {
  undo: '<path d="M9 7 4.5 11.5 9 16M5 11.5h9a5 5 0 0 1 0 10h-3" />',
  dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="15" cy="15" r="1.1" fill="currentColor"/><circle cx="15" cy="9" r="1.1" fill="currentColor"/><circle cx="9" cy="15" r="1.1" fill="currentColor"/>',
  reset: '<path d="M20 12a8 8 0 1 1-2.6-5.9M20 3.5V8h-4.5"/>',
  smile: '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 14a4.3 4.3 0 0 0 7.4 0"/><circle cx="9.2" cy="9.8" r=".9" fill="currentColor"/><circle cx="14.8" cy="9.8" r=".9" fill="currentColor"/>',
};
const svg = (n) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

export class CharApp {
  constructor({ studio, player, phoneEl, body, view }) {
    Object.assign(this, { studio, player, body, view });
    this.tab = 'haare';
    this.undo = [];
    this.run = 0;
    this.dirty = null;       // Regler bewegt: im nächsten Bild einrechnen
    studio.bind(phoneEl);
    studio.onFrame = () => this.flush();
    studio.onTouch = () => this.hint(false);
    view.addEventListener('input', (e) => this.onSlide(e));
    view.addEventListener('change', (e) => { if (e.target.dataset.k) this.endSlide(); });
  }

  get isOpen() { return this.studio.isOpen; }

  open() {
    if (this.isOpen || !this.studio.open(this.body)) return;
    this.look = copy(this.player.fig.look);
    this.before = copy(this.look);
    this.undo.length = 0;
    this.show();
    this.hint(true);
  }

  close() {
    if (!this.isOpen) return;
    this.flush();
    this.hint(false);
    this.studio.close();
    this.save();
    if (!same(this.before, this.look)) this.player.happy(3); // zufrieden mit dem neuen Aussehen
  }

  hint(on) {
    clearTimeout(this.hintT);
    if (on && !this.tip) {
      this.tip = document.createElement('div');
      this.tip.className = 'ch-tip';
      this.tip.textContent = 'Ziehen: drehen · Zwei Finger: Zoom';
      this.body.parentElement.append(this.tip);
    }
    this.tip?.classList.toggle('off', !on);
    if (on) this.hintT = setTimeout(() => this.hint(false), 4500);
  }

  save() { saveLook({ ...this.look, outfit: this.player.fig.look.outfit }); }

  // ---------------------------------------------------------------- Oberfläche

  html() {
    if (!this.player.fig?.ready) return '<div class="ph-empty">Deine Figur wird noch geladen. Versuch es gleich noch einmal.</div>';
    return `<div class="ch"><div class="ch-tabs" role="tablist">${TABS.map(([id, n]) => `<button role="tab" data-do="ch-tab" data-v="${id}">${n}</button>`).join('')}</div>
      <div class="ch-page"></div>
      <div class="ch-foot"><button data-do="ch-undo" aria-label="Rückgängig">${svg('undo')}<span>Zurück</span></button><button data-do="ch-dice">${svg('dice')}<span>Zufall</span></button><button data-do="ch-reset">${svg('reset')}<span>Original</span></button><button data-do="ch-smile" aria-pressed="false">${svg('smile')}<span>Lächeln</span></button></div></div>`;
  }

  /** Seite des gewählten Reiters zeichnen */
  show(keepScroll = false) {
    const page = this.view.querySelector('.ch-page');
    if (!page || !this.look) return;
    const top = page.scrollTop;
    page.innerHTML = this[`p_${this.tab}`]();
    page.scrollTop = keepScroll ? top : 0;
    for (const b of this.view.querySelectorAll('.ch-tabs button')) { const on = b.dataset.v === this.tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }
    this.foot();
    this.studio.view(TABS.find(([id]) => id === this.tab)[2]);
  }

  foot() {
    this.view.querySelector('[data-do="ch-undo"]').disabled = !this.undo.length;
    const s = this.view.querySelector('[data-do="ch-smile"]');
    s.classList.toggle('on', this.studio.smile);
    s.setAttribute('aria-pressed', this.studio.smile);
  }

  tiles(list, key, pic) {
    return `<div class="ch-tiles">${list.map(([id, n]) => `<button data-do="ch-set" data-k="${key}" data-v="${id}" class="${this.look[key] === id ? 'on' : ''}" aria-pressed="${this.look[key] === id}"><img src="img/figur/${pic}-${id}.webp" alt="" draggable="false">${n}</button>`).join('')}</div>`;
  }

  dots(list, key, cls = '') {
    return `<div class="ch-dots ${cls}">${list.map(([n, v, css]) => { const on = String(this.look[key]) === String(v); return `<button data-do="ch-set" data-k="${key}" data-v="${v}" class="${on ? 'on' : ''}" aria-pressed="${on}"><i style="${css}"></i>${n}</button>`; }).join('')}</div>`;
  }

  hairDots() {
    return this.dots(HAARFARBEN.map(([n, hex]) => [n, hex, `background:linear-gradient(135deg, ${mix(hex, 255, 0.26)}, ${hex} 55%)`]), 'haarfarbe');
  }

  sliders(list, group) {
    return `<div class="ch-sl">${list.map(([k, n, a, b]) => {
      const v = this.look[group][k] || 0;
      return `<label><span><b>${n}</b></span><em>${a}</em><input type="range" min="-100" max="100" step="2" value="${Math.round(v * 100)}" data-g="${group}" data-k="${k}" aria-label="${n}: ${a} bis ${b}"><em>${b}</em></label>`;
    }).join('')}</div>`;
  }

  p_haare() { return `${this.tiles(FRISUREN, 'frisur', 'haar')}<h4>Haarfarbe</h4>${this.hairDots()}`; }

  p_bart() { return `${this.tiles(BAERTE, 'bart', 'bart')}<h4>Farbe (wie die Haare)</h4>${this.hairDots()}`; }

  p_haut() { return `<h4>Hautton</h4>${this.dots(HAUT.map((h, i) => [h.name, i, `background:${skin(h.ton)}`]), 'haut', 'big')}`; }

  p_augen() { return `<h4>Augenfarbe</h4>${this.dots(AUGEN.map(([n, hex]) => [n, hex, `background:radial-gradient(circle, #0b0a0a 0 27%, ${mix(hex, 255, 0.34)} 31%, ${hex} 58%, ${mix(hex, 0, 0.45)} 62% 66%, #f1ece6 69%)`]), 'augen', 'big')}`; }

  p_gesicht() { return this.sliders(GESICHT, 'gesicht'); }

  p_koerper() { return `${this.sliders(KOERPER, 'koerper')}<p class="ch-note">👕 Kleidung wechselst du am Kleiderschrank in deiner Wohnung.</p>`; }

  // ---------------------------------------------------------------- Bedienung

  click(b) {
    if (!this.isOpen) return;
    const { do: what, k, v } = b.dataset;
    if (what === 'ch-tab') { this.tab = v; this.show(); b.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: 'smooth' }); }
    else if (what === 'ch-smile') { this.studio.smile = !this.studio.smile; this.foot(); }
    else if (what === 'ch-set') {
      const val = k === 'haut' ? Number(v) : v;
      if (this.look[k] === val) return;
      this.change({ ...copy(this.look), [k]: val });
    } else if (what === 'ch-undo') { const L = this.undo.pop(); if (L) this.apply(L); }
    else if (what === 'ch-reset') this.change({ ...copy(START), outfit: this.look.outfit });
    else if (what === 'ch-dice') this.change(this.random());
  }

  /** Zufälliges, aber natürliches Aussehen */
  random() {
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const soft = (m) => Math.round((Math.random() + Math.random() - 1) * m * 50) / 50;
    return {
      ...copy(this.look), frisur: pick(FRISUREN.filter(([id]) => id !== 'none' || Math.random() < 0.3))[0], haarfarbe: pick(HAARFARBEN)[1], bart: pick(BAERTE)[0], haut: Math.floor(Math.random() * HAUT.length), augen: pick(AUGEN)[1],
      gesicht: Object.fromEntries(GESICHT.map(([key]) => [key, soft(1)])), koerper: Object.fromEntries(KOERPER.map(([key]) => [key, soft(1.1)])),
    };
  }

  push() {
    this.undo.push(copy(this.look));
    if (this.undo.length > 30) this.undo.shift();
  }

  change(next) {
    if (same(next, this.look)) return;
    this.push();
    this.apply(next);
  }

  /** Neues Aussehen anwenden: Farben und Formen sofort, Haare sobald sie geladen sind */
  async apply(next) {
    const { fig } = this.player;
    const F = fig.look;
    const run = ++this.run;
    this.look = next;
    const form = !same(F.gesicht, next.gesicht) || !same(F.koerper, next.koerper);
    Object.assign(F, { haarfarbe: next.haarfarbe, haut: next.haut, augen: next.augen, gesicht: { ...next.gesicht }, koerper: { ...next.koerper } });
    fig.colors();
    if (form) fig.shape();
    this.show(true);
    this.save();
    if (next.frisur === F.frisur && next.bart === F.bart) return;
    this.view.querySelector('.ch')?.classList.add('load');
    try {
      const [h, b] = await Promise.all([fig.hairFile(next.frisur), fig.beardFile(next.bart)]);
      if (run !== this.run) return; // inzwischen etwas anderes gewählt
      if (next.frisur !== F.frisur) fig.setHair(next.frisur, h);
      if (next.bart !== F.bart) { fig.setBeard(next.bart, b); fig.shape('gesicht'); }
    } catch {
      if (run !== this.run) return;
      Object.assign(this.look, { frisur: F.frisur, bart: F.bart }); // kein Netz: beim Alten bleiben
      this.show(true);
      this.save();
      const p = this.view.querySelector('.ch-page');
      p?.insertAdjacentHTML('afterbegin', '<div class="ph-warn">Konnte nicht geladen werden. Bist du offline?</div>');
    }
    if (run === this.run) this.view.querySelector('.ch')?.classList.remove('load');
  }

  onSlide(e) {
    const { g, k } = e.target.dataset;
    if (!g || !this.isOpen) return;
    if (!this.sliding) { this.push(); this.sliding = true; this.foot(); }
    let v = Number(e.target.value) / 100;
    if (Math.abs(v) < 0.07) v = 0; // Mitte rastet ein
    this.look[g][k] = v;
    this.dirty = this.dirty && this.dirty !== g ? 'alles' : g;
  }

  endSlide() {
    this.sliding = false;
    this.flush();
    this.save();
  }

  flush() {
    if (!this.dirty) return;
    const { fig } = this.player;
    fig.look.gesicht = { ...this.look.gesicht };
    fig.look.koerper = { ...this.look.koerper };
    fig.shape(this.dirty === 'alles' ? undefined : this.dirty);
    this.dirty = null;
  }
}
