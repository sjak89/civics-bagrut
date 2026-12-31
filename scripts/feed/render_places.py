"""Renders the places and backdrops: python render_places.py OUT WIDTH SAMPLES [name ...]"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))

import kit
import places

out, width, samples = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
os.makedirs(out, exist_ok=True)
names = sys.argv[4:] or [*places.ALL, *places.GAMES, *(f"back-{c}" for c in places.CHAPTERS)]
for name in names:
    started = time.time()
    kit.reset()
    high, wide = places.SIZES.get(name, (16, 9))
    kit.render_settings(width, width * high // wide, samples, False)
    if name.startswith("back-"):
        index = places.CHAPTERS.index(name[5:])
        # The same colours as `chapterHue` in the app.
        places.backdrop((252 + index * 47) % 360, index + 3)
    else:
        {**places.ALL, **places.GAMES}[name]()
    kit.shoot(f"{out}/{name}.png")
    print(name, round(time.time() - started, 1), flush=True)
