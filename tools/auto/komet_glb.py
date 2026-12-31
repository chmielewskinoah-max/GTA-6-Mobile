# Kessburg Komet: am Rechner umgeformtes Blender-Modell (einmaliger Schritt, nicht im Repo) → GLB für das Spiel: nach Werkstoffen zusammenfassen, verkleinern, Verdecktes weg, Emblem, Räder.
# Aufruf: python -I komet_glb.py <B.blend> <roh.glb>   danach: node glb_packen.mjs <roh.glb> modelle/komet.glb
# Aufbau wie bei fbx_glb.py: Szene 0 = karosserie, fluegel, rad_vl/vr/hl/hr (felge, kappe, sattel); Szene 1 = ferne. Achsen: x links, y oben, z vorn, Meter.
import sys, os, json, struct, math, warnings; warnings.filterwarnings('ignore')
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from klein import teil
QUELLE, ZIEL = sys.argv[1:3]
bpy.ops.wm.open_mainfile(filepath=QUELLE); SK = 0.785
FARBE = {'lack': (22,52,120), 'glas': (43,56,51), 'klar': (255,255,255), 'klavier': (16,13,12), 'schwarz': (9,9,9), 'kunststoff': (23,23,24), 'innen': (19,19,20), 'sitz': (50,48,46), 'chrom': (200,201,203), 'metall': (140,140,142), 'dunkelmetall': (75,75,78),
         'felge': (62,63,67), 'schale': (50,51,54), 'sattel': (176,14,18), 'rueck': (72,6,9), 'emblem': (17,44,96), 'licht_weiss': (242,248,255), 'licht_ring': (214,230,250), 'licht_rot': (196,10,12), 'licht_p0': (118,4,7), 'licht_p1': (88,3,5), 'licht_p2': (60,2,4), 'licht_p3': (92,3,6)}
ZU = {'lackneu': 'lack', 'glasdunkel': 'glas', 'schwarz': 'klavier', 'matt': 'kunststoff', 'schale': 'schale', 'chrom': 'chrom', 'wabe': 'schwarz', 'chip': 'licht_weiss', 'halo': 'licht_ring', 'klar': 'klar', 'rotglas': 'rueck', 'rotkern': 'licht_rot', 'Refletor': 'rueck',
      'Hexagono G': 'schwarz', 'Acrylic Opaque Black Dirty': 'kunststoff', 'Acrylic Opaque Black Dirty0': 'kunststoff', 'Base': 'kunststoff', 'Glass Mirror': 'chrom', 'DRL': 'klavier'}
WEG = ('Roda', 'Cubo', 'Pinça', 'Circle', 'boden', 'Limitador', 'Trava', 'Porta - Ved', 'Intercooler', 'Fundo', 'Borracha', 'Cola')   # Räder kommen einzeln dran, der Rest steckt unsichtbar innen
# Dreiecke je Werkstoff: nah und fern
NAH = {'lack': 18000, 'glas': 700, 'klavier': 2000, 'kunststoff': 4200, 'schwarz': 300, 'innen': 2200, 'sitz': 1300, 'chrom': 300, 'rueck': 330, 'schale': 500, 'dunkelmetall': 500}
FERN = {'lack': 1700, 'glas': 170, 'klavier': 330, 'kunststoff': 520, 'schale': 60, 'licht_weiss': 80, 'licht_rot': 70, 'licht_ring': 60}

netze = {}
def dazu(st, P, N): netze.setdefault(st, []).append((P, N))
def lies(o):
    """Dreiecke, Normalen, Werkstoffnummer – in Spielachsen"""
    me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles); co = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    tv = np.empty(n*3, np.int32); me.loop_triangles.foreach_get('vertices', tv); tl = np.empty(n*3, np.int32); me.loop_triangles.foreach_get('loops', tl); m = np.empty(n, np.int32); me.loop_triangles.foreach_get('material_index', m)
    cn = np.empty(len(me.loops)*3, np.float32); me.corner_normals.foreach_get('vector', cn); a = lambda q: np.stack([q[..., 0], q[..., 2], -q[..., 1]], -1)
    return a(co[tv].reshape(-1, 3, 3))*SK, a(cn.reshape(-1, 3)[tl].reshape(-1, 3, 3)), m
