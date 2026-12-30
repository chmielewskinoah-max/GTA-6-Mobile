# Eigenes Fahrzeug "Torvane Skarn" (erfunden): Sport-SUV mit Coupé-Dach, dunkelgrün metallic, bronzene Räder.
# Aufruf: python skarn.py <ausgabeordner> [samples] [ansichten]   (braucht das Paket bpy)
# Achsen: +x vorne, +y links, +z oben, Maße in Metern.
import bpy, sys, os
bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
AUS = sys.argv[1]; SAMPLES = int(sys.argv[2]) if len(sys.argv) > 2 else 30
ANSICHTEN = sys.argv[3].split(',') if len(sys.argv) > 3 else ['vorn', 'seite', 'heck']

H, V = -2.42, 2.44
ACHSEN = (1.47, -1.47); RAD = 0.410; BOGEN = 0.462
HOCH = 0.15                       # Aufbau über der Flankenmitte gestreckt (SUV-Höhe)
def hz(z): t = max(0, z-0.44); return z + HOCH*(t*t/0.24 if t < 0.12 else t-0.06)
def hzi(z):
    a, b = 0.0, 3.0
    for _ in range(40): m = (a+b)/2; a, b = (m, b) if hz(m) < z else (a, m)
    return a
# ---------------------------------------------------------------- Form: Kurven über die Länge
unten = [(H,0.36),(-2.1,0.27),(-1.6,0.235),(1.6,0.235),(2.2,0.24),(V,0.25)]
y4 = [(H,0.93),(-2.0,0.985),(-1.45,1.012),(-0.75,0.972),(0.1,0.955),(0.8,0.965),(1.45,1.000),(2.0,0.975),(V,0.93)]      # Schulterlinie
z4 = [(H,0.90),(-1.5,0.905),(-0.6,0.845),(0.4,0.815),(1.5,0.835),(V,0.77)]
y5 = [(H,0.84),(-2.0,0.885),(-1.45,0.905),(-0.6,0.893),(0.4,0.890),(1.1,0.885),(1.5,0.875),(2.0,0.845),(V,0.80)]        # Gürtellinie / Kotflügelkamm
z5 = [(H,1.045),(-2.0,1.075),(-1.45,1.085),(-0.6,1.035),(0.4,1.005),(1.1,1.000),(1.5,1.005),(2.0,0.985),(V,0.930)]
y6 = [(H,0.76),(-2.0,0.795),(-1.45,0.825),(-0.6,0.855),(0.4,0.855),(1.0,0.840),(1.4,0.760),(2.0,0.700),(V,0.66)]        # Fuß der Fenster / Haubenkante
z6 = [(H,1.060),(-2.0,1.090),(-1.45,1.100),(-0.6,1.047),(0.4,1.016),(1.1,1.010),(1.4,0.998),(2.0,0.972),(V,0.920)]
y7 = [(H,0.66),(-2.15,0.665),(-1.8,0.665),(-1.0,0.625),(-0.2,0.635),(0.4,0.650),(0.9,0.700),(1.27,0.745),(1.45,0.60),(2.0,0.52),(V,0.47)]
zr = [(H,1.105),(-2.26,1.140),(-2.10,1.200),(-1.5,1.425),(-0.95,1.553),(-0.45,1.600),(0.0,1.606),(0.30,1.578),(0.52,1.500),(1.00,1.225),(1.24,1.088),(1.32,1.058),(1.45,1.052),(2.0,1.030),(V,0.968)]
def d7(x): return 0.050*glatt(1.30, 0.75, x)*glatt(-2.35, -1.6, x) + 0.016

def ecken(x):
    zu = kurve(unten, x); Y4 = kurve(y4, x); z = kurve(zr, x)
    return [((0, zu), 0), ((0.905, zu), 0.03), ((0.945, zu+0.075), 0.03), ((Y4-0.030, 0.50), 0.13), ((Y4, kurve(z4, x)), 0.035),
            ((kurve(y5, x), kurve(z5, x)), 0.05), ((kurve(y6, x), kurve(z6, x)), 0.02), ((kurve(y7, x), max(z-d7(x), kurve(z6, x)+0.002)), 0.085), ((0, z), 0)]
NS, NB = 7, 7
def schnittlinie(x):
    P = ecken(x); out = []; Q = [Vector((*p, 0)) for p, r in P]; an = []; ab = []
    for i, (p, r) in enumerate(P):
        if r == 0: an.append(Q[i]); ab.append(Q[i]); continue
        a = Q[i-1]-Q[i]; b = Q[i+1]-Q[i]; la = max(1e-6, a.length); lb = max(1e-6, b.length)
        an.append(Q[i]+a*min(r, la*0.46)/la); ab.append(Q[i]+b*min(r, lb*0.46)/lb)
    woelb = {3: 0.006, 4: 0.012, 6: 0.022}
    for i in range(len(P)):
        if P[i][1]:
            for k in range(NB):
                t = k/NB; out.append(an[i]*(1-t)**2 + Q[i]*2*t*(1-t) + ab[i]*t*t)
        if i < len(P)-1:
            a, b = ab[i], an[i+1]; d = b-a; n = Vector((d.y, -d.x, 0)); n = n.normalized() if n.length else n
            for k in range(NS):
                t = k/NS
                q = a + d*t + n*woelb.get(i, 0)*(4*t*(1-t) )
                if i == 7: q.y = a.y + (b.y-a.y)*(1-(1-t)**2)                      # Haube und Dach sanft gewölbt
                out.append(q)
    out.append(Q[-1]); return [(p.x, p.y) for p in out]

