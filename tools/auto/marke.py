# Markenzeichen der erfundenen Marken: Frencini (Stier, Schriftzug aus frencini.json) und Nerevo (Manta, kantiger Schriftzug aus logos/worte.json).
# Der stürzende Falke und der Schriftzug Orvanti sind der alte Entwurf des Hypercars und werden nicht mehr benutzt.
import json, os
from kit import *
NAME = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'frencini.json')))

def platten(c, n, mass, B, flach=1.0):
    """liefert (platte, beide): kantige Platten in der Ebene n um c, Zeichnung mit y nach unten. mass = Meter je Zeicheneinheit"""
    c = Vector(c); n = Vector(n).normalized(); up = Vector((0,0,1)); up = (up-n*up.dot(n)).normalized(); v = up.cross(n)
    def platte(P, h, m, rand=4.2, grat=0.0):
        fl = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])); P = P if fl > 0 else P[::-1]; k = len(P)
        def versetzt(d):
            o = []
            for i in range(k):
                a, b, e = Vector(P[i-1]), Vector(P[i]), Vector(P[(i+1) % k]); s1 = (b-a).normalized(); s2 = (e-b).normalized()
                q = Vector((s1.y, -s1.x))+Vector((s2.y, -s2.x)); o.append(tuple(b+q/max(0.5, q.length_squared/2)*d))
            return o
        def koerper(ringe, m):
            E = [tuple(c+v*(p[0]*mass)-up*(p[1]*mass)+n*((t(p) if callable(t) else t)*flach/1000)) for R, t in ringe for p in R]
            netz('emblem', E, [(r*k+i, r*k+(i+1) % k, r*k+k+(i+1) % k, r*k+k+i) for r in range(len(ringe)-1) for i in range(k)]+[tuple(range((len(ringe)-1)*k, len(ringe)*k))], m, 20)
        dach = lambda p: h+grat*(1-abs(p[0])/150)
        if rand: koerper([(versetzt(rand), -16), (versetzt(rand), h-1.1)], B['klavier'])
        koerper([(P, -16), (P, lambda p: dach(p)-0.7), (versetzt(-1.6), dach)], m)
    return platte, lambda P, *a, **k: [platte([(x*sg, y) for x, y in P], *a, **k) for sg in (1, -1)]

def stier(c, n, mass, B, flach=1.0):
    """Frencini: angreifender Stier von vorn. B = Werkstoffe {bronze, dunkel, hell, klavier, schwarz}"""
    platte, beide = platten(c, n, mass, B, flach)
    platte([(54,-108),(82,-150),(122,-162),(146,-140),(178,-162),(168,-124),(142,-113),(116,-138),(94,-130),(76,-98)], 1.6, B['bronze'])
    beide([(18,96),(58,84),(70,118),(60,150),(66,176),(28,176),(36,150),(40,126)], 1.4, B['dunkel'])
    beide([(0,-132),(34,-126),(74,-100),(56,-62),(64,6),(92,50),(64,88),(32,112),(0,122)], 2.0, B['dunkel'], grat=1.6)
    beide([(80,-97),(114,-82),(148,-44),(153,4),(130,40),(94,48),(70,6),(62,-60)], 3.2, B['bronze'], grat=1.5)
    platte([(131,48),(142,73),(124,112),(118,150),(129,178),(82,178),(93,150),(88,108),(66,89),(93,56)], 3.0, B['bronze'])
    platte([(-131,48),(-145,73),(-132,108),(-108,148),(-104,180),(-58,170),(-75,140),(-90,104),(-67,89),(-93,56)], 3.0, B['bronze'])
    bz = lambda a, b, c_, d: [tuple(a[i]*(1-t)**3+3*b[i]*t*(1-t)**2+3*c_[i]*t*t*(1-t)+d[i]*t**3 for i in (0, 1)) for t in [k/9 for k in range(1, 10)]]
    K = [(0,-92),(24,-100)]+bz((24,-100),(76,-96),(112,-112),(122,-180))+bz((122,-180),(148,-112),(112,-60),(39,-62))+[(31,-6),(25,8),(30,26),(21,46),(0,51)]
    beide([(x, y+92) for x, y in K], 5.0, B['hell'], rand=5.5, grat=1.8)
    beide([(34,46),(9,62),(13,70),(31,60)], 7.0, B['schwarz'], rand=0); beide([(9,116),(21,111),(18,123),(10,125)], 7.0, B['schwarz'], rand=0)

