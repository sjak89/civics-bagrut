"""The people of the videos: toy figures with a big head, who breathe, blink, talk and have moods."""

import math

from kit import *  # noqa: F403
from kit import CORAL, GOLD, GREY, INDIGO, MINT, NAVY, ORANGE, PINK, SKY, WHITE, YELLOW

LIGHT, TAN, OLIVE, BROWN, DEEP = "#FFD2B0", "#F0B58A", "#D99A6C", "#B4754A", "#8A5433"

HEAD = 0.62


def torso_radius(z, flare=0.0, wide=1.0):
    """How wide the body is at a height between the hips (0) and the neck (1)."""
    k = max(0.0, min(1.0, z))
    base = 0.40 - 0.05 * k - 0.17 * max(0, (k - 0.74) / 0.26) ** 2.2
    return wide * (base + flare * (1 - k) ** 1.5)


BOTTOM, TOP = 0.42, 1.42


class Figure:
    def __init__(self, skin, wide=1.0, flare=0.0, long=False):
        self.root = empty()
        self.skin = mat(skin, 0.48, coat=0.1, sub=0.12)
        self.skin_color = skin
        self.wide, self.flare, self.long = wide, flare, long
        self.body = empty((0, 0, 0), self.root)
        self.head = empty((0, -0.02, 1.36), self.root)
        self.face = empty((0, 0, 0.56), self.head)
        self.arms = []
        ball(HEAD, self.skin, parent=self.face, scale=(1.0, 0.93, 0.96), detail=64)
        for x in (-1, 1):
            ball(0.13, self.skin, (x * 0.6, 0.02, -0.03), (0.6, 0.8, 1), parent=self.face)
        cyl(0.15, 0.2, self.skin, (0, 0, 1.42), parent=self.body, round=0.02)

    # Body

    def clothes(self, color, rough=0.62):
        low = 0.06 if self.long else BOTTOM
        line = [(0, low)]
        steps = 26
        for i in range(steps + 1):
            z = low + (TOP - low) * i / steps
            k = (z - BOTTOM) / (TOP - BOTTOM)
            r = torso_radius(k, self.flare, self.wide)
            if k < 0:
                r = torso_radius(0, self.flare, self.wide) + (-k) * 0.22
            line.append((r, z))
        line.append((0, TOP))
        self.torso = lathe(rounded(line, 0.05), mat(color, rough, coat=0.05), scale=(1, 0.84, 1), parent=self.body, sharp=60, detail=72)
        self.cloth = color
        return self

    def patch(self, low, high, left, right, color, lift=0.012, rough=0.6, metal=0.0):
        """Cloth that lies on the front of the body between two edges, which are functions of the height."""
        rows, cols, verts, faces = 24, 16, [], []
        for i in range(rows + 1):
            k = low + (high - low) * i / rows
            r = torso_radius(k, self.flare, self.wide) + lift
            z = BOTTOM + (TOP - BOTTOM) * k
            a, b = left(k), right(k)
            for j in range(cols + 1):
                x = max(-r * 0.999, min(r * 0.999, a + (b - a) * j / cols))
                verts.append((x, -0.84 * math.sqrt(max(0, r * r - x * x)) - 0.002, z))
        for i in range(rows):
            for j in range(cols):
                a = i * (cols + 1) + j
                faces.append((a, a + 1, a + cols + 2, a + cols + 1))
        ob = smooth(mesh(verts, faces, mat(color, rough, metal, coat=0.05), self.body))
        s = ob.modifiers.new("solid", "SOLIDIFY")
        s.thickness, s.offset = 0.02, 1
        return ob

    def legs(self, color, shoes=NAVY):
        for x in (-0.18, 0.18):
            capsule((x, 0, 0.14), (x, 0, 0.5), 0.15, mat(color, 0.65, coat=0), self.root)
            ball(0.17, mat(shoes, 0.35), (x, -0.07, 0.09), (0.95, 1.35, 0.62), parent=self.root)
        return self

    def shoes(self, color=NAVY):
        for x in (-0.17, 0.17):
            ball(0.16, mat(color, 0.35), (x, -0.16, 0.08), (0.95, 1.35, 0.6), parent=self.root)
        return self

    def sleeves(self, color, cuff=None, short=False):
        for side in (-1, 1):
            arm = empty((side * (0.31 * self.wide + 0.02), 0, 1.24), self.body)
            m = mat(color, 0.62, coat=0.05)
            bend = [(0, 0, 0), (side * 0.12, 0, -0.2), (side * 0.13, -0.05, -0.36), (side * 0.09, -0.13, -0.54)]
            if short:
                tube(bend, 0.092, self.skin, parent=arm)
                tube([bend[0], (side * 0.06, 0, -0.1), (side * 0.12, 0, -0.22)], 0.125, m, parent=arm)
            else:
                tube(bend, 0.108, m, parent=arm)
                ball(0.108, m, bend[-1], parent=arm)
            ball(0.13, m, (0, 0, 0), parent=arm)
            if cuff:
                torus(0.095, 0.032, mat(cuff, 0.6), (side * 0.092, -0.125, -0.53), (20, 0, 0), arm)
            hand = empty((side * 0.08, -0.17, -0.64), arm)
            ball(0.125, self.skin, parent=hand, scale=(0.9, 1, 1.05))
            capsule((-side * 0.05, -0.05, 0.02), (-side * 0.12, -0.12, 0.05), 0.045, self.skin, hand)
            self.arms.append((side, arm, hand))
        return self

    # Face

    def features(self, mood, brow="#3A2418", glasses=None, beard=None, moustache=None, lips=None, lashes=False):
        dark = mat("#231815", 0.08, coat=1)
        self.eyes, self.mood = [], mood
        for x in (-0.225, 0.225):
            eye = empty((x, -0.525, 0.03), self.face)
            turn(eye, z=x * 40)
            ball(0.098, dark, (0, 0, 0), (0.86, 0.42, 1.22), parent=eye)
            ball(0.032, mat(WHITE, emit=2), (0.03 if x < 0 else 0.03, -0.042, 0.045), (1, 0.4, 1), parent=eye)
            ball(0.016, mat(WHITE, emit=1), (-0.03, -0.04, -0.045), (1, 0.4, 1), parent=eye)
            if lashes:
                for k in (0.5, 1.0):
                    out = 1 if x > 0 else -1
                    capsule((out * 0.06 * k + out * 0.02, -0.01, 0.105 - 0.03 * k), (out * (0.06 * k + 0.055), -0.02, 0.15 - 0.045 * k), 0.012, dark, eye, 0.006)
            closed = tube([(-0.09, -0.035, 0.0), (0, -0.05, -0.035), (0.09, -0.035, 0.0)], 0.018, dark, parent=eye)
            self.eyes.append((eye, [c for c in eye.children if c != closed], closed))
        self.brows = []
        for x in (-0.225, 0.225):
            b = empty((x, -0.56, 0.235), self.face)
            s = 1 if x > 0 else -1
            tube([(-0.115, 0.03, -0.012), (0, 0, 0.022), (0.115, 0.03, -0.012)], 0.027, mat(brow, 0.7, coat=0), parent=b)
            self.brows.append((s, b))
        ball(0.065, self.skin, (0, -0.605, -0.08), (1, 0.9, 0.85), parent=self.face)
        for x in (-0.36, 0.36):
            cheek = ball(0.1, mat("#FF7E7E", 0.6, coat=0), (x, -0.462, -0.14), (1.05, 0.22, 0.68), (0, 0, x * 105), self.face)
            cheek.visible_shadow = False
        self.mouth(mood, lips)
        if glasses:
            for x in (-0.225, 0.225):
                torus(0.165, 0.02, mat(glasses, 0.25), (x, -0.6, 0.03), (90, 0, x * 40), self.face)
                capsule((x * 1.68, -0.56, 0.05), (x * 2.5, -0.1, 0.06), 0.016, mat(glasses, 0.25), self.face)
            capsule((-0.06, -0.63, 0.05), (0.06, -0.63, 0.05), 0.018, mat(glasses, 0.25), self.face)
        if beard:
            b = mat(beard, 0.85, coat=0)
            for i in range(9):
                a = math.radians(-80 + 20 * i)
                x, y = 0.5 * math.sin(a), -0.5 * math.cos(a)
                z = -0.36 - 0.12 * math.cos(a)
                ball(0.17, b, (x, y * 0.94, z), (1, 0.75, 1.12), parent=self.face, detail=28)
            ball(0.24, b, (0, -0.4, -0.55), (1.25, 0.72, 0.8), parent=self.face)
        if moustache:
            for s in (-1, 1):
                ball(0.075, mat(moustache, 0.85, coat=0), (s * 0.075, -0.6, -0.165), (1.45, 0.6, 0.62), (0, s * 14, 0), self.face)
        return self

    def mouth(self, mood, lips):
        y = -0.572
        inside, tongue = mat("#6B1420", 0.4), mat("#FF6F7D", 0.45)
        self.open = empty((0, y + 0.015, -0.245), self.face)
        ball(0.125, inside, (0, 0, 0), (1.15, 0.36, 0.92), parent=self.open)
        ball(0.075, tongue, (0, -0.012, -0.06), (1.1, 0.5, 0.6), parent=self.open)
        box((0.15, 0.03, 0.042), mat(WHITE, 0.3), (0, -0.024, 0.062), round=0.015, parent=self.open)
        curve = {"calm": 0.035, "happy": 0.085, "sad": -0.06, "angry": -0.045}[mood]
        width = {"calm": 0.12, "happy": 0.17, "sad": 0.11, "angry": 0.12}[mood]
        self.line = tube([(-width, y + 0.012 + width * 0.12, -0.245 + curve * 0.55), (0, y - 0.016, -0.245 - curve), (width, y + 0.012 + width * 0.12, -0.245 + curve * 0.55)], 0.021, mat(lips or "#7A2E2A", 0.5), parent=self.face)
        if mood == "sad":
            drop = ball(0.05, mat("#59C3FF", 0.08, coat=1, emit=0.2), (0.3, -0.545, -0.12), (0.8, 0.6, 1.2), parent=self.face)
            self.tear = drop

    # Hair

    def hair(self, color, size=0.655, back=0.1, up=0.1, rough=0.6):
        self.hair_mat = mat(color, rough, coat=0.12)
        ball(size, self.hair_mat, (0, back, up), (1.02, 0.95, 0.98), parent=self.face, detail=64)
        return self

    def lock(self, x, y, z, size, scale=(1, 1, 1), rot=(0, 0, 0), color=None):
        ball(size, mat(color, 0.6) if color else self.hair_mat, (x, y, z), scale, rot, self.face, 32)
        return self

    # Motion

    def pose(self, t, talking):
        """t runs from 0 to 1 in a loop. The arms, the head and the mouth follow the mood."""
        mood = self.mood
        breath = wave(t) * 0.012
        self.body.scale = (1 + breath * 0.5, 1 + breath, 1 + breath * 0.6)
        energy = {"calm": 1.0, "happy": 1.25, "sad": 0.5, "angry": 1.35}[mood] if talking else 0.35
        nod = {"calm": 0, "happy": -3, "sad": 11, "angry": 5}[mood]
        turn(self.head, x=nod + energy * 3.2 * wave(t, 2 if talking else 1, 0.1), y=energy * 4.5 * wave(t), z=energy * 6 * wave(t, 1, 0.3))
        self.head.location.z = 1.36 + 0.012 * wave(t, 1, 0.1) + (0.02 * abs(wave(t, 2)) if talking else 0)
        self.root.location.z = 0.045 * abs(wave(t, 1)) if mood == "happy" and talking else 0
        rest = {"calm": (6, 6), "happy": (14, 14), "sad": (2, 2), "angry": (10, 10)}[mood]
        for side, arm, hand in self.arms:
            i = 0 if side < 0 else 1
            out, forward = rest[i], 0
            if talking:
                if mood == "calm":
                    # One hand explains, the other one helps a little.
                    k = 0.5 + 0.5 * wave(t, 1, 0.0 if side > 0 else 0.5)
                    forward, out = (58 + 30 * k, 22) if side > 0 else (14 + 12 * k, 10)
                elif mood == "happy":
                    k = 0.5 + 0.5 * wave(t, 2, 0.0 if side > 0 else 0.5)
                    forward, out = 40, 112 + 24 * k
                elif mood == "sad":
                    k = 0.5 + 0.5 * wave(t, 1)
                    forward, out = 26 + 10 * k, 16 + 5 * k
                else:
                    k = 0.5 + 0.5 * wave(t, 2, 0.0 if side > 0 else 0.25)
                    forward, out = (96 + 26 * k, 12) if side > 0 else (30, 30)
            else:
                out += 2.5 * wave(t, 1, 0.2 * i)
            arm.rotation_euler = (math.radians(-forward), math.radians(-side * out), 0)
            # The thumb of a hand in the air points up.
            turn(hand, y=180 if out > 80 else 0)
        # Talking follows syllables, so the opening changes from frame to frame.
        steps = [0.25, 0.9, 0.45, 1.0, 0.15, 0.75, 0.95, 0.35, 0.05, 0.8, 0.5, 1.0, 0.3, 0.7, 0.1, 0.55]
        gap = steps[int(t * 16) % 16] if talking else (0.55 if mood == "happy" else 0)
        big = {"calm": 0.86, "happy": 1.12, "sad": 0.66, "angry": 1.02}[mood]
        shown = gap > 0.12
        self.open.scale = (big * (0.86 + 0.18 * (1 - gap)), 1, big * max(0.12, gap)) if shown else (0.001,) * 3
        self.line.scale = (0.001,) * 3 if shown else (1, 1, 1)
        blink = (0.76 < t < 0.85) if not talking else (0.43 < t < 0.5)
        for eye, parts, closed in self.eyes:
            happy = mood == "happy" and talking and 0.55 < t < 0.9
            shut = blink or happy
            for p in parts:
                p.hide_render = shut
            closed.hide_render = not shut
            closed.scale = (1, 1, -1.5 if happy else 1)
            eye.scale = (1, 1, 0.8 if mood == "angry" else 1.0)
        tilt, lift = {"calm": (0, 0), "happy": (-4, 0.045), "sad": (-17, 0.02), "angry": (20, -0.055)}[mood]
        for s, brow in self.brows:
            turn(brow, y=-s * tilt)
            brow.location.z = 0.235 + lift + (0.022 * wave(t, 2) if talking else 0)
        if hasattr(self, "tear"):
            self.tear.location.z = -0.08 - 0.2 * ((t * 1) % 1)
            self.tear.scale = [c * max(0.05, math.sin(math.pi * min(1, t * 1.1))) for c in (0.8, 0.6, 1.2)]


