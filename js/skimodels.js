// Ski-Modelle (Laden: Sporthaus Firngrat) – reine Daten ohne Abhängigkeiten.
// Physik: skiing.js, Laden: skishop.js, Gebäude: sportshop.js.

/**
 * Faktoren auf die Stellwerte in skiing.js (SKI).
 *  drag    Luftwiderstand (kleiner = schneller)
 *  turn    Drehrate        grip   Kantengriff       steady  Lenkung ruhiger bei Tempo (0..1)
 *  spin    Drehen in der Luft (Tricks)     pop  Absprung     land  Landungen verzeihen mehr
 */
export const SKI_MODELS = {
  allround: {
    id: 'allround', name: 'Bergfink 78', kind: 'Allround', price: 1500,
    info: 'Gutmütig und leicht zu fahren – für alle Pisten.',
    drag: 1, turn: 1, grip: 1, steady: 0, spin: 1, pop: 1, land: 1.2,
    colors: ['#2a7fd4', '#f2f4f6', '#1b1c1f'],
  },
  race: {
    id: 'race', name: 'Steilblitz RS', kind: 'Race', price: 6500,
    info: 'Schnell und ruhig bei hohem Tempo, hält die Kante – braucht mehr Platz zum Drehen.',
    drag: 0.86, turn: 0.84, grip: 1.18, steady: 0.35, spin: 0.85, pop: 0.95, land: 0.9,
    colors: ['#d4232c', '#f4f4f4', '#18191c'],
  },
  freestyle: {
    id: 'freestyle', name: 'Twister Park', kind: 'Freestyle', price: 4500,
    info: 'Wendig, springt höher und dreht schneller – ideal für den Funpark.',
    drag: 1.05, turn: 1.12, grip: 1.0, steady: 0, spin: 1.3, pop: 1.12, land: 1.15, twin: true,
    colors: ['#9bd21e', '#1b1c1f', '#ff4fa3'],
  },
};
