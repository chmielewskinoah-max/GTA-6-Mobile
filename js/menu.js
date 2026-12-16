import { SETTINGS } from './settings.js';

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

    for (const def of SETTINGS) {
      // Zwischenüberschrift, wenn ein neuer Abschnitt beginnt
      if (def.section) {
        const h = document.createElement('div');
        h.className = 'menu-section';
        h.textContent = def.section;
        this.list.appendChild(h);
      }
      this.list.appendChild(this.buildControl(def));
    }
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
        b.addEventListener('click', (e) => {
          e.preventDefault();
          this.settings.set(def.id, o.value);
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
    return row;
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    this.panel.classList.remove('hidden');
    for (const r of this.refreshers) r();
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
