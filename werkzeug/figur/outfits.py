"""Fünf Looks. Aufruf: outfits.py look [frisur+bart]"""
import json; from detail import *
import styles, face, mh
lin = lambda s, *p: np.interp(s, *p)
def edges(g, bands=()):  # Abstand zum Rand (für Nähte)
    b = cloth.border(g['f']); return cKDTree(g['v'][b]).query(g['v'])[0]
def base(F, name, mat, ratio, g=None, tint=None, seam=True):
    g = g or F.garment(name); return F.add(name, mat, g['v'], g['f'], g['uv'], W=g['W'], n=g['n'], ratio=ratio, tint=tint, edge=edges(g) if seam else None), g
def denimfade(g, y0=.62): v = g['v']; f = np.exp(-((v[:, 1] - .74) / .13) ** 2) * sm(g['n'][:, 2], .1, .9) * .34 + np.exp(-((v[:, 1] - .53) / .06) ** 2) * sm(g['n'][:, 2], .1, .9) * .22 + sm(-g['n'][:, 2], .4, 1) * np.exp(-((v[:, 1] - .92) / .07) ** 2) * .18; return 1 + f * 1.1
def trousers(F, name, mat, shoe, ratio=.42, tint=None, belt=None, tuck=None, h=.034):
    g = onshoe(F, F.garment(name), shoe) if name != 'shorts' else F.garment(name)
    if tuck: k = sm(g['v'][:, 1], tuck - .005, tuck + .02); q = g['n'].copy(); q[:, 1] = 0; g['v'] = g['v'] - q * (k * .011)[:, None]
    base(F, name, mat, ratio, g, tint)
    for q in ([] if name == 'shorts' else [p for p in F.L if p['name'].startswith('s_')]): q['hide'] = hidden(q['v'], q['f'], q['n'], [(g['v'], g['f'])], .06, 3, 1, .02)
    if name == 'jeans':
        for q in F.L:
            if q['name'][:-1] in ('s_senkel', 's_schleife', 's_zunge'): q['hide'] = np.array([q['v'][a][:, 1].max() > .088 for a in q['f']])
    w = ring(g['v'], g['f'], lambda c: c[1] > .9)
    if w and not tuck:
        rib(F, g, w[0], h, .0035, mat, 'bund', pull=.001)
        if belt: p, n = resample(g['v'], g['n'], w[0]); p = flat(p, 12); V, f, U = sweep(p, n, lambda s: [(.003, .003), (.003, .0068), (.031, .0068), (.031, .003)]); F.add('guertel', belt, V, f, U, ref=g); c = p[np.argmax(p[:, 2])]; quadp = lambda a, b, z: c + [a, b + .017, .009 + z]; R = [[(-.021, -.018), (.021, -.018), (.021, .018), (-.021, .018)], [(-.016, -.013), (.016, -.013), (.016, .013), (-.016, .013)]]; P = np.array([[quadp(*q, 0) for q in R[0]], [quadp(*q, .003) for q in R[0]], [quadp(*q, .003) for q in R[1]], [quadp(*q, 0) for q in R[1]]]); V, f, U = shoes.grid(P); F.add('schnalle', 'metall', V, f, U, ref=g)
    for l in ring(g['v'], g['f'], lambda c: c[1] < .7): p, n = resample(g['v'], g['n'], l, .01); V, f, U = sweep(p, n, lambda s: [(0, 0), (.001, -.0015), (-.02, -.004)]); F.add('saum', mat, V, f, U, ref=g)
    return g
def outer(F, name, under, gap=.006, it=3, below=9, arms=.05, torso=.06, neck=True):
    """Oberteil holen, über die Lagen darunter drücken, Ränder beruhigen"""
    h = F.garment(name)
    for l in ring(h['v'], h['f'], lambda c: abs(c[0]) > .19): calm(h, l, arms)
    for l in ring(h['v'], h['f'], lambda c: c[1] < 1.05 and abs(c[0]) < .1): calm(h, l, torso)
    h['v'] = push(h['v'], h['f'], [(u['v'], u['f']) for u in under], gap, it, h['v'][:, 1] < below)
    for l in ring(h['v'], h['f'], lambda c: abs(c[0]) < .1): 
        if len(under) and np.ptp(h['v'][l][:, 1]) > .3: calm(h, l, .030, 14, False, False)
    h['n'] = cloth.fnormals(h['v'], h['f']); return h
