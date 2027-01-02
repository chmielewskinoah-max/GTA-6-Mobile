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
  - Arcade-Physik: bis ca. 120 km/h (seit 0.38.0: 240 km/h), leichtes Rutschen, folgt dem Gelände.
  - Kollision mit Bäumen, Gebäuden, Liftstützen, Autos und Passanten.
- **A3 Pistenraupen fahrbar** (0.26.0): die vier bisher statischen Raupen sind jetzt fahrbar.
  - Gleiches Ein-/Aussteigen und gleiche Steuerungs-Einstellung wie beim Schneemobil.
  - Höchstens ca. 35 km/h (seit 0.38.0: 70 km/h), träge, klettert sehr steile Hänge, bleibt am Hang stehen.
  - Kettenantrieb: Ketten laufen sichtbar, dreht auf der Stelle (Ketten gegenläufig).
  - Kamera höher und weiter hinten; Figur sitzt sichtbar in der Kabine.
  - Räumschild nur als Modellteil (eigene Gruppe `blade`), ohne Funktion – siehe Entscheidungen.
- **A4 Lifte detailreicher** (0.27.0): neues Modul `js/lifts.js`, `ski.js` plant nur noch Trasse und Stützen.
  - Talstationen: Gebäude mit Maschinenhaus, sichtbares Umlenkrad, Warteschlange (3 Gassen mit Gittern),
    Eingangsbogen, Drehkreuze, Kassenhäuschen, Liftwärter-Häuschen, Schilder, Lampen, Bänke.
  - Bergstationen: Ausstiegsplattform mit Rampe, Wegweiser mit Pistenschildern (das „Panorama-Stüberl“
    an der Gondel ist seit 0.88.0 entfernt).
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
- **B2 Fliegen** (0.30.0): sechs Kleinflugzeuge und zwei Privatjets auf dem Vorfeld sind fliegbar
  (`js/planes.js`, Bedienung und Anzeigen in `js/flightui.js`, neuer Steuerzustand `fly` in driving.js).
  - Ein-/Aussteigen (Aussteigen nur am Boden im Stillstand), Bugradlenkung, Bremse, Gas-Schieber,
    Fahrwerk mit Animation, Verfolger- und Cockpitkamera mit Rundinstrumenten, HUD und Warnungen.
  - Flugmodell: Auftrieb ~ Tempo² und Anstellwinkel, Strömungsabriss mit Warnung, Steigen kostet Tempo.
  - Landung prüft Fahrwerk, Sinkrate, Schräglage, Nicklage, Schiebewinkel, Tempo und Gelände.
  - Absturz: Explosion, Trümmer, Feuer und Rauch, Tod mit Titel „Flugzeug zerschellt“, Neustart
    „Flughafen“ vor dem Terminal; das Wrack brennt, nach 75 s steht (unbeobachtet) ein neues Flugzeug da.
  - Gemessen (Test im Spiel): Kleinflugzeug hebt nach ~100 m bei 115 km/h ab, steigt mit 3–4,5 m/s,
    fliegt bis ~290 km/h; Jet hebt nach ~230 m bei ~200 km/h ab, steigt mit ~14 m/s, bis ~560 km/h.
  - Geparkte Flugzeuge sind ein einziges Objekt (Rumpf + Fahrwerk + Propeller): 8 Flugzeuge kosten
    auf dem Vorfeld ~19 Draw-Calls inkl. Schatten (unzusammengefasst wären es ~58).
- **B3 Abstürze und Grenzen** (0.31.0):
  - Hindernisse in der Luft: 10–12 Prüfpunkte je Flugzeug (Nase, Flügel, Leitwerk, Bauch, Dach)
    fahren jedes Bild die Strecke seit dem letzten Bild ab (`world.segmentHit`, kein Durchtunneln
    auch bei 500 km/h). Getroffen werden Gebäude, Mauern, Masten, Liftstützen, Baumstämme und
    -kronen, Dächer und andere Flugzeuge. Kosten: ~0,04 ms pro Bild.
  - Liftseile: Die vom Flügel, vom Rumpf (Bauch–Seitenleitwerk, Nase–Bauch) und vom Höhenleitwerk
    überstrichenen Flächen werden gegen die Seilstücke geprüft (`liftSys.cables`).
  - Kartenrand (320 m vor dem Rand) und Höhe über 950 m: „KEHRE UM!“ mit Countdown, nach 7 s
    bricht das Flugzeug in der Luft auseinander; am Rand (25 m) bzw. über 1150 m sofort.
  - Zerstörte Flugzeuge: Wrack brennt, nach 75 s (in der Luft zerbrochen: 35 s) steht ein neues auf
    dem Platz, sobald niemand in der Nähe ist. Irgendwo abgestellte Flugzeuge kehren nach 2 Minuten
    zurück, wenn weder sie noch ihr Platz im Blick sind.
  - Getestet: Gebäude, Baum, Liftstütze, Liftseil, geparkter Jet, Kartenrand, Höhengrenze, Umkehren
    (Warnung erlischt), neues Flugzeug nach Absturz, Rückkehr eines verlassenen Flugzeugs; Start und
    Landung beider Typen weiterhin ohne Fehlalarm.

### Zusammenfassung Block B

- Flugplatz mit Befeuerung, Abstellplätzen und Flugzeug-Tankstelle (0.29.0).
- Sechs Kleinflugzeuge und zwei Privatjets fliegbar: Steuerung, Flugmodell, HUD, Cockpit (0.30.0).
- Abstürze an allem, was im Weg steht, Kartenrand/Höhengrenze, Respawn der Flugzeuge (0.31.0).
- Keine Sounds (kommen später).

### Block C – Waffen

- **C1 Treffer-System (0.32.0)**:
  - `js/weapons.js`: fünf Waffen (Werte siehe Datei), Inventar mit Magazin/Reserve, Speicherung
    (`opencity.weapons.v1`), bleibt beim Tod erhalten.
  - `js/combat.js`: allgemeines Trefferziel-System. Jedes Ziel meldet sich mit `test(Strecke)` und
    `hit(Treffer)` an – Passanten einzeln, alle Autos als ein Ziel, der Spieler als eines. Ein Mitspieler
    würde später genauso ein Ziel (und Schütze `source`) sein.
  - Schussbahn: Trefferziele, Hindernisse (`world.segmentHit`, in 40-m-Stücken), Gelände (Abtasten mit
    wachsender Schrittweite), Wasser. Kosten: ~0,06 ms pro Schuss, auch auf 450 m.
  - Passanten: Lebenspunkte, Kopf ×3 / Beine ×0,65, Taumeln + Panik, schwerer Treffer wirft um, Tod →
    Ragdoll, 22 s liegen, dann versinken (max. 10 Tote gleichzeitig). Tote zählen nicht zur Sollzahl,
    es kommen sofort neue Passanten außer Sicht nach.
  - Autos: Scheiben (Riss/Bruch), Reifen platt, Zustand sinkt (Brand bei 0).
  - `Heat`: zählt Straftaten (Schüsse, Verletzte, Tote, beschossene Autos), baut über die Zeit ab –
    Andockpunkt für ein späteres Fahndungslevel. Noch ohne Polizei und Anzeige.

- **C2 Schießen (0.34.0)**:
  - `js/gunmodels.js`: Modelle aus Kästen/Zylindern mit Vertexfarben, je Waffe ein Mesh, ein gemeinsames
    Material. Punkte für Griff, Mündung, Auswurf, Handschutz und Magazin. Dazu SVG-Symbole (für HUD,
    Waffenrad und später den Laden).
  - `js/gunplay.js`: Waffe hängt am Oberkörper der Figur; beide Arme per 2-Knochen-IK an Griff und
    Handschutz. Haltung gesenkt ↔ Anschlag wird überblendet, der Lauf zeigt genau auf den Zielpunkt
    (Abweichung im Test < 0,01 rad, Hände < 1 cm am Griff).
  - Kamera (`camera.js`): Schulterversatz nach rechts (weicht vor Wänden aus), kürzerer Abstand und
    tieferer Blickwinkel beim Zielen; die Bildmitte ist der Zielpunkt.
  - Kosten: Zielen + Dauerfeuer ≈ 0,09 ms pro Bild, mit Waffe ohne Schießen ≈ 0,01 ms.
  - Effekte aus den vorhandenen Pools (Glühen, Rauch, Trümmer); Leuchtspuren als eine InstancedMesh
    (max. 40). Das Mündungslicht nutzt das eine schon vorhandene Effektlicht – kein zusätzliches Licht.

- **C3 Waffenläden (0.35.0)**:
  - `js/gunshops.js` baut einen Laden (12 × 10 m, eingeschossig) mit dem Innenraum-Bausatz. Zwei
    Stile: Stadt (dunkle Fassade, Gitter) und Skidorf (Holz, Fensterläden, Schnee auf dem Dach).
  - Stadt: zwei Viertel eines Blocks werden wie bei der Werkstatt „verworfen“ (gleiche Zufallsfolge,
    der Rest der Stadt bleibt unverändert). „Kaliber“ Block (1, 0), „Zielwerk“ Block (−2, −1).
  - Skidorf: eigener Bauplatz in `planSki` (ebnet das Gelände, keine Bäume), Fußweg-Abzweig.
  - Neonschilder: Canvas-Textur mit Leuchtröhren-Optik (Glühen + heller Kern), `MeshBasicMaterial`
    (leuchtet auch tagsüber), mit `polygonOffset` vor der Tafel (kein Flimmern aus der Ferne). Nachts
    zusätzlich farbige Leuchtpunkte. Keine echten Lichtquellen.
  - Waffen an der Wand: dieselben Modelle wie in der Hand (`gunGeometry`), in die Gebäude-Töpfe
    eingefügt – keine zusätzlichen Meshes.
  - Kosten: in der Nähe eines Ladens 10–20 Draw-Calls mehr (mit Schatten), Bildzeit unverändert.
  - Kaufmenü `js/gunshopui.js` nutzt die Optik des Fahrzeug-Menüs (`gm-*`), Geld aus `garage.js`,
    Waffen und Munition aus `weapons.js` (gespeichert).

### Zusammenfassung Block C

- Treffer-System: Waffendaten, Inventar mit Speicherung, Treffer an Passanten, Autos, Gelände (0.32.0).
- Schießen: Waffe in der Hand, Zielen, Zielhilfe, Feuern, Nachladen, Waffenrad, Zielfernrohr, Effekte (0.34.0).
- Drei Waffenläden mit Neonschild, Kartensymbol und Kaufmenü (0.35.0).
- Keine Sounds (kommen später). Noch keine Polizei/Fahndung (die Straftaten werden schon gezählt).

### Wünsche nach Block C

- **Flugleistung (0.36.0)** (Wunsch: doppelt so viel Power, kaum Auftrieb, schneller Strömungsabriss):
  - Ursache: kein Programmfehler, sondern die Abstimmung. Vollgas gab nur ca. 0,37 g (Kleinflugzeug)
    bzw. 0,44 g (Jet); beim Kleinflugzeug ließ der Schub mit dem Tempo um bis zu 45 % nach.
  - Der Formwiderstand wird aus Schub und Höchsttempo berechnet. Mehr Schub allein hätte die
    Flugzeuge darum nie schneller gemacht.
  - Losgelassen hielt das Flugzeug bis zu 11,5° Steigwinkel, das Kleinflugzeug schaffte aber
    dauerhaft nur ca. 8° → es wurde langsamer bis zum Abriss (im Test 132 → 91 km/h).
  - Neu: `POWER = 2` (Schub = Grundschub × 2 × Gas), `vref` = bisheriges Höchsttempo (daraus der
    Widerstand), `vmax` wird für die Anzeige ausgerechnet (375 bzw. 804 km/h).
  - Tempo-Schutz im losgelassenen Steigflug, Vorsteuerung der Nickrate in Kurven (die Regelung
    erreichte bei hohem Tempo nur ca. die halbe Last).
  - Kartenrand-Autopilot (siehe Entscheidungen).
- **Privatjets (0.37.0)** (Wunsch: hochwertige Privatjets; Rückfragen beantwortet: zwei
  verschiedene Jets, dunkel mit Gold, Luxus-Kabine, Höchsttempo ca. 800 km/h passt):
  - `js/jets.js`: „Aurex Empyra 12“ (`jet`, groß) und „Aurex Velura S“ (`jetS`, sportlich).
  - Fensterlöcher werden aus der Rumpfhaut ausgeschnitten (Dreiecksnetz in der Abwicklung,
    `THREE.ShapeUtils.triangulateShape`), daher keine übereinanderliegenden Flächen.
  - Maße für Flugmodell, Kollision, Aufsetz- und Prüfpunkte rechnet `jetLayout()` aus dem
    Bauplan aus – Modell und Hitbox passen immer zusammen.
- **Lift-Tempo und schnellere Schneefahrzeuge (0.38.0)** (Wunsch: Lift im Sitzen verdoppeln
  bzw. überspringen, zwei Knöpfe kurz nach der Abfahrt; Schneemobil und Pistenraupe etwa doppelt
  so schnell. Rückfragen beantwortet: Stufen 1×/2×/4×, Überspringen mit Abblenden und normalem
  Aussteigen oben, Höchsttempo und Beschleunigung verdoppeln, Knöpfe rechts unten):
  - `js/liftride.js`: `cycleSpeed()`, `skip()`, `stepSkip()`; `js/lifts.js`: Faktor `L.mul` für
    den Takt einer Liftlinie; Knöpfe `#lift-ui` und Abblende `#lift-fade` (in `index.html`).
  - `js/rides.js`: Schneemobil `vmax` 240 km/h, `accel` 14,4; Pistenraupe 70 km/h, `accel` 4,6.
- **iPad-Vollbild, Lifte ×2, neue Schneefahrzeuge (0.39.0)** (Wunsch: auf dem iPad unten kein
  Balken mehr; Lift doppelt so schnell – Station und Strecke –, 2×/4× bleiben obendrauf;
  Schneemobile und Pistenraupen detaillierter, Pistenraupe mit nicht funktionsfähigem Seilarm.
  Rückfragen beantwortet: alle drei Schneemobil-Bauformen, Ausleger nach vorne über die Kabine
  wie im echten Betrieb, Pistenraupe rot wie bisher):
  - `js/viewport.js` (neu): `measureViewport()`, `viewW()`, `viewH()`; CSS-Variable `--vgap`
    (in 0.39.1 ersetzt durch `--app-h` und die Mindesthöhe der Seite, siehe Entscheidungen).
  - `js/lifts.js`: `LIFT_RATE = 2`; `js/liftride.js`: Schlepplift-Phase `wait`.
  - `js/snowcraft.js` neu geschrieben (Baukasten `Kit`), `js/rides.js`: `SLED_VARIANTS`,
    `SLED_LINEUP`.
- **iPad-Balken, zweiter Anlauf (0.39.1)** (Rückmeldung: Balken unten in der iPad-App weiterhin da;
  Frage, ob Bedienfehler, Spielfehler oder nicht behebbar): iOS-Fehler (WebKit 301108), kein
  Bedienfehler. Umgehung über die Mindesthöhe der Seite, Anzeige „Bild · Bildschirm“ im
  Pause-Menü zum Nachprüfen auf dem Gerät (Entscheidungen: „zweiter Anlauf“).
- **Lift-Feinschliff, Bremsen (0.40.0)** (Wunsch mit Bildern: TEMPO zusätzlich 8×, 1×/2×/4×
  bleiben; Bremse vor allem bei Autos ca. 50 % stärker; Schilder an Ein-/Ausgang der Lifte hängen zu
  tief, schweben in der Luft, sind von hinten unsichtbar; steile Stelle der Gondel vor der
  Bergstation entschärfen – vorherige Stützen höher und/oder diese niedriger; Sitzhaltung in der
  Gondel natürlicher, nicht mit nach vorn ausgestreckten Armen):
  - `js/liftride.js`: `LIFT_SPEEDS = [1, 2, 4, 8]`; Sitzhaltung in `pose()` (Schulter auch um y
    gedreht, in `finish()` zurückgesetzt).
  - `js/traffic.js`: `BRAKE_GAIN = 1.5` (Spielerauto, Bremse und Gegenbremsen beim Rückwärtsrollen);
    `js/rides.js`: Schneemobil `brake` 16 → 24, Pistenraupe 8 → 12.
  - `js/lifts.js`: `portalSign()` und `plate()` im Stationsrahmen; Schlepplift-Schilder mit Platte.
  - `js/ski.js` `layoutLift()`: Glätten der Stützenhöhen und Zusatzstütze (siehe Entscheidungen).
- **Spawnpunkt, Lift-Kamera, Nachlade-Fehler (0.41.0)** (Wunsch: im Lift auch links umsehen –
  rechts liegen jetzt die Lift-Knöpfe; im Lift zoomen; standardmäßig weiter weg und die Gondel
  mittig, auch von der Seite; bei hohem Tempo hängt die Kamera hinterher. Seit dem Waffen-Update
  lädt „Nachladen“ das Spiel neu und „Neu laden“ im Menü geht nicht. Statt „Zufällig“ beim Tod ein
  Spawnpunkt: auf der Karte festlegen, nur auf erkundeten Stellen, dort auch beim Spielstart; ohne
  eigenen das Skigebiet. Rückfragen beantwortet: Auswahl nach dem Antippen, Skidorf als Standard,
  Tod-Auswahl Stadt · Unfallort · Spawnpunkt, Zoom mit zwei Fingern):
  - `index.html`/`js/main.js`: Menüknopf heißt jetzt `btn-pagereload` (vorher doppelte ID
    `btn-reload`, `getElementById` traf den Waffenknopf).
  - `js/controls.js`: `setLookAll()` (kein Joystick, ganzer Bildschirm schaut), zweiter Finger =
    Pinch-Zoom (`zoom` in `read()`), Mausrad auf `#touch-layer`, `gesturestart` gesperrt.
  - `js/camera.js`: Modi `lift`/`gondola` mit `ride: true` (7,5 / 9,5 m), `zoom()` mit Faktor
    0,35–2,4 (`rideZoom` bleibt), Blickpunkt fährt mit dem Fokus mit (nur der Rest wird geglättet),
    Zoom ohne Hindernis weich in beide Richtungen.
  - `js/liftride.js`: Fokus = Mitte von Kabine/Sessel, beim Ein-/Aussteigen von/zur Figur überblendet.
  - Neu `js/spawnpoint.js` (localStorage `opencity.spawnpoint.v1`); `js/survival.js`: Modus
    `spawn`, `freeAt()`, `spotAround()`, `spawnSpotNear()`, `placeAtSpawn()`; `js/bigmap.js`:
    `pick()` mit Auswahl, `resolve()`, Spawn-Symbol; `js/minimap.js`: Symbol `spawn` (gelbes Haus).
  - `js/settings.js`: Option `random` → `spawn`, gespeichertes `random` wird zu `spawn`.

- **Werkstatt-Tuning (0.42.0)** (Wunsch: Auto-Upgrades, vorher Rückfragen; Antworten: in der
  Werkstatt mit Kamera aufs Auto; Leistung Motor, Turbo mit Ladedruck-Anzeige, Bremsen, Reifen &
  Fahrwerk; Optik Lack mit Lackart und Zweitfarbe fürs Dach, Felgen mit Farbe, Spoiler,
  Tieferlegung, Scheibentönung, Neon; Reparieren kostet Geld, Gratis-Reparatur fällt weg, auch für
  geklaute Autos. Nachtrag: Rolltor, das sich beim Ranfahren in einer Animation öffnet,
  Einfahr-Animation, zuerst „Reparieren“ wenn beschädigt, dann Upgrades, Ausfahr-Animation):
  alles umgesetzt. Rolltore an Stadt- und Flugplatz-Werkstatt, dazu eine neue Halle mit Rolltor
  an der Tankstelle. Gemessen (Fiamma, alles Stufe 3): 0–200 3,8 statt 5,3 s, Bremsweg aus
  150 km/h 11,6 statt 15,2 m.
  - Neu: `js/tuning.js` (Teile, Preise, `applyTune` → `c.perfT`/`c.handT`/`c.turbo`/`c.snowK`),
    `js/workshop.js` (Tore, Ein-/Ausfahrt, Kamera), `js/tuningui.js` (Menü), `js/carlook.js`.
  - `js/traffic.js`: Physik liest `c.perfT || t.perf`, Turbo-Ladedruck `c.boost`, `setLook()`.
    `js/driving.js`: `carCtl.auto` (Werkstatt fährt), `refreshTune()`, BOOST-Balken im Tacho.
  - `js/damage.js`: `CLEAN`-Zustand, Lackarten/Tönungen, `setLook()`, `rimGeo()`, `lookCars`.
  - `js/world.js`, `js/interiors.js`, `js/outskirts.js`: Toröffnung, Tor-Kollision und `bays`
    (Tor, Halteplatz, Hallenmaße); neue Halle an der Tankstelle. `js/daynight.js`: `studio`.
  - `js/garage.js`: `buyPerf`, `buyLook`, `refreshCar`, `saleOffer`/`sellCar` statt
    `offer`/`sellCurrent`. Entfernt: Gratis-Reparatur (`survival.js`), Verkaufen-Knopf
    (`garageui.js`, `#btn-sell`). Minimap-Symbole der Werkstätten kommen aus `world.bays`.

- **Skifahren (0.43.0)** (Wunsch: einfaches, aber sehr gutes Skifahren – direkt, flüssig, schnell
  ab der ersten Fahrt, „lieber wenige Dinge perfekt als viele halb fertig“; Reihenfolge
  Fahrgefühl → Steuerung → Kamera und Effekte → Tricks → Shop, nach jedem Schritt testen und
  committen. Antworten auf die Rückfragen: Rails einfach rutschen, Stürze nachsichtig, Rekord =
  beste Runde, Sporthaus begehbar wie das Jagdhaus): alles umgesetzt.
  - Fahrgefühl: eigene Physik in `js/skiing.js` (Zustand `ski` in `driving.js`), fester
    Zeitschritt 1/120 s mit Darstellung dazwischen → 30 und 60 Bilder fahren gleich.
  - Steuerung: `js/skicontrols.js` (LINKS/RECHTS mit beliebig vielen Fingern, Gesten, Tastatur,
    Hinweise einmalig), Einstellung „Ski: Empfindlichkeit“.
  - Kamera/Effekte/Ton: Ski-Kamera in `skiing.js`, `js/skifx.js` (Spuren, Schneestaub, Ton).
  - Tricks: Drehungen, Salti, Grab, Halfpipe, Box/Rail, Landungsbewertung, Sturz mit Ragdoll und
    Wiederaufstehen nach ~1,9 s (`main.js` `updateSkiResume`), Punkte/Rekord in `js/skitricks.js`
    (localStorage `opencity.skirecord.v1`).
  - Shop: `js/sportshop.js` (Innenraum im hohlen Erdgeschoss des Chalets, `ski.js` `walkIn`),
    `js/skishop.js` (`SkiLocker`, localStorage `opencity.skis.v1`; `SkiShopMenu`), Modelle in
    `js/skimodels.js`. Waffenrad: `guns.skiWheel` (main.js) liefert die Ski, solange man im
    Skigebiet ist (x < −1650 und Schnee). Lifte: `carCtl.enterLift(c, skiModel, keepSki)`,
    `liftRider.gear` = `skiing.gear` statt der roten Platzhalter-Ski.
  - Gesamttest (automatisch, im Browser ohne echtes Gerät): alle 7 Pisten mit einem Testfahrer von
    oben bis unten (27–135 s, bis 99 km/h, nie länger als 0,7 s gestanden, nie durch den Boden);
    alle drei Schanzen mit und ohne Absprung an der Kante; 360, Backflip, Frontflip + Grab, späte
    Ansage, Querlandung = Sturz, Wiederaufstehen, Rail, Box, Halfpipe, Baum frontal, Tod auf Ski;
    Landungen aus 4/8/11 m; Touch mit zwei Fingern (lenken + umsehen, beide = bremsen, Gesten,
    abgebrochene Touches); Tastatur; Kaufen, Neuladen, Waffenrad, alle drei Lifte, Pause, Tod.
    Alles bei 60 und 30 Bildern; gleich viele Entscheidungen des Testfahrers vorausgesetzt, sind
    die Zeiten auf die Zehntelsekunde gleich. Laufen, Autos, Schneemobile, Pistenraupen, Waffen,
    Lifte, Karte und Navi: Regressionstests ohne Auffälligkeiten.
  - Nicht gemacht (laut Wunsch nicht Teil davon): neue Pisten, Lifte oder Gebäude (außer dem
    Sporthaus), Zeitrennen, Snowboard, Lawinen, Änderungen an Autos, Waffen, Flugzeugen.
  - Der alte Punkt „Keine Sounds (kommen später)“ aus Block B/C gilt fürs Skifahren nicht mehr:
    es gibt einen synthetischen Ski-Ton (Fahrtwind, Kantenkratzen, Landung).

### Update „Mehr Leben“ (ab 0.44.0)

