"""Kleidung: Schnitt aus dem Anzug-Netz, aufweiten, Stoff fallen lassen."""
import bpy, bmesh, numpy as np, mathutils, time, rig, skin, look
from scipy.spatial import cKDTree
yz = look.yz; zy = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
def mesh_of(B, group='helper-tights'):
    F = B.G[group]; k = sorted({c[0] for f in F for c in f}); ix = {a: i for i, a in enumerate(k)}; return B.v[k], [[ix[c[0]] for c in f] for f in F], np.array(k)
def obj(name, v, f):
    me = bpy.data.meshes.new(name); me.from_pydata(yz(np.asarray(v)).tolist(), [], [list(map(int, q)) for q in f]); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def get(o, dep=True):
    if dep: d = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(d); me = e.to_mesh()
    else: me = o.data
    v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', v); f = [list(p.vertices) for p in me.polygons]; return zy(v.reshape(-1, 3)), f
def cut(v, f, planes):
    """Netz an Ebenen sauber abschneiden: (punkt, normale) – die Seite in Richtung der Normale fällt weg"""
    bm = bmesh.new(); V = [bm.verts.new(p) for p in yz(np.asarray(v))]
    for q in f:
        try: bm.faces.new([V[i] for i in q])
        except ValueError: pass
    for co, no, *lim in planes:
        co = yz(np.array([co]))[0]; no = yz(np.array([no]))[0]; g = list(bm.faces)
        if lim: L = lim[0]; g = [q for q in g if L(zy(np.array([q.calc_center_median()[:]]))[0])]
        ge = {e for q in g for e in q.edges}; gv = {a for q in g for a in q.verts}; bmesh.ops.bisect_plane(bm, geom=list(gv) + list(ge) + g, dist=.0015, plane_co=co, plane_no=no, clear_outer=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0012); bm.verts.ensure_lookup_table(); bm.verts.index_update()
    r = zy(np.array([a.co[:] for a in bm.verts])), [[a.index for a in q.verts] for q in bm.faces]; bm.free(); return r
def subdiv(v, f, n=1, smooth=True):
    o = obj('s', v, f); m = o.modifiers.new('s', 'SUBSURF'); m.subdivision_type = 'CATMULL_CLARK' if smooth else 'SIMPLE'; m.levels = n; m.boundary_smooth = 'PRESERVE_CORNERS'; r = get(o); bpy.data.objects.remove(o); return r
def drop(v, f): # unbenutzte Punkte weg
    u = np.unique([i for q in f for i in q]); ix = -np.ones(len(v), int); ix[u] = np.arange(len(u)); return v[u], [[int(ix[i]) for i in q] for q in f], u
def nb(f, n):
    import scipy.sparse as sp; E = np.array([(q[i], q[(i + 1) % len(q)]) for q in f for i in range(len(q))]); A = sp.coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (n, n)); A = ((A + A.T) > 0).astype(float).tocsr(); return A
def smooth(v, f, it=5, k=.5, keep=None):
    A = nb(f, len(v)); d = np.asarray(A.sum(1)).ravel(); d[d == 0] = 1; v = v.copy()
    for _ in range(it):
        w = (A @ v) / (d[:, None] if v.ndim > 1 else d) - v
        if keep is not None: w = w * (1 - (keep[:, None] if v.ndim > 1 else keep))
        v = v + k * w
    return v
def border(f):
    from collections import Counter; c = Counter(tuple(sorted((q[i], q[(i + 1) % len(q)]))) for q in f for i in range(len(q))); return np.unique([i for e, n in c.items() if n == 1 for i in e])
def fnormals(v, f):
    n = np.zeros_like(v); T = np.array([[q[0], q[i], q[i + 1]] for q in f for i in range(1, len(q) - 1)]); c = np.cross(v[T[:, 1]] - v[T[:, 0]], v[T[:, 2]] - v[T[:, 0]])
    for k in range(3): np.add.at(n, T[:, k], c)
    l = np.linalg.norm(n, axis=1); l[l == 0] = 1; return n / l[:, None]
def simulate(v, f, colliders, frames=60, pin=None, shrink=0, mass=.25, tens=18, comp=12, shear=6, bend=.4, damp=5, dist=.0035, selfc=False, quality=7, grav=1, pressure=0, log=''):
    S = bpy.context.scene; S.gravity = (0, 0, -9.81 * grav); S.frame_start = 1; S.frame_end = frames; S.frame_set(1); C = []
    for cv, cf in colliders:
        c = obj('col', cv, cf); m = c.modifiers.new('c', 'COLLISION'); c.collision.thickness_outer = .002; c.collision.thickness_inner = .02; c.collision.cloth_friction = 6; C.append(c)
    o = obj('cloth', v, f)
    if pin is not None:
        g = o.vertex_groups.new(name='pin')
        for i, w in enumerate(pin):
            if w > 0: g.add([i], float(w), 'REPLACE')
    m = o.modifiers.new('cl', 'CLOTH'); s = m.settings; s.quality = quality; s.mass = mass; s.tension_stiffness = tens; s.compression_stiffness = comp; s.shear_stiffness = shear; s.bending_stiffness = bend; s.air_damping = 1; s.tension_damping = s.compression_damping = s.shear_damping = damp; s.bending_damping = .5; s.shrink_min = shrink
    if pin is not None: s.vertex_group_mass = 'pin'; s.pin_stiffness = 1
    if pressure: s.use_pressure = True; s.uniform_pressure_force = pressure
    q = m.collision_settings; q.distance_min = dist; q.collision_quality = 3; q.use_self_collision = selfc; q.self_distance_min = .003; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    t0 = time.time()
    for k in range(1, frames + 1): S.frame_set(k)
    r, _ = get(o); print(log, 'Punkte', len(v), 'Bewegung', round(float(np.linalg.norm(r - v, axis=1).mean()) * 100, 1), 'cm', round(time.time() - t0, 1), 's', flush=True)
    for c in C + [o]: bpy.data.objects.remove(c)
    return r
def collider(B, y0=-1, y1=3):
    F = [[c[0] for c in f] for f in B.G['body']]; F = [f for f in F if y0 < B.v[f[0], 1] < y1]; v, f, _ = drop(B.v, F); return v, f
