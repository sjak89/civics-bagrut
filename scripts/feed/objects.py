"""The things that the videos show. Each function builds one and returns how it moves in a loop."""

import json
import math

from kit import *  # noqa: F403
from kit import ASSETS, BLUE, CORAL, GOLD, GREY, INDIGO, MINT, NAVY, ORANGE, PINK, SKY, WHITE, WOOD, YELLOW


def pawn(color, loc=(0, 0, 0), size=1.0, parent=None):
    """A little person of the kind that a board game has."""
    root = empty(loc, parent)
    root.scale = (size,) * 3
    m = mat(color)
    lathe(
        rounded([(0, -0.85), (0.42, -0.85), (0.42, -0.72), (0.2, -0.02), (0.13, 0.12), (0, 0.12)], 0.1),
        m,
        parent=root,
        sharp=60,
    )
    head = empty((0, 0, 0.38), root)
    ball(0.36, m, parent=head)
    for x in (-0.12, 0.12):
        ball(0.05, mat(NAVY, 0.15), (x, -0.335, 0.03), (0.8, 0.5, 1.25), parent=head)
    tube([(-0.09, -0.335, -0.1), (0, -0.36, -0.14), (0.09, -0.335, -0.1)], 0.016, mat(NAVY, 0.2), parent=head)
    return root, head


def person():
    root, head = pawn(INDIGO, (0, 0, -0.05), 1.12)

    def pose(t):
        root.location.z = -0.05 + 0.07 * abs(wave(t))
        turn(root, z=18 * wave(t))
        turn(head, y=8 * wave(t, 1, 0.1))

    return pose


def people():
    left = pawn(CORAL, (-0.68, 0.35, -0.12), 0.86)
    right = pawn(MINT, (0.68, 0.35, -0.12), 0.86)
    middle = pawn(INDIGO, (0, -0.1, -0.02), 1.02)

    def pose(t):
        for i, (root, head) in enumerate((left, middle, right)):
            root.location.z = (-0.12, -0.02, -0.12)[i] + 0.1 * max(0, wave(t, 1, -i / 3))
            turn(root, z=14 * wave(t, 1, i / 3))
            turn(head, y=7 * wave(t, 1, i / 3))

    return pose


def scales():
    g = gold()
    root = empty((0, 0, 0.05))
    cyl(0.5, 0.12, g, (0, 0, -0.95), round=0.05, parent=root)
    cyl(0.32, 0.12, g, (0, 0, -0.84), round=0.05, parent=root)
    lathe(rounded([(0, -0.8), (0.1, -0.8), (0.055, -0.4), (0.055, 0.62), (0, 0.62)], 0.05), g, parent=root)
    ball(0.11, g, (0, 0, 0.7), parent=root)
    beam = empty((0, -0.02, 0.62), root)
    tube([(-0.92, 0, -0.06), (-0.5, 0, 0.05), (0, 0, 0.0), (0.5, 0, 0.05), (0.92, 0, -0.06)], 0.05, g, parent=beam)
    pans = []
    for side, color in ((-1, INDIGO), (1, CORAL)):
        pan = empty((side * 0.9, 0, 0.56), root)
        ball(0.065, g, parent=pan)
        for k in range(3):
            a = math.pi * 2 * k / 3 + 0.5
            tube([(0, 0, 0), (0.33 * math.cos(a), 0.33 * math.sin(a), -0.8)], 0.012, g, parent=pan, smoothing=False)
        lathe(rounded([(0, -0.97), (0.22, -0.95), (0.4, -0.8), (0.36, -0.8), (0.2, -0.9), (0, -0.92)], 0.03), g, parent=pan)
        if side < 0:
            ball(0.19, mat(color), (0, 0, -0.73), parent=pan)
        else:
            box((0.3, 0.3, 0.3), mat(color), (0, 0, -0.76), (0, 0, 25), 0.06, pan)
        pans.append((side, pan))

    root.scale = (0.86,) * 3

    def pose(t):
        a = 13 * wave(t)
        turn(beam, y=a)
        for side, pan in pans:
            pan.location.z = 0.56 - side * 0.9 * math.sin(math.radians(a))
            turn(pan, y=5 * wave(t, 1, -0.12))

    return pose


def gavel():
    wood, dark = mat(WOOD, 0.35, coat=0.6), mat("#7B4520", 0.35, coat=0.6)
    lathe(rounded([(0, -0.95), (0.62, -0.95), (0.62, -0.83), (0.5, -0.76), (0.5, -0.7), (0, -0.7)], 0.04), dark, (-0.32, 0, 0.02))
    arm = empty((0.95, 0, -0.35))
    capsule((0, 0, 0), (-1.22, 0, 0.12), 0.075, wood, arm, 0.06)
    ball(0.11, gold(), (0.02, 0, 0), parent=arm)
    head = empty((-1.25, 0, 0.12), arm)
    lathe(
        rounded([(0, -0.5), (0.27, -0.5), (0.27, -0.36), (0.22, -0.33), (0.25, 0), (0.22, 0.33), (0.27, 0.36), (0.27, 0.5), (0, 0.5)], 0.035),
        wood,
        parent=head,
    )
    for z in (-0.3, 0.3):
        torus(0.235, 0.028, gold(), (0, 0, z), parent=head)
    sparks = [
        capsule((0.5 * math.cos(a), -0.2, 0.32 * math.sin(a)), (0.78 * math.cos(a), -0.2, 0.5 * math.sin(a)), 0.03, mat(YELLOW, emit=1.5), empty((-0.32, 0, -0.62)))
        for a in (0.15, 0.6, 2.54, 2.99)
    ]

    def pose(t):
        # Two knocks in each loop: a slow way up, a fast way down, and a small rebound.
        k = (t * 2) % 1
        up = between(k, 0.12, 0.62) * (1 - between(k, 0.68, 0.86)) + 0.12 * math.sin(math.pi * between(k, 0.86, 1))
        turn(arm, y=46 * up)
        flash = max(0, 1 - abs(k - 0.92) / 0.12) if k > 0.8 else max(0, 1 - k / 0.12)
        for s in sparks:
            s.scale = (max(flash, 0.001),) * 3

    return pose


