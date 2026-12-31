# Zeichnet US-Kennzeichen (2:1, erfundener Staat "Solmara") als Bilder: Farbe, Höhe (Prägung) und Metall/Rauheit.
# Aufruf: python kennzeichen.py <ausgabeordner> <schriftordner> [nummern]     Schriften (OFL): npm i @fontsource/yellowtail @fontsource/oswald (pip: pillow, brotli), Ordner = node_modules/@fontsource
# Die Zeichen der Nummer sind eine eigene Prägeschrift (ZEICHEN): Linien mit gleicher Breite, Ecken einzeln gerundet.
import sys, math, os, io
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union
B, H, SS = 1200, 600, 2                                    # Bildgröße, Überabtastung
T = 0.125; L, R, U, O, M, C = T/2, 0.5-T/2, T/2, 1-T/2, 0.5, 0.25; K = 0.17
# Zeichen: (Breite, [[(x, y, Eckenradius), …], …])
q = lambda *p: [(*a, 0) if len(a) == 2 else a for a in p]
ZEICHEN = {
 'A': (.56, [q((.05,0),(.28,1.02),(.51,0)), q((.13,.27),(.43,.27))]), 'B': (.5, [q((L,U),(L,O),(R-.015,O,K-.02),(R-.015,.52,K-.05),(L,.52)), q((L,.52),(R,.52,K-.02),(R,U,K),(L,U),(L,.52))]),
 'C': (.5, [q((R,.31),(R,U,K),(L,U,K),(L,O,K),(R,O,K),(R,.69))]), 'D': (.5, [q((L,M),(L,O),(R,O,K+.03),(R,U,K+.03),(L,U),(L,M))]),
 'E': (.47, [q((.46,O),(L,O),(L,U),(.46,U)), q((L,.52),(.40,.52))]), 'F': (.46, [q((.46,O),(L,O),(L,0)), q((L,.5),(.39,.5))]),
 'G': (.5, [q((R,.70),(R,O,K),(L,O,K),(L,U,K),(R,U,K),(R,.47),(.25,.47))]), 'H': (.5, [q((L,0),(L,1)), q((R,0),(R,1)), q((L,.52),(R,.52))]),
 'I': (.3, [q((.15,0),(.15,1)), q((.02,U),(.28,U)), q((.02,O),(.28,O))]), 'J': (.48, [q((L,.31),(L,U,K),(R-.02,U,K),(R-.02,1))]),
 'K': (.52, [q((L,0),(L,1)), q((.47,1.02),(L+.02,.40)), q((.20,.58),(.48,-.02))]), 'L': (.45, [q((L,1),(L,U),(.45,U))]),
 'M': (.62, [q((L,0),(L,.96),(.31,.36),(.62-L,.96),(.62-L,0))]), 'N': (.52, [q((L,0),(L,.93),(.52-L,.07),(.52-L,1))]),
 'O': (.5, [q((L,M),(L,O,K),(R,O,K),(R,U,K),(L,U,K),(L,M))]), 'P': (.49, [q((L,0),(L,O),(R,O,K),(R,.44,K),(L,.44))]),
 'Q': (.5, [q((L,M),(L,O,K),(R,O,K),(R,U,K),(L,U,K),(L,M)), q((.27,.26),(.49,-.03))]), 'R': (.51, [q((L,0),(L,O),(R,O,K),(R,.46,K),(L,.46)), q((.25,.46),(.45,-.01))]),
 'S': (.5, [q((R,.72),(R,O,K),(L,O,K),(L,.52,K),(R,.52,K),(R,U,K),(L,U,K),(L,.29))]), 'T': (.5, [q((.25,0),(.25,1)), q((0,O),(.5,O))]),
 'U': (.5, [q((L,1),(L,U,K),(R,U,K),(R,1))]), 'V': (.54, [q((.05,1),(.27,.0),(.49,1))]), 'W': (.68, [q((.05,1),(.18,.04),(.34,.74),(.50,.04),(.63,1))]),
 'X': (.54, [q((.05,0),(.49,1)), q((.05,1),(.49,0))]), 'Y': (.54, [q((.05,1),(.27,.45),(.49,1)), q((.27,.47),(.27,0))]), 'Z': (.49, [q((.02,O),(.42,O),(.07,U),(.48,U))]),
 '1': (.34, [q((.03,.80),(.20,.965),(.20,0))]), '2': (.5, [q((L,.70),(L,O,K),(R,O,K),(R,.58,.12),(L+.02,U),(.5,U))]),
 '3': (.5, [q((L,.72),(L,O,K),(R,O,K),(R,.52,K-.03),(.18,.52)), q((.18,.52),(R,.52,K-.03),(R,U,K),(L,U,K),(L,.28))]), '4': (.52, [q((.36,0),(.36,.96),(.07,.27),(.52,.27))]),
 '5': (.5, [q((.47,O),(L+.01,O),(L+.01,.57),(R,.57,K),(R,U,K),(L,U,K),(L,.27))]), '6': (.5, [q((R,.72),(R,O,K),(L,O,K),(L,U,K),(R,U,K),(R,.56,K),(L,.56))]),
 '7': (.48, [q((.01,O),(.41,O),(.17,0))]), '8': (.5, [q((L+.015,.7),(L+.015,O,K),(R-.015,O,K),(R-.015,.52,K-.04),(L+.015,.52,K-.04),(L+.015,.7)), q((L,.3),(L,.52,K-.02),(R,.52,K-.02),(R,U,K),(L,U,K),(L,.3))]),
 '9': (.5, [q((L,.28),(L,U,K),(R,U,K),(R,O,K),(L,O,K),(L,.44,K),(R,.44))]), '-': (.3, [q((.05,.5),(.25,.5))]), ' ': (.24, []),
 '*': (.34, None)}
