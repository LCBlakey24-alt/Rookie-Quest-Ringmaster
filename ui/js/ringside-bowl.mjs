// The stands and the shell of the hall: steps, folding chairs, fascias, the
// ribbon board and the walls, all following the hall's floor plan.
import * as T from "../vendor/three/three.module.min.js";
import { around, bayPoint, chords, crossing, messageRuns, openings, slice } from "./hall-plan.mjs";
import { baySeats } from "./ringside-crowd.mjs";
import { wallFinish } from "./ringside-stageset.mjs";

const steel = 0x344051;

export function grandstands(scene, room, set) {
  const { look, rows, floor, trim, accent, last, radius, roof, stands, open } = room;
  const { box, wall, panel, curtain, flare, stepLight } = set;
  const [backWall, shade, light] = look.walls;
  const { shape, bays, rows: lines } = stands[0];
  // Every straight piece of a row, `distance` out, where `clear` allows it.
  const pieces = (distance, turn, clear, draw) => {
    for (const [j, bay] of bays.entries())
      for (const [a, b] of openings(bay, distance, clear))
        for (const chord of chords(slice(bay, a, b), distance, turn))
          draw({ ...chord, sx: Math.sin(chord.angle), sz: Math.cos(chord.angle) }, j);
  };
  // The same, for a row that carries one message all the way round.
  const boarded = (distance, turn, clear, draw) => {
    const row = [];
    pieces(distance, turn, clear, (piece) => row.push(piece));
    messageRuns(row).forEach((along, i) => draw(row[i], along, i));
  };
  // Balconies and walls leave the whole stage end open.
  const front = Math.min(radius * 0.87, 10.2);
  const offStage = (x, z) => z >= 0 || Math.abs(x) >= 10.2;
  const offWall = (x, z) => z >= 0 || Math.abs(x) >= front;

  const span = Math.max(42, radius * 2 + 1);
  box(0, -1.18, 0, span, 0.29, span, look.ground);
  // One-sided ceiling keeps the overhead replay camera clear in low halls. Some
  // buildings have a vault or a dome of their own instead.
  if (!look.vaulted) {
    const ceiling = new T.Mesh(
      new T.PlaneGeometry(span, span),
      new T.MeshBasicMaterial({ color: look.ceiling }),
    );
    ceiling.position.y = roof;
    ceiling.rotation.x = Math.PI / 2;
    ceiling.name = "Ceiling";
    scene.add(ceiling);
  }

  // A folding chair under each fan on the arena floor, set back a little so a
  // seated fan's hips land on it.
  const chair = (x, y, z, angle) => {
    const ahead = [Math.sin(angle), Math.cos(angle)];
    box(x - ahead[0] * 0.08, y + 0.4, z - ahead[1] * 0.08, 0.44, 0.05, 0.42, 0x262b35, angle);
    box(x + ahead[0] * 0.17, y + 0.64, z + ahead[1] * 0.17, 0.42, 0.4, 0.035, 0x1d222b, angle);
  };
  // Stepped grandstands share exact rise, run and aisle clearance with the seats.
  lines.forEach(({ distance, y, flat }, r) => {
    if (flat) {
      for (const bay of bays)
        for (const { x, z, angle } of baySeats(bay, lines[r], open)) chair(x, y, z, angle);
      return;
    }
    // Close the cut ends of the stands beside the stage, up to each row's
    // floor, so nobody sees out of the building between them and the set. The
    // walkway behind each tier is closed as well, back to the next row or wall.
    // Rows nearer the ring end at the ramp instead.
    if (crossing(shape, distance, 10.2) > 10) {
      const next = lines[r + 1] ?? { distance: radius + 0.4, y };
      const top = Math.max(y, next.y - 0.61),
        start = -crossing(shape, distance - 0.4, 10.2),
        end = -crossing(shape, next.distance - 0.35, 10.2);
      for (const d of [-1, 1])
        box(d * 10.24, (top - 1.03) / 2, (start + end) / 2, 0.08, top + 1.03, start - end, look.risers[0]);
    }
    pieces(distance, Math.PI / 24, open, ({ x, z, angle, width }) =>
      box(x, y - 0.31, z, width + 0.012 * distance ** 0.5, 0.61, 0.8, look.risers[r % 2], angle),
    );
    for (const bay of bays) {
      // A gangway between every pair of bays.
      const p = bayPoint(bay, distance - 0.32, 0);
      if (open(p.x, p.z)) box(p.x, y, p.z, 0.144, 0.06, 0.16, look.seats, p.angle);
      // Steady lamps in the risers mark both sides of each aisle.
      if (rows < 9) continue;
      for (const u of [0.063, 0.937]) {
        const lamp = bayPoint(bay, distance - 0.42, u);
        if (open(lamp.x, lamp.z)) stepLight(lamp.x, y - 0.09, lamp.z, lamp.angle);
      }
    }
  });
  if (floor) {
    // The lower bowl rises behind a padded wall with an LED ribbon board.
    const { distance, y: base } = lines[floor];
    const height = base + 1.15;
    boarded(distance - 0.5, Math.PI / 16, open, ({ x, z, sx, sz, angle, width }, run) => {
      const w = width + 0.02;
      box(x, height / 2 - 1.03, z, w, height, 0.16, 0x0d1626, angle);
      panel(x - sx * 0.09, height - 1.36, z - sz * 0.09, w - 0.02, 0.46, angle + Math.PI, run);
      box(x - sx * 0.02, height - 1.01, z - sz * 0.02, w, 0.05, 0.24, steel, angle);
    });
  }
  // More chairs in front of a stage that stands further off.
  for (const { bays, rows, open: clear } of stands.slice(1))
    for (const line of rows)
      for (const bay of bays)
        for (const { x, z, angle } of baySeats(bay, line, clear)) chair(x, line.y, z, angle);
  // Tiers meet at the concourse. Do not build any balcony over the runway.
  for (let start = floor; start < rows; start += 9) {
    const edge = lines[Math.min(rows, start + 9) - 1],
      r = edge.distance + 1.04,
      y = edge.y + 0.61;
    boarded(r, Math.PI / 12, offStage, ({ x, z, sx, sz, angle, width }, run, j) => {
      box(x, y, z, width + 0.06, 1.09, 0.52, look.fascia ?? 0x091422, angle);
      const at = (back) => [x - sx * back, z - sz * back];
      const [ex, ez] = at(0.282);
      for (const d of [-1, 1]) box(ex, y + d * 0.52, ez, width, 0.06, 0.066, d > 0 ? accent : trim, angle);
      const [px, pz] = at(0.275);
      if (look.gilt) {
        // Plaster panels in gilded frames, with a boss between them.
        const count = Math.max(1, Math.round(width / 1.1)),
          run = width / count;
        for (let i = 0; i < count; i++) {
          const along = (i - (count - 1) / 2) * run,
            bx = px + sz * along,
            bz = pz - sx * along;
          box(bx, y, bz, run - 0.16, 0.66, 0.03, 0xcfae62, angle);
          box(bx - sx * 0.02, y, bz - sz * 0.02, run - 0.28, 0.54, 0.03, look.fascia, angle);
          box(bx - sx * 0.04, y, bz - sz * 0.04, 0.24, 0.24, 0.05, 0xdcc07c, angle);
        }
      } else if (rows > 6 || j % 3 === 0) panel(px, y, pz, width - 0.02 * r, 0.86, angle + Math.PI, run);
      const [lx, lz] = at(0.31);
      if (rows >= 9 && j % 2 === 0) flare(lx, y + 0.45, lz, 1.57);
    });
  }
  const height = roof - last.y,
    suite = rows >= 18;
  let j = 0;
  pieces(radius, Math.PI / 12, offWall, ({ x, z, sx, sz, angle, width }) => {
    const at = (back, along = 0) => [x - sx * back + sz * along, z - sz * back - sx * along];
    if (look.curtained) {
      curtain(x, last.y + height / 2, z, width + 0.02, height, angle + Math.PI);
    } else {
      wall(x, last.y + height / 2, z, width + 0.03, height, backWall, angle);
      const count = Math.max(1, Math.round(width / (radius * 0.0534))),
        step = (width * 0.91) / count;
      for (let i = 0; i < count; i++) {
        const shift = step * (i - (count - 1) / 2);
        const [px, pz] = at(0.12, shift),
          [rx, rz] = at(0.16, shift);
        const tone = (i - ((count - 1) >> 1) + j) % 4 ? shade : light;
        wall(px, last.y + 2.56, pz, step * 0.854, suite ? 1.11 : 1.64, tone, angle);
        wall(rx, last.y + (suite ? 3.04 : 3.31), rz, step * 0.833, 0.045, trim, angle);
      }
    }
    const [tx, tz] = at(0.31);
    wall(tx, roof - 0.75, tz, width + 0.03, 0.074, trim, angle);
    // A pier covers each join.
    const [qx, qz] = at(0.32);
    wall(qx, last.y + height / 2, qz, 0.125, height, steel, angle);
    j++;
  });

  // Close the backstage gap in smaller venues. Join the curved perimeter
  // beyond the last seat so these walls cannot pass through occupied rows.
  wall(0, roof / 2 - 1.03, -19.81 - room.run, 20.4, roof + 2.06, backWall, Math.PI);
  // In a big building it is hidden by drapes from the roof to the stage.
  if (rows > 20)
    for (let k = 0; k < 8; k++) curtain((k - 3.5) * 2.54, roof / 2 - 0.5, -19.7 - room.run, 2.56, roof + 1, 0);
  if (radius < 20) {
    const start = Math.max(4.98, crossing(shape, radius, 10.18));
    wallFinish(set, room, start);
    for (const d of [-1, 1]) {
      wall(d * 10.18, roof / 2, -(19.81 + start) / 2, 19.81 - start, roof + 2, backWall, (d * Math.PI) / 2);
      for (let z = -start - 0.45; z > -18.02; z -= 2) {
        wall(d * 10.08, roof / 2, z, 0.15, roof + 2, steel, (d * Math.PI) / 2);
        wall(d * 10.05, 3.12, z - 1, 1.74, 0.17, trim, (d * Math.PI) / 2);
      }
    }
  }
}

// Points round the walls, leaving out the stage end, about as many as a
// circle of that size would have.
export function wallSpots({ stands }, count, distance) {
  const step = (2 * Math.PI * distance) / count;
  return around(stands[0].shape, distance, step).filter(
    ({ x, z }) => !(z < 0 && Math.abs(x) < Math.min(distance * 0.87, 10.2)),
  );
}
