"""Pack finer skin weights for the bodies, from MakeHuman's own CC0 rig.

The packed bodies are weighted to the 47 joints the game animates. MakeHuman has
more: a collarbone and a shoulder blade, and two bones along each upper arm,
forearm and thigh so that a turn is shared out along the limb. The game works
those out from the pose (see ui/js/ringside-flesh.mjs) and only draws with them.

Pass a directory with base.obj, default.mhskel and default_weights.mhw. Writes
assets/ringside/body-joints.bin: four joints and four weights for every vertex,
in the order of male.bin and female.bin, which share it.
"""
import json
import sys
from pathlib import Path

import numpy as np

src = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1] / "assets/ringside"
fingers = [f"finger{digit}-{segment}.{side}" for side in "LR"
           for digit in range(1, 6) for segment in range(1, 4)]
# After the 47 joints of the rig, one of each for the left and the right.
extra = ["collar", "blade", "armRoot", "elbow", "foreTwist", "hip", "thighRoot", "knee"]


def joint(name):
    if name in fingers:
        return 17 + fingers.index(name)
    right = name.endswith(".R")
    side = 11 if right else 5
    more = {"clavicle": "collar", "shoulder01": "blade", "upperarm01": "armRoot",
            "lowerarm02": "foreTwist", "pelvis": "hip", "upperleg01": "thighRoot"}
    stem = name.split(".")[0]
    if stem in more:
        return 47 + 2 * extra.index(more[stem]) + right
    for prefix, offset in [("upperarm", 0), ("lowerarm", 1), ("metacarpal", 2), ("wrist", 2),
                           ("upperleg", 3), ("lowerleg", 4), ("foot", 5), ("toe", 5)]:
        if name.startswith(prefix):
            return side + offset
    if name.startswith(("root", "spine05")):
        return 0
    if name.startswith(("spine03", "spine04")):
        return 1
    if name.startswith(("spine", "breast")):
        return 2
    return 3 if name.startswith("neck") else 4


def corners(file):
    """The body's triangle corners as (vertex, texture) pairs."""
    tri = []
    for line in file.read_text().splitlines():
        items = line.split()
        if not items:
            continue
        if items[0] == "g" and items[1] != "body":
            break
        if items[0] == "f":
            face = [[int(n) - 1 for n in s.split("/")[:2]] for s in items[1:]]
            tri.extend([face[0], a, b] for a, b in zip(face[1:], face[2:]))
    return np.array(tri)


weights = json.loads((src / "default_weights.mhw").read_text())["weights"]
order = np.unique(corners(src / "base.obj").reshape(-1, 2), axis=0)[:, 0]
skin = np.zeros((order.max() + 1, 47 + 2 * len(extra)))
for name, values in weights.items():
    ix, wt = np.array(values).T
    ix = ix.astype(int)
    keep = ix < len(skin)
    np.add.at(skin, (ix[keep], joint(name)), wt[keep])
skin /= np.maximum(skin.sum(axis=1, keepdims=True), 1e-9)

# The arm turns about a joint that lies deep under the deltoid, so skin on the
# neck's side of it would swing up into a corner when the arm is lowered. There it
# goes with the collarbone and the blade instead. Measured on the packed male
# body, whose points are in this order.
base = np.frombuffer((out / "male.bin").read_bytes(), "<i2", offset=4, count=12 * len(order))
at = np.zeros((len(skin), 3))
at[order] = base.reshape(-1, 12)[:, :3] / 12000
pivots = np.array(json.loads((out / "male.json").read_text()))
step = lambda x, a, b: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1))
column = lambda name, right: 47 + 2 * extra.index(name) + right
used = np.zeros(len(skin), bool)
used[order] = True
for right in (0, 1):
    shoulder, elbow = pivots[5 + 6 * right], pivots[6 + 6 * right]
    along = (at - shoulder) @ ((elbow - shoulder) / np.linalg.norm(elbow - shoulder))
    above = step(at[:, 1] - shoulder[1], -0.06, 0.03)
    # Under the arm it stays with the ribs further out, or an armhole would be
    # drawn up with every raised arm.
    kept = step(along, -0.03 - 0.045 * above, 0.1 - 0.05 * above)
    freed = np.zeros(len(skin))
    for j in (column("armRoot", right), 5 + 6 * right):
        freed += skin[:, j] * (1 - kept)
        skin[:, j] *= kept
    skin[:, column("blade", right)] += freed * 0.5
    skin[:, column("collar", right)] += freed * 0.5 * above
    skin[:, 2] += freed * 0.5 * (1 - above)

# Even out what is left of the steps round the shoulders.
tri = corners(src / "base.obj")[:, :, 0]
pairs = np.unique(np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), axis=1), axis=0)
degree = np.bincount(pairs.ravel(), minlength=len(skin))[:, None]
soft = np.zeros(len(skin))
for right in (0, 1):
    near = np.linalg.norm(at - pivots[5 + 6 * right], axis=1)
    soft = np.maximum(soft, 1 - step(near, 0.12, 0.2))
soft = (soft * used)[:, None]
for _ in range(14):
    around = np.zeros_like(skin)
    np.add.at(around, pairs[:, 0], skin[pairs[:, 1]])
    np.add.at(around, pairs[:, 1], skin[pairs[:, 0]])
    skin += 0.5 * soft * (around / np.maximum(degree, 1) - skin)

# Elbows and knees bend through a joint of their own that takes half the angle,
# so the skin goes round them in two steps and keeps its thickness.
for side, right in ((5, 0), (11, 1)):
    for upper, name in ((0, "elbow"), (3, "knee")):
        a, b = side + upper, side + upper + 1
        middle = 47 + 2 * extra.index(name) + right
        both = skin[:, a] + skin[:, b]
        t = np.divide(skin[:, b], both, out=np.zeros(len(both)), where=both > 0)
        skin[:, middle] = both * (1 - np.abs(2 * t - 1))
        skin[:, a] = both * np.maximum(0, 1 - 2 * t)
        skin[:, b] = both * np.maximum(0, 2 * t - 1)

skin = skin[order]
ranked = np.argsort(-skin, axis=1, kind="stable")[:, :5]
w = np.take_along_axis(skin, ranked, axis=1)
# The fourth fades to nothing as a fifth comes up to it, so the skin does not step
# where one takes over from the other. The strongest hardly change.
joints, w = ranked[:, :4], w[:, :4] - w[:, 4:] ** 2 / np.maximum(w[:, :4], 1e-9)
print("weight of a fifth joint: worst", np.sort(skin, axis=1)[:, -5].max().round(3))
w = np.rint(w / w.sum(axis=1, keepdims=True) * 255).astype(int)
w[:, 0] += 255 - w.sum(axis=1)
joints[w == 0] = 0
(out / "body-joints.bin").write_bytes(np.column_stack((joints, w)).astype("u1").tobytes())
print(len(order), "vertices")
