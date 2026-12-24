"""Build the wrestlers' heads from MakeHuman's CC0 shape targets.

python3 tools/build_faces.py <makehuman/data folder> <folder of the low-poly eyes>

Each head is a full recipe: ancestry, age and build, then the brow, eyes, nose,
cheeks, mouth and jaw. It is stored as an offset from the packed body, for the
points of the head and the top of the neck only, so the body, the rig and every
hold stay as they are. See docs/RINGSIDE.md for the source.
"""
import json
import sys
from pathlib import Path

import numpy as np

ASSETS = Path(__file__).resolve().parents[1] / "assets/ringside"
EYE = {"male": 0.757, "female": 0.824}
# What the packed bodies are made of, from tools/build_ringside.py.
BASE = {"caucasian": 0.58, "african": 0.42}
STRETCH = np.array([1.11, 1, 1.12])

# ancestry (caucasian, african, asian), age 0-1, fat, then the features. A
# positive number is the first of a target's two directions named here.
PAIRS = ["incr/decr", "up/down", "forward/backward", "out/in", "convex/concave", "compress/uncompress"]
HEADS = {
    "male": {
        # A square-jawed heavyweight with a heavy brow.
        "Slab": ((0.85, 0.15, 0), 0.22, 0.1, {
            "head-square": 0.42, "chin-width": 0.55, "chin-prominent": 0.5, "chin-bones": 0.5, "chin-height": 0.25,
            "forehead-nubian": -0.35, "eyebrows-trans-forward": 0.41, "eyebrows-trans-up": -0.2, "nose-width1": 0.45,
            "nose-hump": 0.5, "nose-scale-horiz": 0.35, "cheek-bones": 0.45, "mouth-scale-horiz": 0.35,
            "mouth-upperlip-volume": -0.35, "eye-height2": -0.35, "neck-scale-horiz": 0.4}),
        # Lean and sharp, long nose.
        "Hawk": ((1, 0, 0), 0.1, -0.7, {
            "head-oval": 0.35, "head-rectangular": 0.3, "chin-prominent": 0.35, "chin-width": -0.25, "chin-height": 0.35,
            "cheek-bones": 0.7, "cheek-volume": -0.8, "nose-scale-depth": 0.45, "nose-hump": 0.6, "nose-scale-horiz": -0.12,
            "nose-point-up": -0.4, "eyebrows-trans-forward": 0.25, "eyebrows-angle-up": -0.35, "eye-corner2-up": 0.3,
            "mouth-lowerlip-volume": -0.2, "mouth-upperlip-volume": -0.45}),
        # Broad cheekbones, strong flat brow.
        "Anvil": ((0.1, 0.05, 0.85), 0.1, 0.05, {
            "head-square": 0.21, "chin-width": 0.4, "chin-prominent": 0.4, "chin-bones": 0.45, "cheek-bones": 0.6,
            "eyebrows-trans-forward": 0.3, "eyebrows-trans-up": -0.12, "nose-width2": 0.3, "nose-scale-depth": 0.3,
            "mouth-scale-horiz": 0.25, "neck-scale-horiz": 0.35}),
        # Young and clean cut.
        "Ace": ((0.8, 0.1, 0.1), 0, -0.35, {
            "head-oval": 0.25, "chin-prominent": 0.45, "chin-cleft": 0.9, "chin-width": 0.2, "cheek-bones": 0.45,
            "cheek-volume": -0.4, "nose-scale-horiz": -0.3, "nose-width1": -0.25, "eyebrows-trans-forward": 0.17,
            "eye-scale": 0.15, "mouth-lowerlip-volume": 0.3, "mouth-scale-horiz": 0.15}),
        # Strong wide nose and full mouth, hard cheekbones.
        "Titan": ((0, 1, 0), 0.05, -0.15, {
            "head-square": 0.18, "chin-prominent": 0.5, "chin-width": 0.4, "chin-bones": 0.45, "cheek-bones": 0.65,
            "cheek-volume": -0.3, "eyebrows-trans-forward": 0.3, "nose-scale-depth": 0.3, "mouth-lowerlip-volume": -0.45, "mouth-upperlip-volume": -0.5, "neck-scale-horiz": 0.3}),
        # Narrow, high forehead, quick eyes.
        "Flash": ((0.05, 0.95, 0), 0, -0.8, {
            "head-oval": 0.5, "chin-width": -0.2, "chin-prominent": 0.45, "cheek-bones": 0.6, "cheek-volume": -0.6,
            "nose-scale-horiz": -0.35, "nose-width2": -0.25, "eyebrows-trans-forward": 0.19, "eye-corner2-up": 0.35,
            "eye-scale": 0.15, "mouth-lowerlip-volume": -0.45, "mouth-upperlip-volume": -0.45}),
        # An old hand: sunk cheeks, bent nose, lined eyes.
        "Veteran": ((0.75, 0.25, 0), 0.72, -0.2, {
            "head-rectangular": 0.45, "chin-prominent": 0.5, "chin-width": 0.35, "chin-bones": 0.4, "cheek-bones": 0.45,
            "cheek-inner": -0.4, "eye-bag": 0.7, "eyebrows-trans-forward": 0.47, "eyebrows-trans-up": -0.25,
            "nose-hump": 0.65, "nose-width1": 0.55, "nose-point-width": 0.4, "mouth-upperlip-volume": -0.5}),
        # A big round bruiser with a second chin.
        "Boulder": ((0.6, 0.3, 0.1), 0.2, 0.95, {
            "head-round": 0.45, "chin-width": 0.5, "chin-prominent": 0.3, "neck-double": 0.55, "neck-scale-horiz": 0.55,
            "eyebrows-trans-forward": 0.39, "eyebrows-trans-up": -0.23, "nose-scale-horiz": 0.4, "nose-width1": 0.35,
            "nose-volume": 0.35, "eye-height2": -0.4, "mouth-scale-horiz": 0.25}),
        # Dark brow, straight nose, strong chin.
        "Matador": ((0.65, 0.2, 0.15), 0.12, -0.3, {
            "head-diamond": 0.25, "chin-prominent": 0.45, "chin-triangle": 0.35, "cheek-bones": 0.55, "cheek-volume": -0.35,
            "nose-greek": 0.55, "nose-scale-depth": 0.3, "eyebrows-trans-forward": 0.3, "eye-height2": -0.15,
            "mouth-lowerlip-volume": 0.35}),
        # Wide jaw and wide nose, set low.
        "Rhino": ((0.15, 0.5, 0.35), 0.2, 0.45, {
            "head-square": 0.33, "chin-width": 0.65, "chin-bones": 0.5, "chin-prominent": 0.35, "nose-width1": 0.55,
            "nose-width2": 0.45, "nose-compression-compress": 0.35, "eyebrows-trans-forward": 0.44, "eyebrows-trans-up": -0.25,
            "cheek-bones": 0.5, "neck-scale-horiz": 0.55, "eye-height2": -0.3}),
    },
    "female": {
        "Valkyrie": ((1, 0, 0), 0, -0.55, {
            "head-oval": 0.4, "chin-prominent": 0.2, "chin-triangle": 0.35, "cheek-bones": 0.7, "cheek-volume": -0.35,
            "nose-scale-horiz": -0.45, "nose-width1": -0.4, "nose-point-up": 0.2, "eye-scale": 0.35, "eye-corner2-up": 0.35,
            "mouth-lowerlip-volume": 0.5, "mouth-upperlip-volume": 0.45, "eyebrows-angle-up": 0.2}),
        "Siren": ((0.6, 0.25, 0.15), 0, -0.45, {
            "head-invertedtriangular": 0.4, "chin-triangle": 0.5, "cheek-bones": 0.65, "cheek-volume": -0.25,
            "nose-scale-horiz": -0.35, "nose-greek": 0.35, "eye-scale": 0.4, "eye-corner2-up": 0.45,
            "mouth-lowerlip-volume": 0.75, "mouth-upperlip-volume": 0.7, "mouth-cupidsbow": 0.5}),
        "Lotus": ((0.05, 0, 0.95), 0, -0.45, {
            "head-oval": 0.3, "chin-triangle": 0.35, "cheek-bones": 0.45, "nose-scale-horiz": -0.25, "eye-scale": 0.3,
            "eye-corner2-up": 0.25, "mouth-lowerlip-volume": 0.45, "mouth-upperlip-volume": 0.4}),
        "Queen": ((0, 1, 0), 0, -0.4, {
            "head-oval": 0.35, "chin-prominent": 0.2, "cheek-bones": 0.7, "cheek-volume": -0.3, "nose-width2": -0.3,
            "nose-scale-horiz": -0.2, "eye-scale": 0.35, "eye-corner2-up": 0.4, "mouth-lowerlip-volume": -0.45,
            "mouth-upperlip-volume": -0.4, "mouth-cupidsbow": 0.4}),
        "Fury": ((0.8, 0.2, 0), 0.1, -0.5, {
            "head-diamond": 0.3, "chin-prominent": 0.35, "chin-width": 0.2, "cheek-bones": 0.75, "cheek-volume": -0.55,
            "nose-hump": 0.35, "nose-scale-horiz": -0.25, "eye-scale": 0.2, "eyebrows-trans-forward": 0.2,
            "eyebrows-angle-up": -0.25, "mouth-lowerlip-volume": 0.3}),
        "Comet": ((0.7, 0, 0.3), 0, -0.2, {
            "head-round": 0.2, "chin-triangle": 0.45, "cheek-bones": 0.35, "nose-point-up": 0.45, "nose-scale-horiz": -0.4,
            "nose-scale-vert": -0.25, "eye-scale": 0.5, "mouth-lowerlip-volume": 0.45, "mouth-upperlip-volume": 0.3,
            "mouth-scale-horiz": -0.15}),
        "Matron": ((0.55, 0.45, 0), 0.38, 0.35, {
            "chin-width": 0.25, "chin-prominent": 0.25, "cheek-bones": 0.5, "nose-scale-horiz": -0.1, "eye-scale": 0.2,
            "eye-bag": 0.3, "neck-scale-horiz": 0.25, "mouth-lowerlip-volume": 0.35}),
        "Panther": ((0.1, 0.75, 0.15), 0, -0.55, {
            "head-diamond": 0.2, "chin-triangle": 0.3, "chin-prominent": 0.25, "cheek-bones": 0.8, "cheek-volume": -0.45,
            "nose-width1": -0.3, "nose-scale-horiz": -0.3, "eye-corner2-up": 0.55, "eye-scale": 0.25,
            "mouth-lowerlip-volume": 0.35}),
    },
}

