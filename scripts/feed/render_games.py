"""Renders the pieces of the games: python render_games.py OUT SCALE SAMPLES [name ...]"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))

import game_art
import kit

out, scale, samples = sys.argv[1], float(sys.argv[2]), int(sys.argv[3])
os.makedirs(out, exist_ok=True)
for name in sys.argv[4:] or game_art.ALL:
    width, height, frames, view, build = game_art.ALL[name]
    started = time.time()
    kit.reset()
    kit.render_settings(round(width * scale), round(height * scale), samples, True)
    kit.sky()
    game_art.SHAPE[0] = width / height
    view()
    pose = build()
    for i in range(frames):
        pose(i / frames)
        kit.shoot(f"{out}/{name}.{i:02d}.png")
    print(name, round(time.time() - started, 1), flush=True)
