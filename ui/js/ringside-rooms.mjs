// How each booked room is finished: the floor, walls, seats, ceiling and
// air, the colour of its lamps, how far its house lights go down, and the
// feature that sets it apart. Seat counts and rig sizes stay with the
// venue. Plain data, so it can be checked without a canvas.
//
// floor:    the boards inside the barricade (concrete, court, parquet, boards or turf)
// ground:   the floor beyond the barricade, as an unlit colour
// walls:    the back wall and its two alternating panel shades
// risers:   the two alternating grandstand step colours (even rows, odd rows), and seats
// ceiling:  the roof, as an unlit colour
// air:      the background and haze colours
// lamp:     the rig's lamp glow and its beams, red, green and blue from 0 to 1
// house:    the share of light left on the stands, as in ringside-show.mjs
// stage:    the set round the entrance, as in ringside-stageset.mjs, with the
//           ramp's covering, the curtains' cloth and the stage floor's colour
// feature:  what only this room has
export const looks = {
  school: {
    floor: "court",
    ground: 0x2e2117,
    walls: [0x56616c, 0x67727e, 0x7b8794],
    risers: [0x3a2c1f, 0x31251a],
    seats: 0x9c6d3e,
    ceiling: 0x2a2f36,
    air: [0x0a0c10, 0x12161c],
    lamp: [1, 0.84, 0.6],
    beam: [1, 0.86, 0.64],
    house: 0.66,
    stage: "drapes",
    ramp: "matting",
    cloth: "grey",
    deck: 0x2b2f36,
    feature: "dome lamps",
  },
  hall: {
    floor: "parquet",
    ground: 0x2a1a10,
    walls: [0x4a3122, 0x5c3e2b, 0x6e4b34],
    risers: [0x2e2019, 0x271a14],
    seats: 0x7c2a2a,
    ceiling: 0x2a1d15,
    air: [0x0b0806, 0x16100c],
    lamp: [1, 0.74, 0.46],
    beam: [1, 0.78, 0.5],
    house: 0.58,
    stage: "timber",
    ramp: "boards",
    cloth: "green",
    deck: 0x3a281a,
    feature: "string lights",
  },
  fieldhouse: {
    floor: "court",
    ground: 0x2e2117,
    walls: [0x4a2620, 0x5e3028, 0x713a30],
    risers: [0x253041, 0x1f2836],
    seats: 0x2c6aa3,
    ceiling: 0x12161c,
    air: [0x07090d, 0x0f141b],
    lamp: [0.86, 0.94, 1],
    beam: [0.84, 0.92, 1],
    house: 0.42,
    stage: "truss",
    ramp: "steel",
    cloth: "navy",
    deck: 0x1a2029,
    feature: "pennants",
  },
  theatre: {
    floor: "boards",
    ground: 0x1a110c,
    walls: [0x3a1018, 0x561824, 0x702231],
    risers: [0x2a1015, 0x220c11],
    seats: 0x8c1f2b,
    ceiling: 0x0b0507,
    air: [0x080406, 0x12080b],
    lamp: [1, 0.7, 0.4],
    beam: [1, 0.74, 0.46],
    house: 0.52,
    stage: "gilded",
    ramp: "carpet",
    cloth: "crimson",
    deck: 0x2a1a12,
    feature: "sconces",
  },
  arena: {
    floor: "concrete",
    ground: 0x151d2c,
    walls: [0x101929, 0x253446, 0x38465b],
    risers: [0x222c42, 0x2a3650],
    seats: 0xbb7947,
    ceiling: 0x040711,
    air: [0x050913, 0x061126],
    lamp: [0.36, 0.69, 1],
    beam: [0.41, 0.68, 1],
    house: 0.42,
    stage: "led",
    ramp: "steel",
    cloth: "navy",
    deck: 0x121723,
    feature: null,
  },
  stadium: {
    floor: "turf",
    ground: 0x14231a,
    walls: [0x0e1622, 0x1f2c3c, 0x2e3d50],
    risers: [0x2a3448, 0x222b3c],
    seats: 0x3a5f9a,
    ceiling: 0x03060e,
    air: [0x040812, 0x081428],
    lamp: [0.8, 0.9, 1],
    beam: [0.55, 0.74, 1],
    house: 0.38,
    stage: "rising",
    ramp: "steel",
    cloth: "navy",
    deck: 0x121723,
    feature: "floodlights",
  },
};

export const tiers = Object.keys(looks);

// The booked room, or the room named by a legacy show's built-in artwork,
// or the arena.
export function tierOf(show = {}) {
  if (Object.hasOwn(looks, show.venueTier)) return show.venueTier;
  if (Object.hasOwn(looks, show.image)) return show.image;
  return "arena";
}

export const lookFor = (show) => looks[tierOf(show)];