Reihenfolge wie besprochen: Innenräume → Fenster → Geräusche → Wind/Vögel → Tagesablauf → Wetter →
Menü-Dinge (Handy, Statistik, Fotomodus, Datums-Ereignisse) → Gesamttest.

- **Leben 1: Innenräume in Stufen + Wohnung** (0.44.0)
  - `js/rooms.js`: Räume melden Hülle, Einrichtung und Öffnungen an. Einrichtung entsteht ab ~25–40 m
    scheibchenweise (`work`, wenige ms pro Bild); Materialien werden beim Laden über `rooms.warm`
    übersetzt. Drinnen: `preRender` blendet alles aus, was nicht durch eine Öffnung zu sehen ist
    (inkl. Schattenwerfer nach Sonnenstand), `postRender` stellt es wieder her.
  - `detached` (Wohnung): Raum liegt auf y = 600 über dem Turm, die Außenwelt wird gar nicht
    gezeichnet. Kollisionskörper nur, solange man drin ist (`world.addStatic`), weil Flugzeuge dort fliegen.
  - Fensterblick: sechs Ansichten der Stadt werden hinter der Blende mit dem normalen Bild gerendert und
    per `copyFramebufferToTexture` übernommen (ein Render-Target hätte alle Shader neu übersetzt). Ändert
    sich die Uhrzeit, wird je Bild eine Seite erneuert.
  - Lampen der Wohnung: 16 Punkte mit Abfall im Shader des Bausatzes (`ctx.lamps`), keine echten Lichter –
    die Zahl der Lichtquellen in der Szene darf sich nicht ändern.
  - `js/instpool.js`: ein InstancedMesh je Detailstufe, je Bild werden nur sichtbare Instanzen (und
    Schattenwerfer in der Nähe) einsortiert.
  - Messung Zeichenaufrufe / Dreiecke 0.43.0 → 0.44.0: Stadt 282/1777k → 235/1118k, Skidorf
    174/691k → 144/496k, Waffenladen innen 287/1790k → 170/823k, Diner innen 270/1039k → 157/392k;
    Summe über 15 Messpunkte 3484/15,2 Mio. → 2556/9,0 Mio. Wohnung selbst: 13 Aufrufe, 79k Dreiecke.
  - Bildvergleich drinnen mit/ohne Ausblenden an 180 Standpunkten zu vier Uhrzeiten: höchstens
    0,24 % abweichende Bildpunkte.
  - Nebenbei: geschleuderte/tote Figuren bleiben jetzt auch auf Zwischendecken und Dächern liegen
    (`ragdoll.js` `groundUnder`).
- **Leben 2: Fenster** (0.45.0)
  - `js/windows.js`: Räume hinter den Scheiben sind gemalte Karten, die der Fassaden-Shader perspektivisch
    versetzt („Interior Mapping“) – keine zusätzliche Geometrie. `emissiveMap` ist eine Maske: rot = Glas,
    grün = Jalousie, blau = Ladenschild. Licht je Fenster nach eigenem Zeitplan (Zeit seit Mittag).
  - Läden: feste Zuordnung Name → Einrichtung, Öffnungszeiten, Rollladen fährt sichtbar, Schild flackert.
  - `fit()` in `world.js`: Fassaden-Kacheln so strecken, dass an Hausecken nie halbe Fenster stehen.
  - Warnlichter (`Beacons`): ein Points-Objekt für die ganze Karte.
  - Bildzeit im Software-Renderer an fünf Fassaden-Plätzen (0.43.0 / 0.44.0 / 0.45.0): Mittel
    719 / 622 / 677 ms, also trotz neuer Fenster schneller als vor dem Update; Texturen 99 → 87.
- **Leben 3: Geräusche** (0.45.0)
  - `js/ambience.js`: alles synthetisch am Audio-Kontext von `audio.js`; Werte nur zehnmal je Sekunde.
    `buildGraph(ctx, ziel)` läuft auch in einem `OfflineAudioContext` (Pegelmessung im Test).
  - Eigener Regler „Umgebungsgeräusche“. `audio.extra` hält den Kontext am Leben, wenn nur der
    Motorsound auf 0 steht; sind beide aus, wird er angehalten.
  - `js/schedule.js`: Tageskurven (Verkehr, Fußgänger, Lifte) für Geräusche und Tagesablauf.
- **Leben 4: Wind und Vögel** (0.46.0)
  - `js/nature.js`: `WIND` ist der eine Wind für alles (Bäume, Gras, Fahnen, Rauch, Geräusch). `sway()` hängt die
    Bewegung in den Vertex-Shader der Bäume – keine Rechnung je Baum auf der CPU.
  - Vogelschwärme: Bahnen und Flügelschlag komplett im Shader, ein Zeichenaufruf. Tauben: höchstens 8 echte Vögel.
  - Rauch und Schneefahnen: ein Points-Objekt, nur sichtbar, wenn man im Bergland ist.
- **Leben 5: Tagesablauf** (0.47.0)
  - `js/daily.js` prüft nur alle 2 s die Uhrzeit und stellt Zielzahlen (`traffic.setScale`, `npcs.setScale`); Autos und
    Leute verschwinden dadurch nie im Bild, sondern nur weit weg oder außer Sicht.
  - `js/npcacts.js`: `Acts` verwaltet Plätze (Bänke, Haltestellen) und Posen. Leute mit `staff` (Bote, Polizei) zählen
    nicht zur Dichte und werden nicht versetzt. Nach einer Haltestelle läuft `npc.via` erst um das Häuschen herum.
  - `js/scenes.js`: höchstens eine Szene, Start nur außer Sicht, Ende ab 150 m. Szenenautos tragen `car.scene`.
  - `js/airtraffic.js`: gerechnet wird in Bahn-Koordinaten (Fahrtrichtung +z), am Ende gespiegelt – Anflug von Süden,
    Start nach Norden. Der umgekehrte Weg führte durch die Berge (im Test gefunden: 41 m unter dem Boden).
  - `js/dots.js`: alle beweglichen Lichter (Raupen, Flugzeug, Blaulicht) in einem Zeichenaufruf; keine neuen Lichtquellen.
  - Lifte: `L.run` (0–1) bremst das Seil; nachts leer (`L.empty`), Neustart im Umkreis von 38 m um eine Station.
- **Leben 6: Wetter** (0.48.0)
  - `js/weather.js`: zwei unabhängige Wetterlagen (`city`, `ski`), dazwischen Überblendung nach x (−1100 … −1420).
    `KINDS` = Zielwerte, Dauer, Folgewetter. Ausgegeben wird an: `dayNight.wx`, `WIND.storm`, `nature.weather`,
    `ambience.weather`, `npcs.acts.rain`, `traffic.wet`, `WET` (Straßen), `apartment.weather()` (Fernseher).
  - Teilchen: Lage = `fract(Saat + Drift − Kamera/Kasten)` im Vertex-Shader, dadurch in der Welt verankert, ohne je
    ein Teilchen auf der CPU zu bewegen. `world.coverGrid` liefert Dachhöhen (32 × 32 m), darunter bleibt es trocken.
  - `js/wet.js` hängt sich in den Shader von Asphalt und Gehwegen; trocken nur eine Abfrage. Hallenböden nutzen
    eigene Materialien, das Vorfeld bekam deshalb `mats.apron` statt `mats.concrete`.
  - `dayNight.overcast()` tönt die Tageszeit-Farben ab; `dayNight.lightDist` = Sichtweite für Lichtpunkte im Nebel.
- **Leben 7: Handy, Statistik, Fotomodus, Feste** (0.49.0)
  - `js/stats.js` ist die Quelle: misst je Bild Strecke/Tempo, erkennt Sprünge, Raserei, Drifts und meldet sie über
    `stats.on(fn)`. `js/messages.js` und `js/phone.js` hören nur zu. Einzelne Zähler kommen über kleine Haken
    (`damage.onExplode`, `survival.onDie`, `garage.onSale`, `guns.onShots`).
  - Speicher: `opencity.stats.v1`, `opencity.messages.v1`, `opencity.photos.v1` (höchstens 12 kleine JPEGs, bei vollem
    Speicher fallen die ältesten weg).
  - Fotomodus: `photo.frame()` ersetzt in `main.js` das normale Bild, die Spielzeit steht. Gezeichnet wird nur, wenn sich
    etwas geändert hat (schont den Akku). Aufnahme in höherer Auflösung, danach wird die alte wiederhergestellt.
  - `js/festive.js`: alle Lichterketten sind zwei Punktwolken (Dorf, Stadt), das Feuerwerk eine dritte. Die Funken bekommen
    nur Startwerte, die Bewegung rechnet der Vertex-Shader. Neue Bereiche werden nachgeladen und sammeln sich an, solange nicht
    gezeichnet wird (sonst fehlten Raketen nach dem Verlassen eines Raums).
  - Baut erst, wenn ein Fest gilt; ausgeschaltet bleiben nur ein paar Abfragen je Sekunde.
- **Leben 8: Abschluss** – Vergleich 0.43.0 → 0.49.0 (Software-Renderer, 844 × 390, 12 Orte Tag/Nacht): 6167 → 5687 ms in
  Summe (−8 %), JS-Median 0,2–0,6 ms je Bild vorher wie nachher. Der Gewinn kommt aus Leben 1 (Räume nur in der Nähe) und
  trägt alles, was danach dazukam.
- **Weniger kahle Wände 0.52.2**: zwei neue Schichten `seite` und `seiteZ` (Putz, Ziegel) im Fassadenstapel, jetzt 20 Schichten.
  `house()` teilt Brandwände: Erdgeschoss glatt (steht meist hinter dem Nachbarhaus), darüber kleine Fenster mit denselben
  unechten Räumen. `Builder.attic` setzt Dachbodenfenster in Giebel ab 2,3 m Höhe (Topf `hD`, nur in der Nähe). Keine neuen Shader.
- **Schwarze Häuser 0.52.1** (Bildschirmfotos vom iPhone: alle Stadthäuser schwarz): Die Bilddaten der Fassaden wurden
  nach dem Hochladen freigegeben (38 MB). Verliert der Browser den Grafikspeicher (`webglcontextlost`, auf iOS beim
  App-Wechsel oder bei wenig Speicher), lud three.js danach leere Texturen. Nachgestellt mit `WEBGL_lose_context`.
  - `FacadeGuard` in `city/facade.js`: malt nach `webglcontextrestored` neu, liest beim Start und bei jeder Rückkehr je
    einen Bildpunkt zurück und lädt bei Bedarf neu hoch. Das Umgebungslicht (PMREM) entsteht ebenfalls neu.
  - Notbehelf `wPlain` im Shader: ohne Bild gibt es Putz mit gerechneten Fenstern statt Schwarz.
- **Neue Werkstätten 0.52.0** (Wunsch: Rolltor zu, automatisch rein, Kamera außen, kurz schwarz, Begrüßung auf Englisch, innen viel
  detaillierter; Antworten auf Rückfragen: drei eigene Stile, sichtbarer Mechaniker mit Stimme, kurze Umbau-Szene, vorwärts raus mit Szene)
  - Ablauf in `workshop.js`: Zustände `enter` → `inside` → `exit`. `fadeTo(t, work)` blendet ab und führt `work` im Schwarzen aus.
    `exitPath` prüft mit `garage.fits`, ob rechts, sonst links, sonst geradeaus frei ist; fahrende Autos zählen nicht, auf die wartet `gap`.
  - Hallen (`halls.js`, `hallrooms.js`) sind losgelöste Räume genau über der echten Werkstatt (y 520/540, gleiche x/z), also wie die
    Wohnung: gleicher Bausatz, gleiche Lampen-Uniforms, **keine neuen Shader** (geprüft: Zahl der Programme bleibt 102).
    `approach()` baut ab 90 m alle 5 Bilder einen Schritt (10–12 Schritte je Halle), der Rest passiert notfalls hinter der Blende.
  - Licht: `halls.light()` überschreibt nach `dayNight.follow` jedes Bild Sonne, Himmel, Nebel und Belichtung; nach dem Verlassen stellt
    `dayNight` alles selbst wieder her. `halls.beforeDraw` rechnet die Lampen in Kamerakoordinaten um.
  - `c.indoor` (kein Rauch, keine Scheinwerfer-Lichtkegel, kein Einsinken) und `c.shopPos` (Speicherort = echte Werkstatt).
  - Umbau: `shop.work(kind, farbe, apply, done)`; gekauft wird erst in `apply` (mitten in der Szene), vorher wird die Vorschau zurückgenommen.
  - Außen (`shopfronts.js`): eine gemeinsame Schildertextur (1024²) mit Leuchtbild, Fassade mit etwas Eigenlicht (Fronten liegen im
    Schatten), Tore mit eigenem Bild – beim Öffnen wandert der untere Teil des Bildes nach oben (`map.repeat.y`).
  - Stimmen: mit der freien Sprachsynthese Kokoro (Apache-2.0) erzeugt, je Werkstatt eine mp3 mit allen Sätzen und Zeitmarken in
    `shopvoice.js`. Lautstärke hängt an „Umgebungsgeräusche“; ohne Ton bleiben die Untertitel.
- **Aufgeräumt 0.51.1**: altes Straßenraster (`BLOCK`, `HALF_BLOCKS`, Schalter `NEU`/`city/flag.js`) aus allen Modulen entfernt, dazu die
  Fassaden- und Ladentexturen der alten Stadt. `windows.js` enthält nur noch Zimmer, Lichtzeiten und das Material der Vorstadthäuser.
  - Geprüft: 9 Bilder vorher/nachher praktisch gleich (höchstens 0,1 % abweichende Bildpunkte); Bodenhöhen, Parkplätze, Navi-Netz und
    Straßenmöbel haben dieselben Prüfsummen. Ladezeit unverändert.
  - `CITY_EDGE` (layout.js) bleibt: Das Gelände wächst weiter um diesen flachen Kern herum, auch unter der neuen Stadt.
  - Karte: Die Anschlussstücke (`STUBS`) zur Panoramastraße gehören zu keiner Fahrspur-Kante der Stadt und werden eigens gezeichnet.
- **Neue Stadt 0.51.0** (`js/city/`)
  - Rückfragen beantwortet: alles neu und größer, viel Höhenunterschied, gebogene Straßen, Ecken gemischt, nur ganz wenige Läden,
    Küste, Altstadt, Park, Fluss, Villengegend.
  - Ablauf: `streets.js` (Kurven) → `graph.js` (ebener Graph, Fahrbahnränder, Blöcke) → `plan.js` (1-m-Raster `whatAt`, Höhen `cityHeight`)
    → `ground.js`/`houses.js`/`sights.js` … bauen. Straßen ändern heißt nur Kontrollpunkte ändern, der Rest folgt.
  - Höhen: `landHeight` (Hügel) → `levelled` (Straßen quer eben) → `levelPlots` → `carveCity` (Fluss, See, Meer). Häuser setzen ihr Erdgeschoss
    auf die Straßenfront, darunter ein Sockel.
  - Fassaden: eine Textur mit Schichten für alle Stile, Räume rechnet der Shader (Interior Mapping). Eckräume teilen sich eine Raumnummer
    (`cr`/`cl`), dadurch ist es hinter beiden Scheiben derselbe Raum.
  - Zufall je Block eigen (`1000 + id · 77`): Änderungen an einem Block verschieben die anderen nicht.
  - Fahrspuren (`lanes.js`) kennen Abbiegewege, Kurventempo und Vorfahrt; Ampeln nur an großen Knoten.
  - Leistung: Autos ab 120 m als Hülle aus Querschnitten (136 statt rund 1.700 Dreiecke, `farGeometry`), `InstPools` mit dritter Stufe
    (`xs`, `lod2`). Ausblick vom Hügel dadurch 1,87 → 0,70 Mio. Dreiecke. Teuer wären sonst 649 Autos und 400+ Bäume im Bild.
  - Spielstand: `garage.city = 2` merkt sich die Umstellung; Autos aus der alten Stadt kommen einmalig an den Straßenrand.
  - Testkameras nie in Häuser stellen: Wände sind einseitig, von innen sieht man Reste (Dachkanten, Türme), die wie Fehler wirken.
- **Korrektur 0.50.1**: `tuningui.js` – ohne gewählte Stufe war der Vergleichswert `undefined`, `toFixed` brach das Menü ab.
- **Jets 0.50.0** (`js/jets.js`, `js/boarding.js`)
  - Querschnitte werden monoton interpoliert (`tangents`, Fritsch–Carlson); Stützstellen dürfen ungleich weit auseinanderliegen.
  - Innenteile müssen im Rumpf bleiben: Schotts entstehen aus `sectionAt`/`secPt` (Shape + Extrude), nie als Kasten. Prüfung: jeder
    Punkt der Kabine gegen die Superellipse des Querschnitts (0 Punkte außerhalb).
  - Tür = Treppe: `buildStairs` liefert zwei Teile in Türkoordinaten (Schwelle = Ursprung). `Plane.setStair(t)`: 1 = unten, 0 = zu.
    Steht die Treppe still, steckt sie im geparkten Gesamtnetz (`geoPark`, Treppe ganz am Ende); nur während der Bewegung wird das Ende
    per `setDrawRange` weggelassen und durch zwei bewegliche Meshes ersetzt – kein zusätzlicher Draw-Call im Stand.
  - Zustand `board` in driving.js. `forceExit()` bricht die Animation ab (Tod, Explosion). Die Figur ist 2,2 m hoch, die Tür 1,58 m:
    `duck()` rechnet die nötige Neigung aus; Kniebeugung vor jedem `animate()` zurücknehmen, sonst hängt sie von der Bildrate ab.
  - Der kleine Jet steht am Anfang mit geschlossener Tür da (`stand.stairDown`), damit man auch das Herunterfahren sieht.

## Nicht geschafft

- Aus Block A ist jetzt alles erledigt: Seit 0.43.0 gibt es Skifahren, die Ski bleiben nach dem
  Lift an den Füßen (Sessel, Schlepplift).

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

- **Piste bleibt 860 m lang**: Sie reicht für beide Flugzeuge deutlich.
  - Kleinflugzeug: Abheben nach ca. 100 m, Jet nach ca. 230 m (gemessen); Landen inkl. Ausrollen ca. 300 m.
  - Eine längere Piste hätte den Flugplatz in die Berge bzw. in die Schlucht verschoben.
- **Namen**: frei erfunden – „Vireon Lerche S4“ (Kleinflugzeug) und „Aurex Zenit 9“ (Privatjet).
- **Statt fester Flugzeuge auf dem Vorfeld** stehen jetzt die fliegbaren auf den Abstellplätzen
  (sechs Kleinflugzeuge, zwei Jets). Die Flugzeuge in den Hangars bleiben Kulisse.
- **Höhenruder als „Lastvielfaches“** (wie bei modernen Verkehrsflugzeugen): Ziehen = Nase kommt hoch,
  loslassen = Flugzeug hält seine Bahn (statt mit der Nase wieder abzukippen). Steile Steig- und
  Sinkflüge flachen losgelassen langsam auf höchstens ~11° ab. Am Handy ist das viel leichter zu fliegen.
- **Abrissschutz**: Leichtes Ziehen bleibt knapp unter dem Abriss. Den Strömungsabriss gibt es bei
  kräftigem Ziehen (über ~60 % Ausschlag) oder wenn das Flugzeug deutlich zu langsam wird.
- **Querruder**: losgelassen richten sich die Flügel von selbst gerade. Schräglage bis ~70°; nur mit
  vollem Ausschlag geht es weiter (Rolle). Seitenruder arbeitet immer automatisch (kein Schieben).
- **Fahrwerk auch beim Kleinflugzeug einziehbar**, damit der Knopf bei beiden Flugzeugen gleich wirkt
  (das Vorbild-Muster hätte ein festes Fahrwerk). Am Boden lässt es sich nicht einfahren.
- **Joystick-Richtung**: zu sich ziehen (nach unten) = Nase hoch, wie ein Steuerknüppel.
  Tastatur: W drückt (Nase runter), S zieht.
- **Landen abseits der Piste** ist erlaubt (Notlandung auf einem Feld), wenn Tempo, Sinkrate und
  Gelände passen. Außerhalb des Flugplatzes rollt es dreimal so schwer. Über 1,9-facher
  Mindestgeschwindigkeit aufsetzen = Absturz.
- **Cockpitansicht**: Die Innenwände werden dann beidseitig gezeichnet und die Scheiben fast
  durchsichtig, das 3D-Armaturenbrett liegt tief – die Rundinstrumente kommen als Anzeige darüber.
  Sichtfeld im Cockpit 10° weiter.
- **Höhengrenze 950/1150 m**: Der höchste Berg ist ~555 m hoch, darüber bleibt genug Luft.
- **Zerbrechen statt unsichtbarer Wand**: Am Kartenrand gibt es keine Mauer für Flugzeuge, sondern
  die Warnung mit 7 s Zeit zum Umdrehen; erst dann bricht das Flugzeug auseinander.
- **Verlassene Flugzeuge kehren zurück** (2 Minuten, unbeobachtet), damit die Abstellplätze nicht
  dauerhaft leer bleiben. Persönliche Flugzeuge gibt es noch nicht.
- **Absturz-Neustart**: Bei „Unfallort“ startet man nach einem Flugzeugabsturz vor dem Terminal
  (der Knopf heißt dann „Flughafen“), statt mitten im Wald an der Absturzstelle.
- **Waffennamen und Preise**: frei erfunden (Corva P9, Rask K20, Valkor S22, Grimm 12, Ostrin LR9);
  Preise 2.500–24.000 $, damit man mit dem Startgeld (50.000 $) nicht gleich alles kaufen kann.
- **Kugeln gehen durch Baumkronen und Tote**: Laub hält keine Kugel auf (sonst frustrierend), und auf
  Leichen schießen soll nichts bewirken.
- **Autos durch Beschuss**: Schaden pro Treffer = 0,25 × Waffenschaden × √(Schadensstufe), so dass ein
  Auto auf „Mittel“ nach rund 20 Gewehrtreffern brennt.
- **Tankstelle ohne Spritverbrauch**: Es gibt im Spiel keinen Treibstoff.
  - Die Tankstelle ist Kulisse und Orientierungspunkt.
  - Eine Tankfunktion kann später an der Zapfsäule angehängt werden.

- **Flackern bei Außenhaut (0.32.1)**: Wände mit Außenverkleidung (`skin` in `interiors.js`) lassen die
  verdeckte Wandseite jetzt weg.
  - Die Hautstücke überlappen nur noch an den Wandenden.
  - Sie haben ein eigenes Material mit `polygonOffset`.
  - Grund: Aus der Ferne (Aussichtspunkt, ~700 m) reichte die Tiefengenauigkeit nicht mehr für 2–5 cm Abstand.

- **Schneewälle (0.32.3)**: Die Wälle der Dorfstraße sind ein einziges Mesh mit gemeinsamen Eckpunkten
  (≈ 4300). Je Eckpunkt sind Bodenhöhe und Wallhöhe gespeichert.
  - Nur das gefahrene Fahrzeug verformt sie. KI-Autos bleiben auf der Fahrbahn.
  - Die Kosten sind sehr gering (≈ 3 µs pro Abfrage, Normalen höchstens 8×/s und nur bei Änderung).
    Deshalb gibt es keinen Schalter in den Einstellungen; abgeschaltet würde das Auto wieder im Wall
    verschwinden.
  - Die Wälle bleiben bis zum Neuladen eingedrückt.

- **Navi (0.33.0)**: Der Graph wird beim Start aus den vorhandenen Straßen gebaut (≈ 100 Knoten).
  - Stadtkreuzungen im 50-m-Raster.
  - Enden der Landstraßen.
  - Kreuzungen auf gleicher Höhe (Überführungen zählen nicht).
  - Einmündungen am Straßenrand.
  - Eine Route kostet unter 6 ms. Neu berechnet wird höchstens alle 1,5 s und nur, wenn man mehr als 28 m
    neben der Route ist.
  - Ziele abseits der Straßen (z. B. Gipfel) bekommen ein gerades Schlussstück.
  - Der Wegpunkt wird nicht gespeichert (nach dem Neuladen weg).
  - Ein Tippen gilt erst nach 0,3 s als Ziel-Tippen, damit Doppeltippen (Zoom) weiter funktioniert.

