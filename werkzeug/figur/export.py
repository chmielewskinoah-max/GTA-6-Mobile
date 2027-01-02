"""Spielformat: export.py kopf | tex | <outfit>…   ->  $ZIEL/*.fig (Kopf-JSON + Binärdaten) + webp"""
import sys, json, struct, os, numpy as np, bpy
import outfits, detail, rig, mh, skin, face, styles, pack, cloth, tex
from detail import Fit
from scipy.spatial import cKDTree
from PIL import Image
Z = os.environ.get('ZIEL', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'figur')); os.makedirs(Z, exist_ok=True); IX = rig.BONES.index
MB = {'kraft': dict(m=.98, w=.46), 'masse': dict(m=.70, w=.78)}   # Körper-Regler
def recbody(m=.72, w=.40): r = {**skin.rec}; [r.pop(k) for k in list(r) if k.startswith('macrodetails')]; b = mh.macro(m, w, .55, .80, (.62, .2, .18)); r.update(b); return r
MF = {'kiefer': {'chin/chin-width-incr': .7, 'chin/chin-bones-incr': .6}, 'kinn': {'chin/chin-prominent-incr': .7, 'chin/chin-height-incr': .45}, 'wangen': {'cheek/l-cheek-volume-incr': .75, 'head/head-fat-incr': .5}, 'nasebreit': {'nose/nose-scale-horiz-incr': .8, 'nose/nose-point-width-incr': .4}, 'naselang': {'nose/nose-scale-vert-incr': .6, 'nose/nose-hump-incr': .4}, 'lippen': {'mouth/mouth-upperlip-volume-incr': .6, 'mouth/mouth-lowerlip-volume-incr': .55}, 'augen': {'eyes/l-eye-scale-incr': .6, 'eyes/l-eye-height2-incr': .3}, 'brauen': {'eyebrows/eyebrows-trans-up': .8}}
def write(path, parts, **meta):
    b = bytearray(); H = []
    def put(a): off = len(b); b.extend(a.tobytes()); b.extend(b'\0' * (-len(b) % 4)); return off
    for p in parts:
        h = {'name': p['name'], 'n': len(p['position']), 'attr': {}, **p.get('meta', {})}
        for k, a in p.items():
            if k in ('name', 'meta'): continue
            a = np.asarray(a)
            if k == 'index': t = np.uint16 if h['n'] < 65536 else np.uint32; h['attr'][k] = [put(a.astype(t)), t.__name__, 1, int(a.size)]
            elif k in ('position', 'uv'): lo, hi = a.min(0), a.max(0); s = np.where(hi > lo, hi - lo, 1); h['attr'][k] = [put(np.round((a - lo) / s * 65535).astype(np.uint16)), 'uint16', a.shape[1], int(a.size), lo.tolist(), (s / 65535).tolist()]
            elif k in ('normal', 'tan'): h['attr'][k] = [put(np.round(np.clip(a, -1, 1) * 127).astype(np.int8)), 'int8', 3, int(a.size)]
            elif k.startswith('d_'): s = max(1e-9, np.abs(a).max()); h['attr'][k] = [put(np.round(a / s * 127).astype(np.int8)), 'int8', 3, int(a.size), [0, 0, 0], [s / 127] * 3]
            else: a = a.reshape(h['n'], -1); h['attr'][k] = [put(np.clip(np.round(a), 0, 255).astype(np.uint8)), 'uint8', a.shape[1], int(a.size)]
        H.append(h)
    j = json.dumps({'parts': H, **meta}, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(f'{Z}/{path}', 'wb').write(b'OCF1' + struct.pack('<I', len(j)) + j + bytes(b)); print(path, round((len(j) + len(b)) / 1024), 'KB', [(h['name'], h['n'], h['attr']['index'][3] // 3) for h in H])
SAUM = ['saumL', 'saumR']; NB = len(rig.BONES)   # Hilfsgelenke am Oberschenkel: der vordere Saum von Hemd und Jacke rutscht darauf beim Beugen nach vorn (figrig.js)
def skinw(W): i, w = rig.top4(W); w = np.round(w * 255); w[:, 0] += 255 - w.sum(1); return i, w
def merge(L):
    out = {k: [] for k in L[0]}; b = 0
    for p in L:
        for k in out: out[k].append(np.asarray(p[k]) + (b if k == 'index' else 0))
        b += len(p['position'])
    return {k: np.concatenate(x) for k, x in out.items()}
def halsrand(a):
    t = np.asarray(a['index']).reshape(-1, 3).astype(int); V = np.asarray(a['position']); _, iv = np.unique(V.round(5), axis=0, return_inverse=True); iv = iv.ravel(); e = np.sort(iv[np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])], 1); u, c = np.unique(e, axis=0, return_counts=True)
    R = np.isin(iv, u[c == 1].ravel()); R &= V[:, 1] < 1.64; print('  Halsrand', R.sum(), V[R].min(0).round(3), V[R].max(0).round(3)); return tex.sm(cKDTree(V[R]).query(V)[0], .002, .042)
def kragenhaut(h):
    """Schmaler Streifen am oberen Halsrand, der unter den Kopf reicht (sonst blitzen dort einzelne Punkte durch)"""
    t = np.asarray(h['index']).reshape(-1, 3).astype(int); V = np.asarray(h['position']); _, iv = np.unique(V.round(5), axis=0, return_inverse=True); iv = iv.ravel(); E = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); u, i, c = np.unique(np.sort(iv[E], 1), axis=0, return_index=True, return_counts=True)
    e = E[i[c == 1]]; e = e[(V[e][:, :, 1] > 1.56).all(1)]; b = np.unique(e); m = np.full(len(V), -1); m[b] = len(V) + np.arange(len(b)); q = {}
    for k, a in h.items():
        if k not in ('name', 'index'): a = np.asarray(a); q[k] = np.concatenate([a, a[b]])
    q['position'][len(V):] += [0, .007, 0] - np.asarray(h['normal'])[b] * .002; print('  Halsstreifen', len(b), V[b][:, 1].min().round(3), V[b][:, 1].max().round(3))
    f = tex.sm(cKDTree(V[b]).query(q['position'])[0], .003, .045)[:, None]   # Hals bleibt an der Naht, wie er ist (der Kopf geht bei Muskeln und Statur nicht mit)
    for k in MB: q['d_' + k] = q['d_' + k] * f
    return {**h, **q, 'index': np.concatenate([np.asarray(h['index']).ravel(), np.stack([e[:, 1], e[:, 0], m[e[:, 0]], e[:, 1], m[e[:, 0]], m[e[:, 1]]], 1).ravel()])}
def zunge(P):
    """Schuhe unter dem Hosensaum schmaler machen, damit Lasche und Schaft nicht durch den Stoff stechen"""
    H = [p for p in P if p['name'] in ('jeans', 'cargo', 'chino')]
    if not H: return
    V = np.concatenate([p['attr']['position'] for p in H])
    for sg in (1, -1):
        L = V[V[:, 0] * sg > .02]; L = L[L[:, 1] < L[:, 1].min() + .06]; c = (L.min(0) + L.max(0))[[0, 2]] / 2; az = lambda q: ((np.arctan2(q[:, 2] - c[1], q[:, 0] - c[0]) / (2 * np.pi) + .5) * 24).astype(int) % 24
        b = az(L); hy = np.array([(lambda y: y.min() if len(y) else L[:, 1].min())(L[np.isin(b, [(i - 1) % 24, i, (i + 1) % 24]), 1]) for i in range(24)])
        for p in P:
            if not p['name'].startswith('s_'): continue
            q = np.array(p['attr']['position'], float); m = q[:, 0] * sg > 0; k = tex.sm(q[:, 1], hy[az(q)] - .022, hy[az(q)] + .003) * .2 * m; q[:, 0] += (c[0] - q[:, 0]) * k; q[:, 2] += (c[1] - q[:, 2]) * k; p['attr'] = {**p['attr'], 'position': q}
def kopf():
    B = rig.Body(); v, J, G, vt = B.v, B.J, B.G, B.vt; E = J['eye.L'][0]; my = face.mouth(v); n = B.n; H = styles.Head(v, G['body'], E); ks = ['kopf', 'mund', 'auge', 'wimpern']
    var = {'froh': {**{k: w for k, w in skin.rec.items() if k.split('/')[0] not in ()}, **{}}}; base = {**skin.BODY, **skin.FACE}; O = skin.MIEN['O']
    bl = {}
    for s in ('left', 'right'): bl[skin.EX + f'eye-{s}-closure'] = 1.0
    rec = {'froh': {**base, **skin.MIEN['P']}, 'blink': {**base, **{k: (0 if 'eye-' in k and ('opened' in k or 'slit' in k) else w) for k, w in O.items()}, **bl}}
    for k, d in MF.items(): r = {**base, **O}; [r.__setitem__(a, r.get(a, 0) + w) for a, w in d.items()]; rec[k] = r
    BV = {k: rig.Body(r) for k, r in rec.items()}
    def P(b):
        L = face.parts(b.v, b.J, G, vt, np.zeros((len(v), 2)))
        for p in L:
            if p['name'] == 'mund': t = v[p['src']][p['attr']['index'].reshape(-1, 3)][:, :, 1].mean(1) > 1.5; p['attr'], u = keep(p['attr'], t); p['src'] = np.asarray(p['src'])[u]
        return L
    P0 = P(B); PV = {k: P(b) for k, b in BV.items()}; dens = {}
    for st in ('crop', 'curls', 'flow', 'surf', 'slick', 'buzz'):
        dens['h_' + st] = styles.mask(v, E, my, st, 'none', {'crop': .95, 'curls': .95, 'surf': 1, 'flow': 1, 'slick': 1, 'buzz': 1}[st])[:, 1]
    for bd in ('stubble', 'short', 'full', 'tache', 'goatee'): dens['b_' + bd] = styles.mask(v, E, my, 'buzz', bd, 1)[:, 0]
    out = []; hx = np.zeros((1, len(rig.BONES))); hx[0, IX('head')] = 1
    for nm in ks:
        L = []
        for i, p in enumerate(P0):
            if p['mat'] != nm: continue
            a = p['attr']; W = B.W[p['src']] if nm in ('kopf', 'mund') else np.repeat(hx, len(a['position']), 0); si, sw = skinw(W)
            q = {'position': a['position'], 'normal': a['normal'], 'uv': a['uv'], 'index': a['index'], 'skinIndex': si, 'skinWeight': sw}
            for k in rec: q['d_' + k] = PV[k][i]['attr']['position'] - a['position'] - (0 if nm in ('kopf', 'mund') else 0)
            if nm == 'kopf':   # am Halsrand bleibt der Kopf stehen, sonst klafft bei schmalem Kinn eine Lücke
                f = halsrand(a)[:, None]
                for k in rec: q['d_' + k] = q['d_' + k] * f
                for k in rec: q['d_n_' + k] = (PV[k][i]['attr']['normal'] - a['normal']) * f
                for k, d in dens.items(): q['m_' + k] = np.clip(d[p['src']], 0, 1.7) * 150
            L.append(q)
        out.append({'name': nm, **merge(L)})
    g = lambda b: {'joints': (lambda j: j + [j[IX('thighL')], j[IX('thighR')]])(np.round(b.joint, 5).tolist())}
    write('kopf.fig', out, bones=rig.BONES + SAUM, parent=list(rig.PARENT) + [IX('thighL'), IX('thighR')], arm=rig.ARM, elb=rig.ELB, leg=rig.LEG, formen=list(MF), auge=[E.tolist(), J['eye.R'][0].tolist()], **g(B), koerper={k: g(rig.Body(recbody(**w)))['joints'] for k, w in MB.items()})
    kd = cKDTree(v[B.bid]); ohr = np.maximum(skin.zone('ears/l-ear-scale-incr'), skin.zone('ears/r-ear-scale-incr'))[B.bid]
    def ohrfrei(a):   # keine Strähnen quer durch die Ohren
        t = np.asarray(a['index']).reshape(-1, 3); p = np.asarray(a['position']); pc = np.arange(len(p))
        while True:
            q = pc.copy(); np.minimum.at(q, t.ravel(), np.repeat(pc[t].min(1), 3)); q = q[q]
            if (q == pc).all(): break
            pc = q
        d, i = kd.query(p); im = (ohr[i] > .35) & (d < .012); n = np.bincount(pc, im, len(p)); weg = n[pc] >= 3; print('  Ohr', weg.sum(), 'von', len(p)); return keep(a, ~weg[t[:, 0]])[0]
    def hair(name, a):
        N = len(a['position']); si, sw = skinw(np.repeat(hx, N, 0)); q = {'position': a['position'], 'normal': a['normal'], 'tan': a['tan'], 'uv': a['uv'], 'index': a['index'], 'ao': np.asarray(a['color'])[:, 0] * 255}
        if name.startswith('bart'):
            i = B.bid[kd.query(a['position'])[1]]
            for k in rec: q['d_' + k] = BV[k].v[i] - v[i]
        write(name + '.fig', [{'name': 'haar', **q}])
    for st in ('crop', 'curls', 'flow', 'surf', 'slick', 'buzz'): A = styles.style(H, st)[0]; hair('haar-' + st, styles.merge([ohrfrei(H.lang)] + H.kurz) if st in ('flow', 'slick') else A)
    for bd in ('full', 'tache'): hair('bart-' + bd, styles.beard(H, v, my, bd))
LKJ = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'farben.json'))); LAYERS = ['fleece', 'rib', 'twill', 'canvas', 'rubber', 'leather', 'jersey', 'denim', 'wool', 'poplin', 'suede', 'cable', 'print']
def keep(a, tri):
    """Teil auf ausgewählte Dreiecke verkleinern"""
    t = a['index'].reshape(-1, 3)[tri]; u, inv = np.unique(t, return_inverse=True); b = {k: np.asarray(x)[u] for k, x in a.items() if k != 'index'}; b['index'] = inv.ravel(); return b, u
