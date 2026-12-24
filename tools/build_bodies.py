"""Pack MakeHuman's muscle and weight shapes for Ringmaster's wrestlers.

    python3 -I tools/build_bodies.py MAKEHUMAN_DATA_DIR

Writes assets/ringside/{male,female}-shapes.bin: six whole bodies, each kept as
the difference from the packed body, point for point. Released by the MakeHuman
project under CC0 1.0 (see docs/RINGSIDE.md). Run after build_ringside.py.

Each shape is laid on the same joints, so that only the flesh round them
differs: a limb is moved, turned and lengthened with its bone but never made
thicker or thinner, and the trunk goes with the spine. Backs are lined up as
well. Every wrestler lies on the same canvas, so a belly shows at the front.
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np

src = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1] / "assets/ringside"
rig = json.loads((src / "rigs/default.mhskel").read_text())["joints"]

# From spare to full muscle, then the soft one with a belly.
SHAPES = {
    "slim": ("average", "min"),
    "plain": ("average", "average"),
    "cut": ("max", "min"),
    "fit": ("max", "average"),
    "mass": ("max", "max"),
    "soft": ("min", "max"),
}
FACES = {"caucasian": 0.58, "african": 0.42}
STEP = 12000
# What build_ringside.py stretched the library's figure by.
STRETCH = np.array([1.11, 1, 1.12])
GIRTH = 1.01  # of the athletic build, which the shapes are laid out on
STATURE = {"male": 1, "female": 0.93}
# As in ringside-flesh.mjs: arm lengths and how far in shoulders and hips sit.
FRAME = {"male": (0.313, 0.289, 0.018, 0.019), "female": (0.297, 0.263, 0.024, 0.028)}


def ease(x, a, b):
    u = np.clip((x - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def read_obj():
    points, tri, body = [], [], True
    for line in (src / "3dobjs/base.obj").read_text().splitlines():
        items = line.split()
        if not items:
            continue
        if items[0] == "v":
            points.append([float(s) for s in items[1:4]])
        elif items[0] == "g":
            body = items[1] == "body"
        elif items[0] == "f" and body:
            face = [[int(n) - 1 for n in s.split("/")[:2]] for s in items[1:]]
            tri.extend([face[0], a, b] for a, b in zip(face[1:], face[2:]))
    return np.array(points), np.array(tri)


BASE, CORNERS = read_obj()
ORDER = np.unique(CORNERS.reshape(-1, 2), axis=0)[:, 0]


def target(name):
    move = np.zeros_like(BASE)
    rows = [line.split() for line in (src / "targets/macrodetails" / (name + ".target")).read_text().splitlines()
            if line.strip() and line[0] != "#"]
    # The middle of the range is the base mesh itself, and its file is empty.
    for i, *xyz in rows:
        move[int(i)] = [float(n) for n in xyz]
    return move


BONES = ["spine04", "spine02", "neck01", "head"] + [
    b + "." + s for s in "LR" for b in ("upperarm01", "lowerarm01", "wrist", "upperleg01", "lowerleg01", "foot")]


def joint(points, name):
    return points[rig[name + "____head"]].mean(0)


def laid(points):
    """The library's own proportions, from the hips, with the legs one unit long."""
    points = points - (joint(points, "upperleg01.L") + joint(points, "upperleg01.R")) / 2
    points /= -points[:13380, 1].min()
    return points, np.array([np.zeros(3)] + [joint(points, b) for b in BONES])


def swing(a, b):
    """The shortest turn from one direction to another."""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    x, y, z = np.cross(a, b)
    cross = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + cross + cross @ cross / (1 + a @ b)


def drawn_joints(pivots, sex):
    """Where the skin's own joints are at rest, as wide as they are seen."""
    upper, fore, hip, inset = FRAME[sex]
    size = np.array([GIRTH, STATURE[sex], 1])
    at = pivots[:17].copy()
    at[8, 0] -= hip
    at[14, 0] += hip
    for j, side in ((5, 1), (11, -1)):
        first, second = (pivots[j + k + 1] - pivots[j + k] for k in (0, 1))
        at[j, 0] -= side * inset
        at[j + 1] = (at[j] * size + first / np.linalg.norm(first) * upper) / size
        at[j + 2] = (at[j + 1] * size + second / np.linalg.norm(second) * fore) / size
    return at * [GIRTH, 1, 1]


def fitted(points, joints, home, weight):
    """A shape moved from its own joints on to ours."""
    moved = np.zeros_like(points)
    # The trunk is stretched or squeezed along the spine and carried with it.
    line = np.array([-0.2, 0, *joints[1:5, 1], joints[4, 1] + 1])
    shift = np.array([[0, 0]] + [[home[j, k] - joints[j, k] for k in (1, 2)] for j in range(5)])
    shift[0] = shift[1]
    shift = np.vstack([shift, shift[-1]])
    trunk = points.copy()
    for column, k in enumerate((1, 2)):
        trunk[:, k] += np.interp(points[:, 1], line, shift[:, column])
    moved += weight[:, :5].sum(1, keepdims=True) * trunk
    for j in (5, 6, 8, 9, 11, 12, 14, 15):
        bone, own = joints[j + 1] - joints[j], home[j + 1] - home[j]
        turn = swing(bone, own)
        along = (points - joints[j]) @ bone / (bone @ bone)
        # Longer or shorter along the bone only.
        off = points - joints[j] - along[:, None] * bone
        moved += weight[:, [j]] * (home[j] + along[:, None] * own + off @ turn.T)
    for j in (7, 10, 13, 16):
        moved += weight[:, [j]] * (points - joints[j] + home[j])
    return moved