def suit(f, jacket, tie, shirt=WHITE):
    f.clothes(jacket, 0.5)
    f.patch(0.42, 0.97, lambda k: -0.26 * (k - 0.42) / 0.55, lambda k: 0.26 * (k - 0.42) / 0.55, shirt)
    if tie:
        f.patch(0.46, 0.93, lambda k: -0.045 - 0.02 * (1 - k), lambda k: 0.045 + 0.02 * (1 - k), tie, 0.03, 0.4)
        f.patch(0.86, 0.95, lambda k: -0.062, lambda k: 0.062, tie, 0.042, 0.4)
    for z in (0.18, 0.32):
        ball(0.026, mat(GOLD, 0.3, 0.7), (0, -0.84 * torso_radius(z, f.flare, f.wide) - 0.01, BOTTOM + z), parent=f.body)
    return f


def teacher(mood):
    f = Figure(TAN)
    f.clothes("#1E9E7E", 0.7).legs("#3C4270", "#5A3A22")
    f.patch(0.45, 0.98, lambda k: -0.27 * (k - 0.45) / 0.53, lambda k: 0.27 * (k - 0.45) / 0.53, WHITE)
    f.patch(0.5, 0.93, lambda k: -0.05, lambda k: 0.05, ORANGE, 0.03)
    f.sleeves("#1E9E7E", WHITE).hair("#5A3420")
    for x, z, s in ((-0.3, 0.5, 0.2), (-0.08, 0.57, 0.23), (0.17, 0.56, 0.22), (0.38, 0.43, 0.17)):
        f.lock(x, -0.27, z, s, (1.15, 0.9, 0.72), (0, 18, 0))
    return f.features(mood, "#4A2A18", glasses="#2B2B45")