def biege(x, y, z):
    """Grundriss- und Seitenrundung von Bug und Heck, gebogene Scheiben"""
    n = abs(y)/0.95
    b = glatt(1.55, V, x); h = glatt(-1.5, H, x)
    x2 = x - b*(0.27*n**2.6 + 0.10*glatt(0.72, 0.98, z) - 0.015*glatt(0.45, 0.30, z))
    x2 += h*(0.20*n**2.8 + 0.055*glatt(0.94, 0.80, z)*glatt(0.55, 0.70, z) + 0.05*glatt(0.42, 0.30, z) + 0.035*glatt(1.0, 1.10, z))
    x2 -= 0.13*n**2*glatt(0.05, 0.9, x)*glatt(1.75, 1.35, x)*glatt(0.98, 1.05, z)
    x2 += 0.10*n**2*glatt(-0.9, -1.6, x)*(1-h)*glatt(1.05, 1.15, z)
    return (x2, y, z)

def bau_haut():
    R = 0.075; xs = [V-R*(1-math.cos(math.pi/2*k/9)) for k in range(10)][::-1]
    xs = [H+R*(1-math.cos(math.pi/2*k/9)) for k in range(10)] + [H+R+(V-H-2*R)*k/170 for k in range(1, 170)] + [V-R*(1-math.cos(math.pi/2*(9-k)/9)) for k in range(10)]
    E = []; F = []; zc = 0.62
    def reihe(x, s=0.0, lam=1.0, bauch=0.0):
        Z = []
        for y, z in schnittlinie(x):
            y2 = max(0, y - s*min(1, y/0.5)); z2 = z - s*max(-1, min(1, (z-zc)/0.2))
            Z.append((y2, z2))
        lg = [0]
        for a, b in zip(Z, Z[1:]): lg.append(lg[-1]+abs(b[1]-a[1])+0.15*abs(b[0]-a[0]))
        for (y2, z2), l in zip(Z, lg):          # Stirnfläche: jede Reihe läuft waagerecht zur Mitte
            c = Z[0][1]+(Z[-1][1]-Z[0][1])*l/lg[-1]; E.append(biege(x+bauch, y2*lam, c+(z2-c)*lam*lam))
    LAM = [1-k/20 for k in range(1, 21)]
    for l in LAM[::-1]: reihe(H, R, l, -0.012*(1-l*l))
    for x in xs:
        t = max(0, 1-(x-H)/R, 1-(V-x)/R); reihe(x, R*(1-math.sqrt(max(0, 1-t*t))))
    for l in LAM: reihe(V, R, l, 0.012*(1-l*l))
    n = len(schnittlinie(0)); m = len(E)//n
    for i in range(m-1):
        for j in range(n-1): a = i*n+j; F.append((a, a+1, a+n+1, a+n))
    return E, F

# ---------------------------------------------------------------- Werkstoffe
LACK   = mat('lack', (0.006,0.050,0.030), 0.72, 0.30, coat=1.0)
KLAVIER= mat('klavier', (0.004,0.004,0.005), 0.0, 0.10, coat=0.6)
KUNST  = mat('kunst', (0.014,0.014,0.015), 0.0, 0.55)
SCHWARZ= mat('schwarz', (0.003,0.003,0.003), 0, 0.85)
GUMMI  = mat('gummi', (0.011,0.011,0.011), 0, 0.78)
BRONZE = mat('bronze', (0.30,0.145,0.050), 1.0, 0.28)
STAHL  = mat('stahl', (0.33,0.33,0.34), 1.0, 0.30)
DUNKEL = mat('dunkelmetall', (0.05,0.05,0.055), 0.9, 0.35)
GLAS   = mat('glas', (0.05,0.07,0.07), 0.0, 0.02, 0.45)
GLASD  = mat('glasdunkel', (0.012,0.016,0.017), 0.0, 0.02, 0.86)
LAMPE  = mat('lampe', (0.8,0.85,0.9), 0, 0.2, emit=(0.85,0.93,1.0), staerke=5.0)
LINSE  = mat('linse', (0.55,0.6,0.65), 0.9, 0.06)
ROT    = mat('rot', (0.5,0.006,0.006), 0, 0.2, emit=(1.0,0.012,0.010), staerke=1.7)
ROTD   = mat('rotdunkel', (0.09,0.003,0.004), 0, 0.12)
ORANGE = mat('orange', (0.5,0.14,0.005), 0.1, 0.25)
LEDER  = mat('leder', (0.10,0.050,0.026), 0, 0.5)
ARMA   = mat('arma', (0.014,0.013,0.013), 0, 0.6)
SPIEGEL= mat('spiegel', (0.8,0.8,0.8), 1, 0.03)

