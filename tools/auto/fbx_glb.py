# Wandelt ein fremdes Automodell (Text-FBX) in eine GLB für das Spiel um: Markenzeichen weg, nie sichtbare Flächen weg, Rest verkleinert.
# Aufruf: python fbx_glb.py <modell.fbx> <roh.glb>   danach: node glb_packen.mjs <roh.glb> modelle/turmalin.glb   (npm-Pakete: siehe dort)
# Aufbau der GLB: Szene 0 = Auto (karosserie, fluegel, rad_vl, rad_vr, rad_hl, rad_hr mit Drehpunkt in der Radmitte, darunter felge, reifen, kappe, sattel),
# Szene 1 = grobe Karosserie für die Ferne. Der Werkstoff steckt im Material (Name und Farbe), das Spiel macht daraus Eckenfarben (js/glb.js).
# Achsen wie im Spiel: x links, y oben, z vorn, Meter. Das Modell war ein Rechtslenker, darum ist die Karosserie gespiegelt.
import sys, os, json, struct, math, warnings; warnings.filterwarnings('ignore')
import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
HIER = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HIER)
from fbxtext import lies, kind, kinder
from klein import teil
QUELLE, ZIEL = sys.argv[1], sys.argv[2]
MITTE = np.array([0.98354, -0.0025, -2.2146])            # Wagenmitte im Original (Meter)
# Weg: Ringe vorn und hinten, Ringe in den Naben, Typenschilder und Schriftzüge an Grill, Kotflügel und Heck
MARKE = {6, 14, 158, 166, 79, 80, 81, 83, 84, 85, 86, 87}
GLASWEG = {'glass_lamp'}                                 # Abdeckung der Leuchten: im Spiel ohne Glas
# Werkstoffe im Spiel (sRGB); teileStoff in js/raeder.js erkennt an der Farbe Carbon, Klavierlack, Metall und Kunststoff
FARBE = {'lack': (200,11,44), 'glas': (43,56,51), 'klavier': (16,13,12), 'carbon': (41,41,51), 'schwarz': (9,9,9), 'kunststoff': (23,23,24), 'innen': (17,17,18), 'himmel': (37,35,36), 'leder': (188,189,176), 'schild': (203,204,198), 'gummi': (27,27,27),
         'chrom': (200,201,203), 'felge': (177,177,180), 'alu': (150,151,154), 'metall': (140,140,142), 'dunkelmetall': (75,75,78), 'rueck': (88,14,14), 'licht_weiss': (240,246,255), 'licht_rot': (255,30,24)}
ZU = {'body_color': 'lack', 'glass_window': 'glas', 'glass_projector': 'licht_weiss', 'light': 'licht_weiss', 'tail_light_red_1': 'licht_rot', 'tail_light_red_2': 'rueck', 'tail_light_red_3': 'rueck', 'black_gloss': 'klavier', 'black_matt': 'kunststoff',
      'grille': 'schwarz', 'trim': 'carbon', 'interior_roof': 'himmel', 'interior_1': 'innen', 'interior_2': 'leder', 'chrome': 'chrom', 'rims_1': 'felge', 'Aluminium_1': 'alu', 'Aluminum_2': 'metall', 'FrontColor': 'metall', 'metal_1': 'metall', 'metal_2': 'dunkelmetall', 'tyre': 'gummi'}
EIGEN = {133: 'schild', 119: 'dunkelmetall'}          # Kennzeichen, Tankdeckel
FLUEGEL = {42}                                           # Heckflügel als eigenes Teil (Werkstatt)
# Anteil der sichtbaren Dreiecke, der bleibt
NAH = {'lack': 0.80, 'glas': 1, 'licht_weiss': 0.6, 'licht_rot': 0.8, 'leder': 0.6, 'dunkelmetall': 0.35, 'alu': 0.45, 'metall': 0.5, 'chrom': 0.7, 'klavier': 0.75, 'kunststoff': 0.65, 'carbon': 0.8, 'rueck': 0.8}
FERN = {'lack': 1500, 'glas': 170, 'licht_weiss': 60, 'licht_rot': 60, 'klavier': 420, 'carbon': 160, 'kunststoff': 420, 'chrom': 60, 'schwarz': 60, 'rueck': 90}
RAD = {'felge': 0.46, 'reifen': 0.6, 'kappe': 0.7, 'scheibe': 0.6, 'sattel': 0.7}

