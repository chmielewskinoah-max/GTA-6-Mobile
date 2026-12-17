# Notizen zur Umsetzung

Arbeitsprotokoll für die Aufgabenblöcke A (Skigebiet-Fahrzeuge und Lifte), B (Flughafen und Flugzeuge)
und C (Waffen). Wird nach jedem Teilschritt ergänzt.

## Fertig

### Block A – Skigebiet

- **A1 Steuerung mit Einstellung** (0.25.0): Neue Einstellung „Schneemobil & Pistenraupe“ im Menü unter
  Steuerung, wird im Browser gespeichert.
  - „Joystick + Tasten“ (Standard): Joystick links lenkt, rechts GAS und BREMSE (im Stand rückwärts).
  - „Nur Joystick“: zur Seite lenken, nach vorne Gas, nach hinten Bremse/rückwärts.
  - Einsteigen-Button erscheint in der Nähe, im Fahrzeug „Aussteigen“; die Figur sitzt sichtbar darauf.
- **A2 Schneemobile** (0.25.0): vier Stück an der Gondel-Talstation mit Schild „Schneemobile“.
  - Modell mit Kufen, Raupe, Lenker, Sitz, Windschild und Scheinwerfer.
  - Arcade-Physik: bis ca. 120 km/h, leichtes Rutschen, folgt dem Gelände.
  - Kollision mit Bäumen, Gebäuden, Liftstützen, Autos und Passanten.

## Nicht geschafft

(noch nichts)

## Entscheidungen

- **Eigenes Modul statt Auto-Physik**: Schneemobil und Pistenraupe laufen nicht über die Auto-Physik
  (traffic.js), sondern über ein eigenes, schlankes Modul (`js/rides.js`).
  - Die Auto-Physik ist eng mit Verkehr, Schadensmodell, Gängen und Motorsound verflochten.
  - Ein eigenes Modell ist einfacher, schneller und lässt sich für Flugzeuge wiederverwenden.
- **Neuer Steuerzustand `ride`**: In `driving.js` gibt es dafür einen eigenen Zustand `ride`, neben
  `foot`, `action` und `drive`.
  - Bestehende Prüfungen auf `driving`/`car` bleiben dadurch unverändert.
- **Bewegliche Hindernisse**: Die Fahrzeuge melden sich als Hindernisse bei der Welt an
  (`world.addDynamic`).
  - Spieler, Autos und Passanten stoßen dadurch automatisch an ihnen an, ohne Sondercode.
- **Tempoangaben**: km/h-Angaben (120 bzw. 35) beziehen sich auf den Tacho im Spiel.
  - Der Tacho zeigt wie bei den Autos das 1,5-Fache der Weltgeschwindigkeit an.
- **Unfälle auf dem Schneemobil**: Auf dem Schneemobil sitzt man ungeschützt.
  - Tödlich ist ein Aufprall schon bei etwa 55 % der Auto-Grenze; man fällt dann herunter.
  - Die Pistenraupe schützt fast vollständig.
- **Steigfähigkeit**: Das Schneemobil klettert steile Hänge (Hangabtrieb abgeschwächt, Faktor 0,62)
  und wird dabei langsamer.
  - Ab etwa 50° rutscht es zurück.
- **Gaspedal-Lage**: Gas liegt im Schneefahrzeug immer ganz rechts außen.
  - Die Einstellung „Gas und Bremse tauschen“ gilt nur für Autos, weil dort die Pedale links sitzen.

## Bekannte Probleme

- Auf ein abgestelltes Schneemobil kann man nicht hinaufspringen; es ist nur ein seitliches Hindernis.
- Autos behandeln ein Schneemobil beim Zusammenstoß wie eine feste Wand.
  - Es wird nicht weggeschoben, das Auto bekommt eine Delle.
