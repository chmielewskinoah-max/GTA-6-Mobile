# Eigenes Fahrzeug "Frencini Astado" / "Astado GT" (Marke und Name erfunden, Arbeitstitel war Skarn): Sport-SUV mit Coupé-Dach, dunkelgrün metallic, bronzene Räder.
# Aufruf: python skarn.py <ausgabeordner> [samples] [ansichten]   (braucht das Paket bpy)
# Umgebungsvariablen: FORM=1|2|3 (flaches Coupé, Coupé-SUV, SUV - vom Nutzer vorerst abgewählt), SPOILER=1 (Heckklappe ausgefahren)
# Achsen: +x vorne, +y links, +z oben, Maße in Metern.
import bpy, sys, os
bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
AUS = sys.argv[1]; SAMPLES = int(sys.argv[2]) if len(sys.argv) > 2 else 30
ANSICHTEN = sys.argv[3].split(',') if len(sys.argv) > 3 else ['vorn', 'seite', 'heck']

H, V = -2.42, 2.44
FELGE = int(os.environ.get('FELGE', 0))            # 0 = Zehn Speichen mit Gabelung, 1 Fünfstern, 2 Turbine, 3 Kreuzspeiche, 4 Klinge, 5 Aero, 6 Vielspeiche
FORM = int(os.environ.get('FORM', 1))               # 1 = flaches Coupé mit Heckdeckel, 2 = Coupé-SUV (Schräge läuft bis ans Heck), 3 = SUV mit steilem Heck
SPOILER = float(os.environ.get('SPOILER', 0))      # 0 = unterer Heckspoiler eingefahren, 1 = ausgefahren (ab 100 km/h)
ACHSEN = (1.47, -1.47); RAD = 0.410; BOGEN = 0.462
HOCH = 0.15                       # Aufbau über der Flankenmitte gestreckt (SUV-Höhe)
def hz(z): t = max(0, z-0.44); return z + HOCH*(t*t/0.24 if t < 0.12 else t-0.06)
def hzi(z):
    a, b = 0.0, 3.0
    for _ in range(40): m = (a+b)/2; a, b = (m, b) if hz(m) < z else (a, m)
    return a
FLACH = 0.815                     # Fenster und Dach (alles über der Gürtellinie) niedriger
def gz(z): return z if z < 1.04 else 1.04+(z-1.04)*FLACH
def gx(x, z): return x + (0.10*glatt(1.04, 1.48, z) if x > 0.1 else 0)      # Frontscheibe oben weiter vorn, damit sie nicht zu flach liegt
# ---------------------------------------------------------------- Längen: gebaut wird im Grundmaß, am Schluss streckt lx (Länge) und hz (Höhe)
LANG = 0.08
GT = FORM == 2                    # Astado GT: Radstand 29 cm kürzer, Heck rückt 42 cm nach vorn, kleines hinteres Fenster (Zeichnung des Nutzers)
def lx(x): return x + LANG*max(-1, min(1, x/0.92))
if GT:
    KT, KE = 0.7353, 0.639        # Stauchung zwischen Vordertür und Hinterrad / im hinteren Überhang; am Hinterrad selbst 1:1 (runder Radlauf)
    def steigung(x):
        a = 1+LANG/0.92
        return a if x > 0.05 else KT+(a-KT)*glatt(-0.15, 0.05, x) if x > -0.80 else 1+(KT-1)*glatt(-0.92, -0.80, x) if x > -2.02 else KE+(1-KE)*glatt(-2.10, -2.02, x)
    TAB = [0.05*(1+LANG/0.92)]
    for k_ in range(2700): TAB.append(TAB[-1]-0.001*steigung(0.05-0.001*(k_+0.5)))
    lx_alt = lx
    def lx(x):
        if x >= 0.05: return lx_alt(x)
        t = (0.05-x)/0.001; k = min(2699, int(t)); return TAB[k]+(TAB[k+1]-TAB[k])*(t-k)
def lxi(x):
    a, b = -2.6, 2.6
    for _ in range(40): m = (a+b)/2; a, b = (m, b) if lx(m) < x else (a, m)
    return a
bau = lambda P: [(lxi(x), hzi(z)) for x, z in P]          # Punkte im fertigen Maß (x, Höhe) -> Grundmaß
quer = lambda P: [(lxi(x), y) for x, y in P]
# ---------------------------------------------------------------- Form: Kurven über die Länge
unten = [(H,0.36),(-2.1,0.27),(-1.6,0.235),(1.6,0.235),(2.2,0.24),(V,0.25)]
y4 = [(H,0.975),(-2.0,1.008),(-1.45,1.022),(-0.75,1.003),(0.1,0.995),(0.8,1.000),(1.45,1.016),(2.0,1.000),(V,0.970)]      # Schulterlinie
z4 = [(H,0.885),(-1.5,0.888),(-0.6,0.876),(0.4,0.862),(1.5,0.846),(V,0.828)]      # Schulter und Gürtellinie laufen gerade und steigen nach hinten leicht an
y5 = [(H,0.895),(-2.0,0.918),(-1.45,0.930),(-0.6,0.922),(0.4,0.916),(1.1,0.904),(1.5,0.895),(2.0,0.885),(V,0.865)]        # Gürtellinie / Kotflügelkamm
z5 = [(H,1.045),(-2.0,1.066),(-1.45,1.068),(-0.6,1.051),(0.4,1.031),(1.1,1.016),(1.5,1.009),(2.0,0.996),(V,0.948)]
y6 = [(H,0.765),(-2.0,0.812),(-1.45,0.858),(-0.6,0.882),(0.4,0.880),(1.0,0.865),(1.4,0.790),(2.0,0.745),(V,0.72)]        # Fuß der Fenster / Haubenkante
z6 = [(H,1.060),(-2.0,1.082),(-1.45,1.084),(-0.6,1.064),(0.4,1.042),(1.1,1.026),(1.4,1.012),(2.0,0.988),(V,0.930)]
y7 = [(H,0.670),(-2.15,0.692),(-1.8,0.722),(-1.0,0.765),(-0.2,0.786),(0.4,0.792),(0.9,0.806),(1.27,0.812),(1.45,0.60),(2.0,0.48),(V,0.43)]
zr = [(H,1.105),(-2.26,1.136),(-2.10,1.156),(-1.99,1.200),(-1.55,1.430),(-1.22,1.548),(-0.85,1.592),(-0.45,1.607),(0.0,1.606),(0.30,1.578),(0.52,1.500),(1.00,1.225),(1.24,1.088),(1.32,1.058),(1.45,1.056),(2.0,1.046),(V,0.985)]
if FORM == 2:
    zr = [(H,1.112),(-2.33,1.150),(-2.24,1.212),(-2.10,1.322),(-1.90,1.445),(-1.65,1.533),(-1.35,1.580),(-1.00,1.600),(-0.60,1.606)] + [q for q in zr if q[0] > -0.4]
    y7 = [(H,0.700),(-2.15,0.716),(-1.8,0.740),(-1.0,0.772)] + [q for q in y7 if q[0] > -0.5]
if FORM == 3:
    zr = [(H,1.108),(-2.37,1.150),(-2.31,1.240),(-2.22,1.385),(-2.14,1.500),(-2.06,1.553),(-1.95,1.574),(-1.50,1.592),(-1.00,1.603)] + [q for q in zr if q[0] > -0.5]
    y7 = [(H,0.730),(-2.15,0.742),(-1.8,0.758),(-1.0,0.778)] + [q for q in y7 if q[0] > -0.5]
zr = [(gx(x, z), gz(z)) if -2.42 < x < 1.35 else (x, z) for x, z in zr]
if GT:       # alle Angaben im fertigen Maß: Dach fällt früher ab, Schulterlinie schwingt über dem Hinterrad hoch, Heck unten rund
    zr = bau([(-2.08,1.128),(-2.045,1.158),(-2.00,1.188)]+[(x, 1.188+(x+2.00)*0.585) for x in (-1.9,-1.8,-1.7,-1.6,-1.5,-1.42)]+[(-1.33,1.573),(-1.24,1.599),(-1.0,1.620),(-0.6,1.640),(-0.3,1.648)]) + [q for q in zr if q[0] > -0.02]
    SCHULTER = [(-2.08,1.085),(-1.85,1.122),(-1.55,1.133),(-1.30,1.112),(-1.08,1.062),(-0.886,1.020),(-0.6,1.004),(0.2,0.986),(1.0,0.966),(1.34,0.956),(1.6,0.945),(2.1,0.918),(2.52,0.888)]
    z4 = bau(SCHULTER); y4 = quer([(-2.08,0.975),(-1.85,1.012),(-1.55,1.036),(-1.26,1.036),(-0.9,1.014),(-0.55,1.002),(0.1,0.998),(0.87,1.001),(1.53,1.016),(2.08,1.000),(2.52,0.970)])
    z5 = bau([(-2.08,1.128),(-1.85,1.158),(-1.55,1.168),(-1.26,1.160)]) + [q for q in z5 if q[0] > -0.7]; z6 = bau([(-2.08,1.133),(-1.85,1.170),(-1.55,1.181),(-1.26,1.176)]) + [q for q in z6 if q[0] > -0.7]
    y5 = quer([(-2.08,0.905),(-1.85,0.942),(-1.55,0.960),(-1.26,0.954)]) + [q for q in y5 if q[0] > -0.7]
    unten = bau([(-2.08,0.530),(-2.065,0.500),(-2.025,0.430),(-1.955,0.352),(-1.86,0.290),(-1.74,0.255),(-1.58,0.238)]) + [(-1.4,0.235)] + [q for q in unten if q[0] > 0]
    TUERVORN = [(0.40,0.885),(0.46,0.900),(0.586,0.930),(0.67,0.978),(0.755,1.050),(0.855,1.190),(0.95,1.345),(1.10,1.60)]      # Kante vom kleinen Einlass schräg nach unten: (Höhe, x)
    TUERUNTEN = [(-0.95,0.470),(-0.466,0.484),(1.05,0.456)]
    def mulde(x, z):             # eingezogene Türflächen zwischen Schulterlinie, vorderer und hinterer Schräge und unterer Kante
        hueft = 0.006*(1-math.exp(-0.5*(o_+math.sqrt(o_*o_+0.000009))/0.030))*glatt(-0.70, -0.95, x)*glatt(-2.06, -1.90, x)*glatt(0.80, 0.98, z) if (o_ := kurve(SCHULTER, max(-2.08, min(2.5, x)))-z) > -0.02 and x < -0.7 else 0       # Kante schwingt über dem Hinterrad weiter
        if not -1.15 < x < 1.6 or not 0.40 < z < 1.12: return hueft
        r = lambda d, w: 1-math.exp(-0.5*(d+math.sqrt(d*d+0.000009))/w)
        v = (kurve(TUERVORN, z)-x)*0.75; h = (x+0.466+0.805*max(0, z-0.487))*0.78; u = z-kurve(TUERUNTEN, max(-0.95, min(1.05, x))); o = kurve(SCHULTER, x)-z
        grat = lambda d, f: 0.0025*math.exp(-abs(min(0, d))/0.035)*f if d < 0 else 0.0025*max(0, 1-d/0.012)*f       # außen neben der Kante ein leichter Wulst: Licht bricht sich dort
        innen = glatt(-0.01, 0.05, u)*glatt(-0.01, 0.03, o)
        return hueft+0.018*r(v, 0.070)*r(h, 0.070)*r(u, 0.070)*r(o, 0.040)-grat(v, innen*glatt(0.52, 0.66, z))-grat(h, innen)
def d7(x): return 0.050*glatt(1.30, 0.75, x)*glatt(-2.35, -1.6, x) + 0.012 - 0.005*glatt(1.25, 1.5, x)

def ecken(x):
    zu = kurve(unten, x); Y4 = kurve(y4, x); z = kurve(zr, x)
    return [((0, zu), 0), ((0.905, zu), 0.03), ((0.945, zu+0.075), 0.03), ((Y4-0.030, max(0.50, zu+0.165) if GT else 0.50), 0.13), ((Y4, kurve(z4, x)), 0.035),
            ((kurve(y5, x), kurve(z5, x)), 0.05), ((kurve(y6, x), kurve(z6, x)), 0.02), ((kurve(y7, x), max(z-d7(x), kurve(z6, x)+0.002)), 0.068-0.038*glatt(1.25, 1.5, x)), ((0, z), 0)]