- **Waffen (0.34.0)**:
  - **Zielen ist ein Umschalter** statt Halten: Auf dem Handy wären sonst zwei Finger rechts nötig
    (Zielen halten + Feuern), während der Daumen links läuft.
  - **Feiner zielen auf dem Feuerknopf**: Wird der Finger auf dem Feuerknopf verschoben, dreht sich die
    Kamera (70 % der normalen Empfindlichkeit). So kann man schießen und nachführen, ohne umzugreifen.
  - **Zielhilfe nur auf Passanten**: Autos und Gegenstände ziehen das Fadenkreuz nicht an. Einrasten auf
    den nächsten Passanten im Kegel von ca. 26°, gewichtet nach Winkel und Entfernung, nur mit freier
    Sichtlinie. Nach einem Abschuss springt sie innerhalb von 0,35 s zum nächsten Ziel.
  - **Hüftfeuer mit Zielhilfe** trifft nur bis 45 m. Weiter entfernt muss man zielen.
  - **Scharfschützengewehr ohne Zielhilfe**: Das Zielfernrohr soll eigenes Zielen belohnen. Kein
    Schulterblick, die Kamera sitzt am Kopf der Figur, die Figur ist dann ausgeblendet.
  - **Leuchtspur bei jedem Schuss**, bei der Schrotflinte höchstens 3 pro Schuss (sonst zu unruhig).
  - **Straftaten und Panik gedrosselt**: Dauerfeuer zählt höchstens alle 2,5 s als Straftat „Schüsse“,
    Panik in 45 m Umkreis höchstens alle 0,6 s.
  - **Waffen-Anzeige nur, wenn man eine Waffe besitzt**: Vorher stört sie nur. Schießknöpfe nur, wenn
    eine Waffe gewählt ist; „Unbewaffnet“ steckt sie weg.
  - **Feuern erst, wenn die Figur grob in Zielrichtung schaut** (≤ 31°), sonst kämen Kugeln aus dem
    Rücken. Die Figur dreht sich dafür sehr schnell.
  - **Sprinten beim Zielen und Schießen aus**; Gehtempo beim Zielen 50 %, im Zielfernrohr 30 %.
  - **Waffenrad bremst die Zeit** auf 20 %, statt sie anzuhalten (wie üblich in solchen Spielen).
  - **Tasten am PC**: X schießen (Maus ist schon zum Umsehen belegt), Q zielen, R nachladen, Z Zoom,
    Tab Waffenrad, 1 unbewaffnet, 2–6 Waffen in Kauf-Reihenfolge.
  - **Noch keine Waffen erhältlich**: Die Läden kommen in C3. Bis dahin sieht man im Spiel noch nichts
    davon, außer der neuen Einstellung.

- **Waffenläden (0.35.0)**:
  - **Drei Läden** statt zwei: zwei in der Stadt (Ost und West, damit immer einer in der Nähe ist) und
    einer im Skidorf.
  - **Lage im Skidorf**: hinter Café und Bäckerei, Front zum Fußweg vom Parkplatz. So muss kein
    bestehendes Haus weichen, und man sieht das Schild, wenn man vom Parkplatz ins Dorf geht.
  - **Begehbar** wie Diner und Autohaus. Gekauft wird an der Theke, nicht schon an der Tür.
  - **Munition separat**: Eine neue Waffe hat nur das volle Magazin. Munition gibt es in Packungen
    (Preis je Waffe aus `weapons.js`). „Auffüllen“ rechnet angefangene Packungen ganz.
  - **Neu gekaufte Waffe ist gleich in der Hand**, damit man sie direkt ausprobieren kann.
  - **„In die Hand nehmen“** im Menü für Waffen, die man schon hat.
  - **Grauer Kaufknopf**: Er ist bei zu wenig Geld grau statt halbdurchsichtig gelb und nennt den
    fehlenden Betrag.
  - **Kartensymbol**: dunkles Rund mit weißer Pistole (keine Farbe war mehr frei, die sich deutlich
    von den anderen unterscheidet). Das Navi-Ziel heißt „Waffenladen „Name““.
  - **Aktionsknopf mit Waffe**: sitzt jetzt links neben Nachladen/Zielen. Weiter oben lag er auf
    flachen Handys (390 px hoch) unter der Waffenanzeige und war nicht antippbar.
  - **Keine Verkäuferfigur** hinter der Theke. Figuren kosten Leistung, und die Theke ist auch so
    eindeutig.
- **Flugleistung (0.36.0)**:
  - **Doppelter Schub statt nur mehr Beschleunigung**: Bei halbem Gas fliegen die Flugzeuge wie vorher
    bei Vollgas (so gewünscht); dadurch steigen auch die Höchsttempi (vom Nutzer so bestätigt).
  - **Autopilot am Kartenrand statt 7-s-Countdown**: Mit 800 km/h ist der Wendekreis des Jets
    ~700 m bis über 1 km groß, die Karte ist in Nord-Süd-Richtung nur 2,9 km breit. Eine Wende
    dauert länger als 7 s – der alte Countdown hätte fast immer zum Bruch geführt.
    - Erst „KEHRE UM! Kartenrand“, dann fliegt der Autopilot eine enge Kurve zur Kartenmitte
      (Gas weg, Luftbremsen, kräftig ziehen, nahe der Höhengrenze nicht weiter steigen) und gibt
      danach geradeaus fliegend ab.
    - Der Bereich wächst mit dem Tempo (2 s Flugstrecke + Wendekreis). Ganz am Rand (25 m) bricht
      das Flugzeug weiterhin auseinander.
  - **Höhengrenze** bleibt mit Countdown (Nase runter geht schnell). Losgelassen sinkt das
    Flugzeug über 950 m aber jetzt von selbst.
  - **Bremse hält bei Vollgas**: Mit doppeltem Schub wäre das Flugzeug sonst trotz Bremse losgerollt.
- **Privatjets (0.37.0)**:
  - **Beide Jets ersetzen die zwei alten „Zenit 9“** (gleiche Stellplätze, 1 m weiter auseinander,
    weil der große Jet 17 m Spannweite hat). Das alte Jet-Modell ist aus `aircraft.js` entfernt.
  - **Eigene Flugleistung**: Empyra 12 behält die Werte des alten Jets (ruhiger, Rollrate 1,0),
    Velura S hat mehr Schub (4,8 statt 4,3), kleinere Mindestgeschwindigkeit, Rollrate 1,45,
    Lastvielfaches 4,2 → ca. 830 km/h.
  - **Lack**: Metallic mit Klarlack (spiegelt den Himmel). Die Scheiben sind halbdurchsichtig
    getönt, damit man die Kabine sieht.
  - **Kabine leuchtet in ihrer eigenen Farbe** (Shader-Zusatz): Innenflächen bekommen kaum
    Sonnenlicht und wirkten im bläulichen Himmelslicht grau. So sieht sie warm beleuchtet aus und
    ist nachts durch die Fenster zu sehen.
  - **Kabine nur bis 170 m sichtbar**, weiter weg sieht man durch das getönte Glas ohnehin nichts.
    Pro Jet ca. 9 000 Dreiecke außen und 5 000 innen.
  - **Cockpit**: Die erste Fassung hatte eine kleine Frontscheibe – in der Cockpitansicht sah man
    vor allem Nase und Decke. Jetzt reicht die Scheibe weiter nach unten und vorne, die Nase ist
    flacher, der Sitz weiter vorne, und ein Blendschutz deckt die Nase von innen ab. Die
    Cockpitkamera der Jets ist 0,1 statt 0,06 rad nach unten geneigt, damit man etwas vom
    Instrumentenbrett sieht.
  - **Geparkt mit offener Tür und Treppe** (eigenes Park-Modell). Damit die Treppe nach dem
    Aussteigen wieder erscheint, laufen die Triebwerke abgestellter Flugzeuge jetzt aus (vorher
    blieb die Drehzahl stehen, wenn das Flugzeug nicht rollte).
  - **Einsteigen** an der Treppe: Der Türpunkt liegt 1,3 m vor der Türschwelle, der Knopf erscheint
    neben und vor der Treppe. Die Treppe selbst hat keine Kollision (man läuft hindurch) –
    Hinaufgehen gibt es nicht.
- **Lift-Tempo und Überspringen (0.38.0)**:
  - **Der ganze Lift wird schneller**, nicht nur die eigene Kabine: Alle Kabinen, Sessel und Bügel
    hängen am selben Seil, eine einzelne schnellere Kabine würde die anderen einholen. Die Linie
    bekommt einen Faktor (`L.mul`) für ihre Uhr; beim Aussteigen (oder Tod) wird er auf 1 gesetzt.
  - **Knöpfe erst 2,2 s nach dem Einsteigen**: Erst sitzt die Figur und die Kabine fährt an, so
    tippt man nicht versehentlich drauf, während man noch „Einsteigen“ drückt.
  - **Überspringen landet 5 Lift-Sekunden vor der Ankunft**: Die Fahrt wird hinter dem schwarzen
    Bild vorgespult (die Uhr der Linie springt, ohne die Zwischenschritte zu rechnen). So sieht man
    die Station kommen, und das Aussteigen läuft über den normalen Weg (Tür auf, Bügel hoch,
    Schlepplift loslassen) – keine zweite Ausstiegs-Logik. Die Kamera wird nach dem Sprung neu
    gesetzt, damit sie nicht quer durchs Tal fliegt.
  - Während des Überspringens sind die Knöpfe ausgeblendet; Tempo und Überspringen lassen sich
    kombinieren. Am PC: T = Tempo, N = überspringen.
  - Die Einblend-Animation bewegt nur die Knöpfe, nicht den Behälter: ein `transform` am Behälter
    hätte `position: fixed` auf ihn bezogen (die Knöpfe lagen im ersten Versuch über dem Bildrand).
- **Schneemobil und Pistenraupe doppelt so schnell (0.38.0)**:
  - Höchsttempo und Beschleunigung verdoppelt (so gewünscht). Weil die Beschleunigung zum
    Höchsttempo hin abnimmt, ist das Schneemobil bis 100 km/h sogar ca. 2,7-mal so schnell.
  - **Lenkung bei Tempo**: Schneemobil dreht bei 240 km/h mit 0,42 statt 0,95 rad/s, die Kurve
    dazwischen ist nicht linear (Exponent 0,7) – bis 120 km/h fühlt es sich fast an wie vorher.
    Die Pistenraupe dreht bei Höchsttempo 50 % langsamer als im Stand (vorher 35 %).
  - **Aufprall-Grenze unverändert** (Schneemobil ab ca. 95 km/h bei „Mittel“ tödlich). Bei
    240 km/h ist ein Baum damit tödlich – gewollt, man sitzt ungeschützt.
  - Kollisionen bei hohem Tempo: Die Fahrt wird schon in Teilschritte von höchstens 0,6 m
    zerlegt, Bäume und Stützen werden also nicht übersprungen.
- **iPad: Spielbild bis ganz unten – zweiter Anlauf (0.39.1)** (Rückmeldung: Balken mit 0.39.0
  unverändert da):
  - **Warum 0.39.0 nicht wirkte**: Es ist der iOS-/iPadOS-26-Fehler WebKit 301108. Andere Entwickler
    haben gemessen, dass iOS unterhalb des zu kurzen Fensters gar nichts zeichnet – ein höheres
    Spielbild oder nach unten verlängerte Ebenen bleiben unsichtbar. Das Fenster ist aber nur so
    lange zu kurz, wie die Seite (html) nicht höher ist; ist sie mindestens bildschirmhoch,
    vergrößert iOS das Fenster nach ca. 0,4–0,9 s und meldet ein `resize`.
  - **Neu**: In der App (nur iOS: `@supports (-webkit-touch-callout: none)` und
    `display-mode: standalone`/`fullscreen`) bekommt `html` eine Mindesthöhe: `--app-h` (genaue
    Bildschirmhöhe, per JS aus `screen.width/height`, nur bei voller Fensterbreite), sonst
    `100 % + safe-area-inset-top`. Genau bildschirmhoch statt „100 % + Statusleiste“, damit die
    Seite nach dem Vergrößern nicht höher ist als der Bildschirm (sonst ließe sie sich verschieben).
    Die `--vgap`-Verlängerung aus 0.39.0 ist entfernt; `viewH()` ist wieder `innerHeight`.
  - Nach dem Start wird nach 1,2 s und 3 s noch einmal gemessen, falls das `resize` ausbleibt.
  - **Anzeige im Pause-Menü** (nur in der iOS-App, ganz unten unter der Version):
    „Bild 1366 × 1024 · Bildschirm 1366 × 1024“, bei einer Lücke „(fehlt 24)“. So lässt sich auf dem
    Gerät ablesen, ob der Trick greift.
  - **Falls es weiterhin nicht geht**: Statusleiste auf „default“/„black“ umstellen (Icon muss neu
    zum Home-Bildschirm hinzugefügt werden). Laut Berichten wandert der Streifen dann aber nur nach
    oben (undurchsichtige Statusleiste) – auf iOS 26 lässt sich der Fehler nicht in jedem Fall
    umgehen, bis Apple ihn behebt.
  - Quellen: WebKit-Bug 301108; github.com/LivingSparks10/ios-pwa-status-bar-gap (Messungen,
    Root-Höhe 100vh); frappe-ui PR 1284 und dizey PR 155 (iOS 26, `html { min-height: … }`,
    auf dem iPad ca. 24 pt Lücke).
- **iPad: Spielbild bis ganz unten (0.39.0, ohne Wirkung – siehe 0.39.1)**:
  - **Ursache**: In der Home-Bildschirm-App mit `black-translucent`-Statusleiste meldet iOS
    `innerHeight` (und `100%`/`100dvh`) um die Höhe der Statusleiste zu klein – auf dem
    Bildschirmfoto blieben unten ca. 64 Pixel (32 Punkte) frei, dort sah man den Hintergrund.
  - **Lösung**: `js/viewport.js` misst die Lücke nur in der App (`navigator.standalone`):
    Kandidaten sind `innerHeight`, ein Prüf-Element mit `height: 100vh` und die Bildschirmmaße
    (nur wenn die Breite passt). Übernommen wird nur ein Wert, der höchstens 80 px größer ist.
    Die Lücke landet in `--vgap`: `#game` wird so viel höher, HUD-Ebenen (Touch, Menüs, Karte …)
    reichen so viel tiefer, Fadenkreuz und Trefferanzeige rücken in die neue Mitte. Renderer,
    Kamera-Seitenverhältnis und Bildschirm-Projektionen (Garage-Markierung, Zielhilfe) nutzen
    `viewW()`/`viewH()` statt `innerWidth`/`innerHeight`. Neu messen bei Größen- und
    Drehungswechsel (nach dem Drehen 350 ms später noch einmal, iOS meldet die Maße verzögert).
  - Im Browser und auf anderen Geräten ist die Lücke 0, dort ändert sich nichts.
  - Nur im Simulator geprüft (iPad 1366 × 1024 mit gemeldeten 1000 px) – auf dem Gerät ohne
    Wirkung, weil iOS unterhalb des kurzen Fensters nichts zeichnet.
- **Lifte doppelt so schnell (0.39.0)**:
  - `LIFT_RATE = 2` multipliziert die Uhr jeder Liftlinie – das ganze Fahrprofil wird schneller
    (langsamer Einstieg, Beschleunigen, Strecke, Türen, Bügel), das Verhältnis bleibt gleich.
    `L.mul` (1/2/4) kommt obendrauf. Die Tabellenwerte in `LIFT_TYPES` bleiben die alten.
  - Überspringen landet weiterhin ca. 5 s (bei 1×) vor der Ankunft; auf der Uhr der Linie sind
    das jetzt `SKIP_LEAD × LIFT_RATE`.
  - **Schlepplift**: Bei doppeltem Tempo kam der nächste Bügel oft noch nicht an, wenn man in der
    Spur stand – die Figur wurde dann zum Bügel hingezogen. Jetzt wartet sie (Phase `wait`), bis
    der Bügel bis auf 0,7 m heran ist (höchstens 8 s), und greift dann normal zu.
- **Schneefahrzeuge neu modelliert (0.39.0)**:
  - **Baukasten `Kit`** in `js/snowcraft.js`: Teile werden je Material (Lack, Metall, Lichter)
    gesammelt und zu je einem Netz zusammengefasst. Gerundete Formen (Haube, Sitz, Motorhaube,
    Ausleger) sind Hüllen aus Querschnitten (Superellipse: breit/schmal, rund/kastig); die Farbe
    hängt von der Lage auf dem Umfang ab – so entstehen Rennstreifen, Bauchschale und Warnstreifen
    ohne zusätzliche Teile. Federn sind echte Schraubenlinien (`TubeGeometry`).
  - **Leistung**: Schneemobil ca. 4.200–4.500 Dreiecke und 8 Draw-Calls, Pistenraupe ca. 9.700
    Dreiecke und 7 Draw-Calls (kleine Metallteile an Kufen, Lenker und Schild liegen im
    Lack-Netz, damit sie keine eigenen Draw-Calls kosten). Sichtbar wie bisher: Schneemobile bis
    500 m, Pistenraupen bis 900 m.
  - **Bauformen nur Optik und Feinabstimmung**: Alle drei Schneemobile sind gleich schnell
    (240 km/h). Mountain lenkt etwas schneller und kommt Hänge etwas schlechter hinauf (lange,
    leichte Raupe für Tiefschnee wäre realistisch, im Spiel soll sie aber nicht überlegen sein),
    Touring lenkt etwas ruhiger. Sitz- und Lenkerposition sind bei allen gleich, die Figur sitzt
    ohne eigene Anpassung richtig.
  - **Seilwinden-Ausleger nach vorne über die Kabine** (so gewünscht): So liegt er im echten
    Betrieb auf einer Auflage auf dem Kabinendach, wenn die Raupe ohne Seil fährt. Er hat keine
    Funktion. Die Pistenraupe ist damit 3,8 m hoch (`dims.h`, zählt für Hindernisse in der Höhe);
    das Tor der Garage beginnt bei ca. 4,8 m.
  - Die Raupe hat je Seite weiterhin zwei Gummibänder mit Stahlstegen (laufen per Textur); neu
    sichtbar sind die Laufräder dazwischen, weil die Bänder seitlich offen sind.

- **Lift-Feinschliff (0.40.0)**:
  - **Bremse über einen Faktor statt neuer Modellwerte**: `BRAKE_GAIN` in traffic.js multipliziert
    `perf.brake` aus cars.js nur beim gefahrenen Auto. So bleiben die Modellwerte untereinander
    stimmig (Sportwagen bremsen weiter stärker als das SUV), und der KI-Verkehr bremst wie bisher.
    Gemessen an einem geparkten Auto (Bremswert 14,5): 100 km/h → 0 in 0,87 s / 7,8 m (vorher 1,33 s /
    12,1 m), 200 km/h in 1,77 s (vorher 2,67 s). Die Handbremse (`HB_DECEL`) bleibt, sie ist zum
    Driften da. Die Flugzeug-Radbremse bleibt ebenfalls (Rollstrecken sind auf die Landebahn
    abgestimmt).
  - **Schilder im Rahmen statt frei an der Wand**: In der Lücke der Brüstung gab es nichts, woran
    ein Schild hängen konnte. Zwei Pfosten wachsen aus den Brüstungsenden (Kollision ab Boden), oben
    ein Querträger, das Schild (Breite nach Lücke, höchstens 2,6 m) hängt mit Unterkante ca. 2,8 m.
    Platte 6 cm dick, Bild vorne und hinten 2 cm vor der Platte (kein Flimmern).
  - **Seilverlauf glätten statt neu planen**: Die Stützen werden weiter wie bisher von unten nach
    oben gesetzt (so weit wie möglich, so niedrig wie möglich). Danach wird jede Stütze 60-mal ein
    Stück Richtung Verbindungslinie ihrer Nachbarn geschoben – höher immer, tiefer nur so weit, wie
    beide Felder den Bodenabstand behalten (Halbierungssuche), Masthöhe zwischen `towerMin` und
    `towerMax`. Bleibt ein Knick über ca. 14°, wird das längere angrenzende Feld in der Mitte durch
    eine neue Stütze geteilt (höchstens 3-mal, Felder nicht kürzer als 0,6 × `minSpan`). Ergebnis
    Gondel: steilstes Feld 47° → 35°, stärkster Knick 44° → 15°, eine Stütze mehr; die Stützen in
    der Mitte der Strecke sind dadurch höher (bis 34 m), die Kabinen fahren dort höher über dem
    Hang. Sessel: stärkster Knick 18° → 7°. Nur kuppelbare Bahnen (`T.detach`), der Schlepplift
    bleibt unverändert.
  - **Sitzhaltung**: Lösung für „Hand liegt auf dem Oberschenkel“ per Rechnung (Gittersuche über
    Oberkörper-, Schulter- und Ellbogenwinkel). Oberkörper 0,15 nach vorn, Schulter x −0,05,
    y ∓0,5, z ∓0,05, Ellbogen −0,9. Die Schulter-Drehung um y nutzt sonst niemand – sie wird beim
    Aussteigen auf 0 gesetzt.
- **Lift-Kamera fährt mit statt nachzuziehen**: Statt die Glättung im Lift abzuschalten (dann
  springt der Blickpunkt beim Ein- und Aussteigen), verschiebt die Kamera ihren Blickpunkt jedes
  Bild um genau die Bewegung des Fokus und glättet nur den Rest (Höhenwechsel, Überblenden). Bei
  einem Sprung über 20 m (Überspringen) wird sie ohnehin neu gesetzt.
- **Spawnpunkt-Auswahl als kleines Fenster an der Stelle**: Ein Tippen öffnet die Auswahl, ein
  Tippen daneben schließt sie nur (keine versehentliche neue Auswahl). Auf das Ziel-Fähnchen tippen
  entfernt es wie bisher sofort. Name des Spawnpunkts: angetippter Ortsname, sonst der nächste
  entdeckte Ort („Skidorf“ unter 120 m, „Bei …“ bis 450 m, sonst „Eigener Punkt“) – nicht „Essen“
  o. Ä., wenn man ein Symbol trifft. Gespeichert wird die geprüfte freie Stelle (nicht im Wasser,
  in Wänden, Gebäuden oder auf Brücken); ist im Umkreis von 60 m nichts frei, kommt eine Meldung.
- **Start am Spawnpunkt**: `placeAtSpawn()` direkt nach dem Anlegen von `Survival`, also vor
  Garage, Minimap-Vorbereitung und dem Vorladen rund um den Startpunkt – alles danach lädt schon
  rund ums Skidorf. Die Testumgebung setzt den Spawnpunkt auf die Stadt (0, 8), damit die alten
  Tests wie bisher dort beginnen.

- **Werkstatt-Modus ohne Pause** (workshop.js): Das Spiel läuft im Werkstatt-Menü weiter (sonst
  stünde das Bild), nur die Fahrsteuerung ist weg. `carCtl.auto` ersetzt die Fahrphysik durch
  einen Weg (Bézierkurve bis vor das Tor, geradeaus zur Hebebühne; raus rückwärts gerade, dann
  Viertelkreis mit 5 m Radius zu der Seite, auf der `garage.fits` Platz findet). Das Tor ist ein
  Kasten, der von oben gestaucht wird (Lamellen-Textur wiederholt sich passend), Kollision aus ab
  82 % offen. Ausgelöst wird nur langsamer als 9 m/s, mit der Nase zum Tor (±60°), bis 14 m davor;
  nach dem Rausfahren erst wieder, wenn man die Zone verlassen hat.
- **Kamera und Licht in der Halle**: feste Einstellung schräg vor dem Tor bei der Ein-/Ausfahrt,
  drinnen kreisend ums Auto, durch die Hallenwände begrenzt; Übergänge mit Zwischenpunkt in der
  Toröffnung. Das Menü liegt rechts, `camera.setViewOffset` schiebt das Bild, damit das Auto in
  der freien linken Fläche mittig steht. Hallenlicht über das Himmelslicht (Hemisphere) statt einer
  zusätzlichen Lampe – eine neue Lichtquelle würde alle Shader neu übersetzen (Ruckler).
- **Optik über das Schadensmodell**: Getunte eigene Autos bekommen dasselbe eigene Modell wie
  beschädigte (`DamageVisual`, mit unbeschädigtem Zustand), statt die Instanzen für alle Autos zu
  erweitern. Lackarten nutzen den Shader des Serienlacks (nur Werte anders), nur der Perleffekt
  (Iridescence) braucht einen eigenen und wird beim Laden vorab übersetzt. Tönungen ebenso über den
  Scheiben-Shader. Felgen über die vorhandene Felgen-Funktion mit anderem Stil (zwischengespeichert
  pro Modell, Design und Farbe). Tieferlegung nur optisch, höchstens Radhaus-Spalt + 1,8 cm.
- **Reparaturpreis**: 150 $ + 5 % vom Neupreis × Schadensmaß (höchstens 1,5), auf 50 $ gerundet.
  Leistungsteile kosten einen festen Anteil vom Neupreis, damit teure Autos teurer zu tunen sind.
- **Ski-Physik eigenständig**: Skifahren läuft weder über die Fußgänger- noch über die Auto-Physik,
  sondern über ein eigenes Modell (Skier in `skiing.js`): Geschwindigkeit als Vektor auf der
  Hangebene, aufgeteilt in Ski-Richtung und quer dazu. Quer greift die Kante bis `GRIP` × Normalkraft
  (Carven), darüber rutscht man und verliert Tempo. Luftwiderstand ∝ v² (Hocke halbiert ihn ungefähr),
  daraus ergibt sich das Endtempo am Hang, ohne festes Tempolimit.
