"""Schuhe: Sohle aus dem Fußumriss, Oberteil als Übergang vom Umriss zum Einstieg."""
import numpy as np, cloth, tex
from scipy.spatial import ConvexHull
sm = tex.sm
def curve(P, n):
    P = np.vstack([P, P[:1]]); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); t = np.linspace(0, s[-1], n, endpoint=False); return np.stack([np.interp(t, s, P[:, k]) for k in range(P.shape[1])], 1)
def blur(c, it): 
    for _ in range(it): c = (np.roll(c, 1, 0) + 2 * c + np.roll(c, -1, 0)) / 4
    return c
def grid(P, closed=True):
    """P (nt, nu, 3) -> Punkte, Flächen, uv je Ecke in Metern"""
    nt, nu = P.shape[:2]; V = P.reshape(-1, 3); F, U = [], []; du = np.linalg.norm(np.roll(P, -1, 1) - P, axis=2).mean(0); su = np.concatenate([[0], np.cumsum(du)]); dt = np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1); st = np.concatenate([[0], np.cumsum(dt)])
    for i in range(nt - 1):
        for j in range(nu if closed else nu - 1): k = (j + 1) % nu; F.append([i * nu + j, i * nu + k, (i + 1) * nu + k, (i + 1) * nu + j]); U.append(np.array([(su[j], st[i]), (su[j + 1], st[i]), (su[j + 1], st[i + 1]), (su[j], st[i + 1])]))
    return V, F, U
def tube(p, r, seg=6, closed=False):
    p = np.asarray(p, float); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; up = np.array([.13, .97, .2]); a = np.cross(t, up); a /= np.linalg.norm(a, axis=1)[:, None] + 1e-9; b = np.cross(t, a); an = np.linspace(0, 2 * np.pi, seg, endpoint=False); r = np.broadcast_to(r, len(p)); return grid(np.stack([p + r[:, None] * (a * np.cos(q) + b * np.sin(q)) for q in an], 1))