NS, NB = 7, 7; FEINER = {2: 10, 3: 34} if GT else {}
def schnittlinie(x):
    P = ecken(x); out = []; Q = [Vector((*p, 0)) for p, r in P]; an = []; ab = []
    for i, (p, r) in enumerate(P):
        if r == 0: an.append(Q[i]); ab.append(Q[i]); continue
        a = Q[i-1]-Q[i]; b = Q[i+1]-Q[i]; la = max(1e-6, a.length); lb = max(1e-6, b.length)
        an.append(Q[i]+a*min(r, la*0.46)/la); ab.append(Q[i]+b*min(r, lb*0.46)/lb)
    woelb = {3: 0.006, 4: 0.012, 6: 0.022-0.030*glatt(1.2, 1.5, x)}
    for i in range(len(P)):
        if P[i][1]:
            for k in range(NB):
                t = k/NB; out.append(an[i]*(1-t)**2 + Q[i]*2*t*(1-t) + ab[i]*t*t)
        if i < len(P)-1:
            a, b = ab[i], an[i+1]; d = b-a; n = Vector((d.y, -d.x, 0)); n = n.normalized() if n.length else n
            for k in range(FEINER.get(i, NS)):
                t = k/FEINER.get(i, NS)
                q = a + d*t + n*woelb.get(i, 0)*(4*t*(1-t) )
                if i == 7: q.y = a.y + (b.y-a.y)*(1-(1-t)**2)                      # Haube und Dach sanft gewölbt
                out.append(q)
    out.append(Q[-1]); return [(p.x, p.y) for p in out]

def biege(x, y, z):
    """Grundriss- und Seitenrundung von Bug und Heck, gebogene Scheiben"""
    n = abs(y)/0.95
    b = glatt(1.55, V, x); h = glatt(-1.5, H, x)
    x2 = x - b*(0.19*n**3.4 + 0.035*glatt(0.86, 1.02, z) - 0.015*glatt(0.45, 0.30, z))
    x2 += glatt(1.85, V, x)*0.062*max(-0.3, min(1, (0.86-z)/0.60))                    # Front steht unten weiter vor als oben
    x2 += h*(0.13*n**3.6 - 0.030*math.exp(-((z-0.72)/0.13)**2)*(1-0.5*n**2) + 0.05*glatt(0.42, 0.30, z) + 0.035*glatt(1.0, 1.10, z))
    x2 -= 0.13*n**2*glatt(0.05, 0.9, x)*glatt(1.75, 1.35, x)*glatt(0.98, 1.05, z)
    x2 += 0.10*n**2*glatt(-0.9, -1.6, x)*(1-h)*glatt(1.05, 1.15, z)
    if GT and y > 0.80: y -= mulde(lx(x2), hz(z))*glatt(0.80, 0.92, y)
    return (x2, y, z)

def bau_haut():
    R = 0.075; NX = 300 if GT else 170; xs = [V-R*(1-math.cos(math.pi/2*k/9)) for k in range(10)][::-1]
    xs = [H+R*(1-math.cos(math.pi/2*k/9)) for k in range(10)] + [H+R+(V-H-2*R)*k/NX for k in range(1, NX)] + [V-R*(1-math.cos(math.pi/2*(9-k)/9)) for k in range(10)]
    if FORM == 3: xs = [x for x in xs if not H+R+0.001 < x < -1.95] + [H+R+(-1.95-H-R)*k/44 for k in range(1, 44)]; xs.sort()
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
def innen_matt(m):        # Innenseite der dünnen Außenhaut: dunkler, matter Himmel statt Lack
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; g = nt.nodes.new('ShaderNodeNewGeometry')
    for name, ziel in (('Base Color', (0.012,0.012,0.012,1)), ('Metallic', 0.0), ('Roughness', 0.9), ('Coat Weight', 0.0), ('Specular IOR Level', 0.1)):
        e = b.inputs[name]; farbe = name == 'Base Color'; x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA' if farbe else 'FLOAT'
        A, B, O = [[q for q in teil if q.name == n and q.type == ('RGBA' if farbe else 'VALUE')][-1 if n != 'Result' else 0] for teil, n in ((x.inputs, 'A'), (x.inputs, 'B'), (x.outputs, 'Result'))]
        A.default_value = e.default_value; B.default_value = ziel; nt.links.new(g.outputs['Backfacing'], x.inputs[0]); nt.links.new(O, e)
innen_matt(LACK)
KLAVIER= mat('klavier', (0.004,0.004,0.005), 0.0, 0.10, coat=0.6)
KUNST  = mat('kunst', (0.014,0.014,0.015), 0.0, 0.55)
SCHWARZ= mat('schwarz', (0.003,0.003,0.003), 0, 0.85)
GUMMI  = mat('gummi', (0.011,0.011,0.011), 0, 0.78)
BRONZE = mat('bronze', (0.30,0.145,0.050), 1.0, 0.28)
SATTELROT = mat('sattelrot', (0.46,0.008,0.010), 0.15, 0.24); SATTELHELL = mat('sattelhell', (0.78,0.78,0.76), 0.1, 0.35)
STAHL  = mat('stahl', (0.33,0.33,0.34), 1.0, 0.30)
DUNKEL = mat('dunkelmetall', (0.05,0.05,0.055), 0.9, 0.35)
GLAS   = mat('glas', (0.05,0.07,0.07), 0.0, 0.02, 0.45)
GLASD  = mat('glasdunkel', (0.012,0.016,0.017), 0.0, 0.02, 0.86)
ROT    = mat('rot', (0.5,0.006,0.006), 0, 0.2, emit=(1.0,0.012,0.010), staerke=1.7)
ROTD   = mat('rotdunkel', (0.09,0.003,0.004), 0, 0.12)
ORANGE = mat('orange', (0.5,0.14,0.005), 0.1, 0.25)
LEDER  = mat('leder', (0.10,0.050,0.026), 0, 0.5)
ARMA   = mat('arma', (0.014,0.013,0.013), 0, 0.6)
STAHLM = mat('stahlmatt', (0.23,0.23,0.24), 0.95, 0.42)
CARBON = carbon('carbon')
CHROM  = mat('chrom', (0.62,0.63,0.65), 1.0, 0.12)
LED    = leuchte('led', (0.72,0.86,1.0), 3.2, 0.42, 0.0110)
RLED   = leuchte('rled', (1.0,0.030,0.015), 2.6, 0.34, 0.0110)
STRAHLER = leuchte('strahler', (1.0,0.95,0.86), 11.0, 0.6)
CARBONM = carbon('carbonmatt'); q_ = CARBONM.node_tree.nodes['Principled BSDF']; q_.inputs['Coat Weight'].default_value = 0.12; q_.inputs['Roughness'].default_value = 0.55; q_.inputs['Metallic'].default_value = 0
TITAN  = mat('titan', (0.62,0.57,0.52), 1.0, 0.30)
TITANB = mat('titanblau', (0.20,0.27,0.62), 1.0, 0.28)
TITANG = mat('titangold', (0.70,0.40,0.15), 1.0, 0.28)
TITANI = [mat(f'titanlila{k}', f, 0.55, 0.30, emit=f, staerke=0.13-0.012*k) for k, f in enumerate(((0.44,0.31,0.62),(0.37,0.20,0.66),(0.26,0.20,0.70),(0.14,0.25,0.74),(0.13,0.21,0.68),(0.26,0.14,0.58),(0.20,0.10,0.42),(0.11,0.06,0.25)))] if GT else []
SPIEGEL= mat('spiegel', (0.8,0.8,0.8), 1, 0.03)

T = Haut(*bau_haut(), LACK, lambda c: 0.55*glatt(1.85, 2.2, abs(c.x))*(1-(0.96*glatt(1.08, 1.17, c.z) if FORM > 1 and c.x < 0 else 0)))
seitlich = lambda c, n: abs(n.y) > 0.25
vorne = lambda c, n: c.x > 1.7 and n.x > 0.12
hinten = lambda c, n: c.x < -1.8 and n.x < -0.12
def bogen_(x, r, unten_=0.05, n=44): return [(x+r*math.cos(math.pi*k/n), hzi(RAD+r*math.sin(math.pi*k/n))) for k in range(n+1)] + [(x-r, unten_), (x+r, unten_)]

# Radläufe: Ausschnitt und schmale schwarze Einfassung
OFFEN = T.neu(None, -0.05, KUNST); RING = T.neu(KUNST, 0.010, KUNST)
for a in ACHSEN:
    T.schnitt(bogen_(a, BOGEN), 'y', OFFEN, lambda c, n: c.y > 0.55)
    T.schnitt(bogen_(a, BOGEN+0.035), 'y', RING, lambda c, n: c.y > 0.55)
UNTEN = T.neu(KUNST); T.schnitt([(-3,-1),(3,-1),(3,1.1),(-3,1.1)], 'z', UNTEN, lambda c, n: n.z < -0.75 and c.z < 0.42)

# Fenster: ein schwarzes Band, darin die Scheiben mit Säulen
BAND = T.neu(KLAVIER, -0.002, SCHWARZ); SG = T.neu(GLAS, -0.007, SCHWARZ); SGD = T.neu(GLASD, -0.007, SCHWARZ)
dach = [(1.02,1.056),(0.86,1.140),(0.66,1.262),(0.44,1.385),(0.20,1.468),(-0.05,1.500),(-0.35,1.503),(-0.68,1.484),(-1.02,1.432),(-1.34,1.332),(-1.64,1.190)]
if FORM == 2: dach = dach[:7] + [(-0.75,1.500),(-1.15,1.487),(-1.50,1.450),(-1.80,1.372),(-1.99,1.272),(-2.07,1.190)]
if FORM == 3: dach = dach[:7] + [(-1.00,1.497),(-1.50,1.484),(-1.86,1.462),(-1.96,1.425),(-2.03,1.310),(-2.075,1.190)]
bandpoly = [(gx(x, z+0.05), gz(z)) for x, z in dach] + [(x, 1.047+(0.97-x)*0.0235+0.0004*(x+1.68)*(x-0.97)) for x in (dach[-1][0]-0.04,-0.9,-0.4,0.3,0.97)]
UNTERKANTE = bandpoly[len(dach):]
if GT:
    UNTERKANTE = [(x, 1.047+(0.97-x)*0.0235+0.0004*(x+1.68)*(x-0.97)) for x in (lxi(-1.305),-0.9,-0.4,0.3,0.97)]
    bandpoly = [(gx(x, z+0.05), gz(z)) for x, z in dach if x > -0.4] + bau([(-0.80,1.582),(-1.10,1.566),(-1.215,1.548),(-1.375,1.452),(-1.497,1.293)]) + UNTERKANTE
gross = lambda c, n: c.z > 1.0 and n.y > 0.3
T.schnitt(bandpoly, 'y', BAND, gross)
innenrand = lambda P, d: [((x-cx)*(1-d/abs(0.6 if abs(x-cx) < .6 else x-cx))+cx, (z-cz)*(1-d/0.15)+cz) for x, z in P for cx, cz in ((-0.3, 1.19),)]
IP = innenrand(bandpoly, 0.020)
if GT:
    from shapely.geometry import Polygon as Vieleck
    IP = list(Vieleck(bandpoly).buffer(-0.017, join_style=2).exterior.coords)[:-1]
def klemme(P, x0, x1):          # Vieleck zwischen zwei schrägen Linien (Zahl = übliche Neigung, sonst zwei Punkte unten/oben im fertigen Maß)
    def ab(P, f):
        o = []
        for p, q in zip(P, P[1:]+P[:1]):
            a, b = f(p), f(q)
            if a >= 0: o.append(p)
            if a*b < 0: t = a/(a-b); o.append((p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t))
        return o
    def linie_(g):
        if not isinstance(g, tuple): return lambda z: g-0.16*(z-1.05)
        (xa, za), (xb, zb) = bau(g); return lambda z: xa+(xb-xa)*(z-za)/(zb-za)
    a_, b_ = linie_(x0), linie_(x1); return ab(ab(P, lambda p: p[0]-a_(p[1])), lambda p: b_(p[1])-p[0])
SB1, SB2, SC1, SC2 = (((-0.088,1.18),(-0.192,1.57)), ((-0.140,1.18),(-0.244,1.57)), ((-1.196,1.20),(-1.184,1.51)), ((-1.236,1.20),(-1.224,1.51))) if GT else (-0.02, -0.12, -0.98, -1.01)      # B- und C-Säule
T.schnitt(klemme(IP, SB1, 0.66), 'y', SG, gross, (BAND,)); T.schnitt(klemme(IP, 0.69, 2), 'y', SG, gross, (BAND,))
T.schnitt(klemme(IP, SC1, SB2), 'y', SGD, gross, (BAND,)); T.schnitt(klemme(IP, -3, SC2), 'y', SGD, gross, (BAND,))
# Front- und Heckscheibe, Glasdach
DL = {1: 0, 2: 0.34, 3: 0.75}[FORM]       # Glasdach länger
SW = T.neu(SCHWARZ, -0.003, SCHWARZ); FS = T.neu(GLAS, -0.003); HS = T.neu(GLASD, -0.004, SCHWARZ); DG = T.neu(KLAVIER, -0.0015, SCHWARZ)
wf = lambda c, n: 0.2 < c.x < 1.5 and n.x > 0.25 and c.z > 1.0
T.schnitt([(-.1,gz(1.078)),(0.764,gz(1.078)),(0.778,gz(1.10)),(0.724,gz(1.522)),(0.706,gz(1.540)),(-.1,gz(1.552))], 'x', SW, wf)
T.schnitt([(-.1,gz(1.105)),(0.740,gz(1.105)),(0.694,gz(1.496)),(0.668,gz(1.514)),(-.1,gz(1.528))], 'x', FS, wf, (SW,))
T.schnitt([(0.26,-.1),(0.21,0.635),(-0.80-DL,0.62),(-0.86-DL,0.585),(-0.90-DL,-.1)], 'z', DG, lambda c, n: c.z > 1.30 and n.z > .5)
HSP = {1: [(-.1,1.212),(0.570,1.212),(0.615,1.235),(0.636,1.462),(0.600,1.490),(-.1,1.500)],
       2: [(-.1,1.300),(0.620,1.300),(0.655,1.322),(0.655,1.490),(0.620,1.518),(-.1,1.528)],
       3: [(-.1,1.188),(0.640,1.188),(0.676,1.215),(0.664,1.452),(0.630,1.482),(-.1,1.492)]}[FORM]
