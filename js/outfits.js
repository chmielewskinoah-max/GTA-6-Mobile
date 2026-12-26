import { LUCAS, buildTemplate } from './character.js';

// Outfits der Spielfigur (Kleiderschrank in der Wohnung). Die Form bleibt gleich, nur die Farben
// wechseln: das Modell trägt seine Farben als Vertexfarben, die hier ausgetauscht werden.

const LS = 'opencity.outfit.v1';
const mk = (name, shirt, jacket, dark, jeans, shoes, sole, pack, packDark) => ({ name, shirt, jacket, dark, jeans, shoes, sole, pack, packDark });
export const OUTFITS = [
  { name: 'Klassisch' },
  mk('Nachtschwarz', '#1d1f23', '#26292f', '#1a1c20', '#1e2229', '#17181b', '#0e0f11', '#202226', '#141518'),
  mk('Strandtag', '#f2efe6', '#5fa8b8', '#3f8696', '#c9b48c', '#e9e4d8', '#c9c2b2', '#d97b4a', '#a8582f'),
  mk('Rennfahrer', '#f0f0ee', '#b7262b', '#7e1a1f', '#23262b', '#e8e8e6', '#b7262b', '#2a2c31', '#1a1b1e'),
  mk('Herbst', '#e8dcc4', '#a35a2c', '#7a4120', '#4a3a2c', '#5a3a24', '#2a1d14', '#59623c', '#3e4529'),
  mk('Winterblau', '#dfe6ee', '#2f5f96', '#214568', '#2c3442', '#4a4f57', '#23262b', '#c98b3a', '#8f6228'),
  mk('Büro', '#f4f2ec', '#3a4350', '#2a313b', '#2f343c', '#2a1c14', '#15100c', '#5a4636', '#3d2f24'),
  mk('Neon', '#17181b', '#d43f8d', '#9a2a66', '#1f2430', '#57e0d0', '#f2f2f2', '#2b2e44', '#1c1e2e'),
];

const specOf = (o) => (o.shirt ? {
  ...LUCAS,
  top: { ...LUCAS.top, color: o.shirt, jacket: o.jacket, jacketDark: o.dark },
  bottom: { ...LUCAS.bottom, color: o.jeans },
  shoes: { ...LUCAS.shoes, color: o.shoes, sole: o.sole },
  extras: { ...LUCAS.extras, backpack: { color: o.pack, dark: o.packDark } },
} : LUCAS);

export class Outfits {
  constructor(player) {
    this.player = player;
    this.i = 0;
    try { this.i = Math.max(0, OUTFITS.findIndex((o) => o.name === localStorage.getItem(LS))); } catch { /* privater Modus */ }
    if (this.i) this.apply();
  }

  apply() {
    const src = buildTemplate(specOf(OUTFITS[this.i])).geometry;
    const dst = this.player.rig.root.geometry;
    const a = src.attributes.color;
    const b = dst.attributes.color;
    if (a && b && a.array.length === b.array.length) {
      b.array.set(a.array);
      b.needsUpdate = true;
    }
    src.dispose();
  }

  next() {
    this.i = (this.i + 1) % OUTFITS.length;
    this.apply();
    try { localStorage.setItem(LS, OUTFITS[this.i].name); } catch { /* egal */ }
    return `${OUTFITS[this.i].name} (${this.i + 1}/${OUTFITS.length})`;
  }
}
