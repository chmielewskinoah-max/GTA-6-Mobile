# Gemeinsames für den Export der Automodelle: ein Blender-Teil kleinrechnen und die glatten Normalen vom Original übernehmen.
import bpy, bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def srgb(c): c = max(0, min(1, c)); return round(255*(12.92*c if c < 0.0031308 else 1.055*c**(1/2.4)-0.055))

def teil(o, anteil):
    """Dreiecke eines Teils: Ecken (n,3,3), Normalen (n,3,3) – verkleinert, Normalen vom Original"""
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
    me.calc_loop_triangles(); co = np.array([v.co for v in me.vertices]); tr = np.array([t.vertices for t in me.loop_triangles]); lo = np.array([t.loops for t in me.loop_triangles])
    cn = np.array([c.vector for c in me.corner_normals]); P = co[tr]; N = cn[lo]
    if anteil >= 1: return P, N
    baum = BVHTree.FromPolygons([tuple(c) for c in co], [tuple(int(i) for i in t) for t in tr])
    # Lose Vierecke (Kanten der Ausschnitte) erst zu Bändern verbinden, sonst fehlen nach dem Verkleinern einzelne ganz
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=2e-5); b.to_mesh(me); b.free()
    k = bpy.data.objects.new('k', me); bpy.context.scene.collection.objects.link(k); d = k.modifiers.new('d', 'DECIMATE'); d.ratio = anteil; d.use_collapse_triangulate = True
    dg.update(); m2 = bpy.data.meshes.new_from_object(k.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(k)
    m2.calc_loop_triangles(); c2 = np.array([v.co for v in m2.vertices]); t2 = np.array([t.vertices for t in m2.loop_triangles])
    if not len(t2): return P[:0], N[:0]
    Q = c2[t2]; g = np.cross(Q[:,1]-Q[:,0], Q[:,2]-Q[:,0]); l = np.linalg.norm(g, axis=1); ok = l > 1e-10; Q = Q[ok]; g = g[ok]/l[ok][:,None]; M = Q.mean(1); out = np.zeros_like(Q)
    for i in range(len(Q)):
        for e in range(3):
            p = Q[i,e]*0.88+M[i]*0.12; r = baum.find_nearest(Vector(p)); n = g[i]
            if r[0] is not None:
                a, b, c = P[r[2]]; v0 = b-a; v1 = c-a; v2 = np.array(r[0])-a; d00 = v0@v0; d01 = v0@v1; d11 = v1@v1; d20 = v2@v0; d21 = v2@v1; de = d00*d11-d01*d01
                if abs(de) > 1e-18:
                    v = (d11*d20-d01*d21)/de; w = (d00*d21-d01*d20)/de; h = N[r[2],0]*(1-v-w)+N[r[2],1]*v+N[r[2],2]*w; hl = np.linalg.norm(h)
                    if hl > 1e-6 and (h/hl)@g[i] > 0.25: n = h/hl
            out[i,e] = n
    return Q, out
