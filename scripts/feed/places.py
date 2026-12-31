"""Where the stories happen, and a quiet backdrop in the colour of each chapter.

All are upright pictures. The figures stand on the floor in the middle, in front of the camera's
focus, so the middle stays empty and the wall behind it is soft.
"""

import colorsys
import math
import random

from kit import *  # noqa: F403
from kit import ASSETS, CORAL, GOLD, GREY, INDIGO, MINT, NAVY, ORANGE, PINK, SKY, WHITE, WOOD, YELLOW
from objects import cloth, star_points

GREEN = "#2FB56A"


def view(height=2.1, look=1.25, fstop=0.55):
    camera((0, -9.4, height), (0, 0, look), 35, focus=8.2, fstop=fstop)


def sun(energy, color, rot, soft=6):
    import bpy

    data = bpy.data.lights.new("sun", "SUN")
    data.energy, data.color, data.angle = energy, rgb(color), math.radians(soft)
    ob = link(bpy.data.objects.new("sun", data))
    ob.rotation_euler = [math.radians(a) for a in rot]
    return ob


def tree(x, y, size=1.0, color=GREEN):
    root = empty((x, y, 0))
    root.scale = (size,) * 3
    cyl(0.12, 1.3, mat("#8A5A34", 0.8, coat=0), (0, 0, 0.65), parent=root, top=0.09)
    r = random.Random(int(x * 10 + y))
    for i in range(9):
        a = i * 2.4
        ball(r.uniform(0.38, 0.56), mat(color, 0.85, coat=0), (0.48 * math.cos(a) * (i > 0), 0.4 * math.sin(a) * (i > 0), 1.7 + r.uniform(-0.25, 0.55)), parent=root, detail=28)


def bush(x, y, size=1.0):
    for i in range(4):
        ball(0.34 * size, mat("#2AA35E", 0.85, coat=0), (x + (i - 1.5) * 0.32 * size, y + 0.1 * (i % 2), 0.2 * size), parent=None, detail=28)


def cloud(x, y, z, size=1.0):
    for dx, dz, r in ((0, 0, 0.6), (0.7, -0.05, 0.45), (-0.7, -0.08, 0.42), (0.3, 0.28, 0.45), (-0.3, 0.2, 0.42)):
        ball(r * size, mat(WHITE, 1, coat=0, emit=0.5), (x + dx * size, y, z + dz * size), (1.2, 0.7, 0.8), detail=28)


def facade(x, width, height, color, y=4.2, roof=None, awning=None, shift=0):
    box((width, 1.6, height), mat(color, 0.75, coat=0), (x, y, height / 2), round=0.05)
    box((width + 0.12, 1.7, 0.16), mat(WHITE, 0.7, coat=0), (x, y, height), round=0.04)
    cols = max(2, int(width / 0.75))
    floors = int((height - 1.5) / 0.95)
    lit = mat("#FFE7A3", 0.3, emit=0.7)
    pane = mat("#86C5FF", 0.15, coat=0.8)
    for f in range(floors):
        for c in range(cols):
            wx = x - width / 2 + (c + 0.5) * width / cols
            wz = 1.95 + f * 0.95
            box((0.44, 0.1, 0.6), mat(WHITE, 0.6), (wx, y - 0.8, wz), round=0.03)
            box((0.34, 0.12, 0.5), lit if (f * 3 + c + shift) % 5 == 0 else pane, (wx, y - 0.82, wz), round=0.02)
            if (f + c + shift) % 3 == 0:
                box((0.5, 0.2, 0.12), mat("#B5673C", 0.8, coat=0), (wx, y - 0.9, wz - 0.36), round=0.03)
                for k in range(3):
                    ball(0.08, mat((CORAL, PINK, YELLOW)[(k + c) % 3], 0.7), (wx - 0.14 + 0.14 * k, y - 0.94, wz - 0.27), detail=16)
    box((width * 0.8, 0.1, 1.0), mat("#2C3158", 0.2, coat=0.8), (x, y - 0.8, 0.72), round=0.03)
    if awning:
        n = max(4, int(width / 0.28))
        for k in range(n):
            w = width * 0.9 / n
            box((w * 0.98, 0.62, 0.05), mat(awning if k % 2 else WHITE, 0.7, coat=0), (x - width * 0.45 + (k + 0.5) * w, y - 1.05, 1.38), (24, 0, 0), 0.02)


def street():
    sky("#7CC4FF", "#FFF0DC", 0.95)
    sun(3.6, "#FFF1D6", (48, -14, 32))
    box((30, 40, 0.2), mat("#D9CFC3", 0.9, coat=0), (0, 6, -0.1), round=0)
    for i in range(-6, 7):
        for j in range(10):
            box((1.12, 1.12, 0.05), mat("#E9DFD2" if (i + j) % 2 else "#DDD1C2", 0.9, coat=0), (i * 1.16, -8 + j * 1.16, 0.0), round=0.03)
    facade(-5.0, 2.6, 5.4, "#FF9B85", awning=CORAL, shift=1)
    facade(-2.35, 2.5, 6.6, "#FFD98A", awning=MINT, shift=2)
    facade(0.3, 2.6, 5.0, "#A9DDFF", awning=INDIGO)
    facade(2.95, 2.5, 6.9, "#F7B7D2", awning=ORANGE, shift=3)
    facade(5.6, 2.6, 5.7, "#B9E7C6", awning=SKY, shift=4)
    for x, y, s in ((-2.75, 1.6, 1.15), (2.85, 1.9, 1.2)):
        tree(x, y, s)
        cyl(0.55, 0.3, mat("#C98A5A", 0.8, coat=0), (x, y, 0.12))
    for x in (-1.75, 1.8):
        lamp(x, 2.9)
    bush(-1.9, 3.0), bush(1.4, 3.05)
    cloud(-2.4, 12, 8.6, 1.1), cloud(2.6, 13, 9.8, 1.3)
    bench(2.2, 0.75, -18)
    view()


