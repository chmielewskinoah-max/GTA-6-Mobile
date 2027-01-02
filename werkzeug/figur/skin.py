import sys, numpy as np, mh, pose, tex
from tex import sm, mix
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree
import bpy, mathutils, mathutils.bvhtree as bt
BODY = {**mh.macro(.72,.40,.55,.80,(.62,.2,.18)), 'armslegs/l-upperarm-shoulder-muscle-incr':.05,'armslegs/l-upperarm-muscle-incr':.12,'armslegs/l-lowerarm-muscle-incr':.15,'torso/torso-vshape-incr':.08,'torso/torso-scale-horiz-decr':.48,'neck/neck-scale-horiz-incr':.12}
FACE = {'chin/chin-width-incr':.28,'chin/chin-prominent-incr':.22,'chin/chin-bones-incr':.45,'chin/chin-height-incr':.12,'cheek/l-cheek-bones-incr':.35,'cheek/l-cheek-volume-decr':.32,'head/head-fat-decr':.25,'eyebrows/eyebrows-trans-down':.42,'eyebrows/eyebrows-trans-forward':.25,
 'mouth/mouth-upperlip-volume-decr':.32,'mouth/mouth-lowerlip-volume-decr':.24,'mouth/mouth-scale-horiz-incr':.12,'mouth/mouth-upperlip-middle-down':.62,'mouth/mouth-lowerlip-middle-up':.60,'nose/nose-scale-vert-incr':.10,'nose/nose-hump-incr':.12,'nose/nose-point-width-decr':.15,'nose/nose-scale-horiz-decr':.14,'eyes/l-eye-scale-incr':.12,'ears/l-ear-wing-decr':.35,'ears/l-ear-scale-decr':.15}
