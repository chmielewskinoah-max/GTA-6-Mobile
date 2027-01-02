# Fügt einer Radmarke eine fertig modellierte Felge aus einer GLB hinzu (ein Netz, Farben im Bild, Schauseite nach -y).
# Aufruf: python -I felge_glb.py <felge.glb> <modell.ocm (gzip)> <ziel.ocm (gzip)> [nummer=7]
# Aus der GLB kommen nur Waben, Lamellen, Nabe und Krone. Felgenbett und Schrauben entstehen neu (viel leichter), die
# Nabenkappe der GLB (fremdes Wappen) fällt weg: dafür kappe<nr> aus dem Emblem der Marke. Bremsscheibe: wie Felge 0.
import sys, json, struct, gzip, math
import bpy, bmesh
import numpy as np
SRC, OCM, ZIEL = sys.argv[1:4]; NR = sys.argv[4] if len(sys.argv) > 4 else '7'
BRONZE, DUNKEL, KLAVIER, SILBER, STAHL = (149,106,63), (103,72,41), (16,13,12), (198,199,203), (70,70,74)
MR = 0.307/0.363                                   # Radius GLB → Meter im Spiel
VORN, TIEFE = 0.172, 0.65                          # Schauseite liegt bei x = 0,172; Tiefe gestaucht, damit der Bremssattel Platz hat
def lage(V): return np.stack([VORN-TIEFE*(V[...,1]+0.246), V[...,2]*MR, -V[...,0]*MR], -1)

# ---------------------------------------------------------------- vorhandene Datei
roh = open(OCM, 'rb').read(); roh = gzip.decompress(roh) if roh[:2] == b'\x1f\x8b' else roh
nk = struct.unpack('<I', roh[4:8])[0]; kopf = json.loads(roh[8:8+nk]); blob = bytearray(roh[8+nk:])
def hole(name):
    n, ni, op, on, oc, oi = kopf['teile'][name]; f = lambda t, o, m: np.frombuffer(blob, t, m, o).copy()
    I = f(np.uint16 if n < 65536 else np.uint32, oi, ni).reshape(-1, 3).astype(int)
    return (f(np.int16, op, n*3).reshape(-1, 3)/10000)[I], (f(np.int8, on, n*3).reshape(-1, 3)/127)[I], f(np.uint8, oc, n*3).reshape(-1, 3)[I][:, 0]
def lege(a):
    while len(blob) % 4: blob.append(0)
    s = len(blob); blob.extend(a.tobytes()); return s
def dazu(name, P, N, C):                           # wie packen.py: gleiche Ecken zusammenlegen
    P = np.round(P.reshape(-1, 3)*10000).astype(np.int16); N = np.round(N.reshape(-1, 3)*127).astype(np.int8); C = np.repeat(C, 3, 0).astype(np.uint8)
    K = np.concatenate([P.astype(int), np.round(N/6).astype(int), C.astype(int)], 1); _, erst, idx = np.unique(K, axis=0, return_index=True, return_inverse=True); idx = idx.reshape(-1)
    _, reihe = np.unique(idx, return_index=True); ordnung = np.argsort(reihe); neu = np.empty(len(erst), int); neu[ordnung] = np.arange(len(erst)); e = erst[ordnung]; T = neu[idx].reshape(-1, 3)
    T = T[(T[:,0] != T[:,1]) & (T[:,1] != T[:,2]) & (T[:,0] != T[:,2])]
    kopf['teile'][name] = [len(e), T.size, lege(P[e]), lege(N[e]), lege(C[e]), lege(T.astype(np.uint16))]; print(name, 'Ecken', len(e), 'Dreiecke', len(T))