def objekt(P, N):
    v, j = np.unique(np.round(P.reshape(-1, 3), 5), axis=0, return_inverse=True); T = j.reshape(-1, 3); g = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T = T[g]; N = N[g]
    me = bpy.data.meshes.new('t'); me.from_pydata(v.tolist(), [], T.tolist()); L = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', L)
    if len(L) == 3*len(T): me.normals_split_custom_set(N.reshape(-1, 3).tolist())
    o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); return o
def kleiner(P, N, anzahl):
    if len(P) <= anzahl: return P, N
    o = objekt(P, N); r = teil(o, anzahl/len(P)); bpy.data.objects.remove(o); return r
def glanz(P, P0, N0):
    """Normalen vom Original, aber nur von Flächen, die in dieselbe Richtung zeigen (Blech liegt oft doppelt, falsche Treffer geben Flecken im Lack)"""
    F0 = np.cross(P0[:,1]-P0[:,0], P0[:,2]-P0[:,0]); l = np.linalg.norm(F0, axis=1); g = l > 1e-11; P0, N0, F0 = P0[g], N0[g], F0[g]/l[g][:, None]; F0 *= np.sign((F0*N0.mean(1)).sum(1))[:, None]
    b = BVHTree.FromPolygons(P0.reshape(-1, 3).tolist(), np.arange(len(P0)*3).reshape(-1, 3).tolist()); F = np.cross(P[:,1]-P[:,0], P[:,2]-P[:,0]); F /= np.maximum(np.linalg.norm(F, axis=1, keepdims=True), 1e-12); N = np.zeros_like(P); M = P.mean(1)
    for i in range(len(P)):
        for e in range(3):
            p = P[i, e]*.9+M[i]*.1; L = b.find_nearest_range(Vector(p), .012); best, wert = None, 1e9
            for ort, _, k, ab in L:
                c = F0[k]@F[i]
                if abs(c) > .6 and ab+.012*(1-abs(c)) < wert: wert = ab+.012*(1-abs(c)); best = (np.array(ort), k, np.sign(c))
            if best is None: N[i, e] = F[i]; continue
            q, k, s = best; A, B, C = P0[k]; v0, v1, v2 = B-A, C-A, q-A; d00, d01, d11, d20, d21 = v0@v0, v0@v1, v1@v1, v2@v0, v2@v1; de = d00*d11-d01*d01+1e-20; v = (d11*d20-d01*d21)/de; w = (d00*d21-d01*d20)/de; n = N0[k, 0]*(1-v-w)+N0[k, 1]*v+N0[k, 2]*w; N[i, e] = n/max(1e-9, np.linalg.norm(n))*s
    return P, N
unbekannt = {}
alle = list(bpy.data.objects); fluegel = []; teile = {}; MULDE = []
FEIN = ('lamellen', 'wabenrand', 'zier', 'chromring', 'chipbett', 'schale', 'wabenbett', 'gehaeuse', 'rahmen', 'fin', 'spl')   # nicht verkleinern
for o in alle:
    if o.type != 'MESH' or o.name.startswith(WEG): continue
    P, N, m = lies(o); namen = [s.material.name if s.material else '' for s in o.material_slots] or ['']
    for k in np.unique(m):
        n = namen[min(k, len(namen)-1)]; w = m == k; p, q = P[w], N[w]
        if o.name.startswith('innen_'): st = 'sitz' if 'Suede' in n else 'dunkelmetall' if 'Brushed' in n else 'innen'
        elif o.name.startswith('prismen'):
            for e in range(4): dazu(f'licht_p{e}', p[e::4], q[e::4])
            continue
        elif n == 'glasdunkel' and o.name.startswith('Retrovisor'): st = 'chrom'
        elif n == 'glasdunkel' and o.name.startswith('Lataria'): st = 'klavier'
        elif o.name.startswith('Saída Escape'): st = 'dunkelmetall'
        else:
            st = ZU.get(n)
            if not st: unbekannt[n] = unbekannt.get(n, 0)+len(p); st = 'kunststoff'
        if o.name.startswith('Spoiler'): fluegel.append((st, p, q)); continue
        if o.name.startswith('mulde'): MULDE.append((p, q)); continue
        if o.name.startswith(FEIN): dazu(st, p, q); continue
        teile.setdefault(st, []).append((o.name, p, q))