def boy(mood):
    f = Figure(BROWN, 0.94)
    f.clothes(YELLOW, 0.75).legs("#3F63C9", WHITE).sleeves(YELLOW)
    torus(0.24, 0.075, mat(YELLOW, 0.75), (0, -0.02, 1.36), (12, 0, 0), f.body, (1, 0.9, 0.8))
    for x in (-0.07, 0.07):
        capsule((x, -0.29, 1.27), (x * 1.1, -0.345, 1.06), 0.014, mat(WHITE), f.body)
    f.patch(0.08, 0.34, lambda k: -0.2, lambda k: 0.2, "#F0AE14", 0.018)
    f.hair("#1E1512", 0.62, 0.1, 0.12, 0.8)
    import random

    r = random.Random(4)
    for i in range(46):
        a, b = r.uniform(-1.0, 1.0) * math.pi, r.uniform(0.12, 1.45)
        x, y, z = math.sin(a) * math.cos(b), math.cos(a) * math.cos(b), math.sin(b)
        if y < -0.55 and z < 0.62:
            continue
        f.lock(x * 0.6, y * 0.56 + 0.07, z * 0.58 + 0.11, r.uniform(0.12, 0.165))
    return f.features(mood, "#1E1512")


def girl(mood):
    f = Figure(LIGHT, 0.92, 0.12)
    f.clothes(CORAL, 0.7).legs("#5B5FA8", WHITE).sleeves(WHITE, short=False)
    f.patch(0.72, 0.97, lambda k: -0.2, lambda k: 0.2, WHITE, 0.01)
    for x in (-0.2, 0.2):
        f.patch(0.55, 0.97, lambda k, x=x: x - 0.045, lambda k, x=x: x + 0.045, CORAL, 0.03)
        ball(0.035, mat(YELLOW), (x, -0.33, 1.02), parent=f.body)
    f.hair("#A8501E", 0.66, 0.1, 0.09)
    for x in (-0.42, -0.2, 0.05, 0.3):
        f.lock(x, -0.33, 0.43 - abs(x) * 0.25, 0.2, (1.0, 0.7, 0.78), (0, -x * 50, 0))
    for s in (-1, 1):
        f.lock(s * 0.66, 0.16, 0.1, 0.17)
        torus(0.1, 0.045, mat(PINK, 0.4), (s * 0.7, 0.16, 0.0), (0, s * 70, 0), f.face)
        for k in range(5):
            f.lock(s * (0.78 + 0.05 * math.sin(k)), 0.14, -0.06 - k * 0.13, 0.17 - k * 0.018)
    return f.features(mood, "#8A3F16", lips="#C2434B", lashes=True)


