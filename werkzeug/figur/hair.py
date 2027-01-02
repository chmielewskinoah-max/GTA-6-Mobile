"""Haare aus Strähnen-Streifen: Wurzeln auf der Kopfhaut, wachsen mit Richtung, Schwerkraft und Abstand zum Kopf."""
import sys, numpy as np, mh, skin, pack, tex, bpy, mathutils
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree
sm = tex.sm
def hair_tex(path, S=1024, cols=4):
    """Unten (74 %): 4 lange Strähnen, dicht bis locker. Oben (24 %): 4 Büschel kurzer Härchen (Seiten, Bart)."""
    r = np.random.default_rng(8); K = 2; W = S // cols; im = Image.new('L', (S * K, S * K)); al = Image.new('L', (S * K, S * K)); d = ImageDraw.Draw(im); da = ImageDraw.Draw(al); X = S * K; Y0, YH = X, X * .74
    for c, (n, spread, tip, wd) in enumerate(((190, .47, .60, 4.2), (130, .45, .42, 3.6), (80, .44, .30, 3.2), (34, .42, .5, 2.8))):
        cx = (c + .5) * W * K; F = []
        for i in range(n): F.append((r.random() ** .6 if i > n * .4 else r.random() * .55, r.uniform(-1, 1) * spread, r.uniform(.70, 1.0), r.normal(0, .035), r.uniform(0, 6.3), r.uniform(.004, .016)))
        F.sort()
        for sh, u, ln, dr, ph, am in F:
            pts = [(cx + W * K * (u * (1 - (1 - tip) * t ** 1.6) + dr * t + am * np.sin(ph + t * 7)), Y0 - YH * t) for t in np.linspace(.13 * abs(np.sin(ph * 9 + u * 31)) ** 1.5, ln, 14)]
            for k in range(13): w = max(1, int(wd * K * (1 - (k / 13) ** 3 * .75))); d.line(pts[k:k + 2], fill=int(255 * (.45 + .55 * sh)), width=w); da.line(pts[k:k + 2], fill=255, width=w)
    Y0, YH = X * .245, X * .235
    for c, n in enumerate((64, 46, 34, 24)):
        cx = (c + .5) * W * K; F = sorted((r.random(), r.uniform(-.42, .42), r.uniform(0, .45), r.uniform(.4, .55), r.normal(0, .10)) for _ in range(n))
        for sh, u, y, ln, dr in F:
            pts = [(cx + W * K * (u + dr * t * t), Y0 - YH * (y + ln * t)) for t in np.linspace(0, 1, 7)]
            for k in range(6): w = max(1, int(7.5 * K * (1 - (k / 6) ** 2 * .8))); d.line(pts[k:k + 2], fill=int(255 * (.55 + .45 * sh)), width=w); da.line(pts[k:k + 2], fill=255, width=w)
    g = np.array(im.resize((S, S), Image.LANCZOS)).astype(float); a = np.array(al.resize((S, S), Image.LANCZOS)); ok = a > 120; g = tex.pad(g, ok)
    Image.fromarray(np.stack([g.clip(0, 255).astype(np.uint8)] * 3 + [a], -1)).save(path)
class Head:
    def __init__(s, v, faces, E):
        s.v, s.E = v, E; s.T = skin.tris(faces)[:, :, 0]; s.bvh = BVHTree.FromPolygons([tuple(p) for p in v], s.T.tolist()); s.n = skin.vnormals(v, faces); s.C = np.array([0, E[1] + .035, .045])
    def near(s, p, clear):
        """Punkte mindestens clear über die Haut heben"""
        out = p.copy()
        for i, q in enumerate(p):
            h = s.bvh.find_nearest(tuple(q))
            if h[0] is None: continue
            c = np.array(h[0]); n = np.array(h[1]); d = (q - c) @ n; k = clear if np.isscalar(clear) else clear[i]
            if d < k: out[i] = c + n * k if d < -.02 or np.linalg.norm(q - c) < k * 1.5 else q + n * (k - d)
        return out
    def roots(s, zone, r0, seed=1, n=60000, low=.10, locker=False):
        r = np.random.default_rng(seed); t = s.v[s.T]; nn = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); ar = np.linalg.norm(nn, axis=1); w = ar * (t[:, :, 1].mean(1) > s.E[1] - low); i = r.choice(len(w), n, p=w / w.sum()); u = r.random((n, 2)); u[u.sum(1) > 1] = 1 - u[u.sum(1) > 1]
        p = t[i, 0] + u[:, :1] * (t[i, 1] - t[i, 0]) + u[:, 1:] * (t[i, 2] - t[i, 0]); nn = nn[i] / ar[i][:, None]; k = zone(p) > r.random(n); p, nn = p[k], nn[k]
        # gleichmäßig ausdünnen
        rad = r0(p) if callable(r0) else np.full(len(p), r0); T = cKDTree(p); keep = np.ones(len(p), bool)
        for i in range(len(p)):
            if keep[i]:
                for j in T.query_ball_point(p[i], rad[i]):
                    if j > i: keep[j] = False
        if locker: keep &= zone(p) > r.random(len(p))   # am Rand wirklich weniger statt gleich dicht
        return p[keep], nn[keep]
