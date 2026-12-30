# Eigenes Fahrzeug "Harlan Dustcrown" (erfunden): langes, flaches Coupé, mattschwarz und rostig.
# Aufruf: python dustcrown.py <ausgabeordner> [samples] [ansichten]   (braucht das Paket bpy)
# Achsen: +x vorne, +y links, +z oben, Maße in Metern.
import bpy, bmesh, math, sys, random
from mathutils import Vector

AUS = sys.argv[1]; SAMPLES = int(sys.argv[2]) if len(sys.argv) > 2 else 48
ANSICHTEN = sys.argv[3].split(',') if len(sys.argv) > 3 else ['vorn', 'seite', 'heck', 'front', 'innen', 'oben']
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
SZ = bpy.context.scene

def kurve(punkte, x):
    """glatte, überschwingfreie Kurve durch (x, wert)-Punkte (monoton-kubisch)"""
    p = punkte; n = len(p)
    if x <= p[0][0]: return p[0][1]
    if x >= p[-1][0]: return p[-1][1]
    d = [(p[i+1][1]-p[i][1])/(p[i+1][0]-p[i][0]) for i in range(n-1)]
    m = [d[0]] + [0 if d[i-1]*d[i] <= 0 else 2*d[i-1]*d[i]/(d[i-1]+d[i]) for i in range(1, n-1)] + [d[-1]]
    i = 0
    while x > p[i+1][0]: i += 1
    h = p[i+1][0]-p[i][0]; t = (x-p[i][0])/h; t2 = t*t; t3 = t2*t
    return (2*t3-3*t2+1)*p[i][1] + (t3-2*t2+t)*h*m[i] + (-2*t3+3*t2)*p[i+1][1] + (t3-t2)*h*m[i+1]

def glatt(a, b, x): t = max(0, min(1, (x-a)/(b-a))); return t*t*(3-2*t)

# ---------------------------------------------------------------- Maße
H, V = -2.78, 2.80                # Heck, Front
RAD, RADB = 0.375, 0.27           # Reifenradius, halbe Spur Offset
ACHSEN = (1.70, -1.52)
BOGEN = 0.455
# Seitenansicht und Grundriss
breite   = [(-2.78,0.90),(-2.62,0.985),(-1.9,1.025),(-0.6,1.0),(0.8,0.995),(1.9,1.01),(2.62,0.975),(2.80,0.90)]
schulter = [(-2.78,0.86),(-2.5,0.905),(-1.6,0.915),(-0.95,0.885),(0.2,0.865),(1.2,0.855),(2.2,0.82),(2.80,0.775)]
kotfl    = [(-2.78,0.90),(-2.5,0.955),(-1.6,0.965),(-0.9,0.93),(0.2,0.915),(1.3,0.905),(2.3,0.87),(2.80,0.82)]
mitte    = [(-2.78,0.885),(-2.45,0.93),(-1.55,0.945),(-0.9,0.93),(0.9,0.93),(1.2,0.945),(2.0,0.925),(2.62,0.875),(2.80,0.845)]
unten    = [(-2.78,0.48),(-2.45,0.36),(-2.0,0.29),(1.95,0.27),(2.45,0.33),(2.80,0.45)]

def unterkante(x):
    z = kurve(unten, x)
    for a in ACHSEN:
        d = abs(x-a)
        if d < BOGEN: z = max(z, RAD + math.sqrt(BOGEN*BOGEN-d*d))
    return z

def profil(x):
    """halber Querschnitt von unten innen bis Mitte oben: Liste (y, z)"""
    w = kurve(breite, x); zu = unterkante(x); zs = kurve(schulter, x); zk = kurve(kotfl, x); zm = kurve(mitte, x)
    zbr = max(zu + 0.02, min(zs - 0.08, 0.62))                # breiteste Stelle
    rad = max((max(0, 1-abs(x-a)/(BOGEN+0.12)) for a in ACHSEN), default=0)
    flare = 0.028*min(1, rad*2.5)                              # Radlauf leicht ausgestellt
    ecke = 0.05*glatt(2.55, 2.80, abs(x)+0.0)
    P = [(w-0.16, max(zu, 0.30)), (w-0.045+flare*0.6, zu), (w-0.008+flare, zu+0.045),
         (w+flare*0.4, zbr), (w-0.012, zs-0.085), (w-0.030, zs-0.012), (w-0.052, zs),
         (w-0.085, zk-0.006), (w-0.16, zk+0.006), (w*0.70, zk-0.012), (w*0.55, zm-0.012),
         (w*0.30, zm+0.006), (w*0.24, zm+0.018 + 0.016*glatt(0.9,1.3,x)*(1-glatt(2.5,2.75,x))),
         (w*0.10, zm+0.028 + 0.022*glatt(0.9,1.3,x)*(1-glatt(2.5,2.75,x))), (0.0, zm+0.030+0.024*glatt(0.9,1.3,x)*(1-glatt(2.5,2.75,x)))]
    return P
NSEG = 4   # Zwischenpunkte je Abschnitt
def feinprofil(x):
    P = profil(x); out = []
    hart = {1, 2, 5, 6, 12}   # an diesen Punkten bleibt die Kante scharf
    for i in range(len(P)-1):
        p0 = P[max(i-1,0)] if i not in hart else P[i]; p1, p2 = P[i], P[i+1]
        p3 = P[min(i+2,len(P)-1)] if (i+1) not in hart else P[i+1]
        for k in range(NSEG):
            t = k/NSEG
            c = [0.5*((2*p1[j])+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t*t+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t**3) for j in (0,1)]
            out.append((c[0], c[1]))
    out.append(P[-1]); return out