# Every head starts from these. The packed body is broad and heavy browed.
COMMON = {
    "male": {},
    "female": {
        "head-scale-horiz": -0.15, "chin-bones": -0.2, "chin-width": -0.1, "cheek-bones": -0.4, "eyebrows-trans-forward": -0.35,
        "eyebrows-trans-up": 0.35, "eyebrows-angle-up": 0.25, "eye-scale": 0.15, "eye-height2": 0.25, "neck-scale-horiz": -0.35, "mouth-angles": 0.5,
    },
}


def smooth(x, a, b):
    u = np.clip((x - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def main():
    src = Path(sys.argv[1])
    lines = (src / "3dobjs/base.obj").read_text().splitlines()
    points = np.array([[float(s) for s in line.split()[1:4]] for line in lines if line.startswith("v ")])
    corners = set()
    for line in lines:
        if line.startswith("g ") and line.split()[1] != "body":
            break
        if line.startswith("f "):
            corners.update(tuple(int(n) - 1 for n in s.split("/")[:2]) for s in line.split()[1:])
    # The packed order: each point once for every place it has on the skin map.
    order = np.array(sorted(corners))[:, 0]
    cache = {}

    def target(name):
        if name not in cache:
            files = list((src / "targets").glob(f"*/{name}.target"))
            shift = np.zeros_like(points)
            data = np.loadtxt(files[0])
            shift[data[:, 0].astype(int)] = data[:, 1:]
            cache[name] = shift
        return cache[name]

    def feature(name, strength):
        """One feature either way. Paired ones move both sides of the face."""
        sides = ("l-", "r-") if name.split("-")[0] in ("eye", "cheek") else ("",)
        total = np.zeros_like(points)
        for side in sides:
            full = side + name
            found = [full] if list((src / "targets").glob(f"*/{full}.target")) else []
            if strength > 0 and found:
                total += strength * target(full)
                continue
            for pair in PAIRS:
                up, down = pair.split("/")
                stem = full[: -len(up) - 1] if full.endswith("-" + up) else full
                names = f"{stem}-{up}", f"{stem}-{down}"
                if all(list((src / "targets").glob(f"*/{n}.target")) for n in names):
                    total += abs(strength) * target(names[0] if strength > 0 else names[1])
                    break
            else:
                raise SystemExit("No target " + full)
        return total

    # The eyeballs, held by the same points as in the source.
    ball, sockets = set(), []
    for line in (Path(sys.argv[2]) / "low-poly.obj").read_text().splitlines():
        if line.startswith("f "):
            ball.update(tuple(int(n) - 1 for n in s.split("/")[:2]) for s in line.split()[1:])
    rows = (Path(sys.argv[2]) / "low-poly.mhclo").read_text().splitlines()
    scales = [row.split() for row in rows if "_scale " in row]
    for row in rows[[r.startswith("verts ") for r in rows].index(True) + 1 :]:
        if len(row.split()) not in (1, 9):
            break
        sockets.append([float(s) for s in row.split()])

    def fit(rows, v):
        scale = [abs(v[int(a), "xyz".index(k[0])] - v[int(b), "xyz".index(k[0])]) / float(l) for k, a, b, l in scales]
        return np.array([
            v[int(r[0])] if len(r) == 1 else np.array(r[3:6]) @ v[[int(i) for i in r[:3]]] + np.array(r[6:]) * scale
            for r in rows])

    for kind in ("male", "female"):
        raw = (ASSETS / f"{kind}.bin").read_bytes()
        n = int.from_bytes(raw[:4], "little")
        packed = np.frombuffer(raw, "<i2", offset=4, count=12 * n).reshape(n, 12)[:, :3] / 12000
        assert n == len(order)
        young = {race: target(f"{race}-{kind}-young") for race in ("caucasian", "african", "asian")}
        old = {race: target(f"{race}-{kind}-old") for race in young}
        lean, fat = (target(f"universal-{kind}-young-maxmuscle-{w}") for w in ("averageweight", "maxweight"))
        thin = target(f"universal-{kind}-young-maxmuscle-minweight")
        base = points + 0.74 * lean + 0.35 * fat + sum(w * young[race] for race, w in BASE.items())
        # The scale of the packed body, measured against it.
        size = np.linalg.lstsq(
            np.column_stack((base[order, 1], np.ones(n))), packed[:, 1], rcond=None)[0][0]
        away = np.linalg.lstsq(np.column_stack((base[order, 1], np.ones(n))), packed[:, 1], rcond=None)[0][1]
        deep = np.linalg.lstsq(
            np.column_stack((base[order, 2], np.ones(n))), packed[:, 2], rcond=None)[0][1]
        # Every point of the source, with what it holds the eyes by, where it is packed.
        x, y, z = (base * size * STRETCH + (0, away, deep)).T
        face = y - EYE[kind]
        share = smooth(face, -0.2, -0.13)
        # The throat thickens, but not the slope to the shoulder that the straps lie on.
        below = 1 - smooth(face, -0.11, -0.06)
        share *= (1 - below * smooth(np.abs(x), 0.062, 0.095)) * (1 - below * smooth(-z, 0.01, 0.05))
        # Only points that some head moves are stored.
        chosen = np.flatnonzero(share[order] > 0)
        heads, eyes = [], []
        for name, (race, age, weight, features) in HEADS[kind].items():
            shift = np.zeros_like(points)
            for ancestry, w in zip(("caucasian", "african", "asian"), race):
                shift += w * ((1 - age) * young[ancestry] + age * old[ancestry]) - BASE.get(ancestry, 0) * young[ancestry]
            # Take off the weight the body carries in its face, then this head's own.
            shift += 0.35 * (lean - fat)
            shift += max(weight, 0) * 0.6 * (fat - lean) + max(-weight, 0) * 0.35 * (thin - lean)
            for key, strength in [*COMMON[kind].items(), *features.items()]:
                shift += feature(key, strength)
            move = shift * size
            # The bodies were packed 11% wide and 12% deep. A skull is not. The
            # ears and the back of the head come in with the face.
            move[:, 0] -= (0.085 if kind == "male" else 0.06) * x
            move[:, 2] -= 0.06 * (z - 0.06)
            # Keep the eyes on their line, where the lids meet and the paint is.
            lids = np.exp(-((np.abs(x) - 0.035) ** 2 + face ** 2) / 0.02 ** 2) * (z > 0.08)
            move[:, 1] -= (move[:, 1] * lids).sum() / lids.sum()
            move *= share[:, None]
            heads.append(move[order][chosen])
            here = np.column_stack((x, y, z))
            eyes.append(fit(sockets, here + move) - fit(sockets, here))
        seen = np.array(sorted(ball))[:, 0]
        whole = [np.vstack((h, e[seen])) for h, e in zip(heads, eyes)]
        step = np.array([np.abs(h).max() / 127 for h in whole])
        with (ASSETS / f"{kind}-heads.bin").open("wb") as file:
            np.array([len(heads), len(chosen), len(seen)], "<u4").tofile(file)
            step.astype("<f4").tofile(file)
            chosen.astype("<u2").tofile(file)
            for h, s in zip(whole, step):
                np.rint(h / s).astype("i1").tofile(file)
        print(kind, len(chosen), "points,", {k: round(float(1000 * s * 127), 1) for k, s in zip(HEADS[kind], step)})


main()
