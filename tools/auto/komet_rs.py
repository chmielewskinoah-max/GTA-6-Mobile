# Perihel Komet GT RS: nimmt die rohe GLB des Komet (komet_glb.py) und baut daraus den Lack mit Carbonflächen und Öffnungen sowie alle Anbauteile.
# Aufruf: python -I komet_rs.py <roh.glb> <rs_roh.glb>   danach: node glb_packen.mjs <rs_roh.glb> modelle/komet-rs.glb
# Knoten: „rs“ (ganzer Lack, Carbon, Anbauteile; Scheiben, Leuchten und Innenraum kommen im Spiel vom Komet GT) und „ferne_rs“. Achsen: x links, y oben, z vorn, Meter.
import sys, json, struct, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon
QUELLE, ZIEL = sys.argv[1:3]
FARBE = {'lack': (.008, .034, .19), 'carbon': (.0056, .0060, .0075), 'mattschwarz': (.0076, .0087, .0097), 'schwarz': (.002, .002, .002), 'rsrot': (.62, .012, .014), 'metall': (.26, .26, .27), 'schraube': (.045, .045, .046)}

# ---------------------------------------------------------------- Grundlagen
def lies(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+n]); B = b[28+n:]; aus = {}
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC3': 3}[a['type']]
        return np.frombuffer(B, {5126: '<f4', 5125: '<u4'}[a['componentType']], a['count']*c, v.get('byteOffset', 0)).reshape(-1, c)
    for k in j['nodes']:
        if 'mesh' in k: aus[k['name']] = {j['materials'][p['material']]['name']: tuple(acc(p['attributes'][a])[acc(p['indices']).reshape(-1, 3)].astype(float) for a in ('POSITION', 'NORMAL')) for p in j['meshes'][k['mesh']]['primitives']}
    return aus
D = lies(QUELLE); P, N = D['karosserie']['lack']; LACK0 = P
baum = lambda P: BVHTree.FromPolygons(P.reshape(-1, 3).tolist(), np.arange(len(P)*3).reshape(-1, 3).tolist())
HAUT = baum(P); GANZ = baum(np.concatenate([p for k, (p, _) in D['karosserie'].items() if k != 'klar']))
v3 = lambda *a: np.array(a, float); ein = lambda v: np.asarray(v, float)/max(1e-12, np.linalg.norm(v))
def treffer(o, d, b=HAUT, weit=4):
    h = b.ray_cast(Vector(o), Vector(ein(d)), weit)
    if h[0] is None: return None
    n = np.array(h[1]); return np.array(h[0]), n if n@np.asarray(d) < 0 else -n
TEILE = {}
def dazu(st, T, winkel=35):
    P = np.array(T, float).reshape(-1, 3, 3); TEILE.setdefault(st, []).append(glatt(P, winkel))
def glatt(P, winkel):
    F = np.cross(P[:, 1]-P[:, 0], P[:, 2]-P[:, 0]); A = np.linalg.norm(F, axis=1); g = A > 1e-10; P, F, A = P[g], F[g]/A[g][:, None], A[g]; N = np.zeros_like(P); c = math.cos(math.radians(winkel)); orte = {}
    for i, t in enumerate(np.round(P, 4)):
        for e in range(3): orte.setdefault(tuple(t[e]), []).append((i, e))
    for L in orte.values():
        i = np.array([q[0] for q in L]); s = F[i]@F[i].T; n = ((s > c)*A[i][None])@F[i]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        for q, (k, e) in enumerate(L): N[k, e] = n[q]
    return P, N
def vier(a, b, c, d): return [(a, b, c), (a, c, d)]
def richtung(T, aussen):
    """Dreiecke so drehen, dass sie nach außen zeigen (aussen: Punkt → Richtung)"""
    r = []
    for a, b, c in T: n = np.cross(np.subtract(b, a), np.subtract(c, a)); r.append((a, b, c) if n@aussen(np.mean([a, b, c], 0)) >= 0 else (a, c, b))
    return r
def rund(poly, r, k=4):
    """Ecken abrunden"""
    P = [np.array(p, float) for p in poly]; aus = []; r = r if hasattr(r, '__len__') else [r]*len(P)
    for i, p in enumerate(P):
        a, b = P[i-1]-p, P[(i+1) % len(P)]-p; q = min(r[i], np.linalg.norm(a)*.48, np.linalg.norm(b)*.48)
        if q < 1e-5: aus.append(p); continue
        a, b = p+ein(a)*q, p+ein(b)*q
        for t in np.linspace(0, 1, k+1): aus.append((1-t)**2*a+2*t*(1-t)*p+t*t*b)
    return aus