def parliament():
    stone, light = mat("#EADFCB", 0.6, coat=0), mat("#FFF7E6", 0.5, coat=0)
    root = empty()
    for i in range(3):
        box((2.1 - i * 0.14, 1.35 - i * 0.14, 0.09), stone, (0, 0, -0.86 + i * 0.09), round=0.02, parent=root)
    box((1.55, 0.85, 0.8), mat(NAVY, 0.25), (0, 0.02, -0.2), round=0.02, parent=root)
    for i in range(8):
        cyl(0.052, 0.84, light, (-0.8 + i * 0.2286, -0.5, -0.21), round=0.01, parent=root, top=0.045)
        cyl(0.052, 0.84, light, (-0.8 + i * 0.2286, 0.5, -0.21), round=0.01, parent=root, top=0.045)
    for y in (-0.25, 0, 0.25):
        for x in (-0.86, 0.86):
            cyl(0.052, 0.84, light, (x, y, -0.21), round=0.01, parent=root, top=0.045)
    box((2.0, 1.28, 0.17), stone, (0, 0, 0.3), round=0.03, parent=root)
    box((1.5, 0.9, 0.12), light, (0, 0, 0.44), round=0.03, parent=root)
    box((0.3, 0.05, 0.5), mat("#FFD98A", emit=1.2), (0, -0.42, -0.34), round=0.01, parent=root)
    cyl(0.02, 0.75, gold(), (0, 0, 0.85), round=0.005, parent=root)
    flag = cloth(root, (0.02, 0, 0.98), 0.52, 0.34)

    def pose(t):
        turn(root, x=4, z=-24 + 10 * wave(t))
        root.scale = (0.9,) * 3
        root.location.z = -0.08
        flag(t)

    return pose


def cloth(parent, loc, width, height, amount=0.06, n=36, image=None):
    """The flag of Israel in the wind, hung on its left edge."""
    rows = 14
    verts = [(width * i / n, 0, height * (j / rows - 0.5)) for j in range(rows + 1) for i in range(n + 1)]
    faces = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(rows) for i in range(n)]
    ob = smooth(mesh(verts, faces, picture(image or f"{ASSETS}/flag.png", 0.65), parent, loc))
    uv = ob.data.uv_layers.new()
    for poly in ob.data.polygons:
        for li in poly.loop_indices:
            v = verts[ob.data.loops[li].vertex_index]
            uv.data[li].uv = (v[0] / width, v[2] / height + 0.5)
    m = ob.modifiers.new("solid", "SOLIDIFY")
    m.thickness = 0.012

    def pose(t):
        for v, (x, _, z) in zip(ob.data.vertices, verts):
            k = x / width
            v.co.y = amount * k**0.7 * math.sin(2 * math.pi * (k * 1.25 - t) + z * 1.2 / height * 0.6)
            v.co.z = z + 0.02 * k * math.sin(2 * math.pi * (k * 0.9 - t)) - 0.03 * k * k * height
        ob.data.update()

    return pose


def building():
    root = empty((0, 0, -0.02))
    wall, glass = mat(SKY, 0.3), mat("#FFE9A8", 0.2, emit=1.1)
    box((0.95, 0.8, 1.75), wall, (-0.1, 0, 0), round=0.06, parent=root)
    box((0.62, 0.66, 1.15), mat(INDIGO, 0.3), (0.52, -0.12, -0.3), round=0.06, parent=root)
    dark = mat("#16406F", 0.2)
    lights = []
    for r in range(6):
        for c in range(3):
            lit = (r * 3 + c * 5) % 4 != 0
            lights.append(box((0.17, 0.04, 0.16), glass if lit else dark, (-0.38 + c * 0.24, -0.4, 0.66 - r * 0.24), round=0.015, parent=root))
    for r in range(3):
        for c in range(2):
            box((0.16, 0.04, 0.16), glass if (r + c) % 2 else dark, (0.4 + c * 0.24, -0.45, 0.06 - r * 0.24), round=0.015, parent=root)
    box((0.26, 0.05, 0.34), mat(WHITE), (0.52, -0.46, -0.7), round=0.03, parent=root)
    box((1.6, 1.1, 0.08), mat(GREY), (0.1, 0, -0.9), round=0.03, parent=root)
    cyl(0.025, 0.35, mat(WHITE), (-0.3, 0, 1.02), parent=root)
    lamp = ball(0.05, mat(CORAL, emit=3), (-0.3, 0, 1.2), parent=root)

    def pose(t):
        turn(root, x=5, z=24 + 12 * wave(t))
        root.scale = (0.88,) * 3
        root.location.z = -0.1
        lamp.scale = (0.9 + 0.5 * max(0, wave(t, 2)),) * 3

    return pose


def vote():
    root = empty((0, 0, -0.18))
    blue = mat(BLUE, 0.3)
    box((1.35, 0.95, 1.05), blue, (0, 0, -0.25), round=0.09, parent=root)
    box((1.45, 1.05, 0.16), mat(WHITE), (0, 0, 0.3), round=0.06, parent=root)
    box((0.8, 0.13, 0.03), mat(NAVY), (0, 0, 0.385), round=0.01, parent=root)
    slab(star_points(0.22, 0.1), 0.05, mat(YELLOW), 0.02, (0, -0.5, -0.24), parent=root)
    letter = empty((0, 0, 0.9), root)
    box((0.68, 0.05, 0.46), mat(WHITE, 0.6), parent=letter, round=0.02)
    tube([(-0.31, -0.03, 0.2), (0, -0.035, -0.03), (0.31, -0.03, 0.2)], 0.012, mat(GREY), parent=letter, smoothing=False)
    ball(0.05, mat(CORAL), (0, -0.035, -0.02), (1, 0.4, 1), parent=letter)

    def pose(t):
        turn(root, x=9, z=18 + 8 * wave(t))
        k = between(t, 0.18, 0.62)
        letter.location.z = 1.05 - 0.92 * k + (0.55 * between(t, 0.86, 1) - 0.55 if t > 0.8 else 0)
        letter.scale = (1, 1, 1)
        if t > 0.62:
            # A new letter comes from above, small at first.
            s = between(t, 0.8, 0.98)
            letter.location.z = 1.5 - 0.45 * s
            letter.scale = (max(s, 0.001),) * 3
        turn(letter, y=6 * wave(t, 2) * (1 - k))

    return pose


def star_points(outer, inner, n=5, turned=90):
    out = []
    for i in range(n * 2):
        r = outer if i % 2 == 0 else inner
        a = math.radians(turned + 180 / n * i)
        out.append((r * math.cos(a), r * math.sin(a)))
    return out


