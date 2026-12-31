# Heckflügel des Orvanti Zaffiro als echte Körper: Ein lackierter Rücken läuft von der Dachhutze in einer Linie nach hinten,
# wird dort breit wie ein Rochen und geht in das Flügelblatt über. Dicke Profile, runde Nase, breite Abrisskante mit Lichtband.
# bau(nr, T, M): T = Haut des Autos, M = Werkstoffe {lack, carbon, klavier, licht, bronze}
from kit import *
NAMEN = {1: 'Kreuz', 2: 'Schwinge', 3: 'Bürzel', 4: 'Ringflügel'}
XA = -0.42                                                             # hier beginnt der Rücken, noch unter der Dachhutze
reihe = lambda a, b, n: [a+(b-a)*k/n for k in range(n+1)]

def ruecken(T, M, Zk, xe, licht=True, kante=4, dicker=0):
    """schmaler Grat mit ausgerundetem Fuß, Oberkante Zk(x), Ende bei xe; kante: je höher, desto eckiger die Oberkante"""
    X = reihe(XA, xe, 70); V = [0, .02, .05, .09, .14, .21, .30, .42, .56, .70, .82, .91, .95, .975, .99, 1.0]; E = []
    for x in X:
        b = kurve([(-2.3,.019),(-1.7,.024),(-1.15,.036),(-0.7,.058),(-0.4,.066)], x)+dicker*glatt(-1.0, -1.8, x); zo = Zk(x); H = zo-T.oben(x, 0)[2]; R = []
        for v in V: y = b*math.sqrt(1-v**kante)+0.034*max(0, 1-v*H/0.055)**2.6; zb = T.oben(x, y)[2]-0.006*(v == 0); R.append((x, y, zb+(zo-zb)*v))
        E += R+[(x_, -y, z) for x_, y, z in R[-2::-1]]
    k = 2*len(V)-1; netz('ruecken', E, [(i*k+j, i*k+j+1, i*k+k+j+1, i*k+k+j) for i in range(len(X)-1) for j in range(k-1)]+[tuple(range((len(X)-1)*k, len(X)*k))], M['lack'], 50)
    if licht: z0 = T.oben(xe, 0)[2]; z1 = Zk(xe); rohr([(xe-0.003, 0, z0+(z1-z0)*t) for t in reihe(0.18, 0.60, 6)], 0.0075, M['licht'], 'bremslicht')

def weg_teilen(P, dicht=(0, .008, .016, .022, .028, .035, .044, .055, .068, .084, .103, .126, .153, .185, .222, .265, .315, .37, .43), schritt=0.016):
    """Bauchlinie rechts ab der Mitte -> [(Weglänge, Anteil, y, z, ny, nz)], in der Mitte eng geteilt"""
    L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1]+math.dist(a, b))
    S = [d for d in dicht if d < L[-1]]; n = max(1, round((L[-1]-S[-1])/schritt)); S += [S[-1]+(L[-1]-S[-1])*k/n for k in range(1, n+1)]; aus = []
    def bei(s):
        s = max(0, min(L[-1], s)); i = max(0, min(len(P)-2, next((k for k, l in enumerate(L) if l > s), len(P)-1)-1)); t = (s-L[i])/max(1e-9, L[i+1]-L[i]); return Vector((P[i][0]+(P[i+1][0]-P[i][0])*t, P[i][1]+(P[i+1][1]-P[i][1])*t))
    for s in S:
        p = bei(s); d = (bei(s+0.012)-bei(s-0.012)).normalized() if s > 0 else Vector((1, 0)); aus.append((s, s/L[-1], p.x, p.y, -d.y, d.x))
    return aus

