"""What the small games of the feed are made of. Each entry says how large the picture is, how many
frames it has, where the camera stands, and how to build it."""

import math
import random

from kit import *  # noqa: F403
from kit import BLUE, CORAL, GOLD, GREY, INDIGO, MINT, NAVY, ORANGE, PINK, SKY, WHITE, WOOD, YELLOW
from characters import BOTTOM, BROWN, DEEP, TAN, Figure, torso_radius  # noqa: F401
from objects import disc, puffy, star_points

COLORS = [CORAL, "#FFB61E", "#22B573", "#3E7BFA", "#A855F7"]


SHAPE = [1.0]


def zoom(span, far=14):
    """The lens that shows `span` across the picture."""
    return 24 * SHAPE[0] / span * far


def front(span=3.6, height=1.0):
    """A long lens, so that round things stay round. `span` is what fits across the picture."""
    camera((0, -14, height), (0, 0, 0), zoom(span))
    lights()


def above(span=2.4, lean=0.001):
    camera((0, -lean * 14, 14), (0, 0, 0), zoom(span))
    area((-4, 4, 8), 4, 900, "#FFF6EA"), area((4, -3, 7), 5, 500, "#FFFFFF"), area((4, 5, 3), 3, 260, "#C9B4FF")


def lights():
    area((-3.6, -4.6, 5.2), 3.4, 520, "#FFF6EA"), area((1.5, -8.5, 1.5), 5.0, 330, "#FFFFFF")
    area((4.4, -3.2, 1.2), 3.0, 110, "#DCE6FF"), area((3.2, 3.6, 3.4), 2.4, 420, "#C9B4FF")
    area((-4.2, 2.6, 0.8), 2.0, 240, "#8FE3FF")


def still(t):
    pass


# The snake, seen from above. The head looks up in the picture.


def snake_skin():
    return mat("#2FC26B", 0.25, coat=0.6), mat("#B8F06A", 0.3, coat=0.5)


def snakehead():
    green, light = snake_skin()
    root = empty()
    ball(0.86, green, (0, 0, 0), (1, 1.12, 0.7), parent=root, detail=56)
    ball(0.6, green, (0, 0.62, -0.02), (1.05, 0.82, 0.62), parent=root, detail=48)
    ball(0.42, light, (0, -0.35, 0.36), (0.9, 1, 0.55), parent=root)
    for s in (-1, 1):
        ball(0.36, mat(WHITE, 0.15, coat=1), (s * 0.46, 0.34, 0.42), parent=root)
        ball(0.2, mat("#1B1320", 0.05, coat=1), (s * 0.44, 0.47, 0.64), parent=root)
        ball(0.065, mat(WHITE, emit=2), (s * 0.44 - 0.07, 0.5, 0.83), parent=root)
        ball(0.05, mat("#1C7A44"), (s * 0.16, 1.02, 0.28), parent=root)
    mouth = ball(0.5, mat("#7A1424", 0.4), (0, 0.98, 0.12), (1.0, 0.45, 0.55), parent=root)
    tongue = empty((0, 1.15, 0.05), root)
    red = mat("#FF4D6D", 0.3)
    capsule((0, 0, 0), (0, 0.34, 0), 0.055, red, tongue)
    for s in (-1, 1):
        capsule((0, 0.34, 0), (s * 0.13, 0.52, 0), 0.045, red, tongue)

    def pose(t):
        # Closed, then the tongue is out, then the mouth is open.
        k = round(t * 3)
        tongue.scale = (1,) * 3 if k == 1 else (0.001,) * 3
        mouth.scale = (1.0, 0.45, 0.55) if k == 2 else (0.001,) * 3

    return pose


def snakebody():
    green, light = snake_skin()
    ball(0.98, green, scale=(1, 1, 0.72), detail=56)
    ball(0.62, light, (0, 0, 0.36), (0.86, 0.86, 0.6), detail=48)
    return still


def fruit(kind):
    root = empty((0, -0.08, 0))
    turn(root, x=-28)
    leaf, stem = mat("#2FB56A", 0.4), mat("#7A4A26", 0.6)
    if kind == 0:
        ball(0.92, mat("#FF3B4E", 0.18, coat=1), (0, 0, 0), (1.04, 1.0, 0.95), parent=root, detail=64)
        capsule((0, 0, 0.8), (0.1, 0.04, 1.18), 0.07, stem, root)
        ball(0.3, leaf, (0.34, 0.06, 1.06), (1.2, 0.6, 0.24), (0, 28, 20), root)
    elif kind == 1:
        ball(0.9, mat("#FFC21A", 0.28, coat=0.8), (0, 0, 0), (1.14, 0.98, 0.92), (0, 24, 0), root, 64)
        ball(0.22, mat("#FFC21A", 0.28, coat=0.8), (0.96, 0, 0.42), parent=root)
        ball(0.3, leaf, (-0.86, 0, 0.5), (1.2, 0.6, 0.26), (0, -32, 0), root)
    elif kind == 2:
        r = random.Random(5)
        dark = mat("#4B6BFF", 0.25, coat=0.8)
        for x, z in ((0, 0.5), (-0.46, 0.34), (0.46, 0.34), (-0.7, -0.08), (0, 0.02), (0.7, -0.08), (-0.36, -0.42), (0.36, -0.42), (0, -0.8)):
            ball(0.42, dark, (x, r.uniform(-0.12, 0.12) - 0.1, z), parent=root, detail=36)
        capsule((0, 0, 0.8), (0.06, 0, 1.15), 0.06, stem, root)
        ball(0.34, leaf, (0.36, 0, 0.98), (1.2, 0.6, 0.26), (0, 24, 0), root)
    else:
        for s in (-1, 1):
            ball(0.6, mat("#D946EF", 0.2, coat=1), (s * 0.5, 0, -0.34 + 0.12 * s), parent=root, detail=48)
            tube([(s * 0.5, 0, 0.16 + 0.12 * s), (s * 0.36, 0, 0.7), (0.05, 0, 1.12)], 0.05, leaf, parent=root)
        ball(0.32, leaf, (0.34, 0, 1.1), (1.25, 0.6, 0.26), (0, 16, 0), root)
    return still


