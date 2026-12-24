// The ring's own measurements, in metres. Plain numbers, free of the renderer.
//
// A ring is measured inside the ropes. Its posts stand on the floor at the four
// corners of the frame and run up past the top rope. The ropes don't touch them:
// each is tied back to the post by a turnbuckle, with a pad over the inside end.
// Heights are from the mat, distances from the middle of the ring.
export const floorLevel = -1.02;

// Straight out to a side.
export const ropeLine = 2.44;
export const deckEdge = 2.715;

// Out to a corner, along the diagonal.
export const post = { out: 2.712 * Math.SQRT2, radius: 0.078, top: 1.46 };
export const pads = { out: 3.314, depth: 0.342 };
// The posts again, as places on the floor in the hall's own axes, where the
// sides of the ring face the ramp and the stands.
export const postSpots = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
].map((spot) => spot.map((d) => d * post.out * Math.SQRT1_2));