T = Haut(*bau_haut(), LACK, lambda c: glatt(1.78, 2.12, abs(c.x)))
seitlich = lambda c, n: abs(n.y) > 0.25
vorne = lambda c, n: c.x > 1.7 and n.x > 0.12
hinten = lambda c, n: c.x < -1.8 and n.x < -0.12
def bogen_(x, r, unten_=0.05, n=44): return [(x+r*math.cos(math.pi*k/n), hzi(RAD+r*math.sin(math.pi*k/n))) for k in range(n+1)] + [(x-r, unten_), (x+r, unten_)]

# Radläufe: Ausschnitt und schmale schwarze Einfassung
OFFEN = T.neu(None, -0.05, KUNST); RING = T.neu(KUNST, 0.010, KUNST)
for a in ACHSEN:
    T.schnitt(bogen_(a, BOGEN), 'y', OFFEN, lambda c, n: c.y > 0.55)
    T.schnitt(bogen_(a, BOGEN+0.050), 'y', RING, lambda c, n: c.y > 0.55)
UNTEN = T.neu(KUNST); T.schnitt([(-3,-1),(3,-1),(3,1.1),(-3,1.1)], 'z', UNTEN, lambda c, n: n.z < -0.75 and c.z < 0.42)

# Fenster: ein schwarzes Band, darin die Scheiben mit Säulen
f_unten = lambda x: kurve(z6, x)+0.020
BAND = T.neu(KLAVIER, -0.002, SCHWARZ); SG = T.neu(GLAS, -0.007, SCHWARZ); SGD = T.neu(GLASD, -0.007, SCHWARZ)
dach = [(1.02,1.045),(0.86,1.140),(0.66,1.262),(0.44,1.385),(0.20,1.468),(-0.05,1.500),(-0.35,1.500),(-0.68,1.468),(-1.02,1.392),(-1.34,1.285),(-1.62,1.168)]
dachl = [(p[0], p[1]) for p in dach]
bandpoly = dachl + [(-1.66,1.128),(-0.9,1.080),(-0.4,1.052),(0.3,1.036),(0.97,1.030)]
gross = lambda c, n: c.z > 1.0 and n.y > 0.3
T.schnitt(bandpoly, 'y', BAND, gross)
innenrand = lambda P, d: [((x-cx)*(1-d/abs(0.6 if abs(x-cx) < .6 else x-cx))+cx, (z-cz)*(1-d/0.2)+cz) for x, z in P for cx, cz in ((-0.3, 1.25),)]
IP = innenrand(bandpoly, 0.020)
def klemme(P, x0, x1):          # Vieleck zwischen zwei schrägen Linien
    def ab(P, f):
        o = []
        for p, q in zip(P, P[1:]+P[:1]):
            a, b = f(p), f(q)
            if a >= 0: o.append(p)
            if a*b < 0: t = a/(a-b); o.append((p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t))
        return o
    return ab(ab(P, lambda p: p[0]-(x0-0.16*(p[1]-1.05))), lambda p: (x1-0.16*(p[1]-1.05))-p[0])
T.schnitt(klemme(IP, -0.02, 0.66), 'y', SG, gross, (BAND,)); T.schnitt(klemme(IP, 0.69, 2), 'y', SG, gross, (BAND,))
T.schnitt(klemme(IP, -0.98, -0.12), 'y', SGD, gross, (BAND,)); T.schnitt(klemme(IP, -3, -1.01), 'y', SGD, gross, (BAND,))
# Front- und Heckscheibe, Glasdach
SW = T.neu(SCHWARZ, -0.003, SCHWARZ); FS = T.neu(GLAS, -0.003); HS = T.neu(GLASD, -0.004, SCHWARZ); DG = T.neu(KLAVIER, -0.0015, SCHWARZ)
wf = lambda c, n: 0.2 < c.x < 1.5 and n.x > 0.25 and c.z > 1.0
T.schnitt([(-.1,1.078),(0.700,1.078),(0.715,1.10),(0.585,1.525),(0.57,1.538),(-.1,1.552)], 'x', SW, wf)
T.schnitt([(-.1,1.10),(0.675,1.10),(0.560,1.50),(0.53,1.518),(-.1,1.532)], 'x', FS, wf, (SW,))
T.schnitt([(0.18,-.1),(0.13,0.52),(-0.80,0.50),(-0.86,0.47),(-0.90,-.1)], 'z', DG, lambda c, n: c.z > 1.4 and n.z > .5)
T.schnitt([(-.1,1.20),(0.50,1.20),(0.545,1.22),(0.525,1.45),(0.49,1.475),(-.1,1.482)], 'x', HS, lambda c, n: -2.1 < c.x < -0.9 and n.x < -0.05 and c.z > 1.1)