# Balloons, tiles and other plain things that carry words.


def balloon(i):
    color = COLORS[i]
    lathe(rounded([(0, -1.18)] + [(1.0 * math.sin(a) ** 0.92 if 0 < a < math.pi else 0, 0.12 - 1.18 * math.cos(a) * (1.1 if a < math.pi / 2 else 0.92)) for a in [math.pi * k / 40 for k in range(1, 40)]] + [(0, 1.2)], 0.0001), mat(color, 0.12, coat=1), sharp=80, detail=80)
    lathe([(0, -1.2), (0.09, -1.22), (0.17, -1.38), (0, -1.36)], mat(color, 0.2, coat=1))
    tube([(0, 0, -1.36), (0.05, 0, -1.6), (-0.04, 0, -1.85), (0.03, 0, -2.1)], 0.014, mat(WHITE, 0.8))
    return still


def tile(i):
    """A cushion for a word. The middle is flat, so letters on it are easy to read."""
    color = (COLORS + [WHITE])[i]
    box((3.7, 0.7, 1.7), mat(color, 0.22, coat=0.9), (0, 0, 0), round=0.33, segments=10)
    return still


def coin():
    root = empty()
    cyl(0.92, 0.22, gold(), rot=(90, 0, 0), round=0.07, parent=root)
    for s in (-1, 1):
        torus(0.72, 0.045, mat("#E89B12", 0.3, 0.6), (0, s * 0.11, 0), (90, 0, 0), root)
        slab(star_points(0.5, 0.23), 0.08, mat("#FFE27A", 0.25, 0.4), 0.03, (0, s * 0.11, 0), parent=root)

    def pose(t):
        turn(root, x=8, z=180 * t)

    return pose


def football():
    root = empty()
    ball(1.0, mat(WHITE, 0.35, coat=0.4), parent=root, detail=72)
    dark = mat("#20233F", 0.4)
    g = (1 + math.sqrt(5)) / 2
    points = [(a * x, b * y, 0) for x, y in ((1, g),) for a in (-1, 1) for b in (-1, 1)]
    points = points + [(0, p[0], p[1]) for p in points] + [(p[1], 0, p[0]) for p in points]
    from mathutils import Vector

    for p in points:
        d = Vector(p).normalized()
        side = d.orthogonal().normalized()
        up = d.cross(side)
        ring = []
        for k in range(5):
            a = 2 * math.pi * k / 5
            ring.append((d * 0.945 + (side * math.cos(a) + up * math.sin(a)) * 0.34))
        verts, faces = [tuple(d * 1.006)], []
        rows = 6
        for r in range(1, rows + 1):
            for k in range(5):
                for j in range(6):
                    q = ring[k].lerp(ring[(k + 1) % 5], j / 6)
                    verts.append(tuple((d * 0.945).lerp(q, r / rows).normalized() * 1.006))
        for k in range(30):
            faces.append((0, 1 + k, 1 + (k + 1) % 30))
        for r in range(rows - 1):
            for k in range(30):
                a, b = 1 + r * 30 + k, 1 + r * 30 + (k + 1) % 30
                faces.append((a, a + 30, b + 30, b))
        smooth(mesh(verts, faces, dark, root))
        for k in range(5):
            a = ring[k].normalized()
            out = (ring[k] - d * 0.945).normalized()
            tube([tuple((a + out * s).normalized() * 0.997) for s in (0, 0.14, 0.27)], 0.012, mat("#9AA0B8", 0.6), parent=root)
    tilt = empty()
    root.parent = tilt
    turn(tilt, y=18)

    def pose(t):
        turn(root, x=-120 * t)

    return pose


