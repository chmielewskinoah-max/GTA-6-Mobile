// Eigenes kleines Klavierstück für den Flügel in der Wohnung („Lichter am Fenster“).
// Je Takt: Grundton der linken Hand, Begleitmuster und Melodie [Achtel, Ton(e) (MIDI)].

export const TAKT = 0.27; // Sekunden je Achtel
const M = [0, 7, 12, 15, 12, 7]; const D = [0, 7, 12, 16, 12, 7]; const S = [0, 7, 10, 16, 10, 7]; // Moll, Dur, Septakkord
const TAKTE = [
  [38, M, [0, 69], [2, 74], [3, 76], [4, 77]], [34, D, [0, 74], [3, 72], [4, 70], [5, 74]], [41, D, [0, 72], [2, 69], [4, 65], [5, 67]], [36, D, [0, 67], [3, 64], [5, 67]],
  [38, M, [0, 69], [2, 74], [3, 76], [4, 81]], [34, D, [0, 79], [2, 77], [3, 74], [5, 77]], [43, M, [0, 74], [2, 70], [3, 67], [5, 70]], [45, S, [0, 69], [2, 73], [3, 76], [5, 79]],
  [41, D, [0, [77, 81]], [2, 79], [3, 77], [5, 72]], [36, D, [0, [72, 76]], [2, 74], [3, 72], [5, 67]], [38, M, [0, [69, 77]], [2, 76], [3, 74], [5, 69]], [34, D, [0, [70, 74]], [3, 77], [5, 74]],
  [43, M, [0, [74, 79]], [2, 77], [3, 74], [4, 70]], [45, S, [0, 69], [2, 76], [3, 73], [5, 69]], [38, M, [0, [65, 74]], [3, 69], [5, 72]], [38, [0, 7, 12], [0, [65, 69, 74]]],
];
/** [Achtel, Ton, Länge, Stärke, Hand] nach Zeit geordnet */
export const LIED = [];
TAKTE.forEach(([g, muster, ...mel], t) => {
  muster.forEach((d, i) => LIED.push([t * 6 + i, g + d, i === 0 ? 5 : 1.6, i === 0 ? 0.075 : 0.045, 'L']));
  mel.forEach(([a, n], i) => { const bis = i + 1 < mel.length ? mel[i + 1][0] : 6; for (const m of [n].flat()) LIED.push([t * 6 + a, m, bis - a, 0.095, 'R']); });
});
LIED.sort((a, b) => a[0] - b[0]);
LIED.ende = TAKTE.length * 6;
