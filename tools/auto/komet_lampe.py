# Scheinwerfer des Perihel Komet: tiefes schwarzes Gehäuse unter der klaren Kuppel, darin vier einzelne Projektoren, die waagerecht nach vorn zeigen.
# Aufruf: python -I komet_lampe.py <roh.glb von komet_glb.py> <ziel.glb>. Achsen: x links, y oben, z vorn, Meter.
import sys, json, struct, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
QUELLE, ZIEL = sys.argv[1:3]
# Linse: Lichtfarben von der Mitte (hell) zum Rand (dunkel) – die Leuchten sind im Spiel unbeleuchtet gezeichnet, der Verlauf macht sie rund
FARBE = {'lampe_schwarz': (.0045, .0045, .0050), 'lampe_grau': (.017, .017, .0185), 'licht_l0': (1, 1, 1), 'licht_l1': (.88, .95, 1), 'licht_l2': (.64, .77, .95), 'licht_l3': (.40, .53, .74), 'licht_l4': (.21, .30, .46), 'licht_l5': (.09, .135, .23), 'licht_l6': (.028, .043, .08), 'licht_l7': (.008, .012, .022), 'licht_bogen': (.92, .97, 1)}
b = open(QUELLE, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20+n]); BIN = bytearray(b[28+n:])
NAME = [m['name'] for m in J['materials']]; netz = {k['name']: J['meshes'][k['mesh']] for k in J['nodes'] if 'mesh' in k}
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC3': 3}[a['type']]
    return np.frombuffer(bytes(BIN), {5126: '<f4', 5125: '<u4'}[a['componentType']], a['count']*c, v.get('byteOffset', 0)).reshape(-1, c)
klar = next(p for p in netz['karosserie']['primitives'] if NAME[p['material']] == 'klar'); GP, GI = acc(klar['attributes']['POSITION']).astype(float), acc(klar['indices']).reshape(-1, 3)
def rand(s):
    """Randlinie der Kuppel auf Seite s als Punktfolge"""
    v, j = np.unique(np.round(GP, 4), axis=0, return_inverse=True); T = j.reshape(-1)[GI]; T = T[(v[T][:, :, 0]*s > 0).all(1)]; z = {}
    for t in T:
        for a, c in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            if a != c: k = (min(a, c), max(a, c)); z[k] = z.get(k, 0)+1
    nb = {}
    for (a, c), q in z.items():
        if q == 1: nb.setdefault(a, []).append(c); nb.setdefault(c, []).append(a)
    w = max(nb, key=lambda i: v[i][2]); weg = [w]; vor = None
    while True:
        k = next((q for q in nb[weg[-1]] if q != vor and q not in weg[1:]), None); vor = weg[-1]
        if k is None or k == w: break
        weg.append(k)
    return v[weg]
TEILE, FERN = {}, {}
# ---------------------------------------------------------------- Glaskuppel flacher: Wölbung über der Randebene auf FLACH ihrer Höhe
FLACH = .66; UM = {s: rand(s) for s in (1, -1)}
for s, U in UM.items():
    c = U.mean(0); n = np.linalg.svd(U-c)[2][2]; n *= np.sign(n[1]); e1 = np.cross(n, [0, 0, 1.]); e1 /= np.linalg.norm(e1); e2 = np.cross(n, e1); g = GP[:, 0]*s > 0; q = GP[g]-c; w = lambda v: np.arctan2(v@e2, v@e1); r = lambda v: np.hypot(v@e1, v@e2)
    o = np.argsort(w(U-c)); q_ = np.clip(r(q)/np.interp(w(q), w(U-c)[o], r(U-c)[o], period=2*math.pi), 0, 1); GP[g] -= np.outer((1-FLACH)*.088*(1-q_**2.4)**.6, n); print('Kuppel über Rand: vorher', round(float((q@n).max()), 3), 'jetzt', round(float(((GP[g]-c)@n).max()), 3))