def book():
    root = empty((0, 0, -0.1))
    cover, paper = mat(CORAL, 0.35), mat("#FFF8E8", 0.7, coat=0)
    for side in (-1, 1):
        half = empty((0, 0, 0), root)
        turn(half, y=side * 14)
        box((0.98, 1.3, 0.06), cover, (side * 0.49, 0, -0.06), round=0.025, parent=half)
        page(half, side, 0.11, paper)
        for r in range(6):
            width = 0.62 if r % 3 else 0.42
            box((width, 0.045, 0.012), mat(GREY, 0.8, coat=0), (side * 0.48, 0.42 - r * 0.16, 0.098), round=0.004, parent=half)
    cyl(0.07, 1.3, cover, (0, 0, -0.07), (90, 0, 0), parent=root)
    leaf = empty((0, 0, 0.05), root)
    sheet = page(leaf, 1, 0.012, mat(WHITE, 0.7, coat=0), 0.86)

    def pose(t):
        turn(root, x=52, z=0)
        root.rotation_euler.z = math.radians(-14 + 7 * wave(t))
        root.location.z = -0.1 + 0.05 * wave(t)
        k = between(t, 0.15, 0.75)
        turn(leaf, y=-14 - 152 * k)
        sheet.scale = (1, 1, 1 if k < 0.999 and k > 0.001 else 0.2)

    return pose


def page(parent, side, thick, material, width=0.9):
    """A block of paper that bends softly towards the spine."""
    n, verts, faces = 14, [], []
    for i in range(n + 1):
        k = i / n
        x = side * width * k
        z = 0.05 * math.sin(math.pi * min(1, k * 1.15)) * (1 - k * 0.3)
        for y in (-0.6, 0.6):
            verts += [(x, y, -0.03), (x, y, thick - 0.03 + z)]
    for i in range(n):
        a, b = i * 4, (i + 1) * 4
        faces += [(a + 1, b + 1, b + 3, a + 3), (a, a + 2, b + 2, b), (a, b, b + 1, a + 1), (a + 2, a + 3, b + 3, b + 2)]
    faces += [(0, 1, 3, 2), (n * 4, n * 4 + 2, n * 4 + 3, n * 4 + 1)]
    return smooth(mesh(verts, faces, material, parent), 35)


def shield():
    root = empty()
    half = [(0, 0.98), (0.3, 0.86), (0.72, 0.76), (0.8, 0.7), (0.8, 0.1), (0.68, -0.4), (0.4, -0.75), (0, -1.0)]
    line = half + [(-x, z) for x, z in reversed(half[1:-1])]
    slab(corners(line, 0.12), 0.26, gold(), 0.08, parent=root)
    inner = [(x * 0.82, z * 0.82) for x, z in line]
    slab(corners(inner, 0.1), 0.32, mat(INDIGO, 0.25), 0.05, parent=root)
    tick = tube([(-0.32, -0.2, 0.02), (-0.08, -0.2, -0.24), (0.36, -0.2, 0.3)], 0.085, mat(WHITE, 0.25), parent=root, smoothing=False)
    tick.data.bevel_resolution = 8
    for p in ((-0.32, 0.02), (-0.08, -0.24), (0.36, 0.3)):
        ball(0.085, mat(WHITE, 0.25), (p[0], -0.2, p[1]), parent=root)

    def pose(t):
        turn(root, y=3 * wave(t, 1, 0.25), z=32 * wave(t))
        root.location.z = 0.04 * wave(t, 2)

    return pose


def heart_line(scale=1.0, n=60):
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n
        x = 16 * math.sin(a) ** 3
        z = 13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)
        out.append((x / 17 * scale, (z + 2.5) / 17 * scale))
    return out


def heart():
    root = empty()
    puffy(heart_line(0.98), 0.42, mat("#FF3B5C", 0.2, coat=0.6), root)

    def pose(t):
        beat = max(0, 1 - abs(((t * 2) % 1) - 0.12) / 0.12) * 0.11 + max(0, 1 - abs(((t * 2) % 1) - 0.38) / 0.12) * 0.07
        root.scale = (0.92 + beat,) * 3
        turn(root, z=22 * wave(t), y=4 * wave(t, 1, 0.2))

    return pose


def puffy(line, depth, material, parent, loc=(0, 0, 0), rings=14):
    """A pillow: the outline shrinks to its middle while the surface rises."""
    n = len(line)
    cx, cz = sum(p[0] for p in line) / n, sum(p[1] for p in line) / n
    verts, faces = [], []
    for side in (-1, 1):
        base = len(verts)
        for r in range(rings + 1):
            k = r / rings
            s = 1 - k
            y = side * depth * math.sqrt(1 - s**2.6)
            for x, z in line:
                verts.append((cx + (x - cx) * s, y, cz + (z - cz) * s))
        for r in range(rings):
            for i in range(n):
                j = (i + 1) % n
                q = (base + r * n + i, base + r * n + j, base + (r + 1) * n + j, base + (r + 1) * n + i)
                faces.append(q if side < 0 else q[::-1])
    ob = mesh(verts, faces, material, parent, loc)
    weld(ob)
    m = ob.modifiers.new("sub", "SUBSURF")
    m.levels = m.render_levels = 1
    return smooth(ob)


def coin(parent=None, loc=(0, 0, 0), size=0.5, sign=True):
    root = empty(loc, parent)
    lathe(rounded([(0, -0.07), (size, -0.07), (size, 0.07), (size * 0.84, 0.07), (size * 0.8, 0.045), (0, 0.045)], 0.025), gold(), parent=root)
    if sign:
        t = words("₪", size * 1.15, mat("#E48A00", 0.3, 0.6), 0.05, 0.012, (0, 0, 0.055), (-90, 0, 0), root, "hebrew")
        t.rotation_euler = (math.radians(-90), 0, 0)
    return root


def money():
    root = empty((0, 0, -0.1))
    for i in range(5):
        coin(root, (-0.36 + 0.03 * math.sin(i * 2), 0.1 + 0.03 * math.cos(i * 3), -0.75 + i * 0.145), 0.46, i == 4)
    for i in range(3):
        coin(root, (0.5 + 0.03 * math.cos(i), -0.12, -0.75 + i * 0.145), 0.46, i == 2)
    flying = coin(root, (0.12, -0.1, 0.55), 0.42)

    def pose(t):
        turn(root, x=8, z=10 * wave(t))
        flying.location.z = 0.42 + 0.42 * abs(math.sin(math.pi * t))
        flying.rotation_euler = (math.radians(80 + 360 * t), math.radians(12), 0)

    return pose


