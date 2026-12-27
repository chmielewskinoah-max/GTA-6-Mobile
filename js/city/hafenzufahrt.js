import { polyCollider } from '../polybox.js';
import { rgb } from './builder.js';
import { FARBE } from './hafenteile.js';
import { aufDreiecken, kaiGrund } from './hafenplan.js';
import { CURB } from './plan.js';
import { mulberry32 } from '../textures.js';
import { gruenKit, steinKit } from './suedufer.js';

// Nordrand des Hafens: Zufahrt von der Strandpromenade mit Hafenschild, Grünstreifen am Gehweg und
// Sitzplätze am Nordkai. Umriss: NORDRAND, ZUFAHRT und NORDKAI in streets.js, Linien am Boden: hafenboden.js.

export function buildEntry(kit, T, Y) {
  const { B, H, rnd, tone, colliders, live, out } = kit;
  const kai = aufDreiecken((x, z) => kaiGrund(H, x, z) + CURB);
  const { busch, beet } = gruenKit(kit, T);
  const nah = { key: 'hDH' };

  // ---------- Bordstein an den Enden des Gehwegs links und rechts der Zufahrt
  for (const [a, b, s] of [[[601.17, 268.08], [600.52, 271.63], 1], [[617.18, 269.83], [618.86, 273.02], -1]]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; const y = H(a[0], a[1]);
    const m = [(a[0] + b[0]) / 2 - u[1] * -0.07 * s, (a[1] + b[1]) / 2 + u[0] * -0.07 * s]; B.at(m[0], m[1]);
    T.block('kai', m[0], m[1], u[0], u[1], l, 0.18, y - 0.4, y + CURB + 0.012, FARBE.kante);
  }

  // ---------- Grünstreifen entlang der Strandpromenade
  const A = [545.9, 261.6]; const U = [0.9835, 0.181]; const p = (s, o) => [A[0] + U[0] * s - U[1] * o, A[1] + U[1] * s + U[0] * o];
  for (const [s0, s1] of [[2, 14.5], [17.5, 45.5]]) {
    const Q = []; const n = Math.ceil((s1 - s0) / 5);
    for (let i = 0; i <= n; i++) Q.push(p(s0 + ((s1 - s0) * i) / n, 1.5));
    for (let i = n; i >= 0; i--) Q.push(p(s0 + ((s1 - s0) * i) / n, 5.6));
    beet(Q);
    for (let s = s0 + 3; s < s1 - 1.5; s += 8.6) { const q = p(s + rnd(-0.5, 0.5), 3.2); out.sandTrees.push([q[0], q[1], rnd(0.72, 0.95), kai(q[0], q[1]) + 0.05]); }
    for (let s = s0 + 1.2; s < s1 - 0.8; s += rnd(1.8, 3.2)) { const q = p(s, rnd(4.4, 5)); busch(q[0], q[1], rnd(0.32, 0.55)); }
  }

  // ---------- Grüninsel östlich der Zufahrt mit dem Hafenschild
  const I = [[618.9, 275.2], [623.6, 271.6], [626.4, 271.4], [627.6, 273.6], [622.2, 280.2], [619.9, 280.3], [618.6, 278.4]];
  beet(I);
  for (const [x, z, r] of [[624.9, 272.8, 0.45], [626.1, 273.4, 0.36], [620.2, 278.9, 0.42], [621.7, 278.8, 0.5], [619.7, 276.6, 0.32], [623.6, 277, 0.34]]) busch(x, z, r);
  {
    // Schild steht schräg zur Kreuzung, beide Seiten beschriftet
    const c = [622.6, 275.4]; const n = [-0.77, -0.638]; const u = [-n[1], n[0]]; const y = kai(c[0], c[1]) + 0.02; B.at(c[0], c[1]);
    const q = (a, o) => [c[0] + u[0] * a + n[0] * o, c[1] + u[1] * a + n[1] * o];
    T.block('beton', c[0], c[1], u[0], u[1], 5.0, 0.7, y - 0.3, y + 0.5, tone(FARBE.beton, 0.95)); T.block('kai', c[0], c[1], u[0], u[1], 5.2, 0.86, y + 0.5, y + 0.6, FARBE.kante);
    for (const a of [-1.9, 1.9]) { const e = q(a, 0); T.block('stahl', e[0], e[1], u[0], u[1], 0.16, 0.16, y + 0.6, y + 2.5, FARBE.eisen); }
    T.block('stahl', c[0], c[1], u[0], u[1], 4.5, 0.14, y + 0.86, y + 2.42, rgb('#1d4f6e'), { bottom: true });
    for (const s of [1, -1]) { const e = q(0, s * 0.082); T.decal('einfahrt', [e[0], y + 1.64, e[1]], [-u[0] * s, 0, -u[1] * s], [0, 1, 0], 4.3, 1.5); }
    for (const a of [-1.3, 1.3]) for (const s of [1, -1]) { const e = q(a, s * 0.3); T.block('stahl', e[0], e[1], u[0], u[1], 0.22, 0.14, y + 0.6, y + 0.72, FARBE.schwarz, nah); } // Strahler
    colliders.push(polyCollider([q(-2.5, -0.4), q(2.5, -0.4), q(2.5, 0.4), q(-2.5, 0.4)], y - 1, y + 2.45, { cam: false }));
    live.pools.push([...(() => { const e = q(0, 1.6); return [e[0], e[1]]; })(), 6, y]);
  }

  // ---------- Nordkai: Bänke mit Blick aufs Meer, Blumenkübel, Abfalleimer, Fahrräder
  for (const z of [257.6, 261.6]) live.props.push(['bench', 645.4, z, Math.PI / 2, kai(645.4, z)]);
  live.props.push(['bench', 638.8, 267, 0.38, kai(638.8, 267)], ['trash', 645.6, 259.6, Math.PI / 2, kai(645.6, 259.6)], ['raeder', 632.4, 259.8, Math.PI / 2, kai(632.4, 259.8)]);
  for (const [x, z] of [[640.6, 256.2], [636.2, 256], [614.6, 284.6]]) live.props.push(['kuebel', x, z, 0, kai(x, z)]);
  // ---------- Steinwurf an der Flussmündung: Am Ende der Promenade fällt der Strand steil ins Wasser
  {
    const R = mulberry32(4711); const eigen = (a, b) => a + (b - a) * R();
    const stein = steinKit({ ...kit, rnd: eigen, pick: (L) => L[(R() * L.length) | 0] }, T, () => 0);
    for (let x = 646.5; x < 653; x += eigen(0.9, 1.3)) { // oben auf der Kante
      stein(x, 227.15 + eigen(-0.2, 0.2), eigen(0.6, 0.9), { h: Math.max(-4.3, -0.5 - Math.max(0, x - 647.4) * 1.05), tief: 0.42 });
    }
    for (const [z0, h, x0] of [[228.7, -3.3, 646.2], [229.5, -4.15, 645.6], [230.5, -4.5, 646.4]]) for (let x = x0; x < 653.4; x += eigen(1.1, 1.6)) { // am Wasser
      stein(x, z0 + eigen(-0.25, 0.25), eigen(0.8, 1.2), { h: h - Math.max(0, x - 650) * 0.25, tief: 0.4, key: 'hH' });
    }
  }
  void Y;
}
