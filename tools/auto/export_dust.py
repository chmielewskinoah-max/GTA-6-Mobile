# Bringt den Harlan Dustcrown (dustcrown.py) ins Spiel: python export_dust.py <ziel.npz>, danach packen.py … dustcrown.
# Der Rost entsteht im Spiel (js/harlan.js). Hier bekommt jeder rostende Werkstoff nur eine eigene Farbe als Kennung.
# Spielachsen: x = links, y = oben, z = vorne (aus Blender: y, z, x).
import sys, os
import numpy as np
HIER = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HIER); ZIEL = sys.argv[1]
q = open(HIER + '/dustcrown.py').read().split('# ---------------------------------------------------------------- Bühne')[0]
q = q.replace("b.segments = 3", "b.segments = 1").replace("name='rohr', seg=8", "name='rohr', seg=6")
q = q.replace("a = Vector(achse).normalized(); u = a.orthogonal", "seg = 44 if seg == 56 else min(seg, RUND.get(name, 20)); a = Vector(achse).normalized(); u = a.orthogonal", 1)   # runde Teile gröber bauen statt kleinrechnen
RUND = {'felgenrand': 44, 'trommel': 28, 'nabe': 28, 'kappe': 24}
sys.argv = ['dustcrown.py', '/tmp']; G = {'__name__': 'dust', 'RUND': RUND}; exec(compile(q, 'dustcrown.py', 'exec'), G)
import bpy
from mathutils import Vector
from klein import teil, srgb
SZ = bpy.context.scene; RAD, ACHSEN = G['RAD'], G['ACHSEN']; MITTE = 0.01; SPUR = 0.855
FARBE = {'vinyl': (28,27,26), 'schwarz': (13,13,13), 'gummi': (29,29,29), 'weiss': (196,189,170), 'sitz': (105,60,40), 'arma': (48,40,34), 'felge': (150,151,153), 'stahl': (76,50,36),
         'licht': (255,246,226), 'rot': (214,20,14), 'orange': (188,104,18)}
CHROM, CHROMROST, STAHLROST = (200,202,203), (200,203,200), (61,60,62)   # Kennungen: wenig Rost, viel Rost, stark verrostet
FEIN = {'haut': 0.30, 'rohr|chrom': 0.45, 'rohr|schwarz': 0.35, 'rohr|vinyl': 0.4, 'rohr|arma': 0.5, 'rohr|lack': 0.4, 'stange': 0.45, 'dach': 0.12, 'heckrahmen': 0.12, 'asaeule': 0.2, 'bsaeule': 0.3,
        'csaeule': 0.25, 'frontscheibe': 0.3, 'heckscheibe': 0.3, 'seitenglas': 0.3, 'hinterglas': 0.3, 'kasten_innen': 1}
GROB = {'haut': 0.03, 'stange': 0.06, 'dach': 0.03, 'heckrahmen': 0.05, 'asaeule': 0.06, 'bsaeule': 0.1, 'csaeule': 0.08, 'frontscheibe': 0.06, 'heckscheibe': 0.06, 'seitenglas': 0.08, 'hinterglas': 0.08,
        'kasten_innen': 0.3, 'wand': 1}
RADTEILE = {'reifen', 'felgenrand', 'trommel', 'speiche', 'nabe', 'kappe', 'mutter'}
T = {}; ZAHL = {}
def dazu(g, P, N, f, name):
    if not len(P): return
    ZAHL[(g, name)] = ZAHL.get((g, name), 0)+len(P); T.setdefault(g, []).append((P, N, np.tile(np.array(f, np.uint8), (len(P), 1))))
for o in [o for o in SZ.collection.objects if o.type == 'MESH']:
    name = o.name.split('.')[0]; m = o.data.materials[0].name; c = sum((o.matrix_world @ Vector(v) for v in o.bound_box), Vector())/8
    zone = float(np.mean([a.value for a in o.data.attributes['rost'].data])); k = f'{name}|{m}'
    amrad = min(abs(c.x-a) for a in ACHSEN) < 0.02 and abs(abs(c.y)-SPUR) < 0.16 and abs(c.z-RAD) < 0.02
    if name in RADTEILE or (name == 'dreh' and amrad and m in ('schwarz', 'weiss')):
        if abs(c.x-ACHSEN[0]) > 0.42 or c.y < 0: continue          # ein Rad genügt: vorne links
        P, N = teil(o, 1); P = P-np.array([ACHSEN[0], SPUR, RAD]); f = {'chrom': (212,214,216)}.get(m) or FARBE[m]
        dazu('rad', P, N, f, name)
        if name == 'reifen' or m == 'schwarz': continue
        dazu('rad', P*[-1,-1,1], N*[-1,-1,1], f, name)              # Schauseite auch auf der anderen Seite (rechte Räder)
        continue
    lack = m == 'lack'; art = 'lack' if lack else 'glas' if m == 'glas' else 'licht' if m in ('licht', 'rot', 'orange') else 'trim'
    f = (255,255,255) if lack else (CHROMROST if zone > 0.2 else CHROM) if m == 'chrom' else STAHLROST if m == 'stahl' else FARBE.get(m, (255,255,255))
    P, N = teil(o, FEIN.get(k, FEIN.get(name, 1))); dazu('nah_'+art, P, N, f, k)
    d = o.dimensions; gross = sorted(d)[1]*sorted(d)[2]
    a = GROB.get(k, GROB.get(name, 0.5 if name == 'kasten' and gross > 0.02 and abs(c.x) > 1.2 or m in ('rot', 'licht') else 0))
    if name == 'kasten' and m == 'schwarz' and gross > 2: a = 0.4
    if a: P, N = teil(o, a); dazu('fern_'+art, P, N, f, k)
aus = {}
for g, L in T.items():
    P = np.concatenate([a for a, _, _ in L]); N = np.concatenate([b for _, b, _ in L]); C = np.concatenate([c for _, _, c in L])
    if g != 'rad': P = P-np.array([MITTE, 0, 0])
    aus[g+'_p'] = P[..., [1,2,0]].astype(np.float32); aus[g+'_n'] = N[..., [1,2,0]].astype(np.float32); aus[g+'_c'] = C
    print(g, len(P), np.round(aus[g+'_p'].min((0,1)),3), np.round(aus[g+'_p'].max((0,1)),3))
for k, v in sorted(ZAHL.items(), key=lambda q: -q[1])[:24]: print('  ', *k, v)
np.savez_compressed(ZIEL, **aus)
