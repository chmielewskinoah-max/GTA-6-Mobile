import numpy as np, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
Z = 10                                   # Bildpunkte je Einheit
def cat(P, n=14):
    P = np.array(P, float); Q = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); A = []
    for i in range(1, len(Q)-2):
        a, b, c, d = Q[i-1:i+3]
        for t in np.linspace(0, 1, n, endpoint=False): A.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    A.append(P[-1]); A = np.array(A); A[:, 2] = np.maximum(A[:, 2], .12); return A
def kurz(x): return x if x < -25 else (-25+(x+25)*.62 if x < 35 else x-22.8)
class Feld:
    def __init__(s, w, h, ox, oy, sk): s.w, s.h, s.ox, s.oy, s.sk = w, h, ox, oy, sk
    def leer(s): return np.zeros((s.h, s.w), np.float32)
    def rohr(s, P, flach=1., n=14, huf=False):
        P = [(kurz(x), y, q) for x, y, q in P]; H = s.leer(); C = cat(P, n)
        # dicht nachsetzen, damit keine Perlen entstehen
        D = [C[0]]
        for a, b in zip(C, C[1:]):
            m = max(1, int(np.ceil(np.hypot(*(b-a)[:2])*s.sk/max(1.2, min(a[2], b[2])*s.sk*.05)))); D += [a+(b-a)*k/m for k in range(1, m+1)]
        for x, y, r in D:
            X, Y, R = (x*s.sk+s.ox), (y*s.sk+s.oy), r*s.sk; x0, x1, y0, y1 = max(0, int(X-R)-1), min(s.w, int(X+R)+2), max(0, int(Y-R)-1), min(s.h, int(Y+R)+2)
            if x0 >= x1 or y0 >= y1: continue
            yy, xx = np.ogrid[y0:y1, x0:x1]; q = R*R-(xx-X)**2-(yy-Y)**2; np.maximum(H[y0:y1, x0:x1], np.sqrt(np.maximum(q, 0))*flach, out=H[y0:y1, x0:x1])
        if huf:                          # flache Sohle
            a, b = np.array(P[-2][:2]), np.array(P[-1][:2]); d = (b-a)/np.hypot(*(b-a)); w = np.radians(huf); d = np.array([d[0]*np.cos(w)-d[1]*np.sin(w), d[0]*np.sin(w)+d[1]*np.cos(w)]); yy, xx = np.mgrid[0:s.h, 0:s.w]; H[((xx-s.ox)/s.sk-b[0])*d[0]+((yy-s.oy)/s.sk-b[1])*d[1] > 0] = 0
        return H
def blur(a, r):
    if r < .3: return a
    from numpy.fft import rfft2, irfft2, fftfreq, rfftfreq
    p = int(r*3)+2; b = np.pad(a, p, mode='edge'); fy, fx = fftfreq(b.shape[0])[:, None], rfftfreq(b.shape[1])[None]; return irfft2(rfft2(b)*np.exp(-2*(np.pi*r)**2*(fx**2+fy**2)), b.shape)[p:-p, p:-p].astype(np.float32)