def bomb():
    ball(0.95, mat("#252A45", 0.2, coat=1), (0, 0, -0.2), detail=64)
    cyl(0.3, 0.24, mat("#454C74", 0.3, 0.5), (0.36, 0, 0.72), (0, 26, 0), round=0.05)
    tube([(0.42, 0, 0.84), (0.6, 0, 1.12), (0.9, 0, 1.2), (1.05, 0, 1.4)], 0.055, mat("#D9B98A", 0.8))
    slab(star_points(0.34, 0.15, 8), 0.12, mat("#FFD84A", emit=1.6), 0.02, (1.08, -0.06, 1.42))
    slab(star_points(0.2, 0.09, 8, 60), 0.16, mat("#FF7A3C", emit=1.6), 0.02, (1.08, -0.1, 1.42))
    for s in (-1, 1):
        ball(0.15, mat(WHITE, 0.2, coat=1), (s * 0.3 - 0.06, -0.86, 0.0), (1, 0.5, 1.2))
        ball(0.075, mat("#15131F", 0.1), (s * 0.28 - 0.06, -0.95, -0.02), (1, 0.5, 1.2))
        capsule((s * 0.12 - 0.06, -0.93, 0.2), (s * 0.46 - 0.06, -0.86, 0.36), 0.045, mat("#15131F"))
    tube([(-0.28, -0.93, -0.42), (-0.06, -0.97, -0.34), (0.16, -0.93, -0.42)], 0.04, mat("#15131F"))
    return still


def slip():
    """A folded ballot paper with a blank front."""
    root = empty()
    turn(root, y=-3)
    box((3.5, 0.08, 1.8), mat("#FFFDF6", 0.7, coat=0), round=0.035, parent=root)
    box((3.5, 0.1, 0.24), mat(BLUE, 0.4), (0, 0, 0.72), round=0.03, parent=root)
    return still


def ballotbox():
    root = empty((0, 0, 0.08))
    turn(root, x=14)
    blue = mat(BLUE, 0.25, coat=0.6)
    box((3.0, 1.5, 1.7), blue, (0, 0, -0.35), round=0.14, parent=root)
    box((3.2, 1.7, 0.26), mat(WHITE), (0, 0, 0.56), round=0.09, parent=root)
    box((2.2, 0.36, 0.05), mat(NAVY), (0, 0, 0.7), round=0.02, parent=root)
    slab(star_points(0.44, 0.2), 0.08, mat(YELLOW), 0.03, (0, -0.76, -0.35), parent=root)
    for s in (-1, 1):
        ball(0.13, mat(WHITE), (s * 1.1, -0.72, -0.35), (1, 0.5, 1), parent=root)
    return still


def podium():
    wood, light = mat("#8E5630", 0.42, coat=0.5), mat("#C98B52", 0.42, coat=0.5)
    box((3.1, 1.0, 1.7), wood, (0, 0, -0.1), round=0.1)
    box((3.4, 1.3, 0.24), light, (0, 0, 0.82), round=0.09)
    box((2.5, 0.1, 1.1), light, (0, -0.5, -0.14), round=0.05)
    box((2.2, 0.12, 0.84), wood, (0, -0.52, -0.14), round=0.04)
    slab(star_points(0.28, 0.13), 0.08, gold(), 0.02, (0, -0.6, -0.14))
    return still


def column():
    """A tall marble column. It is used from both ends of the screen."""
    stone = mat("#F4EDE2", 0.45, coat=0.2)
    line = []
    for k in range(120):
        a = 2 * math.pi * k / 120
        r = 0.62 - 0.045 * (0.5 + 0.5 * math.cos(a * 16))
        line.append((r * math.cos(a), r * math.sin(a)))
    slab(line, 12, stone, 0.0, (0, 0, -4.6), (90, 0, 0), smoothing=True)
    cyl(0.72, 0.16, stone, (0, 0, 1.45), round=0.06)
    lathe([(0, 1.5), (0.66, 1.5), (0.98, 1.86), (0.98, 1.92), (0, 1.92)], stone)
    box((2.2, 2.2, 0.34), stone, (0, 0, 2.08), round=0.07)
    box((2.3, 2.3, 0.1), gold(), (0, 0, 1.92), round=0.03)
    return still


def barrier():
    white, red = mat(WHITE, 0.35), mat("#FF4B4B", 0.35)
    for z in (0.42, -0.22):
        box((3.2, 0.16, 0.44), white, (0, 0, z), round=0.06)
        for k in range(5):
            slab([(-0.16, -0.2), (0.14, -0.2), (0.34, 0.2), (0.04, 0.2)], 0.19, red, 0.01, (-1.3 + k * 0.6, 0, z))
    for s in (-1, 1):
        box((0.2, 0.22, 2.0), mat("#4A5078", 0.4), (s * 1.2, 0.14, -0.2), round=0.05)
        box((0.36, 1.1, 0.14), mat("#4A5078", 0.4), (s * 1.2, 0.1, -1.14), round=0.05)
        ball(0.2, mat("#FFB22E", emit=1.8), (s * 1.2, 0, 0.9))
    return still


def gate():
    """An arch over one lane of the road. The word stands on its board."""
    frame = mat("#5B6CFF", 0.25, coat=0.8)
    for s in (-1, 1):
        cyl(0.13, 3.4, frame, (s * 1.62, 0, -0.35))
        cyl(0.24, 0.16, mat(WHITE), (s * 1.62, 0, -1.98), round=0.05)
    box((3.7, 0.36, 1.35), mat(WHITE, 0.35, coat=0.6), (0, 0, 1.22), round=0.17, segments=8)
    return still


