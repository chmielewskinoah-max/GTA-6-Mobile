# Fünf schnelle Sportwagen-Entwürfe (Formstudien, noch kein Spielmodell). Jeder Entwurf ist ein Satz Linien über die Länge.
# Aufruf: python sportentwurf.py <ausgabeordner> <1-5> [samples] [ansichten] [breite]     Achsen: +x vorne, +y links, +z oben, Meter
import bpy, sys, os
bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
AUS = sys.argv[1]; NR = int(sys.argv[2]); SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 16
ANS = sys.argv[4].split(',') if len(sys.argv) > 4 else ['vorn', 'heck']; BREIT = int(sys.argv[5]) if len(sys.argv) > 5 else 960

# Linien: zr Mittellinie, 7 Dachkante/Haubenmitte, 6 Fensterfuß, 5 Kotflügelkamm, 4 breiteste Stelle, 3 untere Flanke
D = {
1: dict(name='Keil', V=2.30, H=-2.16, achsen=(1.38,-1.30), farbe=(0.80,0.13,0.008), metall=0.35, rund=(0.02,0.02,0.05,0.022,0.035,0.02,0.035),
  zr=[(-2.16,0.955),(-1.9,0.985),(-1.4,1.035),(-0.8,1.105),(-0.3,1.148),(0.05,1.150),(0.32,1.105),(1.18,0.790),(1.42,0.700),(2.0,0.535),(2.30,0.420)],
  y7=[(-2.16,0.56),(-1.3,0.46),(-0.4,0.50),(0.05,0.53),(0.5,0.58),(1.18,0.70),(1.42,0.42),(2.30,0.30)],
  y6=[(-2.16,0.74),(-1.3,0.62),(-0.4,0.735),(0.5,0.775),(1.1,0.775),(1.42,0.53),(2.30,0.46)], z6=[(-2.16,0.925),(-1.3,0.93),(-0.5,0.855),(0.4,0.80),(1.1,0.755),(1.42,0.690),(2.0,0.515),(2.30,0.405)],
  y5=[(-2.16,0.90),(-1.3,0.90),(-0.4,0.83),(0.5,0.825),(1.38,0.86),(2.30,0.80)], z5=[(-2.16,0.925),(-1.3,0.950),(-0.5,0.845),(0.4,0.785),(0.95,0.790),(1.38,0.822),(1.8,0.695),(2.30,0.450)],
  y4=[(-2.16,0.965),(-1.3,1.005),(-0.4,0.965),(0.5,0.945),(1.38,0.990),(2.30,0.930)], z4=[(-2.16,0.80),(-1.3,0.79),(-0.3,0.70),(0.5,0.62),(1.38,0.665),(2.30,0.44)],
  y3=[(-2.16,0.93),(-1.3,0.965),(-0.5,0.86),(0.4,0.865),(1.38,0.955),(2.30,0.90)], z3=[(-2.16,0.45),(0,0.40),(2.30,0.30)],
  bug=[(0.12,0.02),(0.22,0.05),(0.40,0.02),(0.50,-0.03)], heckz=[(0.15,0.16),(0.40,0.05),(0.70,0.0),(0.85,0.02),(0.97,-0.04)], pfeil=0.42, front=(1.16,0.30), hinten=(-0.50,-1.55), seite=(1.02,-0.62), rad=(0.348,0.378)),
2: dict(name='Gran Turismo', V=2.34, H=-2.14, achsen=(1.46,-1.28), farbe=(0.20,0.004,0.010), metall=0.55, rund=(0.03,0.04,0.16,0.10,0.10,0.04,0.07),
  zr=[(-2.14,0.900),(-2.0,0.930),(-1.7,0.985),(-1.2,1.120),(-0.75,1.215),(-0.35,1.252),(-0.05,1.232),(0.72,0.935),(0.90,0.900),(1.46,0.850),(2.0,0.740),(2.34,0.600)],
  y7=[(-2.14,0.60),(-1.7,0.56),(-1.2,0.54),(-0.4,0.56),(0.0,0.58),(0.72,0.70),(0.95,0.46),(2.34,0.32)],
  y6=[(-2.14,0.72),(-1.28,0.70),(-0.4,0.765),(0.3,0.78),(0.72,0.77),(1.0,0.66),(1.46,0.62),(2.34,0.50)], z6=[(-2.14,0.885),(-1.28,0.930),(-0.4,0.885),(0.3,0.870),(0.72,0.875),(1.46,0.825),(2.0,0.715),(2.34,0.585)],
  y5=[(-2.14,0.84),(-1.28,0.890),(-0.4,0.835),(0.4,0.835),(1.46,0.845),(2.34,0.74)], z5=[(-2.14,0.870),(-1.28,0.925),(-0.4,0.850),(0.4,0.840),(1.46,0.855),(2.0,0.740),(2.34,0.585)],
  y4=[(-2.14,0.925),(-1.28,0.990),(-0.4,0.925),(0.4,0.920),(1.46,0.965),(2.34,0.86)], z4=[(-2.14,0.73),(-1.28,0.74),(-0.3,0.70),(1.46,0.68),(2.34,0.47)],
  y3=[(-2.14,0.88),(-1.28,0.955),(-0.4,0.885),(0.4,0.880),(1.46,0.935),(2.34,0.83)], z3=[(-2.14,0.42),(2.34,0.32)],
  bug=[(0.13,-0.05),(0.30,0.02),(0.46,0.05),(0.62,-0.03)], heckz=[(0.18,0.14),(0.45,0.04),(0.75,0.0),(0.90,-0.05)], pfeil=0.46, front=(0.70,-0.02), hinten=(-0.78,-1.72), seite=(0.60,-1.18), rad=(0.360,0.375)),
3: dict(name='Hypercar', V=2.36, H=-2.24, achsen=(1.42,-1.34), farbe=(0.006,0.030,0.135), metall=0.7, rund=(0.03,0.03,0.10,0.07,0.09,0.05,0.10),
  zr=[(-2.24,0.70),(-1.9,0.80),(-1.3,0.955),(-0.6,1.075),(-0.1,1.128),(0.25,1.130),(0.52,1.080),(1.36,0.735),(1.55,0.665),(2.05,0.530),(2.36,0.430)],
  y7=[(-2.24,0.07),(-1.9,0.11),(-1.3,0.21),(-0.6,0.37),(0.0,0.47),(0.5,0.53),(1.15,0.58),(1.36,0.50),(1.6,0.34),(2.36,0.24)],
  y6=[(-2.24,0.22),(-1.9,0.27),(-1.3,0.38),(-0.6,0.56),(0.0,0.70),(0.6,0.74),(1.15,0.68),(1.42,0.53),(2.36,0.42)], z6=[(-2.24,0.66),(-1.7,0.735),(-1.0,0.80),(-0.4,0.79),(0.4,0.745),(1.15,0.715),(1.42,0.670),(2.05,0.505),(2.36,0.415)],
  y5=[(-2.24,0.86),(-1.34,0.860),(-0.6,0.80),(0.4,0.80),(1.42,0.845),(2.36,0.80)], z5=[(-2.24,0.880),(-1.75,0.925),(-1.34,0.930),(-0.6,0.800),(0.3,0.715),(1.0,0.790),(1.42,0.835),(1.9,0.695),(2.36,0.455)],
  y4=[(-2.24,0.965),(-1.34,1.015),(-0.5,0.960),(0.4,0.930),(1.42,1.000),(2.36,0.93)], z4=[(-2.24,0.79),(-1.34,0.77),(-0.4,0.66),(0.4,0.58),(1.42,0.66),(2.36,0.41)],
  y3=[(-2.24,0.93),(-1.34,0.975),(-0.6,0.80),(0.3,0.82),(1.42,0.965),(2.36,0.90)], z3=[(-2.24,0.46),(0,0.36),(2.36,0.28)],
  bug=[(0.10,0.06),(0.25,0.06),(0.38,0.0),(0.46,-0.05)], heckz=[(0.16,0.24),(0.45,0.08),(0.75,0.0),(0.92,-0.03)], pfeil=0.52, front=(1.34,0.50), hinten=None, seite=(1.16,-0.72), rad=(0.350,0.385)),
4: dict(name='Retro', V=2.10, H=-2.00, achsen=(1.28,-1.20), farbe=(0.30,0.44,0.50), metall=0.55, rund=(0.05,0.06,0.22,0.20,0.16,0.06,0.14),
  zr=[(-2.00,0.850),(-1.85,0.885),(-1.6,0.905),(-1.2,1.010),(-0.7,1.135),(-0.25,1.192),(0.10,1.185),(0.36,1.130),(0.92,0.850),(1.10,0.790),(1.5,0.725),(1.9,0.625),(2.10,0.530)],
  y7=[(-2.00,0.50),(-1.6,0.44),(-1.0,0.46),(-0.3,0.50),(0.2,0.53),(0.92,0.62),(1.15,0.38),(2.10,0.28)],
  y6=[(-2.00,0.62),(-1.2,0.58),(-0.4,0.68),(0.4,0.71),(0.9,0.69),(1.2,0.52),(2.10,0.42)], z6=[(-2.00,0.830),(-1.2,0.880),(-0.4,0.830),(0.4,0.800),(0.9,0.790),(1.28,0.730),(1.8,0.610),(2.10,0.500)],
  y5=[(-2.00,0.74),(-1.20,0.810),(-0.4,0.765),(0.4,0.755),(1.28,0.770),(2.10,0.66)], z5=[(-2.00,0.845),(-1.20,0.925),(-0.4,0.800),(0.4,0.765),(0.9,0.795),(1.28,0.835),(1.65,0.800),(1.95,0.660),(2.10,0.540)],
  y4=[(-2.00,0.84),(-1.20,0.940),(-0.4,0.870),(0.4,0.850),(1.28,0.905),(2.10,0.80)], z4=[(-2.00,0.66),(-1.20,0.68),(0,0.60),(1.28,0.62),(2.10,0.44)],
  y3=[(-2.00,0.78),(-1.20,0.900),(-0.4,0.830),(0.4,0.820),(1.28,0.875),(2.10,0.74)], z3=[(-2.00,0.38),(2.10,0.30)],
  bug=[(0.15,-0.09),(0.32,0.0),(0.46,0.03),(0.56,-0.03)], heckz=[(0.20,0.10),(0.45,0.0),(0.70,-0.01),(0.86,-0.04)], pfeil=0.52, front=(0.90,0.36), hinten=(-0.62,-1.42), seite=(0.80,-0.62), rad=(0.335,0.345)),
5: dict(name='Rennstrecke', V=2.32, H=-2.12, achsen=(1.42,-1.26), farbe=(0.72,0.73,0.74), metall=0.0, rund=(0.02,0.03,0.07,0.040,0.055,0.03,0.05),
  zr=[(-2.12,0.965),(-1.9,0.985),(-1.6,1.020),(-1.1,1.135),(-0.65,1.215),(-0.25,1.240),(0.05,1.215),(0.84,0.905),(1.02,0.865),(1.42,0.815),(2.0,0.695),(2.32,0.560)],
  y7=[(-2.12,0.60),(-1.6,0.55),(-1.0,0.53),(-0.3,0.56),(0.1,0.58),(0.84,0.70),(1.06,0.40),(2.32,0.34)],
  y6=[(-2.12,0.72),(-1.26,0.68),(-0.4,0.75),(0.4,0.78),(0.84,0.77),(1.1,0.62),(1.42,0.58),(2.32,0.52)], z6=[(-2.12,0.935),(-1.26,0.945),(-0.4,0.885),(0.4,0.860),(0.84,0.848),(1.42,0.775),(2.0,0.655),(2.32,0.530)],
  y5=[(-2.12,0.92),(-1.26,0.945),(-0.4,0.840),(0.4,0.835),(1.42,0.900),(2.32,0.83)], z5=[(-2.12,0.925),(-1.26,0.955),(-0.4,0.850),(0.4,0.830),(1.0,0.840),(1.42,0.855),(1.85,0.760),(2.32,0.555)],
  y4=[(-2.12,1.000),(-1.26,1.050),(-0.72,1.030),(-0.45,0.945),(0.55,0.940),(0.92,1.010),(1.42,1.030),(2.32,0.96)], z4=[(-2.12,0.80),(-1.26,0.80),(-0.3,0.72),(0.5,0.70),(1.42,0.72),(2.32,0.48)],
  y3=[(-2.12,0.97),(-1.26,1.020),(-0.72,0.990),(-0.45,0.885),(0.55,0.880),(0.92,0.965),(1.42,1.000),(2.32,0.94)], z3=[(-2.12,0.42),(2.32,0.30)],
  bug=[(0.10,0.05),(0.25,0.04),(0.45,0.02),(0.57,-0.04)], heckz=[(0.18,0.20),(0.42,0.05),(0.75,0.0),(0.95,-0.03)], pfeil=0.36, front=(0.82,0.08), hinten=(-0.68,-1.58), seite=(0.70,-0.98), rad=(0.362,0.382)),
}[NR]
V, H = D['V'], D['H']; k_ = lambda n, x: kurve(D[n], x); FR, HR = D['achsen']; RV, RH = D['rad']; XF, XD = D['front']
unten = [(H,0.22),(H+0.5,0.13),(1.6,0.115),(V,0.125)]
def z7(x): return max(k_('zr', x)-(0.008+0.034*glatt(XF, XD, x)*glatt(H, H+0.9, x)), k_('z6', x)+0.003)

