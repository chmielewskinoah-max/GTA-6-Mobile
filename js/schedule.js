// Tagesablauf: wie belebt die Stadt zu welcher Stunde ist (Verkehr, Passanten, Geräusche).

/** Stützstellen [Stunde, Wert 0..1]; dazwischen wird linear gemischt. */
const curve = (pts) => (h) => {
  for (let i = 1; i < pts.length; i++) {
    if (h <= pts[i][0]) {
      const [a, va] = pts[i - 1];
      const [b, vb] = pts[i];
      return va + ((vb - va) * (h - a)) / (b - a);
    }
  }
  return pts[pts.length - 1][1];
};

/** Autos: Berufsverkehr morgens und am späten Nachmittag, nachts fast leer. */
export const carsAt = curve([[0, 0.2], [2, 0.1], [4.5, 0.1], [6, 0.45], [7.5, 1], [9, 0.95], [10.5, 0.7], [12.5, 0.8], [15, 0.72], [16.5, 1], [18.5, 1], [20, 0.75], [22, 0.45], [24, 0.2]]);
/** Fußgänger: Weg zur Arbeit, Mittagspause, Feierabend; nachts nur vereinzelt. */
export const peopleAt = curve([[0, 0.12], [2, 0.05], [5, 0.05], [6.5, 0.4], [8, 0.95], [10, 0.7], [12, 1], [13.5, 1], [15, 0.75], [17, 1], [19.5, 0.9], [21.5, 0.55], [23, 0.25], [24, 0.12]]);

/** Lifte fahren von 7:30 bis 18:30 Uhr. */
export const LIFT_OPEN = 7.5;
export const LIFT_CLOSE = 18.5;
export const liftsRun = (h) => h >= LIFT_OPEN && h < LIFT_CLOSE;
/** Pistenraupen präparieren abends und in der Nacht. */
export const groomersRun = (h) => h >= 18.75 || h < 6.75;
