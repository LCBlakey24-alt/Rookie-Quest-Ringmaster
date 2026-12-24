// The underground places: where wrestlers fight before anybody has heard of them.
// There is no money here, so there is a ring, a ramp and a crowd, and no stage,
// screens, truss or fireworks. Bare concrete, and rusty fence round all of it.
//
// Plain numbers and colours, free of the renderer. ringside-den.mjs builds them.
// A show names its place in `arena.place`. Anything that sorts shows by the size
// of the building sees a school hall, the smallest there is.
import { ring } from "./ring-plan.mjs";

export const denTier = "school";

// half:   from the middle of the ring to the side walls, in metres
// front:  the end wall with the door in it, down the ramp
// back:   the wall behind the main camera
// roof:   the ceiling, or how high the walls go where there is none
// lamps:  bare lamps as [x, y, z, strength], which also light the walls and floor
// tone:   the colour of their light
// sign:   how far in front of the end wall the league's name is painted, how high,
//         and how large, 1 being letters a metre tall
// floor:  what the floor is covered with, and `deck` the ramp
export const dens = {
  warehouse: {
    name: "Empty warehouse",
    half: 11,
    front: -18.2,
    back: 13,
    roof: 7,
    lamps: [
      [-3.5, 5.2, -3.5, 1],
      [3.5, 5.2, -3.5, 1],
      [-3.5, 5.2, 3.5, 1],
      [3.5, 5.2, 3.5, 1],
      [-2.9, 5.2, -10.5, 0.5],
      [2.9, 5.2, -10.5, 0.5],
      [-8.6, 4.4, -8, 0.35],
      [8.6, 4.4, 5, 0.35],
    ],
    tone: [1, 0.86, 0.66],
    air: [0x080706, 0x14100c],
    deck: "concrete",
    sign: [0.03, 5.25, 2],
    level: 0.2,
  },
  carpark: {
    name: "Underground car park",
    half: 12,
    front: -18.2,
    back: 13,
    roof: 6.6,
    lamps: [
      [-3.6, 5.9, -3.4, 0.95],
      [3.6, 5.9, -3.4, 0.95],
      [-3.6, 5.9, 3.4, 0.95],
      [3.6, 5.9, 3.4, 0.95],
      [-2.9, 5.9, -11.5, 0.46],
      [2.9, 5.9, -11.5, 0.46],
      [-9.4, 5.9, 0.5, 0.4],
      [9.4, 5.9, -7, 0.4],
    ],
    tone: [0.84, 1, 0.92],
    air: [0x050706, 0x0d1311],
    deck: "concrete",
    sign: [0.03, 5.05, 1.85],
    level: 0.17,
  },
  pool: {
    name: "Drained swimming pool",
    half: 12.4,
    front: -18.2,
    back: 13.4,
    roof: 7.4,
    lamps: [
      [-3.6, 5.6, -3.6, 1],
      [3.6, 5.6, -3.6, 1],
      [-3.6, 5.6, 3.6, 1],
      [3.6, 5.6, 3.6, 1],
      [-2.9, 5.6, -11, 0.53],
      [2.9, 5.6, -11, 0.53],
      [-10.6, 4.6, -3, 0.45],
      [10.6, 4.6, 3, 0.45],
    ],
    tone: [0.88, 0.98, 1],
    air: [0x05080a, 0x0d1518],
    deck: "tiles",
    sign: [0.03, 5.35, 2],
    level: 0.22,
    // The basin: half its width, its far end, and the height of its edge.
    basin: { half: 9.1, back: 9.6, edge: 0.75 },
  },
  yard: {
    name: "Scrapyard",
    half: 12.5,
    front: -18.6,
    back: 13.4,
    roof: 5.4,
    open: true,
    lamps: [
      [-7.4, 6.4, -7.4, 1.5],
      [7.4, 6.4, -7.4, 1.5],
      [-7.4, 6.4, 7.4, 1.5],
      [7.4, 6.4, 7.4, 1.5],
    ],
    tone: [1, 0.93, 0.8],
    air: [0x070a14, 0x0d1220],
    deck: "steel",
    sign: [0.06, 4.9, 1.35],
    level: 0.16,
    fires: [
      [-5.6, -14.6],
      [5.6, -14.6],
      [-10.6, 8.6],
      [10.6, 8.6],
    ],
  },
  barn: {
    name: "Old barn",
    half: 10.6,
    front: -18.2,
    back: 12.6,
    roof: 7.6,
    lamps: [
      [-3.4, 5, -3.4, 0.95],
      [3.4, 5, -3.4, 0.95],
      [-3.4, 5, 3.4, 0.95],
      [3.4, 5, 3.4, 0.95],
      [-2.9, 5, -10.8, 0.5],
      [2.9, 5, -10.8, 0.5],
    ],
    tone: [1, 0.79, 0.52],
    air: [0x0a0705, 0x17100a],
    deck: "planks",
    sign: [0.16, 3.66, 0.95],
    level: 0.19,
  },
  boiler: {
    name: "Boiler house",
    half: 11.4,
    front: -18.2,
    back: 13,
    roof: 7.2,
    lamps: [
      [-3.6, 5.3, -3.6, 1],
      [3.6, 5.3, -3.6, 1],
      [-3.6, 5.3, 3.6, 1],
      [3.6, 5.3, 3.6, 1],
      [-2.9, 5.3, -11, 0.5],
      [2.9, 5.3, -11, 0.5],
      [-9.6, 2.6, -4, 0.45],
      [9.6, 2.6, 4, 0.45],
    ],
    tone: [1, 0.7, 0.42],
    air: [0x090504, 0x180d08],
    deck: "steel",
    sign: [0.03, 5.4, 1.9],
    level: 0.17,
  },
};

