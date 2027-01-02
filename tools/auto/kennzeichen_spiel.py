# Macht aus den Kennzeichen (kennzeichen.py) die Bilder fürs Spiel – die Nummer selbst setzt das Spiel (js/kennzeichen.js) aus Zeichen zusammen.
# Aufruf: python kennzeichen_spiel.py <img-ordner> <schriftordner>
#   schilder.webp  3 × 3 Schilder ohne Nummer (Farbe)      schilder-n.png  dazu Prägung (Rot, Grün: Neigung) und Abnutzung (Blau)
#   zeichen.png    8 × 5 Prägezeichen: Rot, Grün = Neigung der Kanten, Blau = Abstand zum Rand (0,5 = Rand)
import sys, io, json
import numpy as np
from PIL import Image, ImageDraw
from shapely.affinity import affine_transform
import kennzeichen as K
AUS, S = sys.argv[1:3]
ZB, ZH, RAND = 512, 256, 8                       # Zelle und Rand (Rand wiederholt die Kante: kein Auslaufen in der Ferne)
FOLGE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-*'
def zelle(a, b, h, rand):
    m = a.ndim == 3; k = [np.asarray(Image.fromarray(a[..., i] if m else a).resize((b-2*rand, h-2*rand), Image.LANCZOS)) for i in range(a.shape[2] if m else 1)]
    a = np.dstack(k); return np.pad(a, ((rand, rand), (rand, rand), (0, 0)), 'edge')
def neigung(h, k): gy, gx = np.gradient(h); n = np.dstack([-gx*k, gy*k, np.ones_like(h)]); return n/np.linalg.norm(n, axis=2, keepdims=True)

nummer = K.nummer; K.nummer = lambda *a, **k: np.zeros((K.H, K.B), np.float32)       # Schilder ohne Nummer
farbe = np.zeros((ZH*3, ZB*3, 3), np.float32); norm = np.zeros((ZH*3//2, ZB*3//2, 3), np.float32)
for nr in range(1, 10):
    f, h, _, r = K.schild(nr, S); x, y = (nr-1) % 3, (nr-1)//3
    farbe[y*ZH:(y+1)*ZH, x*ZB:(x+1)*ZB] = zelle(f, ZB, ZH, RAND)
    # Abnutzung: wo Rost und Kratzer liegen, verschwindet auch die Farbe der Nummer (nur alte Schilder)
    alt = np.zeros_like(h)
    if nr in (2, 7):
        c = (f*[.3, .6, .1]).sum(2); alt = np.clip((np.abs(c-K.weich(c, 14))-.05)*5, 0, 1)*(K.weich(h, 2) < .02); alt[:150] = 0; alt[440:] = 0
    n = neigung(K.weich(h/1.1, 1.0)*1.1, 9.0); d = np.dstack([n[..., 0]*.5+.5, n[..., 1]*.5+.5, alt]).astype(np.float32)
    norm[y*ZH//2:(y+1)*ZH//2, x*ZB//2:(x+1)*ZB//2] = zelle(d, ZB//2, ZH//2, RAND//2)
u8 = lambda a: Image.fromarray((np.clip(a, 0, 1)*255+.5).astype(np.uint8))
u8(farbe).save(f'{AUS}/schilder.webp', quality=88, method=6); u8(norm).save(f'{AUS}/schilder-n.png', optimize=True)

# Zeichen: Zelle 80 × 96, darin 1,3 Zeichenhöhen; links 0,2 Zeichenhöhen Rand
GB, GH, Q = 80, 96, 8; E = GH/1.3                # Bildpunkte je Zeichenhöhe
bild = np.zeros((GH*5, GB*8, 3), np.float32); bild[..., :2] = .5; breite = []
def abstand(m):
    """Abstand zum Rand in Zeichenhöhen (innen positiv), aus großer Maske"""
    from scipy.ndimage import distance_transform_edt as d
    return (d(m)-d(~m))/(E*Q)
for i, z in enumerate(FOLGE):
    b, g = K.umriss(z); breite.append(round(b, 3)); m = Image.new('L', (GB*Q, GH*Q), 0); d = ImageDraw.Draw(m); e = E*Q
    g = affine_transform(g, [e, 0, 0, -e, .2*e, GH*Q/2+e/2])
    for p in ([g] if g.geom_type == 'Polygon' else g.geoms):
        d.polygon(list(p.exterior.coords), fill=255); [d.polygon(list(q.coords), fill=0) for q in p.interiors]
    a = abstand(np.asarray(m) > 127); h = np.clip((a+.03)/.075, 0, 1); h = h*h*(3-2*h); n = neigung(h*.05*e, .75)
    klein = lambda v: np.asarray(Image.fromarray(v.astype(np.float32)).resize((GB, GH), Image.BOX))
    x, y = i % 8, i//8; bild[y*GH:(y+1)*GH, x*GB:(x+1)*GB] = np.dstack([klein(n[..., 0])*.5+.5, klein(n[..., 1])*.5+.5, np.clip(klein(a)/.2+.5, 0, 1)])
u8(bild).save(f'{AUS}/zeichen.png', optimize=True)
print(json.dumps(dict(zip(FOLGE, breite))))
