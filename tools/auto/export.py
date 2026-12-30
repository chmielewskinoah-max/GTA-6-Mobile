# Bringt ein Fahrzeugmodell (skarn.py) ins Spiel: baut es, rechnet jedes Teil klein, übernimmt die glatten Normalen
# vom feinen Original und schreibt kompakte Dateien (Zwischenschritt .npz, danach packen.py).
# Aufruf: FORM=1|2 python export.py karosserie <ziel.npz>   ·   FORM=1 FELGE=0..6 python export.py rad <ziel.npz>
# Spielachsen: x = links, y = oben, z = vorne (aus Blender: y, z, x).
import sys, os, json
import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from shapely.geometry import Polygon
HIER = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HIER)
WAS, ZIEL = sys.argv[1], sys.argv[2]
FORM = int(os.environ.get('FORM', 1))
import kit
kit.buehne = lambda *a, **k: None
_kasten = kit.kasten
def kasten(*a, **k):
    o = _kasten(*a, **k)
    for m in o.modifiers: m.segments = 1
    return o
kit.kasten = kasten
RUND = {'reifen': 44, 'felgenrand': 52, 'felgenring': 48, 'scheibe': 36, 'scheibentopf': 24, 'nabenkappe': 36, 'nabenspiegel': 32, 'kolben': 14, 'kolbendeckel': 14, 'blende': 20, 'titanrohr': 20, 'strahlerring': 18, 'linse': 18, 'linsenrand': 18}
_dreh = kit.dreh
def dreh(mitte, achse, profilpts, m, seg=40, name='dreh'): return _dreh(mitte, achse, profilpts, m, min(seg, RUND.get(name, 32)), name)   # runde Teile gleichmäßig gröber statt kleingerechnet
kit.dreh = dreh
def schlicht(teile, tol):
    out = []
    for teil in teile:
        t = []
        for ring in teil:
            if len(ring) < 4: continue
            p = Polygon(ring).simplify(tol); r = list(p.exterior.coords)[:-1] if not p.is_empty and p.geom_type == 'Polygon' else []
            if len(r) > 2: t.append(r)
        if t: out.append(t)
    return out
q = open(HIER + '/skarn.py').read().replace('bpy.ops.wm.read_factory_settings(use_empty=True)', '')
q = q.replace("'frencini.json')))\n", "'frencini.json')))\nNAME = {'schrift': schlicht(NAME['schrift'], 0.0022), 'grund': schlicht(NAME['grund'], 0.0030)}\n")
q = q.replace("flaeche(NAME['schrift'], 1.0, 0.006, 0.001, 0)", "flaeche(schlicht(NAME['schrift'], 0.0045), 1.0, 0.006, 0, 0)")
q = q.replace("0.385, 0.0050, 0.0010, -0.0006,", "0.385, 0.0050, 0, 0,").replace("0.385, 0.0030, 0.0003, 0,", "0.385, 0.0030, 0, 0,")
sys.argv = ['skarn.py', '/tmp', '1', 'x']
G = {'__name__': '__main__', '__file__': HIER + '/skarn.py', 'schlicht': schlicht}
exec(compile(q, 'skarn.py', 'exec'), G)

SZ = bpy.context.scene
MITTE = 0.045                                  # Fahrzeugmitte (Blender-x) – im Spiel liegt sie bei z = 0
def srgb(c): c = max(0, min(1, c)); return round(255*(12.92*c if c < 0.0031308 else 1.055*c**(1/2.4)-0.055))
FARBE = {'klavier': (16,13,12), 'carbon': (41,41,51), 'carbonmatt': (41,41,51), 'schwarz': (10,10,10), 'schild': (203,204,198), 'dunkelmetall': (70,70,74),
         'led': (236,244,255), 'strahler': (255,250,240), 'rled': (255,36,26), 'rot': (255,30,24), 'orange': (120,50,10)}
LICHT = {'led', 'strahler', 'rled', 'rot'}; LACKE = {'lack'}; GLAS = {'glas', 'glasdunkel'}; WEG = {'lampenglas', 'ruecklichtglas'}
# Anteil der Dreiecke, der bleibt (Name | Werkstoff); Rest: 'sonst'
FEIN = {'haut0': 0.20, 'wand|schwarz': 0.16, 'wand|kunst': 0.20, 'wand|klavier': 0.4, 'haut3': 0.10, 'haut2': 0.14, 'haut20': 0.08, 'haut22': 0.12, 'haut18': 0.15, 'haut4': 0.35,
        'dachspoiler': 0.35, 'rinne': 0.5, 'verbreiterung': 0.3, 'blende': 0.35, 'titanrohr': 0.36, 'haut13': 0.2, 'haut17': 0.2, 'haut6': 0.45, 'haut23': 0.3, 'strahlerring': 0.35,
        'heckspoiler': 0.4, 'haut21': 0.4, 'haut5': 0.5, 'haut15': 0.3, 'linse': 0.3, 'haut10': 0.35, 'haut11': 0.45, 'rohr': 0.4, 'spiegelkappe': 0.5, 'haut16': 0.3, 'frontsplitter': 0.6,
        'hecksplitter': 0.6, 'haut8': 0.5, 'haut14': 0.6, 'haut9': 0.5, 'haut24': 0.3, 'spiegelfuss': 0.35, 'spiegelkern': 0.3, 'spiegelunterteil': 0.5, 'wange': 0.5, 'linsenrand': 0.4, 'dreh': 0.4,
        'schriftgrund': 0.7, 'emblem': 0.5, 'emblem|klavier': 0.2, 'lichtleiter': 0.5, 'lamelle': 0.36, 'rippe': 0.36, 'haut26': 0.08, 'haut7': 0.4, 'haut19': 0.3, 'haut25': 0.3,
        'wand|stahlmatt': 0.3, 'wand|carbon': 0.5, 'spiegelglas': 0.5, 'haut12': 0.5, 'kasten': 0.8}