print('nicht zugeordnet → Kunststoff:', unbekannt)
def glatt(P, winkel=40):
    """Normalen neu: Mittel der Nachbarflächen, die weniger als winkel Grad abknicken"""
    F = np.cross(P[:,1]-P[:,0], P[:,2]-P[:,0]); A = np.linalg.norm(F, axis=1); g = A > 1e-10; P, F, A = P[g], F[g]/A[g][:,None], A[g]; N = np.zeros_like(P); c = math.cos(math.radians(winkel)); orte = {}
    for i, t in enumerate(np.round(P, 4)):
        for e in range(3): orte.setdefault(tuple(t[e]), []).append((i, e))
    for L in orte.values():
        i = np.array([q[0] for q in L]); s = F[i]@F[i].T; w = A[i]; n = ((np.abs(s) > c)*np.sign(s)*w[None])@F[i]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        for q, (k, e) in enumerate(L): N[k, e] = n[q]
    return P, N
# große Einzelteile vorab kleinrechnen, damit feine Kleinteile beim Zusammenfassen nicht verschwinden
for st, L in teile.items():
    ziel = NAH.get(st, 10**9); ges = sum(len(p) for _, p, _ in L); g = np.array([len(p) for _, p, _ in L], float)
    if ges > ziel:
        # Gewicht: Fläche und (gedämpft) Feinheit; Reste wandern zu den Teilen, die noch etwas hergeben
        A = np.array([np.linalg.norm(np.cross(p[:,1]-p[:,0], p[:,2]-p[:,0]), axis=1).sum() for _, p, _ in L]); w = np.sqrt(A)*g**0.33; z = np.zeros(len(L)); offen = np.ones(len(L), bool)
        for _ in range(12):
            rest = ziel-z[~offen].sum(); z[offen] = rest*w[offen]/w[offen].sum(); voll = offen & (z >= g)
            if not voll.any(): break
            z[voll] = g[voll]; offen &= ~voll
    else: z = g
    if st in ('innen', 'sitz'): dazu(st, *kleiner(*(np.concatenate([t[i] for t in L]) for i in (1, 2)), ziel)); continue
    for (nm, p, q), k in zip(L, z):
        if st == 'lack' and (len(p) < 2200 or k >= len(p)): dazu(st, p, q); continue     # schon sparsam: unverändert
        P, N = kleiner(p, q, max(8, int(k))); dazu(st, *(glanz(P, p, q) if st == 'lack' else (P, N)))
nah = {st: tuple(np.concatenate([t[i] for t in L]) for i in (0, 1)) for st, L in netze.items()}; print('vor Sichtprüfung', {k: len(p) for k, (p, _) in nah.items()})

