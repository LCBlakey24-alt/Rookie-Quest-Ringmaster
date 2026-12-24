// Where a sponsor's name can go on a ring, whatever its shape: the middle of the
// mat, any corner of it, along any side, on any side of the apron, and on the pads
// or the post of any corner. Plain geometry, free of the renderer, so the match, the booking
// board and the Arena Workshop all mean the same place by the same name.
//
// A ring is seen from above with the stage at the top. Headings run clockwise
// from there in radians. Sides are numbered clockwise from the one by the stage,
// and corner 1 is the first corner clockwise from side 1.
const tau = 2 * Math.PI;

const names = {
  corner: "Corner",
  side: "Side",
  apron: "Apron side",
  pad: "Pads on corner",
  post: "Ring post",
};
export const onMat = ["middle", "corner", "side"];

// A ring with `sides` equal sides, `apothem` from its middle to each of them. The
// cage has a corner towards the stage instead of a side.
export function ringShape(sides, apothem, cornerFirst = false) {
  const step = tau / sides,
    first = cornerFirst ? step / 2 : 0;
  return {
    sides,
    apothem,
    step,
    // Out to a corner, and the length of a side.
    out: apothem / Math.cos(step / 2),
    side: 2 * apothem * Math.tan(step / 2),
    // Which way side or corner `n` lies.
    towards: (kind, n) => first + (n - 1) * step + (["corner", "pad", "post"].includes(kind) ? step / 2 : 0),
  };
}
export const reach = (heading, far) => [far * Math.sin(heading), -far * Math.cos(heading)];
export const outline = (shape, inset = 0) =>
  Array.from({ length: shape.sides }, (_, i) =>
    reach(shape.towards("corner", i + 1), shape.out - inset / Math.cos(shape.step / 2)),
  );

// Every place of the kinds asked for, as { id, kind, n, heading, name }.
export function spotsOn(shape, kinds = onMat) {
  const { sides } = shape;
  return kinds.flatMap((kind) =>
    kind === "middle"
      ? [{ id: "middle", kind, n: 0, heading: 0, name: "Middle of the mat" }]
      : Array.from({ length: sides }, (_, i) => {
          const n = i + 1,
            heading = shape.towards(kind, n),
            turn = ((heading % tau) + tau) % tau;
          const by =
            Math.min(turn, tau - turn) < 1e-6
              ? ", by the stage"
              : Math.abs(turn - tau / 2) < 1e-6
                ? ", facing the main camera"
                : "";
          return { id: `${kind}-${n}`, kind, n, heading, name: `${names[kind]} ${n}${by}` };
        }),
  );
}

// Lettering at this heading reads from outside the ring, unless that would turn
// it away from the main camera, which looks from the foot of the plan.
export function turned(heading) {
  const turn = ((((heading + tau / 2) % tau) + tau * 1.5) % tau) - tau / 2;
  return Math.abs(turn) > tau / 4 + 1e-6;
}

/*
  Who has which part of the mat, as { spot: deal }. `sold` holds the brands that
  bought their way on to it: the main sponsor, `mat`, and the second, `corners`.
  `chosen` is where the show has put them. A sponsor it says nothing about has its
  usual place, the middle for one and every corner for the other, and nobody who
  has paid is ever left off.
*/
export const matDeals = ["mat", "corners"];
export function matPlan(shape, sold = {}, chosen = {}) {
  const spots = spotsOn(shape),
    plan = {};
  for (const { id } of spots)
    if (matDeals.includes(chosen?.[id]) && sold?.[chosen[id]]) plan[id] = chosen[id];
  for (const deal of matDeals) {
    if (!sold?.[deal] || Object.values(plan).includes(deal)) continue;
    const usual = spots.filter(({ kind }) => kind === (deal === "mat" ? "middle" : "corner")),
      free = usual.filter(({ id }) => !plan[id]);
    const left = free.length ? free : spots.filter(({ id }) => !plan[id]).slice(0, 1);
    for (const { id } of left.length ? left : usual) plan[id] = deal;
  }
  return plan;
}
