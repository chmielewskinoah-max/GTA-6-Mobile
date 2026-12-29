"""Frisuren und Bärte"""
import sys, numpy as np, mh, skin, tex, pack, face, hair
from hair import *
unit = lambda a: a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-9)
def tang(H, p, d):
    """Richtung in die Kopffläche drehen"""
    o = unit(p - H.C); d = np.broadcast_to(np.asarray(d, float), p.shape); return unit(d - o * (d * o).sum(1, keepdims=True))
def seiten(H, L, dirf, unten, oben, lang, r0=.0046, breit=.0088, seed=21, wo=None):
    """Kurze Haare zwischen Haut und langen Haaren: werden von unten nach oben gleichmäßig länger, damit keine Stufe entsteht.
    unten/oben = Höhe über dem Auge, zwischen denen die Länge von lang[0] auf lang[1] wächst"""
    ey = H.E[1]; g = lambda p: sm(p[:, 1], ey + unten, ey + oben); h = lambda p: skin.hairline(p, H.E)[0]
    p, n = H.roots(lambda p: (wo(p) if wo else 1) * sm(h(p), .004, .013) * sm(p[:, 1], ey + unten - .002, ey + unten + .034) * (1 - sm(p[:, 1], ey + oben + .010, ey + oben + .022)), r0, seed, locker=True)
    P = grow(H, p, n, dirf, lambda p: np.maximum(.0048, (lang[0] + (lang[1] - lang[0]) * g(p)) * (.5 + .5 * sm(h(p), .004, .022))), 4, lambda p: .08 + .22 * g(p), .12, (.0004, .0040), jitter=.12, seed=seed + 1)
    def dicht(q, r):   # unten einzelne Härchen (Büschel 4-7), oben geschlossene Strähnen
        z = r.random((3, len(q))); k = np.minimum(g(q), sm(h(q), .006, .03)); return np.where(z[0] < sm(k, .30, .75), np.where(z[1] < .6, 0, 1), np.where(z[1] < k * 1.6, np.where(z[2] < .5, 4, 5), np.where(z[2] < .5, 6, 7)))
    H.kurz.append(cards(H, P, n, lambda q: breit * (.6 + .4 * g(q)), dicht, kopf=.1, tief=lambda q: .97 - .35 * g(q), taper=.35, twist=.25, soft=.85, seed=seed + 2, tint=lambda q, r: r.uniform(.82, 1.08, len(q))))
def ansatz(H, L, dirf, lang=(.008, .015), lift=.30, seed=31, w0=34):
    """Feine, lockere Härchen am Haaransatz der Stirn und an den Schläfen: der Rand läuft aus, statt wie eine Perücke zu enden"""
    h = lambda p: skin.hairline(p, H.E)[0]; a = lambda p: skin.hairline(p, H.E)[1]
    p, n = H.roots(lambda p: sm(h(p), -.0035, .0005) * (1 - sm(h(p), .006, .010)) * (1 - sm(a(p), w0, w0 + 16)), .0034, seed, locker=True)
    P = grow(H, p, n, dirf, lambda p: lang[0] + (lang[1] - lang[0]) * sm(h(p), -.003, .006), 4, lift, .10, (.0005, .003), jitter=.22, seed=seed + 1); L.append(cards(H, P, n, .0058, (2, 3, 3), taper=.3, twist=.4, soft=.85, tief=.9, seed=seed + 2, tint=lambda q, r: r.uniform(.8, 1.05, len(q))))
