"""Schnitte: jedes Teil = Netz + Stoffkoordinaten (Meter) + Zonen. Ergebnis wird in out/w_<name>.npz gemerkt."""
import sys, numpy as np, rig, cloth, skin, pack, tex, bpy
from cloth import *
sm = tex.sm; rnd = np.random.default_rng(4)
class Pattern:
    def __init__(s, B):
        s.B = B; s.v, s.f, s.k = mesh_of(B); W = B.W[s.k]; ix = rig.BONES.index; s.arm = sum(W[:, ix(b)] for b in ('shoulderL', 'elbowL', 'handL', 'shoulderR', 'elbowR', 'handR')); s.J = {b: B.joint[ix(b)] for b in rig.BONES}
    def armt(s, p):
        """Weg am Arm entlang ab Schulter (m) und Winkel um den Arm, 0 = außen"""
        q = p * [1, 1, 1]; sg = np.where(q[:, 0] >= 0, 1., -1.); q = np.stack([np.abs(q[:, 0]), q[:, 1], q[:, 2]], 1); a, b, c = s.J['shoulderL'], s.J['elbowL'], s.J['handL']; L1 = np.linalg.norm(b - a); L2 = np.linalg.norm(c - b); d1 = (b - a) / L1; d2 = (c - b) / L2
        t1 = (q - a) @ d1; t2 = (q - b) @ d2; lo = t2 > 0; t = np.where(lo, L1 + t2, np.minimum(t1, L1)); ax = np.where(lo[:, None], b + d2 * t2[:, None], a + d1 * t1[:, None]); r = q - ax; ang = np.arctan2(r[:, 2], r[:, 0] * .9 + r[:, 1] * .2); return t, ang, np.linalg.norm(r, axis=1), sg
def loops(f):
    """Randschleifen, geordnet (Richtung wie Flächenumlauf)"""
    from collections import Counter; E = [(q[i], q[(i + 1) % len(q)]) for q in f for i in range(len(q))]; S = set(E); nx = {a: b for a, b in E if (b, a) not in S}; out = []
    while nx:
        a = next(iter(nx)); l = []
        while a in nx: l.append(a); a = nx.pop(a)
        out.append(l)
    return out
def band(v, n, loop, profile, uvs=1.0, side=None):
    """Streifen am Rand: profile = [(entlang nach außen, Höhe über Stoff)] in Metern -> Punkte, Flächen, uv"""
    p = v[loop]; K = len(p); t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; nn = n[loop]; b = np.cross(t, nn); b /= np.linalg.norm(b, axis=1)[:, None] + 1e-9; nn = np.cross(b, t)
    if side is not None: b = b * side
    for _ in range(4): b = (np.roll(b, 1, 0) + b * 2 + np.roll(b, -1, 0)); b /= np.linalg.norm(b, axis=1)[:, None]; nn = (np.roll(nn, 1, 0) + nn * 2 + np.roll(nn, -1, 0)); nn /= np.linalg.norm(nn, axis=1)[:, None]
    V = np.concatenate([p + b * a + nn * h for a, h in profile]); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([p, p[:1]]), axis=0), axis=1))]); d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(np.array(profile), axis=0).T))]); F, U = [], []
    for i in range(len(profile) - 1):
        for j in range(K):
            j2 = (j + 1) % K; F.append([i * K + j, i * K + j2, (i + 1) * K + j2, (i + 1) * K + j]); U.append([(s[j], d[i]), (s[j + 1], d[i]), (s[j + 1], d[i + 1]), (s[j], d[i + 1])])
    return V, F, np.array(U) * uvs
class Piece:
    """Sammelt Flächen mit eigener uv je Ecke, Material und Gewichten"""
    def __init__(s): s.P = []
    def add(s, name, mat, v, f, uv, soft=True, col=None): s.P.append(dict(name=name, mat=mat, v=np.asarray(v), f=[list(map(int, q)) for q in f], uv=[np.asarray(u, float) for u in uv], col=col)); return s
def save(path, P): import pickle; pickle.dump(P.P, open(path, 'wb'))
def top_uv(A, v0, f, arm):
    """Stoffkoordinaten Oberteil: Rumpf um die Körperachse, Ärmel um den Arm"""
    t, ang, r, sg = A.armt(v0); th = np.arctan2(v0[:, 0], v0[:, 2] - .005); U = []; zone = []
    for q in f:
        if arm[q].mean() > .5: a = ang[q].copy(); a = np.where(a - a[0] > np.pi, a - 2 * np.pi, np.where(a - a[0] < -np.pi, a + 2 * np.pi, a)); U.append(np.stack([a * .068 * sg[q] + 3, -t[q]], 1)); zone.append(1)
        else: a = th[q].copy(); a = np.where(a - a[0] > np.pi, a - 2 * np.pi, np.where(a - a[0] < -np.pi, a + 2 * np.pi, a)); U.append(np.stack([a * .165, v0[q, 1]], 1)); zone.append(0)
    return U, np.array(zone)
