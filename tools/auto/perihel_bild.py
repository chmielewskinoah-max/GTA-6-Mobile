# Großes Bild des Perihel-Wappens (Vorlage für perihel_wappen.py); braucht Cinzel als cinzel700.ttf im Arbeitsordner
import sys; from perihel_relief import *; from scipy.ndimage import distance_transform_edt as edt
from scipy.spatial import cKDTree
from concurrent.futures import ProcessPoolExecutor
SK = 11; W, HO = 1720, 2200; OX, OY = 860, 1010       # Einheiten wie im SVG
def bez(p, n=400): t = np.linspace(0, 1, n)[:, None]; a, b, c, d = map(np.array, p); return (1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d
SCH = np.vstack([[(-70,-86),(70,-86)], bez([(70,2),(70,52),(34,80),(0,98)]), bez([(0,98),(-34,80),(-70,52),(-70,2)])])
yy, xx = np.mgrid[0:HO, 0:W].astype(np.float32); X, Y = (xx-OX)/SK, (yy-OY)/SK
def maske(P): im = Image.new('L', (W, HO)); ImageDraw.Draw(im).polygon([(x*SK+OX, y*SK+OY) for x, y in P], fill=255); return np.asarray(im) > 0
def text(t, font, gr, y, sperr=0):
    f = ImageFont.truetype(font, int(gr*SK)); im = Image.new('L', (W, HO)); d = ImageDraw.Draw(im); br = [d.textlength(c, f) for c in t]; ges = sum(br)+sperr*SK*(len(t)-1); x = OX-ges/2
    for c, b in zip(t, br): d.text((x, y*SK+OY), c, font=f, fill=255, anchor='ls'); x += b+sperr*SK
    return np.asarray(im, np.float32)/255
def rund(m, b, h):                       # Wulst mit Breite b, Höhe h
    d = np.minimum(edt(m)/(b*SK), 1); return np.sqrt(1-(1-d)**2)*h*SK
def misch(B, c, a): return B*(1-a[..., None])+c*a[..., None]
def bauen(v):
    Dv = {1: ((.56,.025,.07),(.21,.0,.028), GOLD, GOLD, 'c'), 2: ((.56,.025,.07),(.21,.0,.028), GOLD, SILBER, 'c'), 3: ((.50,.02,.06),(.17,.0,.022), GOLD, GOLD, 'm')}[v]
    S = maske(SCH); D = edt(S).astype(np.float32)/SK; nb = S & (D < 9); P0 = np.vstack([SCH, SCH[:1]]); dicht = np.vstack([np.linspace(a, b, max(2, int(np.hypot(*(b-a))*60))) for a, b in zip(P0, P0[1:])]); D[nb] = cKDTree(dicht).query(np.stack([X[nb], Y[nb]], 1))[0]; aussen = S & (D < 3.1); steg = (D > 4.4) & (D < 5.1); feld = D >= 3.1
    band = feld & (Y < -47) if v != 3 else np.zeros_like(S)
    # Email: tiefes Rot mit feiner Strahlengravur vom Sonnenpunkt aus
    cx, cy = (0, 12); a = np.arctan2(Y-cy, X-cx); ra = np.hypot(X-cx, Y-cy); g = np.clip(ra/92, 0, 1)[..., None]; B = np.array(Dv[0])*(1-g)+np.array(Dv[1])*g
    wel = np.cos(a*90)*np.clip(ra/40, 0, 1); B = B*(1+.17*wel[..., None]); B = B*(1+.10*np.cos(ra*2*np.pi/2.4)*np.clip(1.2-ra/70, 0, 1))[..., None]
    glanz = np.clip(1-((X+38)**2/75**2+(Y+52)**2/70**2), 0, 1)**1.5*.10; B = B+glanz[..., None]*np.array([1, .55, .5])
    if v != 3:
        s = np.clip((Y+84)/37, 0, 1)[..., None]; BB = np.array([.085,.08,.085])*(1-s)+np.array([.018,.016,.02])*s; B = np.where(band[..., None], BB, B)
    B = B*np.clip(.35+(D[..., None]-3.1)/5, .35, 1)            # Schatten am Rahmen
    # Metallteile
    H = np.where(aussen, np.sqrt(np.clip(1-((D-1.55)/1.55)**2, 0, 1))*1.7*SK, 0); H = np.maximum(H, np.where(steg & S, .8*SK*np.sqrt(np.clip(1-((D-4.75)/.36)**2, 0, 1)), 0))
    if v != 3: l = np.abs(Y+47); H = np.maximum(H, np.where((l < 1.0) & (D > 3), np.sqrt(np.clip(1-l**2, 0, 1))*1.2*SK, 0))
    font = {'c': 'cinzel700.ttf', 'm': 'cinzel600.ttf'}[Dv[4]]
    t = text('PERIHEL', font, 21.5 if v != 3 else 16.5, -58.5 if v != 3 else -62, 1.2 if v != 3 else 2.6); H = np.maximum(H, rund(t > .5, .9, .9))
    # Komet: feiner Bogen mit Stern unter dem Pferd (1, 2) oder darüber (3)
    F = Feld(W, HO, OX, OY, SK)
    if v == 3: bog = [([(-19,-46,.75),(5,-49.5,.55),(28,-49.5,.35),(47,-46,.05)], 1), ([(-19,-46,.6),(4,-46.5,.4),(24,-45.5,.05)], 1)]; st = (-21,-46, 5.2)
    else: bog = [([(-6.5,73.5,.75),(6,69,.55),(18,62,.4),(31,51,.05)], 1), ([(-6.5,73.5,.6),(4,71.5,.4),(15,66.5,.05)], 1), ([(-6.5,73.5,.6),(1,68.5,.4),(10,62.5,.05)], 1)]; st = (-8,74, 5.6)
    for P, f in bog: H = np.maximum(H, np.where(X > -99, fr(F, P), 0))
    dx, dy = np.abs(X-st[0]), np.abs(Y-st[1]); ste = np.clip(1-(np.sqrt(dx/st[2])+np.sqrt(dy/st[2])), 0, 1); H = np.maximum(H, ste**.5*(ste > 0)*1.7*SK)
    q = np.maximum(np.abs(dx), np.abs(dy))
    # Pferd: groß, Schweif und Vorderhuf bleiben im Rahmen
    sk = {1: .55, 2: .55, 3: .55}[v]*SK; w = np.radians(-7); f0 = Feld(2000, 1500, 1050, 740, 9.6); Hp, _ = pferd(f0); im = Image.fromarray(Hp*sk/9.6).rotate(7, Image.BICUBIC, expand=True); n = (int(im.width*sk/9.6), int(im.height*sk/9.6)); P = np.asarray(im.resize(n, Image.LANCZOS)); ys, xs = np.nonzero(P > .5); P = P[ys.min():ys.max()+1, xs.min():xs.max()+1]
    zy = {1: 5.5, 2: 7, 3: 7.5}[v]; x0 = int(OX+{1: 1.6, 2: 2, 3: 2}[v]*SK-P.shape[1]/2); y0 = int(OY+zy*SK-P.shape[0]/2); print(v, 'Pferd', P.shape[1]/SK, P.shape[0]/SK); Pf = np.zeros_like(H); Pf[y0:y0+P.shape[0], x0:x0+P.shape[1]] = np.maximum(P, 0)
    mp = blur((Pf > .5).astype(np.float32), .7); mm = blur((H > .05).astype(np.float32), .7)
    # weiche Schlagschatten auf dem Email
    for m, st_, vs, ab in ((mm, 5, 5, .5), (mp, 11, 13, .62)): B = B*(1-ab*np.roll(blur(m, st_), (vs, int(vs*.7)), (0, 1)))[..., None]
    c = metall(licht(blur(H, 1.1), 1.), Dv[2]); B = misch(B, c, mm)
    ao = np.clip(1-.55*np.clip((blur(Pf, 14)-Pf)/24, 0, 1), .3, 1); c = metall(licht(blur(Pf, 1.3), 1.1), Dv[3], ao); B = misch(B, c, mp)
    al = blur(S.astype(np.float32), .8); Image.fromarray((np.dstack([np.clip(B, 0, 1), al])*255).astype(np.uint8), 'RGBA').save(f'wappen{v}.png')
def fr(F, P):
    import perihel_relief as relief; k = relief.kurz; relief.kurz = lambda x: x
    try: return F.rohr(P, 1.3)
    finally: relief.kurz = k
if __name__ == '__main__':
    with ProcessPoolExecutor(3) as ex: list(ex.map(bauen, (1,)))
