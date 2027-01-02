// Embleme als kantige Platten: Zeichnung um (0,0), y nach unten, etwa -200..200
let nr = 0;
const misch = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const ton = (P, t) => { t = Math.max(0, Math.min(1, t)); const n = P.length - 1, i = Math.min(n - 1, Math.floor(t * n)); return `rgb(${misch(P[i], P[i + 1], t * n - i)})`; };
const PAL = {
  eis:    [[14, 20, 28], [52, 68, 86], [122, 146, 168], [196, 214, 228], [250, 253, 255]],
  bronze: [[34, 16, 6], [104, 54, 20], [176, 108, 50], [226, 172, 104], [255, 232, 190]],
  gold:   [[44, 30, 10], [122, 90, 36], [190, 150, 78], [232, 204, 140], [255, 246, 214]],
  see:    [[4, 26, 32], [8, 66, 78], [20, 122, 134], [84, 188, 190], [206, 246, 240]],
  rot:    [[40, 2, 6], [116, 8, 16], [188, 22, 28], [234, 66, 54], [255, 170, 140]],
  stahl:  [[16, 17, 20], [58, 61, 68], [128, 132, 140], [204, 207, 212], [255, 255, 255]],
  schwarz:[[3, 4, 6], [9, 11, 14], [18, 21, 26], [34, 38, 45], [62, 68, 78]],
  glut:   [[60, 14, 2], [170, 56, 6], [242, 122, 24], [255, 196, 96], [255, 248, 226]],
};
const pfad = P => typeof P === 'string' ? P : 'M' + P.map(p => p.join(' ')).join('L') + 'Z';
const spiegel = P => typeof P === 'string'
  ? P.replace(/(-?[\d.]+) (-?[\d.]+)/g, (m, x, y) => `${-x} ${y}`) : P.map(([x, y]) => [-x, y]);
// Platte: t = Helligkeit 0..1, d = Verlauf, fuge = dunkle Trennlinie
function platte(P, pal, t, o = {}) {
  const id = 'g' + (++nr), d = o.d ?? 0.22, w = o.w ?? [0, 0, 0, 1];
  return `<linearGradient id="${id}" x1="${w[0]}" y1="${w[1]}" x2="${w[2]}" y2="${w[3]}"><stop offset="0" stop-color="${ton(PAL[pal], t + d)}"/><stop offset="1" stop-color="${ton(PAL[pal], t - d)}"/></linearGradient>` +
    `<path d="${pfad(P)}" fill="url(#${id})" stroke="${o.rand ?? '#06080b'}" stroke-width="${o.fuge ?? 4}" stroke-linejoin="miter" stroke-miterlimit="3"/>` +
    (o.glanz === 0 ? '' : `<path d="${pfad(P)}" fill="none" stroke="${ton(PAL[pal], t + 0.4)}" stroke-opacity="${o.glanz ?? 0.35}" stroke-width="1"/>`);
}
// beide Hälften: rechts etwas dunkler, Licht kommt von links oben
const beide = (P, pal, t, o = {}) => platte(spiegel(P), pal, t + 0.07, { ...o, w: o.w && [1 - o.w[0], o.w[1], 1 - o.w[2], o.w[3]] }) + platte(P, pal, t - 0.07, o);

