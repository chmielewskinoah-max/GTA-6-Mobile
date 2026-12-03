import { SETTINGS } from './settings.js';

// Pause-/Optionsmenü oben rechts.

export class Menu {
  constructor(settings, { onOpen, onClose }) {
    this.settings = settings;
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.isOpen = false;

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

    for (const def of SETTINGS) this.list.appendChild(this.buildControl(def));
  }

  buildControl(def) {
    const row = document.createElement('label');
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
