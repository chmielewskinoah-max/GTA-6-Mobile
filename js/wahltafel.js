// Kleine Auswahltafel unten im Bild (Aufzug, Stellplätze): Überschrift und ein paar große Knöpfe.
// Das Spiel läuft weiter; geht man weg oder steigt ein, schließt sie sich. Am PC gehen auch die Zifferntasten.

export class Wahltafel {
  constructor() {
    this.offen = false;
    const el = this.el = document.createElement('div');
    el.id = 'wahltafel';
    el.className = 'hidden';
    el.setAttribute('role', 'dialog');
    document.body.append(el);
    for (const n of ['pointerdown', 'touchstart', 'touchmove']) el.addEventListener(n, (e) => e.stopPropagation(), { passive: true });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-w]');
      if (!b) return;
      if (b.dataset.w === 'zu') this.zu(); else this.nimm(+b.dataset.w);
    });
    window.addEventListener('keydown', (e) => {
      if (!this.offen) return;
      const n = /^(Digit|Numpad)([1-9])$/.exec(e.code);
      if (e.code === 'Escape') this.zu();
      else if (n && this.liste[n[2] - 1]) this.nimm(n[2] - 1);
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);
  }

  /** liste: [{ name, zusatz, an }], tu(i) → true: Tafel bleibt offen (liste() wird neu geholt) */
  auf(ort, titel, liste, tu) {
    this.offen = true;
    this.ort = ort.clone();
    this.titel = titel;
    this.hol = typeof liste === 'function' ? liste : () => liste;
    this.tu = tu;
    this.zeige();
    this.el.classList.remove('hidden');
    document.body.classList.add('in-licht');
  }

  zeige() {
    this.liste = this.hol();
    this.el.setAttribute('aria-label', this.titel);
    this.el.replaceChildren();
    const kopf = document.createElement('div');
    kopf.className = 'wt-kopf';
    kopf.innerHTML = '<b></b><button type="button" data-w="zu" aria-label="Schließen">✕</button>';
    kopf.firstChild.textContent = this.titel;
    const feld = document.createElement('div');
    feld.className = this.liste.length > 3 ? 'wt-liste viele' : 'wt-liste';
    this.liste.forEach((q, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.w = i;
      const n = document.createElement('b');
      n.textContent = q.name;
      const z = document.createElement('span');
      z.textContent = q.zusatz || '';
      b.append(n, z);
      if (q.an !== undefined) { b.classList.toggle('on', q.an); b.setAttribute('aria-pressed', q.an); }
      feld.append(b);
    });
    this.el.append(kopf, feld);
  }

  nimm(i) {
    if (this.tu(i)) this.zeige(); else this.zu();
  }

  zu() {
    if (!this.offen) return;
    this.offen = false;
    this.el.classList.add('hidden');
    document.body.classList.remove('in-licht');
  }

  /** Weggegangen: schließen */
  update(p) {
    if (this.offen && p.distanceToSquared(this.ort) > 2.5) this.zu();
  }
}
