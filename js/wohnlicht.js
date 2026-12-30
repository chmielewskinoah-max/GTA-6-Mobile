import * as THREE from 'three';

// Licht in der eigenen Wohnung (js/apartment.js). Alles Licht kommt aus Leuchten an ihrem echten Platz:
//  - Deckenlicht: 16 Einbauspots (Lichtkegel nach unten) und zwei Voutenbänder (indirekt: strahlen die Decke
//    an, von dort fällt das Licht weich in den Raum). Farbe wählbar am Lichtschalter an der Wand.
//  - Lampen: Pendel, Bogenlampe, Tisch- und Nachttischlampen, Küchenleiste, Spiegel – immer warm gelblich.
//  - Kamin und Fernseher.
// Dazu je Raum ein wenig zurückgeworfenes Licht in der Farbe der eingeschalteten Leuchten. Gerechnet wird im
// Shader der Raum-Materialien (interiors.js); echte Lichtquellen wären auf dem Handy zu teuer.
// Nachts zählt Licht von draußen (Himmel, Mond) für den Raum nicht mehr.
//
// Raumkoordinaten der Wohnung: x nach Osten, z nach Süden, y über dem Boden.
// Räume: 0 = Wohnen, Küche, Flur, Eingang; 1 = Schlafzimmer; 2 = Bad.

export const FARBEN = [
  { id: 'weiss', name: 'Hellweiß', hex: '#f4f7ff', c: [1, 0.97, 0.94] },
  { id: 'warm', name: 'Gelblich', hex: '#ffd28a', c: [1, 0.79, 0.5] },
  { id: 'rot', name: 'Rot', hex: '#ff3b30', c: [1.55, 0.05, 0.035] },
  { id: 'blau', name: 'Blau', hex: '#2f6bff', c: [0.1, 0.24, 1.9] },
  { id: 'gruen', name: 'Grün', hex: '#30d158', c: [0.07, 0.95, 0.14] },
];
const WARM = [1, 0.71, 0.38];
const FEUER = [1, 0.4, 0.1];
const TV = [0.45, 0.65, 1];

const SCHIRM = 8; // die ersten acht haben einen dichten Schirm: kein Licht nach oben
/** Lampen: [x, y, z, Reichweite (m), Stärke, Raum, Farbe, Art] */
const LAMPEN = [
  [-4.2, 1.86, -5.7, 1.5, 1.15, 0, WARM], // Bogenlampe
  [-6.15, 2.3, 0.2, 1.5, 0.62, 0, WARM], [-5.05, 2.3, 0.2, 1.5, 0.62, 0, WARM], // Esstisch
  [-6.5, 2.0, 3.4, 1.2, 0.62, 0, WARM], [-5.6, 2.0, 3.4, 1.2, 0.62, 0, WARM], [-4.7, 2.0, 3.4, 1.2, 0.62, 0, WARM], // Insel
  [-7.6, 1.5, 5.5, 0.9, 0.8, 0, WARM], [-5.3, 1.5, 5.5, 0.9, 0.8, 0, WARM], // Leiste unter den Hängeschränken
  [0.2, 1.16, 5.6, 1.1, 0.95, 0, WARM], // Schreibtisch
  [5.75, 1.21, 2.3, 1.2, 0.95, 0, WARM], // Konsole im Eingang
  [6.6, 0.84, -6.35, 1.35, 1.1, 1, WARM], [6.6, 0.84, -3.65, 1.35, 1.1, 1, WARM], // Nachttische
  [4.2, 2.72, -5, 1.9, 0.5, 1, WARM], // Ringleuchte im Schlafzimmer
  [4.6, 1.7, -1.72, 1.7, 1.0, 2, WARM], // Spiegel im Bad
  [0.55, 0.85, -4.6, 1.1, 0.8, 0, FEUER, 'feuer'],
  [0.4, 1.8, -4.6, 1.6, 1.0, 0, TV, 'tv'],
];
/** Einbauspots an der Decke: [x, z, Raum] */
export const SPOTS = [
  ...[-8, -6.4, -4.8, -3.2].map((x) => [x, 5, 0]),
  ...[3, 4.6].flatMap((z) => [2.2, 4, 5.8].map((x) => [x, z, 0])),
  [2.4, -1.2, 0], [2.4, 0.6, 0],
  ...[4.5, 6].flatMap((x) => [-1, 1].map((z) => [x, z, 2])),
];
/** Lichtvouten: innere Kante [x0, z0, x1, z1], je Raum eine */
const VOUTEN = [[-8.25, -7.25, 0.6, 1.6], [1.8, -7.25, 6.48, -2.6]];
const N = LAMPEN.length;
const HOCH = 3.27; // Höhe der Spots
const f = (v) => (Number.isInteger(v) ? `${v}.0` : `${v}`);

