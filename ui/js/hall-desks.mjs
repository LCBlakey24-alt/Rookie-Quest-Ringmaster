// Where the commentators sit. Plain numbers, free of the renderer: the 3D hall
// and the floor plan on the booking page both read it.
import { bellTable, chair, clearance, facing, reach, tableOut, timekeeper } from "./hall-plan.mjs";
import { ring } from "./ring-plan.mjs";

// The commentators have the largest desk that fits beside the timekeeper,
// towards the ramp, which keeps the other two open sides clear for a fight. It
// stands in line with the timekeeper's table, or with its back to the
// barricade where that turns in towards the ring.
const crews = [
  { crew: 3, length: 2.5 },
  { crew: 2, length: 1.7 },
  { crew: 1, length: 1 },
];
export const place = ({ x, z, heading }, ahead, along) => [
  x + Math.sin(heading) * ahead + Math.cos(heading) * along,
  z + Math.cos(heading) * ahead - Math.sin(heading) * along,
];
export function commentary({ shape, wall }) {
  const room = chair + 0.24;
  const bell = bellTable(shape, wall);
  for (const desk of crews) {
    const along = timekeeper.length / 2 + 0.28 + desk.length / 2;
    const out = tableOut(shape, wall, along, desk);
    if (out) return { ...desk, heading: timekeeper.heading, x: out, z: -along };
    for (let turn = 0.2; turn < 0.62; turn += 0.01) {
      const at = timekeeper.heading + turn,
        r = reach(shape, wall, at);
      const back = { x: Math.sin(at) * r, z: Math.cos(at) * r, heading: facing(shape, wall, at) };
      const [x, z] = place(back, -room - 0.05, 0);
      const spot = { ...desk, heading: back.heading, x, z };
      const ends = [-1, 1].map((d) => (d * desk.length) / 2);
      const seats = ends.map((d) => place(spot, room, d * 0.9));
      if (seats.some(([u, w]) => clearance(shape, wall, u, w) > -0.01)) continue;
      // Clear of the bell's table and chairs, and of the ring.
      if (Math.max(...seats.map(([, w]) => w)) > -0.72) continue;
      const near = ends.map((d) => place(spot, -0.38, d));
      if (near.some(([u, w]) => w > -0.8 && Math.abs(u - bell) < 0.8)) continue;
      if (near.every(([u, w]) => Math.max(Math.abs(u), Math.abs(w)) > 3.6 + ring.grow)) return spot;
    }
  }
  return null;
}