GROB = {'haut0': 0.0165, 'haut5': 0.05, 'haut6': 0.04, 'haut8': 0.05, 'haut9': 0.06, 'haut4': 0.05, 'haut10': 0.03, 'haut3': 0.02, 'haut2': 0.03, 'haut20': 0.02, 'haut22': 0.03, 'verbreiterung': 0.05,
        'haut23': 0.03, 'haut13': 0.03, 'haut15': 0.05, 'haut21': 0.05, 'haut11': 0.06, 'haut12': 0.15, 'lichtleiter': 0.08, 'linse': 0.03, 'dachspoiler': 0.035, 'frontsplitter': 0.1, 'spiegelkappe': 0.08,
        'spiegelunterteil': 0.1, 'heckspoiler': 0.05, 'radhaus': 0.3, 'haut17': 0.04, 'haut14': 0.12}
RADFEIN = {'reifen': 0.42, 'felgenrand': 0.5, 'felgenring': 0.55, 'scheibe': 0.36, 'scheibentopf': 0.3, 'lochung|dunkelmetall': 0, 'lochung|schwarz': 0.4, 'scheibenbolzen': 0, 'nabenkappe': 0.36, 'nabenspiegel': 0.12, 'emblem': 0.7, 'emblem|klavier': 0.2,
           'sattel': 0.42, 'kolben': 0.22, 'kolbendeckel': 0.2, 'belag|schwarz': 0, 'belag|dunkelmetall': 0.4, 'rohr': 0.2, 'dreh': 0.5, 'speiche': 1, 'platte': 0.7, 'einlage': 0.7, 'kante': 1, 'schraube': 1}
FEST = {'sattel', 'sattelschrift', 'sattelfenster', 'kolben', 'kolbendeckel', 'belag', 'rohr'}; KAPPE = {'nabenkappe', 'nabenspiegel', 'emblem'}

