# Lichtmuster für die Nacht

`licht.py` berechnet mit Blender (Cycles) acht kleine Lichtmuster: Bodenlicht der modernen und der alten Laterne,
Schaufenster, Abblendlicht, Lichtkegel im Nebel und den Lichtmast am Hafen. Mast, Streben und Fensterkreuze werfen dabei
echte Schatten. Das Spiel lädt nur das fertige Bild `img/licht.webp`, diesen Ordner braucht es nicht.

**Einrichten**: Python 3.13 mit `pip install bpy numpy pillow` (Blender als Python-Paket).

**Aufruf** im Hauptordner: `python werkzeug/licht/licht.py img/licht.webp vorschau.png`

Mit `SPP=200` davor (Strahlen je Bildpunkt, Standard 400) geht es schneller. Aufbau des Bildes und Maße stehen oben im Skript,
verwendet wird es in `js/nachtlicht.js`.