def man(mood):
    f = Figure(OLIVE, 1.06)
    f.clothes("#3E7BFA", 0.65).legs("#2E3358", "#6B4226").sleeves("#3E7BFA", short=True)
    f.patch(0.62, 0.98, lambda k: -0.1 * (k - 0.62) / 0.36, lambda k: 0.1 * (k - 0.62) / 0.36, OLIVE, 0.008)
    for s in (-1, 1):
        f.patch(0.84, 0.99, lambda k, s=s: min(s * 0.05, s * 0.2), lambda k, s=s: max(s * 0.05, s * 0.2), "#2E62D6", 0.022)
    f.hair("#241A17", 0.645, 0.11, 0.12)
    for x, z, s in ((-0.33, 0.47, 0.18), (-0.12, 0.55, 0.2), (0.12, 0.56, 0.2), (0.33, 0.48, 0.18)):
        f.lock(x, -0.22, z, s, (1.1, 1, 0.75))
    return f.features(mood, "#241A17", moustache="#241A17")


def woman(mood):
    f = Figure(DEEP, 0.95, 0.06)
    f.clothes("#8B5CF6", 0.72).legs("#2B2F55", CORAL).sleeves("#8B5CF6")
    torus(0.19, 0.06, mat("#7A48EA", 0.72), (0, 0, 1.4), (6, 0, 0), f.body)
    f.hair("#2A1711", 0.68, 0.12, 0.08)
    for s in (-1, 1):
        for k in range(6):
            f.lock(s * (0.6 - 0.02 * k), 0.06 + 0.02 * k, 0.12 - k * 0.15, 0.2 - 0.008 * k)
    for x in (-0.4, -0.18, 0.06, 0.28, 0.45):
        f.lock(x, -0.28, 0.46 - abs(x) * 0.3, 0.19, (1.05, 0.8, 0.8))
    for s in (-1, 1):
        torus(0.075, 0.018, gold(), (s * 0.63, -0.08, -0.2), (90, 0, 60), f.face)
    return f.features(mood, "#2A1711", lips="#B5323F", lashes=True)