def lamp(x, y):
    dark = mat(NAVY, 0.4)
    cyl(0.05, 3.0, dark, (x, y, 1.5))
    cyl(0.14, 0.2, dark, (x, y, 0.1))
    ball(0.2, mat("#FFF0C0", emit=2.5), (x, y, 3.1))
    cyl(0.16, 0.08, dark, (x, y, 3.3), top=0.05)


def bench(x, y, turned=0):
    root = empty((x, y, 0))
    turn(root, z=turned)
    for k in range(3):
        box((1.3, 0.12, 0.06), mat(WOOD, 0.6), (0, -0.14 + k * 0.15, 0.45), round=0.02, parent=root)
        if k < 2:
            box((1.3, 0.06, 0.13), mat(WOOD, 0.6), (0, 0.27, 0.66 + k * 0.18), round=0.02, parent=root)
    for sx in (-0.5, 0.5):
        box((0.07, 0.5, 0.44), mat(NAVY, 0.4), (sx, 0, 0.22), round=0.02, parent=root)
        box((0.07, 0.07, 0.9), mat(NAVY, 0.4), (sx, 0.27, 0.45), round=0.02, parent=root)


def square():
    sky("#5A7BFF", "#FFC49A", 0.95)
    sun(3.4, "#FFD0A0", (62, 8, -38))
    box((40, 50, 0.2), mat("#E5C9B4", 0.9, coat=0), (0, 10, -0.1), round=0)
    for r in range(1, 9):
        torus(r * 1.25, 0.035, mat("#C79F8A", 0.9, coat=0), (0, 4.4, 0.0))
    stone = mat("#F6E3D0", 0.8, coat=0)
    cyl(1.55, 0.42, stone, (0, 4.4, 0.21), round=0.08)
    cyl(1.36, 0.1, mat("#5EC4FF", 0.05, coat=1), (0, 4.4, 0.42))
    cyl(0.2, 1.2, stone, (0, 4.4, 0.9), top=0.13)
    cyl(0.7, 0.14, stone, (0, 4.4, 1.35), round=0.05)
    cyl(0.1, 0.6, stone, (0, 4.4, 1.7))
    for i in range(10):
        a = i * math.pi / 5
        pts = [(0.1 * math.cos(a), 4.4 + 0.1 * math.sin(a), 2.0), (0.42 * math.cos(a), 4.4 + 0.42 * math.sin(a), 2.35), (0.8 * math.cos(a), 4.4 + 0.8 * math.sin(a), 1.7), (1.0 * math.cos(a), 4.4 + 1.0 * math.sin(a), 0.5)]
        tube(pts, 0.035, mat("#C9EEFF", 0.05, coat=1, emit=0.35))
    for x, w, h, c in ((-6.4, 2.6, 5.0, "#E98C7B"), (-4.1, 2.0, 6.4, "#F4C27A"), (4.0, 2.2, 6.0, "#D98AB5"), (6.4, 2.6, 5.2, "#8FB5F2")):
        facade(x, w, h, c, y=9.5, awning=WHITE if x < 0 else CORAL, shift=int(x))
    # A town hall with a clock tower.
    hall = mat("#F9E2C2", 0.75, coat=0)
    box((4.6, 1.6, 3.3), hall, (0, 11, 1.65), round=0.05)
    box((1.3, 1.5, 6.4), hall, (0, 10.8, 3.2), round=0.05)
    slab(corners([(-0.9, 0), (0.9, 0), (0, 1.5)], 0.05), 1.7, mat(CORAL, 0.6), 0.04, (0, 10.8, 6.4))
    cyl(0.44, 0.1, mat(WHITE, emit=0.5), (0, 10.0, 5.5), (90, 0, 0))
    capsule((0, 9.9, 5.5), (0, 9.9, 5.78), 0.03, mat(NAVY))
    capsule((0, 9.9, 5.5), (0.2, 9.9, 5.4), 0.03, mat(NAVY))
    for i in range(7):
        x = -1.95 + 0.65 * i
        if abs(x) > 0.5:
            cyl(0.11, 2.0, mat(WHITE, 0.7), (x, 10.1, 1.1))
            box((0.34, 0.1, 0.6), mat("#FFE7A3", emit=1), (x, 10.2, 2.7), round=0.03)
    for x, y, s in ((-2.9, 2.2, 1.15), (3.0, 2.4, 1.2), (-3.4, 5.6, 1.3), (3.5, 5.9, 1.3)):
        tree(x, y, s, "#3FB877")
    lamp(-1.95, 3.0), lamp(2.0, 3.0)
    for s in (-1, 1):
        for k in range(9):
            t = k / 8
            x, y = s * 1.97 - s * t * 0.01, 3.0
            z = 3.4 + 0.0 * t
        line = [(s * 1.98, 3.0, 3.35), (s * 3.4, 3.2, 3.0), (s * 4.8, 3.4, 3.6)]
        tube(line, 0.012, mat(NAVY))
    flags = 13
    line = []
    for k in range(flags):
        t = k / (flags - 1)
        x = -1.95 + 3.95 * t
        z = 3.32 - 0.55 * math.sin(math.pi * t)
        line.append((x, 3.0, z))
        if 0 < k < flags - 1:
            c = ("#2F6BFF", WHITE)[k % 2]
            slab([(-0.12, 0), (0.12, 0), (0, -0.28)], 0.015, mat(c, 0.7), 0.004, (x, 3.0, z))
    tube(line, 0.012, mat(NAVY))
    cloud(-3.2, 22, 13.5, 1.6), cloud(3.4, 24, 11.6, 1.7)
    view()