def style(H, name):
    E = H.E; ey = E[1]; hl = lambda p: skin.hairline(p, E)[0]; ang = lambda p: skin.hairline(p, E)[1]; top = lambda p: sm(p[:, 1], ey + .052, ey + .078); L = []; scalp = 1.0; H.kurz = []
    nacken = lambda q: 14 * q[:, 0] * sm(-q[:, 2], -.02, .03) * sm(ey - .005 - q[:, 1], 0, .04)   # im Nacken auseinander, sonst laufen alle Strähnen zu einem Knoten zusammen
    runter = lambda q, n, t: tang(H, q, np.stack([0 * q[:, 0], np.full(len(q), -1.), -.55 * sm(q[:, 2], -.06, .03)], 1))   # Seiten: nach unten und etwas nach hinten
    if name == 'crop':   # kurze Seiten mit Übergang, oben strukturiert nach vorn
        p, n = H.roots(lambda p: sm(hl(p), .000, .006) * sm(p[:, 1], ey + .032, ey + .066), .0062, 1); rand = lambda p: sm(p[:, 1], ey + .036, ey + .080)
        f = lambda q, n, t: (lambda k: tang(H, q, np.stack([.25 * np.sin(q[:, 2] * 90 + q[:, 0] * 60) - q[:, 0] * 3, -.05 - 1.1 * k, 1 - 1.2 * k], 1)))((1 - sm(q[:, 1], ey + .034, ey + .074)) * (1 - .75 * sm(q[:, 2], .07, .11)))   # am Rand nach unten, oben nach vorn
        P = grow(H, p, n, f, lambda p: .019 + .027 * rand(p), 6, lambda p: .20 + .27 * rand(p) + .15 * sm(p[:, 2], .07, .11), .30, (.003, .012), jitter=.24, curl=.45, curlr=.0025); L.append(cards(H, P, n, .0125, (0, 1, 1), taper=.45))
        p, n = H.roots(lambda p: sm(p[:, 1], ey + .072, ey + .085), .0085, 5); P = grow(H, p, n, f, .040, 6, .72, .22, (.012, .024), jitter=.42, curl=.5, curlr=.004, seed=9); L.append(cards(H, P, n, .010, (1, 2, 2), taper=.6, seed=7))
        seiten(H, L, runter, -.012, .056, (.0035, .021)); ansatz(H, L, f)
        scalp = .95
    elif name == 'flow':  # mittellang, zurück und zur Seite (Seitenscheitel)
        side = lambda q: np.where(q[:, 0] > .022, 1., -1.)
        f = lambda q, n, t: tang(H, q, np.stack([side(q) * (.55 + .25 * (q[:, 2] > .08)) * sm(q[:, 2], .015, .07), .10 - 1.0 * t * (np.abs(q[:, 0]) > .055) - .75 * sm(-q[:, 2], -.03, .03), -.85 * np.ones(len(q)) + .3 * (q[:, 2] > .11)], 1))
        p, n = H.roots(lambda p: sm(hl(p), .000, .005) * sm(p[:, 1], ey + .035, ey + .05), .0066, 1); front = lambda p: sm(p[:, 2], .06, .12)
        P = grow(H, p, n, f, lambda p: .060 + .042 * front(p), 9, lambda p: (.40 + .33 * front(p)) * (1 - .65 * sm(np.abs(p[:, 0]), .045, .066)) * (1 - .5 * sm(-p[:, 2], -.04, .02)), .30, (.003, .013), jitter=.07, stiff=.68, curl=.35, curlr=.003); L.append(cards(H, P, n, .0145, (0, 0, 1), taper=.4))
        p, n = H.roots(lambda p: sm(p[:, 1], ey + .066, ey + .08), .0105, 6); P = grow(H, p, n, f, lambda p: .074 + .034 * front(p), 9, lambda p: (.52 + .28 * front(p)) * (1 - .5 * sm(np.abs(p[:, 0]), .04, .06)), .24, (.010, .020), jitter=.12, stiff=.7, seed=4, curl=.5, curlr=.004); L.append(cards(H, P, n, .012, (1, 2, 2), taper=.55, seed=8))
        p, n = H.roots(lambda p: sm(hl(p), .000, .006) * (1 - sm(p[:, 1], ey + .045, ey + .06)), .0064, 3); P = grow(H, p, n, lambda q, n, t: tang(H, q, np.stack([nacken(q), np.full(len(q), -.75), np.full(len(q), -.85)], 1)), lambda p: .016 + .026 * sm(hl(p), .0, .05), 5, .30, .1, (.002, .007), jitter=.07); L.append(cards(H, P, n, .0115, (0, 0, 1), seed=5))
        seiten(H, L, runter, -.012, .050, (.006, .024), wo=lambda p: sm(ang(p), 56, 68) * (1 - sm(ang(p), 122, 134))); ansatz(H, L, f, (.010, .022), .35)
    elif name == 'curls':  # Locken oben, kurze Seiten
        rnd = lambda q, n, t: tang(H, q, np.stack([np.sin(q[:, 2] * 140 + 2) * .8, np.cos(q[:, 0] * 120) * .5 - .3, .45 + np.sin(q[:, 0] * 150) * .6], 1)); stirn = lambda p: 1 - sm(hl(p), .008, .020) * 1. - sm(ang(p), 40, 60) * (1 - sm(hl(p), .008, .020))
        zone = lambda p: sm(hl(p), .000, .006) * sm(p[:, 1], ey + .032, ey + .066); rand = lambda p: np.maximum(sm(p[:, 1], ey + .036, ey + .086), sm(p[:, 2], .07, .11))
        p, n = H.roots(lambda p: zone(p) * (stirn(p) < .5), .0066, 1)
        P = grow(H, p, n, rnd, lambda p: .022 + .030 * rand(p) - .008 * sm(p[:, 2], .10, .125), 15, lambda p: .30 + .32 * rand(p) + .22 * sm(p[:, 2], .085, .115), .24, (.003, .016), jitter=.2, curl=2.0, curlr=.0060); L.append(cards(H, P, n, .0088, (0, 1, 1), taper=.35, twist=1.0, soft=.6))
        p, n = H.roots(lambda p: zone(p) * (stirn(p) >= .5), .0052, 11)   # Stirn: feinere, rundere Locken
        P = grow(H, p, n, rnd, lambda p: .036 + .006 * np.sin(p[:, 0] * 210), 26, .80, .20, (.003, .014), jitter=.16, curl=1.9, curlr=.0052, seed=12); L.append(cards(H, P, n, .0062, (1, 1, 2), taper=.55, twist=.7, soft=.65, seed=13))
        p, n = H.roots(lambda p: sm(hl(p), .008, .014) * sm(p[:, 1], ey + .062, ey + .075), .0092, 6); P = grow(H, p, n, rnd, .055, 22, .78, .25, (.012, .028), jitter=.22, curl=2.5, curlr=.0070, seed=5); L.append(cards(H, P, n, .0074, (1, 2, 1), taper=.45, twist=1.0, soft=.55, seed=8))
        seiten(H, L, runter, -.012, .056, (.0035, .019)); ansatz(H, L, rnd)
        scalp = .95
    elif name == 'surf':  # länger, wellig, locker über die Ohren
        side = lambda q: np.where(q[:, 0] > -.008, 1., -1.)
        f = lambda q, n, t: tang(H, q, np.stack([side(q) * sm(q[:, 2], -.02, .055) + nacken(q), -.25 - 1.1 * sm(np.abs(q[:, 0]), .05, .075) - .9 * sm(-q[:, 2], -.02, .04) + 1.5 * sm(q[:, 2], .07, .11) * max(0, 1 - 2.4 * t), -.46 - .3 * (q[:, 2] < .05) - .5 * sm(q[:, 2], .07, .11) * max(0, 1 - 2.4 * t)], 1))
        p, n = H.roots(lambda p: sm(hl(p), .000, .005), .0074, 1)
        ln = lambda p: (.055 + .085 * sm(p[:, 1], ey + .00, ey + .09)) * (1 - .45 * (1 - sm(hl(p), .0, .035)) * sm(-p[:, 2], -.02, .02))   # Nacken kürzer
        P = grow(H, p, n, f, ln, 10, lambda p: .44 + .30 * sm(p[:, 2], .08, .12), .36, (.003, .016), jitter=.10, stiff=.66, curl=.95, curlr=.0052); L.append(cards(H, P, n, .0150, (0, 0, 1), taper=.45))
        p, n = H.roots(lambda p: sm(p[:, 1], ey + .045, ey + .07), .0115, 6); P = grow(H, p, n, f, lambda p: ln(p) * 1.05, 11, .6, .36, (.014, .026), jitter=.16, stiff=.68, curl=1.15, curlr=.0075, seed=4); L.append(cards(H, P, n, .012, (1, 2, 2), taper=.6, seed=8)); ansatz(H, L, f, (.010, .022), .4)
    elif name == 'buzz':   # rund 4 mm, seitlich kürzer
        f = lambda q, n, t: tang(H, q, np.stack([-q[:, 0] * 3 * top(q), -1 + top(q), sm(q[:, 1], ey + .05, ey + .08) - .5 * sm(-q[:, 2], -.02, .06)], 1))
        p, n = H.roots(lambda p: sm(hl(p), .003, .010) * sm(p[:, 1], ey - .012, ey + .024), .0033, 1, locker=True); P = grow(H, p, n, f, lambda p: .0048 + .0022 * sm(p[:, 1], ey + .01, ey + .06), 2, .36, .05, (.0004, .0022), jitter=.25)
        L.append(cards(H, P, n, .0074, lambda q, r: np.where(r.random(len(q)) < sm(q[:, 1], ey + .01, ey + .05), r.choice((4, 5), len(q)), r.choice((6, 7), len(q))), taper=0, twist=.3, soft=.9, kopf=.1, tief=lambda q: .97 - .22 * sm(q[:, 1], ey, ey + .04), tint=lambda q, r: r.uniform(.85, 1.1, len(q))))
    elif name == 'slick':  # streng nach hinten, länger im Nacken
        f = lambda q, n, t: tang(H, q, np.stack([q[:, 0] * 2.5 + nacken(q), -.12 - .9 * sm(-q[:, 2], -.0, .03), -np.ones(len(q))], 1)); p, n = H.roots(lambda p: sm(hl(p), .000, .005), .0066, 1)
        P = grow(H, p, n, f, lambda p: .042 + .05 * top(p), 9, lambda p: .10 + .30 * sm(p[:, 2], .09, .13), .22, (.002, .009), jitter=.05, stiff=.6); L.append(cards(H, P, n, .0145, (0, 0, 1), taper=.3))
        p, n = H.roots(lambda p: sm(p[:, 1], ey + .06, ey + .075), .011, 6); P = grow(H, p, n, f, .095, 10, lambda p: .20 + .32 * sm(p[:, 2], .09, .13), .20, (.007, .014), jitter=.07, stiff=.65, seed=4); L.append(cards(H, P, n, .012, (1, 2), taper=.5, seed=8))
        seiten(H, L, runter, -.012, .050, (.006, .024), wo=lambda p: sm(ang(p), 56, 68) * (1 - sm(ang(p), 122, 134))); ansatz(H, L, f, (.010, .022), .35)
    H.lang = merge(L) if L else None; return (merge(L + H.kurz) if L else None), scalp
