// Lage der Gebiete rund um die Stadt. Koordinaten in Metern:
// +x = Osten, -x = Westen, -z = Norden, +z = Süden. Die Stadt liegt in der Mitte (±206 m).
//
// Westen: Vorstadt als Übergang, Highway-Schleife mit Talbrücke über eine Schlucht,
// Landstraße mit Tankstelle und Diner, Bauernhof mit Feldern, Windräder, Flugplatz –
// und dahinter das Skigebiet in den Bergen. Die anderen Himmelsrichtungen folgen später.

export const WORLD_HALF = 1500;   // Kartenrand im Osten, Norden und Süden (±)
export const CITY_EDGE = 206;     // flacher Kern in der Kartenmitte (darauf baut das Gelände auf)
/** Kartenrand (das Skigebiet verlängert die Karte nach Westen) */
export const WORLD = { x0: -3500, x1: WORLD_HALF, z0: -WORLD_HALF, z1: WORLD_HALF };
const EDGE_PAD = 70;
/** weiter kommt man nicht */
export const PLAY = { x0: WORLD.x0 + EDGE_PAD, x1: WORLD.x1 - EDGE_PAD, z0: WORLD.z0 + EDGE_PAD, z1: WORLD.z1 - EDGE_PAD };

// Flugplatz: Hochebene, Landebahn in Nord-Süd-Richtung
export const AIRFIELD = {
  x0: -1135, x1: -945, z0: -505, z1: 505, y: 4, blend: 45,
  runwayX: -1085, runwayHalfLen: 430, runwayHalfW: 15,
  taxiX: -1040, taxiHalfW: 7,
  apron: { x0: -1033, x1: -1000, z0: -150, z1: 150 },
  // Abstellplätze (Nase nach Westen zum Rollweg): Kleinflugzeuge, großer (jet) und sportlicher Privatjet (jetS)
  stands: [
    { x: -1017, z: -130, type: 'prop' }, { x: -1017, z: -95, type: 'prop' }, { x: -1017, z: -45, type: 'prop' },
    { x: -1018, z: -17, type: 'jet' }, { x: -1018, z: 17, type: 'jetS' },
    { x: -1017, z: 45, type: 'prop' }, { x: -1017, z: 95, type: 'prop' }, { x: -1017, z: 130, type: 'prop' },
  ],
  // Flugzeug-Tankstelle am Südende des Vorfelds
  fuel: { x0: -1033, x1: -1003, z0: 150, z1: 186 },
};

// Einzelne Hügel (Mittelpunkt, Radius, Höhe)
export const BUMPS = [
  { x: -700, z: -640, r: 320, h: 24 },   // Hügelrücken, durch den die Schlucht schneidet
  { x: -560, z: -760, r: 200, h: 14 },
  { x: -860, z: -760, r: 220, h: 18 },
  { x: -1000, z: 760, r: 260, h: 20 },
  { x: -560, z: 760, r: 240, h: 12 },
];

// Ackerland: hier wird das Gelände flacher
export const FARMLAND = { x: -650, z: 70, rx: 230, rz: 330 };

// Schlucht mit Bach (von den Bergen im Norden bis zum Teich)
export const GORGE = {
  pts: [[-720, -1520], [-706, -1220], [-732, -960], [-706, -770], [-698, -650], [-700, -545], [-694, -470], [-690, -425]],
  bed0: 30, bed1: -0.1,      // Höhe des Bachbetts am Anfang / am Ende
  halfW: 5,                  // Bachbett
};
export const POND = { x: -690, z: -372, r: 52, y: 0 };