def court():
    sky("#FFE9CC", "#5A3A2A", 0.42)
    dark, mid, light = mat("#6A3D22", 0.45, coat=0.4), mat("#8E5630", 0.45, coat=0.4), mat("#B57743", 0.45, coat=0.4)
    box((14, 14, 0.1), mat("#5C2E1E", 0.35, coat=0.5), (0, 0, -0.06), round=0)
    box((2.7, 9, 0.04), mat("#A32638", 0.9, coat=0), (0, -2, 0.0), round=0.01)
    for x in (-1.28, 1.28):
        box((0.08, 9, 0.05), gold(), (x, -2, 0.0), round=0.01)
    box((14, 0.3, 9), mid, (0, 5, 4.4), round=0)
    for i in range(-4, 5):
        box((1.12, 0.12, 2.4), light, (i * 1.32, 4.82, 1.5), round=0.05)
        box((1.12, 0.12, 3.6), light, (i * 1.32, 4.82, 5.0), round=0.05)
        box((0.86, 0.14, 2.1), mid, (i * 1.32, 4.79, 1.5), round=0.05)
        box((0.86, 0.14, 3.3), mid, (i * 1.32, 4.79, 5.0), round=0.05)
    box((14, 0.3, 0.2), dark, (0, 4.75, 2.92), round=0.04)
    # The bench of the judge.
    box((4.6, 1.2, 1.5), dark, (0, 3.2, 0.75), round=0.05)
    box((5.0, 1.5, 0.14), light, (0, 3.1, 1.56), round=0.05)
    for i in range(5):
        box((0.72, 0.1, 1.0), mid, (-1.72 + i * 0.86, 2.58, 0.74), round=0.04)
    box((1.3, 0.35, 2.2), mat("#8C1F2F", 0.55), (0, 4.4, 2.6), round=0.16)
    # Scales of justice on the wall.
    g = gold()
    root = empty((0, 4.6, 5.0))
    root.scale = (1.15,) * 3
    cyl(0.95, 0.08, mat("#5A331C", 0.4, coat=0.5), (0, 0.05, 0), (90, 0, 0), parent=root)
    torus(0.95, 0.06, g, (0, 0, 0), (90, 0, 0), root)
    capsule((0, -0.05, -0.55), (0, -0.05, 0.5), 0.045, g, root)
    capsule((-0.55, -0.05, 0.36), (0.55, -0.05, 0.36), 0.035, g, root)
    box((0.5, 0.08, 0.08), g, (0, -0.05, -0.58), parent=root, round=0.03)
    for s in (-1, 1):
        for d in (-0.16, 0.16):
            capsule((s * 0.55, -0.05, 0.36), (s * 0.55 + d, -0.05, -0.1), 0.012, g, root)
        slab([(-0.2, 0), (0.2, 0), (0.12, -0.12), (-0.12, -0.12)], 0.08, g, 0.02, (s * 0.55, -0.05, -0.1), parent=root)
    for s in (-1, 1):
        cyl(0.36, 8.6, mat("#EBDCC6", 0.5), (s * 3.1, 4.1, 4.3))
        cyl(0.48, 0.3, mat("#DCC8AC", 0.5), (s * 3.1, 4.1, 0.15), round=0.06)
        torus(0.38, 0.07, g, (s * 3.1, 4.1, 0.4))
    pole = empty((-2.35, 2.9, 0))
    cyl(0.035, 3.6, g, (0, 0, 1.8), parent=pole)
    cloth(pole, (0.03, 0, 2.95), 1.05, 0.74, 0.09)(0.3)
    # Rails on both sides.
    for s in (-1, 1):
        box((1.5, 0.12, 0.12), light, (s * 2.35, 0.9, 1.0), round=0.04)
        for k in range(5):
            cyl(0.045, 0.95, light, (s * (1.75 + k * 0.3), 0.9, 0.5), top=0.03)
    area((-3.5, -4, 7), 3, 900, "#FFE2B8", (0, 2, 1.5))
    area((3.5, -2, 6), 3, 420, "#FFF1DC", (0, 4, 3))
    area((0, 3.4, 7.4), 1.6, 260, "#FFD89A", (0, 4.8, 4.6))
    view()


def parliament():
    sky("#FFF6E8", "#6B7BB8", 0.5)
    stone, beige = mat("#EFE4D2", 0.7, coat=0), mat("#DCCDB6", 0.7, coat=0)
    box((16, 16, 0.1), mat("#2B4C8C", 0.9, coat=0), (0, 0, -0.06), round=0)
    box((16, 0.4, 10), beige, (0, 6.6, 5), round=0)
    r = random.Random(8)
    x = -6.0
    while x < 6:
        w = r.uniform(0.7, 1.5)
        z = 0.2
        while z < 9:
            h = r.uniform(0.7, 1.7)
            box((w - 0.05, r.uniform(0.25, 0.5), h - 0.05), stone, (x + w / 2, 6.35, z + h / 2), round=0.05)
            z += h
        x += w
    frame = empty((0, 5.95, 5.1))
    box((1.35, 0.12, 1.75), mat(NAVY, 0.4), parent=frame, round=0.05)
    menorah(frame)
    wood, desk = mat("#9A5F36", 0.45, coat=0.4), mat("#C78A52", 0.45, coat=0.4)
    seat = mat("#2F6BD8", 0.7)
    for row in range(3):
        rad = 3.3 + row * 1.15
        base = 0.0 + row * 0.42
        n = 9 + row * 2
        for i in range(n):
            a = math.radians(-78 + 156 * i / (n - 1))
            if row == 0 and abs(a) < 0.16:
                continue
            px, py = rad * math.sin(a), 0.6 + rad * math.cos(a) * 0.92
            root = empty((px, py, base))
            turn(root, z=-math.degrees(a))
            box((0.98, 0.46, 0.9), wood, (0, 0, 0.45 - base / 2), round=0.03, parent=root)
            box((1.02, 0.56, 0.07), desk, (0, 0, 0.92), round=0.03, parent=root)
            box((0.6, 0.16, 0.75), seat, (0, 0.55, 1.0), round=0.07, parent=root)
            if (i + row) % 2 == 0:
                box((0.3, 0.02, 0.22), mat(WHITE), (0, -0.05, 0.97), (0, 0, 0), 0.005, root)
            capsule((0.25, 0, 0.95), (0.25, -0.08, 1.14), 0.012, mat(NAVY), root)
    for s in (-1, 1):
        pole = empty((s * 1.55 - (0.45 if s < 0 else 0.0), 5.6, 0))
        cyl(0.04, 4.6, gold(), (0, 0, 2.3), parent=pole)
        cloth(pole, (0.03, 0, 4.05), 1.1, 0.78, 0.09)(0.25 if s > 0 else 0.6)
    for i in range(5):
        cyl(0.36, 0.08, mat("#FFF3D8", emit=3), (-3 + i * 1.5, 3.4, 8.2), round=0.02)
    area((-3, -4, 7.5), 3.5, 1000, "#FFF0D8", (0, 3, 1))
    area((3.2, 0, 7), 3, 520, "#FFFFFF", (0, 6, 3))
    view(2.3, 1.35)


