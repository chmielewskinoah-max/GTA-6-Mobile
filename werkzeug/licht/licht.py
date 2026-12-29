# Lichtmuster für die Nacht, gerechnet mit Blender (Cycles): python licht.py <Ziel.webp> [Vorschau.png]
# Ein Bild aus acht Feldern (4 × 2, je 256 Punkte), gespeichert ist die Wurzel der Helligkeit.
#   oben:  Bodenlicht moderne Laterne | Bodenlicht alte Laterne | Schaufenster | Abblendlicht
#   unten: Kegel moderne Laterne      | Schein alte Laterne     | Kegel Auto   | Lichtmast am Hafen
import bpy, math, sys, os, tempfile
import numpy as np
from mathutils import Vector

N = 256
TMP = tempfile.mkdtemp()
SPP = int(os.environ.get('SPP', 400))


def neu():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = SPP
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 0
    s.cycles.volume_bounces = 0
    s.cycles.sample_clamp_indirect = 0
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.render.resolution_x = s.render.resolution_y = N
    s.render.film_transparent = False
    s.view_settings.view_transform = 'Raw'
    s.render.image_settings.file_format = 'OPEN_EXR'
    s.render.image_settings.color_depth = '32'
    w = bpy.data.worlds.new('w'); s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
    return s


def mat(name, col=(1, 1, 1)):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; t.nodes.clear()
    b = t.nodes.new('ShaderNodeBsdfDiffuse'); b.inputs[0].default_value = (*col, 1)
    o = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(b.outputs[0], o.inputs[0])
    return m


def leucht(name, k, einseitig=True):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; t.nodes.clear()
    e = t.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value = k
    o = t.nodes.new('ShaderNodeOutputMaterial')
    t.links.new(e.outputs[0], o.inputs[0])
    return m


def unsichtbar(ob):
    ob.visible_camera = False
    return ob


def kasten(x0, x1, y0, y1, z0, z1, m):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    o = bpy.context.object; o.scale = (x1 - x0, y1 - y0, z1 - z0); o.data.materials.append(m)
    return unsichtbar(o)


def zyl(x, y, z0, z1, r0, r1, m, n=24):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r0, radius2=r1, depth=z1 - z0, location=(x, y, (z0 + z1) / 2))
    o = bpy.context.object; o.data.materials.append(m)
    return unsichtbar(o)


def boden(g=60):
    bpy.ops.mesh.primitive_plane_add(size=g, location=(0, 0, 0))
    o = bpy.context.object; o.data.materials.append(mat('boden'))
    return o


def kamera(ort, ziel, breite):
    c = bpy.data.cameras.new('k'); o = bpy.data.objects.new('k', c)
    bpy.context.scene.collection.objects.link(o)
    c.type = 'ORTHO'; c.ortho_scale = breite; c.clip_end = 500
    o.location = ort
    d = Vector(ziel) - Vector(ort)
    if abs(d.x) + abs(d.y) < 1e-6: o.rotation_euler = (0, 0, 0)  # senkrecht nach unten: Bild oben = +y
    else: o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = o


def ies(profil, text='ies'):
    """Punktlicht mit Lichtverteilung: profil(winkel ab senkrecht nach unten in Grad) -> Candela"""
    w = [i * 2.5 for i in range(73)]
    t = bpy.data.texts.new(text)
    t.write('IESNA:LM-63-1995\nTILT=NONE\n1 1000 1 73 1 1 2 0 0 0\n1 1 1\n' + ' '.join(f'{a:.1f}' for a in w) + '\n0\n' + ' '.join(f'{max(0, profil(a)):.3f}' for a in w) + '\n')
    return t


def ieslicht(ort, profil, k, r=0.1):
    l = bpy.data.lights.new('l', 'POINT'); l.energy = k; l.shadow_soft_size = r; l.use_nodes = True
    t = l.node_tree
    n = t.nodes.new('ShaderNodeTexIES'); n.mode = 'INTERNAL'; n.ies = ies(profil)
    e = t.nodes['Emission']; t.links.new(n.outputs[0], e.inputs[1])
    o = bpy.data.objects.new('l', l); o.location = ort
    bpy.context.scene.collection.objects.link(o)
    return o


def nebel(x, y, z, dichte, g):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, z / 2 - 0.02))
    o = bpy.context.object; o.scale = (x, y, z)
    m = bpy.data.materials.new('nebel'); m.use_nodes = True
    t = m.node_tree; t.nodes.clear()
    v = t.nodes.new('ShaderNodeVolumeScatter'); v.inputs['Density'].default_value = dichte; v.inputs['Anisotropy'].default_value = g
    out = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(v.outputs[0], out.inputs['Volume'])
    o.data.materials.append(m)