def fitrib(F, g, l, w, th, mat, name, pull=0, under=(), gap=.004, straight=True): rib(F, g, l, w, th, mat, name, pull=pull, under=under, gap=gap, straight=straight)
def socks(F, col='socke', y=.17):
    B = F.B; Q = [[c[0] for c in f] for f in B.G['helper-tights']]; Q = [f for f in Q if B.v[f, 1].mean() < y]; v, f, _ = cloth.drop(B.v, Q); n = cloth.smooth(cloth.fnormals(v, f), f, 3); v = v + n * .0022
    for sd, b in ((1, 'footL'), (-1, 'footR')): q = [a for a in f if v[a, 0].mean() * sd > 0]; vv, ff, _ = cloth.drop(v, q); F.add('socke', col, vv, ff, [np.stack([np.arctan2(vv[a, 0] - vv[:, 0].mean(), vv[a, 2] - vv[:, 2].mean()) * .04, vv[a, 1]], 1) for a in ff], W=B.weights_at(vv))
def shirtcollar(F, yf, yb, mat, ref, off=.007, stand=.030, fall=.040, tip=.022, spread=.010, gap=.10, name='kragen'):
    """Hemdkragen am Hals: Steg hoch, umgelegt, vorn zwei Spitzen"""
    p, n = neckloop(F, yf, yb, off, gap)
    def prof(s): a = abs(2 * s - 1); e = sm(a, .55, 1.0) ** 1.5; f = fall + tip * e; o = .014 + spread * e; return [(-.004, .000), (stand * .6, .0005), (stand, .002), (stand + .003, .005), (stand - .001, .009), (stand - f * .45, .011 + o * .35), (stand - f * .96, .011 + o), (stand - f, .010 + o), (stand - f * .9, .0085 + o * .9), (stand - f * .4, .008 + o * .3), (stand - .008, .006)]
    V, f, U = sweep(p, n, prof, False, 4); F.add(name, mat, V, f, U, ref=ref); return V
def backpocket(F, g, mat):
    for s in (1, -1):
        c = [[s * .045, .845, 0], [s * .125, .845, 0], [s * .135, .955, 0], [s * .038, .945, 0]]; c = c if s > 0 else [c[1], c[0], c[3], c[2]]; patch(F, g, 'gesaess', mat, quad(c, 9, 9), [0, 0, 1], .0015, .002)