W = lies(QUELLE); O = kind(W, 'Objects'); C = [c[1] for c in kinder(kind(W, 'Connections'), 'C')]
name = lambda k: k[1][1].split('::')[-1]
M = {k[1][0]: k for k in kinder(O, 'Model')}; G = {k[1][0]: k for k in kinder(O, 'Geometry')}; MT = {k[1][0]: name(k) for k in kinder(O, 'Material')}
eltern = {c[1]: c[2] for c in C if c[1] in M}; geo = {c[2]: c[1] for c in C if c[1] in G}; mat = {c[2]: MT[c[1]] for c in C if c[1] in MT}
RADGRUPPE = {'Group2': 'vl', 'Group11': 'hl', 'Group169': 'vr', 'Group178': 'hr'}

def dreiecke(g):
    V = kind(g, 'Vertices')[1][0].reshape(-1, 3)/1000; L = kind(g, 'LayerElementNormal'); N = kind(L, 'Normals')[1][0].reshape(-1, 3); f = []; T = []
    assert kind(L, 'MappingInformationType')[1][0] == 'ByVertice'
    for v in kind(g, 'PolygonVertexIndex')[1][0].astype(int):
        f.append(v if v >= 0 else ~v)
        if v < 0: T += [(f[0], f[i], f[i+1]) for i in range(1, len(f)-1)]; f = []
    T = np.array(T); return V[T], N[T]
def sauber(P, N):
    """entartete und doppelte Dreiecke weg"""
    g = np.linalg.norm(np.cross(P[:,1]-P[:,0], P[:,2]-P[:,0]), axis=1) > 1e-9; P, N = P[g], N[g]; k = [tuple(sorted(map(tuple, np.round(t, 5)))) for t in P]; _, i = np.unique(np.array(k).reshape(len(k), -1), axis=0, return_index=True); i.sort(); return P[i], N[i]
def objekt(P, N, stoff):
    me = bpy.data.meshes.new('t'); me.from_pydata([tuple(p) for p in P.reshape(-1, 3)], [], [(3*i, 3*i+1, 3*i+2) for i in range(len(P))])
    n = N.reshape(-1, 3); l = np.linalg.norm(n, axis=1, keepdims=True); me.normals_split_custom_set([tuple(q) for q in n/np.where(l < 1e-6, 1, l)])
    me.materials.append(bpy.data.materials.get(stoff) or bpy.data.materials.new(stoff)); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); return o
def glatt(P, winkel=38):
    """Normalen neu: an jeder Ecke das Mittel der Nachbarflächen, die weniger als winkel Grad abknicken (im Original teils kantig). Gleiche Ecken werden so auch gemeinsam gespeichert."""
    if not len(P): return P, P
    F = np.cross(P[:,1]-P[:,0], P[:,2]-P[:,0]); A = np.linalg.norm(F, axis=1); g = A > 1e-10; P, F, A = P[g], F[g]/A[g][:,None], A[g]; N = np.zeros_like(P); c = math.cos(math.radians(winkel)); orte = {}
    for i, t in enumerate(np.round(P, 4)):
        for e in range(3): orte.setdefault(tuple(t[e]), []).append((i, e))
    for L in orte.values():
        i = np.array([q[0] for q in L]); d = F[i]@F[i].T; w = np.array([math.acos(max(-1, min(1, (lambda a, b: a@b/(np.linalg.norm(a)*np.linalg.norm(b)+1e-12))(P[k,(e+1)%3]-P[k,e], P[k,(e+2)%3]-P[k,e])))) for k, e in L])*np.sqrt(A[i])
        n = ((d > c)*w[None])@F[i]; n /= np.linalg.norm(n, axis=1, keepdims=True)
        for q, (k, e) in enumerate(L): N[k, e] = n[q]
    return P, N
def kleiner(P, N, anteil):
    if anteil >= 1 or len(P) < 12: return P, N
    o = objekt(P, N, 'x'); r = teil(o, anteil); bpy.data.objects.remove(o); return r

