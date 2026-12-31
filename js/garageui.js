import { BOXES } from './engine.js';
import * as THREE from 'three';
import { viewW, viewH } from './viewport.js';
import { PRICES, REPAINT_COST, formatMoney, colorName } from './garage.js';
import { PERF_PARTS } from './tuning.js';
import { TACHO } from './traffic.js';
import { maleSchild } from './kennzeichen.js';

// Fahrzeug-Menü (Taste V oder Auto-Knopf oben rechts):
//   Mein Fahrzeug – Bild, Name, Zustand, Anfordern / Zurückrufen / Einparken / Versicherung / Lackieren
//   Garage        – alle gekauften Autos, aktives Fahrzeug wählen
//   Händler       – online kaufen (Lieferung in die Garage) oder im Autohaus am Flugplatz
// Dazu im Spiel: Geldanzeige, Verkaufen-Knopf in Werkstätten, Markierung über dem eigenen Auto.

const ENGINE = { front: 'Frontmotor', mid: 'Mittelmotor', rear: 'Heckmotor' };
const STATUS_CLASS = { garage: 's-garage', out: 's-out', driving: 's-drive', destroyed: 's-dead', claim: 's-claim', burning: 's-dead' };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const _v = new THREE.Vector3();

const CAR_ICON = '<svg viewBox="0 0 24 24"><path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11v6a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H8v1a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zm2.2 0h9.6l-1-3.2a1 1 0 0 0-1-.8H9.2a1 1 0 0 0-1 .8zM7.5 14a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" fill="currentColor"/></svg>';

