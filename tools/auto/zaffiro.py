# Eigenes Fahrzeug "Frencini Zaffiro" (Marke und Name erfunden): Mittelmotor-Hypercar mit Tropfenkabine, freistehenden hinteren
# Kotflügeln, Dachhutze und Rückenfinne. Nachtblau, Sichtcarbon, bronzene Turbinenräder. Aus Entwurf 3 von sportentwurf.py.
# Aufruf: python zaffiro.py <ausgabeordner> [samples] [ansichten] [größe 0..1]     Achsen: +x vorne, +y links, +z oben, Meter
import bpy, sys, os
bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from marke import stier, schriftzug
AUS = sys.argv[1]; SAMPLES = int(sys.argv[2]) if len(sys.argv) > 2 else 16
ANSICHTEN = sys.argv[3].split(',') if len(sys.argv) > 3 else ['vorn', 'seite', 'heck']; MASS = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0

# ---------------------------------------------------------------- Form: Linien über die Länge
V, H = 2.36, -2.24; FR, HR = 1.42, -1.34; RV, RH = 0.350, 0.385; XF, XD = 1.34, 0.50        # Bug, Heck, Achsen, Radradien, Scheibenfuß, Dachanfang
L = dict(
  zr=[(-2.24,0.700),(-1.9,0.800),(-1.3,0.955),(-0.6,1.075),(-0.1,1.128),(0.25,1.130),(0.52,1.080),(1.36,0.765),(1.55,0.712),(2.05,0.548),(2.36,0.430)],
  y7=[(-2.24,0.07),(-1.9,0.11),(-1.3,0.21),(-0.6,0.37),(0.0,0.47),(0.5,0.53),(1.15,0.58),(1.36,0.50),(1.6,0.34),(2.36,0.24)],
  y6=[(-2.24,0.22),(-1.9,0.27),(-1.3,0.38),(-0.6,0.56),(0.0,0.70),(0.6,0.74),(1.15,0.67),(1.42,0.50),(2.36,0.42)],
  z6=[(-2.24,0.660),(-1.7,0.735),(-1.0,0.800),(-0.4,0.790),(0.4,0.748),(1.15,0.752),(1.42,0.742),(1.75,0.632),(2.05,0.520),(2.36,0.415)],
  y5=[(-2.24,0.860),(-1.34,0.865),(-0.6,0.80),(0.4,0.80),(1.42,0.848),(2.36,0.80)], z5=[(-2.24,0.880),(-1.75,0.925),(-1.34,0.930),(-0.6,0.800),(0.3,0.715),(1.0,0.790),(1.42,0.845),(1.9,0.700),(2.36,0.455)],
  y4=[(-2.24,0.965),(-1.34,1.015),(-0.5,0.960),(0.4,0.930),(1.42,1.000),(2.36,0.930)], z4=[(-2.24,0.790),(-1.34,0.770),(-0.4,0.660),(0.4,0.580),(1.42,0.690),(2.36,0.410)],
  y3=[(-2.24,0.930),(-1.34,0.975),(-0.6,0.800),(0.3,0.820),(1.42,0.965),(2.36,0.900)], z3=[(-2.24,0.46),(0,0.36),(2.36,0.28)],
  zu=[(H,0.24),(H+0.5,0.13),(1.6,0.115),(V,0.125)], bug=[(0.10,0.06),(0.25,0.06),(0.38,0.0),(0.46,-0.05)], heck=[(0.16,0.24),(0.45,0.08),(0.75,0.0),(0.92,-0.03)])
RUND = (0.03,0.03,0.10,0.07,0.09,0.05,0.10); k_ = lambda n, x: kurve(L[n], x)
def z7(x): return max(k_('zr', x)-(0.008+0.034*glatt(XF, XD, x)*glatt(H, H+0.9, x)), k_('z6', x)+0.003)
def ecken(x):
    zu, y3 = k_('zu', x), k_('y3', x); r = RUND
    return [((0,zu),0), ((y3-0.05,zu),r[0]), ((y3-0.012,zu+0.06),r[1]), ((y3,k_('z3',x)),r[2]), ((k_('y4',x),k_('z4',x)),r[3]), ((k_('y5',x),k_('z5',x)),r[4]), ((k_('y6',x),k_('z6',x)),r[5]), ((k_('y7',x),z7(x)),r[6]), ((0,k_('zr',x)),0)]
def schnittlinie(x, NS=9, NB=8):
    P = ecken(x); Q = [Vector((*p, 0)) for p, r in P]; an = []; ab = []; out = []
    for i, (p, r) in enumerate(P):
        if r == 0: an.append(Q[i]); ab.append(Q[i]); continue
        a = Q[i-1]-Q[i]; b = Q[i+1]-Q[i]; la = max(1e-6, a.length); lb = max(1e-6, b.length); an.append(Q[i]+a*min(r, la*0.47)/la); ab.append(Q[i]+b*min(r, lb*0.47)/lb)
    for i in range(len(P)):
        if P[i][1]: out += [an[i]*(1-t)**2 + Q[i]*2*t*(1-t) + ab[i]*t*t for t in (k/NB for k in range(NB))]
        if i < len(P)-1:
            for k in range(NS):
                t = k/NS; q = ab[i].lerp(an[i+1], t)
                if i == 7: q.y = ab[i].y + (an[i+1].y-ab[i].y)*(1-(1-t)**2)
                if i == 6: q.x += 0.05*(t-t*t)*glatt(XF+0.1, XF-0.2, x)
                out.append(q)
    return [(p.x, p.y) for p in out+[Q[-1]]]
def biege(x, y, z):
    n = abs(y)/0.95; b = glatt(V-1.0, V, x); h = glatt(H+0.8, H, x)
    x2 = x - b*0.52*n**2.7 + b*k_('bug', z) + h*(0.17*n**3.2 + k_('heck', z))
    return x2 - 0.24*(y/0.7)**2*glatt(XD-0.5, XF-0.1, x)*glatt(XF+0.55, XF, x)*glatt(k_('z6', x)-0.03, k_('z6', x)+0.02, z)*glatt(k_('y6', x)+0.12, k_('y6', x), abs(y)), y, z      # nur die Kanzel, nicht der Kotflügel
def bau_haut():
    R = 0.06; xs = [H+R*(1-math.cos(math.pi/2*k/8)) for k in range(9)] + [H+R+(V-H-2*R)*k/210 for k in range(1,210)] + [V-R*(1-math.cos(math.pi/2*(8-k)/8)) for k in range(9)]
    E = []; zc = 0.5
    def reihe(x, s=0.0, lam=1.0):
        Z = [(max(0, y-s*min(1, y/0.5)), z-s*max(-1, min(1, (z-zc)/0.2))) for y, z in schnittlinie(x)]; lg = [0]
        for a, b in zip(Z, Z[1:]): lg.append(lg[-1]+abs(b[1]-a[1])+0.15*abs(b[0]-a[0]))
        for (y, z), l in zip(Z, lg): c = Z[0][1]+(Z[-1][1]-Z[0][1])*l/lg[-1]; E.append(biege(x, y*lam, c+(z-c)*lam*lam))
    LAM = [1-k/18 for k in range(1, 19)]
    for l in LAM[::-1]: reihe(H, R, l)
    for x in xs: t = max(0, 1-(x-H)/R, 1-(V-x)/R); reihe(x, R*(1-math.sqrt(max(0, 1-t*t))))
    for l in LAM: reihe(V, R, l)
    n = len(schnittlinie(0)); m = len(E)//n
    return E, [(i*n+j, i*n+j+1, i*n+n+j+1, i*n+n+j) for i in range(m-1) for j in range(n-1)]