def mask(v, E, my, st, bd, sc):
    """gemalte Dichte: x = Bart, y = Kopfhaut (0 = Haut, 1 = kurz und dicht, 1.7 = ganz dunkel unter langen Haaren)"""
    k = {'none': 0, 'stubble': 1.15, 'short': 1.5, 'full': 1.6, 'tache': 1.45, 'goatee': 1.5}[bd]; m = np.zeros((len(v), 2)); m[:, 0] = skin.beard_zone(v, E, my, {'short': 'full'}.get(bd, bd)) * k; h, _ = skin.hairline(v, E); y = v[:, 1] - E[1]; rand = tex.sm(h, -.007, .010)
    if st in ('crop', 'curls'): d = 1.7 * tex.sm(y, -.070, .046) ** 1.25   # Übergang: von der Haut im Nacken und über dem Ohr bis ganz dicht
    elif st == 'buzz': d = 1.45 * (.06 + .94 * tex.sm(y, -.068, .042) ** 1.2)
    else: d = 1.7 * tex.sm(h, -.004, .022) ** .7
    ohr = sum(np.linalg.norm(mh.target(f'ears/{s}-ear-wing-incr'), axis=1) for s in 'lr'); ohr /= np.percentile(ohr[ohr > 0], 96)   # nur die Ohrmuschel selbst
    m[:, 1] = rand * d * (1 - tex.sm(ohr, .04, .22)); return m