def bild():
    p = os.path.join(TMP, 'b.exr')
    bpy.context.scene.render.filepath = p
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(p)
    a = np.array(im.pixels[:], dtype=np.float32).reshape(N, N, -1)[:, :, 0]  # Zeile 0 = unten
    bpy.data.images.remove(im)
    return a


# Straßenleuchte: strahlt schräg nach vorn und hinten stärker als senkrecht (Fledermausflügel), oben nichts
fleder = lambda a: (0.55 + 0.75 * math.exp(-((a - 52) / 17) ** 2)) * (1 / (1 + math.exp((a - 70) / 3.2)))
kugel = lambda a: 1.0 if a < 150 else 0.3


def laterne_modern():
    m = mat('dunkel', (0, 0, 0))
    zyl(0, 0, 0, 6, 0.1, 0.06, m); kasten(-0.04, 0.04, -0.05, 1.35, 5.86, 5.94, m); kasten(-0.16, 0.16, 1.0, 1.6, 5.8, 5.92, m)
    return ieslicht((0, 1.3, 5.74), fleder, 60, 0.14)


def laterne_alt():
    m = mat('dunkel', (0, 0, 0))
    zyl(0, 0, 0, 0.5, 0.18, 0.14, m); zyl(0, 0, 0.5, 3.6, 0.08, 0.05, m); zyl(0, 0, 3.59, 3.69, 0.05, 0.13, m)
    zyl(0, 0, 4.1, 4.3, 0.24, 0.06, m, 6)
    for i in range(6):  # Stege des Gehäuses
        a = math.radians(i * 60); zyl(0.16 * math.cos(a), 0.16 * math.sin(a), 3.68, 4.12, 0.008, 0.008, m, 6)
    return ieslicht((0, 0, 3.92), kugel, 60, 0.05)


F = {}
# ---- Bodenlicht (Feld = 28 × 28 m, Leuchte bzw. Mast in der Mitte)
neu(); boden(); laterne_modern(); kamera((0, 1.3, 40), (0, 1.3, 0), 28); F['modern'] = bild()
neu(); boden(); laterne_alt(); kamera((0, 0, 40), (0, 0, 0), 28); F['alt'] = bild()

# ---- Schaufenster: 6 m breit, Licht aus dem Laden fällt auf den Gehweg (Feld = 12 × 12 m, Wand am unteren Rand)
s = neu(); boden(); m = mat('dunkel', (0, 0, 0))
kasten(-20, -3, -0.2, 0, 0, 8, m); kasten(3, 20, -0.2, 0, 0, 8, m); kasten(-3, 3, -0.2, 0, 0, 0.45, m); kasten(-3, 3, -0.2, 0, 2.9, 8, m)
for x in (-1, 1): kasten(x - 0.05, x + 0.05, -0.15, 0, 0.45, 2.9, m)
for x in (-2, 0, 2):  # Deckenlampen im Laden
    for y in (-1.2, -3.2):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = 100; l.size = 0.9; o = bpy.data.objects.new('l', l); o.location = (x, y, 2.95 if y < -2 else 2.7)
        o.rotation_euler = (math.radians(38), 0, 0); s.collection.objects.link(o)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -4.2, 1.6), rotation=(math.radians(-90), 0, 0)); w = bpy.context.object; w.scale = (6, 2.6, 1)
w.data.materials.append(leucht('w', 2.2)); unsichtbar(w)  # helle Rückwand
kamera((0, 6, 40), (0, 6, 0), 12); F['laden'] = bild()

# ---- Lichtmast am Hafen: vier Strahler, 24 m hoch (Feld = 60 × 60 m)
s = neu(); boden(120); m = mat('dunkel', (0, 0, 0)); zyl(0, 0, 0, 24, 0.22, 0.12, m)
for i in range(4):
    a = math.radians(45 + i * 90); l = bpy.data.lights.new('l', 'SPOT'); l.energy = 9000; l.spot_size = math.radians(96); l.spot_blend = 1; l.shadow_soft_size = 0.3
    o = bpy.data.objects.new('l', l); o.location = (0.6 * math.cos(a), 0.6 * math.sin(a), 24); o.rotation_euler = Vector((math.cos(a) * 0.55, math.sin(a) * 0.55, -1)).to_track_quat('-Z', 'Y').to_euler()
    s.collection.objects.link(o)
kamera((0, 0, 80), (0, 0, 0), 60); F['mast'] = bild()