if GT: HSP = [(-.1,hzi(1.288)),(0.592,hzi(1.288)),(0.630,hzi(1.312)),(0.650,hzi(1.520)),(0.618,hzi(1.546)),(-.1,hzi(1.556))]
T.schnitt(HSP if GT else [(y, gz(z)) for y, z in HSP], 'x', HS, lambda c, n: -2.5 < c.x < -0.9 and n.x < -0.05 and c.z > 1.1)

# ---- Bug: dunkles Visier mit schmalen Lampen, darunter breiter Kühler, senkrechte Luftschlitze außen
VIS = T.neu(KLAVIER, -0.050, KLAVIER); T.deckel[VIS] = abdeckglas('lampenglas', (0.96,0.97,0.98)); RAHM = T.neu(KLAVIER, 0.006, KLAVIER); GR = T.neu(SCHWARZ, -0.085, KUNST)
SPANGE = T.neu(STAHLM, 0.022, STAHLM); UF = T.neu(SCHWARZ, -0.080, KUNST); QB = T.neu(KLAVIER, -0.008, KUNST); LIP = T.neu(KUNST, 0.008, KUNST)
lampe = lambda c, n: c.x > 1.80 and n.x > .03
# Kühler: eckiges Band über die ganze Breite, unten in der Mitte hochgezogen; kräftige Metallspange als Unterkante
GPOLY = [(-.1,0.575),(0.440,0.575),(0.622,0.428),(0.855,0.428),(0.893,0.560),(0.850,0.715),(0.400,0.738),(-.1,0.738)]
for poly in ([(-.1,0.575),(0.889,0.575),(0.850,0.715),(0.400,0.738),(-.1,0.738)], [(0.440,0.575),(0.622,0.428),(0.855,0.428),(0.893,0.560),(0.889,0.575)]): T.schnitt(poly, 'x', GR, lampe)
T.linie([(-0.05,0.562),(0.434,0.562),(0.616,0.415),(0.864,0.415),(0.905,0.556)], 'x', SPANGE, 0.026, lampe, (0,))
T.linie([(0.903,0.560),(0.858,0.724),(0.400,0.747),(-0.05,0.747)], 'x', RAHM, 0.018, lampe, (0,))
# Unterer Einlass mit Querträger fürs Kennzeichen
T.schnitt([(-.1,0.262),(0.500,0.262),(0.548,0.345),(0.548,0.372),(0.395,0.500),(-.1,0.500)], 'x', UF, lambda c, n: c.x > 1.93 and n.x > .1)
T.schnitt([(-.1,0.402),(0.468,0.402),(0.372,0.489),(-.1,0.489)], 'x', QB, vorne, (UF,))
# Scheinwerfer: flacher Keil, Oberkante läuft schräg zur inneren Spitze, darin das Y (Stiel waagerecht, Gabel nach außen)
T.schnitt([(0.553,0.841),(0.592,0.795),(1.05,0.799),(1.05,0.940)], 'x', VIS, lambda c, n: c.x > 1.90 and n.x > -.05)
def kante(p, q, blick, von):        # gerade Außenkante: Ebene durch zwei Punkte, in Blickrichtung ausgerichtet
    p, q = Vector(p), Vector(q); no = (q-p).cross(Vector(blick)); no = no if no.y > 0 else -no; T.ebene(p, no, von, 0)
kante(T.seite(2.035,0.915), T.seite(2.215,0.799), (0.75,0.65,0.14), VIS)
T.schnitt([(-.1,0.20),(1.1,0.20),(1.1,0.360),(-.1,0.360)], 'x', LIP, lambda c, n: c.x > 1.93, (0,))
# Haube: zwei Kanten, Luftauslässe, Fugen
FU = T.neu(SCHWARZ, -0.010, SCHWARZ); AUSL = T.neu(SCHWARZ, -0.03, KUNST)
T.schnitt([(1.62,0.33),(1.80,0.36),(1.76,0.45),(1.50,0.42)], 'z', AUSL, lambda c, n: n.z > .5 and c.z > .8)
T.linie([(1.02,0.80),(1.30,0.775),(1.60,0.745),(1.90,0.722),(2.10,0.712),(2.28,0.700),(2.42,0.690)], 'z', FU, wo=lambda c, n: n.z > .12 and c.z > .86)
T.linie([(-0.020,0.904),(0.060,0.841),(0.300,0.841),(0.556,0.841)], 'x', FU, wo=lambda c, n: c.x > 1.7 and n.x > .03)
# Türen, Tankklappe
T.linie([(1.00,1.03),(0.98,0.90),(0.95,0.62),(0.90,0.45),(0.83,0.395),(-0.02,0.390),(-0.06,0.392)], 'y', FU, wo=seitlich, auf=(0,BAND))
T.linie([(-0.06,0.38),(-0.06,0.60),(-0.07,0.90),(-0.10 if GT else -0.075,1.05)], 'y', FU, wo=seitlich)
T.linie([(-0.06,0.392)]+bau([(-0.56,0.392),(-0.625,0.425),(-0.662,0.49),(-0.690,0.58),(-0.745,0.69),(-0.835,0.80),(-0.965,0.905),(-1.085,0.995),(-1.165,1.09),(-1.205,1.20)]) if GT else [(-0.06,0.392),(-0.84,0.392),(-0.93,0.45),(-0.985,0.55),(-0.99,0.70),(-1.02,0.86),(-1.12,1.02),(-1.14,1.10)], 'y', FU, wo=seitlich)
TK = (-1.60, 0.985, 0.075, 0.060)
if not GT: T.linie([(TK[0]+TK[2]*math.cos(2*math.pi*k/28), TK[1]+TK[3]*math.sin(2*math.pi*k/28)) for k in range(29)], 'y', FU, 0.004, seitlich)
# Schweller schwarz, mit scharfer Oberkante
SCHW = T.neu(KUNST, 0.004, KUNST)
T.schnitt([(-1.05,0.2),(1.05,0.2),(1.05,0.352),(-1.05,0.352)], 'y', SCHW, lambda c, n: c.y > 0.7)

# ---- Heck: Rückleuchten, schwarzer Einsatz, Diffusor
HB = T.neu(KLAVIER, -0.034, KLAVIER); T.deckel[HB] = abdeckglas('ruecklichtglas', (0.80,0.30,0.28)); DIF = T.neu(KUNST, 0.008, KUNST); KZ = T.neu(KLAVIER, -0.004, KUNST); HS2 = T.neu(CARBON, -0.035, CARBON); SL = T.neu(SCHWARZ, -0.045, KUNST)
auch = lambda c, n: c.x < -1.90 and n.x < 0.05
for poly in ([(0.415,0.8921),(0.800,0.886),(0.800,0.954),(0.415,0.9478)], [(0.800,0.886),(0.900,0.836),(1.05,0.836),(1.05,1.020),(0.930,0.998),(0.800,0.954)]): T.schnitt(poly, 'x', HB, lambda c, n: c.x < -1.65 and n.x < 0.35)
HECKNAH = ((-4.6, 2.6, 1.35), (-2.24, 0.68, 0.965), 165, (1500, 750))
def bildpunkt(sicht, px, py):       # Kamerastandort und Punkt auf der Haut, der in dieser Ansicht bei (px, py) liegt
    o, z, f, (b, h) = sicht; o = Vector(o); d = (Vector(z)-o).normalized(); re = d.cross(Vector((0,0,1))).normalized(); ob = re.cross(d)
    q = o + (d + re*((px-b/2)*36/b/f) + ob*((h/2-py)*36/b/f))*2.0
    um = lambda v: Vector((v.x+0.08, v.y, (v.z+0.075)/1.15))          # Streckung vom Schluss zurückrechnen
    o, q = um(o), um(q); return o, T.baum.ray_cast(o, (q-o).normalized())[0]
innen_ = bildpunkt(HECKNAH, 560, 430)[1]; kam_, spitze = bildpunkt(HECKNAH, 80, 345)
for px, py in ((372, 196), (358, 628)):       # zwei gerade Kanten, die sich außen in einer Spitze treffen
    e = bildpunkt(HECKNAH, px, py)[1]; no = (e-spitze).cross(kam_-spitze); no = -no if no.dot(innen_-spitze) > 0 else no
    T.ebene(spitze, no, HB, 0)
T.schnitt([(-.1,0.565),(0.640,0.565),(0.640,0.590),(0.470,0.785),(-.1,0.785)], 'x', KZ, hinten)       # schwarzes Feld ums Kennzeichen, bündig
T.schnitt([(0.850,0.60),(0.925,0.585),(0.925,0.755),(0.872,0.745)], 'x', SL, auch)
T.schnitt([(-.1,0.20),(0.465,0.20),(0.430,0.490),(-.1,0.490)], 'x', HS2, lambda c, n: c.x < -1.93 and n.x < -.1)
T.schnitt([(-.1,0.20),(1.2,0.20),(1.2,0.50),(0.78,0.525),(0.60,0.565),(-.1,0.565)], 'x', DIF, lambda c, n: c.x < -1.93)
# Klappe im Heckdeckel: vorn gerade Drehachse, hinten folgt sie der Heckkante
KX, KW = -2.150, 0.640
kv = lambda y: KX + 0.020*(y/KW)**2
kh = lambda y: -2.318 + 0.055*(y/KW)**2
MULDE = T.neu(SCHWARZ, -0.030, SCHWARZ)
for k in range(8 if FORM < 3 else 0):
    a, b = -0.08*(k == 0)+0.0804*k, 0.0804*(k+1); T.schnitt([(kv(a)+0.0025, a), (kv(b)+0.0025, b), (kh(b)-0.0025, b), (kh(a)-0.0025, a)], 'z', MULDE, lambda c, n: n.z > .3 and c.z > 1.0)
T.linie([(0.660,0.560),(0.665,0.620),(0.785,0.790),(0.793,0.890)], 'x', FU, wo=auch); T.linie([(0.793,0.885),(0.793,0.955)], 'x', FU, wo=auch, auf=(HB,)); T.linie([(0.793,0.950),(0.790,1.085)] if FORM < 3 else [(0.793,0.950),(0.784,1.020),(0.748,1.085),(0.664,gz(1.200))], 'x', FU, wo=auch)
EINL = [(1.428,0.980),(1.262,1.052),(1.336,0.962)]                 # kleiner Lufteinlass im Kotflügel, von ihm laufen die beiden Kanten weg
if GT: EIN = T.neu(SCHWARZ, -0.045, KUNST); T.schnitt(bau(EINL), 'y', EIN, seitlich, (0,))
T.fertig()