def ersetze(i, a): v = J['bufferViews'][J['accessors'][i]['bufferView']]; o = v.get('byteOffset', 0); a = a.astype('<f4'); BIN[o:o+a.nbytes] = a.tobytes(); return a
a = ersetze(klar['attributes']['POSITION'], GP); J['accessors'][klar['attributes']['POSITION']].update(min=[float(x) for x in a.min(0)], max=[float(x) for x in a.max(0)])   # Normalen bleiben: das Glas spiegelt wie vorher
GLAS = BVHTree.FromPolygons(GP.tolist(), GI.tolist())
def glatt(P, winkel):
    F = np.cross(P[:, 1]-P[:, 0], P[:, 2]-P[:, 0]); A = np.linalg.norm(F, axis=1); g = A > 1e-11; P, F, A = P[g], F[g]/A[g][:, None], A[g]; N = np.zeros_like(P); c = math.cos(math.radians(winkel)); orte = {}
    for i, t in enumerate(np.round(P, 5)):
        for e in range(3): orte.setdefault(tuple(t[e]), []).append((i, e))
    for L in orte.values():
        i = np.array([q[0] for q in L]); m = ((F[i]@F[i].T > c)*A[i][None])@F[i]; m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
        for q, (k, e) in enumerate(L): N[k, e] = m[q]
    return P, N
def dazu(st, T, winkel=35, wo=TEILE): wo.setdefault(st, []).append(glatt(np.array(T, float).reshape(-1, 3, 3), winkel))
def vier(a, b, c, d, nach):
    T = [(a, b, c), (a, c, d)]; n = np.cross(np.subtract(b, a), np.subtract(c, a))+np.cross(np.subtract(c, a), np.subtract(d, a)); return T if n@np.asarray(nach) >= 0 else [(x, z, y) for x, y, z in T]
def reihen(R, nach, zu=True):
    """Band zwischen Punktreihen; nach(m) = gewünschte Außenrichtung"""
    T = []
    for a, c in zip(R, R[1:]):
        n = len(a)
        for i in range(n if zu else n-1): k = (i+1) % n; T += vier(a[i], a[k], c[k], c[i], nach((a[i]+a[k]+c[k]+c[i])/4))
    return T
def quader(m, h, st, winkel=20):
    m, h = np.array(m, float), np.array(h, float); T = []
    for a in range(3):
        for s in (1, -1): u, v = np.eye(3)[(a+1) % 3]*h, np.eye(3)[(a+2) % 3]*h; o = m+np.eye(3)[a]*h*s; T += vier(o+u+v, o-u+v, o-u-v, o+u-v, np.eye(3)[a]*s)
    dazu(st, T, winkel)

MASS = .91; NK = 24; W = [2*math.pi*(i+.5)/NK for i in range(NK)]
def kreis(m, r, eckig):
    """Querschnitt eines Projektors: eckig 0 = Kreis, 1 = Quadrat mit runden Ecken"""
    p = 2+4.5*eckig; return [np.array([m[0]+r*math.cos(a)/(abs(math.cos(a))**p+abs(math.sin(a))**p)**(1/p), m[1]+r*math.sin(a)/(abs(math.cos(a))**p+abs(math.sin(a))**p)**(1/p), m[2]]) for a in W]