# ---- Bug: dunkles Visier mit schmalen Lampen, darunter breiter Kühler, senkrechte Luftschlitze außen
VIS = T.neu(KLAVIER, -0.012, KLAVIER); LED = T.neu(LAMPE, 0.002, LAMPE); GR = T.neu(SCHWARZ, -0.075, KUNST); LS = T.neu(SCHWARZ, -0.06, KUNST); LIP = T.neu(KUNST, 0.008, KUNST)
T.schnitt([(-.1,0.742),(0.46,0.742),(0.90,0.800),(0.985,0.832),(0.90,0.852),(0.50,0.812),(0.44,0.782),(-.1,0.782)][0:1]+[(0.44,0.742),(0.44,0.782),(-.1,0.782)], 'x', VIS, vorne)
T.schnitt([(0.44,0.742),(0.88,0.784),(0.915,0.812),(0.925,0.842),(0.905,0.853),(0.50,0.812),(0.44,0.782)], 'x', VIS, lambda c, n: c.x > 1.80 and n.x > .03)
T.schnitt([(-.1,0.375),(0.56,0.375),(0.62,0.42),(0.52,0.655),(0.46,0.685),(-.1,0.685)], 'x', GR, vorne)
T.schnitt([(0.70,0.36),(0.86,0.40),(0.90,0.66),(0.84,0.70),(0.76,0.62)], 'x', LS, lambda c, n: c.x > 1.9 and n.x > .05)
T.schnitt([(-.1,0.20),(1.1,0.20),(1.1,0.315),(0.72,0.300),(0.60,0.325),(-.1,0.325)], 'x', LIP, lambda c, n: c.x > 1.93, (0,))
# Haube: zwei Kanten, Luftauslässe, Fugen
FU = T.neu(SCHWARZ, -0.010, SCHWARZ); AUSL = T.neu(SCHWARZ, -0.03, KUNST)
T.schnitt([(1.62,0.33),(1.80,0.36),(1.76,0.45),(1.50,0.42)], 'z', AUSL, lambda c, n: n.z > .5 and c.z > .8)
T.linie([(1.02,0.80),(1.30,0.775),(1.60,0.745),(1.90,0.715),(2.10,0.685),(2.20,0.62),(2.262,0.45),(2.30,0.25),(2.312,0.0)], 'z', FU, wo=lambda c, n: n.z > .4 and c.z > .75)
# Türen, Tankklappe
T.linie([(1.00,1.03),(0.98,0.90),(0.95,0.62),(0.90,0.45),(0.83,0.395),(-0.02,0.390),(-0.06,0.392)], 'y', FU, wo=seitlich, auf=(0,BAND))
T.linie([(-0.06,0.38),(-0.06,0.60),(-0.07,0.90),(-0.075,1.05)], 'y', FU, wo=seitlich)
T.linie([(-0.06,0.392),(-0.84,0.392),(-0.93,0.45),(-0.985,0.55),(-0.99,0.70),(-1.02,0.86),(-1.12,1.02),(-1.14,1.10)], 'y', FU, wo=seitlich)
T.linie([(-1.60+0.075*math.cos(2*math.pi*k/28), 0.985+0.060*math.sin(2*math.pi*k/28)) for k in range(29)], 'y', FU, 0.004, seitlich)
# Schweller schwarz, mit scharfer Oberkante
SCHW = T.neu(KUNST, 0.004, KUNST)
T.schnitt([(-1.05,0.2),(1.05,0.2),(1.05,0.352),(-1.05,0.352)], 'y', SCHW, lambda c, n: c.y > 0.7)

# ---- Heck: durchgehendes Leuchtband, schwarzer Einsatz, Diffusor
HB = T.neu(KLAVIER, -0.010, KLAVIER); HL = T.neu(ROT, -0.004, ROTD); HR = T.neu(ROTD, -0.004, ROTD); DIF = T.neu(KUNST, 0.004, KUNST); KZ = T.neu(KUNST, -0.035, LACK)
auch = lambda c, n: c.x < -1.93 and n.x < 0.25
T.schnitt([(-.1,0.905),(0.62,0.905),(0.90,0.893),(0.935,0.910),(0.935,0.955),(0.90,0.972),(0.62,0.980),(-.1,0.980)], 'x', HB, auch)
T.schnitt([(-.1,0.940),(0.60,0.940),(0.925,0.930),(0.925,0.942),(0.60,0.953),(-.1,0.953)], 'x', HL, auch, (HB,))
for k in range(7):              # schräge Leuchtstreifen, nach außen dichter
    y = 0.50+0.055*k
    T.schnitt([(y,0.912),(y+0.020,0.912),(y+0.034,0.934),(y+0.014,0.934)], 'x', HL, auch, (HB,)); T.schnitt([(y+0.018,0.959),(y+0.038,0.959),(y+0.050,0.977),(y+0.030,0.977)], 'x', HL, auch, (HB,))