def trophy():
    root = empty((0, 0, -0.1))
    g = gold()
    cup = [(0, -0.42), (0.16, -0.4), (0.2, -0.2), (0.62, 0.12), (0.82, 0.7), (0.86, 1.2), (0.79, 1.2), (0.74, 0.72), (0.54, 0.22), (0, 0.0)]
    lathe(rounded(cup, 0.05), g, parent=root)
    cyl(0.11, 0.5, g, (0, 0, -0.62), parent=root)
    cyl(0.5, 0.14, g, (0, 0, -0.88), round=0.05, parent=root)
    box((1.1, 1.1, 0.42), mat("#4A2F8F", 0.35), (0, 0, -1.15), round=0.08, parent=root)
    for s in (-1, 1):
        tube([(s * 0.78, 0, 1.0), (s * 1.2, 0, 1.0), (s * 1.25, 0, 0.55), (s * 0.95, 0, 0.2), (s * 0.62, 0, 0.12)], 0.085, g, parent=root)
    slab(star_points(0.36, 0.17), 0.12, mat(WHITE, 0.3), 0.03, (0, -0.84, 0.66), (-8, 0, 0), root)

    def pose(t):
        turn(root, x=6, z=16 * wave(t))
        root.location.z = -0.1 + 0.04 * wave(t, 1, 0.25)

    return pose


def crown():
    root = empty((0, 0, -0.35))
    turn(root, x=14)
    n = 60
    outer = []
    for k in range(n * 2):
        a = 2 * math.pi * k / (n * 2)
        outer.append(a)
    verts, faces = [], []
    for k, a in enumerate(outer):
        top = 0.62 + 0.62 * abs(((k / (n * 2) * 5) % 1) - 0.5) * 2
        for z, r in ((0, 0.98), (top, 1.12)):
            verts.append((r * math.sin(a), r * math.cos(a), z))
    m = len(outer)
    for k in range(m):
        faces.append((2 * k, 2 * ((k + 1) % m), 2 * ((k + 1) % m) + 1, 2 * k + 1))
    ob = smooth(mesh(verts, faces, gold(), root))
    s = ob.modifiers.new("solid", "SOLIDIFY")
    s.thickness = 0.12
    torus(1.02, 0.11, gold(), (0, 0, 0.04), parent=root)
    for k in range(5):
        a = 2 * math.pi * k / 5
        ball(0.15, mat((CORAL, SKY, MINT, PINK, YELLOW)[k], 0.1, coat=1), (1.14 * math.sin(a), 1.14 * math.cos(a), 1.32), parent=root)
        a += math.pi
        ball(0.12, mat((SKY, CORAL, YELLOW, MINT, INDIGO)[k], 0.1, coat=1), (1.07 * math.sin(a), 1.07 * math.cos(a), 0.3), (1, 1, 1.2), parent=root)
    return still


# Signs of the thinking games.


def magnifier():
    root = empty((0.12, 0, 0.12))
    turn(root, y=-42, x=6)
    torus(0.92, 0.15, mat("#5B6CFF", 0.25, coat=0.8), (0, 0, 0.35), (90, 0, 0), root)
    cyl(0.86, 0.06, mat("#BFE4FF", 0.05, coat=1, emit=0.35), (0, 0, 0.35), (90, 0, 0), parent=root)
    capsule((0, 0, -0.68), (0, 0, -0.86), 0.12, gold(), root)
    capsule((0, 0, -0.92), (0, 0, -1.75), 0.2, mat(CORAL, 0.3, coat=0.7), root)
    tube([(-0.55, -0.08, 0.62), (-0.36, -0.08, 0.86), (-0.08, -0.08, 0.98)], 0.05, mat(WHITE, emit=0.8), parent=root)
    return still


def puzzle():
    def piece(color, loc, rot):
        """One piece with a knob on two sides."""
        root = empty(loc)
        turn(root, y=rot)
        box((1.0, 0.34, 1.0), mat(color, 0.25, coat=0.7), round=0.1, parent=root)
        cyl(0.22, 0.34, mat(color, 0.25, coat=0.7), (0.62, 0, 0), (90, 0, 0), parent=root)
        cyl(0.22, 0.34, mat(color, 0.25, coat=0.7), (0, 0, 0.62), (90, 0, 0), parent=root)
        return root

    piece(COLORS[3], (-0.62, 0.05, -0.6), 0)
    piece(COLORS[1], (-0.62, 0, 0.62), 90)
    piece(COLORS[0], (0.72, 0, -0.62), -90)
    piece(COLORS[2], (0.92, -0.25, 0.92), 196)
    return still


def cards():
    for i, (x, y, a, c) in enumerate(((-0.62, 0.3, -20, COLORS[3]), (0.05, 0.1, -2, COLORS[0]), (0.72, -0.15, 17, WHITE))):
        root = empty((x, y, -0.05 * abs(i - 1)))
        turn(root, y=a)
        box((1.35, 0.1, 1.95), mat(WHITE, 0.4), round=0.045, parent=root)
        box((1.17, 0.12, 1.77), mat(c, 0.3, coat=0.5), round=0.03, parent=root)
        if i == 2:
            slab(star_points(0.46, 0.21), 0.06, mat("#FFB61E", 0.25, coat=0.6), 0.03, (0, -0.09, 0), parent=root)
        else:
            torus(0.32, 0.07, mat(WHITE, 0.4), (0, -0.07, 0), (90, 0, 0), root)
    return still