// The same as a room in ringside-rooms.mjs, for whoever asks how a hall is finished.
export const lookOfDen = (base, { tone, air, open }) => ({
  ...base,
  floor: "concrete",
  air,
  lamp: tone,
  beam: tone,
  house: 0.8,
  haze: open ? 0.012 : 0.02,
  feature: null,
  roofing: null,
  uplight: 0.4,
  // There are no show lights to turn the hall another colour. It is only what
  // comes out of the doorway.
  wash: 0.3,
});

// The place a show has, or null for a show in a proper building.
export const denOf = (show) =>
  typeof show?.arena?.place === "string" && Object.hasOwn(dens, show.arena.place) ? show.arena.place : null;

// The fence stands behind the boards round the ring and both sides of the ramp.
export const fence = {
  // From the inside face of the boards to the wire, room for somebody to be
  // bent back over the top rail.
  behind: 0.3,
  // The boards and the wire above them, from the hall's floor.
  boards: 0.93,
  top: 2.75,
  // Half the width left open for the ramp.
  lane: 1.95,
  back: -14.3,
};

// Where the crowd stands: on their feet, up against the wire and a few deep.
// `clear` says who has room, and the numbers come out the same every time.
export const crowd = { deep: 5, gap: 0.6, side: 0.56, first: 0.42 };
export function standingRoom(plan, wall, { spots }) {
  let seed = 29;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const people = [],
    { half, back, basin } = plan;
  const wide = (basin?.half ?? half) - 0.45,
    far = (basin?.back ?? back - 1.2) - 0.45;
  const add = (x, y, z, facing, chance) => {
    const keep = random() < chance;
    const shift = [0.17 * (random() - 0.5), 0.17 * (random() - 0.5), 0.36 * (random() - 0.5)];
    const [coat, look] = [random(), 0.02 + 0.96 * random()];
    if (keep) people.push({ x: x + shift[0], y, z: z + shift[1], facing: facing + shift[2], coat, look });
  };
  // Round the ring, thinner towards the back.
  for (let k = 0; k < crowd.deep; k++)
    for (const { x, z, angle } of spots(wall + fence.behind + crowd.first + k * crowd.gap, crowd.side))
      if (
        Math.abs(x) < wide &&
        z < far &&
        (z > 0 || Math.abs(x) > fence.lane + 0.5) &&
        z > -wall - fence.behind - 3.2
      )
        add(x, 0, z, angle + Math.PI, 0.96 - 0.13 * k);
  // Down both sides of the ramp.
  for (const d of [-1, 1])
    for (let k = 0; k < 4; k++)
      for (let z = -wall - 3.9; z > fence.back + 0.6; z -= crowd.side)
        add(d * (fence.lane + 0.5 + k * crowd.gap), 0, z, Math.atan2(-d * 1.6, -1.1), 0.9 - 0.16 * k);
  // On the edge of the pool, looking down.
  if (basin)
    for (let k = 0; k < 2; k++) {
      for (const d of [-1, 1])
        for (let z = -9; z < basin.back; z += 0.6)
          add(d * (basin.half + 0.45 + k * 0.62), basin.edge, z, (-d * Math.PI) / 2, 0.86 - 0.3 * k);
      for (let x = -basin.half; x < basin.half; x += 0.6)
        add(x, basin.edge, basin.back + 0.45 + k * 0.62, Math.PI, 0.86 - 0.3 * k);
    }
  return people;
}

// How far back the main cameras can go. There is no upper tier to put one on.
export const farthest = (plan) => Math.min(plan.back - 1.1, 11.4 + ring.grow);