// Straßen: Kontrollpunkte (werden zu weichen Kurven)
export const ROADS = {
  // Highway-Schleife: verlässt die Stadt im Nordwesten (z = -100) und kommt im Südwesten (z = 100) zurück.
  // Die ersten/letzten 150 m sind eine zweispurige Zubringerstraße, danach wird es vierspurig.
  highway: [
    [-206, -100], [-290, -100], [-352, -103], [-412, -124], [-472, -170], [-526, -244], [-566, -334],
    [-606, -432], [-660, -512], [-742, -558], [-830, -545], [-890, -470], [-907, -340], [-895, -170],
    [-884, 0], [-890, 170], [-905, 340], [-878, 488], [-790, 570], [-662, 566], [-552, 474], [-490, 336],
    [-450, 220], [-407, 140], [-354, 104], [-290, 100], [-206, 100],
  ],
  // Landstraße "Westallee" vom Stadtrand (z = 0) bis zum Flugplatz, unter dem Highway hindurch
  westallee: [
    [-206, 0], [-270, 0], [-340, 0], [-420, 3], [-520, -8], [-640, 8], [-760, -5], [-840, 0], [-920, 0], [-958, 0],
  ],
  // Vorstadtstraßen
  lindenweg: [[-300, -100], [-300, -50], [-300, 0], [-300, 50], [-300, 100]],
  ahornweg: [[-396, -72], [-396, -30], [-396, 0], [-396, 30], [-396, 72]],
  // Sandweg vom Südrand des Hafens an den Strand
  strandweg: [[550.5, 519], [550.5, 530], [554, 543], [560.5, 556], [567, 567], [571, 576]],
  // Feldweg zum Bauernhof
  hofweg: [[-650, 6], [-654, -60], [-646, -128], [-650, -168]],
  // Bergstraße: zweigt am Flugplatz von der Westallee ab, läuft östlich der Hangars nach Norden,
  // um das Nordende des Flugplatzes herum ins Tal und in Serpentinen die Talstufe hinauf zum Skidorf
  bergstrasse: [
    [-932, 0], [-937, -24], [-947, -62], [-955, -120], [-958, -220], [-958, -340], [-959, -440], [-968, -500],
    [-995, -537], [-1050, -556], [-1130, -562], [-1205, -560], [-1250, -560],
    ...serpentine(-1290, -560, -250, [-1363, -1414, -1465, -1516, -1570], 13),
    [-1578, -224], [-1594, -190], [-1622, -150], [-1656, -116], [-1690, -94], [-1712, -86],
  ],
  // Dorfstraße: zweigt kurz vor dem Parkplatz von der Bergstraße nach Süden ab, führt am Dorfplatz
  // vorbei durchs Skidorf und endet in einem Wendeplatz Richtung Übungshang
  dorfstrasse: [
    [-1698, -91.2], [-1703, -78], [-1711, -63], [-1722, -46], [-1733, -28], [-1740, -6], [-1742, 20],
    [-1742, 50], [-1743, 80], [-1748, 108], [-1758, 128], [-1772, 142],
  ],
};

/**
 * Serpentinen auf einem Osthang: Schenkel abwechselnd nach Süden und Norden zwischen zN und zS,
 * jeder Schenkel endet bei xs[k]; dazwischen Kehren mit Radius R, die nach Westen (bergauf) versetzen.
 */
function serpentine(x0, zN, zS, xs, R) {
  const pts = [[x0 + 6, zN + 22]];
  let x = x0;
  let south = true;
  xs.forEach((xe, k) => {
    const za = south ? zN : zS;
    const zb = south ? zS : zN;
    for (const t of [0.2, 0.5, 0.8]) pts.push([x + (xe - x) * t, za + (zb - za) * t]);
    pts.push([xe, zb]);
    if (k < xs.length - 1) {
      const dir = south ? 1 : -1;
      for (const a of [0.25, 0.5, 0.75]) {
        const ang = a * Math.PI;
        pts.push([xe - R + R * Math.cos(ang), zb + dir * R * Math.sin(ang)]);
      }
      pts.push([xe - 2 * R, zb]);
    }
    x = xe - 2 * R;
    south = !south;
  });
  return pts;
}

// Gebäude-Grundstücke an der Landstraße. side = Seite rechts (+1) oder links (-1) in Fahrtrichtung
// der Straße (die Westallee läuft nach Westen: +1 = Norden, -1 = Süden).
export const SITES = {
  gas: { road: 'westallee', s: 268, side: 1,  w: 50, d: 34 },     // Tankstelle
  diner: { road: 'westallee', s: 318, side: -1, w: 46, d: 34 },    // Diner
  farm: { x: -650, z: -205, w: 90, d: 64 },                       // Hof
};

export const TURBINES = [[-575, -735], [-640, -800], [-835, -720], [-905, -800], [-1000, 700], [-930, 780]];