def school():
    root = empty((0, 0, -0.12))
    wall, roof = mat("#FFD98C", 0.5), mat(CORAL, 0.4)
    box((1.95, 0.75, 0.75), wall, (0, 0.05, -0.38), round=0.04, parent=root)
    box((0.68, 0.95, 1.05), mat("#FFEBC2", 0.5), (0, 0, -0.24), round=0.04, parent=root)
    slab(corners([(-0.5, 0), (0.5, 0), (0, 0.5)], 0.05), 1.05, roof, 0.03, (0, 0, 0.28), parent=root)
    for x in (-0.66, 0.66):
        box((0.8, 0.85, 0.1), roof, (x, 0.05, 0.03), round=0.03, parent=root)
        for dx in (-0.16, 0.16):
            for z in (-0.2, -0.52):
                box((0.2, 0.04, 0.2), mat(SKY, 0.15), (x * 1.02 + dx, -0.34, z), round=0.02, parent=root)
    box((0.3, 0.05, 0.42), mat(WOOD), (0, -0.48, -0.55), round=0.04, parent=root)
    cyl(0.17, 0.05, mat(WHITE), (0, -0.49, 0.07), (90, 0, 0), parent=root)
    hands = [capsule((0, 0, 0), (0, 0, 0.1), 0.014, mat(NAVY), empty((0, -0.53, 0.07), root)), capsule((0, 0, 0), (0, 0, 0.13), 0.01, mat(CORAL), empty((0, -0.53, 0.07), root))]
    box((2.3, 1.4, 0.07), mat(MINT, 0.6), (0, 0, -0.79), round=0.03, parent=root)
    for x in (-0.98, 0.98):
        cyl(0.03, 0.25, mat(WOOD), (x, -0.45, -0.66), parent=root)
        ball(0.16, mat("#1FAE74", 0.6), (x, -0.45, -0.42), parent=root)
    cyl(0.015, 0.5, mat(WHITE), (0, 0, 0.98), parent=root)
    flag = cloth(root, (0.01, 0, 1.12), 0.34, 0.22, 0.04)

    def pose(t):
        turn(root, x=7, z=-20 + 11 * wave(t))
        root.scale = (0.84,) * 3
        root.location.z = -0.16
        turn(hands[0].parent, y=360 * t)
        turn(hands[1].parent, y=60 + 30 * t)
        flag(t)

    return pose


def alarm():
    root = empty((0, 0, -0.1))
    cyl(0.8, 0.26, mat(NAVY, 0.3), (0, 0, -0.68), round=0.07, parent=root)
    cyl(0.66, 0.12, mat(GREY, 0.3, 0.6), (0, 0, -0.5), round=0.04, parent=root)
    red = mat("#FF2D3A", 0.12, coat=0.9, alpha=0.7, emit=0.35)
    dome = [(0.56, -0.44), (0.56, 0.1)] + [(0.56 * math.cos(a * math.pi / 20), 0.1 + 0.52 * math.sin(a * math.pi / 20)) for a in range(1, 11)]
    lathe(dome, red, parent=root)
    lamp = empty((0, 0, 0), root)
    ball(0.17, mat("#FFF3D0", emit=9), parent=lamp)
    box((0.03, 0.42, 0.5), mat(GREY, 0.1, 1), (0, 0.16, 0), parent=lamp, round=0.01)
    rays = []
    for i in range(7):
        a = math.radians(15 + i * 25)
        ray = empty((0, 0, 0.12), root)
        capsule((0.82 * math.cos(a), 0, 0.82 * math.sin(a)), (1.06 * math.cos(a), 0, 1.06 * math.sin(a)), 0.045, mat(YELLOW, emit=2), ray)
        rays.append(ray)

    def pose(t):
        turn(lamp, z=360 * t * 2)
        turn(root, y=4 * wave(t, 4), x=6)
        for i, ray in enumerate(rays):
            ray.scale = (0.94 + 0.09 * wave(t, 2, i / 7),) * 3

    return pose


def newspaper():
    root = empty()
    paper, ink = mat("#FBF7EC", 0.75, coat=0), mat("#3B3D5C", 0.7, coat=0)
    for i, y in enumerate((0.08, 0.04, 0)):
        box((1.55, 0.03, 1.95), paper, (0.03 * i - 0.03, y, -0.02 * i), round=0.012, parent=root)
    y = -0.022
    words("חדשות"[::-1], 0.42, ink, 0.02, 0.004, (0, y, 0.72), parent=root, font="hebrew")
    box((1.36, 0.015, 0.03), ink, (0, y, 0.46), round=0.003, parent=root)
    box((0.72, 0.02, 0.56), mat(SKY), (-0.31, y, 0.1), round=0.02, parent=root)
    ball(0.1, mat(YELLOW, emit=0.4), (-0.12, y - 0.01, 0.22), (1, 0.2, 1), parent=root)
    slab([(-0.66, -0.17), (-0.4, 0.12), (-0.26, -0.02), (-0.12, 0.08), (0.04, -0.17)], 0.02, mat(MINT), 0.004, (0, y - 0.008, 0), parent=root)
    for r in range(5):
        box((0.52 if r != 4 else 0.34, 0.015, 0.05), mat(GREY, 0.8, coat=0), (0.4 if r != 4 else 0.49, y, 0.34 - r * 0.12), round=0.005, parent=root)
    for r in range(5):
        for x in (-0.36, 0.36):
            box((0.62, 0.015, 0.05), mat(GREY, 0.8, coat=0), (x, y, -0.32 - r * 0.12), round=0.005, parent=root)

    def pose(t):
        turn(root, x=-8, y=5 * wave(t), z=20 * wave(t, 1, 0.2))
        root.location.z = 0.05 * wave(t, 2)

    return pose


def megaphone():
    root = empty((0.05, 0, -0.05))
    body = empty((0, 0, 0), root)
    turn(body, y=-72)
    lathe(rounded([(0, -0.62), (0.2, -0.62), (0.24, -0.3), (0.36, 0.05), (0.72, 0.62), (0.76, 0.66), (0.7, 0.68), (0.32, 0.1), (0.1, 0.0), (0, 0.0)], 0.03), mat(CORAL, 0.3), parent=body)
    torus(0.735, 0.05, mat(WHITE), (0, 0, 0.66), parent=body)
    cyl(0.25, 0.22, mat(WHITE), (0, 0, -0.52), parent=body, round=0.06)
    ball(0.13, mat(YELLOW), (0, 0, 0.12), parent=body)
    tube([(0.18, 0, -0.12), (0.12, 0, -0.52), (0.36, 0, -0.62), (0.42, 0, -0.2)], 0.055, mat(NAVY), parent=root)
    waves = []
    for i in range(3):
        r = 0.42 + i * 0.22
        arc = [(-0.42 - r * math.cos(a), -0.1, 0.18 + r * math.sin(a)) for a in [math.radians(-26 + 8 * k) for k in range(9)]]
        waves.append(tube(arc, 0.042, mat(YELLOW, emit=1.2), parent=empty((0, 0, 0), root)))

    def pose(t):
        turn(root, y=5 * wave(t, 2), z=12 * wave(t))
        body.scale = (1, 1, 1 + 0.05 * max(0, wave(t, 2)))
        for i, w in enumerate(waves):
            k = max(0.001, 0.5 + 0.5 * wave(t, 2, -i / 5))
            w.data.bevel_depth = 0.012 + 0.04 * k

    return pose