EXPORT = None; RATIO = 1.
def assemble(F, look, st, bd, T, rec=None, hide=(), skinmin=None, keep=None):
    for q in ('jeans', 'cargo', 'chino'):
        if any(p['name'] == q for p in F.L): saumfrei(F, q)
    """Körper dazu, Lagen ausblenden, verschatten, vereinfachen, speichern"""
    B = F.B; J = B.J; v = B.v; E = J['eye.L'][0]; G = B.G; my = face.mouth(v); H = styles.Head(v, G['body'], E); A, sc = styles.style(H, st); m = styles.mask(v, E, my, st, bd, sc)
    outer = [(p['v'], p['f']) for p in F.L if p['name'] not in ('kette',)]; al = [[c[0] for c in f] for f in G['body']]; ce = np.array([v[q].mean(0) for q in al]); low = (ce[:, 1] < 1.465) | ((ce[:, 1] < 1.53) & (np.abs(ce[:, 0]) > .078)); shoe = np.array([v[q].mean(0)[1] < (.074 if v[q].mean(0)[2] < B.joint[IX('footL')][2] - .012 else .052) for q in al]); hid = np.zeros(len(al), bool); idx = np.nonzero(low)[0]; hid[idx] = hidden(v, [al[i] for i in idx], B.n, outer, .09, 1, tol=2, deep=.012); hid |= shoe
    if look.split('_')[0] in ('street', 'leder', 'schick', 'oldmoney'): hw = np.array([B.W[q][:, [IX('handL'), IX('handR')]].sum(1).mean() for q in al]); hj = np.minimum(np.linalg.norm(ce - B.joint[IX('handL')], axis=1), np.linalg.norm(ce - B.joint[IX('handR')], axis=1)); hid |= (ce[:, 1] < 1.44) & (hw < .03) & (hj > .065)
    G2 = dict(G); G2['body'] = [f for f, h in zip(G['body'], hid) if not h]; hd, rs = [], []
    for f in G2['body']: c = np.mean([B.vt[a[1]] for a in f], 0); (hd if c[0] > .638 and .14 < c[1] < .83 and v[f[0][0], 1] > 1.5 else rs).append(f)
    hand = [f for f in rs if v[f[0][0], 1] < 1.4]; rs = [f for f in rs if v[f[0][0], 1] >= 1.4]
    old = skin.split; skin.split = lambda: (hd, rs); P = face.parts(v, J, G, B.vt, m); skin.split = old; inner = lambda f: v[f[0][0], 1] > 1.5 and .74 < B.vt[f[0][1], 0] < .94 and B.vt[f[0][1], 1] < .15; P.append(pack.part('haut', 'haut', v, B.n, [f for f in rs + hand if not inner(f)], B.vt)); allsurf = [(p['v'], p['f']) for p in F.L if p['name'] not in ('kordel', 'kordelende', 'knopf', 'saum', 'tasche')] + [(v, [[c[0] for c in f] for f in G2['body']])]
    Wb = B.W
    for p in P:
        if 'src' in p and p['name'] in ('kopf', 'mund', 'haut') : i, w = rig.top4(Wb[p['src']]); p['attr']['skinIndex'], p['attr']['skinWeight'] = i, w
        else: k = len(p['attr']['position']); i = np.zeros((k, 4)); i[:, 0] = IX('head'); w = np.zeros((k, 4)); w[:, 0] = 1; p['attr']['skinIndex'], p['attr']['skinWeight'] = i, w
    def hair(name, a): k = len(a['position']); i = np.zeros((k, 4)); i[:, 0] = IX('head'); w = np.zeros((k, 4)); w[:, 0] = 1; P.append({'name': name, 'mat': 'haar', 'attr': {**a, 'skinIndex': i, 'skinWeight': w}})
    if A: hair('haar', A)
    if bd == 'full': hair('bart', styles.beard(H, v, my, bd))
    # Kleidung: verschatten + vereinfachen
    TV = np.concatenate([a for a, _ in allsurf]); o = 0; TF = []
    for a, f in allsurf: TF += [[int(i) + o for i in q] for q in f]; o += len(a)
    T_ = BVHTree.FromPolygons([tuple(p) for p in TV], TF); r = np.random.default_rng(1).normal(size=(18, 3)); r /= np.linalg.norm(r, axis=1)[:, None]; tot = 0
    for p in F.L:
        if p.get('hide') is not None: keepf = ~p['hide']; p['f'] = [q for q, k in zip(p['f'], keepf) if k]; p['uv'] = [q for q, k in zip(p['uv'], keepf) if k]
        if not p['f']: continue
        g = simplify(p) if p['ratio'] * RATIO < 1 else p; V, n = g['v'], g['n']; ao = np.ones(len(V))
        for i in range(len(V)):
            s = w = 0
            for q in r:
                c = q @ n[i]
                if c < .05: continue
                h = T_.ray_cast(tuple(V[i] + n[i] * .0025), tuple(q), .12); w += c; s += c * (1 if h[0] is None else (h[3] / .12) ** .7)
            ao[i] = s / w if w else 1
        ao = np.clip(cloth.smooth(ao, g['f'], 3, .5), 0, 1); ao = .30 + .70 * ao; F_ = []; c = 0; U = np.concatenate(g['uv'])
        # gleiche uv zusammenfassen
        key = np.round(U, 5); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
        for q in g['f']: F_.append([[i, int(inv[c + j])] for j, i in enumerate(q)]); c += len(q)
        col = np.repeat((ao * g['tint'])[:, None], 3, 1); i4, w4 = rig.top4(g['W']); P.append(pack.part(p['name'], p['mat'], V, n, F_, U[first], color=col, edge=g['edge'], skinIndex=i4, skinWeight=w4)); tot += len(P[-1]['attr']['index']) // 3
    if EXPORT: return EXPORT(look, P, F, T)
    # gleiche Materialien zusammenlegen
    M = {}
    for p in P: M.setdefault((p['mat'], tuple(sorted(p['attr']))), []).append(p)
    Q = []
    for (mt, ks), L in M.items():
        at = {k: [] for k in ks}; b = 0
        for p in L:
            for k in ks: at[k].append(np.asarray(p['attr'][k]) + (b if k == 'index' else 0))
            b += len(p['attr']['position'])
        Q.append({'name': mt, 'mat': mt, 'attr': {k: np.concatenate(x) for k, x in at.items()}})
    pack.write(f'out/look_{look}', Q, bones=rig.BONES, parent=rig.PARENT, joints=B.joint.tolist(), lift=T, arm=rig.ARM, elb=rig.ELB, leg=rig.LEG); print(look, 'Kleidung', tot, 'gesamt', sum(len(p['attr']['index']) // 3 for p in Q), 'Teile', len(Q))
def simplify(p):
    me = bpy.data.meshes.new('d'); me.from_pydata(yz(p['v']).tolist(), [], p['f']); u = me.uv_layers.new(name='u'); u.data.foreach_set('uv', np.concatenate(p['uv']).ravel()); o = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, p['ratio'] * (RATIO if len(p['f']) > 300 else 1)); m.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); q = e.to_mesh(); v = np.zeros(len(q.vertices) * 3); q.vertices.foreach_get('co', v); v = zy(v.reshape(-1, 3)); f = [list(a.vertices) for a in q.polygons]; uu = np.zeros(len(q.loops) * 2); q.uv_layers['u'].data.foreach_get('uv', uu); uu = uu.reshape(-1, 2); U = [uu[a.loop_start:a.loop_start + a.loop_total] for a in q.polygons]; bpy.data.objects.remove(o)
    dd, i = cKDTree(p['v']).query(v, 3); w = 1 / (dd + 1e-5); w /= w.sum(1)[:, None]; S = lambda a: (a[i] * (w[..., None] if a.ndim > 1 else w)).sum(1); n = S(p['n']); n /= np.linalg.norm(n, axis=1)[:, None]; return dict(v=v, f=f, uv=U, n=n, W=S(p['W']), tint=S(p['tint']), edge=S(p['edge']))