KAROSSE = []; RAEDER = {k: [] for k in RADGRUPPE.values()}; alle = 0
for i, k in M.items():
    if i not in geo: continue
    nr = int(name(k)[4:]); P, N = dreiecke(G[geo[i]]); alle += len(P); j = i; ort = None
    while eltern.get(j) in M: j = eltern[j]; ort = RADGRUPPE.get(name(M[j]), ort)
    if nr in MARKE or mat[i] in GLASWEG: continue
    P, N = sauber(P-MITTE, N); stoff = EIGEN.get(nr, ZU[mat[i]])
    if ort: RAEDER[ort].append((mat[i], len(P), stoff, P, N))
    else: P = (P*[-1,1,1])[:, ::-1]; N = (N*[-1,1,1])[:, ::-1]; KAROSSE.append((nr, stoff, P, N))
print('Original', alle, 'Dreiecke, Karosserie ohne Marken', sum(len(t[2]) for t in KAROSSE))

# ---------------------------------------------------------------- nie sichtbare Flächen: Strahlen in 72 Richtungen (auch schräg von unten), Glas ist durchsichtig, Räder verdecken nichts
fest = [t for t in KAROSSE if t[1] != 'glas']; Q = np.concatenate([t[2] for t in fest]); baum = BVHTree.FromPolygons([tuple(p) for p in Q.reshape(-1, 3)], [(3*i, 3*i+1, 3*i+2) for i in range(len(Q))])
R = [(math.sqrt(1-y*y)*math.cos(a), y, math.sqrt(1-y*y)*math.sin(a)) for n in range(72) for y, a in [(-0.22+1.2*(n+0.5)/72, n*2.39996)]]; R = [Vector(r) for r in R if abs(r[1]) <= 1]
def sichtbar(t):
    n = np.cross(t[1]-t[0], t[2]-t[0]); n = Vector(n/np.linalg.norm(n)); m = t.mean(0); D = sorted(R, key=lambda r: -abs(r.dot(n)))
    for p in (m, t[0]*.8+m*.2, t[1]*.8+m*.2, t[2]*.8+m*.2):
        for r in D:
            s = n if r.dot(n) > 0 else -n
            if abs(r.dot(n)) > 0.03 and baum.ray_cast(Vector(p)+s*0.0006, r, 9)[0] is None: return True
    return False
nah = {}; fluegel = []
for nr, stoff, P, N in KAROSSE:
    if nr in FLUEGEL: fluegel.append((stoff, P, N)); continue
    if stoff != 'glas': s = np.array([sichtbar(t) for t in P]); P, N = P[s], N[s]
    if len(P): nah.setdefault(stoff, []).append((P, N))
nah = {k: tuple(np.concatenate([t[i] for t in L]) for i in (0, 1)) for k, L in nah.items()}; print('sichtbar', sum(len(p) for p, _ in nah.values()), {k: len(p) for k, (p, _) in nah.items()})
# eigenes Emblem (geschliffener Stein: Sechseck mit Mittelfacette) statt der Markenzeichen, vorn auf der Haube und hinten in der Mitte
HAUT = BVHTree.FromPolygons([tuple(p) for p in nah['lack'][0].reshape(-1, 3)], [(3*i, 3*i+1, 3*i+2) for i in range(len(nah['lack'][0]))])
def emblem(y, z, r):
    o, n, _, _ = HAUT.ray_cast(Vector((0.004, y, z*3)), Vector((0, 0, -math.copysign(1, z)))); o = np.array(o); n = np.array(n); n *= math.copysign(1, n[2]*z); n[0] = 0; n /= np.linalg.norm(n); o[0] = 0
    s = np.cross([0, 1, 0], n); s /= np.linalg.norm(s); h = np.cross(n, s); q = lambda k, f, t: o+s*(math.sin(k*math.pi/3)*r*f)+h*(math.cos(k*math.pi/3)*r*1.15*f)+n*t; hell, dunkel = [], []
    band = lambda L, a, b, c, d: L.extend([(a, b, c), (a, c, d)])
    for k in range(6):
        for (f1, t1), (f2, t2) in [((1, -.004), (1, .004)), ((1, .004), (.8, .0055)), ((.8, .0055), (.76, .002))]: band(hell, q(k, f1, t1), q(k+1, f1, t1), q(k+1, f2, t2), q(k, f2, t2))
        band(dunkel, q(k, .76, .002), q(k+1, .76, .002), q(k+1, .4, .005), q(k, .4, .005)); hell.append((q(k, .4, .005), q(k+1, .4, .005), o+n*.0065))
    for L, st in ((hell, 'chrom'), (dunkel, 'rueck')): P = np.array(L); nah[st] = tuple(np.concatenate([nah[st][i], x]) for i, x in enumerate(glatt(P, 20)))