def falke(c, n, mass, B, flach=1.0):
    """Orvanti: Falke im Sturzflug, drei Klingen je Flügel, Kopf unten"""
    platte, beide = platten(c, n, mass, B, flach)
    beide([(6,-34),(26,-50),(66,-128),(58,-52),(40,-8),(10,20)], 1.6, B['dunkel'], grat=1.0)
    beide([(8,4),(46,-22),(112,-134),(96,-44),(64,14),(12,52)], 2.8, B['bronze'], grat=1.2)
    beide([(8,40),(74,2),(164,-124),(140,-24),(92,50),(12,92)], 4.0, B['hell'], grat=1.4)
    beide([(0,-60),(10,-96),(24,-132),(6,-116),(0,-120)], 1.4, B['bronze'])
    platte([(0,-72),(13,-20),(17,50),(27,84),(20,112),(6,128),(0,152),(-6,128),(-20,112),(-27,84),(-17,50),(-13,-20)], 5.6, B['bronze'], grat=1.5)
    beide([(8,96),(21,86),(18,98),(9,106)], 7.6, B['schwarz'], rand=0)

def manta(c, n, mass, B, flach=1.0, ab=20):
    """Nerevo: Manta von oben, zwei weite Schwingen in Blaugrün, Rücken, Hörner und Schweif in Bronze (Zeichnung: logos/logos.js, marvento)"""
    platte, beide = platten(c, n, mass, B, flach); hoch = lambda P: [(x, y-ab) for x, y in P]
    see = lambda name, f: bpy.data.materials.get(name) or mat(name, f, 0.75, 0.24, coat=0.8)
    HELL, MITTEL, TIEF = see('seehell', (0.055,0.400,0.415)), see('see', (0.016,0.170,0.190)), see('seetief', (0.005,0.062,0.076))
    bz = lambda a, b, c_, d, n=9: [tuple(a[i]*(1-t)**3+3*b[i]*t*(1-t)**2+3*c_[i]*t*t*(1-t)+d[i]*t**3 for i in (0, 1)) for t in (k/n for k in range(1, n+1))]
    o = ((48,-76), (96,-66), (160,-78), (214,-128)); r = ((214,-128), (196,-70), (170,-34), (132,-8)); m = ((132,-8), (92,-30), (46,-34), (0,-8)); u = ((132,-8), (104,14), (78,24), (60,52)); i = ((60,52), (44,34), (22,28), (0,34)); h = ((60,52), (42,66), (26,82), (17,104))
    um = lambda k: k[::-1]
    beide(hoch([(0,34)]+bz(*um(i))+bz(*h)+[(0,96)]), 1.6, TIEF, grat=0.8)
    beide(hoch([(0,-8)]+bz(*um(m))+bz(*u)+bz(*i)), 2.6, MITTEL, grat=1.0)
    beide(hoch([(0,-58),(22,-70),(48,-76)]+bz(*o)+bz(*r)+bz(*m)), 3.6, HELL, grat=1.4)
    for x, y in ((36,6),(54,2),(72,0)): beide(hoch([(x,y),(x+7,y-1),(x+3,y+18),(x-3,y+19)]), 3.4, B['schwarz'], rand=0)
    beide(hoch([(22,-70),(36,-112),(48,-76),(34,-62)]), 5.6, B['bronze'], rand=3)
    platte(hoch([(0,-58),(16,-20),(12,60),(7,96),(6,140),(0,204),(-6,140),(-7,96),(-12,60),(-16,-20)]), 6.4, B['bronze'], grat=1.4)