def teil(o, anteil):
    """Dreiecke eines Teils: Ecken (n,3,3), Normalen (n,3,3) – verkleinert, Normalen vom Original"""
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
    me.calc_loop_triangles(); co = np.array([v.co for v in me.vertices]); tr = np.array([t.vertices for t in me.loop_triangles]); lo = np.array([t.loops for t in me.loop_triangles])
    cn = np.array([c.vector for c in me.corner_normals]); P = co[tr]; N = cn[lo]
    if anteil >= 1: return P, N
    baum = BVHTree.FromPolygons([tuple(c) for c in co], [tuple(int(i) for i in t) for t in tr])
    k = bpy.data.objects.new('k', me); SZ.collection.objects.link(k); d = k.modifiers.new('d', 'DECIMATE'); d.ratio = anteil; d.use_collapse_triangulate = True
    dg.update(); m2 = bpy.data.meshes.new_from_object(k.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(k)
    m2.calc_loop_triangles(); c2 = np.array([v.co for v in m2.vertices]); t2 = np.array([t.vertices for t in m2.loop_triangles])
    if not len(t2): return P[:0], N[:0]
    Q = c2[t2]; g = np.cross(Q[:,1]-Q[:,0], Q[:,2]-Q[:,0]); l = np.linalg.norm(g, axis=1); ok = l > 1e-10; Q = Q[ok]; g = g[ok]/l[ok][:,None]; M = Q.mean(1); out = np.zeros_like(Q)
    for i in range(len(Q)):
        for e in range(3):
            p = Q[i,e]*0.88+M[i]*0.12; r = baum.find_nearest(Vector(p)); n = g[i]
            if r[0] is not None:
                a, b, c = P[r[2]]; v0 = b-a; v1 = c-a; v2 = np.array(r[0])-a; d00 = v0@v0; d01 = v0@v1; d11 = v1@v1; d20 = v2@v0; d21 = v2@v1; de = d00*d11-d01*d01
                if abs(de) > 1e-18:
                    v = (d11*d20-d01*d21)/de; w = (d00*d21-d01*d20)/de; h = N[r[2],0]*(1-v-w)+N[r[2],1]*v+N[r[2],2]*w; hl = np.linalg.norm(h)
                    if hl > 1e-6 and (h/hl)@g[i] > 0.25: n = h/hl
            out[i,e] = n
    return Q, out

T = {}
ZAHL = {}
def dazu(gruppe, P, N, m):
    if not len(P): return
    ZAHL[(gruppe, name, m)] = ZAHL.get((gruppe, name, m), 0)+len(P)
    b = bpy.data.materials[m]; f = FARBE.get(m) or tuple(srgb(c) for c in b.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value[:3])
    T.setdefault(gruppe, []).append((P, N, np.tile(np.array(f, np.uint8), (len(P), 1))))
def anteil(tab, name, m, sonst): return 1 if name in RUND and tab is not GROB else tab.get(f'{name}|{m}', tab.get(name, sonst))
teile = [o for o in SZ.collection.objects if o.type == 'MESH']; X = G['lx'](1.47)
if WAS == 'karosserie':
    for o in teile:
        name = o.name.split('.')[0]; m = o.data.materials[0].name if o.data.materials else None
        if not m or m in WEG: continue
        c = sum((o.matrix_world @ Vector(v) for v in o.bound_box), Vector())/8
        rad_ = any(abs(c.x-s*X) < 0.45 for s in (1, -1)) and abs(c.y) > 0.70 and c.z < 0.86 and name in {'reifen','felgenrand','felgenring','scheibe','scheibentopf','lochung','scheibenbolzen','nabenkappe','nabenspiegel','sattel','sattelschrift','sattelfenster','kolben','kolbendeckel','belag','speiche','kante','platte','einlage','schraube','emblem','dreh'}
        if rad_ or (name == 'rohr' and m == 'stahl'): continue
        art = 'lack' if m in LACKE else 'glas' if m in GLAS else 'licht' if m in LICHT else 'trim'; klappe = name.startswith('heckspoiler')
        for stufe, tab, sonst in (('nah', FEIN, 1), ('fern', GROB, 0)):
            a = anteil(tab, name, m, sonst)
            if klappe and stufe == 'nah':
                a = 0.4 if name == 'heckspoiler' else 0.3 if name == 'heckspoiler_unten' else 1
                P, N = teil(o, a); dazu('klappe', P, N, 'lack'); continue
            if name == 'heckspoiler_unten' or name == 'heckspoiler_rand' or not a: continue
            P, N = teil(o, a)
            if name in ('schriftzug', 'schriftgrund'): k = np.cross(P[:,1]-P[:,0], P[:,2]-P[:,0]); k /= np.maximum(1e-12, np.linalg.norm(k, axis=1))[:,None]; w = N.mean(1)[:,0] < -0.5; P, N = P[w], N[w]
            dazu(f'{stufe}_{art}', P, N, m)
    info = {'klappe': [G['hz'](G['PZ']), G['lx'](G['PX'])-MITTE, G['WINKEL']], 'achse': [G['lx'](1.47)-MITTE, G['lx'](-1.47)-MITTE]}
else:
    for o in teile:
        name = o.name.split('.')[0]; m = o.data.materials[0].name if o.data.materials else None
        c = sum((o.matrix_world @ Vector(v) for v in o.bound_box), Vector())/8
        if c.y < 0.70 or abs(c.z-0.41) > 0.45 or name.startswith('haut') or name in ('wand', 'kasten', 'radhaus', 'radhauswand', 'verbreiterung', 'wange', 'lichtleiter', 'rippe', 'rinne'): continue
        for vorn in (True, False):
            if abs(c.x-(X if vorn else -X)) > 0.43 or (not vorn and name not in FEST): continue
            if name == 'rohr' and m != 'stahl' or name == 'dreh' and (m != 'schwarz' or c.y < 0.8): continue
            if name not in RADFEIN and name not in FEST and name not in KAPPE: continue
            a = anteil(RADFEIN, name, m, 1)
            if not a: continue
            P, N = teil(o, a); P = P-np.array([X if vorn else -X, 0.8915, 0.41])
            if name == 'sattelschrift': w = N.mean(1)[:,1] > 0.5; P, N = P[w], N[w]
            if name == 'lochung' and len(P): m = 'schwarz'
            dazu(('sattelV' if vorn else 'sattelH') if name in FEST else 'kappe' if name in KAPPE else 'rad', P, N, m)
    info = {}
aus = {}
for g, L in T.items():
    P = np.concatenate([a for a, _, _ in L]); N = np.concatenate([b for _, b, _ in L]); C = np.concatenate([c for _, _, c in L])
    if WAS == 'karosserie': P = P-np.array([MITTE, 0, 0])
    aus[g+'_p'] = P[..., [1,2,0]].astype(np.float32); aus[g+'_n'] = N[..., [1,2,0]].astype(np.float32); aus[g+'_c'] = C; print(g, len(P), np.round(aus[g+'_p'].min((0,1)),3), np.round(aus[g+'_p'].max((0,1)),3))
for k, v in sorted(ZAHL.items(), key=lambda q: -q[1])[:28]: print('  ', *k, v)
aus['info'] = json.dumps(info); print(info); np.savez_compressed(ZIEL, **aus)