# ---------------------------------------------------------------- Anbauteile
def zug(f, pts, r, m, seg=8): rohr([f(*p) for p in pts], r, m, seg=seg)
def lin(a, b, n): return [tuple(p+(q-p)*k/n for p, q in zip(a, b)) for k in range(n+1)]
for s in (1, -1):
    V_ = lambda y, z, ab=0: T.vorn(s*y, z, ab)
    # Leuchten: Lichtleiter in verchromter Rinne, Rippen im Gehäuse, darüber das Abdeckglas aus der Außenhaut
    H_ = lambda y, z, ab=0: T.hinten(s*y, z, ab)
    def leiste(f, vx, pts, profil, m, name):      # Profil (Breite, Tiefe unter der Haut) entlang einer Linie
        E = []; F = []; P = [Vector(p) for p in pts]; n = len(P); k = len(profil)
        for i, p in enumerate(P):
            d0 = (p-P[i-1]).normalized() if i else (P[1]-p).normalized(); d1 = (P[i+1]-p).normalized() if i < n-1 else d0
            d = (d0+d1).normalized(); q = Vector((-d.y, d.x)); g = 1/max(0.6, d.dot(d1))
            for h, ab in profil: o = p+q*h*g; E.append((f(o.x, o.y)[0]-vx*ab, s*o.x, o.y))
        for i in range(n-1):
            for j in range(k-1): F.append((i*k+j, i*k+j+1, i*k+k+j+1, i*k+k+j))
        F += [tuple(range(k)), tuple(range((n-1)*k, n*k))]; return netz(name, E, F, m, 40)
    def rinne(w): return [(-w-.0060,.036),(-w-.0050,.0135),(-w-.0025,.0115),(-w,.019),(w,.019),(w+.0025,.0115),(w+.0050,.0135),(w+.0060,.036)]
    def leiter(w): return [(-w+.0004,.0185),(-w*.86,.0125),(-w*.5,.0090),(0,.0078),(w*.5,.0090),(w*.86,.0125),(w-.0004,.0185)]
    def ypsilon(f, vx, m, innen, knoten, oben, unten_, w, luecke=None):
        if luecke:
            t = lin(innen, (luecke-0.007, innen[1]), 14); leiste(f, vx, t, rinne(w), CHROM, 'rinne'); leiste(f, vx, t, leiter(w), m, 'lichtleiter')
            innen = (luecke+0.007, innen[1])
        K = Vector(knoten); A = sorted((Vector(e)-K for e in (innen, oben, unten_)), key=lambda v: math.atan2(v.y, v.x))
        hr = [(0,.019),(w,.019),(w+.0025,.0115),(w+.0050,.0135),(w+.0060,.036)]
        hl = [(0,.0078),(w*.2,.0078),(w*.5,.0090),(w*.86,.0125),(w-.0004,.0185)]
        for i in range(3):
            a, b = A[i], A[(i+1) % 3]; u, v = a.normalized(), b.normalized(); g = v*-1+u
            q = Vector((-g.y, g.x)).normalized(); mass = 1/max(0.2, q.dot(Vector((-u.y, u.x))))       # Gehrung am Knoten
            frei = lambda l: [0.033+(l-0.033)*k/10 for k in range(11)]
            for prof, stoff, name in ((hr, CHROM, 'rinne'), (hl, m, 'lichtleiter')):
                E = []; F = []; n = len(prof)
                R = [(K+v*t, Vector((v.y, -v.x))) for t in frei(b.length)[::-1]] + [(K, q*mass)] + [(K+u*t, Vector((-u.y, u.x))) for t in frei(a.length)]
                for p, o in R:
                    for h, ab in prof: c = p+o*h; E.append((f(c.x, c.y)[0]-vx*ab, s*c.x, c.y))
                for k in range(len(R)-1):
                    for j in range(n-1): F.append((k*n+j, k*n+j+1, k*n+n+j+1, k*n+n+j))
                for k in (0, len(R)-1):          # Enden gerade verschließen
                    c = R[k][0]; E.append((f(c.x, c.y)[0]-vx*prof[-1][1], s*c.x, c.y)); F.append(tuple(range(k*n, k*n+n))+(len(E)-1,))
                netz(name, E, F, stoff, 40)
    ypsilon(V_, 1, LED, (0.603,0.8235), (0.826,0.8235), (0.926,0.8955), (0.912,0.8090), 0.0058)
    ypsilon(H_, -1, RLED, (0.437,0.920), (0.846,0.920), (0.924,0.9775), (0.930,0.8580), 0.0062, 0.793)
    # zwei helle Strahler über dem Strich des Y: Chromring, Reflektor, gewölbte Linse
    def rund(c, a, prof, m, name, seg=36):        # die Höhe wird später gestreckt, deshalb hier gestaucht: bleibt kreisrund
        o = dreh(c, a, prof, m, seg, name)
        for v in o.data.vertices: v.co.z = c[2]+(v.co.z-c[2])/(1+HOCH)
    for y, z, R in ((0.712,0.8525,0.0180),(0.779,0.8585,0.0212)):
        c = V_(y, z, -0.016); a = Vector((1, s*0.26, 0.0)).normalized()
        rund(c, a, [(-0.034,R+0.0012),(0.002,R+0.0012),(0.0036,R),(0.002,R-0.0016),(-0.004,R*0.80),(-0.012,R*0.60)], CHROM, 'strahlerring')
        rund(c, a, [(-0.013,R*0.62),(-0.0125,R*0.52)], SCHWARZ, 'linsenrand')
        rund(c, a, [(-0.0125,R*0.54),(-0.0080,R*0.50),(-0.0045,R*0.38),(-0.0025,R*0.22),(-0.0020,0.0)], STRAHLER, 'linse')
    # Rippen im Gehäuse (Reflektor)
    for k in range(22):
        y = 0.612+0.0145*k; zo = 0.841+0.2*(y-0.553)-0.004; zu = 0.7985
        if y < 0.925: leiste(V_, 1, lin((y,zu),(y+0.004,zo),4), [(-.0014,.049),(-.0010,.040),(.0010,.040),(.0014,.049)], DUNKEL, 'rippe')
    for k in range(33):
        y = 0.4385+0.0145*k
        if abs(y-0.793) > 0.012: g = max(0, (y-0.80)/0.13); leiste(H_, -1, lin((y,0.892-0.048*min(1,g)),(y,0.948+0.036*min(1,g)),4), [(-.0020,.033),(-.0012,.024),(.0012,.024),(.0020,.033)], ROTD, 'rippe')
    def klinge(pts, hoch, tief, ab, m, kante=None):      # flache Lamelle entlang einer Linie auf der Front
        E = []; F = []; K = []; n = len(pts); P = [Vector(p) for p in pts]
        for i, p in enumerate(P):
            d = (P[min(i+1, n-1)]-P[max(i-1, 0)]).normalized(); q = Vector((-d.y, d.x))
            if 0 < i < n-1: q = q/max(0.5, q.dot(Vector((-(P[i+1]-p).normalized().y, (P[i+1]-p).normalized().x))))
            for h, t in ((-.5,-tief),(-.5,-0.004),(-.32,0),(.32,0),(.5,-0.004),(.5,-tief)):
                o = p+q*h*hoch; b = V_(p.x, p.y, -ab); E.append((b[0]+t, s*o.x, o.y))
            if kante:
                for h in (-.24, .24): o = p+q*h*hoch; K.append((V_(p.x, p.y, -ab)[0]+0.0012, s*o.x, o.y))
        for i in range(n-1):
            for j in range(6): F.append((i*6+j, i*6+(j+1)%6, i*6+6+(j+1)%6, i*6+6+j))
        F += [tuple(range(6)), tuple(range((n-1)*6, n*6))]; netz('lamelle', E, F, m, 25)
        if kante: netz('lamellenkante', K, [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(n-1)], kante, 25)
    # Kühler Mitte: kurze, versetzte Querlinien
    for k in range(5):
        z = 0.598+0.0295*k; y0 = 0.0 if k % 2 else 0.100
        while y0 < 0.50:
            if y0 > 0 or s == 1:
                if y0+0.040 < 0.450-0.10*max(0, z-0.66): klinge(lin((y0-0.040,z),(y0+0.040,z),4), 0.0085, 0.030, 0.026, DUNKEL, STAHLM)
            y0 += 0.200
    # Kühler außen: oben eine Linie, die innen schräg nach oben läuft, darunter zwei liegende Y
    klinge(lin((0.431,0.737),(0.486,0.670),5)+lin((0.486,0.670),(0.861,0.670),14)[1:], 0.0125, 0.040, 0.014, CARBON, STAHLM)
    for zo, zu, zk, yk, yi in ((0.614,0.577,0.5955,0.600,0.4560),(0.540,0.503,0.5215,0.610,0.5080)):
        klinge(lin((yi,zk),(yk+0.004,zk),6), 0.0125, 0.040, 0.014, CARBON, STAHLM)
        for z in (zo, zu): klinge(lin((yk,zk+(z-zk)*0.12),(yk+0.030,z),3)+lin((yk+0.030,z),(0.874-0.10*max(0, z-0.56),z),12)[1:], 0.0115, 0.040, 0.014, CARBON, STAHLM)
    # Lamellen im unteren Einlass, dunkel im Hintergrund
    for z, b in ((0.300,0.505),(0.350,0.535)): zug(lambda y, z: V_(y, z, -0.040), lin((0,z),(b,z),14), 0.010, KUNST, 8)
    # Schwellerleiste, Griffe, Spiegel
    zug(lambda x, z: T.seite(x, z, 0.006, s), lin((-0.95,0.356),(0.95,0.356),30), 0.0055, BRONZE)
    zug(lambda x, z: T.seite(x, z, 0.002, s), UNTERKANTE, 0.0055, DUNKEL)
    for x, z in (bau([(0.109,0.940),(-0.705,0.948)]) if GT else ((0.10,0.905),(-0.90,0.920))):
        p = T.seite(x, z, 0.004, s); kasten(p[0], p[1], p[2], 0.185, 0.018, 0.026, LACK, 0.008, (s*0.30, 0.0, 0)); kasten(p[0], p[1]-s*0.004, p[2]-0.017, 0.16, 0.012, 0.012, SCHWARZ, 0.003)
    p = T.seite(0.80, 1.03, 0.0, s); MY, MZ, MW, MH, MX = abs(p[1])+0.060, 1.022, 0.235, 0.158, 0.735
    def runden(P, n=2, c=0.16):
        for _ in range(n): P = [q for a, b in zip(P, P[1:]+P[:1]) for q in ((a[0]+(b[0]-a[0])*c, a[1]+(b[1]-a[1])*c), (b[0]-(b[0]-a[0])*c, b[1]-(b[1]-a[1])*c))]
        return P
    def ort(u, v, dx): return (MX+dx-0.045*max(0, u)**2, s*(MY+MW*u), MZ+MH*v)
    def schale(P, mitte, m, name, prof, c=0.16):       # kantige Form, nach vorn abgerundet
        P = runden(P, 2, c); n = len(P); E = [ort(mitte[0]+(u-mitte[0])*g, mitte[1]+(v-mitte[1])*g, dx) for dx, g in prof for u, v in P]
        F = [(k*n+i, k*n+(i+1) % n, k*n+n+(i+1) % n, k*n+n+i) for k in range(len(prof)-1) for i in range(n)]
        F += [tuple(range(n)), tuple(range((len(prof)-1)*n, len(prof)*n))]; netz(name, E, F, m, 32)
    VORN = [(0,0.97),(0.012,1.0),(0.070,0.985),(0.100,0.945),(0.117,0.87),(0.127,0.74),(0.132,0.50),(0.134,0.2)]
    schale([(-0.02,0.395),(0.03,0.93),(0.10,1.00),(0.46,0.985),(0.70,0.90),(1.00,0.52),(0.985,0.43)], (0.45,0.42), LACK, 'spiegelkappe', VORN)
    schale([(0.00,0.415),(0.975,0.450),(0.915,0.220),(0.10,0.150)], (0.45,0.33), KLAVIER, 'spiegelunterteil', [(dx*0.96, g) for dx, g in VORN], 0.10)
    schale([(0.115,0.160),(0.895,0.230),(0.840,0.110),(0.190,0.035)], (0.45,0.135), KUNST, 'spiegelfuss', [(0.012+dx*0.86, g) for dx, g in VORN], 0.10)
    schale([(0.06,0.46),(0.93,0.48),(0.84,0.14),(0.21,0.07)], (0.45,0.30), KUNST, 'spiegelkern', [(0.004+dx*0.90, g*0.985) for dx, g in VORN], 0.10)
    schale([(0.05,0.24),(0.08,0.90),(0.46,0.92),(0.68,0.84),(0.93,0.50),(0.87,0.27)], (0.45,0.5), SPIEGEL, 'spiegelglas', [(-0.004,0.97),(0.004,1.0)])
    zug(lambda u, v: ort(u, v, 0.1235), lin((0.50,0.192),(0.80,0.217),8), 0.0022, ORANGE)
    # flacher schwarzer Arm von der Tür in das Unterteil
    E = []; F = []; A_ = ((-0.035, 1.030, 0.085, 0.020), (0.030, 1.043, 0.078, 0.017), (0.062+MW*0.12, MZ+MH*0.25, 0.072, 0.0155))
    for dy, z, ch, ho in A_:
        for k in range(16): w = 2*math.pi*k/16; c_, s_ = math.cos(w), math.sin(w); E.append((MX+0.062+math.copysign(abs(c_)**0.6, c_)*ch/2, s*(abs(p[1])+dy), z+math.copysign(abs(s_)**0.6, s_)*ho))
    for i in range(2):
        for k in range(16): F.append((i*16+k, i*16+(k+1) % 16, i*16+16+(k+1) % 16, i*16+16+k))
    netz('spiegelarm', E, F+[tuple(range(16)), tuple(range(32, 48))], KUNST, 40)
    if GT:       # Einlass: heller Rahmen und eine Lamelle
        zug(lambda x, z: T.seite(x, z, 0.0015, s), bau(EINL+EINL[:1]), 0.0036, DUNKEL, 6)
        (ax, az), (bx_, bz_), (cx_, cz_) = EINL; zug(lambda x, z: T.seite(x, z, -0.012, s), bau(lin((ax*0.45+cx_*0.55, az*0.45+cz_*0.55), (ax*0.38+bx_*0.62, az*0.38+bz_*0.62), 6)), 0.0050, KUNST, 6)
    # Endrohre des GT: tief im runden Heck, die Carbonblende steht gut 3 cm über das Rohr hinaus, innen ganz in Titan-Lila und -Blau
    for y in (0.568, 0.704) if GT else ():
        q = T.hinten(y, 0.355)[0]; c = (q, s*y, 0.355); a = (-1, 0, 0)
        dreh(c, a, [(-0.17,0.0630),(0.139,0.0630),(0.148,0.0615),(0.152,0.0585),(0.148,0.0555),(0.02,0.0545),(-0.17,0.0545)], CARBON, 44, 'blende')
        dreh(c, a, [(-0.17,0.0505),(0.088,0.0505),(0.094,0.0495),(0.094,0.0470),(0.090,0.0460)], TITANI[0], 44, 'titanrohr')
        for k in range(8): t = 0.090-0.030*k; dreh(c, a, [(t,0.0460),(t-0.030,0.0460)], TITANI[k], 44, 'titanrohr')
        dreh(c, a, [(-0.150,0.0460),(-0.151,0.0)], SCHWARZ, 32); dreh(c, a, [(-0.160,0.055),(-0.159,0.0)], SCHWARZ, 32)
    # Endrohre: zwei je Seite, Carbonblende außen, angelassenes Titanrohr innen
    for y in () if GT else (0.568, 0.704):
        q = T.hinten(y, 0.42)[0]; c = (q, s*y, 0.418); a = (-1, 0, 0)
        dreh(c, a, [(-0.10,0.060),(0.052,0.060),(0.060,0.0585),(0.063,0.0555),(0.060,0.0525),(0.0,0.0515),(-0.10,0.0515)], CARBON, 44, 'blende')
        for m, t0, t1 in ((TITAN,-0.10,0.052),(TITANG,0.052,0.062),(TITANB,0.062,0.074),(TITAN,0.074,0.080)): dreh(c, a, [(t0,0.0480),(t1,0.0480)], m, 44, 'titanrohr')
        dreh(c, a, [(0.080,0.0480),(0.084,0.0465),(0.084,0.0440),(0.080,0.0425),(0.030,0.0420)], TITAN, 44, 'titanrohr'); dreh(c, a, [(0.030,0.0420),(-0.02,0.0420)], TITANG, 44); dreh(c, a, [(-0.02,0.0420),(-0.021,0.0)], SCHWARZ, 32)
        dreh(c, a, [(-0.095,0.052),(-0.094,0.0)], SCHWARZ, 32)
    # Rückstrahler, Diffusorfinnen
    for y in (0.085, 0.235, 0.385):       # senkrechte Diffusorfinnen aus Carbon
        q = T.hinten(y, 0.42)[0]; P = [(0.12,0.300),(-0.050,0.312),(-0.062,0.345),(-0.010,0.485),(0.12,0.485)]
        if GT: hx = lambda z: T.hinten(y, z)[0]-q; P = [(hx(0.300)+0.10,0.285),(hx(0.300)-0.030,0.288),(hx(0.350)-0.055,0.335),(hx(0.415)-0.050,0.405),(hx(0.480)-0.004,0.480),(hx(0.480)+0.10,0.480)]
        E = [(q+dx, s*y+d, z) for d in (-.006,.006) for dx, z in P]; n_ = len(P); netz('finne', E, [tuple(range(n_)),tuple(range(2*n_-1, n_-1, -1))]+[(i,(i+1)%n_,n_+(i+1)%n_,n_+i) for i in range(n_)], CARBON, 20)
    zug(lambda y, z: T.hinten(s*y, z, 0.006), lin((0.79,0.548),(0.90,0.540),8), 0.008, ROTD)
    # Kotflügelverbreiterung aus Carbon: rund um den Radausschnitt, unten bis zum Schweller
    for a in ACHSEN:
        weg = [(-1, z) for z in ((0.305, 0.325, 0.35) if GT and a < 0 else (0.255, 0.30, 0.35))] + [(math.cos(w), None, math.sin(w)) for w in [math.pi*(1-k/40) for k in range(41)]] + [(1, z) for z in (0.35, 0.30, 0.255)]
        PR = [(0.000,-0.060),(-0.002,0.030),(0.004,0.0375),(0.014,0.040),(0.045,0.034),(0.066,0.020),(0.078,0.012),(0.082,-0.012)]
        E = []; F = []; n = len(PR)
        for w in weg:
            def ort(rr): return (a+w[0]*rr, hzi(w[1] if len(w) == 2 else RAD+w[2]*rr))
            ya = abs(T.seite(*ort(BOGEN+0.082))[1]); yi = max(ya, abs(T.seite(*ort(BOGEN+0.03))[1]))
            for dr, h in PR:
                x, z = ort(BOGEN-0.004+dr); t = max(0, min(1, dr/0.082)); E.append((x, s*(yi*(1-t)+ya*t+h), z))
        for i in range(len(weg)-1):
            for j in range(n-1): F.append((i*n+j, i*n+j+1, i*n+n+j+1, i*n+n+j))
        F += [tuple(range(n)), tuple(range((len(weg)-1)*n, len(weg)*n))]
        netz('verbreiterung', E, F, CARBON, 32)
    # zwei schräge Streben zwischen Stoßfänger und Frontsplitter
    P = []
    for t, vor in ((0, 0.012), (0.5, 0.034), (1, 0.066)):
        y = 0.572-0.050*t; z = 0.378-0.166*t; x = T.vorn(y, max(z, 0.262))[0]; P += [(x-0.06, y, z), (x+vor, y, z)]
    E = [(x, s*(y+d), z) for d in (-.007, .007) for x, y, z in P]
    netz('strebe', E, [(0,1,3,2),(2,3,5,4),(6,8,9,7),(8,10,11,9),(0,6,7,1),(1,7,9,3),(3,9,11,5),(4,5,11,10),(0,2,8,6),(2,4,10,8)], CARBON, 20)
    # Dachspoiler-Enden, Dachleisten
    zug(lambda x, y: T.oben(x, s*y, -0.003), [(x, kurve(y7, x)-0.045) for x in [0.12-0.09*k for k in range({1: 12, 2: 16, 3: 21}[FORM])]], 0.010, DUNKEL)