def putshoes(F, kind):
    R, T = shoes.build(F.B, kind)
    for n, m, v, f, U, b in R: F.add('s_' + n, m, v, f, U, bone=b)
    return R, T
def layer(F, name, over, **k):
    """Flächen eines Teils unter anderen Teilen ausblenden"""
    p = next(p for p in F.L if p['name'] == name); p['hide'] = hidden(p['v'], p['f'], p['n'], [(q['v'], q['f']) for q in F.L if q['name'] in over], **k)
def saumfrei(F, name):
    """Schuh, Schnürsenkel und Socken oberhalb des Hosensaums ausblenden, damit nichts durch die Hose sticht"""
    g = next(p for p in F.L if p['name'] == name)
    for l in ring(g['v'], g['f'], lambda c: c[1] < .25):
        q = g['v'][np.asarray(l)]; c0 = q.mean(0); a = np.arctan2(q[:, 0] - c0[0], q[:, 2] - c0[2]); o = np.argsort(a); a = a[o]; y = q[o, 1]; r = np.hypot(q[o, 0] - c0[0], q[o, 2] - c0[2])
        for p in F.L:
            if not (p['name'].startswith('s_') or p['name'] == 'socke'): continue
            c = np.array([p['v'][list(k)].mean(0) for k in p['f']]); near = np.abs(c[:, 0] - c0[0]) < .12; t = np.arctan2(c[:, 0] - c0[0], c[:, 2] - c0[2]); hy = np.interp(t, a, y, period=2 * np.pi); hr = np.interp(t, a, r, period=2 * np.pi); rr = np.hypot(c[:, 0] - c0[0], c[:, 2] - c0[2])
            hd = near & (c[:, 1] > hy + (-.012 if p['name'][:-1] in ('s_senkel', 's_schleife', 's_zunge') else .0015)) & (rr < hr + .030); hd |= near & (p['name'] == 'socke') & (c[:, 1] < hy + .004); p['hide'] = hd if p.get('hide') is None else np.asarray(p['hide']) | hd
def hemstrip(F, g, mat, where=lambda c: True, inn=.022):
    for l in ring(g['v'], g['f'], where): p, n = resample(g['v'], g['n'], l, .010); V, f, U = sweep(p, n, lambda s: [(0, 0), (.0012, -.001), (.0008, -.0026), (-inn, -.004)]); F.add('saum', mat, V, f, U, ref=g)
SHIRTCOL = lambda s: (lambda e: [(-.002, .000), (.016, -.002), (.030, -.003), (.036, .001), (.033, .007), (.012, .012), (-.010 - .012 * e, .013 + .002 * e), (-.013 - .013 * e, .011 + .002 * e), (.010, .008)])(abs(2 * s - 1) ** 6)
def glatt(F, h, under, k=.8, it=22, gap=.007):
    """Oberteil sauber aufbügeln: Rinnen füllen, Rumpf und Ärmel glätten, danach wieder über die Hose legen"""
    import wear
    a = np.clip(h['arm'], 0, 1); v = h['v']; f = h['f']; bd = np.zeros(len(v)); bd[cloth.border(f)] = 1; c = wear.convex(v, a, .885, 1.50); v = v + (c - v) * k
    keep = np.clip(bd + sm(v[:, 1], 1.44, 1.52) * (a < .5), 0, 1); v = cloth.smooth(v, f, it, .5, keep); v = push(v, f, [(u['v'], u['f']) for u in under], gap, 2, (v[:, 1] < 1.03) & (a < .3)); low = (1 - sm(v[:, 1], 1.00, 1.08)) * (a < .3)
    v = cloth.smooth(v, f, 70, .5, np.clip(bd + 1 - low, 0, 1)); v = push(v, f, [(u['v'], u['f']) for u in under], gap, 1, low > .3); v = cloth.smooth(v, f, 5, .5, np.clip(bd + 1 - low, 0, 1))
    # vom Bund bis zur Taille gerade fallen lassen: Umfang zwischen Saumring und Taillenschnitt mischen
    tor = a < .3; th = np.arctan2(v[:, 0], v[:, 2]); rr = np.hypot(v[:, 0], v[:, 2]); b = cloth.border(f); b = b[tor[b] & (v[b, 1] < .95)]; y0, y1 = v[b, 1].mean(), 1.02; gr = np.linspace(-np.pi, np.pi, 73)
    def ringr(m): x = np.array([np.median(rr[m][np.abs((th[m] - g + np.pi) % (2 * np.pi) - np.pi) < .16]) for g in gr]); x[-1] = x[0]; return np.convolve(np.r_[x[-4:-1], x, x[1:4]], np.ones(7) / 7, 'valid')
    ra, rb = ringr(np.isin(np.arange(len(v)), b)), ringr(tor & (np.abs(v[:, 1] - y1) < .012)); s = np.clip((v[:, 1] - y0) / (y1 - y0), 0, 1); R = np.interp(th, gr, ra) * (1 - s) + np.interp(th, gr, rb) * s + .003 * np.sin(np.pi * np.clip(s * 1.25, 0, 1)) ** 1.0; w = tor * (1 - sm(v[:, 1], .98, 1.05)); v = v.copy(); v[:, 0] += w * (np.sin(th) * R - v[:, 0]); v[:, 2] += w * (np.cos(th) * R - v[:, 2]); v = cloth.smooth(v, f, 45, .5, np.clip(bd + 1 - tor * sm(v[:, 1], .885, .92) * (1 - sm(v[:, 1], 1.12, 1.20)), 0, 1)); h['v'] = v; h['n'] = cloth.fnormals(v, f); return h