def menorah(parent):
    g = gold()
    capsule((0, -0.1, -0.55), (0, -0.1, 0.5), 0.035, g, parent)
    for r in (0.16, 0.32, 0.48):
        pts = [(-r, -0.1, 0.5)] + [(-r * math.cos(a), -0.1, 0.15 - r * math.sin(a) + 0.1) for a in [math.pi * k / 10 for k in range(11)]] + [(r, -0.1, 0.5)]
        tube(pts, 0.032, g, parent=parent)
    for i in range(7):
        x = -0.48 + 0.16 * i
        ball(0.042, g, (x, -0.1, 0.53), parent=parent, detail=16)
    box((0.42, 0.08, 0.08), g, (0, -0.1, -0.56), parent=parent, round=0.02)


def school():
    sky("#FFFFFF", "#D8B98C", 0.55)
    box((14, 16, 0.1), mat("#D9A066", 0.5, coat=0.3), (0, 0, -0.06), round=0)
    for i in range(-8, 9):
        box((0.02, 16, 0.012), mat("#B97F48", 0.6), (i * 0.55, 0, 0.0), round=0)
    wall = mat("#FFE8B8", 0.85, coat=0)
    box((14, 0.3, 9), wall, (0, 5, 4.4), round=0)
    box((14, 0.36, 1.1), mat("#7CC8B0", 0.8, coat=0), (0, 4.98, 0.55), round=0.02)
    box((14, 0.4, 0.1), mat(WHITE), (0, 4.96, 1.12), round=0.02)
    # The board.
    box((4.5, 0.14, 2.5), mat(WOOD, 0.5), (0, 4.8, 2.95), round=0.05)
    box((4.2, 0.16, 2.2), mat("#1F6B52", 0.85, coat=0), (0, 4.78, 2.95), round=0.03)
    chalk = mat("#F4FFF8", 0.9, coat=0, emit=0.25)
    words("דמוקרטיה"[::-1], 0.56, chalk, 0.02, 0.004, (0.55, 4.66, 3.6), font="hebrew")
    for k in range(3):
        capsule((-0.5, 4.67, 3.0 - k * 0.3), (1.5 - 0.35 * (k % 2) + 0.2, 4.67, 3.0 - k * 0.3), 0.016, chalk)
    slab(star_points(0.3, 0.13), 0.02, mat(YELLOW, 0.8, emit=0.3), 0.004, (-1.45, 4.66, 3.45))
    tube([(-1.75, 4.67, 2.6), (-1.4, 4.67, 2.35), (-1.05, 4.67, 2.75)], 0.022, chalk, smoothing=False)
    torus(0.42, 0.018, chalk, (-1.4, 4.67, 2.55), (90, 0, 0))
    box((4.3, 0.28, 0.08), mat(WOOD, 0.5), (0, 4.68, 1.72), round=0.02)
    for k, c in enumerate((WHITE, YELLOW, PINK)):
        capsule((0.6 + k * 0.28, 4.6, 1.8), (0.78 + k * 0.28, 4.6, 1.8), 0.03, mat(c, 0.9))
    # A clock, a flag and pictures of pupils above the board.
    cyl(0.4, 0.1, mat(CORAL), (0, 4.8, 5.1), (90, 0, 0), round=0.03)
    cyl(0.33, 0.12, mat(WHITE), (0, 4.78, 5.1), (90, 0, 0), round=0.02)
    capsule((0, 4.68, 5.1), (0, 4.68, 5.32), 0.02, mat(NAVY)), capsule((0, 4.68, 5.1), (0.15, 4.68, 5.05), 0.02, mat(NAVY))
    for k in range(5):
        x = -2.9 + k * 0.62
        if abs(x) > 0.5:
            box((0.5, 0.03, 0.62), mat((SKY, PINK, YELLOW, MINT, ORANGE)[k], 0.8), (x, 4.82, 5.0 + 0.05 * (k % 2)), (0, (k % 3 - 1) * 5, 0), 0.01)
            ball(0.12, mat(WHITE, 0.8), (x, 4.8, 5.05), (1, 0.1, 1), detail=20)
    for k in range(4):
        x = 0.95 + k * 0.62
        box((0.5, 0.03, 0.62), mat((ORANGE, MINT, SKY, PINK)[k], 0.8), (x, 4.82, 5.0 + 0.05 * (k % 2)), (0, (k % 3 - 1) * 5, 0), 0.01)
        slab(star_points(0.15, 0.07), 0.02, mat(WHITE), 0.004, (x, 4.79, 5.02))
    # Desks at both sides, a shelf with books, and a plant.
    for s in (-1, 1):
        for row, y in enumerate((0.7, 2.7)):
            desk(s * (2.15 + 0.1 * row), y, -s * 6)
    shelf = empty((-2.95, 4.3, 0))
    for z in (0.05, 0.75, 1.45):
        box((1.2, 0.5, 0.07), mat(WOOD, 0.6), (0, 0, z), round=0.02, parent=shelf)
        if z < 1.4:
            r = random.Random(int(z * 100))
            x = -0.52
            while x < 0.5:
                w, h = r.uniform(0.07, 0.13), r.uniform(0.4, 0.58)
                box((w, 0.34, h), mat(r.choice((CORAL, INDIGO, MINT, YELLOW, PINK, SKY)), 0.7), (x + w / 2, 0, z + 0.04 + h / 2), round=0.012, parent=shelf)
                x += w + 0.01
    ball(0.3, mat(SKY, 0.3), (0, 0, 1.92), parent=shelf)
    torus(0.33, 0.02, gold(), (0, 0, 1.92), (70, 0, 20), shelf)
    plant(2.95, 4.2)
    area((-5, -1, 5.5), 4.5, 1100, "#FFF4DC", (0, 3, 1.5))
    area((3, -5, 6), 3, 480, "#EAF3FF", (0, 2, 1.5))
    view()


