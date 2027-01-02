# Räder für die Sportwagen: Reifen, Keramikbremse und sieben Felgendesigns. Die Felgenflächen entstehen aus flachen Umrissen (shapely),
# bekommen eine glanzgedrehte Fase und werden nach innen gewölbt.
# Musterbilder: python raeder.py <ausgabeordner> [samples] [designs, z. B. 1,2,3]        -> auto-felge1.png …
import bpy, bmesh, sys, os, math
if __name__ == '__main__': bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from marke import umrissflaeche, manta, nerevo
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
from shapely import affinity
U = 2*math.pi
FELGEN = {1: 'Kralle', 2: 'Doppel-Y', 3: 'Fünfstern', 4: 'Rennspeiche', 5: 'Geflecht', 6: 'Aero-Carbon', 7: 'Doppel-Y fein'}

def stoffe():
    W = dict(gummi=mat('gummi', (0.011,0.011,0.011), 0, 0.78), bronze=mat('bronze', (0.30,0.145,0.050), 1, 0.28), dunkel=mat('dunkelbronze', (0.115,0.050,0.018), 1, 0.34), hell=mat('hellbronze', (0.56,0.33,0.14), 1, 0.24),
             keramik=mat('keramik', (0.085,0.085,0.090), 0.35, 0.42), klavier=mat('klavier', (0.004,0.004,0.005), 0, 0.10, coat=0.6), schwarz=mat('schwarz', (0.003,0.003,0.003), 0, 0.85), carbon=carbon('carbon', 0.0052))
    W['schrift'] = umrissflaeche(nerevo(), 0.112, 0.0016); return W

# ---------------------------------------------------------------- Umrisse: Einheit = Innenradius der Felge, u nach außen, v quer
def strich(a, b, ba, bb):
    """sich verjüngender Balken von a nach b mit den Breiten ba und bb"""
    d = Vector((b[0]-a[0], b[1]-a[1])).normalized(); q = Vector((-d.y, d.x)); return Polygon([(a[0]+q.x*ba/2, a[1]+q.y*ba/2), (b[0]+q.x*bb/2, b[1]+q.y*bb/2), (b[0]-q.x*bb/2, b[1]-q.y*bb/2), (a[0]-q.x*ba/2, a[1]-q.y*ba/2)])
pol = lambda r, grad: (r*math.cos(math.radians(grad)), r*math.sin(math.radians(grad)))
kehlen = lambda p, r=0.022: p.buffer(r, quad_segs=4).buffer(-r, quad_segs=4)                  # rundet nur die inneren Ecken aus
dreieck = lambda *P: Polygon(P)
def zug(P, B): return unary_union([strich(a, b, x, y) for a, b, x, y in zip(P, P[1:], B, B[1:])]+[Point(p).buffer(w/2, quad_segs=6) for p, w in zip(P[1:-1], B[1:-1])])
def umriss(design):
    """(Fläche, Anzahl, ganze Felge am Stück?)"""
    rand = Point(0,0).buffer(1.0, quad_segs=48)
    if design == 1:       # je drei Klingen, die wie die Scheinwerfer hintereinander ansetzen; laufgebunden
        k = [zug([(.10,-.02),(.40,.045),pol(1.03,7)], [.17,.135,.080]), zug([(.30,.015),(.56,-.085),pol(1.03,-17)], [.10,.105,.072]), zug([(.47,-.045),(.68,-.265),pol(1.03,-41)], [.07,.085,.064])]
        return kehlen(unary_union(k)).intersection(rand), 5, False
    if design == 2: return kehlen(unary_union([strich((.10,0),(.52,0),.165,.110), strich((.45,.012),pol(1.03,12.9),.085,.068), strich((.45,-.012),pol(1.03,-12.9),.085,.068)])).intersection(rand), 7, False
    if design == 7: return kehlen(unary_union([strich((.10,0),(.50,0),.108,.072), strich((.44,.008),pol(1.03,7.4),.056,.046), strich((.44,-.008),pol(1.03,-7.4),.056,.046)]), .014).intersection(rand), 10, False
    if design == 3:       # breite Arme mit Keilschlitz und seitlichem Knick
        arm = Polygon([(.10,.115),(.42,.120),(.74,.205),(1.03,.245),(1.03,-.245),(.74,-.205),(.42,-.120),(.10,-.115)]); schlitz = Polygon([(.40,0),(.72,.098),(1.05,.128),(1.05,-.128),(.72,-.098)])
        return arm.difference(schlitz.buffer(-.006).buffer(.006)).intersection(rand), 5, False
    if design == 4: return kehlen(unary_union([strich((.10,0),(.90,0),.105,.062), dreieck((.74,0),pol(1.04,8.5),pol(1.04,-8.5)).difference(dreieck((.885,0),pol(1.08,5.0),pol(1.08,-5.0)))]), .016).intersection(rand), 10, False
    if design == 5:       # gekreuzte Streben über zwei Teilungen
        k = [strich(pol(.17,36*i), pol(1.03,36*i+sg*36), .080, .060) for i in range(10) for sg in (1, -1)]
        return kehlen(unary_union(k+[Point(0,0).buffer(.23)]), .014).intersection(rand), 1, True
    f = []                # geschlossene Scheibe mit schrägen Schaufelfenstern
    for i in range(10): a = 36*i; f.append(Polygon([pol(.60,a),pol(.60,a+13),pol(.76,a+20.5),pol(.925,a+25),pol(.925,a+9),pol(.76,a+6)]).buffer(-.012).buffer(.012, quad_segs=4))
    return Point(0,0).buffer(.985, quad_segs=48).difference(unary_union(f)).difference(Point(0,0).buffer(.30)), 1, True