T.schnitt([(-.1,0.60),(0.30,0.60),(0.34,0.63),(0.36,0.80),(-.1,0.80)], 'x', KZ, hinten)
T.schnitt([(-.1,0.20),(1.2,0.20),(1.2,0.47),(0.70,0.50),(0.60,0.555),(-.1,0.555)], 'x', DIF, lambda c, n: c.x < -1.93)
T.linie([(0.0,0.575),(0.56,0.575),(0.66,0.60),(0.80,0.80),(0.815,0.895)], 'x', FU, wo=hinten); T.linie([(0.80,0.98),(0.745,1.08)], 'x', FU, wo=hinten)
T.fertig()

# ---------------------------------------------------------------- Anbauteile
def zug(f, pts, r, m, seg=8): rohr([f(*p) for p in pts], r, m, seg=seg)
def lin(a, b, n): return [tuple(p+(q-p)*k/n for p, q in zip(a, b)) for k in range(n+1)]
for s in (1, -1):
    V_ = lambda y, z, ab=0: T.vorn(s*y, z, ab)
    # Lampe: Lichtleiste oben, drei kleine Linsen, Bronzekante
    zug(lambda y, z: V_(y, z, -0.004), lin((0.47,0.796),(0.90,0.840),16)+lin((0.90,0.840),(0.917,0.841),2)[1:], 0.0050, LAMPE)
    zug(lambda y, z: V_(y, z, -0.004), lin((0.905,0.836),(0.885,0.790),6), 0.0050, LAMPE)
    for k in range(3):
        y = 0.60+0.095*k; z = 0.7805+0.009*k; p = V_(y, z, -0.012)
        kasten(*p, 0.02, 0.080, 0.030, DUNKEL, 0.006); dreh((p[0]+0.008, p[1], p[2]), (1,0,0), [(0,0.0125),(0.006,0.011),(0.010,0.0)], LINSE, 20)
    # Kühler: schräg gestellte senkrechte Lamellen
    for k in range(9):
        y0 = 0.032+0.062*k; y1 = 0.026+0.052*k
        zug(lambda y, z: V_(y, z, -0.035), lin((y0,0.385),(y1,0.678),8), 0.0085, DUNKEL, 6)
    zug(lambda y, z: V_(y, z, -0.002), lin((0.0,0.380),(0.552,0.380),12)+[(0.612,0.424)]+lin((0.612,0.424),(0.515,0.650),8)[1:]+[(0.456,0.679)]+lin((0.456,0.679),(0.0,0.679),10)[1:], 0.0065, DUNKEL)
    zug(lambda y, z: V_(y, z, 0.010), lin((0.0,0.292),(0.62,0.292),14)+lin((0.62,0.292),(0.90,0.302),8)[1:], 0.0065, BRONZE)
    for k in range(3): zug(lambda y, z: V_(y, z, -0.03), lin((0.735+0.012*k,0.44+0.075*k),(0.87+0.004*k,0.46+0.075*k),4), 0.006, DUNKEL, 6)
    # Schwellerleiste, Griffe, Spiegel
    zug(lambda x, z: T.seite(x, z, 0.006, s), lin((-0.95,0.356),(0.95,0.356),30), 0.0055, BRONZE)
    zug(lambda x, z: T.seite(x, z, 0.002, s), [(x, z+(0.012 if x < -0.9 else 0)) for x, z in bandpoly[10:]], 0.0055, DUNKEL)
    for x, z in ((0.10,0.892),(-0.90,0.925)):
        p = T.seite(x, z, 0.004, s); kasten(p[0], p[1], p[2], 0.185, 0.018, 0.026, LACK, 0.008, (s*0.30, 0.0, 0)); kasten(p[0], p[1]-s*0.004, p[2]-0.017, 0.16, 0.012, 0.012, SCHWARZ, 0.003)
    p = T.seite(0.80, 1.03, 0.0, s)
    rohr([(0.80, p[1]-s*0.03, 1.035), (0.79, p[1]+s*0.06, 1.062), (0.775, p[1]+s*0.11, 1.09)], 0.016, KUNST)
    def spiegel(z0, z1, m, e):
        E = []; F = []
        for i in range(9):
            t = i/8; hh = 0.066*(1-0.35*t**3); tt = 0.082*(1-0.45*t**2)
            for k in range(20):
                w = 2*math.pi*k/20; c, d = math.cos(w), math.sin(w)
                zz = math.copysign(abs(d)**0.7, d)*hh; xx = math.copysign(abs(c)**0.7, c)*tt*(1.0 if c > 0 else 0.35)
                E.append((0.775+xx-0.04*t, p[1]+s*(0.045+0.185*t), 1.125+min(z1, max(z0, zz))+0.012*t))
        for i in range(8):
            for k in range(20): F.append((i*20+k, i*20+(k+1)%20, i*20+20+(k+1)%20, i*20+20+k))
        F += [tuple(range(20)), tuple(range(160, 180))]
        netz('spiegel', E, F, m, 40)
    spiegel(-0.018, 1, LACK, 0); spiegel(-1, -0.018, KLAVIER, 0)
    kasten(0.744, p[1]+s*0.135, 1.128, 0.006, 0.145, 0.085, SPIEGEL, 0.003, (0,0,s*0.18))
    zug(lambda y, z: (0.846-0.04*(y-0.05)/0.18, p[1]+s*y, z), lin((0.07,1.104),(0.20,1.110),6), 0.004, ORANGE)
    # Auspuff: zwei breite, abgeschrägte Endrohre je Seite
    for y in (0.60, 0.735):
        q = T.hinten(s*y, 0.42)[0]; pr = [(0.05,0.052),(-0.035,0.054),(-0.040,0.050),(-0.034,0.045),(0.05,0.043)]
        dreh((q, s*y, 0.405), (1,0,0), pr, STAHL, 36); dreh((q+0.045, s*y, 0.405), (-1,0,0), [(0,0.044),(0.001,0.0)], SCHWARZ, 24)
    # Rückstrahler, Diffusorfinnen
    for y in (0.10, 0.28, 0.45):
        q = T.hinten(y, 0.40)[0]; E = [(q+0.10,s*y-d,0.345) for d in (-.006,.006)]+[(q-0.035,s*y-d,0.355) for d in (-.006,.006)]+[(q-0.012,s*y-d,0.50) for d in (-.006,.006)]+[(q+0.10,s*y-d,0.50) for d in (-.006,.006)]
        netz('finne', E, [(0,2,4,6),(1,7,5,3),(0,1,3,2),(2,3,5,4),(4,5,7,6)], KUNST, 20)
    zug(lambda y, z: T.hinten(s*y, z, 0.006), lin((0.70,0.515),(0.88,0.50),8), 0.008, ROTD)
    # Dachspoiler-Enden, Dachleisten
    zug(lambda x, y: T.oben(x, s*y, -0.003), [(x, kurve(y7, x)-0.045) for x in [0.12-0.09*k for k in range(13)]], 0.010, DUNKEL)