# ---------------------------------------------------------------- Werkstoffe
LACK = mat('lack', (0.005,0.026,0.125), 0.72, 0.27, coat=1.0)
KLAVIER = mat('klavier', (0.004,0.004,0.005), 0, 0.10, coat=0.6); KUNST = mat('kunst', (0.014,0.014,0.015), 0, 0.55); SCHWARZ = mat('schwarz', (0.003,0.003,0.003), 0, 0.85); GUMMI = mat('gummi', (0.011,0.011,0.011), 0, 0.78)
BRONZE = mat('bronze', (0.30,0.145,0.050), 1, 0.28); DBRONZE = mat('dunkelbronze', (0.115,0.050,0.018), 1, 0.34); HBRONZE = mat('hellbronze', (0.56,0.33,0.14), 1, 0.24); STAHL = mat('stahl', (0.33,0.33,0.34), 1, 0.30)
DUNKEL = mat('dunkelmetall', (0.05,0.05,0.055), 0.9, 0.35); KERAMIK = mat('keramik', (0.085,0.085,0.090), 0.35, 0.42); CHROM = mat('chrom', (0.62,0.63,0.65), 1, 0.12); SPIEGEL = mat('spiegel', (0.8,0.8,0.8), 1, 0.03)
GLAS = mat('glas', (0.03,0.04,0.045), 0, 0.02, 0.36); GLASD = mat('glasdunkel', (0.010,0.013,0.016), 0, 0.02, 0.80); LEDER = mat('leder', (0.150,0.062,0.024), 0, 0.5); ARMA = mat('arma', (0.014,0.013,0.013), 0, 0.6)
CARBON = carbon('carbon', 0.0052); CARBONM = carbon('carbonmatt', 0.0052); q_ = CARBONM.node_tree.nodes['Principled BSDF']; q_.inputs['Coat Weight'].default_value = 0.12; q_.inputs['Roughness'].default_value = 0.5; q_.inputs['Metallic'].default_value = 0
LED = leuchte('led', (0.78,0.89,1.0), 7.0, 1.2); RLED = leuchte('rled', (1.0,0.030,0.015), 5.0, 0.7); STRAHLER = leuchte('strahler', (1.0,0.95,0.86), 11.0, 0.6); ROTD = mat('rotdunkel', (0.09,0.003,0.004), 0, 0.12); ROT = mat('rot', (0.5,0.006,0.006), 0, 0.2, emit=(1.0,0.012,0.010), staerke=2.2)
TITAN = mat('titan', (0.62,0.57,0.52), 1, 0.30); TITANB = mat('titanblau', (0.20,0.27,0.62), 1, 0.28); TITANG = mat('titangold', (0.70,0.40,0.15), 1, 0.28); ANZEIGE = mat('anzeige', (0.02,0.03,0.05), 0, 0.2, emit=(0.25,0.55,1.0), staerke=0.4)
MARKE = dict(bronze=BRONZE, dunkel=DBRONZE, hell=HBRONZE, klavier=KLAVIER, schwarz=SCHWARZ)
for m in (GLAS, GLASD): m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.32

T = Haut(*bau_haut(), LACK, lambda c: 0.35*glatt(V-0.42, V-0.1, c.x)+0.30*glatt(H+0.3, H+0.08, c.x))
VORN = lambda c, n: c.x > V-1.1 and n.x > 0.05; HINT = lambda c, n: c.x < H+0.8 and n.x < -0.12; SEITE = lambda c, n: n.y > 0.30; OBEN = lambda c, n: n.z > 0.2
UNT = T.neu(CARBON, -0.005, SCHWARZ); WEG = T.neu(None, -0.03, KUNST); RING = T.neu(CARBON, 0.007, CARBON); FU = T.neu(SCHWARZ, -0.010, SCHWARZ)
KAN = T.neu(KLAVIER, -0.0010, SCHWARZ); FS = T.neu(GLAS, -0.005, SCHWARZ); SG = T.neu(GLAS, -0.007, SCHWARZ); SGD = T.neu(GLASD, -0.007, SCHWARZ)
LOCH = T.neu(SCHWARZ, -0.085, KUNST); TIEF = T.neu(SCHWARZ, -0.150, CARBON); SCHL = T.neu(SCHWARZ, -0.035, KUNST); LV = T.neu(KLAVIER, -0.045, KLAVIER); LH = T.neu(KLAVIER, -0.040, KLAVIER); FELD = T.neu(CARBON, -0.012, KUNST)
T.deckel[LV] = abdeckglas('lampenglas', (0.96,0.97,0.98))
for n_ in T.deckel[LV].node_tree.nodes:
    if n_.type == 'FRESNEL': n_.inputs['IOR'].default_value = 1.22
T.deckel[LH] = abdeckglas('ruecklichtglas', (0.85,0.42,0.40))

# ---- Sichtcarbon unten, Radausschnitte mit schmaler Carbonlippe
T.schnitt([(-3,0.0),(3,0.0),(3,0.27),(1.2,0.30),(-0.4,0.41),(-3,0.39)], 'y', UNT)
for x, r in ((FR, RV), (HR, RH)):
    for b, i in ((r+0.034, WEG), (r+0.052, RING)): T.schnitt([(x+b*math.cos(math.pi*k/48), r+b*math.sin(math.pi*k/48)) for k in range(49)]+[(x-b,0.0),(x+b,0.0)], 'y', i, lambda c, n: c.y > 0.5 and (n.y > 0.08 or n.z < -0.25), (0, UNT))
# ---- Kanzel: Scheiben und schwarze Säulen als ein durchgehendes Band (Lage t: 0 = Mitte, 1 = Dachkante, 2 = Fensterfuß)
def G(x, t):
    a, b = ((0, k_('zr', x)), (k_('y7', x), z7(x))) if t <= 1 else ((k_('y7', x), z7(x)), (k_('y6', x), k_('z6', x))); t = t if t <= 1 else t-1
    y = a[0]+(b[0]-a[0])*t; return biege(x, y, a[1]+(b[1]-a[1])*(t*t if a[0] == 0 else t))[:2]
def feld(X, t0, t1, i, auf=(0,), teil=1):          # Streifen zwischen den Linien t0(x) und t1(x)
    for a, b in zip(X, X[1:]):
        for j in range(teil):
            g = lambda x, u: G(x, t0(x)+(t1(x)-t0(x))*u/teil); T.schnitt([g(a, j), g(b, j), g(b, j+1), g(a, j+1)], 'z', i, lambda c, n: c.z > 0.66 and n.z > 0.02, auf)