def gesicht(ort, f, flaeche, n, ganz, tiefe, dicke, fase, m, name='speiche'):
    """Umriss zu einem Körper mit Fase, fein genug geteilt, um der Wölbung tiefe(r) zu folgen. m = (Fläche, Fase, Seite)"""
    polys = [p for p in (flaeche.geoms if hasattr(flaeche, 'geoms') else [flaeche]) if p.area > 1e-4]; ring = lambda r: [(x*f, y*f) for x, y in list(r.simplify(0.0008).coords)[:-1]]
    E, F = umrissflaeche([[ring(p.exterior)]+[ring(i) for i in p.interiors] for p in polys], 1.0, dicke-2*fase, fase, -fase, 0)
    me = bpy.data.meshes.new('t'); me.from_pydata(E, [], F); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); st = 0.011
    for ax in ((0, 1) if ganz else (0,)):
        for k in range(-int(f/st)-1, int(f/st)+2):
            no = Vector((ax == 0, ax == 1, 0)); bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], dist=1e-7, plane_co=no*(k*st+0.0003), plane_no=no)
    bm.normal_update(); bm.verts.ensure_lookup_table(); bm.verts.index_update(); P = [tuple(v.co) for v in bm.verts]; Q = [tuple(v.index for v in q.verts) for q in bm.faces]; I = [0 if q.normal.z > 0.95 else 1 if q.normal.z > 0.2 else 2 for q in bm.faces]; bm.free()
    E = []; F = []
    for i in range(n):
        o = len(E); F += [tuple(o+j for j in q) for q in Q]
        for x, y, z in P: r = math.hypot(x, y); E.append(ort(math.atan2(y, x)+U*i/n, r, tiefe(r)+z-dicke/2))
    ob = netz(name, E, F, m[0], 26); ob.data.materials.append(m[1]); ob.data.materials.append(m[2]); ob.data.polygons.foreach_set('material_index', I*n); return ob

def reifen(M, s, prof, R, f, W, seg=120):
    """Reifen mit Profil und Seitenwand aus den Bildern des Spiels (reifen/sport-*.png aus js/reifen.js: Rot = Höhe, Grün = Helligkeit)"""
    def stoff(teil, tiefe):
        m = bpy.data.materials.get('gummi_'+teil)
        if m: return m
        m = mat('gummi_'+teil, (0.02,0.02,0.02), 0, 0.72); nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']; t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'reifen', f'sport-{teil}.png')); t.image.colorspace_settings.name = 'Non-Color'
        r = N.new('ShaderNodeSeparateColor'); L.new(t.outputs[0], r.inputs[0]); g = N.new('ShaderNodeMix'); g.data_type = 'RGBA'; g.inputs[6].default_value = (0.0015,0.0015,0.0015,1); g.inputs[7].default_value = (0.036,0.035,0.034,1); L.new(r.outputs[1], g.inputs[0]); L.new(g.outputs[2], b.inputs['Base Color'])
        u = N.new('ShaderNodeBump'); u.inputs['Distance'].default_value = tiefe; L.new(r.outputs[0], u.inputs['Height']); L.new(u.outputs[0], b.inputs['Normal']); return m
    k = len(prof); lauf = [i for i, (t, r) in enumerate(prof) if r > R-.006]; t0, t1 = prof[lauf[0]][0], prof[lauf[-1]][0]
    for teil, I in (('lauf', lauf), ('seite', list(range(lauf[0]+1))), ('seite', list(range(lauf[-1], k)))):
        E = [(M.x+math.cos(U*j/seg)*prof[i][1], M.y+s*prof[i][0], M.z+math.sin(U*j/seg)*prof[i][1]) for j in range(seg) for i in I]; n = len(I); F = [(j*n+i, j*n+i+1, ((j+1)%seg)*n+i+1, ((j+1)%seg)*n+i) for j in range(seg) for i in range(n-1)]
        o = netz('reifen', E, F, stoff(teil, 0.006 if teil == 'lauf' else 0.0022), 60); uv = o.data.uv_layers.new(name='UVMap').data; aussen = 1 if I[0] == 0 else -1; vz = -aussen*s
        for q in o.data.polygons:
            j0 = q.index//(n-1)
            for l in q.loop_indices:
                v = o.data.loops[l].vertex_index; j, i = divmod(v, n); j = j if j >= j0 else j+seg; t, r = prof[I[i]]
                uv[l].uv = (16*j/seg, (t-t0)/(t1-t0)) if teil == 'lauf' else (vz*2*j/seg, 1-(R-r)/(R-f))