export const uniforms = {
  uWohn: { value: 0 },                 // 1 = Wohnung (0: Werkstatt-Hallen, gleiche Materialien)
  uRaum: { value: new THREE.Matrix4() }, // Kamera- → Raumkoordinaten
  uAussen: { value: 1 },               // Anteil Tageslicht (Sonne, Himmel)
  uTag: { value: new THREE.Vector3() }, // Tageslicht, das durch die Fenster kommt
  uWc: { value: LAMPEN.map(() => new THREE.Vector3()) },
  uSpot: { value: new THREE.Vector3() },
  uVoute: { value: new THREE.Vector3() },
  uRueck: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, // zurückgeworfenes Licht je Raum
};

// Je Raum nur die eigenen Leuchten, ausgeschrieben statt Schleife (schneller auf dem Handy)
const raumCode = (raum) => [
  `s += uRueck[${raum}] * kante;`,
  ...LAMPEN.map(([x, y, z, r, , lr], i) => (lr === raum ? `s += lampe(p, n, r, h, vec4(${f(x)}, ${f(y)}, ${f(z)}, ${f(+(1 / (r * r)).toFixed(4))}), uWc[${i}], ${i < SCHIRM}, glanz);` : '')),
  ...SPOTS.map(([x, z, sr]) => (sr === raum ? `k += spot(p, n, r, h, vec2(${f(x)}, ${f(z)}), g);` : '')),
  VOUTEN[raum] ? `s += uVoute * voute(p, n, vec4(${VOUTEN[raum].map(f).join(', ')}));` : '',
].filter(Boolean).join('\n    ');

const KOPF = `
uniform float uWohn; uniform mat4 uRaum; uniform float uAussen; uniform vec3 uTag;
uniform vec3 uWc[${N}]; uniform vec3 uSpot; uniform vec3 uVoute; uniform vec3 uRueck[3];
/* Voute: Rechteck r; an der Decke innen hell am Rand, darunter weich */
float voute(vec3 p, vec3 n, vec4 r) {
  vec2 a = p.xz - r.xy; vec2 b = r.zw - p.xz;
  float innen = min(min(a.x, a.y), min(b.x, b.y));
  if (n.y < -0.5 && p.y > 3.2) { // Decke
    if (innen < 0.0) return 0.05;
    vec4 e = exp(-1.5 * vec4(a, b)); return 0.15 + 0.85 * min(1.2, e.x + e.y + e.z + e.w);
  }
  float d = length(max(max(-a, -b), 0.0));
  return (0.2 + 0.13 * n.y) * (0.82 + 0.18 * exp(-0.8 * max(innen, 0.0))) * (0.62 + 0.17 * p.y) / (1.0 + d * d * 0.16);
}
/* Lampe: w = Ort und 1/Reichweite², c = Farbe × Stärke, k = dichter Schirm (nur nach unten) */
vec3 lampe(vec3 p, vec3 n, vec3 r, float hart, vec4 w, vec3 c, bool k, inout vec3 glanz) {
  vec3 L = w.xyz - p; float d2 = dot(L, L); float q = inversesqrt(d2 + 0.0004);
  float s = 0.2 + 0.8 * max(0.0, dot(n, L) * q);
  if (k) s *= 0.06 + 0.94 * smoothstep(-0.35, 0.05, L.y * q);
  if (hart > 0.0) glanz += c * pow(max(0.0, dot(r, L) * q), hart) * 0.5;
  return c * (s / (1.0 + d2 * w.w) + 0.9 * smoothstep(0.075, 0.0, d2)); // dicht dran: der Schirm leuchtet selbst
}
/* Einbauspot: Lichtkegel nach unten */
float spot(vec3 p, vec3 n, vec3 r, float hart, vec2 o, inout float g) {
  vec3 L = vec3(o.x - p.x, ${f(HOCH)} - p.y, o.y - p.z); float d2 = dot(L, L); float q = inversesqrt(d2 + 0.0004); float ab = L.y * q;
  if (hart > 0.0) g += smoothstep(0.3, 0.8, ab) * pow(max(0.0, dot(r, L) * q), hart);
  return (smoothstep(0.62, 0.95, ab) + 0.1 * smoothstep(0.05, 0.6, ab)) * (0.1 + 0.9 * max(0.0, dot(n, L) * q)) / (1.0 + d2 * 0.12);
}
vec3 wohnLicht(vec3 p, vec3 n, vec3 v, float rau, inout vec3 glanz) {
  float h = rau < 0.4 ? mix(260.0, 40.0, clamp(rau / 0.34, 0.0, 1.0)) : 0.0; vec3 r = reflect(-v, n);
  float kante = (1.0 - 0.12 * n.y) * (0.7 + 0.3 * smoothstep(0.0, 0.7, p.y)); // unten an den Wänden etwas dunkler
  vec3 s = uTag; float k = 0.0; float g = 0.0;
  if (p.x > 1.2 && p.z < -2.0) { ${raumCode(1)} }
  else if (p.x > 3.6 && abs(p.z) < 2.0) { ${raumCode(2)} }
  else { ${raumCode(0)} }
  glanz += uSpot * g * 0.7;
  return s + uSpot * k;
}
`;
const RUMPF = `
  if (uWohn > 0.5) {
    vec3 wp = (uRaum * vec4(-vViewPosition, 1.0)).xyz; vec3 wn = normalize(mat3(uRaum) * normal); vec3 wv = normalize(mat3(uRaum) * normalize(vViewPosition)); vec3 wg = vec3(0.0);
    totalEmissiveRadiance += diffuseColor.rgb * wohnLicht(wp, wn, wv, roughnessFactor, wg) + wg * 0.22;
  }
`;