- **Fester Zeitschritt**: Physik in 1/120-s-Schritten, Darstellung zwischen den letzten beiden
  Schritten interpoliert. So springen und landen die Figuren bei 30 und 60 Bildern gleich (getestet:
  gleiche Landezeiten und -bewertungen, Punkte bis auf Rundung gleich).
- **Lenken mit „halten = carven“**: Die Tasten lenken beim Halten nur bis `HOLD_STEER` (sauberer
  Bogen ohne Rutschen); erst Finger nach außen ziehen lenkt voll. So kann man nicht aus Versehen
  querstellen, und Profis haben trotzdem enge Kurven.
- **Keine Landehilfe bei Mini-Hüpfern**: Die Landehilfe dreht die Ski nach einem Sprung zur
  Fahrtrichtung. Bei winzigen Hüpfern über Bodenwellen (unter 0,16 s Flug) griff sie anfangs auch und
  drehte bis zu drei Viertel der Kurve zurück – Lenken fühlte sich auf welligem Gelände träge an
  (beim Gesamttest gefunden: Ski drehten in den ersten 0,1 s sogar leicht falsch herum). Jetzt nur
  noch bei echten Sprüngen; Rail-Abgänge (mindestens 0,24 s Flug) sind nicht betroffen.
- **Tricks nur mit Gesten**: In der Luft gelten Wischgesten (seitlich, hoch, runter) statt eigener
  Trick-Tasten – weniger Knöpfe, beide Hände bleiben auf LINKS/RECHTS. Zu spät angesagte Tricks
  (weniger als 0,15 s vor der Landung) werden ignoriert statt in einen Sturz zu führen.
- **Nachsichtige Stürze**: Sturz nur bei mehr als 60° verdreht, nicht fertigem Salto, sehr hartem
  Aufprall oder frontal in Hindernisse ab ~30 km/h; Schaden erst bei richtig harten Treffern. Nach
  dem Ragdoll steht man nach ~1,9 s wieder auf Ski (an der Stelle, wo die Figur liegt).
- **Ski im Waffenrad statt eigener Taste**: Wie gewünscht über das vorhandene Rad; damit es auch ohne
  Waffen erscheint, zählt das Rad die Ski mit. „Im Skigebiet“ = westlich von x −1650 auf Schnee
  (einmal je 2 m Weg neu geprüft). Anschnallen nur draußen (`world.interiorAt` = 0) auf Schnee.
- **Lifte**: Im Einstiegsbereich eines Lifts gibt es mit Ski kein „Ski ab“ – der Knopf wechselte
  sonst zwischen „Einsteigen“ (Sessel im Fenster) und „Ski ab“ hin und her, und ein Tipp im falschen
  Moment schnallte ab. Oben aus Sessel und Schlepplift startet man mit 4,5 m/s und schiebt auf dem
  Flachen selbst an. Die Pistenraupe an der Sessel-Bergstation stand genau in der Ausfahrt und wurde
  11 m bergauf versetzt.
- **Sporthaus als hohles Chalet**: Statt eines neuen Gebäudes bekommt das bestehende Chalet die
  Option `walkIn` – Erdgeschoss ohne Sockel, Boden und Fensterbänder, Innenraum über den
  Innenraum-Baukasten (wie Jagdhaus), Kollision des Hauses erst ab Deckenhöhe. Ski-Modelle liegen in
  einer eigenen Datei (`skimodels.js`), sonst gäbe es eine Import-Schleife world → ski → sportshop →
  skiing → traffic → world.

### Schaltung, Motorklang, Pops & Bangs (0.53.0)

- **Gangstufung statt langsamer Beschleunigung**: Die Fahrphysik rechnet weiter stufenlos, deshalb liegt das
  „batz, batz, batz“ nur an den Gangsprüngen. Vorher war jeder Sprung gleich groß (1. Gang bis 25 % der Spitze),
  der 3. Gang hielt bei Launch Control 0,33 s. Jetzt sinken die Sprünge nach oben (`FIRST`, `LAST_STEP` in engine.js).
  Gemessen, Fiamma Vollgas: 2. Gang 0,43 → 0,82 s, 3. Gang 0,55 → 1,23 s; 0–100 gut 2 s wie vorher.
- **Getriebearten** stehen als Tabelle `BOXES` in engine.js, je Auto `motor.box`. Die Zugpause wirkt über
  `shiftK` auf den Vortrieb (traffic.physics), der Nachschub danach gleicht sie fast aus. Neue Handschalter-Autos
  brauchen nur `box: 'manual'` (Eintrag ist angelegt, aber noch von keinem Auto benutzt).
- **Runterschalten** richtet sich danach, wie hoch der kleinere Gang drehen würde (Bremsen bis 82 % der
  Nenndrehzahl, Ausrollen 57 %), nicht mehr nach einer niedrigen Mindestdrehzahl. Ohne Gas wird nie hochgeschaltet.
- **Motorklang**: Die Grundschwingung läuft auf einem Viertel der Zündfrequenz, die Zwischentöne machen den Klang
  tief. Abgestimmt durch Messen (Offline-Rendern, Spektrum mit und ohne simulierten kleinen Lautsprecher): der
  Schwerpunkt liegt bei Vollgas rund zwei Oktaven tiefer, auf kleinen Lautsprechern bleibt es fast gleich laut.
- **Knaller** sind fertig gerechnete Puffer (5 kurze, 4 lange), am Verdichter vorbei; der Motor wird dabei kurz
  leiser gestellt. Wann es knallt, entscheidet exhaust.js – Ton und Flamme kommen aus demselben Ereignis.
- **Kein Effekt auf Fahrwerte** durch Auspuff und Software; Klangteile haben im Menü einen eigenen Bereich.

### Vollkasko und Karosserieschutz (0.54.0)

- **Vollkasko** ist ein Vertrag, kein Upgrade: `v.kasko` am Fahrzeug (garage.js), nicht in `v.up`. Einmalig 12 % vom
  Listenpreis, rechnet sich also ab dem achten Totalschaden. Nicht kündbar, damit man sie nicht aus Versehen verliert.
- **Karosserieschutz** ist ein normales Stufenteil (`armor`, `tab: 'guard'` in tuning.js). `applyTune` legt den Anteil,
  der noch durchkommt, als `c.guard` ans Auto; damage.js rechnet ihn in `impact()` und `shot()` in den Schadensfaktor ein.
  Geprüft: Der Verlust sinkt genau um 25/45/65 % (Aufprall und Beschuss). Der Schaden am Fahrer bleibt gleich.
- **Neue Sätze** (`armor`, `insured`) sind hinten an die drei mp3-Dateien angehängt; die alten Zeitmarken stimmen weiter.

### Ton auf iPhone/iPad (0.54.1)

- iOS behandelt Web Audio als „ambient“: im Stummmodus still, auch bei voller Lautstärke. `navigator.audioSession.type =
  'playback'` (ab iOS 17) umgeht das, hält aber Musik aus anderen Apps an – deshalb die Einstellung `silentSound`.
- `EngineAudio.wake()` prüft 0,9 s nach dem Aufwecken, ob die Uhr des Tonkanals läuft. Wenn nicht, wird er beim nächsten
  Tippen neu angelegt (höchstens dreimal hintereinander). Umgebung, Ski und Stimmen hängen sich selbst an den neuen Kanal.
- Nur mit nachgestellter Schnittstelle geprüft, nicht auf einem echten Gerät. Bekannt ist außerdem ein Apple-Fehler in iOS 26.0/26.1:
  Web-Apps vom Home-Bildschirm verlieren den Ton nach dem ersten Start (WebKit 291892); das lässt sich im Spiel nicht beheben.

### Neue Spielfigur (0.55.0)

- **Das alte Steuerskelett bleibt.** Laufen, Ski, Ragdoll, Fahrzeuge usw. drehen weiter `player.rig`; `FigRig` (figrig.js) überträgt
  das kurz vor dem Zeichnen auf die 21 Knochen der neuen Figur (in `fig.updateMatrixWorld`). Das alte Netz ist nur unsichtbar.
- **Ansatzpunkte**: Ski hängen an `leg.sole`, Stöcke an `arm.palm`; FigRig setzt beide auf Sohle bzw. Griffmitte der Faust.
- **Hände**: `arm.grip = { p, q, pole, w, faust }` sagt, wohin die Hand fasst (`handQ` in gunplay.js: Achse durch die Faust und
  Richtung zu den Knöcheln). Benutzt von Waffen, Lift und Fotohaltungen. Die geschlossene Hand ist ein Formziel im Netz (`griffL/R`).
- **Gesicht**: `player.happy(Sekunden)` lächelt eine Zeit lang, `player.smile` dauerhaft.
- **Licht**: Die grobe Schattenkarte machte Flecken im Gesicht – Kopf, Augen und Haare werfen deshalb keinen Schatten auf sich selbst.
- **Kosten**: gemessen 5 Zeichenaufrufe und rund 63.000 Dreiecke zusätzlich; Übertragen der Haltung 0,014 ms je Bild (am PC).
- **Laden**: Netze und Bilder kommen parallel zum Spielstart; dauert es länger als 12 s, startet das Spiel mit der alten Figur und
  tauscht sie aus, sobald alles da ist.
- **Herkunft**: Körpernetz aus MakeHuman-Daten (CC0), alles andere selbst erzeugt, siehe `werkzeug/figur/LIESMICH.md`.

### Charakter-App (0.56.0)

- **Die echte Figur zieht um**: `CharStudio.open()` hängt `player.fig` in eine eigene kleine Szene und gibt dem `FigRig` für die
  Zeit ein schlichtes Ersatzgerüst (`figRig.rig`). Das Spielgerüst bleibt mit Haltung, Waffe und Ski in der Welt stehen, es muss
  also nichts gesichert werden. `close()` hängt alles zurück und zeichnet die Welt einmal neu.
- **Hauptschleife**: solange `studio.isOpen`, zeichnet `frame()` nur das Studio (das Spiel ist pausiert).
- **Ausschnitt**: `camera.setViewOffset` schiebt die Figur in die freie Fläche neben (quer) bzw. über dem Handy (hochkant).
- **Regler**: −1 … 1 im Gespeicherten; wie stark das wirkt, steht je Richtung in `GESICHT`/`KOERPER` (figur.js, letzte zwei Zahlen).
  Bewegte Regler werden einmal je Bild eingerechnet (`fig.shape('gesicht' | 'koerper')`).
- **Längen**: `fig.onShape` lässt den FigRig nach jeder Formänderung und jedem Outfit neu messen (Schuhhöhe, Armlänge).
- **Schnelles Tippen**: Haare laden nach; nur die letzte Auswahl zählt (`run`-Zähler).
- **Vorschaubilder** der Frisuren und Bärte liegen in `img/figur/` (je 200 px, mit der echten Figur aufgenommen).
- **Halsnaht (0.56.1)**: Kopf und Körper sind zwei Netze. Beide bleiben direkt an der Naht unverformt (`halsrand()` am Kopf, `kragenhaut()` am
  Körper), und die gemalten Schatten und Rötungen des Kopfes laufen zur Naht hin aus (`nah` in skin.py) – sonst sieht man eine Kante.
- Weitere Apps: Eintrag in `APPS` (phone.js) plus Methode `v_<name>()`; unbekannte `data-do` gehen an `CharApp.click()`.

### Laufen, Stehen, Springen (0.57.0, js/gang.js)

- **Nur die Spielfigur** nutzt `Gang`; Passanten und die einfache Ersatzfigur laufen weiter mit `animateRig` (character.js).
- **Füße statt Winkel**: `GANG` enthält je Tempo Schrittlänge, Bodenanteil, Fußneigung und die Winkel in der Luft. Der Fuß am Boden
  bewegt sich genau mit dem Boden; `FigRig.step()` rechnet Hüfte und Knie zurück. Die Vorgabe steht in `rig.walk` (`W`, alles in Metern).
- **Wer die Beine anders bewegt, gewinnt**: Der FigRig vergleicht die Beinwinkel des Spielgerüsts mit `W.mark`. Hat jemand anders sie
  gedreht (Einsteigen, Ski, Hinfallen, Fotopose), gilt die Vorgabe nicht mehr. Danach blendet der Gang in 0,16 s wieder ein.
- **Schrittgeräusche**: `rig.anim.phase` hat dieselbe Bedeutung wie früher (linker Fuß setzt bei 0,65 π auf).
- **Gelände**: je Bild wird der Boden unter einem Fuß abgefragt (`supportBelow`). `base` ist die weiche
  Bodenhöhe unter der Hüfte (Welt), damit sie an Bordsteinen und Stufen nicht hüpft; der schwingende Fuß schaut ein Stück voraus.
- **Saum**: `saumL`/`saumR` sind zwei Hilfsgelenke am Oberschenkel (nur in kopf.fig, siehe export.py). Beugt sich die Hüfte, schiebt der FigRig
  sie nach vorn – sonst staucht sich das Hemd in der Leiste.

### Schwimmen (0.58.0, js/schwimmen.js)

- **Drei Bewegungen als Tabellen** über einen Zug: Wassertreten (gerechnet), `BRUST_*`, `KRAUL_HAND`. `lie` mischt aufrecht/gestreckt, `crawl`
  Brust/Kraulen. Hände sind Punkte relativ zur Schulter (x außen, y Richtung Kopf, z vor dem Körper) mit Finger-, Handflächen- und Ellbogenrichtung.
- **Arme**: `arm.zug` ist ein zweites Greifziel neben `arm.grip` (Waffen, Lenker). `FigRig.reach(…, frei)` richtet dabei Oberarm und Ellbogen ganz
  neu aus, weil kürzeste Drehungen bei Armen über dem Kopf verdrehen. Nach dem Schwimmen läuft `zug.w` in `fade()` aus.
- **Beine und Hüfte**: `rig.schwimm` (`fest`, je Fuß `streck`/`aus`). `fest` hält die Hüfte an ihrem Platz, sonst richtet sie sich nach den Füßen.
- **Höhe**: `tief` = Wasseroberfläche über dem Fußpunkt. Die Tabelle legt die Hüfte so tief unter Wasser wie angegeben; der Fußpunkt selbst
  (Kamera, Kollision) bewegt sich wie früher in `updateSwim`. Der Körper liegt bewusst hoch, denn unter Wasser sieht man im Spiel wenig.
- **Tempo** pulsiert mit `swim.tempo()`; Spritzer über `player.onStroke` → `fx.stroke()`, Geräusch in `ambience.steps()` (`player.strokes`).
- Die einfache Ersatzfigur (Figur nicht geladen) nutzt weiter `poseSwim`. Haltungen im Fotomodus gibt es im Wasser nicht.

### Leitern (0.59.0, js/leitern.js, klettern.js, city/ladders.js)

- **Anmelden** mit `addLadder(x, z, nx, nz, y0, y1, extra)`: x/z = Mitte der Sprossen, n = Richtung zum Kletternden (weg von der Mauer),
  y1 = Oberkante der Fläche. `extra`: `tief` (Abstand zur Mauer), `nass` (darunter bewachsen), `kaefig` (Rückenschutz), `farbe`.
  Das Aussehen baut `buildLadders(B)` am Ende von coast.js; `world.ladders` ist die Suche (`nearest`, `front`, `top`).
- **u** = Höhe in Sprossen, 0 = Oberkante, `OBEN` = 2 (steht oben). `weg(u)` gibt den Fußpunkt, `Klettern.update` setzt Hände und Füße auf echte Sprossen.
- **Steuerung**: `player.stick` (Joystick hoch/runter, setzt main.js), nicht die Laufrichtung. Von oben über `carCtl` (Taste „Leiter“).
  Auf der Leiter gibt es keine Waffe, keinen Fotomodus und keine Einsteigetasten. Umgeworfen oder versetzt → `dropLadder()`.
- **Wasser**: `updateSwim` zieht sich nur noch an Kanten bis 1,2 m selbst hinauf. Ist im Umkreis von 120 m keine Leiter, gilt die alte Regel (damit niemand festsitzt).
- Am Fluss etwa alle 46 m je Ufer, mit Lücke im Geländer; nicht an der Mündung (x > 640), dort steht eine Brüstung dahinter.

### Hafen (ab 0.59.0, js/city/harbor.js)

- **Oberflächen**: `hafentex.js` malt 16 Bilder à 512² in einen Stapel (`HL` = Nummer und Meter je Kachel), dazu Relief/Rauheit/Metall à 256².
  Deckkraft = Anteil der Bauteilfarbe. Ein Material für alles, im Builder die Töpfe `hH` (immer), `hDH` (fein, nah), `hB` (flach am Boden,
  vorgezogen, ohne Schatten) und `hS` (Schilder und Flecken, durchsichtig, bis 260 m). `B.layer` wählt das Bild – das machen die Helfer in hafenteile.js.
- **Baukasten** `hafenKit(kit)`: `face`, `flat`, `block`, `pipe`, `drum`, `ring`, `chain`, `container`, `decal`, `number`. Neue Schilder mit `add(name, b, h, malen)`.
- **Nach einem Grafik-Neustart** malt `FacadeGuard` auch diesen Stapel neu (`city.guard` prüft beide).
- `b.poly` der Kaifläche ist alle 4 m unterteilt; die echten Ecken stehen in `b.slab.pts`.
- `B.sector` legt den Hafen in zwei Kacheln statt sechs (spart Zeichenaufrufe). Danach wieder auf null setzen.
- `wetSurface(…, { macro })`: große helle/dunkle Bereiche in Weltkoordinaten, damit man die Wiederholung des Bodens nicht sieht.

### Kräne und Terminal (0.60.0, js/city/kran.js, stege.js, terminal.js)

- `stegKit(kit, T)`: `plate([x0, z0, x1, z1], y, { zu })` (Gitterrost mit Geländer an den Seiten n/s/w/o), `flight(x0, x1, za, zb, ya, yb)`
  (Treppenlauf entlang z, begehbar über eine schräge `roof`-Fläche statt einzelner Stufen) und `rail(Punkte)`. Alles achsparallel.
  Lichte Laufbreite mindestens 1,05 m, sonst bleibt die Figur (Radius 0,35) an Pfosten hängen.
- Kran: `buildCrane(…, { x, t, last, nr, farbe, container })`, t = z der Laufkatze und damit der Kabine, last = Höhe des Greifers. Schienen z 396,5 und 415.
- `live.zones` = Räume mit kurzer Kamera (kommen in world.js zu den Innenräumen), `live.metall` = Kästen, in denen Schritte nach Metall klingen
  (`world.metalAt`), `live.pools` = große Lichtflecken unter Lichtmasten.
- Neuer Topf `hX` = klares Fensterglas. `T.balken(a, b, w, h)` = schräger Kasten. Schilderbogen jetzt 2048 × 1024.
- Reedereien stehen in `LINIEN` (hafenteile.js); Namen sind erfunden. `HOCH` in terminal.js = Stapelhöhen je Stellplatz, `null` = freie Gasse zur Einfahrt.
- Leuchtfeuer: Kegel mit kleinem Shader, Helligkeit fällt zum Rand und nach außen ab.

### Frachtschiff (0.61.0, js/city/schiff.js)

- `buildShip(kit, T, S, Y)`: Mitte 651,5 / 379,4, Länge 84 m, Bug nach +x, Kaiseite +z. Eigene Maße (u, v) = Meter ab Mitte, `X(u)`/`Z(v)` rechnen um.
  Deck = SEA + 6,6 (2,6 m), Back (Vordeck) 2 m höher ab u 27,5, Brückenboden 11,0 m.
- Rumpf: `spitze(t)` und `halb(u, t)` beschreiben die Form je Höhe (t = 0 Kiel, 1 Deck, darüber Schanzkleid). Der Bug fällt nach vorn aus,
  deshalb braucht das Vordeck seinen eigenen Umriss (`back`), sonst ragt es heraus oder lässt an der Spitze ein Loch.
- `T.flat`/`B.quad` bilden die Richtung aus den ersten drei Punkten. Fallen zwei davon zusammen (Dreieck an der Spitze), wird die Fläche schwarz →
  den doppelten Punkt ans andere Ende der Liste legen.
- **Innenraum-Schalter** `T.innen(true/false)`: Schicht + 32, der Shader gibt eigenes Raumlicht und keine Regennässe. `glatt` (Schicht 16) = sauberer Lack ohne Bild.
- Treppengeländer: `railCollider(…, { tief })` = wie weit das Hindernis unter das Geländer reicht. An Treppen in 1,3-m-Stücken, damit man darunter durchgehen kann.
- Hindernisse in Schiff und Terminal haben `cam: true`, damit die Kamera nicht durch Wände fährt.

### Fischereihafen und Leuchtturm (0.62.0, js/city/fischerei.js, leuchtturm.js, boote.js)

- `buildFishery(kit, T, S, Y)` auf dem Nordpier: Tor x 607, Halle x 612–638, Markt x 642–668, Wärterhaus x 670–676, Fahrgasse bei z ≈ 317–323 frei halten.
  `STEG` (exportiert) = Maße von Treppe und Bootssteg; harbor.js lässt dort Fender und Reifen weg.
- `stand(x, z, s, farbe, art)`: s = Seite der Kunden (+1 Süden, −1 Norden), art = fisch | krabben | rauch | obst | blumen.
- `live.interact` = Aktionspunkte im Freien (`{ x, z, y, r, label, id }`), world.js hängt sie an die Punkte der Innenräume, Wirkung in main.js.
- `live.boats` mit `y` = Boot an Land (schaukelt nicht). Modelle und Bewegung seit 0.71.0 in js/boote.js.
- **Leuchtturm:** Winkel 0 = Osten, wachsend nach Süden. Die Treppe besteht aus einer schrägen Lauffläche je Umlauf (`roof`), darüber Kopffreiheit beachten:
  Das Geländer am Laternenboden hat `tief: 0`, sonst stößt der Kopf beim Hinuntergehen dagegen. Türsturz und Vorbau-Dach: `ceil` + `noPush`, sonst schiebt es die Kamera in die Wand.
- **Kaimauer als Wand:** Der Boden des Kais ist Gelände. Wer unten auf Steg oder Boot dagegenlief, wurde nach oben gesetzt.
  Darum liegen an Nordpier und Westwand schmale Hindernisse bis 0,35 m unter die Oberkante.
- `leitern.front()`: gilt bis 0,6 m unter der Oberkante (vorher 0,9), sonst fasst man niedrige Badeleitern schwimmend nicht.
- Test: `fw.js` (Halle, Markt, Turm hinauf und hinunter, Steg, Leiter).

### Leben am Hafen (0.63.0, js/hafenleben.js, moewen.js, stapler.js)

- `ORTE` = Liste der Arbeitsplätze: `x, z, h, y`, Kleidung `wer` (aus `LOOK()`), Haltung `fn` (aus `POSE`), Werkzeug `ding` (aus `BAU`), Uhrzeit `von`/`bis` (von > bis = über Nacht).
  Schalter: `traegt: 'kiste' | 'karton'` trägt auf dem Hinweg, `hoch` = Laufweg bleibt auf der Höhe `y` (Rampe; sonst folgt er dem Boden und sinkt in Bauteile ein), `dach` holt die Höhe von oben, `nass` bleibt bei Regen, `wichtig` auch bei wenig eingestellten Passanten, `gruss` schaut zum Spieler, `bleibt` duckt sich statt wegzulaufen (Deck, Kabine, Steg).
  `art: 'work'` mit `weg` = Laufweg `[x, z, Pause]`; neue Wege mit `hl.js` prüfen, sie dürfen keine Hindernisse schneiden.
- Besetzt wird nur bei `abstand()` < 130 m zum Hafen und je Platz ab 82 m, geräumt ab 105 m und nur außer Sicht (`verborgen`). `dabei` = pro Besuch ausgelost.
- **Schreck:** `n.heim = Platz` kennzeichnet die Hafenleute. Sie laufen nicht über die Kaikante (npcs.js) und nicht auf das Gehwegnetz; `heimweg()` bringt sie nach 7 s zurück.
  Ohne `heim`-Abfrage in `rejoin`/`onWalkPoint` stürzt npcs.js ab, weil sie keinen Ring haben.
- **Rechte Hand:** Ellbogen-Knochen, Hand bei y ≈ −0,32; der rechte Arm liegt auf −x.
- **Stapler:** `Stapler({ reihe, platz, Y })` – `reihe` = x der Paletten, `platz` = drei z-Werte (Abstand mindestens 5 m); er steht 1,7 m östlich davon und fährt bis 5,2 m östlich. Zwei Stück: Terminal (594,3) und Lagerhalle (548,6), Liste `wagen`, Fahrer über `id`. Hindernis als `addDynamic` (obb). Hält vor Spieler und Autos, hupt dann.
- **Möwen:** zwei InstancedMeshes. Material muss `MeshStandard` sein (Lambert bekommt kein Himmelslicht, weiße Vögel wären im Schatten schwarz); Flügel ohne Flächenumkehr, sonst ist eine Unterseite schwarz.
  Sitzplätze kommen aus `live.sitz` (harbor.js, fischerei.js), Bodenplätze aus `BODEN`.