def streetwear(F):
    R, T = putshoes(F, 'sneaker'); socks(F); g = trousers(F, 'cargo', 'hose', R, .45, tuck=.895); h = glatt(F, outer(F, 'hoodie', [g], .006, 3, 1.03), [g]); base(F, 'hoodie', 'top', .40, h)
    for l in ring(h['v'], h['f'], lambda c: abs(c[0]) > .3): fitrib(F, h, l, .056, .0045, 'topbund', 'buendchen', .003)
    for l in ring(h['v'], h['f'], lambda c: c[1] < 1 and abs(c[0]) < .1): fitrib(F, h, l, .058, .0055, 'topbund', 'saumbund', .003, [g], .001)
    patch(F, h, 'tasche', 'top', np.concatenate([quad([[-.165, .902, 0], [.165, .902, 0], [.165, 1.00, 0], [-.165, 1.00, 0]], 18, 6)[:-1], quad([[-.165, 1.00, 0], [.165, 1.00, 0], [.105, 1.115, 0], [-.105, 1.115, 0]], 18, 8)[1:]]), [0, 0, -1], .004, .005)
    l, _ = neckline(h); p, n = resample(h['v'], h['n'], l, .009, False); p = np.vstack([p[0] * [0, 1, 1] + [-np.sign(p[2, 0]) * .016, -.016, .004], p, p[-1] * [0, 1, 1] + [-np.sign(p[-3, 0]) * .016, -.016, .000]]); n = np.vstack([n[0], n, n[-1]])
    def hood(s):
        a = abs(2 * s - 1); w = 1 - sm(a, .16, .58); e = 1 - sm(a, .86, 1.) * .6; back = [(-.004, .000), (.022, -.006), (.045, -.002), (.060, .014), (.055, .040), (.020, .066), (-.045, .078), (-.110, .070), (-.165, .046), (-.158, .018), (-.09, .006)]; fr = [(-.006, .001), (.012, -.004), (.026, -.004), (.034, .002), (.033, .010), (.022, .016), (.008, .018), (-.006, .016), (-.014, .011), (-.014, .005), (-.008, .002)]; k = 1 + .05 * np.sin(s * 37) * w; return [(b[0] * w * k + f[0] * (1 - w) * e, b[1] * w * k + f[1] * (1 - w) * e) for b, f in zip(back, fr)]
    V, f, U = sweep(p, n, hood, False, 14); y = V[:, 1] - 1.55; lim = np.interp(y, [-.22, -.15, -.06, .06], [.055, .098, .118, .112]); bk = sm(-V[:, 2], .02, .07); V[:, 0] = V[:, 0] * (1 - bk) + bk * lim * np.tanh(V[:, 0] / lim); V = cloth.smooth(V, f, 4, .5); V = push(V, f, [(h['v'], h['f'])], .004, 3, V[:, 2] < -.03); F.add('kapuze', 'top', V, f, U, ref=h)
    T0 = bvh(h['v'], h['f'])
    for s in (1, -1):
        a = np.array([s * .026, 1.507, .0]); P = []
        for q in np.linspace(0, 1, 16): c = a + [s * .012 * np.sin(q * 2), -.215 * q + (.02 if s > 0 else 0) * q, 0]; hh = T0.ray_cast((c[0], c[1], 1), (0, 0, -1), 2); P.append(np.array(hh[0]) + [0, 0, .0045] if hh[0] is not None else P[-1])
        F.add('kordel', 'senkel', *shoes.tube(P, .0026, 6), ref=h); F.add('kordelende', 'metall', *shoes.tube([P[-1], P[-1] - [0, .014, 0]], .0034, 6), ref=h)
    for s in (1, -1):   # Cargotaschen
        q = [[0, .56, -.075], [0, .56, .065], [0, .715, .065], [0, .715, -.075]]; q = q if s < 0 else [q[1], q[0], q[3], q[2]]; patch(F, g, 'cargotasche', 'hose', quad(q, 12, 12) + [s * .2, 0, 0], [-s, 0, 0], .004, .013, far=.3); q = [[0, .690, -.080], [0, .690, .070], [0, .735, .070], [0, .735, -.080]]; q = q if s < 0 else [q[1], q[0], q[3], q[2]]; patch(F, g, 'cargoklappe', 'hose', quad(q, 12, 6) + [s * .2, 0, 0], [-s, 0, 0], .016, .005, far=.3)
    layer(F, 'cargo', ('hoodie', 'saumbund'), tol=2, deep=.05); layer(F, 'hoodie', ('tasche',), dist=.05, tol=0); q = next(p for p in F.L if p['name'] == 'hoodie'); cy = np.array([q['v'][a].mean(0) for a in q['f']]); q['hide'] = np.asarray(q['hide'], bool) | ((cy[:, 1] < .871) & (np.abs(cy[:, 0]) < .23) & (cy[:, 2] < .19) & (np.array([h['arm'][a].mean() for a in q['f']]) < .3)); return T
