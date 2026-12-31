"""Puts the rendered pictures into the app: python pack.py RENDER_DIR PUBLIC_DIR ART_JSON

Every moving picture becomes one sheet with all of its frames. The app reads from ART_JSON how
large a frame is, how many there are, and how many stand in a row.
"""

import base64
import glob
import hashlib
import json
import os
import sys

from PIL import Image

render, public, target = sys.argv[1:4]
art = json.load(open(target)) if os.path.exists(target) else {}


def frames(folder, name):
    return sorted(glob.glob(f"{render}/{folder}/{name}.[0-9][0-9].png"))


def sheet(key, files, width, quality=82):
    """`key` is also the address, such as "obj/scales"."""
    first = Image.open(files[0])
    height = round(first.height * width / first.width)
    # As square as it can be, because a phone has a longest side for a picture.
    cols = min(range(1, len(files) + 1), key=lambda c: max(c * width, -(-len(files) // c) * height))
    whole = Image.new("RGBA", (cols * width, -(-len(files) // cols) * height))
    for i, file in enumerate(files):
        frame = Image.open(file).convert("RGBa").resize((width, height), Image.LANCZOS).convert("RGBA")
        whole.paste(frame, (i % cols * width, i // cols * height))
    version = save(whole, key, quality)
    art[key] = {"w": width, "h": height, "n": len(files), "cols": cols, "v": version}


def save(image, key, quality):
    path = f"{public}/{key}.webp"
    os.makedirs(os.path.dirname(path), exist_ok=True)
    image.save(path, "WEBP", quality=quality, alpha_quality=88, method=6)
    # A phone keeps a picture for good, so a new picture needs a new address.
    return hashlib.md5(open(path, "rb").read()).hexdigest()[:6]


for name in sorted({os.path.basename(f).split(".")[0] for f in glob.glob(f"{render}/obj/*.png")}):
    files = frames("obj", name)
    sheet(f"obj/{name}", files, 384 if len(files) <= 24 else 320)
    sheet(f"small/{name}", files[:: max(1, len(files) // 24)], 144, 78)
    print("obj", name, flush=True)

for name in sorted({os.path.basename(f).split(".")[0] for f in glob.glob(f"{render}/chars/*.png")}):
    files = frames("chars", name)
    if len(files) < 24:
        continue
    # The first ones listen, in eight frames, and the last sixteen talk.
    idle = len(files) - 16
    sheet(f"char/{name}", files[: idle : idle // 8] + files[idle:], 400, 80)
    print("char", name, flush=True)

for file in sorted(glob.glob(f"{render}/places/*.png")):
    name = os.path.basename(file)[:-4]
    image = Image.open(file).convert("RGB")
    width = 900 if image.height > image.width * 1.5 else 990
    image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    key = f"back/{name.removeprefix('back-')}"
    version = save(image, key, 78)
    entry = art[key] = {"w": image.width, "h": image.height, "n": 1, "cols": 1, "v": version}
    if image.height > image.width * 1.5:
        # A few bytes that are shown until the picture is here.
        tiny = image.resize((9, 16), Image.LANCZOS)
        tiny.save("/tmp/tiny.webp", "WEBP", quality=40)
        entry["tiny"] = base64.b64encode(open("/tmp/tiny.webp", "rb").read()).decode()
    print("back", name, flush=True)

for name in sorted({os.path.basename(f).split(".")[0] for f in glob.glob(f"{render}/games/*.png")}):
    files = frames("games", name)
    width = Image.open(files[0]).width
    sheet(f"game/{name}", files, width if len(files) == 1 else min(width, 384), 84)
    print("game", name, flush=True)

json.dump(dict(sorted(art.items())), open(target, "w"), separators=(",", ":"))