def desk(x, y, turned):
    root = empty((x, y, 0))
    turn(root, z=turned)
    box((1.35, 0.72, 0.08), mat("#EFC48E", 0.45, coat=0.4), (0, 0, 0.92), round=0.03, parent=root)
    for sx in (-0.58, 0.58):
        for sy in (-0.28, 0.28):
            cyl(0.035, 0.9, mat(GREY, 0.4, 0.5), (sx, sy, 0.45), parent=root)
    box((0.4, 0.3, 0.05), mat(INDIGO, 0.6), (-0.25, 0, 0.98), (0, 0, 12), 0.015, root)
    box((0.36, 0.27, 0.05), mat(CORAL, 0.6), (-0.22, 0, 1.03), (0, 0, -8), 0.015, root)
    cyl(0.08, 0.2, mat(MINT), (0.4, 0.1, 1.05), parent=root)
    for k in range(3):
        capsule((0.38 + 0.03 * k, 0.1, 1.1), (0.34 + 0.07 * k, 0.1, 1.34), 0.015, mat((YELLOW, CORAL, SKY)[k]), root)


def plant(x, y, size=1.0):
    root = empty((x, y, 0))
    root.scale = (size,) * 3
    cyl(0.28, 0.5, mat("#E07B4F", 0.7), (0, 0, 0.25), top=0.36, parent=root)
    for i in range(11):
        a, lean = i * 2.4, 0.22 + 0.035 * i
        tip = (lean * math.cos(a) * 1.7, lean * math.sin(a) * 1.7, 1.55 - 0.055 * i)
        leaf = ball(0.2, mat("#2FA866" if i % 2 else "#3CC47A", 0.55), tip, (0.55, 0.16, 1.7), (math.degrees(-lean * math.sin(a)) * 1.2, math.degrees(lean * math.cos(a)) * 1.2, math.degrees(a)), root, 24)
        tube([(0, 0, 0.45), (tip[0] * 0.4, tip[1] * 0.4, 0.95), tip], 0.02, mat("#2FA866"), parent=root)


