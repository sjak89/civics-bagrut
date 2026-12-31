"""Records the narration of the clips through the app's own voice, one spoken turn for each shot.

    python record.py SITE COOKIES CLIPS_JSON RAW_DIR [clip ...]

COOKIES is a curl cookie file of a student who is signed in at SITE. Keep it out of the repository.
A shot whose text did not change since it was recorded is not recorded again.
"""

import asyncio
import base64
import json
import os
import re
import subprocess
import sys
import time
import wave
from difflib import SequenceMatcher

import websockets

site, cookies, source, out = sys.argv[1:5]
wanted = sys.argv[5:]
WORKERS = 3
RATE = 24000
# A connection of the voice lives for ten minutes.
OLD = 480
# How much of the text has to be heard, and how many letters a second a person says.
CLOSE = 0.86
SLOWEST, FASTEST = 4.5, 19


def connect(attempt):
    done = subprocess.run(
        ["curl", "-sS", "-b", cookies, "-c", cookies, "-X", "POST", f"{site}/api/voice"]
        + ["-H", "content-type: application/json", "-H", f"origin: {site}"]
        + ["--data", json.dumps({"attempt": attempt})],
        capture_output=True,
        text=True,
        timeout=60,
    )
    return json.loads(done.stdout)


def letters(text):
    return re.sub(r"[^א-ת0-9]", "", text)


def is_good(key, text):
    try:
        with open(f"{out}/{key}.json") as file:
            last = json.load(file)
    except FileNotFoundError:
        return False
    return last["text"] == text and last["ok"]


async def say(socket, text):
    parts = [{"text": f"[say]\n{text}"}]
    turn = {"turns": [{"role": "user", "parts": parts}], "turnComplete": True}
    await socket.send(json.dumps({"clientContent": turn}))
    sound, heard = b"", ""
    while True:
        message = json.loads(await asyncio.wait_for(socket.recv(), 40))
        content = message.get("serverContent") or {}
        for part in (content.get("modelTurn") or {}).get("parts", []):
            if part.get("inlineData") and not part.get("thought"):
                sound += base64.b64decode(part["inlineData"]["data"])
        heard += (content.get("outputTranscription") or {}).get("text", "")
        if content.get("turnComplete"):
            return sound, heard


def keep(key, text, sound, heard):
    seconds = len(sound) / RATE / 2
    with wave.open(f"{out}/{key}.wav", "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes(sound)
    score = SequenceMatcher(None, letters(text), letters(heard), autojunk=False).ratio()
    rate = len(letters(text)) / max(seconds, 0.1)
    # The voice sometimes stops before the last words, which hardly shows in the score of a long line.
    ending = letters(text)[-6:]
    ended = SequenceMatcher(None, ending, letters(heard)[-6:], autojunk=False).ratio() > 0.6
    ok = score > CLOSE and ended and SLOWEST < rate < FASTEST
    with open(f"{out}/{key}.json", "w") as file:
        json.dump({"text": text, "heard": heard, "ok": ok}, file, ensure_ascii=False)
    print("ok " if ok else "BAD", key, f"{seconds:.1f}s", "" if ok else heard, flush=True)


async def session(jobs, attempt):
    """Works until nothing is left or the connection is old."""
    answer = await asyncio.to_thread(connect, attempt)
    if "data" not in answer:
        print("no connection", answer, flush=True)
        return False
    started = time.time()
    async with websockets.connect(answer["data"]["url"], max_size=None, open_timeout=20) as socket:
        await socket.send(json.dumps({"setup": {"model": answer["data"]["model"]}}))
        while "setupComplete" not in json.loads(await asyncio.wait_for(socket.recv(), 20)):
            pass
        while jobs and time.time() - started < OLD:
            key, text = jobs.pop(0)
            try:
                keep(key, text, *await say(socket, text))
            except Exception as error:
                jobs.append((key, text))
                print(key, "failed", repr(error)[:200], flush=True)
                return True
    return True


async def worker(jobs):
    failures = 0
    while jobs and failures < 4:
        try:
            if await session(jobs, failures):
                continue
        except Exception as error:
            print("the connection failed", repr(error)[:200], flush=True)
        failures += 1
        await asyncio.sleep(15 * failures)


async def main():
    os.makedirs(out, exist_ok=True)
    clips = [c for c in json.load(open(source)) if not wanted or c["id"] in wanted]
    shots = [(f"{c['id']}.{i}", s["say"]) for c in clips for i, s in enumerate(c["shots"])]
    # What was heard wrongly is said again, up to twice.
    for _ in range(3):
        jobs = [(key, text) for key, text in shots if not is_good(key, text)]
        print(len(jobs), "to record", flush=True)
        if not jobs:
            break
        await asyncio.gather(*(worker(jobs) for _ in range(WORKERS)))


asyncio.run(main())
