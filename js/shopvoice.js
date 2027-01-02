// Stimmen der drei Mechaniker (halls.js): je Werkstatt eine Tondatei mit allen Sätzen hintereinander,
// geladen erst, wenn man sich mit dem Auto nähert. Tabelle: Satz, Beginn und Länge in Sekunden.
// (Erzeugt mit der freien Sprachsynthese Kokoro, Apache-2.0 – siehe NOTIZEN.md.)

export const VOICES = {
  city: {
    name: "Mira", file: 'audio/shop-city.mp3',
    lines: {
      first: [["Hey, first time here? I'm Mira. Welcome to the shop!", 0.1, 2.94], ["Oh, a new face! I'm Mira. Let's see what you brought me.", 3.34, 3.03]],
      back: [["Welcome back! What are we doing today?", 6.68, 2.07], ["Hey, there you are! Ready for something new?", 9.05, 2.24], ["Good to see you again! Let's make her even better.", 11.59, 2.58], ["Back already? I like it. What can I do for you?", 14.46, 2.47]],
      damaged: [["Ouch. That looks like it hurt. Let me fix that first.", 17.24, 2.83], ["Welcome back! Hm, somebody had a rough day. Want me to repair it?", 20.37, 4.09], ["Okay, we should take care of those dents first.", 24.77, 2.38]],
      wreck: [["Wow. Did you drive that, or did you drop it? Let's repair it first.", 27.45, 3.75], ["Oh no. What happened here? Don't worry, I can fix it.", 31.5, 2.88]],
      stolen: [["Nice ride. I won't ask where you got it.", 34.68, 2.33], ["That's not your car, is it? I can take it off your hands.", 37.31, 2.92]],
      night: [["Working late, huh? Me too. What can I do for you?", 40.53, 2.67], ["Welcome back, night owl. What do you need?", 43.5, 2.29]],
      work: [["Stand back. This won't take long.", 46.09, 1.95], ["Alright, let's get to work!", 48.34, 1.41], ["On it!", 50.06, 0.57]],
      repaired: [["There you go. Good as new!", 50.93, 1.5], ["All fixed. Try to keep it that way, okay?", 52.73, 2.28]],
      power: [["Done! You are going to feel that one.", 55.31, 1.77], ["Installed and tested. Go easy on the gas at first.", 57.38, 3.13]],
      style: [["Oh, that looks so good!", 60.81, 1.27], ["Now that is what I call style.", 62.38, 1.57]],
      armor: [["Now she can take a hit. Please don't test it right away.", 73.53, 2.92], ["Reinforced from front to back. She's tough now.", 76.75, 2.63]],
      insured: [["All signed. You are fully covered now.", 79.69, 2.12]],
      sold: [["Deal! Pleasure doing business with you.", 64.26, 1.98]],
      broke: [["Sorry, that's a little over your budget.", 66.53, 1.97]],
      bye: [["Drive safe! And come back soon.", 68.8, 1.82], ["See you around!", 70.92, 0.91], ["Take care out there!", 72.13, 1.1]],
    },
  },
  airfield: {
    name: "Graham", file: 'audio/shop-airfield.mp3',
    lines: {
      first: [["Good day! I'm Graham, chief engineer here. Welcome to the hangar.", 0.1, 4.03], ["Ah, a new customer! Graham is the name. Do come in.", 4.43, 3.71]],
      back: [["Welcome back! What can I do for you today?", 8.44, 2.68], ["Ah, good to see you again. The bay is all yours.", 11.43, 3.14], ["Welcome back, my friend. What shall we improve today?", 14.87, 3.4], ["Right on schedule! What are we working on?", 18.56, 2.46]],
      damaged: [["Welcome back. I see we have some damage. Shall I repair it?", 21.33, 3.85], ["Hm. That was not a perfect landing, was it? Let's fix it first.", 25.48, 4.39], ["Those panels are not up to standard. I would repair them first.", 30.17, 4.1]],
      wreck: [["Good heavens! What happened to this car? We should repair it at once.", 34.57, 4.01], ["Remarkable. It still drives. Let me put it back together.", 38.88, 3.71]],
      stolen: [["Hm, the papers don't match. I could buy it from you, quietly.", 42.89, 4.25], ["This one is not registered to you. I'll make you an offer.", 47.44, 3.65]],
      night: [["Good evening! The night shift is at your service.", 51.39, 2.96], ["Still up at this hour? Very well, let's begin.", 54.66, 3.14]],
      work: [["Please stand clear. Work in progress.", 58.1, 2.73], ["Right then. Tools at the ready!", 61.13, 1.98], ["This will only take a moment.", 63.41, 2.04]],
      repaired: [["Repair complete. Ready for take-off!", 65.75, 2.51], ["Every bolt checked twice. She's perfect again.", 68.56, 3.19]],
      power: [["Upgrade complete. The numbers look excellent.", 72.05, 2.92], ["Installed and calibrated. Mind the throttle!", 75.27, 3.2]],
      style: [["Very elegant, if I may say so.", 78.77, 2.47], ["A fine choice. It suits the car.", 81.55, 2.48]],
      armor: [["Structure reinforced. She'll shrug off a good knock now.", 97.0, 3.63], ["Extra plating fitted. Do try to avoid the walls anyway.", 100.93, 4.09]],
      insured: [["The paperwork is in order. You are fully insured.", 105.32, 3.36]],
      sold: [["Agreed. The money is on its way.", 84.33, 2.31]],
      broke: [["I'm afraid your account doesn't cover that.", 86.93, 2.86]],
      bye: [["Safe travels!", 90.09, 1.19], ["Cleared for departure. Goodbye!", 91.58, 2.28], ["Until next time. Drive carefully!", 94.16, 2.55]],
    },
  },
  gas: {
    name: "Earl", file: 'audio/shop-gas.mp3',
    lines: {
      first: [["Howdy! Name's Earl. Pull her right in.", 0.1, 2.31], ["Well, hello there, stranger. I'm Earl. Let's have a look at her.", 2.71, 3.72]],
      back: [["Welcome back, partner! What'll it be today?", 6.73, 2.64], ["Well, look who's back! Coffee's hot. What do you need?", 9.67, 3.33], ["Hey there! Good to see you again.", 13.29, 1.84], ["Welcome back! I was just thinking about that car of yours.", 15.43, 3.87]],
      damaged: [["Whoa, partner. Did you hit a cow? Let me patch her up.", 19.6, 3.36], ["Welcome back. She's looking a little rough. Want me to fix her?", 23.25, 3.61], ["I've seen worse. Not often, though. Let's fix her up.", 27.16, 3.25]],
      wreck: [["Holy smokes! What did you do to the poor thing?", 30.71, 3.02], ["Well, that's a whole lot of broken. Good thing you came to Earl.", 34.03, 3.83]],
      stolen: [["That ain't your car, is it? Don't worry, I didn't see a thing.", 38.16, 3.53], ["Hot wheels, huh? I'll give you cash for it. No questions.", 41.99, 3.75]],
      night: [["Can't sleep either, huh? Come on in.", 46.04, 2.2], ["Evening, partner. Light's always on at Earl's.", 48.54, 3.21]],
      work: [["Hold my coffee.", 52.05, 1.29], ["Stand back, partner. Sparks are gonna fly.", 53.64, 3.03], ["Alright, let's do this the old way.", 56.96, 2.1]],
      repaired: [["There! Good as new. Well, almost.", 59.37, 2.18], ["All patched up. Runs like a dream again.", 61.85, 2.92]],
      power: [["Hoo, listen to that! She's got some kick now.", 65.07, 2.93], ["Done! Hold on to your hat, partner.", 68.29, 2.11]],
      style: [["Well, ain't she pretty!", 70.71, 1.43], ["Now folks are gonna stare.", 72.44, 1.6]],
      armor: [["Built her up like a tank, partner.", 85.65, 1.88], ["She can take a beating now. Still, watch out for the cows.", 87.83, 4.07]],
      insured: [["Sign here, and here. Now you're covered, whatever happens.", 92.2, 3.62]],
      sold: [["Deal. I never saw you, you never saw me.", 74.34, 2.7]],
      broke: [["Sorry, partner. That's more than you've got.", 77.35, 2.56]],
      bye: [["Take it easy, partner!", 80.21, 1.59], ["Drive safe now, you hear?", 82.1, 1.62], ["Come back anytime!", 84.02, 1.33]],
    },
  },
};