fern = {k: kleiner(*nah[k], min(1, z/len(nah[k][0]))) for k, z in FERN.items() if k in nah}; f = np.concatenate([t[1] for t in fluegel]), np.concatenate([t[2] for t in fluegel]); f = kleiner(*f, 0.25); fern['carbon'] = tuple(np.concatenate([fern['carbon'][i], f[i]]) for i in (0, 1))
nah = {k: kleiner(P, N, NAH.get(k, 1)) for k, (P, N) in nah.items()}
emblem(0.569, 1, 0.034); emblem(0.713, -1, 0.034)
FL = [(s, *kleiner(P, N, 0.8)) for s, P, N in fluegel]

# ---------------------------------------------------------------- Räder: linkes Vorderrad als Vorlage für alle, Sattel vorn und hinten eigen
def rad(ort):
    B = np.concatenate([t[3] for t in RAEDER[ort] if t[0] == 'tyre']).reshape(-1, 3); c = (B.min(0)+B.max(0))/2; T = {}
    for m, n, stoff, P, N in RAEDER[ort]:
        b = (P-c).reshape(-1, 3); art = {'tyre': 'reifen', 'rims_1': 'felge'}.get(m)
        if not art: art = 'sattel' if abs(b[:,2].mean()) > 0.08 else 'scheibe' if np.abs(b[:,1]).max() > 0.12 else 'kappe'
        T.setdefault(art, []).append((stoff, P-c, N))
    return c, (B.max(0)-B.min(0)), T
info = {'raeder': {}}; SATZ = {}
for ort in ('vl', 'hl', 'vr', 'hr'):
    c, g, T = rad(ort); info['raeder'][ort] = {'mitte': [round(float(v), 4) for v in c], 'r': round(float(g[1]/2), 4), 'b': round(float(g[0]), 4)}; SATZ[ort] = T
print(info, {k: [(s, len(p)) for s, p, _ in L] for k, L in SATZ['vl'].items()})
klein = lambda L, a: [(s, *kleiner(P, N, a)) for s, P, N in L]
FELGE = klein(SATZ['vl']['felge'], RAD['felge'])+klein(SATZ['vl'].get('scheibe', []), RAD['scheibe']); KAPPE = klein(SATZ['vl']['kappe'], RAD['kappe']); REIFEN = {o: klein(SATZ[o]['reifen'], RAD['reifen']) for o in ('vl', 'hl')}; SATTEL = {o: klein(SATZ[o]['sattel'], RAD['sattel']) for o in ('vl', 'hl')}

# ---------------------------------------------------------------- GLB schreiben
bin_ = bytearray(); views = []; acc = []; meshes = []; nodes = []; stoffe = []
lin = lambda c: ((c/255+0.055)/1.055)**2.4 if c > 10 else c/255/12.92
def material(s):
    if s in stoffe: return stoffe.index(s)
    stoffe.append(s); return len(stoffe)-1
def daten(a, typ, ziel, mm=False):
    while len(bin_) % 4: bin_.append(0)
    views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': a.nbytes, 'target': ziel}); bin_.extend(a.tobytes())
    e = {'bufferView': len(views)-1, 'componentType': {np.dtype('float32'): 5126, np.dtype('uint32'): 5125}[a.dtype], 'count': len(a), 'type': typ}
    if mm: e['min'], e['max'] = [float(v) for v in a.min(0)], [float(v) for v in a.max(0)]
    acc.append(e); return len(acc)-1