ZEICHEN['0'] = ZEICHEN['O']
def rund(P):
    """Linienzug mit einzeln gerundeten Ecken"""
    a = [P[0][:2]]
    for (x0, y0, _), (x, y, r), (x2, y2, _) in zip(P, P[1:], P[2:]):
        if not r: a.append((x, y)); continue
        d0 = math.hypot(x0-x, y0-y); d2 = math.hypot(x2-x, y2-y); r = min(r, d0*.98, d2*.98); p = (x+(x0-x)/d0*r, y+(y0-y)/d0*r); s = (x+(x2-x)/d2*r, y+(y2-y)/d2*r)
        # Viertelkreis zwischen p und s (rechte Winkel), sonst Bogen über die Ecke
        for i in range(11): t = i/10; w = .7071; n = (1-t)**2+2*w*t*(1-t)+t*t; a.append((((1-t)**2*p[0]+2*w*t*(1-t)*x+t*t*s[0])/n, ((1-t)**2*p[1]+2*w*t*(1-t)*y+t*t*s[1])/n))
    return a+[P[-1][:2]]
def stern(x, y, r): return Polygon([(x+math.sin(i*math.pi/5)*(r if i % 2 == 0 else r*.42), y+math.cos(i*math.pi/5)*(r if i % 2 == 0 else r*.42)) for i in range(10)])
def umriss(z):
    b, S = ZEICHEN[z]
    if S is None: return b, stern(b/2, .5, .17)
    if not S: return b, Polygon()
    F = []
    for s in S:
        p = rund(s); zu = p[0] == p[-1]; g = LineString(p).buffer(T/2, cap_style=2, join_style=2, mitre_limit=1.6) if not zu else Polygon(p).buffer(T/2, join_style=1).difference(Polygon(p).buffer(-T/2, join_style=1)); F.append(g)
    g = unary_union(F).intersection(box(-1, 0, 2, 1)); return b, g.buffer(-.012).buffer(.024).buffer(-.012)
def malpoly(d, g, wert=255):
    for p in ([g] if g.geom_type == 'Polygon' else getattr(g, 'geoms', [])):
        if p.is_empty: continue
        d.polygon([(x*SS, y*SS) for x, y in p.exterior.coords], fill=wert)
        for i in p.interiors: d.polygon([(x*SS, y*SS) for x, y in i.coords], fill=0)
