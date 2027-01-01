import { SETTINGS } from './settings.js';
import { viewInfo } from './viewport.js';

// Pause-/Optionsmenü oben rechts: Reiter, es ist immer nur der Inhalt des gewählten Reiters zu sehen.
// Jeder Reiter hat Gruppen [Überschrift, [Optionen aus settings.js]]. Start zeigt Schnellzugriffe (stehen auch in ihrem Reiter).
const TABS = [
  { id: 'start', label: 'Start', groups: [['Schnellzugriff', ['timeOfDay', 'weather', 'gfxPreset', 'volume']]] },
  { id: 'game', label: 'Spiel', groups: [
    ['Uhrzeit & Wetter', ['timeOfDay', 'weather', 'dayCycle', 'festive']],
    ['Spielregeln', ['damageLevel', 'respawn']],
  ] },
  { id: 'gfx', label: 'Grafik', groups: [
    ['Alles auf einmal', ['gfxPreset']],
    ['Bild', ['renderScale', 'frameCap', 'autoScale', 'antialias']],
    ['Details', ['shadows', 'detail', 'groundCover', 'effects', 'viewDistance', 'nachtlicht', 'wasser', 'verdeckt']],
    ['Licht & Scheinwerfer (nur mit Nachtlicht „Ultra“)', ['lichtBrems', 'lichtWeit', 'lichtGlanz', 'lichtStrahl']],
    ['Betrieb in der Stadt', ['trafficDensity', 'npcDensity']],
  ] },
  { id: 'controls', label: 'Steuerung', groups: [
    ['Allgemein', ['uiScale', 'aimAssist']],
    ['Auto', ['driveControls', 'pedalLayout', 'steerLimit', 'swipeButtons']],
    ['Schnee', ['rideControls', 'skiSens']],
  ] },
  { id: 'av', label: 'Ton & Anzeige', groups: [
    ['Ton', ['volume', 'ambience', 'silentSound']],
    ['Anzeige', ['minimap', 'minimapSize', 'fpsCounter']],
  ] },
];
{
  // Neue Optionen ohne Platz in TABS gehen nicht verloren, sondern landen unter „Spiel“
  const da = new Set(TABS.flatMap((t) => t.groups.flatMap((g) => g[1])));
  const rest = SETTINGS.filter((d) => !da.has(d.id)).map((d) => d.id);
  if (rest.length) TABS[1].groups.push(['Weiteres', rest]);
}

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  if (tag === 'button') e.type = 'button';
  return e;
};

export class Menu {
  constructor(settings, { onOpen, onClose, protokoll }) {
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
    for (const id of ['btn-resume', 'btn-menu-close']) document.getElementById(id).addEventListener('click', () => this.close());
    // Tippen auf den abgedunkelten Hintergrund schließt ebenfalls
    this.panel.addEventListener('pointerdown', (e) => {
      if (e.target === this.panel) this.close();
    });

    const nav = this.panel.querySelector('.menu-tabs');
    this.tabs = TABS.map((t) => {
      const b = el('button', '', t.label);
      b.setAttribute('role', 'tab');
      b.addEventListener('click', () => this.show(t.id));
      nav.appendChild(b);
      const page = el('div', 'menu-page');
      page.setAttribute('role', 'tabpanel');
      for (const [title, ids] of t.groups) {
        page.appendChild(el('div', 'menu-section', title));
        const grid = el('div', 'menu-grid');
        for (const id of ids) {
          const def = SETTINGS.find((d) => d.id === id);
          if (def) grid.appendChild(this.buildControl(def));
        }
        page.appendChild(grid);
      }
      this.list.appendChild(page);
      return { id: t.id, b, page };
    });
    if (protokoll) this.protokollFeld(protokoll, this.tabs.find((t) => t.id === 'gfx').page);
    this.show('start');
    // Voreinstellungen u. Ä. hängen von anderen Werten ab – bei jeder Änderung neu markieren
    settings.onAny(() => { for (const r of this.refreshers) r(); });
  }

