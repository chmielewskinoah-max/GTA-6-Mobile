# Open City – Mobile Open-World-Game

Ein Open-World-Spiel für den Handy-Browser, gebaut mit [Three.js](https://threejs.org/).
Kein Build-Schritt nötig – reine HTML/JS-Dateien.

## Aktueller Stand

- **Realistische Spielfigur** (seit 0.55.0): Mitte 20, sportlich, mit echten Körperformen, Gesicht, Hautporen, Locken und Stoffen mit Webmuster. Mit Wimpern und weichem Haarübergang (seit 0.83.0). Blinzelt, schaut ernst und lächelt in schönen Momenten (Essen, Kaffee, neues Outfit, Erfolg, Winken und Jubeln im Fotomodus). Hände greifen richtig um Waffe, Skistöcke und Lenker
  - **Sechs Outfits** im Kleiderschrank der Wohnung (bleiben gespeichert): Lässig (Start), Streetwear, Sommer und Strand, Lederjacke und Jeans, Schick, Old Money
  - **Charakter-App im Handy** (seit 0.56.0, kostenlos): 7 Frisuren, 8 Haarfarben, 6 Bärte, 6 Hauttöne, 6 Augenfarben, 8 Regler fürs Gesicht (Kiefer, Kinn, Wangen, Nase, Lippen …) und 2 für den Körper. Die echte Figur steht daneben in einem Fotostudio: ziehen dreht, zwei Finger zoomen. Dazu Zufall, Rückgängig, Original und Lächeln; alles bleibt gespeichert
- **Natürliche Bewegungen** (seit 0.57.0/0.58.0): Gehen, Rennen, Sprinten, Springen und Landen mit festen Füßen am Boden, dazu Wassertreten, Brustschwimmen und Kraulen
- **Leitern** (seit 0.59.0): An Hafen und Fluss führen 25 Leitern aus dem Wasser. Hinschwimmen genügt, die Figur greift zu und klettert Sprosse für Sprosse; Joystick hoch/runter, Sprint = schneller, Springen = loslassen. Von oben bringt die Taste „Leiter“ wieder hinunter.
- **Aus dem Wasser auf den Steg** (seit 0.68.0): Gegen eine niedrige Kante schwimmen (Bootssteg, Boote, flache Mauern) oder Springen drücken, dann zieht sich die Figur mit den Armen hoch. Nur an hohen Kaimauern braucht man noch eine Leiter
- **Hochklettern** (seit 0.64.0): Vor einem Hindernis **zweimal Springen** drücken – die Figur streckt die Hände hoch, greift die Kante und zieht sich hinauf. Geht im ganzen Spiel bis etwa 3 m: Zäune, Mauern, Container, Autos, niedrige Dächer; gestapelte Container Stufe für Stufe. Über dünne Zäune steigt sie drüber und lässt sich auf der anderen Seite herunter
- **Drahtzäune, Tore und Schranken zum Umfahren** (seit 0.64.0): am Hafen und am Flugplatz. Jedes Zaunfeld reißt einzeln ab und fliegt scheppernd davon, das Auto wird etwas langsamer. Ist man eine Weile weit genug weg, steht alles wieder
- **Villenhügel** (überarbeitet in 0.78.0): gepflasterte Einfahrten mit Randsteinen, die genau am Gehweg anschließen, an Abhängen mit Mauer und Brüstung
- **Flussbrücken** (überarbeitet in 0.78.0): Mauern und Geländer enden an gemauerten Pfeilern, die Ufergeländer schließen lückenlos an
- **Neues Wasser** (seit 0.81.0): Meer, Hafen und Fluss mit Wellen je nach Wetter, Brandung, klarem Türkis am Strand, dunklem Hafenwasser und Blick unter Wasser
- **Nachtstimmung** (seit 0.80.0): dunkelblauer Himmel und warme Lichter. Laternen, Scheinwerfer, Rücklichter, Ampeln, Schaufenster und Hauseingänge beleuchten Straße, Häuser, Autos und Personen wirklich; dazu Lichtschein, Lichtkegel bei Regen und Nebel und Spiegelstreifen auf nasser Straße. Schalter: Grafik → Details → „Nachtlicht“ (Aus / Schön / Ultra)
- **Verdecktes wird weggelassen** (seit 0.79.0): Was ganz hinter Häusern, Hallen oder Containern steckt, wird nicht gezeichnet. Das Bild bleibt gleich, die Grafikkarte hat in der Stadt weniger als die Hälfte zu tun. Schalter: Grafik → Details → „Verdecktes weglassen“
- **Menü mit Reitern** (seit 0.77.0): Start, Spiel, Grafik, Steuerung, Ton & Anzeige; Grafikstufen stellen alles auf einmal um
- **Seebrücke** (0.73.0–0.76.0 komplett neu gebaut): 190 m langer Holzsteg im Stil alter Seebäder mit Eingangsbogen, Laternen und Lichterketten, Treppen zum Strand und Angelsteg. Autos dürfen hinauf
  - **Riesenrad zum Mitfahren** (seit 0.74.0): rund 60 m hoch, 24 Gondeln, Blick von außen oder aus der Gondel, nachts wechselnde Lichtspiele
  - **Budenplatz** (seit 0.75.0): sechs Buden mit eigenen Auslagen und einer Figur auf dem Dach; Zuckerwatte, Eis, Popcorn und Limonade füllen das Leben auf
  - **Café „Möwenblick“** (seit 0.75.0): Haus mit grünem Dach und Uhrentürmchen zum Hineingehen, Theke mit Kuchenvitrine, Tische, Klavier und eine Terrasse zum Meer; Kaffee und Kuchen füllen das Leben auf
  - **Viel Leben** (seit 0.76.0): Verkäufer, Gäste, Bedienung, Klavier- und Drehorgelspieler, Angler, Spaziergänger, Fahrgäste in den Gondeln und Möwen, je nach Uhrzeit und Wetter. Vor dem Auto springen alle zur Seite
  - **Sechs Fernrohre zum Durchschauen** (seit 0.76.0): Segelboote, Leuchtturm, Strand und Stadt ganz nah
- **Hafen** (0.59.0–0.63.0 komplett neu gebaut, seit 0.65.0 gut 60 % größer): von Norden nach Süden Fischerpier mit Leuchtturm, ruhiges Fischereibecken, Mittelpier, tiefes Containerbecken und langer Containerpier; Kaimauer aus Schalbeton mit Algenkante, Fendern, Reifen, Reibehölzern, Pollern und Rettungsringen
  - **Weite Asphaltflächen** (seit 0.65.0) mit Fahrspuren, Pfeilen, Parkplätzen, Lkw-Warteplätzen und Sperrflächen; Betonplatten nur noch an der Kaikante und auf den Piers
  - **Weiche Übergänge** (seit 0.65.0): Grünstreifen mit Bäumen zur Hafenstraße, breite Zufahrt vom Südring zum Terminal, im Süden ausgefranster Asphalt, Schotter, Dünen mit Gras, große Steine am Wasser und ein Strandweg, den man auch mit dem Auto fahren kann
  - **Zufahrt von der Strandpromenade** (seit 0.68.0): neues Stück Kai an der Nordwestecke mit breiter Straße, Mittelstreifen, Haltelinie, Grünstreifen, Schild „Möwenkai“, Besucherparkplätzen, Bänken und Fahrrädern
  - **Alter Drehkran** (seit 0.66.0) auf dem Mittelpier, das Wahrzeichen des Hafens: unter seinem Portal fahren die Autos hindurch, über Treppen im Gitterturm geht es zur Galerie in 17 m Höhe und über eine Leiter in der Drehachse durch eine runde Bodenluke zum Aufbau (mit Klappe seit 0.83.2). **Fahrerkabine und Maschinenhaus sind begehbar** (seit 0.82.0), mit Türen zum Öffnen und einem Stuhl zum Hinsetzen, in dem man die eigenen Arme und Beine sieht. Daneben Stückgut: Kisten, Rohre, Stahlrollen, Holz, Fässer
  - **Tanklager** (seit 0.66.0) an der Einfahrt: sechs Tanks hinter einem Schutzwall, Wendeltreppe bis aufs Dach mit Steg zum Nachbartank, Pumpen, dazu eine Rohrbrücke quer durch den Containerhafen bis zu den Verladearmen an der Kante; ein Tanklaster wartet auf seinem Platz
  - **Offene Lagerhalle** (seit 0.66.0): zu Fuß und mit dem Auto durch beide Tore; Hochregale voller Paletten, Laderampe mit Auffahrt, Stapler, Büro und ein Lkw-Auflieger, in den man hineingehen kann. Nachts ist sie hell beleuchtet
  - **Zwei Containerkräne zum Hinaufgehen** (seit 0.60.0): neun Treppenläufe am Bein, Laufsteg auf 27 m Höhe bis zur Spitze über dem Wasser, Fahrerkabine mit Glasboden über dem Schiff
  - **Containerterminal** (seit 0.60.0): Einfahrt mit Pförtnerhaus und Schranken, Zaun mit offenem Schiebetor, nummerierte Stellplätze, erfundene Reedereien, Sattelzug mit Container, Gabelstapler und Lichtmasten
  - **Frachtschiff zum Betreten** (seit 0.61.0): 84 m lang, Landgang vom Kai aufs Deck, einmal rundherum von Heck bis Bug, Vordeck mit Ankerwinden, Außentreppen über drei Etagen bis in die Kommandobrücke mit Steuerrad, Bildschirmen, Kartentisch und Funkschrank
  - **Fischereihafen** (seit 0.62.0): offene Fischhalle mit Versteigerung, Filetiertisch, Kühlraum und Eismaschine, kleiner Fischmarkt mit fünf Ständen, Biertischen und Lichterketten, Imbiss „Krabben-Kajüte“ (Fischbrötchen füllt das Leben auf), Netze, Hummerkörbe und Bojen am Kai, Kutter und ein Bootssteg im Hafenbecken
  - **Leuchtturm zum Hinaufgehen** (seit 0.62.0): Wendeltreppe mit 84 Stufen, Laternenraum mit großer Linse, Rundgang mit Aussicht über Hafen und Stadt
  - **Leben am Hafen** (seit 0.63.0): 29 feste Arbeitsplätze mit Uhrzeiten – Verkäufer an jedem Stand (schauen und winken dir zu), Gäste, Fischer beim Filetieren, Fegen, Netzflicken und Streichen, Kistenträger, Angler, Schweißer mit Lichtbogen, Vorarbeiter, Pförtner, Kapitän auf der Brücke, Matrose an Deck, nachts ein Wachmann mit Taschenlampe. Ein Gabelstapler fährt Paletten hin und her und hält an, wenn du im Weg stehst
  - **Neue Fahrzeuge** (seit 0.69.0): Tanklastzug mit langer Haube, Chromgrill, zwei hohen Auspuffrohren und Schlafkabine; Sattelzug mit hohem Fahrerhaus unter der Containerbrücke; Gabelstapler mit Hubmast, Ketten und Schläuchen, in der Halle offen mit Schutzdach, am Kai mit geschlossener Kabine. Die Fahrer sitzen richtig, lenken und schauen beim Rückwärtsfahren nach hinten
  - **Containerheber bei der Arbeit** (seit 0.70.0): neues, detailliertes Modell mit Teleskoparm, Hubzylindern, Greifrahmen und Kabine; der Fahrer setzt zwischen den Stapeln A4 und B4 immer wieder einen Container um und hält an, wenn jemand im Weg, unter der Last oder oben auf dem Container steht
  - **Boote zum Betreten** (seit 0.71.0): zwei Arten von Fischkuttern, Yachten mit Festdach, Schlauchboot, Motorboote, Segelboote und Ruderboote, alle mit eigenen Farben und erfundenen Namen am Rumpf. Zu jedem Kutter führt eine Leiter von der Kaimauer direkt aufs Deck; auf jedes Boot kommt man auch aus dem Wasser. Durch die offene Tür geht es ins Steuerhaus mit Steuerrad, Radar, Instrumenten, Sitz und Lampe. Die Boote schaukeln (bei Sturm stärker), an Deck wird gearbeitet, nachts leuchten Fenster und Positionslichter
  - **Leben in den neuen Bereichen** (seit 0.67.0): im Büro der Lagerhalle wird getippt, zwischen den Regalen geprüft, Kartons wandern vom Auflieger auf die Rampe und ein zweiter Stapler setzt Paletten um; am Drehkran ein Kranführer oben auf der Galerie und ein Einweiser unten, Angler und Spaziergänger auf dem Mittelpier, Tankwarte an den Pumpen und auf dem Tankdach, ein Lkw-Fahrer mit Kaffee, auf dem Strandweg Spaziergänger und eine Joggerin. Nachts geht ein zweiter Wachmann durch die Halle, an Kränen und Tanks blinken rote Warnlichter
  - **Möwen und Geräusche** (seit 0.63.0): 20 Möwen auf Pollern, Pfählen und am Markt, die trippeln, picken und auffliegen, wenn man ihnen zu nah kommt; dazu Wellen am Kai, Möwenrufe, Schiffshorn, klappernde Leinen, Rückfahrpiepser. Nachts blinken rote und grüne Hafenlichter, und das Leuchtfeuer blitzt auf
- Physikalischer Himmel mit Umgebungslicht (IBL), Spiegelungen in Glasfassaden, Dunst
- Prozedurale Texturen: Asphalt, Gehwegplatten, Rasen, Kiesdächer, 4 Fassadentypen (Putz, Backstein, Glas, Beton)
- **Stadt mit eigenen Vierteln** (seit 0.51.0, etwa viermal so groß wie die alte): Hochhausviertel, Innenstadt, Altstadt, Weststadt, Fabrikviertel, Hafen, Strandviertel, Nordhang und Villenhügel – gebogene Straßen, Hügel, Fluss mit Brücken, Küste und Parks
- Gebäude werden je 200-m-Kachel zu wenigen Netzen zusammengeführt; Autos, Bäume und Laternen haben drei Detailstufen je nach Entfernung
- Passanten (Männer und Frauen, zufällige Outfits) laufen auf Gehwegen und queren an Zebrastreifen
- Pause-/Optionsmenü (Button oben rechts, Esc/P am PC) in vier Abschnitten (Ton & Spiel, Grafik / Performance, Steuerung, Anzeige) mit Sprungknöpfen oben; Minimap antippen öffnet die große Karte
- Autos knacken & fahren: an der Fahrertür eines parkenden Autos die Scheibe einschlagen, Fahrer aus Autos ziehen, einsteigen und fahren – an der Fahrer- oder an der Beifahrertür (man rutscht dann hinüber; ist die Fahrertür zugestellt, steigt man auch auf der Beifahrerseite wieder aus). Steht man zwischen zwei Autos, erscheinen zwei kleinere Buttons: der linke für das linke, der rechte für das rechte Auto (links Gas/Bremse, rechts Lenkpfeile; Bremse im Stand = rückwärts). Lenkung reagiert sofort und wird bei hohem Tempo feiner (Lenkwinkel durch Reifenhaftung begrenzt; wie stark, lässt sich unter „Lenkbegrenzung bei Tempo“ einstellen). In den Einstellungen lassen sich **Gas und Bremse tauschen** („Gas rechts“: Bremse außen links, Gas daneben – wie im echten Auto). Alternativ Schieberegler: links vertikal Gas/Bremse, rechts horizontal lenken. Handbremse (Drift, Bremsspuren): Finger auf der Lenkung nach oben ziehen, am PC Leertaste. **Burnout / Donut**: im Stand Handbremse ziehen und Gas geben – die Hinterräder drehen durch und qualmen; zusätzlich lenken, und das Auto dreht sich in diese Richtung im Kreis. Handbremse loslassen = Start. Die Bremse greift seit 0.40.0 um die Hälfte kräftiger (aus 100 km/h ca. 0,9 s bis zum Stand)
- **Launch Control**: Im Stand erscheint rechts über „Aussteigen“ die Taste **LAUNCH**. Halten (rechter Daumen) und mit links Gas geben: das Auto steht auf der Bremse (Bremslichter an), der Motor hängt am Launch-Drehzahlbegrenzer und stottert, das Heck geht etwas runter und die Nase leicht hoch. Nach einer knappen halben Sekunde wird die Taste grün („BEREIT“) – loslassen, Gas weiter halten: das Auto schießt mit spürbarer Wucht los (kurzer Ruck, die Kamera wird nach hinten gedrückt, das Heck taucht tiefer ein), die Hinterräder drehen kurz durch (Qualm, Spuren), das Sichtfeld weitet sich. Damit ist man etwa 28 % schneller auf 100 als bei einem normalen Start; der Vorteil hält bis ca. 150 km/h voll an und läuft bis 210 km/h aus. Geht auch mit Bremse + Gas gleichzeitig (PC: S + W, dann S loslassen; oder L halten)
- **Drehzahl und Gänge** (neu abgestimmt in 0.53.0): Automatik mit 7 Gängen (SUV 8). Die unteren Gangsprünge sind groß, nach oben werden sie kleiner – jeder Gang hält spürbar länger als der davor. Vollgas dreht aus, wenig Gas schaltet früh hoch, Kickdown bei Vollgas; geht man vom Gas, bleibt der Gang drin. Beim Langsamerwerden schaltet sie rechtzeitig Gang für Gang runter, jedes Mal mit **Zwischengas** (Drehzahl springt hoch, hörbar): beim Bremsen sportlich früh, beim Ausrollen gemütlicher
  - **Getriebe je Auto**: Doppelkupplung (Fiamma, Sprint RS, Apex R, Orage) mit kurzer Zugpause; Saetta mit automatisierter Einzelkupplung – etwas langsamer und mit deutlich mehr Ruck; Vulcano mit weicher Wandlerautomatik. Beim Hochschalten nickt das Auto kurz und schiebt dann wieder an. Ein Handschalter ist für spätere Alltagsautos schon vorbereitet
  - Im Tacho oben ein Drehzahlband (rechts der rote Bereich, blinkt am Begrenzer) und daneben der Gang (R = rückwärts). Die Karosserie neigt sich mit: beim Gasgeben geht das Heck runter, beim Bremsen taucht die Nase ein (beim SUV deutlicher)
- **Motorsound** (synthetisch erzeugt, keine Sounddateien; seit 0.53.0 tiefer und mächtiger): jedes Modell klingt anders – V8 (Fiamma, Apex R), V12 (Saetta), Sechszylinder-Boxer (Sprint RS), 16 Zylinder (Orage), blubbernder V8 (Vulcano). Echter Bass für Kopfhörer, dazu tiefe Obertöne, die auch Handy- und iPad-Lautsprecher wiedergeben. Leerlauf, Hochdrehen unter Last, Schaltpausen, Zwischengas, Begrenzer-Stottern bei der Launch Control. **Pops & Bangs hat ab Werk kein Auto mehr** – die gibt es als Software in der Werkstatt, ebenso eine Auspuffanlage. Mit eingebautem Turbo hört man Pfeifen und Abblasen. Lautstärke im Menü einstellbar (0 = aus); auf iPhone/iPad ist der Ton erst nach dem ersten Tippen zu hören, seit 0.54.1 auch im Stummmodus (Einstellung „Ton auch im Stummmodus“, ab iOS/iPadOS 17; Musik aus anderen Apps hält dafür an). Im Menü/Pause ist der Ton aus. Nur das eigene Auto ist zu hören, nicht der Verkehr
- Tag-Nacht-Zyklus (24 h = 10 min, abschaltbar, 4 Tageszeiten wählbar): Wolkenhimmel, pink-lila Sonnenuntergang, Sterne, beleuchtete Fenster, Laternen und echte Scheinwerfer bei Nacht (Lichtkegel beleuchtet Straße und Umgebung, Rücklichter, Bremslichter)
- Autos: parkende Wagen am Straßenrand und fließender Verkehr (Rechtsverkehr, Abbiegen an Kreuzungen, Bremsen vor Hindernissen); angerempelte Autos fahren nach ein paar Sekunden weiter
- **Tiefgarage unter der Wohnung** (seit 0.94.0): sechs Stellplätze für die eigenen Autos, Einfahrt mit Rolltor, Aufzug zu Straße und Wohnung
- **Kennzeichen** (seit 0.98.0): jedes Auto fährt mit eigenem Schild des erfundenen Staats „Solmara“ und eigener Nummer (hinten, der alte Dustcrown auch vorn, die Lkw am Hafen mit Truck-Schild). Neun Designs in Schwarz, Dunkelblau und Gelb; alte Autos tragen öfter alte, rostige Schilder. Nachts leuchtet eine verdeckte Lampe über der Oberkante das hintere Schild an (seit 0.103.1: LED-Leiste, beim alten Dustcrown zwei warme Lämpchen), bei Unfällen verbeult das Blech darunter und mit dem Teil fällt auch das Schild ab. In der Werkstatt gibt es unter „Optik → Kennzeichen“ ein anderes Design ($400) oder eigenen Text bis 8 Zeichen ($1.500)
- **Geklaute Autos umbauen** (seit 0.98.0): Die Werkstatt baut auch fremde Autos um (Leistung, Klang, Schutz, Optik, Kennzeichen). Das Auto wird dadurch nicht deins, kommt nicht in die Garage und verschwindet samt Umbau, sobald du weit weg bist oder neu lädst
- **Autolichter** (seit 0.103.0): ganze Rückleuchte beim Bremsen; auf Ultra Glühen, weitere Scheinwerfer, Blendglanz und Lichtstrahlen, einzeln abschaltbar
- **Testmodus** (seit 0.102.0, Menü → Grafik): Fahrten aufzeichnen und einzelne Stellen mit verschiedenen Grafikeinstellungen durchmessen, alles zum Kopieren
- **Perihel Komet GT und GT RS** (seit 0.100.0, seit 0.101.0 zwei Fassungen): Heckmotor-Sportwagen der erfundenen Marke Perihel. Wappen mit galoppierendem Pferd als Relief auf Haube, Heck und Naben, vier waagerechte LED-Projektoren je Scheinwerfer, durchgehendes Leuchtband am Heck. Im Verkehr und am Straßenrand, sechs Felgen in der Werkstatt, der Flügel ist bei beiden fest
  - **Komet GT** ($235.000): 320 km/h, Schwanenhals-Flügel
  - **Komet GT RS** ($340.000): etwas stärker, viel mehr Grip, 300 km/h, zweistufiger mattschwarzer Flügel mit rotem RS, Carbon an Haube, Dach und Schwellern, Luftein- und -auslässe
- **Kolbrand Turmalin** (seit 0.97.0): Mittelmotor-Coupé der erfundenen Marke Kolbrand (Emblem: geschliffener Stein) mit V10 und Allradantrieb, Netzspeichen-Felgen und Carbonflügel. Für $215.000 beim Händler, dazu im Verkehr und am Straßenrand. In der Werkstatt sechs Felgen und vier Heckvarianten
- **Nerevo Abisso** (seit 0.96.0): Hypercar der erfundenen Marke Nerevo (Emblem: Manta von oben) mit Mittelmotor-V12, Kreuz-Leuchtband am Heck, Dreirohr-Auspuff und viel Carbon. Beim Händler ($1.650.000) und sehr selten im Verkehr, meist in Nachtblau. Klebt in schnellen Kurven besser als jedes andere Auto. In der Werkstatt **sieben eigene Felgen** (Kralle, Doppel-Y, Fünfstern, Rennspeiche, Geflecht, Aero-Carbon, Doppel-Y fein) und **vier Heckflügel** (Kreuz, Schwinge, Bürzel, Ringflügel)
- **Reifen je nach Fahrzeugart** (seit 0.95.0): eigenes Profil und eigene Seitenwand für Sportwagen, SUV, Ami-Schlitten, Lkw und Stapler; Geländewagen und Alltagsautos sind schon vorbereitet
- **Harlan Dustcrown** (seit 0.93.0): altes, langes Ami-Coupé einer erfundenen Marke mit V8, Weißwandreifen, viel Chrom, Vinyldach und echtem Rost. Mit $18.000 das günstigste Auto beim Händler und ab und zu im Verkehr, in mehreren verblichenen Farben. Gemütlich und schwammig: wankt in Kurven, nickt beim Bremsen und schwingt nach; Dreigang-Automatik, keine Launch Control. In der Werkstatt voll umbaubar, der Rost bleibt auch unter neuem Lack
- **Frencini Astado und Astado GT** (seit 0.92.0): zwei schnelle, straffe Modelle der erfundenen Marke Frencini (Stier-Emblem, Schriftzug am Heck), dunkelgrün metallic mit Bronzefelgen, roten Bremssätteln und Carbon-Teilen: der flache, lange Astado und der kurze Sport-SUV Astado GT mit Dachspoiler (neue Form seit 0.96.0). Beim Händler ($265.000 / $285.000) und ab und zu im Verkehr, dort mit wechselnden Felgen. Ab 100 km/h fährt am Heck ein Spoiler aus, unter 75 km/h wieder ein. **Acht Felgen** in der Werkstatt: Gabelspeiche, Fünfstern, Turbine, Kreuzspeiche, Klinge, Aero, Vielspeiche und Bronzewabe (Wabenringe in Silber über schwarzen Lamellen, seit 0.99.0). Der Stier in der Nabe bleibt beim Fahren immer aufrecht
- Sechs eigene Sportwagen (frei erfundene Marken, jedes Modell mit eigener Karosserie und eigenen Erkennungsmerkmalen): Valtora Fiamma (Mittelmotor, S-Kanal in der Haube, runde Doppel-Rückleuchten), Ardenza Saetta (V12-Keil, Y-Leuchten, großer Flügel), Vossberg Sprint RS (Heckmotor, ovale Scheinwerfer, Leuchtband, Schwanenhals-Flügel), Ashcombe Apex R (Track-Hypercar, Tropfen-Kanzel, Glas in den Türen, Carbon-Flügel), Lamarque Orage (Hypercar, Hufeisen-Grill, Mittelgrat auf der Haube, Chrom-C-Linie, zweifarbig, fester Heckflügel), Ardenza Vulcano (Sport-SUV, hohe Front mit Trapez-Grill und Y-Scheinwerfern, abfallendes Dach mit Spoiler, kantige Radlauf-Verkleidungen). Gewölbte Hauben, spiegelnde Scheiben. Leistung, Höchstgeschwindigkeit und Fahrverhalten orientieren sich an echten Fahrzeugklassen; der Modellname erscheint beim Einsteigen
- Detailstufen: Autos in der Nähe der Kamera (bis ca. 45 m) werden mit vollem Modell (Innenraum, Felgen mit Bremssätteln, Lüftungsgitter, Schatten) gezeichnet, weiter entfernte vereinfacht, ab etwa 120 m als schlichte Hülle
- Tacho: zeigt seit 0.81.1 die Hälfte der früheren Zahl (150 statt 300 km/h) bei gleichem Tempo. Beschleunigungszeiten liegen bei etwa 70 % der echten Werte; Teilgas begrenzt die Geschwindigkeit
- Figuren sind SkinnedMeshes: ein Draw-Call pro Figur
- Kollision mit Gebäuden, Bäumen und Laternen; Kamera clippt nicht in Wände
- Schatten, Nebel, Vollbild + Querformat (wo vom Browser unterstützt)
- **Als App installieren (PWA)** – auf Android und auf iPhone/iPad:
  - **Android (Chrome)**: oben rechts auf dem Ladebildschirm oder im Pausemenü erscheint „Als App installieren“ bzw. „App installieren“ (alternativ Chrome-Menü ⋮ → „App installieren“ / „Zum Startbildschirm hinzufügen“). Die App startet mit eigenem Icon im Vollbild und im Querformat, ohne Browserleiste
  - **iPhone/iPad (Safari)**: Teilen → „Zum Home-Bildschirm“ (jetzt mit eigenem App-Icon)
  - Nach dem ersten Start auch **ohne Internet** spielbar: ein Service Worker legt Spieldateien und Three.js im Speicher ab. Mit Verbindung wird immer die neueste Version geladen
- **Ladebildschirm**: Beim Öffnen wandern zwei Bilder aus dem Spiel (Skyline am Abend, Flugplatz am Mittag) langsam durch und blenden ineinander über, darunter Ladebalken, Ladeschritt und Version. Im Hintergrund wird die Welt in Etappen aufgebaut, alle Shader werden vorab übersetzt, die Umgebung des Startpunkts wird in die Grafikkarte geladen und das Spiel läuft kurz an (Verkehr, Passanten) – erst dann erscheint „Tippen zum Starten“. So ruckelt es nach dem (Neu-)Laden nicht mehr
- **Umland im Westen** (Welt jetzt 5 × 3 km): echtes Gelände mit Hügeln, Wäldern und Bergen am Rand, das ohne harte Kante aus der Stadt herauswächst. Vorstadt-Gürtel mit Einfamilienhäusern, Einfahrten, Hecken und Wendehammer; Landstraße mit Tankstelle und Diner; Bauernhof mit Scheune, Silos und Feldern; Teich, Bach und eine Schlucht; Windräder; kleiner Flugplatz mit Landebahn, Hangars, Tower und sechs abgestellten Kleinflugzeugen (Hochdecker mit Streben, Radverkleidungen und eigenen Lackierungen; unter dem Flügel kann man durchlaufen, Rumpf, Leitwerk und Fahrwerk sind fest)
- **Highway**: verlässt die Stadt im Nordwesten und kommt im Südwesten zurück, vierspurig mit Mittelleitwand (alle paar hundert Meter mit Durchlass), Talbrücke über die Schlucht und Überführung über die Landstraße. Fließender Verkehr fährt von der Stadt auf den Highway und zurück, bremst vor Kurven und überholt auf der linken Spur
- Autos folgen dem Gelände (Steigung, Neigung, bergauf langsamer), heben über Kuppen ab und landen wieder; flaches Wasser bremst. In der Luft fliegt das Auto geradeaus in die Richtung weiter, in die es abgesprungen ist – Lenken wirkt erst wieder nach der Landung. Auf Feldern fahren Autos (und laufen Figuren) auf der Feldoberfläche statt darin zu versinken, Reifenspuren und Donuts bleiben dort sichtbar. Passanten laufen auch im Umland (Gehwege, Tankstelle, Diner, Hof, Flugplatz) – verteilt über die Wege und nach Weglänge begrenzt, damit sich keine Grüppchen bilden, parkende Autos stehen in Einfahrten und auf Parkplätzen
- **Schadensmodell für Autos** (eigenes Auto und Verkehr): Beulen genau an der Aufprallstelle, Teile hängen lose und fallen ab (Stoßstangen, Haube, Kofferraum, Türen, Spiegel), Scheiben splittern und zerspringen, Scheinwerfer gehen kaputt, Rauch und schließlich Feuer. Auch die Fahrphysik leidet – aber erst bei echten Unfällen: kleine Rempler lassen höchstens die Lenkung etwas ziehen, schwere Treffer kosten Motorleistung, Reifen platzen oder ein Rad bricht ab. Bei 0 % fängt das Auto Feuer und explodiert nach etwa 20 s (genug Zeit zum Aussteigen; wer drin bleibt, nimmt immer mehr Schaden) (Druckwelle schleudert Autos, Passanten und Requisiten weg, Kettenreaktionen möglich); das Wrack brennt aus, rostet und raucht. Härte einstellbar: Robust / Mittel / Realistisch (Robust steckt sehr viel weg – auch harte Landungen ohne platte Reifen; Mittel: etwa 6–7 schwere Unfälle, frontal mit über 170 km/h ist tödlich; Realistisch: frontal ab 120 km/h tödlich). Reifen, Räder, Spiegel, Lichter und Scheiben halten auf den robusteren Stufen entsprechend mehr aus. Bei plattem Reifen oder fehlendem Rad hängt das Auto an der richtigen Ecke bzw. Seite herunter, die übrigen Räder bleiben auf dem Boden
- **Skigebiet hinter dem Flugplatz** (ca. 2 × 2 km): Hinter dem Flugplatz steigt das Tal sanft an, die Wiesen gehen in Schnee über. Eine Talstufe mit Serpentinen-Bergstraße (fünf Kehren, oben verschneit mit Fahrspuren) führt hinauf ins Hochtal. Dort liegt das Skidorf (siehe unten) mit Parkplatz, „Hotel Schneerose“, Skiverleih mit bunten Skiständern und Pistenraupen-Garage. Rundherum ein Bergkessel mit verschneiten Tannenwäldern, Felsgraten und Gipfel (552 m hoch, rund 430 m über dem Dorf)
  - **Skidorf (0.24.0)**: Eine geräumte **Dorfstraße** zweigt kurz vor dem Parkplatz von der Bergstraße ab, führt am Dorfplatz vorbei durchs Dorf und endet in einem Wendeplatz Richtung Übungshang. An den Rändern liegen niedrige Schneewälle vom Räumen (mit Lücken an Einfahrten und Wegen), dazu Laternen. Die **Häuser stehen dicht an der Straße**, Giebel und Haustür zur Straße, jedes mit Einfahrt (Auto davor) oder Fußweg zur Tür; dahinter eine zweite Häuserreihe an einer kleinen Gasse. **Vorgärten** mit niedrigen Holzzäunen, Briefkästen, Holzstößen an der Hauswand und Schneehaufen vom Freischaufeln; eine Pension mit Schild am Balkon
    - **Dorfplatz** mit Kopfsteinpflaster, gefrorenem Brunnen mit Eiszapfen, Bänken, Laternen, Pistenplan und einer geschmückten Tanne (Lichterkette und Stern leuchten nachts)
    - **Kapelle** mit Zwiebelturm, Uhr, Glockenstube und Kreuz am Westrand des Platzes
    - **Läden und Café** rund um den Platz – Schaufenster und Glastür im Erdgeschoss, Vordach, beleuchtete Schilder: „Café Schneeflocke“ (Terrasse mit Tischen und Heizstrahler), „Bäckerei Alpenkorn“, „Dorfladen“ (Schlitten vor der Tür) und das Sportgeschäft **„Sporthaus Firngrat“** mit Skiständern – seit 0.43.0 begehbar, dort kauft man Ski (siehe „Skifahren“)
    - **Fußwege** aus festgetretenem Schnee mit Fußspuren verbinden Parkplatz, Hotel, Dorfplatz, Bergbahn, Skiverleih, Sesselbahn, Almhütte und Schlepplift; Einfahrten haben Reifenspuren, die Pistenraupe hat eine eigene Spur von der Garage. Dorfstraße, Parkplatz und Dorfplatz sind geräumt (bessere Haftung)
  - **Lifte, die laufen**: Gondelbahn mit roten Kabinen vom Dorf bis auf den Gipfel, Vierer-Sesselbahn zum Nordhang und ein Schlepplift am Übungshang – Kabinen, Sessel und Bügel fahren die Seilschleife entlang, die Umlenkräder in den Stationen drehen sich. Stützen sind so gesetzt, dass das Seil überall genug Abstand zum Hang hat. Seit 0.40.0 werden Gondel- und Sesselbahn danach geglättet: Vor einer Geländekante sind die Stützen höher, die Stütze an der Kante niedriger, wo nötig steht eine zusätzliche Stütze – das Seil knickt nirgends mehr hart ab
  - **Lifte im Detail (0.27.0)**:
    - **Talstationen**: Stationsgebäude mit Maschinenhaus (Antrieb, Getriebe), sichtbarem Umlenkrad, Warteschlange mit Absperrgittern in drei Gassen, Eingangsbogen mit Liftschild, Drehkreuzen, Kassenhäuschen („Kasse · Tickets“), Liftwärter-Häuschen, Schildern „Einstieg“, Lampen und Bänken. Die Schilder „Einstieg“, „Ausgang“ und „Ausstieg“ hängen seit 0.40.0 an einem Rahmen über dem Durchgang (zwei Pfosten, Querträger, Schild an Stangen darunter), deutlich über Kopfhöhe und von innen wie außen lesbar
    - **Bergstationen**: Ausstiegsplattform mit Rampe, Wegweiser mit den Schildern der Pisten, die dort beginnen.
    - **Stützen** mit Rollenbatterien, über die das Seil sichtbar läuft, Querträger, Wartungssteg und Leiter
    - **Kuppelbare Gondel- und Sesselbahn**: In den Stationen lösen sich Kabinen und Sessel vom Seil und werden über eine Reihe sichtbar drehender Reifen geführt. Sie bremsen weich ab (Gondel auf ca. 0,3 m/s, Sessel auf ca. 1 m/s), fahren langsam durch Ein- und Ausstieg und beschleunigen danach wieder auf 5 m/s, bevor sie ans Seil kuppeln. Die Gondeltüren öffnen sich in der Station und schließen vor dem Beschleunigen, die Sicherheitsbügel der Sessel gehen vor der Station auf und danach wieder zu
    - **Schlepplift**: Bügel hängen an gebogenen Armen mit Seiltrommel, das Seil wird beim Einsteigen schräg nach hinten ausgezogen und schnellt oben nach dem Loslassen zurück. Unten schräge Stütze mit Umlenkrad und Antriebskasten, Einstiegsgasse mit Gummimatte und Wärterhäuschen, oben Schild „Ausstieg“, dazwischen eine Schleppspur im Schnee
    - Auf Sessel- und Schlepplift fahren bereits Skifahrer mit (bunte Jacken)
  - **Mitfahren (0.28.0)**:
    - Zu Fuß durch die Schlange und das **Drehkreuz** (der Arm schwenkt beim Durchgehen auf) zur gelben Linie am Einstieg gehen. Sobald eine Kabine, ein Sessel oder ein Bügel in der Zone ist, erscheint **„Einsteigen“**
    - **Gondel**: Die Figur steigt durch die offene Tür ein und sitzt in der Kabine (eigene Kabine mit durchsichtigen Scheiben). **Bergfahrt** vom Dorf oder **Talfahrt** von der Bergstation – die Gondel ist der einzige Lift, mit dem man auch hinunterfährt
    - **Sessel**: Die Figur setzt sich auf den Sessel, der Bügel schließt nach der Station und öffnet vor der Bergstation. Nur bergauf
    - **Schlepplift**: Die Figur lehnt sich an den Bügel, hält sich mit der linken Hand am Stiel fest und gleitet über den Schnee. Oben lässt sie los und gleitet aus der Spur, der Bügel schnellt zurück. Nur bergauf
    - **Ski an den Füßen (seit 0.43.0)**: Auf Sessel und Schlepplift trägt die Figur die eigenen gekauften Ski (vorher rote Platzhalter); ohne gekaufte Ski fährt sie in Schuhen mit. Wer mit angeschnallten Ski einsteigt, fährt oben direkt auf Ski weiter. In die Gondel geht es ohne Ski (sie werden abgeschnallt)
    - Während der Fahrt: **Wischen zum Umsehen** (seit 0.41.0 auf dem ganzen Bildschirm), **zwei Finger zoomen** (PC: Mausrad), Laufen und Aussteigen gehen nicht. Ausgestiegen wird **automatisch** – auf der Ausstiegsseite der Station vor dem Ausgang
    - **Tempo und Überspringen (0.38.0)**: Kurz nach der Abfahrt erscheinen unten rechts zwei Knöpfe. **TEMPO** schaltet 1× → 2× → 4× → 8× → 1× (8× seit 0.40.0; der ganze Lift läuft schneller, alle Kabinen hängen am selben Seil), **ÜBERSPRINGEN** blendet ab und wieder auf, kurz vor der Ankunft – man steigt dann ganz normal aus. Nach dem Aussteigen läuft der Lift wieder normal
    - **Seit 0.39.0 doppelt so schnell**: Strecke und Stationen laufen im Grundtempo doppelt so schnell (unten beim Einsteigen weiterhin langsamer als auf der Strecke). 2× und 4× kommen obendrauf, 4× entspricht also dem 8-fachen des alten Tempos. Gondel-Bergfahrt: ca. 1,5 min bei 1×, ca. 25 s bei 4×, ca. 15 s bei 8×
    - **Sitzhaltung (0.40.0)**: In Gondel und Sessel sitzt die Figur locker, leicht nach vorn geneigt, die Hände liegen auf den Oberschenkeln (vorher waren die Arme nach vorn ausgestreckt)
    - Fahrzeuge (Autos, Schneemobile, Pistenraupen) können keine Lifte benutzen
  - **Skifahren (0.43.0)**:
    - **Ski kaufen**: Das **Sporthaus Firngrat** am Dorfplatz ist begehbar wie das Jagdhaus – Tür, zwei Schaufenster mit Ski, innen Skiwand mit den drei Modellen und Preisschildern, Kasse, Regal mit Helmen, Brillen und Schuhen, Jackenständer und Tisch mit Mützen und Handschuhen. An der Kasse „Ski kaufen“: **Bergfink 78** (Allround, 1.500 $ – gutmütig, verzeiht Fehler), **Twister Park** (Freestyle, 4.500 $ – wendig, springt höher, dreht schneller, Twin-Tip) und **Steilblitz RS** (Race, 6.500 $ – schneller und ruhiger, guter Kantengriff, weniger nachsichtig). Gekaufte Ski gehören einem für immer und bleiben nach dem Neuladen erhalten. Kartensymbol: zwei gekreuzte Ski
    - **Anschnallen**: Im Skigebiet sind die gekauften Ski immer dabei und stehen im **Waffenrad** (auch ganz ohne Waffen). Draußen auf dem Schnee wählen = angeschnallt. Im Stand oder ganz langsam erscheint der kleine Knopf **„Ski ab“**. Mit Ski gibt es keine Waffen. Außerhalb des Skigebiets oder ohne gekaufte Ski sind keine Ski im Rad
    - **Fahrgefühl**: eigene Ski-Physik mit festem Zeitschritt (läuft bei 30 und 60 Bildern gleich). Carven mit Kantengriff und Schräglage, bei zu viel Lenkung rutscht man quer und wird langsamer, Hocke macht schneller, auf Flachstücken schiebt die Figur selbst mit den Stöcken an. Tiefschnee neben der Piste bremst, geräumte Wege bremsen stark. Bergauf stehen bleiben passiert nicht – die Ski drehen talwärts
    - **Steuerung (Handy)**: zwei große Tasten **LINKS / RECHTS** unten. Halten = sauber carven, Finger nach außen ziehen = schärfer, beide halten = bremsen (Schneepflug, steht dann still), nach oben wischen = springen, nach unten ziehen = Hocke. Die zweite Hand kann jederzeit zum Umsehen wischen. Empfindlichkeit einstellbar (Menü → Steuerung → „Ski: Empfindlichkeit“)
    - **Kamera und Effekte**: Kamera hinter der Figur, geht bei Tempo weiter zurück und folgt dem Hang; Spuren im Schnee, Schneestaub in Kurven, beim Bremsen und bei der Landung; Ton aus Fahrtwind, Kantenkratzen und Landung (über die normale Lautstärke)
    - **Funpark**: drei Schanzen (klein, mittel, groß), Halfpipe, Boxen und Rails. In der Luft: seitlich wischen = Drehung (zweimal = 360°), hoch = Rückwärtssalto, runter = Vorwärtssalto, beide halten = Grab. In der Halfpipe drehen die Ski von selbst mit (Wand hoch, Wand runter). Auf Box oder Rail springen = man rutscht einfach bis zum Ende
    - **Landung**: bis 20° verdreht sauber (kleiner Schub), bis 60° wacklig (etwas Tempo weg), darüber oder Salto nicht fertig = Sturz. Stürze sind nachsichtig: Figur fällt um, nach knapp 2 s steht man wieder auf Ski. Weh tut nur ein harter Aufprall (frontal in einen Baum ab etwa 30 km/h, sehr hohe Klippe)
    - **Punkte und Rekord** (nur im Funpark): Trick, Flugzeit und Kombi aus mehreren Elementen zählen, derselbe Trick direkt noch einmal nur halb, wacklige Landung weniger. Oben in der Mitte „Runde · Rekord“, nach jedem Sprung eine kurze Einblendung. Die Runde endet beim Verlassen des Parks; gespeichert werden die beste Runde und der beste Sprung
  - **7 Pisten** (blau, rot, schwarz) mit farbigen Markierungsstangen und Start-Tafeln (Nummer + Name), präparierte Pisten sind heller und glatter als der Tiefschnee daneben
  - **Almhütte** im Dorf (begehbar): Gaststube mit Theke, Kachelofen, Tischen und Bänken, Speisekarte – „Essen bestellen“ füllt das Leben auf. Draußen Liegestühle
  - **Gipfelrestaurant** an der Bergstation (begehbar): Panoramafenster, Selbstbedienungstheke („Essen holen“ füllt das Leben auf), Sonnenterrasse mit Geländer, Sonnenschirmen und Fernrohr, Gipfelfahne
  - **Funpark**: drei Schanzen (klein, mittel, groß) mit Tisch und Landung, Boxen und Rails zum Draufspringen, Halfpipe mit 4 m hohen Wänden – Autos springen über die Schanzen und fahren die Halfpipe-Wände hoch
  - **Aussichtspunkt** an der letzten Kehre der Bergstraße: Parkbuchten, Holzsteg ins Freie mit Geländer, Fernrohre, Bänke und Panoramatafel mit Blick über Flugplatz, Windpark und Stadt
  - **Pistenraupen fahrbar (0.26.0)**: Vier rote Pistenraupen („Bergbär PR 480“, seit 0.39.0 mit detaillierterem Modell und Seilwinde – siehe Änderungen) – in der Garage, am Rand der Panorama-Piste, an der Bergstation der Sesselbahn und im Dorf. Gleiches Ein-/Aussteigen wie beim Schneemobil, die Figur sitzt sichtbar in der verglasten Kabine. Schwer, aber seit 0.85.0 deutlich wendiger: höchstens etwa 70 km/h (bis 0.37.0: 35 km/h), gemächliches Anfahren, kommt sehr steile Hänge hinauf, bleibt am Hang ohne Gas stehen. Kettenantrieb mit sichtbar laufenden Ketten; dreht auf der Stelle (die Ketten laufen dabei gegenläufig). Die Kamera sitzt höher und weiter hinten. Das Räumschild ist ein eigenes Bauteil und kann später heben/senken und Schnee schieben (noch ohne Funktion)
  - **Schneemobile (0.25.0)**: Drei Schneemobile von „Nordwind“ in drei Bauformen (bis 0.84.0 vier; „Vektor 600 R“ in Rot, „Gipfel 850“ in Hellgrün, „Fernweh LX“ in Blau) stehen an einem beschilderten Abstellplatz neben der Gondel-Talstation. Hingehen → **„Einsteigen“**, die Figur sitzt sichtbar darauf (Hände am Lenker, lehnt sich in Kurven), „Aussteigen“ setzt sie daneben ab. Detailliertes Modell: lenkbare Kufen mit Federbeinen, laufende Raupe mit Laufrädern, Sitzbank mit Haltebügel, Lenker (dreht sich mit), getöntes Windschild, Doppelscheinwerfer und Rücklicht (nachts sichtbar)
    - **Fahrverhalten**: Arcade – schnell und wendig, bis etwa 240 km/h (bis 0.37.0: 120 km/h), rutscht in Kurven leicht, lenkt bei hohem Tempo ruhiger. Folgt dem Gelände (neigt sich mit dem Hang nach vorne und zur Seite), schafft auch steile Hänge (bergauf etwas langsamer), hebt über Kuppen ab. Rückwärts bis ca. 25 km/h
    - **Zusammenstöße** mit Bäumen, Häusern, Liftstützen, Autos und den anderen Fahrzeugen: man prallt ab, harte Aufpralle kosten Leben – auf dem Schneemobil sitzt man ungeschützt (bei „Mittel“ ab etwa 95 km/h tödlich, man fällt herunter). Passanten werden angefahren. Die Kamera folgt von hinten
- **Fahren auf Schnee**: Auf geräumter Schneefahrbahn haften die Reifen etwas weniger (ca. 82 %), im Tiefschnee noch weniger (ca. 71 %): längeres Anfahren, längerer Bremsweg, das Heck kommt leichter, Drifts halten länger. Hinter den Rädern bleiben graublaue Reifenspuren im Schnee (folgen auch steilen Hängen), beim Rutschen und Durchdrehen staubt Schnee auf
- **Reparatur**: nur noch in einer der drei **Werkstätten** (Stadt, Flugplatz, Tankstelle) und gegen Geld – siehe „Werkstatt“ unten. Kurz anhalten repariert nicht mehr
- **Minimap** oben links unter der Uhr: dreht sich mit der Kamera (oben = Blickrichtung), „N“ am Rand zeigt nach Norden, der weiße Pfeil in der Mitte bist du (bzw. dein Auto). Zu Fuß nah herangezoomt, beim schnellen Fahren zoomt sie heraus. Zu sehen: Gelände mit Schummerung (Wald, Fels, Schnee), Wasser, Felder, Stadtblöcke und Parks, Straßen (Highway gelb, Feldweg braun, Brücken obenauf), Parkplätze, Gebäude, Landebahn, Pisten in ihren Farben und Lifte. Symbole: Werkstatt (Schraubenschlüssel), Autohaus ($), Tankstelle, Essen und Café; das **eigene Auto** als blaues Symbol – ist es außer Sicht, klebt es am Rand und zeigt die Richtung. In den Einstellungen: **Form** (Rund, Quadratisch oder Aus) und **Größe** per Schieberegler (60–160 %); Änderungen sieht man sofort hinter dem Menü. Die Karte entsteht im Hintergrund in kleinen Stücken (Umgebung zuerst), damit nichts ruckelt
- **Eigene Fahrzeuge (Privatfahrzeuge)** – Knopf mit dem Auto oben rechts neben der Pause (PC: Taste **V**). Das Menü pausiert das Spiel:
  - **Geld**: Kontostand oben rechts unter den Knöpfen, Start mit $50.000. Geld verdient man, indem man **geklaute Autos in einer Werkstatt verkauft** (Stadt, Flugplatz oder Tankstelle): langsam aufs Rolltor zufahren, das Auto fährt hinein, im Werkstatt-Menü „Verkaufen · $…“. Der Preis richtet sich nach Modell und Zustand (bis zu 10 % vom Neupreis), danach hat der Ankäufer eine Minute keine Zeit. Man steigt aus, der Wagen wird abgeholt. Eigene Autos werden nicht angekauft
  - **Händler** (online im Menü, Lieferung in die Garage) oder im **Autohaus am Flugplatz** am Verkaufstisch („Autos kaufen“, das Auto steht danach draußen vor der Tür): alle sechs Modelle mit Vorschaubild, Spitze, Motor und Preis ($120.000 bis $1.250.000), Farbe wählbar. Kaufen nur mit genug Geld („Es fehlen $…“) und mit Bestätigung. Jedes Modell gibt es einmal
  - **Mein Fahrzeug**: Bild in der eigenen Farbe mit Kennzeichen, Status (in der Garage / unterwegs mit Entfernung und Himmelsrichtung / du fährst es / zerstört), Zustand, Farbe
    - **Anfordern**: Steht das Auto in der Nähe (unter 60 m), sagt das Spiel, wo es steht, und es blinkt kurz. Sonst erscheint es auf einem freien Platz in der Nähe: auf einer Parkspur in der Stadt, am Straßenrand im Umland oder auf einem freien Parkplatz, in Fahrtrichtung ausgerichtet. Nie in Gebäuden, im Wasser, unter Decken, auf anderen Autos, Passanten oder dem Spieler. Bevorzugt etwa 25 m entfernt und nicht direkt vor der Kamera
    - **Zurückrufen**: Das Auto verschwindet aus der Welt und steht wieder in der Garage, Schäden bleiben erhalten
    - **Hier einparken**: im Auto (anhalten) oder daneben: abschließen, der Platz bleibt gespeichert – auch nach einem Neustart steht es dort
    - **Neu lackieren** ($2.500)
  - **Garage**: alle gekauften Autos, eines ist das aktive. Es ist immer nur ein eigenes Auto gleichzeitig unterwegs; ein anderes wird dafür automatisch in die Garage gebracht
  - Das eigene Auto lässt sich **ohne Einschlagen** öffnen (Funkschlüssel: Blinker leuchten kurz, Piepton) und schließt sich nach dem Aussteigen selbst ab. Beim Einsteigen steht „Dein Fahrzeug“ unter dem Modellnamen. Zu Fuß zeigt eine blaue Markierung mit Entfernung, wo es steht. Fremde und geklaute Autos verhalten sich wie bisher und lassen sich nicht anfordern
  - **Zerstört?** Die **Versicherung** ersetzt das Auto gegen eine Gebühr (1,5 % vom Neupreis, mindestens $1.000; mit Vollkasko aus der Werkstatt kostenlos). Nach 30 Sekunden steht es repariert in der Garage. Man verliert es nie
  - **Gespeichert** im Browser (bleibt nach Neuladen/Neustart): Kontostand, gekaufte Autos mit Modell, Farbe, Kennzeichen, Schäden, Upgrades, Standort draußen und das aktive Fahrzeug
- **Werkstatt (0.42.0, neu gestaltet in 0.52.0)** – drei Werkstätten mit Rolltor (Schraubenschlüssel auf Minimap und Karte), jede mit eigenem Stil und eigenem Mechaniker: **Mira Customs** in der Stadt (dunkle Tuning-Halle mit Lichtleisten), **Graham Aero & Auto Technik** am Flugplatz (große, helle Technikhalle), **Earl's Garage** an der Tankstelle (gemütliche alte Schrauberwerkstatt):
  - **Reinfahren**: langsam (unter ca. 25 km/h auf dem Tacho) gerade aufs geschlossene Rolltor zufahren. Ab etwa 14 m fährt das Auto von selbst: die Kamera steht draußen, das Tor rollt hoch, das Auto rollt hinein, kurz wird das Bild schwarz – dann steht man in der Halle. Tippen beschleunigt die Fahrt
  - **Begrüßung**: der Mechaniker winkt und spricht Englisch (mit Untertitel), je nach Besuch anders: beim ersten Mal, bei einem beschädigten oder fast schrottreifen Auto, bei einem geklauten Auto, nachts. Lautstärke über „Umgebungsgeräusche“
  - **Umbau-Szene** bei Reparatur und Kauf: Hebebühne hoch, Schlagschrauber und Funken (oder Sprühnebel beim Lack), fertig – etwa 2,5 Sekunden, Tippen überspringt
  - **Rausfahren**: kurz schwarz, Kamera draußen, Tor auf, das Auto fährt vorwärts hinaus und biegt ab; man kann sofort übernehmen
  - **Menü rechts**, das Auto bleibt links im Bild; wischen dreht die Kamera ums Auto, zwei Finger (Mausrad) zoomen. Das Spiel läuft weiter
  - **Zuerst Reparatur** (nur wenn das Auto beschädigt ist): Zustand in Prozent, Liste der Schäden, „Reparieren · $…“ – der Preis hängt vom Schaden und vom Neupreis ab (z. B. Fiamma mit 60 % Zustand $5.250). „Ohne Reparatur weiter“ geht auch. Das gilt auch für geklaute Autos
  - **Eigenes Auto – Leistung**: Motor, Turbo, Bremsen, Reifen & Fahrwerk je in drei Stufen. Der Preis ist ein Anteil vom Neupreis (Motor 4/8/14 %, Turbo 5/9/15 %, Bremsen 2/4/7 %, Reifen 3/6/10 %). Oben stehen 0–100, 0–200, Spitze, Bremskraft und Grip – beim Antippen einer Stufe mit Pfeil der neue Wert. Zurück auf eine kleinere Stufe ist kostenlos. Mit Turbo zeigt der Tacho unten eine **BOOST**-Anzeige (Ladedruck baut sich beim Vollgas auf)
  - **Eigenes Auto – Klang** (seit 0.53.0): Auspuffanlage (Serie, Sport 2,5 %, Rennanlage 5,5 % vom Neupreis) und Software „Pops & Bangs“ (Ohne, Dezent 0,8 %, Sport 1,6 %, Brachial 3 %). **▶ Probehören** spielt die gewählte Kombination vor dem Kauf ab. Kleinere Stufe oder Entfernen ist kostenlos. Keine Wirkung auf die Fahrwerte
  - **Eigenes Auto – Schutz** (seit 0.54.0): **Vollkasko** (einmalig 12 % vom Neupreis, gilt dauerhaft für dieses Auto) – nach einem Totalschaden ist der Ersatz immer kostenlos, sonst kostet er jedes Mal 1,5 %. **Karosserieschutz** in drei Stufen (4/8/14 %): 25, 45 oder 65 % weniger Schaden bei Unfällen, Beschuss und Explosionen. Er schützt das Auto, nicht den Fahrer
  - **Eigenes Auto – Optik**: **Lack** (Farbe, Lackart Glanz/Metallic/Matt/Perleffekt, Dach in Zweitfarbe), **Felgen** (Serie + 5 Designs, 7 Farben), **Spoiler** (Abrisskante, Heckflügel, GT-Flügel), **Fahrwerk** (−3 / −6 cm tiefer), **Scheiben** (drei Tönungen), **Neon** (8 Farben, leuchtet nachts kräftig unter dem Auto). Antippen zeigt die Auswahl sofort am Auto, „Kaufen · $…“ übernimmt sie, beim Wechseln der Kategorie wird die Vorschau verworfen. Die Kamera dreht passend (z. B. Felgen von der Seite, Spoiler von hinten)
  - **Geklautes Auto**: statt Upgrades „Verkaufen · $…“ – der Mechaniker nimmt es, danach steht man zu Fuß vor dem Tor
  - **Rausfahren**: das Tor geht auf, das Auto setzt rückwärts hinaus und schwenkt auf die Straße, dann übernimmt man wieder, das Tor schließt sich
  - Alle Upgrades und die Optik gehören zum Fahrzeug und bleiben gespeichert
- **Begehbare Gebäude** (in Räumen rückt die Kamera näher heran und bleibt unter der Decke; nachts sind die Räume beleuchtet):
  - **Diner**: Windfang, Gastraum mit Schachbrettboden, Theke mit Hockern, Sitznischen am Fenster, Jukebox, Rückbuffet mit Speisekarte und Neon, Küche hinter einer Durchreiche, Flur mit zwei WCs und Hinterausgang. An der Theke „Essen bestellen“ füllt das Leben wieder auf
  - **Flugplatz-Terminal** („FLUGPLATZ“): unten Check-in, Abflugtafel, Wartebereich und Café („Kaffee bestellen“ füllt ebenfalls das Leben auf), über eine Treppe nach oben zur Flugschule mit Briefingraum, Pilotenlounge (Spinde, Sofas, Küche) und Simulatorraum
  - **Werkstatt + Autohaus** am Parkplatz: Werkstatt mit Rolltor (öffnet sich beim Ranfahren), Hebebühne und Werkzeugwand; daneben das Autohaus mit Glasfront und zwei ausgestellten Autos
  - **Tower**: unten das Flugleitungs-Büro (Empfang, Funk-Arbeitsplätze, Wetterkarte, Kaffeeküche), dahinter eine Wendeltreppe (72 Stufen) hinauf in die verglaste Kanzel mit Radar, Funkgeräten und Pulten; eine Tür führt auf den Außenbalkon rundherum
  - **Hangars**: vier Stück, zwei offen und zwei geschlossen (Tore lassen sich später öffnen), alle eingerichtet: Flugzeuge, Werkbänke, Werkzeugwand, Regale, Schlepper bzw. kleiner Tankwagen, Büro mit Treppe hinauf auf eine Galerie
  - Treppen gehen in beide Richtungen ohne Anstoßen (Terminal-Treppe mit genug Kopffreiheit); auf der Wendeltreppe im Tower kann man nicht mehr durch die Außenwand rutschen – auch nicht beim Sprinten oder Springen. Übereinanderliegende Flächen (Flimmern an Karte, Schild, Kanzelboden, Hangar-Torpfosten, Jukebox, WC-Türen, Tankwagen, Diner-Schild) sind beseitigt, ebenso die Streifen an Glas: Café-Vitrine im Terminal, Glastüren, Glasgeländer, Fensterscheiben, Kuchenglocke im Diner, Wasserspender im Tower
- **Leben**: dünne Lebensleiste (füllt sich nach einer Weile wieder auf) und Zustandsanzeige des Autos. Schaden durch Unfälle, Stürze, angefahren werden und Explosionen. Todesbildschirm mit kurzer Zeitlupe; Wiedereinstieg wählbar: in der Stadt, am Unfallort oder am Spawnpunkt (seit 0.41.0 statt „Zufällig“; Voreinstellung im Menü, sonst automatisch nach ein paar Sekunden). „Am Unfallort“ klappt überall: stirbt man auf einem Dach, einer Kante oder in der Luft, steht man danach am nächsten freien Platz am Boden in der Nähe (nicht in einem Gebäude) – statt zurück in die Stadt geschickt zu werden
- **Passanten** werden angefahren und durch die Luft geschleudert, bleiben kurz liegen und stehen mit einer Animation wieder auf. Bei starkem Überfahren sterben sie und verschwinden nach ein paar Sekunden
- **Zerstörbare Requisiten**: Laternen, Ampeln, Zäune, Hecken, Briefkästen, Schilder, Bänke, Mülleimer und Hydranten (mit Wasserfontäne) brechen bei genug Wucht ab und verschwinden nach ein paar Sekunden – bis zum Neuladen. Zapfsäulen fangen Feuer und explodieren. Palmen, Bäume und Leitplanken bleiben stehen
- **Heuballen** auf dem Hof und den Feldern liegen lose: langsam angeschoben rollen sie (längs zur Achse rutschen sie nur kurz), bei schnellen Treffern fliegen sie je nach Tempo und Richtung weg, überschlagen sich und kullern aus. Sie stoßen sich gegenseitig an, prallen von Wänden und Autos ab, landen auch mal auf einem Autodach und werden von Explosionen weggeschleudert. Zu Fuß kann man sie langsam wegrollen
- **Klettern & Draufstehen**: Man kann auf die Mittelleitwand des Highways und auf die Brückenbrüstungen (an den Enden geschlossen) springen und oben entlanglaufen – auf schmalen Mauern bleibt man ohne Eingabe stehen, statt über die Kante zu rutschen – ebenso auf Autos (Motorhaube, Dach – auch beim flachen Sportwagen) und auf Heuballen. Wer auf einem Auto steht, fährt mit, wenn es sich bewegt
- **Brücken**: Unter Brücken stößt man erst direkt an der Unterseite des Fahrbahndecks an (Auto wie Figur), nicht schon an der Böschung davor; die Kamera rutscht auch bei steilem Blickwinkel nicht ins Deck
- **Ampeln** an allen Kreuzungen in der Stadt; der Verkehr hält bei Rot (eine abgefahrene Ampel ist aus)
- **Sichtweite** in den Einstellungen (250–1500 m): weniger Sichtweite = flüssiger auf schwächeren Geräten. Gelände und Bäume werden je nach Abstand gröber gezeichnet
- **Leistung (0.20.1)** – flüssiger, ohne dass sich am Bild etwas ändert (per Pixelvergleich geprüft):
  - Ferne Autos werden nur noch an die Grafikkarte geschickt, wenn sie im Bild sind (statt immer alle ~360)
  - Palmen und Stadtbäume sind in 100-m-Zellen aufgeteilt: was nicht im Bild bzw. nicht im Schattenbereich liegt, wird übersprungen (Stadt: ~40 % weniger Dreiecke, außerhalb der Stadt ~70 %)
  - Keine unnötigen Shader-Wechsel mehr pro Bild (vorher 18–27 je Bild), u. a. durch eigene Tiefen-Materialien für den Schatten
  - Leere Effekte (Splitter, Trümmer, Flecken, Bremsspuren) und unsichtbare Aufwärm-Objekte werden nicht mehr gezeichnet; über 1000 stillstehende Objekte rechnen ihre Lage nicht mehr jedes Bild neu
  - Das Schadensmodell zerlegt die Automodelle schon im Ladebildschirm – kein Ruckler mehr beim ersten Unfall je Modell
- **Große Karte (0.21.0)** – **Minimap antippen** (PC: Taste **M**) öffnet die ganze Welt als Vollbild-Karte, Norden oben. Das Spiel ist so lange pausiert:
  - Mit einem Finger verschieben, mit zwei Fingern zoomen, doppelt tippen = näher heran (PC: Ziehen, Mausrad, +/−, Pfeiltasten); Knöpfe rechts: +, −, „zu mir“; ✕ oder M/Esc schließt
  - **Unentdeckte Gebiete sind grau** (weicher Nebel). Aufgedeckt wird ein Kreis von ca. 140 m um dich herum – in der Luft (Flugzeug, Sprung) siehst du weiter. Oben steht, wie viel Prozent der Welt du schon entdeckt hast
  - Symbole (Werkstatt, Autohaus, Tankstelle, Essen, Café) und Ortsnamen erscheinen erst, wenn du dort warst; dein eigenes Auto und du selbst sind immer zu sehen. Unten Legende und Maßstab
  - Der **Erkundungsstand wird im Browser gespeichert** und bleibt beim Neuladen erhalten
  - Drei Detailstufen (Übersicht, mittel, nah); Kacheln entstehen nach und nach im Hintergrund, das Sichtbare zuerst – das Bild bleibt dabei flüssig. Beim Schließen wird der Speicher der feinen Stufen wieder freigegeben
- **Eigenes Auto bleibt beim Neuladen draußen (0.21.1)** – vorher landete es nach dem Neuladen oft in der Garage, weil die Prüfung des alten Platzes zu streng war (Hang, ein Passant daneben, ein zufällig dort parkendes Auto). Jetzt:
  - Das Auto steht wieder **genau dort, wo du es abgestellt hast** – auch am Hang, auf der Wiese oder am Berg, mit seinen Schäden; ein Verkehrsauto, das zufällig auf dem Platz steht, weicht
  - Hast du das Spiel **während der Fahrt** geschlossen oder neu geladen, steht das Auto am nächsten freien Platz am Straßenrand (statt mitten auf der Fahrbahn). Du selbst startest wie immer in der Stadt – Minimap und große Karte zeigen, wo dein Auto steht
  - Nur wenn dort gar nichts mehr passt (z. B. nach einem Update ein Gebäude an der Stelle), kommt es in die Garage
- **FPS-Anzeige (0.21.2)** – im Menü unter dem neuen Abschnitt **Grafik / Performance**: „An“ zeigt klein oben rechts unter dem Kontostand die Bilder pro Sekunde (grün ab 50, gelb ab 28, rot darunter, zweimal pro Sekunde gemittelt). „Details“ zeigt zusätzlich die Bildzeit, das langsamste Bild und die Rechenzeit des Prozessors pro Bild in Millisekunden – praktisch, um die Grafik-Einstellungen am eigenen Gerät zu vergleichen. Pausen (Menü, Karte) zählen nicht mit
- **Grafik / Performance (0.22.0)** – alle Grafik- und Leistungsoptionen an einer Stelle im Menü. Unter jeder Option steht ein Kasten mit **Balken (1–4) für die Wirkung auf die Leistung**, wer die Arbeit hat (**CPU** = Prozessor, **GPU** = Grafikchip) und – wo es sich sinnvoll sagen lässt – **wie viel ungefähr** (gemessen im Spiel: Draw-Calls, Dreiecke, Grafikzeit):
  - **Voreinstellung** Niedrig / Mittel / Hoch stellt alles auf einmal ein (Hoch = so wie bisher). Danach lässt sich jeder Regler einzeln ändern, dann steht dort „Eigene“. Niedrig braucht in Messungen nur ≈ 40 % der Grafikzeit von Hoch, Mittel ≈ 65–95 %
  - **Bildrate begrenzen** (30 / 60 / Max, neu): 30 halbiert die Arbeit gegenüber 60 – gleichmäßiger, kühler, längere Akkulaufzeit
  - **Auflösung** (50–100 %, neu): Bild wird mit weniger Bildpunkten berechnet und hochskaliert; zeigt an, wie viele Pixel gerade berechnet werden. Stärkster Hebel auf Handys mit hochauflösendem Display
  - **Kantenglättung** (an/aus, neu, wirkt nach „Neu laden“)
  - **Schatten** (Aus / Niedrig / Hoch, neu): Aus spart in der Stadt ≈ 35–40 % der Grafikzeit
  - **Detailgrad** (Niedrig / Mittel / Hoch, neu): ab welcher Entfernung Autos, Bäume und Gelände vereinfacht werden (Niedrig ≈ 18–27 % weniger Dreiecke)
  - **Effekte** (Niedrig / Hoch, neu): halb so viele Rauch-/Staub-/Funkenteilchen, kein Lichtschein von Feuer/Explosionen und kein Scheinwerfer-Lichtkegel bei Nacht
  - **Sichtweite**, **Verkehr** (zeigt die Zahl der Autos) und **Fußgänger** (Zahl der Passanten) sind ebenfalls hier, jetzt mit Leistungs-Info
  - Alles wirkt sofort (außer Kantenglättung) und wird gespeichert
- **Ultra-Stufen und Gras & Pflanzen (0.23.0)** – für starke Geräte lässt sich die Grafik jetzt über den bisherigen Stand hinaus stellen (Hoch bleibt wie bisher):
  - **Voreinstellung Ultra**: Schatten Ultra, Detailgrad Ultra, Gras & Pflanzen Weit, Sichtweite 1000 m. Kostet gemessen etwa 1,3–1,8× die Grafikzeit von Hoch
  - **Gras & Pflanzen** (neu: Aus / Nah 55 m / Weit 95 m): Grasbüschel, Wildblumen in Flecken (weiß, gelb, lila, rosa, blau, orange), Steine und Büsche auf Wiesen, im Wald und am Berg, Felsbrocken mit Schneehaube im Skigebiet, Gras und Blumen auf den Rasenflächen der Stadtparks. Nur rund um die Kamera, am Rand weich ausgeblendet (kein Aufploppen); Gras und Blumen wiegen sich im Wind. Nicht auf Straßen, Banketten, Feldern, Grundstücken, Pisten, Flugplatz oder im Wasser. Beim Fliegen in großer Höhe automatisch aus
  - **Schatten Ultra**: doppelt so feine Schattenkarte (4096 Pixel) und Schatten bis 70 m statt 45 m – nur, wenn die Grafikkarte so große Texturen kann (sonst ist der Knopf gesperrt)
  - **Detailgrad Ultra**: Autos, Bäume und feines Gelände bis zur 1,5-fachen Entfernung detailliert, bis zu 20 statt 12 detaillierte Autos je Modell
  - **Auflösung über 100 %**: auf Handys mit sehr scharfem Display bis zur vollen Displayauflösung, am PC-Monitor bis 150 % (wirkt wie zusätzliche Kantenglättung); wo es nichts bringt, endet der Regler bei 100 %
  - **Sichtweite bis 2000 m** (vorher 1500 m)
  - Zu jeder Ultra-Stufe steht im Menü, was sie ungefähr kostet
- **Bugfixes (0.23.1)**:
  - **Kein Flackern mehr in der Ferne**: Wände von Hangars, Terminal, Tower, Häusern und Hochhäusern sowie Straßenränder und Schneehauben der Tannen flackerten aus der Entfernung, weil die Grafikkarte nicht mehr unterscheiden konnte, was vorne liegt (zu geringe Tiefengenauigkeit). Die Kamera rechnet jetzt mit einer weiter entfernten Nahebene (0,7 statt 0,1 m) – das macht die Tiefe in der Ferne etwa 7-mal genauer. Ist etwas nah an der Kamera (Wand, Boden, Decke, Innenraum, das eigene Auto), wird sie automatisch kleiner, damit nichts abgeschnitten wird
  - **Leitplanken: kein Hängenbleiben nach Sprüngen**: Landete ein Auto quer auf einer Leitplanke (oder der Mittelleitwand), wurde die Front auf die eine und das Heck auf die andere Seite gedrückt – das Auto steckte mitten in der Planke. Bei dünnen Hindernissen wird jetzt das ganze Auto auf die Seite geschoben, auf der seine Mitte war
  - **Landen auf Dächern**: Wer mit dem Auto nach einem Sprung auf einem Gebäude landete (z. B. auf einem Hangar), rutschte durchs Dach und starb meist dabei – die Gebäude mit Innenraum hatten oben nur eine Decke für drinnen. Jetzt haben Hangars (Bogendach), Terminal, Werkstatt, Diner, Flugleitung und Tower echte Dachflächen: Autos landen darauf, fahren darauf herum und an der Kante wieder herunter; man kann auf dem Dach aussteigen und darauf stehen. Auf Flachdächern der Stadt geht das ebenso. Wer seitlich gegen die Wölbung eines Hangars fliegt, prallt ab wie an einer Wand
  - **Driftspuren überall sichtbar**: Die Spuren lagen 2,5 cm über der Bodenhöhe – Hallenböden (Hangar, Vorfeld) und die Fahrbahnen außerhalb der Stadt liegen aber 3–6 cm höher, die Spuren steckten also stückweise darunter. Jetzt liegen sie knapp über dem sichtbaren Belag, folgen dem Hang und sind ein durchgehendes Band statt einzelner Rechtecke (keine Zacken und dunklen Stoßstellen mehr in Kurven und Donuts). Gilt auch für die Spuren im Schnee und auf Dächern
  - **Schnee bremst nur noch halb so stark**: Die Haftung im Tiefschnee steigt von 42 % auf 71 %, auf geräumtem Schnee von 65 % auf 82,5 % (trockener Asphalt = 100 %). Von 0 auf 60 km/h im Tiefschnee jetzt 1,7 statt 2,9 s, Bremsweg aus 60 km/h 4,9 statt 7,5 m
  - **Schneller rückwärts**: Alle Autos fahren rückwärts jetzt bis etwa 68 km/h (vorher 43 km/h)
- **Skidorf neu (0.24.0)**: Die Häuser standen bisher einzeln und ohne Verbindung im Schnee. Jetzt ist es ein zusammenhängendes Dorf: Dorfstraße mit Schneewällen und Wendeplatz, Häuser dicht an der Straße mit Einfahrten, Vorgärten und Zäunen, gepflasterter Dorfplatz mit Brunnen und Christbaum, Kapelle mit Zwiebelturm, Café, Bäckerei, Dorfladen und Sportgeschäft, Fußwege zu allen Liften, zur Hütte und zum Hotel (Details oben unter „Skigebiet“). Hotel und Pistenraupen-Garage zeigen jetzt zum Dorf

- **Kennzeichenlicht (0.103.1)**:
  - Das hintere Schild wird nachts von oben angeleuchtet: hell an der Oberkante, nach unten auslaufend, mit leichtem Schein auf dem Blech. Die Lampe selbst sieht man nicht
  - Moderne Autos: neutralweiße LED-Leiste. Harlan Dustcrown: zwei warme Lämpchen
  - Gilt für alle fahrenden Autos auf allen Grafikstufen; bei zwei zerstörten Rücklichtern geht es mit aus
- **Glut (0.103.0)**:
  - Beim Bremsen leuchtet jetzt die **ganze Rückleuchte** heller (Leuchtstreifen, Kreuz oder einzelne Leuchten), auf allen Grafikstufen und auch am Tag
  - Mit Nachtlicht „Ultra“ zusätzlich, je Effekt abschaltbar unter Menü → Grafik → **Licht & Scheinwerfer**: rotes Bremslicht-Glühen mit Schein auf Straße und Wänden, hellere und weitere Scheinwerfer, Blendglanz beim Hineinschauen, Lichtstrahlen auch bei klarem Wetter
- **Messfahrt (0.102.1)**:
  - Fehler behoben: Bei Regen, Nebel und Schnee stand der Lichtstrahl der Scheinwerfer von hinten oben gesehen neben dem Auto und sprang beim Drehen der Kamera auf die andere Seite
- **Messfahrt (0.102.0)**:
  - Menü → Grafik → **Testmodus einschalten**: am Rand erscheint ein kleines Feld
  - **Fahrt starten / stoppen**: zeichnet beim Fahren alle Ruckler auf; jede Fahrt wird einzeln mit ihren Einstellungen gespeichert
  - **Stelle: Blick halten / Rundblick**: misst dieselbe Stelle nacheinander mit Schatten aus, Wasser einfach, Nachtlicht aus, weniger Details und Effekten, ohne Gras, kürzerer Sicht, kleinerer Auflösung und ohne Verkehr (etwa 40 bzw. 70 Sekunden). Danach gilt wieder alles wie vorher
  - **Alles kopieren**: Fahrten, Stellentests und Ruckler als ein Text
- **Perihel (0.101.0)**:
  - Der Komet gehört jetzt zur Marke **Perihel** mit eigenem Wappen (galoppierendes Pferd) auf Haube, Heck und Naben
  - Zwei Fassungen: **Komet GT** (der bisherige Komet RS, $235.000) und neu **Komet GT RS** ($340.000) mit großem RS-Flügel, Carbon, Luftöffnungen und viel mehr Grip
  - Neue Scheinwerfer: vier einzelne LED-Projektoren tief unter der Glaskuppel, die geradeaus nach vorn zeigen
  - Der Flügel ist bei beiden fest, in der Werkstatt gibt es dafür keinen Reiter mehr. Gekaufte Komet RS werden zum Komet GT mit Serienflügel
- **Komet (0.100.0)**:
  - Neuer Sportwagen **Kessburg Komet RS** beim Händler ($235.000), im Verkehr und am Straßenrand
  - Runde Scheinwerfer mit Glaskuppel, LED-Waben und LED-Ring, ein dunkelrotes Leuchtband am Heck
  - Werkstatt: sechs Felgen; Flügel: Serie, ohne, Carbon oder hoher Rennflügel
- **Bronzewabe (0.99.0)**: Neue Felge für Frencini Astado und Astado GT ($12.000 in der Werkstatt, ab und zu auch im Verkehr): sechs silberne Wabenringe über schwarzen Lamellen, Felgenbett und Zentralkrone in Bronze oder Wunschfarbe, in der Mitte der Frencini-Stier, der beim Fahren aufrecht bleibt.
- **Spoiler-Korrektur (0.98.1)**: Beim Nachrüsten eines Spoilers bleibt der Serienflügel nicht mehr zusätzlich am Auto (betraf Saetta, Sprint RS, Apex R, Orage und Vulcano). Alle Spoiler sitzen jetzt auf dem Blech statt teils in der Luft, die Abrisskante folgt der Heckkante. Zurück auf „Serie“ bringt den Serienflügel wieder.
- **Kennzeichen (0.98.0)**:
  - Alle Autos spawnen mit Kennzeichen, neun Designs, jede Nummer anders. Eigene Autos behalten ihre bisherige Nummer
  - Werkstatt, neuer Bereich „Kennzeichen“: Design wählen, eigenen Text tippen (oder würfeln), sofort am Auto zu sehen
  - Geklaute Autos lassen sich umbauen, solange man in der Nähe bleibt; kaufen oder einparken kann man sie weiterhin nicht
  - Lack neu geordnet: erst die Lackart (Glanz, Metallic, Matt, Perleffekt), dann die Farben darin. Alles ist vor dem Kauf zu sehen, auch zusammen (Lackart, Farbe und Dach; Felge und Felgenfarbe)
  - Zoomen in der Werkstatt war vertauscht: Finger auseinander holt das Auto jetzt heran
- **Kolbrand Turmalin (0.97.0)**:
  - Neues Coupé beim Händler, im Verkehr und am Straßenrand, mit sechs Felgen und vier Heckvarianten für die Werkstatt
  - Das Modell stammt aus einer FBX-Datei: 72.290 → 33.714 Dreiecke, als GLB 267 KB statt 14,8 MB
- **Nerevo Abisso und neuer Astado GT (0.96.0)**:
  - Neues Hypercar **Nerevo Abisso** beim Händler, im Verkehr und am Straßenrand, mit sieben Felgen und vier Heckflügeln für die Werkstatt
  - Der **Frencini Astado GT** hat die neue Form: 42 cm kürzer, gerader Dachspoiler, kleines hinteres Fenster, tiefer Auspuff. Wer schon einen GT besitzt, hat automatisch den neuen. Der flache Astado bleibt
  - Beide Astados: größere Bremsscheiben und rote Bremssättel
  - Reifen ohne Schrift auf der Seite
- **Reifen mit Profil (0.95.0)**:
  - Kein Fahrzeug hat mehr glatte Reifen: Rillen, Blöcke und eine eigene Seitenwand, bei jeder Fahrzeugart anders
  - Sportwagen mit drei Rillen und fast glatten Schultern, SUV mit versetzten Blöcken, Dustcrown mit Weißring, Lkw mit breiten Rippen, Stapler und Containerheber mit tiefen, schrägen Stollen
  - Gleich viele Dreiecke und Zeichenaufrufe wie vorher
- **Ruckel-Protokoll (0.94.1)**:
  - Seit 0.102.0 im **Testmodus** (siehe oben): Fahrt starten, normal spielen, alles kopieren. Ist aus, bis man es startet
  - Merkt sich bei jedem Ruckler Ort, Situation, Einstellungen, Dauer und womit das Bild beschäftigt war; solange es läuft, steht oben klein „● Protokoll“
- **Tiefgarage (0.94.0)**:
  - Neben dem Hauseingang der eigenen Wohnung führt eine kurze Rampe zu einem **Rolltor mit Ampel und Leuchtschild**. Für eigene Autos geht es auf und die Ampel wird grün, dann wird es schwarz und man steht zu Fuß in der Garage neben dem Auto. Für fremde Autos bleibt es zu
  - **Sechs Stellplätze** mit den eigenen Autos (Lack, Umbauten und Schäden wie zuletzt). Einsteigen und Gas geben: Man steht mit dem Auto draußen vor der Einfahrt. War noch ein anderes eigenes Auto draußen, kommt es dafür in die Garage
  - Bei mehr als sechs Autos legt man an der **Tafel neben dem Aufzug** fest, welche dort stehen
  - Der **Aufzug** fragt jetzt, wohin: Straße, Tiefgarage oder Wohnung
- **Harlan Dustcrown (0.93.0)**: rostiges V8-Coupé mit weichem Fahrwerk beim Händler und im Verkehr; Rost auf Blech und Chrom, eigene Federung mit Nachschwingen
- **Frencini Astado (0.92.0)**: zwei neue Fahrzeuge (Astado und Astado GT) beim Händler, im Verkehr und am Straßenrand; sieben Felgen-Designs zum Wechseln in der Werkstatt; ausfahrender Heckspoiler; gelochte Bremsscheiben, feststehende Bremssättel, Nabenkappen mit immer aufrechtem Stier
- **Ein Strand zum Verweilen (0.91.0)**:
  - Drei Abschnitte: Dünen und Ruhe zum Berg hin, in der Mitte der Beachclub „Salzwind“, an der Seebrücke der belebte Teil mit der Strandbar „Kokolores“
  - Neuer Sand mit Fußspuren, Windrippeln und weichen Farbflecken; unten am Wasser sind die Spuren weggespült
  - Holzweg an der Promenade mit Tauen, Bänken und Duschen, dazu sieben Holzstege über den Sand
  - Neu gebaut: Liegen, Schirme, Tagesbetten, Rettungstürme (Rampe, begehbar), Volleyballfelder mit echtem Netz, Bars mit Schilfdach, Lounge mit Lichterkette
  - Kleinkram: Handtücher, Taschen, Kühlboxen, Sandburgen, Bälle, Muscheln, Tang, Treibholz, Dünengras im Wind
  - Palmen mit dickerem Fuß, Kokosnüssen und verschieden hängenden Blättern; Stämme im Schatten nicht mehr schwarz
- **Wasser aus einem Guss (0.90.0)**:
  - **Weiche Übergänge**: Hafen, Fluss, Strand und offenes Meer gehen unregelmäßig ineinander über. Das dunkle Rechteck vor dem Hafen, die grüne Zunge vor der Mündung und die harten Kanten an den letzten Brücken sind weg. Die Strandecke an der Mündung ist rund statt rechtwinklig
  - **Ruhige Wellen beim Fahren**: Die Wellen verformen sich nicht mehr, wenn man am Wasser entlangfährt, und der Schaum flimmert nicht mehr
  - **Natürlichere Brandung**: Die Wellen brechen in Stücken, laufen leicht schräg zueinander und hinterlassen mal mehr, mal weniger Schaum
- **Lifte mit Leben (0.89.0)**:
  - **Einsteigen und Aussteigen mit Animation** an allen drei Liften: In die Gondel geht die Figur zur Tür, hält sich am Rahmen fest, bückt sich hinein, dreht sich und setzt sich; hinaus andersherum. Am Sessellift stellt sie sich in die Spur, schaut über die Schulter und setzt sich, sobald der Sessel da ist, und hält dann den Bügel. Am Schlepplift greift sie den Bügel und wird sanft angezogen. Alles auch mit Ski an den Füßen
  - **Rolltreppen fahren**: vom Eingang der Talstation aus rechts hinauf, links hinunter, mit echten Stufen; stehen, gehen, sprinten und dagegen anlaufen geht. Grüne und rote Leuchten zeigen die Richtung
  - **Geräusche**: Motor und Getriebe an den Umlenkrädern unten und oben, leises Surren während der Fahrt (auf der Strecke stärker als in der Station) und ein Klacken bei jeder einzelnen Rolle der Stützen – auch wenn man unter einer Stütze steht. Dazu Türen, Bügel, Hinsetzen und die laufenden Rolltreppen. Bei höherem Tempo klingt alles entsprechend schneller; Lautstärke über „Umgebungsgeräusche“
- **Licht in der Wohnung (0.88.2)**:
  - **Nachts kommt das Licht aus den Leuchten**: Deckenspots, Leuchtstreifen in der Decke, Pendel-, Steh- und Tischlampen, Kamin und Fernseher leuchten jeweils von ihrem Platz aus. Die ganze Wohnung bleibt hell genug, aber mit hellen und dunkleren Bereichen
  - **Alle Lampen** (Bogenlampe, Esstisch, Kücheninsel, Schreibtisch, Nachttische …) leuchten leicht gelblich
  - **Lichtschalter an der Wand** (Eingang, Flur, Wohnzimmer, Schlafzimmer): **Licht einstellen** öffnet eine kleine Tafel. Deckenlicht in Hellweiß, Gelblich, Rot, Blau oder Grün, Deckenlicht und Lampen einzeln an und aus. Die Farbe bleibt gespeichert
  - Auch die Figur wird vom Licht der Lampen angestrahlt, je nachdem, wo sie steht
- **Computer in der Wohnung (0.88.1)**:
  - **An den Schreibtisch setzen**: Der Bürostuhl dreht und rollt mit, eine Hand liegt auf der Tastatur, eine auf der Maus. Dann geht der Computer an: Schreibtisch mit Symbolen, Fenster und Leiste, mit denselben Apps wie am Handy. Über den Aus-Knopf unten rechts verlässt du ihn, mit **COMPUTER** geht er wieder an, mit **Aufstehen** stehst du auf
  - **Möbel passen zur Figur**: Esstisch und Stühle höher und größer, ebenso Kücheninsel mit Hockern, Arbeitsplatte, Hängeschränke, Schreibtisch, Waschtisch, Konsole, Garderobe und Teleskop
  - **Nicht mehr in Möbel laufen**: Stühle am Esstisch und die offenen Zimmertüren sind jetzt fest
  - **Grafikfehler behoben**: Rahmen am Aufzug, die beiden Wandleuchten am Hauseingang; die Klingeltafel sitzt frei an der Wand
  - **Hauseingang am Hang**: ebene Schwelle vor der Tür, der rote Läufer folgt dem Gehweg, Kübel und Stützen reichen bis zum Boden
- **Gondelbahn überarbeitet (0.88.0)**:
  - **Neue Gondeln**: hell mit dunklem Fensterband und roter Linie wie die Stationen, runde Ecken, gepolsterte Bänke, Lichtleisten, Skihalter an den Türen. In den Stationen halten sie mehr Abstand zueinander
  - **Neue Stützen** (Gondel- und Sesselbahn): Betonsockel mit Schrauben, kräftiger Mast, geschlossener Querträger, Wartungsstege neben den Rollen statt der Querrinne im Weg der Gondeln. An einer Seite eine Wartungsleiter mit Schutzkorb (nur zum Ansehen)
  - **Leitstand** in Tal- und Bergstation: verglaste Kabine mit Bildschirmen, Bedienpult und einer Person, die dort arbeitet
  - **Neue Kasse**: Holzlamellen, Preistafel, Pistentafel, zwei Schalter und dahinter ein echter Raum mit zwei Leuten
  - **Licht in den Stationen**: Gondeln, Figuren und Boden werden vom Hallenlicht beleuchtet, bei Tag und Nacht. Auch in der fahrenden Kabine ist es nachts hell
  - **Rolltreppe**: man steht nicht mehr auf unsichtbaren Stufen an der Seite, sondern rutscht vom Handlauf ab
  - **Bergstation**: kleine Hütte entfernt, Geländer am Eingang neu (zwei kurze Leitgeländer links und rechts). Eine Laterne vor der Talstation entfernt
- **Neuer Schlepplift (0.87.0)**:
  - **Talstation**: eine schräge graue Stütze mit Leiter trägt Umlenkrad, Antriebskasten mit Kabeln, zwei Rollenbatterien und einen Wartungsrahmen. Dazu neues Wärterhäuschen, Schilderbogen, Absperrung, Notaus und Bank
  - **Bergstation und Stützen** im gleichen Stil
  - **Bügel**: gebogener Arm, runde Seiltrommel, orangeroter Stiel, geschwungenes schwarzes Querholz. Leer hängt er senkrecht, beim Ziehen läuft das Seil schräg nach hinten
  - **Mitfahren**: die Figur lehnt sich an den Bügel, greift mit der linken Hand den Stiel, Füße und Ski liegen flach am Hang
  - **Leute am Lift**: runde Formen statt Klötze, mit Helm, Stöcken und Ski
- **Neue Liftstationen (0.86.0)**:
  - Der Gondellift hat im Tal und auf dem Berg eine große Halle in Hellgrau und Dunkelgrau, vorne mit gefalteter Form.
  - Im Tal liegt der Bahnsteig oben: hinauf geht es über eine gerade Treppe oder die fahrenden Rolltreppen (rechts hoch, links runter). Oben auf dem Berg geht man ebenerdig auf die Piste.
  - Beim Sessellift stecken Seil und Umlenkung in einer Haube auf zwei Pfeilern. Darunter steht man direkt im Schnee, daneben ein kleines Wärterhäuschen.
  - Freistehende Schilder im ganzen Skigebiet sind jetzt richtige Tafeln mit Dicke.
- **Lifte und Schneefahrzeuge (0.85.0)**:
  - **Rollen an den Liftstützen** liegen jetzt schräg am Seil an, jede Seite für sich (vorher alle waagerecht). Die Klemmen folgen dem Seil und greifen um die Rollen herum, Kabine und Sessel hängen darunter lotrecht
  - **Bergstationen**: Gondeln und Sessel fahren nicht mehr durch den Hang. Eine Stütze direkt vor der Station hebt das Seil über die Geländekante
  - **Schaukeln**: Beim Anfahren hängt die Kabine nach hinten und pendelt drei- bis viermal aus, beim Abbremsen schwingt sie nach vorn. Auch an den Sesseln, von innen und außen zu sehen
  - **Schneesturm**: Gondeln und Sessel pendeln leicht im Wind, mit den Böen stärker und schwächer. Bei ruhigem Wetter hängen sie still
  - **Schneemobile und Pistenraupen wendiger**: engere Kurven, reagieren schneller auf den Lenker, die Pistenraupe dreht viel schneller auf der Stelle. Drei statt vier Schneemobile (eins je Bauform), weiterhin vier Pistenraupen
- **Essen, Trinken und Wohnung (0.84.0)**:
  - **Essen und Trinken mit Animation** überall, wo es etwas gibt (Diner, Cafés, Hütten, Buden, Fischmarkt, Wohnung): zur Theke drehen, zugreifen, Bissen für Bissen essen oder in Schlucken trinken. 14 Speisen und Getränke zum Anfassen, die dabei kleiner oder leerer werden. Nach dem Zugreifen kann man weiterlaufen
  - **Kühlschrank** mit zwei Türen, Licht und Inhalt: aufmachen, etwas herausnehmen, zumachen. **Kaffeemaschine**: Knopf drücken, Kaffee läuft in die Tasse, trinken
  - **Hinsetzen** auf Sofa und Sessel, mit eigenen Augen oder von außen, Fernseher vom Platz aus schalten
  - **Klavier** zum Spielen: auf den Hocker setzen, Tasten antippen (auch mehrere zugleich, mit ‹ › höher und tiefer) oder ein eigenes Stück spielen lassen. Hände und Tasten bewegen sich mit
  - **Teleskop** zeigt die echte Stadt statt eines Bildes: stufenlos zoomen, ruhigeres Umsehen, gestochen scharf
  - **Aussicht** aus den Fenstern so fein wie der Bildschirm
  - Behoben: Der Erfolg „Gipfelstürmer“ kam schon in der Wohnung
- **Drehkran: Leiter mit Klappe (0.83.2)**:
  - Die Leiter steht jetzt auf einer Seite des runden Lochs, davor ist mehr Platz zum Hochsteigen
  - Hinter der Leiter liegt eine feste Trittfläche mit zwei niedrigen Bügeln (40 cm) zum Festhalten
  - Auf der Einstiegsseite sitzt eine **Klappe**, die beim Klettern von selbst auf- und danach wieder zugeht. Geschlossen kann man darüberlaufen
  - Leiter, Fläche, Bügel und Klappe gehören zum Turm und bleiben stehen, wenn sich der Kran später dreht
- **Drehkran: Auflage, Luke und Fahrerstuhl (0.83.1)**:
  - Die Drehplattform liegt jetzt sichtbar auf: Ein Kopfrahmen aus Trägern verbindet alle vier Stützen, darauf sitzen Grundplatte und Drehkranz. Unter der Plattform ist mehr Kopffreiheit
  - **Neuer Weg nach oben**: Die Leiter steht genau in der Mitte und endet bündig im Boden der Plattform. Oben ist nur ein rundes Loch, ringsum freie Fläche ohne Geländer; man kommt aus dem Boden heraus und kann von jeder Seite wieder hinunter
  - An den Streben der Galerie läuft man nicht mehr hindurch
  - Im Fahrerstuhl sieht man die eigenen **Arme und Beine**, die Hände liegen an den beiden Steuerhebeln
  - Die zwei schwarzen Linien vor der Scheibe (ein Scheibenwischer) sind weg
- **Wimpern und Haarübergang (0.83.0)**:
  - Die Figur hat jetzt **richtige Wimpern**, oben und unten; sie gehen beim Blinzeln, Lächeln und bei allen Gesichtsreglern mit
  - **Echter Übergang bei den Haaren**: Haut, feine Stoppeln, kurze Haare, lange Haare. An Seiten und Nacken werden die Haare nach oben Stück für Stück länger, auch der Ansatz an der Stirn ist weich. Gilt für alle Frisuren und jede Haarfarbe
  - Locken sind runder, „Raspelkurz“ besteht aus echten kurzen Haaren statt nur aus aufgemalten Punkten, bei „Mittellang“ und „Nach hinten“ sind die Seiten über den Ohren gefüllt
  - Neue Vorschaubilder in der Charakter-App
- **Alter Drehkran und Leitern (0.82.0)**:
  - **Neuer Weg nach oben**: Die Treppe läuft jetzt außen im Gitterturm herum, die Mitte ist frei. Von der Galerie führt eine Leiter genau durch die Drehachse und eine runde Luke hinauf. Sie steht auch dann richtig, wenn sich der Kran später dreht. Die alte Leiter an der Seite ist weg, alle Geländer sind geschlossen
  - **Fahrerkabine zum Hineingehen** (2,6 × 2,2 m) mit großen Scheiben, Stuhl, Steuerhebeln, Anzeigen, Funkgerät und Kleinkram. „Hinsetzen“ antippen, umsehen, Ansicht wechseln, aufstehen
  - **Maschinenhaus zum Hineingehen**, innen so groß wie außen und ohne Laden: Motor, Getriebe und Seiltrommel, kleiner Stromerzeuger, Schaltschrank, Werkbank mit Schraubendrehern und Steckschlüsseln, rostige Zahnräder
  - **Türen zum Öffnen und Schließen**, mit Geräusch
  - Bedienen, Reparieren und Drehen kommen erst mit der Mission
  - **Bügel an allen Leitern** nur noch etwa halb so tief und rund 65 cm hoch. Man kann nicht mehr darin stehen, hinunter geht es mit der Taste „Leiter“
  - **Gras** wächst nicht mehr durch den Holzboden am Eingang der Seebrücke und auch sonst durch keinen festen Boden
- **Schwimmen, Turbo, Tacho (0.81.1)**:
  - **Schwimmen etwa 25 % schneller**, Brust und Kraulen, die Züge sind passend flotter
  - **Turbopfeifen entfernt**. Das kurze „Pschhh“ beim Gaswegnehmen bleibt
  - **Tacho zeigt die Hälfte**: aus 100 km/h werden 50 km/h, alles fährt genauso schnell wie vorher. Gilt überall gleich (Autos, Schneemobil, Pistenraupe, Ski, Flugzeuge, Autohaus, Werkstatt, Statistik, Erfolge, Meldungen). Die Werkstatt zeigt jetzt 0–50 und 0–100 km/h. **Ältere Einträge hier nennen noch die alten, doppelt so hohen Zahlen**
- **Neues Wasser (0.81.0)**:
  - **Meer** türkis und klar am Strand, tiefblau weiter draußen; **Hafen** dunkel und trüb; **Fluss** dunkelgrün
  - **Wellen je nach Wetter**: bei Sonne sanft, bei Wind und Regen höher und dunkler, bei Sturm rau. Schwimmer und Segelboote gehen mit
  - **Brandung**, nasser Sand mit Schaumresten, tanzendes Lichtmuster am Grund
  - **Ringe und Schaum** beim Schwimmen und Platschen, **Kielwasser** hinter fahrenden Booten
  - **Unter Wasser schauen**: beim Schwimmen die Kamera ganz nach unten ziehen. Blaugrünes Wasser mit Lichtstrahlen, gedämpfter Ton
  - Neue Einstellung **Grafik → Details → „Wasser“**: Einfach / Schön / Ultra (mit echtem Spiegelbild)
- **Oper und Lichterketten (0.80.3)**: Das Bühnenhaus der Oper ragt nicht mehr auf die Kreuzung, seine hinteren Ecken sind abgeschrägt und der Gehweg davor ist frei. Die Lichterketten in der Innenstadt hängen jetzt mit Wandhaken direkt an den Häusern
- **Kleine Runde nach dem iPad-Test (0.80.1/0.80.2)**:
  - **Riesenrad**: Die Gondeltür und die Pforte am Podest sind jetzt **Schiebetüren**. Die Tür läuft außen um die Gondel herum, die Pforte auf einer Schiene am Geländer entlang – nichts schwingt mehr ins Geländer. Die grünen und goldenen Zierringe am Rad sind rund und geschlossen
  - **Laternen bei Regen und Nebel**: Der Schein streut weiter in den Dunst, ist direkt an der Lampe aber nicht mehr grell weiß. Bei klarer Nacht bleibt alles wie vorher
  - **Handy (0.80.2)**: Von allein kommen gar keine Nachrichten mehr, alle alten sind gelöscht. Erst mit Aufträgen, Missionen, Leveln und Autoangeboten meldet sich wieder jemand
- **Nachtstimmung (0.80.0)** – die Nacht ist komplett neu beleuchtet:
  - **Farben**: Die Nacht war überall gleichmäßig lila. Jetzt ist der Himmel dunkelblau, die Schatten sind kühl, und Laternen und Fenster leuchten warm und golden
  - **Echtes Licht**: Rund 1000 Laternen, dazu Schaufenster, Hauseingänge, Hafenmasten, Tankstelle, Diner, Flugplatz und das Skidorf mit seiner Tanne werfen Licht auf Gehwege, Hauswände, Bäume, Autos und Personen. Auch der Verkehr leuchtet jetzt: Scheinwerfer hellen die Straße auf, Rücklichter färben den Boden rot, beim Bremsen kräftiger. Wird eine Laterne umgefahren, geht ihr Licht aus
  - **Lichtmuster aus Blender**: Schatten des Laternenmasts, Streben der alten Laternen, Fensterkreuze der Läden und die Lichtkegel sind einmal genau berechnet und liegen als kleines Bild (11 KB) im Spiel
  - **Lichtschein** um Laternen, Ampeln, Scheinwerfer und Rücklichter; **Lichtkegel** unter Laternen und vor Autos bei Regen, Schneefall und Nebel
  - **Nasse Straßen**: Laternen, Ampeln und Autos spiegeln sich als lange, leicht zitternde Streifen auf dem Asphalt, in Pfützen klarer
  - **Zebrastreifen und Gehwege** leuchten nachts nicht mehr von selbst
  - **Wetter**: Nachts regnet es etwas öfter, und die Straßen bleiben danach länger nass (rund fünf statt zwei Minuten)
  - Neue Einstellung **Grafik → Details → „Nachtlicht“**: Aus / Schön / Ultra. Am Tag kostet sie nichts
- **Nur was man sieht (0.79.0)** – weniger Arbeit für die Grafikkarte bei gleichem Bild:
  - Was **ganz hinter Häusern, Hallen, Tanks oder Containern** liegt, wird nicht mehr gezeichnet: Gebäude, Bäume, Laternen, Autos und Möbel dahinter. Kommt etwas hinter einer Ecke hervor, ist es im selben Bild da
  - Die großen **Kacheln von Stadt und Hafen** sind in 1930 kleine Portionen geteilt. Ist nur eine Ecke im Bild, wird auch nur diese gezeichnet
  - **Schatten** bleiben. Weggelassen werden nur Schatten, die im Bild gar nicht zu sehen wären
  - Ampellichter und Laternenköpfe der ganzen Stadt sowie die Skilifte hinter dem Dunst wurden bisher immer mitgezeichnet, jetzt nur noch in Sichtweite
  - Gemessen: in der Stadt im Schnitt 861.000 → 394.000 Dreiecke je Bild und 317 → 193 Zeichenaufrufe, am Hafen 1.062.000 → 459.000 und 260 → 171. Im freien Umland und am Berg ändert sich wenig, dort steht kaum etwas im Weg
  - Neuer Schalter **Grafik → Details → „Verdecktes weglassen“** (An/Aus) zum Vergleichen mit dem FPS-Zähler
- **Weiche Landung (0.78.4)** – Der Fallschaden zu Fuß ist halbiert. Bis etwa 3 m passiert weiterhin nichts, tödlich wird es mit voller Gesundheit erst ab rund 16 m statt vorher gut 10 m. Stürze beim Skifahren sind unverändert
- **Krantreppe (0.78.3)** – Aufgang zu den beiden Containerbrücken:
  - Vor der untersten Stufe steht kein Pfeiler mehr. Die vorderen Pfeiler stehen seitlich neben den Läufen, die Absätze liegen auf Kragarmen mit Streben und sind am Kranbein befestigt
  - Alle Pfeiler enden unter dem obersten Absatz ihrer Seite, nichts ragt mehr darüber hinaus; unten haben sie Fußplatten mit Schrauben
  - Das Schild „Hafengelände“ steht auf eigenen Pfosten neben dem Antritt, ist aus Blech und von hinten sichtbar. Die zwei Schilder am Zaun der Terminalzufahrt ebenso; das Schild „Kasse“ am Riesenrad steckte in der Wand und ist jetzt zu sehen
- **Sparsamer Start (0.78.2)** – Abbrüche beim Laden auf dem Handy:
  - Das Spiel braucht **beim Laden rund 45 % weniger Arbeitsspeicher** (gemessen: Spitze gut 770 statt 1370 MB). Vorher war das für das iPhone zu viel: Safari brach ab, lud von vorn (der Balken sprang zurück) und zeigte am Ende „wiederholt ein Problem aufgetreten“. Die Welt sieht genau gleich aus
  - Auch **im laufenden Spiel** werden etwa 140 MB weniger belegt
  - Der **Ladebalken** kann nicht mehr zurückspringen und bewegt sich auch, während gebaut wird
  - **Handy beim Laden drehen**: Das Ladebild passt sich gleich an, statt halb stehen zu bleiben
  - Bricht ein Start trotzdem ab, steht beim nächsten Mal unten rechts, bei wie viel Prozent es war
- **Kaikante (0.78.1)** – vier Punkte aus deinen Screenshots:
  - An der **Kaikante** sinkt man nicht mehr ein: Man steht jetzt überall bis an den gelben Rand auf dem Beton
  - Die **Leiter**, die durch die Treppe zum Bootssteg ging, steht jetzt links daneben
  - Die **Poller** am Nordkai schweben nicht mehr. Auch Leitern, Rettungsringe und die gelbe Kante folgen dort dem leicht schrägen Boden
  - **Blumenkübel** mitten auf der Hafenzufahrt entfernt
  - An einem Stück des Nordkais fiel man durch das Wasser auf den Grund und kam durch die Mauer zurück: Dort schwimmt man jetzt, und die Leiter lässt sich benutzen
- **Fehler aus dem Handy-Test (0.78.0)** – elf Punkte aus deinen Screenshots:
  - **Große Karte nicht mehr schwarz** nach dem Laden: Das Handy wirft bei wenig Speicher fertige Kartenbilder weg. Die Karte prüft das jetzt beim Öffnen und baut fehlende Teile sofort neu auf
  - **Riesenrad ohne Ruckeln**: Kamera und Gondel bewegen sich im selben Bild; außerdem fährt es **50 % schneller**, auch auf ×2 und ×4 (eine Runde dauert normal knapp zwei Minuten statt fast drei)
  - **Erst Gelände, dann Objekte**: Der Boden reicht jetzt immer weiter als Bäume, Häuser, Straßen und Laternen. In der Ferne schwebt nichts mehr
  - Hinweis **„Hochziehen“ / „Leiter“ mit Pfeil** beim Schwimmen entfernt (Hochziehen und Leitern gehen wie bisher)
  - **Treppen im Sprint**: Man fällt nicht mehr hindurch, wenn das Spiel kurz langsamer läuft – gilt für alle Treppen
  - **Café auf dem Steg**: Die Zierleiste läuft nicht mehr quer durch die offenen Türen, Fußmatte und Läufer überschneiden sich nicht mehr
  - **Einfahrten am Villenhügel** neu gebaut: Betonplatten mit Pflasterstreifen und Randsteinen vom Tor bis genau an den Gehweg, auch in Kurven und am Hang. Wo es daneben hinuntergeht, stehen Mauer und Brüstung. Laternen und Palmen stehen nicht mehr davor
  - **Panoramastraße**: Keine Wiese mehr, die durch den Asphalt schaut, und die Fahrbahn ist zum Fahren glatter
  - Meldung **„Auto brennt! Schnell aussteigen“** entfernt; ein brennendes Auto explodiert 5 Sekunden früher (nach 15 statt 20)
  - **Flussbrücken**: Die Mauern waren vorne offen und hohl. Jetzt endet jede Brüstung an einem gemauerten Pfeiler, und die Ufergeländer reichen ohne Lücke bis dorthin
  - **Brücke am Hafen**: Das Geländer ragt nicht mehr auf den Platz. Es endet an der Kaikante und läuft dort ein kurzes Stück um die Ecke – überall mit Kollision
- **Neues Menü (0.77.0)** – das Einstellungsmenü ist komplett neu aufgebaut: schwarz mit weißer Schrift, breit statt hochkant (auf dem iPad quer etwa 84 % des Bildschirms)
  - **Reiter** Start, Spiel, Grafik, Steuerung, Ton & Anzeige: es ist immer nur der Inhalt des gewählten Reiters zu sehen, keine lange Liste mehr
  - **Start** öffnet sich immer zuerst: Schnellzugriff auf Tageszeit, Wetter, Grafikstufe und Ton, unten ohne Scrollen „Weiterspielen“ und „Spiel neu starten“
  - Erklärungen und Leistungsangaben stecken hinter dem kleinen „i“ neben jeder Option
  - **Grafikstufen** Niedrig und Mittel sparen mehr als vorher (Auflösung, Sichtweite, Verkehr, Fußgänger, Mittel auch bei den Effekten); gemessen gegenüber „Hoch“: Mittel etwa 25–35 %, Niedrig etwa 60–65 % weniger Grafikzeit. Ultra unverändert mit 1000 m Sichtweite
- **Leben am Steg (0.76.0)** – die Seebrücke ist jetzt richtig belebt
  - **An den Buden** bedienen Verkäufer, davor wird gegessen, getrunken, geplaudert, fotografiert und auf Dosen geworfen
  - **Im Café** arbeiten zwei Leute hinter der Theke, eine Bedienung trägt das Tablett auf die Terrasse, Gäste sitzen an den Tischen, nachmittags und abends spielt jemand Klavier
  - **Auf dem Steg**: Drehorgelspieler mit eigenem Walzer, Luftballons, jemand malt das Riesenrad, Spaziergänger, ein Paar und ein Jogger; drei Angler auf dem Angelsteg
  - **Am Riesenrad**: Kasse, Aufsicht, Warteschlange und Fahrgäste in jeder zweiten bis dritten Gondel. Für dich hält immer eine freie
  - **Sechs Fernrohre** am Geländer: davorstellen und „Durchschauen“ antippen, wischen zum Umsehen, zwei Finger zum Zoomen
  - **Autos** sind weiter erlaubt: Wer im Weg steht, springt rechtzeitig zur Seite und kommt danach zurück. Fällt ein Schuss, ducken sich alle oder laufen weg
  - Alles hat seine Uhrzeit: morgens kommen die Angler, tagsüber und abends ist viel los, nachts ist es leer. Bei Regen wird es leerer, unter den Dächern geht der Betrieb weiter
  - Neue Geräusche: Stimmengewirr, Drehorgel, Klavier, Tassen, scheppernde Dosen und Möwen
  - **Flüssiger im ganzen Spiel**: Leute, die weiter als 15 m weg sind, brauchen nur noch ein Viertel der Rechenlast; am Hafen sind das bis zu 25 % weniger Dreiecke im Bild
- **Buden und Café (0.75.0)** – auf der Seebrücke gibt es jetzt etwas zu essen und zu sehen
  - **Sechs Buden** am Budenplatz: Zuckerwatte, Eis, Popcorn, Limonade, Dosenwerfen und Andenken. Jede hat gestreifte Wände, Markise, Leuchtschild mit Birnen, eigene Waren in der Auslage und eine große Figur auf dem Dach
  - **Essen und Trinken**: davorstellen und auf die Taste tippen – das Leben ist wieder voll, und die Figur freut sich
  - **Café „Möwenblick“** am Ende der Seebrücke, durch zwei offene Türen begehbar: lange Theke mit Kaffeemaschine, Kuchenvitrine und Barhockern, zehn Tische, rote Sitzbank, Klavier, Bilder und ein Leuchter aus einem Steuerrad
  - **Terrasse zum Meer** mit Markise, Sonnenschirmen und Blumenkästen; Autos kommen dort nicht hinauf
  - Außen weiße Bretter, grüne Läden, Kletterrosen und ein Türmchen, dessen Uhren nachts leuchten; abends scheint warmes Licht aus den Fenstern
  - Stehtische mit Schirmen und eine Fotowand mit Löchern für die Köpfe
- **Riesenrad zum Mitfahren (0.74.0)** – das neue Wahrzeichen am Ende der Seebrücke
  - **Rund 60 m hoch**, mit 24 bunten, nummerierten Gondeln, gestreiften Dächern, Speichen, Gitterstützen und Antriebsrädern, die sich wirklich mitdrehen
  - **Mitfahren**: die Treppe zum Podest hoch, an der Pforte „Einsteigen“. Das Rad hält an, die Tür geht auf, die Figur setzt sich hinein. Ganz oben bleibt es kurz stehen
  - **Unterwegs**: ANSICHT wechselt zwischen außen und dem Blick aus der Gondel, dazu TEMPO (1× / 2× / 4×) und ÜBERSPRINGEN. Unten kann man aussteigen oder sitzen bleiben
  - **Nachts** leuchten Hunderte Birnen am Rad in vier wechselnden Lichtspielen, das sieht man bis weit in die Stadt
  - Podest mit Eingangsschild, Kassenhäuschen, Preistafel, Warteschlange, Steuerstand, Motorhaus und Blumenkästen
  - Statistik zählt die Fahrten, dazu ein neuer Erfolg „Ganz oben“
- **Seebrücke (0.73.0)** – der Steg mit dem Riesenrad ist neu gebaut, im Stil alter Seebäder
  - **190 m lang**, die Plattform am Ende ist gut doppelt so groß (64 × 60 m). Auf halber Strecke liegt ein **Budenplatz**
  - **Eingangsbogen** mit zwei Türmchen, Kupferdächern, Fahnen und Glühbirnen; das Schild leuchtet nachts
  - **Echte Holzbohlen**, eine Fahrspur in der Mitte, weißes Geländer mit goldenen Kugeln, Laternen mit drei Glaskugeln, **Lichterketten** über dem ganzen Steg
  - **Unterbau zum Anschauen**: Pfähle, Balken und Streben, unten vom Wasser dunkel; man kann darunter hindurchschwimmen
  - **Treppen zum Strand** auf beiden Seiten, ein **Angelsteg** dicht über dem Wasser und drei Leitern aus dem Wasser
  - Autos kommen weiter durch den Bogen hinauf, jetzt über eine sanfte Rampe. Die Seebrücke ist auch auf der Karte zu sehen
- **Aufgeräumt (0.72.0)** – Fehler, die auf den iPad-Bildern zu sehen waren
  - Autos werden an Kaikanten und Ufermauern nicht mehr in den Himmel geschleudert: Sie prallen an der Mauer ab.
  - Am Villenhügel steckt kein Auto mehr halb im Gehweg. Der Rand hat jetzt eine Stützmauer und trägt überall.
  - Angerempelte Autos bleiben nicht mehr quer stehen: Nach ein paar Sekunden fahren sie in einem Bogen auf ihre Spur zurück. Totalschäden bleiben stehen.
  - Keine Palmen mehr auf der Strandpromenade, die einzelne Laterne am Tanklager steht am Rand statt in der Fahrspur, der Tanklaster steht mit allen Rädern auf dem Boden, niemand versinkt mehr im Nordkai.
  - Die Promenade endet an der Flussmündung mit einer Mauer, einem Geländer und Felsbrocken statt wie eine Rutsche im Wasser.
  - Spalt zwischen Brücke und Kai geschlossen, keine doppelten Wasserflächen und hellen Vierecke mehr.
  - Rund 70 kleine Löcher am Bordstein in der ganzen Stadt geschlossen.
  - Bei Regen und Nebel gibt es von oben keine weißen Punkte und Splitter mehr (Laternenlicht und Pfützen).
  - 29 Laternen am Hafen und in den Hügeln beleuchten nachts jetzt wirklich den Boden; die großen Lichtmasten werfen keinen Schatten mehr, solange sie leuchten.

- **Boote zum Betreten (0.71.0)**
  - Alle Boote im Fischereihafen neu und viel detaillierter: Kutter mit Netztrommel, Krabbenkutter mit hochgestellten Netzen, Yacht mit Festdach, Schlauchboot, Motorboot, Segelboot und Ruderboot; verschiedene Farben und Namen
  - Leiter an der Kaimauer neben jedem Kutter, sie endet auf dem Deck; aus dem Wasser klettert man über die Bordwand oder durch die offene Pforte
  - Steuerhaus der Kutter zum Hineingehen, die Kamera bleibt mit drin; durch die Fenster sieht man Steuerrad, Bildschirme und Sitz
  - Fischer flicken Netze, fegen das Deck, sortieren den Fang und stehen am Steuer; ein Gast sitzt auf der Yacht
  - Nachts Licht im Steuerhaus und Positionslichter (rot, grün, weiß), bei Sturm schaukeln die Boote stärker
  - Kamera: unten an einer Kaimauer bleibt sie vor der Mauer und springt nicht mehr oben auf den Kai
  - Sparsam: volles Modell nur in der Nähe, Schatten vom einfachen Modell, Boote außerhalb des Bilds werden nicht gezeichnet
  - Fehler behoben: in der Ecke des Fischereibeckens (Westseite) fehlte ein Streifen Wasser, dort sank man auf den Grund

- **Containerheber bei der Arbeit (0.70.0)**
  - Komplett neues Modell: Zwillingsreifen, Laufbleche mit Geländer und Stufen, Motorhaube, Gegengewicht, Schläuche, zwei Hubzylinder, ausfahrbarer Arm und Greifrahmen mit Verriegelungen
  - Kabine mit Sitz, Lenkrad, Bildschirmen und Fahrer; er sieht nach oben, wenn die Last hoch hängt
  - Arbeitet von 6 bis 21:30 Uhr: greift einen Container, hebt ihn, fährt zurück und stellt ihn woanders ab, auch oben auf den Stapel und über die vordere Reihe hinweg
  - Wartet und hupt, wenn jemand im Weg steht; Motorgeräusch, Rückfahrpiepen, Klacken der Verriegelung, Rundumleuchte und nachts Scheinwerfer
  - Schutzdach der Gabelstapler höher, damit der Helm des Fahrers auch beim Umdrehen darunter bleibt
- **Lastwagen und Gabelstapler (0.69.0)**
  - Tanklastzug neu: amerikanische Bauart mit langer Haube, großem Chromgrill, freistehenden Kotflügeln, Luftfiltern, Hörnern, zwei Auspuffrohren mit Hitzeschutz und Schlafkabine; polierter Tankauflieger mit Laufsteg, Domdeckeln, Leiter und Armaturen
  - Unter der Containerbrücke steht jetzt ein normaler Sattelzug mit hohem Fahrerhaus, Dachspoiler, Innenraum mit Sitzen und Liege, Luftleitungen und Containerauflieger mit drei Achsen
  - Gabelstapler neu, zwei Arten: offen mit Schutzdach und Gasflasche (Lagerhalle), geschlossene Kabine mit Türen, Wischer und Auspuff (Kai). Hubmast mit Ketten, Rollen, Schläuchen und Zylindern, der sich beladen nach hinten neigt; lenkende Hinterräder, drehendes Lenkrad
  - Der Fahrer sitzt auf dem Sitz, Kopf unter dem Dach, Hände am Lenkrad, beim Heben am Hebel
  - Lack, Chrom, Gummi und Glas spiegeln unterschiedlich, Lampen leuchten nachts; weiter weg eine einfachere Fassung
- **Hafenzufahrt, Steg und mehr Bilder pro Sekunde (0.68.0)**
  - Die Straße brach an der Nordwestecke des Hafens einfach ab. Dort liegt jetzt ein neues Stück Kai mit einer richtigen Zufahrt von der Strandpromenade, Grünstreifen, Schild, Parkplätzen und durchgehender gelber Kaikante
  - Aus dem Wasser auf Stege, Boote und flache Kanten hochziehen: dagegen schwimmen oder Springen drücken. Der Pfeil im Wasser zeigt „Hochziehen“ oder „Leiter“, je nachdem, was näher ist
  - Deutlich weniger Arbeit für die Grafik, vor allem auf iPad und iPhone, bei gleichem Bild: Figuren unterbrechen das Zeichnen nicht mehr, die Schattenkarte braucht nur noch ein Viertel des Speichers und ein Viertel der Abfragen, die Modelle haben etwa ein Drittel weniger Eckpunkte
  - iPads mit der Anzeige „Mehr Fläche“ rechnen nur noch so viele Bildpunkte, wie das Display wirklich hat (etwa 25 % weniger)
  - Neue Einstellung „Auflösung anpassen“ (an): Ruckelt es länger, wird dort kurz etwas gröber gerechnet, sonst immer volle Auflösung

- **Großer Hafen, Teil 3: Leben und Feinschliff (0.67.0)**
  - 20 neue Arbeitsplätze und Wege: Lagerhalle, Drehkran, Mittelpier, Tanklager und Strandweg
  - Zweiter fahrender Gabelstapler in der Lagerhalle, hält für dich und dein Auto an
  - Nachts rote Warnlichter an Kränen und Tanks, Lampen an der Tanktreppe, Rundgang durch die Halle
  - Pumpen im Tanklager brummen leise
  - Behoben: alle Rohre, Geländer und Masten am Hafen zeigten ihre Innenseite und sehen jetzt rund und glänzend aus; getragene Fischkisten waren schwarz

- **Großer Hafen, Teil 2 (0.66.0)**
  - Alter Drehkran auf dem Mittelpier, begehbar bis zum Maschinenhaus, mit Gitterausleger, Haken und Stückgut ringsum
  - Tanklager mit Wendeltreppe, Steg, Pumpen, Rohrbrücke, Verladearmen und Tanklaster
  - Die mittlere Halle ist jetzt offen und zum Durchfahren: Regale, Laderampe, Büro, Auflieger
  - Die Rampe von der Hafenstraße zur Halle ist kürzer, damit die Halle eben steht; der Greifstapler gibt die Quergasse frei

- **Großer Hafen, Teil 1 (0.65.0)**
  - Gut 60 % mehr Fläche nach Süden und Osten; die Stadt bleibt unverändert
  - **Zwei getrennte Becken:** Containerschiff, Kräne und Containerlager liegen jetzt im Süden an einem eigenen, längeren Pier, die Fischer haben ihr Becken im Norden für sich. Dazwischen ein neuer Mittelpier
  - Asphaltflächen mit Markierungen, Flicken und Rissen, neuer Grünstreifen, neue Terminaleinfahrt am Ende des Südrings
  - Südufer mit Dünen, Gras, Lattenzaun, Steinwurf, Strandgut und Strandweg
  - Arbeiter, Möwen, Geräusche, Lichter und Karte sind mit umgezogen
- **Klettern und Zäune (0.64.0)**
  - **Zweimal Springen = hochklettern**, im ganzen Spiel bis etwa 3 m Höhe, mit eigener Bewegung: Hände hoch, greifen, Füße an die Wand, aufstützen, Knie hoch, aufstehen
  - **Drahtzäune, Gittertore und Schranken** reißen ab, wenn man mit dem Auto dagegenfährt (ab etwa 11 km/h), mit Klappern und Nachscheppern; einzelne Pfosten knicken um. Nach einer Weile stehen sie wieder, wenn man weg ist
  - Neuer Zaun mit drei Toren am Flugplatz zwischen Straße und Vorfeld (eins steht offen)
  - **Behoben:** bunte Punkte auf dem Boden im Licht der Laternen (nur auf iPhone und iPad)
- **Hafen, Teil 5: Leben (0.63.0)**
  - Menschen mit festen Aufgaben, passender Kleidung (Ölzeug, Schürze, Warnweste, Schutzhelm) und Werkzeug in der Hand; morgens Fischer, tagsüber Markt, abends nur noch Imbiss und Terminal, nachts Pförtner und Wachmann; bei Regen bleiben die Gäste weg
  - Fahrender Gabelstapler mit Fahrer, Rückfahrpiepser, Rundumleuchte und Scheinwerfern
  - Möwen am Boden, auf Pollern und Pfählen und in der Luft
  - Wer erschrickt, läuft weg, aber nicht mehr ins Hafenbecken, und kehrt danach an seinen Platz zurück; auf dem Schiff und in Kabinen ducken sich die Leute
  - Eigene Geräusche für den Hafen, Meeresrauschen an Küste und Fluss
  - Positionslichter auf den Molenköpfen, kräftigerer Leuchtturmstrahl, Lichtflecken von Taschenlampe und Stapler
- **Hafen, Teil 4: Fischereihafen (0.62.0)**
  - Tor am Anfang des Piers, begehbare Fischhalle, Fischmarkt mit Ständen für Fisch, Krabben, Räucherfisch, Obst und Blumen, Sitzplätze unter Schirmen
  - Imbiss „Krabben-Kajüte“: davorstellen und „Fischbrötchen essen“ – das Leben ist wieder voll
  - Leuchtturm von innen: Wendeltreppe, Laternenraum, Rundgang mit Geländer
  - Bootssteg im Hafenbecken mit Treppe vom Kai, Motorbooten, Jollen, Ruderbooten und Badeleiter; neue Fischkutter
  - Vom Steg oder von einem Boot springt die Figur nicht mehr von selbst auf die hohe Kaimauer
- **Hafen, Teil 3: Frachtschiff (0.61.0)**
  - Das Schiff ist komplett neu: runder Rumpf mit ausfallendem Bug, Schanzkleid, Rostläufern, Anker, Namen und Reederei, drei Ladeluken mit gestapelten Containern, Rettungsboot, Schornstein, Mast und Festmacherleinen
  - Begehbar über den Landgang: ganzes Deck, Vordeck und Heck, Außentreppen bis zur Brücke
  - Kommandobrücke innen mit Pult, Steuerrad, zwei Stühlen, Bildschirmen, Kartentisch, Funkschrank und Rundumblick, nachts beleuchtet
  - Kamera fährt an Containern, Schiffswänden und Terminal-Fahrzeugen nicht mehr durch die Wand
  - Unter Treppengeländern kann man jetzt durchgehen, ohne an der Luft hängen zu bleiben
- **Hafen, Teil 2: Kräne und Containerterminal (0.60.0)**
  - Beide Containerkräne neu gebaut und begehbar: Treppenturm, Laufsteg am ganzen Ausleger, Kabine mit Sitz, Steuerknüppeln, Bildschirmen und Glasboden. Schritte klingen dort nach Metall
  - Terminal mit Einfahrt, Pförtnerhaus, Schranken, Zaun, Stellplatznummern und freien Gassen zum Durchfahren
  - Greifstapler, Zugmaschine mit Auflieger, Gabelstapler, Paletten, Fässer, Leitkegel und 24 m hohe Lichtmasten, die nachts den Platz beleuchten
  - Container tragen Namen und Nummern von fünf erfundenen Reedereien
  - Der Lichtstrahl des Leuchtturms läuft weich aus statt als harte helle Fläche
- **Hafen, Teil 1: Kaimauer, Boden und Leitern (0.59.0)**
  - **Leitern statt Zauberei**: Bisher zog sich die Figur an jeder noch so hohen Mauer von allein hinauf. Jetzt gibt es 24 echte Leitern (12 im Hafen, 12 in den Kaimauern am Fluss) mit gelben Haltegriffen. Die Figur greift abwechselnd mit Hand und Fuß auf jede Sprosse, steigt oben über die Kante, klettert auch wieder hinunter und kann abspringen. Dazu leises Metall bei jedem Tritt. Flache Ufer und Kanten bis gut einen Meter gehen weiter ohne Leiter
  - **Wegweiser im Wasser**: Beim Schwimmen zeigt ein kleiner Pfeil Richtung und Entfernung zur nächsten Leiter; vor einer hohen Mauer wird er orange
  - **Kaimauer** aus Schalbeton mit Rissen, Rostfahnen, Algen und Seepocken an der Wasserkante, dazu Kopfbalken mit gelber Kante, Abflussrohre, Meterzahlen, alte Reifen an Ketten, große Fendertafeln am Umschlagpier und Reibehölzer am Fischerpier
  - **Boden**: große Betonplatten mit Fugen, Rissen, Ölflecken und Reifenspuren, Kranschienen mit Prellböcken, Schlitzrinnen, gelbe Sicherheitslinien, Aufschriften „KAI 1–3“; der Fischerpier ist gepflastert
  - **Poller, Rettungsringe und Schilder** neu gebaut, **Container** mit echtem Wellblech, Türen, Verschlussstangen und Rost
- **Richtig schwimmen (0.58.0)**: Im Stehen tritt die Figur Wasser (kreisende Beine, Hände rudern, Kopf bleibt oben). Normal schwimmt sie echtes Brustschwimmen mit Froschbeinschlag, Gleiten und Auftauchen zum Atmen. Mit Sprint krault sie: der Körper rollt, der Ellbogen geht hoch, die Beine schlagen, geatmet wird bei jedem zweiten Zug zur Seite. Das Tempo passt zu den Zügen, dazu Spritzer, Schaum und leises Plätschern
- **Neue Laufbewegung (0.57.0)**: Gehen, Joggen, Rennen und Sprinten sind komplett neu. Die Füße stehen beim Auftreten wirklich fest am Boden (kein Rutschen mehr), rollen über Ferse und Ballen ab, Hüfte, Schultern, Arme und Kopf schwingen natürlich mit. Im Stehen verlagert die Figur ihr Gewicht und atmet, sie lehnt sich beim Beschleunigen, Bremsen und in Kurven, springt ab und federt Landungen in den Knien ab. An Schrägen, Bordsteinen und Stufen passen sich die Füße an, und Hemd oder Jacke rutschen beim Rennen glatt über den Oberschenkel
- **Halsansatz (0.56.1)**: Kopf und Hals gehen jetzt bei jeder Gesichts- und Körperform und jedem Hautton ohne Kante und ohne Farbunterschied ineinander über
- **Charakter-App (0.56.0)**: Im Handy gibt es die neue App **Charakter**, mit der du deine Figur kostenlos gestaltest
  - Frisur und Haarfarbe, Bart, Hautton, Augenfarbe, Gesichtsform und Körperbau – jede Änderung ist sofort an der Figur zu sehen und wird gespeichert
  - **Zufall** würfelt ein Aussehen, **Zurück** nimmt Schritte zurück, **Original** stellt die Startfigur wieder her
  - Neben dem Handy: ziehen = drehen, zwei Finger (PC: Mausrad) = Zoom
  - Nebenbei verbessert: echter Schnurrbart, keine hellen Pünktchen mehr an Hals und Armen, Schuhe stechen nicht mehr durch den Hosensaum
- **Neue Figur (0.55.0)**: Die Spielfigur ist komplett neu und deutlich realistischer – Körper, Gesicht, Haare und Kleidung mit viel mehr Details
  - Sechs Outfits im Kleiderschrank der Wohnung; das Start-Outfit ist „Lässig“
  - Hände schließen sich um Waffen, Skistöcke, Lenkrad und Lenker und liegen im Lift auf den Oberschenkeln
  - Ernster Blick als Standard, Lächeln beim Essen, bei Erfolgen und beim Umziehen; die Figur blinzelt
  - Neue Skischuhe; Fotohaltungen überarbeitet (Arme richtig verschränkt, Hände in den Hüften, Handy in der Hand)
  - Passanten bekommen die neue Körperform in einem späteren Update
- **Ton am iPad (0.54.1)**: Das Spiel ist auch im Stummmodus zu hören (abschaltbar), und ein nach App-Wechsel oder Anruf hängender Ton startet beim nächsten Tippen neu
- **Vollkasko & Schutz (0.54.0)**: neuer Bereich „Schutz“ in der Werkstatt
  - **Vollkasko** einmal kaufen, danach jedes zerstörte Auto kostenlos im Fahrzeug-Menü ersetzen lassen
  - **Karosserieschutz** (Verstärkt, Rallye, Panzerung): bis zu 65 % weniger Schaden, kleinere Dellen, Teile halten länger
  - Das Fahrzeug-Menü zeigt Versicherung und Schutz an; die Mechaniker haben passende neue Sätze
- **Schaltung & Sound (0.53.0)**:
  - **Längere Gänge**: Zweiter und dritter Gang halten etwa doppelt so lang wie bisher, auch bei Launch Control. Die Zeiten von 0 auf 100 bleiben fast gleich
  - **Früher runterschalten** mit hörbarem Zwischengas, dazu eigene Getriebe je Auto mit spürbarem Schaltruck
  - **Motorsound tiefer und mächtiger**; ein Begrenzer am Ausgang verhindert Übersteuern bei voller Lautstärke
  - **Werkstatt, neuer Bereich „Klang“**: Auspuffanlage (Serie, Sport, Rennanlage) und Pops-&-Bangs-Software (Ohne, Dezent, Sport, Brachial), jederzeit kostenlos wieder zu entfernen. **Probehören** lässt den Motor in der Halle mit der gewählten Kombination aufheulen, bevor man kauft
  - **Flammen aus dem Auspuff** ab Stufe Sport (selten) bzw. Brachial; Brachial knallt auch am Launch-Begrenzer
  - **Turbo hörbar**: Pfeifen mit dem Ladedruck, Abblasen beim Gaswegnehmen und Schalten, der größte Turbo flattert
- **Weniger kahle Wände (0.52.2)**: Seitenwände, die über das Nachbarhaus ragen, haben jetzt kleine Fenster, Lüftungen und
  Regenrohre; Giebel haben Dachbodenfenster. Nachts leuchten die Fenster mit.
- **Schwarze Häuser behoben (0.52.1)**: Wirft das iPhone beim App-Wechsel den Grafikspeicher weg, malt das Spiel
  Fassaden und Umgebungslicht danach neu. Beim Start und bei jeder Rückkehr prüft es, ob die Bilder da sind;
  fehlen sie trotzdem, zeichnet es einfache Wände mit Fenstern statt schwarzer Flächen.
- **Neue Werkstätten (0.52.0)**: Die drei Werkstätten sind komplett neu, innen und außen:
  - **Neuer Ablauf**: Rolltor zu, langsam ranfahren, das Auto fährt von selbst hinein. Die Kamera bleibt draußen, bis das Bild kurz schwarz wird, dann steht man in der Halle. Raus geht es vorwärts mit eigener Szene
  - **Drei große Hallen** mit eigenem Stil und vielen Details (Werkzeugwände, Motorständer, Reifenregale, Felgenwand, Büro mit Treppe, Kleinflugzeug, Ofen, Sofa mit Teppich, schlafender Hund …) statt der einfachen Garagen
  - **Drei Mechaniker** – Mira, Graham und Earl – mit eigener englischer Stimme und Untertiteln. Sie winken, laufen durch die Halle, arbeiten am Auto und sagen je nach Lage etwas anderes
  - **Umbau-Szene** mit Hebebühne, Schlagschrauber, Funken oder Sprühnebel; das Auto verändert sich mitten in der Szene. Tippen überspringt
  - **Außen**: eigene Fassade, eigenes Schild und eigenes Rolltor je Werkstatt, nachts beleuchtet; neue Geräusche (Rolltor, Hebebühne, Schrauber, Radio in der Halle)
  - Die Hallen werden beim Heranfahren in kleinen Schritten vorbereitet, damit nichts ruckelt; von innen wird die Stadt nicht mitgezeichnet. Auf iPhone und iPad noch nicht getestet
- **Aufgeräumt (0.51.1)**: Der Code der alten Stadt ist komplett entfernt (rund 1.400 Zeilen weniger), Aussehen und Verhalten sind gleich geblieben. Behoben: Auf der Karte und Minimap war die Panoramastraße nicht mit der Stadt verbunden.
- **Neue Stadt (0.51.0)**: Das alte, quadratische Straßenraster ist weg. Die Stadt wurde komplett neu geplant und gebaut:
  - **Straßennetz**: 48 Straßen mit Kurven, Alleen, Ringen und Gassen statt Schachbrett, dazu eine Ringstraße um den Sternplatz; Ampeln stehen nur an großen Kreuzungen. Es geht spürbar bergauf und bergab – vom Hafen auf Meereshöhe bis zum Nordhang (gut 20 m) und weiter auf den Villenhügel (rund 80 m)
  - **Viertel** mit eigenen Baustilen, Höhen und Straßenbildern: Hochhausviertel mit sechs verschiedenen Turmformen (bis 190 m), Innenstadt, **Altstadt** mit Gassen, Kopfsteinpflaster und Ziegeldächern, Weststadt, Fabrikviertel mit Backsteinlofts, **Hafen**, Strandviertel mit runden Ecken und Balkonbändern, Wohnhäuser am Nordhang
  - **Villenhügel**: Die Panoramastraße schlängelt sich nach oben, vorbei an 14 Villen in vier Stilen mit Pool, Garage, Hecken und befahrbarer Einfahrt. Oben gibt es einen Aussichtsplatz mit Fernrohren und Blick über die ganze Stadt und eine Sternwarte
  - **Fluss** mit Kaimauern, Treppen, Uferwegen und Brücken; **Küste** mit Stadtstrand, Strandbars, Seebrücke, Riesenrad, Leuchtturm und Hafen mit Kränen, Containern und Schiffen. Im Meer und im Fluss kann man schwimmen
  - **Besondere Orte**: Sternplatz, Rathaus, Oper, Stadtkirche und Marktplatz in der Altstadt, Klinik, Stadion, Stadtpark mit See. Sie erscheinen mit Symbol auf der großen Karte, sobald man dort war
  - **Hausecken passen zusammen**: je nach Haus sieht man durch beide Fenster **denselben Raum**, die Ecke ist abgeschrägt mit Ladeneingang, oder sie ist gemauert
  - **Nur noch 29 kleine Läden** in der ganzen Stadt, mit unbeleuchtetem Schild und passender Auslage (Fahrräder im „Radwerk“, Pizzaöfen in der „Trattoria Tornado“). Keine flackernden Leuchtreklamen mehr
  - Verkehr, Navi, Ampeln, Fußgänger, kleine Szenen, Adventsschmuck, Minimap und große Karte arbeiten mit dem neuen Straßennetz. Werkstatt, Waffenläden und die eigene Wohnung stehen an neuen Plätzen in der Stadt
  - **Alte Spielstände** bleiben gültig: Geld, Autos und Karte bleiben, Spawnpunkt und abgestellte Autos rutschen auf einen freien Platz
  - **Leistung**: ähnlich viel zu zeichnen wie vorher (460.000–800.000 statt 640.000–1.000.000 Dreiecke je Bild), dafür mehr Zeichenaufrufe (210–345 statt 160–225) und rund 130 MB mehr Speicher; Rechenzeit je Bild unverändert. Gemessen ohne Grafikkarte, auf iPhone und iPad noch nicht geprüft
  - Neue Bilder im Ladebildschirm
- **Korrektur (0.50.1)**: Der Reiter „Leistung“ im Werkstatt-Menü öffnet sich wieder (stürzte seit den Optik-Upgrades ab).
- **Jets überarbeitet (0.50.0)**:
  - Neue Form beider Privatjets: Die Nase ist länger, läuft spitz zu und liegt vorne tief, die Frontscheibe hat Rahmen wie bei echten Jets. Die Haut um die Fenster spiegelt jetzt glatt.
  - Behoben: Trennwände, Schränke und Cockpitboden schauten aus dem Rumpf heraus. Der ganze Innenraum ist jetzt nach dem Rumpf geschnitten.
  - **Einsteigen mit Animation**: Die Tür ist gleichzeitig die Treppe (goldene Stufenkanten und Handläufe). Lucas geht hin, eine geschlossene Treppe fährt erst herunter, er steigt hoch und bückt sich durch die Tür, die Treppe klappt hoch, kurze Schwarzblende, dann die Außenansicht. **Aussteigen läuft umgekehrt.** Der Aktionsknopf („Überspringen“, E) kürzt beides ab. Am Kleinflugzeug gibt es nur die kurze Schwarzblende.
- **„Mehr Leben“ ist komplett (0.44.0 bis 0.49.0)** – Leistungsvergleich mit dem Stand davor (0.43.0), gemessen an 15 festen Orten, inklusive Adventsschmuck:
  - 25 % weniger Zeichenaufrufe (3484 → 2621) und 40 % weniger Dreiecke (15,2 → 9,1 Mio.)
  - Bildzeit im Schnitt 8 % kürzer (Stadt −7 bis −10 %, Vorstadt −13 %, Skidorf unverändert), Rechenzeit je Bild unverändert
  - Dauerlauf über 12 Spielminuten durch alle Gebiete: Speicher bleibt stabil, keine Fehler
  - Gemessen ohne Grafikkarte im Software-Modus; auf iPhone und iPad noch nicht geprüft
- **Handy & Feste (0.49.0)** – siebter Teil von „Mehr Leben“:
  - **Handy** (Knopf oben rechts, PC: **H**): Nachrichten, Kamera, Fotos, Statistik, Erfolge, Wetter, Kalender, Karte, Fahrzeuge und (seit 0.56.0) Charakter. Das Spiel ist dabei pausiert.
  - **Nachrichten** (seit 0.80.2 still): Von allein schreibt niemand mehr. Später kommen Aufträge und Missionen, neue Level und seltene Autoangebote übers Handy. Was in der Stadt passiert, läuft als Zeile im Fernseher der Wohnung
  - **Statistik**: gefahrene, geflogene und gelaufene Strecke, Höchsttempo mit Ort, weitester Sprung, längster Drift und vieles mehr – bleibt gespeichert.
  - **38 Erfolge** mit Geldprämien, zwei davon geheim.
  - **Fotomodus** (im Handy unter „Kamera“, PC: **O**): Das Spiel steht still, die Kamera fliegt frei. 10 Filter, Zoom, Neigung, Helligkeit, Vignette, Uhrzeit, Kino- und Sofortbild-Rahmen, 8 Haltungen für die Figur. Fotos lassen sich sichern oder teilen; die letzten 12 liegen im Handy, eins kann Hintergrundbild werden.
  - **Eigene Fotos in der Wohnung**: Die drei neuesten hängen dort eingerahmt an der Wand.
  - **Feste nach Datum**: Vom 1. Dezember bis 6. Januar leuchten im Skidorf Lichterketten an allen Häusern und über der Straße, dazu ein geschmückter Baum mit Geschenken, Schneemänner und drei Marktstände (Glühpunsch und Lebkuchen geben Leben zurück). Auch in der Innenstadt hängen Lichterketten.
  - **Feuerwerk**: An Silvester und Neujahr steigt um Mitternacht (Spielzeit) nach einem Countdown ein Feuerwerk mit sieben Formen und Finale. In den Einstellungen („Feste“) oder im Kalender lässt sich beides auch außer der Reihe einschalten oder ganz abschalten.
  - **Leistung**: Gemessen kein Unterschied in der Stadt; im geschmückten Skidorf 2–6 % mehr Bildzeit und 4–8 zusätzliche Zeichenaufrufe, ohne Schmuck kein Unterschied zu vorher.
- **Wetter (0.48.0)** – sechster Teil von „Mehr Leben“:
  - **Wechselndes Wetter**: Sonne, Wolken, Nieselregen, Regen, Gewitter und Nebel lösen sich alle paar Minuten ab – überwiegend bleibt es schön. Im Skigebiet läuft das Wetter eigenständig: leichter Schneefall, Schneefall oder Schneesturm mit schlechter Sicht. In den Einstellungen („Wetter“) abschaltbar oder fest wählbar: Klar, Wechselnd, Regen, Unwetter, Nebel.
  - **Himmel und Licht** ziehen mit: graue Wolkendecke, weiches Licht, Dunst; bei Unwetter gehen Scheinwerfer und Laternen schon tagsüber an. Nach dem Regen steht bei tiefer Sonne manchmal ein **Regenbogen** am Himmel.
  - **Nasse Straßen**: Asphalt und Gehwege werden dunkler und glänzen, in Senken stehen Pfützen mit Tropfenkringeln, schnelle Autos ziehen Gischt hinter sich her. Nass ist es etwas rutschiger, danach trocknet es langsam ab.
  - **Gewitter** mit sichtbaren Blitzen; der Donner kommt je nach Entfernung später.
  - **Passanten** spannen Schirme auf oder eilen ohne Schirm weiter, nasse Bänke bleiben leer, unter Dächern, Brücken und im Wartehäuschen bleibt es trocken.
  - Das Symbol neben der Uhr und die Wetterkarte im Fernseher zeigen das aktuelle Wetter.
  - **Leistung**: ein einziges Teilchenfeld, das die Grafikkarte bewegt. Gemessen: abgeschaltet kein Unterschied zu vorher, bei Unwetter 1–6 % mehr Bildzeit.
- **Tagesablauf (0.47.0)** – fünfter Teil von „Mehr Leben“:
  - **Berufsverkehr und ruhige Nächte**: Morgens und am späten Nachmittag sind mehr Autos und Fußgänger unterwegs, mittags etwas weniger, nachts sind die Straßen fast leer. Neue tauchen nur außer Sicht auf.
  - **Passanten mit etwas zu tun**: Sie sitzen auf Bänken, warten an einer der 14 neuen Bushaltestellen (Glashäuschen, Fahrplan, beleuchtete Plakate, gelbe Busbucht), unterhalten sich zu zweit oder schauen aufs Handy. Wer erschrickt, springt auf und läuft weg.
  - **Kleine Szenen am Straßenrand**: Der Lieferwagen vom „Paket-Käfer“ lädt aus, ein Auto steht mit Warnblinker, Dampf und Warndreieck am Rand, oder die Polizei kontrolliert mit Blaulicht. Den Streifenwagen kann man nehmen – das Blaulicht fährt mit.
  - **Skigebiet bei Nacht**: Die Lifte stehen nachts still und laufen für dich an, sobald du an eine Station kommst. Vier Pistenraupen fahren mit Scheinwerfern und Drehlicht über die Pisten; sie halten an, wenn jemand im Weg steht, und man kann in jede einsteigen.
  - **Linienflugzeug**: Alle paar Minuten landet am Flugplatz ein Passagierflugzeug, rollt zurück und startet wieder. Ist die Bahn belegt, startet es durch; steht jemand auf dem Rollweg, wartet es. Hoch am Himmel ziehen Flugzeuge mit Kondensstreifen vorbei.
- **Wind und Vögel (0.46.0)** – vierter Teil von „Mehr Leben“:
  - **Wind**: Bäume, Palmen, Tannen und Gras wiegen sich gemeinsam in Böen, die man auch hört. Fahnen vor den Hochhäusern, am Terminal, im Skidorf und auf dem Gipfel wehen mit; der Windsack am Flugplatz zeigt die Richtung.
  - **Vogelschwärme** kreisen tagsüber über Stadt, Fluss und Bergen, am Abend verschwinden sie.
  - **Tauben** sitzen und picken auf Plätzen und Gehwegen. Kommt man (oder ein Auto) zu nah, flattern sie hörbar auf und landen später wieder.
  - **Kaminrauch** über den Häusern im Skidorf – abends und nachts kräftiger –, **Schneefahnen** an den Graten und **Atemwolken** bei Figuren in der Kälte.
- **Lebendige Fenster und Geräusche (0.45.0)** – zweiter und dritter Teil von „Mehr Leben“:
  - **Echte Tiefe in den Fenstern**: Hinter den Scheiben der Häuser liegen Wohnzimmer, Büros, Küchen und Läden mit Möbeln, Vorhängen und Lampen, die sich beim Vorbeigehen perspektivisch verschieben – ganz ohne zusätzliche Bauteile.
  - **Licht nach Uhrzeit**: Abends gehen die Fenster nach und nach an, manche flackern vom Fernseher, nach Mitternacht sind die meisten dunkel, frühmorgens leuchten einzelne wieder. In Büros brennt spät nur noch stockwerkweise Licht (Putzkolonne).
  - **Läden mit Öffnungszeiten**: 27 erfundene Geschäfte mit passender Auslage; nachts fahren die Rollläden herunter („Geschlossen“). (Seit 0.51.0 nur noch wenige Läden, ohne Leuchtschilder.)
  - **Warnlichter** blinken rot auf Hochhäusern, Funkturm, Tower, Windrädern und Liftstützen.
  - **Umgebungsgeräusche** (eigener Regler in den Einstellungen): Stadtrauschen mit Berufsverkehr, ferne Hupen und Sirenen, vorbeifahrende Autos, Vögel am Morgen, Grillen und Eule in der Nacht, Wind am Berg, Windräder und Lifte, Mittags- und Abendläuten der Kapelle, Musik im Diner und in den Hütten, Durchsage-Gong im Terminal, Kaminknistern, Klavier, Kaffeemaschine und Dusche in der Wohnung, Schritte je nach Untergrund (Pflaster, Wiese, Schnee, Zimmer). Drinnen klingt alles von draußen dumpf.
- **Eigene Wohnung und leichtere Innenräume (0.44.0)** – erster Teil des Updates „Mehr Leben“:
  - **Skyline Residenz**: Penthouse mitten in der Stadt (auf der Karte mit violettem Hochhaus-Symbol). Vor dem Eingang „Wohnung: nach oben“ tippen – kurze Blende, dann steht man oben. Wohnzimmer mit Sofaecke, Kamin und Fernseher, Flügel, Teleskop, Esstisch, Küche mit Insel, Schreibtisch, Bücherregal, Autovitrine, Schlafzimmer und Bad
  - **Zum Benutzen**: Schlafen (Zeit vergeht, Leben voll), Kleiderschrank mit 6 Outfits (bleibt gespeichert), Fernseher mit 5 Kanälen, Lichtschalter, Espresso, Kühlschrank, Dusche, Sofa und Sessel, spielbares Klavier und Teleskop mit Zoom über die Stadt (seit 0.84.0 alles mit Animation)
  - **Fensterblick** ist ein Bild der echten Stadt aus dieser Höhe, passend zu Uhrzeit und Himmel; Lampen, Kamin und Fernseher beleuchten den Raum
  - **Innenräume in Stufen**: Einrichtung wird erst beim Annähern geladen (auf mehrere Bilder verteilt) und beim Weggehen wieder freigegeben. Drinnen wird nur gezeichnet, was man durch Fenster und Türen wirklich sieht
  - **Leistung**: Bäume, Palmen, Laternen und Straßenmöbel werden nur noch gezeichnet, wenn sie im Bild sind, in der Ferne vereinfacht. Zusammen mit den Innenräumen im Schnitt rund 40 % weniger Dreiecke pro Bild (draußen 27–38 %, drinnen 30–62 %)
- **Skifahren (0.43.0)**:
  - **Ski kaufen** im begehbaren **Sporthaus Firngrat** am Dorfplatz: drei Modelle – Bergfink 78 (Allround, 1.500 $), Twister Park (Freestyle, 4.500 $), Steilblitz RS (Race, 6.500 $). Gehören einem dauerhaft, bleiben nach dem Neuladen erhalten
  - **Anschnallen über das Waffenrad**: im Skigebiet stehen die gekauften Ski im Rad (auch ohne Waffen), wählen = auf dem Schnee angeschnallt; im Stand „Ski ab“
  - **Fahren** mit zwei großen Tasten LINKS / RECHTS: halten = carven, nach außen ziehen = schärfer, beide = bremsen, hoch wischen = springen, runter ziehen = Hocke. Eigene Ski-Physik, läuft bei 30 und 60 Bildern gleich, auf allen 7 Pisten von oben bis unten
  - **Funpark**: Drehungen, Salti, Grabs, Halfpipe, Boxen und Rails, saubere / wacklige Landung oder Sturz (nachsichtig, nach knapp 2 s wieder auf Ski). Punkte, beste Runde und bester Sprung werden gespeichert
  - **Kamera, Spuren, Schneestaub und Ski-Ton** (Fahrtwind, Kantenkratzen, Landung)
  - **Gesamttest**: Lenken spricht auch auf welligem Gelände sofort an (kleine Hüpfer über Bodenwellen drehen die Ski nicht mehr zurück)
  - **Lifte mit Ski**: Sessel und Schlepplift mit angeschnallten Ski, oben fährt man direkt weiter; Gondel ohne Ski. Die Figur trägt im Lift die eigenen Ski statt roter Platzhalter. Die Pistenraupe an der Sessel-Bergstation steht nicht mehr im Ausstieg
  - Details oben unter „Skigebiet → Skifahren“

- **Werkstatt-Tuning (0.42.0)**:
  - **Rolltore an den Werkstätten**: Langsam aufs Tor zufahren – es rollt in einer Animation hoch, das Auto fährt von selbst hinein, die Kamera folgt durchs Tor, dahinter schließt es sich. Beim Rausfahren geht es wieder auf, das Auto setzt rückwärts hinaus und schwenkt auf die Straße. Neu: eine dritte Werkstatt mit Rolltor an der **Tankstelle**
  - **Werkstatt-Menü**: zuerst „Reparieren · $…“ (nur wenn beschädigt, Preis nach Schaden), danach die Upgrades – bei geklauten Autos stattdessen „Verkaufen“. Die kostenlose Reparatur durch kurzes Anhalten und der Verkaufen-Knopf oben im Bild sind weg
  - **Leistung**: Motor, Turbo (mit BOOST-Anzeige am Tacho), Bremsen, Reifen & Fahrwerk in je drei Stufen. Beispiel Valtora Fiamma, alles auf Stufe 3: 0–200 in 3,8 statt 5,3 s, Bremsweg aus 150 km/h 11,6 statt 15,2 m. Bessere Reifen haften auch auf Schnee besser
  - **Optik**, sofort am Auto zu sehen: Lackart (Glanz, Metallic, Matt, Perleffekt), Dach in Zweitfarbe, 5 Felgendesigns in 7 Farben, drei Spoiler, Tieferlegung, getönte Scheiben, Neon-Unterbodenbeleuchtung (nachts kräftig)

- **Spawnpunkt, Lift-Kamera und Nachlade-Fehler (0.41.0)**:
  - **Spawnpunkt auf der Karte**: Auf der großen Karte eine Stelle antippen – es erscheint eine kleine Auswahl **„Ziel hierhin“** (Navi wie bisher) oder **„Spawnpunkt hier“**. Spawnpunkte gehen nur an Stellen, die man schon erkundet hat (sonst ist der Knopf grau: „Noch nicht erkundet“). Dort beginnt ab dann jedes Spiel. Solange man keinen eigenen gesetzt hat, ist das **Skidorf** (Dorfplatz, Blick zu Kapelle und Liften) der Spawnpunkt – auch beim ersten Start. Der Spawnpunkt ist ein gelbes Haus-Symbol auf großer Karte und Minimap; antippen → „Spawnpunkt entfernen“ (zurück zum Skidorf). Er bleibt nach dem Neuladen gespeichert. Liegt die Stelle im Wasser, in einem Haus oder auf einer Brücke, spawnt man am nächsten freien Platz am Boden daneben
  - **Wiedereinstieg nach dem Tod**: „Zufällig“ ist weg, dafür gibt es **„Spawnpunkt“** (darunter steht der Ort). Auswahl jetzt Stadt · Unfallort · Spawnpunkt, ebenso in den Einstellungen („Wiedereinstieg nach dem Tod“); wer dort „Zufällig“ eingestellt hatte, hat jetzt „Spawnpunkt“
  - **Lift-Kamera**: Während der Fahrt kann man jetzt auf dem **ganzen Bildschirm** wischen, um sich umzusehen (vorher nur rechts – wo jetzt TEMPO und ÜBERSPRINGEN liegen). Mit **zwei Fingern** zoomen (auseinander = näher heran, zusammen = weiter weg; am PC Mausrad), der Zoom bleibt für die nächste Fahrt. Standardmäßig etwas weiter weg (Gondel 9,5 statt 6,8 m, Sessel/Schlepplift 7,5 statt 5,6 m), und die Kamera schaut auf die **Mitte der Kabine bzw. des Sessels** statt auf die Figur – auch von der Seite ist die Gondel mittig. Sie fährt fest mit, hängt also auch bei 4× und 8× nicht mehr hinterher (Abweichung bei 8× unter 2 % der Bildbreite)
  - **Fehler behoben: „Nachladen“ lud das ganze Spiel neu**: Der Waffen-Knopf „Nachladen“ und der Menüpunkt „Neu laden“ hatten dieselbe interne Kennung. Dadurch hing „Neu laden“ am Waffenknopf – manuelles Nachladen startete die Seite neu – und der Menüpunkt tat nichts. Jetzt lädt der Waffenknopf nur die Waffe nach, und „Neu laden“ im Menü lädt das Spiel neu

- **Lift-Feinschliff und stärkere Bremsen (0.40.0)**:
  - **Lift-TEMPO 8×**: Der TEMPO-Knopf schaltet jetzt 1× → 2× → 4× → 8× → 1×. Gondel-Bergfahrt bei 8× ca. 15 s
  - **Bremsen 50 % stärker**: Autos bremsen um die Hälfte kräftiger (aus 100 km/h ca. 0,9 s und 8 m bis zum Stand statt 1,3 s und 12 m; aus 200 km/h 1,8 s statt 2,7 s). Schneemobil und Pistenraupe ebenfalls 50 % stärker. Rückwärtsfahren und Handbremse unverändert
  - **Schilder an Ein- und Ausgang der Lifte**: hingen auf Kopfhöhe frei in der Luft und waren von hinten unsichtbar. Jetzt: Rahmen aus zwei Pfosten und Querträger über dem Durchgang, das Schild hängt an zwei Stangen darunter (ca. 2,8–3,4 m hoch), mit Platte und Rand, von beiden Seiten lesbar. Am Schlepplift stecken die Schilder höher auf ihrem Pfosten, ebenfalls mit Platte
  - **Kein harter Seilknick mehr**: Kurz vor der Gondel-Bergstation stieg das Seil nach einer Geländekante plötzlich mit 47° an und lief danach fast waagerecht weiter (Knick 44° an einer Stütze). Die Stützen werden jetzt nachträglich ausgeglichen (vorherige höher, die an der Kante niedriger) und an der Kante kommt eine Stütze dazu: steilstes Stück jetzt 35°, stärkster Knick 15°. Die Sesselbahn ist ebenfalls gleichmäßiger (stärkster Knick 7° statt 18°). Der Schlepplift bleibt, wie er ist (das Seil muss dort auf Bügelhöhe bleiben)
  - **Natürliche Sitzhaltung** in Gondel und Sessel: Hände auf den Oberschenkeln, Oberkörper leicht nach vorn, statt nach vorn ausgestreckter Arme

- **iPad-Vollbild, zweiter Anlauf (0.39.1)**: Der Balken unten in der iPad-App war mit 0.39.0 noch da. Ursache ist ein bekannter Fehler in iOS/iPadOS 26 (WebKit-Bug 301108): Eine Home-Bildschirm-App mit durchsichtiger Statusleiste bekommt ein Fenster, das um die Höhe der Statusleiste zu kurz ist, und unterhalb davon zeichnet iOS gar nichts – das größere Spielbild aus 0.39.0 konnte deshalb nicht helfen. Neu: Die Seite selbst ist in der App so hoch wie der ganze Bildschirm; dann vergrößert iOS das Fenster etwa eine Sekunde nach dem Start auf den vollen Bildschirm. Ganz unten im Pause-Menü (unter der Versionsnummer) steht in der App jetzt „Bild … · Bildschirm …“ – fehlt etwas, steht dort, wie viel

- **iPad-Vollbild, schnellere Lifte und neue Schneefahrzeuge (0.39.0)**:
  - **iPad/iPhone-App ganz im Vollbild** (erster Versuch, hat auf dem Gerät nicht gewirkt – siehe 0.39.1): Als App vom Home-Bildschirm gestartet, blieb unten ein dunkler Balken. Das Spiel maß die Lücke und verlängerte Bild, Steuerung und Menüs nach unten
  - **Lifte doppelt so schnell**: Strecke und Stationen laufen im Grundtempo doppelt so schnell, das Einsteigen unten bleibt langsamer als die Fahrt. TEMPO 2× und 4× gibt es weiterhin obendrauf (4× = 8-fach so schnell wie bis 0.38.0). Gondel-Bergfahrt ca. 1,5 min bei 1× (vorher 3 min), ca. 25 s bei 4×; Sesselbahn ca. 1 min, Schlepplift ca. 30 s. Am Schlepplift wartet die Figur kurz in der Spur, falls der nächste Bügel noch nicht da ist
  - **Schneemobile in drei Bauformen** (gleich schnell, bis 240 km/h):
    - **„Vektor 600 R“ (Sport, Rot und Gelb)**: flach und kantig, kurzes Windschild, Rennstreifen, LED-Scheinwerfer, Heckbügel
    - **„Gipfel 850“ (Mountain, Hellgrün)**: lange, hohe Raupe für Tiefschnee, schmalere Spur, Haltebügel am Lenker, Tunneltasche, orange Sicherheitsfahne; etwas wendiger
    - **„Fernweh LX“ (Touring, Blau)**: hohes Windschild mit Spiegeln, Doppelsitz mit Rückenlehne und Haltegriffen, Gepäckbox, Chromleiste; etwas ruhiger in Kurven
    - Alle mit Querlenkern und Federbeinen (Schraubenfedern), gewölbten Kufen mit Stahlschiene und Griff, Trittbrettern aus Gitter mit Fußschlaufen, Laufrädern in der Raupe, Handschützern, Daumengas und Bremshebel, Display in der Konsole
  - **Pistenraupe detaillierter**: vier Laufräder je Seite (Doppelreifen mit Alufelgen), Leitrad vorne, Antriebsrad mit Zähnen, gewölbtes Räumschild mit angewinkelten Seitenflügeln, Schneidkante, Markierungsstäben und Hydraulik; Motorhaube mit Lüftungsgittern, Auspuff, Ansaugrohr und gelben Haltegriffen; Kabine mit Lichtleiste, zwei Rundumleuchten, Spiegeln, Scheibenwischern, Trittstufe, Sitz, Lenkrad und Bildschirmen; Fräse mit Finisher-Kamm
  - **Seilwinde auf der Pistenraupe** (ohne Funktion): Drehkranz mit Seiltrommel hinter der Kabine, der Ausleger liegt wie im echten Betrieb nach vorne über die Kabine auf einer Auflage, mit Seilrollen, Seil, Warnstreifen und Haken an der Spitze. Die Raupe ist damit ca. 3,8 m hoch und passt weiter durch das Garagentor

- **Lift-Tempo und schnellere Schneefahrzeuge (0.38.0)**:
  - **Lift schneller oder überspringen**: Etwa 2 s nach der Abfahrt erscheinen unten rechts zwei Knöpfe (Gondel, Sesselbahn, Schlepplift)
    - **TEMPO**: jedes Antippen schaltet weiter, 1× → 2× → 4× → 1×. Der ganze Lift läuft schneller (alle Kabinen hängen am selben Seil). Bergfahrt mit der Gondel: ca. 3 min bei 1×, 48 s bei 4× (seit 0.39.0: ca. 1,5 min bzw. 25 s). 2× und 4× sind gold markiert
    - **ÜBERSPRINGEN**: Das Bild blendet kurz ab, die Fahrt springt bis kurz vor die Ankunft, das Bild blendet wieder auf – man sieht die Station kommen und steigt ganz normal aus
    - Nach dem Aussteigen läuft der Lift wieder in normalem Tempo
  - **Schneemobil doppelt so schnell**: bis ca. 240 km/h statt 120 km/h, beschleunigt doppelt so stark (0–100 km/h in ca. 1,4 s statt 3,7 s). Bei hohem Tempo lenkt es ruhiger, bei mittlerem Tempo so wendig wie bisher. Achtung: Ein Aufprall ist auf dem Schneemobil weiterhin ab etwa 95 km/h tödlich („Mittel“)
  - **Pistenraupe doppelt so schnell**: bis ca. 70 km/h statt 35 km/h, beschleunigt doppelt so stark, bremst kräftiger; dreht bei Höchsttempo etwas langsamer als im Stand
- **Zwei neue Privatjets (0.37.0)** – ersetzen die beiden „Zenit 9“ auf dem Vorfeld, beide dunkel metallic mit Gold (frei erfundene Modelle):
  - **„Aurex Empyra 12“** (Stellplatz Nord): großer Langstreckenjet, 21 m lang, 17 m Spannweite, schwarzer Klarlack mit goldenen Zierstreifen, acht ovale Fenster je Seite mit Goldrahmen, hochgezogene Winglets mit Goldspitzen, T-Leitwerk mit Goldband, Triebwerke mit Chromlippe und Goldring. Ruhig und etwas träge, Höchsttempo ca. 800 km/h
  - **„Aurex Velura S“** (Stellplatz Süd): sportlicher Midsize-Jet, 17 m lang, graphitfarben mit Gold, spitzere Nase, fünf Fenster je Seite. Kräftiger, wendiger, rollt schneller ein, Höchsttempo ca. 830 km/h, Start nach ca. 85 m
  - **Luxus-Kabine**: Clubsessel aus hellem Leder um Tische aus Nussholz, Sofa mit Goldkissen, Bordküche mit Marmorplatte, Sideboard mit Bildschirm, Holzschotts mit Goldkanten, Teppich mit Läufer, Lichtband an der Decke. Die Fenster sind echte Öffnungen mit getöntem Glas – von außen sieht man hinein, nachts leuchtet die Kabine
  - **Cockpit**: Ledersitze, Steuerhörner, Instrumentenbrett mit vier Bildschirmen, Blendschutz, Mittelkonsole mit Schubhebeln; große, weit herumgezogene Frontscheibe für gute Sicht in der Cockpitansicht
  - **Geparkt**: Tür offen, Treppe ausgeklappt – eingestiegen wird an der Treppe. Fliegt man los, schließt die Tür; nach dem Aussteigen laufen die Triebwerke aus und die Treppe klappt wieder aus
  - Kollisionskästen, Aufsetzpunkte und Kamera passen zur neuen Größe; die Stellplatz-Markierungen auch
- **Mehr Flugleistung (0.36.0)**:
  - Doppelter Schub für Kleinflugzeug und Jet: Bei halbem Gas fliegen sie so wie früher bei Vollgas, bei Vollgas mit doppeltem Schub
  - Höchsttempo: Kleinflugzeug ca. 300 → 375 km/h, Jet ca. 570 → 800 km/h. Steigflug: Kleinflugzeug bis ca. 25°, Jet bis ca. 40° (vorher ca. 8° bzw. 13°)
  - Kürzere Starts: Kleinflugzeug ca. 50 m statt 100 m, Jet ca. 100 m statt 230 m
  - **Kein Strömungsabriss mehr beim losgelassenen Steigflug**: Wird es dabei zu langsam, senkt sich die Nase von selbst. Vorher hielt das Flugzeug bis zu 11° Steigwinkel, das Kleinflugzeug schaffte aber nur ca. 8° – es wurde immer langsamer bis zum Abriss
  - **Kurven straffer**: Bei hohem Tempo erreichte das Höhenruder nur etwa die Hälfte der gewollten Last, das Flugzeug kurvte träge und sackte ab
  - Mit getretener Bremse bleibt das Flugzeug auch bei Vollgas stehen (Triebwerke vor dem Start hochfahren)
  - **Kartenrand**: Statt Countdown und Auseinanderbrechen erst „KEHRE UM!“, dann übernimmt der **Autopilot** (Gas weg, Luftbremsen, enge Kurve zur Kartenmitte) und gibt die Steuerung danach wieder ab. Der Abstand wächst mit dem Tempo. Über 950 m Höhe sinkt das Flugzeug losgelassen langsam wieder
- **Waffenläden (0.35.0)** – drei begehbare Läden mit Neonschild (frei erfundene Namen):
  - **„Kaliber“** im Strandviertel und **„Zielwerk“** in der Weststadt: dunkle Fassade, Gitter vor den Schaufenstern, rotes bzw. türkisfarbenes Neonschild mit Pistole und ein leuchtendes Ausleger-Schild an der Ecke
  - **„Jagdhaus Firnwald“** im Skidorf hinter Café und Bäckerei (Fußweg vom Parkplatz): Holzfassade, Fensterläden, Schnee auf dem Dach, grünes Neonschild
  - Drinnen: Theke mit Glasvitrine und Kasse, Lochwand mit allen Waffen, Munitionsregal, Gewehrständer, Auslage hinter den Schaufenstern. Nachts leuchten die Schilder
  - Auf **Minimap und großer Karte** mit eigenem Symbol (Legende „Waffenladen“); antippen setzt das Navi-Ziel
  - An der Theke **„Waffen kaufen“** öffnet das Kaufmenü (das Spiel pausiert): links alle Waffen mit Bild, Name und Preis, rechts Bild, Art, Beschreibung, Werte (Schaden, Feuerrate, Reichweite, Präzision, Magazin) und **Kaufen**. Reicht das Geld nicht, ist der Knopf grau und zeigt, wie viel fehlt
  - Eine gekaufte Waffe kommt mit vollem Magazin und ist gleich in der Hand. **Munition separat**: je Waffe eine Packung (z. B. 24 Schuss für 90 $) oder **Auffüllen** bis zur vollen Reserve
  - Käufe bleiben gespeichert (auch nach dem Neuladen und dem Tod)
  - Behoben: Mit Waffe in der Hand lag der Aktionsknopf (Einsteigen, Kaufen …) auf flachen Handys unter der Waffenanzeige; er sitzt jetzt links neben Nachladen und Zielen
- **Schießen (0.34.0)** – die Waffen lassen sich jetzt benutzen (kaufen kann man sie erst mit den Waffenläden im nächsten Update):
  - Die gewählte Waffe ist **in der Hand** zu sehen: entspannt gesenkt beim Gehen, beim Zielen im Anschlag. Pistole beidhändig, Gewehre mit der zweiten Hand am Handschutz; beim Nachladen greift die linke Hand ans Magazin
  - **Knöpfe rechts** (nur mit Waffe in der Hand): großer **Feuerknopf** (halten = Dauerfeuer bei MP und Sturmgewehr), **Zielen** (an/aus), **Nachladen**; beim Scharfschützengewehr zusätzlich **Zoom** (drei Stufen)
  - **Zielen**: Die Kamera rückt über die rechte Schulter, das Bild zoomt leicht hinein, man geht langsamer und die Figur dreht sich mit der Kamera. Fadenkreuz in der Mitte, das sich beim Laufen und Dauerfeuer aufweitet und rot wird, wenn es auf einen Passanten zeigt; Treffer- und Abschuss-Markierung
  - **Zielhilfe** (Menü → Steuerung → „Zielhilfe (Waffen)“): *Automatisch* – beim Zielen rastet das Fadenkreuz auf den nächsten Passanten in Blickrichtung ein, Wischen verschiebt den Zielpunkt fein, weites Wischen löst die Zielhilfe; auch aus der Hüfte trifft man nahe Ziele. *Manuell* – kein Einrasten, man zielt selbst
  - Den Finger auf dem Feuerknopf verschieben = **gleichzeitig zielen und schießen**
  - **Scharfschützengewehr**: Zielfernrohr mit Fadenkreuz und drei Zoomstufen, ohne Zielhilfe
  - **Munition**: Magazin + Reserve unten links neben dem Geld (Antippen öffnet das Waffenrad), leeres Magazin wird automatisch nachgeladen
  - **Waffenrad**: alle eigenen Waffen und „Unbewaffnet“, mit Munitionsstand; während es offen ist, läuft das Spiel in Zeitlupe
  - **Effekte**: Mündungsfeuer mit kurzem Lichtblitz (nachts deutlich), ausgeworfene Hülsen (Schrotflinte: rote Patronen), Leuchtspuren, Rückstoß der Kamera
  - Im Fahrzeug und im Lift wird nicht geschossen, die Waffe ist dann weggesteckt. Schüsse lassen Passanten in der Umgebung fliehen
  - Waffen und Munition bleiben auch nach dem Tod erhalten
- **Wegpunkt und Navi (0.33.0)**:
  - Auf der großen Karte ein Ziel antippen (seit 0.41.0 erscheint dann eine Auswahl: „Ziel hierhin“ oder „Spawnpunkt hier“). Tippt man ein Symbol (Werkstatt, Autohaus, Tankstelle, Essen, Café, eigenes Auto) oder einen Ortsnamen an, wird genau dieses Ziel gewählt; sonst entsteht ein Wegpunkt an der Stelle.
  - Das Navi berechnet die kürzeste Route über Stadtstraßen und Landstraßen (inklusive Serpentinen). Liegt das Ziel abseits der Straßen, endet die Route mit einem geraden Stück dorthin.
  - Die Route erscheint als violette Linie auf der Minimap und der großen Karte. Der Wegpunkt ist ein Fähnchen; auf der Minimap sitzt er am Rand, wenn er weiter weg ist.
  - Unter dem Lebensbalken steht die Restentfernung. Oben in der großen Karte stehen Ziel und Entfernung, mit einem Knopf zum Entfernen; erneutes Antippen des Fähnchens entfernt es ebenfalls.
  - Weicht man von der Route ab, wird sie neu berechnet.
  - Am Ziel verschwindet der Wegpunkt von selbst („✓ Ziel erreicht“).
  - Doppeltippen zoomt weiterhin hinein.
- **Schneewälle zum Durchfahren (0.32.3)**: Fährt man mit Auto, Schneemobil oder Pistenraupe in einen Schneewall an der Dorfstraße, wird der Schnee zur Seite geschoben, statt dass das Fahrzeug darin verschwindet:
  - Der Wall wird unter dem Fahrzeug flachgedrückt, daneben türmt sich der Schnee etwas auf. Die Schneise bleibt sichtbar.
  - Schnee stiebt in Wölkchen und Brocken zur Seite.
  - Ein Auto wird dabei spürbar gebremst, eine Pistenraupe kaum.
  - Kostet kaum Rechenzeit (unter 0,01 ms pro Bild, nur in der Nähe der Wälle), deshalb gibt es keinen Schalter in den Einstellungen.
- **Fehlerbehebungen (0.32.2)**:
  - Bergauf fährt das Auto jetzt gleichmäßig. Vorher hinkte es bis zu 20 cm hinter dem steigenden Boden her (steckte in der Fahrbahn) und schnellte dann ruckartig hoch.
  - Pistenraupe und Schneemobil: Die Kette ist jetzt auch oben sichtbar und wirkt nicht mehr, als würde sie im Schnee versinken. Ihre Flächen zeigten nach innen, deshalb sah man nur die Innenseite des unteren Trums.
- **Fehlerbehebungen (0.32.1)**:
  - Schneemobil: Die Kufen und der Lenker schlagen jetzt in die Richtung ein, in die man lenkt.
  - Kein Flackern mehr an Funkturm, Werkstatt und Terminal am Flughafen, auch nicht aus großer Entfernung (z. B. vom Aussichtspunkt). Die Außenverkleidung ersetzt jetzt die Wandfläche dahinter, statt wenige Zentimeter davor zu liegen.
  - Kein Flackern mehr an der Decke der Pistenraupen-Halle und an den Seitenblechen des Räumschilds.
- **Treffer-System (0.32.0)** – Grundlage für Waffen (Bedienung, Läden und Waffe in der Hand folgen in den nächsten Updates):
  - Fünf Waffen mit eigenen Werten (frei erfundene Modelle): Pistole „Corva P9“, Maschinenpistole „Rask K20“, Sturmgewehr „Valkor S22“, Schrotflinte „Grimm 12“, Scharfschützengewehr „Ostrin LR9“ – je mit Magazin und Reserve-Munition; gekaufte Waffen und Munition werden gespeichert und bleiben auch nach dem Tod
  - Kugeln treffen Passanten, Autos, Gebäude, Bäume, Masten, Gelände und Wasser (mit Staub, Splittern, Funken bzw. Spritzern am Einschlag); Baumkronen lassen sie durch
  - **Passanten** haben Lebenspunkte: Kopftreffer zählen dreifach, Beine weniger; getroffen zucken und taumeln sie und laufen in Panik davon, schwere Treffer werfen sie um, tödliche lassen sie zusammensacken (dezentes Blut). Wer in der Nähe ist, flieht ebenfalls. Tote bleiben eine Weile liegen und werden sofort durch neue Passanten (außer Sicht) ersetzt
  - **Autos**: Scheiben springen und zerbrechen, Reifen werden platt, genug Treffer setzen das Auto in Brand
  - Straftaten werden bereits mitgezählt – Grundlage für ein späteres Fahndungslevel (noch keine Polizei)
- **Abstürze und Grenzen (0.31.0)**:
  - In der Luft zerschellt das Flugzeug an **Gebäuden, Bäumen, Masten, Liftstützen, Liftseilen und anderen Flugzeugen** (Explosion, Trümmer, Rauch; der Todesbildschirm nennt den Grund, z. B. „In ein Liftseil geflogen“)
  - **Kartenrand und Höhengrenze** (ab 950 m): Warnung „KEHRE UM!“ mit Countdown – wer nicht umdreht, dessen Flugzeug bricht nach 7 s in der Luft auseinander (am äußersten Rand bzw. über 1150 m sofort). Seit 0.36.0 kehrt am Kartenrand stattdessen der Autopilot um
  - Zerstörte Flugzeuge stehen nach einer Weile wieder auf ihrem Platz; irgendwo abgestellte Flugzeuge kehren nach 2 Minuten zurück (jeweils nur, wenn man gerade nicht hinschaut)
  - Behoben: Nach dem Aussteigen blieb die Flug-Anzeige unten stehen
- **Fliegen (0.30.0)**: Die Flugzeuge auf dem Vorfeld lassen sich fliegen – sechs Kleinflugzeuge **„Vireon Lerche S4“** (Hochdecker mit Propeller) und zwei Privatjets **„Aurex Zenit 9“** (Triebwerke am Heck, T-Leitwerk; seit 0.37.0 ersetzt durch „Empyra 12“ und „Velura S“)
  - **Einsteigen** an der Tür, **Aussteigen** nur am Boden im Stillstand
  - **Steuerung**: linker Joystick nicken (zu sich ziehen = Nase hoch) und rollen, das Seitenruder arbeitet automatisch; rechts ein senkrechter **Gas-Schieber 0–100 %**, der seine Stellung hält; am Boden lenkt der Joystick das Bugrad, **Bremse** halten; **Fahrwerk** ein-/ausfahren (mit Animation); **Kamera** Verfolger/Cockpit
  - **Flugmodell**: Auftrieb wächst mit dem Tempo, Abheben erst ab der Mindestgeschwindigkeit (Kleinflugzeug ca. 100 m Startlauf bei 115 km/h, Jet ca. 230 m bei 200 km/h); Steigen kostet Tempo, Sinken bringt Tempo; losgelassen hält das Flugzeug seine Bahn und richtet die Flügel gerade, Schräglage bis ca. 70° (voller Ausschlag erlaubt eine Rolle)
  - **Strömungsabriss** bei zu wenig Tempo oder kräftigem Ziehen: Warnung „STALL“, die Nase fällt, das Flugzeug wackelt – Nase runter und Gas geben fängt es wieder
  - **Landen** nur mit ausgefahrenem Fahrwerk, mäßiger Sinkrate und fast geraden Flügeln. Bauchlandung, zu harte Landung, Aufsetzen mit der Tragfläche oder ein Flug ins Gelände enden mit Explosion, Trümmern und Rauch; man startet am Flughafen neu, das Wrack brennt aus und nach einer Weile steht ein neues Flugzeug auf dem Platz
  - **Anzeigen**: Tempo, Höhe (über Meer und über Grund), Steigen/Sinken, Gas, Fahrwerk und Warnungen („ZU TIEF“, „FAHRWERK AUSFAHREN“, „SINKRATE“); im Cockpit Rundinstrumente (Fahrtmesser, künstlicher Horizont, Höhenmesser, Kompass, Variometer)
  - In der Höhe wird es etwas dunstiger
- **Flugplatz ausgebaut (0.29.0)**: Pisten- und Schwellenbefeuerung als echte Leuchten (nachts weiß, grün und rot), blaue Rollwegbefeuerung, Abstellplätze mit gelben Führungslinien, zwei Jet-Stellplätze vor dem Terminal und eine **Flugzeug-Tankstelle** am Südende des Vorfelds (Tank mit Auffangwanne und Leiter, Zapfsäule, Tankwagen, Schild „FLUGBENZIN“)
- **Mit den Liften fahren (0.28.0)**: Durchs Drehkreuz zum Einstieg gehen, „Einsteigen“, sitzend (Gondel, Sessel) bzw. stehend auf Ski (Schlepplift) mitfahren, dabei umsehen; oben automatisch aussteigen. Mit der Gondel geht es auch wieder ins Tal (Details oben unter „Skigebiet“)
- **Lifte detailreicher (0.27.0)**: Tal- und Bergstationen mit Gebäude, Warteschlange, Drehkreuzen, Kasse und Schildern; Stützen mit Rollenbatterien; Gondel und Sessel kuppeln in den Stationen aus, laufen über drehende Reifen langsam durch Ein- und Ausstieg, Türen und Bügel öffnen und schließen; Schlepplift mit Federrollen (Details oben unter „Skigebiet“). Neue Hütte „Panorama-Stüberl“ an der Gondel-Bergstation
- **Pistenraupen fahrbar (0.26.0)**: Die vier Pistenraupen im Skigebiet lassen sich fahren – träge, bis ca. 35 km/h (seit 0.38.0: 70 km/h), drehen auf der Stelle, sehr steigfähig (Details oben unter „Skigebiet“). Steuerung wie beim Schneemobil (Einstellung „Schneemobil & Pistenraupe“)
- **Schneemobile (0.25.0)**: Vier fahrbare Schneemobile an der Gondel-Talstation (Details oben unter „Skigebiet“). Neue Einstellung **„Schneemobil & Pistenraupe“** (Menü → Steuerung): *Joystick + Tasten* (links lenken, rechts Gas und Bremse/Rückwärts – Standard) oder *Nur Joystick* (zur Seite = lenken, nach vorne = Gas, nach hinten = Bremse/Rückwärts); wird gespeichert

## Geplant (spätere Updates)

Reihenfolge und Rückfragen stehen in [PLAN.md](PLAN.md).

Noch nicht umgesetzt – kommt in den nächsten Updates:

1. **Skifahren nachbessern (nach Test auf dem iPad)**: Das Skifahren ist spielbar, fühlt sich auf dem iPad aber noch nicht rund an. Konkrete Verbesserungen mit Screenshots vom iPad folgen – bis dahin bleibt es unverändert
2. **Fahrverhalten am Berg prüfen**: Beim Hoch- und Runterfahren der Bergstraße hängt das Auto zeitweise und springt bzw. ruckelt hoch und runter. Ursache finden und glätten
3. **Skigebiet weiter ausbauen**: Räumschild der Pistenraupe, Liftkarten an der Kasse, später vielleicht Snowboard und Zeitrennen
4. **Fahrzeuge überarbeiten und „normale“ Autos hinzufügen**: die bestehenden Modelle nochmal überarbeiten. Dazu kommen einige Alltagsautos (z. B. Kleinwagen, Kompaktwagen, Limousine, Kombi, Van) – keine Sportwagen oder Sport-SUVs, wieder mit frei erfundenen Marken

**Wunschliste vom 28.12.2026** (erst nach Startsignal umsetzen; Aufwand = Arbeit beim Bauen, Last = Rechenleistung im Spiel, beides grob geschätzt)

*Kleines Paket (Aufwand klein bis mittel, Last kaum):*

5. bis 8. ~~Essen und Trinken, Klavier, Teleskop, Aussicht~~: erledigt mit 0.84.0
9. und 10. ~~Lifte, wendigere Pistenraupen und Schneemobile~~: erledigt mit 0.85.0 (gemeint war „wendiger“, nicht „weniger“)

*Große Pakete:*

11. **Fliegen überarbeiten** (Aufwand mittel, Last keine): am Boden und in der Luft wendiger, mehr Leistung, schneller, Lenkung weicher (heute kippt es zwischen Kurve und Rolle), Landung deutlich gutmütiger. Vor dem neuen Flughafen machen, weil das Tempo die Länge der Landebahn bestimmt
12. **Passanten (NPCs) neu** (Aufwand groß, Last mittel): etwa 10 verschiedene Modelle auf Basis der neuen Figur. Nah detailliert, ab etwa 15 m einfach (das Umschalten gibt es seit 0.76.0). Volle Detailstufe für alle wäre zu teuer
13. ~~Wasser neu~~: erledigt mit 0.81.0
14. **Flughafen verlegen** (Aufwand sehr groß, Last mittel, nur in der Nähe): näher an die Stadt, von der Stadt aus gesehen nach links (rechts liegt das Villenviertel), deutlich größer und detailreicher, Gelungenes übernehmen. Dazu ein kleiner Privatflugplatz am Skigebiet für Privatjets und Propellermaschinen
15. **Kahle Fläche und Häuser zwischen Stadt und Skigebiet** aufwerten, zusammen mit Punkt 14 planen

16. **Hafen zum Selberbedienen** (Wunsch vom 28.12.2026, in dieser Reihenfolge):
    - **a) Fahren, immer und überall** (Aufwand mittel bis groß, Last kaum): Lkw, die kleinen Boote im Fischereihafen und neue Jetskis, ohne Mission. Das große Frachtschiff bleibt liegen (Entscheidung des Nutzers)
    - **b) Container und Paletten bewegen** (Aufwand groß, Last kaum): Gabelstapler, Containerheber und Containerbrücke. Vorschlag: allgemein bedienbar, aber mit **festen Stellplätzen** statt freiem Abstellen. Etwa 15 bis 20 Container sind beweglich (der Rest bleibt Kulisse). Abgesetzt wird nur auf markierten Plätzen, auf einem Stapel, auf einem Lkw oder an Deck, der Container rastet dort ein. Ist man weit genug weg, steht alles wieder am Ausgangsort. Nur in der Mission wäre etwa ein Drittel weniger Arbeit, völlig freies Abstellen ein Vielfaches
    - **c) Mission im Hafen**: nutzt dieselben Stellplätze mit festem Ablauf („Container von Platz A auf Lkw B“)

