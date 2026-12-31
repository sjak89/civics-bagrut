"""Renders the objects as strips of frames: python render_objects.py OUT SIZE FRAMES SAMPLES [name ...]"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))

import kit
import objects

# What turns all the way round needs more frames to do it calmly.
LONG = {"world": 48, "key": 36, "time": 36}

out, size, frames, samples = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
names = sys.argv[5:] or list(objects.ALL)
os.makedirs(out, exist_ok=True)
if not os.path.exists(f"{kit.ASSETS}/globe.png"):
    objects.make_pictures()
for name in names:
    started = time.time()
    kit.reset()
    kit.render_settings(size, size, samples, True)
    kit.sky()
    kit.camera((0, -9.2, 1.35), (0, 0, 0), 92)
    kit.area((-3.6, -4.6, 5.2), 3.4, 520, "#FFF6EA")
    kit.area((1.5, -8.5, 1.5), 5.0, 330, "#FFFFFF")
    kit.area((4.4, -3.2, 1.2), 3.0, 110, "#DCE6FF")
    kit.area((3.2, 3.6, 3.4), 2.4, 420, "#C9B4FF")
    kit.area((-4.2, 2.6, 0.8), 2.0, 240, "#8FE3FF")
    pose = objects.ALL[name]()
    count = LONG.get(name, frames) if frames > 1 else 1
    for i in range(count):
        pose(i / count if frames > 1 else 0.22)
        kit.shoot(f"{out}/{name}.{i:02d}.png")
    print(name, round(time.time() - started, 1), flush=True)