def netz(name, L):
    prim = []
    for s, P, N in L:
        P, N = glatt(P)
        if not len(P): continue
        a = np.concatenate([P.reshape(-1, 3), N.reshape(-1, 3)], 1).astype(np.float32); _, i, j = np.unique(np.round(a, 4), axis=0, return_index=True, return_inverse=True); n = a[i, 3:]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
        prim.append({'attributes': {'POSITION': daten(a[i, :3], 'VEC3', 34962, True), 'NORMAL': daten(n, 'VEC3', 34962)}, 'indices': daten(j.reshape(-1).astype(np.uint32), 'SCALAR', 34963), 'material': material(s)})
    meshes.append({'name': name, 'primitives': prim}); print(f'  {name}', sum(len(P) for _, P, _ in L)); return len(meshes)-1
def knoten(name, **k): nodes.append({'name': name, **k}); return len(nodes)-1
liste = lambda d: [(s, P, N) for s, (P, N) in d.items()]
auto = [knoten('karosserie', mesh=netz('karosserie', liste(nah))), knoten('fluegel', mesh=netz('fluegel', FL))]
mf, mk = netz('felge', FELGE), netz('kappe', KAPPE); mr = {o: netz(f'reifen_{o[0]}', REIFEN[o]) for o in REIFEN}; ms = {o: netz(f'sattel_{o[0]}', SATTEL[o]) for o in SATTEL}
for ort in ('vl', 'vr', 'hl', 'hr'):
    l = ort[0]+'l'; r = ort[1] == 'r'; c = info['raeder'][l]['mitte']; s = ms[('h' if ort[0] == 'v' else 'v')+'l'] if r else ms[l]    # rechts um 180 Grad gedreht: dort passt der Sattel der anderen Achse
    auto.append(knoten(f'rad_{ort}', translation=[-c[0] if r else c[0], c[1], c[2]], **({'rotation': [0, 1, 0, 0]} if r else {}), children=[knoten(f'{n}_{ort}', mesh=m) for n, m in (('felge', mf), ('reifen', mr[l]), ('kappe', mk), ('sattel', s))]))
ferne = [knoten('ferne', mesh=netz('ferne', liste(fern)))]
def mat_(s):
    f = [round(lin(c), 5) for c in FARBE[s]]; e = {'name': s, 'pbrMetallicRoughness': {'baseColorFactor': [*f, 0.45 if s == 'glas' else 1], 'metallicFactor': {'chrom': 1, 'felge': 0.8, 'alu': 0.8, 'metall': 0.7, 'dunkelmetall': 0.7, 'lack': 0.3}.get(s, 0), 'roughnessFactor': {'chrom': 0.1, 'klavier': 0.1, 'glas': 0.05, 'lack': 0.25, 'felge': 0.3}.get(s, 0.5)}, 'doubleSided': True}
    if s == 'glas': e['alphaMode'] = 'BLEND'
    if s.startswith('licht'): e['emissiveFactor'] = [round(v*.6, 4) for v in f]
    return e
j = {'asset': {'version': '2.0', 'generator': 'fbx_glb.py'}, 'scene': 0, 'scenes': [{'name': 'auto', 'nodes': auto, 'extras': info}, {'name': 'ferne', 'nodes': ferne}], 'nodes': nodes, 'meshes': meshes, 'materials': [mat_(s) for s in stoffe], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}
J = json.dumps(j).encode(); J += b' '*(-len(J) % 4); bin_ += b'\0'*(-len(bin_) % 4)
open(ZIEL, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28+len(J)+len(bin_))+struct.pack('<II', len(J), 0x4E4F534A)+J+struct.pack('<II', len(bin_), 0x004E4942)+bytes(bin_))
z = lambda L: sum(len(P) for _, P, _ in L); w = z(FELGE)+z(KAPPE); print('Auto nah', z(liste(nah))+z(FL), '+ 4 Räder', 4*w+2*sum(z(L) for L in (*REIFEN.values(), *SATTEL.values())), '= gesamt', z(liste(nah))+z(FL)+4*w+2*sum(z(L) for L in (*REIFEN.values(), *SATTEL.values())), '; Ferne', z(liste(fern)), '; Bytes', os.path.getsize(ZIEL))