def elder(mood):
    f = Figure(TAN, 1.05)
    f.clothes("#7A5B45", 0.8).legs("#4A4A5E", "#2B1C14").sleeves("#EFE8DC")
    f.patch(0.4, 0.98, lambda k: -0.24 * (k - 0.4) / 0.58, lambda k: 0.24 * (k - 0.4) / 0.58, "#EFE8DC")
    for z in (0.12, 0.27):
        ball(0.024, mat("#3D2A1C"), (0, -0.84 * torso_radius(z, 0, 1.05) - 0.01, BOTTOM + z), parent=f.body)
    f.hair("#E9E9EE", 0.63, 0.14, 0.04, 0.85)
    ball(0.45, mat("#2A3A8C", 0.8, coat=0), (0, 0.1, 0.4), (1, 1, 0.74), (8, 0, 0), f.face)
    return f.features(mood, "#D9D9DF", glasses="#6B5238", beard="#EDEDF2", moustache="#EDEDF2")


def grandma(mood):
    f = Figure(LIGHT, 1.05, 0.16)
    f.clothes("#9A4FA8", 0.75).legs("#C9B0D6", "#5B3B6B").sleeves("#9A4FA8")
    f.patch(0.55, 0.99, lambda k: -0.33 * (k - 0.5) / 0.5, lambda k: 0.33 * (k - 0.5) / 0.5, "#F3D9EC", 0.02)
    for i in range(9):
        a = math.radians(-64 + 16 * i)
        ball(0.036, mat(WHITE, 0.15, coat=1), (0.225 * math.sin(a), -0.05 - 0.2 * math.cos(a), 1.32 - 0.05 * math.cos(a)), parent=f.body, detail=20)
    f.hair("#D8D8E2", 0.655, 0.11, 0.09, 0.8)
    f.lock(0, 0.16, 0.76, 0.27)
    for x in (-0.36, -0.13, 0.13, 0.36):
        f.lock(x, -0.27, 0.47 - abs(x) * 0.25, 0.18, (1.1, 0.8, 0.75))
    return f.features(mood, "#BDBDC9", glasses="#A8437A", lips="#C2434B")