# Dachspoiler über der Heckscheibe und Abrisskante am Heck
def fluegel(x0, tiefe_, w, heb, m, dicke, auf=False, n=28):
    E = []; F = []; pr = [(0,0),(0.35,0.55),(0.75,0.85),(1,1.0),(1.0,1.0-dicke),(0.7,0.35),(0.3,-0.1)]
    for k in range(n+1):
        t = -1+2*k/n; y = t*w; vor = 0.10*t*t; a = T.oben(x0+vor, y)[2]
        for j, (u, h) in enumerate(pr):
            xx = x0+vor-u*tiefe_*(1-0.35*t**6); zz = a-0.006+h*heb*(1-0.5*t**8)
            if auf and j > 4: zz = T.oben(xx, y)[2]-0.012
            E.append((xx, y, zz))
    np_ = len(pr)
    for k in range(n):
        for j in range(np_): F.append((k*np_+j, k*np_+(j+1)%np_, (k+1)*np_+(j+1)%np_, (k+1)*np_+j))
    F += [tuple(range(np_)), tuple(range(n*np_, (n+1)*np_))]
    netz('fluegel', E, F, m, 40)
fluegel(-1.00, 0.25, 0.57, 0.014, KLAVIER, 1.2)
fluegel(-2.15, 0.17, 0.70, 0.030, LACK, 0.6, True)
rohr([(-1.225+0.085*(y/0.57)**2, y, T.oben(-1.0+0.1*(y/.57)**2, y)[2]-0.004) for y in [-0.24+0.04*k for k in range(13)]], 0.005, ROT)
# Kennzeichen, Zeichen (offener Bronzering mit Punkt), Schriftzug-Stege
kasten(T.vorn(0,0.44)[0]-0.005, 0, 0.445, 0.010, 0.46, 0.10, mat('schild', (0.6,0.6,0.58), 0, 0.5), 0.003)
kasten(T.hinten(0,0.70)[0]+0.022, 0, 0.695, 0.010, 0.46, 0.11, bpy.data.materials['schild'], 0.003)
def zeichen(c, n, up, r):
    c = Vector(c); n = Vector(n).normalized(); u = Vector(up); u = (u-n*u.dot(n)).normalized(); v = n.cross(u)
    rohr([tuple(c+(u*math.cos(w)+v*math.sin(w))*r) for w in [math.radians(35+290*k/40) for k in range(41)]], r*0.13, BRONZE)
    dreh(tuple(c-n*0.002), tuple(n), [(0,r*0.30),(0.006,r*0.26),(0.007,0)], BRONZE, 24)