import os
EX = 'expression/units/caucasian/'; MIEN = {'A': {}, 'B': {EX + 'mouth-compression': .30, EX + 'eye-left-slit': .12, EX + 'eye-right-slit': .12, EX + 'eyebrows-left-down': .18, EX + 'eyebrows-right-down': .18}, 'C': {EX + 'mouth-compression': .25, EX + 'mouth-corner-puller': .16, EX + 'eyebrows-left-down': .12, EX + 'eyebrows-right-down': .12}}
FACE.update({'mouth/mouth-upperlip-volume-decr': .48, 'mouth/mouth-lowerlip-volume-decr': .46})
def both(**k): return {EX + n.replace('_', '-').replace('SIDE', s): w for n, w in k.items() for s in (('left', 'right') if 'SIDE' in n else ('',))}
MIEN['D'] = both(eye_SIDE_opened_up=.35, mouth_compression=.45, mouth_corner_puller=.14, eyebrows_SIDE_down=.10)
MIEN['E'] = both(eye_SIDE_opened_up=.60, mouth_compression=.55, mouth_corner_puller=.22, eyebrows_SIDE_down=.05)
MIEN['G'] = {**both(eye_SIDE_opened_up=.85, mouth_compression=.52, mouth_corner_puller=.18, eyebrows_SIDE_down=.12), 'eyes/l-eye-height2-incr': .12, 'mouth/mouth-lowerlip-height-decr': .30, 'mouth/mouth-lowerlip-volume-decr': .62}
MIEN['H'] = {**MIEN['G'], **both(eye_SIDE_opened_up=.70, mouth_corner_puller=.30, eyebrows_SIDE_down=.22), 'eyes/l-eye-eyefold-concave': .35}
KANTE = {'chin/chin-width-incr': .36, 'chin/chin-bones-incr': .72, 'chin/chin-prominent-incr': .34, 'cheek/l-cheek-bones-incr': .55, 'cheek/l-cheek-volume-decr': .55, 'head/head-fat-decr': .45, 'mouth/mouth-lowerlip-height-decr': .22, 'mouth/mouth-lowerlip-volume-decr': .50, 'mouth/mouth-upperlip-volume-decr': .40}
MIEN['I'] = {**KANTE, **both(eye_SIDE_opened_up=.45, eye_SIDE_slit=.25, mouth_compression=.45, eyebrows_SIDE_down=.45)}
MIEN['J'] = {**KANTE, **both(eye_SIDE_opened_up=.50, eye_SIDE_slit=.35, mouth_compression=.50, eyebrows_SIDE_down=.70), 'eyes/l-eye-corner2-up': .35, 'mouth/mouth-angles-down': .12}
MIEN['K'] = {**KANTE, **both(eye_SIDE_opened_up=.60, eye_SIDE_slit=.45, mouth_compression=.40, eyebrows_SIDE_down=.90), 'eyes/l-eye-corner1-down': .30, 'eyes/l-eye-corner2-up': .50, 'mouth/mouth-angles-down': .20, 'eyebrows/eyebrows-angle-down': .25}
KANTE.update({'mouth/mouth-lowerlip-middle-up': .84, 'mouth/mouth-lowerlip-height-decr': .40, 'mouth/mouth-lowerlip-volume-decr': .62})
MIEN['L'] = {**KANTE, **both(eye_SIDE_opened_up=.80, eye_SIDE_slit=.42, mouth_compression=.55, eyebrows_SIDE_down=.72), 'eyes/l-eye-corner2-up': .42, 'mouth/mouth-angles-down': .08, 'eyebrows/eyebrows-angle-down': .08}
MIEN['M'] = {**MIEN['L'], **both(eye_SIDE_opened_up=.80, eye_SIDE_slit=.50, eyebrows_SIDE_down=.85), 'head/head-square': .30, 'eyebrows/eyebrows-trans-down': .58, 'chin/chin-jaw-drop-decr': .20, 'neck/neck-scale-horiz-incr': .22}
MIEN['N'] = {**MIEN['L'], **both(eye_SIDE_opened_up=1.0, eye_SIDE_slit=.50, mouth_open=-.05, mouth_compression=.45, eyebrows_SIDE_down=.75), 'head/head-square': .10, 'eyebrows/eyebrows-trans-down': .52, 'neck/neck-scale-horiz-incr': .18, 'mouth/mouth-lowerlip-middle-up': .62, 'mouth/mouth-lowerlip-volume-decr': .55}
MIEN['O'] = {**MIEN['N'], **both(eye_SIDE_opened_up=1.0, eye_SIDE_slit=.62, mouth_open=-.10, mouth_compression=.30, eyebrows_SIDE_down=.85), 'cheek/l-cheek-inner-decr': .30, 'cheek/l-cheek-bones-incr': .70}
# glücklich: gleiches Gesicht wie 'O', aber mit dem freundlichen Ausdruck aus 'G'
MIEN['P'] = {**{k: w for k, w in MIEN['O'].items() if k.split('/')[0] in ('chin', 'cheek', 'head', 'neck')}, **MIEN['G'], **both(eye_SIDE_opened_up=.80, mouth_open=-.08, mouth_compression=.42, mouth_corner_puller=.34, eyebrows_SIDE_down=.52), 'mouth/mouth-lowerlip-middle-up': .62, 'eyebrows/eyebrows-trans-down': .34}
MIEN['F'] = both(eye_SIDE_opened_up=.60, mouth_compression=.55, mouth_corner_puller=.10, eyebrows_SIDE_down=.30)
rec = {**BODY, **FACE, **MIEN[os.environ.get('MIENE', 'O')]}
HU = lambda uv: np.stack([(uv[..., 0] - .638) / .36, (uv[..., 1] - .145) / .68], -1)
def split():
    bv, vt, G = mh.base(); bv = np.asarray(bv); lo = np.percentile(bv[[a[0] for f in G['body'] for a in f], 1], 100) - 2.6; head, rest = [], []
    for f in G['body']:
        c = np.mean([vt[a[1]] for a in f], 0); (head if c[0] > .638 and .14 < c[1] < .83 and bv[f[0][0], 1] > lo else rest).append(f)
    return head, rest
def tris(F): return np.array([[f[0], f[i], f[i + 1]] for f in F for i in range(1, len(f) - 1)])
def ao(v, faces, idx, nrm, n=48, dist=.09):
    B = bt.BVHTree.FromPolygons([tuple(p) for p in v], [[c[0] for c in f] for f in faces]); r = np.random.default_rng(1).normal(size=(n, 3)); r /= np.linalg.norm(r, axis=1)[:, None]; o = np.ones(len(v))
    for i in idx:
        d = r * np.sign(r @ nrm[i])[:, None]; s = 0; w = 0
        for q in d:
            c = q @ nrm[i]; h = B.ray_cast(tuple(v[i] + nrm[i] * .0008), tuple(q), dist); w += c; s += c * (1 if h[0] is None else h[3] / dist * .8)
        o[i] = s / w
    return o
def vnormals(v, faces):
    T = tris(faces)[:, :, 0]; n = np.zeros_like(v); c = np.cross(v[T[:, 1]] - v[T[:, 0]], v[T[:, 2]] - v[T[:, 0]])
    for k in range(3): np.add.at(n, T[:, k], c)
    l = np.linalg.norm(n, axis=1); l[l == 0] = 1; return n / l[:, None]