# ---- Abblendlicht auf der Straße (Feld = 16 m breit, 32 m lang, Stoßstange am unteren Rand): Formel statt Strahlen
X, Y = np.meshgrid((np.arange(N) + 0.5) / N * 16 - 8, (np.arange(N) + 0.5) / N * 32)
E = 0
for x0 in (-0.68, 0.68):
    dx, dy, dz = X - x0, np.maximum(Y, 0.05), -0.66
    r = np.sqrt(dx * dx + dy * dy + dz * dz)
    h, v = np.degrees(np.arctan2(dx, dy)), np.degrees(np.arctan2(dz, np.hypot(dx, dy)))
    grenze = -0.55 + np.clip(-h, 0, 9) * 0.16  # rechts (−x) reicht es weiter
    I = np.exp(-(h / 21) ** 2) * (0.05 + np.exp(-((v + 3.0) / 3.2) ** 2)) / (1 + np.exp((v - grenze) / 0.35))
    I += 0.03 * np.exp(-(h / 40) ** 2) / (1 + np.exp((v + 4) / 2))
    E = E + I * 0.66 / r ** 3
E = E / E.max()
E = (E * (1 + (Y / 5.5) ** 2.2)) ** 0.8  # weit vorn angehoben: das Auge passt sich an
rand = np.clip((32 - Y) / 14, 0, 1) ** 1.5 * np.clip((8 - np.abs(X)) / 2.5, 0, 1) * np.clip((Y - 0.7) / 3.2, 0, 1) * np.clip(Y / 12, 0.45, 1.5)  # ganz vorn dunkel, sonst strahlt sich das Auto selbst an
F['auto'] = (E / E.max() * rand).astype(np.float32)

# ---- Licht im Dunst, von der Seite (Feld = 9 × 9 m, Boden am unteren Rand)
def dunst(licht, g, d=0.05):
    s = neu(); s.cycles.volume_bounces = 2; s.cycles.max_bounces = 2; s.cycles.volume_step_rate = 0.5
    licht(); nebel(30, 30, 12, d, g)
    return s
dunst(laterne_modern, 0.45); kamera((0, -60, 4.5), (0, 0, 4.5), 9); F['kegel'] = bild()
s = dunst(laterne_alt, 0.6); kamera((0, -60, 3.9), (0, 0, 3.9), 6); F['schein'] = bild()

# Scheinwerfer von der Seite: 14 m lang, 3,5 m hoch (Feld wird gestreckt)
def auto():
    l = bpy.data.lights.new('l', 'SPOT'); l.energy = 300; l.spot_size = math.radians(26); l.spot_blend = 1; l.shadow_soft_size = 0.05
    o = bpy.data.objects.new('l', l); o.location = (-7, 0, 0.7); o.rotation_euler = Vector((1, 0, -0.03)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)
s = dunst(auto, 0.5); s.render.pixel_aspect_x = 4; kamera((0, -60, 1.75), (0, 0, 1.75), 14); F['autokegel'] = bild()

# ---- zusammenstellen: jedes Feld auf 1 gebracht, Rand auf 0
_i = (np.arange(N) + 0.5) / N * 2 - 1
QX, QY = np.meshgrid(_i, _i)  # -1..1 im Feld, QY nach oben
def weich(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def seite(x, r=0.35): return weich(0.97, 1 - r, np.abs(x))           # links und rechts auslaufen
def rund(r=0.75): return weich(0.96, 0.96 - r, np.hypot(QX, QY))      # im Kreis auslaufen, sonst sieht man das Quadrat

def feld(a, maske, hoch=99.9, dunst=0):
    if dunst: a = a - np.percentile(a, dunst)  # gleichmäßigen Nebel abziehen, nur der Kegel bleibt
    a = np.maximum(a, 0) / np.percentile(a, hoch)
    return np.sqrt(np.clip(a, 0, 1) * maske)

oben_frei = weich(0.98, 0.5, QY)
F8 = [
    feld(F['modern'], rund()), feld(F['alt'] + 0.22 * np.percentile(F['alt'], 99.5) * np.exp(-(np.hypot(QX, QY) / 0.13) ** 2), rund(), 99.5),
    feld(F['laden'], seite(QX, 0.5) * weich(0.97, -0.6, QY), 99.5), feld(F['auto'], seite(QX, 0.4) * weich(0.97, 0.1, QY), 99.8),
    feld(F['kegel'], seite(QX, 0.8) * oben_frei * weich(-1.0, -0.75, QY), 99.3, 12), feld(F['schein'], rund(0.9), 99.2, 4),
    feld(F['autokegel'], weich(0.97, -0.7, QX) * weich(0.95, 0.3, QY) * weich(-1.0, -0.6, QY), 99.4, 12), feld(F['mast'], rund(0.7)),
]
A = np.vstack([np.hstack([f[::-1] for f in F8[:4]]), np.hstack([f[::-1] for f in F8[4:]])])
from PIL import Image
im = Image.fromarray((np.clip(A, 0, 1) * 255 + 0.5).astype(np.uint8), 'L')
im.convert('RGB').save(sys.argv[1], quality=90, method=6)
if len(sys.argv) > 2: im.save(sys.argv[2])
for k, a in F.items(): print(k, 'max', float(a.max()), 'mitte', float(a[N // 2, N // 2]))