def strand(F):
    R, T = putshoes(F, 'low'); g = trousers(F, 'shorts', 'hose', R, .7, tuck=.89); t = nosleeve(outer(F, 'tee', [g], .005, 3, 1.03)); base(F, 'tee', 'shirt', .30, t); l = ring(t['v'], t['f'], lambda c: c[1] > 1.45); rib(F, t, l[0], .017, .0022, 'shirt', 'halsbund', pull=.0015, straight=False); hemstrip(F, t, 'shirt', lambda c: c[1] < 1.1)
    h = outer(F, 'hemd', [t]); base(F, 'hemd', 'top', .40, h); l, _ = neckline(h, 1.475); collar(F, h, l, SHIRTCOL, 'top', 'kragen')
    p = []; T0 = bvh(h['v'], h['f']); patch(F, h, 'brusttasche', 'top', quad([[.085, 1.245, 0], [.165, 1.245, 0], [.168, 1.345, 0], [.083, 1.345, 0]], 8, 8), [0, 0, -1], .0015, .0015)
    for y in (1.40, 1.30, 1.20, 1.10, 1.0, .92): button(F, h, 'knopf', 'knopf', [.062 + (1.5 - y) * .035, y, 0], [0, 0, -1], .0058, .0025)
    hemstrip(F, h, 'top', lambda c: abs(c[0]) > .2); layer(F, 'tee', ('hemd',), deep=.03); layer(F, 'shorts', ('tee', 'hemd'), deep=.03, tol=2); return T
def laessig(F):
    """offenes Kurzarmhemd über Shirt, gerade Jeans, helle Sneaker"""
    R, T = putshoes(F, 'low'); g = F.garment('jeans'); g = trousers(F, 'jeans', 'hose', R, .45, tint=1 + (denimfade(g) - 1) * .45, tuck=.90); backpocket(F, g, 'hose'); t = nosleeve(outer(F, 'tee', [g], .005, 3, 1.03)); base(F, 'tee', 'shirt', .30, t); l = ring(t['v'], t['f'], lambda c: c[1] > 1.45); rib(F, t, l[0], .017, .0022, 'shirt', 'halsbund', pull=.0015, straight=False); hemstrip(F, t, 'shirt', lambda c: c[1] < 1.1)
    h = outer(F, 'hemd', [t]); base(F, 'hemd', 'top', .40, h); l, _ = neckline(h, 1.475); collar(F, h, l, SHIRTCOL, 'top', 'kragen')
    patch(F, h, 'brusttasche', 'top', quad([[.085, 1.245, 0], [.165, 1.245, 0], [.168, 1.345, 0], [.083, 1.345, 0]], 8, 8), [0, 0, -1], .0015, .0015)
    for y in (1.40, 1.30, 1.20, 1.10, 1.0, .92): button(F, h, 'knopf', 'knopf', [.062 + (1.5 - y) * .035, y, 0], [0, 0, -1], .0058, .0025)
    hemstrip(F, h, 'top', lambda c: abs(c[0]) > .2); layer(F, 'tee', ('hemd',), deep=.03, tol=0); layer(F, 'jeans', ('tee', 'hemd'), deep=.03, tol=2); return T