def lock():
    root = empty((0, 0, -0.12))
    box((1.3, 0.55, 1.05), mat(YELLOW, 0.25, 0.1, coat=0.6), (0, 0, -0.32), round=0.16, parent=root, segments=6)
    cyl(0.15, 0.08, mat(NAVY), (0, -0.28, -0.24), (90, 0, 0), parent=root)
    box((0.12, 0.08, 0.3), mat(NAVY), (0, -0.28, -0.42), round=0.03, parent=root)
    hinge = empty((-0.38, 0, 0.18), root)
    arc = [(0, 0, -0.2), (0, 0, 0.1), (0, 0, 0.3)] + [(0.38 - 0.38 * math.cos(a), 0, 0.3 + 0.44 * math.sin(a)) for a in [math.pi * k / 10 for k in range(1, 10)]] + [(0.76, 0, 0.3), (0.76, 0, 0.1), (0.76, 0, -0.1)]
    tube(arc, 0.095, mat("#C9CEE6", 0.15, 0.9), parent=hinge)

    def pose(t):
        open_ = between(t, 0.1, 0.35) * (1 - between(t, 0.62, 0.8))
        hinge.location.z = 0.18 + 0.2 * open_
        turn(hinge, z=-38 * open_)
        turn(root, z=20 * wave(t, 1, 0.1), y=3 * wave(t, 6) * (1 - open_) * between(t, 0.78, 0.82) * (1 - between(t, 0.9, 1)))

    return pose


def key():
    root = empty()
    inner = empty((0, 0, 0), root)
    turn(inner, y=35)
    g = gold()
    torus(0.36, 0.1, g, (0, 0, 0.6), (90, 0, 0), inner)
    ball(0.1, mat(CORAL, 0.15, coat=1), (0, 0, 0.6), parent=inner, scale=1.6)
    capsule((0, 0, 0.18), (0, 0, -0.95), 0.085, g, inner)
    torus(0.12, 0.05, g, (0, 0, 0.16), parent=inner)
    box((0.34, 0.12, 0.13), g, (0.2, 0, -0.82), round=0.03, parent=inner)
    box((0.26, 0.12, 0.13), g, (0.17, 0, -0.58), round=0.03, parent=inner)

    def pose(t):
        turn(root, z=360 * t)
        root.location.z = 0.06 * wave(t)

    return pose