def beard(H, v, my, name):
    z = skin.beard_zone(v, H.E, my, 'full' if name in ('short', 'full') else name)
    from scipy.spatial import cKDTree
    T = cKDTree(v); zf = lambda p: z[T.query(p)[1]] ; ln = {'short': .0062, 'full': .0135, 'tache': .0098, 'goatee': .010}[name]
    free = lambda p: 1 - (np.abs(p[:, 0]) < .031) * (p[:, 1] > my - .020 + .10 * np.abs(p[:, 0])) * (p[:, 1] < my + .0085)
    p, n = H.roots(lambda p: sm(zf(p), .45, .9) * free(p) if name != 'tache' else sm(zf(p), .12, .4) * (p[:, 1] > my + .0045) * (np.abs(p[:, 0]) < .0275), {'full': .0037, 'tache': .0021}.get(name, .0040), 11, 160000, .22); P = grow(H, p, n, lambda q, n, t: unit(np.stack([np.sign(q[:, 0]) * (.25 if name != 'tache' else .8) * (q[:, 2] > .1), np.full(len(q), -1.), np.where(q[:, 1] < my - .03, .35, .1)], 1)), lambda p: ln * (.45 + .75 * sm(my - .002 - p[:, 1], 0, .03)) if name != 'tache' else ln * (.55 + .45 * sm(np.abs(p[:, 0]), .0, .02)), 4 if name == 'full' else 3, .42, .15, (.001, .0045 if name != 'full' else .007), jitter=.22, curl=.5 if name == 'full' else 0, curlr=.002); return cards(H, P, n, .0070 if name != 'full' else .0056, (5, 6, 7) if name != 'full' else (1, 2, 2, 5), taper=0 if name != 'full' else .4, soft=.8, twist=.6)
def build(out, st, bd, rec=None):
    v = mh.finish(mh.shape(rec or skin.rec)); _, vt, G = mh.base(); J = mh.joints(v); E = J['eye.L'][0]; my = face.mouth(v); H = Head(v, G['body'], E); A, sc = style(H, st) if st else (None, 0)
    m = mask(v, E, my, st, bd, sc)
    P = face.parts(v, J, G, vt, m); n = skin.vnormals(v, G['body']); low = [f for f in skin.split()[1] if v[f[0][0], 1] > 1.2 and not (.74 < vt[f[0][1], 0] < .94 and vt[f[0][1], 1] < .15)]; P.append(pack.part('rumpf', 'haut', v, n, low, vt))
    if A: P.append({'name': 'haar', 'mat': 'haar', 'attr': A}); print(st, 'Haar-Dreiecke', len(A['index']) // 3)
    if bd == 'full': B = beard(H, v, my, bd); P.append({'name': 'bart', 'mat': 'haar', 'attr': B}); print(bd, 'Bart-Dreiecke', len(B['index']) // 3)
    pack.write(out, P)
if __name__ == '__main__':
    for a in sys.argv[1:]: st, bd = a.split('+'); build(f'out/h_{st}', st, bd)