class Shoe:
    def __init__(s, B, side=1, wide=.006, toe=.010, point=0):
        k = np.array([i for i in B.bid if B.v[i, 1] < .085 and B.v[i, 0] * side > 0]); q = B.v[k][:, [0, 2]]; f = B.joint[16 if side > 0 else 20][[0, 2]] - B.joint[15 if side > 0 else 19][[0, 2]]; f /= np.linalg.norm(f); s.f = f; s.r = np.array([f[1], -f[0]]); s.side = side
        l = q @ s.f; w = q @ s.r; s.l0, s.l1 = l.min() - .004, l.max() + toe; H = q[ConvexHull(q).vertices]; H = np.stack([H @ s.f, H @ s.r], 1); H = curve(H, 72); H = blur(H, 10); c = H.mean(0); n = np.roll(H, -1, 0) - np.roll(H, 1, 0); n = np.stack([n[:, 1], -n[:, 0]], 1); n /= np.linalg.norm(n, axis=1)[:, None]; n *= np.sign((n * (H - c)).sum(1))[:, None]; H = H + n * wide; H[:, 0] = np.where(H[:, 0] > c[0], c[0] + (H[:, 0] - c[0]) * (s.l1 - c[0]) / (H[:, 0].max() - c[0]), c[0] + (H[:, 0] - c[0]) * (s.l0 - c[0]) / (H[:, 0].min() - c[0])); u_ = (H[:, 0] - s.l0) / (s.l1 - s.l0); H[:, 1] = c[1] + (H[:, 1] - c[1]) * (1 - point * sm(u_, .72, 1.0)); s.H = blur(H, 2); s.n = n; s.L = s.l1 - s.l0; a = B.joint[15 if side > 0 else 19]; s.ank = np.array([a[[0, 2]] @ s.f, a[[0, 2]] @ s.r]); s.wm = c[1]
        s.pos = lambda lw, y: np.stack([lw[..., 0] * s.f[0] + lw[..., 1] * s.r[0], np.broadcast_to(y, lw.shape[:-1]), lw[..., 0] * s.f[1] + lw[..., 1] * s.r[1]], -1)
        s.u = lambda l: (l - s.l0) / s.L
    def sole(s, T, prof, heel=0, spring=.006):
        """prof = [(Anteil Höhe 0..1, Versatz nach außen)]"""
        u = s.u(s.H[:, 0]); lift = spring * sm(u, .78, 1.0); R = []
        for h, o in prof: R.append(s.pos(s.H + s.n * o, -T * (1 - h) + lift * (1 - h * .4)))
        c = s.H.mean(0); R.insert(0, s.pos(c + (s.H - c) * .5, -T + lift * .3)); R.append(s.pos(c + (s.H - c) * .8, R[-1][:, 1])); return grid(np.stack(R))
    def upper(s, y0, back, front, hc, wc, toeh, vamp, nt=16, bulge=.006, hback=None):
        """Einstieg von back bis front (Anteil der Länge), Höhe hc, Breite wc; toeh = Höhe Zehenkappe"""
        u = s.u(s.H[:, 0]); c = np.array([s.l0 + s.L * (back + front) / 2, 0]); c[1] = s.wm + (s.ank[1] - s.wm) * .75; a = np.arctan2((s.H[:, 1] - s.H[:, 1].mean()) / .05, (s.H[:, 0] - c[0]) / (s.L * .5)); A_ = s.L * (front - back) / 2; e = np.stack([c[0] + A_ * np.cos(a), c[1] + wc * np.sin(a)], 1); hy = hc + (0 if hback is None else hback) * sm(-np.cos(a), .2, 1) ; P0 = s.pos(s.H - s.n * .002, y0); P3 = s.pos(e, hy); T_ = sm(u, .55, .95); out3 = s.pos(s.n, 0.0); h1 = toeh * T_ + (1 - T_) * hc * .55; P1 = P0 + out3 * (bulge * (1 - T_ * .4))[:, None] + np.array([0, 1, 0]) * h1[:, None]; dirc = P0 - P3; dirc[:, 1] = 0; P2 = P3 + dirc * (.42 * T_ + .12 * (1 - T_))[:, None] + np.array([0, 1, 0]) * (vamp * T_ - .25 * hc * (1 - T_))[:, None]
        t = np.linspace(0, 1, nt)[:, None, None]; P = (1 - t) ** 3 * P0 + 3 * (1 - t) ** 2 * t * P1 + 3 * (1 - t) * t ** 2 * P2 + t ** 3 * P3; s.P = P; s.col = P3; return P
    def lip(s, th=.004, down=.03):
        """Einstiegskante mit Dicke nach innen"""
        c = s.col.mean(0); i = c - s.col; i[:, 1] = 0; i /= np.linalg.norm(i, axis=1)[:, None]; return grid(np.stack([s.col, s.col + i * th * .4 + [0, .003, 0], s.col + i * th + [0, .002, 0], s.col + i * (th + .002) - [0, down, 0]]))
    def top(s, l, w, o=.0025):
        """Punkt auf dem Spann (Anteil Länge, seitlich m)"""
        q = s.pos(np.array([s.l0 + s.L * l, s.wm + (s.ank[1] - s.wm) * .3 + w]), 0.); G = s.P.reshape(-1, 3); d = np.hypot(G[:, 0] - q[0], G[:, 2] - q[2]); i = np.argsort(d)[:14]; i = i[np.argsort(-G[i, 1])[:4]]; q[1] = G[i, 1].mean() + o; return q