def seite_y(x, z):
    """y der Außenhaut (links) in Höhe z, für Zierteile und Fugen"""
    P = feinprofil(x); best = 0
    for i in range(3*NSEG and NSEG, len(P)-1):
        (y0,z0),(y1,z1) = P[i], P[i+1]
        if min(z0,z1) <= z <= max(z0,z1) and abs(z1-z0) > 1e-6:
            best = max(best, y0+(y1-y0)*(z-z0)/(z1-z0))
    return best if best else kurve(breite, x)

def oben_z(x, y):
    P = feinprofil(x); y = abs(y)
    for i in range(len(P)-2, 6*NSEG-1, -1):
        (y0,z0),(y1,z1) = P[i], P[i+1]
        if min(y0,y1) <= y <= max(y0,y1) and abs(y1-y0) > 1e-6: return z0+(z1-z0)*(y-y0)/(y1-y0)
    return kurve(mitte, x)

# ---------------------------------------------------------------- Werkstoffe
def mat(name, farbe, metall=0.0, rau=0.5, alpha=1.0, emit=None, staerke=1.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*farbe, 1); b.inputs['Metallic'].default_value = metall
    b.inputs['Roughness'].default_value = rau; b.inputs['Alpha'].default_value = alpha
    b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (*emit,1); b.inputs['Emission Strength'].default_value = staerke
    return m