q = T.vorn(0,0.845); q_ = T.normale(Vector(q)); zeichen(tuple(Vector(q)+q_*0.005), q_, (0,0,1), 0.034)
q = T.hinten(0,0.855); q_ = T.normale(Vector(q)); zeichen(tuple(Vector(q)+q_*0.005), q_, (0,0,1), 0.034)
# Wischer
for a, b in (((1.21,0.10),(1.12,0.62)), ((1.225,-0.52),(1.20,0.02))):
    rohr([T.oben(*p, 0.012) for p in lin(a, b, 10)], 0.006, SCHWARZ)

# ---------------------------------------------------------------- Räder
def strecken():
    for o in SZ.collection.objects:
        if o.location.length or o.modifiers:      # Kästen: nur verschieben und in der Höhe strecken
            z = o.location.z; o.location.z = hz(z)
        else:
            for v in o.data.vertices: v.co.z = hz(v.co.z)
def rad(x, s):
    c = (x, s*0.862, RAD); a = (0, s, 0)
    dreh(c, a, [(-0.13,0.275),(-0.142,0.30),(-0.143,0.345),(-0.128,RAD-0.016),(-0.095,RAD-0.003),(-0.05,RAD),(0.05,RAD),(0.095,RAD-0.003),(0.126,RAD-0.016),(0.142,0.345),(0.140,0.30),(0.128,0.284)], GUMMI, 72, 'reifen')
    for t in (-0.07, -0.024, 0.024, 0.07): dreh(c, a, [(t-0.005, RAD-0.0005-abs(t)*0.015),(t-0.005, RAD+0.0006),(t+0.005, RAD+0.0006),(t+0.005, RAD-0.0005)], SCHWARZ, 72)
    dreh(c, a, [(0.126,0.287),(0.136,0.284),(0.138,0.279),(0.130,0.272),(0.10,0.268),(0.02,0.262),(-0.12,0.258)], BRONZE, 72, 'felgenrand')
    dreh(c, a, [(0.020,0.200),(0.034,0.200),(0.034,0.105),(0.044,0.095),(0.044,0.0)], STAHL, 56, 'scheibe')
    dreh(c, a, [(-0.03,0.258),(-0.03,0.0)], SCHWARZ, 40)
    M = Vector(c); aus = Vector(a)
    # Bremssattel
    for w0 in (math.radians(150 if s*x > 0 else 30),):
        E = []; F = []
        for i in range(13):
            w = w0-0.42+0.84*i/12; e = Vector((math.cos(w), 0, math.sin(w)))
            for r, t in ((0.135,0.036),(0.225,0.036),(0.228,0.060),(0.200,0.068),(0.145,0.066)): E.append(tuple(M+e*r+aus*t))
        for i in range(12):
            for j in range(5): F.append((i*5+j, i*5+(j+1)%5, i*5+5+(j+1)%5, i*5+5+j))
        F += [tuple(range(5)), tuple(range(60, 65))]; netz('sattel', E, F, BRONZE, 30)
    # Fünf Doppelspeichen, leicht verdreht
    for k in range(5):
        for seite_ in (-1, 1):
            w = 2*math.pi*k/5 + math.pi/2; E = []; F = []
            R = [(0.040,0.10,0.016,0.112),(0.085,0.115,0.014,0.112),(0.140,0.145,0.0125,0.116),(0.200,0.165,0.0125,0.122),(0.245,0.175,0.015,0.128),(0.272,0.185,0.022,0.131)]
            for r, win, b, d in R:
                ww = w + seite_*win + 0.0*r; e = Vector((math.cos(ww), 0, math.sin(ww))); q = Vector((-math.sin(ww), 0, math.cos(ww)))
                for y_, t in ((-1,-0.045),(-0.95,-0.006),(-0.6,0),(0.6,0),(0.95,-0.006),(1,-0.045)): E.append(tuple(M+e*r+q*(y_*b)+aus*(d+t)))
            for i in range(len(R)-1):
                for j in range(5): F.append((i*6+j, i*6+j+1, i*6+7+j, i*6+6+j))
            netz('speiche', E, F, BRONZE, 28)
        w = 2*math.pi*(k+.5)/5+math.pi/2; m_ = (x+0.058*math.cos(w), c[1], RAD+0.058*math.sin(w))
        dreh(m_, a, [(0.10,0.0095),(0.116,0.0095),(0.120,0.006),(0.120,0.0)], DUNKEL, 6)
    dreh(c, a, [(0.05,0.080),(0.100,0.078),(0.108,0.070),(0.109,0.0)], BRONZE, 48); dreh(c, a, [(0.105,0.034),(0.120,0.033),(0.124,0.028),(0.125,0.0)], KLAVIER, 32)
    # Radhaus
    n = 26; E = []; F = []
    for i in range(n+1):
        w = math.pi*i/n
        for y in (0.50, 0.955): E.append((x+(BOGEN+0.004)*math.cos(w), s*y, RAD+(BOGEN+0.004)*math.sin(w)))
    for i in range(n): F.append((2*i, 2*i+1, 2*i+3, 2*i+2))
    netz('radhaus', E, F, SCHWARZ)
    netz('radhauswand', [(x+BOGEN*math.cos(math.pi*i/n), s*0.50, RAD+BOGEN*math.sin(math.pi*i/n)) for i in range(n+1)]+[(x-BOGEN,s*0.5,0.24),(x+BOGEN,s*0.5,0.24)], [tuple(range(n+3))], SCHWARZ)


