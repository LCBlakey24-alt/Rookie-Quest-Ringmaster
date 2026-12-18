"""Compile CC0 MakeHuman hm08 geometry into Ringmaster's 47-joint runtime meshes.

See docs/RINGSIDE.md for sources. Pass a directory with the source data.
Only numerical geometry is processed here. The OBJ's UV seams are preserved.
"""
import json
import sys
from pathlib import Path

import numpy as np

# The first 17 transforms keep their original indices. Each hand follows
# with three joints per digit, thumb first.
fingers = [f"finger{digit}-{segment}.{side}" for side in "LR"
           for digit in range(1, 6) for segment in range(1, 4)]

src = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1] / "assets/ringside"
out.mkdir(exist_ok=True)
rig = json.loads((src / "default.mhskel").read_text())
weights = json.loads((src / "default_weights.mhw").read_text())["weights"]


def obj(file, body=False):
    vs, uv, tri = [], [], []
    for line in file.read_text().splitlines():
        items = line.split()
        if not items:
            continue
        if items[0] == "v":
            vs.append([float(s) for s in items[1:4]])
        elif items[0] == "vt":
            uv.append([float(s) for s in items[1:3]])
        elif items[0] == "g" and body and items[1] != "body":
            break
        elif items[0] == "f":
            face = [[int(n) - 1 for n in s.split("/")[:2]] for s in items[1:]]
            tri.extend([face[0], a, b] for a, b in zip(face[1:], face[2:]))
    return np.array(vs), np.array(uv), np.array(tri)


def wrap(directory, v):
    """Fit hair, brows and eyes using the source barycentric binding."""
    base = src / directory / Path(directory).name
    _, uv, tri = obj(base.with_suffix(".obj"))
    rows = base.with_suffix(".mhclo").read_text().splitlines()
    scale = np.ones(3)
    for i, row in enumerate(rows):
        if row.startswith("verts "):
            break
        if "_scale " in row:
            axis, a, b, length = row.split()
            k = "xyz".index(axis[0])
            scale[k] = abs(v[int(a), k] - v[int(b), k]) / float(length)
    result = []
    for row in rows[i+1:]:
        if row.startswith("material "):
            continue
        if not row.strip() or not row.strip()[0].isdigit():
            break
        a = np.fromstring(row, dtype=float, sep=" ")
        if len(a) == 1:
            result.append(v[int(a[0])])
        elif len(a) == 9:
            result.append(a[3:6] @ v[a[:3].astype(int)] + a[6:] * scale)
        else:
            break
    return np.array(result), uv, tri


def joint_index(name):
    # Pelvis, lumbar, thorax, neck, head, then six bones per side.
    if name in fingers:
        return 17 + fingers.index(name)
    side = 5 if name.endswith(".L") else 11
    for prefix, offset in [("upperarm",0), ("lowerarm",1),
                           ("metacarpal",2), ("wrist",2), ("upperleg",3),
                           ("lowerleg",4), ("foot",5), ("toe",5)]:
        if name.startswith(prefix):
            return side + offset
    if name.startswith(("pelvis", "root", "spine05")):
        return 0
    if name.startswith(("spine03", "spine04")):
        return 1
    if name.startswith(("spine", "clavicle", "breast", "shoulder")):
        return 2
    return 3 if name.startswith("neck") else 4


def normals(v, f):
    n = np.zeros_like(v)
    a, b, c = v[f].transpose(1, 0, 2)
    np.add.at(n, f, np.cross(b-a, c-a)[:, None])
    return n / np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True))


def encode(name, v, uv, tri, skin=None):
    seams, faces = np.unique(tri.reshape(-1, 2), axis=0, return_inverse=True)
    vi, ti = seams.T
    vertex = np.column_stack((v[vi], normals(v, tri[:, :, 0])[vi], uv[ti]))
    # 8 signed fixed-point components, then four joint indices and weights.
    data = np.rint(vertex * 12000).astype("<i2").view("u1")
    if skin is not None:
        vw = skin[vi]
        joints = np.argsort(-vw, axis=1)[:, :4]
        w = np.take_along_axis(vw, joints, axis=1)
        w = np.rint(w / w.sum(axis=1, keepdims=True) * 255).astype(int)
        w[:, 0] += 255 - w.sum(axis=1)
        data = np.column_stack((data, joints, w)).astype("u1")
    with (out / (name + ".bin")).open("wb") as file:
        file.write(np.array([len(vi)], dtype="<u4").tobytes())
        file.write(data.tobytes())
        file.write(faces.astype("<u2").tobytes())