- **Fläche:** `FLAECHE` = Rechtecke des Hafengeländes für `abstand()`; bei neuen Bereichen ergänzen.
- **Licht:** rote Warnlichter an Kränen und Tanks über `live.beacons`, `dots.add` für Punkte, `fleck()` für Lichtflecken am Boden (Punkte würden der Boden abschneiden).
- **Ton:** `ambience.laut(art, x, y, z, Reichweite)` für Laute mit Ort, `ambience.spots` mit `on()` für Dauergeräusche, `ufer()` = Nähe zum Wasser.
- Leistung: 15–45 Zeichenaufrufe und 0,03 ms mehr, wenn alles besetzt ist (`hp.js`).
- Tests: `hl.js` (Wege, Stapler-Runde, Flucht, Uhrzeiten, Regen, Weggehen), `hs.js` (Pegel), `lebbild.sh` (Bilder mit Leuten).

### Klettern und Zäune (0.64.0, js/hochziehen.js, zaun.js)

- **Hochziehen:** zweites Springen in der Luft setzt `player.greifT` (0,4 s); so lange sucht `kante()` je Bild vor der Figur. `world.oberkante(x, z, fuss, yMax, vor)` liefert die
  höchste erreichbare Oberkante; `zu` = etwas Höheres versperrt den Weg. Dächer von Gebäuden mit Innenraum (`c.roof`) und bewegliche Hindernisse zählen als Sperre.
  Schmaler als 0,5 m = drübersteigen (`drueber`), sonst draufstellen. Zustand: `player.hoch` (wie `player.ladder` in driving, gunplay, photo gesperrt), Abbruch: `lassLos()`.
- **Bewegung:** Bilder in `HOCH` und `DRUEBER` (Lage gegenüber der Vorderkante), dazwischen weiche Kurve. Wer schon hoch in der Luft ist, überspringt die unteren Bilder.
- **Zäune:** Liste `live.zaeune` (Stadt/Hafen) und `FLUG` in zaun.js: `{ a, b, y, tor }` oder `{ schranke, hin, y, l, hoch }`. Alles sind Einträge in breakables.js mit `wieder: true`
  (nach 40 s und 90 m Abstand wieder da, wenn kein Auto im Weg steht), `klang`, `bruch`/`heil` (Pfosten knicken um und stehen wieder auf).
- **Lichtflecken nie auf eine Leinwand malen:** Safari rastert weiche, durchsichtige Verläufe je Farbkanal anders → bunte Punkte. `alphaTexture()` in textures.js rechnet die Pixel selbst.
- Tests: `hz.sh <zaun|container|auto|x,z,richtung>` (Filmstreifen), `ha.js` (28.000 Stellen auf der ganzen Karte), `zt.js` (Zaun umfahren, Wiederaufbau), `fz.js` (Flugplatz).

### Großer Hafen (0.65.0, js/city/hafenplan.js, hafenboden.js, suedufer.js)

- **Umriss:** `SLABS[0]` in streets.js, `land: 520` = Südkante ohne Kaimauer. Fischerpier z 300–330, Fischereibecken 328–378, Mittelpier 378–420 (x bis 668), Containerbecken 420–472, Containerpier 472–506 (x bis 712).
- **Containerhafen:** alles auf dem Containerpier ist um `CDX`/`CDZ` (hafenplan.js) gegenüber dem ersten Standort verschoben; Schiffsmitte `SCHIFF`, Terminalzaun `ZAUN`, Einfahrt `TOR`.
- **Belag:** `belag(x, z)` je 4-m-Zelle: 'stein', 'beton' oder 'asphalt'. Die Asphalttextur ist absichtlich ruhig (sonst sieht man die Wiederholung von oben), Flicken und Risse liegen einzeln darauf.
- **Ufer:** `southShore()` in plan.js formt Böschung und Dünen (auch die Physik), `colorFn` in world.js färbt Schotter und Gras. Höhen für Teile auf dem Gelände immer mit `y()` aus suedufer.js holen (gleiche 4-m-Dreiecke wie das gezeichnete Gelände).
- **Dünengras:** `B.smooth` mit Normalen nach oben, sonst sind die Halme je nach Seite schwarz.
- **Strandweg:** normale Landstraße (`ROADS.strandweg`, `DEFS.strandweg`, `kind: 'dirt'`, `town: true`).
- **Einteilung:** `B.sector` hat vier Teile. Die Nah-Sichtweite feiner Teile (`hD…`, `hS`) rechnet jetzt mit der echten Ausdehnung der Netze (world.js), nicht mehr mit der Kachel.
- **Schilderbogen:** Plätze werden an der tiefsten freien Stelle vergeben; bei „Schilderbogen voll“ kleinere Schilder oder `BOGEN` vergrößern.
- Tests: `g1.js` (alle Fahrspuren frei), `kw.js`, `sw.js`, `fw.js` (Kran, Schiff, Fischereihafen ablaufen), `ob3.js` (Bild von oben).

### Großer Hafen Teil 2 (0.66.0, js/city/altkran.js, tanklager.js, lagerhalle.js, stueckgut.js, fahrzeuge.js)

- **Drehkran:** steht bei (636, 399) über der Fahrbahn des Mittelpiers. Alles unter dem Aufbau ist achsparallel, der Aufbau ist um `dir` gedreht (`p(u, v, h)`), Hindernisse dort als `polyCollider`. Zwischen Galerie (`GAL`) und Unterseite des Aufbaus (`DREH − 1`) müssen mindestens 2 m bleiben.
- **Tanktreppe:** ein Collider mit `roof`-Funktion über dem Winkel (`dreh`), dazu Sperren unter den ersten Stufen – gleiches Muster wie im Leuchtturm.
- **Lagerhalle:** Maße in `HALLE` (hafenplan.js). Der Boden dort ist eben, weil `slabHeight()` (plan.js) die Rampe zur Hafenstraße zwischen z 338 und 406 verkürzt.
- **Innenraum nur aus der Nähe:** `B.sector` gibt als dritten Wert ein eigenes Netz für `hDH`-Teile an (Zeile 5 = Halle, sichtbar bis 95 m, world.js).
- **Holzfarbe:** Das Holzbild ist dunkel. Für helles Holz `HOLZ` aus stueckgut.js nehmen; „stoff“ hat weiße Streifen (Markise) und taugt nicht für Säcke.
- **Schilderbogen** ist jetzt 2048 × 1152.
- **Bilder im Test:** Der Schatten reicht nur rund 46 m um den Spieler. Steht die Figur woanders als die freie Kamera, endet er mitten im Bild – das ist kein Fehler im Spiel.
- Tests: `nk.js` (T=kran, tank, halle: alles ablaufen), `g1.js` (Fahrspuren, auch durch Halle und unter dem Kran), `hp.js`.

### Großer Hafen Teil 3 (0.67.0)

- **Rohre:** `T.pipe` hatte bis 0.66.0 die falsche Eckenreihenfolge (Innenseite sichtbar). Prüfen mit `wn.js`: zählt Dreiecke, deren Reihenfolge nicht zur Normalen passt; nur `hDH_3_4` (Dünengras, Normalen absichtlich nach oben) darf welche haben.
- **carkit `at()`** entfernt Farben. Erst verschieben, dann `tint()`; fertige, eingefärbte Teile mit `.translate()` verschieben.
- **Stapler in der Halle** fährt nicht los, solange das eigene Auto nah ist (`warte`), damit die Durchfahrt frei bleibt.
- Tests: `nd.js` (mit dem Auto durch Halle, unter dem Kran, am Tanklager, Strandweg), `hl.js` (beide Stapler).

### Hafenzufahrt, Steg, Bildrate (0.68.0, js/city/hafenzufahrt.js, js/sparsam.js)

- **Ecke im Nordwesten:** Die Platte des Hafens (`SLABS[0]`) reicht jetzt bis unter den Gehweg (`NORDRAND` in streets.js, muss innerhalb des Gehwegs liegen, sonst entstehen Lücken). `ZUFAHRT` = Öffnung im Gehweg, `NORDKAI` = neue Kaikante. `slabHeight` geht über 17 m vom Straßenniveau auf Kaihöhe. Das Becken wird in plan.js nur vor der Kaikante ausgehoben (`lageZu`), sonst schaut Gelände durch.
- **Raster in plan.js:** Zellen, die Gehweg und Platte teilen, erben Block und Rand vom Nachbarn; `whatAt` prüft Ränder vor Blöcken.
- Prüfen: `nz.js` (mit dem Auto auf mehreren Wegen hinein und hinaus), `ob4.js` (Ansicht von oben).
- **Hochziehen aus dem Wasser:** `Player.wasserKante` nutzt `kante()` aus hochziehen.js (kennt Hindernisse wie den Steg, anders als `groundHeightAt`). Grenze `NIEDRIG` = 1,25 m über dem Wasser; alles Höhere braucht eine Leiter. Test: `ws.js`.
- **Warum es auf dem iPad langsam war:** Grafikchips von Apple zeichnen in Kacheln. Lädt man mitten im Bild etwas hoch, müssen sie das halbfertige Bild (mit Kantenglättung, bei 7,6 Mio. Bildpunkten) aus- und wieder einlagern. three.js macht das für die Gelenk-Textur **jeder** Figur, erst im Schattenbild, dann noch einmal im Hauptbild. Regel: zwischen erstem und letztem Zeichenbefehl nichts hochladen. Prüfen mit `glt.js` (GL-Spur eines Bildes): in „ziel“ (Schatten) und „bild“ dürfen nach `clear` keine `texSubImage2D`/`bufferSubData` stehen.
- **sparsam.js:** Gelenke als Uniform-Feld mit dem Namen `boneTexture` (three.js übergibt `skeleton.boneTexture`, das ist jetzt das Zahlenfeld; höchstens 32 Gelenke je Figur). Schattenkarte = 16-Bit-Tiefentextur mit Hardware-Vergleich; `shadow.map.texture` wird nach dem Schattenbild auf die Tiefe umgesetzt und davor zurück. Beim Start läuft ein kleiner Test, bei Misserfolg bleibt alles wie in three.js (`renderer.userData.sparsam`). Nach einem Grafik-Neustart muss `sparsam(renderer)` erneut laufen. Bei einem Update von three.js zuerst hier nachsehen (ab r182 macht es den Hardware-Vergleich selbst).
- **teileEcken** nur für Netze, deren Ecken danach niemand verschiebt. Automodelle (`t.hi`) bleiben ohne Verzeichnis, weil damage.js sie dreieckweise zerschneidet.
- **Auflösung:** `displayAnteil()` erkennt iPads, die mehr Bildpunkte melden, als das Display hat. „Auflösung anpassen“ in `Graphics.takt`: zwei Messfenster (3 s) zu langsam → eine Stufe tiefer; bringt das keine 4 %, sofort zurück und eine Minute Ruhe. Test: `auto.js`.

### Lastwagen und Stapler (0.69.0, js/fahrzeuge/)

- **Baukasten `Bau`** (maschinen.js): Ein Fahrzeug ist ein einziges Netz. Farbe steht in `color`, Rauheit/Metall/Leuchten in `aStoff` (je Ecke, 4 Bytes). Damit reicht ein Material für alle Maschinen; `LAMPEN.value` (0…1) schaltet die Lampen. `new Bau(false)` baut dasselbe Fahrzeug einfacher für die Ferne.
- Maße: y oben, z nach vorn, x nach **links**. Lastwagen: Nullpunkt = Sattelplatte, Zugmaschine und Auflieger werden in denselben `Bau` gezeichnet.
- `dreh()` (Drehkörper) braucht das Profil von unten nach oben, dreht es sonst selbst um; `schale()` prüft den Umlaufsinn über den Rauminhalt.
- **Anmelden:** `melde(art, x, z, f)` in city/fahrzeuge.js → `live.maschinen` → `Hafenfahrzeuge` (Arten in `ARTEN`). Hindernisse setzt weiter die Stadt (`F.stop`).
- **Fahrer:** Pose `fahrer` mit `hips: 0.94`; die Figur steht so tief, dass das Gesäß auf `SITZ.y` liegt (hafenleben.js `fahren`). Wer den Sitz verschiebt, muss nur `SITZ` ändern, dann aber Lenkrad (`RAD`) und Arme prüfen.
- Ansehen ohne Spiel: `mlab.js` (Modell-Labor, 3 s), im Spiel `st.js`; Bauzeit `bz.js` (alle zusammen rund 0,5 s beim Laden).

### Containerheber (0.70.0, js/heber.js, js/fahrzeuge/heberbau.js)

- Er fährt nur auf einer Geraden quer zur Gasse (z = 496,6, Blick nach −x). Drehen mit einem 12-m-Container ist in der 9,4 m breiten Gasse nicht möglich, und zur Kaikante bleiben hinten knapp 2 m.
- **Plätze** in city/terminal.js `heber()`: `{ x, h }`, h = Boden des Containers über dem Kai. `HOCH.A[3]` muss dazu passen (dort stehen die festen Container darunter). `GASSE` = ab dieser Stelle hängt die Last frei neben dem Stapel.
- Ein Umsetzen ist eine Liste von Schritten (`runde()`): Ziel für Fahrzeug `x`, Reichweite `r` und Rahmenhöhe `u`; Winkel und Länge des Arms rechnet `armStellung`.
- Der Container kommt über `Builder.lose()` aus dem Baukasten der Stadt (gleiche Oberfläche und Schrift wie die festen), Materialien über `live.stoffe`.
- Prüfen: `hf.js` (Ablauf, Abstände, Anhalten, Spieler auf dem Container), `he.js` (Bilder).

### Boote (0.71.0, js/boote.js, js/fahrzeuge/bootsform.js, bootsteile.js, bootsbau.js)

- **bootsform.js** (ohne three.js): Rumpfform als Funktion (`oben`, `kiel`, `halb`, `laengs`, `punkt`, `bei`, `breiteBei`), Maße je Art in `BOOTE`, feste Körper über `festes(kind)`.
  Bootsmaße: z = Bug, x = links (backbord), y über dem Wasser. Breiten an Deck immer auf Deckshöhe nehmen, oben an der Bordkante ist der Bug viel breiter.
- **Anmelden:** `live.boats.push({ kind, x, z, rot, name, farbe: [Rumpf, Zier], licht, koerper })`; rot 0 = Bug nach +x. Neue Namen in `NAMEN` (js/boote.js, 16 Zeilen im Namensbild).
- **Liegeplätze** der Kutter: `LIEGEPLATZ` in fischerei.js. harbor.js setzt daneben genau vor die offene Pforte eine Leiter; die Zufallsfolge der Kaimauer bleibt dabei gleich, sonst ändern sich Farben.
- **Bewegung:** `lage()` rechnet Heben, Rollen, Stampfen; `b.hoch` und `b.kipp` (Ebene des Decks). Die festen Körper bewegen nur minY/maxY mit, die Schräge rechnet `supportAt` über `c.boot.kipp`.
- **An Bord kommen:** Leiter → `updateLadder` fragt `world.bootAt` (Deck unter den Füßen); aus dem Wasser → `wasserKante` erlaubt Bordwände bis 1,6 m (`BORD`), `K.unten` = Deck hinter der Bordwand.
- **Zeichnen:** `bild(camera)` vor jedem Bild (world.preRender, vor den Innenräumen). Nah-Netz enthält volles und einfaches Modell hintereinander, `setDrawRange` schaltet um:
  im Schatten das einfache. sparsam.js zeichnet Schatten gesammelt, darum zurückschalten in `onBeforeRender`, nicht in `onAfterShadow`.
- **Kamera:** Körper mit `blick` halten nur die Kamera im Steuerhaus (Türöffnung). `world.stufe` erkennt senkrechte Geländestufen (Kaimauer), die Kamera bleibt davor.
- **Leute an Bord:** `ORTE` in hafenleben.js mit `boot` (Name), `p` (Bootsmaße) und `h` (Blick, 0 = zum Bug).

### Kanten, Rempler, Licht im Dunst (0.72.0)

- **Senkrechte Kanten** (traffic.js): `groundPose()` ersetzt Bodenpunkte, die steiler als `KANTE` von der Mitte abweichen, und meldet die Stufe in `_pose.stufe`; `vertical()` begrenzt das Steigen auf `MAX_STEIG`.
  `wand()` schiebt Autos von Kaimauern weg und muss **vor** `vertical()` laufen, sonst springt das Auto aus dem Flussbett auf den Kai.
- **Rempler** (drivers.js): `freeCar()` merkt sich `rempler`, `resume()` sucht nach `HALT` Sekunden einen Bogen zurück auf eine Spur. Der Bogen ist ein eigener Abbiegeweg (`mode: 'turn'`), Bremsen und Lenken laufen also wie an jeder Kreuzung.
  Ist vorn nichts frei, setzt das Auto zurück. Wer ein Auto übernimmt (`takeOver`), löscht `rempler`.
- **Gehwege im Umland** (roads.js): `net.steigAt()` sagt, wo der Gehweg trägt; `stuetzmauer()` baut die Mauer darunter.
- **RIM mit `kai: true`** (plan.js) = Uferstreifen ohne Gehweg: unter dem Nordkai und an der Mündung (`anMuendung`). Dort gilt die Kaifläche bzw. der Strand. `promenadeEnde()` in ground.js baut den Abschluss.
- **Straßenflächen** (ground.js) entstehen aus 4-m-Kacheln. Gemischte Zellen werden an Mitte und Ecken geprüft; nur mit der Mitte blieben schmale Löcher am Bordstein.
- **Addiertes Licht** (Lichtflecke, Scheinwerferkegel, Leuchtpunkte) immer durch `imNebel()` aus js/nebellicht.js schicken, sonst addiert der Nebel seine helle Farbe und es entstehen weiße Punkte.
- **Pfützen** (wet.js) werden mit der Entfernung rauer; spiegelglatt glitzern sie von oben als weiße Splitter.
- **Laternen auf Kaiflächen:** Der Lichtfleck folgt nur dann dem Gelände, wenn die Laterne genau auf Gehweghöhe steht, sonst liegt er auf der Höhe der Laterne.
- **Schatten:** Key `hHN` (Lichtmasten) wirft nur Schatten, solange die Lampen aus sind (daynight.js, `nl.masts`); `hG` (Leuchtflächen) nie. Neue Keys gehören in `LAYOUT` (builder.js) **und** `houseMaterials` (build.js). In world.js heißt der Key `<key>_<x>_<z>`, also mit `startsWith` prüfen.
- Prüfen: `ft2.js` (Zufallsfahrten), `remp.js` (Rempler), `stau.js` (Stau), `lochstadt.js` (Löcher im Boden), `lamp.js` (Lichtflecke), `pfu.js` und `regen.js` (Regen von oben).

### Seebrücke, Teil 1: Bauwerk (0.73.0)
- **Lageplan** `js/city/stegplan.js`: `PIER` (Achse z = −56, Bohlen y = 2.1, Abschnitte, Treppen, Angelsteg), `RAND` = halbe Breite über x, `breite(x)`,
  `stegHoehe(x, z)` (Rampe bis x = 631), `stegAt(x, z)` = Höhe oder null. `groundHeightAt` in world.js fragt `stegAt` wie eine Brücke ab
  (nur wer höchstens 1,5 m darunter ist, steht oben). Darum fahren Autos dort wie auf Gelände; Collider reichen dafür nicht
  (`groundAt` in traffic.js zählt Collider erst ab 0,4 m über dem Gelände).
- **Bau** `js/city/seebruecke.js`, eigene Zufallsfolge (5601), damit Strand und Hafen gleich bleiben. `B.sector` → Kachel [4, 1] Steg, [4, 2] Kopf;
  feine Teile [4, 3] bis x = 690, [4, 4] bis 748. Bis x = 656 Widerlager mit Seitenmauern (darunter kommt niemand), danach Pfahljoche.
  Bohlen: Felder von 1 m Breite mit zufälligem Bildausschnitt und Ton, sonst sähe man die 2-m-Kachel. Pfähle: `pfahl()` dreht das Holzbild senkrecht.
- **Neue Schlüssel und Arten**: `hL` = Aufschrift aus dem Schilderbogen, die nachts leuchtet (gleiche Textur als `emissiveMap`); Laterne Bauart 2 (`pierLantern`, props.js);
  Fahnen mit `steg: 1` (eigener Mast) oder `steg: 2` (nur Fahne, Turmspitze) gehen an der Platzsuche vorbei, weil dort alles über Collidern liegt.
- **Glühbirnen** (`birne`): Oktaeder mit Normalen nach oben, sonst sind sie tagsüber von unten schwarz.
- Schilderbogen ist jetzt 2048 × 1472. Segelboote werden nachträglich aus dem Umkreis der Seebrücke geschoben (Zufallsfolge bleibt).
- Bilder von feinen Teilen: Die Sichtweite richtet sich nach der **Figur**, nicht nach der freien Kamera.

### Seebrücke, Teil 2: Riesenrad (0.74.0)
- **Drei Dateien**: `js/city/radbau.js` baut alles Feste (landet in den Stadt-Netzen), `js/riesenrad.js` alles, was sich dreht, `js/radfahrt.js` das Mitfahren.
  `RAD` (riesenrad.js) enthält die Maße; `live.wheel = {x, y, z, podest}` verbindet beide Seiten. Achse x = 773, z = −56, 31 m über den Bohlen.
- **Antrieb**: `turn` ist der Drehwinkel, `haltAn(i)` bremst so, dass Gondel i genau unten steht, `weiter()` lässt laufen, `sprung(i)` setzt sofort.
  Der Winkel wird nur umgebrochen, wenn kein Ziel gesetzt ist – sonst wäre das Ende einer Runde falsch. Nach dem Aussteigen setzt `frei` das Rad wieder in Gang, sobald die Tür zu ist.
- **Mitfahren** hat dieselben Funktionen wie `LiftRider`; `carCtl.fahrt` ist entweder `lifts` oder `rad`, der Zustand heißt bei beiden 'lift'. Statistik unterscheidet über `carCtl.fahrt`.
- **Blick aus der Gondel**: `ich` = true, dann stellt `kamera()` die Kamera, die Figur ist unsichtbar und `tpCam.frei` erlaubt den Blick nach unten.
- **Sparsam**: feine Teile und einzelne Birnen nur bis 190 m, dahinter ein einfaches Rad; der Schein (`glimmer.js`) ist ein einziges Punktnetz für alle Birnen, die Lichtspiele rechnet der Shader.
- Gondeln sind keine Hindernisse; ihre Bahn ist mit Gittern abgesperrt.

### Seebrücke, Teil 3: Buden und Café (0.75.0)
- **Buden** `js/city/buden.js`: Liste `BUDEN` = [x, v, Art], v = Abstand zur Mitte. Jede Bude wird in eigenen Achsen gebaut (u = entlang der Theke, w = nach vorn),
  die Südreihe ist einfach um 180° gedreht. Neue Bude = Zeile in `BUDEN`, Farben, Auslage, Dachfigur und die Schilder `budeN`/`listeN` in hafenteile.js.
- **Café** `js/city/cafe.js`: `wand()` bekommt Öffnungen [Mitte, halbe Breite, unten, oben, Art] und baut daraus Wand, Rahmen, Glas, Blumenkasten und Hindernisse. Art `tuer` lässt innen die Leisten weg.
- **Lampenlicht**: `T.innen(true, [r, g, b])` färbt alles im Innenraum (steckt in `B.licht`, wirkt auf `aTint`); ohne zweiten Wert bleibt es neutral wie im Hafen.
- **Sparsam**: dritter Wert von `T.innen` = Nummer des Raums (`B.raum`): feine Teile landen dann in einem eigenen Netz ohne Schatten mit kurzer Sicht –
  5 Fischhalle 95 m, 6 Buden 75 m, 7 Café 50 m (Tabelle `raum` in world.js, geprüft wird der Name `hDH_x_z`). Drehteile zeichnen an Spitzen nur noch ein Dreieck statt zwei.
- **Kamera innen**: ein Eintrag in `live.zones` hält sie bei 3,4 m; Wände sind `cam: true`. Das Dach ist ein Hindernis mit `roof`-Funktion, damit man darauf stehen kann.
- **Terrasse**: Pflanzkästen mit 1,4 m Lücke genau zwischen den Tischreihen (x = 806,5) – breit genug für die Figur, zu schmal für Autos.
- **Essen und Trinken** steht jetzt in der Tabelle `SNACKS` (main.js): Kennung → [Meldung bei vollem Leben, sonst]. Ein neuer Stand braucht nur `live.interact` und eine Zeile dort.
- Verkäufer, Bedienung und Gäste: Teil 4.

### Seebrücke, Teil 4: Leben (0.76.0)
- **Gemeinsamer Teil** `js/ortsleben.js` (`Ortsleben`), davon erben `HafenLeben` und `StegLeben`. Ein Platz ist ein Eintrag
  { x, z, h (Blick), y, wer (Kleidung), fn (Pose), ding (Sachen), von/bis (Uhrzeit), art: 'sit', weg, bleibt (duckt sich statt zu fliehen), drin, hell, wichtig, nass, gruss }.