export class GarageMenu {
  constructor({ garage, thumbs, traffic, carCtl, survival, camera, onOpen, onClose }) {
    this.g = garage;
    this.thumbs = thumbs;
    this.traffic = traffic;
    this.carCtl = carCtl;
    this.survival = survival;
    this.camera = camera;
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.isOpen = false;
    this.tab = 'mine';
    this.mode = 'online';     // Händler: online | dealer (im Autohaus)
    this.dealer = { step: 'list', model: null, color: null, result: null };
    this.paint = null;        // Lackieren: gewählte Farbe (null = zu)
    this.msg = null;          // { text, ok }
    this.timer = 0;

    this.el = {
      root: document.getElementById('garage'),
      btn: document.getElementById('btn-garage'),
      money: document.getElementById('hud-money'),
      marker: document.getElementById('pv-marker'),
    };
    this.el.moneyVal = this.el.money.querySelector('.m-val');
    this.el.markerText = this.el.marker.querySelector('span');
    this.el.root.innerHTML = `
      <div class="gm-panel">
        <div class="gm-head">
          <div class="gm-title">Fahrzeuge</div>
          <div class="gm-wallet"><small>Kontostand</small><b></b></div>
          <button class="gm-close" data-act="close" aria-label="Schließen">✕</button>
        </div>
        <div class="gm-tabs" role="tablist">
          <button data-tab="mine">Mein Fahrzeug</button>
          <button data-tab="list">Garage</button>
          <button data-tab="dealer">Händler</button>
        </div>
        <div class="gm-body"></div>
      </div>`;
    this.el.panel = this.el.root.querySelector('.gm-panel');
    this.el.body = this.el.root.querySelector('.gm-body');
    this.el.wallet = this.el.root.querySelector('.gm-wallet b');
    this.el.tabs = [...this.el.root.querySelectorAll('.gm-tabs button')];

    // Bedienung
    this.el.btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!this.isOpen) this.open();
    });
    this.el.root.addEventListener('pointerdown', (e) => {
      if (e.target === this.el.root) this.close();
    });
    this.el.root.addEventListener('click', (e) => this.onClick(e));

    // Geld oben rechts (mit +/− Anzeige)
    this.showMoney(this.g.money, 0);
    this.g.moneyListeners.add((m, d) => this.showMoney(m, d));
    this.g.onChange(() => { if (this.isOpen) this.render(); });
  }

  // ---------- Öffnen / Schließen ----------

  open(tab, mode = 'online') {
    if (tab) this.tab = tab;
    else this.tab = this.g.vehicles.length ? 'mine' : 'dealer';
    this.mode = mode;
    if (this.tab === 'dealer') this.dealer = { step: 'list', model: null, color: null, result: null };
    this.paint = null;
    this.msg = null;
    if (!this.isOpen) {
      this.isOpen = true;
      this.el.root.classList.remove('hidden');
      this.onOpen?.();
      // Zustand (Entfernung, Versicherung) live nachführen, während das Spiel pausiert
      this.timer = setInterval(() => this.tick(), 500);
    }
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    clearInterval(this.timer);
    this.el.root.classList.add('hidden');
    this.onClose?.();
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  tick() {
    if (!this.isOpen) return;
    this.g.update(0); // Versicherung fertig? (läuft nach echter Zeit, auch in der Pause)
    if (this.tab === 'mine' && !this.paint) {
      const v = this.g.selected;
      if (v) {
        const s = this.g.status(v);
        const el = this.el.body.querySelector('.gm-status');
        if (el && el.dataset.code === s.code) el.querySelector('.st-text').textContent = this.statusText(s);
        else this.render();
      }
    }
  }

  // ---------- Klicks ----------

  onClick(e) {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) {
      this.tab = tabBtn.dataset.tab;
      this.msg = null;
      this.paint = null;
      if (this.tab === 'dealer') this.dealer = { step: 'list', model: null, color: null, result: null };
      this.render();
      return;
    }
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    const v = this.g.selected;
    const say = (r) => {
      this.msg = { text: r.msg, ok: r.ok, near: r.near };
      this.render();
    };
    switch (act) {
      case 'close':
        this.close();
        break;
      case 'request': {
        const r = this.g.request(v);
        if (r.ok && !r.near) {
          // Menü zu, damit man das Auto ankommen sieht
          this.close();
          this.survival.flash(`🚗 ${r.msg}`, 4);
        } else say(r);
        break;
      }
      case 'return':
        say(this.g.returnVehicle(v));
        break;
      case 'park': {
        const r = this.g.parkHere(v);
        if (r.ok) {
          this.close();
          this.survival.flash(`🔒 ${r.msg}`, 3.5);
        } else say(r);
        break;
      }
      case 'insure':
        say(this.g.claimInsurance(v));
        break;
      case 'paint-open':
        this.paint = v.color;
        this.msg = null;
        this.render();
        break;
      case 'paint-pick':
        this.paint = b.dataset.color;
        this.render();
        break;
      case 'paint-cancel':
        this.paint = null;
        this.render();
        break;
      case 'paint-buy': {
        const r = this.g.repaint(v, this.paint);
        if (r.ok) this.paint = null;
        say(r);
        break;
      }
      case 'pick':
        this.g.select(b.dataset.id);
        this.tab = 'mine';
        this.msg = null;
        this.render();
        break;
      case 'goto-dealer':
        this.tab = 'dealer';
        this.dealer = { step: 'list', model: null, color: null, result: null };
        this.render();
        break;
      case 'goto-mine':
        if (b.dataset.id) this.g.select(b.dataset.id);
        this.tab = 'mine';
        this.msg = null;
        this.render();
        break;
      case 'd-show': {
        const model = b.dataset.model;
        const owned = this.g.owned(model);
        this.dealer = { step: 'detail', model, color: owned ? owned.color : this.g.colorsFor(model)[0], result: null };
        this.render();
        break;
      }
      case 'd-color':
        this.dealer.color = b.dataset.color;
        this.render();
        break;
      case 'd-back':
        this.dealer.step = this.dealer.step === 'confirm' ? 'detail' : 'list';
        this.render();
        break;
      case 'd-buy':
        this.dealer.step = 'confirm';
        this.render();
        break;
      case 'd-confirm': {
        const r = this.g.buy(this.dealer.model, this.dealer.color, this.mode);
        this.dealer.result = r;
        this.dealer.step = r.ok ? 'done' : 'detail';
        if (!r.ok) this.msg = { text: r.msg, ok: false };
        this.render();
        break;
      }
      case 'd-request': {
        const nv = this.dealer.result?.vehicle;
        if (nv) this.g.select(nv.id);
        const r = this.g.request(nv);
        if (r.ok && !r.near) {
          this.close();
          this.survival.flash(`🚗 ${r.msg}`, 4);
        } else {
          this.tab = 'mine';
          say(r);
        }
        break;
      }
      default:
        break;
    }
  }

  // ---------- Darstellung ----------

  thumb(model, color) {
    const type = this.g.typeIndex(model);
    return type >= 0 ? this.thumbs.get(type, color) : '';
  }

  render() {
    if (!this.isOpen) return;
    this.el.wallet.textContent = formatMoney(this.g.money);
    for (const t of this.el.tabs) t.classList.toggle('on', t.dataset.tab === this.tab);
    // gleiche Ansicht: Bildlaufposition behalten, neue Ansicht: oben anfangen
    const view = `${this.tab}|${this.dealer.step}|${this.dealer.model}|${!!this.paint}`;
    const scroll = view === this.view ? this.el.body.scrollTop : 0;
    this.view = view;
    let html = '';
    if (this.tab === 'mine') html = this.renderMine();
    else if (this.tab === 'list') html = this.renderList();
    else html = this.renderDealer();
    this.el.body.innerHTML = html;
    for (const c of this.el.body.querySelectorAll('.gm-plate')) maleSchild(c, Number(c.dataset.schild), c.dataset.text);
    this.el.body.scrollTop = scroll;
    this.thumbs.flush();
  }

  msgHtml() {
    if (!this.msg) return '';
    return `<div class="gm-msg ${this.msg.ok ? (this.msg.near ? 'info' : 'ok') : 'err'}">${esc(this.msg.text)}</div>`;
  }

  statusText(s) {
    return s.detail ? `${s.label} · ${s.detail}` : s.label;
  }

  renderMine() {
    const v = this.g.selected;
    if (!v) {
      return `<div class="gm-empty">
        <div class="gm-empty-ico">${CAR_ICON}</div>
        <b>Noch kein eigenes Fahrzeug</b>
        <p>Kauf dir beim Händler ein Auto – es gehört dir dauerhaft, lässt sich jederzeit anfordern und bleibt auch nach einem Neustart gespeichert.</p>
        <p class="gm-tip">Geld bekommst du, indem du geklaute Autos in einer Werkstatt verkaufst.</p>
        <button class="gm-btn primary" data-act="goto-dealer">Zum Händler</button>
      </div>`;
    }
    const t = this.g.type(v);
    const s = this.g.status(v);
    const color = this.paint || v.color;
    const armor = v.up?.armor ? PERF_PARTS.find((p) => p.key === 'armor').levels[v.up.armor] : '';
    const hp = Math.max(0, Math.min(100, s.health));
    const hpCls = hp > 70 ? 'good' : hp > 30 ? 'mid' : 'bad';
    let actions = '';
    if (this.paint) {
      const colors = this.g.colorsFor(v.model);
      actions = `<div class="gm-sub">Neue Farbe · ${formatMoney(REPAINT_COST)}</div>
        <div class="gm-swatches">${colors.map((c) => `<button class="sw${c === this.paint ? ' on' : ''}" style="--c:${c}" data-act="paint-pick" data-color="${c}" aria-label="${colorName(c)}"></button>`).join('')}</div>
        <div class="gm-actions">
          <button class="gm-btn" data-act="paint-cancel">Abbrechen</button>
          <button class="gm-btn primary" data-act="paint-buy" ${this.paint === v.color || this.g.money < REPAINT_COST ? 'disabled' : ''}>Lackieren · ${formatMoney(REPAINT_COST)}</button>
        </div>`;
    } else if (s.code === 'destroyed') {
      const fee = this.g.insuranceFee(v);
      actions = `<p class="gm-note">Dein Fahrzeug ist zerstört. ${v.kasko
        ? 'Die Vollkasko ersetzt es kostenlos – gleich steht es repariert in deiner Garage.'
        : 'Die Versicherung ersetzt es gegen eine Gebühr. Mit Vollkasko aus der Werkstatt wäre das kostenlos.'}</p>
        <div class="gm-actions"><button class="gm-btn primary wide" data-act="insure" ${this.g.money < fee ? 'disabled' : ''}>${v.kasko ? 'Kostenlos ersetzen lassen' : `Versicherung anrufen · ${formatMoney(fee)}`}</button></div>`;
    } else if (s.code === 'claim') {
      actions = `<p class="gm-note">Die Versicherung bereitet dein Fahrzeug vor. Danach kannst du es wieder anfordern.</p>
        <div class="gm-actions"><button class="gm-btn wide" disabled>Wird vorbereitet …</button></div>`;
    } else {
      const out = s.code !== 'garage';
      const parkOk = s.code === 'driving' || (out && s.dist !== null && s.dist <= 25);
      actions = `<div class="gm-actions">
          <button class="gm-btn primary" data-act="request" ${s.code === 'driving' ? 'disabled' : ''}>${s.near && s.code !== 'driving' ? 'Wo ist es?' : 'Anfordern'}</button>
          <button class="gm-btn${out && s.code !== 'driving' ? '' : ' soft'}" data-act="return">Zurückrufen</button>
          <button class="gm-btn${parkOk ? '' : ' soft'}" data-act="park">Hier einparken</button>
          <button class="gm-btn" data-act="paint-open">Neu lackieren</button>
        </div>`;
    }
    return `<div class="gm-mine">
      <div class="gm-hero">
        <img src="${this.thumb(v.model, color)}" alt="">
        <canvas class="gm-plate" width="240" height="120" data-schild="${v.config?.schild || 0}" data-text="${esc(v.config?.plate || '')}"></canvas>
      </div>
      <div class="gm-info">
        <div class="gm-brand">${esc(t.brand)}</div>
        <div class="gm-name">${esc(t.model)}</div>
        <div class="gm-status ${STATUS_CLASS[s.code] || ''}" data-code="${s.code}"><i></i><span class="st-text">${esc(this.statusText(s))}</span></div>
        <div class="gm-rows">
          <div class="gm-row"><span>Zustand</span><div class="gm-hp ${hpCls}"><b style="width:${hp}%"></b></div><em>${s.condition}</em></div>
          <div class="gm-row"><span>Farbe</span><i class="sw-dot" style="--c:${color}"></i><em>${colorName(color)}</em></div>
          <div class="gm-row"><span>Gekauft</span><em>${formatMoney(v.price)} · ${v.source === 'dealer' ? 'Autohaus' : 'online'}</em></div>
          ${s.code === 'destroyed' ? '' : `<div class="gm-row"><span>Schutz</span><em>${v.kasko ? 'Vollkasko' : 'Basis-Versicherung'}${armor ? ` · ${armor}` : ''}</em></div>`}
        </div>
        ${actions}
        ${this.msgHtml()}
      </div>
    </div>`;
  }

  renderList() {
    const list = this.g.vehicles;
    if (!list.length) {
      return `<div class="gm-empty"><div class="gm-empty-ico">${CAR_ICON}</div><b>Deine Garage ist leer</b>
        <p>Gekaufte Autos erscheinen hier. Wähle eins als aktives Fahrzeug – das kannst du dann jederzeit anfordern.</p>
        <button class="gm-btn primary" data-act="goto-dealer">Zum Händler</button></div>`;
    }
    const sel = this.g.selected;
    const cards = list.map((v) => {
      const t = this.g.type(v);
      const s = this.g.status(v);
      const active = v === sel;
      return `<button class="gm-car${active ? ' active' : ''}" data-act="pick" data-id="${v.id}">
        <img src="${this.thumb(v.model, v.color)}" alt="">
        <span class="gm-car-txt"><small>${esc(t.brand)}</small><b>${esc(t.model)}</b>
        <span class="gm-st ${STATUS_CLASS[s.code] || ''}"><i></i>${esc(s.label)}</span></span>
        ${active ? '<em class="gm-badge">Aktiv</em>' : ''}
      </button>`;
    }).join('');
    const sold = this.g.data.sold || 0;
    return `<div class="gm-list">${cards}</div>
      <p class="gm-foot">Es ist immer nur ein eigenes Fahrzeug gleichzeitig unterwegs. ${sold ? `Verkaufte Autos: ${sold} · Einnahmen ${formatMoney(this.g.data.earned || 0)}` : ''}</p>`;
  }

  renderDealer() {
    const d = this.dealer;
    const head = this.mode === 'dealer'
      ? '<div class="gm-dealer-head"><b>Autohaus am Flugplatz</b><span>Abholung direkt vor der Tür</span></div>'
      : '<div class="gm-dealer-head"><b>Online-Händler</b><span>Lieferung direkt in deine Garage</span></div>';
    if (d.step === 'list') {
      const models = Object.keys(PRICES).filter((m) => this.g.typeIndex(m) >= 0).sort((a, b) => PRICES[a] - PRICES[b]);
      const cards = models.map((m) => {
        const t = this.traffic.types[this.g.typeIndex(m)];
        const own = this.g.owned(m);
        return `<button class="gm-offer${own ? ' owned' : ''}" data-act="d-show" data-model="${esc(m)}">
          <img src="${this.thumb(m, own ? own.color : this.g.colorsFor(m)[0])}" alt="">
          <span class="gm-offer-txt"><small>${esc(t.brand)}</small><b>${esc(t.model)}</b>
          <span class="gm-spec">${Math.round(t.perf.vmax * TACHO)} km/h · ${ENGINE[t.engine] || ''}</span></span>
          <span class="gm-price">${own ? 'In deiner Garage' : formatMoney(PRICES[m])}</span>
        </button>`;
      }).join('');
      return `${head}<div class="gm-grid">${cards}</div>${this.msgHtml()}`;
    }
    const m = d.model;
    const t = this.traffic.types[this.g.typeIndex(m)];
    const price = PRICES[m];
    const own = this.g.owned(m);
    if (d.step === 'done') {
      const v = d.result.vehicle;
      const atDealer = v.status === 'out';
      return `${head}<div class="gm-done">
        <img src="${this.thumb(m, v.color)}" alt="">
        <div><div class="gm-kicker">Glückwunsch!</div>
        <div class="gm-name">${esc(m)}</div>
        <p>${esc(d.result.msg)}</p>
        <div class="gm-actions">
          ${atDealer ? '<button class="gm-btn primary" data-act="close">Zum Auto</button>' : '<button class="gm-btn primary" data-act="d-request">Jetzt anfordern</button>'}
          <button class="gm-btn" data-act="goto-mine" data-id="${v.id}">Mein Fahrzeug</button>
        </div></div>
      </div>`;
    }
    if (d.step === 'confirm') {
      const after = this.g.money - price;
      return `${head}<div class="gm-confirm">
        <img src="${this.thumb(m, d.color)}" alt="">
        <div><div class="gm-kicker">Kauf bestätigen</div>
        <div class="gm-name">${esc(m)}</div>
        <div class="gm-rows">
          <div class="gm-row"><span>Farbe</span><i class="sw-dot" style="--c:${d.color}"></i><em>${colorName(d.color)}</em></div>
          <div class="gm-row"><span>Preis</span><em>${formatMoney(price)}</em></div>
          <div class="gm-row"><span>Danach</span><em>${formatMoney(after)}</em></div>
          <div class="gm-row"><span>Lieferung</span><em>${this.mode === 'dealer' ? 'vor dem Autohaus' : 'in deine Garage'}</em></div>
        </div>
        <div class="gm-actions">
          <button class="gm-btn" data-act="d-back">Abbrechen</button>
          <button class="gm-btn primary" data-act="d-confirm" ${after < 0 ? 'disabled' : ''}>Jetzt kaufen</button>
        </div></div>
      </div>`;
    }
    // Detail
    const colors = this.g.colorsFor(m);
    const short = price - this.g.money;
    let buy;
    if (own) buy = `<p class="gm-note">Dieses Modell steht schon in deiner Garage.</p><div class="gm-actions"><button class="gm-btn primary" data-act="goto-mine" data-id="${own.id}">Zu meinem Fahrzeug</button></div>`;
    else if (short > 0) buy = `<div class="gm-actions"><button class="gm-btn primary wide" disabled>Es fehlen ${formatMoney(short)}</button></div><p class="gm-tip">Tipp: Geklaute Autos in einer Werkstatt verkaufen bringt Geld.</p>`;
    else buy = `<div class="gm-actions"><button class="gm-btn primary wide" data-act="d-buy">Kaufen · ${formatMoney(price)}</button></div>`;
    return `${head}<div class="gm-detail">
      <div class="gm-hero">
        <button class="gm-back" data-act="d-back" aria-label="Zurück">‹ Alle Modelle</button>
        <img src="${this.thumb(m, own ? own.color : d.color)}" alt="">
      </div>
      <div class="gm-info">
        <div class="gm-brand">${esc(t.brand)}</div>
        <div class="gm-name">${esc(t.model)}</div>
        <div class="gm-rows">
          <div class="gm-row"><span>Spitze</span><em>${Math.round(t.perf.vmax * TACHO)} km/h</em></div>
          <div class="gm-row"><span>Motor</span><em>${t.motor?.cyl ? `${t.motor.cyl} Zylinder · ` : ''}${ENGINE[t.engine] || ''}</em></div>
          <div class="gm-row"><span>Getriebe</span><em>${t.motor?.gears || 7} Gänge · ${(BOXES[t.motor?.box] || BOXES.dct).name}</em></div>
          <div class="gm-row"><span>Preis</span><em class="gm-price-big">${formatMoney(price)}</em></div>
        </div>
        ${own ? '' : `<div class="gm-sub">Farbe · ${colorName(d.color)}</div>
        <div class="gm-swatches">${colors.map((c) => `<button class="sw${c === d.color ? ' on' : ''}" style="--c:${c}" data-act="d-color" data-color="${c}" aria-label="${colorName(c)}"></button>`).join('')}</div>`}
        ${buy}
        ${this.msgHtml()}
      </div>
    </div>`;
  }

  // ---------- im Spiel ----------

  showMoney(m, delta) {
    this.el.moneyVal.textContent = formatMoney(m);
    if (this.isOpen) this.el.wallet.textContent = formatMoney(m);
    if (!delta) return;
    const d = document.createElement('span');
    d.className = `m-delta ${delta > 0 ? 'plus' : 'minus'}`;
    d.textContent = `${delta > 0 ? '+' : '−'}${formatMoney(Math.abs(delta))}`;
    this.el.money.appendChild(d);
    this.el.money.classList.remove('bump');
    void this.el.money.offsetWidth;
    this.el.money.classList.add('bump');
    setTimeout(() => d.remove(), 2200);
  }

  /** Pro Bild: Markierung über dem eigenen Auto. (Verkaufen: im Werkstatt-Menü, tuningui.js) */
  update(dt) {
    this.g.update(dt);
    // Markierung: eigenes Auto, solange man nicht drinsitzt
    const out = this.g.outVehicle();
    const c = out && out.status === 'out' ? this.g.carOf(out) : null;
    let show = false;
    if (c && c.parked && this.carCtl.car !== c && this.carCtl.state !== 'action') {
      const cam = this.camera;
      const d = Math.hypot(c.x - cam.position.x, c.z - cam.position.z);
      if (d > 7 && d < 600) {
        _v.set(c.x, (c.y || 0) + 2.3, c.z).project(cam);
        if (_v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05) {
          show = true;
          const x = (_v.x * 0.5 + 0.5) * viewW();
          const y = (-_v.y * 0.5 + 0.5) * viewH();
          this.el.marker.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          const txt = `${Math.round(d)} m`;
          if (txt !== this.lastMarker) {
            this.lastMarker = txt;
            this.el.markerText.textContent = txt;
          }
        }
      }
    }
    if (show !== this.markerShown) {
      this.markerShown = show;
      this.el.marker.classList.toggle('hidden', !show);
    }
  }
}