17. **Ausgehstraße** (Wunsch vom 29.12.2026): eine eigene Gasse mit vielen verschiedenen, hochwertigen Leuchtschildern, Bars, Imbissen und Leuten davor, gebaut auf der neuen Nachtbeleuchtung

**Neue Wünsche vom 29.12.2026** (nur notiert, erst nach Startsignal umsetzen):

18. ~~Drei kleine Änderungen (Schwimmen, Turbopfeifen, Tacho)~~: erledigt mit 0.81.1
19. **Autoradio** (Aufwand mittel bis groß, Last kaum):
    - mehrere Sender zum Umschalten, Radio lässt sich ganz ausschalten
    - das Spiel merkt sich beim Fahren an oder aus und übernimmt es ins nächste Fahrzeug
    - **eigener Sender**: eigene Musikdateien im Einstellungsmenü hinzufügen, zufällige Reihenfolge, Lieder überspringen
    - Wunsch „Songs aus Nonstop Pop FM“: Die Lieder sind urheberrechtlich geschützt und können nicht mit dem Spiel ausgeliefert werden. Ersatz: ein eigener Pop-Sender mit erfundenem Namen und freier Musik; eigene Dateien laufen über den eigenen Sender
20. **Strand überarbeiten** (Umfang noch offen; das Wasser ist seit 0.81.0 neu)
21. **Bäume überarbeiten** (Umfang noch offen)