// ---------------------------------------------------------------- Skigebiet
// Hinter (westlich) dem Flugplatz: Talboden, eine steile Talstufe mit Serpentinen, darüber ein
// Hochtal mit dem Skidorf (≈ 122 m) und ein Bergkessel, der im Westen bis zum Gipfel (≈ 505 m) steigt.
export const ALPS = {
  valley: { x0: -1150, x1: -1310, y: 16 },   // Talboden: steigt vom Flugplatz bis zum Fuß der Talstufe
  step: { x0: -1310, x1: -1610, y: 122 },    // Talstufe bis zum Hochtal (Höhe oben)
  // Bergkämme: Punkte [x, z, Höhe], R = wie weit die Hänge reichen
  ridges: [
    // Hauptkamm im Bogen: Nordgipfel – Gipfel – Südgipfel
    { R: 1250, k: 2.5, pts: [[-2380, -1260, 330], [-2480, -840, 432], [-2720, -470, 398], [-2950, -60, 505], [-2800, 380, 392], [-2420, 790, 418], [-2330, 1230, 330]] },
    // Seitenarme, die den Kessel einfassen (laufen zum Hochtal hin aus)
    { R: 380, pts: [[-2480, -840, 432], [-2160, -780, 330], [-1920, -745, 215], [-1720, -720, 128]] },
    { R: 380, pts: [[-2420, 790, 418], [-2100, 740, 310], [-1900, 720, 205], [-1700, 700, 126]] },
  ],
  // Pisten von oben nach unten (w = halbe Breite); der Funpark zählt mit (ruhiger Hang)
  pistes: [
    { n: 1, name: 'Gipfelabfahrt', c: 'red', w: 16, pts: [[-2868, -30], [-2862, 38], [-2838, 118], [-2820, 137], [-2795, 142], [-2731, 125], [-2651, 76], [-2636, 81], [-2590, 120], [-2562, 123], [-2547, 111], [-2517, 63], [-2491, 45], [-2463, 40], [-2402, 57], [-2367, 55], [-2342, 41], [-2275, -14], [-2220, -35], [-2124, -46], [-1892, -46]] },
    { n: 2, name: 'Panorama', c: 'blue', w: 18, pts: [[-2908, 10], [-2883, 2], [-2872, 8], [-2871, 50], [-2841, 101], [-2838, 161], [-2846, 223], [-2834, 242], [-2803, 268], [-2689, 338], [-2656, 335], [-2616, 305], [-2603, 303], [-2494, 367], [-2384, 380], [-2309, 365], [-2267, 325], [-2242, 287], [-2219, 287], [-2151, 307], [-2125, 302], [-2117, 281], [-2131, 184], [-2125, 160], [-2110, 141], [-2053, 103], [-1962, 100], [-1892, 74]] },
    { n: 3, name: 'Direttissima', c: 'black', w: 13, pts: [[-2876, -70], [-2843, -123], [-2825, -135], [-2803, -139], [-2691, -126], [-2616, -82], [-2578, -73], [-2476, -93], [-2172, -96], [-2044, -130], [-1892, -142]] },
    { n: 4, name: 'Nordhang', c: 'red', w: 16, pts: [[-2316, -646], [-2298, -628], [-2247, -628], [-2165, -570], [-2151, -540], [-2143, -448], [-2134, -427], [-2112, -403], [-1892, -286]] },
    { n: 5, name: 'Waldabfahrt', c: 'blue', w: 15, pts: [[-2348, -630], [-2337, -619], [-2325, -619], [-2242, -671], [-2221, -677], [-2206, -673], [-2200, -658], [-2230, -585], [-2230, -560], [-2214, -555], [-2141, -565], [-2113, -563], [-2048, -523], [-2025, -491], [-2012, -484], [-1922, -487], [-1881, -474], [-1869, -461], [-1865, -443], [-1876, -342]] },
    { n: 6, name: 'Übungshang', c: 'blue', w: 24, pts: [[-2036, 186], [-1852, 160]] },
    { n: 7, name: 'Kammweg', c: 'red', w: 13, pts: [[-2908, -78], [-2884, -112], [-2882, -162], [-2875, -180], [-2850, -200], [-2783, -225], [-2756, -247], [-2707, -313], [-2682, -379], [-2667, -404], [-2490, -534], [-2407, -610], [-2348, -654]] },
    { name: 'Funpark', c: 'park', w: 24, pts: [[-2205, -212], [-1900, -208]] },
  ],
  // Lifte: Talstation a → Bergstation b
  lifts: {
    gondola: { a: [-1872, 10], b: [-2906, -32] },
    chair: { a: [-1872, -262], b: [-2326, -641] },
    tbar: { a: [-1856, 160], b: [-2030, 184] },
  },
  summit: { x: -2922, z: -35, hw: 30, hd: 30, y: 552 },
  // Skidorf im Hochtal: hier bleibt das Gelände ruhig
  village: { x0: -1850, x1: -1615, z0: -300, z1: 300, blend: 230 },
};
