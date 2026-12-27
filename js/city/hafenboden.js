import { curve } from './graph.js';
import { FARBE } from './hafenteile.js';
import { CURB } from './plan.js';
import { aufDreiecken, CDZ, kaiEben, kaiGrund, TOR, ZAUN } from './hafenplan.js';

// Boden des Hafens: Kranschienen, Rinnen, Betonborde, Fahrspuren mit Pfeilen, Parkplätze, Sperrflächen,
// Aufschriften, Ölflecken und Reifenspuren. Der Belag selbst (Asphalt, Beton, Pflaster) kommt aus ground.js.
// Rechtsverkehr: Wer nach Süden (+z) fährt, hat die Fahrspur auf der Westseite.

export function buildYard(kit, T, Y) {
  const { B, H, rnd, tone, colliders } = kit;
  const GELB = tone(FARBE.gelb, 0.92); const WEISS = tone(FARBE.weiss, 0.95);

  // An der Rampe zur Hafenstraße folgen Linien und Bilder den Bodendreiecken, sonst ist alles eben
  const auf = aufDreiecken((x, z) => kaiGrund(H, x, z) + CURB);
  const schraeg = (x, z) => !kaiEben(x, z);
  /** Streifen von a nach b, w breit, y über dem Boden */
  const strip = (name, a, b, w, y, col, key = 'hB') => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const ux = (b[0] - a[0]) / l; const uz = (b[1] - a[1]) / l; const s = schraeg(a[0], a[1]) || schraeg(b[0], b[1]); const n = Math.ceil(l / (s ? 1 : 30));
    for (let i = 0; i < n; i++) {
      const p = [a[0] + (ux * l * i) / n, a[1] + (uz * l * i) / n]; const q = [a[0] + (ux * l * (i + 1)) / n, a[1] + (uz * l * (i + 1)) / n]; B.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      T.flat(name, [[p[0] + uz * w / 2, p[1] - ux * w / 2], [q[0] + uz * w / 2, q[1] - ux * w / 2], [q[0] - uz * w / 2, q[1] + ux * w / 2], [p[0] - uz * w / 2, p[1] + ux * w / 2]], s ? (r) => auf(r[0], r[1]) + y + 0.004 : Y + y, col, { key, turn: Math.abs(uz) > 0.5 });
    }
  };
  const linie = (a, b, col = WEISS, w = 0.12) => strip('beton', a, b, w, 0.015, col);
  /** gestrichelt: Strich und Lücke in Metern */
  const strich = (a, b, on = 3, off = 3, col = WEISS, w = 0.12) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (let s = 0; s < l - 0.4; s += on + off) { const e = Math.min(l, s + on); linie([a[0] + u[0] * s, a[1] + u[1] * s], [a[0] + u[0] * e, a[1] + u[1] * e], col, w); }
  };
  /** Bild flach auf dem Boden; rot = 0: oben im Bild zeigt nach −z */
  const flat = (name, x, z, rot, w, h, col = [1, 1, 1]) => { B.at(x, z); const c = Math.cos(rot); const s = Math.sin(rot); if (!schraeg(x, z)) { T.decal(name, [x, Y + 0.02, z], [c, 0, s], [s, 0, -c], w, h, col); return; }
    const g = (a, b) => (auf(x + a, z + b) - auf(x - a, z - b)) / 2; const k = Math.min(1.2, h / 2);
    T.decal(name, [x, auf(x, z) + 0.035, z], [c, g(c * 0.5, s * 0.5) / 0.5, s], [s, g(s * k, -c * k) / k, -c], w, h, col);
  };
  /** Fahrtrichtungspfeil: h = Richtung (0 = −z, π/2 = +x, π = +z, −π/2 = −x) */
  const pfeil = (x, z, h, art = 'G') => flat(`pfeil${art}`, x, z, h, art === 'G' ? 0.8 : 1.5, 3.4, FARBE.weiss);
  /** Sperrfläche: Rahmen und schräge Striche */
  const sperr = (x0, z0, x1, z1, col = GELB, d = 1.5) => {
    linie([x0, z0], [x1, z0], col); linie([x1, z0], [x1, z1], col); linie([x1, z1], [x0, z1], col); linie([x0, z1], [x0, z0], col);
    const w = x1 - x0; const h = z1 - z0;
    for (let s = d; s < w + h - 0.3; s += d) { const a = s < h ? [x0, z0 + s] : [x0 + s - h, z1]; const b = s < w ? [x0 + s, z0] : [x1, z0 + s - w]; linie(a, b, col, 0.1); }
  };
  /** Parkbuchten nebeneinander: Ecke, Zahl, Breite, Tiefe; quer = nebeneinander in z-Richtung */
  const buchten = (x, z, n, b, t, quer, col = WEISS) => { for (let i = 0; i <= n; i++) { if (quer) linie([x, z + i * b], [x + t, z + i * b], col); else linie([x + i * b, z], [x + i * b, z + t], col); } };

  // ---------------------------------------------------------- Kranschienen auf dem Containerpier
  for (const z of [396.5 + CDZ, 415 + CDZ]) {
    strip('beton', [610, z], [708, z], 0.9, 0.012, tone(FARBE.beton, 0.82));
    strip('stahl', [610, z], [708, z], 0.2, 0.018, FARBE.schwarz);
    strip('stahl', [610, z], [708, z], 0.075, 0.024, FARBE.zink);
    for (const x of [610, 708]) {
      B.at(x, z); const s = x < 640 ? 1 : -1;
      T.block('streif', x, z, 1, 0, 0.5, 0.7, Y, Y + 0.85, [1, 1, 1]); T.pipe('stahl', [x + s * 0.25, Y + 0.6, z], [x + s * 0.6, Y + 0.6, z], 0.15, 10, FARBE.gummi, { ends: true });
      colliders.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.36, maxZ: z + 0.36, minY: Y - 1, maxY: Y + 0.85, cam: false });
    }
  }
  // Schlitzrinnen vor den Kanten
  for (const [a, b] of [[[598.6, 303], [598.6, 516]], [[607, 488], [706, 488]], [[606, 317], [674, 317]], [[606, 382.6], [662, 382.6]], [[606, 415.4], [662, 415.4]]]) strip('rost', a, b, 0.3, 0.014, FARBE.zink);
  // Bord zwischen Asphalt und Beton, Übergang zum Pflaster des Fischerpiers
  for (const [a, b] of [[[592, 304], [592, 384]], [[592, 384], [660, 384]], [[660, 384], [660, 416]], [[660, 416], [592, 416]], [[592, 416], [592, 519.6]]]) strip('beton', a, b, 0.34, 0.013, FARBE.kante);
  strip('beton', [604, 300.6], [604, 327.6], 0.5, 0.012, FARBE.kante);
  for (const [a, b] of [[[620, 271.6], [620, 283.4]], [[620, 283.4], [597.2, 299.9]], [[592, 300], [592, 304]], [[592, 300], [603.6, 300]]]) strip('beton', a, b, 0.34, 0.013, FARBE.kante);
  // gelbe Linien: Sicherheitsabstand zur Kante
  for (const [a, b] of [[[602.2, 331], [602.2, 376]], [[602.2, 423], [602.2, 470]], [[606, 474.4], [709.6, 474.4]], [[606, 380.2], [665.8, 380.2]], [[665.8, 380.2], [665.8, 417.8]], [[665.8, 417.8], [606, 417.8]]]) linie(a, b, GELB, 0.14);

  // ---------------------------------------------------------- Zufahrt von der Strandpromenade
  const weg = curve([[609.3, 270.6], [608.3, 275.2], [605.9, 281], [601.6, 287.6], [596.2, 294.4], [590.8, 302], [586.5, 311], [584, 321], [583.2, 331], [583.2, 338]], false);
  const spur = (o) => weg.map((p, i) => { const a = weg[Math.max(0, i - 1)]; const b = weg[Math.min(weg.length - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - ((b[1] - a[1]) / l) * o, p[1] + ((b[0] - a[0]) / l) * o]; });
  const zug = (P, on, off, col = WEISS, w = 0.12) => { // Linie entlang eines Streckenzugs, off = Lücken
    let s = 0; for (let i = 0; i + 1 < P.length; i++) { if (!off || s % (on + off) < on) linie(P[i], P[i + 1], col, w); s += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); }
  };
  zug(spur(3.7)); zug(spur(-3.7)); zug(weg, 3, 3);
  const auf_ = (t, o, dreh) => { const i = Math.round(t * (weg.length - 2)); const p = weg[i]; const q = weg[i + 1]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); const u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; pfeil(p[0] - u[1] * o, p[1] + u[0] * o, Math.atan2(u[0], -u[1]) + (dreh ? Math.PI : 0)); };
  for (const t of [0.14, 0.5, 0.84]) auf_(t, 1.85, false); for (const t of [0.3, 0.68]) auf_(t, -1.85, true);
  { const a = weg[1]; const q = spur(-3.5)[1]; linie([a[0], a[1]], q, WEISS, 0.4); flat('stop', (a[0] + q[0]) / 2 - 0.4, 275.2, 0.24, 2.7, 1.1, FARBE.weiss); } // Halt vor der Strandpromenade
  // Besucherplätze für den Fischmarkt am Grünstreifen
  { const o = [563.4, 270.9]; const u = [0.9835, 0.181]; const n = [-0.181, 0.9835]; const p = (a, b) => [o[0] + u[0] * a + n[0] * b, o[1] + u[1] * a + n[1] * b];
    for (let i = 0; i <= 9; i++) linie(p(i * 2.8, 0.2), p(i * 2.8, 5.4)); for (const i of [1, 4, 7]) { const q = p(i * 2.8 + 1.4, 4.1); flat('parken', q[0], q[1], 0.182, 1.1, 1.4, FARBE.weiss); } }
  // Sicherheitsabstand auf dem Nordkai
  zug([[631.6, 254], [648.2, 255.2], [648.2, 264.7], [632.9, 270.5], [620.8, 285.6], [602.2, 299.1]], 0, 0, GELB, 0.14);

  // ---------------------------------------------------------- Fahrspuren
  // Hauptachse von Nord nach Süd: Vorplatz – Mitte – Containerhafen
  const [xw, xm, xo] = [579.5, 583.2, 586.9];
  for (const x of [xw, xo]) for (const [z0, z1] of [[338, 392], [406, ZAUN - 1.5], [440, 466], [477, 500]]) linie([x, z0], [x, z1]);
  for (const [z0, z1] of [[338, 392], [406, 422], [440, 466], [477, 500]]) strich([xm, z0], [xm, z1]);
  for (const z of [345, 384, 411, 446, 484]) pfeil(581.3, z, Math.PI, z === 384 ? 'L' : 'G');
  for (const z of [357, 389, 416, 461, 495]) pfeil(585.1, z, 0, 'G');
  // Stichstraße auf den Mittelpier
  for (const z of [394.6, 403.4]) linie([590, z], [656, z]); strich([590, 399], [656, 399]);
  pfeil(598, 401.2, Math.PI / 2); pfeil(640, 401.2, Math.PI / 2); pfeil(612, 396.8, -Math.PI / 2); pfeil(650, 396.8, -Math.PI / 2);
  // Zufahrt vom Ende des Südrings zum Terminaltor
  const zt = TOR.z;
  strich([533, zt], [TOR.x - 3, zt], 3, 3); for (const s of [-1, 1]) linie([533, zt + s * 5.4], [TOR.x - 1, zt + s * 5.4]);
  pfeil(541, zt + 2.7, Math.PI / 2); pfeil(551, zt + 2.7, Math.PI / 2); pfeil(545, zt - 2.7, -Math.PI / 2); pfeil(536, zt - 2.7, -Math.PI / 2, 'G');
  linie([569.4, zt - 4.6], [569.4, zt - 0.4], WEISS, 0.4); flat('stop', 572.4, zt - 2.6, -Math.PI / 2, 2.9, 1.15, GELB); // Ausfahrt: Halt an der Schranke
  pfeil(575.6, zt + 2.7, Math.PI / 2);
  // Quer durch das Terminal zum Containerpier
  for (const z of [468, 475]) linie([589, z], [597, z]);
  pfeil(594.6, 465, Math.PI, 'G'); pfeil(594.6, 498, 0, 'G');
  strich([597.6, 426], [597.6, 466], 2, 4, GELB);

  // ---------------------------------------------------------- Parkplätze und Sperrflächen
  // Fahrweg vom Terminaltor nach Süden zum Strandweg
  strich([551, 453], [551, 519], 2, 5); pfeil(548.8, 460, Math.PI); pfeil(553.2, 508, 0);
  buchten(566.2, 338.4, 7, 2.7, 5.4, true); flat('parken', 573.2, 341.4, 0, 1.1, 1.4, FARBE.weiss); flat('parken', 573.2, 355.2, 0, 1.1, 1.4, FARBE.weiss);
  sperr(563.6, 364.6, 569.6, 379.6); sperr(588.6, 344, 591.4, 379); // vor den Hallentoren und neben dem Staplerweg
  sperr(608, 385.2, 616, 393.2); sperr(608, 404.8, 616, 414.8);
  sperr(594.6, 477.4, 601.6, 487); // Wurzel des Containerpiers bleibt frei
  // Warteplätze für Lastwagen neben der Zufahrt
  for (let i = 0; i <= 3; i++) linie([530, 440 + i * 3.6], [548, 440 + i * 3.6]); for (let i = 0; i < 3; i++) flat('lkw', 545.6, 441.8 + i * 3.6, Math.PI / 2, 2.3, 1.0, FARBE.weiss);

  // ---------------------------------------------------------- Aufschriften, Ölflecken, Bremsspuren
  flat('kai1', 596, 322, Math.PI / 2, 5.6, 1.9); flat('kai2', 659.4, 399, Math.PI / 2, 5.6, 1.9); flat('kai3', 596, 445, Math.PI / 2, 5.6, 1.9);
  const FL = [[566, 602, 288, 336, 9], [563, 602, 340, 420, 14], [604, 662, 382, 416, 10], [532, 556, 424, 444, 6], [566, 602, 440, 504, 13], [607, 706, 477, 503, 14], [606, 684, 303, 326, 12]];
  // Flicken im Asphalt: gleichmäßig verteilt, nie gestapelt; dazu lange vergossene Risse
  const TEER = [0.14, 0.14, 0.14];
  for (const [x0, x1, z0, z1, a] of [[562, 590, 284, 418, 13], [608, 656, 386, 414, 12], [519, 556, 448, 516, 13], [533, 556, 422, 446, 9], [563, 591, 426, 500, 12]]) for (let x = x0; x < x1; x += a) for (let z = z0; z < z1; z += a) {
    const px = Math.min(x1, x + rnd(1, a - 2)); const pz = Math.min(z1, z + rnd(1, a - 2));
    if (rnd(0, 1) < 0.5) flat(`flick${rnd(0, 1) < 0.5 ? 0 : 1}`, px, pz, rnd(0, 1) < 0.8 ? 0 : Math.PI / 2, rnd(1.2, 4.6), rnd(1.0, 3.4));
    else { let q = [px, pz]; let e = rnd(0, 6.28); for (let k = 0; k < 6; k++) { e += rnd(-0.6, 0.6); const r = [q[0] + Math.cos(e) * rnd(0.7, 1.4), q[1] + Math.sin(e) * rnd(0.7, 1.4)]; strip('glatt', q, r, 0.055, 0.006, TEER, 'hB'); q = r; } }
  }
  let i = 0;
  for (const [x0, x1, z0, z1, n] of FL) for (let k = 0; k < n; k++, i++) { const w = rnd(0.7, 2.6); flat(`oel${i % 3}`, rnd(x0, x1), rnd(z0, z1), rnd(0, 6), w, w); }
  for (const [x0, x1, z0, z1, n, q] of [[579, 588, 340, 415, 6, 0], [580, 588, 442, 498, 5, 0], [596, 652, 395, 403, 5, 1], [612, 700, 483, 494, 7, 1], [534, 552, 427, 437, 4, 1]]) for (let k = 0; k < n; k++) flat('spur', rnd(x0, x1), rnd(z0, z1), (q ? Math.PI / 2 : 0) + rnd(-0.12, 0.12), 2.1, rnd(8, 13));
}
