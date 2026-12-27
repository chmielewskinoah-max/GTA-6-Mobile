"""Frisuren und Bärte"""
import sys, numpy as np, mh, skin, tex, pack, face, hair
from hair import *
unit = lambda a: a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-9)
def tang(H, p, d):
    """Richtung in die Kopffläche drehen"""
    o = unit(p - H.C); d = np.broadcast_to(np.asarray(d, float), p.shape); return unit(d - o * (d * o).sum(1, keepdims=True))
def style(H, name):
    E = H.E; ey = E[1]; hl = lambda p: skin.hairline(p, E)[0]; ang = lambda p: skin.hairline(p, E)[1]; top = lambda p: sm(p[:, 1], ey + .052, ey + .078); L = []; scalp = 1.0
    if name == 'crop':   # kurze Seiten mit Übergang, oben strukturiert nach vorn
        p, n = H.roots(lambda p: sm(hl(p), .000, .006) * sm(p[:, 1], ey + .045, ey + .062), .0062, 1)
        f = lambda q, n, t: tang(H, q, np.stack([.25 * np.sin(q[:, 2] * 90 + q[:, 0] * 60) - q[:, 0] * 3, np.full(len(q), -.05), np.ones(len(q))], 1))
        P = grow(H, p, n, f, lambda p: .030 + .016 * top(p), 6, lambda p: .55 - .1 * top(p), .30, (.004, .016), jitter=.26, curl=.45, curlr=.0025); L.append(cards(H, P, n, .0125, (0, 1, 1), taper=.45))
        p, n = H.roots(lambda p: sm(p[:, 1], ey + .072, ey + .085), .0085, 5); P = grow(H, p, n, f, .040, 6, .72, .22, (.012, .024), jitter=.42, curl=.5, curlr=.004, seed=9); L.append(cards(H, P, n, .010, (1, 2, 2), taper=.6, seed=7))
        scalp = .95
    elif name == 'flow':  # mittellang, zurück und zur Seite (Seitenscheitel)
        side = lambda q: np.where(q[:, 0] > .022, 1., -1.)
        f = lambda q, n, t: tang(H, q, np.stack([side(q) * (.55 + .25 * (q[:, 2] > .08)) * sm(q[:, 2], .015, .07), .10 - 1.0 * t * (np.abs(q[:, 0]) > .055) - .75 * sm(-q[:, 2], -.03, .03), -.85 * np.ones(len(q)) + .3 * (q[:, 2] > .11)], 1))
        p, n = H.roots(lambda p: sm(hl(p), .000, .005) * sm(p[:, 1], ey + .035, ey + .05), .0066, 1); front = lambda p: sm(p[:, 2], .06, .12)
        P = grow(H, p, n, f, lambda p: .060 + .042 * front(p), 9, lambda p: (.40 + .33 * front(p)) * (1 - .65 * sm(np.abs(p[:, 0]), .045, .066)) * (1 - .5 * sm(-p[:, 2], -.04, .02)), .30, (.003, .013), jitter=.07, stiff=.68, curl=.35, curlr=.003); L.append(cards(H, P, n, .0145, (0, 0, 1), taper=.4))
        p, n = H.roots(lambda p: sm(p[:, 1], ey + .066, ey + .08), .0105, 6); P = grow(H, p, n, f, lambda p: .074 + .034 * front(p), 9, lambda p: (.52 + .28 * front(p)) * (1 - .5 * sm(np.abs(p[:, 0]), .04, .06)), .24, (.010, .020), jitter=.12, stiff=.7, seed=4, curl=.5, curlr=.004); L.append(cards(H, P, n, .012, (1, 2, 2), taper=.55, seed=8))
        p, n = H.roots(lambda p: sm(hl(p), .000, .006) * (1 - sm(p[:, 1], ey + .045, ey + .06)), .0064, 3); P = grow(H, p, n, lambda q, n, t: tang(H, q, (0, -.75, -.85)), lambda p: .016 + .026 * sm(hl(p), .0, .05), 5, .30, .1, (.002, .007), jitter=.07); L.append(cards(H, P, n, .0115, (0, 0, 1), seed=5))
    elif name == 'curls':  # Locken oben, kurze Seiten
        rnd = lambda q, n, t: tang(H, q, np.stack([np.sin(q[:, 2] * 140 + 2) * .8, np.cos(q[:, 0] * 120) * .5 - .3, .45 + np.sin(q[:, 0] * 150) * .6], 1))
        p, n = H.roots(lambda p: sm(hl(p), .000, .006) * sm(p[:, 1], ey + .046, ey + .062), .0066, 1)
        P = grow(H, p, n, rnd, lambda p: .040 + .012 * top(p) - .008 * sm(p[:, 2], .10, .125), 14, lambda p: .62 + .22 * sm(p[:, 2], .085, .115), .24, (.004, .018), jitter=.2, curl=2.1, curlr=.0062); L.append(cards(H, P, n, .0088, (0, 1, 1), taper=.35, twist=1.0, soft=.6))
        p, n = H.roots(lambda p: sm(hl(p), .008, .014) * sm(p[:, 1], ey + .062, ey + .075), .0092, 6); P = grow(H, p, n, rnd, .055, 16, .78, .25, (.012, .028), jitter=.35, curl=2.6, curlr=.0074, seed=5); L.append(cards(H, P, n, .0078, (1, 2, 1), taper=.45, twist=1.2, soft=.55, seed=8))
        scalp = .95
    elif name == 'surf':  # länger, wellig, locker über die Ohren
        side = lambda q: np.where(q[:, 0] > -.008, 1., -1.)
        f = lambda q, n, t: tang(H, q, np.stack([side(q) * sm(q[:, 2], -.02, .055), -.25 - 1.1 * sm(np.abs(q[:, 0]), .05, .075) - .9 * sm(-q[:, 2], -.02, .04) + 1.5 * sm(q[:, 2], .07, .11) * max(0, 1 - 2.4 * t), -.46 - .3 * (q[:, 2] < .05) - .5 * sm(q[:, 2], .07, .11) * max(0, 1 - 2.4 * t)], 1))
        p, n = H.roots(lambda p: sm(hl(p), .000, .005), .0074, 1)
        ln = lambda p: .055 + .085 * sm(p[:, 1], ey + .00, ey + .09)
        P = grow(H, p, n, f, ln, 10, lambda p: .44 + .30 * sm(p[:, 2], .08, .12), .36, (.003, .016), jitter=.10, stiff=.66, curl=.95, curlr=.0052); L.append(cards(H, P, n, .0150, (0, 0, 1), taper=.45))
        p, n = H.roots(lambda p: sm(p[:, 1], ey + .045, ey + .07), .0115, 6); P = grow(H, p, n, f, lambda p: ln(p) * 1.05, 11, .6, .36, (.014, .026), jitter=.16, stiff=.68, curl=1.15, curlr=.0075, seed=4); L.append(cards(H, P, n, .012, (1, 2, 2), taper=.6, seed=8))
    elif name == 'buzz':
        scalp = 1.0
    elif name == 'slick':  # streng nach hinten, länger im Nacken
        f = lambda q, n, t: tang(H, q, np.stack([q[:, 0] * 2.5, -.12 - .9 * sm(-q[:, 2], -.0, .03), -np.ones(len(q))], 1)); p, n = H.roots(lambda p: sm(hl(p), .000, .005), .0066, 1)
        P = grow(H, p, n, f, lambda p: .042 + .05 * top(p), 9, lambda p: .10 + .30 * sm(p[:, 2], .09, .13), .22, (.002, .009), jitter=.05, stiff=.6); L.append(cards(H, P, n, .0145, (0, 0, 1), taper=.3))
        p, n = H.roots(lambda p: sm(p[:, 1], ey + .06, ey + .075), .011, 6); P = grow(H, p, n, f, .095, 10, lambda p: .20 + .32 * sm(p[:, 2], .09, .13), .20, (.007, .014), jitter=.07, stiff=.65, seed=4); L.append(cards(H, P, n, .012, (1, 2), taper=.5, seed=8))
    return (merge(L) if L else None), scalp
def mask(v, E, my, st, bd, sc):
    """gemalte Dichte: x = Bart, y = Kopfhaut (über 1 = sehr dicht)"""
    k = {'none': 0, 'stubble': 1.15, 'short': 1.5, 'full': 1.6, 'tache': 1.45, 'goatee': 1.5}[bd]; m = np.zeros((len(v), 2)); m[:, 0] = skin.beard_zone(v, E, my, {'short': 'full'}.get(bd, bd)) * k; h, _ = skin.hairline(v, E); y = v[:, 1]; m[:, 1] = tex.sm(h, -.004, .012) * sc * 1.25
    if st in ('crop', 'curls'): m[:, 1] *= .12 + 1.05 * tex.sm(y, E[1] - .055, E[1] + .050) ** 1.2; m[:, 1] = np.maximum(m[:, 1], 1.7 * tex.sm(y, E[1] + .034, E[1] + .056) * tex.sm(h, .002, .014))   # unter den Haaren dunkel, sonst scheint die Kopfhaut durch
    if st == 'buzz': m[:, 1] *= 1.12 * (.35 + .65 * tex.sm(y, E[1] - .05, E[1] + .04))
    return m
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
