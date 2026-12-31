# Bringt den Nerevo Abisso (zaffiro.py) und seine sieben Räder (raeder.py) ins Spiel; arbeitet wie export.py.
# Aufruf: python export_nerevo.py karosserie <ordner>/nerevo-k.npz   ·   python export_nerevo.py rad <ordner>/nerevo-r.npz
# danach: python packen.py <ordner> <ziel.bin> nerevo ; gzip -9 -n -c <ziel.bin> > modelle/nerevo.ocm
# Karosserie ohne Flügel, dazu die vier Heckflügel als eigene Teile (fl1 bis fl4). Räder ohne Reifen (die kommen aus js/reifen.js),
# Rad, Kappe mit dem Manta und Bremssattel getrennt, Mitte im Ursprung, linke Seite.
import sys, os, json, types
import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np
from mathutils import Vector
HIER = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HIER)
WAS, ZIEL = sys.argv[1], sys.argv[2]
import kit
from klein import teil, srgb
kit.studio = lambda *a, **k: None
_kasten, _dreh = kit.kasten, kit.dreh
def kasten(*a, **k):
    o = _kasten(*a, **k)
    for m in o.modifiers: m.segments = 1
    return o
SEG = {'felgenrand': 52, 'felgenkante': 52, 'scheibe': 40, 'scheibentopf': 26, 'kolben': 12, 'nabe': 28, 'nabenspiegel': 28, 'nabenring': 28, 'titanrohr': 20, 'strahlerring': 12, 'linse': 12, 'rohrgrund': 14, 'pralltopf': 14, 'radgrund': 20}
kit.kasten = kasten; kit.dreh = lambda mitte, achse, pts, m, seg=40, name='dreh': _dreh(mitte, achse, pts, m, min(seg, SEG.get(name, 24)), name)
q = open(HIER+'/raeder.py').read()             # Felgen gröber teilen
for a, b in (('st = 0.011', 'st = 0.034'), ('r.simplify(0.0008)', 'r.simplify(0.0028)')): assert a in q; q = q.replace(a, b)
raeder = types.ModuleType('raeder'); raeder.__file__ = HIER+'/raeder.py'; exec(compile(q, 'raeder.py', 'exec'), raeder.__dict__); sys.modules['raeder'] = raeder
raeder.reifen = lambda *a, **k: None

FARBE = {'klavier': (16,13,12), 'carbon': (41,41,51), 'carbonmatt': (41,41,51), 'schwarz': (10,10,10), 'schild': (203,204,198), 'dunkelmetall': (70,70,74), 'anzeige': (70,125,205),
         'led': (236,244,255), 'strahler': (255,250,240), 'rled': (255,36,26), 'rot': (255,30,24), 'rotdunkel': (84,14,14), 'kunst': (22,21,21), 'arma': (27,25,24), 'seetief': (18,84,92)}
LICHT = {'led', 'strahler', 'rled', 'rot'}; GLAS = {'glas', 'glasdunkel'}; WEG = {'lampenglas', 'ruecklichtglas'}
# Anteil der Dreiecke, der bleibt (Name | Werkstoff); sonst alles bzw. in der Ferne nichts
NAH = {'haut0': 0.135, 'haut1': 0.10, 'wand|schwarz': 0.28, 'wand|kunst': 0.4, 'wand|carbon': 0.4, 'wand|klavier': 0.5, 'haut7': 0.10, 'haut9': 0.14, 'haut6': 0.10, 'haut5': 0.22, 'haut3': 0.36, 'haut8': 0.22, 'haut11': 0.5,
       'haut12': 0.5, 'haut13': 0.5, 'gitter': 0.4, 'rippe': 0.5, 'buerzel_lack': 0.4, 'buerzel_klavier': 0.5, 'buerzel_carbon': 0.5, 'fluegel_lack': 0.42, 'fluegel_carbon': 0.36, 'fluegel_klavier': 0.5, 'ruecken': 0.34, 'hutze': 0.6, 'emblem': 0.45, 'emblem|klavier': 0.25, 'rinne': 0.4, 'lamelle': 0.5, 'zierlinie': 0.5,
       'lichtleiter': 0.55, 'schriftzug': 0.6, 'canard': 0.6, 'steg': 0.6, 'spiegelrand': 0.5, 'frontsplitter': 0.6, 'hecksplitter': 0.6, 'lenkrad': 0.35, 'sitzwange': 0.6, 'sitzpolster': 0.7, 'spiegelkappe': 0.8, 'stuetze': 0.4, 'hohlkehle': 0.5, 'kanaltrenner': 0.6, 'nasenfluegel': 0.7}
FERN = {'haut0': 0.0125, 'haut1': 0.018, 'haut7': 0.012, 'haut6': 0.014, 'haut8': 0.03, 'haut5': 0.035, 'haut9': 0.015, 'haut12': 0.12, 'haut13': 0.12, 'haut3': 0.04, 'fluegel_lack': 0.04, 'fluegel_carbon': 0.03, 'fluegel_licht': 0.3, 'ruecken': 0.035,
        'hutze': 0.06, 'lichtleiter': 0.08, 'linse': 0.05, 'frontsplitter': 0.12, 'hecksplitter': 0.1, 'spiegelkappe': 0.12, 'spiegelarm': 0.12, 'blende': 0.2, 'schweller': 0.05, 'stuetze': 0.05}