# Splitter: Carbonplatte, folgt dem Umriss des Stoßfängers
def splitter(innen, vorstand, hoehe, dick, name, tief=0.10):
    P = [Vector((x, y)) for x, y in innen]; P = P[::-1] + [Vector((x, -y)) for x, y in innen[1:]]; n = len(P); E = []; F = []
    PR = [(-1, 0.5), (0, 0.5), (0.85, 0.45), (1.0, 0.15), (1.0, -0.25), (0.88, -0.5), (0, -0.5), (-1, -0.5)]; k = len(PR)
    mitte_ = sum(P, Vector((0, 0)))/n
    for i, p in enumerate(P):
        t = P[min(i+1, n-1)]-P[max(i-1, 0)]; q = Vector((t.y, -t.x)).normalized(); q = q if q.dot(p-Vector((0, 0))) > 0 else -q
        for u, h in PR: d = u*vorstand(abs(p.y)) if u >= 0 else -tief; E.append((p.x+q.x*d, p.y+q.y*d, hoehe(abs(p.y))+h*dick))
    for i in range(n-1):
        for j in range(k): F.append((i*k+j, i*k+(j+1)%k, i*k+k+(j+1)%k, i*k+k+j))
    F += [tuple(range(k)), tuple(range((n-1)*k, n*k))]; netz(name, E, F, CARBON, 30)
def umriss(f, ys, xs, z):
    A = [(f(y, z)[0], y) for y in ys]; return A + [(x, abs(T.seite(x, z)[1])) for x in xs]
yv = [0.86*k/22 for k in range(23)]
uv = umriss(T.vorn, yv, [], 0.30); xe = uv[-1][0]; uv += [(x, abs(T.seite(x, 0.30)[1])) for x in [xe+(1.99-xe)*k/6 for k in range(2, 7)]]
splitter(uv, lambda y: 0.070-0.030*glatt(0.75, 0.95, y), lambda y: 0.212+0.016*glatt(0.05, 0.46, y)+0.022*glatt(0.46, 0.90, y), 0.015, 'frontsplitter', 0.40)
uh = umriss(T.hinten, yv, [], 0.42); xe = uh[-1][0]; uh += [(x, abs(T.seite(x, 0.42)[1])) for x in [xe+(-2.02-xe)*k/6 for k in range(2, 7)]]
if not GT: splitter(uh, lambda y: 0.050-0.020*glatt(0.75, 0.95, y), lambda y: 0.318+0.020*glatt(0.55, 0.92, y), 0.015, 'hecksplitter', 0.16)

def brett(x0, tiefe_, w, vor, oben_, unten_, m, name, n=36, nu=8, form=None):
    """geschlossener Flügel: Sehne u = 0 (vorn) .. 1 (hinten), Spannweite t = -1 .. 1"""
    E = []; F = []; nr = 2*(nu+1)
    for k in range(n+1):
        t = -1+2*k/n; y = t*w; R = []
        for j in range(nu+1): u = j/nu; x = x0+vor*t*t-u*tiefe_*(1-0.30*abs(t)**7); R.append((x, y, oben_(x, y, u, t)))
        for j in range(nu, -1, -1): u = j/nu; x = x0+vor*t*t-u*tiefe_*(1-0.30*abs(t)**7); R.append((x, y, unten_(x, y, u, t)))
        E += [form(p) for p in R] if form else R
    for k in range(n):
        for j in range(nr): F.append((k*nr+j, k*nr+(j+1)%nr, (k+1)*nr+(j+1)%nr, (k+1)*nr+j))
    F += [tuple(range(nr)), tuple(range(n*nr, (n+1)*nr))]; return netz(name, E, F, m, 35)
haut_z = lambda x, y: T.oben(x, y)[2]
# Fester Dachspoiler aus Carbon mit Seitenteilen und zwei Haltern
DX, DT, DW, DV = {1: (-1.00, 0.31, 0.680, 0.075), 2: (lxi(-1.245), 0.31, 0.685, 0.075), 3: (-1.90, 0.33, 0.690, 0.075)}[FORM]
dz = lambda x, y, u, t: haut_z(DX+DV*t*t, y) + 0.004 - (0.055 if GT else 0.030)*u + 0.040*u*u
def fall(t): t = abs(t); return max(0, min(1, (t-0.46)/0.12))*(1-0.30*max(0, min(1, (t-0.70)/0.30)))      # Kontur von hinten: Mitte dünn, außen tief
def luftfluegel():
    """GT: durchströmter Dachflügel (alle Maße fertig). Umgedrehtes Tragflächenprofil, Hinterkante höher als die Vorderkante;
    vorn steht er auf drei Füßchen über der Dachkante, seitlich läuft er in die Karosserie, hinten ist der Kanal offen und wird immer weiter."""
    hf = lambda x, y: hz(haut_z(lxi(x), abs(y))); fertig = lambda E: [(lxi(x), y, hzi(z)) for x, y, z in E]
    XV, TIEF, KN, W, XA = -1.404, 0.140, 0.570, 0.728, -1.150      # Vorderkante, Tiefe, halbe Breite des Flügels, Außenkante; ab XA wächst das Seitenteil aus der Dachkante
    neig = lambda x: -0.10-0.05*glatt(XA, -1.24, x)+0.12*glatt(-1.25, -1.42, x)+0.08*glatt(-1.42, XV-TIEF, x)
    TAB_ = [0.0]
    for k in range(400): TAB_.append(TAB_[-1]+0.001*neig(XA-0.001*(k+0.5)))
    lauf = lambda x: TAB_[min(400, max(0, round((XA-x)/0.001)))]      # Höhenverlauf: setzt die Dachlinie fort, wird flach, hinten leicht nach oben
    kn_z = hf(XA, KN); vorn_ = lambda y: XV; hinten_ = lambda y: XV-TIEF
    dicke = lambda u: 0.0066*(1.55*math.sqrt(max(0, u))*(1-u)**0.9+0.10+0.10*(1-u))
    mitte = lambda y, u: kn_z+lauf(XV-TIEF*u)-0.008+0.036*(1-(min(abs(y), KN)/KN)**1.5)      # fast gerade Platte, außen bündig mit dem Seitenteil
    US = [0.5-0.5*math.cos(math.pi*k/12) for k in range(13)]; profil = [(u, 1) for u in US]+[(u, -1) for u in US[::-1]]; nr = len(profil)
    reihen = [[(XV-TIEF*u, (KN+0.006)*k/16, mitte((KN+0.006)*k/16, u)+q*dicke(u)) for u, q in profil] for k in range(-16, 17)]
    # Seitenteile in Wagenfarbe: Verlängerung der Dachkante, ohne Lücke mit der Karosserie verschmolzen, hinten schräg geschnitten
    ny, ne, ns_ = 6, 7, 28; ya_ = lambda x: 0.697+0.036*glatt(-1.35, -1.455, x)      # untere Außenkante läuft genau über dem Fensterrahmen
    for sg in (1, -1):
        E = []; F = []
        for i_ in range(ns_+1):
            v = (i_/ns_)**1.15; xo = XA+(XV-TIEF-XA)*v; xb = XA+(-1.440-XA)*v; h = lauf(xo); mi = glatt(0.0, 0.42, v); ya = ya_(xb)
            oben = lambda y: (1-mi)*(hf(xo, y)-0.0006)+mi*(hf(XA, y)+h)      # beginnt genau in der Dachfläche und löst sich stufenlos von ihr
            hoch = max(0.0, oben(ya)-hf(xb, ya)); r = min(0.034, 0.45*hoch); yo = ya-0.16*hoch; di = 0.013; yi = ya-0.040-0.06*(1-glatt(0.0, 0.06, hoch)); q_ = min(1.0, (di+0.012)/max(0.02, hoch)); zi = oben(yo-r-0.012)-di-0.010
            ring = [(xb, yi, hf(xb, yi)-0.012), (xo+(xb-xo)*q_, min(yo-r-0.012, yi), zi), (xo, KN+0.02, oben(KN+0.02)-di), (xo, KN, oben(KN)-0.006)]
            ring += [(xo, KN+(yo-r-KN)*k/ny, oben(KN+(yo-r-KN)*k/ny)) for k in range(ny)]; za = oben(yo-r)
            for k in range(ne+1): a = math.radians(80)*k/ne; t = r*(1-math.cos(a)); x = xo+(xb-xo)*t/max(0.02, hoch); ring.append((x, yo-r+r*math.sin(a), za-t))
            ring.append((xb, ya+0.001, hf(xb, ya+0.001)-0.008)); E += ring; m_ = len(ring)
        for i_ in range(ns_): F += [(i_*m_+k, i_*m_+(k+1) % m_, i_*m_+m_+(k+1) % m_, i_*m_+m_+k) for k in range(m_)]
        F.append(tuple(range(ns_*m_, ns_*m_+m_))); netz('spoilerseite', fertig([(x, sg*y, z) for x, y, z in E]), F, LACK, 35)
    n = len(reihen); E = [p for r in reihen for p in r]; F = [(k*nr+j_, k*nr+(j_+1) % nr, (k+1)*nr+(j_+1) % nr, (k+1)*nr+j_) for k in range(n-1) for j_ in range(nr)]
    netz('dachspoiler', fertig(E), F+[tuple(range(nr)), tuple(range((n-1)*nr, n*nr))], CARBONM, 40)
    for yf in (-0.34, 0.0, 0.34):                      # drei Füßchen: schlanke Stege auf kleinen Sockeln, nach hinten geneigt
        xs_ = vorn_(yf)+0.028; hoehe = 10; E = []; F = []; form = [(math.cos(2*math.pi*k/16), math.sin(2*math.pi*k/16)) for k in range(16)]
        for i_ in range(hoehe+1):
            v = i_/hoehe; xm = xs_+(vorn_(yf)-0.055-xs_)*v**0.85; la = 0.034+0.012*abs(2*v-1)**3; br = 0.0045+0.0035*abs(2*v-1)**4
            for a, b in form:
                x = xm+la*a; u = max(0, min(1, (vorn_(yf)-x)/(vorn_(yf)-hinten_(yf)))); y = yf+br*b
                E.append((x, y, hf(x, y)-0.004+(mitte(yf, u)-hf(x, y)+0.004)*v))
        for i_ in range(hoehe): F += [(i_*16+k, i_*16+(k+1) % 16, i_*16+16+(k+1) % 16, i_*16+16+k) for k in range(16)]
        netz('wange', fertig(E), F, CARBONM, 40)
        E = [(xs_+la*a, yf+br*b, hf(xs_+la*a, yf+br*b)+h_) for h_, la, br in ((-0.003,0.054,0.0140),(0.0025,0.053,0.0132),(0.0042,0.048,0.0100)) for a, b in form]
        netz('wange', fertig(E), [(i_*16+k, i_*16+(k+1) % 16, i_*16+16+(k+1) % 16, i_*16+16+k) for i_ in range(2) for k in range(16)]+[tuple(range(32, 48))], SCHWARZ, 40)
    rohr(fertig([(hinten_(y)-0.0005, y, mitte(y, 1)) for y in [-0.21+0.035*k for k in range(13)]]), 0.0034, ROT)      # drittes Bremslicht in der Hinterkante
    print('Fluegel: Spalt vorn %.1f cm, hinten %.1f cm, Hinterkante %.2f m' % ((mitte(0, 0)-dicke(0.02)-hf(XV, 0))*100, (mitte(0, 1)-hf(XV-TIEF, 0))*100, mitte(0, 1)))