/** Bausteine für interiors.js (withFill): Kopf, Lampen-Rumpf, Dämpfung des Lichts von draußen */
export const wohnShader = {
  uniforms, KOPF, RUMPF,
  aussen: '#include <aomap_fragment>\n\tif (uWohn > 0.5) { reflectedLight.directDiffuse *= uAussen; reflectedLight.indirectDiffuse *= uAussen; reflectedLight.directSpecular *= uAussen; reflectedLight.indirectSpecular *= uAussen; }',
};

const mal = (c, k, o) => o.set(c[0] * k, c[1] * k, c[2] * k);
const glatt = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SPEICHER = 'opencity.wohnlicht.v1';

export class Wohnlicht {
  constructor() {
    this.farbe = 'weiss';
    try { const s = JSON.parse(localStorage.getItem(SPEICHER)); if (FARBEN.some((q) => q.id === s?.farbe)) this.farbe = s.farbe; } catch { /* Startwert */ }
    this.c = [...FARBEN.find((q) => q.id === this.farbe).c]; // weich überblendet
    this.decke = 1; this.lampen = 1; // 0…1, weich
    this.fig = { c: [0, 0, 0], oben: [0, 0, 0], unten: [0, 0, 0] };
  }

  waehle(id) { this.farbe = id; try { localStorage.setItem(SPEICHER, JSON.stringify({ farbe: id })); } catch { /* nur für heute */ } }

  /** Farbe und Schalter weich nachführen */
  update(dt, decke, lampen) {
    const k = Math.min(1, dt * 7);
    this.decke += (decke - this.decke) * k; this.lampen += (lampen - this.lampen) * k;
    const z = FARBEN.find((q) => q.id === this.farbe).c; for (let i = 0; i < 3; i++) this.c[i] += (z[i] - this.c[i]) * k;
  }

  /** Stärken in den Shader schreiben. nacht 0…1, feuer/tv = Flackern */
  setze(nacht, feuer, tv) {
    const U = uniforms; const kraft = 0.3 + 0.7 * nacht; const D = this.decke * kraft; const La = this.lampen * kraft; const { c } = this;
    U.uAussen.value = 1 - nacht;
    U.uTag.value.set(0.26 * (1 - nacht) + 0.012 * nacht, 0.247 * (1 - nacht) + 0.017 * nacht, 0.229 * (1 - nacht) + 0.032 * nacht);
    LAMPEN.forEach(([, , , , s, , farbe, art], i) => mal(farbe, s * (art === 'feuer' ? feuer * (0.4 + 0.6 * nacht) : art === 'tv' ? tv * (0.2 + 0.8 * nacht) : La), U.uWc.value[i]));
    mal(c, 0.4 * D, U.uSpot.value); mal(c, 0.5 * D, U.uVoute.value);
    const rueck = [[0.018, 0.022], [0.016, 0.03], [0.05, 0.022]]; // je Raum: Anteil Decke, Anteil Lampen
    rueck.forEach(([d, l], i) => U.uRueck.value[i].set(c[0] * d * D + WARM[0] * l * La, c[1] * d * D + WARM[1] * l * La, c[2] * d * D + WARM[2] * l * La));
  }