def robe(f):
    f.clothes("#1B1B28", 0.6).shoes("#111118").sleeves("#1B1B28", WHITE)
    f.patch(0.62, 0.98, lambda k: -0.13 - 0.03 * (1 - k), lambda k: 0.13 + 0.03 * (1 - k), WHITE, 0.022)
    f.patch(0.1, 0.62, lambda k: -0.012, lambda k: 0.012, "#3A3A55", 0.016)
    torus(0.19, 0.045, mat(WHITE, 0.6), (0, 0, 1.4), (6, 0, 0), f.body)
    return f


def judge(mood):
    f = robe(Figure(TAN, 1.06, 0.03, True))
    f.hair("#8A8A96", 0.645, 0.12, 0.09, 0.8)
    for x in (-0.36, -0.12, 0.12, 0.36):
        f.lock(x, -0.17, 0.52 - abs(x) * 0.2, 0.17, (1.15, 1, 0.65))
    return f.features(mood, "#6F6F7C", glasses="#22222E")


def ladyjudge(mood):
    f = robe(Figure(OLIVE, 1.0, 0.03, True))
    f.hair("#5B2E1A", 0.655, 0.11, 0.09)
    f.lock(0, 0.36, 0.6, 0.26)
    for x in (-0.42, -0.2, 0.04, 0.3):
        f.lock(x, -0.3, 0.45 - abs(x) * 0.28, 0.19, (1.1, 0.75, 0.75), (0, 20, 0))
    return f.features(mood, "#4A2413", glasses="#7C2D3E", lips="#B5323F", lashes=True)


def police(mood):
    f = Figure(BROWN, 1.05)
    blue = "#2C4FA3"
    f.clothes(blue, 0.6).legs("#1C2547", "#101018").sleeves(blue, short=True)
    f.patch(0.0, 0.1, lambda k: -0.5, lambda k: 0.5, "#14141F", 0.03)
    f.patch(0.02, 0.085, lambda k: -0.07, lambda k: 0.07, GOLD, 0.05, 0.3, 0.8)
    f.patch(0.5, 0.95, lambda k: -0.012, lambda k: 0.012, "#1F3B80", 0.016)
    ball(0.06, mat(GOLD, 0.25, 0.8), (0.17, -0.31, 1.06), (1, 0.4, 1.15), parent=f.body)
    for s in (-1, 1):
        box((0.17, 0.14, 0.035), mat("#16224A"), (s * 0.27, 0, 1.36), (0, s * 28, 0), 0.015, f.body)
    f.hair("#1B1310", 0.635, 0.12, 0.03)
    cap = empty((0, 0.03, 0.36), f.face)
    turn(cap, x=-7)
    lathe(rounded([(0, 0.32), (0.55, 0.3), (0.72, 0.2), (0.62, 0.05), (0.6, -0.06), (0, -0.06)], 0.09), mat(blue, 0.6), scale=(1, 0.98, 1), parent=cap)
    lathe([(0.605, -0.07), (0.625, 0.06), (0.6, 0.06)], mat("#14182E"), scale=(1, 0.98, 1), parent=cap)
    ball(0.4, mat("#0E1020", 0.12, coat=1), (0, -0.44, -0.06), (1.12, 0.78, 0.11), (12, 0, 0), cap)
    slab(star(0.095, 0.045), 0.04, mat(GOLD, 0.25, 0.8), 0.012, (0, -0.655, 0.13), (14, 0, 0), cap)
    return f.features(mood, "#1B1310")


