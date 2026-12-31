import * as THREE from 'three';

// Reifen für alle Fahrzeuge: je Fahrzeugart ein eigenes Profil und eine eigene Seitenwand. Beides sind kleine Bilder
// (Höhe, Helligkeit, weiße Farbe), aus denen das Material Rillen, Blöcke und Schrift macht – die Form bleibt ein
// einfacher Ring und kostet kaum Dreiecke. Nur der Geländereifen bekommt echte Stollen an der Schulter.
// aReifen an jeder Ecke: (rundherum, quer, Bild) – Bild > 0 Lauffläche, < 0 Seitenwand, 0 kein Reifen (Felge, Karosserie).

/** Reihenfolge = Bildnummer. n: Profilstücke je Umdrehung, tief: Rillentiefe (m), groesse und name: Schrift auf der Seite */
export const REIFEN = {
  sport:    { nr: 1, n: 16, titel: 'Sportwagen und Hypercars', name: 'PISTA R', groesse: '325/30 ZR21', r: 0.35, felge: 0.74 },
  suv:      { nr: 2, n: 18, titel: 'SUV', name: 'STRADA SUV', groesse: '315/40 R21', r: 0.4, felge: 0.74 },
  gelaende: { nr: 3, n: 18, titel: 'Geländewagen', name: 'TRAILCLAW', groesse: '35x12.5 R17', r: 0.42, felge: 0.6, stollen: true },
  ami:      { nr: 4, n: 20, titel: 'Ami-Schlitten', name: 'BIG BLOCK', groesse: 'G70-15', r: 0.375, felge: 0.6 },
  alltag:   { nr: 5, n: 20, titel: 'Alltagsautos', name: 'CITY 5', groesse: '205/55 R16', r: 0.32, felge: 0.66 },
  lkw:      { nr: 6, n: 24, titel: 'Lkw und Busse', name: 'LONGHAUL', groesse: '315/80 R22.5', r: 0.52, felge: 0.61 },
  bau:      { nr: 7, n: 14, titel: 'Baumaschinen und Stapler', name: 'LOADER', groesse: '18.00-25', r: 0.6, felge: 0.61 },
};
const MARKE = 'KELVARO';
const ARTEN = Object.values(REIFEN);
const LB = 128; const LH = 256;  // Lauffläche: rundherum × quer
const SB = 1024; const SH = 64;  // Seitenwand (halber Umfang): rundherum × Schulter (oben) bis Felge

// ---------------------------------------------------------------- Bilder

const farbe = (h, hell, weiss = 0) => `rgb(${Math.round(h * 255)},${Math.round(hell * 255)},${Math.round(weiss * 255)})`;
const OBEN = farbe(1, 0.72);
const RILLE = farbe(0, 0.05);

/** Malt wiederholt nach links und rechts, damit das Muster rundherum aufgeht. */
const rundum = (g, B, fn) => { for (const v of [-B, 0, B]) { g.save(); g.translate(v, 0); fn(); g.restore(); } };
function linie(g, P, w, c = RILLE) {
  g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'butt';
  g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
}
function flaeche(g, P, c = OBEN) { g.fillStyle = c; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
const kurve = (a, m, b, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const u = 1 - t; return [a[0] * u * u + 2 * m[0] * u * t + b[0] * t * t, a[1] * u * u + 2 * m[1] * u * t + b[1] * t * t]; });
/** beide Hälften: q(y) spiegelt an der Mitte, d = Versatz der zweiten Hälfte rundherum */
const haelften = (d, fn) => { fn((x, y) => [x, y]); fn((x, y) => [x + d, LH - y]); };