for st in ('kunststoff', 'klavier'): nah[st] = glatt(nah[st][0])
# ---------------------------------------------------------------- altes Blech in den Lampenlöchern ausschneiden (Dreiecke am Rand teilen), Leuchtflächen nach außen drehen
def ausschneiden(P, N):
    """Karosserie unter den Lampenmulden weg: jedes Dreieck entlang der Blickrichtung mit dem Umriss beschneiden"""
    for z in bpy.context.scene['loch'].split(';')[:-1]:
        w = np.array([float(v) for v in z.split()]).reshape(-1, 3); w = np.stack([w[:, 0], w[:, 2], -w[:, 1]], 1); C = w[0]*SK; d = w[1]; U = w[2:]*SK; U = U-(U@d)[:, None]*d; M = U.mean(0); nah_ = (np.abs((P.mean(1)-C)@d) < .3) & (np.sign(P.mean(1)[:, 0]) == np.sign(C[0])); kanten = []
        for a, b in zip(U, np.roll(U, -1, 0)): n = np.cross(b-a, d); n /= np.linalg.norm(n); n *= np.sign(n@(a-M)); kanten.append((n, n@a))
        S = np.stack([P@n-c for n, c in kanten], -1); trifft = nah_ & ~(S.min(1) > 0).any(-1); neu = []
        for i in np.where(trifft)[0]:
            rest = [(P[i, e], N[i, e]) for e in range(3)]
            for n, c in kanten:     # Stück außerhalb dieser Kante bleibt, der Rest wird weiter beschnitten
                aus, inn = [], []
                for (p, q), (p2, q2) in zip(rest, rest[1:]+rest[:1]):
                    s, s2 = p@n-c, p2@n-c; (aus if s > 0 else inn).append((p, q))
                    if (s > 0) != (s2 > 0): f = s/(s-s2); m = (p+(p2-p)*f, q+(q2-q)*f); aus.append(m); inn.append(m)
                neu += [(aus[0], aus[k], aus[k+1]) for k in range(1, len(aus)-1)]; rest = inn
                if len(rest) < 3: break
        P, N = [np.concatenate([X[~trifft], np.array([[v[j] for v in t] for t in neu]).reshape(-1, 3, 3)]) for j, X in enumerate((P, N))]
    return P, N
P, N = ausschneiden(*nah['lack']); nah['lack'] = tuple(np.concatenate([X, *[t[i] for t in MULDE]]) for i, X in enumerate((P, N))); print('Lampenloch', len(P), '+ Mulden', len(nah['lack'][0])-len(P))
for k in nah:
    if not k.startswith('licht'): continue
    P, N = nah[k]; n = np.cross(P[:, 1]-P[:, 0], P[:, 2]-P[:, 0]); aus = np.where(P[:, :1, 2] > 0, n@np.array([0, .57, .82])[:, None], n@np.array([0, .3, -1])[:, None])[:, 0] < 0; P[aus] = P[aus][:, ::-1]; N[aus] = N[aus][:, ::-1]

# ---------------------------------------------------------------- verdeckte Flächen weg (Scheiben sind durchsichtig, Räder verdecken nichts)
Q = np.concatenate([p for k, (p, _) in nah.items() if k not in ('glas', 'klar')]); baum = BVHTree.FromPolygons(Q.reshape(-1, 3).tolist(), np.arange(len(Q)*3).reshape(-1, 3).tolist())
R = [Vector((math.sqrt(1-y*y)*math.cos(a), y, math.sqrt(1-y*y)*math.sin(a))) for n in range(80) for y, a in [(max(-0.99, min(0.99, -0.2+1.19*(n+0.5)/80)), n*2.39996)]]
def sichtbar(t):
    n = np.cross(t[1]-t[0], t[2]-t[0]); l = np.linalg.norm(n)
    if l < 1e-10: return False
    n = Vector(n/l); m = t.mean(0); D = sorted(R, key=lambda r: -abs(r.dot(n)))
    for p in (m, t[0]*.8+m*.2, t[1]*.8+m*.2, t[2]*.8+m*.2):
        for r in D:
            c = r.dot(n)
            if abs(c) > 0.03 and baum.ray_cast(Vector(p)+(n if c > 0 else -n)*0.0007, r, 9)[0] is None: return True
    return False
for k in list(nah):
    if k in ('glas', 'klar') or k.startswith('licht'): continue
    P, N = nah[k]; s = np.array([sichtbar(t) for t in P]); nah[k] = P[s], N[s]
print('sichtbar', {k: len(p) for k, (p, _) in nah.items()}, sum(len(p) for p, _ in nah.values()))

