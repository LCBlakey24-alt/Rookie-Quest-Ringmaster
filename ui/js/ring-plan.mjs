// The ring's own measurements, in metres. Plain numbers, free of the renderer.
//
// A ring is measured inside the ropes. Its posts stand on the floor at the four
// corners of the frame and run up past the top rope. The ropes don't touch them:
// each is tied back to the post by a turnbuckle, with a pad over the inside end.
// Heights are from the mat, distances from the middle of the ring.
//
// There are three sizes. The great television companies have a ring of 20 feet a
// side, some smaller ones 18, and most independents one of 16. Every move is laid
// out for the smallest, and `ring.grow` is how much further out the ropes are.
import { OPTIONS, productionModuleIds } from "./arena-kit.mjs";

export const floorLevel = -1.02;
export const sizes = { 16: 0, 18: 0.305, 20: 0.61 };
export const ring = { size: 16, grow: 0, corner: 0 };

// Straight out to a side, and the whole width of the mat.
export let ropeLine = 2.44;
export let canvasWidth = 5.43;
// Where the skirt of the apron hangs, and the edge of the ring for whoever
// measures the walkway at ringside.
export let apronEdge = 2.68;

// Out to a corner, along the diagonal.
export const post = { out: 2.712 * Math.SQRT2, radius: 0.078, top: 1.46 };
export const pads = { out: 3.314, depth: 0.342 };
const usual = { ropeLine, canvasWidth, apronEdge, post: post.out, pads: pads.out };

// The size of the ring a show has with it. A bigger one is equipment, bought or
// hired like the rest. A show without one, or from before there was a choice,
// has the smallest.
export function ringSize(show) {
  const ids = productionModuleIds(show, show?.venueTier);
  return Math.max(16, ...OPTIONS.filter(({ id, ring }) => ring && ids.includes(id)).map(({ ring }) => ring));
}

// Everything that is measured from the ropes goes by the ring in use.
export function useRing(size = 16) {
  const grow = sizes[size] ?? 0,
    corner = grow * Math.SQRT2;
  Object.assign(ring, { size: Object.hasOwn(sizes, size) ? Number(size) : 16, grow, corner });
  ropeLine = usual.ropeLine + grow;
  canvasWidth = usual.canvasWidth + 2 * grow;
  apronEdge = usual.apronEdge + grow;
  post.out = usual.post + corner;
  pads.out = usual.pads + corner;
}

// The posts again, as places on the floor in the hall's own axes, where the
// sides of the ring face the ramp and the stands.
export const postSpots = () =>
  [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ].map((spot) => spot.map((d) => d * post.out * Math.SQRT1_2));