def projektor(m, aussen, oben, hinten):
    """m: Mitte der Vorderkante, Achse genau waagerecht nach vorn (+z)"""
    x, y, z = m; ring = lambda r, dz, e: kreis((x, y, z+dz*MASS), r*MASS, e); weg = lambda q: np.array([q[0]-x, q[1]-y, 0]); hin = lambda q: np.array([x-q[0], y-q[1], .02]); vor = lambda q: np.array([0, 0, 1.])
    # Gehäuse: Rohr mit Absatz, Kragen und Fase
    dazu('klavier', reihen([ring(.0325, (hinten-z)/MASS, 1), ring(.0335, -.030, 1)], weg), 30); dazu('lampe_grau', reihen([ring(.0335, -.030, 1), ring(.0375, -.026, 1), ring(.0375, -.022, 1), ring(.0345, -.020, 1)], lambda q: weg(q)+np.array([0, 0, .001 if q[2] > z-.024*MASS else -.001])), 30)
    dazu('klavier', reihen([ring(.0345, -.020, 1), ring(.0365, -.004, 1), ring(.0355, 0, 1)], weg), 40)
    dazu('klavier', reihen([ring(.0355, 0, 1), ring(.0300, -.0015, .35)], vor), 30)
    dazu('chrom', reihen([ring(.0300, -.0015, .35), ring(.0285, .0010, .1), ring(.0270, -.0015, 0)], lambda q: vor(q)), 60)
    # Trichter zur Linse
    dazu('dunkelmetall', reihen([ring(.0270, -.0015, 0), ring(.0245, -.009, 0)], hin), 50); dazu('lampe_schwarz', reihen([ring(.0245, -.009, 0), ring(.0235, -.017, 0)], hin), 50)
    # gewölbte Linse
    L = [(.0235, 'licht_l5'), (.0225, 'licht_l7'), (.0205, 'licht_l6'), (.0185, 'licht_l5'), (.0168, 'licht_l4'), (.0151, 'licht_l3'), (.0133, 'licht_l2'), (.0113, 'licht_l1'), (.0088, 'licht_l0')]; tief = lambda r: -.017+.0175*math.sqrt(max(0, 1-(r/.0237)**2))
    for (r, st), (r2, _) in zip(L, L[1:]+[(0, '')]): dazu(st, reihen([ring(r, tief(r), 0), ring(r2, tief(r2), 0)], vor), 60)
    # Tagfahrlicht: schmaler Winkel um die äußere Ecke
    wm = math.atan2(oben, aussen); g = [i for i in range(NK) if abs((W[i]-wm+math.pi) % (2*math.pi)-math.pi) < 1.02]; g.sort(key=lambda i: (W[i]-wm+math.pi) % (2*math.pi)); f = lambda r, dz: [ring(r, dz, 1)[i] for i in g]
    dazu('licht_bogen', reihen([f(.0372, -.006), f(.0372, .0012), f(.0348, .0012)], lambda q: np.array([q[0]-x, q[1]-y, .02]), False), 40)
def lampe(s):
    U = UM[s]; c = U.mean(0); v = U[np.argmax(U[:, 2])]; h = U[np.argmin(U[:, 2])]; print('Rand', len(U), 'Mitte', np.round(c, 3), 'vorn', np.round(v, 3), 'hinten', np.round(h, 3))
    # ---- runde Schale: geht am Rand steil hinunter und läuft unten in einer weichen Mulde aus
    grund = lambda z: v[1]-.050-.10*(v[2]-z)
    def reihe(k, hoch=0):
        t = (1-min(1, k/.965)**2.7)**(1/2.2); A = []
        for p in U: x, z = c[0]+(p[0]-c[0])*k, c[2]+(p[2]-c[2])*k; A.append(np.array([x, p[1]-.003+(grund(z)-p[1]+.003)*t+hoch, z]))
        return A
    innen = lambda q: np.array([c[0]-q[0], .06, c[2]-q[2]])
    dazu('klavier', reihen([[p-np.array([0, .002, 0]) for p in U], reihe(.965)], lambda q: np.array([0, 1., 0])), 50); dazu('klavier', reihen([reihe(k) for k in (.965, .957, .945, .925, .90, .87, .844, .826, .799, .781, .754, .736, .709, .691, .664, .646, .52, .32, .02)], innen), 70)
    # feine Rillen, die der Rundung folgen: vorn unten ein dichtes Feld
    for k, vorn in ((.835, 1), (.79, 1), (.745, 1), (.70, 1), (.655, 1)):
        A, B, D = reihe(k+.009), reihe(k, .0028), reihe(k-.009); g = [i for i in range(len(U)) if not vorn or U[i][2] > c[2]+.35*(v[2]-c[2])+(.79-k)*.10]; g = g if not vorn else sorted(g, key=lambda i: U[i][0]); T = reihen([[X[i] for i in g] for X in (A, B, D)], innen, not vorn); dazu('dunkelmetall' if vorn else 'lampe_grau', T, 30)
    # ---- vier Projektoren: zwei oben (weiter hinten), zwei unten (weiter vorn), außen je ein Stück zurück
    mx = c[0]-.004*s; dx, zo, zu = .0415*MASS, h[2]+.098, h[2]+.134; yo = h[1]-.052; yu = yo-.0755*MASS
    for ox in (1, -1):
        for oy, y, z in ((1, yo, zo), (-1, yu, zu)):
            m = np.array([mx+dx*ox, y, z-(.014 if ox*s > 0 else 0)]); projektor(m, ox, oy, h[2]+.022)
            frei = min((lambda t: t[0].y-q[1] if t[0] else 9)(GLAS.ray_cast(Vector((q[0], q[1]-.1, q[2])), Vector((0, 1, 0)))) for q in kreis(m, .0372*MASS, 1)); print(f'  Projektor x {m[0]:.3f} y {y:.3f} z {m[2]:.3f}  Luft bis zum Glas {frei*1000:.0f} mm')
    # Träger: Kreuz zwischen den vieren, Sockel und Rückwand
    quader((mx, (yo+yu)/2, zo-.035), (.0048, .064, .028), 'dunkelmetall'); quader((mx, (yo+yu)/2, zo-.035), (.068, .0036, .028), 'dunkelmetall')
    # ---- Fernmodell: schwarze Fläche knapp unter der Kuppel mit vier hellen Punkten
    F = [p+(c-p)*.02 for p in U[::3]]; o = c+np.array([0, .006, 0]); T = []
    for a, d in zip(F, F[1:]+F[:1]): T += [(a, d, o) if np.cross(d-a, o-a)[1] > 0 else (d, a, o)]
    dazu('klavier', T, 60, FERN); e1 = np.array([1., 0, 0]); e2 = (h-v)*np.array([0, 1, 1]); e2 /= np.linalg.norm(e2); nn = np.cross(e1, e2); nn *= np.sign(nn[1])
    for ox in (1, -1):
        for oy in (1, -1): q = o+nn*.02+e1*.045*ox+e2*(.055*oy+.03); dazu('licht_l1', vier(*[q+e1*.024*a+e2*.026*d for a, d in ((1, 1), (-1, 1), (-1, -1), (1, -1))], (0, 1, 0)), 20, FERN)
