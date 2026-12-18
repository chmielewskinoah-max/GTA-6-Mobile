import { SETTINGS } from './settings.js';
import { viewInfo } from './viewport.js';

// Pause-/Optionsmenü oben rechts.

export class Menu {
  constructor(settings, { onOpen, onClose }) {
    this.settings = settings;
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.isOpen = false;
    this.refreshers = [];

    this.button = document.getElementById('btn-menu');
    this.panel = document.getElementById('menu');
    this.list = document.getElementById('settings-list');

    this.button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.open();
    });
    document.getElementById('btn-resume').addEventListener('click', () => this.close());
    // Tippen auf den abgedunkelten Hintergrund schließt ebenfalls
    this.panel.addEventListener('pointerdown', (e) => {
      if (e.target === this.panel) this.close();
    });

    // Sprungmarken zu den Abschnitten (die Liste ist lang)
    const nav = document.createElement('div');
    nav.className = 'menu-nav';
    this.list.before(nav);
    for (const def of SETTINGS) {
      // Zwischenüberschrift, wenn ein neuer Abschnitt beginnt
      if (def.section) {
        const h = document.createElement('div');
        h.className = 'menu-section';
        h.textContent = def.section;
        this.list.appendChild(h);
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = def.section;
        b.addEventListener('click', () => h.scrollIntoView({ block: 'start', behavior: 'smooth' }));
        nav.appendChild(b);
      }
      this.list.appendChild(this.buildControl(def));
    }
    // Voreinstellungen u. Ä. hängen von anderen Werten ab – bei jeder Änderung neu markieren
    settings.onAny(() => { for (const r of this.refreshers) r(); });
  }

  buildControl(def) {
    // label nur beim Regler – sonst würde ein Tipp auf den Text den ersten Button auslösen
    const row = document.createElement(def.type === 'range' ? 'label' : 'div');
    row.className = 'setting';
    const head = document.createElement('div');
    head.className = 'setting-head';
    const name = document.createElement('span');
    name.textContent = def.label;
    const value = document.createElement('output');
    head.append(name, value);
    row.appendChild(head);

    if (def.type === 'range') {
      const input = document.createElement('input');
      input.type = 'range';
      input.min = def.min;
      input.max = def.max;
      input.step = def.step;
      input.value = this.settings.get(def.id);
      const show = (v) => {
        value.textContent = def.format ? def.format(v) : v;
        // gelbe Füllung der Leiste bis zum Regler
        input.style.setProperty('--p', `${((v - def.min) / (def.max - def.min)) * 100}%`);
      };
      show(Number(input.value));
      // Regler folgt auch Änderungen, die nicht aus dem Menü kommen
      this.settings.watch(def.id, (v) => { input.value = v; show(v); });
      input.addEventListener('input', () => {
        const v = Number(input.value);
        show(v);
        this.settings.set(def.id, v);
      });
      row.appendChild(input);
    }

    if (def.type === 'toggle') {
      row.classList.add('setting-toggle');
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'switch';
      sw.setAttribute('role', 'switch');
      const show = (v) => {
        sw.classList.toggle('on', v);
        sw.setAttribute('aria-checked', String(v));
        value.textContent = v ? 'An' : 'Aus';
      };
      this.settings.watch(def.id, show);
      sw.addEventListener('click', (e) => {
        e.preventDefault();
        this.settings.set(def.id, !this.settings.get(def.id));
      });
      head.appendChild(sw);
      value.remove();
      head.insertBefore(value, sw);
    }

    if (def.type === 'choice') {
      const group = document.createElement('div');
      group.className = 'choice';
      const buttons = def.options.map((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = o.label;
        // Stufe, die dieses Gerät nicht kann (z. B. zu große Schattenkarte)
        const no = def.unavailable?.(o.value);
        if (no) { b.disabled = true; b.title = no; }
        b.addEventListener('click', (e) => {
          e.preventDefault();
          if (def.apply) def.apply(o.value); // z. B. Voreinstellung: setzt mehrere Werte
          else this.settings.set(def.id, o.value);
          refresh();
        });
        group.appendChild(b);
        return b;
      });
      // markiert ist die aktuelle Tageszeit (läuft der Zyklus, wandert sie weiter)
      const refresh = () => {
        const cur = def.current ? def.current() : this.settings.get(def.id);
        def.options.forEach((o, i) => buttons[i].classList.toggle('on', o.value === cur));
        value.textContent = def.status ? def.status() : '';
      };
      this.settings.watch(def.id, refresh);
      this.refreshers.push(refresh);
      row.appendChild(group);
    }

    if (def.hint) {
      const hint = document.createElement('small');
      hint.textContent = def.hint;
      row.appendChild(hint);
    }
    // Wirkung auf die Leistung: Balken (1–4), wer die Arbeit hat, Erklärung mit Zahlen
    if (def.perf) {
      const P = def.perf;
      const box = document.createElement('div');
      box.className = 'perf';
      const head = document.createElement('div');
      head.className = 'perf-head';
      const meter = document.createElement('span');
      meter.className = `perf-meter l${P.impact}`;
      for (let i = 0; i < 4; i++) meter.appendChild(document.createElement('i'));
      const label = document.createElement('b');
      label.textContent = `Leistung: ${['', 'geringe', 'mittlere', 'hohe', 'sehr hohe'][P.impact]} Wirkung`;
      const load = document.createElement('span');
      load.className = 'perf-load';
      load.textContent = P.load;
      head.append(meter, label, load);
      const text = document.createElement('p');
      text.textContent = P.text;
      box.append(head, text);
      if (def.perfNow) {
        const now = document.createElement('p');
        now.className = 'perf-now';
        const show = () => { now.textContent = def.perfNow(this.settings.get(def.id)); };
        this.settings.watch(def.id, show);
        this.refreshers.push(show);
        box.appendChild(now);
      }
      row.appendChild(box);
    }
    // Hinweis, wenn eine Änderung erst später wirkt (z. B. nach dem Neuladen)
    if (def.pending) {
      const pend = document.createElement('small');
      pend.className = 'setting-pending';
      const show = () => {
        const t = def.pending(this.settings.get(def.id));
        pend.textContent = t || '';
        pend.hidden = !t;
      };
      this.settings.watch(def.id, show);
      row.appendChild(pend);
    }
    return row;
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    this.panel.classList.remove('hidden');
    for (const r of this.refreshers) r();
    const vi = document.getElementById('view-info'); // iOS-App: Bildfläche gegen Bildschirm
    if (vi) vi.textContent = viewInfo();
    this.button.classList.add('hidden');
    this.onOpen?.();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.panel.classList.add('hidden');
    this.button.classList.remove('hidden');
    this.onClose?.();
  }
}