# ---------------------------------------------------------------- Emblem: Komet (Kugel mit drei Schweifen auf blauem Schild), Haube und Heckblende, dazu die Naben
def flach(P): P = np.array(P, float); n = np.cross(P[:,1]-P[:,0], P[:,2]-P[:,0]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); return P, np.repeat(n[:, None], 3, 1)
def emblem(q, r, nk=20):
    """q(u, v, t) → Punkt; liefert {werkstoff: Dreiecke}"""
    T = {'chrom': [], 'emblem': []}; band = lambda L, a, b, c, d: L.extend([(a, b, c), (a, c, d)]); w = [2*math.pi*i/nk for i in range(nk+1)]; k = lambda f, a, t: q(r*f*math.cos(a), r*f*math.sin(a), t)
    for a, b in zip(w, w[1:]):
        for (f1, t1), (f2, t2) in [((1, -.004), (1, .003)), ((1, .003), (.86, .0045)), ((.86, .0045), (.82, .002))]: band(T['chrom'], k(f1, a, t1), k(f1, b, t1), k(f2, b, t2), k(f2, a, t2))
        T['emblem'].append((k(.82, a, .002), k(.82, b, .002), q(0, 0, .002)))
    # Kern unten links, Schweife nach oben rechts
    s = math.sqrt(.5); e = lambda l, b, t: q(r*(l*s-b*s), r*(l*s+b*s), t)
    for i in range(10):
        a, b = 2*math.pi*i/10, 2*math.pi*(i+1)/10; T['chrom'].append((e(-.34+.2*math.cos(a), .2*math.sin(a), .003), e(-.34+.2*math.cos(b), .2*math.sin(b), .003), e(-.34, 0, .0055)))
    for b0, l1, d in ((0, .72, .075), (.19, .5, .05), (-.19, .5, .05)): T['chrom'].append((e(-.1, b0-d, .0035), e(l1, b0*1.25, .003), e(-.1, b0+d, .0035)))
    return {st: flach(L) for st, L in T.items()}
HUELLE = BVHTree.FromPolygons(Q.reshape(-1, 3).tolist(), np.arange(len(Q)*3).reshape(-1, 3).tolist())
def aussen(ort, richtung, r):
    d = Vector(richtung).normalized(); H = [HUELLE.ray_cast(Vector(ort)-d*2+Vector((x, y, 0)), d, 5) for x, y in ((0, 0), (r*.6, 0), (-r*.6, 0), (0, r*.4), (0, -r*.4))]; H = [h for h in H if h[0] is not None]
    n = np.mean([np.array(h[1])*(-1 if h[1].dot(d) > 0 else 1) for h in H], 0); n[0] = 0; n /= np.linalg.norm(n); o = np.array(H[0][0]); o[0] = 0; s = np.cross([0, 1, 0], n); s /= np.linalg.norm(s); h = np.cross(n, s)
    print('Emblem', np.round(o, 3), np.round(n, 2)); return lambda u, v, t: o+s*u+h*v+n*(t+.0015)
fern = {k: kleiner(*nah[k], z) for k, z in FERN.items() if k in nah}
for q in (aussen((0, 0.62, 2.0), (0, -0.75, -0.66), .036), aussen((0, 0.735, -2.0), (0, 0, 1), .034)):
    for st, (P, N) in emblem(q, .036).items(): nah[st] = tuple(np.concatenate([a, b]) for a, b in zip(nah[st], (P, N))) if st in nah else (P, N)
FL = {}
for st, p, q in fluegel: FL.setdefault(st, []).append((p, q))
FL = {st: kleiner(*(np.concatenate([t[i] for t in L]) for i in (0, 1)), {'lack': 420, 'kunststoff': 700}.get(st, 200)) for st, L in FL.items()}; f = [kleiner(P, N, 110) for P, N in FL.values()]; fern['kunststoff'] = tuple(np.concatenate([fern['kunststoff'][i]]+[t[i] for t in f]) for i in (0, 1))
for st, (P, _) in {**nah}.items(): print(' ', st, len(P), np.round(P.reshape(-1, 3).min(0), 2), np.round(P.reshape(-1, 3).max(0), 2))