def home():
    sky("#FFF6EA", "#C98E6A", 0.5)
    box((14, 16, 0.1), mat("#C98F5C", 0.45, coat=0.4), (0, 0, -0.06), round=0)
    for i in range(-10, 11):
        box((0.02, 16, 0.012), mat("#A9713F", 0.6), (i * 0.46, 0, 0.0), round=0)
    box((14, 0.3, 9), mat("#8FD0C6", 0.85, coat=0), (0, 5, 4.4), round=0)
    box((14, 0.4, 0.24), mat(WHITE, 0.6), (0, 4.9, 0.12), round=0.03)
    cyl(2.3, 0.05, mat("#FFF1DE", 0.95, coat=0), (0, 0.2, 0.0), round=0.02)
    for r, c in ((2.05, CORAL), (1.7, YELLOW), (1.3, SKY)):
        torus(r, 0.05, mat(c, 0.95, coat=0), (0, 0.2, 0.02), scale=(1, 1, 0.4))
    # A sofa.
    s = mat("#F2705E", 0.85, coat=0)
    box((3.6, 1.2, 0.6), s, (0, 3.6, 0.5), round=0.16)
    box((3.6, 0.45, 1.35), s, (0, 4.15, 0.95), round=0.2)
    for x in (-1.85, 1.85):
        box((0.45, 1.25, 0.95), s, (x, 3.6, 0.6), round=0.18)
    for x in (-0.82, 0.82):
        box((1.55, 1.05, 0.28), mat("#FF8A76", 0.85, coat=0), (x, 3.45, 0.88), round=0.12)
    for x, c, a in ((-1.25, YELLOW, 14), (1.2, INDIGO, -12)):
        box((0.62, 0.22, 0.6), mat(c, 0.85, coat=0), (x, 3.75, 1.26), (-12, a, 0), 0.1)
    # The window.
    box((2.0, 0.12, 2.3), mat(WHITE, 0.5), (-1.55, 4.82, 4.0), round=0.05)
    box((1.8, 0.14, 2.1), mat("#A8DCFF", 0.4, emit=1.3), (-1.55, 4.8, 4.0), round=0.03)
    for g in ((0.07, 2.1), (1.8, 0.07)):
        box((g[0], 0.18, g[1]), mat(WHITE, 0.5), (-1.55, 4.78, 4.0), round=0.02)
    for sx in (-2.7, -0.4):
        for k in range(4):
            cyl(0.11, 2.8, mat("#FFD27A", 0.9, coat=0), (sx + (k - 1.5) * 0.14, 4.62, 3.9))
    capsule((-3.1, 4.6, 5.36), (0.0, 4.6, 5.36), 0.045, mat(WOOD))
    # Pictures.
    for x, z, w, h, c in ((1.0, 4.3, 0.95, 1.2, INDIGO), (2.1, 4.65, 0.75, 0.75, YELLOW), (2.1, 3.7, 0.75, 0.85, PINK)):
        box((w, 0.1, h), mat(WOOD, 0.5), (x, 4.82, z), round=0.03)
        box((w - 0.14, 0.12, h - 0.14), mat(WHITE), (x, 4.8, z), round=0.02)
        ball(min(w, h) * 0.26, mat(c), (x, 4.75, z), (1, 0.15, 1))
    # A lamp and a plant.
    cyl(0.28, 0.06, mat(NAVY), (2.75, 3.7, 0.03)), cyl(0.035, 2.6, mat(NAVY), (2.75, 3.7, 1.3))
    lathe([(0.24, 2.95), (0.46, 2.42), (0.44, 2.42), (0.22, 2.95)], mat("#FFE3A8", emit=1.6), (2.75, 3.7, 0))
    plant(-2.75, 3.4, 1.2)
    # A small table with books and a cup.
    cyl(0.48, 0.07, mat(WOOD, 0.45, coat=0.4), (2.25, 1.15, 0.72)), cyl(0.05, 0.7, mat(WOOD), (2.25, 1.15, 0.36)), cyl(0.28, 0.05, mat(WOOD), (2.25, 1.15, 0.03))
    box((0.42, 0.3, 0.07), mat(MINT), (2.2, 1.15, 0.8), (0, 0, 20), 0.02), box((0.38, 0.28, 0.07), mat(CORAL), (2.2, 1.15, 0.87), (0, 0, 5), 0.02)
    cyl(0.07, 0.14, mat(WHITE), (2.52, 1.0, 0.83))
    area((-4, -3, 6.5), 3.5, 900, "#FFF0D8", (0, 3, 1.5))
    area((3.6, -4, 5), 3, 420, "#FFE0C2", (0, 2, 1.5))
    view()


def tone(hue, saturation, light):
    r, g, b = colorsys.hls_to_rgb((hue % 360) / 360, light, saturation)
    return "#%02X%02X%02X" % tuple(round(c * 255) for c in (r, g, b))


def backdrop(hue, seed):
    """Big soft shapes around an empty middle, dark enough for white words."""
    sky(tone(hue + 20, 0.75, 0.66), tone(hue - 25, 0.75, 0.3), 0.75)
    base = mat(tone(hue, 0.72, 0.36), 0.7, coat=0)
    box((30, 0.3, 40), base, (0, 6, 0), round=0)
    r = random.Random(seed)
    tints = [tone(hue, 0.78, 0.52), tone(hue + 26, 0.82, 0.58), tone(hue - 28, 0.78, 0.5), tone(hue + 8, 0.76, 0.42)]
    spots = [(-2.35, 3.9), (2.45, 4.6), (2.75, 1.2), (-2.75, 0.4), (-2.2, -2.9), (2.3, -2.6), (0.2, 5.3), (0.1, -4.2)]
    for i, (x, z) in enumerate(spots):
        x, z = x + r.uniform(-0.3, 0.3), z + r.uniform(-0.4, 0.4)
        size = r.uniform(0.75, 1.35)
        m = mat(tints[i % 4], 0.3 if i % 3 else 0.5, coat=0.5)
        y = r.uniform(1.5, 4.5)
        rot = (r.uniform(0, 180), r.uniform(0, 180), r.uniform(0, 180))
        kind = (i + seed) % 5
        if kind == 0:
            ball(size, m, (x, y, z), detail=64)
        elif kind == 1:
            torus(size * 0.8, size * 0.32, m, (x, y, z), rot)
        elif kind == 2:
            capsule((x - size * 0.7, y, z - size * 0.5), (x + size * 0.7, y + 0.6, z + size * 0.5), size * 0.42, m)
        elif kind == 3:
            box((size * 1.5,) * 3, m, (x, y, z), rot, size * 0.35, segments=8)
        else:
            cyl(size * 0.8, size * 0.7, m, (x, y, z), rot, round=size * 0.22)
    for i in range(10):
        ball(r.uniform(0.07, 0.2), mat(tints[1], 0.3, coat=0.6, emit=0.15), (r.choice((-1, 1)) * r.uniform(1.6, 3.1), r.uniform(-1, 3), r.uniform(-4, 5.5)), detail=32)
    area((-4.5, -5, 7), 5, 1100, tone(hue + 15, 0.5, 0.86), (0, 3, 0))
    area((5, -1, -4), 4, 420, tone(hue + 60, 0.8, 0.6), (0, 3, 0))
    area((5, 2, 6), 3, 380, tone(hue - 50, 0.8, 0.65), (0, 4, 1))
    camera((0, -11, 0.4), (0, 3, 0.6), 34, focus=13.4, fstop=0.42)


# Where the games are played.