if GT: luftfluegel()
else:
    brett(DX, DT, DW, DV, dz, lambda x, y, u, t: max(haut_z(x, y)+0.004, dz(x, y, u, t) - 0.003 - 0.022*min(1, u*4)*(1-0.25*u) - 0.075*fall(t)*max(0, (u-0.45)/0.55)), CARBONM, 'dachspoiler', n=60, nu=12)
    for s in (1, -1):
        def wange(y, x0, x1, d, dach, pfeil=0.0):       # senkrechte Platte zwischen Haut und Flügel
            E = []; F = []; n = 14
            for i in range(n+1):
                x = x0+(x1-x0)*i/n; u = max(0, min(1, (DX+DV*(y/DW)**2-x)/DT)); u_ = min(u, 0.985)
                o = dz(x, min(y, DW), u_, min(1, y/DW)) + dach; g = min(o, haut_z(x, y) - 0.006 + max(0, (i/n-0.55)/0.45)**2*pfeil)
                for q in (-d/2, d/2): E += [(x, s*(y+q), g), (x, s*(y+q), o)]
            for i in range(n): a = i*4; F += [(a,a+4,a+5,a+1),(a+2,a+3,a+7,a+6),(a+1,a+5,a+7,a+3),(a,a+2,a+6,a+4)]
            F += [(0,1,3,2),(n*4,n*4+2,n*4+3,n*4+1)]; netz('wange', E, F, CARBONM, 30)
        wange(DW+0.004, DX+DV+0.02, DX+DV-DT*(0.80 if FORM == 1 else 0.66), 0.016, 0.003, 0.030); wange(0.26, DX-0.09, DX-0.225, 0.018, -0.010, 0.012)
    rohr([(DX+DV*(y/DW)**2-DT+0.001, y, dz(0, y, 1, y/DW)-0.0095) for y in [-0.24+0.04*k for k in range(13)]], 0.0055, ROT)
# Beweglicher Heckspoiler in Wagenfarbe: eingefahren bündig und unsichtbar im Heckdeckel. Ab 100 km/h dreht er sich
# um seine Vorderkante, nur die Hinterkante hebt sich leicht.
PX, PZ, WINKEL = KX+0.004, haut_z(KX+0.004, 0.0)-0.006, math.radians(21)
def klappen(p):
    w = WINKEL*SPOILER; dx, dz_ = p[0]-PX, p[2]-PZ
    return (PX+dx*math.cos(w)+dz_*math.sin(w), p[1], PZ-dx*math.sin(w)+dz_*math.cos(w))
if FORM < 3:
    E = []; F = []; N = []; nk, nu = 48, 14
    for oben_ in (1, 0):
        for k in range(nk+1):
            y = -KW+2*KW*k/nk
            for j in range(nu+1):
                x = kv(y)+(kh(y)-kv(y))*j/nu; q = Vector((x, y, haut_z(x, y))); no = T.normale(Vector((x, abs(y), q.z))); no.y *= 1 if y >= 0 else -1
                a = Vector(klappen(q if oben_ else q-Vector((0, 0, 0.013)))); b = Vector(klappen(q+no))-Vector(klappen(q)); E.append(tuple(a)); N.append(tuple(b if oben_ else -b))
    m_ = nu+1; o_ = (nk+1)*m_
    O = [(k*m_+j, k*m_+j+1, k*m_+m_+j+1, k*m_+m_+j) for k in range(nk) for j in range(nu)]
    v1 = Vector(E[O[0][1]])-Vector(E[O[0][0]]); v2 = Vector(E[O[0][3]])-Vector(E[O[0][0]]); O = O if v1.cross(v2).z > 0 else [f[::-1] for f in O]
    netz('heckspoiler', E[:o_], O, LACK, normalen=N[:o_]); netz('heckspoiler_unten', E[o_:], [f[::-1] for f in O], KUNST, normalen=N[o_:])
    rand = [k*m_ for k in range(nk+1)] + [nk*m_+j for j in range(1, nu+1)] + [k*m_+nu for k in range(nk-1, -1, -1)] + [j for j in range(nu-1, 0, -1)]
    netz('heckspoiler_rand', E, [(a, b, b+o_, a+o_) for a, b in zip(rand, rand[1:]+rand[:1])], LACK, 30)
    if SPOILER:       # zwei schlanke Stellzylinder
        for s in (1, -1): q = (kh(0.36)+0.055, s*0.36, haut_z(kh(0.36)+0.055, 0.36)); rohr([(q[0]+0.030, q[1], q[2]-0.026), klappen((q[0], q[1], q[2]-0.012))], 0.007, STAHL)
# Kennzeichen, Zeichen (offener Bronzering mit Punkt), Schriftzug-Stege
kasten(T.vorn(0,0.45)[0]+0.002, 0, 0.446, 0.010, 0.412, 0.076, mat('schild', (0.6,0.6,0.58), 0, 0.5), 0.003, (0,-0.10,0)); kasten(T.vorn(0,0.45)[0]-0.003, 0, 0.445, 0.012, 0.424, 0.088, KUNST, 0.004, (0,-0.10,0))
kasten(T.hinten(0,0.70)[0]-0.003, 0, 0.690, 0.010, 0.46, 0.11, bpy.data.materials['schild'], 0.003)
DBRONZE = mat('dunkelbronze', (0.115,0.050,0.018), 1.0, 0.34); HBRONZE = mat('hellbronze', (0.56,0.33,0.14), 1.0, 0.24)
def stier(c, n, mass, dehn=None, flach=1.0):
    """Emblem: angreifender Stier von vorn aus wenigen kantigen Platten. mass = Meter je Zeicheneinheit"""
    c = Vector(c); n = Vector(n).normalized(); up = Vector((0,0,1)); up = (up-n*up.dot(n)).normalized(); v = up.cross(n)
    def platte(P, h, m, rand=4.2, grat=0.0):          # P im Uhrzeiger- oder Gegensinn; h = Höhe über der Haut in mm
        fl = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])); P = P if fl > 0 else P[::-1]; k = len(P)
        def versetzt(d):
            o = []
            for i in range(k):
                a, b, e = Vector(P[i-1]), Vector(P[i]), Vector(P[(i+1) % k]); s1 = (b-a).normalized(); s2 = (e-b).normalized()
                n1 = Vector((s1.y, -s1.x)); n2 = Vector((s2.y, -s2.x)); q = n1+n2; q = q/max(0.5, q.length_squared/2); o.append(tuple(b+q*d))
            return o
        def raum(p, t):
            w = c+v*(p[0]*mass)-up*(p[1]*mass)+n*(t*flach/1000); return (w.x, w.y, c.z+(w.z-c.z)/(1+(HOCH if dehn is None else dehn)))
        def koerper(ringe, m):
            E = [raum(p, t if not callable(t) else t(p)) for R, t in ringe for p in R]
            F = [(r_*k+i, r_*k+(i+1) % k, r_*k+k+(i+1) % k, r_*k+k+i) for r_ in range(len(ringe)-1) for i in range(k)] + [tuple(range((len(ringe)-1)*k, len(ringe)*k))]
            netz('emblem', E, F, m, 20)
        dach_ = lambda p: h+grat*(1-abs(p[0])/150)
        if rand: koerper([(versetzt(rand), -16), (versetzt(rand), h-1.1)], KLAVIER)
        koerper([(P, -16), (P, lambda p: dach_(p)-0.7), (versetzt(-1.6), dach_)], m)
    beide = lambda P, *a, **k: [platte([(x*sg, y) for x, y in P], *a, **k) for sg in (1, -1)]
    platte([(54,-108),(82,-150),(122,-162),(146,-140),(178,-162),(168,-124),(142,-113),(116,-138),(94,-130),(76,-98)], 1.6, BRONZE)
    beide([(18,96),(58,84),(70,118),(60,150),(66,176),(28,176),(36,150),(40,126)], 1.4, DBRONZE)
    beide([(0,-132),(34,-126),(74,-100),(56,-62),(64,6),(92,50),(64,88),(32,112),(0,122)], 2.0, DBRONZE, grat=1.6)
    beide([(80,-97),(114,-82),(148,-44),(153,4),(130,40),(94,48),(70,6),(62,-60)], 3.2, BRONZE, grat=1.5)
    platte([(131,48),(142,73),(124,112),(118,150),(129,178),(82,178),(93,150),(88,108),(66,89),(93,56)], 3.0, BRONZE)
    platte([(-131,48),(-145,73),(-132,108),(-108,148),(-104,180),(-58,170),(-75,140),(-90,104),(-67,89),(-93,56)], 3.0, BRONZE)
    bz = lambda a, b, c_, d: [tuple(a[i]*(1-t)**3+3*b[i]*t*(1-t)**2+3*c_[i]*t*t*(1-t)+d[i]*t**3 for i in (0, 1)) for t in [k/9 for k in range(1, 10)]]
    K = [(0,-92),(24,-100)]+bz((24,-100),(76,-96),(112,-112),(122,-180))+bz((122,-180),(148,-112),(112,-60),(39,-62))+[(31,-6),(25,8),(30,26),(21,46),(0,51)]
    beide([(x, y+92) for x, y in K], 5.0, HBRONZE, rand=5.5, grat=1.8)
    beide([(34,46),(9,62),(13,70),(31,60)], 7.0, SCHWARZ, rand=0); beide([(9,116),(21,111),(18,123),(10,125)], 7.0, SCHWARZ, rand=0)
