"""Outfits zusammensetzen: Lagen, Kragen, Taschen, Bündchen, Verschattung, vereinfachen, Gewichte."""
import sys, pickle, numpy as np, bpy, mathutils; from mathutils.bvhtree import BVHTree
import rig, cloth, wear, tex, skin, pack, shoes; from cloth import *; from scipy.spatial import cKDTree
sm = tex.sm; IX = rig.BONES.index
def bvh(v, f): return BVHTree.FromPolygons([tuple(p) for p in v], [list(map(int, q)) for q in f])
def push(v, f, inner, gap, it=3, mask=None):
    """äußere Lage weich aus der inneren herausdrücken"""
    v = v.copy(); Ts = [bvh(*o) for o in inner]; I = range(len(v)) if mask is None else np.nonzero(mask)[0]
    for r in range(it + 1):
        d = np.zeros_like(v); last = r == it; g = gap * (.45 if last else 1)
        for T in Ts:
            for i in I:
                h = T.find_nearest(tuple(v[i]), .05)
                if h[0] is None: continue
                n = np.array(h[1]); s = (v[i] - np.array(h[0])) @ n
                if s < g and s > -.045 and g - s > np.linalg.norm(d[i]): d[i] = n * (g - s)
        if last: v += d; break
        e = cloth.smooth(d, f, 12); k = np.linalg.norm(e, axis=1); w = np.linalg.norm(d, axis=1); e = e * np.clip(np.where(k > 1e-9, 1.7, 0), 0, 2)[:, None]; v += np.where((w > np.linalg.norm(e, axis=1))[:, None], d, e)
    return v
def nosleeve(g):
    """Ärmel weglassen (unter Jacken)"""
    k = [g['arm'][q].mean() < .30 for q in g['f']]; g['f'] = [q for q, a in zip(g['f'], k) if a]; g['uv'] = [q for q, a in zip(g['uv'], k) if a]; return g
def hidden(v, f, n, outer, dist=.07, rings=1, tol=1, deep=.008):
    """Flächen, die unter einer anderen Lage liegen"""
    Ts = [bvh(*o) for o in outer]; ce = np.array([v[q].mean(0) for q in f]); fn = np.array([n[q].mean(0) for q in f]); fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-9; r = np.random.default_rng(0); hid = np.ones(len(f), bool); D = np.vstack([np.zeros(3), r.normal(0, .45, (6, 3))])
    for i in range(len(f)):
        miss = 0
        for d in D:
            q = fn[i] + d; q /= np.linalg.norm(q)
            if not any(T.ray_cast(tuple(ce[i] - fn[i] * deep), tuple(q), dist + deep)[0] is not None for T in Ts):
                miss += 1
                if miss > tol: hid[i] = False; break
    vf = [[] for _ in v]
    for i, q in enumerate(f):
        for a in q: vf[a].append(i)
    for _ in range(3): hid = np.array([h or np.mean([hid[j] for a in q for j in vf[a]]) > .72 for q, h in zip(f, hid)])
    vis = np.zeros(len(v), bool)
    for _ in range(rings):
        for q, h in zip(f, hid):
            if not h: vis[q] = True
        hid = np.array([h and not vis[q].any() for q, h in zip(f, hid)])
    return hid