const EMBLEM = {
  varghen() {
    let s = '';
    s += beide([[30, -90], [88, -186], [72, -84]], 'eis', .62) + beide([[88, -186], [128, -50], [72, -84]], 'eis', .36);
    s += beide([[62, -98], [86, -148], [98, -82], [74, -92]], 'schwarz', .25, { glanz: 0, fuge: 1 });
    s += beide([[72, -84], [128, -50], [152, 24], [112, 6], [88, -40]], 'eis', .44);
    s += beide([[0, -66], [30, -90], [72, -84], [88, -40], [30, -14], [0, -40]], 'eis', .60);
    s += beide([[88, -40], [112, 6], [152, 24], [136, 40], [142, 84], [106, 58], [74, 8]], 'eis', .74, { w: [0, 0, 1, 1] });
    s += beide([[74, 8], [106, 58], [142, 84], [116, 92], [112, 128], [78, 100], [44, 22]], 'eis', .56, { w: [0, 0, 1, 1] });
    s += beide([[44, 22], [78, 100], [112, 128], [70, 128], [44, 172], [40, 118], [24, 78], [20, 6]], 'eis', .40, { w: [0, 0, 1, 1] });
    s += beide([[0, -40], [30, -14], [20, 6], [28, 96], [0, 104]], 'eis', .86);
    s += beide([[28, 96], [40, 118], [44, 172], [16, 142], [18, 122]], 'eis', .50);
    s += beide([[0, 146], [14, 142], [32, 164], [0, 200]], 'eis', .66);
    s += beide([[0, 104], [28, 96], [18, 122], [0, 134]], 'schwarz', .4, { glanz: .5 });
    s += beide([[26, -10], [86, -42], [72, -6], [46, 10]], 'schwarz', .1, { glanz: 0 });
    s += beide([[42, -8], [74, -28], [66, -10], [52, 0]], 'glut', .72, { fuge: 0, glanz: 0 });
    return s;
  },
  marvento() {
    // Manta von oben: zwei weite Schwingen, langer Schweif
    const vorn = 'M0 -58 L22 -70 L36 -112 L48 -76 C96 -66 160 -78 214 -128 C196 -70 170 -34 132 -8 C92 -30 46 -34 0 -8 Z';
    const mitte = 'M0 -8 C46 -34 92 -30 132 -8 C104 14 78 24 60 52 C44 34 22 28 0 34 Z';
    const hinten = 'M0 34 C22 28 44 34 60 52 C42 66 26 82 17 104 L0 94 Z';
    const L = (p, pal, t, o) => platte(spiegel(p), pal, t + .06, o) + platte(p, pal, t - .06, o);
    let s = L(vorn, 'see', .66, { d: .26 }) + L(mitte, 'see', .40, { d: .2 }) + L(hinten, 'see', .24, { d: .14 });
    s += beide([[0, -58], [16, -20], [12, 60], [0, 104]], 'bronze', .70);
    s += beide([[0, 100], [9, 90], [5, 140], [0, 204]], 'bronze', .52);
    s += beide([[22, -70], [36, -112], [48, -76], [34, -62]], 'bronze', .62);
    for (const [x, y] of [[36, 6], [54, 2], [72, 0]]) s += beide([[x, y], [x + 7, y - 1], [x + 3, y + 18], [x - 3, y + 19]], 'schwarz', .2, { glanz: 0, fuge: 0 });
    return s;
  },
  noctara() {
    const id = 'n' + (++nr); let s = '';
    s += `<defs><radialGradient id="${id}a"><stop offset=".80" stop-color="#ff9a3c" stop-opacity=".60"/><stop offset=".88" stop-color="#ff7a1c" stop-opacity=".20"/><stop offset="1" stop-color="#ff7a1c" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}b" x1=".95" y1=".05" x2=".1" y2=".95"><stop offset="0" stop-color="#fffaf0"/><stop offset=".22" stop-color="#ffd08a"/><stop offset=".6" stop-color="#e2701c"/><stop offset="1" stop-color="#6a2206"/></linearGradient>
      <radialGradient id="${id}c" cx=".32" cy=".72" r=".95"><stop offset="0" stop-color="#232933"/><stop offset=".6" stop-color="#0b0e13"/><stop offset="1" stop-color="#040507"/></radialGradient></defs>`;
    s += `<circle cx="8" cy="-8" r="212" fill="url(#${id}a)" class="schein"/>`;
    s += `<circle r="176" fill="url(#${id}b)"/><circle cx="-12" cy="12" r="156" fill="url(#${id}c)" stroke="#040507" stroke-width="3"/>`;
    // Klingen-N, das die Scheibe schneidet
    s += platte([[-74, 96], [-58, -92], [-40, -58], [-52, 78]], 'glut', .62, { d: .3 });
    s += platte([[-58, -92], [52, 74], [58, 110], [-46, -44]], 'glut', .86, { d: .16 });
    s += platte([[58, 110], [40, 58], [54, -76], [78, -110]], 'glut', .52, { d: .3 });
    return s;
  },
  valmorin() {
    // Zwei aufgestellte Schwingen bilden das V, darüber ein Stein
    let s = '';
    const F = [[176, 66, 70, 184, 142, 142, .34], [182, 6, 86, 160, 160, 88, .46], [168, -62, 78, 138, 156, 50, .56], [138, -124, 62, 122, 132, 26, .68], [92, -182, 42, 112, 96, 16, .84]];
    F.forEach(([tx, ty, ax, ay, bx, by, t], i) => {
      const p = `M0 ${196 - i * 5} C${ax} ${ay} ${bx} ${by} ${tx} ${ty} C${tx * .70} ${ty * .3 + 46} ${tx * .30} 96 0 ${150 - i * 6} Z`;
      s += platte(spiegel(p), 'gold', t + .05, { fuge: 4, d: .2, w: [1, 0, 0, 1] }) + platte(p, 'gold', t - .07, { fuge: 4, d: .2, w: [0, 0, 1, 1] });
    });
    s += beide([[0, -150], [30, -92], [0, -8]], 'eis', .72, { d: .3 }) + beide([[0, -150], [30, -92], [0, -76]], 'eis', .92, { d: .1, fuge: 2 });
    return s;
  },
  raiken() {
    // Helm eines Samurai mit Klingenhörnern
    let s = '';
    s += beide([[74, -30], [146, -66], [166, 0], [104, 12]], 'rot', .46) + beide([[100, 14], [162, 6], [152, 56], [98, 56]], 'rot', .38) + beide([[96, 60], [148, 62], [128, 112], [86, 100]], 'rot', .30) + beide([[82, 106], [120, 118], [92, 164], [62, 146]], 'rot', .22);
    s += beide([[0, -14], [70, 0], [100, 14], [92, 100], [52, 152], [0, 172]], 'schwarz', .22, { glanz: 0 });
    s += beide([[0, -132], [44, -118], [78, -78], [84, -26], [36, -34], [0, -40]], 'stahl', .44, { d: .3 });
    s += beide([[0, -40], [84, -26], [112, 14], [62, 0], [0, -12]], 'stahl', .70);
    s += beide([[22, 12], [80, 6], [70, 32], [34, 34]], 'schwarz', 0, { glanz: 0 }) + beide([[30, 24], [74, 12], [66, 28], [40, 32]], 'glut', .74, { fuge: 0, glanz: 0 });
    s += beide([[0, 14], [14, 40], [22, 64], [0, 72]], 'rot', .62);
    s += beide([[26, 52], [84, 40], [82, 96], [54, 134], [40, 92], [24, 78]], 'rot', .54) + beide([[0, 118], [36, 104], [48, 142], [0, 170]], 'rot', .40);
    s += beide([[0, 84], [22, 84], [36, 100], [0, 112]], 'schwarz', 0, { glanz: 0, fuge: 1 }) + beide([[14, 86], [24, 87], [20, 106]], 'stahl', .86, { fuge: 0, glanz: 0 });
    s += beide([[12, -58], [40, -78], [96, -112], [138, -206], [146, -118], [98, -66], [48, -48], [16, -30]], 'gold', .66, { d: .26 }) + beide([[40, -78], [96, -112], [138, -206], [120, -120], [72, -76]], 'gold', .88, { fuge: 2 });
    s += beide([[0, -96], [22, -54], [0, -14]], 'gold', .76);
    return s;
  },
};
module.exports = { EMBLEM, PAL, platte, beide, spiegel };
