import { KLEID, Ortsleben } from './ortsleben.js';
import { KASSE, LEITSTAND } from './liftraeume.js';
import { LIFT_TYPES } from './lifts.js';

// Personal der Gondelbahn: je eine Person im Leitstand (Tal und Berg), zwei an der Kasse in der Talstation.
// Alle sitzen fest an ihrem Platz, rund um die Uhr, und erscheinen erst, wenn der Spieler in die Nähe kommt.

const NAH = 95; // so weit von einer Station entfernt wird sie besetzt

const LOOK = () => {
  const { hose, st, haar, m, f } = KLEID;
  const R = '#9a2a33'; // Dienstkleidung: rot mit dunkler Hose
  const D = '#2b3038';
  const jacke = { type: 'longsleeve', color: R, color2: R };
  return {
    wart: () => m({ height: 1.0, skin: '#d9a47c', hair: haar('short', '#6e6862'), beard: { style: 'short', color: '#6e6862' }, top: jacke, bottom: hose(D), extras: { cap: D } }),
    wartin: () => f({ height: 0.97, skin: '#c98f66', hair: haar('ponytail', '#3a2417'), top: jacke, bottom: hose(D) }),
    kasse1: () => f({ height: 0.96, skin: '#e0b08a', hair: haar('bun', '#a5622c'), top: { type: 'blouse', color: R, color2: '#f0ece2' }, bottom: hose(D), shoes: st('#3a2f28') }),
    kasse2: () => m({ height: 0.99, skin: '#8d5a3a', hair: haar('buzz', '#1b120c'), top: jacke, bottom: hose(D) }),
  };
};

/** Plätze aus den Stationsmaßen in Weltkoordinaten */
function plaetze(sys) {
  const L = sys?.byKey.gondola;
  if (!L) return [];
  const T = LIFT_TYPES.gondola;
  const ort = (end, lx, lz, blick, y, o) => {
    const p = L.toWorld(end, lx, lz, {});
    const v = L.toWorld(end, lx + Math.sin(blick), lz + Math.cos(blick), {});
    return { lx, lz, x: p.x, z: p.z, y: L.frames[end].y + y, h: Math.atan2(v.x - p.x, v.z - p.z), end, art: 'sit', fn: 'tippen', bleibt: 1, wichtig: 1, nass: 1, von: 0, bis: 24, hin: NAH, ...o };
  };
  const S = LEITSTAND;
  const E = 0.25;
  const B = -T.deck + 0.12;
  const back = -8.6;
  return [
    ort(0, ...S.sitz, S.blick, E + S.boden, { wer: 'wart' }),
    ort(1, ...S.sitz, S.blick, E + S.boden, { wer: 'wartin' }),
    ort(0, KASSE.x, back + KASSE.tief, Math.PI, B + KASSE.boden, { wer: 'kasse1', kasse: true }),
    ort(0, -KASSE.x, back + KASSE.tief, Math.PI, B + KASSE.boden, { wer: 'kasse2', kasse: true }),
  ];
}

export class LiftLeben extends Ortsleben {
  constructor(teile) {
    super(teile, { orte: plaetze(teile.world.ski?.liftSys), look: LOOK, Y: 0 });
    this.L = teile.world.ski?.liftSys?.byKey.gondola;
    this.q = {};
  }

  update(dt) {
    const c = this.camera.position;
    let d = Infinity;
    if (!this.world.rooms.inside?.detached) for (const o of this.orte) d = Math.min(d, Math.hypot(o.x - c.x, o.z - c.z));
    if (d < 260) this.vorbau();
    const nah = d < NAH + 25;
    if (nah !== this.da) {
      this.da = nah;
      this.neu = 0;
      if (!nah) for (const o of this.orte) if (o.npc) this.raeume(o, true);
    }
    if (!nah) return;
    this.t += dt;
    this.neu += dt;
    this.tick -= dt;
    if (this.tick <= 0) { this.tick = 0.5; this.plaetze(this.player.position, this.camera); }
    this.figuren(dt, this.player.position);
    // Nur zeichnen, wer zu sehen sein kann: die Kasse von der Eingangshalle aus, den Leitstand aus der Nähe
    for (const o of this.orte) {
      if (!o.npc) continue;
      const q = this.L.toLocal(o.end, c.x, c.z, this.q);
      o.npc.obj.visible = Math.hypot(o.x - c.x, o.z - c.z) < (o.kasse ? 45 : 38) && (!o.kasse || q.z < o.lz - 0.5);
    }
  }
}