def back(points, weight, rows):
    """How far back the trunk reaches at each height, over the shoulder blades and the seat."""
    trunk = weight[:, :3].sum(1) > 0.7
    found = []
    for y in rows:
        near = trunk & (np.abs(points[:, 1] - y) < 0.03) & (np.abs(points[:, 0]) < 0.15)
        found.append(np.sort(points[near, 2])[:12].mean())
    return np.array(found)


# The heaviest shapes have hard folds where two muscles meet. What sets them apart
# from the middle ones is evened out over the skin, this many times.
EVEN = {"mass": ("fit", 14), "soft": ("plain", 5)}
LINKS = np.unique(np.sort(np.vstack([CORNERS[:, [a, b], 0] for a, b in ((0, 1), (1, 2), (2, 0))]), 1), axis=0)


def evened(field, times):
    count = np.bincount(LINKS.ravel(), minlength=len(BASE))[:, None]
    for _ in range(times):
        near = np.zeros_like(field)
        np.add.at(near, LINKS[:, 0], field[LINKS[:, 1]])
        np.add.at(near, LINKS[:, 1], field[LINKS[:, 0]])
        field = np.where(count > 0, 0.5 * field + 0.5 * near / np.maximum(count, 1), field)
    return field


for sex in ("male", "female"):
    data = (out / (sex + ".bin")).read_bytes()
    n = struct.unpack("<I", data[:4])[0]
    assert n == len(ORDER)
    rows = np.frombuffer(data, np.uint8, 24 * n, 4).reshape(n, 24)
    packed = rows[:, :6].copy().view("<i2") / STEP
    pivots = np.array(json.loads((out / (sex + ".json")).read_text()))
    weight = np.zeros((n, 17))
    for k in range(4):
        j = rows[:, 16 + k].astype(int)
        np.add.at(weight, (np.arange(n), np.where(j > 31, 13, np.where(j > 16, 7, j))), rows[:, 20 + k] / 255)
    home = drawn_joints(pivots, sex)
    # Head, hands and feet keep their packed shape: faces, hair, grips and boots
    # are all fitted to it.
    still = weight[:, [4, 7, 10, 13, 16]].sum(1, keepdims=True)
    face = sum(share * target(f"{kind}-{sex}-young") for kind, share in FACES.items())
    bodies, heads = {}, {}
    moves = {name: target(f"universal-{sex}-young-{muscle}muscle-{load}weight") for name, (muscle, load) in SHAPES.items()}
    for name, (near, times) in EVEN.items():
        moves[name] = moves[near] + evened(moves[name] - moves[near], times)
    for name in SHAPES:
        points, joints = laid(BASE + face + moves[name])
        # Thickness goes with height, and a woman's figure is drawn a little shorter.
        size = STATURE[sex]
        flat = np.array([size, 1, size])
        bodies[name] = fitted(points[ORDER] * flat, joints * flat, home, weight)
        heads[name] = (points[ORDER] - joints[4]) * STRETCH + pivots[4]
    # One line for every back: the athletic one, which every landing is tuned to.
    heights = np.linspace(-0.07, 0.5, 13)
    backs = {name: back(points, weight, heights) for name, points in bodies.items()}
    level = 0.5 * back(packed, weight, heights) + 0.5 * backs["fit"]
    blocks = []
    even = lambda line: np.interp(packed[:, 1], heights, np.convolve(np.pad(line, 2, "edge"), [0.1, 0.2, 0.4, 0.2, 0.1], "valid"))
    for name, points in bodies.items():
        gap = level - backs[name]
        # A heavy back is a little thicker, which the canvas gives way to. Half
        # of the rest is moved to the front and half is taken off the back.
        gap = np.where(gap > 0, gap - np.minimum(0.35 * gap, 0.03), gap)
        firm = np.where(gap > 0.02, 0.5 * (gap - 0.02), 0)
        behind = 1 - ease(points[:, 2], -0.1, 0.05)
        points[:, 2] += (even(gap - firm) + even(firm) * behind) * weight[:, :3].sum(1)
        # A fuller face, below the eyes only.
        fuller = (heads[name] - heads["plain"]) * (1 - ease(packed[:, 1] - pivots[4, 1], 0.03, 0.09))[:, None]
        body = (1 - still) * points + still * (packed + weight[:, [4]] * fuller)
        blocks.append(np.rint((body - packed) * STEP))
        print(sex, name, "back moved mm", (1000 * gap).round().astype(int), "most", np.abs(body - packed).max().round(3))
    whole = np.array(blocks)
    # Both halves are alike, so one is kept, and for each point which one it is.
    mirror = {}
    slot = np.zeros(n, "<u2")
    for i, (x, y, z) in enumerate(np.rint(packed * STEP / 2).astype(int)):
        key = (abs(x), y, z)
        slot[i] = mirror.setdefault(key, len(mirror))
    half = np.zeros((len(SHAPES), len(mirror), 3))
    count = np.bincount(slot, minlength=len(mirror))
    side = np.where(packed[:, 0] < 0, -1, 1)[:, None]
    for s, move in enumerate(whole):
        np.add.at(half[s], slot, move * np.hstack([side, np.ones((n, 2))]))
    half /= count[None, :, None]
    lost = np.abs(half[:, slot] * np.hstack([side, np.ones((n, 2))]) - whole).max() / STEP
    print(sex, len(mirror), "points of", n, "worst difference between the sides mm", round(1000 * lost, 2))
    file = struct.pack("<HHH", n, len(mirror), len(SHAPES)) + slot.tobytes() + np.rint(half).astype("<i2").tobytes()
    (out / (sex + "-shapes.bin")).write_bytes(file)
    print(sex, len(file), "bytes")