def ecken(x):
    r = D['rund']; zu = kurve(unten, x); y3 = k_('y3', x)
    return [((0,zu),0), ((y3-0.05,zu),r[0]), ((y3-0.012,zu+0.06),r[1]), ((y3,k_('z3',x)),r[2]), ((k_('y4',x),k_('z4',x)),r[3]), ((k_('y5',x),k_('z5',x)),r[4]), ((k_('y6',x),k_('z6',x)),r[5]), ((k_('y7',x),z7(x)),r[6]), ((0,k_('zr',x)),0)]
def schnittlinie(x, NS=7, NB=7):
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
                if i == 6: q.x += 0.05*(t-t*t)*glatt(XF+0.1, XF-0.2, x)      # gewölbte Seitenscheibe
                out.append(q)
    return [(p.x, p.y) for p in out+[Q[-1]]]
def biege(x, y, z):
    n = abs(y)/0.95; b = glatt(V-1.0, V, x); h = glatt(H+0.8, H, x)
    x2 = x - b*D['pfeil']*n**2.7 + b*kurve(D['bug'], z) + h*(0.17*n**3.2 + kurve(D['heckz'], z))
    return x2 - 0.24*(y/0.7)**2*glatt(XD-0.5, XF-0.1, x)*glatt(XF+0.55, XF, x)*glatt(k_('z6', x)-0.03, k_('z6', x)+0.02, z), y, z
