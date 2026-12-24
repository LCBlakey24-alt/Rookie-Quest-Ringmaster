"""Pack MakeHuman's CC0 eyebrows, eyelashes and hair for the packed bodies.

python3 tools/build_hair.py <makehuman/data folder> <folder with eyebrows, eyelashes and hair>

Each part is fitted to the packed body by the binding that comes with it, and
written as the plain mesh `ringside-model.mjs` reads. Its picture is trimmed,
made smaller and saved as WebP. See docs/RINGSIDE.md for the source.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ASSETS = Path(__file__).resolve().parents[1] / "assets/ringside"
MIX = [("caucasian-{}-young", 0.58), ("african-{}-young", 0.42),
       ("universal-{}-young-maxmuscle-maxweight", 0.35), ("universal-{}-young-maxmuscle-averageweight", 0.74)]
STRETCH = np.array([1.11, 1, 1.12])
BROWS = ["eyebrow001", "eyebrow002", "eyebrow004", "eyebrow008", "eyebrow009", "eyebrow010", "eyebrow012"]
LASHES = ["eyelashes01", "eyelashes02"]
HAIR = {"bob01": 1024, "ponytail01": 1024}


def obj(file):
    vs, uv, tri = [], [], []
    for line in file.read_text().splitlines():
        it = line.split()
        if not it:
            continue
        if it[0] == "v":
            vs.append([float(s) for s in it[1:4]])
        elif it[0] == "vt":
            uv.append([float(s) for s in it[1:3]])
        elif it[0] == "f":
            face = [[int(n) - 1 for n in s.split("/")[:2]] for s in it[1:]]
            tri.extend([face[0], a, b] for a, b in zip(face[1:], face[2:]))
    return np.array(vs), np.array(uv), np.array(tri)


def wrap(folder, v):
    """Fit a part to the body `v` by its source binding."""
    _, uv, tri = obj(next(folder.glob("*.obj")))
    rows = next(folder.glob("*.mhclo")).read_text().splitlines()
    scale, points = np.ones(3), []
    for row in rows:
        if "_scale " in row:
            axis, a, b, length = row.split()
            k = "xyz".index(axis[0])
            scale[k] = abs(v[int(a), k] - v[int(b), k]) / float(length)
    start = [row.startswith("verts ") for row in rows].index(True) + 1
    for row in rows[start:]:
        it = row.split()
        if len(it) == 1 and it[0].isdigit():
            points.append(v[int(it[0])])
        elif len(it) == 9:
            a = np.array([float(s) for s in it])
            points.append(a[3:6] @ v[a[:3].astype(int)] + a[6:] * scale)
        elif points and it:
            break
    return np.array(points), uv, tri


def encode(name, v, uv, tri):
    seams, faces = np.unique(tri.reshape(-1, 2), axis=0, return_inverse=True)
    vi, ti = seams.T
    corners = tri[:, :, 0]
    n = np.zeros_like(v)
    a, b, c = v[corners].transpose(1, 0, 2)
    np.add.at(n, corners, np.cross(b - a, c - a)[:, None])
    n /= np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True))
    data = np.rint(np.column_stack((v[vi], n[vi], uv[ti])) * 12000).astype("<i2")
    with (ASSETS / (name + ".bin")).open("wb") as file:
        np.array([len(vi)], "<u4").tofile(file)
        data.tofile(file)
        faces.astype("<u2").tofile(file)
    return len(vi), len(tri)


def picture(folder, name, size):
    file = next(f for f in folder.glob("*.png") if "normal" not in f.name)
    image = Image.open(file).convert("RGBA")
    # Work with the colour multiplied by how solid it is, so clear pixels do
    # not bleed into the edges, then divide it out again.
    rgba = np.asarray(image, np.float32) / 255
    rgba[..., :3] *= rgba[..., 3:]
    layers = [Image.fromarray(rgba[..., k]).resize((size, size), Image.BOX) for k in range(4)]
    small = np.dstack([np.asarray(x) for x in layers])
    alpha = small[..., 3:]
    mean = small[..., :3].reshape(-1, 3).sum(0) / alpha.sum()
    small[..., :3] = np.where(alpha > 0.02, small[..., :3] / np.maximum(alpha, 0.02), mean)
    out = ASSETS / (name + ".webp")
    Image.fromarray(np.uint8(np.clip(small, 0, 1) * 255 + 0.5)).save(out, quality=82, method=6, exact=True)
    solid = alpha[..., 0] > 0.6
    light = (small[..., :3][solid] @ [0.3, 0.59, 0.11]).mean()
    print(f"{out.name}: {out.stat().st_size // 1024} KB, mean brightness {light:.3f}")


def main():
    data, system = Path(sys.argv[1]), Path(sys.argv[2])
    lines = (data / "3dobjs/base.obj").read_text().splitlines()
    source = np.array([[float(s) for s in line.split()[1:4]] for line in lines if line.startswith("v ")])
    corners = set()
    for line in lines:
        if line.startswith("g ") and line.split()[1] != "body":
            break
        if line.startswith("f "):
            corners.update(tuple(int(n) - 1 for n in s.split("/")[:2]) for s in line.split()[1:])
    order = np.array(sorted(corners))[:, 0]
    for kind in ("male", "female"):
        v = source.copy()
        for key, w in MIX:
            shift = np.loadtxt(data / "targets/macrodetails" / (key.format(kind) + ".target"))
            v[shift[:, 0].astype(int)] += w * shift[:, 1:]
        raw = (ASSETS / f"{kind}.bin").read_bytes()
        n = int.from_bytes(raw[:4], "little")
        packed = np.frombuffer(raw, "<i2", offset=4, count=12 * n).reshape(n, 12)[:, :3] / 12000
        v *= STRETCH
        size, _ = np.linalg.lstsq(np.column_stack((v[order, 1], np.ones(n))), packed[:, 1], rcond=None)[0]
        v = v * size
        v += (packed - v[order])[packed[:, 1] > 0.3].mean(0)
        for group, names in (("eyebrows", BROWS), ("eyelashes", LASHES), ("hair", HAIR)):
            for name in names:
                print(kind, name, *encode(f"{kind}-{name}", *wrap(system / group / name, v)))
    for name in BROWS:
        picture(system / "eyebrows" / name, name, 512)
    for name in LASHES:
        picture(system / "eyelashes" / name, name, 512)
    for name, size in HAIR.items():
        picture(system / "hair" / name, name, size)


main()
