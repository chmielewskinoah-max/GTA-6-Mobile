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
- **A3 Pistenraupen fahrbar** (0.26.0): die vier bisher statischen Raupen sind jetzt fahrbar.
  - Gleiches Ein-/Aussteigen und gleiche Steuerungs-Einstellung wie beim Schneemobil.
  - Höchstens ca. 35 km/h, träge, klettert sehr steile Hänge, bleibt am Hang stehen.
  - Kettenantrieb: Ketten laufen sichtbar, dreht auf der Stelle (Ketten gegenläufig).
  - Kamera höher und weiter hinten; Figur sitzt sichtbar in der Kabine.
  - Räumschild nur als Modellteil (eigene Gruppe `blade`), ohne Funktion – siehe Entscheidungen.
- **A4 Lifte detailreicher** (0.27.0): neues Modul `js/lifts.js`, `ski.js` plant nur noch Trasse und Stützen.
  - Talstationen: Gebäude mit Maschinenhaus, sichtbares Umlenkrad, Warteschlange (3 Gassen mit Gittern),
    Eingangsbogen, Drehkreuze, Kassenhäuschen, Liftwärter-Häuschen, Schilder, Lampen, Bänke.
  - Bergstationen: Ausstiegsplattform mit Rampe, Wegweiser mit Pistenschildern; Gondel oben zusätzlich
    „Panorama-Stüberl“ mit Aussichtsterrasse.
  - Stützen mit Rollenbatterien (Gondel 8, Sessel 6, Schlepp 4 Rollen), Seil liegt sichtbar auf den Rollen.
  - Gondel und Sessel kuppelbar: Reifenförderer mit drehenden Reifen, Abbremsen auf 0,3 bzw. 1 m/s,
    Beschleunigen auf 5 m/s; Gondeltüren öffnen/schließen, Sesselbügel öffnen/schließen.
  - Schlepplift: Bügel an Federrollen, Seil fährt beim Einsteigen aus und schnellt oben zurück;
    Einstiegsgasse mit Matte und Häuschen, Schild „Ausstieg“, Schleppspur.
  - Leistung: Kabinen, Sessel, Bügel, Türen, Reifen und Mitfahrer sind instanziert (je Lift wenige
    Draw-Calls); Lift-Update ca. 0,3 ms pro Bild, ferne Lifte werden seltener aktualisiert.

- **A5 Lifte benutzen** (0.28.0): neues Modul `js/liftride.js`, neuer Steuerzustand `lift` in `driving.js`.
  - Drehkreuze schwenken beim Durchgehen in Gehrichtung auf und danach wieder zu.
  - „Einsteigen“ erscheint im Einstieg, sobald eine Kabine / ein Sessel / ein Bügel in der Zone ist (auch Taste E).
  - Gondel: durch die Tür in die Kabine, sitzen; Berg- und Talfahrt. Sessel: sitzen mit Ski, Bügel schließt.
    Schlepplift: stehend auf Ski, eine Hand an der Stange, gleitet über den Schnee.
  - Während der Fahrt nur Umsehen (Wischen), kein Laufen, kein Aussteigen; Joystick und Sprung ausgeblendet.
  - Aussteigen automatisch: Gondel/Sessel auf der Ausstiegsseite vor der Lücke zum Ausgang,
    Schlepplift gleitet oben nach rechts aus der Spur.
  - Sessel und Schlepplift nur bergauf (oben gibt es keinen Einstieg), Talfahrt nur mit der Gondel.
  - Nur zu Fuß: Fahrzeuge können keine Lifte benutzen; eigenes Auto anfordern ist während der Fahrt gesperrt.
  - Getestet: Gondel hoch (240 s) und runter, Sessel (131 s), Schlepplift (63 s) – keine Sprünge,
    Figur bleibt im Sitz, steht danach auf der Plattform und kann durch den Ausgang hinausgehen.

### Zusammenfassung Block A

- **Fertig**: A1 Steuerungs-Einstellung, A2 Schneemobile, A3 fahrbare Pistenraupen, A4 detaillierte Lifte,
  A5 mit allen drei Liften fahren (siehe oben). Versionen 0.25.0 bis 0.28.0.
- **Offen für später**: Räumschild-Funktion der Pistenraupe (Schnittstelle vorbereitet), Skifahren,
  Liftkarten an der Kasse (die Kasse steht, verkauft aber noch nichts).
- **Entscheidungen und bekannte Probleme**: siehe die beiden Abschnitte unten.

### Block B – Flughafen und Flugzeuge

- **B1 Infrastruktur** (0.29.0): Der Flugplatz hatte schon Piste (860 m) mit Markierungen und Nummern,
  Rollweg mit drei Abzweigen, Vorfeld, Windsack, Parkplatz mit Zufahrt (Westallee), Terminal, Tower und Hangars.
  - Neu: Lampen der Pistenrandbefeuerung als echte kleine Leuchten (vorher nur Lichtpunkte bei Nacht).
  - Neu: Schwellenbefeuerung (grün/rot) und blaue Rollwegbefeuerung.
  - Neu: Abstellplätze mit gelber Führungslinie, Haltebalken und Flügelspitzen-Linien.
  - Neu: zwei Jet-Stellplätze vor dem Terminal (z ±16).
  - Neu: **Flugzeug-Tankstelle** am Südende des Vorfelds: Betonplatz mit Markierung, liegender Tank mit
    Auffangwanne, Leiter und Laufsteg, Zapfsäule mit Schlauchtrommel, Tankwagen, beleuchtetes Schild
    „FLUGBENZIN“; alles mit Kollision.
  - Abstellplätze und Tankstelle stehen als Daten in `AIRFIELD` (layout.js).

## Nicht geschafft

