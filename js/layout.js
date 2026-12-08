// Lage der Gebiete rund um die Stadt. Koordinaten in Metern:
// +x = Osten, -x = Westen, -z = Norden, +z = Süden. Die Stadt liegt in der Mitte (±206 m).
//
// Westen (dieses Update): Vorstadt als Übergang, Highway-Schleife mit Talbrücke über
// eine Schlucht, Landstraße mit Tankstelle und Diner, Bauernhof mit Feldern, Windräder
// und ein Flugplatz am Westrand. Die anderen Himmelsrichtungen folgen später.

export const WORLD_HALF = 1500;   // Kartenrand (±)
export const CITY_EDGE = 206;     // Rand des Stadt-Asphalts
export const PLAY_LIMIT = WORLD_HALF - 70; // weiter kommt man nicht

// Flugplatz: Hochebene, Landebahn in Nord-Süd-Richtung
export const AIRFIELD = {
  x0: -1135, x1: -945, z0: -505, z1: 505, y: 4, blend: 45,
  runwayX: -1085, runwayHalfLen: 430, runwayHalfW: 15,
  taxiX: -1040, taxiHalfW: 7,
  apron: { x0: -1033, x1: -1000, z0: -150, z1: 150 },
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
  // Feldweg zum Bauernhof
  hofweg: [[-650, 6], [-654, -60], [-646, -128], [-650, -168]],
};

// Gebäude-Grundstücke an der Landstraße. side = Seite rechts (+1) oder links (-1) in Fahrtrichtung
// der Straße (die Westallee läuft nach Westen: +1 = Norden, -1 = Süden).
export const SITES = {
  gas: { road: 'westallee', s: 268, side: 1,  w: 50, d: 34 },     // Tankstelle
  diner: { road: 'westallee', s: 318, side: -1, w: 46, d: 34 },    // Diner
  farm: { x: -650, z: -205, w: 90, d: 64 },                       // Hof
};

export const TURBINES = [[-575, -735], [-640, -800], [-835, -720], [-905, -800], [-1000, 700], [-930, 780]];