def pencil():
    root = empty()
    turn(root, y=40)
    m = [mat("#FFB61E", 0.3, coat=0.6), mat("#F59A0B", 0.3, coat=0.6)]
    line = [(0.27 * math.cos(math.pi / 3 * k), 0.27 * math.sin(math.pi / 3 * k)) for k in range(6)]
    slab(line, 2.0, m[0], 0.02, (0, 0, 0.1), (90, 0, 0), root)
    lathe([(0, -1.62), (0.06, -1.5), (0.27, -0.88), (0, -0.88)], mat("#F3D2A2", 0.7), parent=root, detail=6)
    lathe([(0, -1.68), (0.095, -1.42), (0, -1.42)], mat("#2A2F55", 0.4), parent=root)
    cyl(0.28, 0.24, mat("#C9CEE6", 0.25, 0.7), (0, 0, 1.2), parent=root)
    cyl(0.27, 0.34, mat("#FF7D9C", 0.6), (0, 0, 1.46), round=0.1, parent=root)
    tube([(-1.5, 0.2, -1.05), (-1.15, 0.2, -1.4), (-0.7, 0.2, -1.05), (-0.25, 0.2, -1.4), (0.3, 0.2, -1.2), (0.9, 0.2, -1.42)], 0.07, mat("#5B6CFF", 0.3))
    return still


def letters():
    for i, (x, z, a, c, ch) in enumerate(((0.98, 0.5, 8, COLORS[2], "ח"), (-0.12, 0.62, -7, COLORS[1], "ו"), (-1.1, 0.42, 5, COLORS[3], "ק"), (0.42, -0.62, -5, COLORS[0], "ה"), (-0.68, -0.68, 7, COLORS[4], "?"))):
        root = empty((x, -0.05 * i, z))
        turn(root, y=a, x=4)
        box((1.02, 0.42, 1.02), mat(c, 0.25, coat=0.7), round=0.15, parent=root, segments=8)
        words(ch, 0.74, mat(WHITE, 0.4), 0.08, 0.012, (0, -0.24, 0), parent=root, font="latin" if ch == "?" else "hebrew")
    return still


def tower():
    for i, (x, c, w) in enumerate(((0.0, COLORS[3], 2.5), (0.12, COLORS[2], 2.3), (-0.08, COLORS[1], 2.0), (0.14, COLORS[0], 1.7))):
        box((w, 1.0, 0.62), mat(c, 0.25, coat=0.7), (x, 0, -1.2 + i * 0.64), (0, 0, 6 * (i % 2)), 0.12, segments=6)
    slab(corners([(-0.72, 0), (0.72, 0), (0, 0.62)], 0.06), 1.0, mat("#A855F7", 0.25, coat=0.7), 0.06, (0.08, 0, 1.05))
    return still


def block(i):
    """A storey of the tower, with windows."""
    box((3.7, 1.4, 1.2), mat(COLORS[i], 0.25, coat=0.7), round=0.15, segments=6)
    for k in range(5):
        box((0.42, 0.1, 0.52), mat("#FFF2C4", 0.2, emit=0.5), (-1.36 + k * 0.68, -0.7, 0), round=0.05)
    return still


def snake():
    green, light = snake_skin()
    pts = []
    for k in range(60):
        a = k * 0.21
        r = 1.35 - 0.0125 * k
        pts.append((r * math.cos(a) * 0.98, r * math.sin(a) * 0.42, -1.0 + 0.0165 * k))
    end = pts[-1]
    pts += [(end[0] * 0.8, end[1] - 0.25, end[2] + 0.45), (0.12, -0.5, 0.62), (0.0, -0.55, 0.95)]
    tube(pts, 0.3, green)
    head = empty((0, -0.65, 1.12))
    ball(0.56, green, (0, 0, 0), (1.05, 1.1, 0.88), parent=head, detail=56)
    for s in (-1, 1):
        ball(0.23, mat(WHITE, 0.15, coat=1), (s * 0.26, -0.34, 0.3), parent=head)
        ball(0.125, mat("#1B1320", 0.05, coat=1), (s * 0.25, -0.5, 0.33), parent=head)
        ball(0.04, mat(WHITE, emit=2), (s * 0.25 - 0.04, -0.61, 0.38), parent=head)
    tube([(-0.26, -0.55, -0.1), (0, -0.63, -0.2), (0.26, -0.55, -0.1)], 0.028, mat("#157A3C"), parent=head)
    capsule((0, -0.6, -0.2), (0, -0.78, -0.36), 0.03, mat("#FF4D6D"), head)
    apple = empty((1.12, -0.95, -0.95))
    ball(0.42, mat("#FF3B4E", 0.18, coat=1), parent=apple, detail=48)
    capsule((0, 0, 0.36), (0.05, 0, 0.56), 0.04, mat("#7A4A26"), apple)
    ball(0.15, mat("#2FB56A"), (0.17, 0, 0.5), (1.2, 0.6, 0.25), (0, 28, 0), apple)
    return still