def blatt(M, P, xv, tiefe, dick, an, Zk=None, zug=0.62, licht=0.62, ring=False, oben='lack', unten='carbon', N=30, breite=0.34):
    """Flügelblatt entlang der Bauchlinie P (nur rechte Hälfte, wird gespiegelt). xv, tiefe, dick, an sind Funktionen des Weganteils.
    Mit Zk läuft die Nase in der Mitte weit nach vorn auf den Rücken; ring schließt die Bauchlinie oben in der Mitte."""
    ST = weg_teilen(P); voll = [(s, -1) for s in ST[:0:-1]]+[(s, 1) for s in ST]; voll = voll[1:] if ring else voll; E = []; RG = []
    for (s, u, y, z, ny, nz), seite_ in voll:
        x0, c, d0, a_ = xv(u), tiefe(u), dick(u), an(u); f = (1-min(1, max(0, (s-0.016)/0.44)))**3.5 if Zk else 0; xl = x0+zug*f; L = xl-(x0-c); w = (1-glatt(0.016, breite, s)) if Zk else 0; O = []; U_ = []
        for k in range(N+1):
            di = L*(k/N)**1.75; x = xl-di; tl = (x0-x)/c; e = math.sqrt(max(0, 1-(1-min(1, di/min(0.115, 0.45*L)))**2)); kam = a_*max(0, tl)**2
            off = kam*(1-w)+((Zk(x)-z) if tl < 0 else kam)*w; th = d0*e*(1-0.60*glatt(0.25, 1, tl)); o = off-0.32*d0*(1-e); O.append((x, o)); U_.append((x, o-th))
        (xt, ot), ut = O[-1], U_[-1][1]; h = ot-ut; O[-1] = (xt+0.004, ot-0.0002); U_[-1] = (xt+0.003, ut)
        kante = [(xt, ot-0.0035), (xt, ot-0.20*h), (xt+0.013, ot-0.26*h), (xt+0.013, ut+0.26*h), (xt, ut+0.20*h), (xt, ut+0.002)]
        R = O+kante+U_[::-1][:-1]; RG.append((s, y)); E += [(x, seite_*(y+ny*o), z+nz*o) for x, o in R]
    k = len(O)+6+N; n = len(RG); F = {}; paare = [(i, i+1) for i in range(n-1)]+([(n-1, 0)] if ring else [])
    for i, i2 in paare:
        for j in range(k):
            j2 = (j+1) % k; m = oben if j < N+1 or j >= k-4 else 'klavier' if j < N+6 else unten
            if j == N+3 and RG[i][0] < licht and RG[i2][0] < licht and (not ring or True): m = 'licht'
            F.setdefault(m, []).append((i*k+j, i*k+j2, i2*k+j2, i2*k+j))
    if not ring: F[oben] += [tuple(range(k)), tuple(range((n-1)*k, n*k))]
    for m, f in F.items(): netz('fluegel_'+m, E, f, M[m], 42)

def stuetze(M, y, xm, tief, zu, zo, dick=0.026, schraeg=0.0, m='carbon', xo=0.0):
    """strömungsgünstige Stütze, oben und unten ausgerundet"""
    n = 24
    for s in (1, -1):
        E = []
        for v in reihe(0, 1, 18):
            g = 1+0.75*(1-v)**5+0.55*v**7; c = tief*g; d = dick*(1+1.5*(1-v)**7+1.3*v**9)
            for k in range(n): w = 2*math.pi*k/n; t = (1-math.cos(w))/2; E.append((xm+xo*v+c*(0.5-t), s*(y+schraeg*v+math.copysign(1, math.sin(w))*d*0.5*(2.6*math.sqrt(t)*(1-t)+0.10*t)), zu+(zo-zu)*v))
        netz('stuetze', E, [(i*n+k, i*n+(k+1) % n, i*n+n+(k+1) % n, i*n+n+k) for i in range(18) for k in range(n)]+[tuple(range(n)), tuple(range(18*n, 19*n))], M[m], 45)

def linie(p, x0, z0, an, c):
    """Oberkante des Rückens: Punkte p bis zur Flügelnase x0, danach die Wölbung des Blatts"""
    p = sorted(p+[(x0, z0)]); return lambda x: kurve(p, x) if x > x0 else z0+an*min(1, (x0-x)/c)**2
GRAT = [(-0.42,1.118),(-0.80,1.082),(-1.10,1.052),(-1.40,1.024),(-1.70,1.001)]