maske = lambda: Image.new('L', (B*SS, H*SS), 0)
feld = lambda m: np.asarray(m.resize((B, H), Image.LANCZOS), np.float32)/255
def nummer(text, mitte=(600, 318), hoch=300, breit=980, abstand=.13, quer=1.0):
    """Maske der geprägten Nummer; quer > 1 macht die Zeichen breiter"""
    from shapely.affinity import affine_transform
    m = maske(); d = ImageDraw.Draw(m); G = [umriss(z) for z in text]; w = sum(b for b, _ in G)+abstand*(len(G)-1); f = min(hoch*quer, breit/w); x = mitte[0]-w*f/2
    for b, g in G:
        e = maske(); malpoly(ImageDraw.Draw(e), affine_transform(g, [f, 0, 0, -hoch, x, mitte[1]+hoch/2])); m.paste(255, mask=e); x += (b+abstand)*f
    return feld(m)
SCHRIFT = {}
def schrift(ordner, art, px):
    from fontTools.ttLib import TTFont
    if art not in SCHRIFT:
        n, w = {'schreib': ('yellowtail', 400), 'schmal': ('oswald', 500), 'fett': ('oswald', 700)}[art]; f = TTFont(f'{ordner}/{n}/files/{n}-latin-{w}-normal.woff2'); f.flavor = None; b = io.BytesIO(); f.save(b); SCHRIFT[art] = b.getvalue()
    return ImageFont.truetype(io.BytesIO(SCHRIFT[art]), round(px*SS))
def zeile(ordner, text, art, px, mitte, sperr=0, winkel=0):
    m = maske(); d = ImageDraw.Draw(m); f = schrift(ordner, art, px); W = [d.textlength(c, font=f) for c in text]
    if sperr: ges = sum(W)+sperr*SS*(len(text)-1); x = mitte[0]*SS-ges/2; [d.text((x+sum(W[:i])+sperr*SS*i, mitte[1]*SS), c, font=f, fill=255, anchor='lm') for i, c in enumerate(text)]
    else: d.text((mitte[0]*SS, mitte[1]*SS), text, font=f, fill=255, anchor='mm')
    return feld(m.rotate(winkel, center=(mitte[0]*SS, mitte[1]*SS), resample=Image.BICUBIC) if winkel else m)
def rechteck(x0, y0, x1, y1, r, dick=0):
    m = maske(); d = ImageDraw.Draw(m); d.rounded_rectangle([x0*SS, y0*SS, x1*SS, y1*SS], r*SS, fill=255)
    if dick: d.rounded_rectangle([(x0+dick)*SS, (y0+dick)*SS, (x1-dick)*SS, (y1-dick)*SS], (r-dick)*SS, fill=0)
    return feld(m)
weich = lambda a, r: np.asarray(Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32)/255
X, Y = np.meshgrid(np.arange(B), np.arange(H)); rgb = lambda h: np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], np.float32)/255

# ---------------------------------------------------------------- Bildmotive (flach gedruckt)
def palme(d, x, y, h, neig=0.0, s=1.0, wert=255):
    P = [(x+neig*h*(t/20)**2, y-h*t/20) for t in range(21)]
    for i, (a, b) in enumerate(P[:-1]): w = (7-3.2*i/20)*s; d.line([(a*SS, b*SS), (P[i+1][0]*SS, P[i+1][1]*SS)], fill=wert, width=round(w*SS))
    tx, ty = P[-1]
    for k, (a, l) in enumerate([(-172, 72), (-148, 80), (-118, 74), (-90, 62), (-62, 74), (-32, 80), (-8, 72), (12, 54), (168, 54)]):
        a = math.radians(a); l *= s; ob, un = [], []
        for t in range(13):
            u = t/12; px = tx+math.cos(a)*l*u; py = ty+math.sin(a)*l*u*.75+l*.62*u*u; w = 8.5*s*math.sin(math.pi*min(1, .12+u*.88))*(1-.25*u); ob.append((px*SS, (py-w*.35)*SS)); un.append((px*SS, (py+w*(1 if t % 2 else .35))*SS))
        d.polygon(ob+un[::-1], fill=wert)
def palmen(liste):
    m = maske(); d = ImageDraw.Draw(m); [palme(d, *p) for p in liste]; return feld(m)