class Fit:
    def __init__(s, rec=None): s.B = rig.Body(rec); s.L = []; s.solid = {}
    def garment(s, name):
        d = pickle.load(open(f'out/w_{name}.pkl', 'rb')); W = s.B.weights_at(d['v0'])
        if 'arm' in d:
            a = d['arm']; t = d['t']; A = [IX(b) for b in ('elbowL', 'handL', 'elbowR', 'handR')]; Wt = W.copy(); Wt[:, A] *= sm(a, .2, .6)[:, None]; L = [IX(b) for b in ('thighL', 'kneeL', 'thighR', 'kneeR')]; Wt[:, IX('hips')] += Wt[:, L].sum(1) * .55; Wt[:, L] *= .45; W = Wt / Wt.sum(1)[:, None]
        W = cloth.smooth(W, d['f'], 6); d['W'] = W; d['v'] = s.soften(d); d['n'] = cloth.fnormals(d['v'], d['f']); return d
    def soften(s, d, m=.007):
        """scharfe Knicke begrenzen, weiche Falten behalten; Mittellinie glätten"""
        v, f = d['v'], d['f']; b = cloth.smooth(v, f, 40); n = cloth.fnormals(b, f); h = ((v - b) * n).sum(1); g = np.tanh(h / m) * m; v = v + n * (np.where(h < 0, g, np.tanh(h / .012) * .012) - h)[:, None]; k = np.exp(-(d['v0'][:, 0] / .022) ** 2) if d['v0'][:, 1].max() > 1.3 else np.zeros(len(v)); return cloth.smooth(v, f, 14, .5, 1 - .8 * k - .12)
    def add(s, name, mat, v, f, uv, W=None, ref=None, n=None, ratio=1., tint=None, edge=None, ao=True, bone=None):
        v = np.asarray(v, float); f = [list(map(int, q)) for q in f]
        if bone: W = np.zeros((len(v), len(rig.BONES))); W[:, IX(bone)] = 1
        if W is None: k = cKDTree(ref['v']); dd, i = k.query(v, 4); w = 1 / (dd + .002); w /= w.sum(1)[:, None]; W = (ref['W'][i] * w[..., None]).sum(1)
        s.L.append(dict(name=name, mat=mat, v=v, f=f, uv=uv, W=W, n=cloth.fnormals(v, f) if n is None else n, ratio=ratio, tint=np.ones(len(v)) if tint is None else tint, edge=np.full(len(v), 1.) if edge is None else edge, ao=ao)); return s.L[-1]
# ---------- Ränder und Aufsätze ----------
def ring(v, f, where):
    """Randschleife, deren Mitte where erfüllt"""
    return [l for l in wear.loops(f) if len(l) > 8 and where(v[l].mean(0))]
def sweep(p, n, prof, closed=True, blurn=6, up=None):
    """Profil entlang einer Linie. prof(s)->[(entlang Rand nach außen, Höhe)], s 0..1"""
    K = len(p); g = (lambda a: np.roll(a, -1, 0) - np.roll(a, 1, 0)) if closed else (lambda a: np.gradient(a, axis=0)); t = g(p); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; b = np.cross(t, n); b /= np.linalg.norm(b, axis=1)[:, None] + 1e-9
    if up is not None: b = b * .3 + np.asarray(up) * .7
    def bl(a):
        for _ in range(blurn):
            q = np.pad(a, ((1, 1), (0, 0)), 'wrap' if closed else 'edge'); a = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
        return a
    b = bl(b); b /= np.linalg.norm(b, axis=1)[:, None]; nn = bl(n); nn -= b * (nn * b).sum(1)[:, None]; nn /= np.linalg.norm(nn, axis=1)[:, None]; pr = np.array([prof(i / (K if closed else K - 1)) for i in range(K)]); P = p[:, None] + b[:, None] * pr[..., :1] + nn[:, None] * pr[..., 1:2]; V, f, U = shoes.grid(P.transpose(1, 0, 2), closed); m = pr.mean(0); ar = (m[:, 0] * np.roll(m[:, 1], -1) - np.roll(m[:, 0], -1) * m[:, 1]).sum()
    return (V, [q[::-1] for q in f], [np.asarray(u)[::-1] for u in U]) if ar < 0 else (V, f, U)
def calm(g, l, w=.05, it=60, plane=True, keepsize=True):
    """Rand glätten: Randlinie rund und eben, Stoff davor weich angeschlossen"""
    v = g['v'].copy(); f = g['f']; b = np.array(l); p = v[b]; c = p.mean(0); r0 = np.linalg.norm(p - c, axis=1).mean(); p = flat(p, it)
    if plane: q = p - p.mean(0); u = np.linalg.svd(q, full_matrices=False)[2][2]; p = p - np.outer(q @ u, u)
    c1 = p.mean(0); p = c + (p - c1) * r0 / np.linalg.norm(p - c1, axis=1).mean() if keepsize else p; v[b] = p; d = cKDTree(g['vs'][b]).query(g['vs'])[0]; k = sm(d, w * .45, w); k[b] = 1; g['v'] = cloth.smooth(v, f, 45, .5, k); g['n'] = cloth.fnormals(g['v'], f); return g