RAD = {'speiche': 0.85, 'aeroscheibe': 0.8, 'felgenrand': 0.6, 'scheibe': 0.6, 'emblem': 0.45, 'emblem|klavier': 0.25, 'sattel': 0.6, 'kolben': 0.5, 'lochung': 0.5, 'sattelschrift': 0.8}
SATTEL = {'sattel', 'sattelschrift', 'kolben'}; KAPPE = {'nabenspiegel', 'nabenring', 'emblem'}
T = {}; ZAHL = {}

def dazu(gruppe, o, anteil, M=(0, 0, 0)):
    """Teil o (je Werkstoff getrennt) kleingerechnet zur Gruppe legen, M = neuer Ursprung"""
    if not anteil: return
    name = o.name.split('.')[0]; P, N = teil(o, anteil)
    if not len(P): return
    m = o.data.materials[0].name; f = FARBE.get(m) or tuple(srgb(c) for c in bpy.data.materials[m].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value[:3])
    ZAHL[(gruppe, name, m)] = ZAHL.get((gruppe, name, m), 0)+len(P); T.setdefault(gruppe, []).append((P-np.array(M), N, np.tile(np.array(f, np.uint8), (len(P), 1))))
def einzeln(o):
    """Teil mit mehreren Werkstoffen in eines je Werkstoff zerlegen"""
    me = o.data
    if len(me.materials) < 2: return [o]
    aus = []; V = [tuple(v.co) for v in me.vertices]; name = o.name.split('.')[0]
    for i, m in enumerate(me.materials):
        F = [tuple(p.vertices) for p in me.polygons if p.material_index == i]
        if F: benutzt = sorted({v for f in F for v in f}); neu = {v: k for k, v in enumerate(benutzt)}; aus.append(kit.netz(name, [V[v] for v in benutzt], [tuple(neu[v] for v in f) for f in F], m, 40))
    return aus
anteil = lambda tab, name, m, sonst: tab.get(f'{name}|{m}', tab.get(name, sonst))
teile = lambda O: [e for o in O if o.type == 'MESH' for e in einzeln(o)]

if WAS == 'karosserie':
    q = open(HIER+'/zaffiro.py').read().replace('bpy.ops.wm.read_factory_settings(use_empty=True)', ''); raeder.rad = lambda *a, **k: None
    sys.argv = ['zaffiro.py', '/tmp', '1', 'spoiler1,spoiler2,spoiler3,spoiler4']; G = {'__name__': '__main__', '__file__': HIER+'/zaffiro.py'}; exec(compile(q, 'zaffiro.py', 'exec'), G)
    FL = {o: nr for nr, O in G['FLUEGEL_TEILE'].items() for o in O}; MITTE = 0.125
    for o in list(bpy.context.scene.collection.objects):
        if o.type != 'MESH' or not o.data.materials: continue
        nr = FL.get(o)
        for e in einzeln(o):
            name = e.name.split('.')[0]; m = e.data.materials[0].name
            if m in WEG: continue
            art = 'lack' if m == 'lack' else 'glas' if m in GLAS else 'licht' if m in LICHT else 'trim'; vor = f'fl{nr}_' if nr else ''
            dazu(f'{vor}nah_{art}', e, anteil(NAH, name, m, 1), (MITTE, 0, 0))
            if not nr or nr == 1: dazu(f'fern_{art}', e, anteil(FERN, name, m, 0), (MITTE, 0, 0))
    info = {'achse': [G['FR']-MITTE, G['HR']-MITTE], 'rad': {'r': [G['RV'], G['RH']], 'b': [0.270, 0.345], 'x': [G['k_']('y4', x)-G['RADEIN'][x < 0]-b/2 for x, b in ((G['FR'], 0.270), (G['HR'], 0.345))]}}
else:
    W = raeder.stoffe()
    for d in range(1, 8):
        alt = set(bpy.data.objects); raeder.rad((0, 0, 0.35), 1, 0.35, 0.27, d, W)
        for e in teile([o for o in bpy.data.objects if o not in alt]):
            name = e.name.split('.')[0]; m = e.data.materials[0].name; a = anteil(RAD, name, m, 1); g = 'sattelV' if name in SATTEL else 'kappe' if name in KAPPE else f'rad{d-1}'
            if g == f'rad{d-1}' or d == 1: dazu(g, e, a, (0, 0, 0.35))
            elif g == 'kappe' and d == 6: dazu('kappe5', e, a, (0, 0, 0.35))
    alt = set(bpy.data.objects); raeder.rad((0, 0, 0.385), 1, 0.385, 0.345, 1, W, False, 0.078)
    for e in teile([o for o in bpy.data.objects if o not in alt]):
        name = e.name.split('.')[0]
        if name in SATTEL: dazu('sattelH', e, anteil(RAD, name, e.data.materials[0].name, 1), (0, 0, 0.385))
    info = {}
aus = {}
for g, L in T.items():
    P, N, C = (np.concatenate([a[i] for a in L]) for i in range(3)); aus[g+'_p'] = P[..., [1,2,0]].astype(np.float32); aus[g+'_n'] = N[..., [1,2,0]].astype(np.float32); aus[g+'_c'] = C
    print(g, len(P), np.round(aus[g+'_p'].min((0,1)),3), np.round(aus[g+'_p'].max((0,1)),3))
for k, v in sorted(ZAHL.items(), key=lambda q: -q[1])[:70]: print('  ', *k, v)
aus['info'] = json.dumps(info); print(info); np.savez_compressed(ZIEL, **aus)