reihe = lambda a, b, n: [a+(b-a)*k/n for k in range(n+1)]
SP = -0.86                                                                       # hintere Spitze der Seitenscheibe
dachrand = lambda x: 0.94-0.94*glatt(0.44, 0.56, x) if x > 0.44 else 0.94        # Band läuft oben an der Dachkante entlang, vorn über die ganze Breite
spitz = lambda x: glatt(SP, SP+0.50, x)
feld(reihe(XF-0.015, 0.44, 30), lambda x: 0.0 if x > 0.445 else 0.94, lambda x: 1.955, KAN, teil=8)
feld(reihe(0.44, SP, 34), lambda x: 1.955-(1.955-0.94)*(0.25+0.75*spitz(x))*min(1, (x-SP)/0.05+0.02), lambda x: 1.955, KAN, teil=3)
feld(reihe(XF-0.050, 0.485, 26), lambda x: 0.0, lambda x: 0.925, FS, (KAN,), 6)
feld(reihe(1.13, -0.20, 32), lambda x: 1.10+0.60*glatt(0.98, 1.14, x), lambda x: 1.905, SG, (KAN,), 3)
feld(reihe(-0.235, SP+0.10, 18), lambda x: 1.905-0.80*(0.12+0.88*glatt(SP+0.05, SP+0.50, x)), lambda x: 1.905, SGD, (KAN,), 3)
# ---- Bug: ein durchgehender Schlund mit Stegen, Scheinwerfer als drei Krallen, Luftauslass in der Haube
schlund = ([(0,0.130),(0.50,0.135),(0.50,0.305),(0,0.235)], [(0.50,0.135),(0.915,0.150),(0.935,0.400),(0.50,0.305)])
for p in schlund: T.schnitt(p, 'x', LOCH, VORN, (0, UNT))
KRALLEN = ((0.430,0.530,2.100),(0.560,0.660,2.020),(0.690,0.790,1.900)); LAMPE = lambda c, n: c.x > 1.2 and n.z > 0.05
for y0, y1, xa in KRALLEN: T.schnitt([(xa,y0),(xa-0.055,y1),(xa-0.330,y1+0.022),(xa-0.265,y0+0.022)], 'z', LV, LAMPE)
T.schnitt([(1.93,0),(1.90,0.17),(1.74,0.27),(1.70,0)], 'z', TIEF, OBEN)
for k in range(5): x = 1.585-0.075*k; T.schnitt([(x,0.770),(x-0.030,0.885),(x-0.068,0.885),(x-0.038,0.770)], 'z', SCHL, OBEN)      # Entlüftung über dem Vorderrad
# ---- Flanke: Pfeil-Einlass, Motorhaube mit Lamellen, Fugen
T.schnitt([(-0.36,0.36),(-0.30,0.72),(-0.93,0.84),(-0.93,0.36)], 'y', TIEF, SEITE, (0, UNT))
T.schnitt([(1.03,0.36),(0.985,0.60),(0.93,0.60),(0.90,0.36)], 'y', SCHL, SEITE, (0,))
for k in range(6):
    x = -0.66-0.125*k; g = lambda x, t: G(x, t); T.schnitt([g(x,0.62),g(x-0.055,0.62),g(x-0.105,1.72),g(x-0.050,1.72)], 'z', SCHL, lambda c, n: c.z > 0.7, (0,))
fuge = lambda p, ach, wo, auf=(0,), br=0.0055: T.linie(p, ach, FU, br, wo, auf)
fuge([(1.02,0.735),(0.955,0.66),(0.88,0.50),(0.80,0.335)], 'y', SEITE); fuge([(0.80,0.335),(-0.22,0.405),(-0.265,0.50),(-0.235,0.735),(-0.23,0.80)], 'y', SEITE)
fuge([G(-0.23,0.93), G(-0.20,0.55), (0.40,0.30), (0.445,0.0)], 'z', OBEN)                                       # Tür reicht ins Dach
fuge([G(XF+0.05,0), (1.36,0.30), (1.44,0.47), (1.68,0.44), (2.02,0.345), (2.13,0.20), (2.155,0)], 'z', OBEN)     # Kofferdeckel
fuge([(1.838,0.797),(1.770,0.960)], 'z', lambda c, n: n.z > 0.02)
fuge([(-1.86,0.885),(-1.80,0.60),(-1.76,0.40)], 'y', lambda c, n: SEITE(c, n) and abs(c.y) > 0.6)      # nicht in der Mulde des Heckdeckels
fuge([(-0.52+0.052*math.cos(2*math.pi*k/28), 0.800+0.036*math.sin(2*math.pi*k/28)) for k in range(29)], 'z', OBEN, br=0.004)
# ---- Heck: Lichtklingen auf den Kotflügelenden, Gitterfeld, Mittelteil
T.schnitt([(0.330,0.685),(0.930,0.788),(0.945,0.853),(0.600,0.822),(0.330,0.738)], 'x', LH, HINT)
for p in ([(0,0.350),(0.865,0.395),(0.815,0.655),(0.330,0.625),(0,0.585)],): T.schnitt(p, 'x', LOCH, HINT, (0, UNT))
T.schnitt([(0.905,0.420),(0.955,0.430),(0.945,0.700),(0.900,0.690)], 'x', SCHL, HINT)
T.fertig()

# ---------------------------------------------------------------- Helfer für Teile auf der Haut
def dicht(pts, n=8): return [tuple(p+(q-p)*k/n for p, q in zip(a, b)) for a, b in zip(pts, pts[1:]) for k in range(n)]+[pts[-1]]
def leiste(f, pts, profil, m, name='leiste', n=8, zu=True):
    """Profil (Breite, Tiefe unter der Haut) entlang einer Linie auf der Haut, beide Seiten"""
    P = [Vector(f(*p)) for p in dicht(pts, n)]; N = [T.normale(p) for p in P]; k = len(profil); K = len(P)
    for s in (1, -1):
        E = []
        for i, p in enumerate(P):
            d0 = (p-P[i-1]).normalized() if i else (P[1]-p).normalized(); d1 = (P[i+1]-p).normalized() if i < K-1 else d0; d = (d0+d1).normalized(); q = N[i].cross(d).normalized(); g = 1/max(0.6, d.dot(d1))
            for w, ab in profil: v = p+q*w*g-N[i]*ab; E.append((v.x, s*v.y, v.z))
        F = [(i*k+j, i*k+j+1, i*k+k+j+1, i*k+k+j) for i in range(K-1) for j in range(k-1)]
        netz(name, E, F+([tuple(range(k)), tuple(range((K-1)*k, K*k))] if zu else []), m, 40)
rinne = lambda w, t: [(-w-.0050,t+.020),(-w-.0042,t-.0025),(-w-.0018,t-.0045),(-w,t+.004),(w,t+.004),(w+.0018,t-.0045),(w+.0042,t-.0025),(w+.0050,t+.020)]
leiter = lambda w, t: [(-w,t+.004),(-w*.86,t-.002),(-w*.5,t-.0055),(0,t-.0068),(w*.5,t-.0055),(w*.86,t-.002),(w,t+.004)]
klinge = lambda h, tief, ab: [(-h/2,ab+tief),(-h/2,ab+.004),(-h*.32,ab),(h*.32,ab),(h/2,ab+.004),(h/2,ab+tief)]
def licht(f, pts, w, t, m, n=8): leiste(f, pts, rinne(w, t), CHROM, 'rinne', n); leiste(f, pts, leiter(w, t), m, 'lichtleiter', n)
def drin(p, d, poly):          # Abschnitt der Geraden im konvexen Vieleck
    lo, hi = -9, 9; fl = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(poly, poly[1:]+poly[:1])); poly = poly if fl > 0 else poly[::-1]
    for a, b in zip(poly, poly[1:]+poly[:1]):
        nx, ny = -(b[1]-a[1]), b[0]-a[0]; c = (p[0]-a[0])*nx+(p[1]-a[1])*ny; e = d[0]*nx+d[1]*ny
        if abs(e) < 1e-9:
            if c < 0: return None
        elif e > 0: lo = max(lo, -c/e)
        else: hi = min(hi, -c/e)
    return (lo, hi) if hi-lo > 0.01 else None
def gitter(f, polys, abstand, ab, r, m, w=0.62):
    for poly in polys:
        ys = [p[0] for p in poly]; zs = [p[1] for p in poly]
        for sg in (1, -1):
            d = (math.cos(w), sg*math.sin(w)); hoch = (max(ys)-min(ys))*math.tan(w)+max(zs)-min(zs); z0 = min(zs)-(max(ys)-min(ys))*math.tan(w) if sg > 0 else min(zs)
            for k in range(int(hoch/abstand)+2):
                p = (min(ys), z0+k*abstand); t = drin(p, d, poly)
                if t: leiste(f, [(p[0]+d[0]*u, p[1]+d[1]*u) for u in t], [(-r,ab+.004),(-r*.7,ab),(r*.7,ab),(r,ab+.004)], m, 'gitter', max(2, int((t[1]-t[0])/0.05)), False)