def star(outer, inner):
    return [((outer if i % 2 == 0 else inner) * math.cos(math.radians(90 + 36 * i)), (outer if i % 2 == 0 else inner) * math.sin(math.radians(90 + 36 * i))) for i in range(10)]


def minister(mood):
    f = suit(Figure(LIGHT, 1.12), "#232A54", "#E23B4E")
    f.legs("#1D2346", "#15151D").sleeves("#232A54", WHITE)
    f.hair("#B9B4B0", 0.63, 0.19, -0.06, 0.8)
    for s in (-1, 1):
        for k in range(3):
            f.lock(s * 0.6, 0.02 + k * 0.12, 0.08 + k * 0.05, 0.12)
    ball(0.05, mat(GOLD, 0.25, 0.8), (0.24, -0.33, 1.13), (1, 0.4, 1), parent=f.body)
    return f.features(mood, "#8F8984")


def ladyminister(mood):
    f = suit(Figure(TAN, 1.0, 0.05), "#C2305B", None)
    f.legs("#2B2F55", "#15151D").sleeves("#C2305B")
    for i in range(9):
        a = math.radians(-60 + 15 * i)
        ball(0.032, mat(WHITE, 0.12, coat=1), (0.2 * math.sin(a), -0.07 - 0.2 * math.cos(a), 1.3 - 0.05 * math.cos(a)), parent=f.body, detail=20)
    f.hair("#E2B04A", 0.675, 0.11, 0.09)
    for s in (-1, 1):
        for k in range(4):
            f.lock(s * (0.6 + 0.02 * k), 0.02, 0.1 - k * 0.14, 0.19)
    for x in (-0.36, -0.12, 0.14, 0.38):
        f.lock(x, -0.3, 0.47 - abs(x) * 0.25, 0.2, (1.15, 0.75, 0.75), (0, 22, 0))
    return f.features(mood, "#A87A22", lips="#C2305B", lashes=True)


def worker(mood):
    f = Figure(OLIVE, 1.08)
    f.clothes("#4A5578", 0.75).legs("#3A4262", "#7A4B22").sleeves("#4A5578")
    for s in (-1, 1):
        f.patch(0.02, 0.97, lambda k, s=s: min(s * 0.09, s * 0.38), lambda k, s=s: max(s * 0.09, s * 0.38), ORANGE, 0.03)
        f.patch(0.02, 0.97, lambda k, s=s: s * 0.22 - 0.028, lambda k, s=s: s * 0.22 + 0.028, "#F4FF7A", 0.045)
    f.patch(0.3, 0.38, lambda k: -0.5, lambda k: 0.5, "#F4FF7A", 0.05)
    f.hair("#3A241A", 0.63, 0.12, 0.0)
    hat = empty((0, 0.02, 0.3), f.face)
    turn(hat, x=-6)
    dome = [(0.66 * math.cos(a), 0.52 * math.sin(a)) for a in [math.pi / 2 * k / 12 for k in range(13)]]
    dome[-1] = (0, dome[-1][1])
    lathe(dome, mat(YELLOW, 0.25, coat=0.6), parent=hat, sharp=None)
    torus(0.66, 0.045, mat(YELLOW, 0.25, coat=0.6), (0, 0, 0.0), parent=hat)
    ball(0.42, mat(YELLOW, 0.25, coat=0.6), (0, -0.4, 0.0), (1.1, 1, 0.12), parent=hat)
    capsule((0, -0.5, 0.33), (0, 0.42, 0.42), 0.06, mat("#F2B400", 0.25, coat=0.6), hat)
    return f.features(mood, "#3A241A", moustache=None)


ALL = {f.__name__: f for f in (teacher, boy, girl, man, woman, elder, grandma, judge, ladyjudge, police, minister, ladyminister, worker)}