Autos (Punkt 4) und Passanten (Punkt 12) wurden dabei noch einmal gewünscht.

*Schon früher vorgemerkt:* Lkw im Verkehr; Handy-Browser mit Auto- und Apartmentseite.

## Steuerung

| Handy | PC |
|---|---|
| Linke Bildschirmhälfte: Joystick (erscheint dort, wo du hintippst) | WASD / Pfeiltasten |
| Joystick voll auslenken: rennen | – |
| Rechte Bildschirmhälfte wischen: umsehen | Maus ziehen (rechte Hälfte) |
| ⚡-Button: Sprint an/aus | Shift halten |
| ⬆-Button: springen; zweimal kurz hintereinander vor Zaun, Mauer, Container oder Auto: hochklettern | Leertaste |
| Im Wasser an Steg, Boot oder flacher Kante: dagegen schwimmen oder ⬆ = hochziehen | dagegen schwimmen oder Leertaste |
| Leiter: hinschwimmen oder darauf zulaufen, Joystick hoch/runter, ⚡ schneller, ⬆ abspringen; oben Taste „Leiter“ zum Hinabsteigen | W/S, Shift, Leertaste; oben E |
| Im Auto: Gas / Bremse, Lenkpfeile (Finger darf zum Nachbar-Button gleiten, abschaltbar). Verschluckt das System das Loslassen eines Fingers, wird die Taste trotzdem freigegeben – keine hängende Lenkung mehr | W/S, A/D, Leertaste = Handbremse |
| Im Stand: LAUNCH halten + Gas, LAUNCH loslassen = Launch-Start (oder Bremse + Gas, dann Bremse loslassen) | L (oder S) halten + W, dann loslassen |
| Schneemobil / Pistenraupe (Einstellung „Joystick + Tasten“): Joystick links lenkt, rechts GAS und BREMSE (Bremse im Stand = rückwärts). „Nur Joystick“: zur Seite lenken, nach vorne Gas, nach hinten Bremse/rückwärts | A/D lenken, W/S Gas/Bremse, E aussteigen |
| Lift: im Einstieg „Einsteigen“ antippen; während der Fahrt überall wischen zum Umsehen, zwei Finger zoomen, TEMPO (1× / 2× / 4× / 8×) und ÜBERSPRINGEN unten rechts, Aussteigen automatisch | E einsteigen, Maus ziehen, Mausrad zoomen, T Tempo, N überspringen |
| Riesenrad: oben an der Pforte „Einsteigen“ antippen; ANSICHT (außen / aus der Gondel), TEMPO (1× / 2× / 4×), ÜBERSPRINGEN; unten „Aussteigen“ oder sitzen bleiben | E ein- und aussteigen, C Ansicht, T Tempo, N überspringen |
| Sofa, Sessel, Klavier in der Wohnung: „Hinsetzen“ bzw. „Klavier spielen“, ANSICHT, FERNSEHER bzw. STÜCK, „Aufstehen“ | E hinsetzen und aufstehen, C Ansicht, F Fernseher bzw. Stück, 1–0 Klaviertasten |
| Fernrohr auf der Seebrücke: „Durchschauen“ antippen, wischen zum Umsehen, zwei Finger zum Zoomen, „Fertig“ | E durchschauen und aufhören, Maus umsehen, Mausrad Zoom |
| Alter Drehkran: „Tür öffnen“ / „Tür schließen“, im Fahrerstuhl „Hinsetzen“, wischen zum Umsehen, Ansicht wechseln, „Aufstehen“ | E, Maus umsehen, C Ansicht |
| Flugzeug: Joystick links nicken/rollen (am Boden: Bugrad lenken), rechts Gas-Schieber, BREMSE halten, FAHRWERK, KAMERA; wischen zum Umsehen | W/S nicken, A/D rollen, Shift/R mehr Gas, Strg/Q weniger Gas, Leertaste/B Bremse, G Fahrwerk, C Kamera, E ein-/aussteigen |
| Auto-Knopf oben rechts: eigene Fahrzeuge, Händler | V |
| Handy-Knopf oben rechts: Nachrichten, Statistik, Erfolge, Fotos | H (Esc zurück) |
| Fotomodus (Handy → Kamera): Joystick links fliegen, ▲▼ hoch/runter, wischen = umsehen, zwei Finger = Zoom | O; WASD fliegen, E/Q hoch/runter, Shift schneller, Maus ziehen, Mausrad Zoom, Leertaste Auslöser, H Knöpfe ausblenden, Esc Ende |
| Werkstatt: langsam aufs Rolltor zufahren (fährt dann von selbst hinein); im Menü antippen = Vorschau, „Kaufen“ (Umbau-Szene, Tippen = überspringen), „Rausfahren“; wischen = um das Auto drehen, zwei Finger = zoomen; Tippen bei der Ein-/Ausfahrt = schneller | genauso, Maus ziehen / Mausrad |
| Minimap antippen: große Karte (ziehen, zwei Finger zoomen, doppelt tippen); Stelle antippen → „Ziel hierhin“ oder „Spawnpunkt hier“ | M (Maus ziehen, Mausrad, +/−, klicken) |
| Waffenladen: an der Theke „Waffen kaufen“ antippen | E (Esc schließt) |
| Sporthaus Firngrat: an der Kasse „Ski kaufen“ antippen; Ski anschnallen: im Skigebiet draußen auf dem Schnee im Waffenrad wählen | E (Esc schließt); Tab Waffenrad |
| Ski: LINKS / RECHTS halten = carven, Finger nach außen ziehen = schärfer, beide halten = bremsen, nach oben wischen = springen, nach unten ziehen = Hocke; „Ski ab“ im Stand | A/D lenken (länger halten = schärfer), S bremsen, W Hocke, Leertaste springen, E Ski ab |
| Ski in der Luft: seitlich wischen = Drehung (zweimal = 360°), hoch = Rückwärtssalto, runter = Vorwärtssalto, beide halten = Grab | ← / → Drehung, ↑ Rückwärtssalto, ↓ Vorwärtssalto, Shift Grab |
| Waffe: Feuerknopf (halten = Dauerfeuer, Finger verschieben = zielen), ZIELEN an/aus, NACHLADEN, ZOOM (Scharfschützengewehr); Waffen-Anzeige unten links antippen = Waffenrad | X halten = schießen, Q zielen, R nachladen, Z Zoom, Tab Waffenrad, 1 unbewaffnet, 2–6 Waffen |