def stadium():
    sky("#1B2A6B", "#7FA8FF", 0.6)
    for k in range(16):
        box((40, 1.5, 0.1), mat("#35B45C" if k % 2 else "#2AA251", 0.95, coat=0), (0, -8 + k * 1.5, -0.05), round=0)
    line = mat(WHITE, 0.9, coat=0)
    for x in (-3.0, 3.0):
        box((0.09, 5.0, 0.02), line, (x, 3.0, 0.01), round=0)
    box((6.09, 0.09, 0.02), line, (0, 0.5, 0.01), round=0)
    box((14, 0.1, 0.02), line, (0, 5.5, 0.01), round=0)
    cyl(0.12, 0.02, line, (0, -3.6, 0.01))
    # The goal.
    post = mat(WHITE, 0.3, coat=0.8)
    for x in (-2.35, 2.35):
        cyl(0.085, 3.3, post, (x, 5.4, 1.65))
        capsule((x, 5.4, 3.3), (x * 0.97, 7.2, 0.05), 0.03, post)
    capsule((-2.35, 5.4, 3.3), (2.35, 5.4, 3.3), 0.085, post)
    net = mat("#E6ECFF", 0.8, coat=0)
    for i in range(25):
        x = -2.3 + 4.6 * i / 24
        tube([(x, 5.45, 3.28), (x * 0.985, 6.3, 1.7), (x * 0.97, 7.1, 0.03)], 0.011, net, smoothing=False)
    for j in range(16):
        t = j / 15
        tube([(-2.3 * (1 - 0.03 * t), 5.45 + 1.65 * t, 3.28 - 3.25 * t), (2.3 * (1 - 0.03 * t), 5.45 + 1.65 * t, 3.28 - 3.25 * t)], 0.011, net, smoothing=False)
    # Boards, then the crowd in rows.
    for k in range(7):
        box((2.3, 0.2, 0.9), mat((INDIGO, WHITE, CORAL, WHITE, MINT, WHITE, YELLOW)[k], 0.4, emit=0.25), (-7.2 + k * 2.4, 9.6, 0.45), round=0.04)
    r = random.Random(3)
    tones = [mat(c, 0.7, coat=0) for c in (CORAL, WHITE, INDIGO, YELLOW, SKY, PINK, MINT, ORANGE)]
    skins = [mat(c, 0.7, coat=0) for c in ("#FFD2B0", "#D99A6C", "#8A5433", "#F0B58A")]
    for row in range(9):
        y, z = 11 + row * 0.95, 1.1 + row * 0.8
        box((34, 0.95, 0.5), mat("#3A4684", 0.8, coat=0), (0, y + 0.1, z - 0.35), round=0.02)
        for i in range(24):
            x = -8.4 + i * 0.73 + r.uniform(-0.12, 0.12)
            up = r.choice((0, 0, 0.18, 0.3))
            ball(0.27, r.choice(tones), (x, y, z + 0.1 + up), (1, 0.8, 1.2), detail=14)
            ball(0.2, r.choice(skins), (x, y - 0.03, z + 0.56 + up), detail=14)
    for s in (-1, 1):
        cyl(0.16, 14, mat("#C9D2F5", 0.4), (s * 6.4, 21, 7))
        box((2.6, 0.3, 1.7), mat("#33407A", 0.4), (s * 5.6, 20.6, 13.6), round=0.06)
        for i in range(5):
            for j in range(3):
                ball(0.2, mat("#FFFDF0", emit=9), (s * 5.6 - 1.0 + i * 0.5, 20.35, 13.05 + j * 0.52), detail=14)
    area((-6, -4, 12), 5, 1900, "#F3F6FF", (0, 4, 0)), area((7, 0, 12), 5, 1300, "#FFFFFF", (0, 5, 1)), area((0, 9, 9), 5, 500, "#FFFFFF", (0, 15, 5))
    camera((0, -9.4, 2.5), (0, 5, 2.55), 35)


def hills():
    """The open air: a sky for the hoopoe and the balloons, with a town far below."""
    sky("#38A6FF", "#D6F1FF", 1.05)
    sun(3.4, "#FFF0D2", (52, -10, 30))
    for x, y, z, s in ((-3.2, 20, 11.6, 1.5), (3.6, 22, 9.6, 1.7), (-1.0, 26, 15.6, 1.9), (4.2, 19, 14.6, 1.3), (-4.4, 24, 7.2, 1.6)):
        cloud(x, y, z, s)
    for x, y, r, c in ((-7, 24, 9, "#7FCF9B"), (6, 26, 10, "#8FD8A6"), (-3.5, 17, 6.4, "#5DBF83"), (5.2, 15, 6.0, "#4FB478"), (0, 11, 6.2, "#3FA868")):
        ball(r, mat(c, 0.95, coat=0), (x, y, -r + 0.6 + (y - 11) * 0.13), (1.3, 1, 1), detail=64)
    stone = [mat(c, 0.8, coat=0) for c in ("#F6E6CC", "#EBD5B4", "#FFF3E0", "#F3DDBF")]
    r = random.Random(12)
    for i in range(46):
        x, y = r.uniform(-5.2, 5.2), r.uniform(9.5, 13)
        w, h = r.uniform(0.5, 1.0), r.uniform(0.6, 1.7)
        z = 0.35 - 0.055 * x * x + (y - 9.5) * 0.12
        box((w, w, h), stone[i % 4], (x, y, z + h / 2), round=0.04)
        for k in range(2):
            box((0.12, 0.05, 0.2), mat("#4E6FA8", 0.3), (x - w * 0.22 + k * w * 0.44, y - w / 2, z + h * 0.62), round=0.01)
        if i % 5 == 0:
            ball(w * 0.42, mat("#FFC93C" if i % 10 == 0 else "#7FB6E8", 0.35, coat=0.5), (x, y, z + h), detail=28)
        if i % 9 == 0:
            slab(corners([(-w * 0.6, 0), (w * 0.6, 0), (0, 0.5)], 0.03), w * 1.1, mat(CORAL, 0.7), 0.02, (x, y, z + h))
    for i in range(34):
        x, y = r.uniform(-5.4, 5.4), r.uniform(7.6, 9.6)
        s = r.uniform(0.35, 0.62)
        z = -0.05 - 0.05 * x * x
        if i % 3:
            ball(s * 0.8, mat("#2F9E63" if i % 2 else "#48B97A", 0.9, coat=0), (x, y, z + s * 0.5), detail=20)
        else:
            lathe([(0, z + 1.7 * s), (0.18 * s, z + 1.2 * s), (0.3 * s, z + 0.3), (0, z)], mat("#237F4E", 0.9, coat=0), (x, y, 0), detail=20)
    camera((0, -9.4, 5.2), (0, 6, 5.9), 30)