- **Sachen am Boden** (Knochen `root`: Eimer, Drehorgel, Staffelei, Klapphocker) stehen fest in der Welt und bleiben stehen, wenn die Figur wegläuft. Fährt das Auto hinein, scheppert es und sie sind bis zur Rückkehr weg.
- **`vorbau()`** baut Kleidung und Sachen schon ab 260–300 m, alle vier Bilder ein Stück. Ohne das ruckelt es beim Ankommen (Figur bauen ≈ 20 ms am Testrechner).
- **Einfache Figur**: `template.fern()` baut dieselbe Figur mit weniger Ecken (≈ 2.800 statt 10.000 Dreiecke); `npcs.formen()` tauscht bei 13/15 m um, höchstens ein Neubau je Bild. Beim Zielen und am Fernrohr zählt das Sichtfeld mit.
- **Ausweichen** (`StegLeben.ausweichen`): prüft je Figur acht Richtungen auf Platz (`frei`) und Zeit bis zum Auto. `mit()` hält Flüchtende innerhalb des Geländers – die Prüfung auf Wasser in npcs.js hilft dort nicht, weil unter dem ganzen Steg Wasser ist.
- **Paar**: Die zweite Person (`freund`) hat keinen eigenen Weg, ihr Ziel wird je Bild neben die erste gelegt. `npcs.place()` kopiert die Tätigkeit – deshalb `F.akt = F.npc.act`.
- **Fahrgäste** `js/fahrgaeste.js`: sechs Haltungen werden durch die Knochen gerechnet und als `InstancedMesh` gezeichnet. `Riesenrad.voll` = besetzte Gondeln, `naechste()` überspringt sie. Wechsel nur ganz oben oder wenn man weit weg ist.
- **Fernrohre** `js/fernrohr.js`: gleiche Schnittstelle wie Lift und Riesenrad (`carCtl.fahrt`), dazu `sichtfeld` und `lookMul`. Plätze baut `fernrohre()` in seebruecke.js; mit `meer` richtet es sich beim Start auf das nächste Segelboot.
- **Musik** `ambience.musik` + `musikanten()`: Drehorgel (eigener Walzer, Tabelle `WALZER`) und Klavier, taktweise vorausgeplant. Spielt im Café niemand, läuft leise Musik vom Band.
- **Licht**: Wer in einer Bude oder im Café steht, bekommt `figurenStoff(fill)` mit eigenem Raumlicht, sonst wäre er abends schwarz vor heller Wand.

### Neues Menü (0.77.0)
- `TABS` in js/menu.js ordnet die Optionen aus js/settings.js den Reitern zu; eine Option darf in mehreren Reitern stehen (Start = Schnellzugriff). Fehlt eine in `TABS`, erscheint sie unter „Spiel → Weiteres“.
- Öffnet immer im Reiter Start; die Fußleiste (Weiterspielen, Neustart, Version) gehört nur dazu und liegt außerhalb des Scrollbereichs.
- Grafikzeit gemessen (1376 × 1032, Stadt / Seebrücke): Niedrig 255 / 290 ms, Mittel 490 / 526, Hoch 665 / 844, Ultra 757 / 936 (Rechner ohne Grafikkarte, nur das Verhältnis zählt).

## 0.78.0: Fehler aus dem Handy-Test

- **Verlorene Kartenbilder**: iOS leert 2D-Canvases bei Speicherdruck ohne Meldung. `leer(canvas)` (js/minimap.js) prüft den mittleren Bildpunkt; `Minimap.pruefen()` stellt das Grundbild aus einer Kopie (`raw`) wieder her, `BigMap.pruefen()` gibt verlorene Kacheln frei. Aufruf beim Öffnen, nach `webglcontextrestored` und kurz nach dem Zurückwechseln in den Tab.
- **Fernrand** (js/nebellicht.js): `FERN` = Aufschlag auf `camera.far`, `RAND` = so weit dürfen Objekte über die Sichtweite hinaus. Alle Nebel-Materialien außer dem Boden (`alsBoden(mat)`, define `BODEN`) blenden Eckpunkte jenseits davon aus. Das Gelände wird 120 m weiter gezeigt (`BODEN_VOR`). Neue Bodenmaterialien immer mit `alsBoden` anlegen.
- **Riesenrad**: `Riesenrad.vor(dt)` rückt das Rad einmal je Bild weiter (Merker `schon`). Wer Gondelplätze braucht (Kamera, Fahrgäste), ruft es vorher auf – sonst hinkt er ein Bild hinterher und es ruckelt.
- **Spielerschritt**: `Player.update` teilt Wege über 0,2 m je Bild in bis zu vier Teilschritte (`schritt`). Ohne das ist der Anstieg einer Treppe bei 20 Bildern im Sprint höher als `STEP_HEIGHT`.
- **Einfahrten** (js/city/einfahrt.js): örtliche Koordinaten k (quer, −1…1) und t (0 Terrasse … 1 Gehweg). `planEinfahrt` liefert Höhe `h(k,t)`, `deckAt` und das Gelände (`villas.gelaende`, als letzter Schritt in `heightFn`) nutzen dieselbe Funktion.
- **Panoramastraße**: Gelände darunter 14 cm tiefer (an den Enden 0), getragen wird sie von `net.steigAt` (Fahrbahn und Gehweg). `bandY` interpoliert zwischen den Querschnitten wie das Mesh; der Lotabstand zur Mittellinie allein springt in Kehren.
- **Brücken** (js/city/bruecken.js): `flussBruecken()` = Linien über dem Fluss, `bruestungAb(x,z)` < 0 = zwischen den Brüstungen. Brüstung und Kaigeländer treffen sich am selben Pfeiler (Schnitt aus `RIVER_HW + GELAENDER` und Brückenrand). Der Gehweg der Mauerbrücken endet unter der Mauer, weil sein polygonOffset sonst als weiße Linie durch die Außenseite scheint.

## 0.78.1: Kaikante

- Der Kopfbalken der Kaimauer steht 14 cm über das Vieleck der Kaifläche hinaus. Dort gab es keinen Boden, sondern nur die Wand-Collider aus fischerei.js (Oberkante `Y − 0,35`) – die Figur sank 35 cm ein. Jetzt liegt auf jeder Kante eine Trittfläche (`solid: false`, `roof`-Funktion) bis +2 cm; `supportAt` gibt selbst 12 cm zu.
- Am Nordkai ist die Fläche erst nach `AUFFAHRT` (17 m) auf Höhe `KAI`. Alles an der Kante nimmt deshalb `Yx(s)` bzw. `boden(x, z)` (gezeichnete 4-m-Dreiecke), nie `KAI`. Schräge Kanten werden in 1,4-m-Stücke geteilt; die Zufallswerte werden weiter je 12-m-Stück gezogen, damit der übrige Hafen gleich bleibt.
- `waterLevelAt` (terrain.js) kennt das Meer nur östlich von `coastX − 40`. Buchten weiter westlich brauchen eine eigene Zeile (Nordkai, Fischereibecken), sonst sinkt die Figur dort auf den Grund.

## 0.78.2: Sparsamer Start

- **Abbruch beim Laden** (iPhone, „wiederholt ein Problem aufgetreten“): Safari beendet die Seite bei zu viel Speicher und lädt sie von selbst neu. Gemessen in Chromium (privater Speicher des Seitenprozesses): 0.70 = 1200 MB, 0.78.1 = 1371 MB, 0.78.2 = rund 770 MB. Auf dem iPhone selbst ist das nicht messbar, der Zusammenhang ist aus dem Verhalten erschlossen.
- Ursachen: `Builder` und `Bag` sammelten in gewöhnlichen Listen (8 Byte je Zahl, beim Wachsen doppelt), alle Vorstufen lagen bis zum Ende im Speicher, und die Töpfe `ob`/`buckets` in world.js hielten 145 MB Einzelteile für immer fest.
- Jetzt: `Liste` (js/city/liste.js), Vierecke gleich mit Verzeichnis (4 statt 6 Ecken), jede Kachel wird nach dem Ausgeben gelöscht. Teile mit `geo.userData.eigen` übernimmt `buendeln()` ohne Kopie. **Nie eine Geometrie als `eigen` markieren, die mehrfach verwendet wird.** `Builder.lose()` liefert weiterhin Geometrien ohne Verzeichnis.
- Prüfung: Fingerabdruck aller 297 Netze (1 270 548 Dreiecke mit allen Werten) ist gleich geblieben.
- `buildWorld`, `buildCity`, `buildGround`, `buildHouses` sind jetzt `async` und rufen `weiter(t)` auf (t = Anteil 0..1). Dazwischen darf der Browser zeichnen. Neue lange Bauschritte bitte ebenso unterbrechen.
- Balken (js/ladebalken.js): keine CSS-Überblendung mehr, sondern Web-Animationen mit eigenem Anfang und Ende; `fuelle(p)` geht nie zurück.
- Merker `opencity.laden.v1` = { p, n }: bleibt nur stehen, wenn die Seite beim Laden abgeschossen wurde (`pagehide` und das Ende des Ladens löschen ihn). Danach 1,2 s Pause vor dem Bauen, ab dem zweiten Abbruch in Folge ohne `primeAround()`.

## 0.78.3: Krantreppe

- **Treppenturm** (`js/city/kran.js`): vordere Pfosten bei `sz[0] − 1.0`, 14 cm außerhalb der Läufe (vorher `sz[1]`, also 1,2 m vor dem Antritt). Oberkante = Unterseite des letzten Absatzes ihrer Seite (hinten `top − 0.14`, vorn `Y + 23.86`). Kragarme, Streben und Anbindung ans Landbein je Absatz (`Y + 6, 12, 18, 24`). Kein Querträger zwischen den vorderen Pfosten: Er läge mitten im Lauf.
- **`T.tafel(name, c, r, w, h)`** (`hafenteile.js`): Blechschild mit Rückseite. `T.decal` ist nur eine Aufschrift und von hinten unsichtbar, also immer vor eine Fläche setzen.
- Geprüft: beide Krantreppen aus fünf Richtungen betreten, neun Läufe hoch, Laufsteg, wieder herunter. Suche nach Aufschriften ohne Rückseite: keine freistehenden mehr übrig.
- **Bedienbarer Hafen** (später, README „Geplant“ Punkt 16): Grundlage gibt es schon. `js/heber.js` setzt Container zwischen Plätzen aus `plan.plaetze` um. Für den Spieler daraus eine gemeinsame Platzliste machen (Boden, Stapel, Lkw, Deck), bewegliche Container aus der festen Kulisse in `terminal.js` herauslösen, Rücksetzen bei Entfernung.

## 0.78.4: Weiche Landung

- Fallschaden (`landed()` in `js/survival.js`): Faktor 1,5 statt 3, Schwelle bleibt 13 m/s. Skistürze laufen über `ev.hurt` aus `js/skiing.js` und sind nicht betroffen.

## 0.79.0: Verdecktes weglassen

- **`js/horizont.js`**: Sichtblocker sind senkrechte Klötze bis in den Boden. Anmelden beim Bauen mit `dicht(P, y)` (Grundriss, Oberkante) oder `dichtKasten(x0, x1, z0, z1, y)`; `world.js` ruft einmal `horizont.fertig()`. Bisher: Häuser (`houses.js`), Lagerhallen (`harbor.js`), feste Containerstapel (`terminal.js`), Schiffsrumpf ohne Bug und Heck, Tanks, Westwand der begehbaren Halle. **Nie anmelden:** alles mit Durchblick oder offenen Toren und alles, was sich bewegt. Werden Container später beweglich, muss ihr Kasten hier wieder heraus.
- Je Strahl eine Treppe [Entfernung, Steigung]; `kugel(x, y, z, r)` und `kasten(…)` sagen, ob etwas ganz verdeckt ist. Gilt nur zwischen `world.preRender` und `postRender`. Kamera in einem Haus: nichts wird weggelassen; dichter als 35 cm vor einer Wand: dieses Haus zählt nicht (die Kamera schneidet die Wand an).
- **`js/portionen.js`**: sortiert die Dreiecke einer Kachel nach Lage (etwa 900 je Portion, nicht feiner als 14 m). Es bleibt ein Netz, gezeichnet wird in Strecken (`drawRange` und weitere `gl.drawElements` in `onAfterRender`).
- **`js/sicht.js`**: versteckte Netze bekommen `layers.mask = 2` (nur Schattenbild) oder 0, Gruppen werden unsichtbar; `nach()` stellt alles zurück. `wirft()` prüft, ob ein Schatten im Bild landen könnte. Umkreis einer Gruppe: bei `InstancedMesh` die Hülle aller Teile (sonst fehlt das Riesenrad); Gruppen mit einzeln bewegten Teilen bleiben immer im Bild.
- In Innenräumen gilt für einzelne Dinge der volle Blick der Kamera, nicht der enge durch die Tür (sonst fehlen Schilder und Schränke im Raum).
- `instpool.js`: verdeckte Instanzen stehen in `zu` und werden in jedem Bild geprüft, damit nichts zu spät auftaucht.
- Bewegte Dinge: vor der Prüfung wird ihre Lage neu berechnet (`updateWorldMatrix`), sonst fehlt eine neu auftauchende Person ein Bild lang.
- Geprüft: über 600 zufällige Blicke (Stadt, Hafen, Umland, von oben, Skigebiet, Flughafen, Nacht mit Regen) und alle 15 Innenräume mit und ohne Filter. Übrig bleiben einzelne Funkelpunkte, die vorher durch Fugen in den Wänden schienen und jetzt fehlen.

## 0.80.0: Nachtstimmung

- **`js/nachtlicht.js`** muss in `main.js` als Erstes geladen werden: Es ersetzt `Material.prototype.onBeforeCompile` durch einen Zugriff, der jedem Material die Werte `uNL…` mitgibt, und hängt den Shaderteil an `lights_pars_begin` / `lights_fragment_end` an. Eigene `onBeforeCompile` funktionieren wie bisher, `mat.onBeforeCompile = …` genügt.
- **Lichtkarte**: Textur mit halber Genauigkeit (1024², Ultra 1536²), in `vor()` neu gezeichnet. Unten links nah (224 m, 70 m vor der Kamera), unten rechts fern (1536 m), obere Hälfte Spiegelstreifen (Winkel × Abstand r/(r+6)). Alpha = Helligkeit × Bodenhöhe; daraus rechnet der Shader die Höhe über dem beleuchteten Boden (oberhalb von etwa 8 m und unter Brücken dunkel).
- Neue feste Lampe: `nachtlicht.lampe({ x, y, z, rot, art, r, rl, farbe, k, koepfe, fuss, kegel })` beim Bauen, vor `fertig()` (in `world.js`); in `ski.js` und `outskirts.js` über `nightLights.licht`. Arten: modern, alt, laden (Wand an der Unterkante), auto, mast, weich. Für zerbrechliche Lampen `[nachtlicht.schalter, nummer]` in die `refs`.
- Bewegte Lichter: Funktion in `nachtlicht.quellen`, je Bild `boden()`, `schein()`, `strahl()`, `streif()` (Verkehr: `Traffic.leuchten`, Ampeln: `TrafficSignals.leuchten`).
- Die Stärke steht außerhalb von `drawScene` auf 0 (`nach()`), damit Vorschaubilder und Handyfotos kein Straßenlicht bekommen; ebenso in abgeschlossenen Räumen.
- `NASS` (in `wetSurface`) schaltet die Spiegelstreifen ein. Dort außerdem: helle Flächen nehmen nachts weniger Himmelslicht an, dunkler Asphalt mehr Lampenlicht.
- Bei „Aus“ kommen die alten hellen Flecken (`pools`, `beams`) und der echte Scheinwerfer (`headSpot`) zurück und die Nacht wird insgesamt heller. Mit Lichtkarte entfällt der `headSpot`, das spart Grafikzeit bei allen Materialien.
- **`werkzeug/licht/licht.py`** rechnet die Muster mit Blender (`pip install bpy`), etwa eine halbe Minute.
- Gemessen im Software-Zeichner (Stadt, Nacht, Regen): Aus 242 ms, Schön 288 ms, Ultra 328 ms je Bild; Prozessor 0,03 bis 0,15 ms; +8 Zeichenaufrufe. Tagbilder um 13 Uhr sind unverändert.

## 0.80.1: Riesenradtür, Laternen im Dunst, Nachrichten

- `riesenrad.js`: `tuer()` liegt jetzt um die Gondelachse (nicht mehr um ein Scharnier) und dreht um `SCHIEB` (rad) an der Außenwand entlang; Laufschiene am Kübel. Die Nummernschilder liegen auf der anderen Seite. Pforte = Schiebetor (`PFORTE` m), Schiene am Boden in `radbau.js`. Zierringe über `reif(…, cy, cz)`, also ohne Lücken.
- `nachtlicht.js`: im Dunst (`uDunst`) wird der helle Kern des Scheins mit `vK` gedämpft, die Lichtkegel sättigen (`l * 1.5 / (1 + 0.8 l)`). Bei klarer Nacht ist beides unverändert.
- `messages.js`: Speicher jetzt `opencity.messages.v3`, ältere werden beim Start gelöscht. Seit 0.80.2 schreibt von allein niemand (Entscheidung nach dem iPad-Test), Ereignisse landen nur im Fernseher (`ZEILE`). Für Missionen, Level und Autoangebote: `messages.push(kontakt, text, { opts, re, go })`. Der Schalter „Handy-Nachrichten“ ist weg, bis es wieder welche gibt.

## 0.80.3: Oper und Lichterketten

- `city/sights.js`: Das Bühnenhaus der Oper ist ein Sechseck (hintere Ecken schräg). Die Ecke bei (84, -166) lag vorher auf der Kreuzung.
- `festive.js`: Die Enden der Girlanden kommen aus `world.raycast` quer zur Straße (vorher ein grobes Dachraster mit 1,2 m Abzug). Wandhaken als eigenes Netz `D.city[2]`, Punkte in `festive.haken` (76 Stück).

## 0.81.0: Neues Wasser

- `wellen.js` rechnet beim Laden (Hintergrundprozess `wellenwerker.js`) einen Wellenstapel und das Lichtmuster. `Kacheln` in `wasser.js` macht daraus je Bild 2 bis 4 kleine Texturen; das Wasser liest nur diese.
- Farbe entsteht in allen Materialien (`opaque_fragment`): Was unter dem Pegel liegt, verliert Rot und Grün auf dem Weg zum Auge. Karte `uWK` (4 m): Bodenhöhe, Seegang, Hafen, Fluss.
- `wasser.welle(x, z)` (auch `world.waveAt`) ist dieselbe Formel in JS, ≈ 2 µs. **Wer den Shader ändert, muss sie mitändern.** Auf „Einfach“ immer 0.
- `wasser.stoss(x, z, r, kraft, schaum)` = Ringe; `wasser.boot(x, z, vx, vz)` je Bild = Kielwasser (die vier nächsten). Für fahrbare Boote und Jetskis gedacht.
- `vor(cam)` prüft mit Kästen und Verdeckung, ob Wasser im Bild ist; sonst wird nichts gerechnet. Spiegelbild (Ultra) nur jedes zweite Bild und nur mit ausgewählten Gegenständen (`Spiegel.auswahl`).
- Unter Wasser: `wasser.unter`; Himmel und Dunst werden in `nach()` zurückgestellt. Die Kamera springt über die Oberfläche hinweg (`camera.js`, `taucht`), sie steht nie genau darin.
- Gemessen im Software-Zeichner (ms je Bild, alt → Einfach / Schön / Ultra): Strand 260–303 → 334 / 390 / 470; Hafen 302–347 → 330 / 350 / 440; Stadt 255 → 222 / 233 / 249. Die Werte schwanken um etwa 10 %.
- `werkzeug/wasser/schaum.py` erzeugt `img/schaum.webp`.

## 0.81.1: Schwimmen, Turbo, Tacho

- `traffic.js`: `SPEED_DISPLAY` (1,5) ist der **innere** Tachowert und gehört zur Fahrphysik (`perf.vmax`, Launch Control, Gänge). Angezeigt wird immer mit `ANZEIGE` (m/s → km/h) oder innerer Wert × `TACHO` (0,5). Neue Anzeigen bitte genauso.
- `stats.js` speichert Rekorde weiter im inneren Wert; erst `fmtV` halbiert. Alte Spielstände und Erfolge bleiben dadurch gültig.

## 0.82.0: Alter Drehkran, Leiterbügel, Gras

- `city/altkran.js` baut alles, was stehen bleibt: Portal, Turm (Treppe in fünf Läufen innen an den Wänden), Galerie, Drehkranz und die Mittelleiter (Luke siehe 0.83.1). Der drehbare Teil benutzt nur `p(u, v, h)` (u = zum Ausleger, v = quer) und `dir`.
- `city/kranaufbau.js` baut Maschinenhaus und Kabine (Maße in `HAUS` und `KABINE`). Es liefert `live.drehkran` mit Lage, Maßen und den losen Türblättern.
- `drehkran.js` bewegt Türen und Stuhl. Der Stuhl hat die `fahrt`-Schnittstelle wie Riesenrad und Fernrohr; `weit` = Ansicht von außen, dann gilt der enge Kameraabstand der Kabine nicht.
- **Für die Mission:** Motor, Stromerzeuger und Schaltschrank stehen still, die Anzeigen auf 0, der Hauptschalter auf „AUS“. Zum Drehen müssen `buildAufbau`, Plattform und Ausleger mit `B.lose` als eigene Gruppe gebaut werden, dazu kommen die Hindernisse: `gh` legt sie heute fest für `dir` = 1,2 an. Leiter und Rohr bleiben stehen, das Loch im Boden ist rund und dreht sich mit.
- Leiterbügel: `buegel(tief)` in `klettern.js` ist die gemeinsame Tiefe für Aussehen und Handbewegung, `GRIFF` die Höhe. Der Kasten zwischen den Bügeln trägt `frei: true`: hält auf, trägt aber niemanden.
- Gras und Büsche (Ultra) prüfen jetzt `stegAt` und `supportAt`, wachsen also durch keinen festen Boden.

## 0.83.0: Wimpern und Haarübergang

- **Wimpern** (`werkzeug/figur/face.py`, `lashes()`): 58 obere und 34 untere Härchen je Auge als dünne gebogene Dreiecksstreifen im Netz `wimpern` von `kopf.fig` (zusammen 1.472 Dreiecke). Sie hängen an einem Hilfsstreifen am Lidrand und übernehmen dessen Formunterschiede, gehen also bei Blinzeln, Lächeln und Reglern mit. Gezeichnet im selben Aufruf wie die Augen; Farbe `uLash` = Haarfarbe, zu 80 % nach Schwarz.
- **Übergang** entsteht aus drei Lagen: Maske in der Haut (`styles.mask()` → Punktfarbe, `skinMaterial` mischt Haut und Haarfarbe geometrisch, dadurch gleichmäßig), kurze Haare in wachsender Länge (`styles.seiten()`), feine Härchen an der Stirn (`styles.ansatz()`). Die lange Frisur beginnt erst darüber und ist am Rand kürzer und flacher.
- `roots(..., locker=True)` dünnt den Rand wirklich aus (sonst füllt das Verfahren die Lücken wieder auf). Ohrmuscheln sind aus der Maske ausgenommen.
- **Haarrückseiten** drehen ihre Normale nicht mehr um (`hairMaterial`) – das machte bei hellen Haaren schwarze Ränder.
- `buzz` hat jetzt eine eigene Datei `haar-buzz.fig`. Dreiecke: Locken 34.022, crop 15.320, flow 18.442, slick 19.838, surf 18.990, buzz 9.296. Ganze Figur mit Locken 77.800 Dreiecke in unverändert 5 Zeichenaufrufen.
- Vorschaubilder (`img/figur/`, 200 px) sind mit der echten Figur im Licht der Charakter-App gerendert und müssen nach Änderungen an Frisuren oder Bärten neu gemacht werden.

## 0.83.1: Drehkran – Auflage, Luke, Körper im Fahrerstuhl

- **Aufbau von unten nach oben** (`city/altkran.js`): Stützen → Kopfrahmen (Träger unter `DREH - RK`) → quadratische Grundplatte (`KR`) → fester Drehkranz mit Rohr (`RL` = 0,68 m) → drehbarer Boden mit Loch (`RH` = 0,6 m). `DREH` ist von 20,3 auf 20,9 m gestiegen, damit unter dem Rahmen 2,3 m frei bleiben.
- Leiter und Luke: siehe 0.83.2.
- **Eigener Körper aus der Ich-Sicht**: `Figur.ohneKopf(an, brust)` blendet Kopf, Augen, Haare und Bart aus, mit `brust` = false auch Brust, Schultern und Oberarme (`ohneBrust` tauscht nur die Liste der Dreiecke, die Knochen stehen in `BRUST`). Eine `fahrt` mit `koerper` = true zeigt den Rest und bekommt ein um 10° weiteres Sichtfeld (bisher nur der Fahrerstuhl; Riesenrad und Fernrohr nicht). Fotomodus und Charakter-App schalten alles wieder ein.
- **Auge im Stuhl** (`Drehkran.kamera`): Geradeaus sitzt man angelehnt (`LEHNE`), nur so sind Hände, Unterarme und Knie im Bild, auch auf dem iPad mit 4:3. Dann fehlt die Brust, und die Nahebene liegt bei 0,36 m. Beim Blick nach unten, zur Seite und nach hinten wandert das Auge um den Hals nach vorn (`HALS`, `VOR`), sonst schaut man in den eigenen Kragen.
- Hände am Hebel: `Drehkran.haende()` über `arm.grip`, Griffpunkte in `KABINE.hebel`.

