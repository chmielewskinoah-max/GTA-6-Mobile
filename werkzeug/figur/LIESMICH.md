# Werkstatt für die Spielfigur

Mit diesen Python-Skripten entstehen die Dateien in `figur/`. Das Spiel selbst braucht diesen Ordner nicht.

**Grundlage**: Körpernetz, Formregler und Knochengewichte aus MakeHuman (freigegeben als CC0). Kleidung, Schuhe, Haare,
Bart, Haut- und Stoffbilder sind mit den Skripten hier selbst erzeugt. Programmcode von MakeHuman ist nicht enthalten.

**Einrichten**: `git clone https://github.com/makehumancommunity/makehuman`, dann Python mit `numpy scipy pillow bpy`
(Blender als Python-Paket). Alle Aufrufe in diesem Ordner, mit `mkdir -p out` und
`export MAKEHUMAN=<Klon>/makehuman/data`.

| Schritt | Aufruf | Ergebnis |
| --- | --- | --- |
| Bilder | `python skin.py`, `bodyskin.py`, `face.py`, `hair.py`, `fabric.py` | `out/*.png` |
| Kopf, Frisuren, Bart | `python export.py kopf` | `kopf.fig` (mit Wimpern), `haar-*.fig`, `bart-*.fig` |
| Texturen fürs Spiel | `python export.py tex` | `*.webp` |
| Outfits | `python export.py laessig street strand leder schick oldmoney` | `outfit-*.fig` |

`export.py` schreibt nach `../../figur` (oder nach `$ZIEL`). Farben und Stoffe je Outfit stehen in `farben.json`.

- `mh.py` Netz und Formregler laden · `rig.py` Knochen des Spiels · `pose.py` Haltungen und geschlossene Hand
- `outfits.py`, `cloth.py`, `wear.py`, `detail.py`, `shoes.py` Kleidung · `styles.py`, `look.py` Frisuren und Looks
- `skin.py`, `bodyskin.py`, `face.py`, `hair.py`, `fabric.py`, `tex.py` Bilder

**Dateiformat `.fig`**: `OCF1`, Länge (uint32), JSON-Kopf, Binärdaten. Der Kopf nennt je Teil Name, Punktzahl und für jedes
Attribut `[Byte-Anfang, Typ, Komponenten, Anzahl, min?, Schritt?]`. Gelesen wird das in `js/figur.js` (`unpack`).