def road():
    """What a runner sees far ahead. The road itself is drawn by the game."""
    sky("#38ABFF", "#E2F4FF", 1.05)
    sun(3.2, "#FFEBC8", (55, -8, 26))
    box((80, 80, 0.2), mat("#7ED08C", 0.95, coat=0), (0, 36, -0.1), round=0)
    for x, y, z, s in ((-6, 46, 17, 3.0), (7, 50, 21, 3.4), (1, 52, 27, 3.0), (-9, 48, 28, 2.6)):
        cloud(x, y, z, s)
    r = random.Random(4)
    tones = ("#FF9B85", "#FFD98A", "#A9DDFF", "#F7B7D2", "#B9E7C6", "#CDBBFF", WHITE)
    for i in range(30):
        s = -1 if i % 2 else 1
        y = 20 + i * 0.9
        w, h = r.uniform(2.2, 3.4), r.uniform(4.0, 10.5)
        x = s * (6.0 + r.uniform(0, 4.5) + (46 - y) * 0.09)
        box((w, 2.2, h), mat(tones[i % 7], 0.8, coat=0), (x, y, h / 2), round=0.08)
        for f in range(int(h / 1.15)):
            for c in range(3):
                box((0.42, 0.1, 0.6), mat("#6DA9E8" if (f + c + i) % 4 else "#FFE7A3", 0.25), (x - w * 0.3 + c * w * 0.3, y - 1.1, 0.9 + f * 1.12), round=0.02)
    # The parliament at the end of the way.
    base = mat("#F7EBD6", 0.8, coat=0)
    box((8.4, 3, 3.6), base, (0, 48, 2.6), round=0.08), box((9.6, 3.8, 0.6), mat(WHITE), (0, 48, 4.7), round=0.08), box((10, 4, 0.9), base, (0, 48, 0.4), round=0.05)
    for i in range(10):
        cyl(0.24, 3.4, mat(WHITE, 0.7), (-3.9 + i * 0.867, 46.3, 2.6))
    cyl(0.05, 3.4, mat(WHITE), (0, 47, 6.6))
    cloth(empty((0, 47, 0)), (0.05, 0, 7.5), 1.9, 1.3, 0.12)(0.3)
    for i in range(12):
        for s in (-1, 1):
            tree(s * (4.5 + (i % 2) * 0.5), 16 + i * 2.4, 1.5, "#3FB877" if i % 2 else "#2FA868")
    camera((0, -4, 3.4), (0, 30, 5.6), 30)


def lawn():
    """The field of the snake, seen from above, in soft squares."""
    sky("#FFFFFF", "#CFE8FF", 0.8)
    a, b = mat("#A6E06E", 0.95, coat=0), mat("#98D661", 0.95, coat=0)
    for i in range(11):
        for j in range(13):
            box((1.0, 1.0, 0.2), a if (i + j) % 2 else b, (i - 5, j - 6, -0.1), round=0.02)
    camera((0, -0.001, 40), (0, 0, 0), 24 * (11 / 13) / 11 * 40)
    area((-6, 8, 14), 8, 2600, "#FFFDF2"), area((6, -8, 12), 8, 1500, "#FFFFFF")


def wood():
    """A table top, for cutting and for the gavel."""
    sky("#FFF3E2", "#8A5A3A", 0.5)
    r = random.Random(9)
    for i in range(7):
        z0 = -9.0
        while z0 < 9:
            length = r.uniform(3.5, 6.5)
            shade = r.choice(("#9A5F36", "#8E5630", "#A56A3E", "#94592F", "#B0744A"))
            root = box((1.12, 0.4, length - 0.03), mat(shade, 0.42, coat=0.5), (-3.42 + i * 1.14, 0.2, z0 + length / 2), round=0.04)
            for _ in range(4):
                gx = -3.42 + i * 1.14 + r.uniform(-0.42, 0.42)
                a0 = z0 + r.uniform(0.2, length * 0.4)
                b0 = min(z0 + length - 0.2, a0 + r.uniform(1.0, 3.5))
                tube([(gx, 0.0, a0), (gx + r.uniform(-0.06, 0.06), -0.003, (a0 + b0) / 2), (gx + r.uniform(-0.05, 0.05), 0.0, b0)], 0.011, mat("#6B3E20", 0.6), parent=None)
            z0 += length
    area((-4, -6, 7), 4, 1500, "#FFE9C8", (0, 0, 2)), area((4, -7, -5), 5, 500, "#FFD9B0", (0, 0, -2))
    camera((0, -12, 0), (0, 0, 0), 24 / 13.4 * 12)


GAMES = {f.__name__: f for f in (stadium, hills, road, lawn, wood)}
SIZES = {"lawn": (13, 11)}
ALL = {f.__name__: f for f in (street, square, court, parliament, school, home)}
CHAPTERS = [
    "independence", "nation-state", "jewish-character", "minorities", "democracy", "human-rights",
    "rule-of-law", "defensive-democracy", "constitutional", "knesset-government", "judiciary", "elective",
]  # fmt: skip