const PROFIL = {
  // drei breite Längsrillen, geschwungene Kerben zu fast glatten Schultern
  sport(g) {
    for (const y of [82, 128, 174]) { g.fillStyle = RILLE; g.fillRect(0, y - 6.5, LB, 13); }
    haelften(0, (q) => {
      linie(g, kurve([10, 70], [44, 40], [98, 14]).map(([x, y]) => q(x, y)), 6);
      linie(g, kurve([80, 66], [100, 50], [124, 42]).map(([x, y]) => q(x, y)), 3, farbe(0.4, 0.2));
      linie(g, [q(30, 114), q(62, 94)], 5, farbe(0.3, 0.14));
    });
  },
  // vier Rillen, versetzte Blöcke mit Zickzack-Lamellen, offene Schulter
  suv(g) {
    for (const y of [52, 104, 152, 204]) { g.fillStyle = RILLE; g.fillRect(0, y - 5.5, LB, 11); }
    haelften(32, (q) => {
      linie(g, [q(18, 0), q(26, 52)], 9); linie(g, [q(82, 0), q(90, 52)], 5, farbe(0.25, 0.12));
      linie(g, [q(38, 52), q(62, 104)], 7); linie(g, [q(102, 52), q(126, 104)], 4, farbe(0.3, 0.14));
      for (const x of [52, 114]) linie(g, [0, 1, 2, 3, 4, 5].map((i) => q(x + (i % 2 ? 4 : -4), 6 + i * 8)), 2, farbe(0.45, 0.22));
      for (const x of [18, 82]) linie(g, [0, 1, 2, 3, 4].map((i) => q(x + (i % 2 ? 4 : -4) + i * 5, 62 + i * 9)), 2, farbe(0.45, 0.22));
    });
    linie(g, [[30, 104], [44, 152]], 6); linie(g, [[94, 104], [108, 152]], 4, farbe(0.3, 0.14));
  },
  // grobe, versetzte Stollen mit viel Luft dazwischen
  gelaende(g) {
    g.fillStyle = farbe(0, 0.1); g.fillRect(0, 0, LB, LH);
    haelften(64, (q) => {
      const st = (P, h = 1) => flaeche(g, P.map(([x, y]) => q(x, y)), farbe(h, 0.72));
      st([[8, 0], [54, 0], [58, 40], [48, 58], [16, 58], [6, 40]]); st([[74, 0], [116, 0], [118, 28], [108, 44], [80, 44], [70, 28]], 0.92);
      st([[20, 70], [62, 64], [76, 86], [70, 124], [36, 126], [14, 98]]); st([[86, 54], [120, 54], [130, 82], [116, 112], [88, 108], [78, 76]]);
      linie(g, [q(31, 8), q(33, 50)], 3, farbe(0.55, 0.3)); linie(g, [q(30, 80), q(54, 108)], 3, farbe(0.55, 0.3)); linie(g, [q(92, 68), q(112, 92)], 3, farbe(0.55, 0.3));
    });
  },
  // klassisch: sechs durchgehende Rippen, Rillen im Zickzack, feine Schnitte
  ami(g) {
    for (const [k, y] of [40, 84, 128, 172, 216].entries()) linie(g, [-2, -1, 0, 1, 2, 3, 4, 5, 6].map((i) => [i * 32 + (k % 2) * 16, y + (i % 2 ? 7 : -7)]), 8);
    for (let k = 0; k < 6; k++) for (const x of [16, 48, 80, 112]) linie(g, [[x + (k % 2) * 16 - 4, 12 + k * 44 - 9], [x + (k % 2) * 16 + 4, 12 + k * 44 + 13]], 2, farbe(0.4, 0.2));
    haelften(16, (q) => { for (const x of [0, 32, 64, 96]) linie(g, [q(x, 0), q(x, 15)], 7, farbe(0.1, 0.08)); });
  },
  // feines, ruhiges Straßenprofil
  alltag(g) {
    for (const y of [58, 104, 152, 198]) { g.fillStyle = RILLE; g.fillRect(0, y - 6, LB, 12); }
    haelften(20, (q) => {
      for (const x of [0, 64]) { linie(g, kurve([x + 8, 0], [x + 14, 30], [x + 30, 52]).map(([a, b]) => q(a, b)), 6, farbe(0.1, 0.08)); linie(g, kurve([x + 40, 0], [x + 46, 26], [x + 60, 46]).map(([a, b]) => q(a, b)), 2, farbe(0.45, 0.24)); }
      for (const x of [10, 42, 74, 106]) linie(g, [q(x, 66), q(x + 18, 97)], 2.5, farbe(0.4, 0.2));
    });
    for (const x of [8, 40, 72, 104]) linie(g, [[x, 112], [x + 10, 128], [x, 144]], 2.5, farbe(0.4, 0.2));
  },
  // breite Rippen mit vier Zickzackrillen, Kerben an der Schulter
  lkw(g) {
    for (const [k, y] of [54, 104, 152, 202].entries()) linie(g, [-1, 0, 1, 2, 3, 4, 5].map((i) => [i * 32 + (k % 2) * 32, y + (i % 2 ? 5 : -5)]), 10);
    haelften(32, (q) => { for (const x of [16, 80]) linie(g, [q(x, 0), q(x, 24)], 12, farbe(0.05, 0.07)); for (const x of [48, 112]) linie(g, [q(x, 0), q(x, 12)], 6, farbe(0.3, 0.14)); });
    for (const y of [79, 128, 177]) for (const x of [16, 48, 80, 112]) linie(g, [[x - 5, y - 13], [x + 5, y + 13]], 2.5, farbe(0.45, 0.24));
  },
  // schräge, tiefe Stollen von der Mitte bis über die Schulter
  bau(g) {
    g.fillStyle = farbe(0, 0.1); g.fillRect(0, 0, LB, LH);
    haelften(64, (q) => flaeche(g, [[4, 0], [66, 0], [70, 60], [100, 132], [74, 140], [38, 128], [8, 64]].map(([x, y]) => q(x, y))));
  },
};

