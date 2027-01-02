# Gemeinsame Bausteine für die Fahrzeugmodelle: Kurven, Werkstoffe, Netze, Schnitte in die Außenhaut, Fotobühne.
import os, bpy, bmesh, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
SZ = bpy.context.scene

def kurve(punkte, x):
    """glatte, überschwingfreie Kurve durch (x, wert)-Punkte (monoton-kubisch)"""
    p = punkte; n = len(p)
    if x <= p[0][0]: return p[0][1]
    if x >= p[-1][0]: return p[-1][1]
    d = [(p[i+1][1]-p[i][1])/(p[i+1][0]-p[i][0]) for i in range(n-1)]
    m = [d[0]] + [0 if d[i-1]*d[i] <= 0 else 2*d[i-1]*d[i]/(d[i-1]+d[i]) for i in range(1, n-1)] + [d[-1]]
    i = 0
    while x > p[i+1][0]: i += 1
    h = p[i+1][0]-p[i][0]; t = (x-p[i][0])/h; t2 = t*t; t3 = t2*t
    return (2*t3-3*t2+1)*p[i][1] + (t3-2*t2+t)*h*m[i] + (-2*t3+3*t2)*p[i+1][1] + (t3-t2)*h*m[i+1]

def glatt(a, b, x): t = max(0, min(1, (x-a)/(b-a))); return t*t*(3-2*t)

def mat(name, farbe, metall=0.0, rau=0.5, alpha=1.0, emit=None, staerke=1.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*farbe, 1); b.inputs['Metallic'].default_value = metall
    b.inputs['Roughness'].default_value = rau; b.inputs['Alpha'].default_value = alpha
    b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (*emit,1); b.inputs['Emission Strength'].default_value = staerke
    return m