for s in (1, -1): lampe(s)

# ---------------------------------------------------------------- an die GLB anhängen
def daten(a, typ, ziel, mm=False):
    while len(BIN) % 4: BIN.append(0)
    J['bufferViews'].append({'buffer': 0, 'byteOffset': len(BIN), 'byteLength': a.nbytes, 'target': ziel}); BIN.extend(a.tobytes()); e = {'bufferView': len(J['bufferViews'])-1, 'componentType': 5126 if a.dtype == np.float32 else 5125, 'count': len(a), 'type': typ}
    if mm: e['min'], e['max'] = [float(v) for v in a.min(0)], [float(v) for v in a.max(0)]
    J['accessors'].append(e); return len(J['accessors'])-1
def stoff(s):
    if s not in NAME: NAME.append(s); J['materials'].append({'name': s, 'pbrMetallicRoughness': {'baseColorFactor': [*FARBE[s], 1], 'metallicFactor': 0, 'roughnessFactor': .5}, 'doubleSided': True})
    return NAME.index(s)
while len(BIN) % 4: BIN.append(0)
for ziel, wo in (('karosserie', TEILE), ('ferne', FERN)):
    print(ziel, {s: sum(len(t[0]) for t in L) for s, L in wo.items()}, sum(len(t[0]) for L in wo.values() for t in L))
    for s, L in wo.items():
        P, N = [np.concatenate([t[i] for t in L]).reshape(-1, 3) for i in (0, 1)]; a = np.concatenate([P, N], 1).astype(np.float32); _, i, j = np.unique(np.concatenate([np.round(P, 5), np.round(N, 3)], 1), axis=0, return_index=True, return_inverse=True)
        netz[ziel]['primitives'].append({'attributes': {'POSITION': daten(a[i, :3], 'VEC3', 34962, True), 'NORMAL': daten(a[i, 3:], 'VEC3', 34962)}, 'indices': daten(j.reshape(-1).astype(np.uint32), 'SCALAR', 34963), 'material': stoff(s)})
J['buffers'][0]['byteLength'] = len(BIN); T = json.dumps(J).encode(); T += b' '*(-len(T) % 4); BIN += b'\0'*(-len(BIN) % 4)
open(ZIEL, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28+len(T)+len(BIN))+struct.pack('<II', len(T), 0x4E4F534A)+T+struct.pack('<II', len(BIN), 0x004E4942)+bytes(BIN))