def nerevo():
    """Schriftzug NEREVO (logos/worte.py), auf Breite 1 gebracht (Ringe wie in frencini.json)"""
    import re
    from shapely.geometry import Polygon
    d = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'logos', 'worte.json')))['nerevo']['d']; f = None
    for teil in d.split('M')[1:]:
        z = [float(q) for q in re.findall(r'-?[\d.]+', teil)]; p = Polygon(list(zip(z[::2], z[1::2]))).buffer(0); f = p if f is None else f.symmetric_difference(p)
    x0, y0, x1, y1 = f.bounds; g = 1/(x1-x0); ring = lambda r: [((a-(x0+x1)/2)*g, -(b-(y0+y1)/2)*g) for a, b in list(r.coords)[:-1]]
    return [[ring(p.exterior)]+[ring(i) for i in p.interiors] for p in (f.geoms if hasattr(f, 'geoms') else [f])]

def orvanti(strich=0.165, luft=0.42):
    """Schriftzug ORVANTI aus geraden, schräg gekappten Strichen, auf Breite 1 gebracht (Ringe wie in frencini.json)"""
    from shapely.geometry import LineString, box
    from shapely.ops import unary_union
    from shapely import affinity
    Z = [([[(0,.24),(.22,0),(.92,0),(.92,.76),(.70,1),(0,1),(0,.24),(.22,0)]], .92), ([[(0,-.2),(0,1),(.70,1),(.86,.84),(.86,.56),(.70,.40),(.22,.40)],[(.46,.40),(.92,-.12)]], .90), ([[(-.05,1.12),(.46,.02),(.97,1.12)]], .92),
         ([[(-.05,-.12),(.46,.98),(.97,-.12)]], .92), ([[(0,-.2),(0,.97),(.86,.03),(.86,1.2)]], .86), ([[(-.03,1),(.89,1)],[(.43,1),(.43,-.2)]], .86), ([[(0,-.2),(0,1.2)]], 0)]
    teile = []; x = 0
    for linien, b in Z:
        g = unary_union([LineString(l).buffer(strich/2, cap_style='flat', join_style='mitre', mitre_limit=4) for l in linien]).intersection(box(-1,-strich/2,2,1+strich/2)); teile.append(affinity.translate(g, x, 0)); x += b+strich+luft
    alles = unary_union(teile); x0, y0, x1, y1 = alles.bounds; g = 1/(x1-x0); ring = lambda r: [((a-(x0+x1)/2)*g, (b-(y0+y1)/2)*g) for a, b in list(r.coords)[:-1]]
    return [[ring(p.exterior)]+[ring(i) for i in p.interiors] for p in (alles.geoms if hasattr(alles, 'geoms') else [alles])]

def umrissflaeche(teile, breite, dicke, fase=0.0, dazu=0.0, stufen=2):
    """gefüllte, leicht gefaste Fläche aus Umrissen: (Punkte, Flächen), Breite in Metern"""
    k = bpy.data.curves.new('f', 'CURVE'); k.dimensions = '2D'; k.fill_mode = 'BOTH'; k.extrude = dicke/2; k.bevel_depth = fase; k.bevel_resolution = stufen; k.offset = dazu
    for teil in teile:
        for ring in teil:
            sp = k.splines.new('POLY'); sp.points.add(len(ring)-1); sp.use_cyclic_u = True
            for q, (a, b) in zip(sp.points, ring): q.co = (a*breite, b*breite, 0, 1)
    o = bpy.data.objects.new('f', k); SZ.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    return [tuple(v.co) for v in me.vertices], [tuple(p.vertices) for p in me.polygons]

def schriftzug(art, ort, breite, dicke, m, name, fase=0.0, dazu=0.0):
    """ort(a, b, h): a = waagerecht in Leserichtung, b = hoch, h = Höhe über der Fläche -> Punkt"""
    E, F = umrissflaeche(NAME[art] if isinstance(art, str) else art, breite, dicke, fase, dazu); return netz(name, [ort(a, b, h+dicke/2+fase) for a, b, h in E], F, m, 40)