def rechner(m):
    N = m.node_tree.nodes; L = m.node_tree.links
    def rechne(op, a, c=0.0):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((a, c)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    return N, L, rechne

def leuchte(name, farbe, kern, rand, rippe=0.0):
    """Lichtleiter: in der Mitte hell, zum Rand hin weicher, mit feinen Rippen (Abstand rippe in m)"""
    m = mat(name, tuple(0.5*c+0.1 for c in farbe), 0.0, 0.18, emit=farbe); N, L, f = rechner(m)
    lw = N.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.5
    st = f('ADD', f('MULTIPLY', f('POWER', f('SUBTRACT', 1.0, lw.outputs['Facing']), 5.0), kern), rand)
    if rippe:
        geo = N.new('ShaderNodeNewGeometry'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sep.inputs[0])
        st = f('MULTIPLY', st, f('ADD', 0.84, f('MULTIPLY', 0.16, f('SINE', f('MULTIPLY', sep.outputs[1], 2*math.pi/rippe)))))
    L.new(st, N['Principled BSDF'].inputs['Emission Strength']); return m

def abdeckglas(name, farbe):
    """dünnes Lampenglas: durchsichtig, spiegelt nach außen hin stärker"""
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links
    t = N.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (*farbe, 1); g = N.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = 0.03
    fr = N.new('ShaderNodeFresnel'); fr.inputs['IOR'].default_value = 1.42; x = N.new('ShaderNodeMixShader')
    L.new(fr.outputs[0], x.inputs[0]); L.new(t.outputs[0], x.inputs[1]); L.new(g.outputs[0], x.inputs[2]); L.new(x.outputs[0], N['Material Output'].inputs['Surface']); return m

def carbon(name, masche=0.007):
    """Köpergewebe: schräg versetzte Streifen, wirkt auf waagerechten und senkrechten Flächen gleich"""
    m = mat(name, (0.01,0.01,0.01), 0.25, 0.30, coat=1.0); nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    geo = N.new('ShaderNodeNewGeometry'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sep.inputs[0])
    def rechne(op, a, c=0.0):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((a, c)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    z = [rechne('FLOOR', rechne('DIVIDE', o, masche)) for o in sep.outputs]
    f = rechne('LESS_THAN', rechne('FLOORED_MODULO', rechne('ADD', rechne('ADD', z[0], z[1]), z[2]), 4.0), 1.5)
    mi = N.new('ShaderNodeMix'); mi.data_type = 'RGBA'; L.new(f, mi.inputs['Factor'])
    mi.inputs[6].default_value = (0.006,0.006,0.007,1); mi.inputs[7].default_value = (0.045,0.046,0.050,1); L.new(mi.outputs[2], b.inputs['Base Color'])
    return m

def netz(name, ecken, flaechen, m, weich=35, normalen=None):
    me = bpy.data.meshes.new(name); me.from_pydata(ecken, [], flaechen); me.update()
    o = bpy.data.objects.new(name, me); SZ.collection.objects.link(o); me.materials.append(m)
    if normalen:
        for p in me.polygons: p.use_smooth = True
        me.normals_split_custom_set_from_vertices(normalen); return o
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(weich))
    bm.to_mesh(me); bm.free(); return o

def rohr(pts, r, m, name='rohr', seg=8, zu=True):
    pts = [Vector(p) for p in pts]; E = []; F = []
    for i, p in enumerate(pts):
        t = (pts[min(i+1, len(pts)-1)] - pts[max(i-1, 0)]).normalized()
        a = t.orthogonal().normalized() if i == 0 else (a - t*a.dot(t)).normalized()
        b = t.cross(a)
        for k in range(seg):
            w = 2*math.pi*k/seg; E.append(tuple(p + (a*math.cos(w) + b*math.sin(w))*r))
    for i in range(len(pts)-1):
        for k in range(seg):
            F.append((i*seg+k, i*seg+(k+1)%seg, (i+1)*seg+(k+1)%seg, (i+1)*seg+k))
    if zu: F.append(tuple(range(seg))[::-1]); F.append(tuple((len(pts)-1)*seg+k for k in range(seg)))
    return netz(name, E, F, m)

def kasten(x, y, z, lx, ly, lz, m, rund=0.012, rot=(0,0,0), name='kasten'):
    E = [(sx*lx/2, sy*ly/2, sz*lz/2) for sx in (-1,1) for sy in (-1,1) for sz in (-1,1)]
    F = [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    o = netz(name, E, F, m, 60); o.location = (x,y,z); o.rotation_euler = rot
    if rund:
        b = o.modifiers.new('b', 'BEVEL'); b.width = min(rund, min(lx,ly,lz)*0.45); b.segments = 3
        for p in o.data.polygons: p.use_smooth = True
    return o

def dreh(mitte, achse, profilpts, m, seg=40, name='dreh'):
    """Drehkörper; profil = [(abstand entlang achse, radius)]"""
    a = Vector(achse).normalized(); u = a.orthogonal().normalized(); v = a.cross(u); c = Vector(mitte); E = []; F = []
    for t, r in profilpts:
        for k in range(seg):
            w = 2*math.pi*k/seg; E.append(tuple(c + a*t + (u*math.cos(w)+v*math.sin(w))*r))
    for i in range(len(profilpts)-1):
        for k in range(seg): F.append((i*seg+k, i*seg+(k+1)%seg, (i+1)*seg+(k+1)%seg, (i+1)*seg+k))
    return netz(name, E, F, m)


class Haut:
    """Eine Fahrzeughälfte (y >= 0) als feines Netz. Bereiche (Glas, Lampen, Fugen) werden exakt hineingeschnitten
    und bekommen eigenen Werkstoff und eigene Tiefe; die Oberfläche behält dabei ihre glatten Normalen."""
    def __init__(s, E, F, grund, glaetten=None):
        s.bm = bmesh.new(); v = [s.bm.verts.new(e) for e in E]
        for f in F:
            f = list(dict.fromkeys(f))
            if len(f) > 2:
                try: s.bm.faces.new([v[i] for i in f])
                except ValueError: pass
        bmesh.ops.remove_doubles(s.bm, verts=s.bm.verts, dist=1e-5)
        bmesh.ops.dissolve_degenerate(s.bm, edges=s.bm.edges, dist=1e-6)
        if glaetten:                  # Bug und Heck glätten: glaetten(co) = Stärke 0..1
            W = [(v, glaetten(v.co)*0.5, abs(v.co.y) < 1e-4) for v in s.bm.verts]; W = [w for w in W if w[1] > 0]
            for _ in range(60):
                neu = []
                for v, w, m in W:
                    q = Vector((0,0,0)); g = 0
                    for e in v.link_edges:       # auf der Mittellinie zählen Nachbarn doppelt (Spiegelhälfte)
                        o = e.other_vert(v).co; k = 2 if m and abs(o.y) > 1e-4 else 1; q += o*k; g += k
                    q /= g
                    if m: q.y = 0
                    neu.append(v.co.lerp(q, w))
                for (v, w, m), c in zip(W, neu): v.co = c
        s.bm.normal_update(); s.lay = s.bm.faces.layers.int.new('reg'); s.reg = {0: (grund, 0, None)}; s.deckel = {}
        s.kopie = s.bm.copy(); s.kopie.faces.ensure_lookup_table(); s.kopie.verts.ensure_lookup_table(); s.baum = BVHTree.FromBMesh(s.kopie)
        c = sum((f.normal.y*f.calc_area() for f in s.bm.faces)); s.vz = 1 if c > 0 else -1
    def neu(s, m, tiefe=0, wand=None): i = len(s.reg); s.reg[i] = (m, tiefe, wand); return i
    def schnitt(s, poly, achse, i, wo=None, auf=(0,)):
        """konvexes Vieleck; achse 'y' = Seitenansicht (x,z), 'x' = von vorn (y,z), 'z' = von oben (x,y)"""
        a, b = {'y': (0, 2), 'x': (1, 2), 'z': (0, 1)}[achse]
        fl = sum(p[0]*q[1]-q[0]*p[1] for p, q in zip(poly, poly[1:]+poly[:1])); poly = poly if fl > 0 else poly[::-1]
        lo = [min(p[k] for p in poly) for k in (0,1)]; hi = [max(p[k] for p in poly) for k in (0,1)]
        def nah(f):
            A = [v.co[a] for v in f.verts]; B = [v.co[b] for v in f.verts]
            return max(A) >= lo[0] and min(A) <= hi[0] and max(B) >= lo[1] and min(B) <= hi[1]
        cand = [f for f in s.bm.faces if f[s.lay] in auf and nah(f) and (wo is None or wo(f.calc_center_median(), f.normal*s.vz))]
        for p, q in zip(poly, poly[1:]+poly[:1]):
            dx, dy = q[0]-p[0], q[1]-p[1]; l = math.hypot(dx, dy)
            if l < 1e-7 or not cand: continue
            co = Vector((0,0,0)); no = Vector((0,0,0)); co[a], co[b] = p; no[a], no[b] = -dy/l, dx/l
            geom = list({*cand, *(e for f in cand for e in f.edges), *(v for f in cand for v in f.verts)})
            r = bmesh.ops.bisect_plane(s.bm, geom=geom, plane_co=co, plane_no=no, dist=2e-6)
            menge = {g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)} | {f for f in cand if f.is_valid}
            cand = [f for f in menge if (f.calc_center_median()-co).dot(no) > 0]
        for f in cand: f[s.lay] = i
    def ebene(s, co, no, von, nach, wo=None):
        """schneidet Bereich 'von' entlang einer freien Ebene; alles auf der Seite von no wird zu 'nach'"""
        co = Vector(co); no = Vector(no).normalized()
        cand = [f for f in s.bm.faces if f[s.lay] == von and (wo is None or wo(f.calc_center_median(), f.normal*s.vz))]
        geom = list({*cand, *(e for f in cand for e in f.edges), *(v for f in cand for v in f.verts)})
        r = bmesh.ops.bisect_plane(s.bm, geom=geom, plane_co=co, plane_no=no, dist=2e-6)
        for f in {g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)} | {f for f in cand if f.is_valid}:
            if f[s.lay] == von and (f.calc_center_median()-co).dot(no) > 0: f[s.lay] = nach
    def linie(s, pts, achse, i, breit=0.006, wo=None, auf=(0,)):
        for p, q in zip(pts, pts[1:]):
            d = Vector((q[0]-p[0], q[1]-p[1])); l = d.length
            if l < 1e-6: continue
            d /= l; n = Vector((-d.y, d.x))*breit/2; e = d*breit*0.3; p = Vector(p)-e; q = Vector(q)+e
            s.schnitt([tuple(p-n), tuple(q-n), tuple(q+n), tuple(p+n)], achse, i, wo, auf)
    def normale(s, p):
        o, n, k, d = s.baum.find_nearest(p); f = s.kopie.faces[k]; g = [1/max(1e-7, (v.co-o).length)**2 for v in f.verts]
        n = sum((v.normal*w for v, w in zip(f.verts, g)), Vector((0,0,0)))*s.vz
        if abs(p.y) < 1e-4: n.y = 0
        return n.normalized()
    def strahl(s, o, d):
        for k in range(6):          # trifft der Strahl genau eine Netzkante, minimal versetzt neu versuchen
            r = s.baum.ray_cast(Vector(o)+Vector((0.0011, 0.0013, 0.0017))*k, Vector(d))
            if r[0]: return r[0]
        t = max(0, abs(sum(a*b for a, b in zip(o, d)))-1); return s.baum.find_nearest(Vector(o)+Vector(d)*t)[0]
    def vorn(s, y, z, ab=0): p = s.strahl((4, max(abs(y),1e-4), z), (-1,0,0)); return (p.x+ab, y, z)
    def hinten(s, y, z, ab=0): p = s.strahl((-4, max(abs(y),1e-4), z), (1,0,0)); return (p.x-ab, y, z)
    def seite(s, x, z, ab=0, sg=1): p = s.strahl((x, 3, z), (0,-1,0)); return (x, sg*(p.y+ab), z)
    def oben(s, x, y, ab=0): p = s.strahl((x, max(abs(y),1e-4), 3), (0,0,-1)); return (x, y, p.z+ab)
    def fertig(s):
        s.bm.verts.index_update(); nr = {v: s.normale(v.co) for v in s.bm.verts}
        for i, (m, tiefe, wand) in s.reg.items():
            fs = [f for f in s.bm.faces if f[s.lay] == i]
            if not fs or m is None and not wand: continue
            for sg in (1, -1):
                E = []; N = []; idx = {}; F = []
                for f in fs:
                    r = []
                    for v in f.verts:
                        if v not in idx:
                            idx[v] = len(E); p = v.co + nr[v]*tiefe; E.append((p.x, p.y*sg, p.z)); N.append((nr[v].x, nr[v].y*sg, nr[v].z))
                        r.append(idx[v])
                    F.append(r if sg*s.vz > 0 else r[::-1])
                if m: netz(f'haut{i}', E, F, m, normalen=N)
                if i in s.deckel:           # Abdeckglas bündig in der Außenhaut
                    netz(f'glas{i}', [(v.co.x, v.co.y*sg, v.co.z) for v in idx], F, s.deckel[i], normalen=N)
                if wand and tiefe:
                    E = []; F = []; menge = set(fs)
                    for e in {e for f in fs for e in f.edges}:
                        if sum(f in menge for f in e.link_faces) == 1 and not all(abs(v.co.y) < 1e-4 for v in e.verts):
                            a, b = e.verts; j = len(E)
                            for v, t in ((a,0),(b,0),(b,tiefe),(a,tiefe)): p = v.co+nr[v]*t; E.append((p.x, p.y*sg, p.z))
                            F.append((j,j+1,j+2,j+3))
                    netz('wand', E, F, wand)