def kreuz(T, M):          # 1: gerader Querflügel von Kotflügel zu Kotflügel, die Rückenfinne läuft höher durch: Licht als Kreuz
    x0, z0, tief, an, xe, zt = -1.815, 0.890, 0.345, 0.024, -2.172, 1.004; ye, R, w1 = 0.800, 0.075, math.radians(74)
    Zk = lambda x: kurve([(xe,zt),(-1.75,1.020),(-1.40,1.038),(-1.10,1.059),(-0.80,1.084),(-0.42,1.118)], x); ruecken(T, M, Zk, xe, False, 9, 0.0035)
    P = [(y, z0) for y in reihe(0, ye, 80)]+[(ye+R*math.sin(w), z0-R+R*math.cos(w)) for w in reihe(0.05, w1, 24)]; q = P[-1]; P += [(q[0]+math.cos(w1)*l, q[1]-math.sin(w1)*l) for l in reihe(0.01, 0.075, 6)]
    ges = sum(math.dist(a, b) for a, b in zip(P, P[1:])); g = lambda u: (min(1, u*ges/0.88))**2.2
    xv = lambda u: x0+0.055*g(u); t_ = lambda u: tief-0.020*g(u); dk = lambda u: 0.054+0.004*g(u); blatt(M, P, xv, t_, dk, lambda u: an*(1-glatt(0.80, 0.93, u)), licht=0.60)
    oben = lambda x: z0+an*max(0, (x0-x)/tief)**2-0.32*dk(0)*(1-math.sqrt(max(0, 1-(1-min(1, max(0, x0-x)/0.115))**2)))     # Oberseite des Blatts in der Mitte
    for s_ in (1, -1):                                                 # Hohlkehle zwischen Finne und Blatt
        E = []; m = 9; n = 26
        for k in range(n+1):
            x = x0-0.012-(tief-0.014)*k/n; r = 0.030*glatt(0, 0.35, k/n)+0.002; b = kurve([(-2.3,.019),(-1.7,.024),(-1.15,.036)], x)+0.0020
            for j_ in range(m): a = math.pi/2*j_/(m-1); E.append((x, s_*(b+r-r*math.cos(a)), oben(x)+0.0006+r-r*math.sin(a)))
        netz('hohlkehle', E, [(k*m+j_, k*m+j_+1, k*m+m+j_+1, k*m+m+j_) for k in range(n) for j_ in range(m-1)], M['lack'], 60)
    za = T.oben(xe+0.02, 0)[2]; unten = za+0.030                       # senkrechtes Lichtband, bündig in einem schwarzen Rahmen
    for b, a, e, dx, m_, n_ in ((0.0125, unten-0.007, zt-0.012, 0.0015, 'klavier', 'lichtrahmen'), (0.0070, unten, zt-0.019, 0.0040, 'licht', 'bremslicht')):
        Q = [(xe-d, y, z) for d in (0, dx) for y, z in ((-b,a),(b,a),(b,e),(-b,e))]; netz(n_, Q, [(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], M[m_], 20)
def schwinge(T, M):       # 2: freie, außen hochgezogene Schwingen auf zwei Stützen
    x0, z0 = -1.905, 0.978; Zk = linie([(x, z-0.006) for x, z in GRAT], x0, z0, 0.022, 0.32); R = 0.115; ye = 0.735; P = [(y, z0+0.016*(y/ye)**2) for y in reihe(0, ye, 60)]; ze = P[-1][1]
    P += [(ye+R*math.sin(w), ze+R*(1-math.cos(w))) for w in reihe(0.04, 1.22, 30)]; e = (math.cos(1.22), math.sin(1.22)); q = P[-1]; P += [(q[0]+e[0]*l, q[1]+e[1]*l) for l in reihe(0.01, 0.075, 6)]
    g = lambda u: glatt(0.35, 1.0, u); ruecken(T, M, lambda x: Zk(x)-0.0015, -2.13)
    blatt(M, P, lambda u: x0-0.085*g(u), lambda u: 0.320-0.115*g(u), lambda u: 0.052-0.024*g(u), lambda u: 0.022*(1-g(u)), Zk, licht=0.66); stuetze(M, 0.560, -2.045, 0.150, T.oben(-2.04, 0.56)[2]-0.012, 0.962, schraeg=0.02, xo=-0.02)
def ring(T, M):           # 4: geschlossener Ring aus zwei Blättern
    x0, z0, h, r, ye = -1.880, 0.945, 0.125, 0.0625, 0.775; Zk = linie([(x, z-0.012-0.022*glatt(-1.0, -1.7, x)) for x, z in GRAT], x0, z0, 0.016, 0.27)
    P = [(y, z0) for y in reihe(0, ye, 60)]+[(ye+r*math.sin(w), z0+r-r*math.cos(w)) for w in reihe(0.05, math.pi-0.05, 40)]+[(y, z0+h) for y in reihe(ye, 0, 60)]
    g = lambda u: glatt(0.42, 0.60, u); ruecken(T, M, lambda x: Zk(x)-0.0015, -2.10)
    blatt(M, P, lambda u: x0-0.085*g(u), lambda u: 0.285-0.050*g(u), lambda u: 0.044-0.016*g(u), lambda u: 0.016-0.034*g(u), Zk, licht=0.0, ring=True); stuetze(M, 0.520, -2.010, 0.150, T.oben(-2.01, 0.52)[2]-0.012, 0.930)
def buerzel(T, M):        # 3: Heckdeckel wächst zu einer hohen Abrisskante, darunter Carbon mit Lamellen
    Zk = lambda x: kurve([(-2.25,0.862),(-2.02,0.884),(-1.60,0.952),(-1.30,1.008),(-1.10,1.040),(-0.80,1.080),(-0.42,1.118)], x); ruecken(T, M, Zk, -2.12, False); N = 34; hs = 0.026
    Y = [0,.01,.02,.03,.04,.055,.07,.09,.11]+reihe(.13, .90, 50)+[.908,.916,.924]; xk = lambda y: -2.205+0.115*(y/0.9)**4; zl = lambda y: 0.893+0.016*(y/0.9)**2; E = []; voll = [(y, -1) for y in Y[:0:-1]]+[(y, 1) for y in Y]
    for y, s in voll:
        aus = 1-glatt(0.80, 0.918, y); xa = -1.52-0.20*glatt(0.3, 0.8, y); xl = xk(y)-0.050*aus; R = []
        for k in range(N+1):
            t = k/N; x = xa+(xl-xa)*t; zb = T.oben(max(x, xk(y)+0.075), y)[2]; g = (t**1.9*(1.55-0.55*t))*aus; R.append((x, y, zb+(zl(y)-zb)*g+0.0012*min(1, t*8)))
        z = R[-1][2]; h = 0.004+hs*aus; zr = T.oben(xk(y)+0.075, y)[2]-0.022
        R[-1] = (xl+0.004, y, z); R += [(xl, y, z-0.004*aus-.0005), (xl, y, z-0.22*h), (xl+0.012*aus, y, z-0.28*h), (xl+0.012*aus, y, z-0.74*h), (xl, y, z-0.80*h), (xl+0.002, y, z-h), (xl+0.030, y, z-h-0.006), (xk(y)+0.016, y, min(z-h-0.010, zr+0.55*(z-h-zr))), (xk(y)+0.020, y, min(zr, z-h-0.012))]
        E += [(a, s*b, c) for a, b, c in R]
    k = N+10; n = len(voll); F = {}
    for i in range(n-1):
        for j in range(k-1): m = 'lack' if j <= N else 'carbon' if j >= N+6 else 'licht' if j == N+3 and max(voll[i][0], voll[i+1][0]) < 0.70 else 'klavier'; F.setdefault(m, []).append((i*k+j, i*k+j+1, i*k+k+j+1, i*k+k+j))
    for m, f in F.items(): netz('buerzel_'+m, E, f, M[m], 45)
    for y0, y1 in ((0.075, 0.44),):                                    # Lamellen über den beiden Auslässen
        for t in (0.30, 0.62):
            for s in (1, -1):
                Q = []
                for y in reihe(y0, y1, 14): zr = T.oben(xk(y)+0.075, y)[2]-0.022; zo = zl(y)-hs-0.010; z = zr+(zo-zr)*t; f = math.sin(math.pi*(y-y0)/(y1-y0))**0.3; Q += [(xk(y)+dx, s*y, z+dz) for dx, dz in ((0.030,0.006),(-0.022*f+0.012,0.001),(-0.022*f+0.012,-0.004),(0.030,-0.004))]
                netz('lamelle', Q, [(i*4+j, i*4+(j+1) % 4, i*4+4+(j+1) % 4, i*4+4+j) for i in range(14) for j in range(4)]+[(0,1,2,3), (56,57,58,59)], M['klavier'], 30)

def bau(nr, T, M): (kreuz, schwinge, buerzel, ring)[nr-1](T, M)