def anbau(f, z, h, mass, ab=0.0012):          # Platte liegt auf der Sehne über die Emblemhöhe auf, damit nichts in die Wölbung sinkt
    a, b, m = Vector(f(0, z-h)), Vector(f(0, z+h)), Vector(f(0, z)); t = (b-a).normalized(); n = Vector((t.z, 0, -t.x)); n = n if n.x*m.x > 0 else -n
    stier(m+n*ab, n, mass)
anbau(T.vorn, 0.806, 0.036, 0.000245)
# Schriftzug "Frencini" am Heck (Umriss in frencini.json, Breite 1), folgt der Wölbung der Heckklappe
import json
def schriftzug(teile, z0, breite, dicke, fase, dazu, ab, m, name):
    k = bpy.data.curves.new(name, 'CURVE'); k.dimensions = '2D'; k.fill_mode = 'BOTH'; k.extrude = dicke/2; k.bevel_depth = fase; k.bevel_resolution = 2; k.offset = dazu
    for teil in teile:
        for ring in teil:
            sp = k.splines.new('POLY'); sp.points.add(len(ring)-1); sp.use_cyclic_u = True
            for q, (a, b) in zip(sp.points, ring): q.co = (a*breite, b*breite, 0, 1)
    o = bpy.data.objects.new(name, k); SZ.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    E = []
    for v in me.vertices: z = z0+v.co.y/(1+HOCH); q = T.hinten(-v.co.x, z); E.append((q[0]-(v.co.z+dicke/2+fase+ab), -v.co.x, z))
    netz(name, E, [tuple(p.vertices) for p in me.polygons], m, 40)
NAME = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'frencini.json')))
schriftzug(NAME['grund'], 0.900, 0.385, 0.0030, 0.0003, 0, -0.0010, KLAVIER, 'schriftgrund')
schriftzug(NAME['schrift'], 0.900, 0.385, 0.0050, 0.0010, -0.0006, -0.0005, HBRONZE, 'schriftzug')
# Wischer
for a, b in (((1.21,0.10),(1.12,0.62)), ((1.225,-0.52),(1.20,0.02))):
    rohr([T.oben(*p, 0.012) for p in lin(a, b, 10)], 0.006, SCHWARZ)

# ---------------------------------------------------------------- Räder
def strecken():
    for o in SZ.collection.objects:
        if o.location.length or o.modifiers:      # Kästen: nur verschieben und in der Höhe strecken
            o.location.z = hz(o.location.z); o.location.x = lx(o.location.x)
        else:
            for v in o.data.vertices: v.co.z = hz(v.co.z); v.co.x = lx(v.co.x)
SATTELSCHRIFT = []
def flaeche(teile, breite, dicke, fase, dazu):       # gefüllte Fläche aus Umrissen: (Punkte, Flächen)
    k = bpy.data.curves.new('f', 'CURVE'); k.dimensions = '2D'; k.fill_mode = 'BOTH'; k.extrude = dicke/2; k.bevel_depth = fase; k.offset = dazu
    for teil in teile:
        for ring in teil:
            sp = k.splines.new('POLY'); sp.points.add(len(ring)-1); sp.use_cyclic_u = True
            for q, (a, b) in zip(sp.points, ring): q.co = (a*breite, b*breite, 0, 1)
    o = bpy.data.objects.new('f', k); SZ.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    return [tuple(v.co) for v in me.vertices], [tuple(p.vertices) for p in me.polygons]
def rad(x, s):
    c = (x, s*0.920, RAD); a = (0, s, 0)
    dreh(c, a, [(-0.187,0.295),(-0.199,0.318),(-0.200,0.352),(-0.185,RAD-0.016),(-0.152,RAD-0.003),(-0.107,RAD),(0.05,RAD),(0.095,RAD-0.003),(0.126,RAD-0.016),(0.142,0.352),(0.140,0.320),(0.128,0.304)], GUMMI, 72, 'reifen')
    for t in (-0.112, -0.057, 0, 0.055): dreh(c, a, [(t-0.005, RAD-0.0005-abs(t+0.0285)*0.013),(t-0.005, RAD+0.0006),(t+0.005, RAD+0.0006),(t+0.005, RAD-0.0005)], SCHWARZ, 72)
    dreh(c, a, [(0.126,0.307),(0.137,0.305),(0.140,0.300),(0.137,0.294),(0.120,0.290),(0.02,0.282),(-0.177,0.278)], BRONZE, 72, 'felgenrand')
    dreh(c, a, [(-0.075,0.278),(-0.075,0.0)], SCHWARZ, 40)
    M = Vector(c); aus = Vector(a)
    ort = lambda w, r_, t: tuple(M+Vector((math.cos(w), 0, math.sin(w)))*r_+aus*t)
    # Bremsscheibe: zwei Reibringe mit Luftspalt, dunkler Topf, gelocht in geschwungenen Reihen
    dreh(c, a, [(-0.0215,0.120),(-0.0215,0.2490),(-0.0205,0.2500),(-0.0135,0.2500),(-0.0120,0.2485),(-0.0120,0.1130),(-0.0140,0.1115)], STAHL, 90, 'scheibe')
    dreh(c, a, [(-0.044,0.120),(-0.044,0.2500),(-0.033,0.2500),(-0.033,0.120)], STAHL, 72, 'scheibe'); dreh(c, a, [(-0.034,0.241),(-0.020,0.241)], SCHWARZ, 60)
    dreh(c, a, [(-0.030,0.1125),(-0.0135,0.1125),(-0.0100,0.1100),(-0.0070,0.1000),(0.0040,0.0940),(0.0060,0.0880),(0.0060,0.0)], DUNKEL, 72, 'scheibentopf')
    for stoff, r0, r1, t in ((DUNKEL, 0.0042, 0.0028, -0.01185), (SCHWARZ, 0.0032, 0.0, -0.01170)):
        E = []; F = []
        for k in range(14):
            for i in range(8):
                w = 2*math.pi*k/14+s*0.74*(i/7)**1.25; R_ = 0.1215+0.0166*i; m_ = Vector(ort(w, R_, t)); n0 = len(E)
                for q in range(12): z = 2*math.pi*q/12; E.append(tuple(m_+Vector((math.cos(z), 0, math.sin(z)))*r0))
                if r1:
                    for q in range(12): z = 2*math.pi*q/12; E.append(tuple(m_+Vector((math.cos(z), 0, math.sin(z)))*r1))
                    F += [(n0+q, n0+(q+1) % 12, n0+12+(q+1) % 12, n0+12+q) for q in range(12)]
                else: F.append(tuple(range(n0, n0+12)))
        netz('lochung', E, F, stoff)
    for k in range(10): w = 2*math.pi*k/10; dreh(ort(w, 0.1065, 0), a, [(-0.012,0.0044),(-0.0055,0.0042),(-0.0045,0.0032),(-0.0045,0.0)], STAHL, 10, 'scheibenbolzen')
    # Bremssattel: Sechskolbensattel mit Kolbenwölbungen, Fenster zu den Belägen, Schrauben, Leitung und Schriftzug
    w0 = math.radians(180 if x > 0 else 0); HW = 0.90; E = []; F = []; ns = 40
    for i in range(ns+1):
        u = -1+2*i/ns; e = max(0, (abs(u)-0.74)/0.26)**1.6; w = w0+HW*u; ro = 0.2705-0.0120*e; ri = min(0.1580, 0.1190/math.cos(HW*u))+0.0110*e; h = 0.0430-0.0160*e
        for r_, t in ((ri+0.002,-0.008),(ri,0.004),(ri+0.003,h-0.013),(ri+0.010,h-0.003),(ri+0.018,h),(ro-0.034,h),(ro-0.024,h-0.0020),(ro-0.009,h-0.010),(ro,h-0.022),(ro+0.001,-0.012),(ro-0.004,-0.046),(ro-0.030,-0.060)): E.append(ort(w, r_, t))
    k_ = 12
    for i in range(ns):
        for j_ in range(k_-1): F.append((i*k_+j_, i*k_+j_+1, i*k_+k_+j_+1, i*k_+k_+j_))
    F += [tuple(range(k_)), tuple(range(ns*k_, ns*k_+k_))]; netz('sattel', E, F, SATTELROT, 34)
    for u, g in ((-0.60,0.0245),(0,0.0275),(0.60,0.0245)):      # drei Kolben je Seite
        dreh(ort(w0+HW*u, 0.2255, 0), a, [(0.010,g+0.0045),(0.0340,g+0.0030),(0.0435,g+0.0004),(0.0466,g-0.0036),(0.0476,g-0.0080),(0.0476,0.0)], SATTELROT, 40, 'kolben')
        dreh(ort(w0+HW*u, 0.2255, 0), a, [(0.0470,0.0085),(0.0481,0.0082),(0.0483,0.0072),(0.0483,0.0)], DUNKEL, 32, 'kolbendeckel')
    for u in (-0.30, 0.30):                                      # Kühlfenster zwischen den Kolben
        E = [ort(w0+HW*(u+du), 0.2120+dr, 0.0433) for du, dr in ((-0.090,-0.0070),(0.090,-0.0070),(0.062,0.0080),(-0.062,0.0080))]; netz('sattelfenster', E, [(0,1,2,3)], SCHWARZ)
    for t0, t1, stoff in ((-0.0118,-0.0068,SCHWARZ),(-0.0070,-0.0035,DUNKEL)):   # Belag und Trägerplatte
        E = [ort(w0+(HW+0.035)*(-1+2*i/16), r_, t) for i in range(17) for r_, t in ((0.180,t0),(0.180,t1),(0.244,t1),(0.244,t0))]; netz('belag', E, [(i*4+j_, i*4+(j_+1) % 4, i*4+4+(j_+1) % 4, i*4+4+j_) for i in range(16) for j_ in range(4)]+[(0,1,2,3),(64,65,66,67)], stoff, 30)
    rohr([ort(w0+HW*u, 0.2735-0.004*abs(u), -0.004) for u in [-0.93+1.86*k/20 for k in range(21)]], 0.0022, STAHL, seg=8)
    if not SATTELSCHRIFT: E, F = flaeche(NAME['schrift'], 1.0, 0.006, 0.001, 0); SATTELSCHRIFT.append(([tuple(0.196*k for k in v) for v in E], F))
    V, P = SATTELSCHRIFT[0]; netz('sattelschrift', [ort(w0+s*vx/0.168, 0.1660+vy, 0.0435+vz) for vx, vy, vz in V], P, SATTELHELL)
    # Felgen
    def arm(w, R, m, n=1, kipp=0, dick=0.040, name='speiche'):       # Speiche: R = (Radius, Winkelversatz, halbe Breite, Tiefe); folgt dem Kreisbogen
        q_ = [(-1,-dick),(-0.96,-0.004)] + [(-0.86+1.72*k/(n+1), 0) for k in range(n+2)] + [(0.96,-0.004),(1,-dick)]; E = []; F = []; k_ = len(q_)
        for r, off, b, d in R:
            for y_, t in q_: v = s*(w+off+y_*b/r); E.append(tuple(M+Vector((math.sin(v), 0, math.cos(v)))*r+aus*(d+t-kipp*(y_+1)/2)))
        for i in range(len(R)-1):
            for j in range(k_-1): F.append((i*k_+j, i*k_+j+1, i*k_+k_+1+j, i*k_+k_+j))
        F += [tuple(range(k_)), tuple(range((len(R)-1)*k_, len(R)*k_))] if n < 4 else []; netz(name, E, F, m, 28)       # breite Platten bleiben am Ende offen (steckt im Rand)
    zwischen = lambda P, n: [tuple(a+(b-a)*k/n for a, b in zip(P[i], P[i+1])) for i in range(len(P)-1) for k in range(n)] + [P[-1]]
    U = 2*math.pi
    if FELGE in (2, 5, 6): dreh(c, a, [(0.110,0.294),(0.1365,0.294),(0.1375,0.291),(0.1375,0.281),(0.1360,0.278),(0.110,0.278)], BRONZE, 72, 'felgenring')
    if FELGE == 1:          # Fünfstern: fünf kräftige, tief gewölbte Speichen mit dunkler Mittelnut
        for k in range(5):
            arm(U*k/5, [(0.040,0,0.0230,0.047),(0.075,0,0.0330,0.058),(0.110,0,0.0310,0.080),(0.150,0,0.0290,0.102),(0.200,0,0.0290,0.121),(0.245,0,0.0320,0.130),(0.275,0,0.0390,0.133),(0.297,0,0.0520,0.133)], BRONZE, 2, dick=0.050)
            arm(U*k/5, [(0.092,0,0.0030,0.0690),(0.110,0,0.0085,0.0808),(0.150,0,0.0090,0.1028),(0.200,0,0.0100,0.1218),(0.245,0,0.0120,0.1308),(0.268,0,0.0140,0.1332)], KLAVIER, dick=0.006)
    elif FELGE == 2:        # Turbine: vierzehn geschwungene Schaufeln, drehen auf beiden Seiten nach vorn
        for k in range(14): arm(U*k/14, zwischen([(0.045,0,0.0085,0.050),(0.090,0.06,0.0120,0.080),(0.140,0.17,0.0155,0.106),(0.190,0.31,0.0190,0.122),(0.240,0.46,0.0225,0.131),(0.297,0.62,0.0270,0.134)], 4), BRONZE, 1, kipp=0.024, dick=0.018)
    elif FELGE == 3:        # Kreuzspeiche: feines Geflecht, verschraubter Rand
        for k in range(12):
            for v in (-1, 1): arm(U*k/12, zwischen([(0.052,0,0.0060,0.054+0.0005*v),(0.105,v*0.10,0.0060,0.088+0.0005*v),(0.165,v*0.235,0.0060,0.112+0.0005*v),(0.230,v*0.36,0.0064,0.127+0.0005*v),(0.297,v*0.47,0.0075,0.1330+0.0005*v)], 3), BRONZE, dick=0.026)
        dreh(c, a, [(0.112,0.307),(0.1385,0.306),(0.1395,0.300),(0.1375,0.276),(0.112,0.272)], KLAVIER, 72, 'felgenring')
        for k in range(24): w = U*(k+.5)/24; dreh((c[0]+0.288*math.sin(w), c[1], c[2]+0.288*math.cos(w)), a, [(0.136,0.0052),(0.1425,0.0050),(0.1435,0.0)], BRONZE, 6, 'schraube')
    elif FELGE == 4:        # Klinge: schwarze, kantige Y-Speichen mit Bronzekanten, passend zu den Y-Leuchten
        for k in range(5):
            w = U*k/5
            arm(w, [(0.040,0,0.0210,0.047),(0.080,0,0.0250,0.066),(0.150,0,0.0290,0.104),(0.172,0,0.0330,0.110)], KLAVIER, 1, dick=0.045)
            for v in (-1, 1):
                arm(w, zwischen([(0.145,v*0.095,0.0145,0.1025),(0.180,v*0.115,0.0140,0.1155),(0.235,v*0.225,0.0150,0.1290),(0.297,v*0.330,0.0190,0.1335)], 3), KLAVIER, 1, dick=0.045)
                arm(w, zwischen([(0.082,v*0.262,0.0024,0.0700),(0.145,v*0.172,0.0026,0.1032),(0.180,v*0.180,0.0027,0.1167),(0.235,v*0.277,0.0029,0.1301),(0.292,v*0.382,0.0032,0.1345)], 3), BRONZE, dick=0.010, name='kante')
            arm(w+U/10, [(0.050,0,0.0075,0.050),(0.120,0,0.0065,0.084),(0.200,0,0.0065,0.116),(0.297,0,0.0095,0.132)], BRONZE, dick=0.030)
    elif FELGE == 5:        # Aero: fast geschlossene Scheibe aus fünf Platten mit Carboneinlage und schmalen Schlitzen
        for k in range(5):
            f_ = lambda r, spalt: r*U/10-spalt
            arm(U*k/5, [(r, 0, f_(r, 0.0035+0.018*max(0, (r-0.09)/0.2)), d) for r, d in ((0.050,0.056),(0.090,0.076),(0.140,0.098),(0.200,0.116),(0.260,0.128),(0.297,0.133))], BRONZE, 14, dick=0.020, name='platte')
            arm(U*k/5, [(r, 0, max(0.004, f_(r, 0.034+0.018*max(0, (r-0.09)/0.2))), d+0.0012) for r, d in ((0.112,0.0857),(0.140,0.098),(0.200,0.116),(0.255,0.1270))], CARBON, 14, dick=0.004, name='einlage')
    elif FELGE == 6:        # Vielspeiche: 36 einzelne, schnurgerade Speichen von der Nabe bis zum Rand
        for k in range(36): arm(U*k/36, [(0.078,0,0.0036,0.0610),(0.180,0,0.0041,0.0955),(0.288,0,0.0049,0.1320)], BRONZE, dick=0.020)
    if FELGE == 0:
        # Zehn Speichen, die sich ab der Mitte in zwei Arme teilen
        for k in range(10):
            for seite_ in (-1, 1):
                w = 2*math.pi*k/10 + math.pi/2; E = []; F = []
                R = [(0.045,0.0078,0.0082,0.046),(0.072,0.0078,0.0082,0.052),(0.094,0.0078,0.0080,0.074),(0.116,0.0078,0.0080,0.099),(0.136,0.0080,0.0080,0.116),(0.150,0.0095,0.0082,0.1235),(0.170,0.0150,0.0084,0.128),(0.215,0.0268,0.0088,0.131),(0.262,0.0392,0.0096,0.1325),(0.294,0.0475,0.0110,0.133)]
                for r, off, b, d in R:
                    ww = w + seite_*off/r; e = Vector((math.cos(ww), 0, math.sin(ww))); q = Vector((-math.sin(ww), 0, math.cos(ww)))
                    for y_, t in ((-1,-0.040),(-0.95,-0.004),(-0.6,0),(0.6,0),(0.95,-0.004),(1,-0.040)): E.append(tuple(M+e*r+q*(y_*b)+aus*(d+t)))
                for i in range(len(R)-1):
                    for j in range(5): F.append((i*6+j, i*6+j+1, i*6+7+j, i*6+6+j))
                netz('speiche', E, F, BRONZE, 28)
    # Geschlossene Nabenkappe über den Radschrauben: Bronzering, schwarzer Spiegel, Stier in der Mitte
    NR, ND = (0.0840, 0.0820) if FELGE == 6 else (0.0740, 0.0780)
    dreh(c, a, [(-0.02,NR-0.004),(ND-0.022,NR-0.002),(ND-0.010,NR),(ND-0.003,NR-0.0010),(ND,NR-0.0035),(ND+0.0006,NR-0.0070),(ND,NR-0.0100),(ND-0.0035,NR-0.0115)], BRONZE, 80, 'nabenkappe')
    dreh(c, a, [(ND-0.0050,NR-0.0105),(ND-0.0032,NR-0.0125),(ND-0.0026,NR-0.0200),(ND-0.0018,NR*0.45),(ND-0.0014,0.0)], KLAVIER, 80, 'nabenspiegel')
    stier(ort(0, 0, ND-0.0020), a, (NR-0.0125)*2*0.60/360, 0, 0.55)
    # Radhaus
    n = 26; E = []; F = []                              # Reifen 20 % breiter als im ersten Entwurf (0,34 m)
    for i in range(n+1):
        w = math.pi*i/n
        for y in (0.50, 0.955): E.append((x+(BOGEN+0.004)*math.cos(w), s*y, RAD+(BOGEN+0.004)*math.sin(w)))
    for i in range(n): F.append((2*i, 2*i+1, 2*i+3, 2*i+2))
    netz('radhaus', E, F, SCHWARZ)
    netz('radhauswand', [(x+BOGEN*math.cos(math.pi*i/n), s*0.50, RAD+BOGEN*math.sin(math.pi*i/n)) for i in range(n+1)]+[(x-BOGEN,s*0.5,0.24),(x+BOGEN,s*0.5,0.24)], [tuple(range(n+3))], SCHWARZ)