def bau_haut():
    R = 0.06; xs = [H+R*(1-math.cos(math.pi/2*k/8)) for k in range(9)] + [H+R+(V-H-2*R)*k/150 for k in range(1,150)] + [V-R*(1-math.cos(math.pi/2*(8-k)/8)) for k in range(9)]
    E = []; F = []; zc = 0.5
    def reihe(x, s=0.0, lam=1.0):
        Z = [(max(0, y-s*min(1, y/0.5)), z-s*max(-1, min(1, (z-zc)/0.2))) for y, z in schnittlinie(x)]; lg = [0]
        for a, b in zip(Z, Z[1:]): lg.append(lg[-1]+abs(b[1]-a[1])+0.15*abs(b[0]-a[0]))
        for (y, z), l in zip(Z, lg): c = Z[0][1]+(Z[-1][1]-Z[0][1])*l/lg[-1]; E.append(biege(x, y*lam, c+(z-c)*lam*lam))
    LAM = [1-k/16 for k in range(1, 17)]
    for l in LAM[::-1]: reihe(H, R, l)
    for x in xs: t = max(0, 1-(x-H)/R, 1-(V-x)/R); reihe(x, R*(1-math.sqrt(max(0, 1-t*t))))
    for l in LAM: reihe(V, R, l)
    n = len(schnittlinie(0)); m = len(E)//n
    return E, [(i*n+j, i*n+j+1, i*n+n+j+1, i*n+n+j) for i in range(m-1) for j in range(n-1)]

LACK = mat('lack', D['farbe'], D['metall'], 0.26, coat=1.0); SCHWARZ = mat('schwarz', (0.004,0.004,0.004), 0, 0.8); KLAVIER = mat('klavier', (0.005,0.005,0.006), 0, 0.10, coat=0.7)
GUMMI = mat('gummi', (0.012,0.012,0.012), 0, 0.75); GLAS = mat('glas', (0.004,0.005,0.007), 0.0, 0.04); STAHL = mat('stahl', (0.33,0.33,0.34), 1, 0.3)
FELGE = mat('felge', {1:(0.05,0.05,0.055),2:(0.55,0.56,0.58),3:(0.42,0.24,0.09),4:(0.60,0.61,0.63),5:(0.03,0.03,0.033)}[NR], 1.0, 0.28); CARBON = carbon('carbon', 0.012)
SATTEL = mat('sattel', {1:(0.8,0.55,0.02),2:(0.02,0.02,0.02),3:(0.42,0.24,0.09),4:(0.5,0.02,0.02),5:(0.7,0.01,0.01)}[NR], 0.2, 0.35)
LED = mat('led', (0.8,0.9,1), 0, 0.3, emit=(0.80,0.90,1.0), staerke=9); RLED = mat('rled', (0.6,0.01,0.01), 0, 0.3, emit=(1.0,0.02,0.012), staerke=6); ROT = mat('rot', (0.65,0.006,0.008), 0, 0.3, coat=1.0)
GLAS.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.28
T = Haut(*bau_haut(), LACK, lambda c: 0.35*glatt(V-0.42, V-0.1, c.x)+0.30*glatt(H+0.3, H+0.08, c.x) if D['rund'][3] > 0.05 else 0)
glas = T.neu(GLAS, -0.004, SCHWARZ); fuge = T.neu(SCHWARZ, -0.008, SCHWARZ); loch = T.neu(SCHWARZ, -0.07, KLAVIER); dunkel = T.neu(KLAVIER, -0.006, KLAVIER); led = T.neu(LED, 0.001); rled = T.neu(RLED, 0.001)
unterteil = T.neu(CARBON, 0.0); streif = T.neu(ROT, 0.0); weg = T.neu(None)
VORN = lambda c, n: c.x > V-1.1 and n.x > 0.05; HINT = lambda c, n: c.x < H+0.8 and n.x < -0.15; SEITE = lambda c, n: n.y > 0.35; OBEN = lambda c, n: n.z > 0.25
# ---- Radhäuser
for x, r in ((FR, RV), (HR, RH)):
    b = r+0.036; T.schnitt([(x+b*math.cos(math.pi*k/28), r+b*math.sin(math.pi*k/28)) for k in range(29)]+[(x-b,0.0),(x+b,0.0)], 'y', weg, lambda c, n: c.y > 0.5 and n.z < 0.62)      # nur Flanke und Boden, nicht die Haube
    E = []; n = 30
    ny = 9
    for j in range(ny):          # Decke bleibt unter der Haut (Mulde zwischen Haube und Kotflügel)
        y = 0.45+0.48*j/(ny-1); E += [(X, y, min(Z, T.oben(X, y, -0.025)[2] if j < ny-1 else 9)) for X, Z in ((x+(b+0.004)*math.cos(w), r+(b+0.004)*math.sin(w)) for w in (math.pi*(1.25*k/n-0.125) for k in range(n+1)))]
    for s in (1, -1):
        netz('radhaus', [(a, s*q, c) for a, q, c in E], [(j*(n+1)+k, j*(n+1)+k+1, (j+1)*(n+1)+k+1, (j+1)*(n+1)+k) for j in range(ny-1) for k in range(n)], SCHWARZ)
        netz('radhauswand', [(a, s*0.45, c) for a, q, c in E[:n+1]], [tuple(range(n+1))], SCHWARZ)