## Starten

Die Dateien müssen über einen Webserver ausgeliefert werden (ES-Module funktionieren nicht über `file://`):

```bash
python3 -m http.server 8000
```

Dann `http://localhost:8000` öffnen. Zum Testen auf dem Handy im selben WLAN
`http://<IP-deines-PCs>:8000` aufrufen – oder das Repo über GitHub Pages veröffentlichen.

Installieren als App und Offline-Start (Service Worker) gehen nur über HTTPS oder `localhost` – auf GitHub Pages
also direkt. Alle Pfade sind relativ, das Spiel läuft deshalb auch in einem Unterordner wie `/GTA-6-Mobile/`.

## Projektstruktur

```
index.html          Einstieg, HUD-Elemente, Import-Map für Three.js
manifest.json       App-Manifest (Name, Icons, Vollbild, Querformat) für „Als App installieren“
sw.js               Service Worker: installierbar auf Android, offline startbar (eigene Dateien zuerst aus dem Netz)
icons/              App-Icons (192/512 px, normal und „maskable“ für Android, Apple-Touch-Icon)
css/style.css       HUD, Joystick, Buttons, Ladebildschirm
css/phone.css       Handy, Einblendungen und Fotomodus
img/                Bilder für den Ladebildschirm (Aufnahmen aus dem Spiel)
img/schilder*.*, zeichen.png  Kennzeichen: Schilder ohne Nummer, Prägung, Prägeschrift (erzeugt mit tools/auto/kennzeichen_spiel.py)
js/main.js          Renderer, Licht, Laden in Etappen + Aufwärmen, Game Loop
js/viewport.js      Bildfläche in der iPad-/iPhone-App: Seite so hoch wie der Bildschirm (Umgehung des iOS-Fehlers mit dem zu kurzen Fenster), Anzeige „Bild · Bildschirm“ im Pause-Menü
js/pwa.js           Service Worker anmelden, „App installieren“-Knopf (Android/Chrome)
js/world.js         Welt zusammensetzen: Bodenhöhe, Kollision, Kamera-Raycast, Bäume, Laternen und Straßenmöbel
js/city/streets.js  Lageplan der Stadt: Straßen, Fluss, Viertel, Panoramastraße (hier Straßen ändern oder ergänzen)
js/city/graph.js    Straßennetz als Graph: Kreuzungen, Fahrbahnränder und Häuserblöcke aus den Kurven
js/city/plan.js     Stadtplan zum Rechnen: Blöcke, Viertel, Höhen und „was ist hier?“
js/city/build.js    Setzt Boden, Häuser und besondere Orte zusammen
js/city/ground.js   Boden: Asphalt, Gehwege, Höfe, Flusskanal mit Kaimauern, Brücken, Markierungen
js/city/builder.js  Baukasten für Häuser: Wände, Dächer, Gesimse, Balkone, Aufbauten
js/city/liste.js    Platzsparende Zahlenlisten für die Bauteile der Stadt
js/city/facade.js   Fassaden-Material: alle Baustile in einer Textur, unechte Räume hinter den Fenstern
js/city/houses.js   Häuser je Viertel: Baustile, Höhen, Eckhäuser, Hochhäuser, wenige Läden
js/city/lots.js, plots.js  Grundstücke entlang der Straßen, freigehaltene Plätze (Werkstatt, Waffenläden)
js/city/bruecken.js Brüstungen der Flussbrücken mit Pfeilern, Anschluss der Ufergeländer
js/city/einfahrt.js Einfahrten am Villenhügel: Fläche, Gelände, Randsteine, Mauern
js/city/garageneinfahrt.js Einfahrt der Tiefgarage: Rampe, Tunnel, Rahmen, Schild, Bodenhöhe
js/city/villas.js   Villenhügel: Grundstücke, Villen, Aussichtsplatz, Sternwarte
js/city/sights.js, parks.js, coast.js  Besondere Orte, Parks und Strand
js/city/stegplan.js, seebruecke.js  Seebrücke: Lageplan mit Höhen, Bau (Bohlen, Pfähle, Geländer, Bogen, Lichterketten)
js/city/harbor.js   Hafen: Kaimauer und Hallen; ruft Boden, Ufer, Kräne, Terminal, Schiff, Fischereihafen und Leuchtturm auf
js/city/hafenplan.js  Lageplan: Bodenbelag, Schiffsplatz, Verschiebung des Containerpiers, Tor
js/city/hafenboden.js  Fahrspuren, Pfeile, Parkplätze, Kranschienen, Rinnen, Flicken
js/city/strand.js, strandplan.js  Strand: Dünen, Beachclub, belebter Teil; Höhen von Holzweg und Stegen
js/sand.js, strandgras.js  Sandoberfläche (Relief, Fußspuren), Büschel des Dünengrases
js/city/suedufer.js  Ränder zum Land: Asphaltkante, Steine, Dünengras, Lattenzaun, Strandgut, Grünstreifen
js/city/altkran.js  Alter Drehkran auf dem Mittelpier: Portal, Turm mit Treppe, Galerie, Mittelleiter, Drehkranz, Ausleger
js/city/kranaufbau.js  Maschinenhaus und Fahrerkabine des Drehkrans, innen und außen
js/city/tanklager.js  Tanks, Schutzwall, Wendeltreppe, Pumpen, Rohrbrücke, Verladearme, Tanklaster
js/city/lagerhalle.js  Offene Lagerhalle: Wände, Dach, Regale, Laderampe, Auflieger, Büro
js/city/stueckgut.js  Paletten, Kisten, Fässer, Holz, Rohre, Stahlrollen
js/city/fahrzeuge.js  Bauteile für stehende Hafenfahrzeuge, Anmeldung der Modelle aus js/fahrzeuge
js/fahrzeuge/       Modelle: maschinen.js (Baukasten, Material), lkw.js (Zugmaschinen, Auflieger), staplerbau.js (Gabelstapler), heberbau.js (Containerheber), bootsform.js / bootsteile.js / bootsbau.js (Boote: Form und feste Körper, Bauteile, Modelle)
js/heber.js         Containerheber: Ablauf, Bewegung des Arms, Anhalten vor Personen
js/hafenfahrzeuge.js  Stellt Lastwagen und geparkte Stapler auf (nah genau, fern einfach)
js/city/kran.js, stege.js  Begehbare Containerkräne, Baukasten für Stahltreppen, Laufstege und Geländer
js/city/schiff.js  Begehbares Frachtschiff mit Aufbau, Außentreppen und Kommandobrücke
js/city/fischerei.js  Fischereihafen: Tor, Fischhalle, Markt, Wärterhaus, Arbeitskante, Bootssteg
js/city/hafenzufahrt.js  Zufahrt von der Strandpromenade: Grünstreifen, Schild, Bänke am Nordkai
js/boote.js         Boote auf dem Wasser: nah und fern, Farben, Namen, Schaukeln, Lichter
js/city/leuchtturm.js  Begehbarer Leuchtturm
js/city/terminal.js  Containerlager, Hafenfahrzeuge, Lichtmasten, Zaun und Einfahrt
js/city/hafentex.js, hafenteile.js  Oberflächen des Hafens (Beton, Stahl, Container, Holz …), Baukasten dafür und Schilderbogen
js/city/ladders.js  Aussehen der Leitern
js/city/buden.js, cafe.js  Buden am Budenplatz; Café „Möwenblick“ mit Gastraum und Terrasse
js/city/radbau.js   Riesenrad: Stützen, Podest, Treppen, Kasse, Steuerstand, Motorhaus
js/city/sightslive.js  Bewegliches daran: Riesenrad (js/riesenrad.js), Turmuhren, Brunnen, Boote, Leuchtfeuer
js/city/street.js, props.js  Laternen, Bäume, Ampeln, Haltestellen, Stadtmöbel
js/city/lanes.js, drivers.js  Fahrspuren mit Abbiegewegen und Vorfahrt, Fahrer in der Stadt
js/city/walk.js     Laufwege der Fußgänger
js/city/where.js    „Bin ich in der Stadt?“ für alle Module
js/layout.js        Karte des Umlands: Straßenverläufe, Flugplatz, Hof, Schlucht, Teich, Berge, Pisten und Lifte (hier neue Gebiete eintragen)
js/terrain.js       Höhenfeld (Hügel, Schlucht, Wasser, Berge, Schneedecke) und Gelände-Kacheln mit Detailstufen
js/roads.js         Landstraßen, Highway und Panoramastraße: Kurven, Höhenprofil, Brücken, Markierungen, Leitplanken
js/outskirts.js     Vorstadt, Tankstelle, Diner, Bauernhof, Felder, Flugplatz, Windräder, Wälder
js/lifts.js         Lifte: Seilführung, Stützen, Tal-/Bergstationen (Warteschlange, Drehkreuze, Kasse, Schilder), Kuppel-Fahrprofil, fahrende Kabinen/Sessel/Bügel, Reifenförderer, Türen und Bügel
js/liftstation.js   Bau der Gondel- und Sesselstationen: Haube, Umlenkung, gefaltete Halle, Eingangshalle mit Treppe und Rolltreppe, Nachtlicht
js/liftraeume.js   Leitstand (Tal und Berg) und Kasse der Gondelbahn mit Einrichtung
js/liftleben.js    Personal der Gondelbahn: je eine Person im Leitstand, zwei an der Kasse
js/gondel.js       Gondelkabine mit Türen, Stützen der Gondel- und Sesselbahn
js/schlepplift.js   Schlepplift: Tal- und Bergstation, Stützen, Umlenkrad, Bügel mit Seiltrommel, Leute am Bügel
js/ski.js           Skigebiet: Planung der Lifte und Pisten, Pistenmarkierung, Skidorf (Häuser an der Dorfstraße, Gärten, Dorfplatz, Kapelle, Läden, Fußwege, Schneewälle), Almhütte, Gipfelrestaurant, Funpark, Aussichtspunkt, Abstellplätze der Pistenraupen und Schneemobile
js/interiors.js     Begehbare Gebäude: Bausatz (Wände mit Türen/Fenstern, Decken, Treppen, Raum-Zonen, Aktionspunkte) und Diner, Terminal, Werkstatt/Autohaus, Tower, Hangars
js/rooms.js         Innenräume in Stufen: beim Annähern aufbauen, drinnen verdeckte Außenwelt weglassen, abgeschlossene Räume (Wohnung)
js/instpool.js      Sammel-Instanzen (Bäume, Palmen, Laternen, Straßenmöbel): nur Sichtbares zeichnen, bis zu drei Detailstufen
js/apartment.js     Eigene Wohnung: Eingang, Einrichtung, Fensterblick als Bild der Stadt, Lampenlicht, Aktionen
js/tv.js            Fernsehprogramm in der Wohnung (gezeichnete Kanäle)
js/windows.js       Lebendige Fenster: unechte Räume, Licht nach Uhrzeit (Grundlage für city/facade.js), Warnlichter
js/outfits.js       Kleiderschrank und Aussehen der Figur (gespeichert)
js/figur.js         Realistische Spielfigur: Dateien laden, Haut, Haare, Stoffe, Gesicht, Outfits
js/charapp.js       Handy-App „Charakter“: Reiter, Regler, Zufall, Rückgängig, Speichern
js/charstudio.js    Fotostudio dazu: Podest, Licht, Kamera, Drehen und Zoomen der echten Figur
js/figrig.js        Überträgt alle Bewegungen des Spiels auf die Knochen der neuen Figur, Hände greifen zu
js/gang.js          Gehen, Rennen, Stehen, Springen und Landen der Spielfigur (Füße stehen fest am Boden)
js/schwimmen.js     Wassertreten, Brustschwimmen und Kraulen der Spielfigur
js/leitern.js, klettern.js  Leitern (Lage, Suche, Auf- und Abstieg) und die Kletterbewegung der Figur
js/hochziehen.js   Zweimal Springen: Kante vor der Figur suchen, hochziehen oder drübersteigen (mit Bewegung)
figur/              Netze (.fig) und Bilder (.webp) der Spielfigur
werkzeug/figur/     Skripte, mit denen diese Dateien entstehen (braucht das Spiel nicht)
werkzeug/licht/     Blender-Skript für die Lichtmuster der Nacht (img/licht.webp)
js/fader.js         Kurze Schwarzblende beim Betreten großer Innenräume
js/geom.js          Kleine Geometrie-Helfer (Vertexfarben, Kästen, Zylinder, flache Rechtecke)
js/aircraft.js      Kleinflugzeug (Rumpf/Flügel als glatte Profile, Lackierungen, bewegliches Fahrwerk, Cockpit), Kollisionskästen und Bausteine (Loft, Profile) für die Jets
js/jets.js          Privatjets „Empyra 12“ und „Velura S“: Rumpf mit echten Fensteröffnungen, Luxus-Kabine, Cockpit, Winglets, Tür mit beweglicher Treppe; Maße und Kollisionskästen aus dem Bauplan
js/boarding.js     Ein- und Aussteigen am Flugzeug: Weg über die Treppe, Bücken an der Tür, Treppe auf/zu, ruhige Kamera, Überspringen
js/planes.js        Fliegbare Flugzeuge: Flugmodell (Auftrieb, Widerstand, Schub, Strömungsabriss), Rollen am Boden, Landung und Absturz, Wrack und neues Flugzeug, Verfolger- und Cockpitkamera
js/flightui.js      Bedienung im Flugzeug (Gas-Schieber, Bremse, Fahrwerk, Kamera, Tastatur), Flug-HUD, Warnungen und Cockpit-Instrumente
js/textures.js      Prozedurale Canvas-Texturen (Boden, Dächer, Vorstadthäuser, Palmen)
js/character.js     Figuren-Baukasten der Passanten, Steuerskelett, Skinning, Animation
js/player.js        Bewegung, Physik, Animation
js/camera.js        Third-Person-Kamera (im Lift: fest mitgeführt, zoombar)
js/controls.js      Touch-Joystick, Umsehen, Buttons, Tastatur, im Lift: ganzer Bildschirm zum Umsehen + Zwei-Finger-/Mausrad-Zoom
js/npcs.js          Passanten: Spawnen, Laufwege, Dichte, Treffer (Taumeln, Fliehen, Tod)
js/weapons.js       Waffendaten (Schaden, Feuerrate, Reichweite, Streuung, Magazin) und Inventar mit Munition (gespeichert)
js/navi.js          Navi: Straßengraph (Stadt + Landstraßen), kürzeste Route, Fortschritt, Ankunft, Wegpunkt-Symbol
js/snowbanks.js     Verformbare Schneewälle: Fahrzeuge schieben den Schnee beiseite
js/combat.js        Treffer-System: Trefferziele (Passanten, Autos, Spieler), Schussbahn gegen Hindernisse/Gelände, Straftaten-Zähler (für später)
js/gunplay.js       Schießen: Waffe in der Hand (Arm-IK), Zielkamera, Zielhilfe, Feuern/Nachladen, Zielfernrohr, Waffenrad, Munitionsanzeige
js/gunmodels.js     Waffenmodelle (aus Kästen/Zylindern, ein Mesh pro Waffe) und Waffen-Symbole als SVG
js/gunshops.js      Waffenläden: Namen und Stil, begehbares Gebäude (Theke, Lochwand, Regale, Neonschilder) mit dem Innenraum-Bausatz
js/gunshopui.js     Kaufmenü im Waffenladen: Waffenliste, Werte, Kaufen, Munition, In die Hand nehmen
js/carkit.js        Baukasten für Automodelle (Flächen aus Profiltabellen, Aufsätze, Leuchten)
js/cars.js          Automodelle (6 Sportwagen in zwei Detailstufen, Leistungs-, Fahrwerks- und Motordaten)
js/ocm.js           Lader für die gepackten Automodelle (modelle/*.ocm)
js/reifen.js        Reifen für alle Fahrzeuge: sieben Arten mit eigenem Profil und eigener Seitenwand
js/harlan.js        Harlan Dustcrown: Modell, Rost-Shader für Lack und Chrom, Fahrwerte
js/raeder.js        Räder der Frencini und Nerevo: Werkstoff, Felge mit Reifen, stehende Nabenkappe, Bremssattel, Instanzen
js/frencini.js      Frencini Astado und Astado GT: Modelldatei laden, Fahrwerte, sieben Felgen, Heckspoiler
js/kolbrand.js      Kolbrand Turmalin: Teile aus der GLB, Fahrwerte, Felgen, Heckflügel
js/kennzeichen.js   Kennzeichen: neun Designs, Nummern, Sitz an jedem Auto, ein gemeinsames Mesh für alle Schilder, Bild fürs Menü
js/glb.js           Lädt Automodelle als GLB (Meshopt) und sortiert sie nach Lack, Scheiben, Anbauteilen, Leuchten
js/komet.js         Perihel Komet GT und GT RS: Teile aus den GLBs, Fahrwerte, Felgen
js/klarglas.js      Klares Glas für die Lampenkuppeln (Merkmal aKlar in der Glasgruppe)
js/nerevo.js        Nerevo Abisso: Modelldatei laden, Fahrwerte, sieben Felgen, vier Heckflügel
modelle/frencini.ocm  Karosserien und Räder der beiden Frencini (gepackt, erzeugt mit tools/auto/export.py und packen.py; Bronzewabe dazu mit felge_glb.py)
modelle/turmalin.glb  Kolbrand Turmalin mit einzelnen Rädern (tools/auto/fbx_glb.py und glb_packen.mjs)
modelle/komet.glb     Perihel Komet GT mit Rädern (tools/auto/komet_glb.py, komet_lampe.py, perihel_wappen.py und glb_packen.mjs)
modelle/komet-rs.glb  Lack, Flügel und Anbauteile des Komet GT RS (tools/auto/komet_rs.py und glb_packen.mjs)
modelle/nerevo.ocm    Karosserie, vier Heckflügel und Räder des Nerevo Abisso (tools/auto/export_nerevo.py und packen.py)
modelle/dustcrown.ocm Karosserie und Rad des Harlan Dustcrown (tools/auto/export_dust.py und packen.py)
js/traffic.js       Parkende Autos + Verkehr, Detailstufen, Kreuzungslogik, Fahrphysik
js/driving.js       Einbrechen, Rausziehen, Ein-/Aussteigen, Fahren, Launch Control, Karosserieneigung, Glassplitter; Auf-/Absteigen bei Schneemobil und Pistenraupe
js/rides.js         Sonderfahrzeuge im Skigebiet (Schneemobil, Pistenraupe): Arcade-Physik am Hang, Kollision, Sitzhaltung der Figur, bewegliche Hindernisse
js/riesenrad.js     Riesenrad: Speichenrad, Gondeln, Türen, Antrieb, Lichtspiele (js/glimmer.js = Schein der Birnen)
js/radfahrt.js      Im Riesenrad mitfahren: Ablauf, Sitzen, Blick aus der Gondel, Tempo, Überspringen
js/liftride.js      Mit den Liften fahren: Drehkreuze, Einstiegszonen, Sitz-/Stehhaltung, eigene Gondelkabine mit Glas, eigene Ski an den Füßen, automatisches Aussteigen
js/skiing.js        Skifahren: Ski-Physik (fester Zeitschritt), Carven/Rutschen/Bremsen, Sprünge und Tricks, Halfpipe, Box/Rail, Landung, Sturz, Haltung der Figur, Kamera, Ski und Stöcke (SkiGear)
js/skicontrols.js   Ski-Steuerung: LINKS/RECHTS-Tasten mit mehreren Fingern, Gesten (springen, Hocke, Tricks), Tastatur, Hinweise beim ersten Mal
js/skifx.js         Ski-Effekte: Spuren im Schnee, Schneestaub, synthetischer Ski-Ton (Fahrtwind, Kantenkratzen, Landung)
js/skitricks.js     Trick-Namen und Punkte im Funpark, Runde und Rekord (gespeichert), Einblendungen
js/skimodels.js     Die drei Ski-Modelle (Werte, Preise, Farben)
js/sportshop.js     Innenraum des Sporthauses Firngrat (Skiwand, Kasse, Regale, Schaufenster)
js/skishop.js       Ski kaufen: Besitz (gespeichert), Kaufmenü an der Kasse, Ski-Bild für Menü und Waffenrad
js/snowcraft.js     Modelle von Schneemobil (drei Bauformen) und Pistenraupe mit Seilwinde: Baukasten (Querschnitt-Hüllen, Stäbe, Federn), lenkbare Kufen, laufende Ketten per Textur, Lenker, Schild als eigenes Teil
js/engine.js        Drehzahl, Gänge und Getriebearten des gefahrenen Autos: Schaltpunkte, Zwischengas, Zugpause (Anzeige, Sound, Fahrgefühl)
js/exhaust.js       Pops & Bangs (wann es knallt), Auspuffflammen, Probehören in der Werkstatt
js/audio.js         Motorsound (Web Audio, synthetisch): Zündtakt, Bass, Last, Schaltpausen, Begrenzer, Auspuffanlagen, Turbo, Knaller
js/liftsteigen.js   Ein- und Aussteigen an Gondel, Sessel und Schlepplift: Weg, Schritte, Hände, Hinsetzen und Aufstehen
js/liftklang.js     Geräusche der Lifte: Antrieb an den Umlenkrädern, Surren während der Fahrt, Klacken jeder einzelnen Rolle, Türen und Bügel
js/rolltreppe.js    Fahrende Stufen der Rolltreppen; wer darauf steht, wird mitgenommen
js/ambience.js      Umgebungsgeräusche je Ort und Uhrzeit (synthetisch): Stadt, Wind, Vögel, Glocke, Schritte …
js/nature.js        Wind (Bäume, Fahnen), Vogelschwärme, Tauben, Kaminrauch, Schneefahnen, Atemwolken
js/schedule.js      Tagesablauf: wie belebt es zu welcher Stunde ist
js/daily.js         Wendet den Tagesablauf an: Verkehrsdichte, Lifte nachts, Pistenraupen auf Runde
js/npcacts.js       Tätigkeiten der Passanten (sitzen, warten, reden, Handy, Pakete tragen)
js/ortsleben.js     Belebte Orte, gemeinsamer Teil: Plätze mit Uhrzeiten, Posen, Sachen in der Hand, Flucht und Rückkehr
js/hafenleben.js    Leben am Hafen: Arbeitsplätze, Boote, Lichter, Geräuschquellen
js/stegleben.js     Leben auf der Seebrücke: Buden, Café, Riesenrad, Angler, Spaziergänger, Drehorgel; Ausweichen vor Autos
js/fahrgaeste.js    Fahrgäste in den Gondeln (feste Haltungen, je Haltung ein Zeichenaufruf)
js/essen.js         Etwas nehmen, essen und trinken: Ablauf und Handhaltung
js/speisen.js       Die Speisen und Getränke als Modelle, Bissen für Bissen
js/wohnlicht.js     Wohnung: Lichtmodell (Spots, Leuchtstreifen, Lampen) und Lichttafel
js/wohnen.js        Wohnung: Kühlschrank, Kaffeemaschine, Sofa, Sessel, Klavier, Computerplatz
js/lied.js          Eigenes Klavierstück
js/drehkran.js      Türen und Fahrerstuhl des alten Drehkrans
js/fernrohr.js      Durch die Fernrohre schauen: Blick, Zoom, runder Ausschnitt
js/moewen.js, stapler.js  Möwen an Hafen und Seebrücke (sitzen, picken, auffliegen); fahrender Gabelstapler mit Paletten
js/stops.js         Bushaltestellen
js/scenes.js        Kleine Szenen am Straßenrand (Lieferwagen, Panne, Polizeikontrolle)
js/weather.js       Wetterlagen, Regen/Schnee-Teilchenfeld, Blitze, Regenbogen, Gischt
js/wet.js           Nasse Fahrbahnen und Pfützen (Zusatz im Straßen-Shader)
js/nebellicht.js    Licht im Dunst: Lichtflecke und Leuchtpunkte werden im Nebel dunkler statt weiß
js/places.js        Ortsnamen zu Koordinaten (für Statistik, Nachrichten und Fotos)
js/stats.js         Statistik, Ereignisse (Sprung, Raserei, Drift …) und Erfolge
js/messages.js      Kontakte und Nachrichten (für Missionen), Zeilen für den Fernseher
js/phone.js         Handy und Computer („pc“): Startbildschirm, Apps, Einblendungen, Fotospeicher
js/photo.js         Fotomodus: freie Kamera, Filter, Rahmen, Haltungen, Aufnahme
js/festive.js       Schmuck im Advent, Marktstände, Feuerwerk an Silvester
js/airtraffic.js    Linienflugzeug (Landung, Rollen, Start) und Kondensstreifen
js/dots.js          Ein gemeinsames Objekt für alle beweglichen Lichtpunkte
js/damage.js        Schadensmodell der Autos: Beulen, lose Teile, Scheiben, Feuer, Explosion; eigenes Modell auch für getunte Autos (Werkstatt-Optik)
js/tuning.js        Werkstatt-Daten: Leistungs- und Klangteile mit Preisen, Wirkung auf die Fahrphysik, Optik-Auswahl, Sprintzeiten, Reparaturpreis
js/carlook.js       Werkstatt-Optik am Modell: Zweifarb-Dach, Felgen-Stile, Tieferlegung, Neon
js/spoiler.js       Nachgerüstete Spoiler: tastet das Heck ab und setzt Abrisskante, Heckflügel oder GT-Flügel passend aufs Blech
js/workshop.js      Werkstätten: Ablauf (Rolltor, Einfahrt, Blende, Halle, Ausfahrt), Kamera außen und um das Auto
js/shopfronts.js    Werkstätten von außen: Fassaden, Schilder, Rolltor-Bilder, schlichter Raum hinter dem Tor
js/halls.js         Werkstatt-Hallen: Aufbau in Schritten, Licht, Hebebühne, Umbau-Szene, Untertitel
js/tiefgarage.js     Tiefgarage: Rolltor und Ampel, Hinein- und Hinausfahren, Stellplätze, Aufzug
js/tiefgaragenraum.js Tiefgarage: Bau und Einrichtung des Raums, Licht
js/protokoll.js     Ruckel-Protokoll zum Kopieren (nur während einer Messfahrt)
js/messfahrt.js     Testmodus: Feld am Rand, Fahrten und Stellentests
js/autolicht.js     Bremsleuchten (ganze Leuchte), Ultra-Glühen und Blendglanz
js/wahltafel.js      Kleine Auswahltafel unten im Bild (Aufzug, Stellplätze)
js/hallrooms.js     Die drei Hallen (Stadt, Flugplatz, Tankstelle): Raum, Lampen, Einrichtung
js/hallprops.js     Werkstatt-Einrichtung als Bausteine (Werkzeugwand, Reifenregal, Motorständer, Kompressor …)
js/mechanic.js      Mechaniker: Aussehen, Laufen, Winken, Arbeiten mit Schlagschrauber
js/shopvoice.js     Stimmen der Mechaniker: Sätze, Abspielen, passende Auswahl
audio/shop-*.mp3    Gesprochene Sätze je Werkstatt (mit freier Sprachsynthese „Kokoro“ erzeugt, Apache-2.0)
js/tuningui.js      Werkstatt-Menü: Reparatur, Leistung mit Werten, Klang mit Probehören, Optik mit Vorschau, Kennzeichen, Verkaufen, Rausfahren
js/effects.js       Partikel (Rauch, Feuer, Funken, Wasser, Trümmer), Lichtblitze, Trümmerteile
js/survival.js      Leben, Unfallschaden, Tod, Todesbildschirm, Wiedereinstieg (Stadt, Unfallort, Spawnpunkt), Start am Spawnpunkt
js/spawnpoint.js    Spawnpunkt: eigener Punkt (auf der Karte gesetzt, gespeichert) oder Skidorf als Standard
js/garage.js        Eigene Fahrzeuge und Geld: Kaufen, Anfordern (freien Platz suchen), Zurückrufen, Einparken, Versicherung, Verkauf geklauter Autos, Upgrades kaufen, Speichern
js/garageui.js      Fahrzeug-Menü (Mein Fahrzeug, Garage, Händler), Kontostand, Markierung über dem eigenen Auto
js/carthumbs.js     Vorschaubilder der Automodelle für das Menü (Studio-Licht, in der Wunschfarbe)
js/minimap.js       Minimap: Bodenfarbe im Hintergrund berechnen, Kartenkacheln (Straßen, Gebäude, Wasser, Pisten), Drehen/Zoomen, Symbole
js/bigmap.js        Große Karte: Vollbild, verschieben/zoomen, drei Kachel-Detailstufen, grauer Nebel, Ortsnamen, Legende, Maßstab, Auswahl „Ziel hierhin“ / „Spawnpunkt hier“
js/explore.js       Erkundung: welche 25-m-Zellen schon gesehen wurden, Speichern/Laden im Browser
js/fps.js           FPS-Anzeige (Bilder pro Sekunde, auf Wunsch mit Bildzeit und Prozessorzeit)
js/ladebalken.js    Ladebildschirm: Balken, Atempausen beim Bauen, Merker für abgebrochene Starts
js/sparsam.js       Schneller zeichnen bei gleichem Bild: Figuren, Schattenkarte, gemeinsame Eckpunkte (wichtig für iPad und iPhone)
js/wasser.js        Wasser: Farbe, Wellen, Brandung, Ringe, Kielwasser, Spiegelbild, Blick unter Wasser
js/wellen.js        Rechnet beim Laden Wellen und Lichtmuster (im Hintergrund: js/wellenwerker.js)
js/nachtlicht.js    Nachtlicht: Lichtkarte für alle Materialien, Spiegelstreifen auf nasser Straße, Lichtschein und Lichtkegel
js/sicht.js         Verdecktes weglassen: blendet vor jedem Bild aus, was man nicht sieht, und danach wieder ein
js/horizont.js      Häuser, Hallen und Container als Sichtblocker: 2048 Strahlen rund um die Kamera
js/portionen.js     Große Netze in kleine Portionen teilen und nur die sichtbaren zeichnen
js/graphics.js      Grafik-Einstellungen: Auflösung (auch automatisch), Schatten, Detailgrad, Effekte, Bildratenbegrenzung, Voreinstellungen
js/marks.js         Reifenspuren als durchgehende Bänder (Drift, Schnee)
js/groundcover.js   Gras & Pflanzen: Grasbüschel, Blumen, Steine, Büsche rund um die Kamera (Instanzen, Wind, weiches Ausblenden)
js/ragdoll.js       Geschleuderte Figuren: Flug, Liegen, Aufsteh-Animation
js/breakables.js    Zerstörbare Requisiten (Laternen, Zäune, Hydranten, Zapfsäulen …)
js/zaun.js          Drahtzäune, Gittertore und Schranken (Hafen, Flugplatz), die Autos umfahren können
js/signals.js       Ampeln an den großen Kreuzungen
js/daynight.js      Tag-Nacht-Zyklus: Himmel-Shader, Licht, Nebel, Stadtbeleuchtung
js/settings.js      Einstellungen (neue Optionen hier eintragen)
js/menu.js          Pause-/Optionsmenü mit Reitern (TABS legt fest, was wo steht)
```
