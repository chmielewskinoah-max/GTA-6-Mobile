# Markenzeichen der erfundenen Marke Frencini für alle Modelle: Stier-Emblem und Schriftzug (Umriss in frencini.json).
import json, os
from kit import *
NAME = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'frencini.json')))

def stier(c, n, mass, B, flach=1.0):
    """angreifender Stier von vorn aus kantigen Platten. mass = Meter je Zeicheneinheit, B = Werkstoffe {bronze, dunkel, hell, klavier, schwarz}"""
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
    beide = lambda P, *a, **k: [platte([(x*sg, y) for x, y in P], *a, **k) for sg in (1, -1)]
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

def umrissflaeche(teile, breite, dicke, fase=0.0, dazu=0.0):
    """gefüllte, leicht gefaste Fläche aus Umrissen: (Punkte, Flächen), Breite in Metern"""
    k = bpy.data.curves.new('f', 'CURVE'); k.dimensions = '2D'; k.fill_mode = 'BOTH'; k.extrude = dicke/2; k.bevel_depth = fase; k.bevel_resolution = 2; k.offset = dazu
    for teil in teile:
        for ring in teil:
            sp = k.splines.new('POLY'); sp.points.add(len(ring)-1); sp.use_cyclic_u = True
            for q, (a, b) in zip(sp.points, ring): q.co = (a*breite, b*breite, 0, 1)
    o = bpy.data.objects.new('f', k); SZ.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    return [tuple(v.co) for v in me.vertices], [tuple(p.vertices) for p in me.polygons]

def schriftzug(art, ort, breite, dicke, m, name, fase=0.0, dazu=0.0):
    """ort(a, b, h): a = waagerecht in Leserichtung, b = hoch, h = Höhe über der Fläche -> Punkt"""
    E, F = umrissflaeche(NAME[art], breite, dicke, fase, dazu); return netz(name, [ort(a, b, h+dicke/2+fase) for a, b, h in E], F, m, 40)