# ---------------------------------------------------------------- Innenraum und Boden
kasten(0, 0, 0.27, 3.9, 1.30, 0.06, SCHWARZ); kasten(-0.2, 0, 0.42, 2.2, 1.62, 0.04, ARMA)
kasten(-1.55, 0, 0.98, 0.95, 1.45, 0.03, ARMA); kasten(-1.99, 0, 0.85, 0.03, 1.60, 0.42, ARMA)
kasten(0.98, 0, 0.80, 0.42, 1.60, 0.30, ARMA, 0.08); kasten(0.80, 0, 0.93, 0.30, 1.58, 0.10, ARMA, 0.045)
rohr([(0.655, -0.74+1.48*k/12, 0.905) for k in range(13)], 0.006, BRONZE)
kasten(0.70, -0.02, 1.00, 0.02, 0.36, 0.17, KLAVIER, 0.008, (0,-0.15,0)); kasten(0.72, 0.38, 1.00, 0.02, 0.32, 0.12, KLAVIER, 0.008, (0,-0.15,0))
kasten(0.10, 0, 0.60, 1.10, 0.26, 0.26, ARMA, 0.04); rohr([(0.25,0,0.72),(0.27,0,0.82)], 0.018, BRONZE)
for x, ys in ((0.02, (0.39,-0.39)), (-0.88, (0.40,-0.40))):
    for y in ys:
        kasten(x+0.13, y, 0.62, 0.50, 0.40, 0.14, LEDER, 0.05)
        for dy in (-0.215, 0.215): kasten(x+0.10, y+dy, 0.66, 0.46, 0.085, 0.16, ARMA, 0.04)
        kasten(x-0.19, y, 0.93, 0.13, 0.36, 0.60, LEDER, 0.055, (0,-0.24,0))
        for dy in (-0.20, 0.20): kasten(x-0.15, y+dy, 0.90, 0.17, 0.09, 0.48, ARMA, 0.042, (0,-0.24,0))
        kasten(x-0.285, y, 1.285, 0.10, 0.25, 0.16, LEDER, 0.045, (0,-0.15,0))
C = Vector((0.52, 0.39, 0.93)); a = Vector((-1, 0, 0.42)).normalized(); u = a.orthogonal().normalized(); v = a.cross(u)
rohr([tuple(C+(u*math.cos(t)+v*math.sin(t))*0.185) for t in [2*math.pi*k/40 for k in range(41)]], 0.016, ARMA, zu=False)
for w in (0.0, 1.57, -1.57, 3.14): rohr([tuple(C-a*0.02), tuple(C+(u*math.cos(w)+v*math.sin(w))*0.18)], 0.012, DUNKEL)
dreh(tuple(C-a*0.03), tuple(a), [(0,0.06),(0.035,0.05),(0.045,0.0)], ARMA, 24)
kasten(0.42, 0, 1.44, 0.02, 0.22, 0.06, ARMA, 0.015)

strecken()
for x in ACHSEN:
    for s in (1, -1): rad(x, s)
buehne(AUS, SAMPLES, ANSICHTEN, {
    'vorn':  ((6.6, 4.6, 1.75), (0.15, -0.1, 0.72), 60, (1400, 800)),
    'seite': ((0.0, 15.0, 1.25), (0.0, 0, 0.87), 98, (1400, 600)),
    'heck':  ((-6.4, 4.5, 2.05), (-0.15, 0, 0.75), 60, (1400, 800)),
    'front': ((11.0, 0.0, 1.15), (0.0, 0, 0.80), 115, (900, 720)),
    'hinten':((-11.0, 0.0, 1.25), (0.0, 0, 0.80), 115, (900, 720)),
    'oben':  ((2.4, 5.6, 5.6), (0.0, 0, 0.6), 62, (1400, 800)),
    'rad':   ((2.9, 3.6, 0.8), (1.5, 0.9, 0.48), 95, (900, 700)),
    'lampe': ((4.6, 2.6, 1.15), (2.1, 0.45, 0.68), 90, (1200, 800)),
    'hecklicht': ((-4.6, 2.6, 1.35), (-2.1, 0.45, 0.72), 90, (1200, 800)),
})
