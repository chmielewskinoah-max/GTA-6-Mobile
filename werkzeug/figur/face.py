"""Kopf, Augen, Wimpern als Teile."""
import sys, numpy as np, mh, skin, pack, tex
from PIL import Image, ImageDraw, ImageFilter
mouth = lambda v: v[np.unique(np.concatenate([np.nonzero(np.linalg.norm(mh.target('mouth/mouth-' + t + 'lip-volume-incr'), axis=1) > .02)[0] for t in ('lower', 'upper')]))][:, 1].mean()
def eye_tex(path, iris=(92, 62, 38), S=512):
    r = np.random.default_rng(2); y, x = np.mgrid[0:S, 0:S]; X = (x + .5) / S * 2 - 1; Y = (y + .5) / S * 2 - 1; R = np.hypot(X, Y); A = np.arctan2(Y, X)
    P = np.stack([X * 3, Y * 3, np.zeros_like(X)], -1); c = np.broadcast_to(np.array([226, 220, 214.]), (S, S, 3)).astype(float)
    ve = tex.fbm(np.stack([A * 4, R * 2.5, np.zeros_like(R)], -1), 3, 4); c = tex.mix(c, np.array([206, 120, 108.]), tex.sm(np.abs(ve - .5), .035, 0) * .35 * tex.sm(R, .34, .8)); c = tex.mix(c, np.array([200, 160, 150.]), tex.sm(R, .55, 1) * .5)
    ri = .335; fib = tex.fbm(np.stack([np.cos(A) * 9, np.sin(A) * 9, R * 3], -1), 2.2, 3); I = np.array(iris, float); q = R / ri
    ir = I * (.55 + 1.05 * fib[..., None]) * (1.25 - .55 * q[..., None]); ir = tex.mix(ir, I * [1.7, 1.45, 1.05], np.exp(-((q - .5) / .14) ** 2) * .45); ir = tex.mix(ir, np.array([20, 16, 14.]), tex.sm(q, .80, 1.0) * .85); ir = tex.mix(ir, np.array([8, 7, 7.]), 1 - tex.sm(q, .34, .42))
    c = tex.mix(c, ir, 1 - tex.sm(R, ri - .012, ri + .02)); gl = np.hypot((X + .115) / 1.0, (Y + .125) / 1.15); c = tex.mix(c, np.array([250, 250, 252.]), (1 - tex.sm(gl, .040, .062)) * .92); gl = np.hypot(X - .13, Y - .14); c = tex.mix(c, np.array([225, 225, 232.]), (1 - tex.sm(gl, .02, .06)) * .22); Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)).save(path)
def lash_tex(path, S=256):
    im = Image.new('L', (S * 4, S * 4)); d = ImageDraw.Draw(im); r = np.random.default_rng(4)
    for i in range(46):
        x = r.uniform(0, S * 4); l = r.uniform(.6, .98); lean = (x / S / 4 - .4) * 200 + r.normal(0, 30); p = [(x + lean * t * t, S * 4 * (1 - t * l)) for t in np.linspace(0, 1, 9)]
        for a, b, t in zip(p, p[1:], np.linspace(0, 1, 8)): d.line([a, b], fill=255, width=int(13 * (1 - t * .9)) + 2)
    a = im.resize((S, S), Image.LANCZOS); o = Image.new('RGBA', (S, S), (16, 12, 10, 0)); o.putalpha(a); o.save(path)
def ball(c, r, side, aim=(0, 0), n=18, m=28):
    """Augapfel, Textur von vorn projiziert (Rand = 100 Grad)"""
    v, uv, f = [], [], []; k = np.radians(100)
    for i in range(n + 1):
        th = k * (i / n) ** .9
        for j in range(m + 1):
            a = 2 * np.pi * j / m; bump = 1 + .035 * np.exp(-(th / .38) ** 4); d = np.array([np.sin(th) * np.cos(a), np.sin(th) * np.sin(a), np.cos(th)]); v.append(d * bump * r); q = th / k; uv.append((.5 + .5 * q * np.cos(a), .5 + .5 * q * np.sin(a)))
    v = np.array(v); yaw, pit = np.radians(aim[0]) * 1, np.radians(aim[1]); cy, sy, cx, sx = np.cos(yaw), np.sin(yaw), np.cos(pit), np.sin(pit); v = v @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]).T @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]).T
    for i in range(n):
        for j in range(m): a = i * (m + 1) + j; f.append([[q, q] for q in (a, a + m + 1, a + m + 2, a + 1)])
    return v + c, v / r, np.array(uv), f
def parts(v, J, G, vt, region=None):
    head, rest = skin.split(); inner = [q for q in rest if .74 < vt[q[0][1], 0] < .94 and vt[q[0][1], 1] < .15]; n = skin.vnormals(v, G['body']); out = [pack.part('kopf', 'kopf', v, n, head, skin.HU(vt), mask=region if region is not None else np.zeros((len(v), 2)))]
    out.append(pack.part('mund', 'mund', v, n, inner, vt))
    for s, q in (('L', 1), ('R', -1)):
        i = np.unique([c[0] for f in G[f'helper-{s.lower()}-eye'] for c in f]); lo, hi = v[i].min(0), v[i].max(0); c = (lo + hi) / 2; r = (hi[0] - lo[0]) / 2
        ev, en, eu, ef = ball(c - [0, 0, 0], r * 1.0, q, (q * 1.5, 0)); out.append(pack.part('auge' + s, 'auge', ev, en, ef, eu))
        for up in (2,):
            F = G[f'helper-{s.lower()}-eyelashes-{up}']; k = np.unique([a[0] for f in F for a in f]); d = np.linalg.norm(v[k] - c, axis=1); t = np.zeros(len(v)); t[k] = np.clip((d - np.percentile(d, 8)) / (np.percentile(d, 92) - np.percentile(d, 8)), 0, 1); X = v[k, 0]; sX = np.zeros(len(v)); sX[k] = np.abs(X - c[0] + q * r) / (2 * r)
            uv = np.stack([sX * 1.0, t * (1.0 if up == 2 else 1.5)], 1); nn = np.zeros_like(v); nn[k] = (v[k] - c) / d[:, None]
            out.append(pack.part(f'wimpern{s}{up}', 'wimpern', v, nn, [[[a[0], a[0]] for a in f] for f in F], uv))
    return out
if __name__ == '__main__':
    v = mh.finish(mh.shape(skin.rec)); _, vt, G = mh.base(); J = mh.joints(v)
    eye_tex('out/eye.png'); lash_tex('out/lash.png'); my = mouth(v); E = J['eye.L'][0]; m = np.zeros((len(v), 2)); m[:, 0] = skin.beard_zone(v, E, my, sys.argv[1] if len(sys.argv) > 1 else 'full'); h, _ = skin.hairline(v, E); m[:, 1] = tex.sm(h, -.004, .008)
    P = parts(v, J, G, vt, m); n = skin.vnormals(v, G['body']); low = [f for f in skin.split()[1] if v[f[0][0], 1] > 1.2 and not (.74 < vt[f[0][1], 0] < .94 and vt[f[0][1], 1] < .15)]; P.append(pack.part('rumpf', 'haut', v, n, low, vt)); pack.write('out/kopf', P)