/** Seitenwand: Riefen, Felgenschutz, Schriftzüge. Weiß nur beim Ami-Schlitten. */
function seite(g, R) {
  const breit = (Math.PI * R.r) / SB; const hoch = ((1 - R.felge) * R.r) / SH; // Meter je Bildpunkt
  const ami = R === REIFEN.ami;
  g.fillStyle = farbe(0.35, 0.42); g.fillRect(0, 0, SB, SH);
  const ring = (y, h, c) => { g.fillStyle = c; g.fillRect(0, y, SB, h); };
  ring(0, 5, farbe(0.55, 0.5)); ring(6, 1.5, farbe(0, 0.2)); ring(9, 1.5, farbe(0, 0.2));
  ring(55, 9, farbe(0.75, 0.46)); ring(53, 1.5, farbe(0, 0.2));
  if (R.stollen || R === REIFEN.bau) { // Stollen greifen auf die Seite über
    const m = R.n / 2; const b = SB / m;
    for (let i = 0; i < m; i++) { const x = i * b; g.fillStyle = farbe(1, 0.7); if (R.stollen) { g.fillRect(x + b * 0.06, 0, b * 0.37, 17); g.fillRect(x + b * 0.57, 0, b * 0.33, 11); } else g.fillRect(x + b * 0.03, 0, b * 0.48, 15); }
  } else if (R === REIFEN.lkw) for (let i = 0; i < R.n; i++) { g.fillStyle = farbe(0, 0.12); g.fillRect(((i + 0.25) * SB) / R.n - 5, 0, 10, 6); }
  if (ami) ring(47, 5, farbe(0.6, 0.6, 0.72)); // dünner Weißring, leicht vergilbt
  const y0 = R.stollen ? 34 : ami ? 27 : 31;
  const text = (s, mitte, px, c) => {
    g.save(); g.translate(mitte * SB, y0); g.scale(hoch / breit, 1);
    g.font = `900 ${px}px Arial, Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = (g.measureText(s).width * hoch) / breit / SB;
    g.fillStyle = c; g.fillText(s, 0, 1); g.restore();
    return w;
  };
  const px = R === REIFEN.sport ? 27 : 25;
  const c = ami ? farbe(1, 0.7, 0.85) : farbe(1, 0.95);
  const a = text(MARKE, 0.24, px, c); const b = text(R.name, 0.7, px * 0.86, c);
  // schraffiertes Band zwischen den Schriften, darin klein die Größe
  const luecken = [[0.24 + a / 2 + 0.02, 0.7 - b / 2 - 0.02], [0.7 + b / 2 + 0.02, 1.24 - a / 2 - 0.02]];
  luecken.forEach(([v, h], i) => {
    const s = i ? '' : R.groesse; const m = (v + h) / 2;
    const w = s ? text(s, m, px * 0.48, farbe(0.8, 0.7)) + 0.015 : 0;
    for (let x = v * SB; x < h * SB; x += 7) if (Math.abs(x / SB - m) > w / 2) { g.fillStyle = farbe(0.9, 0.52); for (const o of [0, -SB]) g.fillRect(x + o, y0 - 8, 3.5, 16); }
  });
}

let bilder = null;
/** Alle Bilder in zwei Stapeln (Laufflächen, Seitenwände), einmal beim ersten Gebrauch gemalt. */
export function reifenBilder() {
  if (bilder) return bilder;
  const stapel = (B, H, malen) => {
    const px = new Uint8Array(B * H * 4 * ARTEN.length);
    const cv = document.createElement('canvas'); cv.width = B; cv.height = H;
    const g = cv.getContext('2d', { willReadFrequently: true });
    ARTEN.forEach((R, k) => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      malen(g, R);
      const q = g.getImageData(0, 0, B, H).data; const o = k * B * H * 4;
      // Höhe etwas weicher, sonst flimmern die Kanten
      for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
        const i = (y * B + x) * 4; let s = q[i] * 4;
        const l = (y * B + ((x + B - 1) % B)) * 4; const r = (y * B + ((x + 1) % B)) * 4;
        s += (q[l] + q[r]) * 2 + (q[Math.max(0, y - 1) * B * 4 + x * 4] + q[Math.min(H - 1, y + 1) * B * 4 + x * 4]) * 2;
        px[o + i] = s / 12; px[o + i + 1] = q[i + 1]; px[o + i + 2] = q[i + 2]; px[o + i + 3] = 255;
      }
    });
    const t = new THREE.DataArrayTexture(px, B, H, ARTEN.length);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    return t;
  };
  bilder = {
    lauf: stapel(LB, LH, (g, R) => { g.fillStyle = OBEN; g.fillRect(0, 0, LB, LH); const art = Object.keys(REIFEN)[R.nr - 1]; rundum(g, LB, () => { g.beginPath(); PROFIL[art](g); }); }),
    seite: stapel(SB, SH, seite),
  };
  return bilder;
}

// ---------------------------------------------------------------- Material

/** Ergänzt ein Material (MeshStandardMaterial) um Reifen; wirkt nur, wo aReifen gesetzt ist. */
export function reifenStoff(m, name = 'reifen') {
  const alt = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    alt?.call(m, sh, r);
    const B = reifenBilder();
    sh.uniforms.uRfLauf = { value: B.lauf };
    sh.uniforms.uRfSeite = { value: B.seite };
    sh.vertexShader = `attribute vec3 aReifen;\nvarying vec3 vReifen;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vReifen = aReifen;')}`;
    sh.fragmentShader = `uniform highp sampler2DArray uRfLauf;\nuniform highp sampler2DArray uRfSeite;\nvarying vec3 vReifen;\n${sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    vec2 rfX = dFdx(vReifen.xy);
    vec2 rfY = dFdy(vReifen.xy);
    vec3 rfSx = dFdx(-vViewPosition);
    vec3 rfSy = dFdy(-vViewPosition);
    float rfB = floor(abs(vReifen.z) + 0.5) - 1.0;
    if (rfB > -0.5) {
      vec4 rfT; vec2 rfH;
      vec3 rfU = vec3(vReifen.xy, rfB);
      if (vReifen.z > 0.0) {
        rfT = textureGrad(uRfLauf, rfU, rfX, rfY);
        rfH = 0.0065 * (vec2(textureGrad(uRfLauf, vec3(rfU.xy + rfX, rfB), rfX, rfY).r, textureGrad(uRfLauf, vec3(rfU.xy + rfY, rfB), rfX, rfY).r) - rfT.r);
      } else {
        rfT = textureGrad(uRfSeite, rfU, rfX, rfY);
        rfH = 0.0022 * (vec2(textureGrad(uRfSeite, vec3(rfU.xy + rfX, rfB), rfX, rfY).r, textureGrad(uRfSeite, vec3(rfU.xy + rfY, rfB), rfX, rfY).r) - rfT.r);
      }
      vec3 rfR1 = cross(rfSy, normal);
      vec3 rfR2 = cross(normal, rfSx);
      float rfD = dot(rfSx, rfR1) * faceDirection;
      normal = normalize(abs(rfD) * normal - sign(rfD) * (rfH.x * rfR1 + rfH.y * rfR2) + normal * 1e-12);
      diffuseColor.rgb = mix(mix(vec3(0.0025), vec3(0.058, 0.057, 0.056), rfT.g), vec3(0.62, 0.59, 0.5), rfT.b);
      roughnessFactor = mix(0.94, 0.76, rfT.g);
      metalnessFactor = 0.0;
    }
  }`)}`;
  };
  m.customProgramCacheKey = () => name;
  return m;
}

// ---------------------------------------------------------------- Form

/**
 * Reifen mit Radius r und Breite w (Achse x, Mitte im Ursprung). felge: Innenradius als Anteil von r.
 * Liefert eine Geometrie ohne Dreiecksliste mit position, normal, color und aReifen.
 */
export function reifenRing(art, { r = 1, w = 1, felge = 0.74, seg = 36 } = {}) {
  const R = REIFEN[art];
  const eckig = R.stollen || art === 'bau' || art === 'lkw';
  const h = w / 2; const m = (felge + 1) / 2; const k = R.stollen ? 0.972 : 1;
  // Querschnitt von der Felge über die Schulter bis zur Mitte: [Radius, x], gespiegelt für die andere Seite
  const S = eckig ? [[felge - 0.015, 0.45], [felge + 0.02, 0.475], [m, 0.5], [0.93, 0.496], [0.975 * k, 0.475]] : [[felge - 0.015, 0.455], [m - 0.01, 0.5], [0.95, 0.486], [0.985, 0.452]];
  const L = eckig ? [[0.975 * k, 0.475], [0.994 * k, 0.42], [k, 0.25]] : [[0.985, 0.452], [1, 0.38]];
  const P = [...S, ...L.slice(1)]; const alle = [...P, ...[...P].reverse().map(([a, b]) => [a, -b])].map(([a, b]) => [a * r, b * 2 * h]);
  const N = alle.map((_, i) => { const a = alle[Math.max(0, i - 1)]; const b = alle[Math.min(alle.length - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  const p = []; const n = []; const u = [];
  const s0 = S.length - 1; const s1 = alle.length - 1 - s0; const xm = Math.abs(alle[s0][1]);
  const ecke = (i, j, seite) => {
    const a = (j / seg) * Math.PI * 2; const c = Math.cos(a); const s = Math.sin(a); const [q, x] = alle[i];
    p.push(x, q * c, q * s); n.push(N[i][1], N[i][0] * c, N[i][0] * s);
    if (seite) u.push((x > 0 ? -1 : 1) * (j / seg) * 2, (r - q) / (r * (1 - felge)), -R.nr);
    else u.push((j / seg) * R.n, 0.5 - x / xm / 2, R.nr);
  };
  for (let i = 0; i < alle.length - 1; i++) {
    const seite = i < s0 || i >= s1;
    for (let j = 0; j < seg; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) ecke(i + a, j + b, seite);
  }
  if (R.stollen) stollen(R, r, w, p, n, u);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.length).fill(0.01), 3));
  g.setAttribute('aReifen', new THREE.BufferAttribute(new Float32Array(u), 3));
  // Umlaufsinn prüfen: die erste Fläche muss in Richtung ihrer Normale zeigen
  const A = new THREE.Vector3().fromArray(p, 0); const B = new THREE.Vector3().fromArray(p, 3).sub(A); const C = new THREE.Vector3().fromArray(p, 6).sub(A);
  if (B.cross(C).dot(new THREE.Vector3().fromArray(n, 0)) < 0) for (const a of Object.values(g.attributes)) { const q = a.array; for (let i = 0; i < q.length; i += 9) for (let k2 = 0; k2 < 3; k2++) { const t = q[i + 3 + k2]; q[i + 3 + k2] = q[i + 6 + k2]; q[i + 6 + k2] = t; } }
  return g;
}

/** Schulterstollen des Geländereifens als echte Klötze, deckungsgleich mit dem Profilbild */
function stollen(R, r, w, p, n, u) {
  const klotz = (a0, a1, r0, r1, x0, x1) => {
    const V = (a, q, x) => [x, q * Math.cos(a), q * Math.sin(a)];
    const E = [V(a0, r0, x0), V(a1, r0, x0), V(a1, r1, x0 * 0.985), V(a0, r1, x0 * 0.985), V(a0, r0, x1), V(a1, r0, x1), V(a1, r1, x1 * 0.985), V(a0, r1, x1 * 0.985)];
    const m = V((a0 + a1) / 2, (r0 + r1) / 2, (x0 + x1) / 2);
    for (const q of [[0, 1, 2, 3], [4, 5, 6, 7], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]]) {
      const [a, b, c, d] = q.map((i) => new THREE.Vector3(...E[i]));
      const no = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); const um = no.dot(a.clone().add(c).multiplyScalar(0.5).sub(new THREE.Vector3(...m))) < 0;
      if (um) no.negate();
      for (const v of um ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) { p.push(v.x, v.y, v.z); n.push(no.x, no.y, no.z); u.push(0.23, 0.05, R.nr); }
    }
  };
  for (let i = 0; i < R.n; i++) for (const s of [1, -1]) {
    const d = s > 0 ? 0 : 0.5; const st = (Math.PI * 2) / R.n;
    klotz((i + 0.07 + d) * st, (i + 0.42 + d) * st, r * 0.9, r * 1.0, s * w * 0.29, s * w * 0.515);
    klotz((i + 0.59 + d) * st, (i + 0.9 + d) * st, r * 0.925, r * 0.995, s * w * 0.33, s * w * 0.508);
  }
}

/** Setzt Reifen und übriges Rad zu einer Geometrie zusammen (rest: Eckenfarben, mit oder ohne Dreiecksliste). */
export function mitReifen(rest, ring) {
  const q = rest.index ? rest.toNonIndexed() : rest;
  const a = q.attributes.position.count; const b = ring.attributes.position.count;
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color', 'aReifen']) {
    const f = new Float32Array((a + b) * 3);
    f.set(ring.attributes[k].array);
    if (q.attributes[k]) f.set(q.attributes[k].array, b * 3);
    g.setAttribute(k, new THREE.BufferAttribute(f, 3));
  }
  g.computeBoundingSphere();
  return g;
}

/** Entfernt den mitgelieferten Reifen aus einem Rad der Modelldateien (weg(farbe 0…255, radius)). */
export function ohneReifen(rad, weg) {
  const g = rad.toNonIndexed(); const P = g.attributes.position.array; const C = g.attributes.color.array;
  const bleibt = [];
  const s8 = (c) => Math.round(255 * (c < 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
  for (let i = 0; i < P.length; i += 9) {
    let r = 9; for (let k = 0; k < 9; k += 3) r = Math.min(r, Math.hypot(P[i + k + 1], P[i + k + 2]));
    if (!weg([s8(C[i]), s8(C[i + 1]), s8(C[i + 2])], r)) bleibt.push(i);
  }
  const h = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) {
    const f = new Float32Array(bleibt.length * 9);
    bleibt.forEach((i, j) => f.set(a.array.subarray(i, i + 9), j * 9));
    h.setAttribute(k, new THREE.BufferAttribute(f, 3));
  }
  return h;
}