def build(B, kind):
    """-> [(name, material, v, f, uv, knochen)] für beide Füße, dazu Sohlendicke"""
    R = []; T = {'sneaker': .032, 'low': .021, 'boot': .030, 'loafer': .012}[kind]
    for side, sn in ((1, 'L'), (-1, 'R')):
        s = Shoe(B, side, {'sneaker': .006, 'low': .003, 'boot': .009, 'loafer': .001}[kind], {'sneaker': .014, 'low': .010, 'boot': .016, 'loafer': .026}[kind], {'low': .12, 'sneaker': .10, 'boot': .10, 'loafer': .15}.get(kind, 0)); add = lambda n, m, g: R.append((n + sn, m, *g, 'foot' + sn))
        if kind == 'sneaker':
            add('sohle', 'sohle', s.sole(T, [(0, -.004), (.08, .002), (.35, .004), (.42, .001), (.48, .004), (.95, .003), (1.35, -.001), (1.38, -.005)])); P = s.upper(.004, .02, .50, .092, .037, .045, .018, 18, .007, .012)
            add('ober', 'schuh', grid(P)); add('rand', 'schuh2', s.lip(.009, .035)); u = s.u(s.H[:, 0]); k = np.nonzero(u > .72)[0]; k = np.roll(k, -np.argmax(np.diff(np.concatenate([k, [k[0] + 72]]))) - 1); out = (P[:, k] - s.P[:, k].mean((0, 1))); out /= np.linalg.norm(out, axis=2)[..., None]; add('kappe', 'schuh2', grid((P[:, k] + out * .0022)[:7], False)); k = np.nonzero(u < .24)[0]; k = np.roll(k, -np.argmax(np.diff(np.concatenate([k, [k[0] + 72]]))) - 1); add('ferse', 'schuh2', grid((P[:, k] * 1 + (P[:, k] - P[:, k].mean((0, 1))) * .03)[:13], False))
            for sd in (1, -1):   # Seitenstreifen
                for q in range(2):
                    U_ = s.u(s.H[:, 0]); ii = [np.argmin(np.abs(U_ - a) + 10 * ((s.H[:, 1] - s.wm) * sd < 0)) for a in np.linspace(.40 + q * .075, .56 + q * .06, 8)]; tt = np.linspace(.74, .20, 8); W = []
                    for i, t in zip(ii, tt): a = t * 17; j = int(a); p0 = P[j, i] * (1 - a + j) + P[min(j + 1, 17), i] * (a - j); W.append([p0 + s.pos(s.n[i], 0.) * .0035 + d_ for d_ in (np.append(s.f, 0)[[0, 2, 1]] * -.0055, np.append(s.f, 0)[[0, 2, 1]] * .0055)])
                    add('streifen', 'schuh3', grid(np.array(W), False))
        elif kind == 'low':
            add('sohle', 'sohle', s.sole(T, [(0, -.003), (.06, .0), (.5, .002), (1.0, .002), (1.32, .0005), (1.35, -.003)])); P = s.upper(.003, .005, .53, .068, .038, .034, .013, 16, .003, .008); add('ober', 'schuh', grid(P)); add('rand', 'schuh2', s.lip(.005, .03)); u = s.u(s.H[:, 0]); k = np.nonzero(u > .80)[0]; k = np.roll(k, -np.argmax(np.diff(np.concatenate([k, [k[0] + 72]]))) - 1); out = (P[:, k] - P[:, k].mean((0, 1))); out /= np.linalg.norm(out, axis=2)[..., None]; add('kappe', 'sohle', grid((P[:, k] + out * np.where(np.arange(16) < 5, .0022, -.001)[:, None, None])[:6], False))
        elif kind == 'boot':
            add('sohle', 'sohle', s.sole(T, [(0, -.003), (.05, .003), (.8, .005), (1.0, .005), (1.02, .0)], spring=.008)); P = s.upper(-.001, .0, .50, .098, .040, .052, .016, 18, .009); c0 = s.col; ce = c0.mean(0); sh = []
            for k_, (y_, g_) in enumerate(((.112, 1.0), (.13, 1.01), (.15, 1.05), (.17, 1.10), (.188, 1.13))): r_ = ce + (c0 - ce) * g_; r_[:, 1] = y_; r_ -= s.pos(np.array([.010 * min(1, (k_ + 1) / 2), 0.]), 0.); sh.append(r_)
            s.P = np.concatenate([P, np.array(sh)]); s.col = sh[-1]; add('ober', 'schuh', grid(s.P)); add('rand', 'schuh2', s.lip(.006, .04))
        else:
            add('sohle', 'sohle', s.sole(T, [(0, -.004), (.05, -.001), (.7, .003), (1.0, .003), (1.02, -.001)], spring=.004)); P = s.upper(-.001, .012, .53, .062, .034, .034, .013, 20, .004, .012); add('ober', 'schuh', grid(P)); add('rand', 'schuh2', s.lip(.004, .025))
            u = s.u(s.H[:, 0]); k = np.nonzero(u > .50)[0]; k = np.roll(k, -np.argmax(np.diff(np.concatenate([k, [k[0] + 72]]))) - 1); o_ = s.pos(s.n[k], 0.) * .4 + [0, 1, 0]; o_ /= np.linalg.norm(o_, axis=1)[:, None]; W = np.stack([P[i, k] + o_ * q for i, q in ((12, .0002), (13, .0030), (15, .0034), (17, .0030), (18, .0002))]); add('steg', 'schuh2', grid(W, False)); u = s.u(s.H[:, 0]); k = np.nonzero(u > .66)[0]; k = np.roll(k, -np.argmax(np.diff(np.concatenate([k, [k[0] + 72]]))) - 1); add('naht', 'schuh2', tube(P[8, k] + [0, .0008, 0], .0017, 5)); ab = s.H[:, 0] < s.l0 + s.L * .27; j = np.nonzero(ab)[0]; j = np.roll(j, -np.argmax(np.diff(np.concatenate([j, [j[0] + 72]]))) - 1); a_ = s.H[j]; s_n = s.n[j]; add('absatz', 'sohle', grid(np.stack([s.pos(a_ * 1, -T - .000), s.pos(a_ + s_n * -.001, -T - .012), s.pos(a_.mean(0) + (a_ - a_.mean(0)) * .3, -T - .012)])))
        if kind in ('sneaker', 'boot', 'low'):
            if kind == 'sneaker': ls = np.linspace(.52, .70, 6)
            elif kind == 'low': ls = np.linspace(.55, .69, 5)
            else: ls = np.linspace(.545, .70, 5)
            tg = np.array([[s.top(l, w, .0015 + .002 * (1 - abs(w) / .02)) for w in np.linspace(-.019, .019, 7)] for l in np.linspace(.50, .73, 7)]); fr = s.col[np.argmax(s.u(s.H[:, 0]))]; tip = np.array([[fr + s.pos(np.array([-.004 * k, w]), 0.) + [0, .014 * k + .001, 0] for w in np.linspace(-.022, .022, 7)] for k in (2, 1, 0)]); add('zunge', 'schuh2', grid(np.concatenate([tip, tg]), False))
            for a, l in enumerate(ls):
                p = [s.top(l + (.008 if a % 2 else -.004) * np.sign(w), w, .0052 + .0014 * (1 - abs(w) / .02)) for w in np.linspace(-.021, .021, 9)]; add('senkel', 'senkel', tube(p, .0021, 5))
            c = s.top(ls[0] - .012, 0, .010)
            for d in (1, -1):
                w_ = np.linspace(0, np.pi, 11); add('schleife', 'senkel', tube([c + s.pos(np.array([.012 * np.sin(q) * .9 + .012 * (1 - np.cos(q)) * .4, d * .020 * (1 - np.cos(q)) / 1.1 * (1 if q < 2.2 else .85)]), 0.) + [0, .006 * np.sin(q) - .012 * (1 - np.cos(q)) / 2, 0] for q in w_], .0019, 5))
    return R, T + (.012 if kind == 'loafer' else 0)
if __name__ == '__main__':
    import rig, pack; B = rig.Body(); P = []
    for i, k in enumerate(('sneaker', 'low', 'boot', 'loafer')):
        R, T = build(B, k)
        for n, m, v, f, U, b in R: v = v + [i * .36, T, 0]; nn = cloth.fnormals(v, f); c = 0; F = []; [F.append([[a, 4 * j + q] for q, a in enumerate(g)]) for j, g in enumerate(f)]; P.append(pack.part(n, m, v, nn, F, np.concatenate(U)))
    pack.write('out/schuhe', P)