def leder(F):
    R, T = putshoes(F, 'boot'); socks(F); g = F.garment('jeans'); g = trousers(F, 'jeans', 'hose', R, .45, tint=denimfade(g), tuck=.90); backpocket(F, g, 'hose'); t = nosleeve(outer(F, 'tee', [g], .005, 3, 1.03)); base(F, 'tee', 'shirt', .35, t); l = ring(t['v'], t['f'], lambda c: c[1] > 1.45); rib(F, t, l[0], .017, .0022, 'shirt', 'halsbund', pull=.0015, straight=False); hemstrip(F, t, 'shirt', lambda c: c[1] < 1.1)
    h = outer(F, 'leder', [t], .007); base(F, 'leder', 'top', .45, h); l, _ = neckline(h, 1.50); collar(F, h, l, lambda s: [(-.003, .002), (.010, .003), (.028, .0015), (.042, .001), (.046, -.002), (.042, -.005), (.020, -.006), (-.002, -.006)], 'top', 'kragen'); v = h['v']
    lp = max(wear.loops(h['f']), key=len); q = v[lp]; m = (np.abs(q[:, 0]) < .13) & (q[:, 2] > .02) & (q[:, 1] < 1.52) & (q[:, 1] > .895)
    for s in (1, -1):   # Reißverschluss
        k = [i for i in lp if v[i, 0] * s > 0 and v[i, 0] * s < .14 and v[i, 2] > .02 and .893 < v[i, 1] < 1.505]; k = sorted(k, key=lambda i: v[i, 1] * -s); p, n = resample(v, h['n'], k, .012, False); F.add('zipband', 'top', *sweep(p, n, lambda a: [(-.020, .001), (-.019, .0035), (-.003, .0035), (.0005, .001), (-.002, -.002)], False, 10), ref=h); F.add('zip', 'zip', *sweep(p, n, lambda a: [(-.001, .0018), (.0055, .0018), (.0055, -.0006), (-.001, -.0006)], False, 10), ref=h)
        c = [[s * .098, 1.00, 0], [s * .112, 1.00, 0], [s * .172, 1.115, 0], [s * .158, 1.115, 0]]; c = c if s > 0 else [c[1], c[0], c[3], c[2]]; patch(F, h, 'zippocket', 'zip', quad(c, 5, 12), [0, 0, -1], .001, .0015)
    c = [[.075, 1.300, 0], [.160, 1.322, 0], [.160, 1.333, 0], [.075, 1.311, 0]]; patch(F, h, 'brustzip', 'zip', quad(c, 10, 4), [0, 0, -1], .001, .0015)
    for l in ring(v, h['f'], lambda c: abs(c[0]) > .3): rib(F, h, l, .012, .002, 'top', 'aermelrand', pull=.001)
    layer(F, 'tee', ('leder',), deep=.03); layer(F, 'jeans', ('tee', 'leder'), deep=.03, tol=2); return T
def lapel(F, h, mat):
    """Revers: umgeschlagene Kante, oben breit, unten auslaufend"""
    v = h['v']; T0 = bvh(v, h['f'])
    for s in (1, -1):
        ys = np.linspace(1.115, 1.500, 26); ex = []
        lp = [i for l in wear.loops(h['f']) for i in l if v[i, 0] * s > .0 and v[i, 0] * s < .14 and v[i, 2] > .0 and 1.05 < v[i, 1] < 1.505]; lp = np.array(sorted(set(lp), key=lambda i: v[i, 1])); xe = np.polyval(np.polyfit(v[lp, 1], v[lp, 0] * s, 3), ys); w = np.interp(ys, [1.115, 1.15, 1.25, 1.37, 1.432, 1.438, 1.500], [.002, .020, .050, .078, .090, .064, .044]); P = np.zeros((26, 9, 3))
        for i in range(26):
            for j, q in enumerate([0, .04, .2, .4, .6, .8, .93, .985, 1]): P[i, j] = [s * (xe[i] - .011 + (w[i] + .008) * q), ys[i] - .012 * q * sm(ys[i], 1.2, 1.4), 0]
        P = P if s > 0 else P[:, ::-1]; patch(F, h, 'revers', mat, P, [0, 0, -1], .0045, .0035); sk = next(p for p in F.L if p['name'] == 'sakko'); c = np.array([v[q].mean(0) for q in sk['f']]); k = (c[:, 0] * s > 0) & (c[:, 2] > 0) & (c[:, 1] > 1.17) & (c[:, 1] < 1.49) & (c[:, 0] * s < np.interp(c[:, 1], ys, xe) + .012); sk['hide'] = k | (sk['hide'] if sk.get('hide') is not None else False)