- Aus Block A nichts von dem, was verlangt war. Die Ski verschwinden nach dem Aussteigen wieder,
  weil es Skifahren noch nicht gibt.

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
- **Vorbereitung Räumschild**: Jedes Fahrzeug hat eine Liste `tools` für Anbaugeräte.
  - Ein Gerät ist ein Objekt mit `update(dt, ride, ctl)` und optional `resist(ride)` (Fahrwiderstand).
  - Die Pistenraupe liefert das Schild als eigene Gruppe `blade` am vorderen Drehpunkt.
  - Später: Schild-Objekt in `ride.tools` eintragen, eine Taste setzt `ctl.tool`; mehr ist nicht nötig.
- **Pistenraupen-Standorte**: Die bisherigen vier Abstellplätze bleiben, Raupen sind jetzt Fahrzeuge
  statt fester Hindernisse. Wer eine Raupe wegfährt, findet sie nach dem Neuladen wieder am Platz.
- **Gaspedal-Lage**: Gas liegt im Schneefahrzeug immer ganz rechts außen.
  - Die Einstellung „Gas und Bremse tauschen“ gilt nur für Autos, weil dort die Pedale links sitzen.

- **Lift-Bewegung über eine Fahrplan-Tabelle**: Jeder Lift hat ein Geschwindigkeitsprofil pro Station.
  - Daraus wird einmal eine Zeit-Weg-Tabelle berechnet; jede Kabine liegt um einen festen Zeitabstand versetzt.
  - Kabinen können sich so nie berühren, Bremsen und Anfahren sind weich (v² mit Glättung).
  - Gemessen: Gondel max. 2,5 m/s² und 0,3 m/s im Einstieg; Sessel 1 m/s im Ein-/Ausstieg.
- **Abstände**: Gondel alle 42 m (67 Kabinen), Sessel alle 24 m (61 Sessel), Schlepp alle 12 m.
  - Sesselbahn ebenfalls mit 5 m/s, damit sie als kuppelbare Bahn wirkt.
- **Türen der Gondel**: Die Türen öffnen erst kurz vor der langsamsten Stelle (unter 0,4 m/s) und
  schließen vor dem Beschleunigen; Aus- und Einstieg liegen auf beiden Seiten der Wende.
- **Gehänge nach außen versetzt**: Die Gehänge sitzen etwas außerhalb des Seils.
  - So streifen sie weder die Rollen noch den Querträger der Stützen.
  - Der Querträger reicht nur bis zur Innenseite.
- **Mitfahrer als Platzhalter**: Auf Sessel und Schlepplift sitzen bzw. stehen bunte Skifahrer-Figuren.
  - Sie wechseln mit jeder Runde zufällig; der Sitz des Spielers (A5) bleibt frei.
  - Gondeln fahren ohne sichtbare Mitfahrer.
- **Warteschlangen-Fläche**: Neben den Talstationen wird das Gelände für die Warteschlange eingeebnet.
  - Die Fußwege des Dorfs führen jetzt bis zum Eingangsbogen.
- **Laterne am Gipfel entfernt**: Die Laterne neben dem Gipfelrestaurant stand im neuen Panorama-Stüberl
  und wurde entfernt.

- **Eigene Gondelkabine**: Die Gondeln sind instanziert und haben dunkle, undurchsichtige Scheiben (billig zu zeichnen).
  - Fährt der Spieler mit, wird seine Kabine ausgeblendet und durch eine einzelne Kabine mit durchsichtigem Glas ersetzt.
  - So sieht man die Figur von außen und von innen die Landschaft.
- **Lage im selben Bild**: Die Figur wird vor dem Weiterrücken der Lifte gesetzt.
  - Dafür rechnet `LiftLine.poseAhead(i, dt)` die Lage des Fahrzeugs für das Ende des Bildes voraus.
  - Figur und Sitz laufen dadurch ohne Versatz mit.
- **Einstieg ohne Liftkarte**: Die Drehkreuze lassen jeden durch, die Kasse ist Kulisse.
  - Liftkarten können später an der Kasse verkauft und am Drehkreuz geprüft werden.
- **Sitzplatz**: Gondel immer auf der hinteren Bank (Blick in Fahrtrichtung).
  - Sessel: Platz auf der Gehwegseite. Schlepplift: rechte Seite des Bügels; ein Mitfahrer kann links dazukommen.
- **Ski**: Beim Sessel- und Schlepplift trägt die Figur rote Ski, die nach dem Aussteigen wieder verschwinden.
  - Skifahren gibt es noch nicht.

- **Piste bleibt 860 m lang**: Die Flugmodelle sind auf diese Länge abgestimmt.
  - Kleinflugzeug: Abheben nach ca. 250–350 m.
  - Jet: Abheben nach ca. 500–600 m.
  - Eine längere Piste hätte den Flugplatz in die Berge bzw. in die Schlucht verschoben.
- **Tankstelle ohne Spritverbrauch**: Es gibt im Spiel keinen Treibstoff.
  - Die Tankstelle ist Kulisse und Orientierungspunkt.
  - Eine Tankfunktion kann später an der Zapfsäule angehängt werden.

## Bekannte Probleme

- Kabinen, Sessel und Bügel sind keine Hindernisse.
  - Wer über das Geländer in die Fahrbahn bzw. in die Schleppspur läuft, wird nicht angestoßen.
- Am Sessellift steigt man oben direkt auf die Plattform aus, statt eine Rampe hinunterzufahren.

- Auf ein abgestelltes Schneemobil kann man nicht hinaufspringen; es ist nur ein seitliches Hindernis.
- Autos behandeln ein Schneemobil beim Zusammenstoß wie eine feste Wand.
  - Es wird nicht weggeschoben, das Auto bekommt eine Delle.
