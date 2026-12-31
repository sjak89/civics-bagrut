"""Renders the figures: python render_characters.py OUT WIDTH IDLE TALK SAMPLES look:mood ...

First come the frames of listening, then those of talking.
"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))

import characters
import kit

out = sys.argv[1]
width, idle, talk, samples = map(int, sys.argv[2:6])
os.makedirs(out, exist_ok=True)
for name in sys.argv[6:]:
    look, mood = name.split(":")
    started = time.time()
    kit.reset()
    kit.render_settings(width, width * 10 // 7, samples, True)
    kit.sky("#FFFFFF", "#9C92E8", 0.62)
    kit.camera((0.9, -13.5, 2.15), (0, 0, 1.47), 104)
    kit.area((-4.2, -5.2, 6.0), 3.6, 640, "#FFF3E2", (0, 0, 1.4))
    kit.area((2.0, -9.0, 2.6), 5.0, 360, "#FFFFFF", (0, 0, 1.4))
    kit.area((4.0, 3.6, 4.2), 2.6, 560, "#C9B4FF", (0, 0, 1.5))
    kit.area((-4.4, 3.0, 2.4), 2.2, 380, "#8FE3FF", (0, 0, 1.4))
    figure = characters.ALL[look](mood)
    kit.turn(figure.root, z=9)
    for i in range(idle + talk):
        talking = i >= idle
        count = talk if talking else idle
        k = i - idle if talking else i
        figure.pose(k / count if count > 1 else 0.2, talking)
        kit.shoot(f"{out}/{look}-{mood}.{i:02d}.png")
    print(name, round(time.time() - started, 1), flush=True)