# ---- Scheiben: Streifen, die den Linien folgen
def seitenscheibe(x0, x1, n=26, unten_=0.018, oben_=0.030, i=glas, spitz=0.30):
    X = [x0+(x1-x0)*k/n for k in range(n+1)]
    def zz(x): lo = k_('z6', x)+unten_; hi = max(lo+0.001, z7(x)-oben_); e = glatt(x1, x1+spitz, x); return lo+(1-e)*(hi-lo)*0.45, lo+(hi-lo)*(0.62+0.38*e)
    for a, b in zip(X, X[1:]):
        (la, ha), (lb, hb) = zz(a), zz(b)
        if ha-la > 0.004 or hb-lb > 0.004: T.schnitt([(a, la), (b, lb), (b, hb), (a, ha)], 'y', i, lambda c, n: n.y > 0.30 and c.z > k_('z6', c.x)+0.004)
seitenscheibe(*D['seite'])
def querscheibe(x0, x1, rand, i=glas, vor=1, teil=8, nx=5):
    f = lambda x, t: biege(x, t*max(0.02, k_('y7', x)-rand), k_('zr', x))[:2]
    for u in range(nx):
        a, b = x0+(x1-x0)*u/nx, x0+(x1-x0)*(u+1)/nx
        for j in range(teil): T.schnitt([f(a, j/teil), f(a, (j+1)/teil), f(b, (j+1)/teil), f(b, j/teil)], 'z', i, lambda c, n: c.z > 0.6 and n.z > 0.1)
querscheibe(XF-0.02, XD+0.02, 0.020)
if D['hinten']: querscheibe(*D['hinten'], 0.05)
def zug(p, achse, i, breit, wo, auf=(0,)): T.linie(p, achse, i, breit, wo, auf)
def vieleck(p, achse, i, wo, auf=(0,)): T.schnitt(p, achse, i, wo, auf)
# ---- Fugen
tv, th = D['seite'][0]-0.05, {1:-0.55,2:-0.62,3:-0.50,4:-0.52,5:-0.60}[NR]
tuer = [(tv+0.02, k_('z6', tv)-0.02), (tv-0.03, 0.55), (tv-0.16, 0.25), (th+0.10, 0.25), (th-0.02, 0.50), (th-0.02, k_('z6', th)+0.01)]
zug(tuer, 'y', fuge, 0.006, SEITE); hb = k_('y6', FR)-0.02
zug([biege(XF+0.10, 0, 0)[:2], (XF+0.02, hb*0.7), (XF-0.10, hb+0.08)], 'z', fuge, 0.006, lambda c, n: n.z > 0.3 and c.x > XF-0.35) if NR in (2, 5) else None
zug([(XF-0.02, hb+0.06), (FR, hb), (V-0.42, hb-0.12), (V-0.30, 0)], 'z', fuge, 0.006, lambda c, n: n.z > 0.3)

# ---- Anbauteile
def spiegel(x, z, y0):
    for s in (1, -1):
        rohr([(x, s*y0, z-0.05), (x-0.01, s*(y0+0.10), z), (x-0.02, s*(y0+0.15), z+0.01)], 0.011, SCHWARZ)
        E = []; n = 14; m = 8
        for i in range(m+1):
            t = i/m; r = math.sin(math.pi*min(1, 0.06+0.80*t))**0.6
            E += [(x+0.09-0.19*t, s*(y0+0.20+0.095*r*math.copysign(abs(math.cos(w))**0.7, math.cos(w))), z+0.02+0.050*r*math.copysign(abs(math.sin(w))**0.7, math.sin(w))) for w in (2*math.pi*k/n for k in range(n))]
        netz('spiegel', E, [(i*n+k, i*n+(k+1)%n, i*n+n+(k+1)%n, i*n+n+k) for i in range(m) for k in range(n)]+[tuple(range(n)), tuple(range(m*n, m*n+n))], LACK if NR in (2, 4) else CARBON, 50)