# ---------------------------------------------------------------- Räder (Vorlage: links; Dir = links)
nm = lambda s: next(o for o in alle if o.name == s)
sattel_h = next(o for o in alle if o.name.startswith('Pinça P') and o.name.endswith('.001'))
info = {'raeder': {}}; mitte = {}
for ort, n in (('vl', 'RodaDianteira 245/35Z R19 1'), ('hl', 'RodaTraseira 305/35Z R20 1')):
    P = lies(nm(n))[0].reshape(-1, 3); a, b = P.min(0), P.max(0); c = (a+b)/2; mitte[ort] = c; info['raeder'][ort] = {'mitte': [round(float(v), 4) for v in c], 'r': round(float(b[1]-a[1])/2, 4), 'b': round(float(b[0]-a[0]), 4)}
P, N, _ = lies(nm('Roda T - Dir')); P = P-mitte['vl']; b = np.abs(P.reshape(-1, 3)); print('Felge', np.round(P.reshape(-1, 3).min(0), 3), np.round(P.reshape(-1, 3).max(0), 3), 'r/R', round(b[:, 1].max()/info['raeder']['vl']['r'], 3))
FELGE = [('felge', *kleiner(P, N, 2500))]
def ringe(prof, nk, st, x0=0):
    """Drehteil um die Radachse: prof = [(x, r)]"""
    T = []; w = [2*math.pi*i/nk for i in range(nk+1)]; p = lambda x, r, a: (x+x0, r*math.cos(a), r*math.sin(a))
    for (x1, r1), (x2, r2) in zip(prof, prof[1:]):
        for a, b in zip(w, w[1:]): T += [(p(x1, r1, a), p(x1, r1, b), p(x2, r2, b)), (p(x1, r1, a), p(x2, r2, b), p(x2, r2, a))]
    return (st, *flach(T))
S = lies(nm('Roda Traseira1'))[0]-mitte['vl']; s = S.reshape(-1, 3); rs = float(np.abs(s[:, 1]).max()); xs = float(s[:, 0].max()); print('Scheibe', round(rs, 3), 'x', np.round([s[:, 0].min(), xs], 3))
FELGE += [ringe([(-.012, rs), (0, rs), (0, rs*.62)], 40, 'metall', xs), ringe([(.002, rs*.62), (.006, rs*.6), (.006, .03)], 28, 'dunkelmetall', xs)]
L = []
for i in range(36):   # Lochbild der Scheibe
    for k, f in enumerate((.70, .80, .90)):
        a = 2*math.pi*(i+k/3)/36; y, z = rs*f*math.cos(a), rs*f*math.sin(a); e = [(xs+.0012, y+.0045*math.cos(t), z+.0045*math.sin(t)) for t in (0, 1.571, 3.142, 4.712)]; L += [(e[0], e[1], e[2]), (e[0], e[2], e[3])]
FELGE.append(('schwarz', *flach(L)))
# Nabenkappe mit Emblem: sitzt außen in der Felgenmitte, dreht sich nicht
rk = .036; m = np.hypot(P[..., 1], P[..., 2]).max(1) < .06; xk = float(P[m][..., 0].max()) if m.any() else .03; print('Nabe x', round(xk, 3)); xk += .004
KAPPE = [ringe([(-.03, rk*1.12), (0, rk*1.12), (.003, rk*1.0)], 20, 'felge', xk)]+[(st, *t) for st, t in emblem(lambda u, v, t: np.array([xk+t+.001, v, -u]), rk, 16).items()]
SATTEL = {}
for ort, n, z in (('vl', 'Pinça', 620), ('hl', sattel_h.name, 520)): P, N, _ = lies(nm(n)); SATTEL[ort] = [('sattel', *kleiner(P-mitte[ort], N, z))]; b = SATTEL[ort][0][1].reshape(-1, 3); print('Sattel', ort, np.round(b.min(0), 3), np.round(b.max(0), 3))