## 0.83.2: Drehkran – feste Scheibe mit Leiter und Klappe

- In der Drehachse steht eine **feste** Scheibe (`RL` = 0,76 m) im Loch des drehbaren Bodens (`RP` = 0,82 m). Leiter `LX` = 0,3 m neben der Achse, Scharnier der Klappe bei `KX` = −0,56 m. Alles davon wird mit `x + …` gebaut, nicht mit `p()`, und bleibt beim Drehen stehen.
- `addLadder` kennt jetzt `griff` (Höhe der Bügel, sonst `GRIFF`), `hin` (wie weit sie zurückreichen) und `klappe: { t }`. An niedrigen Bügeln beugt sich die Figur weiter vor und lässt früher los (`tief` in `klettern.js`).
- Die Klappe bewegt `Drehkran.tick`: offen, solange die Figur im oberen Teil dieser Leiter ist. `Aufstieg.move` wartet, bis sie offen ist. Ihr Hindernis bleibt immer fest, weil Klettern Hindernisse übergeht.
- `luke` und `L.gegen` aus 0.83.1 gibt es nicht mehr.

## 0.84.0: Essen, Trinken und Wohnung

- **`essen.js`** (`Essen`, im Spiel `essen`): `start(art, { zu, satt, fertig, szene })`. `update` läuft nach `guns.update`, weil beide `arm.grip` setzen. Ablauf: Zugreifen (`NEHMEN`, man steht), dann je Bissen `RUHE`, `HIN`, `DORT`, `WEG`. `satt` kommt nach dem ersten Bissen (Leben voll, Meldung). Alles, was nicht „zu Fuß“ ist, bricht ab. Eine Waffe wird vorher weggesteckt und danach wieder genommen.
- **Neue Speise**: in `speisen.js` eintragen (`form` bestimmt die Handhaltung, `hoch`/`vor` = Abstand vom Griff zu der Stelle, die an den Mund kommt). Bissen schneidet `lage()` aus dem Umriss. Aktionspunkte brauchen `zu` (Punkt hinter der Theke), sonst dreht sich die Figur nicht hin.
- **Szenen**: Mit `szene: { dauer, update(t) }` führt der Aufrufer die Hände vorher selbst (`essen.hand`, `essen.halt(art)` = Zielhaltung). Den Übergang glättet `naht`. So arbeiten Kühlschrank und Kaffeemaschine (`Kueche` in `wohnen.js`).
- **`wohnen.js`**: `Wohnen` hat die `fahrt`-Schnittstelle wie Drehkran und Fernrohr. Plätze in `SITZE` (Raumkoordinaten, `rot` = Blickrichtung, `steh` = Platz nach dem Aufstehen). Bewegliche Teile hängen in `apartment.gruppe` und müssen in `ctx.hide` stehen, sonst sind sie im Fensterblick.
- **Klavier**: 88 Tasten in einem Netz, `finger()` senkt nur die Ecken gedrückter Tasten. `richte()` rückt eine Hand nur so weit, bis sie die Taste erreicht. Neues Stück: `lied.js` (Grundton, Begleitmuster, Melodie je Takt).
- **Fensterblick** (`CityView`): Kantenlänge = 1,7 × Leinwandhöhe (höchstens 2560), in Stücken mit `setViewOffset` gezeichnet und mit `copyTexSubImage2D` kopiert. Drei Bilder Abstand je Stück beim Erneuern.
- **Teleskop**: ist ein weiterer Platz in `fernrohr.plaetze` mit `auge` = Aufnahmepunkt vor dem Hochhaus. Die Kamera steht dort wirklich draußen, der Raum ist solange ausgeblendet (`zurueck()` holt ihn sofort wieder).

## 0.85.0: Lifte und Schneefahrzeuge

- **Stützen** (`towerGeo`): `wT`/`wB` = Seilneigung auf Tal- und Bergseite, kommt aus `layoutLift` (`lift.towers`). Jede Hälfte der Rollenbatterie kippt für sich.
- **Vorstütze**: `T.front` = Abstand vor der Bergstation, `T.reach` = so weit reicht das Fahrzeug unter das Seil, `T.over` = Luft darunter. `layoutLift` plant die Strecke bis zu dieser Stütze (`sE`, `hE`) statt bis zur Station. Sie steht bewusst nicht mitten auf den Pisten 1, 4 und 5.
- **Pendeln** (`LiftLine.buildSwing`): Da alle Fahrzeuge demselben Zeitplan folgen, gibt es eine Tabelle über die Fahrzeit, kein Zustand je Fahrzeug. `T.swing` = größter Ausschlag (Bogenmaß), `T.period` = Schwingungsdauer in Spielsekunden. Dicht vor der nächsten Kabine wird der Ausschlag begrenzt (`T.length`). `sway()` liefert `neig` und `roll`, auch für `liftride.js` über `poseAhead(…, dt)`.
- **Wind**: `windA` aus `WIND.storm` (erst ab 0,45, also nur Sturm) und `WIND.gust`. In den Stationen ausgeblendet.
- **Klemme** (`gripGeo`) ist ein eigenes Netz je Lift (+1 Zeichenaufruf für Gondel und Sessel), weil sie der Seilneigung folgt. Die Kamera hängt am Seil und pendelt nicht mit.
- **Wendigkeit**: `RIDE_TYPES` und `SLED_VARIANTS` in `rides.js` (`turn`, `turnHigh`, `turnDrop`, `yawResp`).

## 0.86.0: Neue Liftstationen

- `js/liftstation.js` baut die neuen Stationen, hell verkleidet mit grauen Kanten, Bauch und Fensterband nach dem Referenzbild des Nutzers (weniger Glas, vorne gefaltete Form; reines Weiß war „bisschen zu weiß“). `haube()` = Verkleidung der Umlenkung mit Visier, `buehne()` = Wartungsbühne mit Fachwerk, `huelle()` = gefaltete Hallenhülle aus Platten (Querschnitt `prof`, Teilung `zs`, schräge Vorderkante `vorn`, Öffnungen `loch`, Fenster `fenster`), `loft()` = Nadel und Stützen.
- Sessellift ohne Bahnsteig. Gondel im Tal mit Bahnsteig im Obergeschoss, Treppe und stehender Rolltreppe; Aufzugstürme sind nur Deko.
- Licht: `stationMats().innen` bleibt nachts hell (Halle), `aussen` geht mit `setStationNacht()` herunter.
- Der Vorschau-Schalter `?lift=neu` und der alte Stationsbau sind entfernt.
- Vor dem Einbau geprüft: deckungsgleiche Flächen (Flimmern), Fahrweg der Kabinen und Sessel gegen alle Bauteile (frei), Schilder ohne Dicke. Behoben: Ausgang am Berg war zur Hälfte von einem Wandfeld verdeckt, Stirnbalken ragte durch die Hülle, Ecken der Rückwand.
- `signAt(..., both)` in `js/ski.js` baut für frei stehende Schilder jetzt eine 6-cm-Tafel.
- Leistung an den Stationen gleich oder etwas besser als vorher (Gondel Tal 102 statt 152 Zeichenaufrufe).
- `T.deck` = Höhe des Bahnsteigs im Tal; `lift.yA` ist dann der Bahnsteig, `lift.gA` der Schnee. Drehkreuze mit `quer` werden in z-Richtung durchquert.

## 0.87.0: Neuer Schlepplift

- `js/schlepplift.js`: `schleppStation` (Tal mit Antrieb, Berg mit Spannzylinder), `stuetzeGeo`, `radGeo`, `trommelGeo`, `buegelGeo`, `skiPersonGeos` (Jacke eingefärbt, Rest, Ski kippen mit dem Hang).
- `BUEGEL` enthält alle Maße. `buegelLage(o, ex, boden, out)` rechnet Seilauslass, Querholz und Richtung aus – `js/lifts.js` zeichnet damit, `js/liftride.js` legt damit die Hand an den Stiel (`greife`).
- `TBAR_BACK`/`TBAR_LEAD` (`js/liftride.js`): Abstand der Figur hinter der Klemme und ab wann ein Bügel als „da“ zählt.
- Es werden nur so viele Leute gezeichnet, wie gerade am Bügel stehen (`count`), etwa 250.000 Dreiecke im Bild an der Talstation (Gondel: 515.000).
- Oben keine Poller neben der Stütze: Dort beginnt die Piste „Übungshang“.
- Alte Teile (`tbarReelGeo`, `tbarBarGeo`, `standingSkierGeo`, `bullwheelGeo`) und der Vorschau-Schalter sind entfernt.
- Geprüft: Bügel stoßen an beiden Stationen nirgends an, Mitfahren mit und ohne Ski, Nacht. Auf dem iPad noch nicht gemessen.
- Die sitzenden Leute auf der Sesselbahn haben noch die alte eckige Form (`seatedSkierGeo`).

## 0.88.0: Gondelbahn überarbeitet

- `js/gondel.js`: `kabineGeo(fern)`, `kabinenTuerGeo`, `kabinenMats` (Innenseiten leuchten nachts über `gl_FrontFacing`), `turmGeo` für Gondel **und** Sesselbahn. Einbauten in der Kabine müssen den runden Ecken folgen (`deckel`), sonst stechen Kanten durch die Außenhaut.
- Kabinen näher als `NAH` (130 m) werden mit Türen und Glas gezeichnet, der Rest als einfache Form (`M.fern`).
- Abstand in der Station: `LIFT_TYPES.gondola.luft` und `slow`. Die Reichweite zum Einsteigen (`js/liftride.js`, 1,75 m) muss größer sein als der halbe Kabinenabstand, sonst verschwindet die Taste zwischen zwei Kabinen.
- Hallenlicht: neues Muster `halle` in `js/nachtlicht.js` (Rechteck, Rand auf 1,4 m weich). Vorher bekamen Figuren und Kabinen in der Halle nachts gar kein Licht ab, nur Wände und Boden leuchteten von selbst. Auf der Strecke und ohne Lichtkarte: `liftSys.raumLicht()`.
- Tagsüber heben `hallenLicht` (`js/liftstation.js`) und `atlas.halle` (`js/ski.js`, von hinten beleuchtete Schilder) die Halle an.
- `js/liftraeume.js` (Leitstand, Kasse) enthält auch die Plätze der Personen, `js/liftleben.js` setzt sie (Klasse `Ortsleben`, rund um die Uhr). Die Kasse wird nur gezeichnet, wenn man von der Eingangshalle aus schaut.
- Seiten der Rolltreppe: 24 kurze Hindernisse entlang des Handlaufs mit `frei: true` (man kann nicht darauf stehen). Vorher waren es sechs breite Stufen, auf denen die Figur scheinbar in der Luft stand.
- Leiter an den Stützen ist nur Aussehen, sie ist nicht bei `world.ladders` angemeldet (Wunsch des Nutzers).
- Gemessen an der Talstation: 160 statt 153 Zeichenaufrufe, etwa 5 % mehr Dreiecke, Rechenzeit gleich. Auf dem iPad noch nicht gemessen.

## 0.88.1: Computer in der Wohnung, Möbelhöhen

- **Maße in der Wohnung**: Die Figur ist 1,93 m groß. Richtwerte: Sitzfläche Stuhl 0,54, Esstisch 0,86, Schreibtisch 0,845, Arbeitsplatte 1,0, Insel 1,0, Barhocker 0,77, Waschtisch 0,94.
- **Flimmern** entstand durch Flächen in derselben Ebene (Aufzugrahmen/Wand, Leuchtkörper/Gehäuse). Rahmen immer ein paar Zentimeter vor die Wand setzen.
- **Computer** = `Phone` mit `pc = true` (`phone.open('home', null, true)`): gleiche Ansichten, nur anderes Aussehen (`#phone.pc` in `css/phone.css`), Leiste `.pc-bar`, Nachrichten als Liste und Verlauf nebeneinander. Neue Apps in `APPS` erscheinen auf beiden. Später: Internetseiten zum Kaufen nur am Computer (dann `APPS` um ein Feld „nur pc“ erweitern).
- **Sitzplatz** `art: 'pc'` in `wohnen.js`; der Stuhl ist beweglich (`rolle(k)`), sein fester Körper bleibt an der leeren Stelle (`STUHL_Z`).
- **Eingang**: Der Gehweg fällt vor dem Haus um etwa 8 %. `buildEntrance` bekommt deshalb die Geländehöhe (`hoehe`).

## 0.88.2: Licht in der Wohnung

- **`js/wohnlicht.js`**: Alle Leuchten stehen in `LAMPEN` und `SPOTS` (Raumkoordinaten). Neue Lampe im Raum = Zeile in `LAMPEN` (die ersten `SCHIRM` = 8 strahlen nicht nach oben) und Leuchtfläche mit `M.lamp`. Deckenleuchten nutzen `M.decke` (Farbe wählbar).
- Gerechnet wird im Shader von `interiors.js` (`ctx.wohn`), je Raum nur die eigenen Leuchten, als ausgeschriebener Code statt Schleife. Die Werkstatt-Hallen teilen die Materialien: `uWohn` = 0 schaltet dort auf das alte Modell.
- **Nachts zählt Himmel und Mond im Raum nicht** (`uAussen` = 1 − Nacht). Für die Figur ersetzt `beforeDraw` das Himmelslicht durch das Lampenlicht an ihrer Stelle, `afterDraw` stellt es zurück (sonst wäre der Fensterblick falsch beleuchtet).
- Helligkeit abstimmen: `setze()` (Spots 0,4 / Vouten 0,5 / zurückgeworfenes Licht je Raum).

## 0.89.0: Lifte mit Leben

- **Rolltreppen** (`js/rolltreppe.js`): Stufen sind ein InstancedMesh, das je Umlauf nur um eine Stufentiefe wandert. Standfläche = `roof(x, z)` am Hindernis, Mitnahme über `bandAt()` in `player.js`.
- **Ein- und Aussteigen** (`js/liftsteigen.js`, Klasse `Steiger`): `liftride.js` steuert nur noch die Phasen. Gehen läuft über `player.gang` mit dem Bezug Boden oder Kabine (`bezug`), Hände über `arm.grip`.
  - Der Lift wird dafür kurz langsamer (`regle`, `L.mulZiel`), nie sprunghaft; `lifts.js` glättet `L.mul`.
  - Mit Ski steht die Figur um `skiHoch()` höher. `rig.upper.rotation.y` setzt auf Ski niemand sonst zurück – nie aufaddieren.
  - `loese()` löscht eine angefangene Landung im Gang, sonst sackt die Figur nach dem Aussteigen in die Knie.
- **Klang** (`js/liftklang.js`) hängt am Klanggraph von `ambience.js` und folgt dessen Lautstärke. Rollen: Abstand und Anzahl je Stütze in `ROLLEN` (muss zu den Modellen passen); `strecke()` rechnet ihre Lage auf dem Seilumlauf aus. Je Rolle ein Klack zum genauen Zeitpunkt, höchstens alle 35 ms.
  - Höchstens zwei Antriebe klingen gleichzeitig (`motoren`). Tonhöhe folgt `L.mul` und `L.run`; nachts laufen sie mit dem Lift aus.
  - Ausreichend Anteil zwischen 250 und 800 Hz lassen, tiefer hört man am iPad fast nichts.

## 0.90.0: Wasser aus einem Guss

- **Wasserkarte** (`karte()` in `wasser.js`): `mischung(x, z, boden)` liefert Tiefe, Seegang, Hafen-Trübung und Flusswasser. `schlieren()` verschiebt die Grenzen unregelmäßig. Der Fluss liegt in der Stadt immer auf mindestens −7, sonst fehlt dort die Oberfläche (türkise Stellen, harte Kanten an den Brücken).
- **Mündung**: `mundDist` und die trichterförmige Rinne in `carveCity` (`plan.js`) runden die Strandecke ab.
- **Netz** (`meeresnetz()`): sechs ineinanderliegende Stufen, fest am Weltraster eingerastet, 13 857 Punkte. Jede Stufe morpht am Außenrand auf die nächstgröbere. Ein Netz, das stufenlos mit der Kamera wandert, lässt Wellenkämme beim Fahren flackern – nicht wieder einführen. Gemessen (nur Netz 1 m verschoben): vorher 0,69 % geänderte Bildpunkte, jetzt höchstens 0,06 %.
- **Brandung** (`wBrecher`): `wStueck` macht aus jeder Welle Stücke von 40 bis 120 m, die Phase läuft leicht schräg. **Höhe und Phase stehen genauso in JS (`welle`) – beide zusammen ändern**, sonst schweben Boote und Schwimmer.
- Der versteckte Meeresboden bekommt dieselbe Helligkeit (`uWE`) und Farbumrechnung wie das Wasser, sonst zeigt sich an steilen Ufern ein dunkler Streifen.
- Bildzeit im Software-Zeichner wie 0.89.0 (Unterschiede innerhalb der Schwankung), etwa 13 000 Dreiecke weniger.

## 0.91.0: Ein Strand zum Verweilen

- `js/city/strand.js` ersetzt den Strandblock aus `coast.js`. Eigene Zufallsfolge (`mulberry32(9107)`); `coast.js` verbraucht weiter 584 Zahlen aus `kit.rnd`, damit Hafen und Boote gleich bleiben.
- Höhen: `strandHoehe` in `plan.js` (eben unter dem Holzweg, Dünen vor −238 und ab 122), begehbare Bretter über `bohleAt` (`strandplan.js`) in `groundHeightAt`. `promPunkt(z, s)` geht senkrecht zur Straße; wer einen Punkt genau bei z braucht, nimmt `quer` in `strand.js`.
- Kacheln mit Nummer 20–29 gehören dem Strand: feine Teile (`hDH`) nur bis 115 m, Ausdehnung aus der Geometrie.
- Sand (`js/sand.js`): ein Bild mit zwei Reliefs. `textureLod` mit eigener Bildstufe, denn drei `textureGrad` kosteten in der Messung 30–50 % mehr Zeit je Bild. Über 80 m nur noch Farbe, unter Wasser gar nichts.
- Messung gegen 0.90.0 (Software-Renderer, Ultra): Strand 584/570 ms, Club 550/525, am Boden Richtung Seebrücke 611/560, Luft 513/520; Dreiecke +0 bis +6 %.
- Leute am Strand kommen erst mit den neuen Passanten.

## 0.92.0: Frencini Astado und Astado GT

- Quelle `tools/auto/skarn.py` (`FORM=1` Astado, `FORM=2` Astado GT; `FORM=3` bleibt draußen). Neu bauen: `export.py karosserie|rad` je Karosserie/Felge (rund 30–60 s), dann `packen.py <ordner> <ziel>` und `gzip -9 -n` nach `modelle/frencini.ocm`. Runde Teile werden mit weniger Segmenten gebaut (`RUND`), nicht kleingerechnet, sonst eiern die Räder.
- `js/frencini.js` lädt die Datei beim Start (Vorladen in `index.html`). Fehlt sie, startet das Spiel mit den übrigen Autos.
- Felgen: `c.felge` ist die Nummer des Designs (0–6), `up.rims` der Platz in `t.felgen` (0 = Serie des Modells). Verkehr würfelt, eigene Autos nehmen `up.rims`.
- Rad dreht, Nabenkappe und Bremssattel lenken nur mit (`radDrehung(..., rollt=false)`). Rechte Räder sind um 180° gedreht (nicht gespiegelt), der Stier steht dadurch auf beiden Seiten richtig herum.
- Heckspoiler: `bewegeKlappe` in `traffic.update` nach Tacho-km/h (auf über 100, zu unter 75). Mit nachgerüstetem Spoiler (`c.klappeFest`) bleibt er unten.
- Autotests ohne Einsteigen: vor `startDrive` immer `traffic.takeOver(c)`, sonst fehlt das Auto in `traffic.dynamic`.
- Messung (Ultra, vier Autos im Bild): 178 Zeichenaufrufe statt 172 beim Vulcano, 750 000 statt 524 000 Dreiecke. Auf dem iPad noch nicht gemessen.

## 0.93.0: Harlan Dustcrown

- Quelle `tools/auto/dustcrown.py`. Neu bauen: `export_dust.py <ordner>/dust.npz` (10 s), `packen.py <ordner> <ziel> dustcrown`, `gzip -9 -n` nach `modelle/dustcrown.ocm`. `klein.py` enthält das Kleinrechnen für beide Exporte, `js/ocm.js` den gemeinsamen Lader.
- Rost (`js/harlan.js`): ein kachelbares Rauschbild (256², beim Start berechnet) plus Zonen in Autokoordinaten. Das Attribut `aRost` hält die ursprüngliche Lage je Ecke, damit der Rost bei Dellen und losen Teilen nicht wandert; w ist der Werkstoff der Anbauteile (Kennfarben aus `export_dust.py`, nicht einzeln ändern). Die Abwicklung braucht `abs(x)`, sonst zieht der Rost auf der linken Schulter Schlieren.
- Eigene Materialien je Modell: `t.stoffe = { paint, trim }` (Namen in `carMaterials` und in `damage.js`). Werkstatt-Lacke haben für den Harlan eigene rostende Fassungen, das Zweitfarben-Dach färbt den Vinylbezug.
- Rad: Schauseite auf beiden Seiten im Modell, dadurch gelten die normalen Radinstanzen und Werkstattfelgen.
- Fahrwerk: `handling.weich` schaltet Wanken (`traffic.physics`) und Nicken (`driving.js`) auf weiche Federn mit wenig Dämpfung. Gemessen: 7,2° Wankwinkel (Vulcano 4,0°), schwingt etwa 1,5 s nach. `ohneLaunch` nimmt die Launch Control weg.
- Messung (Ultra, vier Autos im Bild): Zeichenaufrufe wie beim Vulcano (163), 619 000 statt 521 000 Dreiecke. Auf dem iPad noch nicht gemessen.

## 0.94.0: Tiefgarage

- **Einfahrt** (`city/garageneinfahrt.js`): Koordinaten `a` (nach außen, 0 = Hauswand) und `l` (seitlich). Sockelbau bekommt eine Kerbe (`kerbe`), darüber liegt ein eigener Kollisionskörper ab Unterkante Sturz. Bodenflächen der Stadt werden mit `ohneTunnel` ausgeschnitten, 30 cm breiter als der Tunnel, sonst schaut ihre Kante als feine Linie durch die Wand. Bodenhöhe: `einfahrtBoden` in `groundHeightAt`
- **Raum** (`tiefgaragenraum.js`): frei über der Karte auf y = 640, gleicher Bausatz wie Wohnung und Werkstatt. Hindernisse, Zonen und Aktionspunkte werden aus den Listen des Bausatzes herausgenommen und selbst angemeldet. Licht, Spiegelung, Sichtkegel und Lampen kommen von `Halls.prototype`. Hohe Räume tragen ihren Boden in `world.etagen` ein
- **Decken** brauchen `noPush: true`, sonst schiebt `pushCamera` die Kamera seitlich aus dem ganzen Raum
- **Autos in der Garage** haben weiter `status: 'garage'`, stehen aber als `parked` in der Welt (`garage.hinstellen`/`wegstellen`, `indoor = true`). Beim Speichern und Neuladen ändert sich dadurch nichts. Belegung: `garage.data.stell` (6 Kennungen), an der Tafel abgewählte in `stellWeg`
- **Losfahren:** `carCtl.halt(dt, gas)` hält das Auto auf dem Platz und startet bei Gas die Blende
- **Später:** Luxus-Apartment mit eigener, edlerer Garage; Raum und Logik sind dafür schon getrennt
- Gemessen: Garage mit sechs Autos 81 Zeichenaufrufe und 0,44 Mio. Dreiecke, Straße davor 151 und 0,36 Mio.

## 0.94.1: Ruckel-Protokoll (`js/protokoll.js`)

- Anlass: Der Nutzer hat auf dem iPad (Ultra, weite Sicht) Einbrüche von 60 auf 15–20 FPS und Hänger bis 2 s. Vereinbart: erst messen, dann mit ihm entscheiden. Grafik soll gleich bleiben, vor allem die Spiegelungen bei Nacht
- Ruckler: ein Bild > 120 ms oder 0,5 s unter 65 % der Ziel-Bildrate. „Spielcode“ ist die Zeit im eigenen Bild; der Rest bis zum längsten Bild ist Warten auf Grafikchip, Browser oder Nachladen außerhalb
- Abschnitte über `protokoll.marke(name)` in `frame()`