def dicht(poly, s=.03):
    aus = []
    for a, b in zip(poly, poly[1:]+poly[:1]): n = max(1, int(np.ceil(np.linalg.norm(b-a)/s))); aus += [a+(b-a)*i/n for i in range(n)]
    return aus
def schneiden(P, N, poly, ebene, wo):
    """Dreiecke an einem konvexen Vieleck teilen. ebene: Punkte → (u, v); wo: Maske der betroffenen Dreiecke. Liefert (außen, innen)."""
    U = np.array(poly, float); M = U.mean(0); K = []
    for a, b in zip(U, np.roll(U, -1, 0)):
        n = np.array([b[1]-a[1], a[0]-b[0]]); l = np.linalg.norm(n)
        if l < 1e-9: continue
        n /= l; n *= np.sign(n@(a-M)); K.append((n, n@a))
    Q = ebene(P); S = np.stack([Q@n-c for n, c in K], -1); t = wo & ~(S.min(1) > 0).any(-1); aussen, innen = [], []
    for i in np.where(t)[0]:
        rest = [(P[i, e], N[i, e]) for e in range(3)]
        for n, c in K:
            aus, inn = [], []; W = [ebene(p[None])[0]@n-c for p, _ in rest]
            for k in range(len(rest)):
                (p, q), (p2, q2), s, s2 = rest[k], rest[(k+1) % len(rest)], W[k], W[(k+1) % len(rest)]; (aus if s > 0 else inn).append((p, q))
                if (s > 0) != (s2 > 0): f = s/(s-s2); m = (p+(p2-p)*f, q+(q2-q)*f); aus.append(m); inn.append(m)
            aussen += [(aus[0], aus[k], aus[k+1]) for k in range(1, len(aus)-1)]; rest = inn
            if len(rest) < 3: break
        else: innen += [(rest[0], rest[k], rest[k+1]) for k in range(1, len(rest)-1)]
    f = lambda L, j: np.array([[v[j] for v in t] for t in L], float).reshape(-1, 3, 3)
    return (np.concatenate([P[~t], f(aussen, 0)]), np.concatenate([N[~t], f(aussen, 1)])), (f(innen, 0), f(innen, 1))
OBEN = lambda s: (lambda p: np.stack([p[..., 0]*s, p[..., 2]], -1)); SEITE = lambda p: np.stack([p[..., 2], p[..., 1]], -1)
def nur(P, s=0, y=(-9, 9), x=(-9, 9), z=(-9, 9), nach=None):
    m = P.mean(1); g = (m[:, 1] > y[0]) & (m[:, 1] < y[1]) & (m[:, 2] > z[0]) & (m[:, 2] < z[1]) & (np.abs(m[:, 0]) > x[0]) & (np.abs(m[:, 0]) < x[1])
    if s: g &= m[:, 0]*s > 0
    if nach is not None: F = np.cross(P[:, 1]-P[:, 0], P[:, 2]-P[:, 0]); F /= np.maximum(np.linalg.norm(F, axis=1, keepdims=True), 1e-12); g &= np.abs(F@ein(nach)) > .3
    return g