def world():
    root = empty((0, 0, 0.08))
    tilt = empty((0, 0, 0), root)
    turn(tilt, y=18)
    globe = ball(0.8, picture(f"{ASSETS}/globe.png", 0.35), parent=tilt, detail=64)
    uv = globe.data.uv_layers.new()
    for poly in globe.data.polygons:
        ids = [globe.data.loops[li].vertex_index for li in poly.loop_indices]
        cols = [i % 64 for i in ids]
        wrap = max(cols) - min(cols) > 32
        for li, i, c in zip(poly.loop_indices, ids, cols):
            uv.data[li].uv = ((c + (64 if wrap and c == 0 else 0)) / 64, 1 - (i // 64) / 32)
    arc = [(0.98 * math.sin(a), 0.98 * math.cos(a)) for a in [math.radians(-10 + 10 * k) for k in range(21)]]
    tube([(x, 0, z) for x, z in arc], 0.045, gold(), parent=tilt)
    ball(0.075, gold(), (0, 0, 0.92), parent=tilt)
    ball(0.075, gold(), (0, 0, -0.92), parent=tilt)
    cyl(0.42, 0.1, gold(), (0.1, 0, -1.12), parent=root)
    cyl(0.06, 0.2, gold(), (0.2, 0, -1.02), parent=root)

    def pose(t):
        turn(globe, z=360 * t + 200)

    return pose


def flag():
    root = empty((-0.72, 0, 0))
    lathe(rounded([(0, -1.05), (0.045, -1.05), (0.04, 1.0), (0, 1.0)], 0.01), gold(), parent=root)
    ball(0.08, gold(), (0, 0, 1.03), parent=root)
    wave_ = cloth(root, (0.03, 0, 0.42), 1.5, 1.05, 0.13)

    def pose(t):
        turn(root, z=-12 + 5 * wave(t))
        wave_(t)

    return pose


def star():
    root = empty()
    faceted(star_points(1.0, 0.45), 0.3, mat(YELLOW, 0.2, 0.25, coat=0.7), root)

    def pose(t):
        turn(root, z=38 * wave(t), y=6 * wave(t, 1, 0.25))
        root.scale = (0.97 + 0.05 * wave(t, 2),) * 3

    return pose


def faceted(line, depth, material, parent):
    """A star with ridges, thick in its middle."""
    n = len(line)
    verts = [(x, 0, z) for x, z in line] + [(0, -depth, 0), (0, depth, 0)]
    faces = [(i, (i + 1) % n, n) for i in range(n)] + [((i + 1) % n, i, n + 1) for i in range(n)]
    ob = mesh(verts, faces, material, parent)
    return bevel(smooth(ob, 20), 0.045, 4)


def david():
    root = empty()
    blue = mat(BLUE, 0.2, coat=0.7)
    for turned in (90, -90):
        line = [(0.98 * math.cos(math.radians(turned + 120 * i)), 0.98 * math.sin(math.radians(turned + 120 * i))) for i in range(3)]
        hole = [(x * 0.66, z * 0.66) for x, z in line]
        slab(corners(line, 0.06), 0.24, blue, 0.05, (0, 0.0 if turned > 0 else 0.004, 0), parent=root, holes=(hole,))

    def pose(t):
        turn(root, z=36 * wave(t), y=4 * wave(t, 1, 0.25))
        root.location.z = 0.05 * wave(t, 2)

    return pose


def warning():
    root = empty((0, 0, -0.08))
    line = [(-1.0, -0.78), (1.0, -0.78), (0, 0.98)]
    slab(corners(line, 0.24), 0.3, mat(NAVY, 0.3), 0.08, parent=root)
    slab(corners([(x * 0.83, z * 0.83 - 0.015) for x, z in line], 0.2), 0.36, mat(YELLOW, 0.25, coat=0.6), 0.06, parent=root)
    capsule((0, -0.2, 0.26), (0, -0.2, -0.16), 0.1, mat(NAVY), root, 0.07)
    ball(0.1, mat(NAVY), (0, -0.2, -0.42), parent=root)

    def pose(t):
        shake = math.exp(-((t - 0.3) ** 2) / 0.02)
        turn(root, y=9 * wave(t, 6) * shake, z=18 * wave(t))
        root.scale = (1 + 0.06 * shake,) * 3

    return pose


def disc(color):
    root = empty()
    cyl(0.95, 0.3, mat(color, 0.25, coat=0.6), rot=(90, 0, 0), round=0.12, parent=root)
    torus(0.83, 0.045, mat(WHITE, 0.3), (0, -0.14, 0), (90, 0, 0), root)
    return root


def yes():
    root = disc("#19C37D")
    sign = empty((0, -0.2, 0), root)
    pts = [(-0.4, 0.0), (-0.1, -0.3), (0.42, 0.32)]
    tube([(x, 0, z) for x, z in pts], 0.115, mat(WHITE, 0.2), parent=sign, smoothing=False)
    for x, z in pts:
        ball(0.115, mat(WHITE, 0.2), (x, 0, z), parent=sign)

    def pose(t):
        turn(root, z=24 * wave(t))
        sign.scale = (1 + 0.12 * max(0, wave(t, 2)),) * 3

    return pose


def no():
    root = disc("#F2384F")
    sign = empty((0, -0.2, 0), root)
    capsule((-0.32, 0, -0.32), (0.32, 0, 0.32), 0.12, mat(WHITE, 0.2), sign)
    capsule((-0.32, 0, 0.32), (0.32, 0, -0.32), 0.12, mat(WHITE, 0.2), sign)

    def pose(t):
        turn(root, z=10 * wave(t), y=7 * wave(t, 4) * math.exp(-((t - 0.4) ** 2) / 0.03))
        sign.scale = (1 + 0.1 * max(0, wave(t, 2)),) * 3

    return pose


def home():
    root = empty((0, 0, -0.12))
    box((1.3, 1.0, 0.95), mat("#FFF1DC", 0.55), (0, 0, -0.32), round=0.05, parent=root)
    slab(corners([(-0.88, 0), (0.88, 0), (0, 0.78)], 0.08), 1.25, mat(CORAL, 0.4), 0.05, (0, 0, 0.12), parent=root)
    box((0.22, 0.22, 0.5), mat("#C65B48", 0.5), (0.42, 0.1, 0.6), round=0.03, parent=root)
    box((0.32, 0.05, 0.56), mat(INDIGO), (-0.3, -0.51, -0.5), round=0.05, parent=root)
    ball(0.028, gold(), (-0.2, -0.55, -0.5), parent=root)
    box((0.38, 0.05, 0.36), mat(WHITE), (0.3, -0.5, -0.3), round=0.03, parent=root)
    window = mat("#FFE08A", 0.2, emit=1.4)
    for x in (0.22, 0.38):
        for z in (-0.22, -0.38):
            box((0.13, 0.05, 0.13), window, (x, -0.525, z), round=0.01, parent=root)
    box((1.9, 1.5, 0.08), mat(MINT, 0.6), (0, 0, -0.83), round=0.035, parent=root)
    for x in (-0.78, 0.78):
        ball(0.17, mat("#1FAE74", 0.6), (x, -0.5, -0.68), parent=root)
    smoke = [ball(0.1, mat(WHITE, 0.9, coat=0), parent=root, detail=24) for _ in range(3)]

    def pose(t):
        turn(root, x=7, z=24 + 11 * wave(t))
        root.scale = (0.94,) * 3
        for i, s in enumerate(smoke):
            k = (t + i / 3) % 1
            s.location = (0.42 + 0.12 * math.sin(k * 5), 0.1, 0.88 + 0.42 * k)
            s.scale = (max(0.001, 1.1 * math.sin(math.pi * k)),) * 3

    return pose


def agreement():
    """Two hands that shake."""
    root = empty((0, 0, 0))
    hands = []
    for side, skin, sleeve in ((-1, "#F2B78C", INDIGO), (1, "#8D5636", CORAL)):
        arm = empty((side * 0.12, 0, 0), root)
        s = mat(skin, 0.5, coat=0.1)
        # Seen from the camera, the left hand is in front of the palm of the right one.
        y = -0.07 if side < 0 else 0.07
        capsule((side * 1.0, y, -0.255), (side * 0.52, y, -0.05), 0.225, mat(sleeve, 0.5), arm, 0.25)
        torus(0.245, 0.055, mat(WHITE), (side * 0.53, y, -0.055), (0, side * 66, 0), arm)
        capsule((side * 0.5, y, -0.05), (side * 0.36, y, 0.0), 0.17, s, arm)
        box((0.52, 0.19, 0.44), s, (side * 0.1, y, 0.03), (0, side * 8, 0), 0.09, arm, 6)
        for k in range(4):
            z = 0.2 - k * 0.115
            x = -side * 0.14
            tip = -side * (0.42 - 0.03 * abs(k - 1.2))
            out = -0.13 if side > 0 else 0.13
            tube([(x + side * 0.06, y, z), (x - side * 0.1, y, z + 0.01), (tip, y, z), (tip - side * 0.02, y + out * 0.9, z - 0.01), (tip + side * 0.12, y + out * 1.5, z - 0.01)], 0.062, s, parent=arm)
            ball(0.062, s, (tip + side * 0.12, y + out * 1.5, z - 0.01), parent=arm, detail=20)
        tube([(side * 0.24, y, 0.2), (side * 0.1, y - 0.02, 0.34), (-side * 0.1, y - 0.01, 0.35)], 0.072, s, parent=arm)
        ball(0.072, s, (-side * 0.1, y - 0.01, 0.35), parent=arm, detail=20)
        hands.append(arm)
    rays = []
    for i in range(5):
        a = math.radians(50 + i * 20)
        ray = empty((0, 0, 0.0), root)
        capsule((0.68 * math.cos(a), 0, 0.68 * math.sin(a)), (0.9 * math.cos(a), 0, 0.9 * math.sin(a)), 0.035, mat(YELLOW, emit=1.6), ray)
        rays.append(ray)

    def pose(t):
        root.location.z = -0.06 + 0.1 * wave(t, 2)
        turn(root, y=4 * wave(t, 2, 0.1), z=8 * wave(t))
        root.scale = (0.84,) * 3
        for i, r in enumerate(rays):
            r.scale = (0.9 + 0.12 * wave(t, 2, i / 5),) * 3

    return pose


def document():
    root = empty()
    paper = mat("#FFFDF5", 0.7, coat=0)
    slab(corners([(-0.72, -0.98), (0.72, -0.98), (0.72, 0.66), (0.4, 0.98), (-0.72, 0.98)], 0.06), 0.09, paper, 0.02, parent=root)
    slab(corners([(0.42, 0.95), (0.42, 0.64), (0.7, 0.64)], 0.02), 0.05, mat("#D9D6EE", 0.6), 0.01, (0, -0.04, 0), parent=root)
    box((0.62, 0.03, 0.1), mat(INDIGO), (0.2 - 0.36, -0.05, 0.62), round=0.015, parent=root)
    lines = []
    for r in range(6):
        w = 1.1 if r % 3 != 2 else 0.7
        lines.append(box((w, 0.03, 0.055), mat(GREY, 0.7, coat=0), (0.55 - w / 2, -0.05, 0.36 - r * 0.16), round=0.012, parent=root))
    seal = empty((-0.36, -0.1, -0.68), root)
    slab(star_points(0.24, 0.2, 14), 0.06, mat(CORAL), 0.015, parent=seal)
    cyl(0.14, 0.05, gold(), (0, -0.04, 0), (90, 0, 0), parent=seal)
    pen = empty((0, -0.16, 0), root)
    turn(pen, x=0, y=32)
    capsule((0, 0, 0.16), (0, 0, 0.82), 0.055, mat(NAVY), pen)
    cyl(0.055, 0.17, gold(), (0, 0, 0.09), top=0.055, round=0.01, parent=pen)
    cyl(0.004, 0.09, mat(NAVY), (0, 0, -0.03), top=0.05, round=0.001, parent=pen)

    def pose(t):
        turn(root, x=-6, z=16 * wave(t), y=2 * wave(t, 1, 0.2))
        k = between(t, 0.1, 0.8)
        pen.location.x = 0.5 - 0.62 * k + (0.62 * between(t, 0.84, 1) if t > 0.84 else 0)
        pen.location.z = -0.66 + 0.045 * wave(t, 6) * (1 if 0.1 < t < 0.8 else 0) + 0.12 * math.sin(math.pi * between(t, 0.82, 1))

    return pose


def idea():
    root = empty((0, 0, 0.0))
    glow = mat("#FFD23A", 0.12, coat=1.0, emit=0.55)
    line = [(0.2, -0.42), (0.24, -0.3)] + [(0.6 * math.cos(a), 0.22 + 0.6 * math.sin(a)) for a in [math.radians(-52 + 142 * k / 16) for k in range(17)]]
    line[-1] = (0, line[-1][1])
    lathe(rounded(line, 0.05), glow, parent=root, sharp=None)
    metal = mat("#C9CEE6", 0.2, 0.9)
    for i in range(3):
        torus(0.2 - i * 0.012, 0.055, metal, (0, 0, -0.5 - i * 0.1), parent=root)
    cyl(0.2, 0.34, metal, (0, 0, -0.58), parent=root)
    ball(0.13, mat(NAVY), (0, 0, -0.78), (1, 1, 0.6), parent=root)
    rays = []
    for i in range(7):
        a = math.radians(i * 30)
        ray = empty((0, 0, 0.22), root)
        capsule((0.76 * math.cos(a), 0, 0.76 * math.sin(a)), (0.93 * math.cos(a), 0, 0.93 * math.sin(a)), 0.042, mat(YELLOW, emit=2), ray)
        rays.append(ray)

    def pose(t):
        turn(root, y=7 * wave(t), z=20 * wave(t))
        for i, ray in enumerate(rays):
            ray.scale = (0.93 + 0.1 * wave(t, 2, i / 3.5),) * 3

    return pose


def question():
    root = empty((0, 0, 0))
    words("?", 2.55, mat(INDIGO, 0.2, coat=0.7), 0.5, 0.12, parent=root)
    small = [words("?", 0.75, mat(c, 0.2, coat=0.7), 0.18, 0.04, (x, 0.2, z), parent=root) for c, x, z in ((CORAL, -0.82, 0.35), (YELLOW, 0.84, -0.3))]

    def pose(t):
        turn(root, z=26 * wave(t), y=5 * wave(t, 1, 0.25))
        for i, s in enumerate(small):
            s.location.z = (0.35, -0.3)[i] + 0.09 * wave(t, 1, 0.5 * i)
            turn(s, y=14 * wave(t, 1, 0.3 + 0.5 * i))

    return pose


def time():
    root = empty((0, 0, -0.04))
    cyl(0.92, 0.3, mat(CORAL, 0.25, coat=0.6), rot=(90, 0, 0), round=0.1, parent=root)
    cyl(0.77, 0.05, mat(WHITE, 0.4), (0, -0.15, 0), (90, 0, 0), parent=root)
    for i in range(12):
        a = math.radians(30 * i)
        r = 0.63
        box((0.05, 0.03, 0.14 if i % 3 == 0 else 0.08), mat(NAVY), (r * math.sin(a), -0.185, r * math.cos(a)), (0, 30 * i, 0), 0.012, root)
    short, long = empty((0, -0.2, 0), root), empty((0, -0.23, 0), root)
    capsule((0, 0, -0.05), (0, 0, 0.32), 0.045, mat(NAVY), short)
    capsule((0, 0, -0.08), (0, 0, 0.5), 0.032, mat(INDIGO), long)
    ball(0.075, gold(), (0, -0.24, 0), parent=root)
    for x in (-0.45, 0.45):
        capsule((x, 0, -0.74), (x * 1.35, 0, -1.0), 0.07, mat(NAVY), root)
        ball(0.24, gold(), (x * 1.18, 0, 0.88), (1, 0.7, 0.75), (0, x * 80, 0), root)
    cyl(0.05, 0.2, mat(NAVY), (0, 0, 0.98), parent=root)

    def pose(t):
        turn(long, y=360 * t)
        turn(short, y=60 + 30 * t)
        turn(root, z=18 * wave(t), y=3 * wave(t, 2))

    return pose


def eye():
    root = empty()
    ball(0.8, mat("#FDFDFF", 0.12, coat=1), parent=root, detail=64)
    look = empty((0, 0, 0), root)
    ball(0.36, mat(SKY, 0.2, coat=1), (0, -0.62, 0), (1, 0.52, 1), parent=look)
    ball(0.2, mat("#0C0E24", 0.08, coat=1), (0, -0.755, 0), (1, 0.4, 1), parent=look)
    ball(0.07, mat(WHITE, emit=2.5), (-0.13, -0.8, 0.13), (1, 0.4, 1), parent=look)
    lids = []
    n, m = 40, 12
    for side in (1, -1):
        verts = [(0.87 * math.cos(math.pi * i / n), -0.87 * math.sin(math.pi * i / n) * math.cos(math.pi / 2 * j / m), side * 0.87 * math.sin(math.pi * i / n) * math.sin(math.pi / 2 * j / m)) for j in range(m + 1) for i in range(n + 1)]
        faces = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i)[:: -side] for j in range(m) for i in range(n)]
        lid = weld(smooth(mesh(verts, faces, mat(INDIGO, 0.35), root)))
        s = lid.modifiers.new("solid", "SOLIDIFY")
        s.thickness, s.offset = 0.06, 0
        lids.append((side, lid))
    for i in range(5):
        a = math.radians(-44 + 22 * i)
        capsule((0.86 * math.sin(a), -0.38, 0.86 * math.cos(a) * 0.9), (1.05 * math.sin(a), -0.5, 1.08 * math.cos(a) * 0.92), 0.035, mat(NAVY), root, 0.012)

    def pose(t):
        blink = max(0, 1 - abs(t - 0.5) / 0.1)
        for side, lid in lids:
            turn(lid, x=-side * ((58 if side > 0 else 62) * (1 - blink)))
        turn(look, z=24 * (between(t, 0.05, 0.2) - 2 * between(t, 0.45, 0.6) + between(t, 0.85, 1)))
        turn(root, y=4 * wave(t))

    return pose


