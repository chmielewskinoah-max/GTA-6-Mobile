# Open City – Mobile Open-World-Game

Ein Open-World-Spiel für den Handy-Browser, gebaut mit [Three.js](https://threejs.org/).
Kein Build-Schritt nötig – reine HTML/JS-Dateien.

## Aktueller Stand

- Hauptcharakter Lucas: Feldjacke, graues Shirt, dunkle Jeans, Boots, Rucksack; Knie- und Ellbogengelenke
- Lauf-, Renn-, Idle- und Sprunganimation
- Physikalischer Himmel mit Umgebungslicht (IBL), Spiegelungen in Glasfassaden, Dunst
- Prozedurale Texturen: Asphalt, Gehwegplatten, Rasen, Kiesdächer, 4 Fassadentypen (Putz, Backstein, Glas, Beton)
- Stadt mit Ladenzeilen, Markisen, Dachaufbauten, Türmen auf Sockelbauten, Palmen und Laubbäumen
- Gebäude werden pro Material zu wenigen Meshes zusammengeführt (~100 Draw-Calls)
- Passanten (Männer und Frauen, zufällige Outfits) laufen auf Gehwegen und queren an Zebrastreifen
- Pause-/Optionsmenü (Button oben rechts, Esc/P am PC) mit Reglern für Fußgänger, Verkehr und Größe der Steuerung
- Autos knacken & fahren: an der Fahrertür eines parkenden Autos die Scheibe einschlagen, Fahrer aus Autos ziehen, einsteigen und fahren (links Gas/Bremse, rechts Lenkpfeile; Bremse im Stand = rückwärts). Lenkung reagiert sofort und wird bei hohem Tempo feiner (Lenkwinkel durch Reifenhaftung begrenzt; wie stark, lässt sich unter „Lenkbegrenzung bei Tempo“ einstellen). In den Einstellungen alternativ Schieberegler: links vertikal Gas/Bremse, rechts horizontal lenken. Handbremse (Drift, Bremsspuren): Finger auf der Lenkung nach oben ziehen, am PC Leertaste
- Tag-Nacht-Zyklus (24 h = 10 min, abschaltbar, 4 Tageszeiten wählbar): Wolkenhimmel, pink-lila Sonnenuntergang, Sterne, beleuchtete Fenster, Neonschilder, Laternen und echte Scheinwerfer bei Nacht (Lichtkegel beleuchtet Straße und Umgebung, Rücklichter, Bremslichter)
- Autos: parkende Wagen am Straßenrand und fließender Verkehr (Rechtsverkehr, Abbiegen an Kreuzungen, Bremsen vor Hindernissen)
- Sechs eigene Sportwagen (frei erfundene Marken, jedes Modell mit eigener Karosserie und eigenen Erkennungsmerkmalen): Valtora Fiamma (Mittelmotor, S-Kanal in der Haube, runde Doppel-Rückleuchten), Ardenza Saetta (V12-Keil, Y-Leuchten, großer Flügel), Vossberg Sprint RS (Heckmotor, ovale Scheinwerfer, Leuchtband, Schwanenhals-Flügel), Ashcombe Apex R (Track-Hypercar, Tropfen-Kanzel, Glas in den Türen, Carbon-Flügel), Lamarque Orage (Hypercar, Hufeisen-Grill, Mittelgrat auf der Haube, Chrom-C-Linie, zweifarbig, fester Heckflügel), Ardenza Vulcano (Sport-SUV, hohe Front mit Trapez-Grill und Y-Scheinwerfern, abfallendes Dach mit Spoiler, kantige Radlauf-Verkleidungen). Gewölbte Hauben, spiegelnde Scheiben. Leistung, Höchstgeschwindigkeit und Fahrverhalten orientieren sich an echten Fahrzeugklassen; der Modellname erscheint beim Einsteigen
- Detailstufen: Autos in der Nähe der Kamera (bis ca. 45 m) werden mit vollem Modell (Innenraum, Felgen mit Bremssätteln, Lüftungsgitter, Schatten) gezeichnet, weiter entfernte vereinfacht
- Tacho: zeigt das 1,5-Fache der Geschwindigkeit in der Spielwelt (300 km/h auf dem Tacho = 200 km/h in der Stadt). Beschleunigungszeiten liegen bei etwa 70 % der echten Werte; Teilgas begrenzt die Geschwindigkeit
- Figuren sind SkinnedMeshes: ein Draw-Call pro Figur
- Kollision mit Gebäuden, Bäumen und Laternen; Kamera clippt nicht in Wände
- Schatten, Nebel, Startbildschirm, Vollbild + Querformat (wo vom Browser unterstützt)
- **Umland im Westen** (3 × 3 km Welt): echtes Gelände mit Hügeln, Wäldern und Bergen am Rand, das ohne harte Kante aus der Stadt herauswächst. Vorstadt-Gürtel mit Einfamilienhäusern, Einfahrten, Hecken und Wendehammer; Landstraße mit Tankstelle und Diner; Bauernhof mit Scheune, Silos und Feldern; Teich, Bach und eine Schlucht; Windräder; kleiner Flugplatz mit Landebahn, Hangars, Tower und sechs abgestellten Kleinflugzeugen (Hochdecker mit Streben, Radverkleidungen und eigenen Lackierungen; unter dem Flügel kann man durchlaufen, Rumpf, Leitwerk und Fahrwerk sind fest)
- **Highway**: verlässt die Stadt im Nordwesten und kommt im Südwesten zurück, vierspurig mit Mittelleitwand (alle paar hundert Meter mit Durchlass), Talbrücke über die Schlucht und Überführung über die Landstraße. Fließender Verkehr fährt von der Stadt auf den Highway und zurück, bremst vor Kurven und überholt auf der linken Spur
- Autos folgen dem Gelände (Steigung, Neigung, bergauf langsamer), heben über Kuppen ab und landen wieder; flaches Wasser bremst. Passanten laufen auch im Umland (Gehwege, Tankstelle, Diner, Hof, Flugplatz) – verteilt über die Wege und nach Weglänge begrenzt, damit sich keine Grüppchen bilden, parkende Autos stehen in Einfahrten und auf Parkplätzen
- **Sichtweite** in den Einstellungen (250–1500 m): weniger Sichtweite = flüssiger auf schwächeren Geräten. Gelände und Bäume werden je nach Abstand gröber gezeichnet

## Steuerung

| Handy | PC |
|---|---|
| Linke Bildschirmhälfte: Joystick (erscheint dort, wo du hintippst) | WASD / Pfeiltasten |
| Joystick voll auslenken: rennen | – |
| Rechte Bildschirmhälfte wischen: umsehen | Maus ziehen (rechte Hälfte) |
| ⚡-Button: Sprint an/aus | Shift halten |
| ⬆-Button: springen | Leertaste |

## Starten

Die Dateien müssen über einen Webserver ausgeliefert werden (ES-Module funktionieren nicht über `file://`):

```bash
python3 -m http.server 8000
```

Dann `http://localhost:8000` öffnen. Zum Testen auf dem Handy im selben WLAN
`http://<IP-deines-PCs>:8000` aufrufen – oder das Repo über GitHub Pages veröffentlichen.

## Projektstruktur

```
index.html          Einstieg, HUD-Elemente, Import-Map für Three.js
css/style.css       HUD, Joystick, Buttons, Startbildschirm
js/main.js          Renderer, Licht, Game Loop
js/world.js         Stadtgenerierung, Bodenhöhe, Kollision, Kamera-Raycast, Umland zusammensetzen
js/layout.js        Karte des Umlands: Straßenverläufe, Flugplatz, Hof, Schlucht, Teich (hier neue Gebiete eintragen)
js/terrain.js       Höhenfeld (Hügel, Schlucht, Wasser) und Gelände-Kacheln mit Detailstufen
js/roads.js         Straßen außerhalb des Rasters: Kurven, Höhenprofil, Brücken, Markierungen, Leitplanken
js/outskirts.js     Vorstadt, Tankstelle, Diner, Bauernhof, Felder, Flugplatz, Windräder, Wälder
js/aircraft.js      Flugzeugmodell (Rumpf/Flügel als glatte Profile, Lackierungen) und seine Kollisionskästen
js/textures.js      Prozedurale Canvas-Texturen (Fassaden, Boden, Palmen)
js/character.js     Figuren-Baukasten (Lucas + Zufalls-Outfits), Skinning, Animation
js/player.js        Bewegung, Physik, Animation
js/camera.js        Third-Person-Kamera
js/controls.js      Touch-Joystick, Umsehen, Buttons, Tastatur
js/npcs.js          Passanten: Spawnen, Laufwege, Dichte
js/carkit.js        Baukasten für Automodelle (Flächen aus Profiltabellen, Aufsätze, Leuchten)
js/cars.js          Automodelle (6 Sportwagen in zwei Detailstufen, Leistungs- und Fahrwerksdaten)
js/traffic.js       Parkende Autos + Verkehr, Detailstufen, Kreuzungslogik, Fahrphysik
js/driving.js       Einbrechen, Rausziehen, Ein-/Aussteigen, Fahren, Glassplitter
js/daynight.js      Tag-Nacht-Zyklus: Himmel-Shader, Licht, Nebel, Stadtbeleuchtung
js/settings.js      Einstellungen (neue Optionen hier eintragen)
js/menu.js          Pause-/Optionsmenü
```