def rostmat(name, grund, metall, rau, menge, muster=1.0):
    """Grundfarbe mit Rost: Fleckenrauschen + Zone 'rost' je Eckpunkt"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N['Principled BSDF']
    geo = N.new('ShaderNodeNewGeometry')
    def rausch(s, det=8, rough=0.65):
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = s*muster; n.inputs['Detail'].default_value = det
        n.inputs['Roughness'].default_value = rough; L.new(geo.outputs['Position'], n.inputs['Vector']); return n.outputs['Fac']
    def rechne(op, a, c, clamp=False):
        n = N.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
        for i, v in enumerate((a, c)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    def bereich(v, a, c):
        n = N.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'; n.clamp = True
        L.new(v, n.inputs['Value']); n.inputs['From Min'].default_value = a; n.inputs['From Max'].default_value = c
        return n.outputs['Result']
    def mische(f, a, c):
        n = N.new('ShaderNodeMix'); n.data_type = 'RGBA'; L.new(f, n.inputs['Factor'])
        for slot, v in ((6, a), (7, c)):
            if isinstance(v, tuple): n.inputs[slot].default_value = (*v, 1)
            else: L.new(v, n.inputs[slot])
        return n.outputs[2]
    zone = N.new('ShaderNodeAttribute'); zone.attribute_name = 'rost'
    wert = rechne('ADD', rechne('ADD', rausch(2.3), rechne('MULTIPLY', rechne('SUBTRACT', rausch(11, 6), 0.5), 0.55)),
                  rechne('ADD', rechne('MULTIPLY', zone.outputs['Fac'], 0.30), menge))
    rost = bereich(wert, 0.675, 0.715)
    saum = bereich(wert, 0.625, 0.70)
    matt = mische(bereich(rausch(1.3, 4), 0.45, 0.68), grund, tuple(min(1, c*2.6+0.018) for c in grund))  # ausgeblichene Stellen
    braun = mische(bereich(rausch(19, 5), 0.38, 0.66), (0.055, 0.019, 0.008), (0.23, 0.072, 0.016))
    braun = mische(bereich(rausch(63, 3), 0.55, 0.72), braun, (0.34, 0.14, 0.035))
    farbe = mische(rost, mische(saum, matt, (0.10, 0.043, 0.017)), braun)
    L.new(farbe, b.inputs['Base Color'])
    rauh = N.new('ShaderNodeMapRange'); L.new(rost, rauh.inputs['Value']); rauh.inputs['To Min'].default_value = rau; rauh.inputs['To Max'].default_value = 0.93
    L.new(rauh.outputs[0], b.inputs['Roughness'])
    mm = N.new('ShaderNodeMapRange'); L.new(rost, mm.inputs['Value']); mm.inputs['To Min'].default_value = metall; mm.inputs['To Max'].default_value = 0.1
    L.new(mm.outputs[0], b.inputs['Metallic'])
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.55; bump.inputs['Distance'].default_value = 0.006
    L.new(rechne('MULTIPLY', rost, rausch(120, 4)), bump.inputs['Height']); L.new(bump.outputs[0], b.inputs['Normal'])
    return m

LACK   = rostmat('lack', (0.010,0.010,0.012), 0.25, 0.42, 0.0)
CHROM  = rostmat('chrom', (0.55,0.56,0.57), 1.0, 0.18, -0.075, 1.7)
STAHL  = rostmat('stahl', (0.045,0.045,0.048), 0.5, 0.5, 0.03, 2.0)
FELGE  = rostmat('felge', (0.24,0.24,0.25), 0.85, 0.34, -0.05, 2.2)
VINYL  = mat('vinyl', (0.012,0.011,0.010), 0, 0.75)
SCHWARZ= mat('schwarz', (0.004,0.004,0.004), 0, 0.85)
GUMMI  = mat('gummi', (0.012,0.012,0.012), 0, 0.8)
WEISS  = mat('weiss', (0.55,0.50,0.40), 0, 0.6)
GLAS   = mat('glas', (0.22,0.28,0.27), 0.0, 0.03, 0.26)
LICHT  = mat('licht', (0.75,0.72,0.62), 0.6, 0.12)
ROT    = mat('rot', (0.22,0.006,0.004), 0.1, 0.22, emit=(0.3,0.003,0.002), staerke=0.35)
ORANGE = mat('orange', (0.5,0.14,0.005), 0.1, 0.25)
SITZ   = mat('sitz', (0.14,0.045,0.020), 0, 0.62)
ARMA   = mat('arma', (0.030,0.020,0.015), 0, 0.5)

# ---------------------------------------------------------------- Netze
def netz(name, ecken, flaechen, m, zonen=None, weich=35, dicke=0):
    me = bpy.data.meshes.new(name); me.from_pydata(ecken, [], flaechen); me.update()
    o = bpy.data.objects.new(name, me); SZ.collection.objects.link(o); me.materials.append(m)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(weich))
    bm.to_mesh(me); bm.free()
    a = me.attributes.new('rost', 'FLOAT', 'POINT')
    for i, v in enumerate(me.vertices): a.data[i].value = rostzone(v.co) if zonen is None else zonen
    if dicke:
        s = o.modifiers.new('d', 'SOLIDIFY'); s.thickness = dicke; s.offset = -1
    return o

def rostzone(p):
    x, y, z = p; r = 0.0
    r = max(r, glatt(0.52, 0.28, z) * 0.95)                                    # Schweller, Unterkanten
    for a in ACHSEN:
        d = math.hypot(x-a, z-RAD)
        if z > RAD - 0.05: r = max(r, glatt(BOGEN+0.20, BOGEN+0.01, d))        # Radläufe
    r = max(r, glatt(2.45, 2.80, abs(x))*0.7)                                  # Nase und Heck
    r = max(r, 0.55*math.exp(-((x+2.0)**2/0.30 + (y-0.55)**2/0.22))*glatt(0.8,0.92,z))   # Kofferdeckel
    r = max(r, 0.65*math.exp(-((x-2.05)**2/0.28 + (y+0.30)**2/0.20))*glatt(0.8,0.92,z))  # Haube
    r = max(r, 0.45*glatt(1.26, 1.34, z))                                      # Dach
    return r

def objekt_haut():
    # Stützstellen: eng an Enden und Radläufen
    xs = set()
    x = H
    while x < V:
        xs.add(round(x, 4)); x += 0.045
    for a in ACHSEN:
        for k in range(0, 33):
            xs.add(round(a - BOGEN*math.cos(math.pi*k/32), 4))
    xs.add(V)
    xs = sorted(xs)
    xs = [x for i, x in enumerate(xs) if i == 0 or x - xs[i-1] > 0.006 or x in (V,)]
    np_ = len(feinprofil(0))
    E = []; F = []
    for x in xs:
        P = feinprofil(x)
        E += [(x, y, z) for y, z in P]
        E += [(x, -y, z) for y, z in reversed(P[:-1])]
    n = 2*np_-1
    for i in range(len(xs)-1):
        xm = (xs[i]+xs[i+1])/2
        for j in range(n-1):
            a = i*n+j; k = j if j < np_-1 else n-2-j       # Abschnitt im halben Profil
            if -0.98 < xm < 0.98 and k >= 7*NSEG+2: continue  # Ausschnitt für den Innenraum
            F.append((a, a+1, a+n+1, a+n))
    for ende, i in ((0, 0), (1, len(xs)-1)):               # Stirnflächen
        ring = [i*n+j for j in range(n)]
        F.append(tuple(ring if ende else ring[::-1]))
    netz('haut', E, F, LACK)

def rohr(pts, r, m, name='rohr', seg=8, zu=True, zonen=None):
    pts = [Vector(p) for p in pts]; E = []; F = []
    for i, p in enumerate(pts):
        t = (pts[min(i+1, len(pts)-1)] - pts[max(i-1, 0)]).normalized()
        a = t.orthogonal().normalized() if i == 0 else (a - t*a.dot(t)).normalized()
        b = t.cross(a)
        for k in range(seg):
            w = 2*math.pi*k/seg; E.append(tuple(p + (a*math.cos(w) + b*math.sin(w))*r))
    for i in range(len(pts)-1):
        for k in range(seg):
            F.append((i*seg+k, i*seg+(k+1)%seg, (i+1)*seg+(k+1)%seg, (i+1)*seg+k))
    if zu: F.append(tuple(range(seg))[::-1]); F.append(tuple((len(pts)-1)*seg+k for k in range(seg)))
    return netz(name, E, F, m, zonen)

def kasten(x, y, z, lx, ly, lz, m, rund=0.012, rot=(0,0,0), zonen=None, name='kasten'):
    E = [(sx*lx/2, sy*ly/2, sz*lz/2) for sx in (-1,1) for sy in (-1,1) for sz in (-1,1)]
    F = [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    o = netz(name, E, F, m, 0.0 if zonen is None else zonen, 60); o.location = (x,y,z); o.rotation_euler = rot
    if rund:
        b = o.modifiers.new('b', 'BEVEL'); b.width = min(rund, min(lx,ly,lz)*0.45); b.segments = 3
        for p in o.data.polygons: p.use_smooth = True
    return o

def dreh(mitte, achse, profilpts, m, seg=40, name='dreh', zonen=0.0):
    """Drehkörper; profil = [(abstand entlang achse, radius)]"""
    a = Vector(achse).normalized(); u = a.orthogonal().normalized(); v = a.cross(u); c = Vector(mitte); E = []; F = []
    for t, r in profilpts:
        for k in range(seg):
            w = 2*math.pi*k/seg; E.append(tuple(c + a*t + (u*math.cos(w)+v*math.sin(w))*r))
    for i in range(len(profilpts)-1):
        for k in range(seg): F.append((i*seg+k, i*seg+(k+1)%seg, (i+1)*seg+(k+1)%seg, (i+1)*seg+k))
    return netz(name, E, F, m, zonen)

# ---------------------------------------------------------------- Kabine (Coupé mit breiter C-Säule)
XW, XDV, XDH, XH = 0.98, 0.34, -1.02, -1.64      # Scheibenfuß, Dach vorn, Dach hinten, Heckscheibenfuß
ZD = 1.345
def guertel(x): return (seite_y(x, kurve(schulter,x)-0.02) - 0.115, oben_z(x, seite_y(x, kurve(schulter,x)-0.02)-0.115))
dach_z = [(XDH,1.305),(-0.55,ZD),(0.0,1.338),(XDV,1.295)]
def dachkante(x): return (kurve([(XDH,0.70),(-0.3,0.735),(XDV,0.715)], x), kurve(dach_z, x)-0.035)

def flaeche(fn, nu, nv, m, zonen=None, dicke=0, name='flaeche'):
    E = [fn(i/nu, j/nv) for i in range(nu+1) for j in range(nv+1)]
    F = [(i*(nv+1)+j, (i+1)*(nv+1)+j, (i+1)*(nv+1)+j+1, i*(nv+1)+j+1) for i in range(nu) for j in range(nv)]
    return netz(name, E, F, m, zonen, 35, dicke)

def lerp3(a,b,t): return tuple(a[i]+(b[i]-a[i])*t for i in range(3))

def kabine():
    # Dach (Vinyl mit Lackrand)
    def dach(u, v):
        x = XDH + (XDV-XDH)*u; w, zk = dachkante(x); y = (v*2-1)
        return (x, y*w, zk + 0.035*(1-y*y) + (kurve(dach_z,x)-zk-0.035)*(1-y*y)*0.0)
    flaeche(dach, 24, 24, VINYL, 0.0, 0.03, 'dach')
    def bauch(v): return math.sin(math.pi*v)
    def scheibe(x0, xo, rund):
        def f(u, v):
            y = u*2-1
            wu, zu = guertel(x0); wo, zo = dachkante(xo)
            p = lerp3((x0 + rund*(1-y*y), y*wu, zu + 0.022*(1-y*y)), (xo + rund*0.35*(1-y*y), y*wo, zo + 0.035*(1-y*y)), v)
            return (p[0] + 0.03*bauch(v)*(1 if rund > 0 else -1), p[1] + y*0.022*bauch(v), p[2])
        return f
    front = scheibe(XW, XDV, 0.10); heck = scheibe(XH, XDH, -0.09)
    def stueck(f, u0, u1, v0, v1, m, name, zonen=0.0):
        flaeche(lambda u, v: f(u0+(u1-u0)*u, v0+(v1-v0)*v), 24, 12, m, zonen, 0, name)
    def rahmen(f, u0, u1, v0, v1, dick):
        P = [f(u0+(u1-u0)*k/24, v0) for k in range(25)] + [f(u1, v0+(v1-v0)*k/12) for k in range(1, 13)] \
          + [f(u1+(u0-u1)*k/24, v1) for k in range(1, 25)] + [f(u0, v1+(v0-v1)*k/12) for k in range(1, 13)]
        rohr(P, dick, CHROM, zu=False, zonen=-0.2)
    # Frontscheibe zwischen lackierten A-Säulen, Heckscheibe in einer Fläche aus Dachbezug
    F0, F1 = 0.045, 0.955; G = (0.115, 0.885, 0.07, 0.90)
    stueck(front, F0, F1, 0, 1, GLAS, 'frontscheibe'); rahmen(front, F0, F1, 0.0, 1.0, 0.012)
    for u0, u1 in ((0, F0), (F1, 1)): stueck(front, u0, u1, 0, 1, LACK, 'asaeule', -0.6)
    stueck(heck, G[0], G[1], G[2], G[3], GLAS, 'heckscheibe'); rahmen(heck, *G, 0.013)
    for u0, u1, v0, v1 in ((0,G[0],0,1), (G[1],1,0,1), (G[0],G[1],0,G[2]), (G[0],G[1],G[3],1)): stueck(heck, u0, u1, v0, v1, VINYL, 'heckrahmen')
    rohr([heck(k/30, 0.0) for k in range(31)], 0.013, CHROM, zonen=-0.2)
    for s in (1, -1):
        def punkt(xg, xd, v, raus=0.0):
            wu, zu = guertel(xg); wo, zo = dachkante(xd); t = (xg-XH)/(XW-XH)
            vor = 0.03*bauch(v)*(glatt(0.8, 1, t) - glatt(0.25, 0, t))      # Ecken schließen bündig an die Scheiben an
            return (xg+(xd-xg)*v + vor, s*(wu+(wo-wu)*v + raus + 0.022*bauch(v)), zu+(zo-zu)*v)
        def feld(a0, a1, b0, b1, m, nam, raus=0.0, zonen=0.0):
            flaeche(lambda u, v: punkt(a0+(a1-a0)*u, b0+(b1-b0)*u, v, raus), 14, 12, m, zonen, 0, nam)
        AG, AD = XW-0.085, XDV-0.05; QG, QD = -1.03, -0.82
        feld(AG, XW, AD, XDV, LACK, 'asaeule', 0, -0.6)
        feld(-0.535, AG, -0.485, AD, GLAS, 'seitenglas')
        feld(-0.645, -0.535, -0.585, -0.485, LACK, 'bsaeule', 0.004, -0.6)
        feld(QG, -0.645, QD, -0.585, GLAS, 'hinterglas')
        feld(XH, QG, XDH, QD, VINYL, 'csaeule', 0.0)
        rohr([punkt(XW, XDV, v/12, -0.007) for v in range(13)], 0.009, LACK, zonen=-0.6)      # runde Kante der A-Säule
        rohr([punkt(XH, XDH, v/12, -0.012) for v in range(13)], 0.015, VINYL, zonen=0.0)      # runde Kante der C-Säule
        rohr([punkt(XH, xd, 1.0, -0.018) for xd in (XDH, -0.95, -0.88, QD)], 0.022, VINYL, zonen=0.0)
        for xg, xd in ((AG, AD), (-0.535, -0.485), (-0.645, -0.585), (QG, QD)):
            rohr([punkt(xg, xd, v/12, 0.004) for v in range(13)], 0.010, CHROM, zonen=-0.2)
        rohr([punkt(XH, QD+(XDV-QD)*u/30, 1.0, 0.004) for u in range(31)], 0.015, CHROM, zonen=-0.2)      # Regenrinne
        rohr([punkt(XH+(XW-XH)*u/30, XDH, 0.0, 0.010) for u in range(31)], 0.014, CHROM, zonen=-0.2)     # Fensterschacht
        # Zeichen auf der C-Säule: Raute im Ring, liegt in der Ebene der Säule
        eb = lambda g, v: Vector(punkt(-1.335+g, -0.92+g*0.33, 0.40+v, 0.0))
        c0 = eb(0, 0); ex = (eb(0.05, 0)-eb(-0.05, 0)).normalized(); ev = eb(0, 0.05)-eb(0, -0.05)
        n = ex.cross(ev).normalized(); n = n if n.y*s > 0 else -n
        ey = n.cross(ex).normalized(); ey = ey if ey.z > 0 else -ey
        q = lambda a, b, d: tuple(c0 + ex*a + ey*b + n*d)
        netz('raute', [q(0.021,0,0.003), q(0,0.037,0.003), q(-0.021,0,0.003), q(0,-0.037,0.003), q(0,0,0.010)], [(0,1,4),(1,2,4),(2,3,4),(3,0,4)], CHROM, -0.3, 10)
        rohr([q(0.050*math.cos(2*math.pi*k/36), 0.050*math.sin(2*math.pi*k/36), 0.003) for k in range(37)], 0.0045, CHROM, zu=False, zonen=-0.3)
    # Scheibenwischer
    for y0 in (-0.42, 0.12):
        p = [front((y0+1)/2 + k*0.016, 0.02 + k*0.013) for k in range(20)]
        rohr([(a+0.014, b, c+0.014) for a,b,c in p], 0.008, SCHWARZ)

def innen():
    kasten(-0.05, 0, 0.36, 2.06, 1.74, 0.05, SCHWARZ)
    for s in (1,-1): kasten(-0.05, s*0.87, 0.62, 2.06, 0.05, 0.50, ARMA, 0.02)
    kasten(-1.07, 0, 0.66, 0.08, 1.74, 0.56, ARMA)
    kasten(-1.34, 0, 0.90, 0.52, 1.44, 0.04, ARMA)        # Hutablage
    kasten(0.92, 0, 0.72, 0.20, 1.70, 0.36, ARMA, 0.07)   # Armaturenbrett
    for y in (0.62, 0.44, 0.29):
        dreh((0.815, y, 0.79), (-1,0,0), [(0,0.072 if y>0.5 else 0.052),(0.015,0.072 if y>0.5 else 0.052),(0.016,0.0)], CHROM, 24)
        dreh((0.797, y, 0.79), (-1,0,0), [(0,0.058 if y>0.5 else 0.040),(0.002,0.0)], SCHWARZ, 24)
    # Sitzbänke mit Rippen
    for xs, zr in ((-0.02, 0.0), (-0.72, 0.0)):
        for k in range(9):
            y = -0.66 + k*0.165
            kasten(xs+0.12, y, 0.53, 0.50, 0.16, 0.13, SITZ, 0.055)
            kasten(xs-0.17, y, 0.76, 0.14, 0.16, 0.46, SITZ, 0.06, (0, -0.22, 0))
        kasten(xs+0.10, 0, 0.44, 0.52, 1.50, 0.08, ARMA)
    # Lenkrad
    c = Vector((0.66, 0.47, 0.84)); a = Vector((-1, 0, 0.42)).normalized(); u = a.orthogonal().normalized(); v = a.cross(u)
    rohr([tuple(c + (u*math.cos(t)+v*math.sin(t))*0.20) for t in [2*math.pi*k/40 for k in range(41)]], 0.016, ARMA, zu=False)
    for w in (0.0, 2.6, -2.6): rohr([tuple(c - a*0.02), tuple(c + (u*math.cos(w)+v*math.sin(w))*0.19)], 0.012, CHROM)
    dreh(tuple(c-a*0.03), tuple(a), [(0,0.055),(0.035,0.045),(0.045,0.0)], CHROM, 24)
    rohr([(0.66,0.47,0.84), (0.90,0.47,0.74)], 0.025, ARMA)
    rohr([(0.44,0.02,0.40), (0.50,0.02,0.64)], 0.012, CHROM); dreh((0.50,0.02,0.64), (0.2,0,1), [(0,0.012),(0.01,0.034),(0.045,0.026),(0.055,0)], SCHWARZ, 16)
    kasten(0.34, 0, 0.93+0.27, 0.02, 0.19, 0.06, CHROM, 0.015)

# ---------------------------------------------------------------- Räder
def rad(x, s):
    c = (x, s*0.855, RAD); a = (0, s, 0)
    dreh(c, a, [(-0.115,0.225),(-0.125,0.30),(-0.11,0.352),(-0.075,0.372),(-0.04,RAD),(0.04,RAD),(0.075,0.372),(0.11,0.352),(0.128,0.30),(0.112,0.232),(0.09,0.222)], GUMMI, 56, 'reifen')
    for t in (-0.052, 0.0, 0.052):    # Profilrillen
        dreh(c, a, [(t-0.005, RAD+0.0005),(t+0.005, RAD+0.0005)], SCHWARZ, 56)
    dreh(c, a, [(0.1205,0.292),(0.131,0.287),(0.1225,0.262),(0.121,0.262)], WEISS, 56)               # schmaler Weißwandring
    # Felge: tiefer Chromrand, dahinter Bremstrommel, davor fünf breite Speichen mit Mittelrille
    dreh(c, a, [(0.112,0.236),(0.127,0.233),(0.131,0.224),(0.124,0.215),(0.095,0.211),(0.045,0.205),(0.030,0.196)], CHROM, 64, 'felgenrand', -0.1)
    dreh(c, a, [(0.030,0.198),(0.022,0.150),(0.034,0.145),(0.036,0.0)], STAHL, 48, 'trommel', 0.45)
    mitte_ = Vector(c); aus = Vector(a)
    for k in range(5):
        w = 2*math.pi*k/5 + math.pi/2; rr = Vector((math.cos(w), 0, math.sin(w))); q = Vector((-math.sin(w), 0, math.cos(w))); E = []; F = []
        R = [(0.045,0.040,0.098),(0.075,0.036,0.097),(0.110,0.032,0.090),(0.150,0.032,0.080),(0.182,0.039,0.072),(0.203,0.055,0.068),(0.210,0.062,0.066)]
        for rad_, b_, d in R:
            for y_, t in ((-1,-0.034),(-0.86,-0.006),(-0.66,0),(-0.30,-0.001),(-0.18,-0.010),(0.18,-0.010),(0.30,-0.001),(0.66,0),(0.86,-0.006),(1,-0.034)):
                E.append(tuple(mitte_ + rr*math.sqrt(max(0, rad_**2-(y_*b_*glatt(0.13, 0.20, rad_))**2)) + q*(y_*b_) + aus*(d+t)))
        for i in range(len(R)-1):
            for j in range(9): F.append((i*10+j, i*10+j+1, (i+1)*10+j+1, (i+1)*10+j))
        netz('speiche', E, F, FELGE, 0.10, 28)
        w += math.pi/5; m_ = (x+0.070*math.cos(w), c[1], RAD+0.070*math.sin(w))
        dreh(m_, a, [(0.085,0.0105),(0.106,0.0105),(0.111,0.006),(0.111,0.0)], CHROM, 6, 'mutter', -0.1)
    dreh(c, a, [(0.050,0.088),(0.088,0.086),(0.096,0.078),(0.097,0.0)], FELGE, 48, 'nabe', 0.05)
    dreh(c, a, [(0.095,0.044),(0.116,0.042),(0.124,0.034),(0.127,0.018),(0.128,0.0)], CHROM, 40, 'kappe', -0.2)
    # Radkasten innen
    for k in range(1):
        E = []; F = []; n = 24
        for i in range(n+1):
            w = math.pi*i/n
            for y in (0.55, 0.985): E.append((x+BOGEN*math.cos(w), s*y, RAD+BOGEN*math.sin(w)))
        for i in range(n): F.append((2*i, 2*i+1, 2*i+3, 2*i+2))
        netz('kasten_innen', E, F, SCHWARZ, 0.0)
        netz('wand', [(x+BOGEN*math.cos(math.pi*i/n), s*0.55, RAD+BOGEN*math.sin(math.pi*i/n)) for i in range(n+1)] + [(x-BOGEN, s*0.55, 0.2), (x+BOGEN, s*0.55, 0.2)],
             [tuple(range(n+1)) + (n+1, n+2)], SCHWARZ, 0.0)

# ---------------------------------------------------------------- Details außen
def fugen_und_leisten():
    def seitlich(s, x, z, ab=0.001): return (x, s*(seite_y(x, z)+ab), z)
    for s in (1,-1):
        zo = lambda x: kurve(schulter, x) - 0.015
        for xf in (0.86, -0.60):     # Türfugen
            rohr([seitlich(s, xf, 0.36 + (zo(xf)-0.36)*k/20) for k in range(21)], 0.0055, SCHWARZ)
        rohr([seitlich(s, -0.60+1.46*k/24, 0.36) for k in range(25)], 0.0055, SCHWARZ)
        # Chromleiste an der Flanke
        zl = lambda x: 0.585 + 0.012*math.sin((x+2.6)*0.55)
        for a, b in ((-2.68, ACHSEN[1]-BOGEN-0.06), (ACHSEN[1]+BOGEN+0.06, ACHSEN[0]-BOGEN-0.06), (ACHSEN[0]+BOGEN+0.06, 2.70)):
            rohr([seitlich(s, a+(b-a)*k/30, zl(a+(b-a)*k/30), 0.006) for k in range(31)], 0.017, CHROM)
        rohr([seitlich(s, -1.0+2.1*k/30, 0.30, 0.004) for k in range(31)], 0.022, CHROM, zonen=-0.35)       # Schwellerleiste
        # Türgriff, Schloss, Spiegel
        p = seitlich(s, -0.38, 0.755, 0.012); kasten(*p, 0.17, 0.028, 0.035, CHROM, 0.012)
        dreh(seitlich(s, -0.53, 0.72, 0.0), (0,s,0), [(0,0.016),(0.008,0.014),(0.009,0)], CHROM, 16)
        m = seitlich(s, 0.80, 0.87, 0.0)
        rohr([m, (0.79, m[1]+s*0.075, 0.945)], 0.016, CHROM)
        dreh((0.80, m[1]+s*0.10, 0.965), (-1,0,0), [(-0.085,0),(-0.07,0.035),(-0.01,0.062),(0.015,0.058),(0.016,0.0)], CHROM, 24)
        # Seitenmarkierungsleuchten
        kasten(*seitlich(s, 2.50, 0.69, 0.004), 0.13, 0.02, 0.045, ORANGE, 0.008)
        kasten(*seitlich(s, -2.50, 0.71, 0.004), 0.13, 0.02, 0.045, ROT, 0.008)
        # Haubenfuge und Kofferfuge
        rohr([(x, s*kurve(breite,x)*0.70, oben_z(x, kurve(breite,x)*0.70)+0.001) for x in [1.03+1.70*k/30 for k in range(31)]], 0.0055, SCHWARZ)
        rohr([(x, s*kurve(breite,x)*0.70, oben_z(x, kurve(breite,x)*0.70)+0.001) for x in [-2.72+0.90*k/20 for k in range(21)]], 0.0055, SCHWARZ)
    for x in (1.03, 2.73, -1.82, -2.72):
        w = kurve(breite,x)*0.70
        rohr([(x, -w+2*w*k/30, oben_z(x, -w+2*w*k/30)+0.001) for k in range(31)], 0.0055, SCHWARZ)
    # Lüftungsschlitze vor der Scheibe
    for k in range(14):
        y = -0.55 + k*0.085
        kasten(1.12, y, oben_z(1.12, y)+0.002, 0.10, 0.045, 0.008, SCHWARZ, 0.003)

def front():
    x = V
    # Grill: tiefer schwarzer Kasten mit Chromrahmen und senkrechten Zähnen
    kasten(x+0.004, 0, 0.665, 0.03, 1.12, 0.255, SCHWARZ, 0.004)
    for y in [-0.525 + 0.070*k for k in range(16)]:
        kasten(x+0.026, y, 0.665, 0.028, 0.016, 0.235, CHROM, 0.006, zonen=0.3)
    kasten(x+0.045, 0, 0.665, 0.022, 1.12, 0.022, CHROM, 0.008, zonen=0.3)
    for z in (0.535, 0.795): kasten(x+0.03, 0, z, 0.045, 1.17, 0.030, CHROM, 0.012, zonen=0.4)
    for s in (1,-1):
        kasten(x+0.03, s*0.575, 0.665, 0.045, 0.030, 0.285, CHROM, 0.012, zonen=0.4)
        # zwei runde Scheinwerfer je Seite in einem Chromrahmen
        kasten(x+0.006, s*0.735, 0.665, 0.028, 0.285, 0.200, CHROM, 0.03, zonen=0.35)
        kasten(x+0.022, s*0.735, 0.665, 0.012, 0.255, 0.165, SCHWARZ, 0.02)
        for dy in (-0.062, 0.062):
            c = (x+0.026, s*0.735+dy, 0.665)
            dreh(c, (1,0,0), [(0,0.062),(0.02,0.060),(0.022,0.052),(0.008,0.050)], CHROM, 32)
            dreh(c, (1,0,0), [(0.008,0.050),(0.020,0.035),(0.027,0.0)], LICHT, 32)
        kasten(x-0.004, s*0.73, 0.505, 0.03, 0.22, 0.05, ORANGE, 0.012)
    # Stoßstange: kräftiges Chromband, um die Ecken gezogen
    stange(V+0.10, 0.425, 1)
    kasten(V+0.165, 0.02, 0.425, 0.012, 0.36, 0.11, WEISS, 0.004)
    # Haubenzeichen: flache Raute auf einem Sockel
    z = oben_z(2.66, 0)
    netz('haubenraute', [(2.71,0,z+0.045), (2.66,0,z+0.095), (2.59,0,z+0.045), (2.66,0,z+0.008), (2.66,0.016,z+0.048), (2.66,-0.016,z+0.048)],
         [(0,1,4),(1,2,4),(2,3,4),(3,0,4),(1,0,5),(2,1,5),(3,2,5),(0,3,5)], CHROM, 0.0, 10)
    kasten(2.66, 0, z+0.006, 0.10, 0.035, 0.014, CHROM, 0.004)

def stange(x0, z, r):
    pts = []
    for k in range(-20, 21):
        t = k/20; y = t*1.0
        ab = max(0, abs(t)-0.72)/0.28
        pts.append((x0 - r*(0.20*ab*ab), y if abs(t) < 0.999 else y, z))
    pts = [(pts[0][0]-r*0.16, pts[0][1]+0.012, z)] + pts + [(pts[-1][0]-r*0.16, pts[-1][1]-0.012, z)]
    for dz, rad_ in ((0.0, 0.062), (-0.055, 0.035)):
        rohr([(p[0]-(0.012 if dz else 0)*r, p[1], p[2]+dz) for p in pts], rad_, CHROM, 'stange', 14, zonen=0.45)
    for s in (1,-1):
        kasten(x0+r*0.045, s*0.45, z+0.005, 0.06, 0.07, 0.17, CHROM, 0.028, zonen=0.3)
        kasten(x0+r*0.075, s*0.45, z+0.005, 0.02, 0.04, 0.12, GUMMI, 0.008)

def heck():
    x = H
    kasten(x-0.006, 0, 0.71, 0.028, 1.74, 0.215, CHROM, 0.02, zonen=0.35)
    kasten(x-0.022, 0, 0.71, 0.012, 1.69, 0.175, SCHWARZ, 0.006)
    for s in (1,-1):       # je drei Leuchtenfelder mit Chromstegen
        for k in range(3):
            y = s*(0.33 + 0.19*k + 0.01)
            kasten(x-0.033, y, 0.71, 0.026, 0.175, 0.15, ROT if k != 0 else ROT, 0.018)
            for dz in (-0.038, 0.0, 0.038): kasten(x-0.047, y, 0.71+dz, 0.006, 0.172, 0.007, CHROM, 0.002)
    kasten(x-0.033, 0, 0.71, 0.014, 0.38, 0.13, LACK, 0.01)
    dreh((x-0.043, 0, 0.71), (-1,0,0), [(0,0.05),(0.012,0.046),(0.016,0.0)], CHROM, 24)
    stange(H-0.10, 0.455, -1)
    kasten(H-0.165, 0.0, 0.455, 0.012, 0.36, 0.11, WEISS, 0.004)
    for s in (1,-1):       # Auspuff
        rohr([(-1.9, s*0.62, 0.27), (-2.7, s*0.64, 0.28), (-2.93, s*0.66, 0.29)], 0.048, STAHL, zu=False, zonen=0.8)
        dreh((-2.93, s*0.66, 0.29), (-1,0,0), [(0,0.056),(0.05,0.058),(0.05,0.043),(0,0.043)], CHROM, 24)
        dreh((-2.95, s*0.66, 0.29), (-1,0,0), [(0,0.043),(0.001,0.0)], SCHWARZ, 24)
    # Antenne
    p = (-2.25, -0.80, oben_z(-2.25, 0.80))
    dreh(p, (0,0,1), [(0,0.022),(0.03,0.012)], CHROM, 16); rohr([p, (p[0]-0.14, p[1], p[2]+0.62)], 0.004, CHROM)

def boden():
    kasten(0.0, 0, 0.315, 5.3, 1.30, 0.09, SCHWARZ)
    for a in ACHSEN: rohr([(a, -0.8, RAD), (a, 0.8, RAD)], 0.045, SCHWARZ)
    kasten(H+0.10, 0, 0.60, 0.05, 1.55, 0.40, SCHWARZ); kasten(V-0.12, 0, 0.60, 0.05, 1.55, 0.40, SCHWARZ)

objekt_haut(); kabine(); innen(); fugen_und_leisten(); front(); heck(); boden()
for x in ACHSEN:
    for s in (1,-1): rad(x, s)

# ---------------------------------------------------------------- Bühne
auto = [o for o in SZ.collection.objects]
g = mat('grund', (0.13,0.12,0.11), 0, 0.85)
E = [(-60,-60,0),(60,-60,0),(60,60,0),(-60,60,0)]
me = bpy.data.meshes.new('g'); me.from_pydata(E, [], [(0,1,2,3)]); me.materials.append(g)
SZ.collection.objects.link(bpy.data.objects.new('grund', me))
w = bpy.data.worlds.new('w'); SZ.world = w; w.use_nodes = True; nt = w.node_tree; N = nt.nodes
bg = N['Background']; tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); ramp = N.new('ShaderNodeValToRGB')
nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
el = ramp.color_ramp.elements; el[0].position = -0.0; el[0].color = (0.45,0.33,0.22,1); el[1].position = 0.09; el[1].color = (0.95,0.88,0.78,1)
e = ramp.color_ramp.elements.new(0.6); e.color = (0.34,0.52,0.82,1)
nt.links.new(ramp.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = 0.9
sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 3.4; sun.angle = 0.06; sun.color = (1.0, 0.93, 0.82)
so = bpy.data.objects.new('s', sun); SZ.collection.objects.link(so); so.rotation_euler = (math.radians(52), 0, math.radians(38))
for pos, en, gr in (((4.5,-3.5,3.2), 90, 3.0), ((-4.5,3.0,2.6), 70, 2.5), ((0, 6, 1.6), 50, 5.0)):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = en; l.size = gr
    o = bpy.data.objects.new('a', l); SZ.collection.objects.link(o); o.location = pos
    o.rotation_euler = (Vector((0,0,0.7))-Vector(pos)).to_track_quat('-Z','Y').to_euler()

cam = bpy.data.cameras.new('k'); ko = bpy.data.objects.new('k', cam); SZ.collection.objects.link(ko); SZ.camera = ko
SZ.render.engine = 'CYCLES'; SZ.cycles.device = 'CPU'; SZ.cycles.samples = SAMPLES; SZ.cycles.use_denoising = True
SZ.view_settings.view_transform = 'AgX'; SZ.view_settings.look = 'AgX - Medium High Contrast'; SZ.view_settings.exposure = 0.25
SICHT = {
    'vorn':  ((7.0, 5.2, 2.15), (0.25, -0.15, 0.55), 57, (1400, 800)),
    'seite': ((0.0, 15.0, 1.25), (0.0, 0, 0.66), 90, (1400, 520)),
    'heck':  ((-7.0, 4.9, 2.25), (-0.25, 0, 0.55), 57, (1400, 800)),
    'front': ((11.0, 0.0, 1.25), (0.0, 0, 0.68), 105, (900, 640)),
    'hinten':((-11.0, 0.0, 1.25), (0.0, 0, 0.68), 105, (900, 640)),
    'innen': ((-0.35, 2.9, 2.35), (0.15, 0, 0.75), 55, (1000, 700)),
    'rad':   ((3.1, 3.6, 0.75), (1.68, 0.9, 0.40), 95, (900, 700)),
    'saeule':((-3.6, 4.2, 1.95), (-1.05, 0.6, 1.02), 85, (1200, 700)),
    'avorn': ((3.4, 3.9, 1.75), (0.65, 0.5, 1.05), 85, (1200, 700)),
    'oben':  ((2.2, 6.0, 6.8), (0.0, 0, 0.4), 62, (1400, 800)),
}
for name in ANSICHTEN:
    pos, ziel, brenn, (bw, bh) = SICHT[name]
    ko.location = pos; ko.rotation_euler = (Vector(ziel)-Vector(pos)).to_track_quat('-Z','Y').to_euler(); cam.lens = brenn
    SZ.render.resolution_x = bw; SZ.render.resolution_y = bh; SZ.render.filepath = f'{AUS}/auto-{name}.png'
    bpy.ops.render.render(write_still=True); print('BILD', name, flush=True)
dg = bpy.context.evaluated_depsgraph_get(); tri = 0
for o in auto:
    m_ = o.evaluated_get(dg).to_mesh(); tri += sum(len(p.vertices)-2 for p in m_.polygons)
print('DREIECKE', tri, 'TEILE', len(auto))