def zone(*ts):
    d = sum(np.linalg.norm(mh.target(t) + (mh.target(t.replace('/l-', '/r-')) if '/l-' in t else 0), axis=1) for t in ts); return np.clip(d / np.percentile(d[d > 0], 96), 0, 1)
def beard_zone(v, E, my, style):
    """Bartzone 0..1 je Punkt. my = Mundhöhe"""
    ax, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; ey = E[1]; ci = np.interp
    top = ci(z, [.010, .030, .045, .070, .100, .125, .145], [ey - .002, ey - .004, ey - .030, ey - .060, my + .012, my + .017, my + .018])
    low = ci(z, [.000, .030, .060, .090, .120, .150], [my - .012, my - .034, my - .055, my - .078, my - .082, my - .080])
    lips = zone('mouth/mouth-lowerlip-volume-incr', 'mouth/mouth-upperlip-volume-incr'); sk = sm(z, .050, .062) * sm(y, low - .006, low + .010) * (1 - sm(lips, .12, .4))
    full = sk * (1 - sm(y, top - .012, top + .004)); nose = zone('nose/nose-scale-horiz-incr'); full = full * (1 - sm(nose, .25, .55) * sm(y, my + .014, my + .020))
    tache = full * sm(y, my + .002, my + .007) * (1 - sm(ax, .026, .036)); chin = full * (1 - sm(y, my - .010, my - .004)) * (1 - sm(ax, .020, .032)) * sm(z, .10, .125); link = full * (1 - sm(np.abs(ax - .030), .004, .009)) * sm(z, .11, .125) * (1 - sm(y, my + .006, my + .012)) * sm(y, my - .03, my - .02)
    return {'none': 0 * full, 'full': full, 'stubble': full * .62, 'tache': tache, 'goatee': np.maximum(np.maximum(tache, chin), link)}[style]
HL = ([0, 14, 27, 40, 52, 62, 70, 77, 84, 92, 102, 112, 122, 134, 150, 180], [.069, .070, .071, .063, .046, .030, .004, -.012, .004, .012, .008, -.008, -.030, -.052, -.066, -.070])
def hairline(p, E):
    """>0 = innerhalb der Haare (Meter über der Haarlinie)"""
    a = np.degrees(np.arctan2(np.abs(p[:, 0]), p[:, 2] - .045)); return p[:, 1] - E[1] - np.interp(a, *HL), a