def work():
    root = empty((0, 0, -0.1))
    leather = mat("#A85B2A", 0.4, coat=0.5)
    box((1.75, 0.6, 1.15), leather, (0, 0, -0.18), round=0.14, parent=root, segments=6)
    box((1.8, 0.64, 0.12), mat("#7B3F1B", 0.4, coat=0.5), (0, 0, 0.0), round=0.05, parent=root)
    tube([(-0.32, 0, 0.36), (-0.32, 0, 0.66), (0, 0, 0.72), (0.32, 0, 0.66), (0.32, 0, 0.36)], 0.065, mat("#7B3F1B"), parent=root)
    for x in (-0.5, 0.5):
        box((0.2, 0.08, 0.26), gold(), (x, -0.34, -0.02), round=0.04, parent=root)
    for x in (-0.76, 0.76):
        for z in (-0.64, 0.3):
            ball(0.09, gold(), (x, -0.24, z), parent=root)

    def pose(t):
        root.location.z = -0.1 + 0.14 * abs(wave(t))
        turn(root, y=6 * wave(t), z=24 * wave(t, 1, 0.2))

    return pose


def phone():
    root = empty()
    box((0.98, 0.14, 1.9), mat(NAVY, 0.2, coat=0.8), round=0.065, parent=root, segments=6)
    box((0.86, 0.02, 1.72), mat("#EEF0FF", 0.25, emit=0.35), (0, -0.07, 0), round=0.009, parent=root)
    chat = []
    for i, (x, w, c) in enumerate(((-0.12, 0.5, INDIGO), (0.12, 0.5, MINT), (-0.16, 0.42, INDIGO), (0.1, 0.54, CORAL))):
        chat.append(box((w, 0.07, 0.24), mat(c, 0.3), (x, -0.11, 0.58 - i * 0.36), round=0.034, parent=root))
    ball(0.16, mat("#FF2D4A", 0.2, emit=0.4), (0.47, -0.1, 0.92), parent=root)

    def pose(t):
        ring = 1 if t < 0.45 else 0
        turn(root, y=(5 * wave(t, 10) * ring) - 6, z=20 * wave(t))
        for i, c in enumerate(chat):
            c.scale = (max(0.001, between(t, 0.05 + i * 0.13, 0.17 + i * 0.13) * (1 - between(t, 0.92, 1))),) * 3

    return pose


