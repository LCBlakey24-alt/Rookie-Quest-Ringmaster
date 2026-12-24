"""Bake the wrestlers' skin from the CC0 MakeHuman skin packs.

    python3 tools/bake_skin.py <folder> [name ...]

<folder> holds the unpacked `skins/` folders of the system pack, Skins 01 and
Skins 02 as `system`, `skins01` and `skins02`. Needs NumPy and Pillow. With no
names it bakes everything.

Only skin that ring gear leaves bare is written. The rest of each source map is
replaced by plain skin colour, so the files hold nothing that is under clothing.
"""

import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SIZE = 2048
ASSETS = Path(__file__).resolve().parent.parent / "assets" / "ringside"

# name: (source map, how far its colour is evened out between the eyes and body)
SKINS = {
    "male-young": "system/skins/young_caucasian_male2/young_lightskinned_male_diffuse2.png",
    "male-grown": "system/skins/middleage_caucasian_male/middleage_lightskinned_male_diffuse.png",
    "male-veteran": "system/skins/old_caucasian_male/old_lightskinned_male_diffuse.png",
    "male-freckled": "skins02/skins/toigo_light_skin_male_freckles/young_lightskinned_male_diffuse_Freckles.png",
    "male-tan": "skins02/skins/toigo_light_skin_male_bronze/young_lightskinned_male_diffuse_Bronze.png",
    "male-dark": "skins02/skins/mindfront_skin_male_african_middleage/skin_male_african_middleage.png",
    "male-dark-young": "system/skins/young_african_male/young_darkskinned_male_diffuse.png",
    "male-dark-veteran": "system/skins/old_african_male/old_darkskinned_male_diffuse.png",
    "female-young": "system/skins/young_caucasian_female2/young_lightskinned_female_diffuse2.png",
    "female-grown": "system/skins/middleage_caucasian_female/middleage_lightskinned_female_diffuse.png",
    "female-fair": "system/skins/young_asian_female/young_lightskinned_female_diffuse3.png",
    "female-freckled": "skins01/skins/toigo_light_skin_female_freckles/young_lightskinned_female_diffuse_freckles.png",
    "female-tan": "skins01/skins/cutoff3d_indian_female_skin/indian_skin2e.png",
    "female-dark": "system/skins/young_african_female/young_darkskinned_female_diffuse.png",
    "female-dark-grown": "system/skins/middleage_african_female/middleage_darkskinned_female_diffuse.png",
}
# The sculpted muscle and pore map, and the photographed body hair beside it.
RELIEF = "skins02/skins/mindfront_skin_male_african_middleage/skin_male_african_middleage_NRM.png"
HAIR = "skins02/skins/mindfront_skin_male_african_middleage/skin_male_african_middleage_SPEC.png"
EYE = {"male": 0.757, "female": 0.824}


def body(model):
    raw = (ASSETS / f"{model}.bin").read_bytes()
    n = struct.unpack_from("<I", raw)[0]
    rows = np.frombuffer(raw, "<i2", n * 12, 4).reshape(n, 12) / 12000.0
    faces = np.frombuffer(raw, "<u2", -1, 4 + 24 * n).reshape(-1, 3).astype(int)
    return rows[:, 0:3], rows[:, 3:6], rows[:, 6:8], faces


def raster(uv, faces, values, size):
    """Per-vertex values spread over the map, and where the map is used."""
    out = np.zeros((size, size, values.shape[1]), np.float32)
    used = np.zeros((size, size), bool)
    px = np.stack([uv[:, 0] * size - 0.5, (1 - uv[:, 1]) * size - 0.5], 1)
    for i, j, k in faces:
        a, b, c = px[i], px[j], px[k]
        det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(det) < 1e-9:
            continue
        low = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int), 0)
        high = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int), size - 1)
        if (high < low).any():
            continue
        x, y = np.meshgrid(np.arange(low[0], high[0] + 1), np.arange(low[1], high[1] + 1))
        u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / det
        v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / det
        w = 1 - u - v
        inside = (u > -1e-3) & (v > -1e-3) & (w > -1e-3)
        value = w[..., None] * values[i] + u[..., None] * values[j] + v[..., None] * values[k]
        out[y[inside], x[inside]] = value[inside]
        used[y[inside], x[inside]] = True
    return out, used


