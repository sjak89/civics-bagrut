"""Lists the looks and moods that the scripts use, for render_characters.py."""

import json
import sys

wanted = []
for clip in json.load(open(sys.argv[1])):
    for shot in clip["shots"]:
        if shot["kind"] == "actor":
            wanted.append(f"{shot['look']}:{shot['mood']}")
        if shot["kind"] == "pair":
            wanted += [f"{look}:calm" for look in shot["looks"]]
print(" ".join(sorted(set(wanted), key=lambda name: (-wanted.count(name), name))))
