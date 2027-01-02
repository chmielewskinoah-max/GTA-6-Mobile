# Projektregeln

Weitere Hinweise zum Projekt stehen in `NOTIZEN.md`.

## Regel: kein Flackern (Z-Fighting) bei neuen Bauteilen

Gilt für alles, was neu in die Welt kommt (Gebäude, Innenräume, Karte, Fahrzeuge, Einrichtung):

- Nie zwei verschiedenfarbige Flächen an derselben Stelle auf gleicher Höhe.
- Aufgesetzte Teile (Markierungen, Schilder, Beläge, Fensterrahmen) bekommen sichtbar Abstand (aus der Nähe mind. 1 cm, auf weit sichtbaren Flächen mehr) oder `polygonOffset`.
- Verdeckte Flächen weglassen statt übereinanderlegen (z. B. nur ein Boden je Stelle).
- Vor dem Abgeben aus der Nähe und aus der Ferne ansehen, mit leicht bewegter Kamera.
- Bestehende Stellen nur ändern, wenn das ausdrücklich gewünscht ist.
- Prüfprogramm `tools/flackern/pruefe.js` bei jeder Neuerung in der Welt nutzen: vor dem Umbau `node tools/flackern/pruefe.js --merken "x,z,Radius"`, danach ohne `--merken`; neue Fundstellen beheben oder begründen. `tools/flackern/bekannt.json` ist nur der Zwischenstand, nicht einchecken.
- Grenzen: findet keine durchsichtigen Flächen, eigenen Shader, Figuren und Fahrzeuge; Flächen mit gleicher Farbe und gleichem Bild werden nicht gemeldet. Das Ansehen bleibt nötig.