def smooth(x, a, b):
    u = np.clip((x - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def bare(model, at):
    """Skin outside the smallest ring gear for this body. Mirrors ringside-outfit.mjs."""
    x, y, z = np.abs(at[..., 0]), at[..., 1], at[..., 2]
    arm = x + 0.16 * y + 0.028 * (1 - smooth(y, 0.42, 0.53))
    if model == "male":
        hem = -0.142 + 0.4 * np.maximum(x - 0.02, 0)
        return ((y > 0.115) | (y < hem + 0.012)) & (y > -0.56)
    neck = EYE[model] - 0.156 - 0.107 * (1 - smooth(x, 0.025, 0.134)) * smooth(z, -0.043, 0.107)
    waist = (y > 0.154) & (y < 0.262)
    thigh = (y > -0.56) & (y < -0.25) & (x < 0.36)
    return (y > neck) | ((arm > 0.284) & (y > 0.04)) | (x > 0.47) | waist | thigh


# The hairline of ringside-locks.mjs: its height over the eyes by the angle round
# the head from the forehead, and the middle of the skull from front to back.
HAIRLINE = [
    (0, 0.068), (0.42, 0.071), (0.8, 0.055), (1.08, 0.03), (1.25, -0.012), (1.42, 0.0),
    (1.6, 0.03), (1.95, 0.012), (2.25, -0.045), (np.pi, -0.072),
]
MIDDLE = {"male": 0.07, "female": 0.038}


def bald(image, model, at, used):
    """Paint out the cropped hair these photographs have on the scalp. The game
    grows its own, in any colour, and some wrestlers have none."""
    high = at[..., 1] - EYE[model]
    angle = np.arctan2(np.abs(at[..., 0]), at[..., 2] - MIDDLE[model])
    inside = high - np.interp(angle, *zip(*HAIRLINE))
    brow = used & (np.abs(at[..., 0]) < 0.035) & (high > 0.036) & (high < 0.054) & (at[..., 2] > 0.08)
    tone = np.median(image[brow], axis=0) * 0.97
    # Stray hairs reach a little past the line, and are darker than the skin.
    dark = np.clip((0.86 - image.mean(2) / tone.mean()) / 0.2, 0, 1)
    dark = blur(dark[..., None], 5)[..., 0] * smooth(inside, -0.034, -0.02)
    share = np.maximum(smooth(inside, -0.016, 0), np.clip(1.6 * dark, 0, 1)) * (used & (high > -0.09))
    return image + (tone - image) * share[..., None]


def spread(image, known, passes=24):
    """Carry the edge of the paint outwards, so filtering never meets a gap."""
    image, known = image.copy(), known.copy()
    for _ in range(passes):
        total = np.zeros_like(image)
        count = np.zeros(known.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            near = np.roll(known, (dy, dx), (0, 1))
            total += np.roll(image, (dy, dx), (0, 1)) * near[..., None]
            count += near
        grow = ~known & (count > 0)
        image[grow] = total[grow] / count[grow][:, None]
        known |= grow
    return image, known


def blur(image, radius):
    """Three box passes, near enough a Gaussian."""
    for axis in (0, 1):
        for _ in range(3):
            pad = [(0, 0)] * image.ndim
            pad[axis] = (radius + 1, radius)
            run = np.cumsum(np.pad(image, pad, mode="edge"), axis=axis, dtype=np.float64)
            top = np.take(run, range(2 * radius + 1, run.shape[axis]), axis)
            low = np.take(run, range(0, run.shape[axis] - 2 * radius - 1), axis)
            image = ((top - low) / (2 * radius + 1)).astype(np.float32)
    return image


def depth(slope, position, uv, faces):
    """How far each point of the body stands out for the sculpt's slopes to be
    true, in metres. Least squares along every edge, with a slight pull to zero."""
    _, point = np.unique(np.round(position * 12000).astype(int), axis=0, return_inverse=True)
    point = point.ravel()
    n = point.max() + 1
    a, b, c = (faces[:, k] for k in range(3))
    e1, e2 = position[b] - position[a], position[c] - position[a]
    d1, d2 = uv[b] - uv[a], uv[c] - uv[a]
    det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]
    good = np.abs(det) > 1e-12
    det = np.where(good, det, 1)[:, None]
    along = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det
    across = (e2 * d1[:, :1] - e1 * d2[:, :1]) / det
    along /= np.linalg.norm(along, axis=1, keepdims=True) + 1e-12
    across /= np.linalg.norm(across, axis=1, keepdims=True) + 1e-12
    middle = uv[faces].mean(1)
    x, y = (np.clip((v * SIZE).astype(int), 0, SIZE - 1) for v in (middle[:, 0], 1 - middle[:, 1]))
    here = blur(slope, 3)[y, x]
    rise = -(here[:, :1] * along + here[:, 1:] * across)
    start, end, step = [], [], []
    for i, j in ((a, b), (b, c), (c, a)):
        use = good & (point[i] != point[j])
        start.append(point[i][use])
        end.append(point[j][use])
        step.append(((position[j] - position[i]) * rise).sum(1)[use])
    start, end, step = map(np.concatenate, (start, end, step))
    pull = 0.02
    degree = np.bincount(start, minlength=n) + np.bincount(end, minlength=n) + pull

    def spring(h):
        d = h[end] - h[start]
        return np.bincount(end, d, n) - np.bincount(start, d, n) + pull * h

    h = np.zeros(n)
    rest = np.bincount(end, step, n) - np.bincount(start, step, n)
    way = rest / degree
    size = rest @ way
    for _ in range(600):
        push = spring(way)
        amount = size / (way @ push)
        h += amount * way
        rest -= amount * push
        eased = rest / degree
        size, last = rest @ eased, size
        way = eased + size / last * way
    return h[point]


def pixels(folder, path):
    image = Image.open(folder / path).convert("RGB")
    if image.size != (SIZE, SIZE):
        image = image.resize((SIZE, SIZE), Image.LANCZOS)
    return np.asarray(image, np.float32)


def save(name, image, quality):
    path = ASSETS / f"{name}.webp"
    Image.fromarray(np.clip(np.round(image), 0, 255).astype(np.uint8)).save(path, quality=quality, method=6)
    print(f"{path.name}: {path.stat().st_size / 1024:.0f} KB")


def main():
    folder, names = Path(sys.argv[1]), sys.argv[2:]
    tones = {}
    for model in ("male", "female"):
        wanted = [n for n in SKINS if n.startswith(model + "-") and (not names or n in names)]
        relief = model == "male" and (not names or "relief" in names)
        if not wanted and not relief:
            continue
        position, _, uv, faces = body(model)
        at, used = raster(uv, faces, position, SIZE)
        shown = used & bare(model, at)
        y, x = at[..., 1], np.abs(at[..., 0])
        # The colour a complexion is matched to: the upper arms and shoulders.
        arm = shown & (x > 0.24) & (x < 0.42) & (y > 0.3)
        for name in wanted:
            image = pixels(folder, SKINS[name])
            tone = image[arm].mean(0)
            image = bald(image, model, at, used)
            image[~shown] = tone
            image, _ = spread(image, shown)
            save(f"skin-{name}", image, 84)
            tones[name] = [round(float(v)) for v in tone]
        if relief:
            slope = pixels(folder, RELIEF)[..., :3] / 127.5 - 1
            slope = slope[..., :2] / np.maximum(slope[..., 2:], 0.35)
            # The sculpt stops dead at the hairline behind the neck.
            nape = 1 - 0.85 * smooth(y, 0.53, 0.6) * (1 - smooth(at[..., 2], -0.03, 0.03))
            slope *= nape[..., None]
            # Hair is darker than the skin round it on the shine map.
            shine = pixels(folder, HAIR).mean(2)
            strand = np.clip((blur(shine[..., None], 14)[..., 0] - shine) / 46, 0, 1)
            strand *= shown & (y < 0.52) & (x < 0.5)
            packed = np.dstack([127.5 + 127.5 * np.clip(slope, -1, 1), 255 * strand])
            packed[~shown] = (127.5, 127.5, 0)
            packed, _ = spread(packed, shown, 6)
            save("skin-relief", packed, 88)
            # The same muscles as real depth, a signed byte per vertex in tenths
            # of a millimetre, for the outline of the body.
            high = depth((packed[..., :2] / 127.5 - 1).astype(np.float32), position, uv, faces)
            high *= (1 - smooth(position[:, 1], 0.5, 0.58)) * (1 - smooth(np.abs(position[:, 0]), 0.45, 0.53))
            high *= smooth(position[:, 1], -0.6, -0.5)
            form = np.clip(np.round(high * 10000), -127, 127).astype(np.int8)
            (ASSETS / "body-form.bin").write_bytes(form.tobytes())
            print(f"body-form.bin: {len(form)} vertices, {form.min() / 10} to {form.max() / 10} mm")
    print(json.dumps(tones))


main()
