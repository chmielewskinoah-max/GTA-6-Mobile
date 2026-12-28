// Wachsende Zahlenliste für die Bauteile der Stadt. Gewöhnliche Listen brauchen je Zahl doppelt so viel Platz und
// liegen beim Wachsen zweimal im Speicher – bei Millionen Ecken bricht Safari auf dem iPhone das Laden sonst ab.

export class Liste {
  constructor(Art = Float32Array, platz = 96) {
    this.feld = new Art(platz);
    this.length = 0;
  }

  /** Eine bis vier Zahlen anhängen */
  push(a, b, c, d) {
    let n = this.length;
    if (n + 4 > this.feld.length) {
      const neu = new this.feld.constructor(Math.ceil((n + 4) * 1.6));
      neu.set(this.feld);
      this.feld = neu;
    }
    const f = this.feld;
    f[n++] = a;
    if (b !== undefined) f[n++] = b;
    if (c !== undefined) f[n++] = c;
    if (d !== undefined) f[n++] = d;
    this.length = n;
  }

  /** Genau passendes Feld; die Liste ist danach leer */
  nimm() {
    const f = this.feld.slice(0, this.length);
    this.feld = new this.feld.constructor(8);
    this.length = 0;
    return f;
  }
}
