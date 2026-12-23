// Bare skin for the body mesh. The packed skin maps only cover the head, arms,
// hands and shoulders, because everyone used to wear a singlet. The rest of the
// body takes its colour from the nearest painted skin, spread smoothly over the
// mesh, so there is no seam where the painting stops.
import { BufferAttribute } from "../vendor/three/three.module.min.js";

const size = 256;

// Four bytes per vertex: the skin colour, then how far the painted map can be
// trusted there. `pixels` is a size × size RGBA copy of the map.
export function spreadSkin(geometry, pixels) {
  const { position, uv } = geometry.attributes;
  const n = position.count;
  // Vertices are repeated along a UV cut. Treat the copies as one point.
  const ids = new Map(),
    point = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    const key = position.getX(i) + "/" + position.getY(i) + "/" + position.getZ(i);
    if (!ids.has(key)) ids.set(key, ids.size);
    point[i] = ids.get(key);
  }
  const count = ids.size;
  const sum = new Float32Array(count * 3),
    hits = new Uint8Array(count),
    blank = new Uint8Array(count);
  for (let i = 0; i < n; i++) {
    const u = Math.round(uv.getX(i) * size - 0.5),
      v = Math.round((1 - uv.getY(i)) * size - 0.5),
      p = point[i];
    // Average a small patch. One black texel in it means the edge of the paint.
    // Below the hairline nothing that dark is skin. It is the edge of the paint.
    const floor = position.getY(i) > 0.74 ? 36 : 100;
    let r = 0,
      g = 0,
      b = 0,
      whole = true;
    for (let y = v - 1; y <= v + 1; y++)
      for (let x = u - 1; x <= u + 1; x++) {
        const at = 4 * (Math.max(0, Math.min(size - 1, y)) * size + Math.max(0, Math.min(size - 1, x)));
        if (pixels[at] + pixels[at + 1] + pixels[at + 2] < floor) whole = false;
        r += pixels[at];
        g += pixels[at + 1];
        b += pixels[at + 2];
      }
    if (!whole) {
      blank[p] = 1;
      continue;
    }
    sum[3 * p] += r / 9;
    sum[3 * p + 1] += g / 9;
    sum[3 * p + 2] += b / 9;
    hits[p]++;
  }
  const links = Array.from({ length: count }, () => new Set());
  const index = geometry.index.array;
  for (let k = 0; k < index.length; k += 3)
    for (let j = 0; j < 3; j++) {
      const a = point[index[k + j]],
        b = point[index[k + ((j + 1) % 3)]];
      if (a === b) continue;
      links[a].add(b);
      links[b].add(a);
    }
  const source = new Uint8Array(count),
    level = new Float32Array(count);
  for (let i = 0; i < n; i++) level[point[i]] = position.getY(i);
  const painted = (p) => hits[p] > 0 && !blank[p];
  const free = [];
  for (let p = 0; p < count; p++) {
    if (painted(p)) {
      for (let j = 0; j < 3; j++) sum[3 * p + j] /= hits[p];
      source[p] = 1;
    } else free.push(p);
  }
  // Walk outwards from the paint, then relax, which settles quickly. The scalp,
  // lips and palms are other colours, so start from the arms and shoulders and
  // let the head fill only the gaps it encloses, such as those behind the ears.
  const seen = Uint8Array.from(source);
  for (const near of [(y) => y > 0.2 && y < 0.6, () => true]) {
    let edge = [];
    for (let p = 0; p < count; p++) if (source[p] && near(level[p])) edge.push(p);
    while (edge.length) {
      const next = [];
      for (const p of edge)
        for (const q of links[p])
          if (!seen[q]) {
            seen[q] = 1;
            for (let j = 0; j < 3; j++) sum[3 * q + j] = sum[3 * p + j];
            next.push(q);
          }
      edge = next;
    }
  }
  const order = free.filter((p) => seen[p]).map((p) => [p, [...links[p]]]);
  for (let pass = 0; pass < 60; pass++)
    for (const [p, near] of order)
      for (let j = 0; j < 3; j++) {
        let total = 0;
        for (const q of near) total += sum[3 * q + j];
        sum[3 * p + j] = total / near.length;
      }
  const out = new Uint8Array(4 * n);
  for (let i = 0; i < n; i++) {
    const p = point[i];
    for (let j = 0; j < 3; j++) out[4 * i + j] = sum[3 * p + j];
    out[4 * i + 3] = painted(p) ? 255 : 0;
  }
  return new BufferAttribute(out, 4, true);
}

export function skinPixels(image) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(image, 0, 0, size, size);
  return g.getImageData(0, 0, size, size).data;
}
