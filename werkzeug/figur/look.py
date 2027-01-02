"""Schnelle Kontrollbilder mit Cycles."""
import bpy, numpy as np, math, mathutils
def reset(res=(700, 700), spp=24):
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
    S.render.engine = 'CYCLES'; S.cycles.samples = spp; S.cycles.use_denoising = True; S.cycles.device = 'CPU'
    S.render.threads_mode = 'FIXED'; S.render.threads = 4
    S.render.resolution_x, S.render.resolution_y = res
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .6, .68, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    for loc, e, sz in (((2.2, -3, 3.2), 190, 1.6), ((-3, -1.5, 2), 60, 2), ((.8, 3, 2.6), 120, 1.4)):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = sz; o = bpy.data.objects.new('l', l); S.collection.objects.link(o); o.location = loc
        o.rotation_euler = (mathutils.Vector((0, 0, 1.2)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    return S
yz = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)  # Spiel (y oben, +z vorn) -> Blender
def mat(name, color, rough=.5, sss=0, tex=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.012, .004, .002); b.inputs['Subsurface Scale'].default_value = 1
    if tex:
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(tex); m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    return m
def mesh(name, v, faces, material, uv=None, sub=0):
    me = bpy.data.meshes.new(name); used = sorted({c[0] for f in faces for c in f}); ix = {a: i for i, a in enumerate(used)}
    me.from_pydata(yz(v[used]).tolist(), [], [[ix[c[0]] for c in f] for f in faces])
    if uv is not None:
        l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', np.array([uv[c[1]] for f in faces for c in f]).ravel())
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.materials.append(material); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if sub: m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = sub
    return o
def shot(path, eye, tgt, lens=50):
    S = bpy.context.scene; c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); S.collection.objects.link(o)
    e = mathutils.Vector((eye[0], -eye[2], eye[1])); t = mathutils.Vector((tgt[0], -tgt[2], tgt[1])); o.location = e; o.rotation_euler = (t - e).to_track_quat('-Z', 'Y').to_euler()
    S.camera = o; S.render.filepath = path; bpy.ops.render.render(write_still=True)
