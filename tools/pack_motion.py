"""Retarget selected CMU ASF/AMC motions to Ringmaster. See docs/RINGSIDE.md."""
import json
from pathlib import Path
import sys

import numpy as np
from scipy.spatial.transform import Rotation


def rotate(xyz):
    return Rotation.from_euler("xyz", xyz, degrees=True).as_matrix()


def load(folder, key):
    """Forward kinematics. ASF axis defines each joint's local rotation frame."""
    skeleton = (folder / (key.split("_")[0] + ".asf")).read_text()
    bones = {}
    for spec in skeleton.split(":bonedata")[1].split(":hierarchy")[0].split("begin")[1:]:
        fields = {row.split()[0]: row.split()[1:] for row in spec.splitlines() if row.strip()}
        bones[fields["name"][0]] = fields
    channels = {}
    for line in (folder / (key + ".amc")).read_text().splitlines():
        if not line or not line[0].isalpha():
            continue
        name, *values = line.split()
        channels.setdefault(name, []).append([float(v) for v in values])
    source = np.array(channels["root"])
    coords = {"root": source[:, :3] * (.0254 / .45)}
    turns = {"root": rotate(source[:, 3:])}
    for row in skeleton.split(":hierarchy")[1].split("begin")[1].split("end")[0].strip().splitlines():
        parent, *children = row.split()
        for name in children:
            b = bones[name]
            axis = rotate(np.array(b["axis"][:3], dtype=float))
            delta = np.zeros_like(coords["root"])
            for j, key in enumerate(b.get("dof", [])):
                delta[:, "xyz".index(key[-1])] = np.array(channels[name])[:, j]
            turns[name] = turns[parent] @ axis @ rotate(delta) @ axis.T
            length = float(b["length"][0]) * (.0254 / .45)
            offset = np.array(b["direction"], dtype=float) * length
            coords[name] = coords[parent] + turns[name] @ offset
    return coords, turns["root"]



def step(folder, clip, start, stop, leg):
    # A stride from toe-off to contact. Keep actual uneven travel, heel
    # rise and vertical weight change. At runtime scale to the next plant.
    p, _ = load(folder, clip)
    ankle = p[leg + "tibia"][start:stop + 1]
    hip = p["root"][start:stop + 1, 1]
    fraction = (ankle[:, 0] - ankle[0, 0]) / (ankle[-1, 0] - ankle[0, 0])
    phase = np.clip(np.maximum.accumulate(fraction), 0., 1.)
    h = ankle[:, 1]
    lift = h - np.linspace(h[0], h[-1], len(h))
    return np.column_stack((phase, np.maximum(lift, 0), hip - np.linspace(hip[0], hip[-1], len(h))))


def combat(folder, clip, start, impact, stop, facing, leg=False):
    p, _ = load(folder, clip)
    rot = rotate([0, facing, 0]).T
    hip = p["root"]

    def local(name):
        return ((p[name] - hip) @ rot)[start:stop + 1]

    across = local("lclavicle") - local("rclavicle")
    twist = -np.arctan2(across[:, 2], across[:, 0])
    trunk = local("thorax")
    lean = np.arctan2(trunk[:, 2], trunk[:, 1])
    channels = [hip[start:stop + 1, 1], twist, lean]
    for side in "lr":
        channels.extend([local(side + "radius"), local(side + "humerus")])
    if leg:
        channels.extend([local("rtibia"), local("rfemur")])
    a = np.column_stack(channels)
    return {"impact": (impact - start) / (stop - start), "samples": samples(a, 33)}


def pair(folder, subjects, start, stop):
    """Preserve simultaneous weight shifts and shared wrist target in the pair's plane."""
    a, b = [load(folder, name)[0] for name in subjects]
    root_a, root_b = a["root"], b["root"]
    delta = (root_b - root_a)[:, [0, 2]]
    yaw = np.unwrap(np.arctan2(-delta[:, 1], delta[:, 0]))
    gap = np.linalg.norm(delta, axis=1)
    mid = (root_a + root_b) / 2
    # Trial 05 is a pull on the elbow. 10 is a joined-hand turn.
    grip = (a["rradius"] + b["lhumerus"]) / 2 if subjects[0] == "18_05" else (a["rradius"] + b["rradius"]) / 2
    grip -= mid
    along = grip[:, 0]*np.cos(yaw) - grip[:, 2]*np.sin(yaw)
    across = grip[:, 2]*np.cos(yaw) + grip[:, 0]*np.sin(yaw)
    data = np.column_stack((gap, yaw-yaw[start], root_a[:, 1], root_b[:, 1],
                            mid[:, 0]-mid[start, 0], mid[:, 2]-mid[start, 2],
                            along, grip[:, 1], across))
    return samples(data[start:stop+1], 49)


def samples(a, size):
    x = np.arange(len(a))
    values = np.linspace(0, len(a) - 1, size)
    return np.column_stack([np.interp(values, x, col) for col in a.T]).round(4).tolist()


if __name__ == "__main__":
    src = Path(sys.argv[1])
    data = {
        "drag": pair(src, ("18_05", "19_05"), 95, 385),
        "turn": pair(src, ("20_10", "21_10"), 114, 416),
        "advance": samples(step(src, "141_25", 79, 115, "l"), 17),
        "retreat": samples(step(src, "141_31", 103, 136, "l"), 17),
        "sidestep": samples(step(src, "141_33", 304, 344, "r"), 17),
        "jab": combat(src, "14_01", 566, 610, 638, 45),
        "cross": combat(src, "14_01", 622, 651, 704, 45),
        "kick": combat(src, "135_04", 324, 375, 411, 0, True),
        "high": combat(src, "144_05", 744, 801, 866, 0, True),
    }
    out = Path(__file__).resolve().parents[1] / "ui/js/ringside-clips.mjs"
    out.write_text("// Retargeted CMU capture. Generated by tools/pack_motion.py.\nexport default "
                   + json.dumps(data, separators=(",", ":")) + ";\n")