  /** Ruckel-Protokoll: Testmodus ein/aus, als Text kopieren, leeren (protokoll.js, messfahrt.js) */
  protokollFeld(P, page) {
    const box = el('div', 'protokoll');
    const status = el('div', 'protokoll-status');
    const knoepfe = el('div', 'protokoll-knoepfe');
    const lauf = el('button');
    const kopie = el('button', '', 'Kopieren');
    const weg = el('button', '', 'Löschen');
    const feld = document.createElement('textarea');
    feld.readOnly = true;
    feld.hidden = true;
    const zeigen = (hinweis) => {
      lauf.textContent = P.testmodus ? 'Testmodus ausschalten' : 'Testmodus einschalten';
      status.textContent = hinweis || (P.testmodus ? `Testmodus an: Menü schließen, das Feld steht rechts. ${P.status}` : `Status: ${P.status}`);
    };
    lauf.addEventListener('click', () => { feld.hidden = true; P.setTestmodus(!P.testmodus); zeigen(); });
    weg.addEventListener('click', () => { feld.hidden = true; P.loeschen(); zeigen(); });
    kopie.addEventListener('click', async () => {
      const text = P.text();
      try {
        await navigator.clipboard.writeText(text);
        zeigen('Kopiert – jetzt im Chat einfügen.');
      } catch {
        // ohne Zwischenablage: Text zum Markieren anzeigen
        feld.value = text;
        feld.hidden = false;
        feld.select();
        zeigen('Bitte den Text unten markieren und kopieren.');
      }
    });
    knoepfe.append(lauf, kopie, weg);
    box.append(status, knoepfe, feld);
    page.append(el('div', 'menu-section', 'Testmodus (Leistung messen)'), box);
    this.protokollZeigen = zeigen;
    zeigen();
  }

  /** Reiter wechseln: nur dessen Einstellungen sind sichtbar. */
  show(id) {
    this.tab = id;
    this.panel.querySelector('.menu-panel').dataset.tab = id;
    for (const t of this.tabs) {
      const on = t.id === id;
      t.b.classList.toggle('on', on);
      t.b.setAttribute('aria-selected', String(on));
      t.page.hidden = !on;
      if (on) t.b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    this.list.scrollTop = 0;
  }

  buildControl(def) {
    const row = el('div', `setting setting-${def.type}`);
    row.dataset.id = def.id;
    const head = el('div', 'setting-head');
    const value = el('output');
    head.append(el('span', '', def.label));
    // Erklärung erst nach Tippen auf „i“ – so bleibt die Seite übersichtlich
    const more = el('div', 'setting-more');
    more.hidden = true;
    if (def.hint || def.perf) {
      const info = el('button', 'setting-info', 'i');
      info.setAttribute('aria-label', `Erklärung: ${def.label}`);
      info.setAttribute('aria-expanded', 'false');
      info.addEventListener('click', () => {
        more.hidden = !more.hidden;
        info.classList.toggle('on', !more.hidden);
        info.setAttribute('aria-expanded', String(!more.hidden));
      });
      head.appendChild(info);
    }
    head.appendChild(value);
    row.appendChild(head);

    if (def.type === 'range') {
      const input = document.createElement('input');
      input.type = 'range';
      input.setAttribute('aria-label', def.label);
      input.min = def.min;
      input.max = def.max;
      input.step = def.step;
      input.value = this.settings.get(def.id);
      const show = (v) => {
        value.textContent = def.format ? def.format(v) : v;
        // Füllung der Leiste bis zum Regler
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
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'switch';
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-label', def.label);
      const show = (v) => {
        sw.classList.toggle('on', v);
        sw.setAttribute('aria-checked', String(v));
      };
      this.settings.watch(def.id, show);
      sw.addEventListener('click', (e) => {
        e.preventDefault();
        this.settings.set(def.id, !this.settings.get(def.id));
      });
      value.replaceWith(sw);
    }

    if (def.type === 'choice') {
      const group = document.createElement('div');
      group.className = 'choice';
      group.style.setProperty('--n', def.options.length);
      const buttons = def.options.map((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = o.label;
        if (o.note) b.appendChild(el('small', '', o.note));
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
      more.appendChild(el('p', '', def.hint));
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
      more.appendChild(box);
    }
    row.appendChild(more);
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
    this.protokollZeigen?.();
    if (this.isOpen) return;
    this.isOpen = true;
    this.panel.classList.remove('hidden');
    this.show('start');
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