def balloons():
    for x, y, z, i, s in ((-0.72, 0.2, 0.42, 3, 0.62), (0.74, 0.1, 0.3, 1, 0.6), (0.02, -0.3, 0.72, 0, 0.7)):
        root = empty((x, y, z))
        root.scale = (s,) * 3
        ball(1.0, mat(COLORS[i], 0.12, coat=1), scale=(1, 1, 1.16), parent=root, detail=64)
        lathe([(0, -1.12), (0.09, -1.18), (0.17, -1.34), (0, -1.32)], mat(COLORS[i], 0.2, coat=1), parent=root)
        tube([(x, y, z - 1.3 * s), (x * 0.6, 0, -0.9), (0, 0, -1.7)], 0.016, mat(WHITE))
    return still


# The hoopoe, the national bird of Israel, flies between the columns.


def hoopoe():
    root = empty((0.0, 0, -0.1))
    turn(root, y=-8)
    skin, dark, white = mat("#F5A25D", 0.5), mat("#2A2433", 0.4), mat(WHITE, 0.5)
    ball(0.72, skin, (0, 0, 0), (1.25, 0.86, 0.86), (0, -10, 0), root, 56)
    ball(0.5, mat("#FFD2A6", 0.55), (0.12, -0.1, -0.2), (1.2, 0.95, 0.86), parent=root)
    head = empty((0.86, 0, 0.42), root)
    ball(0.45, skin, parent=head, detail=48)
    tube([(0.36, 0, 0), (0.75, 0, -0.04), (1.12, 0, -0.18)], 0.055, dark, parent=head)
    ball(0.12, skin, (0.4, 0, 0), parent=head)
    ball(0.12, mat("#1B1320", 0.05, coat=1), (0.2, -0.36, 0.08), (1, 0.6, 1.1), parent=head)
    ball(0.038, mat(WHITE, emit=2), (0.23, -0.44, 0.13), parent=head)
    ball(0.1, mat("#FF7E7E", 0.6), (0.1, -0.4, -0.13), (1.1, 0.4, 0.7), parent=head)
    crest = empty((-0.05, 0, 0.3), head)
    for k in range(6):
        a = math.radians(28 + k * 23)
        far = 0.78 - 0.045 * abs(k - 2)
        tip = (far * math.cos(a), 0, far * math.sin(a))
        capsule((0.1 * math.cos(a), 0, 0.1 * math.sin(a)), tip, 0.075, skin, crest)
        ball(0.105, dark, tip, parent=crest)
    tail = empty((-0.8, 0, 0.0), root)
    for k in (-1, 0, 1):
        capsule((0, k * 0.1, 0), (-0.85, k * 0.2, 0.12), 0.12, dark, tail)
    box((0.16, 0.66, 0.26), white, (-0.55, 0, 0.08), (0, -8, 0), 0.06, tail)
    wings = []
    for s in (-1, 1):
        wing = empty((0.05, s * 0.42, 0.22), root)
        outline = corners([(-0.62, 0), (-0.62, -1.2), (-0.15, -1.35), (0.3, -0.85), (0.42, 0)], 0.2)
        slab(outline, 0.1, dark, 0.04, parent=wing)
        for y, w in ((0.42, 0.9), (0.76, 0.8), (1.08, 0.6)):
            box((w, 0.14, 0.13), white, (-0.13, 0, -y), round=0.05, parent=wing)
        wings.append((s, wing))

    def pose(t):
        flap = wave(t)
        for s, wing in wings:
            # The shape hangs down from the shoulder. It swings out and up, then down.
            wing.rotation_euler = (math.radians(s * (92 + 52 * flap)), 0, 0)
        root.location.z = -0.1 - 0.09 * flap
        turn(crest, y=-6 * wave(t, 1, 0.2))

    return pose


# People who move with their whole body.


def limb(parent, side, color, shoe, length=0.24):
    hip = empty((side * 0.17, 0, 0.52), parent)
    capsule((0, 0, 0), (0, 0, -length), 0.15, mat(color, 0.65, coat=0), hip)
    knee = empty((0, 0, -length), hip)
    capsule((0, 0, 0), (0, 0, -0.18), 0.135, mat(color, 0.65, coat=0), knee)
    ball(0.17, mat(shoe, 0.35), (0, -0.07, -0.26), (0.95, 1.35, 0.62), parent=knee)
    return hip, knee