def neckloop(F, yf, yb, off, gap=.05, K=52, flare=0):
    """offene Linie um den Hals des Körpers: vorn Mitte -> hinten -> vorn Mitte"""
    B = F.B; T = bvh(B.v, [[c[0] for c in f] for f in B.G['body']]); th = np.linspace(-gap, -2 * np.pi + gap, K); zc = B.joint[IX('neck')][2] + .004; P, N = [], []
    for a in th: y = yf + (yb - yf) * (1 - np.cos(a)) / 2; u = np.array([np.sin(a), 0, np.cos(a)]); h = T.ray_cast((0, y, zc), tuple(u), .3); q = np.array(h[0]) if h[0] is not None else np.array([0, y, zc]) + u * .07; P.append(q + u * off); N.append(u)
    P = np.array(P); 
    for _ in range(6): P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
    return P, np.array(N)
def resample(v, n, l, step=.008, closed=True):
    p = v[l]; q = n[l]; pp = np.vstack([p, p[:1]]) if closed else p; qq = np.vstack([q, q[:1]]) if closed else q; s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pp, axis=0), axis=1))]); K = max(8, int(s[-1] / step)); t = np.linspace(0, s[-1], K, endpoint=not closed); a = np.stack([np.interp(t, s, pp[:, k]) for k in range(3)], 1); b = np.stack([np.interp(t, s, qq[:, k]) for k in range(3)], 1); return a, b / np.linalg.norm(b, axis=1)[:, None]
def flat(p, it=8):
    for _ in range(it): p = (np.roll(p, 1, 0) + 2 * p + np.roll(p, -1, 0)) / 4
    return p
def axis(g, p):
    """nach außen zeigende Achse einer runden Öffnung"""
    c = p.mean(0); u = np.linalg.svd(p - c, full_matrices=False)[2][2]; d = np.linalg.norm(g['v'] - c, axis=1); m = g['v'][d < np.linalg.norm(p - c, axis=1).max() * 1.6].mean(0); return c, u * (np.sign((c - m) @ u) or 1)
def firsthit(T, o, d, far=1.):
    r = [h[3] for h in (t.ray_cast(tuple(o), tuple(d), far) for t in T) if h[0] is not None]; return min(r) if r else None
def rib(F, g, l, w, th, mat, name, taper=0, pull=0, ratio=1., under=(), gap=.004, straight=True):
    """Bündchen am Rand: Breite w, Dicke th, etwas eingezogen (pull)"""
    p, n = resample(g['v'], g['n'], l); p = flat(p, 20); prof = [(-.010, -.003), (-.006, th * .6), (w * .08, th), (w * .5, th - pull * .5), (w * .94, th - pull), (w, th * .4 - pull), (w * .97, -pull - .001), (w * .6, -pull * .6 - .002), (.0, -.003)]
    if straight:
        c, u = axis(g, p); r = p - c; r -= np.outer(r @ u, u); n = r / np.linalg.norm(r, axis=1)[:, None]
        if under:
            T = [bvh(x['v'], x['f']) for x in under]; need = np.zeros(len(p))
            for i in range(len(p)):
                for a in np.linspace(-.01, w, 7):
                    o = c + u * a + n[i] * .5; h = firsthit(T, o, -n[i], .5)
                    if h is not None: need[i] = max(need[i], .5 - h + gap + pull - (r[i] @ n[i]))
            for _ in range(3): need = np.maximum(need, (np.roll(need, 1) + np.roll(need, -1)) / 2)
            need = np.maximum(need, flat(np.maximum.reduce([np.roll(need, k) for k in range(-3, 4)])[:, None], 6)[:, 0]); p = p + n * need[:, None]
        t = np.roll(p, -1, 0) - np.roll(p, 1, 0); sg = np.sign((np.cross(t, n) @ u).sum()); K = len(p); P = np.array([p + u * a + n * h for a, h in prof]); V, f, U = shoes.grid(P)
        if sg > 0: f = [q[::-1] for q in f]; U = [np.asarray(q)[::-1] for q in U]
    else: V, f, U = sweep(p, n, lambda s: prof)
    F.add(name, mat, V, f, U, ref=g, ratio=ratio); return V