def pnorm(L, p=5): return sum(np.maximum(h, 0)**p for h in L)**(1/p)
def pferd(F):
    """Höhenfeld des Pferdes: galoppiert nach links"""
    R = lambda *P, f=1., huf=False: F.rohr(P, f, huf=huf)
    rumpf = [R((-41,0,18.5),(-28,3,20.5),(-10,3,19.5),(10,-1,16.5),(28,-4,15.5),(44,-2,18.5),(55,2,14), f=.62)]
    hals = [R((-34,-2,20),(-48,-17,15.5),(-59,-33,11.5),(-66,-47,8.8),(-69,-53,7.6), f=.66)]
    kopf = [R((-68,-55,6.6),(-74,-50,7.6),(-80,-43,6.4),(-87,-34,4.7),(-94,-25.5,3.9),(-97.500,-21.5,3.7), f=.85), R((-74,-48,6.8),(-79,-41,5.2), f=1.05), R((-90,-26,2.6),(-94,-20.5,2.5), f=.9)]
    ohr = [R((-71.5,-59,2.6),(-72.5,-64,2.1),(-75,-70,.3), f=1.2), R((-68.5,-60,2.9),(-68,-65,2.5),(-69.5,-72,.3), f=1.6)]
    vn = [R((-36,-4,13),(-43,9,13),(-49,19,9.5),(-59,26,6.8),(-70,31.5,4.5), f=.85), R((-68,31,4.4),(-73,32.5,4.5),(-80,37,3),(-91,43.5,2.6),(-95.5,46.5,3.3),(-100,51,2.3), f=1.), R((-99,50,2.2),(-102,54,3.2),(-105,58,4.3), f=1., huf=-25)]
    hn = [R((49,-2,18),(47,13,15.5),(44,23,11),(52,33,7.6),(63,41.5,4.9), f=.85), R((61,40,4.6),(66,44,4.7),(71,52,3.1),(78,62,2.7),(81.5,67,3.4),(86.5,70,2.3), f=1.), R((85.5,69.5,2.2),(89.5,71.5,3.1),(94,73.5,4.2), f=1., huf=20)]
    vf = [R((-32,10,11),(-37,22,8.5),(-45,33,5.8),(-51,41,4.3), f=.7), R((-51,40,4.3),(-52,44,4.2),(-46,50,2.8),(-36,55,2.6),(-32,57,3.2),(-27,55,2.2), f=.8), R((-29,56,2.1),(-24.5,53,3),(-18,49.5,4), f=.8, huf=-20)]
    hf = [R((40,8,14),(31,20,11),(30,29,8),(37,39,5),(41,44,4.5), f=.7), R((40,43,4.5),(41,48,4.3),(34,56,2.9),(26,64,2.6),(23,68,3.2),(18,70.5,2.2), f=.8), R((19,70,2.1),(14.5,72.5,3),(8,76,4), f=.8, huf=20)]
    # Muskeln
    musk = [R((-41,2,9),(-46,12,8), f=1.3), R((47,2,12),(50,12,9), f=1.1), R((-24,10,13),(6,9,12), f=.98)]
    nah = pnorm([*rumpf, *hals, *vn[:1], *hn[:1], *musk], 7); nah = pnorm([nah, *vn[1:], *hn[1:]], 9); kopfh = pnorm(kopf+ohr, 9); fern = pnorm([pnorm(vf, 9), pnorm(hf, 9)], 12)
    # Mähne und Schweif aus feinen Strähnen
    rng = np.random.default_rng(4); M = F.leer(); T = F.leer()
    for i in range(46):
        t = (i/45)**.95; x, y = -68+30*t+rng.normal(0, .5), -59+40*t+2.5*np.sin(t*3); l = (31+8*np.sin(i*.55)+rng.normal(0, 4))*(1-.22*t); a = np.radians(-17+24*t+5*np.sin(i*.55)+rng.normal(0, 2.5)); dx, dy = np.cos(a), np.sin(a); w = 1.75+rng.normal(0, .25); s = 4.5+1.5*np.sin(i*.55)
        M = np.maximum(M, F.rohr([(x-2, y+2.5, .5), (x+l*.10*dx, y+l*.10*dy-s*.55, w), (x+l*.35*dx, y+l*.35*dy-s*.75, w*1.05), (x+l*.68*dx, y+l*.68*dy+s*.3, w*.75), (x+l*dx, y+l*dy-s*.3, .12)], 1.3+.25*rng.random(), 10))
    for i in range(34):
        t = i/33; l = 47+7*np.sin(i*.8)+rng.normal(0, 4)-14*abs(t-.4); a = np.radians(-33+50*t+rng.normal(0, 2)); x, y = 66, -7+4*t; w = 1.8+rng.normal(0, .25); k = 9*(1-t)
        T = np.maximum(T, F.rohr([(x-5, y+2, 1.8), (x+l*.25*np.cos(a), y+l*.25*np.sin(a)-k*.7, w), (x+l*.62*np.cos(a), y+l*.62*np.sin(a)+2, w), (x+l*.86*np.cos(a), y+l*.86*np.sin(a)+4.5, w*.6), (x+l, y+l*np.sin(a)*1.05+3+1.5*np.sin(i*.8), .12)], 1.3+.25*rng.random(), 10))
    k = F.sk; H = F.leer(); fern = blur(fern, .35*k)*(fern > 0)
    tief = {'fern': 0., 'T': 2*k, 'nah': 4*k, 'M': 9*k, 'kopf': 9*k}
    def drauf(H, h, off, kante=.9): m = h > 0; return np.where(m, h+off*np.minimum(1, h/(kante*k)), H)
    nah = blur(nah, .7*k)*(blur((nah > 0).astype(np.float32), .7*k) > .5)
    H = drauf(H, fern, .6*k); H = drauf(H, T, 2*k); H = drauf(H, nah, 4*k); H = drauf(H, M, 8*k); H = drauf(H, blur(kopfh, .3*k)*(kopfh > 0), 8*k)
    # Auge, Nüster, Maul, Ganasche und Muskelfurchen eingraviert
    G = F.leer()
    for P, d in (([(-77.5,-49.5,1.1),(-79.8,-48,1.35),(-81.5,-46.6,.9)], 1.6), ([(-95.8,-25.6,.8),(-96.6,-24,1)], 1.4), ([(-97.5,-19.5,.5),(-94,-20.8,.6),(-90.5,-23,.3)], 1.2), ([(-70,-43,.3),(-73,-39.5,.7),(-78,-37.5,.3)], 1.)): G = np.maximum(G, F.rohr([(x, y, r) for x, y, r in P], d*1.4))
    W = F.leer()
    for P, d in (([(-52,-6,.3),(-56,4,2),(-55,14,.3)], .45), ([(35,6,.3),(30,16,2.2),(33,26,.3)], .45), ([(-27,-10,.3),(-30,4,2.4),(-37,17,.3)], .5), ([(57,12,.3),(56,22,1.6),(52,31,.3)], .4), ([(-48,-30,.2),(-44,-14,1.8),(-47,0,.2)], .4), ([(50,8,.3),(47,18,1.8),(49,28,.3)], .3)): W = np.maximum(W, F.rohr([(x, y, r) for x, y, r in P], d*2.2))
    W = blur(W, 1.1*k)*(1-blur((np.maximum(M, kopfh) > 0).astype(np.float32), .5*k))
    G = blur(G, .22*k); return np.maximum(H-G*1.2-W, 0)*(H > 0), H > 0