# ---------------------------------------------------------------- GLB schreiben
bin_ = bytearray(); views = []; acc = []; meshes = []; nodes = []; stoffe = []; lin = lambda c: ((c/255+0.055)/1.055)**2.4 if c > 10 else c/255/12.92
def material(s):
    if s not in stoffe: stoffe.append(s)
    return stoffe.index(s)
def daten(a, typ, ziel, mm=False):
    while len(bin_) % 4: bin_.append(0)
    views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': a.nbytes, 'target': ziel}); bin_.extend(a.tobytes()); e = {'bufferView': len(views)-1, 'componentType': {np.dtype('float32'): 5126, np.dtype('uint32'): 5125}[a.dtype], 'count': len(a), 'type': typ}
    if mm: e['min'], e['max'] = [float(v) for v in a.min(0)], [float(v) for v in a.max(0)]
    acc.append(e); return len(acc)-1
def netz(name, L):
    prim = []
    for s, P, N in L:
        if not len(P): continue
        a = np.concatenate([P.reshape(-1, 3), N.reshape(-1, 3)], 1).astype(np.float32); _, i, j = np.unique(np.concatenate([np.round(a[:, :3], 4), np.round(a[:, 3:], 3)], 1), axis=0, return_index=True, return_inverse=True); n = a[i, 3:]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
        prim.append({'attributes': {'POSITION': daten(a[i, :3], 'VEC3', 34962, True), 'NORMAL': daten(n, 'VEC3', 34962)}, 'indices': daten(j.reshape(-1).astype(np.uint32), 'SCALAR', 34963), 'material': material(s)})
    meshes.append({'name': name, 'primitives': prim}); print(f'  {name}', sum(len(P) for _, P, _ in L)); return len(meshes)-1
def knoten(name, **k): nodes.append({'name': name, **k}); return len(nodes)-1
liste = lambda d: [(s, P, N) for s, (P, N) in d.items()]
auto = [knoten('karosserie', mesh=netz('karosserie', liste(nah))), knoten('fluegel', mesh=netz('fluegel', liste(FL)))]; mf, mk = netz('felge', FELGE), netz('kappe', KAPPE); ms = {o: netz(f'sattel_{o[0]}', SATTEL[o]) for o in SATTEL}
for ort in ('vl', 'hl'): auto.append(knoten(f'rad_{ort}', translation=info['raeder'][ort]['mitte'], children=[knoten(f'{n}_{ort}', mesh=m) for n, m in (('felge', mf), ('kappe', mk), ('sattel', ms[ort]))]))
ferne = [knoten('ferne', mesh=netz('ferne', liste(fern)))]
def mat_(s):
    e = {'name': s, 'pbrMetallicRoughness': {'baseColorFactor': [*[round(lin(c), 5) for c in FARBE[s]], 0.45 if s in ('glas', 'klar') else 1], 'metallicFactor': 0, 'roughnessFactor': 0.5}, 'doubleSided': True}
    if s in ('glas', 'klar'): e['alphaMode'] = 'BLEND'
    return e
j = {'asset': {'version': '2.0', 'generator': 'komet_glb.py'}, 'scene': 0, 'scenes': [{'name': 'auto', 'nodes': auto, 'extras': info}, {'name': 'ferne', 'nodes': ferne}], 'nodes': nodes, 'meshes': meshes, 'materials': [mat_(s) for s in stoffe], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}
J = json.dumps(j).encode(); J += b' '*(-len(J) % 4); bin_ += b'\0'*(-len(bin_) % 4)
open(ZIEL, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28+len(J)+len(bin_))+struct.pack('<II', len(J), 0x4E4F534A)+J+struct.pack('<II', len(bin_), 0x004E4942)+bytes(bin_)); print(info, os.path.getsize(ZIEL))