def skyline(y0, saat, hoch=90):
    r = np.random.default_rng(saat); m = maske(); d = ImageDraw.Draw(m); x = 0
    while x < B: w = r.integers(28, 70); f = math.exp(-((x-B*.5)/330)**2); h = (18+r.random()*hoch*f+30*f); d.rectangle([x*SS, (y0-h)*SS, (x+w-3)*SS, (y0+200)*SS], fill=255); x += w
    return feld(m)

# ---------------------------------------------------------------- Schilder
def schild(nr, S):
    farbe = np.zeros((H, B, 3), np.float32); hoehe = np.zeros((H, B), np.float32); metall = np.zeros((H, B), np.float32); rau = np.full((H, B), .34, np.float32)
    def druck(m, f, metal=0, r=None, deck=1):
        nonlocal farbe, metall, rau
        m = m*deck; farbe = farbe*(1-m[..., None])+(rgb(f) if isinstance(f, str) else f)*m[..., None]; metall = metall*(1-m)+metal*m
        if r is not None: rau = rau*(1-m)+r*m
    def praege(m, tiefe=1.0, rand=5.0):
        nonlocal hoehe
        hoehe = np.maximum(hoehe, tiefe*np.clip((weich(m, rand)-.12)/.62, 0, 1)**.9)
    def text(t, art, px, mitte, f, sperr=0, winkel=0, metal=0, r=None, hoch=.35): m = zeile(S, t, art, px, mitte, sperr, winkel); druck(m, f, metal, r); hoch and praege(m, hoch, 2.0)
    def zahl(t, f, metal=0, r=None, **k): m = nummer(t, **k); druck(np.clip((weich(m, 1.2)-.3)/.4, 0, 1), f, metal, r); praege(m)
    def rahmen(f=None, metal=0, r=None, ab=16, dick=11, rund_=34): m = rechteck(ab, ab, B-ab, H-ab, rund_, dick); praege(m, .55, 3.5); f and druck(m, f, metal, r)
    def plakette(x, y, w, h, grund, t, f, px=34): m = rechteck(x, y, x+w, y+h, 5); druck(m, grund, 0, .5); druck(zeile(S, t, 'fett', px, (x+w/2, y+h/2-px*.04)), f)
    SILBER, GELB, WEISS, SCHWARZ = '#d9dbdd', '#f5bd16', '#f3f3ee', '#111214'
    alt = 0
    if nr == 1:      # schwarz / silber: schlicht, modern
        farbe[:] = rgb('#0b0b0c'); rau[:] = .3; rahmen(SILBER, .6, .26); zahl('8KV 2741', SILBER, .6, .24, hoch=305); text('SOLMARA', 'fett', 74, (600, 84), SILBER, 34, metal=.6, r=.24); text('SUNSET COAST', 'schmal', 40, (600, 532), SILBER, 14, metal=.6, r=.24, hoch=.25)
    elif nr == 2:    # schwarz / gelb: sechziger Jahre
        farbe[:] = rgb('#0e0d0c'); rau[:] = .42; rahmen(GELB); zahl('TRM 506', GELB, hoch=330, quer=1.12, mitte=(600, 344)); text('SOLMARA', 'fett', 78, (600, 92), GELB, 46); text('63', 'fett', 62, (1092, 92), GELB); text('19', 'fett', 62, (108, 92), GELB); alt = .45
    elif nr == 3:    # schwarz / weiß: Nachtküste mit Palmen
        farbe[:] = rgb('#08090b'); g = np.exp(-((Y-470)/95.)**2)*np.exp(-((X-600)/520.)**2); druck(g, '#4a2c0c', deck=.95); druck(np.clip(1-np.abs(np.hypot(X-600, (Y-478))-0)/112., 0, 1)**.35*(Y < 478), '#e9a21c', deck=.95)
        druck((Y > 478).astype(np.float32), '#060708'); [druck(((Y > y) & (Y < y+3) & (np.abs(X-600) < 120-i*20+i*i*3)).astype(np.float32), '#b97c14', deck=.9) for i, y in enumerate((488, 500, 514, 530))]
        druck(palmen([(96, 590, 330, .10, 1.35), (178, 590, 230, -.06, 1.0), (1104, 590, 330, -.10, 1.35), (1022, 590, 230, .06, 1.0)]), '#3a3f49'); rahmen('#3a3f49'); zahl('KLB 9035', WEISS, hoch=280, mitte=(600, 312)); text('Solmara', 'schreib', 128, (600, 96), GELB, hoch=.3)
    elif nr == 4:    # dunkelblau / gelb: siebziger Jahre
        farbe[:] = rgb('#0c2350'); rahmen(GELB); zahl('412 KXB', GELB, hoch=310, quer=1.1, mitte=(600, 300)); text('SOLMARA', 'fett', 76, (600, 522), GELB, 44); text('LAND OF LONG ROADS', 'schmal', 42, (600, 78), GELB, 13, hoch=.25)
    elif nr == 5:    # dunkelblau / weiß: Wellen
        t = Y/H; farbe[:] = rgb('#071a3f')*(1-t[..., None])+rgb('#12407e')*t[..., None]
        for i, (y, f) in enumerate([(452, '#1b5796'), (492, '#2f7ab8'), (534, '#f3f3ee')]): druck(np.clip((Y-(y+15*np.sin(X/62.+i*1.7)+7*np.sin(X/27.+i)))/1.5, 0, 1), f, deck=.92)
        rahmen(); zahl('SM7 4K81', WEISS, hoch=285, mitte=(600, 306)); text('Solmara', 'schreib', 132, (600, 94), WEISS, hoch=.3); text('OCEAN  ·  CITY  ·  PEAKS', 'schmal', 38, (600, 556), '#0c2350', 7, hoch=0)
    elif nr == 6:    # dunkelblau / silber: Wunschkennzeichen mit Sternen
        farbe[:] = rgb('#0a1c42'); rau[:] = .28; m = maske(); d = ImageDraw.Draw(m); [malpoly(d, stern(x, 88, g)) for x, g in ((108, 17), (170, 24), (1030, 24), (1092, 17))]; m = feld(m); druck(m, SILBER, .6, .26); praege(m, .35, 2); rahmen(SILBER, .6, .26); zahl('ABISSO', SILBER, .6, .24, hoch=315, quer=1.2, mitte=(600, 320)); text('SOLMARA', 'fett', 72, (600, 86), SILBER, 30, metal=.6, r=.24); text('PERSONAL PLATE', 'schmal', 38, (600, 534), SILBER, 15, metal=.6, r=.24, hoch=.25)
    elif nr == 7:    # gelb / schwarz: fünfziger Jahre, gebraucht
        farbe[:] = rgb('#e9ab14'); rau[:] = .48; rahmen(SCHWARZ); zahl('KM 7193', SCHWARZ, hoch=330, quer=1.12, mitte=(600, 268)); text('SOLMARA', 'fett', 80, (590, 508), SCHWARZ, 36); text('58', 'fett', 80, (1072, 508), SCHWARZ); alt = .85
    elif nr == 8:    # gelb / schwarz: Sonnenuntergang mit Skyline
        t = np.clip(Y/H, 0, 1)[..., None]; farbe[:] = rgb('#ffd23a')*(1-t)+rgb('#f59a12')*t; s = np.hypot(X-600, Y-430); druck(np.clip((250-s)/2, 0, 1), '#ffe88a', deck=.8); druck(np.clip((190-s)/2, 0, 1), '#fff3b8', deck=.8)
        druck(skyline(548, 4, 80), '#c9700c', deck=.85); druck(palmen([(92, 600, 300, .12, 1.25), (1108, 600, 300, -.12, 1.25)]), '#8f4a08'); druck(np.clip(Y-548, 0, 1).astype(np.float32), '#8f4a08'); rahmen(); zahl('6RX 208', SCHWARZ, hoch=290, mitte=(600, 306), quer=1.05); text('Solmara', 'schreib', 128, (600, 94), SCHWARZ, hoch=.3)
    elif nr == 9:    # gelb / schwarz: Lkw und Gewerbe
        farbe[:] = rgb('#f7c019'); rahmen(SCHWARZ, dick=13); [text(c, 'fett', 72, (112, 152+i*74), SCHWARZ) for i, c in enumerate('TRUCK')]; druck(rechteck(168, 128, 173, 472, 2), SCHWARZ); zahl('T40 663', SCHWARZ, hoch=300, breit=860, mitte=(664, 314), quer=1.05); text('SOLMARA', 'fett', 70, (600, 80), SCHWARZ, 36); text('COMMERCIAL', 'schmal', 42, (600, 530), SCHWARZ, 24, hoch=.25)
    if nr in (1, 3, 5, 8): plakette(1010, 58, 96, 58, {1: '#e8c21a', 3: '#d8dade', 5: '#f5bd16', 8: '#0c2350'}[nr], '28', '#111214' if nr != 8 else '#f3f3ee', 44); plakette(94, 58, 96, 58, '#d8dade' if nr != 8 else '#0c2350', {1: 'AUG', 3: 'MAR', 5: 'DEC', 8: 'JUN'}[nr], '#111214' if nr != 8 else '#f3f3ee', 38)
    # Löcher und Schrauben (Schraube = Metall und erhaben)
    for x in (250, 950):
        for y, da in ((54, 1), (548, 0)):
            if da: d = np.hypot(X-x, Y-y); m = np.clip(20-d, 0, 1); kreuz = ((np.abs(X-x) < 3.2) & (np.abs(Y-y) < 12)) | ((np.abs(Y-y) < 3.2) & (np.abs(X-x) < 12)); hof = np.clip((29-d)/9, 0, 1)*(1-m); druck(hof, '#000000', deck=.45); druck(m, '#b9bcc0', 1, .32); druck(m*kreuz, '#26282b', .5, .6); hoehe = np.where(d < 20, .6+.45*np.sqrt(np.clip(1-(d/22)**2, 0, 1))-.35*kreuz, hoehe)
            else: d = np.hypot(np.maximum(np.abs(X-x)-12, 0), Y-y); druck(np.clip(9-d, 0, 1), '#050505', 0, .9)
    if alt:          # Alterung: Kratzer, matte Stellen, Rost an Rand und Löchern
        r = np.random.default_rng(nr); n = lambda k: np.asarray(Image.fromarray((r.random((H//k+2, B//k+2))*255).astype(np.uint8)).resize((B, H), Image.BICUBIC), np.float32)/255
        g = n(60)*.5+n(18)*.3+n(5)*.2; rand = np.exp(-np.minimum(np.minimum(X, B-X), np.minimum(Y, H-Y))/26.); loch = sum(np.exp(-np.hypot(X-x, Y-y)/20.) for x in (250, 950) for y in (54, 548)); farbe *= (1-.16*alt*(g[..., None]-.3)); rau += .18*alt*g
        rost = np.clip((g+rand*.24+loch*.26+hoehe*.04-.76)*13, 0, 1)*alt; druck(rost, '#5a2c12', 0, .85); druck(np.clip((n(3)*.55+g*.45-.76)*14, 0, 1)*np.clip(alt, 0, .8), '#7b7468', .4, .6)
        m = maske(); d = ImageDraw.Draw(m); [d.line([(a*SS, b*SS), ((a+c)*SS, (b+e)*SS)], fill=int(90+90*r.random()), width=2) for a, b, c, e in zip(r.random(34)*B, r.random(34)*H, r.normal(0, 90, 34), r.normal(0, 26, 34))]; druck(feld(m), '#b9b2a2', .3, .5, deck=.5*alt)
    return farbe, hoehe, metall, rau

if __name__ == '__main__':
    aus, S = sys.argv[1:3]; os.makedirs(aus, exist_ok=True)
    for nr in [int(v) for v in sys.argv[3].split(',')] if len(sys.argv) > 3 else range(1, 10):
        f, h, m, r = schild(nr, S); b = lambda a: Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8))
        b(f).save(f'{aus}/k{nr}-farbe.png'); Image.fromarray((np.clip(h/1.1, 0, 1)*65535).astype(np.uint16)).save(f'{aus}/k{nr}-hoehe.png'); b(np.dstack([m, r, np.zeros_like(m)])).save(f'{aus}/k{nr}-werk.png')
