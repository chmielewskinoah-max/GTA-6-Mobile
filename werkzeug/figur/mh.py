"""MakeHuman-Grundnetz (CC0-Daten) laden und formen. Einheiten: Meter, y oben, Blick +z, links = +x."""
import numpy as np, json, os, functools
D = __import__('os').environ.get('MAKEHUMAN', 'makehuman/makehuman/data').rstrip('/') + '/'
HERE = os.path.dirname(os.path.abspath(__file__))

@functools.lru_cache(None)
def base():
    v, vt, groups, cur = [], [], {}, None
    for l in open(D + '3dobjs/base.obj'):
        if l.startswith('v '): v.append([float(a) for a in l.split()[1:4]])
        elif l.startswith('vt '): vt.append([float(a) for a in l.split()[1:3]])
        elif l.startswith('g '): cur = l.split()[1]; groups.setdefault(cur, [])
        elif l.startswith('f '): groups[cur].append([[int(b) - 1 for b in a.split('/')[:2]] for a in l.split()[1:]])
    return np.array(v), np.array(vt), groups

@functools.lru_cache(None)
def target(name):
    d = np.zeros((19158, 3))
    for l in open(D + 'targets/' + name + '.target'):
        if l[0] in '#\n': continue
        a = l.split(); d[int(a[0])] = [float(x) for x in a[1:4]]
    return d

def macro(muscle=.75, weight=.5, height=.6, prop=.8, race=(.5, .25, .25)):
    """race = (kaukasisch, afrikanisch, asiatisch)"""
    out = {}
    for r, w in zip(('caucasian', 'african', 'asian'), race): out[f'macrodetails/{r}-male-young'] = w
    def tri(x, n): return {f'min{n}': max(0, 1 - 2 * x), f'average{n}': 1 - abs(2 * x - 1), f'max{n}': max(0, 2 * x - 1)}
    for m, a in tri(muscle, 'muscle').items():
        for g, b in tri(weight, 'weight').items():
            if a * b <= 0: continue
            out[f'macrodetails/universal-male-young-{m}-{g}'] = a * b
            h = 2 * height - 1
            if h: out[f'macrodetails/height/male-young-{m}-{g}-{"max" if h > 0 else "min"}height'] = abs(h) * a * b
            p = 2 * prop - 1
            if p: out[f'macrodetails/proportions/male-young-{m}-{g}-{"ideal" if p > 0 else "uncommon"}proportions'] = abs(p) * a * b
    return out

def shape(recipe):
    v = base()[0].copy()
    for k, w in recipe.items():
        if w == 0: continue
        if '/l-' in k:   # beide Seiten
            v += w * target(k); v += w * target(k.replace('/l-', '/r-'))
        else: v += w * target(k)
    return v

def finish(v):
    """Meter, Füße auf 0"""
    v = v * .1
    body = np.unique([c[0] for f in base()[2]['body'] for c in f])
    v[:, 1] -= v[body, 1].min()
    return v

@functools.lru_cache(None)
def rig():
    s = json.load(open(D + 'rigs/default.mhskel')); w = json.load(open(D + 'rigs/default_weights.mhw'))['weights']
    return s, w

def joints(v):
    s = rig()[0]
    J = {k: v[np.array(i)].mean(0) for k, i in s['joints'].items()}
    return {b: (J[d['head']], J[d['tail']], d['parent']) for b, d in s['bones'].items()}

def eyes(v):
    """feine Augen, an das Gesicht angepasst: Punkte, uv, Flächen"""
    o = D + 'eyes/high-poly/high-poly.'
    ov, vt, f = [], [], []
    for l in open(o + 'obj'):
        if l.startswith('v '): ov.append([float(a) for a in l.split()[1:4]])
        elif l.startswith('vt '): vt.append([float(a) for a in l.split()[1:3]])
        elif l.startswith('f '): f.append([[int(b) - 1 for b in a.split('/')[:2]] for a in l.split()[1:]])
    sc = {}; rows = []; on = False
    for l in open(o + 'mhclo'):
        a = l.split()
        if not a or a[0].startswith('#'): continue
        if a[0].endswith('_scale'): sc[a[0][0]] = abs(v[int(a[1])] - v[int(a[2])])['xyz'.index(a[0][0])] / float(a[3])
        elif a[0] == 'verts': on = True
        elif on and len(a) == 9: rows.append(a)
        elif on and len(a) == 1 and a[0].isdigit(): rows.append(a)
        elif on: on = False
    out = []
    for a in rows:
        if len(a) == 1: out.append(v[int(a[0])]); continue
        i = [int(x) for x in a[:3]]; w = np.array([float(x) for x in a[3:6]]); d = np.array([float(x) for x in a[6:9]])
        out.append((v[i] * w[:, None]).sum(0) + d * [sc['x'], sc['y'], sc['z']])
    return np.array(out), np.array(vt), f
