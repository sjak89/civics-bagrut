"""What every picture of the feed is built from: materials, rounded shapes, light and camera.

Run with a Python that has Blender as a module (pip install bpy). Units are about one object.
"""

import math
import os

import bpy
from mathutils import Vector

ASSETS = os.environ.get("FEED_ASSETS", "/home/user/render/assets")

INDIGO, CORAL, YELLOW, MINT = "#5B5CF6", "#FF6455", "#FFC531", "#22CFA2"
SKY, WHITE, NAVY, WOOD = "#2F9BFF", "#F6F4FF", "#1D1F45", "#B9783C"
GOLD, PINK, ORANGE, GREY = "#FFB52E", "#FF7BB0", "#FF8A2B", "#8D93B8"
BLUE = "#2447E8"


def rgb(color):
    """sRGB hex to the linear values that Blender expects."""
    value = color.lstrip("#")
    parts = [int(value[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)


_mats = {}


def mat(color, rough=0.38, metal=0.0, emit=0.0, coat=0.25, alpha=1.0, glass=0.0, sub=0.0):
    key = (color, rough, metal, emit, coat, alpha, glass, sub)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(color)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"].inputs
    b["Base Color"].default_value = (*rgb(color), 1)
    b["Roughness"].default_value = rough
    b["Metallic"].default_value = metal
    b["Coat Weight"].default_value = coat
    b["Coat Roughness"].default_value = 0.15
    b["Alpha"].default_value = alpha
    b["Transmission Weight"].default_value = glass
    if sub:
        b["Subsurface Weight"].default_value = sub
        b["Subsurface Radius"].default_value = (0.3, 0.12, 0.08)
        b["Subsurface Scale"].default_value = 0.25
    if emit:
        b["Emission Color"].default_value = (*rgb(color), 1)
        b["Emission Strength"].default_value = emit
    _mats[key] = m
    return m


def gold():
    return mat(GOLD, rough=0.22, metal=0.85, coat=0.4)


def picture(path, rough=0.5):
    """A material that shows an image by the UV map."""
    m = bpy.data.materials.new(os.path.basename(path))
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(path)
    b = nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    links.new(tex.outputs["Color"], b.inputs["Base Color"])
    return m


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()


def link(ob, parent=None, material=None):
    bpy.context.scene.collection.objects.link(ob)
    if material:
        ob.data.materials.append(material)
    if parent:
        ob.parent = parent
    return ob


def empty(loc=(0, 0, 0), parent=None):
    ob = bpy.data.objects.new("e", None)
    ob.location = loc
    return link(ob, parent)


def _place(ob, loc, rot, scale):
    ob.location = loc
    ob.rotation_euler = [math.radians(a) for a in rot]
    ob.scale = scale if hasattr(scale, "__len__") else (scale,) * 3
    return ob


def smooth(ob, angle=None):
    for p in ob.data.polygons:
        p.use_smooth = True
    if angle:
        ob.data.set_sharp_from_angle(angle=math.radians(angle))
    return ob


def bevel(ob, width, segments=5):
    m = ob.modifiers.new("bevel", "BEVEL")
    m.width, m.segments, m.limit_method = width, segments, "ANGLE"
    m.harden_normals = False
    return ob


def mesh(verts, faces, material, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    me = bpy.data.meshes.new("m")
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    ob = bpy.data.objects.new("m", me)
    link(ob, parent, material)
    return _place(ob, loc, rot, scale)


def box(size, material, loc=(0, 0, 0), rot=(0, 0, 0), round=0.06, parent=None, segments=4):
    x, y, z = (s / 2 for s in size)
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    ob = smooth(mesh(v, f, material, parent, loc, rot))
    if round:
        bevel(ob, min(round, min(size) / 2 * 0.98), segments)
    else:
        ob.data.set_sharp_from_angle(angle=0.5)
    return ob


def ball(radius, material, loc=(0, 0, 0), scale=1, rot=(0, 0, 0), parent=None, detail=40):
    verts, faces = [], []
    rings = detail // 2
    for i in range(rings + 1):
        a = math.pi * i / rings
        for j in range(detail):
            b = 2 * math.pi * j / detail
            verts.append((radius * math.sin(a) * math.cos(b), radius * math.sin(a) * math.sin(b), radius * math.cos(a)))
    for i in range(rings):
        for j in range(detail):
            k = (j + 1) % detail
            faces.append((i * detail + j, (i + 1) * detail + j, (i + 1) * detail + k, i * detail + k))
    ob = mesh(verts, faces, material, parent, loc, rot, scale)
    return weld(smooth(ob))


def weld(ob):
    m = ob.modifiers.new("weld", "WELD")
    m.merge_threshold = 0.0002
    return ob


def lathe(profile, material, loc=(0, 0, 0), rot=(0, 0, 0), scale=1, parent=None, detail=56, sharp=40):
    """Turns a line of (radius, height) points around the z axis."""
    verts, faces, n = [], [], len(profile)
    for j in range(detail):
        b = 2 * math.pi * j / detail
        verts += [(r * math.cos(b), r * math.sin(b), z) for r, z in profile]
    for j in range(detail):
        k = (j + 1) % detail
        for i in range(n - 1):
            faces.append((j * n + i, k * n + i, k * n + i + 1, j * n + i + 1))
    ob = weld(mesh(verts, faces, material, parent, loc, rot, scale))
    return smooth(ob, sharp)


def rounded(points, radius, steps=6):
    """Rounds the corners of an open line of (r, z) points."""
    out = [points[0]]
    for a, b, c in zip(points, points[1:], points[2:]):
        a, b, c = Vector(a), Vector(b), Vector(c)
        ab, cb = (a - b), (c - b)
        d = min(radius, ab.length / 2, cb.length / 2)
        p, q = b + ab.normalized() * d, b + cb.normalized() * d
        for i in range(steps + 1):
            t = i / steps
            out.append(tuple(p * (1 - t) ** 2 + b * 2 * t * (1 - t) + q * t**2))
    return out + [points[-1]]


def cyl(radius, height, material, loc=(0, 0, 0), rot=(0, 0, 0), round=0.03, top=None, parent=None, detail=56):
    """A cylinder or a cone with soft edges, centred on its middle."""
    t = radius if top is None else top
    h = height / 2
    line = rounded([(0, -h), (radius, -h), (t, h), (0, h)], round)
    return lathe(line, material, loc, rot, parent=parent, detail=detail)


def tube(points, radius, material, closed=False, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), smoothing=True):
    """A round line through the points."""
    cu = bpy.data.curves.new("c", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = "3D", radius, 6, True
    cu.resolution_u = 10
    if smoothing:
        s = cu.splines.new("NURBS")
        s.points.add(len(points) - 1)
        for p, q in zip(s.points, points):
            p.co = (*q, 1)
        s.order_u, s.use_endpoint_u, s.use_cyclic_u = 3, not closed, closed
    else:
        s = cu.splines.new("POLY")
        s.points.add(len(points) - 1)
        for p, q in zip(s.points, points):
            p.co = (*q, 1)
        s.use_cyclic_u = closed
    ob = bpy.data.objects.new("c", cu)
    link(ob, parent, material)
    return _place(ob, loc, rot, 1)


def capsule(a, b, radius, material, parent=None, end=None):
    """A limb from a to b, with round ends."""
    a, b = Vector(a), Vector(b)
    length = (b - a).length
    e = radius if end is None else end
    steps, line = 8, []
    for i in range(steps + 1):
        t = math.pi / 2 * (1 - i / steps)
        line.append((radius * math.cos(t), -radius * math.sin(t)))
    for i in range(steps + 1):
        t = math.pi / 2 * i / steps
        line.append((e * math.cos(t), length + e * math.sin(t)))
    line[0], line[-1] = (0, line[0][1]), (0, line[-1][1])
    ob = lathe(line, material, detail=32, sharp=None, parent=parent)
    ob.location = a
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = (b - a).to_track_quat("Z", "Y")
    return ob


def torus(major, minor, material, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, scale=1):
    verts, faces, n, m = [], [], 56, 20
    for i in range(n):
        a = 2 * math.pi * i / n
        for j in range(m):
            b = 2 * math.pi * j / m
            r = major + minor * math.cos(b)
            verts.append((r * math.cos(a), r * math.sin(a), minor * math.sin(b)))
    for i in range(n):
        for j in range(m):
            k, l = (i + 1) % n, (j + 1) % m
            faces.append((i * m + j, k * m + j, k * m + l, i * m + l))
    return smooth(mesh(verts, faces, material, parent, loc, rot, scale))


def slab(outline, depth, material, round=0.04, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, holes=(), smoothing=False, scale=1):
    """A flat shape given by an outline of (x, z) points, facing the camera, with soft edges."""
    cu = bpy.data.curves.new("s", "CURVE")
    cu.dimensions, cu.fill_mode = "2D", "BOTH"
    cu.extrude, cu.bevel_depth, cu.bevel_resolution = max(depth / 2 - round, 0), round, 4
    cu.offset = -round
    for line in (outline, *holes):
        s = cu.splines.new("NURBS" if smoothing else "POLY")
        s.points.add(len(line) - 1)
        for p, (x, z) in zip(s.points, line):
            p.co = (x, z, 0, 1)
        s.use_cyclic_u = True
        if smoothing:
            s.order_u = 4
            s.resolution_u = 6
    holder = empty(loc, parent)
    _place(holder, loc, rot, scale)
    ob = bpy.data.objects.new("s", cu)
    link(ob, holder, material)
    ob.rotation_euler = (math.pi / 2, 0, 0)
    return holder


def corners(points, radius, steps=8):
    """Rounds every corner of a closed outline."""
    n, out = len(points), []
    for i in range(n):
        a, b, c = Vector(points[i - 1]), Vector(points[i]), Vector(points[(i + 1) % n])
        ab, cb = a - b, c - b
        d = min(radius, ab.length / 2, cb.length / 2)
        p, q = b + ab.normalized() * d, b + cb.normalized() * d
        for k in range(steps + 1):
            t = k / steps
            out.append(tuple(p * (1 - t) ** 2 + b * 2 * t * (1 - t) + q * t**2))
    return out


_fonts = {}


def words(text, size, material, depth=0.12, round=0.02, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, font="latin", scale=1):
    cu = bpy.data.curves.new("t", "FONT")
    path = f"{ASSETS}/heebo-{font}-900.ttf"
    cu.font = bpy.data.fonts.load(path, check_existing=True)
    cu.body, cu.size, cu.align_x, cu.align_y = text, size, "CENTER", "CENTER"
    cu.extrude, cu.bevel_depth, cu.bevel_resolution = max(depth / 2 - round, 0.001), round, 4
    cu.offset = -round * 0.6
    holder = _place(empty(loc, parent), loc, rot, scale)
    ob = bpy.data.objects.new("t", cu)
    link(ob, holder, material)
    ob.rotation_euler = (math.pi / 2, 0, 0)
    return holder


def area(loc, size, energy, color="#FFFFFF", target=(0, 0, 0)):
    data = bpy.data.lights.new("l", "AREA")
    data.size, data.energy, data.color = size, energy, rgb(color)
    ob = link(bpy.data.objects.new("l", data))
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return ob


def sky(top="#F2F1FF", bottom="#8B80E0", strength=0.6):
    """Soft light from everywhere, which also gives shiny things something to reflect."""
    world = bpy.data.worlds.new("w")
    bpy.context.scene.world = world
    world.use_nodes = True
    n, l = world.node_tree.nodes, world.node_tree.links
    geo, sep, ramp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeValToRGB")
    l.new(geo.outputs["Generated"], sep.inputs[0])
    remap = n.new("ShaderNodeMapRange")
    remap.inputs[1].default_value = -1
    l.new(sep.outputs["Z"], remap.inputs[0])
    l.new(remap.outputs[0], ramp.inputs[0])
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.3, (*rgb(bottom), 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.75, (*rgb(top), 1)
    l.new(ramp.outputs[0], n["Background"].inputs[0])
    n["Background"].inputs[1].default_value = strength


def camera(loc, target, lens=70, focus=None, fstop=2.0, shift=(0, 0)):
    data = bpy.data.cameras.new("cam")
    data.lens, data.shift_x, data.shift_y = lens, *shift
    data.sensor_fit = "VERTICAL"
    ob = link(bpy.data.objects.new("cam", data))
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    if focus:
        data.dof.use_dof, data.dof.focus_distance, data.dof.aperture_fstop = True, focus, fstop
    bpy.context.scene.camera = ob
    return ob


def render_settings(width, height, samples, transparent):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    c = s.cycles
    c.samples, c.use_denoising, c.denoiser = samples, True, "OPENIMAGEDENOISE"
    c.use_adaptive_sampling, c.adaptive_threshold = True, 0.03
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 6, 3, 3
    c.transmission_bounces, c.transparent_max_bounces = 6, 8
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 6
    s.render.resolution_x, s.render.resolution_y = width, height
    s.render.film_transparent = transparent
    s.render.use_persistent_data = True
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    s.view_settings.view_transform = "Khronos PBR Neutral"
    s.view_settings.exposure = 0.12
    if os.environ.get("FEED_THREADS"):
        s.render.threads_mode, s.render.threads = "FIXED", int(os.environ["FEED_THREADS"])


def shoot(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def wave(t, times=1, shift=0.0):
    return math.sin(2 * math.pi * (t * times + shift))


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def between(t, a, b):
    """0 before a, 1 after b, and a soft way between."""
    return ease((t - a) / (b - a))


def turn(ob, x=None, y=None, z=None):
    r = ob.rotation_euler
    ob.rotation_euler = (
        r[0] if x is None else math.radians(x),
        r[1] if y is None else math.radians(y),
        r[2] if z is None else math.radians(z),
    )