def runner():
    f = Figure(TAN, 0.95)
    f.clothes("#FF6B57", 0.7).sleeves("#FF6B57")
    f.mood = "happy"
    legs = [limb(f.root, s, "#3553B8", WHITE) for s in (-1, 1)]
    # A school bag, because we see the back.
    bag = empty((0, 0.42, 0.98), f.body)
    box((0.62, 0.34, 0.7), mat("#4B6BFF", 0.5), round=0.13, parent=bag, segments=6)
    box((0.46, 0.14, 0.3), mat("#6F8BFF", 0.5), (0, 0.19, -0.13), round=0.06, parent=bag)
    slab(star_points(0.11, 0.05), 0.05, mat(YELLOW), 0.01, (0, 0.27, -0.13), parent=bag)
    for s in (-1, 1):
        tube([(s * 0.2, -0.1, 0.32), (s * 0.26, -0.42, 0.24), (s * 0.27, -0.72, 0.0)], 0.05, mat("#3A55D8", 0.6), parent=bag)
    f.hair("#6B3A1E", 0.665, 0.06, 0.06)
    # Curls all over the back of the head.
    r = random.Random(4)
    for i in range(74):
        z = 1 - 2 * (i + 0.5) / 74
        a = i * 2.39996
        x, y = math.sin(a) * math.sqrt(1 - z * z), math.cos(a) * math.sqrt(1 - z * z)
        if y > -0.42 + 0.3 * abs(x) and z > -0.6:
            f.lock(x * 0.6, y * 0.57 + 0.06, z * 0.58 + 0.07, r.uniform(0.15, 0.2))
    # Headphones: two cushions and the bow over the head.
    phones = mat("#FFC933", 0.4)
    tube([(math.sin(a) * 0.79, 0.02, 0.05 + math.cos(a) * 0.79) for a in [k * math.pi / 14 for k in range(-7, 8)]], 0.062, phones, parent=f.face)
    for s in (-1, 1):
        ball(0.24, phones, (s * 0.76, 0.02, -0.02), (0.55, 1, 1.05), parent=f.face)
        ball(0.2, mat("#3553B8", 0.5), (s * 0.68, 0.02, -0.02), (0.6, 1.05, 1.1), parent=f.face)
    turn(f.root, z=180)

    def pose(t):
        # Twelve frames of running, then one in the air.
        jumping = t > 0.9
        k = t * 13 / 12
        swing = wave(k)
        for i, (hip, knee) in enumerate(legs):
            s = swing if i else -swing
            lift = max(0, wave(k, 1, 0.25 if i else 0.75))
            turn(hip, x=-46 * s if not jumping else (-62 if i else 28))
            turn(knee, x=18 + 74 * lift if not jumping else (70 if i else 40))
        for side, arm, _ in f.arms:
            s = -swing if side > 0 else swing
            arm.rotation_euler = (math.radians(-58 * s - 22), math.radians(-side * 14), 0) if not jumping else (math.radians(-70), math.radians(-side * 74), 0)
        f.body.location.z = 0.05 * abs(wave(k, 1, 0.25)) + (0.06 if jumping else 0)
        f.head.location.z = 1.36 + f.body.location.z
        turn(f.body, x=8, z=7 * swing)
        turn(f.head, x=4, z=-3 * swing)
        f.root.location.z = 0.05 * abs(wave(k, 1, 0.1)) + (0.04 if jumping else 0)

    return pose


def keeper():
    f = Figure(BROWN, 1.0)
    f.clothes("#FFB61E", 0.6).sleeves("#FFB61E", "#22264A")
    f.patch(0.1, 0.62, lambda k: -0.11, lambda k: 0.11, "#22264A", 0.02)
    legs = [limb(f.root, s, "#22264A", "#FF5A5A") for s in (-1, 1)]
    for _, _, hand in f.arms:
        ball(0.23, mat("#7CF29A", 0.5), (0, -0.02, -0.02), (1.05, 0.8, 1.1), parent=hand)
        for k in (-1, 1):
            capsule((k * 0.05, -0.05, 0.02), (k * 0.2, -0.16, 0.08), 0.075, mat("#7CF29A", 0.5), hand)
        for k in (-1, 0, 1):
            capsule((k * 0.1, -0.02, -0.12), (k * 0.14, -0.03, -0.27), 0.055, mat("#7CF29A", 0.5), hand)
    f.hair("#1E1512", 0.645, 0.1, 0.12)
    for x in (-0.36, -0.14, 0.1, 0.34):
        f.lock(x, -0.24, 0.5 - abs(x) * 0.2, 0.2, (1.1, 0.9, 0.8))
    f.features("calm", "#1E1512")
    middle = empty((0, 0, 1.1))
    f.root.parent = middle
    f.root.location = (0, 0, -1.1)

    def pose(t):
        # Eight frames of waiting, six of a dive to the right of the picture, two of joy.
        i = round(t * 16)
        waiting, joy = i < 8, i >= 14
        k = 0 if waiting else 1 if joy else ease((i - 7) / 6)
        w = wave(i / 8)
        if waiting:
            turn(middle, y=2.5 * w)
            f.root.location.z = -1.16 + 0.035 * abs(w)
            for side, arm, _ in f.arms:
                arm.rotation_euler = (math.radians(-34), math.radians(-side * (54 + 6 * w)), 0)
            for (hip, knee), s in zip(legs, (-1, 1)):
                turn(hip, x=-24, y=-s * 16), turn(knee, x=34)
            turn(f.head, x=2, z=5 * w)
        elif joy:
            turn(middle, y=0)
            f.root.location.z = -1.0 + 0.1 * (i - 14)
            for side, arm, _ in f.arms:
                arm.rotation_euler = (math.radians(-4), math.radians(-side * (142 - 10 * (i - 14))), 0)
            for (hip, knee), s in zip(legs, (-1, 1)):
                turn(hip, x=-6, y=-s * 14), turn(knee, x=10 + 30 * (i - 14))
            turn(f.head, x=-8, z=0)
        else:
            turn(middle, y=82 * k)
            f.root.location.z = -1.1
            for side, arm, _ in f.arms:
                arm.rotation_euler = (math.radians(-34 + 26 * k), math.radians(-side * (54 + 84 * k)), 0)
            for (hip, knee), s in zip(legs, (-1, 1)):
                turn(hip, x=-10 + 26 * k * s, y=-s * 12), turn(knee, x=20 + 24 * k)
            turn(f.head, x=0, y=-18 * k, z=8 * k)
        for eye, _, closed in f.eyes:
            closed.hide_render = True
        shown = joy or (not waiting and k > 0.3)
        f.open.scale = (0.9, 1, 0.9) if shown else (0.001,) * 3
        f.line.scale = (0.001,) * 3 if shown else (1, 1, 1)

    return pose


