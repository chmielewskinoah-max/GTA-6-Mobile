// Drei weitere Fassungen des Mantas (Logo 2): A Klinge, B Medaillon, C Im Flug
const L = require('./logos.js'), { platte, beide, EMBLEM } = L;
const VAR = {
  a() { // Klinge: wenige, breite Platten, ganz in Bronze
    let s = '';
    s += beide([[0, 30], [30, 46], [76, 26], [36, 66], [13, 116], [0, 104]], 'bronze', .30);
    s += beide([[34, -14], [122, -32], [242, -134], [152, 6], [76, 26]], 'bronze', .46, { w: [0, 0, 1, 1] });
    s += beide([[0, -46], [34, -14], [76, 26], [30, 46], [0, 30]], 'bronze', .62);
    s += beide([[0, -46], [22, -62], [50, -58], [128, -70], [242, -134], [122, -32], [34, -14]], 'bronze', .84, { w: [0, 0, 1, 0] });
    s += beide([[21, -64], [40, -122], [52, -60], [36, -46]], 'eis', .80);
    s += beide([[0, 100], [11, 112], [5, 150], [0, 208]], 'eis', .72);
    return s;
  },
  b() { // Medaillon: runde Plakette, die Schwingen ragen über den Rand
    let s = `<defs><radialGradient id="mb1" cx=".5" cy=".28" r=".85"><stop offset="0" stop-color="#1d7f92"/><stop offset=".5" stop-color="#0b3f4e"/><stop offset="1" stop-color="#041a22"/></radialGradient>
      <linearGradient id="mb2" x1=".2" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#ffe6bd"/><stop offset=".35" stop-color="#c98a48"/><stop offset=".7" stop-color="#7c4418"/><stop offset="1" stop-color="#d99a58"/></linearGradient><clipPath id="mb3"><circle r="143"/></clipPath></defs>`;
    s += `<circle r="172" fill="#06080b"/><circle r="168" fill="url(#mb2)"/><circle r="150" fill="#06080b"/><circle r="146" fill="url(#mb1)"/><circle r="159" fill="none" stroke="#3a1d08" stroke-width="2.5" stroke-dasharray="3 9.49"/>`;
    s += `<g clip-path="url(#mb3)" fill="none" stroke="#5fc3c9" stroke-linecap="round">` + [[66, .5, 4], [88, .38, 3.6], [109, .27, 3.2], [128, .18, 2.8]].map(([y, o, w], i) => `<path stroke-opacity="${o}" stroke-width="${w}" d="M-170 ${y} q22 -15 44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0 t44 0" transform="translate(${i % 2 ? -22 : 0} 0)"/>`).join('') + '</g>';
    const vorn = 'M0 -52 L18 -62 L30 -98 L42 -68 C92 -60 160 -76 222 -136 C202 -62 168 -26 126 2 C90 -22 46 -28 0 -4 Z', hinten = 'M0 -4 C46 -28 90 -22 126 2 C92 26 48 44 18 92 L0 84 Z';
    const M = (p, pal, t, o) => platte(L.spiegel(p), pal, t + .06, o) + platte(p, pal, t - .06, o);
    s += M(hinten, 'stahl', .46, { d: .24 }) + M(vorn, 'stahl', .80, { d: .22 });
    s += beide([[0, -52], [13, -18], [10, 50], [0, 90]], 'bronze', .72) + beide([[0, 86], [9, 78], [5, 130], [0, 204]], 'bronze', .66);
    return s;
  },
  c() { // Im Flug: schräg von oben, eine Schwinge nah, eine fern, Schweif geschwungen
    const w = 27 * Math.PI / 180, dreh = (x, y) => [.86 * (x * Math.cos(w) - y * Math.sin(w)) - 8, .86 * (x * Math.sin(w) + y * Math.cos(w)) + 34];
    const T = (x, y) => { const [a, b] = x >= 0 ? [x * .74, y - .10 * x - .0008 * x * x] : [x * 1.02, y - .00035 * x * x]; return dreh(a, b); };
    const um = (p, sg = 1) => p.replace(/(-?[\d.]+) (-?[\d.]+)/g, (m, x, y) => T(sg * x, +y).map(v => v.toFixed(1)).join(' '));
    const vorn = 'M0 -58 L22 -70 L36 -114 L48 -76 C96 -66 170 -74 226 -112 C204 -56 172 -24 132 0 C92 -26 46 -34 0 -8 Z', mitte = 'M0 -8 C46 -34 92 -26 132 0 C104 20 78 28 60 54 C44 34 22 28 0 34 Z', hinten = 'M0 34 C22 28 44 34 60 54 C42 68 26 84 17 104 L0 96 Z';
    let s = '';
    s += platte(um('M-11 92 C-14 140 -44 168 -96 178 C-34 180 6 150 11 92 Z'), 'bronze', .56, { d: .3, w: [1, 0, 0, 0] });
    for (const [p, tn, tf] of [[hinten, .30, .16], [mitte, .50, .26], [vorn, .78, .44]]) s += platte(um(p, 1), 'see', tf, { d: .2, w: [0, 1, 1, 0] }) + platte(um(p, -1), 'see', tn, { d: .24, w: [1, 1, 0, 0] });
    for (const sg of [1, -1]) { s += platte(um('M0 -58 L14 -20 L11 58 L0 108 Z', sg), 'bronze', sg > 0 ? .52 : .82) + platte(um('M22 -70 L36 -114 L48 -76 L34 -62 Z', sg), 'bronze', sg > 0 ? .5 : .74);
      for (const [x, y] of [[36, 6], [54, 3], [72, 3]]) s += platte(um(`M${x} ${y} L${x + 7} ${y - 1} L${x + 3} ${y + 18} L${x - 3} ${y + 19} Z`, sg), 'schwarz', .2, { glanz: 0, fuge: 0 }); }
    return s;
  },
};
module.exports = { VAR };