def leg_uv(v0, f, J):
    s = np.array([np.sign(v0[q, 0].mean()) or 1 for q in f]); U = []
    for q, k in zip(f, s):
        y = v0[q, 1]; cx = np.interp(y, [.07, .53, .85, .98], [J['footL'][0], J['kneeL'][0], .098, .085]); cz = np.interp(y, [.07, .53, .98], [.0, .02, .0]); a = np.arctan2(v0[q, 0] * k - cx, v0[q, 2] - cz); a = np.where(a < -np.pi * .5 - .0 , a + 2 * np.pi, a) if False else a; a = np.where(a - a[0] > np.pi, a - 2 * np.pi, np.where(a - a[0] < -np.pi, a + 2 * np.pi, a)); U.append(np.stack([a * k * .095, y], 1))
    return U
def convex(v, arm, y0=.94, y1=1.50):
    """Rumpfquerschnitte konvex machen, damit sich der Stoff nicht in Rücken- und Brustrinne sammelt"""
    from scipy.spatial import ConvexHull; from scipy.ndimage import gaussian_filter1d, map_coordinates
    ys = np.arange(y0, y1, .015); an = np.linspace(-np.pi, np.pi, 181); D = np.stack([np.sin(an), np.cos(an)], 1); R = np.zeros((len(ys), 181)); q = (arm < .35) & (np.abs(v[:, 0]) < .215)
    for i, y in enumerate(ys):
        p = v[q & (np.abs(v[:, 1] - y) < .013)][:, [0, 2]]
        if len(p) < 12: R[i] = R[i - 1]; continue
        E = ConvexHull(p).equations; g = D @ E[:, :2].T; R[i] = np.where(g > 1e-6, -E[:, 2] / np.maximum(g, 1e-6), 9).min(1)
    R = gaussian_filter1d(R, 1.5, axis=0); th = np.arctan2(v[:, 0], v[:, 2]); r = np.hypot(v[:, 0], v[:, 2]); t = map_coordinates(R, [np.clip((v[:, 1] - y0) / .015, 0, len(ys) - 1), (th + np.pi) / (2 * np.pi) * 180], order=1); k = np.maximum(0, t - r) * (1 - sm(arm, .1, .5)) * (1 - sm(v[:, 1], 1.42, 1.49)) * sm(v[:, 1], y0 - .02, y0); u = v.copy(); u[:, 0] += np.sin(th) * k; u[:, 2] += np.cos(th) * k; return u
def top(A, name, neck, sleeve, hem, off, sub=2, smooth_it=8, sim=None, extra_cut=(), shape=None):
    """neck=(vorn,hinten Höhe), sleeve = Ärmellänge ab Schulter, hem = Saumhöhe"""
    v, f = A.v, A.f; J = A.J; cl = lambda p: abs(p[0]) > .17 and p[1] < J['shoulderL'][1] + .02
    d = J['elbowL'] - J['shoulderL']; d1 = d / np.linalg.norm(d); d2 = J['handL'] - J['elbowL']; L1 = np.linalg.norm(d); d2 = d2 / np.linalg.norm(d2); pl = []
    for s in (1, -1):
        M = np.array([s, 1, 1]); c = J['shoulderL'] + d1 * sleeve if sleeve < L1 else J['elbowL'] + d2 * (sleeve - L1); n = d1 if sleeve < L1 else d2; pl.append((c * M, n * M, lambda p, s=s: p[0] * s > .19))
    ny, ns = neck; pl.append(([0, ny, 0], [0, 1, ns], lambda p: abs(p[0]) < .17 and p[1] > 1.36)); cy = max(hem, .925); pl.append(([0, cy, 0], [0, -1, 0], lambda p: abs(p[0]) < .24)); pl += list(extra_cut)
    # Beinteile unter dem Schritt wegwerfen
    v, f = cut(v, f, pl); v, f, _ = drop(v, f); W = A.B.weights_at(v); ix = rig.BONES.index
    v, f = subdiv(v, f, sub); W = A.B.weights_at(v); arm = np.clip(sum(W[:, ix(b)] for b in ('shoulderL', 'elbowL', 'handL', 'shoulderR', 'elbowR', 'handR')), 0, 1); n = fnormals(v, f); n = smooth(n, f, 12); n /= np.linalg.norm(n, axis=1)[:, None]; v0 = v.copy(); t, ang, r, sg = A.armt(v)
    # unter der Taille: glatte, geschlossene Form statt Po/Schritt, nach unten bis zum Saum gestreckt
    o = off(v, arm, t); v = v + n * o[:, None]; k = (1 - sm(v0[:, 1], .95, 1.06)) * (arm < .3); th = np.arctan2(v[:, 0], v[:, 2] - .0); e = 2.3; A_, F_, H_ = .178, .112, .122; om = o.mean() if len(o) else 0; ox = np.where(arm < .3, o, 0); R = 1 / (np.abs(np.sin(th)) ** e / (A_ + ox) ** e + np.abs(np.cos(th)) ** e / (np.where(np.cos(th) > 0, F_, H_) + ox) ** e) ** (1 / e)
    v[:, 0] += k * (np.sin(th) * R - v[:, 0]); v[:, 2] += k * (np.cos(th) * R - v[:, 2])
    if hem < cy: y = v0[:, 1].copy(); q = (arm < .3) & (y < 1.10); v[q, 1] += (np.interp(y[q], [cy, 1.10], [hem, 1.10]) - y[q]); v0 = v0.copy(); v0[q, 1] = np.interp(y[q], [cy, 1.10], [hem, 1.10])
    v = smooth(convex(v, arm), f, smooth_it)
    if shape: v = shape(v, v0, arm, t)
    return v, f, v0, arm, t