def rad(c, s, R, B, design, W, vorn=True, innen=0.050):
    """c = Radmitte, s = Seite (+1 links), R = Radius, B = Breite, innen = wie tief die Mitte hinter dem Felgenrand liegt"""
    a = (0, s, 0); h = B/2; f = R*0.815; M = Vector(c); aus = Vector(a); q = f/0.297; ort = lambda w, r, t: tuple(M+Vector((math.cos(w),0,math.sin(w)))*r+aus*t)
    GUMMI, BRONZE, DBRONZE, HBRONZE, KERAMIK, KLAVIER, SCHWARZ = (W[k] for k in ('gummi','bronze','dunkel','hell','keramik','klavier','schwarz'))
    reifen(M, s, [(-h+.004,f-.002),(-h-.010,f+.018),(-h-.006,f+.038),(-h+.010,R-.013),(-h+.022,R-.0055),(-h+.040,R-.0010),(-h+.07,R),(h-.07,R),(h-.040,R-.0010),(h-.022,R-.0055),(h-.010,R-.013),(h+.006,f+.038),(h+.010,f+.018),(h+.002,f+.002)], R, f, W)
    dreh(c, a, [(h+.001,f+.006),(h+.009,f+.004),(h+.011,f-.001),(h+.008,f-.007),(h-.010,f-.012),(h-.10,f-.020),(-h,f-.024)], BRONZE, 72, 'felgenrand'); dreh(c, a, [(h+.0085,f-.0062),(h+.0092,f-.0040)], HBRONZE, 72, 'felgenkante'); dreh(c, a, [(-0.085,f-.02),(-0.085,0)], SCHWARZ, 40, 'radgrund')
    # Keramikscheibe mit Topf und Lochreihen, Sechskolbensattel
    sc = 0.2085*q; bt = -0.012
    dreh(c, a, [(bt-.030,0.118*q),(bt-.030,sc),(bt-.018,sc),(bt-.018,sc-.004),(bt-.013,sc-.004),(bt-.013,sc),(bt,sc),(bt,0.113*q)], KERAMIK, 80, 'scheibe'); dreh(c, a, [(bt-.004,0.113*q),(bt+.004,0.108*q),(bt+.010,0.094*q),(bt+.010,0)], DBRONZE, 56, 'scheibentopf')
    E = []; F = []
    for k in range(16):
        for i in range(6): w = U*k/16+s*0.55*(i/5)**1.2; m_ = Vector(ort(w, (0.122+0.0152*i)*q, bt+.0006)); n0 = len(E); E += [tuple(m_+Vector((math.cos(z),0,math.sin(z)))*0.0036) for z in (U*j/8 for j in range(8))]; F.append(tuple(range(n0, n0+8)))
    netz('lochung', E, F, SCHWARZ)
    w0 = math.radians(150 if vorn else 30); HW = 0.56; E = []; ns = 32
    for i in range(ns+1):
        u = -1+2*i/ns; e = max(0, (abs(u)-0.74)/0.26)**1.6; w = w0+HW*u; ro = 0.2470-0.0150*e; ri = 0.1330+0.0110*e; hh = 0.0400-0.0160*e
        for r_, t in ((ri+.002,-.008),(ri,.004),(ri+.003,hh-.013),(ri+.010,hh-.003),(ri+.018,hh),(ro-.034,hh),(ro-.024,hh-.002),(ro-.009,hh-.010),(ro,hh-.022),(ro+.001,-.012),(ro-.004,-.046),(ro-.030,-.060)): E.append(ort(w, r_*q, t))
    netz('sattel', E, [(i*12+j, i*12+j+1, i*12+13+j, i*12+12+j) for i in range(ns) for j in range(11)]+[tuple(range(12)), tuple(range(ns*12, ns*12+12))], KLAVIER, 34)
    for u, g in ((-0.60,.0185),(0,.0205),(0.60,.0185)): dreh(ort(w0+HW*u, 0.2130*q, 0), a, [(.010,g+.0045),(.0310,g+.0030),(.0405,g+.0004),(.0436,g-.0036),(.0446,g-.0080),(.0446,0)], KLAVIER, 28, 'kolben')
    E, F = W['schrift']; netz('sattelschrift', [ort(w0+s*vx/(0.167*q), 0.1670*q+vy, 0.0405+vz) for vx, vy, vz in E], F, HBRONZE)
    # Felge: gewölbter Stern, Nabe, Zentralverschluss
    na = h-innen; rn = 0.060; tief = lambda r: na+(h+.003-na)*max(0, (r-rn)/(f-.008-rn))**1.75; fl, n, ganz = umriss(design); fl = affinity.scale(fl, 0.985, 0.985, origin=(0,0)); dreh_ = lambda w, r, t: ort(math.pi/2-s*w, r, t)        # s spiegelt laufgebundene Muster
    if design == 6:
        gesicht(dreh_, f, fl, n, ganz, lambda r: tief(r)*0.35+(h+.001)*0.65, 0.010, 0.0016, (W['carbon'], HBRONZE, KLAVIER), 'aeroscheibe')
        stern = kehlen(unary_union([strich((.10,0),(.60,0),.155,.070), strich((.40,0),(.575,.085),.05,.045), strich((.40,0),(.575,-.085),.05,.045)])); gesicht(dreh_, f, stern, 5, False, lambda r: tief(r)*0.30+(h+.001)*0.70+.004, 0.018, 0.0022, (BRONZE, HBRONZE, DBRONZE)); na = tief(rn)*0.30+(h+.001)*0.70+.004
    else: gesicht(dreh_, f, fl, n, ganz, tief, {5: 0.016, 7: 0.019}.get(design, 0.022), 0.0022, (BRONZE, HBRONZE, DBRONZE))
    if design != 6: dreh(c, a, [(-0.02,rn+.004),(na-.012,rn+.004),(na-.0035,rn+.002),(na+.0010,rn-.002),(na+.0010,0.046)], BRONZE, 48, 'nabe')
    else: dreh(c, a, [(-0.02,rn+.004),(na-.0035,rn+.004),(na+.0010,rn),(na+.0010,0.046)], BRONZE, 48, 'nabe')
    dreh(c, a, [(na-.004,0.046),(na+.016,0.043),(na+.020,0.040),(na+.020,0.034)], KLAVIER, 12, 'zentralmutter'); dreh(c, a, [(na+.018,0.0345),(na+.0205,0.0335),(na+.0210,0.030),(na+.0212,0)], KLAVIER, 40, 'nabenspiegel'); dreh(c, a, [(na+.0202,0.0360),(na+.0225,0.0350),(na+.0225,0.0325),(na+.0202,0.0315)], HBRONZE, 40, 'nabenring')
    manta(ort(0, 0, na+.0212), a, 0.000125, W, 0.35, 30)

if __name__ == '__main__':
    AUS = sys.argv[1]; SAMPLES = int(sys.argv[2]) if len(sys.argv) > 2 else 16; D = [int(d) for d in sys.argv[3].split(',')] if len(sys.argv) > 3 else list(FELGEN); W = stoffe(); T_ = {}
    for d in D: alt = set(bpy.data.objects); rad((0, 0, 0.35), -1, 0.35, 0.27, d, W); T_[d] = [o for o in bpy.data.objects if o not in alt]
    def zeige(a):
        for d, O in T_.items():
            for o in O: o.hide_render = a != f'felge{d}'
    studio(AUS, SAMPLES, [f'felge{d}' for d in D], {f'felge{d}': ((-0.95,-3.0,0.62),(-0.01,-0.10,0.352),128,(760,760)) for d in D}, 1.0, zeige)