def figure_view(span, middle):
    camera((0.0, -14, middle + 0.5), (0, 0, middle), zoom(span))
    area((-4.2, -5.2, 6.0), 3.6, 640, "#FFF3E2", (0, 0, 1.2)), area((2.0, -9.0, 2.6), 5.0, 360, "#FFFFFF", (0, 0, 1.2))
    area((4.0, 3.6, 4.2), 2.6, 560, "#C9B4FF", (0, 0, 1.4)), area((-4.4, 3.0, 2.4), 2.2, 380, "#8FE3FF", (0, 0, 1.2))


FULL = (1.0, 0)
# name: (width, height, frames, camera, builder)
ALL = {
    "snakehead": (256, 256, 3, lambda: above(2.9), snakehead),
    "snakebody": (192, 192, 1, lambda: above(2.1), snakebody),
    **{f"fruit{i}": (256, 256, 1, lambda: front(2.9), lambda i=i: fruit(i)) for i in range(4)},
    **{f"balloon{i}": (320, 480, 1, lambda: balloon_view(), lambda i=i: balloon(i)) for i in range(5)},
    **{f"tile{i}": (640, 320, 1, lambda: front(3.95, 0.6), lambda i=i: tile(i)) for i in range(6)},
    "coin": (192, 192, 12, lambda: front(2.1), coin),
    "football": (256, 256, 12, lambda: front(2.1, 2.0), football),
    "bomb": (320, 320, 1, lambda: front(3.2), bomb),
    "slip": (512, 288, 1, lambda: front(3.8), slip),
    "ballotbox": (640, 480, 1, lambda: front(3.7), ballotbox),
    "podium": (512, 384, 1, lambda: front(3.7, 1.4), podium),
    "column": (320, 960, 1, lambda: column_view(), column),
    "barrier": (448, 384, 1, lambda: front(3.6, 1.6), barrier),
    "gate": (512, 576, 1, lambda: front(3.95, 0.8), gate),
    "trophy": (512, 512, 24, lambda: front(3.2), trophy),
    "crown": (384, 320, 1, lambda: front(3.0, 1.5), crown),
    **{n: (512, 512, 1, lambda: front(3.7, 1.4), f) for n, f in (("magnifier", magnifier), ("puzzle", puzzle), ("cards", cards), ("pencil", pencil), ("letters", letters), ("tower", tower), ("snake", snake), ("balloons", balloons))},
    **{f"block{i}": (640, 240, 1, lambda: front(3.8, 0.6), lambda i=i: block(i)) for i in range(5)},
    "hoopoe": (384, 320, 8, lambda: front(4.3, 0.5), hoopoe),
    "runner": (448, 576, 13, lambda: runner_view(), runner),
    "keeper": (640, 640, 16, lambda: figure_view(4.1, 1.15), keeper),
}  # fmt: skip


def balloon_view():
    camera((0, -14, 0.6), (0, 0, -0.42), zoom(3.0))
    lights()


def column_view():
    camera((0, -40, 0.8), (0, 0, -1.6), zoom(2.6, 40))
    area((-3.6, -5, 3), 4, 900, "#FFF6EA", (0, 0, -1)), area((2, -9, -2), 6, 500, "#FFFFFF", (0, 0, -2)), area((4, 3, 0), 4, 500, "#C9B4FF", (0, 0, -2))


def runner_view():
    camera((0, -13, 3.4), (0, 0, 1.3), zoom(2.68, 13))
    area((-4.2, -5.2, 6.0), 3.6, 640, "#FFF3E2", (0, 0, 1.2)), area((2.0, -9.0, 4.6), 5.0, 360, "#FFFFFF", (0, 0, 1.2))
    area((4.0, 3.6, 4.2), 2.6, 560, "#C9B4FF", (0, 0, 1.4)), area((-4.4, 3.0, 2.4), 2.2, 380, "#8FE3FF", (0, 0, 1.2))