xs_ = D['seite'][0]-0.10; spiegel(xs_, k_('z6', xs_)+0.085, k_('y6', xs_)-0.01)
def umriss(z, y1, vorn=True, n=24): return [(T.vorn if vorn else T.hinten)(-y1+2*y1*k/n, z) for k in range(n+1)]
def platte(P, vor, tief, z, d, m, name='platte'):       # Lippe entlang der Kontur
    n = len(P); E = [(p[0]+vor*(1-0.35*abs(2*k/(n-1)-1)**3), p[1]*1.02, zz) for zz in (z, z+d) for k, p in enumerate(P)] + [(p[0]-tief, p[1], zz) for zz in (z, z+d) for p in P]
    F = [q for k in range(n-1) for q in ((k,k+1,n+k+1,n+k),(n+k,n+k+1,3*n+k+1,3*n+k),(k,k+1,2*n+k+1,2*n+k))]+[(0,n,3*n,2*n),(n-1,2*n-1,4*n-1,3*n-1)]; netz(name, E, F, m, 30)
def fluegel(x, z, breite, tiefe, m, dick=0.022, stuetz=None, platte_=None, woelb=0.0, stell=0.12, nb=16):
    prof = [(1-math.cos(math.pi*k/12))/2 for k in range(13)]; f = lambda t: dick*2.2*(0.6*math.sqrt(t)-0.25*t-0.35*t*t)
    q = [(t, f(t)) for t in prof]+[(t, -f(t)*0.7-0.02*math.sin(math.pi*t)) for t in prof[-2:0:-1]]; E = []; k = len(q); F = []
    for i in range(nb+1):
        u = -1+2*i/nb
        E += [(x-t*tiefe-woelb*u*u, u*breite/2, z+h+stell*t*tiefe*1.5-abs(woelb)*0.35*u*u) for t, h in q]
    for i in range(nb): F += [(i*k+j, i*k+(j+1)%k, i*k+k+(j+1)%k, i*k+k+j) for j in range(k)]
    netz('fluegel', E, F+[tuple(range(k)), tuple(range(nb*k, nb*k+k))], m, 40)
    if stuetz:
        for s in (1, -1): netz('stuetze', [(x+a, s*stuetz[0]+b, c) for b in (-0.007, 0.007) for a, c in ((-0.03, stuetz[1]), (-0.24, stuetz[1]), (-tiefe*0.65, z+0.01), (-tiefe*0.25, z+0.01))], [(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], m, 30)
    if platte_:
        for s in (1, -1): kasten(x-tiefe*0.5-woelb, s*breite/2, z-platte_*0.25, tiefe*1.15, 0.010, platte_, m, 0.004)
def schweller(m, vor=0.045):
    X = [FR-RV-0.05-(FR-RV-0.05-(HR+RH+0.05))*k/14 for k in range(15)]
    for s in (1, -1):
        E = [(x, s*(k_('y3', x)-0.04+o+0.05*(1-t/14)*0), z) for t, x in enumerate(X) for o, z in ((0,0.10),(vor,0.085),(vor,0.105),(0,0.165))]; netz('schweller', E, [(i*4+j, i*4+(j+1)%4, i*4+4+(j+1)%4, i*4+4+j) for i in range(14) for j in range(4)]+[(0,1,2,3),(56,57,58,59)], m, 25)
def diffusor(b, n, z0=0.13, h=0.17, m=CARBON):
    xh = T.hinten(0, z0+h)[0]; netz('diffusor', [(xh+0.75, -b, 0.10), (xh+0.75, b, 0.10), (xh-0.01, b, z0+h), (xh-0.01, -b, z0+h)], [(0,1,2,3)], m)
    for k in range(n): y = (-b+2*b*k/(n-1))*0.90; netz('finne', [(xh+a, y+s, z) for s in (-0.005, 0.005) for a, z in ((0.24,0.115),(0.0,0.125),(0.015,z0+h),(0.10,z0+h))], [(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6)], m)
def auspuff(P, r, m=STAHL):
    for y, z in P:
        x = T.hinten(y, z)[0]; dreh((x, y, z), (-1,0,0), [(-0.10,r*0.86),(0.045,r*0.86),(0.055,r*0.93),(0.045,r),(-0.10,r)], m, 28); dreh((x, y, z), (-1,0,0), [(-0.02,r*0.86),(-0.02,0)], SCHWARZ, 24)

# ---- Räder
def rad(x, s, R, art):
    y = k_('y4', x)-0.075; B = 0.29 if x < 0 else 0.25; c = (x, s*(y-B/2+0.055), R); a = (0, s, 0); h = B/2; f = R*0.80; M = Vector(c); aus = Vector(a)
    dreh(c, a, [(-h,f),(-h-0.01,f+0.025),(-h+0.012,R-0.012),(-h+0.04,R),(h-0.04,R),(h-0.012,R-0.012),(h+0.010,f+0.025),(h,f)], GUMMI, 64, 'reifen')
    dreh(c, a, [(h-0.004,f+0.005),(h+0.006,f+0.002),(h+0.006,f-0.008),(h-0.012,f-0.014),(-h,f-0.022)], FELGE, 64, 'felgenrand'); dreh(c, a, [(-0.05,f-0.02),(-0.05,0)], SCHWARZ, 32)
    dreh(c, a, [(0.0,0.09),(0.0,f*0.74),(-0.03,f*0.74)], STAHL, 48, 'scheibe')
    w0 = math.radians(155 if x > 0 else 25); E = []
    for i in range(13):
        w = w0+0.45*(i/6-1); E += [tuple(M+Vector((math.cos(w),0,math.sin(w)))*r+aus*t) for r, t in ((f*0.52,-0.01),(f*0.54,0.032),(f*0.76,0.032),(f*0.80,-0.01))]
    netz('sattel', E, [(i*4+j, i*4+j+1, i*4+5+j, i*4+4+j) for i in range(12) for j in range(3)]+[(0,1,2,3),(48,49,50,51)], SATTEL, 30)
    def arm(w, L, m=FELGE, dick=0.03):
        E = []; F = []
        for r, off, b, t in L:
            for u, d in ((-1,-dick),(-0.8,0),(0.8,0),(1,-dick)): v = s*(w+off+u*b/r); E.append(tuple(M+Vector((math.sin(v),0,math.cos(v)))*r+aus*(t+d)))
        for i in range(len(L)-1): F += [(i*4+j, i*4+j+1, i*4+5+j, i*4+4+j) for j in range(3)]
        netz('speiche', E, F+[(0,1,2,3)], m, 30)
    U = 2*math.pi; g = h-0.004; mi = h-0.055
    if art == 1:
        for k in range(5):
            for v in (-1, 1): arm(U*k/5, [(0.04,v*0.10,0.012,mi),(0.12,v*0.13,0.013,mi+0.02),(f*0.75,v*0.17,0.014,g-0.01),(f-0.008,v*0.26,0.017,g)])
    if art == 2:
        for k in range(10): arm(U*k/10, [(0.04,0,0.010,mi),(0.12,0,0.011,mi+0.022),(f-0.008,0,0.014,g)])
        for k in range(10):
            for v in (-1, 1): arm(U*k/10, [(f*0.55,0,0.006,mi+0.035),(f-0.008,v*0.16,0.009,g)])
    if art == 3:
        for k in range(12): arm(U*k/12, [(0.04,0,0.012,mi),(0.10,0.10,0.014,mi+0.015),(0.18,0.27,0.018,g-0.015),(f-0.008,0.48,0.026,g)], dick=0.016)
    if art == 4:
        for k in range(5): arm(U*k/5, [(0.035,0,0.022,mi),(0.10,0,0.030,mi+0.012),(0.17,0,0.036,g-0.02),(f-0.008,0,0.068,g-0.004)], dick=0.045)
    if art == 5:
        for k in range(7):
            arm(U*k/7, [(0.04,0,0.012,mi),(0.13,0,0.011,mi+0.01),(f*0.6,0.0,0.011,g-0.02)])
            for v in (-1, 1): arm(U*k/7, [(f*0.55,0,0.009,g-0.022),(f-0.008,v*0.21,0.011,g)])
    dreh(c, a, [(mi-0.03,0.050),(mi+0.006,0.048),(mi+0.012,0.036),(mi+0.012,0)], FELGE, 28); dreh(c, a, [(mi+0.010,0.028),(mi+0.030,0.024),(mi+0.030,0)], SATTEL if NR in (1,3,5) else STAHL, 6)
for x, R in ((FR, RV), (HR, RH)):
    for s in (1, -1): rad(x, s, R, NR)

# ================================================================ Entwürfe im Einzelnen
if NR == 1:      # Keil: scharfe Kanten, dünne Lichtklingen, große Lufteinlässe hinter der Tür
    vieleck([(0.36,0.14),(0.90,0.16),(0.92,0.385),(0.60,0.32)], 'x', loch, VORN); vieleck([(0,0.14),(0.30,0.14),(0.46,0.30),(0,0.27)], 'x', loch, VORN); zug([(0.62,0.335),(0.93,0.405)], 'x', led, 0.010, VORN)
    vieleck([(2.12,0.40),(1.66,0.82),(1.60,0.74),(1.96,0.42)], 'z', dunkel, lambda c, n: c.x > 1.2 and n.z > 0.2)
    zug([(2.095,0.415),(1.88,0.610),(1.645,0.815)], 'z', led, 0.022, lambda c, n: c.x > 1.2 and n.z > 0.2, (dunkel,)); zug([(1.98,0.445),(1.89,0.53)], 'z', led, 0.022, lambda c, n: c.x > 1.2, (dunkel,)); zug([(1.84,0.555),(1.75,0.64)], 'z', led, 0.022, lambda c, n: c.x > 1.2, (dunkel,))
    vieleck([(-0.52,0.44),(-0.46,0.74),(-0.90,0.80),(-0.90,0.40)], 'y', loch, SEITE); zug([(0.70,0.37),(-0.35,0.50)], 'y', fuge, 0.012, SEITE)
    vieleck([(0,0.72),(0.88,0.72),(0.84,0.86),(0,0.84)], 'x', dunkel, HINT); zug([(0,0.79),(0.60,0.79),(0.72,0.84),(0.90,0.82)], 'x', rled, 0.016, HINT, (dunkel, 0)); zug([(0.60,0.79),(0.74,0.745),(0.88,0.75)], 'x', rled, 0.012, HINT, (dunkel, 0))
    vieleck([(0,0.30),(0.86,0.34),(0.80,0.60),(0,0.62)], 'x', loch, HINT); auspuff([(-0.16,0.60),(0.16,0.60)], 0.058)
    for u in range(4): x = -0.80-0.20*u; zug([(x, 0), (x-0.05, 0.30)], 'z', fuge, 0.030, OBEN, (glas,))
    platte(umriss(0.16, 0.86), 0.05, 0.25, 0.085, 0.018, CARBON); schweller(CARBON); diffusor(0.62, 6)
    platte(umriss(0.93, 0.80, False), -0.05, -0.16, 0.955, 0.014, CARBON, 'kante')
if NR == 2:      # Gran Turismo: lange Haube, weiche Muskeln, schmaler Mund
    vieleck([(0,0.22),(0.52,0.24),(0.60,0.32),(0.50,0.44),(0,0.46)], 'x', loch, VORN)
    for z in (0.28, 0.34, 0.40): rohr([(p[0]-0.035, p[1], p[2]) for p in umriss(z, 0.52)], 0.005, STAHL)
    vieleck([(0.50,0.60),(0.62,0.56),(0.86,0.655),(0.88,0.715),(0.70,0.690)], 'x', dunkel, lambda c, n: c.x > 1.4); zug([(0.53,0.602),(0.70,0.675),(0.87,0.702)], 'x', led, 0.013, lambda c, n: c.x > 1.4, (dunkel,)); zug([(0.62,0.580),(0.72,0.622),(0.85,0.665)], 'x', led, 0.013, lambda c, n: c.x > 1.4, (dunkel,)); vieleck([(0.68,0.20),(0.84,0.22),(0.85,0.36),(0.76,0.34)], 'x', loch, VORN)
    vieleck([(0.92,0.50),(0.70,0.72),(0.80,0.72),(0.98,0.52)], 'y', loch, SEITE); zug([(0.86,0.52),(-0.30,0.47)], 'y', fuge, 0.010, SEITE)
    zug([(1.05,0.26),(1.40,0.20)], 'z', fuge, 0.022, OBEN); zug([(0.98,0.31),(1.32,0.25)], 'z', fuge, 0.022, OBEN)
    zug([(0,0.76),(0.55,0.76),(0.82,0.72)], 'x', dunkel, 0.060, HINT); zug([(0,0.765),(0.55,0.765),(0.83,0.725)], 'x', rled, 0.018, HINT, (dunkel, 0))
    vieleck([(0,0.24),(0.70,0.27),(0.62,0.42),(0,0.44)], 'x', dunkel, HINT); auspuff([(-0.58,0.34),(-0.46,0.34),(0.46,0.34),(0.58,0.34)], 0.046); platte(umriss(0.16, 0.74), 0.02, 0.2, 0.10, 0.014, CARBON); schweller(CARBON, 0.03); diffusor(0.40, 4, h=0.12)
if NR == 3:      # Hypercar: Tropfenkabine, freistehende hintere Kotflügel, Rückenfinne, Sichtcarbon
    T.schnitt([(-3,0.0),(3,0.0),(3,0.29),(1.2,0.31),(-0.4,0.42),(-3,0.40)], 'y', unterteil); vieleck([(0.50,0.135),(0.92,0.15),(0.94,0.40),(0.50,0.31)], 'x', loch, VORN, (0, unterteil)); vieleck([(0,0.13),(0.50,0.135),(0.50,0.31),(0,0.24)], 'x', loch, VORN, (0, unterteil))
    for y0, y1, xa in ((0.43,0.53,2.10),(0.56,0.66,2.02),(0.69,0.79,1.90)): vieleck([(xa,y0),(xa-0.05,y1),(xa-0.30,y1+0.02),(xa-0.25,y0+0.02)], 'z', dunkel, lambda c, n: c.x > 1.2 and n.z > 0.1); zug([(xa-0.015,y0+0.012),(xa-0.06,y1-0.012)], 'z', led, 0.030, lambda c, n: c.x > 1.2, (dunkel,)); zug([(xa-0.07,y0+0.012),(xa-0.26,y0+0.026)], 'z', led, 0.014, lambda c, n: c.x > 1.2, (dunkel,))
    vieleck([(-0.36,0.36),(-0.30,0.72),(-0.92,0.84),(-0.92,0.36)], 'y', loch, SEITE, (0, unterteil)); zug([(0,1.02),(0,1.02)], 'x', fuge, 0.01, HINT)
    E = [(-0.35,1.105),(-0.8,1.075),(-1.4,1.045),(-2.10,1.030),(-2.22,1.00),(-2.16,0.72),(-1.4,0.90),(-0.6,1.03)]; netz('finne', [(x, s, z) for s in (-0.007, 0.007) for x, z in E], [tuple(range(8)), tuple(range(8,16))]+[(k, (k+1)%8, 8+(k+1)%8, 8+k) for k in range(8)], CARBON, 25)
    zug([(0.32,0.72),(0.62,0.80),(0.90,0.84)], 'x', dunkel, 0.09, HINT); zug([(0.34,0.735),(0.62,0.815),(0.92,0.850)], 'x', rled, 0.016, HINT, (dunkel, 0)); zug([(0.44,0.715),(0.64,0.765),(0.90,0.790)], 'x', rled, 0.012, HINT, (dunkel, 0))
    vieleck([(0,0.36),(0.86,0.40),(0.80,0.66),(0,0.60)], 'x', loch, HINT, (0, unterteil)); auspuff([(-0.075,0.56),(0.075,0.56),(0,0.47)], 0.052, FELGE); fluegel(-1.96, 0.985, 1.72, 0.30, CARBON, stuetz=(0.80, 0.86), woelb=-0.05)
    platte(umriss(0.16, 0.86), 0.07, 0.25, 0.080, 0.018, CARBON); schweller(CARBON, 0.06); diffusor(0.72, 8, h=0.24)
if NR == 4:      # Retro: runde Augen, ovaler Mund, Entenbürzel, vier runde Rückleuchten
    vieleck([(0.40*math.cos(math.pi*k/12-math.pi/2), 0.315+0.075*math.sin(math.pi*k/12-math.pi/2)) for k in range(13)], 'x', loch, VORN); rohr([(T.vorn(0.41*math.cos(w), 0.315+0.082*math.sin(w), 0.002)) for w in (2*math.pi*k/40 for k in range(41))], 0.008, STAHL, zu=False)
    for s in (1, -1):
        p = Vector(T.vorn(s*0.625, 0.625)); a = Vector((0.90, s*0.12, 0.35)).normalized(); c = p-a*0.045
        dreh(c, a, [(-0.10,0.118),(0.030,0.118),(0.042,0.112),(0.042,0.102),(0.010,0.098)], STAHL, 40); dreh(c, a, [(0.012,0.100),(0.004,0.05),(0.0,0)], KLAVIER, 40); dreh(c, a, [(0.012,0.092),(0.022,0.090),(0.022,0.078),(0.012,0.076)], LED, 40); dreh(c, a, [(0.004,0.048),(0.030,0.040),(0.040,0.022),(0.042,0)], LED, 28)
        for y in (0.40, 0.60):
            p = Vector(T.hinten(s*y, 0.665)); a = Vector((-1, 0, 0.05)).normalized(); c = p+a*(-0.015); dreh(c, a, [(-0.10,0.075),(0.030,0.075),(0.036,0.070),(0.034,0.063),(0.02,0.061)], STAHL, 32); dreh(c, a, [(0.020,0.062),(0.028,0.045),(0.030,0)], RLED, 32)
    vieleck([(-0.60,0.52),(-0.56,0.68),(-0.84,0.74),(-0.80,0.52)], 'y', loch, SEITE); zug([(0.70,0.36),(-0.70,0.38)], 'y', fuge, 0.008, SEITE); zug([(0,0.52),(0.62,0.52)], 'x', fuge, 0.012, HINT); vieleck([(0,0.22),(0.62,0.24),(0.58,0.38),(0,0.38)], 'x', dunkel, HINT)
    for u in range(6): x = -0.78-0.105*u; zug([(x, 0), (x, 0.33)], 'z', fuge, 0.018, OBEN, (glas,))
    auspuff([(-0.10,0.31),(0.10,0.31)], 0.050); platte(umriss(0.17, 0.62), 0.01, 0.2, 0.115, 0.014, KLAVIER); schweller(KLAVIER, 0.015); platte(umriss(0.80, 0.66, False), -0.06, -0.20, 0.858, 0.012, LACK, 'buerzel')
if NR == 5:      # Rennstrecke: breite Backen, Riesenflügel, Entlüftungen, roter Streifen
    vieleck([(0,0.16),(0.62,0.17),(0.70,0.40),(0.50,0.46),(0,0.46)], 'x', loch, VORN); vieleck([(0.74,0.18),(0.90,0.19),(0.91,0.40),(0.79,0.40)], 'x', loch, VORN)
    vieleck([(0.58,0.545),(0.93,0.60),(0.93,0.705),(0.66,0.640)], 'x', dunkel, lambda c, n: c.x > 1.4); zug([(0.60,0.558),(0.67,0.628),(0.93,0.690)], 'x', led, 0.014, lambda c, n: c.x > 1.4, (dunkel,)); zug([(0.68,0.585),(0.93,0.635)], 'x', led, 0.026, lambda c, n: c.x > 1.4, (dunkel,))
    vieleck([(1.72,0.10),(1.72,0.40),(1.46,0.46),(1.46,0.10)], 'z', loch, OBEN)
    for u in range(5): x = 1.60-0.09*u; zug([(x,0.72),(x-0.03,0.90)], 'z', loch, 0.034, lambda c, n: n.z > 0.2)
    for a, b in ((0.05,0.13),(0.16,0.19)): vieleck([(3,a),(3,b),(-3,b),(-3,a)], 'z', streif, lambda c, n: n.z > 0.25 or abs(n.x) > 0.3 and c.z > 0.5)
    vieleck([(1.02,0.30),(0.96,0.66),(0.82,0.66),(0.70,0.30)], 'y', loch, SEITE); vieleck([(-0.56,0.42),(-0.52,0.74),(-0.86,0.82),(-0.86,0.42)], 'y', loch, SEITE); zug([(0.62,0.29),(-0.45,0.29)], 'y', streif, 0.050, SEITE)
    zug([(0,0.80),(0.92,0.80)], 'x', dunkel, 0.085, HINT); zug([(0.34,0.815),(0.94,0.815)], 'x', rled, 0.014, HINT, (dunkel, 0)); zug([(0.34,0.785),(0.94,0.785)], 'x', rled, 0.014, HINT, (dunkel, 0)); vieleck([(0,0.30),(0.94,0.32),(0.90,0.60),(0,0.60)], 'x', loch, HINT); auspuff([(-0.13,0.50),(0.13,0.50)], 0.062)
    fluegel(-1.92, 1.365, 1.84, 0.34, CARBON, dick=0.026, stuetz=(0.46, 0.965), platte_=0.20); platte(umriss(0.15, 0.90), 0.10, 0.25, 0.075, 0.016, CARBON); schweller(CARBON, 0.075); diffusor(0.80, 8, h=0.22)
    for s in (1, -1):
        for z in (0.33, 0.45): p = T.vorn(s*0.93, z); netz('canard', [(p[0]+0.04, p[1]-s*0.03, z-0.02), (p[0]-0.24, p[1]+s*0.02, z+0.05), (p[0]-0.24, p[1]+s*0.12, z+0.06), (p[0]-0.02, p[1]+s*0.07, z-0.015)], [(0,1,2,3)], CARBON).modifiers.new('s','SOLIDIFY').thickness = 0.008
T.fertig()

# ================================================================ Studio: dunkler Raum, Lichtwannen, leicht spiegelnder Boden
bod = mat('boden', (0.055,0.056,0.060), 0, 0.22); netz('boden', [(-40,-40,0),(40,-40,0),(40,40,0),(-40,40,0)], [(0,1,2,3)], bod)
w = bpy.data.worlds.new('w'); SZ.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.030,0.033,0.040,1)
def flaeche(pos, ziel, bx, by, en, farbe=(1,1,1)):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = bx; l.size_y = by; l.energy = en; l.color = farbe
    o = bpy.data.objects.new('a', l); SZ.collection.objects.link(o); o.location = pos; o.rotation_euler = (Vector(ziel)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
flaeche((0,0,4.2), (0,0,0), 2.2, 6.5, 300); flaeche((1.0,-6.0,2.0), (0,0,0.6), 7.0, 1.0, 260, (1,0.96,0.9)); flaeche((-1.0,6.0,2.2), (0,0,0.6), 7.0, 1.0, 200, (0.86,0.92,1)); flaeche((8.0,0.5,0.9), (0,0,0.4), 5.0, 0.5, 130); flaeche((-7.0,0.5,2.0), (0,0,0.6), 3.0, 1.2, 150)
cam = bpy.data.cameras.new('k'); ko = bpy.data.objects.new('k', cam); SZ.collection.objects.link(ko); SZ.camera = ko
SZ.render.engine = 'CYCLES'; SZ.cycles.device = 'CPU'; SZ.cycles.samples = SAMPLES; SZ.cycles.use_denoising = True; SZ.cycles.max_bounces = 5
SZ.view_settings.view_transform = 'AgX'; SZ.view_settings.look = 'AgX - Medium High Contrast'; SZ.view_settings.exposure = 0.35
SICHT = {'vorn': ((6.5,-4.35,1.20),(0.22,0,0.50),58), 'heck': ((-6.2,-4.7,1.60),(-0.18,0,0.54),58), 'seite': ((0.05,-9.5,1.0),(0.05,0,0.60),66)}
for a in ANS:
    pos, ziel, br = SICHT[a]; ko.location = pos; ko.rotation_euler = (Vector(ziel)-Vector(pos)).to_track_quat('-Z','Y').to_euler(); cam.lens = br*(0.90 if NR == 5 else 1)
    SZ.render.resolution_x = BREIT; SZ.render.resolution_y = int(BREIT*(0.50 if a != 'seite' else 0.34)); SZ.render.filepath = f'{AUS}/e{NR}-{a}.png'; bpy.ops.render.render(write_still=True)
print('FERTIG', NR, D['name'])