# ---------------------------------------------------------------- GLB lesen
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC)
me = [o for o in bpy.data.objects if o.type == 'MESH'][0].data
bild = [i for i in bpy.data.images if 'Base' in i.name][0]; W, H = bild.size; px = np.empty(W*H*4, np.float32); bild.pixels.foreach_get(px); px = px.reshape(H, W, 4)
uv = np.empty(len(me.loops)*2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
V = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3).astype(float)
F = np.array([p.vertices for p in me.polygons]); uc = uv[np.array([list(p.loop_indices) for p in me.polygons])].mean(1)
col = px[(uc[:,1]*H).astype(int) % H, (uc[:,0]*W).astype(int) % W, :3]*255
_, wi = np.unique(np.round(V/2e-5).astype(int), axis=0, return_inverse=True); wi = wi.reshape(-1); FW = wi[F]
par = np.arange(wi.max()+1)
def wurzel(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
for a, b, c in FW: par[wurzel(a)] = wurzel(b); par[wurzel(b)] = wurzel(c)
w = np.array([wurzel(a) for a in FW[:,0]]); _, insel = np.unique(w, return_inverse=True); insel = insel.reshape(-1); zahl = np.bincount(insel)

T = []
def nimm(P, N, farbe): T.append((P, N, np.tile(np.array(farbe, np.uint8), (len(P), 1)) if np.ndim(farbe) == 1 else np.asarray(farbe, np.uint8)))
def glatt(P, grad=38):
    """Normalen je Ecke: Flächen mit kleinem Winkel zueinander werden weich verbunden"""
    g = np.cross(P[:,1]-P[:,0], P[:,2]-P[:,0]); l = np.linalg.norm(g, axis=1); e = g/np.maximum(l, 1e-12)[:,None]; N = np.zeros_like(P); an = {}
    for i, t in enumerate(np.round(P/3e-5).astype(int)):
        for k in range(3): an.setdefault(tuple(t[k]), []).append((i, k))
    for L in an.values():
        ii = np.array([i for i, _ in L]); M = (e[ii] @ e[ii].T) > math.cos(math.radians(grad)); s = M @ g[ii]; s /= np.maximum(np.linalg.norm(s, axis=1), 1e-12)[:,None]
        for (i, k), q in zip(L, s): N[i, k] = q
    return N
def eben(faces, farben, grad):
    """fast ebene Nachbarflächen gleicher Farbe zusammenfassen"""
    b = bmesh.new(); ecken = {}
    for f, c in zip(faces, farben):
        q = []
        for a in F[f]:
            if wi[a] not in ecken: ecken[wi[a]] = b.verts.new(V[a])
            q.append(ecken[wi[a]])
        if len(set(q)) < 3: continue
        try: b.faces.new(q).material_index = int(c)
        except ValueError: pass
    b.normal_update(); bmesh.ops.dissolve_limit(b, angle_limit=math.radians(grad), verts=b.verts, edges=b.edges, delimit={'MATERIAL'})
    bmesh.ops.triangulate(b, faces=b.faces); P = np.array([[v.co for v in f.verts] for f in b.faces]); c = np.array([f.material_index for f in b.faces]); b.free(); return P, c

TON = [KLAVIER, SILBER, BRONZE, DUNKEL]
def ton(c): return 3 if c[0]-c[2] > 38 and c[0] < 150 else 2 if c[0]-c[2] > 38 else 1 if c.mean() > 105 else 0
summe = {}
for k in np.unique(insel):
    f = np.where(insel == k)[0]; Q = V[F[f]]; r = np.hypot(Q[...,0], Q[...,2]); n = zahl[k]
    if r.min() > 0.28 and n > 5000: continue                                   # Felgenbett: unten neu
    if r.max() < 0.06: continue                                                # Nabenkappe mit fremdem Wappen
    if n == 496:                                                               # Schraube: Sechskant genügt
        m = (Q.reshape(-1, 3).min(0)+Q.reshape(-1, 3).max(0))/2; h = 0.0075; w6 = np.arange(6)*math.pi/3; y0, y1 = Q[...,1].min(), Q[...,1].max()
        o = np.stack([m[0]+h*np.cos(w6), np.full(6, y0), m[2]+h*np.sin(w6)], 1); u = o.copy(); u[:,1] = y1; P = []
        for i in range(1, 5): P.append([o[0], o[i], o[i+1]])
        for i in range(6): j = (i+1) % 6; P += [[o[i], u[i], u[j]], [o[i], u[j], o[j]]]
        P = lage(np.array(P)); nimm(P, glatt(P, 20), STAHL); summe['schrauben'] = summe.get('schrauben', 0)+len(P); continue
    c = np.array([ton(x) for x in col[f]]); art = 'waben' if n > 5000 else 'lamellen' if n == 40 else 'krone' if n == 108 else 'nabe'
    if art != 'waben': c[:] = np.bincount(c).argmax()
    if art == 'nabe': c[:] = 3
    P, c = eben(f, c, {'waben': 7, 'lamellen': 12, 'krone': 14, 'nabe': 12}[art])
    e = np.cross(P[:,1]-P[:,0], P[:,2]-P[:,0]); e /= np.maximum(np.linalg.norm(e, axis=1), 1e-12)[:,None]
    ok = e[:,1] < 0.93; P, c = P[ok], c[ok]                                    # Rückseite sieht man nie
    P = lage(P); nimm(P, glatt(P), np.array(TON)[c]); summe[art] = summe.get(art, 0)+len(P)

# ---------------------------------------------------------------- Felgenbett (x, Radius), Schrauben, Bremsscheibe
def dreh(prof, farbe, seg=48):
    prof = np.array(prof, float); w = np.arange(seg+1)*2*math.pi/seg; P = []
    for (x0, r0), (x1, r1) in zip(prof, prof[1:]):
        for a, b in zip(w, w[1:]):
            p = [np.array([x, r*math.cos(q), r*math.sin(q)]) for x, r, q in ((x0, r0, a), (x1, r1, a), (x1, r1, b), (x0, r0, b))]; P += [[p[0], p[1], p[2]], [p[0], p[2], p[3]]]
    P = np.array(P); N = glatt(P, 32); m = P.mean(1); e = np.cross(P[:,1]-P[:,0], P[:,2]-P[:,0]); aussen = (e*np.stack([np.full(len(m), 0.6), -m[:,1], -m[:,2]], 1)).sum(1) < 0
    P[aussen] = P[aussen][:, ::-1]; N[aussen] = -N[aussen][:, ::-1]; nimm(P, N, farbe); return len(P)
X = lambda y: VORN-TIEFE*(y+0.246)
summe['bett'] = dreh([(0.158, 0.307), (X(-0.238), 0.3065), (X(-0.238), 0.3030), (X(-0.232), 0.2955), (X(-0.226), 0.2935), (X(-0.186), 0.2935), (X(-0.178), 0.2880), (X(-0.146), 0.2875)], BRONZE)
summe['bett'] += dreh([(X(-0.146), 0.2875), (X(-0.146), 0.2510), (X(-0.138), 0.2465), (X(-0.113), 0.2620)], DUNKEL)
summe['bett'] += dreh([(X(-0.113), 0.2620), (-0.112, 0.2620), (-0.132, 0.2880), (-0.148, 0.3070)], BRONZE)
P, N, C = hole('rad0'); r = np.hypot(P[...,1], P[...,2]).max(1); grau = (np.abs(C.astype(int)-C.mean(1, keepdims=True)) < 4).all(1); m = grau & (C[:,0] > 50) & (r < 0.256)
nimm(P[m], N[m], C[m]); summe['scheibe'] = int(m.sum())
P, N, C = (np.concatenate([t[i] for t in T]) for i in range(3)); print(summe, 'gesamt', len(P), P.min((0, 1)).round(3), P.max((0, 1)).round(3)); dazu(f'rad{NR}', P, N, C)

# ---------------------------------------------------------------- Nabenkappe: Emblem der Marke auf schwarzer Scheibe, passend zur Krone
P, N, C = hole('kappe'); r = np.hypot(P[...,1], P[...,2]); m = ~((C == BRONZE).all(1) & (r.max(1) > 0.045)); P, N, C = P[m], N[m], C[m]
G = P.copy(); G[..., 1:] *= 0.86; r = np.hypot(G[...,1], G[...,2]); zu = np.minimum(1, 0.0480/np.maximum(r, 1e-9)); G[..., 1:] *= zu[..., None]
G[..., 0] += X(-0.148)-0.1075; print('kappe', G.min((0, 1)).round(4), G.max((0, 1)).round(4)); dazu(f'kappe{NR}', G, N, C)

h = json.dumps(kopf, separators=(',', ':')).encode(); h += b' '*(-len(h) % 4)
open(ZIEL, 'wb').write(gzip.compress(roh[:4]+struct.pack('<I', len(h))+h+bytes(blob), 9, mtime=0)); print('Bytes', len(open(ZIEL, 'rb').read()))