def licht(H, staerke=1.):
    gy, gx = np.gradient(H); n = np.stack([-gx*staerke, -gy*staerke, np.ones_like(H)], -1); return n/np.linalg.norm(n, axis=-1, keepdims=True)
GOLD = np.array([[.0,.10,.045,.012],[.25,.34,.19,.05],[.5,.71,.46,.15],[.72,.93,.70,.32],[.88,1.,.87,.56],[1.,1.,.97,.86]]); SILBER = np.array([[.0,.05,.055,.065],[.25,.24,.26,.29],[.5,.55,.58,.62],[.75,.84,.86,.89],[1.,1.,1.,1.]])
def metall(n, ton=GOLD, ao=None):
    L = np.array([-.42, -.62, .66]); L /= np.linalg.norm(L); L2 = np.array([.7, .35, .45]); L2 /= np.linalg.norm(L2); d = np.clip(n@L, 0, 1); d2 = np.clip(n@L2, 0, 1); r = 2*n[..., 2:]*n-np.array([0, 0, 1]); hor = np.exp(-((r[..., 1]+.18)/.16)**2); sp = np.clip(r@L, 0, 1)**22
    v = .06+.66*d**1.35+.15*d2+.16*hor+.5*sp
    if ao is not None: v = v*ao
    v = np.clip(v, 0, 1); return np.stack([np.interp(v, ton[:, 0], ton[:, i]) for i in (1, 2, 3)], -1)