def onshoe(F, g, S):
    """Hosenbein fällt über den Schuh"""
    v = g['v'].copy(); v0 = v.copy()
    for sd, b in ((1, 'footL'), (-1, 'footR')):
        T = [bvh(a, f) for n, m, a, f, U, k in S if k == b and n[:-1] in ('ober', 'sohle', 'rand', 'zunge', 'senkel')]; hc = max(a[:, 1].max() for n, m, a, f, U, k in S if k == b and n[:-1] == 'ober'); c = F.B.joint[IX(b)].copy(); q = np.nonzero((v[:, 1] < .30) & (v[:, 0] * sd > 0))[0]; an = np.linspace(-np.pi, np.pi, 73); need = np.zeros(73); up = np.zeros(73)
        for i, a in enumerate(an):
            u = np.array([np.sin(a), 0, np.cos(a)])
            for h in np.linspace(.06, hc + .012, 12): k = firsthit(T, [c[0], h, c[2]] + u * .4, -u, .4); need[i] = max(need[i], min(.4 - k, .080 if h < .095 else .110) if k is not None else 0)
        need = flat(np.maximum(need, (np.roll(need, 1) + np.roll(need, -1)) / 2)[:, None], 4)[:, 0] + .006; r = v[q] - c; th = np.arctan2(r[:, 0], r[:, 2]); R = np.hypot(r[:, 0], r[:, 2]); N = np.interp(th, an, need); y = v[q, 1]; k = np.maximum(0, N - R) * (1 - sm(y, hc + .02, hc + .10)); v[q, 0] += np.sin(th) * k; v[q, 2] += np.cos(th) * k
        lp = [l for l in ring(v, g['f'], lambda m: m[1] < .3 and m[0] * sd > 0)][0]; hy = np.zeros(len(lp))
        for j, i in enumerate(lp): h = firsthit(T, [v[i, 0], .5, v[i, 2]], [0, -1, 0], .6); hy[j] = min(.045, max(0, .5 - h + .004 - v[i, 1])) if h is not None else 0
        ta = np.arctan2(v[lp, 0] - c[0], v[lp, 2] - c[2]); o = np.argsort(ta); up = flat(np.interp(an, ta[o], hy[o], period=2 * np.pi)[:, None], 3)[:, 0]; U_ = np.interp(th, an, up); y0 = v[lp, 1].mean(); v[q, 1] += U_ * (1 - sm(y, y0, y0 + .11))
    g['v'] = v
    for l in ring(v, g['f'], lambda m: m[1] < .3): calm(g, l, .028, 5, False)
    return g