def pieces(a):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    q, inv = np.unique(np.round(a['position'], 5), axis=0, return_inverse=True); t = inv.ravel()[a['index'].reshape(-1, 3)]; n = len(q); _, l = connected_components(coo_matrix((np.ones(2 * len(t)), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), shape=(n, n)), False); l = l[t[:, 0]]; return np.bincount(l)[l]
def dense(i, w): W = np.zeros((len(i), len(rig.BONES))); np.put_along_axis(W, np.asarray(i, int), np.asarray(w, float), 1); return W
def beine(a):
    """Hosenbeine trennen: unterhalb des Schritts folgt jedes Bein nur dem eigenen Knochen (sonst spannt sich Stoff zwischen den Beinen)"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    V = a['position']; q, inv = np.unique(np.round(V, 5), axis=0, return_inverse=True); inv = inv.ravel(); T = inv[a['index'].reshape(-1, 3)]; n = len(q); W = dense(a['skinIndex'], a['skinWeight'])
    for cut in np.arange(.90, .55, -.004):
        t = T[(q[T][:, :, 1] < cut).all(1)]; _, l = connected_components(coo_matrix((np.ones(2 * len(t)), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), shape=(n, n)), False); c = np.bincount(l[t[:, 0]]); big = np.argsort(c)[::-1][:2]
        if len(big) == 2 and c[big[1]] > .3 * c[big[0]]: break
    x = np.array([q[l == b][:, 0].mean() for b in big]); print('  Schritt bei', round(cut, 3), 'Beine', c[big], x.round(3))
    side = np.sign(q[:, 0]);
    for b, m in zip(big, x): side[l == b] = np.sign(m)
    side = side[inv]; k = 1 - sm_(V[:, 1], cut - .07, cut + .005); L = [IX(b + 'L') for b in ('thigh', 'knee', 'foot', 'toe')]; R = [IX(b + 'R') for b in ('thigh', 'knee', 'foot', 'toe')]
    for own, oth, m in ((L, R, side >= 0), (R, L, side < 0)):
        f = W[np.ix_(m, oth)] * k[m][:, None]; W[np.ix_(m, oth)] -= f; W[np.ix_(m, own)] += f
    i, w = rig.top4(W); return {**a, 'skinIndex': i, 'skinWeight': w}
_GB = {}
def griff():
    """Hände mit geschlossenen Fingern: Verformung je Hand + Griffpunkt und Achsen (in der Ruhehaltung, relativ zum Handgelenk)"""
    if not _GB:
        A = rig.Body(); C = rig.Body(curl=2.4); _GB['d'] = C.v - A.v; _GB['n'] = C.n - A.n; _GB['m'] = {}
        for s in 'LR':
            g = lambda b, B=C: B.J[f'{b}.{s}'][0]; w = A.joint[IX('hand' + s)]; f = np.mean([g(f'finger{k}-1') for k in (2, 3, 4, 5)], 0); m = np.mean([g(f'finger{k}-{j}') for k in (2, 3, 4, 5) for j in (1, 3)] + [C.J[f'finger{k}-3.{s}'][1] for k in (2, 3, 4, 5)], 0)
            a = g('finger2-1') - g('finger5-1'); a /= np.linalg.norm(a); F_ = f - w; F_ -= a * (F_ @ a); F_ /= np.linalg.norm(F_); _GB['m'][s] = {'p': (m - w).round(4).tolist(), 'a': a.round(4).tolist(), 'f': F_.round(4).tolist()}
        print('  Griff', _GB['m'])
    return _GB
YA, YB = [float(x) for x in os.environ.get('SAUMY', '.86,1.16').split(',')]
def outfit(look, P, F, T):
    for p in P:
        if p['name'] in ('jeans', 'cargo', 'chino', 'shorts'): p['attr'] = beine(p['attr'])
    zunge(P)
    hose = [p for p in P if p['name'] in ('jeans', 'cargo', 'chino', 'shorts')]; HP = np.concatenate([p['attr']['position'] for p in hose]); HW = np.concatenate([dense(p['attr']['skinIndex'], p['attr']['skinWeight']) for p in hose]); HK = cKDTree(HP); oben = lambda p: p['name'] not in ('jeans', 'cargo', 'chino', 'shorts', 'guertel', 'schnalle', 'bund', 'socke') and not p['name'].startswith('s_') and p['mat'] != 'hose'
    print(look, sorted({p['name'] for p in P}))
    gb = griff(); B = F.B; v = B.v; kd = B.kd; mats = LKJ[look]['mats']; BV = [rig.Body(recbody(**w)) for w in MB.values()]; ml = []; L = []
    def bodyd(p, b): dd, i = kd.query(p, 6); w = 1 / (dd + .004) ** 2; w /= w.sum(1)[:, None]; i = B.bid[i]; return ((b.v[i] - v[i]) * w[..., None]).sum(1)
    for p in P:
        a = p['attr']
        if p['mat'] in ('kopf', 'mund', 'auge', 'wimpern', 'haar'): continue
        if p['mat'] == 'haut':
            a, u = keep(a, a['position'][a['index'].reshape(-1, 3)][:, :, 1].mean(1) < 1.655); p = {**p, 'src': np.asarray(p['src'])[u]}; si, sw = skinw(B.W[p['src']]); haut = {'name': 'haut', 'position': a['position'], 'normal': a['normal'], 'uv': a['uv'], 'index': a['index'], 'skinIndex': si, 'skinWeight': sw, **{'d_' + k: b.v[p['src']] - v[p['src']] for k, b in zip(MB, BV)}, **{q + 'griff' + s: gb[t][p['src']] * (np.sign(v[p['src'], :1]) == sg) * (B.W[p['src']][:, [IX('hand' + s)]] > .001) for q, t in (('d_', 'd'), ('d_n_', 'n')) for s, sg in (('L', 1), ('R', -1))}}; haut = kragenhaut(haut); continue
        g = mats.get(p['mat'], {'color': '#888888'})
        if p['mat'] not in ml: ml.append(p['mat'])
        if p['name'] in ('tee', 'businesshemd'): a, _ = keep(a, pieces(a) > 160)
        if p['name'] == 'kragen': a = {**a, 'color': np.maximum(a['color'], .74)}
        if oben(p):   # lose Säume gehen mit den Oberschenkeln mit, damit die Hose nicht durchsticht
            W = dense(a['skinIndex'], a['skinWeight']); y = a['position'][:, 1]; dd, i = HK.query(a['position'], 8); w = 1 / (dd + .004) ** 2; w /= w.sum(1)[:, None]; k = (1 - sm_(y, .98, 1.11)) * (1 - W[:, [IX(b) for b in ('shoulderL', 'elbowL', 'handL', 'shoulderR', 'elbowR', 'handR')]].sum(1).clip(0, 1)); W = W * (1 - k)[:, None] + (HW[i] * w[..., None]).sum(1) * k[:, None]; W = np.hstack([W, np.zeros((len(W), 2))]); TL, TR = IX('thighL'), IX('thighR'); t = W[:, TL] + W[:, TR]; vz = a['position'][:, 2] - B.joint[TL][2]; t2 = (1 - sm_(y, YA, YB)) * k.clip(.001) ** .5; q_ = sm_(vz, .0, .08); W *= ((1 - t * (1 - q_) - np.minimum(t2, 1) * q_) / (1 - t).clip(1e-4))[:, None]; t = t * (1 - q_) + t2 * q_; s = sm_(a['position'][:, 0], -.05, .05); v_ = sm_(a['position'][:, 2] - B.joint[TL][2], -.01, .08); W[:, TL] = t * s * (1 - v_); W[:, TR] = t * (1 - s) * (1 - v_); W[:, NB] = t * s * v_; W[:, NB + 1] = t * (1 - s) * v_; si, sw = rig.top4(W); a = {**a, 'skinIndex': si, 'skinWeight': sw}
        N = len(a['position']); r = g.get('rep', [1, 1]); col = a['color'][:, 0]; e = np.clip(a['edge'] * 1000 * 5, 0, 255); ao = np.clip(col, 0, 1.6)
        L.append({'position': a['position'], 'normal': a['normal'], 'uv': a['uv'] * np.array(r), 'index': a['index'], 'skinIndex': a['skinIndex'], 'skinWeight': skw(a['skinWeight']), 'stoff': np.stack([np.full(N, ml.index(p['mat'])), ao * 150, e, np.zeros(N)], 1), **{'d_' + k: bodyd(a['position'], b) for k, b in zip(MB, BV)}})
    M = []
    for m in ml:
        g = mats.get(m, {'color': '#888888'}); f = (g.get('map') or '')[:-2]; M.append({'name': m, 'farbe': g.get('color', '#888888'), 'stoff': f, 'rau': g.get('rough', .85), 'metall': g.get('metal', 0), 'ns': g.get('ns', 0) if f else 0, 'glanz': g.get('sheen', 0), 'naht': g.get('stitch'), 'nahtmm': g.get('sd', 0)})
    for a in L:   # schmale Kanten (Kragen, Säume): Ecken zeigen auf beide Seiten → eigene Punkte mit der Flächennormale, sonst schwarze Ränder
        t = np.asarray(a['index']).reshape(-1, 3).astype(int); V = np.asarray(a['position']); nn = np.asarray(a['normal'], float); fn = np.cross(V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]]); fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-12
        w = ((fn[:, None] * nn[t]).sum(2) < .05).any(1); b = t[w].ravel(); N0 = len(V)
        if not len(b): continue
        for k in list(a):
            if k != 'index': a[k] = np.concatenate([np.asarray(a[k]), np.asarray(a[k])[b]])
        a['normal'][N0:] = np.repeat(fn[w], 3, 0); t[w] = (N0 + np.arange(len(b))).reshape(-1, 3); a['index'] = t.ravel(); print('  Kanten', w.sum(), end='')
    write(f'outfit-{look}.fig', [haut, {'name': 'kleid', **merge(L)}], mats=M, lift=T, koerper=list(MB), griff=gb['m'])
sm_ = tex.sm
def skw(w): w = np.round(np.asarray(w) * 255); w[:, 0] += 255 - w.sum(1); return w
def tx():
    im = lambda n: Image.open(f'out/{n}.png').convert('RGB'); sv = lambda i, n, q=88: (i.save(f'{Z}/{n}.webp', quality=q, method=6), print(n, i.size, os.path.getsize(f'{Z}/{n}.webp') // 1024, 'KB'))
    R = lambda i, s: i.resize((s, s), Image.LANCZOS)
    sv(R(im('head_color'), 1024), 'kopf_c', 90); sv(R(im('head_normal'), 1024), 'kopf_n', 92); m = im('head_mask').split(); ro = im('head_rough').split()[1]; w = Image.new('L', (2048 * 3, 2048))
    s = 2048; w = Image.new('L', (s, s * 2)); w.paste(m[0].resize((s, s), Image.LANCZOS), (0, 0)); w.paste(m[1].resize((s, s), Image.LANCZOS), (0, s)); sv(w, 'kopf_h', 80)
    sv(R(im('body_color'), 1024), 'haut_c', 88); sv(R(im('body_normal'), 1024), 'haut_n', 90)
    e = Image.new('RGBA', (1024, 512), (0, 0, 0, 255)); e.paste(Image.open('out/eye.png').convert('RGBA').resize((512, 512), Image.LANCZOS), (0, 0)); la = Image.open('out/lash.png').resize((256, 256), Image.LANCZOS); lw = Image.new('RGBA', (512, 512), (16, 12, 10, 0)); lw.paste(la, (0, 0)); e.paste(lw, (512, 0)); e.paste(Image.new('RGBA', (256, 256), (26, 8, 7, 255)), (768, 0)); e.save(f'{Z}/auge.webp', quality=92, method=6, exact=True); print('auge', os.path.getsize(f'{Z}/auge.webp') // 1024)
    h = Image.open('out/hair.png'); print('hair', h.size, h.mode); h.save(f'{Z}/haar.webp', quality=88, method=6, exact=True); print(os.path.getsize(f'{Z}/haar.webp') // 1024)
    for f in LAYERS:
        c, n = im(f + '_c'), im(f + '_n'); nx, ny, _ = n.split(); w = Image.new('L', (512 * 3, 512)); w.paste(nx.resize((512, 512)), (0, 0)); w.paste(ny.resize((512, 512)), (512, 0)); w.paste(c.convert('L').resize((512, 512)), (1024, 0)); sv(w, 'st_' + f, 82)
    sv(im('print_c').resize((512, 512)), 'st_print_c', 86)
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for a in sys.argv[1:]:
        if a == 'kopf': kopf()
        elif a == 'tex': tx()
        else: outfits.EXPORT = outfit; outfits.RATIO = float(os.environ.get('RATIO', .6)); F = Fit(); T = outfits.LOOK[a](F); outfits.assemble(F, a, 'buzz', 'none', T)