if __name__ == '__main__':
    S = int(sys.argv[1]) if len(sys.argv) > 1 else 2048
    part = sys.argv[2] if len(sys.argv) > 2 else 'pre'; import time; t0 = time.time(); cache = f'out/head_{S}.npz'
    v = mh.finish(mh.shape(rec)); _, vt, G = mh.base(); head, rest = split(); J = mh.joints(v); E = J['eye.L'][0]; T = tris(head)
    if part == 'pre':
        n = vnormals(v, G['body']); ids = np.unique([c[0] for f in head for c in f]); A = ao(v, G['body'] + G['helper-l-eye'] + G['helper-r-eye'], ids, n); print('ao', round(time.time() - t0, 1))
        lips = zone('mouth/mouth-lowerlip-volume-incr', 'mouth/mouth-upperlip-volume-incr'); ear = zone('ears/l-ear-scale-incr'); nose = zone('nose/nose-point-up'); cheek = zone('cheek/l-cheek-volume-incr'); bag = zone('eyes/l-eye-bag-incr')
        at = np.concatenate([v, A[:, None], lips[:, None], ear[:, None], nose[:, None], cheek[:, None], bag[:, None], n], 1)[T[:, :, 0]]
        im, ok = tex.raster(HU(vt[T[:, :, 1]]), at.astype(np.float32), S); np.savez(cache, im=im, ok=ok); print('raster', round(time.time() - t0, 1)); sys.exit()
    q_ = np.load(cache); im, ok = q_['im'], q_['ok']
    P = im[..., :3]; AO, L, EA, NO, CH, BG = np.moveaxis(im[..., 3:9], -1, 0); N = im[..., 9:]; r = np.random.default_rng(5)
    KP = np.argwhere(ok); KT = cKDTree(P[ok], balanced_tree=False, compact_nodes=False); mm = 1 / np.median(np.linalg.norm(P[1:, :][ok[1:, :] & ok[:-1, :]] - P[:-1, :][ok[1:, :] & ok[:-1, :]], axis=1)) / 1000
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; ax = np.abs(x); ey, ez = E[1], E[2]
    if part == 'color':
        f = lambda q, k=4: tex.fbm(P, q, k)
        base = np.array([205, 156, 126.]); c = np.broadcast_to(base, P.shape).astype(np.float32)
        c = c * (1 + (f(28) - .5)[..., None] * [.10, .14, .16]); c = c * (1 + (f(160) - .5)[..., None] * [.10, .13, .14])
        front = sm(N[..., 2], .1, .7); e_ = lambda fs: {tuple(sorted((g[i][0], g[(i + 1) % len(g)][0]))) for g in fs for i in range(len(g))}; nb = np.unique(list(e_(head) & e_(rest))); nah = sm(cKDTree(v[nb]).query(P.reshape(-1, 3), workers=2)[0].reshape(P.shape[:2]), .002, .05)   # zur Halsnaht hin gleiche Farbe wie der Körper (bodyskin.py)
        red = nah * np.clip(.22 * CH * sm(y, 1.63, 1.655) + .5 * NO + .42 * EA + .16 * sm(ey - .085 - y, 0, .02) * front, 0, .6) * (.8 + .4 * f(45)); c = mix(c, np.array([196, 104, 88.]), np.clip(red * .62, 0, 1))
        # Augenumgebung: Lider wärmer/dunkler, Schatten darunter
        d = np.sqrt(((ax - E[0]) / 1.25) ** 2 + (y - ey) ** 2); g = sm(.030 - d, 0, .018) * (z > .1); c = mix(c, np.array([176, 126, 104.]), g * .20)
        c = mix(c, np.array([190, 142, 118.]), np.clip(BG, 0, 1) * .22)
        lid = sm(.0155 - np.sqrt((ax - E[0]) ** 2 + (y - ey) ** 2 + (z - ez) ** 2) + .0015, 0, .0012) * (z > .1); c = mix(c, np.array([186, 120, 104.]), lid * .4)
        # Bartzone minimal kühler
        my = v[mh.target('mouth/mouth-lowerlip-volume-incr').any(1)][:, 1].mean(); beard = sm(ey - .052 - .35 * np.maximum(0, ax - .02) * 0 - y, 0, .02) * sm(z, .02, .06) * (1 - np.clip(L * 1.5, 0, 1)); c = mix(c, np.array([168, 138, 124.]), beard * .16)
        # Lippen
        li = sm(L, .20, .55); lc = np.array([178, 116, 100.]) * (1 + (f(220, 3) - .5)[..., None] * .22); c = c + (lc - c) * (li * .55)[..., None]
        # Mundspalte, Nasenlöcher, Falten: Umgebungsschatten
        a = 1 - (1 - np.clip(AO, 0, 1)) * nah; c = c * (1 - (1 - a)[..., None] ** 1.2 * np.array([.50, .62, .66]))
        # feine Poren und Sprenkel
        por = tex.fbm(P, 900, 2); c = c * (1 - .05 * sm(por, .52, .75)[..., None])
        # Muttermale / leichte Sommersprossen
        print('Pixel pro mm', round(float(mm), 2))
        img = Image.fromarray(np.clip(tex.pad(c, ok), 0, 255).astype(np.uint8)); dr = ImageDraw.Draw(img, 'RGBA')
        for q, rr in (((.041, 1.632, .13), 1.0), ((-.052, 1.668, .115), .7), ((-.02, 1.603, .15), .6), ((.06, 1.60, .06), 1.1), ((-.035, 1.745, .14), .6)):
            i = KP[KT.query(q)[1]]; R = rr * mm; dr.ellipse((i[1] - R, i[0] - R, i[1] + R, i[0] + R), fill=(92, 56, 42, 170))
        img.save('out/head_color.png')
        # Höhen: Poren, Lippenrillen, Stirnlinien, Knitter ums Auge
        h = -.55 * sm(por, .5, .78) * (1 - li) + .35 * (tex.fbm(P, 420, 2) - .5)
        h += li * .9 * (tex.noise(np.stack([x * 900, y * 160, z * 160], -1), 1) - .5)
        h += -.30 * np.exp(-((np.mod(y - ey, .0095) - .0047) / .0008) ** 2) * sm(y, ey + .036, ey + .046) * (1 - sm(y, ey + .062, ey + .07)) * sm(.05 - ax, 0, .02)
        Image.fromarray(tex.normals(tex.pad(h, ok), 1.15 * S / 2048)).save('out/head_normal.png')
        rough = .56 - .10 * NO - .07 * sm(y, ey + .03, ey + .06) * front - .16 * li + .10 * (f(90) - .5) + .06 * beard - .05 * g; ro = tex.pad(np.clip(rough, .2, .9), ok); Image.fromarray((np.stack([np.ones_like(ro), ro, np.zeros_like(ro)], -1) * 255).astype(np.uint8)).save('out/head_rough.png')
        print('farbe', round(time.time() - t0, 1)); sys.exit()
    # ---------- Haarmaske: R Brauen, G Stoppeln (Bart + Kopfhaut) ----------
    M = Image.new('RGB', (S, S)); q = [Image.new('L', (2 * S, 2 * S)) for _ in range(2)]; D = [ImageDraw.Draw(k) for k in q]
    Q = [[], []]
    def stroke(k, p, t, ln, w, a):
        t = np.asarray(t, float); t /= np.linalg.norm(t); Q[k].append((*p, *(t * ln), max(1, round(w)), int(a)))
    def flush(k, seg):
        A_ = np.array(Q[k]); st = A_[:, None, :3] + A_[:, None, 3:6] * np.linspace(0, 1, seg)[None, :, None]; ii = KT.query(st.reshape(-1, 3), workers=2, eps=.3)[1].reshape(len(A_), seg); uv = KP[ii]
        for u, w, a in zip(uv, A_[:, 6], A_[:, 7]):
            if np.abs(np.diff(u, axis=0)).max() < 40: D[k].line([(int(b) * 2 + 1, int(a_) * 2 + 1) for a_, b in u], fill=int(a), width=int(w))
    fr = ok & (N[..., 2] > .2) & (y > ey) & (y < ey + .05) & (z > .08); FT = cKDTree(np.stack([ax[fr], y[fr]], 1)[::7]); FZ = z[fr][::7]; zb = lambda a_, b_: FZ[FT.query((a_, b_))[1]]
    for side in (1, -1):
        for _ in range(1500):
            t = r.beta(1.15, 1.25); cx = .0135 + .047 * t; cy = ey + .0160 + .0026 * t - .006 * max(0, t - .74) ** 1.2 * 3; wid = .0041 * (1 - .70 * t ** 1.8) * (.62 + .38 * min(1, t / .18))
            o = r.uniform(-1, 1); yy = cy + o * wid; p3 = (side * cx, yy, zb(cx, yy))
            an = np.radians(np.interp(t, [0, .12, .45, 1], [80, 52, 22, -14]) - o * 16 + r.normal(0, 7)); stroke(0, p3, (side * np.cos(an), np.sin(an), 0), r.uniform(.0045, .0085) * (1 - .3 * t), .17 * 2 * mm * r.uniform(.8, 1.3), r.uniform(170, 255))
    # Stoppeln
    tr = v[T[:, :, 0]]; ar = np.linalg.norm(np.cross(tr[:, 1] - tr[:, 0], tr[:, 2] - tr[:, 0]), axis=1) / 2; ce = tr.mean(1); tn = np.cross(tr[:, 1] - tr[:, 0], tr[:, 2] - tr[:, 0]); tn /= np.linalg.norm(tn, axis=1)[:, None] + 1e-12
    bz = (ce[:, 1] < ey - .018) & (ce[:, 1] > ey - .20) & (ce[:, 2] > -.02); sz = (ce[:, 1] > ey - .075) & ~((ce[:, 2] > .105) & (ce[:, 1] < ey + .055))
    for z_, dens, ln, wd in ((bz, 62e4, (.0007, .0016), .15), (sz, 175e4, (.0009, .0021), .10)):   # Kopfhaar fein und dicht, damit der Übergang nicht gesprenkelt wirkt
        w = ar * z_; N_ = int(w.sum() * dens); ti = r.choice(len(w), N_, p=w / w.sum()); u = r.random((N_, 2)); u[u.sum(1) > 1] = 1 - u[u.sum(1) > 1]; pp = tr[ti, 0] + u[:, :1] * (tr[ti, 1] - tr[ti, 0]) + u[:, 1:] * (tr[ti, 2] - tr[ti, 0])
        for p3, nn in zip(pp, tn[ti]):
            t = np.array([0, -1, .15]) + r.normal(0, .35, 3); t -= nn * (t @ nn); stroke(1, p3, t, r.uniform(*ln), wd * 2 * mm, r.uniform(130, 255))
        print('Striche', N_)
    flush(0, 4); flush(1, 2); print('maske', round(time.time() - t0, 1))
    Image.merge('RGB', (*[Image.fromarray(tex.pad(np.array(k.resize((S, S), Image.LANCZOS)), ok)) for k in q], Image.new('L', (S, S)))).save('out/head_mask.png')