def features(kind, v, tri, scale):
    """Pack sparse facial targets in the same UV seam order as the body."""
    vi = np.unique(tri.reshape(-1, 2), axis=0)[:, 0]
    shapes = [
        {"chin-bones": .55, "chin-width": .68, "chin-prominent": .41},
        {"l-cheek-bones": .6, "r-cheek-bones": .6, "l-cheek-volume": .5, "r-cheek-volume": .5},
        {"nose-scale-depth": .74, "nose-width2": .83},
        {"mouth-scale-horiz": .43, "mouth-upperlip-volume": .63, "mouth-lowerlip-volume": .58},
        {"l-eye-bag": .63, "r-eye-bag": .63},
    ]
    original = normals(v, tri[:, :, 0])
    with (out / (kind + "-face.bin")).open("wb") as file:
        for group in shapes:
            shift = np.zeros_like(v)
            for name, strength in group.items():
                data = np.loadtxt(src / "face" / (name + "-incr.target"))
                shift[data[:, 0].astype(int)] += data[:, 1:] * strength * scale
            dn = normals(v + shift, tri[:, :, 0]) - original
            packed = np.column_stack((shift[vi] * 30000, dn[vi] * 12000)).round().astype("<i2")
            changed = np.flatnonzero(packed.any(axis=1))
            np.array([len(changed)], dtype="<u2").tofile(file)
            np.column_stack((changed, packed[changed])).astype("<i2").tofile(file)


def build(kind):
    v, uv, tri = obj(src / "base.obj", True)
    for key, influence in [(f"caucasian-{kind}-young", 0.58), (f"african-{kind}-young", 0.42),
                           (f"universal-{kind}-young-maxmuscle-maxweight", 0.35),
                           (f"universal-{kind}-young-maxmuscle-averageweight", 0.74)]:
        delta = np.loadtxt(src / (key + ".target"))
        v[delta[:, 0].astype(int)] += influence * delta[:, 1:]
    hip = (v[rig["joints"]["upperleg01.L____head"]].mean(0) +
           v[rig["joints"]["upperleg01.R____head"]].mean(0)) / 2
    v -= hip
    height = -v[:13380, 1].min()
    v /= height
    v[:, 0] *= 1.11
    v[:, 2] *= 1.12
    def pivot(b):
        return v[rig["joints"][b+"____head"]].mean(0)
    bones = ["spine04", "spine02", "neck01", "head"]
    bones += [b+"."+s for s in "LR" for b in ("upperarm01","lowerarm01","wrist","upperleg01","lowerleg01","foot")]
    pivots = np.array([np.zeros(3)] + [pivot(b) for b in bones + fingers])
    skin = np.zeros((len(v), len(pivots)))
    for name, values in weights.items():
        ix, wt = np.array(values).T
        skin[ix.astype(int), joint_index(name)] += wt
    # Rounded boots. Remove individual toe contours under the soles.
    for i in [10,16]:
        foot = skin[:,i] > .6
        z = v[:,2] - pivots[i,2]
        toes = foot & (z > .08)
        v[toes,1] = np.maximum(v[toes,1], -.99)
        v[foot,0] = (v[foot,0] - pivots[i,0])*1.08 + pivots[i,0]
    encode(kind, v, uv, tri, skin)
    features(kind, v, tri, np.array([1.11, 1, 1.12]) / height)
    (out / (kind+".json")).write_text(json.dumps(pivots.round(6).tolist()))
    # Source accessory offsets are in original model units. wrap() applies the
    # same scaling as the base through the reference vertices.
    for group in ["eyes/low-poly", "eyebrows/eyebrow005", "hair/short04", "hair/short01", "hair/long01", "hair/afro01"]:
        encode(kind+"-"+group.split("/")[1], *wrap(group, v))
    # Record only the UV triangles of the exposed head, neck, arms and hands.
    exposed = (v[:,1] > .59) | ((abs(v[:,0]) > .20) & (v[:,1] > .04)) | (abs(v[:,0]) > .47)
    np.asarray(uv[tri[exposed[tri[:,:,0]].any(1),:,1]], dtype="<f4").tofile(src / (kind + ".uv"))
    print(kind, pivots[:11].round(3))


for model in ("male", "female"):
    build(model)