def beide(E, F, m, name, w=30):
    for s in (1, -1): netz(name, [(x, s*y, z) for x, y, z in E], F, m, w)
VO, HI, OB, SE = (lambda y, z: T.vorn(y, z)), (lambda y, z: T.hinten(y, z)), (lambda x, y: T.oben(x, y)), (lambda x, z: T.seite(x, z))

# ---------------------------------------------------------------- Bug
gitter(VO, schlund, 0.030, 0.050, 0.0016, DUNKEL)
for y in (0.50, 0.215): leiste(VO, [(y-0.045,0.128),(y,0.235+0.13*(y-0.215)*1.7),(y+0.012,0.250+0.13*(y-0.215)*1.9)], klinge(0.020, 0.060, -0.004), CARBON, 'steg', 5)
leiste(VO, [(0.52,0.215),(0.90,0.255)], klinge(0.013, 0.055, 0.010), CARBON, 'lamelle'); leiste(VO, [(0.54,0.275),(0.915,0.335)], klinge(0.013, 0.055, 0.010), CARBON, 'lamelle')
leiste(VO, [(0.0,0.243),(0.50,0.313),(0.905,0.402)], [(-.003,.002),(-.003,-.004),(.003,-.004),(.003,.002)], BRONZE, 'zierlinie', 14)
for i, (y0, y1, xa) in enumerate(KRALLEN):
    licht(OB, [(xa-0.235,y0+0.0335),(xa-0.028,y0+0.0150),(xa-0.068,y1-0.010)], 0.0065, 0.016, LED, 8)       # L-förmiger Lichtleiter
    for k in range(9): x = xa-0.095-0.021*k; leiste(OB, [(x,y0+0.050),(x-0.012,y1+0.006)], [(-.0012,.044),(-.0008,.034),(.0008,.034),(.0012,.044)], DUNKEL, 'rippe', 3)
    for x, R in ((xa-0.150,0.0215),):          # Linsen
        p = Vector(OB(x, (y0+y1)/2+0.024)); n = T.normale(p)
        for s in (1, -1):
            a = Vector((0.93, s*0.10, 0.36)).normalized(); c = p-n*0.030; c = Vector((c.x, s*c.y, c.z))
            dreh(c, a, [(-0.030,R+.0012),(0.004,R+.0012),(0.0056,R),(0.004,R-.0016),(-0.002,R*.80),(-0.010,R*.62)], CHROM, 32, 'strahlerring'); dreh(c, a, [(-0.0110,R*.64),(-0.0060,R*.56),(-0.0020,R*.38),(0,R*.20),(0.0005,0)], STRAHLER, 28, 'linse')
def lippe(P, vor, tief, z, d, m, name, hoch=lambda y: 0.0):
    P = [Vector((x, y)) for x, y in P]; P = [Vector((p.x, -p.y)) for p in P[:0:-1]]+P; n = len(P); E = []; PR = [(-1,.5),(0,.5),(.85,.45),(1,.15),(1,-.25),(.88,-.5),(0,-.5),(-1,-.5)]; k = 8
    for i, p in enumerate(P):
        t = P[min(i+1, n-1)]-P[max(i-1, 0)]; q = Vector((t.y, -t.x)).normalized(); q = q if q.dot(p) > 0 else -q
        for u, h in PR: e = u*vor(abs(p.y)) if u >= 0 else -tief; E.append((p.x+q.x*e, p.y+q.y*e, z+hoch(abs(p.y))+h*d))
    netz(name, E, [(i*k+j, i*k+(j+1)%k, i*k+k+(j+1)%k, i*k+k+j) for i in range(n-1) for j in range(k)]+[tuple(range(k)), tuple(range((n-1)*k, n*k))], m, 30)
def rundum(f, z, y1, x_ende, n=22):
    A = [(f(y1*k/n, z)[0], y1*k/n) for k in range(n+1)]; xe = A[-1][0]; return A+[(x, T.seite(x, z)[1]) for x in [xe+(x_ende-xe)*k/6 for k in range(2, 7)]]
lippe(rundum(T.vorn, 0.17, 0.84, FR+RV+0.07), lambda y: 0.085-0.045*glatt(0.80, 0.96, y), 0.30, 0.088, 0.014, CARBON, 'frontsplitter', lambda y: 0.012*glatt(0.3, 0.9, y))
for s in (1, -1):                    # Splitterwinglets und Canards
    for z, l, b in ((0.300,0.235,0.075),(0.420,0.175,0.055)):
        P = [T.seite(x, z+0.030*(1-t)) for t, x in ((t, FR+RV+0.075+l*t) for t in reihe(0, 1, 8))]; n = len(P); E = []
        for i, p in enumerate(P):
            t = i/8; no = T.normale(Vector(p)); w = b*(1-t**2.2); o = Vector((no.x, no.y, 0)).normalized()
            for g, h in ((-0.02,0.003),(w,0.003+w*0.10),(w,-0.003+w*0.10),(-0.02,-0.003)): v = Vector(p)+o*g; E.append((v.x, s*v.y, v.z+h))
        netz('canard', E, [(i*4+j, i*4+(j+1)%4, i*4+4+(j+1)%4, i*4+4+j) for i in range(n-1) for j in range(4)]+[(0,1,2,3),(n*4-4,n*4-3,n*4-2,n*4-1)], CARBON, 30)
p = Vector(T.oben(2.215, 0.0)); stier(p+T.normale(p)*0.0010, T.normale(p), 0.000205, MARKE)

# ---------------------------------------------------------------- Flanke
for z, x0 in ((0.50,-0.41),(0.615,-0.39)): leiste(SE, [(x0-0.02,z),(-0.92,z+0.055)], klinge(0.016, 0.090, 0.022), CARBON, 'lamelle', 10)
leiste(SE, [(-0.352,0.365),(-0.292,0.727),(-0.60,0.787)], [(-.004,.003),(-.004,-.005),(.004,-.005),(.004,.003)], BRONZE, 'zierlinie', 12)
X = reihe(FR-RV-0.075, HR+RH+0.075, 26)
for prof, m, name in (([(0,0.150),(0.030,0.120),(0.072,0.104),(0.076,0.092),(0.070,0.084),(-0.05,0.090)], CARBON, 'schweller'),):
    k = len(prof); E = [(x, k_('y3', x)-0.022+o*(0.55+0.45*glatt(1.0, 0.6, x)), z+0.012*glatt(0.2, -0.9, x)) for x in X for o, z in prof]
    beide(E, [(i*k+j, i*k+(j+1)%k, i*k+k+(j+1)%k, i*k+k+j) for i in range(len(X)-1) for j in range(k)]+[tuple(range(k)), tuple(range((len(X)-1)*k, len(X)*k))], m, name, 28)
