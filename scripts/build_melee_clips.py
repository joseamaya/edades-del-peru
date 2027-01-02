"""Cut the combat clips the figures add to `Sword_Regular_A` out of the pinned CC0 pack, without its mesh.

Usage: python3 scripts/build_melee_clips.py [--out=src/assets/models/melee_clips.glb]

Same source and digest as `build_human_base.mjs`; the clips keep their bone names, which are the figures' own.
"""

import hashlib
import json
import struct
import sys
import urllib.request

PIN = "1e83864f55ff8646e929ac9b73faa75df29161de"
URL = f"https://raw.githubusercontent.com/Dallolz/moorfall-assets/{PIN}/animations/UAL2.glb"
SHA256 = "0815dd05531cae9bc313fc9c0ba81330bc72f8e19ec45f73738e74ddc5796a43"
CLIPS = {
    "Sword_Regular_A_Rec",
    "Sword_Regular_B",
    "Sword_Regular_B_Rec",
    "Sword_Regular_C",
    "Sword_Block",
    "Idle_Shield_Loop",
}
WIDTH = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}


def main() -> None:
    out_path = next((a[6:] for a in sys.argv[1:] if a.startswith("--out=")), "src/assets/models/melee_clips.glb")
    with urllib.request.urlopen(URL) as response:
        glb = response.read()
    if hashlib.sha256(glb).hexdigest() != SHA256:
        raise SystemExit("UAL2.glb: SHA-256 mismatch")
    length = struct.unpack("<I", glb[12:16])[0]
    source = json.loads(glb[20 : 20 + length])
    binary = glb[20 + length + 8 :]

    data, accessors, views, kept = bytearray(), [], [], {}

    def keep(index: int) -> int:
        if index not in kept:
            accessor = dict(source["accessors"][index])
            view = source["bufferViews"][accessor["bufferView"]]
            if accessor["componentType"] != 5126 or view.get("byteStride"):
                raise SystemExit("expected packed floats")
            size = accessor["count"] * WIDTH[accessor["type"]] * 4
            start = view.get("byteOffset", 0) + accessor.pop("byteOffset", 0)
            views.append({"buffer": 0, "byteOffset": len(data), "byteLength": size})
            data.extend(binary[start : start + size])
            accessor["bufferView"] = len(views) - 1
            accessors.append(accessor)
            kept[index] = len(accessors) - 1
        return kept[index]

    def moves(target: dict) -> bool:
        # The figures have their own limb lengths: only the root and the hips travel.
        name = source["nodes"][target["node"]]["name"]
        return target["path"] == "rotation" or (target["path"] == "translation" and name in ("root", "pelvis"))

    animations = []
    for clip in source["animations"]:
        if clip["name"] not in CLIPS:
            continue
        samplers, channels = [], []
        for channel in clip["channels"]:
            if not moves(channel["target"]):
                continue
            sampler = clip["samplers"][channel["sampler"]]
            samplers.append({**sampler, "input": keep(sampler["input"]), "output": keep(sampler["output"])})
            channels.append({"sampler": len(samplers) - 1, "target": channel["target"]})
        animations.append({"name": clip["name"], "samplers": samplers, "channels": channels})
    if len(animations) != len(CLIPS):
        raise SystemExit("missing clips in the pack")

    document = {
        "asset": source["asset"],
        "scene": 0,
        "scenes": source["scenes"],
        "nodes": [{k: v for k, v in node.items() if k not in ("mesh", "skin")} for node in source["nodes"]],
        "animations": animations,
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(data)}],
    }
    text = json.dumps(document, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    with open(out_path, "wb") as out:
        out.write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(data)))
        out.write(struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(data), b"BIN\0") + data)
    print(f"{out_path}: {len(animations)} clips, {(28 + len(text) + len(data)) / 1024:.0f} KB")


if __name__ == "__main__":
    main()