  /** Licht an der Stelle der Figur (Raumkoordinaten, Brusthöhe): c = rundum, oben/unten = für das Himmelslicht */
  figur(x, y, z) {
    const U = uniforms; const raum = x > 1.2 && z < -2 ? 1 : x > 3.6 && Math.abs(z) < 2 ? 2 : 0; const { c, oben, unten } = this.fig;
    const T = U.uTag.value; const R = U.uRueck.value[raum]; c[0] = T.x + R.x; c[1] = T.y + R.y; c[2] = T.z + R.z; oben.fill(0);
    const dazu = (v, k, o) => { for (const [i, a] of [v.x, v.y, v.z].entries()) { c[i] += a * k; oben[i] += a * o; } };
    LAMPEN.forEach(([lx, ly, lz, r, , lr], i) => { const d2 = (lx - x) ** 2 + (ly - y) ** 2 + (lz - z) ** 2; if (lr !== raum) return; const k = 1 / (1 + d2 / (r * r)); dazu(U.uWc.value[i], k * 0.42, k * 0.3); });
    for (const [sx, sz, sr] of SPOTS) if (sr === raum) { const h = HOCH - y; const d2 = (sx - x) ** 2 + h * h + (sz - z) ** 2; const ab = h / Math.sqrt(d2); const k = (glatt(0.62, 0.95, ab) + 0.1 * glatt(0.05, 0.6, ab)) / (1 + d2 * 0.12); dazu(U.uSpot.value, k * 0.3, k * 0.75); }
    if (raum < 2) { const [x0, z0, x1, z1] = VOUTEN[raum]; const d = Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0)); const k = 1 / (1 + d * d * 0.16); dazu(U.uVoute.value, 0.19 * k, 0.16 * k); }
    for (let i = 0; i < 3; i++) unten[i] = c[i] * 0.35;
    return this.fig;
  }
}

// ---------------------------------------------------------------- Lichtschalter auf dem Bildschirm

/** Kleine Tafel unten in der Mitte: Farbe des Deckenlichts, Decke und Lampen an/aus. Das Spiel läuft weiter. */
export class Lichttafel {
  /** hol() → { decke, lampen, farbe }, tu(was, wert) */
  constructor({ hol, tu }) {
    this.hol = hol; this.offen = false;
    const el = this.el = document.createElement('div'); el.id = 'lichttafel'; el.className = 'hidden'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Licht');
    el.innerHTML = `<div class="lt-kopf"><b>Licht</b><button type="button" data-l="zu" aria-label="Schließen">✕</button></div>
      <div class="lt-zeile"><span>Deckenlicht</span><button type="button" class="lt-an" data-l="decke"></button></div>
      <div class="lt-farben">${FARBEN.map((q) => `<button type="button" data-l="farbe" data-v="${q.id}" aria-label="${q.name}"><i style="background:${q.hex}"></i>${q.name}</button>`).join('')}</div>
      <div class="lt-zeile"><span>Lampen</span><button type="button" class="lt-an" data-l="lampen"></button></div>`;
    document.body.append(el);
    for (const n of ['pointerdown', 'touchstart', 'touchmove']) el.addEventListener(n, (e) => e.stopPropagation(), { passive: true });
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (!b) return; if (b.dataset.l === 'zu') this.zu(); else { tu(b.dataset.l, b.dataset.v); this.zeige(); } });
  }

  zeige() {
    const z = this.hol();
    for (const n of ['decke', 'lampen']) { const b = this.el.querySelector(`.lt-an[data-l="${n}"]`); b.textContent = z[n] ? 'An' : 'Aus'; b.classList.toggle('on', z[n]); b.setAttribute('aria-pressed', z[n]); }
    for (const b of this.el.querySelectorAll('[data-l="farbe"]')) { const an = b.dataset.v === z.farbe; b.classList.toggle('on', an); b.setAttribute('aria-pressed', an); }
  }

  auf(p) { this.offen = true; this.p = p.clone(); this.zeige(); this.el.classList.remove('hidden'); document.body.classList.add('in-licht'); }

  zu() { if (!this.offen) return; this.offen = false; this.el.classList.add('hidden'); document.body.classList.remove('in-licht'); }

  /** Weggegangen: Tafel schließen */
  update(p) { if (this.offen && p.distanceToSquared(this.p) > 2.2) this.zu(); }
}