def buehne(AUS, SAMPLES, ANSICHTEN, SICHT):
    # ---------------------------------------------------------------- Bühne
    auto = [o for o in SZ.collection.objects]
    g = mat('grund', (0.13,0.12,0.11), 0, 0.85)
    E = [(-60,-60,0),(60,-60,0),(60,60,0),(-60,60,0)]
    me = bpy.data.meshes.new('g'); me.from_pydata(E, [], [(0,1,2,3)]); me.materials.append(g)
    SZ.collection.objects.link(bpy.data.objects.new('grund', me))
    w = bpy.data.worlds.new('w'); SZ.world = w; w.use_nodes = True; nt = w.node_tree; N = nt.nodes
    bg = N['Background']; tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); ramp = N.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
    el = ramp.color_ramp.elements; el[0].position = -0.0; el[0].color = (0.45,0.33,0.22,1); el[1].position = 0.09; el[1].color = (0.95,0.88,0.78,1)
    e = ramp.color_ramp.elements.new(0.6); e.color = (0.34,0.52,0.82,1)
    nt.links.new(ramp.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = 0.9
    sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 3.4; sun.angle = 0.06; sun.color = (1.0, 0.93, 0.82)
    so = bpy.data.objects.new('s', sun); SZ.collection.objects.link(so); so.rotation_euler = (math.radians(52), 0, math.radians(38))
    for pos, en, gr in (((4.5,-3.5,3.2), 90, 3.0), ((-4.5,3.0,2.6), 70, 2.5), ((0, 6, 1.6), 120, 11.0)):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = en; l.size = gr
        o = bpy.data.objects.new('a', l); SZ.collection.objects.link(o); o.location = pos
        o.rotation_euler = (Vector((0,0,0.7))-Vector(pos)).to_track_quat('-Z','Y').to_euler()

    cam = bpy.data.cameras.new('k'); ko = bpy.data.objects.new('k', cam); SZ.collection.objects.link(ko); SZ.camera = ko
    SZ.render.engine = 'CYCLES'; SZ.cycles.device = 'CPU'; SZ.cycles.samples = SAMPLES; SZ.cycles.use_denoising = True
    SZ.view_settings.view_transform = 'AgX'; SZ.view_settings.look = 'AgX - Medium High Contrast'; SZ.view_settings.exposure = 0.25
    SZ.cycles.max_bounces = 7; SZ.cycles.transparent_max_bounces = 10
    for name in ANSICHTEN:
        pos, ziel, brenn, (bw, bh) = SICHT[name]
        ko.location = pos; ko.rotation_euler = (Vector(ziel)-Vector(pos)).to_track_quat('-Z','Y').to_euler(); cam.lens = brenn
        SZ.render.resolution_x = bw; SZ.render.resolution_y = bh; SZ.render.resolution_percentage = int(os.environ.get('PROZENT', 100)); SZ.render.filepath = f'{AUS}/auto-{name}.png'
        bpy.ops.render.render(write_still=True); print('BILD', name, flush=True)
    dg = bpy.context.evaluated_depsgraph_get(); tri = 0
    for o in (o for o in auto if o.type != "LIGHT"):
        m_ = o.evaluated_get(dg).to_mesh(); tri += sum(len(p.vertices)-2 for p in m_.polygons)
    print('DREIECKE', tri, 'TEILE', len(auto))

def studio(AUS, SAMPLES, ANSICHTEN, SICHT, hell=1.0, vorher=None):
    """dunkler Raum mit großen Lichtwannen und leicht spiegelndem Boden. vorher(ansicht) kann vor jedem Bild Teile ein- und ausblenden"""
    b = mat('boden', (0.055,0.056,0.060), 0, 0.22); netz('boden', [(-40,-40,0),(40,-40,0),(40,40,0),(-40,40,0)], [(0,1,2,3)], b)
    w = bpy.data.worlds.new('w'); SZ.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.034,0.037,0.045,1)
    for pos, ziel, bx, by, en, farbe in (((0,0,4.2),(0,0,0),2.2,6.5,300,(1,1,1)), ((1.0,-6.0,2.0),(0,0,0.6),7.0,1.0,260,(1,0.96,0.9)), ((-1.0,6.0,2.2),(0,0,0.6),7.0,1.0,220,(0.86,0.92,1)),
                                         ((8.0,0.5,0.9),(0,0,0.4),5.0,0.5,130,(1,1,1)), ((-7.0,0.5,2.0),(0,0,0.6),3.0,1.2,150,(1,1,1))):
        l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = bx; l.size_y = by; l.energy = en*hell; l.color = farbe
        o = bpy.data.objects.new('a', l); SZ.collection.objects.link(o); o.location = pos; o.rotation_euler = (Vector(ziel)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    cam = bpy.data.cameras.new('k'); ko = bpy.data.objects.new('k', cam); SZ.collection.objects.link(ko); SZ.camera = ko
    SZ.render.engine = 'CYCLES'; SZ.cycles.device = 'CPU'; SZ.cycles.samples = SAMPLES; SZ.cycles.use_denoising = True; SZ.cycles.max_bounces = 7; SZ.cycles.transparent_max_bounces = 10
    SZ.view_settings.view_transform = 'AgX'; SZ.view_settings.look = 'AgX - Medium High Contrast'; SZ.view_settings.exposure = 0.45
    for a in ANSICHTEN:
        if vorher: vorher(a)
        pos, ziel, br, (bw, bh) = SICHT[a]; ko.location = pos; ko.rotation_euler = (Vector(ziel)-Vector(pos)).to_track_quat('-Z','Y').to_euler(); cam.lens = br
        SZ.render.resolution_x = bw; SZ.render.resolution_y = bh; SZ.render.resolution_percentage = int(os.environ.get('PROZENT', 100)); SZ.render.filepath = f'{AUS}/auto-{a}.png'; bpy.ops.render.render(write_still=True); print('BILD', a, flush=True)