def grow(H, p, n, dirf, length, seg=6, lift=.5, grav=.25, clear=(.001, .006), curl=0, curlr=.006, jitter=.12, seed=2, stiff=.55):
    """-> Mittellinien (N, seg+1, 3)"""
    r = np.random.default_rng(seed); N = len(p); L = length(p) if callable(length) else np.full(N, length); L = L * r.uniform(.82, 1.1, N); st = L / seg; P = [p.copy()]; q = p.copy()
    lf = lift(p) if callable(lift) else lift; lf = np.broadcast_to(lf, (N,))[:, None]; D = dirf(p, n, 0) + r.normal(0, jitter, (N, 3)); d = n * lf + D * (1 - lf); d /= np.linalg.norm(d, axis=1)[:, None]; ph = r.uniform(0, 6.28, N); lay = r.uniform(clear[0], clear[1], N)
    for k in range(seg):
        t = (k + 1) / seg; q = q + d * st[:, None]; q = H.near(q, lay * min(1, .35 + t)); P.append(q.copy()); w = dirf(q, n, t); e = d * stiff + w * (1 - stiff) + np.array([0, -1, 0]) * grav * t + r.normal(0, jitter * .5, (N, 3)); d = e / np.linalg.norm(e, axis=1)[:, None]
    P = np.stack(P, 1)
    if curl:
        t = np.linspace(0, 1, seg + 1)[None, :]; T = np.gradient(P, axis=1); T /= np.linalg.norm(T, axis=2)[..., None] + 1e-9; a = np.cross(T, n[:, None]); a /= np.linalg.norm(a, axis=2)[..., None] + 1e-9; b = np.cross(T, a); an = ph[:, None] + t * curl * 6.28; amp = curlr * np.minimum(1, t * 2.2)
        P = P + (a * np.cos(an)[..., None] + b * np.sin(an)[..., None]) * amp[..., None]
    return P
def cards(H, P, n, width, col=(0, 1, 2), tint=None, seed=3, taper=.25, twist=.35, soft=.75, tief=.62, kopf=.55):
    r = np.random.default_rng(seed); N, K = P.shape[:2]; T = np.gradient(P, axis=1); T /= np.linalg.norm(T, axis=2)[..., None] + 1e-9; c = P - H.C; out = c / np.linalg.norm(c, axis=2)[..., None]; out = out * kopf + n[:, None] * (1 - kopf)
    s = np.cross(T, out); s /= np.linalg.norm(s, axis=2)[..., None] + 1e-9; a = r.normal(0, twist, N)[:, None, None]; fn = np.cross(s, T); s = s * np.cos(a) + fn * np.sin(a); t = np.linspace(0, 1, K); w = (width(P[:, 0]) if callable(width) else np.full(N, width)) * r.uniform(.8, 1.2, N); W = w[:, None] * (1 - taper * t[None] ** 2) / 2
    V = np.stack([P - s * W[..., None], P + s * W[..., None]], 2).reshape(-1, 3); fn = np.cross(s, T); fn *= np.sign((fn * out).sum(2))[..., None]; Nn = fn * (1 - soft) + out * soft; side = np.stack([Nn - s * .45, Nn + s * .45], 2).reshape(-1, 3); side /= np.linalg.norm(side, axis=1)[:, None]
    cc = col(P[:, 0], r) if callable(col) else r.choice(col, N); u0 = (cc % 4) * .25 + .004; v0 = np.where(cc < 4, .006, .762); vh = np.where(cc < 4, .73, .232); fl = r.random(N) > .5; ua = np.where(fl, u0, u0 + .242); ub = np.where(fl, u0 + .242, u0); U = np.zeros((N, K, 2, 2)); U[..., 0, 0] = ua[:, None]; U[..., 1, 0] = ub[:, None]; U[..., 1] = (v0[:, None] + vh[:, None] * t[None])[..., None]
    # tiefer liegende Strähnen dunkler (Schatten zwischen den Haaren)
    br = np.repeat((r.uniform(.78, 1.12, N) if tint is None else tint(P[:, 0], r))[:, None], K, 1) * (lambda q: q + (1 - q) * np.minimum(1, t * 2.4)[None])((tief(P[:, 0]) if callable(tief) else np.full(N, tief))[:, None]); C = np.repeat(np.repeat(br[..., None], 3, 2)[:, :, None], 2, 2).reshape(-1, 3)
    b = (np.arange(N)[:, None] * K * 2 + np.arange(K - 1)[None] * 2).ravel(); I = np.stack([b, b + 1, b + 3, b, b + 3, b + 2], 1).ravel()
    TT = np.repeat(T[:, :, None], 2, 2).reshape(-1, 3)
    return {'position': V, 'tan': TT, 'normal': side, 'uv': U.reshape(-1, 2), 'color': C, 'index': I}
def merge(L):
    o = {k: [] for k in ('position', 'tan', 'normal', 'uv', 'color', 'index')}; b = 0
    for a in L:
        for k in o: o[k].append(a[k] + b if k == 'index' else a[k])
        b += len(a['position'])
    return {k: np.concatenate(x) for k, x in o.items()}