export class ShopVoice {
  /** audio: EngineAudio (Audio-Kontext), volume(): 0..1 */
  constructor(audio, volume) {
    this.audio = audio;
    this.volume = volume;
    this.raw = {};      // geladene Dateien (noch gepackt)
    this.buffers = {};  // entpackt
    this.last = {};     // zuletzt gesagter Satz je Art (nicht zweimal hintereinander dasselbe)
    this.src = null;
    this.until = 0;     // Zeit (s, eigene Uhr), bis zu der gesprochen wird
    this.t = 0;
    this.line = null;
  }

  /** Datei holen (beim Heranfahren) und entpacken, sobald der Ton läuft. */
  load(id) {
    const V = VOICES[id];
    if (!V || this.raw[id]) return this.raw[id];
    this.raw[id] = fetch(V.file).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => { this.raw[id] = Promise.resolve(b); return this.decode(id, b); }).catch(() => { delete this.raw[id]; });
    return this.raw[id];
  }

  decode(id, bytes) {
    const ctx = this.audio.ctx;
    if (!ctx || this.buffers[id] || !bytes) return;
    // (decodeAudioData verbraucht den Puffer – mit einer Kopie arbeiten; alte iOS-Versionen kennen nur Rückruffunktionen)
    const copy = bytes.slice(0);
    try { ctx.decodeAudioData(copy, (buf) => { this.buffers[id] = buf; }, () => {}); } catch { /* ohne Ton: der Untertitel bleibt */ }
  }

  /** Beim Verlassen: Speicher frei (entpackt sind es einige MB). */
  release(id) {
    delete this.buffers[id];
  }

  /** Satz der Art key sagen. Gibt { text, dur } zurück (auch ohne Ton – für den Untertitel). */
  say(id, key) {
    const V = VOICES[id];
    const list = V?.lines[key];
    if (!list) return null;
    let i = (Math.random() * list.length) | 0;
    if (list.length > 1 && i === this.last[id + key]) i = (i + 1) % list.length;
    this.last[id + key] = i;
    const [text, start, dur] = list[i];
    this.stop();
    this.line = { name: V.name, text, dur, key };
    this.until = this.t + dur + 0.15;
    const ctx = this.audio.ctx;
    const vol = this.volume();
    if (this.buffers[id] && ctx && ctx.state === 'running' && !this.audio.paused && vol > 0) {
      const s = ctx.createBufferSource();
      s.buffer = this.buffers[id];
      const g = ctx.createGain();
      g.gain.value = vol;
      s.connect(g).connect(ctx.destination);
      s.start(ctx.currentTime + 0.03, Math.max(0, start - 0.02), dur + 0.12);
      this.src = s;
      this.gain = g;
    } else if (this.raw[id]?.then) this.raw[id].then((b) => this.decode(id, b));
    return this.line;
  }

  stop() {
    if (this.src) { try { this.src.stop(); } catch { /* schon zu Ende */ } this.src = null; }
    this.until = 0;
    this.line = null;
  }

  get talking() { return this.t < this.until; }

  update(dt) {
    this.t += dt;
    if (this.line && !this.talking) this.line = null;
  }
}