# ---------------------------------------------------------------- Innenraum und Boden
kasten(lxi(0.17) if GT else 0, 0, 0.27, 3.4 if GT else 3.9, 1.30, 0.06, SCHWARZ); kasten(-0.2, 0, 0.42, 2.2, 1.62, 0.04, ARMA)
kasten(-1.55, 0, 0.98, 0.95, 1.45, 0.03, ARMA); kasten(-1.99, 0, 0.85, 0.03, 1.74, 0.42, ARMA)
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
        kasten(x-0.285, y, 1.265 if x > -0.5 else 1.205, 0.10, 0.25, 0.14 if x > -0.5 else 0.10, LEDER, 0.045, (0,-0.15,0))
C = Vector((0.52, 0.39, 0.93)); a = Vector((-1, 0, 0.42)).normalized(); u = a.orthogonal().normalized(); v = a.cross(u)
rohr([tuple(C+(u*math.cos(t)+v*math.sin(t))*0.185) for t in [2*math.pi*k/40 for k in range(41)]], 0.016, ARMA, zu=False)
for w in (0.0, 1.57, -1.57, 3.14): rohr([tuple(C-a*0.02), tuple(C+(u*math.cos(w)+v*math.sin(w))*0.18)], 0.012, DUNKEL)
dreh(tuple(C-a*0.03), tuple(a), [(0,0.06),(0.035,0.05),(0.045,0.0)], ARMA, 24)
kasten(0.50, 0, gz(1.44), 0.02, 0.22, 0.05, ARMA, 0.015)

strecken()
for x in ACHSEN:
    for s in (1, -1): rad(lx(x), s)
if {'felge', 'bremse', 'hinterrad'} & set(ANSICHTEN):       # Zusatzlicht für die Nahaufnahme der Felgen
    for ort_, en, gr in (((3.6, 4.2, 2.2), 170, 1.6), ((0.2, 4.6, 1.0), 60, 1.2)):
        l = bpy.data.lights.new('felge', 'AREA'); l.energy = en; l.size = gr; o = bpy.data.objects.new('felge', l); o.location = ort_
        o.rotation_euler = (Vector(ort_)-Vector((1.63, 0.95, 0.42))).to_track_quat('Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o)
buehne(AUS, SAMPLES, ANSICHTEN, {
    'vorn':  ((6.6, 4.6, 1.75), (0.15, -0.1, 0.72), 60, (1400, 800)),
    'seite': ((0.0, 15.0, 1.25), (0.0, 0, 0.87), 95, (1400, 600)),
    'heck':  ((-6.4, 4.5, 2.05), (-0.15, 0, 0.75), 60, (1400, 800)),
    'front': ((11.0, 0.0, 1.15), (0.0, 0, 0.80), 115, (900, 720)),
    'hinten':((-11.0, 0.0, 1.25), (0.0, 0, 0.80), 115, (900, 720)),
    'dach':  ((-3.4, 3.0, 2.6), (-1.35, 0.2, 1.45), 85, (1200, 800)),
    'spoiler': ((-5.4, 2.9, 2.35), (-2.0, 0.15, 1.20), 85, (1200, 800)),
    'radschraeg': ((3.6, 2.6, 1.25), (1.55, 0.95, 0.42), 105, (1000, 800)),
    'rohre': ((-4.6, 1.7, 0.75), (-2.45, 0.42, 0.52), 90, (1200, 800)),
    'splitter': ((5.2, 2.6, 0.75), (2.2, 0.15, 0.45), 85, (1200, 800)),
    'oben':  ((2.4, 5.6, 5.6), (0.0, 0, 0.6), 62, (1400, 800)),
    'rad':   ((2.9, 3.6, 0.8), (1.55, 0.9, 0.44), 95, (900, 700)),
    'felge': ((2.35, 6.0, 0.80), (1.63, 0.95, 0.455), 158, (900, 800)),
    'fluegel': ((-4.6, 2.1, 2.05), (-1.40, 0.0, 1.50), 110, (1300, 800)), 'fluegelvorn': ((2.6, 2.4, 2.75), (-1.38, 0.12, 1.55), 150, (1300, 800)), 'fluegelschraeg': ((-3.6, 4.6, 2.0), (-1.36, 0.45, 1.46), 170, (1300, 800)), 'fluegelseite': ((-1.45, 7.0, 1.72), (-1.45, 0, 1.50), 190, (1300, 800)),
    'hinterrad': ((-1.05, 6.0, 0.62), (lx(-1.47), 0.95, 0.47), 175, (1200, 800)),
    'bremse': ((1.85, 5.2, 0.62), (1.52, 0.95, 0.50), 330, (1100, 850)),
    'fenster': ((-1.2, 9.0, 1.45), (-1.05, 0, 1.18), 150, (1000, 500)),
    'lampenah': ((4.6, 2.6, 1.15), (2.25, 0.74, 0.885), 190, (1500, 750)),
    'hecknah': HECKNAH,
    'spiegel': ((3.6, 2.3, 1.35), (0.86, 0.99, 1.17), 210, (1000, 750)),
    'schrift': ((-8.0, 0.0, 1.12), (-2.4, 0.0, 0.945), 200, (1400, 640)),
    'nase': ((6.5, 0.0, 1.05), (2.4, 0.0, 0.87), 330, (1000, 800)),
    'zeichen': ((4.4, 1.1, 1.25), (2.42, 0.0, 0.86), 330, (1000, 800)),
    'heckzeichen': ((-6.5, 0.8, 1.35), (-2.4, 0.0, 0.95), 210, (1000, 800)),
    'spiegelvorn': ((9.0, 1.02, 1.15), (0.86, 1.02, 1.15), 520, (1000, 750)),
    'lampefront': ((8.0, 1.6, 1.05), (2.2, 0.72, 0.90), 260, (1000, 500)),
    'lampe': ((4.6, 2.6, 1.15), (2.1, 0.45, 0.68), 90, (1200, 800)),
    'hecklicht': ((-4.6, 2.6, 1.35), (-2.1, 0.45, 0.72), 90, (1200, 800)),
})