def schick(F):
    R, T = putshoes(F, 'loafer'); g = trousers(F, 'chino', 'hose', R, .45, belt='guertel'); t = outer(F, 'businesshemd', [], torso=.03); base(F, 'businesshemd', 'shirt', .35, t); shirtcollar(F, 1.520, 1.585, 'shirt', t, gap=.20, tip=.026)
    for y in (1.44, 1.36, 1.28, 1.20, 1.12, 1.04): button(F, t, 'knopf', 'knopf', [.0, y, 0], [0, 0, -1], .0052, .0022)
    patch(F, t, 'leiste', 'shirt', quad([[-.016, 1.0, 0], [.016, 1.0, 0], [.016, 1.475, 0], [-.016, 1.475, 0]], 6, 34), [0, 0, -1], .001, .0008)
    for l in ring(t['v'], t['f'], lambda c: abs(c[0]) > .3): rib(F, t, l, .030, .003, 'shirt', 'manschette', pull=.0)
    h = outer(F, 'sakko', [t, g] + [p for p in F.L if p['name'] in ('bund', 'guertel')], .008, 4); base(F, 'sakko', 'top', .42, h); lapel(F, h, 'top'); l, _ = neckline(h, 1.485); collar(F, h, l, lambda s: (lambda e: [(-.004, .003), (.012, .001), (.026 - .006 * e, .000), (.031 - .008 * e, .004), (.026 - .008 * e, .010), (.004, .013), (-.020 + .002 * e, .012), (-.023 + .002 * e, .009), (.0, .007)])(sm(abs(2 * s - 1), .7, 1.)), 'top', 'sakkokragen')
    for s in (1, -1): c = [[s * .085, .955, 0], [s * .185, .965, 0], [s * .185, 1.012, 0], [s * .085, 1.002, 0]]; c = c if s > 0 else [c[1], c[0], c[3], c[2]]; patch(F, h, 'pattentasche', 'top', quad(c, 10, 6), [0, 0, -1], .003, .003)
    patch(F, h, 'einstecktuch', 'shirt', quad([[.112, 1.300, 0], [.160, 1.306, 0], [.150, 1.345, 0], [.118, 1.336, 0]], 7, 6), [0, 0, -1], .002, .004); patch(F, h, 'brustleiste', 'top', quad([[.098, 1.282, 0], [.172, 1.292, 0], [.172, 1.312, 0], [.098, 1.302, 0]], 9, 5), [0, 0, -1], .004, .003)
    for y in (1.10, 1.0): button(F, h, 'sknopf', 'knopf2', [.068, y, 0], [0, 0, -1], .0095, .004)
    hemstrip(F, h, 'top', lambda c: abs(c[0]) > .2); layer(F, 'businesshemd', ('sakko', 'chino', 'bund'), deep=.02); layer(F, 'chino', ('sakko',), deep=.03)
    for p in F.L:
        if p['name'] in ('businesshemd', 'bund', 'guertel', 'chino'): c = np.array([p['v'][q].mean(0) for q in p['f']]); k = (c[:, 2] < .02) & (c[:, 1] > .86) & (c[:, 1] < 1.12) & (np.abs(c[:, 0]) < .21); p['hide'] = k | (p['hide'] if p.get('hide') is not None else False)
    return T
def oldmoney(F):
    R, T = putshoes(F, 'loafer'); g = trousers(F, 'chino', 'hose', R, .45, tuck=.905); h = outer(F, 'strick', [g], .006, 3, 1.03); base(F, 'strick', 'top', .40, h)
    for l in ring(h['v'], h['f'], lambda c: abs(c[0]) > .3): fitrib(F, h, l, .052, .0045, 'topbund', 'buendchen', .002)
    for l in ring(h['v'], h['f'], lambda c: c[1] < 1 and abs(c[0]) < .1): fitrib(F, h, l, .050, .0045, 'topbund', 'saumbund', .005, [g], .001)
    l = ring(h['v'], h['f'], lambda c: c[1] > 1.45); fitrib(F, h, l[0], .020, .005, 'topbund', 'halsbund', .002, straight=False); shirtcollar(F, 1.524, 1.588, 'shirt', h, gap=.12); layer(F, 'chino', ('strick', 'saumbund'), tol=2, deep=.03); return T
def nur_shirt(F):
    t = nosleeve(F.garment('tee')) if False else F.garment('tee'); base(F, 'tee', 'shirt', .30, t); l = ring(t['v'], t['f'], lambda c: c[1] > 1.45); rib(F, t, l[0], .017, .0022, 'shirt', 'halsbund', pull=.0015, straight=False); return 0
LOOK = dict(kopf=nur_shirt, street=streetwear, strand=strand, laessig=laessig, leder=leder, schick=schick, oldmoney=oldmoney)
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for a in sys.argv[1:]: look, hb = a.split(':'); st, bd = hb.split('+'); F = Fit(); T = LOOK[look.split('_')[0]](F); assemble(F, look, st, bd, T)
