"""Perihel-Wappen als Dreiecke für die Autos: python perihel_wappen.py perihel700.ttf perihel_wappen.json
gross: Schild mit Goldrahmen, schwarzem Namensband und Pferd als Relief (Höhenfeld aus perihel_relief.py); klein: für die Naben, ohne Schrift und Komet. Einheit: halbe Schildhöhe = 1, t = Höhe."""
import sys, json, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, triangle, contourpy; from shapely.geometry import Polygon, MultiPolygon; from PIL import Image, ImageDraw, ImageFont
from perihel_relief import Feld, pferd, blur
SCHRIFT, ZIEL = sys.argv[1:3]; E = 92.; MY = 6.       # Schild von y -86 bis 98
def bez(p, n): t = np.linspace(0, 1, n)[1:, None]; a, b, c, d = map(np.array, p); return (1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d
SCH = Polygon(np.vstack([[(-70,-86),(70,-86),(70,2)], bez([(70,2),(70,52),(34,80),(0,98)], 9), bez([(0,98),(-34,80),(-70,52),(-70,2)], 9)[:]])); T = {}
um = lambda x, y, t: (x/E, -(y-MY)/E, t)
def dazu(st, D, N=None):
    D = np.array(D, float)
    if N is None: N = np.cross(D[:, 1]-D[:, 0], D[:, 2]-D[:, 0]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); N = np.repeat(N[:, None], 3, 1)
    dreh = np.cross(D[:, 1]-D[:, 0], D[:, 2]-D[:, 0])[:, 2] < 0; D[dreh] = D[dreh][:, ::-1]; N = N.copy(); N[dreh] = N[dreh][:, ::-1]; N[N[..., 2].mean(1) < 0] *= -1; T.setdefault(st, []).append((D, N))
def netz(poly, art='p'):
    V, SEG, H = [], [], []
    for ring in [poly.exterior, *poly.interiors]: P = np.array(ring.coords)[:-1]; n = len(V); V += P.tolist(); SEG += [(n+i, n+(i+1) % len(P)) for i in range(len(P))]
    for r in poly.interiors: H.append(Polygon(r).representative_point().coords[0])
    d = {'vertices': V, 'segments': SEG}
    if H: d['holes'] = H
    r = triangle.triangulate(d, art); return r['vertices'], r['triangles']
teile = lambda g: [p for p in (g.geoms if isinstance(g, MultiPolygon) else [g]) if p.area > 0]
def platte(st, g, t):
    for p in teile(g): V, I = netz(p); dazu(st, [[um(*V[i], t) for i in f] for f in I])
innen = SCH.buffer(-3.4, join_style=2)
def rahmen(a, ta, b, tb):
    a, b = np.array(a.exterior.coords)[:-1], np.array(b.exterior.coords)[:-1]; j = [int(np.argmin(np.hypot(*(b-p).T))) for p in a]; D = []
    for i in range(len(a)):
        k = (i+1) % len(a); D += [(um(*a[i], ta), um(*a[k], ta), um(*b[j[k]], tb)), (um(*a[i], ta), um(*b[j[k]], tb), um(*b[j[i]], tb))]
    D = np.array(D); dazu('gold', D[np.linalg.norm(np.cross(D[:, 1]-D[:, 0], D[:, 2]-D[:, 0]), axis=1) > 1e-9])
mitte = SCH.buffer(-1.7, join_style=2); rahmen(SCH, -.03, mitte, .075); rahmen(mitte, .075, innen, .03)
kasten = lambda x0, y0, x1, y1: Polygon([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
platte('klavier', innen & kasten(-99, -99, 99, -47), .03); platte('weinrot', innen & kasten(-99, -47, 99, 99), .03); platte('gold', innen & kasten(-99, -48.2, 99, -45.8), .05)
def flaechen(m, k, tol, mind):
    """Maske (k Punkte je Einheit) → Vielecke mit Löchern"""
    R = [Polygon(l) for l in contourpy.contour_generator(z=m).lines(.5) if len(l) > 6]; R = sorted((p.buffer(0) for p in R), key=lambda p: -p.area); G = Polygon()
    for p in R: G = G.symmetric_difference(p)
    return [p.simplify(tol*k) for p in teile(G) if p.area > mind*k*k]
# Schrift
K = 20; f = ImageFont.truetype(SCHRIFT, int(21.5*K)); im = Image.new('L', (150*K, 40*K)); d = ImageDraw.Draw(im); br = [d.textlength(c, f) for c in 'PERIHEL']; x = 75*K-(sum(br)+6*1.2*K)/2
for c, b in zip('PERIHEL', br): d.text((x, 30*K), c, font=f, fill=255, anchor='ls'); x += b+1.2*K
for p in flaechen(blur(np.asarray(im, np.float32)/255, 5), K, .16, .5):
    V, I = netz(p); V = V/K-np.array([75, 30+58.5]); dazu('gold', [[um(*V[i], .055) for i in t] for t in I])
# Pferd: Umriss des Höhenfelds, innen vernetzt; Normalen kommen aus dem feinen Relief
F = Feld(2000, 1500, 1050, 740, 9.6); H, _ = pferd(F); H = np.asarray(Image.fromarray(H).rotate(7, Image.BICUBIC, expand=True)); ys, xs = np.nonzero(H > .5); H = np.pad(H[ys.min():ys.max()+1, xs.min():xs.max()+1], 12)
gy, gx = np.gradient(blur(H, 6)); W = blur(H, 6); m = blur((H > .5).astype(np.float32), 5)
def ross(gr, mx, my, tol, fl, win):
    k = 9.6/gr; ox, oy = H.shape[1]/2-mx*k, H.shape[0]/2-my*k
    for p in flaechen(m, k, tol, 1.5):
        V, I = netz(p, 'pq%da%.1f' % (win, fl*k*k)); a, b = np.clip(V[:, 0].astype(int), 0, H.shape[1]-1), np.clip(V[:, 1].astype(int), 0, H.shape[0]-1); h = W[b, a]/k/E; N = np.stack([-gx[b, a], gy[b, a], np.full(len(a), .8)], -1); N /= np.linalg.norm(N, axis=1, keepdims=True); P = np.array([um((q[0]-ox)/k, (q[1]-oy)/k, .05+.75*t) for q, t in zip(V, h)]); dazu('gold', P[I], N[I])
ross(.55, 1.6, 5.5, .13, 7, 12)
# Komet: Stern und drei Schweife
x, y = -8, 74; z = [(x+l*np.cos(w), y+l*np.sin(w)) for w, l in ((np.pi/4*i, 5.8 if i % 2 == 0 else 1.2) for i in range(8))]; dazu('gold', [(um(*z[i], .045), um(*z[(i+1) % 8], .045), um(x, y, .07)) for i in range(8)])
for L in ([(-6.5,73.5),(6,69),(18,62),(31,51)], [(-6.5,73.5),(4,71.5),(15,66.5)], [(-6.5,73.5),(1,68.5),(10,62.5)]):
    L = np.array(L, float); w = np.linspace(.75, .08, len(L)); q = np.gradient(L, axis=0); q = np.stack([-q[:, 1], q[:, 0]], -1)/np.linalg.norm(q, axis=1, keepdims=True); A, B = L+q*w[:, None], L-q*w[:, None]
    for i in range(len(L)-1): dazu('gold', [(um(*A[i], .05), um(*A[i+1], .05), um(*B[i+1], .05)), (um(*A[i], .05), um(*B[i+1], .05), um(*B[i], .05))])
def fertig(): return {st: [np.concatenate([a[i] for a in L]).round(4).tolist() for i in (0, 1)] for st, L in T.items()}
aus = {'gross': fertig()}; T.clear()
rahmen(SCH, -.03, mitte, .075); rahmen(mitte, .075, innen, .03); platte('weinrot', innen, .03); ross(.60, 1.6, -14, .3, 40, 1); aus['klein'] = fertig()
json.dump(aus, open(ZIEL, 'w'), separators=(',', ':')); print({g: {s: len(a[0]) for s, a in d.items()} for g, d in aus.items()})