def platte(umriss, x, dicke, fase=.004):
    """Längsplatte: Umriss [(z, y)], Mitte bei x, mit gefasten Kanten"""
    U = np.array(umriss, float); n = len(U); A = 0.5*np.sum(U[:, 0]*np.roll(U[:, 1], -1)-np.roll(U[:, 0], -1)*U[:, 1]); U = U if A > 0 else U[::-1]
    e = np.roll(U, -1, 0)-U; e /= np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9); m = np.stack([-e[:, 1], e[:, 0]], 1); b = m+np.roll(m, 1, 0); b /= np.maximum((b*m).sum(1, keepdims=True), .5); I = U+b*fase
    p = lambda q, X: v3(X, q[1], q[0]); h = dicke/2; R = [(I, x-h), (U, x-h+fase), (U, x+h-fase), (I, x+h)]; T = []
    for (a, xa), (c, xc) in zip(R, R[1:]):
        for i in range(n): k = (i+1) % n; T += vier(p(a[i], xa), p(a[k], xa), p(c[k], xc), p(c[i], xc))
    M = v3(x, *U.mean(0)[::-1]); mitte = lambda q: v3(0, 0, 0)
    # Seitenflächen über die Kantennormale nach außen drehen
    aus = []
    for j, (a, b_, c) in enumerate(T): i = (j//2) % n; r = v3(0, -m[i][1], -m[i][0])+v3((-.5, 0, .5)[j//(2*n)], 0, 0); w = np.cross(b_-a, c-a); aus.append((a, b_, c) if w@r >= 0 else (a, c, b_))
    for X, s in ((x-h, -1), (x+h, 1)):
        for t in tessellate_polygon([[Vector((q[0], q[1], 0)) for q in I]]): a, b_, c = [p(I[i], X) for i in t]; aus.append((a, b_, c) if np.cross(b_-a, c-a)[0]*s >= 0 else (a, c, b_))
    return aus
def quader(m, a, b, c):
    """Quader um m mit den Halbachsen a, b, c"""
    m, a, b, c = [np.asarray(v, float) for v in (m, a, b, c)]; T = []
    for u, v, w in ((a, b, c), (b, c, a), (c, a, b)):
        for s in (1, -1): T += richtung(vier(m+u*s+v+w, m+u*s-v+w, m+u*s-v-w, m+u*s+v-w), lambda q, r=u*s: r)
    return T

# ---------------------------------------------------------------- Lack: Carbon auf Haube und Dach, Spiegel, Öffnungen
carbon = []; weg = lambda P, N, g: ((P[~g], N[~g]), (P[g], N[g]))
def spiegel(P):
    """zusammenhängende Teile suchen, Spiegelkappen heraus"""
    ecke = {}; el = list(range(len(P)))
    def f(i):
        while el[i] != i: el[i] = el[el[i]]; i = el[i]
        return i
    for i, t in enumerate(np.round(P, 4)):
        for q in map(tuple, t):
            if q in ecke: el[f(i)] = f(ecke[q])
            else: ecke[q] = i
    w = np.array([f(i) for i in range(len(P))]); g = np.zeros(len(P), bool)
    for k in np.unique(w):
        p = P[w == k].reshape(-1, 3)
        if .1 < p[:, 2].min() and p[:, 2].max() < .55 and np.abs(p[:, 0]).min() > .78 and p[:, 1].min() > .8: g |= w == k
    return g
(P, N), sp = weg(P, N, spiegel(P)); carbon.append(sp); print('Spiegel', len(sp[0]), np.round(sp[0].reshape(-1, 3).min(0), 2) if len(sp[0]) else '')
# Dach zwischen den beiden Dachfugen
dach = [(.535, .3), (.531, .0), (.507, -.4), (.489, -.84)]; dach = dach+[(-x, z) for x, z in dach[::-1]]
(P, N), c = schneiden(P, N, dach, OBEN(1), nur(P, y=(1.13, 2), z=(-.95, .4), nach=(0, 1, 0))); carbon.append(c)
# Haube: ganz Carbon, dahinter zwei Felder in Wagenfarbe
fuge = [(.69, .76), (.6625, 1.0), (.632, 1.15), (.598, 1.3), (.5275, 1.6), (.45, 1.9), (.363, 2.187), (.345, 2.2), (.29, 2.214), (.2, 2.228), (.1, 2.236)]; haube = [(x-.004, z) for x, z in fuge]; haube = haube+[(-x, z) for x, z in haube[::-1]]
(P, N), (Ph, Nh) = schneiden(P, N, haube, OBEN(1), nur(P, y=(.44, 1.05), z=(.6, 2.3), nach=(0, 1, .2)))
LOCH = {}
for s in (1, -1):
    LOCH['haube', s] = dicht(rund([(.135, 1.72), (.375, 1.655), (.405, 1.40), (.165, 1.42)], .03), .03)
    (Ph, Nh), _ = schneiden(Ph, Nh, LOCH['haube', s], OBEN(s), nur(Ph, s))
    (Ph, Nh), feld = schneiden(Ph, Nh, [(.165, 1.36), (.425, 1.34), (.515, 1.1), (.56, .7), (.135, .7)], OBEN(s), nur(Ph, s)); P, N = np.concatenate([P, feld[0]]), np.concatenate([N, feld[1]])
    LOCH['rad', s] = dicht(rund([(.70, 1.41), (.872, 1.35), (.882, .99), (.725, 1.07)], .022), .03)
    (P, N), _ = schneiden(P, N, LOCH['rad', s], OBEN(s), nur(P, s, y=(.6, 1), nach=(s*.4, 1, 0)))
    LOCH['seite', s] = dicht(rund([(-.607, .775), (-.70, .79), (-.718, .70), (-.695, .58), (-.647, .445), (-.612, .43), (-.598, .55)], [.03, .03, .05, .05, .02, .014, .05]), .025)
    (P, N), _ = schneiden(P, N, LOCH['seite', s], SEITE, nur(P, s, x=(.72, 2)))
carbon.append((Ph, Nh)); LACK = [(P, N)]

# ---------------------------------------------------------------- Öffnungen auskleiden: Rand, Wände, Boden, Lamellen
def auskleiden(L, wurf, tief, rand, hoch, st, luft):
    """wurf(q) → (Punkt, Normale) auf der Haut; tief(q, p) → Vektor nach innen; Rand: Rahmen mit Breite rand und Höhe hoch"""
    M = np.mean(L, 0); H = [wurf(q) for q in L]; n = len(L); i2 = lambda i: (i+1) % n
    if any(h is None for h in H): print('Loch ohne Haut', st, sum(h is None for h in H)); H = [h or next(x for x in H if x) for h in H]
    tang = np.roll(L, -1, 0)-np.roll(L, 1, 0); nor = np.stack([tang[:, 1], -tang[:, 0]], 1); nor /= np.linalg.norm(nor, axis=1, keepdims=True); nor *= np.sign((nor*(np.array(L)-M)).sum(1))[:, None]
    A = [wurf(np.array(q)+e*rand) or h for q, e, h in zip(L, nor, H)]; p = [h[0] for h in H]; k = [h[1] for h in H]
    ring = [[a[0]-a[1]*.002 for a in A], [a[0]+a[1]*hoch*.75+(q-a[0])*.22 for a, q in zip(A, p)], [q+e*hoch+(a[0]-q)*.25 for a, q, e in zip(A, p, k)], [q+e*hoch*.4 for q, e in zip(p, k)]]
    T = []
    for a, b in zip(ring, ring[1:]):
        for i in range(n): T += richtung(vier(a[i], a[i2(i)], b[i2(i)], b[i]), lambda q, e=k[i]: e if b is not ring[3] else e*.3+(np.mean(p, 0)-q))
    dazu(st, T, 50); innen = [q+tief(np.array(u), q) for u, q in zip(L, p)]; W = []; m = np.mean(p, 0)
    for i in range(n): W += richtung(vier(ring[3][i], ring[3][i2(i)], innen[i2(i)], innen[i]), lambda q: m-q)
    dazu(luft, W, 40); b = np.mean(innen, 0); B = richtung([(innen[i], innen[i2(i)], b) for i in range(n)], lambda q: np.mean(k, 0)); dazu('schwarz', B, 60)
def lamellen(ecken, wurf, anzahl, tief, schub, st, von=.12, bis=.92, d=.0035, drueber=.004):
    """ecken: a vorn innen, b vorn außen, c hinten außen, d hinten innen (in der Wurfebene). Jede Lamelle läuft quer, Oberkante an der Haut, Unterkante nach vorn unten"""
    a, b, c, e = [np.array(q, float) for q in ecken]
    for t in np.linspace(von, bis, anzahl):
        oben = [wurf(l0+(l1-l0)*w) for w in (0.02, .5, .98) for l0, l1 in ((a+(e-a)*t, b+(c-b)*t),)]; vorn = [wurf(l0+(l1-l0)*w) for w in (.02, .5, .98) for l0, l1 in ((a+(e-a)*(t-schub), b+(c-b)*(t-schub)),)]
        if any(h is None for h in oben+vorn): continue
        for i in (0, 1):
            q = [oben[i][0]+oben[i][1]*drueber, oben[i+1][0]+oben[i+1][1]*drueber, vorn[i+1][0]-vorn[i+1][1]*tief, vorn[i][0]-vorn[i][1]*tief]; r = ein(np.cross(q[1]-q[0], q[3]-q[0])); r = r if r[1] > 0 else -r; u = [x-r*d for x in q]
            T = vier(*q)+vier(*u)
            for k in range(4): T += vier(q[k], q[(k+1) % 4], u[(k+1) % 4], u[k])
            m = np.mean(q+u, 0); dazu(st, richtung(T, lambda p: p-m), 50)
for s in (1, -1):
    von_oben = lambda q, s=s: treffer((q[0]*s, 1.2, q[1]), (0, -1, 0)); von_seite = lambda q, s=s: treffer((1.3*s, q[1], q[0]), (-s, 0, 0))
    # Haube: Boden steigt nach hinten an, Gitter, Lamellen
    auskleiden(LOCH['haube', s], von_oben, lambda u, p: v3(0, -.014-.060*min(1, max(0, (u[1]-1.41)/.3)), 0), .013, .005, 'mattschwarz', 'mattschwarz')
    lamellen([(.155, 1.705), (.262, 1.675), (.285, 1.415), (.178, 1.425)], von_oben, 6, .036, .10, 'mattschwarz', .14, .95, .003, .012)
    for t in np.linspace(.1, .9, 7):   # Gitter in der äußeren Hälfte
        a, b = v3(.268+.018*t, 1.675-.255*t), v3(.378+.024*t, 1.65-.24*t); h = [von_oben(a), von_oben(b)]; q = [x[0]-v3(0, .008+.03*(1-t), 0) for x in h]; dazu('mattschwarz', quader((q[0]+q[1])/2, (q[1]-q[0])/2, (0, .0018, 0), (0, 0, .0018)))
    for w in np.linspace(.12, .88, 5): q = [von_oben(v3(.268, 1.675)*(1-w)+v3(.378, 1.65)*w)[0]-v3(0, .038, 0), von_oben(v3(.286, 1.42)*(1-w)+v3(.402, 1.41)*w)[0]-v3(0, .008, 0)]; dazu('mattschwarz', quader((q[0]+q[1])/2, (q[1]-q[0])/2, (0, .0018, 0), (.0018, 0, 0)))
    # Kotflügel über dem Vorderrad
    auskleiden(LOCH['rad', s], von_oben, lambda u, p, s=s: v3(-.006*s, -.045, 0), .015, .005, 'mattschwarz', 'mattschwarz')
    lamellen([(.703, 1.405), (.87, 1.345), (.88, .992), (.727, 1.072)], von_oben, 4, .024, .15, 'mattschwarz', .17, .985, .005, .003)
    # Einlass vor dem Hinterrad: lackierter Wulst, Schacht zieht nach hinten innen
    auskleiden(LOCH['seite', s], von_seite, lambda u, p, s=s: v3(-.085*s, 0, -.035), .017, .009, 'lack', 'mattschwarz')
    q = [treffer((1.3*s, y, z), (-s, 0, 0))[0]-v3(.045*s, 0, .01) for y, z in ((.77, -.655), (.45, -.632))]; dazu('mattschwarz', quader((q[0]+q[1])/2, (q[1]-q[0])/2, (.022, 0, 0), (0, 0, .003)))

# ---------------------------------------------------------------- Finnen auf dem Dach, Seitenblätter, Bürzel
glied = lambda a, b, t: a+(b-a)*t; weich = lambda a, b, x: (lambda t: t*t*(3-2*t))(min(1, max(0, (x-a)/(b-a))))
for s in (1, -1):
    R = []
    for t in np.linspace(0, 1, 13):
        z = glied(-.36, -.86, t); x = glied(.475, .452, t); o = treffer((x*s, 1.6, z), (0, -1, 0), GANZ)[0]; h = .006+.036*weich(0, .75, t); b = .015-.004*t
        R.append([o+v3(-b*1.15, -.006, 0), o+v3(-b*.55, h, 0), o+v3(b*.55, h, 0), o+v3(b*1.15, -.006, 0)])
    T = []
    for a, b in zip(R, R[1:]):
        for i in range(3): m = (np.mean(a, 0)+np.mean(b, 0))/2-v3(0, .004, 0); T += richtung(vier(a[i], a[i+1], b[i+1], b[i]), lambda q: (q-m)*v3(1, 1, 0))
    T += richtung(vier(*R[0]), lambda q: v3(0, 0, 1))+richtung(vier(*R[-1]), lambda q: v3(0, 0, -1)); dazu('mattschwarz', T, 30)
def blatt(poly, s, ab, knick=0, dicke=.012):
    """Luftleitblech an der Seite: ebenes Blatt vor der Haut. ab: Abstand, knick: unten weiter außen"""
    H = [(q, treffer((1.4*s, q[1], q[0]), (-s, 0, 0), GANZ)) for q in dicht(poly, .05)]; H = [(q, h[0][0]*s) for q, h in H if h is not None and h[0][0]*s > .8]
    A = np.array([[1, q[0], q[1]] for q, _ in H]); k, *_ = np.linalg.lstsq(A, np.array([x for _, x in H]), rcond=None); rest = max(x-a@k for a, (_, x) in zip(A, H)); ymax = max(q[1] for q in poly)
    f = lambda q: k@v3(1, q[0], q[1])+rest*.6+ab+knick*(ymax-q[1])
    T = platte(poly, 0, dicke, .003); return [tuple(v3((f((p[2], p[1]))+p[0])*s, p[1], p[2]) for p in t) for t in T]
for s in (1, -1):
    for poly, ab, kn in (([(.842, .15), (.846, .32), (.838, .50), (.822, .555), (.715, .515), (.70, .47), (.655, .15)], .012, .03),         # hinter dem Vorderrad
                         ([(1.705, .125), (1.70, .33), (1.665, .50), (1.632, .475), (1.655, .36), (1.655, .125)], .010, .04),                # Kante der Frontschürze
                         ([(-1.655, .19), (-1.648, .40), (-1.60, .56), (-1.645, .60), (-1.70, .575), (-1.755, .33), (-1.80, .215)], .012, .05)):   # hinter dem Hinterrad
        dazu('mattschwarz', [t if s > 0 else (t[0], t[2], t[1]) for t in blatt(rund(poly, .010, 2), s, ab, kn)], 30)
# Bürzel: Abrisskante über die ganze Heckklappe, in Wagenfarbe
kante = [(0, -2.232), (.1, -2.230), (.2, -2.222), (.3, -2.204), (.4, -2.176), (.48, -2.140), (.54, -2.092), (.575, -2.045)]; R = []
for x in np.linspace(-.575, .575, 47):
    ax = abs(x); zr = np.interp(ax, *zip(*kante)); f = 1-weich(.38, .575, ax); h = .052*f; vorn = zr+.185*(1-.45*(1-f)); reihe = []
    haut = lambda z: (lambda t: t[0][1] if t else None)(treffer((x, 1.3, z), (0, -1, 0)))
    y0 = [haut(z) for z in np.linspace(vorn, zr+.012, 9)]; y0 = np.interp(range(9), [i for i, y in enumerate(y0) if y], [y for y in y0 if y])
    for i, t in enumerate(np.linspace(0, 1, 9)): reihe.append(v3(x, y0[i]-.0015+.003*min(1, t*8)*1+h*t**2.1, glied(vorn, zr-.004-.030*f, t)))
    e = reihe[-1]; reihe += [e+v3(0, -.005, -.004*f), e+v3(0, -.011, -.001*f), v3(x, y0[-1]-.010-.006*f, zr-.004-.010*f), v3(x, y0[-1]-.024, zr+.012)]; R.append(reihe)
T = []
for a, b in zip(R, R[1:]):
    for i in range(len(a)-1): T += richtung(vier(a[i], a[i+1], b[i+1], b[i]), lambda q, i=i: v3(0, 1, .1) if i < 8 else v3(0, .2 if i == 8 else -.1 if i < 11 else -1, -1))
dazu('lack', T, 45)

# ---------------------------------------------------------------- Flügel: zwei Flächen, kantige Böcke, trapezförmige Endplatten mit „RS“
HALB = .925; BOCK = .37
def flaeche(z, y, tiefe, winkel, dick, woelb, nx=8, nt=11):
    t = .5-.5*np.cos(np.pi*np.arange(nt+1)/nt); d = 5*dick*(.2969*np.sqrt(t)-.126*t-.3516*t**2+.2843*t**3-.1015*t**4); m = -4*woelb*t*(1-t); L = [(a, b) for a, b in zip(t[::-1], (m+d)[::-1])]+[(a, b) for a, b in zip(t[1:-1], (m-d)[1:-1])]
    c, s = math.cos(winkel), math.sin(winkel); U = [(z-(a*c-b*s)*tiefe, y+(a*s+b*c)*tiefe) for a, b in L]; M = np.mean(U, 0); X = np.linspace(-HALB, HALB, nx+1); T = []
    for x0, x1 in zip(X, X[1:]):
        for a, b in zip(U, U[1:]+U[:1]): r = v3(0, (a[1]+b[1])/2-M[1], ((a[0]+b[0])/2-M[0])*.05); T += richtung(vier(v3(x0, a[1], a[0]), v3(x1, a[1], a[0]), v3(x1, b[1], b[0]), v3(x0, b[1], b[0])), lambda q: r)
    return T
dazu('mattschwarz', flaeche(-1.935, 1.232, .30, .15, .10, .05), 40); dazu('mattschwarz', flaeche(-2.185, 1.318, .195, .30, .10, .055), 40)
PLATTE = rund([(-1.872, 1.128), (-1.915, 1.232), (-1.968, 1.322), (-2.425, 1.388), (-2.437, 1.312), (-2.31, 1.222), (-2.13, 1.145), (-1.99, 1.122)], [.02, .08, .045, .018, .03, .09, .09, .06])
def strich(L, b):
    """Linienzug mit Gehrung → Vierecke (2D)"""
    L = [np.array(p, float) for p in L]; q = []
    for i, p in enumerate(L):
        a = ein(p-L[i-1]) if i else None; c = ein(L[i+1]-p) if i < len(L)-1 else None; a = c if a is None else a; c = a if c is None else c; n = v3(-(a+c)[1], (a+c)[0], 0)[:2]; n = ein(n); n /= max(.5, n@np.array([-a[1], a[0]])); q.append((p+n*b/2, p-n*b/2))
    return [(q[i][0], q[i][1], q[i+1][1], q[i+1][0]) for i in range(len(L)-1)]
bogen = lambda m, r, a, b, k=5: [(m[0]+r*math.cos(math.radians(w)), m[1]+r*math.sin(math.radians(w))) for w in np.linspace(a, b, k)]
R_ = strich([(.09, 0), (.09, .91), (.45, .91)]+bogen((.47, .70), .21, 90, -90, 7)+[(.18, .49)], .19)+strich([(.34, .49), (.64, 0)], .20)
S_ = strich([(.70, .91), (.32, .91)]+bogen((.30, .705), .205, 90, 270, 7)+bogen((.44, .295), .205, 90, -90, 7)+[(.02, .09)], .19)
def schrift(s, st='rsrot', H=.082, m=(-2.145, 1.262), neig=.115):
    T = []
    for zeichen, x0 in ((R_, 0), (S_, .86)):
        for v in zeichen:
            e = []
            for u, h in v: u = (u+x0+h*.28-.92)*H; h = (h-.5)*H; w = (u*math.cos(neig)-h*math.sin(neig), u*math.sin(neig)+h*math.cos(neig)); w = w if s > 0 else (u*math.cos(neig)+h*math.sin(neig), -u*math.sin(neig)+h*math.cos(neig)); e.append(v3(s*(HALB+.0175), m[1]+w[1], m[0]-w[0]*s))
            T += richtung(vier(*e), lambda q: v3(s, 0, 0))
    dazu(st, T, 20)
def naht(s, wo):   # schmale Sicke rundum auf der Endplatte
    M = np.mean(PLATTE, 0); a = [M+(p-M)*.93 for p in PLATTE]; b = [M+(p-M)*.915 for p in PLATTE]; T = []
    for i in range(len(a)): k = (i+1) % len(a); T += richtung(vier(*[v3(s*(HALB+.0168), q[1], q[0]) for q in (a[i], a[k], b[k], b[i])]), lambda q: v3(s, 0, 0))
    dazu('schwarz', T, 20)
for s in (1, -1):
    dazu('mattschwarz', platte(PLATTE, s*(HALB+.008), .017, .004), 30); schrift(s); naht(s, 0)
    # Bock: breites vorderes Bein, runde Ecke, Arm nach hinten; dahinter ein schmales Stützbein
    bein = rund([(-1.565, .955), (-1.70, .955), (-1.878, 1.318), (-1.925, 1.342), (-2.215, 1.372), (-2.232, 1.392), (-2.19, 1.408), (-1.905, 1.398), (-1.822, 1.358)], [.01, .02, .03, .03, .01, .01, .02, .05, .05])
    dazu('mattschwarz', platte(bein, s*BOCK, .046, .006), 30)
    aussen_ = rund([(-1.605, .99), (-1.683, .99), (-1.86, 1.333), (-1.92, 1.362), (-2.15, 1.386), (-1.91, 1.383), (-1.838, 1.348)], [.01, .02, .03, .03, .004, .05, .05]); dazu('schwarz', platte(aussen_, s*(BOCK+.0236), .002, .0005), 20)   # vertiefte Fläche
    dazu('mattschwarz', platte(rund([(-1.818, .915), (-1.868, .905), (-1.842, 1.225), (-1.805, 1.232)], .006), s*BOCK, .034, .004), 30)
    for z0, z1, yo, yu in ((-1.985, -2.055, 1.36, 1.25), (-2.195, -2.25, 1.38, 1.335)): dazu('mattschwarz', platte([(z0, yu), (z0-.012, yo), (z1+.004, yo), (z1, yu)], s*BOCK, .022, .003), 30)   # Halter zu den Flächen
    dazu('metall', quader((s*(BOCK-.026), 1.352, -2.12), (.007, 0, 0), (0, .007, 0), (0, -.012, .075)), 20)   # Stellstange
    for z, y in ((-1.80, 1.28), (-1.88, 1.372), (-1.97, 1.381), (-2.07, 1.388), (-2.16, 1.394), (-1.74, 1.16), (-1.66, 1.0)): dazu('schraube', platte([(z+.0042*math.cos(w*math.pi/4), y+.0042*math.sin(w*math.pi/4)) for w in range(8)], s*(BOCK+.0245), .003, .0004), 20)
    dazu('mattschwarz', quader((s*BOCK, .952, -1.70), (.036, 0, 0), (0, .010, 0), (0, -.045, .155)), 20)   # Fußplatte

# ---------------------------------------------------------------- Fernmodell: Haube, Dach dunkel, Flügel einfach
F = {k: v for k, v in D['ferne'].items()}; p, n = F['lack']; m = p.mean(1); fl = np.cross(p[:, 1]-p[:, 0], p[:, 2]-p[:, 0]); auf = np.abs(fl[:, 1])/np.maximum(np.linalg.norm(fl, axis=1), 1e-12) > .5
hx = np.interp(m[:, 2], [z for _, z in fuge], [x for x, _ in fuge]); g = auf & (((m[:, 2] > .75) & (m[:, 2] < 2.23) & (np.abs(m[:, 0]) < hx) & (m[:, 1] > .45)) | ((m[:, 1] > 1.13) & (np.abs(m[:, 0]) < .5) & (m[:, 2] > -.85))); F['lack'] = p[~g], n[~g]; F['carbon'] = p[g], n[g]
W = []
for s in (1, -1): W += quader((s*HALB, 1.25, -2.16), (.009, 0, 0), (0, .10, 0), (0, .03, -.27))+quader((s*BOCK, 1.16, -1.76), (.02, 0, 0), (0, .22, -.11), (0, .02, .035))
for y, z, t in ((1.255, -2.08, .15), (1.345, -2.28, .095)): W += quader((0, y, z), (HALB, 0, 0), (0, .012, 0), (0, .025, -t))
F['mattschwarz'] = glatt(np.array(W, float), 20)

# ---------------------------------------------------------------- schreiben
RS = {'lack': LACK, 'carbon': carbon}
for k, L in TEILE.items(): RS.setdefault(k, []); RS[k] = RS[k]+L
RS = {k: tuple(np.concatenate([t[i] for t in L]) for i in (0, 1)) for k, L in RS.items()}; print({k: len(v[0]) for k, v in RS.items()}, sum(len(v[0]) for v in RS.values()))
bin_ = bytearray(); views, acc, meshes, stoffe = [], [], [], {}
def daten(a, typ, ziel, mm=False):
    while len(bin_) % 4: bin_.append(0)
    views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': a.nbytes, 'target': ziel}); bin_.extend(a.tobytes()); e = {'bufferView': len(views)-1, 'componentType': 5126 if a.dtype == np.float32 else 5125, 'count': len(a), 'type': typ}
    if mm: e['min'], e['max'] = [float(v) for v in a.min(0)], [float(v) for v in a.max(0)]
    acc.append(e); return len(acc)-1
def netz(name, L):
    prim = []
    for s, (P, N) in L.items():
        if not len(P): continue
        a = np.concatenate([P.reshape(-1, 3), N.reshape(-1, 3)], 1).astype(np.float32); _, i, j = np.unique(np.concatenate([np.round(a[:, :3], 5), np.round(a[:, 3:], 3)], 1), axis=0, return_index=True, return_inverse=True); n = a[i, 3:]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
        prim.append({'attributes': {'POSITION': daten(a[i, :3], 'VEC3', 34962, True), 'NORMAL': daten(n, 'VEC3', 34962)}, 'indices': daten(j.reshape(-1).astype(np.uint32), 'SCALAR', 34963), 'material': stoffe.setdefault(s, len(stoffe))})
    meshes.append({'name': name, 'primitives': prim}); return len(meshes)-1
alt = json.loads((lambda b: b[20:20+struct.unpack('<I', b[12:16])[0]])(open(QUELLE, 'rb').read())); ALT = {m['name']: m for m in alt['materials']}
nodes = [{'name': 'rs', 'mesh': netz('rs', RS)}, {'name': 'ferne_rs', 'mesh': netz('ferne_rs', F)}]
mat = lambda s: ALT[s] if s in ALT and s not in FARBE else {'name': s, 'pbrMetallicRoughness': {'baseColorFactor': [*FARBE[s], 1], 'metallicFactor': 0, 'roughnessFactor': .5}, 'doubleSided': True}
j = {'asset': {'version': '2.0', 'generator': 'komet_rs.py'}, 'scene': 0, 'scenes': [{'name': 'auto', 'nodes': [0]}, {'name': 'ferne', 'nodes': [1]}], 'nodes': nodes, 'meshes': meshes, 'materials': [mat(s) for s in stoffe], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}
J = json.dumps(j).encode(); J += b' '*(-len(J) % 4); bin_ += b'\0'*(-len(bin_) % 4)
open(ZIEL, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28+len(J)+len(bin_))+struct.pack('<II', len(J), 0x4E4F534A)+J+struct.pack('<II', len(bin_), 0x004E4942)+bytes(bin_))