beide([(x, k_('y3', x)+0.045+d, z) for d in (-.005,.005) for x, z in ((-0.62,0.095),(-0.875,0.10),(-0.885,0.300),(-0.80,0.265))], [(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], CARBON, 'finne')
leiste(SE, [(-0.10,0.665),(0.06,0.655)], [(-.009,.002),(-.008,-.002),(.008,-.002),(.009,.002)], KLAVIER, 'griff', 6)
# Außenspiegel: schlanke Tropfen an einem langen Carbonarm
def spiegelteil():
    x0, z0 = 1.005, 0.905; y0 = 0.665; n = 24; my = y0+0.285
    for s in (1, -1):
        E = []; ST = [(0.120,0.10),(0.112,0.42),(0.092,0.72),(0.055,0.93),(0.010,1.0),(-0.035,0.985),(-0.045,0.97)]
        for dx, r in ST:
            for k in range(n): w = 2*math.pi*k/n; cw, sw = math.cos(w), math.sin(w); u = math.copysign(abs(cw)**0.75, cw); v = math.copysign(abs(sw)**0.75, sw); E.append((x0+dx-0.030*max(0, u), s*(my+0.108*r*u), z0+0.052*r*v*(1-0.22*u)+0.010))
        m = len(ST); netz('spiegelkappe', E, [(i*n+k, i*n+(k+1)%n, i*n+n+(k+1)%n, i*n+n+k) for i in range(m-1) for k in range(n)]+[tuple(range(n))], CARBON, 45)
        R = E[(m-1)*n:]; c = [sum(p[i] for p in R)/n for i in range(3)]; netz('spiegelglas', [tuple(c[i]+(p[i]-c[i])*0.90+(0.006 if i == 0 else 0) for i in range(3)) for p in R], [tuple(range(n))], SPIEGEL); netz('spiegelrand', R+[tuple(c[i]+(p[i]-c[i])*0.90+(0.006 if i == 0 else 0) for i in range(3)) for p in R], [(k, (k+1)%n, n+(k+1)%n, n+k) for k in range(n)], KLAVIER)
        E = []; A = [(0.0,-0.115,0.050,0.011),(0.09,-0.045,0.042,0.010),(0.19,-0.020,0.040,0.010),(0.235,0.0,0.044,0.012)]
        for dy, dz, ch, ho in A: E += [(x0+0.045+math.cos(w)*ch/2+0.02*(0.235-dy), s*(y0+dy), z0+dz+math.sin(w)*ho) for w in (2*math.pi*k/14 for k in range(14))]
        netz('spiegelarm', E, [(i*14+k, i*14+(k+1)%14, i*14+14+(k+1)%14, i*14+14+k) for i in range(3) for k in range(14)], CARBON, 40)
spiegelteil()
# Scheibenwischer
rohr([T.oben(*p, 0.016) for p in dicht([(1.305,0.03),(1.235,0.44)], 10)], 0.0055, SCHWARZ, 'wischer'); rohr([T.oben(1.315,0.0,0.004), T.oben(1.290,0.10,0.020), T.oben(1.262,0.24,0.020)], 0.0075, KUNST, 'wischer')

# ---------------------------------------------------------------- Dachhutze, Rückenfinne, Lamellen
ST = [(0.060,0.150,0.052),(-0.02,0.158,0.066),(-0.20,0.160,0.074),(-0.42,0.146,0.072),(-0.66,0.112,0.066),(-0.90,0.070,0.060),(-1.12,0.036,0.054)]; n = 26; E = []
XS = [kx for a, b in zip(ST, ST[1:]) for kx in [tuple(p+(q-p)*t/5 for p, q in zip(a, b)) for t in range(5)]]+[ST[-1]]
def hutze(sk, dz=0.0): return [(x, math.copysign(abs(math.cos(w))**0.62, math.cos(w))*b*sk, T.oben(x, 0)[2]-0.014+dz+math.sin(w)**0.62*(h+0.014)*sk) for x, b, h in XS for w in (math.pi*k/(n-1) for k in range(n))]
E = hutze(1.0); netz('hutze', E, [(i*n+k, i*n+k+1, i*n+n+k+1, i*n+n+k) for i in range(len(XS)-1) for k in range(n-1)], LACK, 50)
E2 = [(x, y*0.90, z) for x, y, z in hutze(0.90, 0.002)][:n]; netz('hutzenrand', E[:n]+E2, [(k, k+1, n+k+1, n+k) for k in range(n-1)], CARBON)
innen_ = [(x-0.16, y*0.8, z-0.004) for x, y, z in E2]; netz('hutzeninnen', E2+innen_, [(k, k+1, n+k+1, n+k) for k in range(n-1)]+[tuple(range(n, 2*n))], SCHWARZ)
FO = [(-0.55,0.066),(-0.80,0.084),(-1.10,0.118),(-1.50,0.180),(-1.85,0.250),(-2.13,0.335)]                      # Finne: Höhe über dem Rücken
E = []; XI = reihe(-0.55, -2.13, 40)
for x in XI:
    zb = T.oben(x, 0)[2]-0.02; zt = zb+0.02+kurve(FO[::-1], x)
    for d, z in ((0.010,zb),(0.0075,zt-0.012),(0.003,zt),(-0.003,zt),(-0.0075,zt-0.012),(-0.010,zb)): E.append((x-0.055*max(0,(z-zb))*(1 if x > -2 else 1), d, z))
netz('finne', E, [(i*6+j, i*6+j+1, i*6+7+j, i*6+6+j) for i in range(40) for j in range(5)]+[tuple(range(6)), tuple(range(240, 246))], CARBON, 28)
rohr([(-2.13-0.055*(kurve(FO[::-1], -2.13)*t+0.02)-0.002, 0, T.oben(-2.13,0)[2]+0.02+t*(kurve(FO[::-1], -2.13)-0.045)) for t in reihe(0.15, 0.92, 8)], 0.0055, ROT, 'bremslicht')
for k in range(6):
    x = -0.66-0.125*k; P = [G(x-0.030, 0.66), G(x-0.078, 1.68)]; leiste(OB, P, klinge(0.030, 0.006, 0.010), CARBON, 'lamelle', 8)

# ---------------------------------------------------------------- Heck
licht(HI, [(0.352,0.7165),(0.600,0.7850),(0.925,0.8330)], 0.0070, 0.014, RLED, 12); licht(HI, [(0.470,0.7290),(0.640,0.7640),(0.912,0.7990)], 0.0045, 0.014, RLED, 10)
for k in range(26):
    y = 0.375+0.0215*k; zo = 0.738+0.084*min(1, (y-0.33)/0.27) if y < 0.6 else 0.822+0.028*(y-0.6)/0.33; zu = 0.685+0.103*(y-0.33)/0.6; leiste(HI, [(y,zu+0.004),(y,zo-0.006)], [(-.0016,.039),(-.0010,.029),(.0010,.029),(.0016,.039)], ROTD, 'rippe', 4)
hp = [(0,0.350),(0.865,0.395),(0.815,0.655),(0.330,0.625),(0,0.585)]; gitter(HI, [hp], 0.034, 0.045, 0.0018, DUNKEL)
leiste(HI, [(0,0.592),(0.330,0.632),(0.822,0.662),(0.873,0.390)], [(-.003,.002),(-.003,-.004),(.003,-.004),(.003,.002)], BRONZE, 'zierlinie', 12)
for z0, z1 in ((0.445,0.480),): leiste(HI, [(0.235,z0),(0.850,z1)], klinge(0.014, 0.060, 0.006), CARBON, 'lamelle', 12)
# Auspuff: drei Titanrohre im Dreieck in einer Carbonblende
xh = T.hinten(0, 0.48)[0]; DR = [(-0.078,0.520),(0.078,0.520),(0,0.415)]
def runden(P, n=3, c=0.22):
    for _ in range(n): P = [q for a, b in zip(P, P[1:]+P[:1]) for q in ((a[0]+(b[0]-a[0])*c, a[1]+(b[1]-a[1])*c), (b[0]-(b[0]-a[0])*c, b[1]-(b[1]-a[1])*c))]
    return P
B_ = runden([(-0.205,0.600),(0.205,0.600),(0.150,0.470),(0.060,0.325),(-0.060,0.325),(-0.150,0.470)]); n = len(B_); mi = (0, 0.480)
ring = lambda x, g: [(x, mi[0]+(y-mi[0])*g, mi[1]+(z-mi[1])*g) for y, z in B_]
E = ring(xh+0.10,1.0)+ring(xh-0.020,1.0)+ring(xh-0.030,0.975)+ring(xh-0.024,0.93)+ring(xh+0.030,0.90); netz('blende', E, [(i*n+k, i*n+(k+1)%n, i*n+n+(k+1)%n, i*n+n+k) for i in range(4) for k in range(n)], CARBON, 35); netz('blendengrund', ring(xh+0.028,0.905), [tuple(range(n))], SCHWARZ)
for y, z in DR:
    c = (xh, y, z); a = (-1,0,0); R = 0.055
    for m, t0, t1 in ((TITAN,-0.10,0.030),(TITANG,0.030,0.042),(TITANB,0.042,0.058),(TITAN,0.058,0.066)): dreh(c, a, [(t0,R),(t1,R)], m, 44, 'titanrohr')
    dreh(c, a, [(0.066,R),(0.071,R-.0016),(0.071,R-.0048),(0.066,R-.0065),(0.010,R-.0070)], TITAN, 44, 'titanrohr'); dreh(c, a, [(0.010,R-.0070),(-0.06,R-.0070)], TITANG, 40, 'titanrohr'); dreh(c, a, [(-0.058,R-.0060),(-0.060,0)], SCHWARZ, 32, 'rohrgrund')
# Schriftzug auf dem Carbonsteg über dem Gitter, Kennzeichen, Regenlicht
def am_heck(y0, z0, ab): return lambda a, b, h: (T.hinten(-(a+y0), z0+b)[0]-ab-h, -(a+y0), z0+b)
schriftzug('grund', am_heck(0, 0.652, -0.0010), 0.215, 0.0024, KLAVIER, 'schriftgrund'); schriftzug('schrift', am_heck(0, 0.652, -0.0008), 0.215, 0.0040, HBRONZE, 'schriftzug', 0.0006, -0.0004)
SCHILD = mat('schild', (0.6,0.6,0.58), 0, 0.5); xs = T.hinten(0, 0.285)[0]; kasten(xs-0.078, 0, 0.276, 0.010, 0.31, 0.072, SCHILD, 0.003, (0,0.22,0), 'schild'); kasten(xs-0.070, 0, 0.275, 0.012, 0.326, 0.086, KUNST, 0.004, (0,0.22,0), 'schildhalter')
# Diffusor: ansteigende Carbonfläche mit sieben Finnen
xd = T.hinten(0, 0.33)[0]; prof = [(0.92,0.108),(0.60,0.112),(0.35,0.140),(0.15,0.200),(-0.02,0.290),(-0.03,0.305),(0.10,0.330)]; Y = reihe(-0.80, 0.80, 16); k = len(prof)
E = [(xd+x+0.16*abs(y/0.95)**3.2, y, z) for y in Y for x, z in prof]; netz('diffusor', E, [(i*k+j, i*k+j+1, i*k+k+j+1, i*k+k+j) for i in range(16) for j in range(k-1)], CARBONM, 40)
for y in (-0.72,-0.50,-0.28,0.28,0.50,0.72):
    e = 0.16*abs(y/0.95)**3.2; P = [(0.66,0.085),(0.30,0.078),(-0.045,0.120),(-0.060,0.150),(-0.030,0.300),(0.15,0.205),(0.35,0.145),(0.60,0.115)]; n = len(P); o = 0.05*y
    E = [(xd+e+x, y+d+o*(z-0.1)*2, z) for d in (-.0055,.0055) for x, z in P]; netz('diffusorfinne', E, [tuple(range(n)), tuple(range(n, 2*n))]+[(i, (i+1)%n, n+(i+1)%n, n+i) for i in range(n)], CARBON, 20)
lippe(rundum(T.hinten, 0.38, 0.80, HR-RH-0.07), lambda y: 0.040-0.020*glatt(0.75, 0.95, y), 0.12, 0.342, 0.013, CARBON, 'hecksplitter')
kasten(xd+0.100, 0, 0.190, 0.26, 0.070, 0.058, CARBON, 0.012, (0,0,0), 'regenlichthalter'); kasten(xd-0.030, 0, 0.190, 0.010, 0.050, 0.036, ROT, 0.004, (0,0,0), 'regenlicht')
# Heckflügel: V-förmig, auf zwei Schwanenhälsen, mit Endplatten
def fluegel(x0, z0, b, tiefe, dick, nb=40):
    q = [(1-math.cos(math.pi*k/14))/2 for k in range(15)]; f = lambda t: dick*(1.5*math.sqrt(t)*(1-t)+0.02); pr = [(t, f(t)*0.55) for t in q]+[(t, -f(t)) for t in q[-2:0:-1]]; k = len(pr); E = []
    for i in range(nb+1):
        u = -1+2*i/nb; a = abs(u); tf = tiefe*(1-0.22*a**2); xv = x0+0.09*a**1.6; zz = z0+0.055*a**1.5+0.02*a
        for t, h in pr: E.append((xv-t*tf, u*b/2, zz+h+0.050*t+0.060*t*t))
    netz('fluegel', E, [(i*k+j, i*k+(j+1)%k, i*k+k+(j+1)%k, i*k+k+j) for i in range(nb) for j in range(k)]+[tuple(range(k)), tuple(range(nb*k, nb*k+k))], CARBON, 40)
    for s in (1, -1):
        P = [(0.05,-0.020),(-0.02,0.060),(-0.27,0.150),(-0.335,0.135),(-0.300,-0.075),(-0.10,-0.085)]; n = len(P)
        netz('endplatte', [(x0+0.09+x, s*(b/2+d), z0+0.075+z) for d in (-.0045,.0045) for x, z in P], [tuple(range(n)), tuple(range(n, 2*n))]+[(i, (i+1)%n, n+(i+1)%n, n+i) for i in range(n)], CARBON, 20)
        rohr([(x0+0.09+x, s*(b/2+0.006), z0+0.075+z) for x, z in P[1:4]], 0.0028, BRONZE, 'zierlinie')
        y = 0.66; za = T.oben(x0-0.02, y)[2]; W = [(0.07,za-0.02),(0.01,za+0.07),(-0.055,z0+0.105),(-0.135,z0+0.115)]; n = 12; E = []        # Schwanenhals: greift von oben an
        for t in reihe(0, 1, n):
            i = min(2, int(t*3)); u = t*3-i; x_, z_ = [kurve([(j, w[a]) for j, w in enumerate(W)], t*3) if a else W[i][0]+(W[i+1][0]-W[i][0])*u for a in (0, 1)]; br = 0.10*(1-t)+0.045
            E += [(x0+x_+e*br/2, s*y+d, z_) for e, d in ((-1,-.006),(1,-.006),(1,.006),(-1,.006))]
        netz('fluegelhals', E, [(i*4+j, i*4+(j+1)%4, i*4+4+(j+1)%4, i*4+4+j) for i in range(n) for j in range(4)]+[(0,1,2,3),(n*4,n*4+1,n*4+2,n*4+3)], CARBON, 35)
fluegel(-1.94, 1.005, 1.72, 0.29, 0.030)

# ---------------------------------------------------------------- Räder
U = 2*math.pi
def rad(x, s, R, B):
    y = k_('y4', x)-0.030-B/2; c = (x, s*y, R); a = (0, s, 0); h = B/2; f = R*0.815; M = Vector(c); aus = Vector(a); q = f/0.297; ort = lambda w, r, t: tuple(M+Vector((math.cos(w),0,math.sin(w)))*r+aus*t)
    dreh(c, a, [(-h+.004,f-.002),(-h-.010,f+.018),(-h-.006,f+.038),(-h+.012,R-.012),(-h+.038,R-.002),(-h+.07,R),(h-.07,R),(h-.038,R-.002),(h-.012,R-.012),(h+.006,f+.038),(h+.010,f+.018),(h+.002,f+.002)], GUMMI, 96, 'reifen')
    for t in (-0.30,-0.10,0.10,0.30): dreh(c, a, [(t*B-.004,R-.0005),(t*B-.004,R+.0006),(t*B+.004,R+.0006),(t*B+.004,R-.0005)], SCHWARZ, 72, 'rille')
    dreh(c, a, [(h+.001,f+.006),(h+.009,f+.004),(h+.011,f-.001),(h+.008,f-.007),(h-.010,f-.012),(h-.10,f-.020),(-h,f-.024)], BRONZE, 72, 'felgenrand'); dreh(c, a, [(h+.0085,f-.0062),(h+.0092,f-.0040)], HBRONZE, 72, 'felgenkante'); dreh(c, a, [(-0.085,f-.02),(-0.085,0)], SCHWARZ, 40, 'radgrund')
    # Keramikscheibe mit Topf und Lochreihen, Sechskolbensattel
    sc = 0.2085*q; bt = -0.012
    dreh(c, a, [(bt-.030,0.118*q),(bt-.030,sc),(bt-.018,sc),(bt-.018,sc-.004),(bt-.013,sc-.004),(bt-.013,sc),(bt,sc),(bt,0.113*q)], KERAMIK, 80, 'scheibe'); dreh(c, a, [(bt-.004,0.113*q),(bt+.004,0.108*q),(bt+.010,0.094*q),(bt+.010,0)], BRONZE, 56, 'scheibentopf')
    E = []; F = []
    for k in range(16):
        for i in range(6): w = U*k/16+s*0.55*(i/5)**1.2; m_ = Vector(ort(w, (0.122+0.0152*i)*q, bt+.0006)); n0 = len(E); E += [tuple(m_+Vector((math.cos(z),0,math.sin(z)))*0.0036) for z in (U*j/8 for j in range(8))]; F.append(tuple(range(n0, n0+8)))
    netz('lochung', E, F, SCHWARZ)
    w0 = math.radians(150 if x > 0 else 30); HW = 0.56; E = []; ns = 32
    for i in range(ns+1):
        u = -1+2*i/ns; e = max(0, (abs(u)-0.74)/0.26)**1.6; w = w0+HW*u; ro = 0.2470-0.0150*e; ri = 0.1330+0.0110*e; hh = 0.0400-0.0160*e
        for r_, t in ((ri+.002,-.008),(ri,.004),(ri+.003,hh-.013),(ri+.010,hh-.003),(ri+.018,hh),(ro-.034,hh),(ro-.024,hh-.002),(ro-.009,hh-.010),(ro,hh-.022),(ro+.001,-.012),(ro-.004,-.046),(ro-.030,-.060)): E.append(ort(w, r_*q, t))
    netz('sattel', E, [(i*12+j, i*12+j+1, i*12+13+j, i*12+12+j) for i in range(ns) for j in range(11)]+[tuple(range(12)), tuple(range(ns*12, ns*12+12))], KLAVIER, 34)
    for u, g in ((-0.60,.0185),(0,.0205),(0.60,.0185)): dreh(ort(w0+HW*u, 0.2130*q, 0), a, [(.010,g+.0045),(.0310,g+.0030),(.0405,g+.0004),(.0436,g-.0036),(.0446,g-.0080),(.0446,0)], KLAVIER, 28, 'kolben')
    sgn = 1 if x > 0 else -1
    E, F = SCHRIFT; netz('sattelschrift', [ort(w0+s*vx/(0.167*q), 0.1670*q+vy, 0.0405+vz) for vx, vy, vz in E], F, HBRONZE)
    # Turbine: zwölf geschwungene Schaufeln mit heller Kante, darüber zwölf kurze Zwischenschaufeln am Rand
    def arm(w, Lr, m, kipp, dick, name='speiche'):
        qu = [(-1,-dick),(-0.94,-.003),(-0.45,0),(0.35,0),(0.90,-.003),(1,-dick)]; E = []; k = len(qu)
        for r, off, b, d in Lr:
            for y_, t in qu: v = s*(w+off+y_*b/r); E.append(tuple(M+Vector((math.sin(v),0,math.cos(v)))*r+aus*(d+t-kipp*(y_+1)/2)))
        netz(name, E, [(i*k+j, i*k+j+1, i*k+k+1+j, i*k+k+j) for i in range(len(Lr)-1) for j in range(k-1)]+[tuple(range(k)), tuple(range((len(Lr)-1)*k, len(Lr)*k))], m, 28)
    zw = lambda P, n: [tuple(kurve([(j, p[i]) for j, p in enumerate(P)], t) for i in range(4)) for t in reihe(0, len(P)-1, n)]
    na = h-0.050; S1 = [(0.045*q,0,.0090,na-.010),(0.095*q,0.05,.0125,na+.004),(0.150*q,0.16,.0160,h-.022),(0.205*q,0.30,.0195,h-.006),(0.255*q,0.43,.0235,h+.002),(f-.004,0.55,.0285,h+.004)]
    for k in range(12):
        arm(U*k/12, zw(S1, 20), BRONZE, 0.024, 0.022); arm(U*k/12, zw([(r, o-(b-.0012)/r, .0013, d+.0012) for r, o, b, d in S1[1:]], 16), HBRONZE, 0, 0.004, 'kante')
        arm(U*(k+.5)/12, zw([(0.215*q,0.33,.0040,h-.016),(0.255*q,0.43,.0100,h-.006),(f-.004,0.55,.0150,h-.002)], 10), DBRONZE, 0.014, 0.018)
    # Zentralverschluss mit Stier
    dreh(c, a, [(na-.045,0.060),(na-.012,0.062),(na-.004,0.058),(na-.001,0.046)], BRONZE, 48, 'nabe'); dreh(c, a, [(na-.004,0.046),(na+.022,0.043),(na+.026,0.040),(na+.026,0.034)], KLAVIER, 12, 'zentralmutter'); dreh(c, a, [(na+.024,0.0345),(na+.0265,0.0335),(na+.0270,0.030),(na+.0272,0)], KLAVIER, 40, 'nabenspiegel'); dreh(c, a, [(na+.0262,0.0360),(na+.0285,0.0350),(na+.0285,0.0325),(na+.0262,0.0315)], HBRONZE, 40, 'nabenring')
    stier(ort(0, 0, na+.0272), a, 0.000128, MARKE, 0.35)
    # Radhaus: Decke bleibt unter der Haut
    b = R+0.040; nr = 30; ny = 9; E = []
    for j in range(ny):
        yy = 0.42+0.50*j/(ny-1); E += [(X_, yy, min(Z_, T.oben(X_, yy, -0.035)[2] if j < ny-1 else 9)) for X_, Z_ in ((x+b*math.cos(w), R+b*math.sin(w)) for w in (math.pi*(1.25*k/nr-0.125) for k in range(nr+1)))]
    netz('radhaus', [(p, s*r_, z) for p, r_, z in E], [(j*(nr+1)+k, j*(nr+1)+k+1, (j+1)*(nr+1)+k+1, (j+1)*(nr+1)+k) for j in range(ny-1) for k in range(nr)], SCHWARZ); netz('radhauswand', [(p, s*0.42, z) for p, r_, z in E[:nr+1]], [tuple(range(nr+1))], SCHWARZ)
from marke import umrissflaeche, NAME
E, F = umrissflaeche(NAME['schrift'], 0.120, 0.0016); SCHRIFT = (E, F)

# ---------------------------------------------------------------- Innenraum
kasten(-0.1, 0, 0.150, 3.2, 1.30, 0.04, SCHWARZ, 0); kasten(0.30, 0, 0.200, 1.7, 1.36, 0.03, ARMA, 0); kasten(-0.52, 0, 0.50, 0.04, 1.10, 0.60, ARMA, 0.01, (0,-0.22,0)); kasten(-0.66, 0, 0.86, 0.04, 0.66, 0.26, ARMA, 0.01, (0,-0.75,0))
for s in (1, -1): kasten(0.35, s*0.68, 0.46, 1.55, 0.05, 0.46, ARMA, 0.02); kasten(0.30, s*0.655, 0.53, 0.70, 0.03, 0.09, LEDER, 0.014); kasten(0.72, s*0.655, 0.60, 0.16, 0.02, 0.05, BRONZE, 0.008)
E = []; Y = reihe(-0.70, 0.70, 20); pr = [(1.20,0.60),(1.14,0.700),(0.98,0.728),(0.86,0.712),(0.835,0.680),(0.86,0.600),(0.94,0.50)]; k = len(pr)          # Armaturenbrett, über dem Lenkrad leicht gewölbt
for y in Y: E += [(x-0.10*(y/0.7)**2, y, z+(0.022*math.exp(-((y-0.36)/0.17)**2) if 0 < j < 5 else 0)) for j, (x, z) in enumerate(pr)]
netz('armaturenbrett', E, [(i*k+j, i*k+j+1, i*k+k+j+1, i*k+k+j) for i in range(20) for j in range(k-1)], ARMA, 50); rohr([(0.838-0.10*(y/0.7)**2, y, 0.676+0.022*math.exp(-((y-0.36)/0.17)**2)) for y in Y], 0.0045, BRONZE, 'zierlinie')
kasten(0.835, 0.36, 0.665, 0.012, 0.27, 0.085, KLAVIER, 0.005, (0,-0.30,0)); kasten(0.8275, 0.36, 0.663, 0.004, 0.25, 0.068, ANZEIGE, 0.001, (0,-0.30,0)); kasten(0.800, 0.0, 0.575, 0.012, 0.17, 0.21, KLAVIER, 0.005, (0,-0.55,0)); kasten(0.794, 0.0, 0.572, 0.004, 0.15, 0.185, ANZEIGE, 0.001, (0,-0.55,0))
kasten(0.25, 0, 0.34, 1.15, 0.20, 0.24, ARMA, 0.04); rohr([(0.72-0.95*t, 0, 0.462) for t in reihe(0, 1, 6)], 0.007, BRONZE, 'zierlinie'); kasten(0.42, 0, 0.475, 0.10, 0.05, 0.03, BRONZE, 0.012); kasten(-0.10, 0, 0.475, 0.34, 0.16, 0.03, LEDER, 0.014)
for y in (0.36, -0.36):            # Schalensitze
    W = [(0.66,0.310),(0.50,0.325),(0.30,0.290),(0.12,0.265),(0.02,0.300),(-0.06,0.42),(-0.14,0.58),(-0.215,0.74),(-0.265,0.86),(-0.285,0.93)]; k = 13; E = []; F = []; m = len(W)
    for i, (x, z) in enumerate(W):
        br = 0.215 if i < 7 else 0.205-0.040*(i-6)**1.1; wa = 0.085 if 1 <= i <= 6 else 0.05 if i in (0, 7) else 0.022; dx, dz = (0.0, 1.0) if i < 4 else (0.93, 0.36)
        for j in range(k): u = -1+2*j/(k-1); g = max(0, abs(u)-0.52)/0.48; E.append((x+dx*wa*g**1.4, y+u*br, z+dz*wa*g**1.4))
    F = [(i*k+j, i*k+j+1, i*k+k+j+1, i*k+k+j) for i in range(m-1) for j in range(k-1)]
    for teil_, stoff, name in ((lambda j: 3 <= j <= 8, LEDER, 'sitzpolster'), (lambda j: j < 3 or j > 8, ARMA, 'sitzwange')):
        o = netz(name, E, [q for i, q in enumerate(F) if teil_(i % (k-1))], stoff, 60); d = o.modifiers.new('d', 'SOLIDIFY'); d.thickness = 0.05; d.offset = 1
    kasten(-0.262, y, 0.905, 0.045, 0.16, 0.085, LEDER, 0.018, (0,-0.18,0)); rohr([(-0.10,y-0.09,0.80),(-0.02,y-0.10,0.60)], 0.010, LEDER, 'gurt')
C = Vector((0.625, 0.36, 0.640)); a = Vector((-1,0,0.36)).normalized(); u = Vector((0,1,0)); v = a.cross(u); v = v if v.z > 0 else -v          # Lenkrad, unten abgeflacht
kr = [tuple(C+u*(math.cos(t)*0.170)+v*(max(-0.118, math.sin(t)*0.155))) for t in (U*k/48 for k in range(49))]; rohr(kr, 0.0145, ARMA, 'lenkrad', zu=False)
for w in (0.05, math.pi-0.05, -1.57): rohr([tuple(C-a*0.012), tuple(C+u*math.cos(w)*0.160+v*max(-0.112, math.sin(w)*0.150))], 0.0105, CARBON, 'speichelenkrad')
dreh(tuple(C-a*0.025), tuple(a), [(0,0.050),(0.030,0.046),(0.038,0.036),(0.038,0)], KLAVIER, 28, 'pralltopf'); stier(C+a*0.0135, a, 0.00011, MARKE, 0.3)
kasten(0.60, 0, 1.010, 0.012, 0.18, 0.045, KLAVIER, 0.010)

for x, R, B in ((FR, RV, 0.270), (HR, RH, 0.345)):
    for s in (1, -1): rad(x, s, R, B)
g_ = lambda b, h: (int(b*MASS), int(h*MASS))
studio(AUS, SAMPLES, ANSICHTEN, {
    'vorn':  ((6.6,-4.45,1.25),(0.22,0,0.50),58,g_(1600,800)), 'heck': ((-6.3,-4.8,1.65),(-0.18,0,0.54),58,g_(1600,800)), 'seite': ((0.05,-15.0,0.95),(0.05,0,0.60),104,g_(1600,560)),
    'front': ((11.0,0.0,0.95),(0,0,0.56),120,g_(1200,700)), 'hinten': ((-11.0,0.0,1.05),(0,0,0.58),120,g_(1200,700)), 'oben': ((3.4,-4.6,4.8),(0.0,0,0.45),60,g_(1400,850)), 'hintenoben': ((-4.6,-2.6,3.2),(-0.75,0,0.75),62,g_(1400,850)),
    'lampe': ((4.9,-2.6,1.20),(1.95,-0.52,0.50),120,g_(1400,800)), 'ruecklicht': ((-5.0,-2.4,1.20),(-2.05,-0.40,0.66),110,g_(1400,800)), 'rad': ((2.9,-4.6,0.75),(1.42,-0.92,0.38),150,g_(1100,900)), 'radh': ((-2.9,-4.6,0.85),(-1.34,-0.92,0.42),130,g_(1100,900)),
    'fuss': ((0.5,-3.2,1.35),(0.35,-0.70,0.76),190,g_(1400,800)), 'kotfluegel': ((1.0,-3.4,2.0),(1.35,-0.72,0.75),130,g_(1400,800)),
    'innen': ((0.35,-2.7,1.75),(0.42,0.10,0.55),62,g_(1400,850)), 'flanke': ((-1.6,-5.2,1.25),(-0.55,-0.75,0.62),85,g_(1400,850)), 'auspuff': ((-4.8,-0.9,0.85),(-2.2,0,0.47),105,g_(1300,850))})
print('TEILE', len(SZ.collection.objects))