def patch(F, g, name, mat, P, dirv, off=.004, th=.004, ref=None, far=1.0, extra=()):
    """aufgesetztes Teil: P (nv,nu,3) Startpunkte, dirv Strahlrichtung auf den Stoff; Rand wird angelegt"""
    T = [bvh(g['v'], g['f'])] + [bvh(*e) for e in extra]; dirv = np.asarray(dirv, float); dirv /= np.linalg.norm(dirv); nv, nu = P.shape[:2]; H = np.zeros_like(P); ok = np.ones((nv, nu), bool)
    for i in range(nv):
        for j in range(nu):
            b = None
            for t in T:
                h = t.ray_cast(tuple(P[i, j] - dirv * far), tuple(dirv), far * 2)
                if h[0] is not None and (b is None or h[3] < b[3]): b = h
            if b is not None and dirv[2] < -.9 and b[0][2] < .035: b = None   # durch die offene Jacke hindurch
            if b is None: ok[i, j] = False
            else: H[i, j] = b[0]
    if not ok.all():
        a, b = np.nonzero(ok); k = cKDTree(np.stack([a, b], 1))
        for i, j in zip(*np.nonzero(~ok)): q = k.query([i, j])[1]; H[i, j] = P[i, j]; ax = np.argmax(np.abs(dirv)); H[i, j, ax] = H[a[q], b[q], ax]
    h = H.copy()
    for _ in range(3): q = np.pad(h, ((1, 1), (1, 1), (0, 0)), 'edge'); s_ = (q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:]) / 4; ax = np.argmax(np.abs(dirv)); h[..., ax] = np.where((s_[..., ax] - H[..., ax]) * -dirv[ax] > 0, s_[..., ax], h[..., ax])
    m = np.zeros((nv, nu)); m[1:-1, 1:-1] = 1; Q = h - dirv * (off + th * m)[..., None]; Q = np.where(m[..., None] > 0, Q, h - dirv * (off * .2)); V, f, U = shoes.grid(Q, False)
    if (np.cross(Q[0, 1] - Q[0, 0], Q[1, 0] - Q[0, 0]) @ dirv) > 0: f = [q[::-1] for q in f]; U = [u[::-1] for u in U]
    F.add(name, mat, V, f, U, ref=ref or g); return Q
def quad(c, nu, nv):
    """vier Ecken (unten links, unten rechts, oben rechts, oben links) -> Raster mit schmalem Randstreifen"""
    c = np.asarray(c, float); e = lambda n: np.concatenate([[0, .03], np.linspace(.03, .97, n - 2)[1:-1], [.97, 1]]) ; u = e(nu)[None, :, None]; v = e(nv)[:, None, None]; return (c[0] * (1 - u) + c[1] * u) * (1 - v) + (c[3] * (1 - u) + c[2] * u) * v
def button(F, g, name, mat, at, dirv, r=.0065, h=.003):
    T = bvh(g['v'], g['f']); dirv = np.asarray(dirv, float); q = T.ray_cast(tuple(np.asarray(at) - dirv), tuple(dirv), 2)
    if q[0] is None: return
    c = np.array(q[0]); n = -dirv; a = np.cross(n, [0, 1, .01]); a /= np.linalg.norm(a); b = np.cross(n, a); an = np.linspace(0, 2 * np.pi, 14, endpoint=False); R = lambda r_, h_: c + n * h_ + r_ * (a * np.cos(an)[:, None] + b * np.sin(an)[:, None]); V, f, U = shoes.grid(np.stack([R(r, 0), R(r, h * .7), R(r * .88, h), R(r * .7, h * .72), R(.0002, h * .7)])); F.add(name, mat, V, f, U, ref=g)
def collar(F, g, l, prof, mat, name, step=.007, up=None, nblur=8):
    p, n = resample(g['v'], g['n'], l, step, False); V, f, U = sweep(p, n, prof, False, nblur, up); return F.add(name, mat, V, f, U, ref=g)
def neckline(g, y=1.43, x=.17):
    """Halsteil des Randes als offene Linie, rechts vorn -> hinten -> links vorn (bei geschlossenem Hals ab Mitte vorn)"""
    v = g['v']; best = max((l for l in wear.loops(g['f'])), key=lambda l: v[l][:, 1].max()); q = v[best]; m = (q[:, 1] > y) & (np.abs(q[:, 0]) < x)
    if m.all(): k = np.argmax(q[:, 2]); return best[k:] + best[:k + 1], True
    s = np.nonzero(m & ~np.roll(m, 1))[0]; runs = []
    for a in s:
        r = [];
        while m[a % len(m)] and len(r) < len(m): r.append(best[a % len(m)]); a += 1
        runs.append(r)
    return max(runs, key=len), False