def music():
    root = empty((0, 0, -0.05))
    m = mat(PINK, 0.2, coat=0.7)
    for x, z in ((-0.5, -0.6), (0.5, -0.45)):
        ball(0.3, m, (x, 0, z), (1.12, 0.75, 0.85), (0, -20, 0), root)
        capsule((x + 0.27, 0, z + 0.08), (x + 0.27, 0, z + 1.32), 0.07, m, root)
    slab([(-0.3, 0.55), (0.84, 0.72), (0.84, 1.0), (-0.3, 0.83)], 0.2, m, 0.05, parent=root)

    def pose(t):
        turn(root, y=10 * wave(t), z=22 * wave(t, 1, 0.2))
        root.location.z = -0.05 + 0.09 * abs(wave(t, 2))

    return pose


ALL = {
    f.__name__: f
    for f in (
        person, people, scales, gavel, parliament, building, vote, book, shield, heart, money, school, alarm,
        newspaper, megaphone, lock, key, world, flag, star, david, warning, yes, no, home, agreement, document,
        idea, question, time, eye, work, phone, music,
    )
}  # fmt: skip


def make_pictures():
    """The pictures that some objects carry: the flag of Israel and a map of the world."""
    from PIL import Image, ImageDraw

    w, h = 1100, 800
    im = Image.new("RGB", (w, h), "#FFFFFF")
    d = ImageDraw.Draw(im)
    blue = "#0038B8"
    s = h / 160
    d.rectangle((0, 15 * s, w, 40 * s), fill=blue)
    d.rectangle((0, 120 * s, w, 145 * s), fill=blue)
    big = 4
    star = Image.new("L", (int(80 * s) * big, int(80 * s) * big), 0)
    ds = ImageDraw.Draw(star)
    c, r = star.size[0] / 2, 28 * s * big
    for turned in (90, -90):
        p = [(c + r * math.cos(math.radians(turned + 120 * i)), c - r * math.sin(math.radians(turned + 120 * i))) for i in range(3)]
        ds.line([*p, p[0], p[1]], fill=255, width=int(5.5 * s * big), joint="curve")
    star = star.resize((int(80 * s),) * 2, Image.LANCZOS)
    im.paste(blue, (w // 2 - star.size[0] // 2, h // 2 - star.size[1] // 2), star)
    im.save(f"{ASSETS}/flag.png")

    topo = json.load(open(f"{ASSETS}/atlas/package/land-110m.json"))
    sx, sy = topo["transform"]["scale"]
    tx, ty = topo["transform"]["translate"]
    arcs = []
    for arc in topo["arcs"]:
        x = y = 0
        line = []
        for dx, dy in arc:
            x, y = x + dx, y + dy
            line.append((x * sx + tx, y * sy + ty))
        arcs.append(line)
    w, h = 2048, 1024
    im = Image.new("RGB", (w, h), "#2F9BFF")
    d = ImageDraw.Draw(im)
    for g in topo["objects"]["land"]["geometries"]:
        shapes = g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]
        for shape in shapes:
            line = []
            for i in shape[0]:
                part = arcs[i] if i >= 0 else arcs[~i][::-1]
                line += part
            d.polygon([((lon + 180) / 360 * w, (90 - lat) / 180 * h) for lon, lat in line], fill="#35D08A")
    im.save(f"{ASSETS}/globe.png")
