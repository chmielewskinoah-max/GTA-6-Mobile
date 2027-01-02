// Touch-Steuerung: schwebender Joystick links, Kamera-Wischen rechts.
// Funktioniert auch mit Maus + Tastatur (WASD, Shift, Leertaste) zum Testen am PC.

const JOY_RADIUS = 60;      // maximale Auslenkung des Knopfs in px (bei Größe 100 %)
const DEAD_ZONE = 0.08;
const LOOK_SENS = 0.0055;   // Radiant pro px
const HB_PX = 62;           // so weit (px) den Finger auf der Lenkung hochziehen = Handbremse
const clampN = (v, a, b) => Math.min(b, Math.max(a, v));

export class Controls {
  constructor() {
    this.layer = document.getElementById('touch-layer');
    this.base = document.getElementById('joy-base');
    this.knob = document.getElementById('joy-knob');
    this.jumpBtn = document.getElementById('btn-jump');
    this.sprintBtn = document.getElementById('btn-sprint');

    this.move = { x: 0, y: 0 };
    this.look = { x: 0, y: 0 };
    this.jumpQueued = false;
    this.sprintToggle = false;
    this.keys = new Set();
    this.scale = 1;
    this.joyRadius = JOY_RADIUS;

    this.joyId = null;
    this.joyCenter = { x: 0, y: 0 };
    this.lookId = null;
    this.lastLook = { x: 0, y: 0 };
    // Lift: ganzer Bildschirm zum Umsehen, zweiter Finger = Zoom (Pinch), am PC das Mausrad
    this.lookAll = false;
    this.pinchId = null;
    this.pinchPos = { x: 0, y: 0 };
    this.pinchDist = 0;
    this.zoom = 1;          // seit dem letzten read(): < 1 = näher heran, > 1 = weiter weg

    this.updateRestPosition();
    this.placeBase(this.rest.x, this.rest.y);

    this.layer.addEventListener('pointerdown', (e) => this.onDown(e));
    this.layer.addEventListener('pointermove', (e) => this.onMove(e));
    this.layer.addEventListener('pointerup', (e) => this.onUp(e));
    this.layer.addEventListener('pointercancel', (e) => this.onUp(e));
    this.layer.addEventListener('lostpointercapture', (e) => this.onUp(e));
    this.layer.addEventListener('wheel', (e) => {
      if (!this.lookAll) return;
      e.preventDefault();
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      this.zoom *= Math.exp(clampN(px, -200, 200) * 0.0015);
    }, { passive: false });

    // Fahr-Buttons (gedrückt halten): Gas, Bremse, links, rechts
    this.driveMode = false;
    this.swipe = true;
    // (+ Launch Control: Taste halten = Auto steht auf der Bremse, Gas = Drehzahl an den Begrenzer)
    this.hold = { gas: false, brake: false, left: false, right: false, launch: false };
    for (const key of Object.keys(this.hold)) this.bindHold(document.getElementById(`btn-${key}`), key);

    // Alternative Fahrsteuerung: zwei Schieberegler (links Gas/Bremse vertikal, rechts Lenkung horizontal)
    this.sliders = { throttle: null, steer: null };
    this.bindSlider(document.getElementById('slider-throttle'), 'throttle', true);
    this.bindSlider(document.getElementById('slider-steer'), 'steer', false);

    // Handbremse: Finger auf der Lenkung (Pfeile oder Schieberegler) nach oben ziehen
    this.hbPointers = new Set();
    for (const id of ['btn-left', 'btn-right']) {
      const btn = document.getElementById(id);
      this.bindHandbrake(btn, (up, on) => btn.classList.toggle('hb', on));
    }
    const steerTrack = document.getElementById('slider-steer');
    this.bindHandbrake(steerTrack, (up, on) => {
      steerTrack.classList.toggle('hb', on);
      steerTrack.setLift(on ? 26 * this.scale : 0); // Daumen springt erst hoch, wenn sie greift
    });

    this.bindButton(this.jumpBtn, () => { this.jumpQueued = true; });
    this.bindButton(this.sprintBtn, () => {
      this.sprintToggle = !this.sprintToggle;
      this.sprintBtn.classList.toggle('on', this.sprintToggle);
    });

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'Space') { this.jumpQueued = true; e.preventDefault(); }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.releaseAll(); });

    // Sicherheitsnetz gegen "hängende" Tasten: iOS verschluckt gelegentlich das Loslassen eines
    // Fingers (Systemgeste, Mitteilung, zweiter Finger …). Dann darf nichts gedrückt bleiben.
    this.ptrs = new Map(); // pointerId -> { x, y, touch } aller Finger/Mäuse, die gerade unten sind
    window.addEventListener('pointerdown', (e) => this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' }), true);
    window.addEventListener('pointermove', (e) => {
      const p = this.ptrs.get(e.pointerId);
      if (p) { p.x = e.clientX; p.y = e.clientY; }
    }, true);
    for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, (e) => this.releasePointer(e.pointerId), true);
    for (const ev of ['touchstart', 'touchend', 'touchcancel']) window.addEventListener(ev, (e) => this.syncTouches(e.touches), true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.releaseAll(); });
    window.addEventListener('pagehide', () => this.releaseAll());
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    // Safari: Zwei-Finger-Geste zoomt sonst die ganze Seite (Lift-Zoom macht das Spiel selbst)
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    window.addEventListener('resize', () => {
      this.updateRestPosition();
      if (this.joyId === null) this.placeBase(this.rest.x, this.rest.y);
    });
  }

  bindButton(btn, onPress) {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      btn.classList.add('pressed');
      onPress();
    });
    const release = () => btn.classList.remove('pressed');
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
  }

  /**
   * Button, der so lange "an" ist, wie der Finger drauf bleibt (auch wenn er etwas verrutscht).
   * Mit "Wischen" kann der Finger ohne Loslassen zum Partner-Button gleiten (Gas <-> Bremse,
   * links <-> rechts): Es gilt dann der Button, dessen Mitte (waagerecht) näher am Finger liegt.
   */
  bindHold(btn, key) {
    const PAIR = { gas: 'brake', brake: 'gas', left: 'right', right: 'left' };
    this.holdPtrs ||= {};
    this.holdBtns ||= {};
    this.holdPtrs[key] = new Set();
    this.holdBtns[key] = btn;
    const sync = (k) => {
      this.hold[k] = this.holdPtrs[k].size > 0;
      this.holdBtns[k].classList.toggle('pressed', this.hold[k]);
    };
    // welcher Button gehört gerade zu diesem Finger?
    const owner = (id) => (this.holdPtrs[key].has(id) ? key : this.holdPtrs[PAIR[key]]?.has(id) ? PAIR[key] : null);
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.holdPtrs[key].add(e.pointerId);
      sync(key);
      try { btn.setPointerCapture?.(e.pointerId); } catch { /* Finger schon weg */ }
    });
    // Durch die Pointer-Capture landen alle Bewegungen beim Button, auf dem der Finger aufgesetzt hat
    btn.addEventListener('pointermove', (e) => {
      if (!this.swipe) return;
      const cur = owner(e.pointerId);
      const other = PAIR[key];
      if (!cur || !this.holdBtns[other]) return;
      const a = this.holdBtns[key].getBoundingClientRect();
      const b = this.holdBtns[other].getBoundingClientRect();
      const ca = a.left + a.width / 2;
      const cb = b.left + b.width / 2;
      // etwas Hysterese um die Mitte, damit es auf der Grenze nicht flackert
      const mid = (ca + cb) / 2;
      const towardB = Math.sign(cb - ca);
      const d = (e.clientX - mid) * towardB;
      const hyst = 8 * this.scale;
      const want = d > hyst ? other : d < -hyst ? key : cur;
      if (want === cur) return;
      this.holdPtrs[cur].delete(e.pointerId);
      this.holdPtrs[want].add(e.pointerId);
      sync(cur);
      sync(want);
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      btn.addEventListener(ev, (e) => {
        const cur = owner(e.pointerId);
        if (!cur) return;
        this.holdPtrs[cur].delete(e.pointerId);
        sync(cur);
      });
    }
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    (this.holdResets ||= []).push(() => { this.holdPtrs[key].clear(); sync(key); });
    (this.ptrReleases ||= []).push((id) => { if (this.holdPtrs[key].delete(id)) sync(key); });
  }

  /** Wischen zwischen Gas/Bremse und links/rechts erlauben. */
  setSwipe(on) {
    this.swipe = !!on;
  }

  /**
   * Schieberegler: Der Finger setzt irgendwo auf, von dort aus wird geschoben.
   * Loslassen = Regler springt in die Mitte zurück (kein Gas, Lenkung gerade).
   */
  bindSlider(track, key, vertical) {
    const thumb = track.querySelector('.slider-thumb');
    let id = null;
    let start = 0;
    let cur = 0;
    let lift = 0;   // Daumen beim Hochziehen (Handbremse) etwas mitnehmen
    const set = (v) => {
      cur = v;
      this.sliders[key] = id === null ? null : v;
      const half = (vertical ? track.clientHeight : track.clientWidth) / 2 - (vertical ? thumb.clientHeight : thumb.clientWidth) / 2;
      thumb.style.transform = vertical ? `translateY(${-v * half}px)` : `translate(${v * half}px, ${-lift}px)`;
      track.classList.toggle('active', id !== null);
      track.classList.toggle('up', v > 0.05);
      track.classList.toggle('down', v < -0.05);
    };
    const value = (e) => {
      const half = (vertical ? track.clientHeight : track.clientWidth) / 2 * 0.8;
      let v = vertical ? (start - e.clientY) / half : (e.clientX - start) / half;
      v = Math.max(-1, Math.min(1, v));
      if (Math.abs(v) < 0.06) return 0;
      return v;
    };
    track.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (id !== null) return;
      id = e.pointerId;
      try { track.setPointerCapture?.(e.pointerId); } catch { /* Finger schon weg */ }
      start = vertical ? e.clientY : e.clientX;
      set(0);
    });
    track.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(value(e)); });
    const end = (e) => { if (e.pointerId === id) { id = null; set(0); } };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) track.addEventListener(ev, end);
    track.addEventListener('contextmenu', (e) => e.preventDefault());
    (this.holdResets ||= []).push(() => { id = null; set(0); });
    (this.ptrReleases ||= []).push((pid) => { if (pid === id) { id = null; set(0); } });
    track.setLift = (px) => { lift = px; set(cur); };
  }

  /** Finger auf einem Lenk-Element nach oben ziehen = Handbremse, solange er oben bleibt. */
  bindHandbrake(el, onChange) {
    const starts = new Map();
    const setOn = (id, on) => {
      if (on) this.hbPointers.add(id);
      else this.hbPointers.delete(id);
    };
    el.addEventListener('pointerdown', (e) => starts.set(e.pointerId, e.clientY));
    el.addEventListener('pointermove', (e) => {
      if (!starts.has(e.pointerId)) return;
      const up = starts.get(e.pointerId) - e.clientY;
      // Schwelle mit Hysterese, damit es beim Lenken nicht flackert
      const on = this.hbPointers.has(e.pointerId) ? up > HB_PX * 0.65 * this.scale : up > HB_PX * this.scale;
      setOn(e.pointerId, on);
      onChange(Math.max(0, up), on);
    });
    const end = (e) => {
      if (!starts.delete(e.pointerId)) return;
      setOn(e.pointerId, false);
      onChange(0, false);
    };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, end);
    this.ptrReleases.push((id) => end({ pointerId: id }));
    this.holdResets.push(() => {
      for (const id of starts.keys()) this.hbPointers.delete(id);
      starts.clear();
      onChange(0, false);
    });
  }

  /** Ein Finger ist weg: alles loslassen, was er gehalten hat. */
  releasePointer(id) {
    this.ptrs.delete(id);
    for (const r of this.ptrReleases) r(id);
    if (id === this.joyId || id === this.lookId || id === this.pinchId) this.onUp({ pointerId: id });
  }

  /** Alle Finger los (App im Hintergrund, Fokus weg). */
  releaseAll() {
    for (const id of [...this.ptrs.keys()]) this.releasePointer(id);
    for (const r of this.holdResets) r();
    if (this.joyId !== null) this.onUp({ pointerId: this.joyId });
    this.lookId = null;
    this.pinchId = null;
  }

  /**
   * Abgleich mit den Fingern, die laut Touch-Events wirklich auf dem Glas liegen. Merken wir uns
   * mehr Finger als da sind, wurde ein Loslassen verschluckt: Die Finger, zu denen kein echter
   * Finger mehr passt (Zuordnung nach Abstand), werden freigegeben.
   */
  syncTouches(touches) {
    const mine = [...this.ptrs].filter(([, p]) => p.touch);
    if (mine.length <= touches.length) return;
    if (touches.length === 0) {
      for (const [id] of mine) this.releasePointer(id);
      if (![...this.ptrs.values()].some((p) => !p.touch)) for (const r of this.holdResets) r();
      return;
    }
    const pairs = [];
    for (const [id, p] of mine) {
      for (let i = 0; i < touches.length; i++) pairs.push([Math.hypot(touches[i].clientX - p.x, touches[i].clientY - p.y), id, i]);
    }
    pairs.sort((a, b) => a[0] - b[0]);
    const keep = new Set();
    const used = new Set();
    for (const [, id, i] of pairs) {
      if (keep.has(id) || used.has(i)) continue;
      keep.add(id);
      used.add(i);
    }
    for (const [id] of mine) if (!keep.has(id)) this.releasePointer(id);
  }

  /** Im Auto: Joystick aus, die linke Bildschirmhälfte dreht dann ebenfalls die Kamera. */
  setDriveMode(on) {
    this.driveMode = on;
    if (on && this.joyId !== null) {
      this.joyId = null;
      this.move.x = this.move.y = 0;
      this.placeKnob(0, 0);
      this.placeBase(this.rest.x, this.rest.y);
      this.base.classList.remove('active');
    }
    if (!on) for (const r of this.holdResets) r();
  }

  /** Im Lift: kein Joystick, überall umsehen, zwei Finger (oder Mausrad) zoomen. */
  setLookAll(on) {
    this.lookAll = on;
    if (on && this.joyId !== null) {
      this.joyId = null;
      this.move.x = this.move.y = 0;
      this.placeKnob(0, 0);
      this.placeBase(this.rest.x, this.rest.y);
      this.base.classList.remove('active');
    }
    if (!on) this.pinchId = null;
    this.zoom = 1;
  }

  updateRestPosition() {
    const probe = getComputedStyle(document.getElementById('safe-probe'));
    const safeLeft = parseFloat(probe.paddingLeft) || 0;
    const safeBottom = parseFloat(probe.paddingBottom) || 0;
    this.rest = { x: 105 * this.scale + safeLeft, y: window.innerHeight - 100 * this.scale - safeBottom };
  }

  /** Größe von Joystick und Buttons (1 = Standard). */
  setScale(s) {
    this.scale = s;
    this.joyRadius = JOY_RADIUS * s;
    document.documentElement.style.setProperty('--ui', s);
    this.updateRestPosition();
    if (this.joyId === null) this.placeBase(this.rest.x, this.rest.y);
  }

  placeBase(x, y) {
    this.joyCenter.x = x;
    this.joyCenter.y = y;
    this.base.style.transform = `translate(${x}px, ${y}px)`;
  }

  placeKnob(dx, dy) {
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  onDown(e) {
    e.preventDefault();
    const isJoySide = !this.driveMode && !this.lookAll && e.clientX < window.innerWidth * 0.45;

    if (this.lookAll && this.lookId !== null && this.pinchId === null && e.pointerId !== this.lookId) {
      // zweiter Finger: Zoomen (solange beide liegen, dreht die Kamera nicht)
      this.pinchId = e.pointerId;
      try { this.layer.setPointerCapture(e.pointerId); } catch { /* Finger schon weg */ }
      this.pinchPos.x = e.clientX;
      this.pinchPos.y = e.clientY;
      this.pinchDist = Math.hypot(e.clientX - this.lastLook.x, e.clientY - this.lastLook.y);
    } else if (isJoySide && this.joyId === null) {
      this.joyId = e.pointerId;
      try { this.layer.setPointerCapture(e.pointerId); } catch { /* Finger schon weg */ }
      this.placeBase(e.clientX, e.clientY);
      this.placeKnob(0, 0);
      this.base.classList.add('active');
    } else if (!isJoySide && this.lookId === null) {
      this.lookId = e.pointerId;
      try { this.layer.setPointerCapture(e.pointerId); } catch { /* Finger schon weg */ }
      this.lastLook.x = e.clientX;
      this.lastLook.y = e.clientY;
    }
  }

  onMove(e) {
    if (e.pointerId === this.joyId) {
      let dx = e.clientX - this.joyCenter.x;
      let dy = e.clientY - this.joyCenter.y;
      const len = Math.hypot(dx, dy);
      const R = this.joyRadius;
      if (len > R) {
        dx *= R / len;
        dy *= R / len;
      }
      this.placeKnob(dx, dy);
      let mx = dx / R;
      let my = dy / R;
      const mag = Math.hypot(mx, my);
      if (mag < DEAD_ZONE) { mx = 0; my = 0; }
      this.move.x = mx;
      this.move.y = my;
    } else if (e.pointerId === this.lookId || e.pointerId === this.pinchId) {
      if (this.pinchId === null) {
        this.look.x += e.clientX - this.lastLook.x;
        this.look.y += e.clientY - this.lastLook.y;
      }
      const p = e.pointerId === this.lookId ? this.lastLook : this.pinchPos;
      p.x = e.clientX;
      p.y = e.clientY;
      if (this.pinchId !== null) {
        const d = Math.hypot(this.pinchPos.x - this.lastLook.x, this.pinchPos.y - this.lastLook.y);
        if (d > 20 && this.pinchDist > 20) this.zoom *= this.pinchDist / d; // auseinander = näher heran
        this.pinchDist = d;
      }
    }
  }

  onUp(e) {
    if (e.pointerId === this.joyId) {
      this.joyId = null;
      this.move.x = 0;
      this.move.y = 0;
      this.placeKnob(0, 0);
      this.placeBase(this.rest.x, this.rest.y);
      this.base.classList.remove('active');
    } else if (e.pointerId === this.pinchId) {
      this.pinchId = null;
    } else if (e.pointerId === this.lookId) {
      this.lookId = null;
      if (this.pinchId !== null) {
        // der zweite Finger bleibt liegen und dreht ab jetzt die Kamera
        this.lookId = this.pinchId;
        this.lastLook.x = this.pinchPos.x;
        this.lastLook.y = this.pinchPos.y;
        this.pinchId = null;
      }
    }
  }

  /** Alle laufenden Eingaben loslassen (z. B. beim Öffnen des Menüs). */
  reset() {
    this.joyId = null;
    this.lookId = null;
    this.pinchId = null;
    this.zoom = 1;
    this.move.x = this.move.y = 0;
    this.look.x = this.look.y = 0;
    this.jumpQueued = false;
    this.keys.clear();
    this.placeKnob(0, 0);
    this.placeBase(this.rest.x, this.rest.y);
    this.base.classList.remove('active');
    for (const r of this.holdResets) r();
  }

  /** Liefert den Eingabezustand für diesen Frame und setzt einmalige Eingaben zurück. */
  read() {
    let mx = this.move.x;
    let my = this.move.y;

    const k = this.keys;
    const kx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    const ky = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    if (kx || ky) {
      const len = Math.hypot(kx, ky);
      mx = kx / len;
      my = ky / len;
    }

    const moving = Math.hypot(mx, my) > 0;
    // Sprint-Toggle geht aus, sobald man stehen bleibt
    if (!moving && this.sprintToggle && this.joyId === null) {
      this.sprintToggle = false;
      this.sprintBtn.classList.remove('on');
    }

    const input = {
      moveX: mx,
      moveY: my,
      lookX: this.look.x * LOOK_SENS,
      lookY: this.look.y * LOOK_SENS,
      zoom: this.zoom,
      jump: this.jumpQueued,
      // Fahren: Buttons oder Tastatur (W/S/A/D, Pfeiltasten)
      gas: this.hold.gas || k.has('KeyW') || k.has('ArrowUp'),
      brake: this.hold.brake || k.has('KeyS') || k.has('ArrowDown'),
      launch: this.hold.launch || (this.driveMode && k.has('KeyL')),
      steer: (this.hold.right || k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (this.hold.left || k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0),
      handbrake: this.hbPointers.size > 0 || (this.driveMode && k.has('Space')),
      throttleAxis: this.sliders.throttle,  // null = Regler nicht berührt
      steerAxis: this.sliders.steer === null ? null : Math.sign(this.sliders.steer) * Math.abs(this.sliders.steer) ** 1.35,
      sprint: this.sprintToggle || k.has('ShiftLeft') || k.has('ShiftRight'),
    };
    this.look.x = 0;
    this.look.y = 0;
    this.zoom = 1;
    this.jumpQueued = false;
    return input;
  }
}