## 0.95.0: Reifen mit Profil (`js/reifen.js`)

- Sieben Arten in `REIFEN`: `sport`, `suv`, `gelaende`, `ami`, `alltag`, `lkw`, `bau`. Im Einsatz: Sport (fünf Sportwagen, Astado), SUV (Vulcano, Astado GT), Ami (Dustcrown), Lkw, Bau (Stapler, Containerheber). `gelaende` (mit echten Stollen an der Schulter) und `alltag` warten auf passende Autos. Schrift auf der Seitenwand gab es nur in 0.95.0, der Nutzer möchte keine
- Aufbau: Laufflächen (128 × 256, ein Profilstück) und Seitenwände (1024 × 64, halber Umfang) werden beim Start auf eine Leinwand gemalt (rund 20 ms) und liegen in zwei Texturstapeln. Rot = Höhe, Grün = Helligkeit, Blau = weiße Farbe. `reifenStoff(material)` macht daraus Relief und Farbe, nur wo die Ecke `aReifen` (rundherum, quer, ± Bildnummer) trägt; fehlt das Attribut, ist der Wert 0 und nichts passiert
- `reifenRing(art, { r, w, felge })` baut die Form, `mitReifen(rad, ring)` setzt sie an ein Rad. Aus den Modelldateien (`frencini.ocm`, `dustcrown.ocm`) nimmt `ohneReifen` den mitgelieferten Reifen anhand der Farbe heraus
- Neues Auto: im Typ `wheel.reifen` (cars.js) bzw. `reifen` (Modelldatei) setzen, sonst gilt `sport`. Maschinen: letzter Wert von `Bau.rad(…)`
- `Material.clone()` übernimmt den Zusatz nicht: nach dem Klonen erneut `reifenStoff` aufrufen (siehe `carthumbs.js`)
- Gemessen (18 nahe Autos): 1.052.000 statt 1.055.000 Dreiecke, 198 Zeichenaufrufe wie vorher
- Räder in der Ferne sind weiter glatt; dort sitzt die Scheibe jetzt lückenlos im Reifen

## Sportwagen: fünf Entwürfe (noch nicht im Spiel)

- `tools/auto/sportentwurf.py <ausgabe> <1-5>`: 1 Keil, 2 Gran Turismo, 3 Hypercar, 4 Retro, 5 Rennstrecke. Grobe Formstudien, ein Entwurf wird nach Wahl des Nutzers ausgearbeitet (Detailgrad wie Frencini Astado / Harlan Dustcrown)

## 0.96.0: Nerevo Abisso (`js/nerevo.js`) und gemeinsame Räder (`js/raeder.js`)

- `js/raeder.js`: `Radsatz` (Felgen, Nabenkappen, Bremssättel, Sitz des Reifens) hängt als `radsatz` am Fahrzeugtyp, `RadInstanzen` zeichnet alle nahen Autos damit. Neues Auto mit eigenen Felgen: Radsatz bauen, `felgen: felgenAuswahl(liste, serie)`, `serie`, `reifen` setzen. `klappe` (beweglicher Heckspoiler) ist freiwillig
- Heckflügel: Die Karosserie `nah_*` hat keinen Flügel, `fl1_*` bis `fl4_*` sind einzelne Teile. `typ.spoiler` = eigene Liste für die Werkstatt (muss so lang sein wie `SPOILERS`), `typ.mitSpoiler(stufe)` = Typ mit anderem Flügel für das eigene Modell in `damage.js`. In der Ferne ist immer der Serienflügel zu sehen
- Export: `python export_nerevo.py karosserie <ordner>/nerevo-k.npz`, `… rad <ordner>/nerevo-r.npz`, dann `packen.py <ordner> <ziel.bin> nerevo` und `gzip -9 -n`. Nah rund 65.000 Dreiecke mit Flügel, fern 4.300
- **Falle beim Kleinrechnen:** Die Kanten der Ausschnitte (`wand`) sind lose Vierecke. `klein.py` verbindet doppelte Punkte jetzt vorher, sonst fehlen einzelne Vierecke und es scheint Licht durch Radlauf, Fugen und Scheinwerfer
- Fahrwerte: 1.380 kg, V12, höchster Grip aller Autos, `selten: 0.3`, Preis in `garage.js`
- Marke: Manta von oben (blaugrün, Bronze-Rücken), `manta()` und `nerevo()` in `marke.py`. Modellname Abisso ist mein Vorschlag; weitere Namen für spätere Modelle: Corrente, Tifone, Salina. Logo-Entwürfe in `tools/auto/logos/`
- Dritte Fassung: Kotflügel decken die Räder rundum ab (vorher lag das Blech vorn oben bis zu 13 cm zu weit innen; `ueber_rad` zieht es nach außen, mindestens 10 mm Überstand), blaues Nasenband nur noch etwa halb so hoch, Schlund dafür höher und in zwei Etagen, neue Felge 7, alle Spoiler neu als echte Körper
- Vierte Fassung (nach Zeichnung des Nutzers): Querspoiler gerade statt gebogen und tiefer, Finne ragt darüber hinaus, Lichtband waagerecht und senkrecht = leuchtendes Kreuz; großer Lufteinlass vor dem Hinterrad endgültig entfernt (Seite glatt)
- `tools/auto/zaffiro.py <ausgabe> [samples] [ansichten] [größe 0..1]`; Umgebung `FELGE=1..7`, `FLUEGEL=1..4`. Ansichten `spoiler1` bis `spoiler4` zeigen die Flügel im Vergleich. Rund 800 Teile
- `tools/auto/heckfluegel.py`: Ein lackierter Rücken läuft von der Dachhutze nach hinten, wird breit und geht in das Blatt über (4 bis 6 cm dick, unten Carbon, Lichtband in der Abrisskante)
  - 1 Kreuz (Standard, gerades Blatt von Kotflügel zu Kotflügel, Finne darüber hinaus), 2 Schwinge auf zwei Stützen, 3 Bürzel (Heckdeckel wächst hoch), 4 Ringflügel (geschlossen, zwei Ebenen)
- `tools/auto/raeder.py <ausgabe> [samples] [designs]`: Räder mit Bremse, sieben Felgen (1 Kralle, 2 Doppel-Y, 3 Fünfstern, 4 Rennspeiche, 5 Geflecht, 6 Aero-Carbon, 7 Doppel-Y fein = Standard). Umrisse mit `shapely` (per pip in die Blender-Umgebung)
- `tools/auto/marke.py`: Embleme und Schriftzüge von Frencini und Nerevo (der Astado in `skarn.py` hat noch die eigene Fassung); `kit.studio`: dunkles Fotostudio
- Falle: Die Scheibenwölbung verschiebt Punkte nach x. Sie darf nur auf die Kanzel wirken, sonst wandert der Kotflügel in den Radausschnitt

## 0.96.0: Frencini Astado GT in kurzer Form (`skarn.py` mit `FORM=2`)

- Form nach zwei Zeichnungen des Nutzers: Radstand 2,81 m statt 3,10 m, Länge 4,77 m statt 5,19 m, kleines hinteres Dreiecksfenster, Dach fällt nach hinten leicht ab, Heckschräge gerade, Heck unten rund, Auspuff tief mit überstehender Carbonblende und lila-blauem Titan innen, kleiner Einlass im Kotflügel, Kanten in den Türen dezent (1,8 cm tief), kein Tankdeckel.
- `bau()` / `quer()` rechnen Punkte im fertigen Maß ins Grundmaß zurück; `lx` staucht nur zwischen Vordertür und Hinterrad und im hinteren Überhang, am Hinterrad bleibt es 1:1 (runder Radlauf).
- Dachspoiler (`luftfluegel` in `skarn.py`, nur GT): klein, dezent, gerade (ausdrücklicher Wunsch: nicht rund, nicht bullig). Seitenteile in Wagenfarbe (`spoilerseite`) wachsen ab x −1,15 stufenlos aus der Dachfläche und sind lückenlos mit der Karosserie verbunden; die untere Außenkante läuft knapp über dem Fensterrahmen. Dazwischen ein gerader Carbonflügel, 14 cm tief, auf drei Füßchen: vorn oben 2,4 cm Luftspalt, hinten offen (Kanal 11 cm), Hinterkante 1,56 m und damit unter der Dachhöhe. Ansichten: `fluegel`, `fluegelvorn`, `fluegelseite`, `fluegelschraeg`. `spoilerseite` ist Material `lack` und nimmt die Wagenfarbe an.
- Bremse (gilt für beide Astados, weil das Rad ein gemeinsames Teil ist): Scheibe 50 cm, Sattel waagerecht zur Wagenmitte, länger, rot mit heller Schrift.
- In `js/frencini.js`: `versatz: 0.205` schiebt Sitz, Tür, Fensterpunkt, Spiegel und Scheibenkante des GT nach hinten, weil die Fahrzeugmitte weiter vorn liegt. Export: `FORM=2 FELGE=6 export.py karosserie k2.npz`, Räder `FORM=1 FELGE=0..6 export.py rad r0..6.npz`, `k1.npz` = flacher Astado

## 0.97.0: Kolbrand Turmalin (fremdes Modell aus einer FBX)

- Quelle war eine Text-FBX (Blender liest nur binäre). `tools/auto/fbxtext.py` liest sie, `fbx_glb.py <modell.fbx> <roh.glb>` baut daraus die GLB, `glb_packen.mjs <roh.glb> <ziel.glb>` verdichtet sie (Meshopt, npm-Pakete stehen im Kopf der Datei). Die FBX selbst liegt nicht im Repo
- **Herkunft und Lizenz unbekannt**: keine Angaben in der Datei, die Form folgt einem echten Auto. Alle Logos und Schriftzüge (Haube, Heck, Grill, Kotflügel, Naben: Liste `MARKE`) sind entfernt, Name und Emblem erfunden. Neue Fassungen aus der FBX immer über das Skript, damit keine Marke zurückkommt
- Räder waren im Original vier eigene Gruppen mit je acht Teilen, aber ohne Drehpunkt in der Achse. In der GLB: `rad_vl/vr/hl/hr` mit Ursprung in der Radmitte, darunter `felge`, `reifen`, `kappe`, `sattel`. Alle vier teilen sich Felge und Kappe
- Karosserie gespiegelt (war ein Rechtslenker). Rechte Räder sind um 180 Grad gedrehte linke, deshalb steckt dort der Sattel der anderen Achse (wie in `raeder.js`)
- Kleiner gerechnet: nie sichtbare Flächen über Strahlen in 72 Richtungen gesucht (rund 7.800 weg), dann je Werkstoff `NAH` bzw. `FERN`. Normalen danach neu (`glatt`, 38 Grad): im Original teils kantig, und nur so teilen sich Dreiecke ihre Ecken (815 → 267 KB)
- Im Spiel: `js/glb.js` lädt GLTFLoader und Meshopt-Decoder von Three.js erst bei Bedarf und macht aus Materialien Eckenfarben; Gruppe nach Materialname (`lack`, `glas`, `licht_*`, Rest Anbauteile). Reifen kommen aus `reifen.js`, die der GLB sind nur zum Ansehen da
- `Radsatz({ farbton })`: Serienfarbe der Felge, die sich in der Werkstatt umfärben lässt (sonst Bronze). `felgeVerkehr: 1`: im Verkehr nur die Serienfelge. Fünf Felgen des Nerevo als Nachrüstung (`nerevoFelgen`), in Silber
- Heckflügel ist ein eigener Knoten: Stufe 1 ohne, 2 lackiert, 3 höher und breiter (`mit()` in `kolbrand.js`)

## 0.98.0: Kennzeichen, geklaute Autos umbauen, Werkstatt-Lack

- **Entwurf**: `tools/auto/kennzeichen.py <ausgabe> <schriftordner> [nummern]` zeichnet neun Schilder (1–3 schwarz, 4–6 dunkelblau, 7–9 gelb). Staat „Solmara“ ist erfunden, der Nutzer hat alle neun übernommen. Keine echten Staaten oder deren Schilder nachbauen. Nummer in eigener Prägeschrift (`ZEICHEN`), Maß 30,5 × 15,2 cm
- **Bilder fürs Spiel**: `kennzeichen_spiel.py img <schriftordner>` (braucht scipy) schreibt `schilder.webp` (3 × 3 Schilder ohne Nummer), `schilder-n.png` (Prägung und Abnutzung), `zeichen.png` (8 × 5 Zeichen, Prägung und Abstandsfeld)
- **`js/kennzeichen.js`**: ein InstancedMesh für alle Schilder (ein Zeichenaufruf). Je Schild 20 Zahlen: Design, Zeichenhöhe, Licht, acht Zeichen, acht Positionen; der Shader setzt die Nummer zusammen. `c.kz = satz(design, text)`. Keine `flat`-Varyings (langsam auf iOS)
- Schilder kommen in `traffic.cullHi` dazu: Autos bis 60 m, eigene verformte Modelle über `DamageVisual.schilder` (folgt der Delle und dem losen Teil; liegt auf der am weitesten vorstehenden Ecke auf, sonst versinkt es im Blech). Stehende Lkw über `schilder.fest`
- Sitz je Auto in `SITZ`; neues Auto = dort eintragen. Leere Schilder in den gebauten Modellen nimmt `ohneLeerschild` beim Laden heraus (beim Turmalin wird der vordere Halter nur schwarz, dahinter ist der Grill offen)
- Nur hinten (wie in vielen US-Staaten), der Dustcrown auch vorn
- **Eigene Autos**: `config.plate` und `config.schild`. Alte Nummern „OC · ZC 9004“ werden beim Laden zu „ZC 9004“ mit zufälligem Design
- **Geklaute Autos umbauen**: `garage.tempOf(car)` legt einen Datensatz an `car.temp` an, der wie ein eigenes Fahrzeug aussieht, aber nie gespeichert wird. `carOf(v)` kennt ihn, dadurch laufen alle Käufe darüber. Zurücksetzen über `traffic.resetDamage` (Verkehr despawnt) oder `traffic.vergiss` (parkende Autos ab `SEHR_WEIT` = 230 m, alle 2 s in `garage.update`). Keine Vollkasko, kein höherer Verkaufspreis
- **Lack**: Reihenfolge Lackart → Farbe war ausdrücklicher Wunsch. Die Auswahl sammelt sich in `sel.patch` (mehrere Teile, ein Preis)
- **Zoom**: `input.zoom` < 1 heißt näher heran, also Abstand malnehmen
- Testfalle: In den Test-Abläufen (`__step`) läuft `garage.update` nicht mit, und vor `startDrive` muss `traffic.takeOver(c)` stehen, sonst bleibt das Auto in der Halle unsichtbar

## 0.98.1: Doppelte Spoiler

- Gemeldet von einem Kollegen des Nutzers: Zusatzspoiler saß über dem fest eingebauten Serienflügel. `buildCar(d, hi, ohneFluegel)` lässt `k.wing` (und Dach- und Heckkante des Vulcano) weg, `typ.ohneFluegel()` baut diese Karosserie erst beim ersten Umbau; `DamageVisual` nimmt sie, sobald `look.spoiler` > 0
- Neues Auto mit Serienflügel: Flügel nur über `k.wing` oder mit `if (!k.ohneFluegel)` bauen, oder eigene Formen über `mitSpoiler` (Nerevo, Kolbrand)
- `js/spoiler.js` tastet das Heck von oben ab (`heck`, einmal je Modell) und setzt Heckkante, Stützen und Flügelhöhe danach. Vorher kam die Höhe aus `carTopAt`, das auch Scheibe und Serienflügel mitzählt
- Die schmale Dachkante der beiden Astados gehört zur Karosserie und bleibt auch mit Heckflügel dran

## 0.99.0: Felge Bronzewabe

- Vorlage: vom Nutzer hochgeladene GLB (ein Netz, 27.800 Dreiecke, 15 MB Bilder, Herkunft und Lizenz unbekannt). Das fremde Wappen steckte nur im Bild der Nabenkappe: die Kappe ist weg, Bild und Modellname sind nicht im Spiel
- `tools/auto/felge_glb.py <felge.glb> <modell.ocm> <ziel.ocm> [nummer]` hängt `rad7` und `kappe7` an `modelle/frencini.ocm` an (rund 45 KB, 7.400 Dreiecke): Farben aus dem Bild auf fünf Werkstoffe, ebene Flächen zusammengefasst, Felgenbett und Schrauben neu, Tiefe auf 65 % gestaucht (sonst steckt der Bremssattel in den Waben), Bremsscheibe von `rad0`. **Achtung:** `packen.py` allein erzeugt die Datei ohne Bronzewabe, danach `felge_glb.py` laufen lassen
- `kappe7`: Stier auf 86 % verkleinert, ohne Bronzering, sitzt in der Krone. Dreht wie alle Nabenkappen nicht mit
- Umfärben (`Radsatz.rad`): neben der Serienfarbe wird jetzt auch ihr dunkler Ton (× `SCHATTEN` = 0,45) mitgefärbt, für tief liegende Flächen
- Neue Felgen immer hinten an `FELGEN` anhängen: `up.rims` in Spielständen ist der Platz in der Liste. `normUp` begrenzt ihn mit `MAX_RIM` (stand auf 6 und hätte die achte Felge nach dem Kauf verworfen, jetzt 15)

## 0.100.0: Kessburg Komet RS

- Quelle: vom Nutzer bei CGTrader geladene FBX eines echten Sportwagens („Royalty Free“ laut Nutzer). Die FBX liegt nicht im Repo. Marken, Schriftzüge und „4.0“-Prägung sind entfernt, Name und Emblem erfunden. Die Form ist trotzdem nah am echten Auto
- Vom Nutzer abgenommen: Flügel nah am Original (Schwanenhals), runde Scheinwerfer als gewölbte Klarglaskuppel mit LED-Waben und LED-Ring, **ein** dunkelroter gerippter Streifen hinten
- Umformen (Lampen, Kuppeln, Heckband, Flügel) war ein einmaliger Schritt in Blender; das Formskript liegt nicht im Repo. `tools/auto/komet_glb.py` macht aus dem geformten Stand die GLB, danach `glb_packen.mjs`
- Lack unter den Lampen wird Dreieck für Dreieck am Umriss der Mulde beschnitten (`ausschneiden`); ganze Flächen löschen gab schwarze Löcher. Normalen des vereinfachten Lacks kommen vom Original (`glanz`), sonst Flecken
- Material `klar` → Glasgruppe mit `aKlar` = 1 (`js/glb.js`, `js/klarglas.js`). Diese Dreiecke gehören in `damage.js` zu keiner Scheibe (Kennung 9) und splittern nicht
- In den Leuchten muss die Umlaufrichtung nach außen zeigen (Material ist einseitig)

## 0.101.0: Perihel Komet GT und GT RS

- Marke Kessburg heißt jetzt Perihel. `garage.js` benennt beim Laden `Kessburg Komet RS` in `Perihel Komet GT` um und setzt bei Perihel `up.spoiler` auf 0
- Fester Flügel: `spoilerFest: true` am Fahrzeugtyp blendet in `tuningui.js` den Reiter „Spoiler“ aus
- GT RS = Innenraum, Glas, Leuchten, Räder und Wappen des GT; Lack, Carbon, Flügel und Finnen kommen aus `modelle/komet-rs.glb`. Schweller und Frontlippe färbt `komet.js` nach Lage in Carbon um
- Wappen: `perihel_relief.py` (Höhenfeld des Pferdes, eigene Zeichnung) → `perihel_bild.py` (großes Bild) und `perihel_wappen.py` (Dreiecke, Normalen aus dem Höhenfeld; braucht triangle, contourpy, shapely und die Schrift Cinzel, OFL). `gross` 1.168 Dreiecke für Haube und Heck, `klein` 350 für die Naben
- Das Wappen ist ein eigener Knoten `wappen`: `glb_packen.mjs` rundet je Mesh, in der Karosserie wären es 0,3 mm und das Relief wäre kaputt
- Vom Nutzer abgenommen: vier waagerechte Projektoren je Lampe, flachere Kuppel, runde Schale darunter (`komet_lampe.py`), matter Flügel mit RS an den Seiten, dunkles Carbon
- Reihenfolge beim Bauen: `perihel_wappen.py` → `komet_glb.py` → `komet_lampe.py` (GT) und `komet_rs.py` (aus der GLB vor `komet_lampe.py`) → je `glb_packen.mjs`

## 0.102.0: Testmodus

- `js/messfahrt.js`: Feld `#messfeld`, nur im Testmodus (gespeichert in `opencity-protokoll`: `testmodus`, `d.fahrten`, `d.stellen`).
- Stellentest schaltet mit `settings.probe()` um (wirkt sofort, wird nicht gespeichert). Bei Neuladen mitten im Test gelten also die alten Werte.
- Während des Tests: autoScale aus, Bildrate „Max“, Uhr steht, keine Eingaben. Menü öffnen oder Sterben bricht ab.
- „Ohne Verkehr und Leute“ läuft absichtlich zuletzt (nach der Kontrolle), weil Autos erst nach und nach wiederkommen.
- Neue Variante: Eintrag in `VARIANTEN`.
- Auf 60-Hz-Geräten deckelt das Display bei 60 FPS: dann sagen „schlechte Bilder“, Aufrufe und Dreiecke mehr als die FPS.

## 0.102.1: Scheinwerferstrahl mittig

- `KEGEL_F` rechnet den Autokegel (Muster 6) selbst. Im Bild `img/licht.webp` liegt seine Spitze nicht in der Mitte; dadurch stand er bis ca. 1 m neben der Achse und klappte beim Drehen um. Das Bildfeld 6 wird nicht mehr benutzt.

## 0.103.0: Autolichter

- `js/autolicht.js`: Beim Bremsen liegt eine hellere Kopie der roten Heck-Dreiecke (aus `t.hi.lights`, links/rechts getrennt) auf dem Auto, Lage aus `car.mbody` (traffic.writeMatrices). Neue Modelle brauchen nichts: rote Flächen hinten im Teil `lights` genügen.
- Ultra-Extras nur bei `nachtlicht === 'ultra'`, Schalter `lichtBrems/Weit/Glanz/Strahl` (→ `world.nachtlicht.extra`). Die Nutzerin bzw. der Nutzer will sie ausprobieren und danach entscheiden, welche bleiben.
- Bei verbeultem Heck folgt die Bremsfläche der Beule nicht (liegt auf der Originalform).

## 0.103.1: Kennzeichenlicht

- `js/kennzeichen.js`: `lampenArt(t)` (1 LED, 2 warm) steht pro Schild in `aS.z`; Licht auf dem Schild im Schild-Shader, Streulicht aufs Blech als zweites InstancedMesh (`streulicht`, additiv, teilt sich die Matrizen, nur nachts sichtbar).
- Nur das hintere Schild leuchtet. Kein sichtbarer Leuchtpunkt, nach oben kein Licht.

## Regel: kein Flackern (Z-Fighting) bei neuen Bauteilen

Gilt für alles, was neu in die Welt kommt (Gebäude, Innenräume, Karte, Fahrzeuge, Einrichtung):

- Nie zwei verschiedenfarbige Flächen an derselben Stelle auf gleicher Höhe.
- Aufgesetzte Teile (Markierungen, Schilder, Beläge, Fensterrahmen) bekommen sichtbar Abstand (aus der Nähe mind. 1 cm, auf weit sichtbaren Flächen mehr) oder `polygonOffset`.
- Verdeckte Flächen weglassen statt übereinanderlegen (z. B. nur ein Boden je Stelle).
- Vor dem Abgeben aus der Nähe und aus der Ferne ansehen, mit leicht bewegter Kamera.
- Bestehende Stellen nur ändern, wenn das ausdrücklich gewünscht ist.
- Prüfprogramm `tools/flackern/pruefe.js` bei jeder Neuerung in der Welt nutzen: vor dem Umbau `node tools/flackern/pruefe.js --merken "x,z,Radius"`, danach ohne `--merken`; neue Fundstellen beheben oder begründen. `tools/flackern/bekannt.json` ist nur der Zwischenstand, nicht einchecken.
- Grenzen: findet keine durchsichtigen Flächen, eigenen Shader, Figuren und Fahrzeuge; Flächen mit gleicher Farbe und gleichem Bild werden nicht gemeldet. Das Ansehen bleibt nötig.

## Bekannte Probleme

- Im Waffenladen kann man hinter die Theke laufen (keine Absperrung). Das Menü öffnet nur vor der Theke.
- Kabinen, Sessel und Bügel sind keine Hindernisse.
  - Wer über das Geländer in die Fahrbahn bzw. in die Schleppspur läuft, wird nicht angestoßen.

- Auf ein abgestelltes Schneemobil kann man nicht hinaufspringen; es ist nur ein seitliches Hindernis.
- Autos behandeln ein Schneemobil beim Zusammenstoß wie eine feste Wand.
  - Es wird nicht weggeschoben, das Auto bekommt eine Delle.
