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
// haze:     how thick the air is, where the size of the room does not set it
// house:    the share of light left on the stands, as in ringside-show.mjs
// stage:    the set round the entrance, as in ringside-stageset.mjs, with the
//           ramp's covering, the curtains' cloth and the stage floor's colour
// feature:  what only this room has
// curtained: the walls above the seats hang with curtains
// roofing:  what the roof is made of, where the feature is something else
// lift:     how much higher the roof is than the size of the room needs, in
//           metres, and `vaulted` where the feature brings a ceiling of its own
// uplight:  how much brighter the roof is lit than the seats
// fascia:   the front of a balcony, where it is not dark, and `gilt` where it
//           has mouldings in place of a ribbon board
import { denOf, dens, lookOfDen } from "./den-plan.mjs";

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
    roofing: "steel deck",
    uplight: 0.7,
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
    roofing: "timber beams",
    uplight: 1.3,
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
    roofing: "roof lights",
    uplight: 1.9,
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
    roofing: "painted dome",
    uplight: 2.2,
    vaulted: true,
    curtained: true,
  },
  arena: {
    floor: "concrete",
    ground: 0x151d2c,
    walls: [0x101929, 0x253446, 0x38465b],
    risers: [0x222c42, 0x2a3650],
    seats: 0xbb7947,
    ceiling: 0x1a243a,
    air: [0x050913, 0x061126],
    lamp: [0.36, 0.69, 1],
    beam: [0.41, 0.68, 1],
    house: 0.56,
    stage: "led",
    ramp: "steel",
    cloth: "navy",
    deck: 0x121723,
    feature: "scoreboard",
    uplight: 1.6,
  },
  stadium: {
    floor: "turf",
    ground: 0x1d3a26,
    walls: [0x0e1622, 0x1f2c3c, 0x2e3d50],
    risers: [0x2a3448, 0x222b3c],
    seats: 0x3a5f9a,
    ceiling: 0x03060e,
    air: [0x1b1730, 0x2c2544],
    haze: 0.0072,
    lamp: [0.8, 0.9, 1],
    beam: [0.55, 0.74, 1],
    house: 0.86,
    stage: "rising",
    ramp: "steel",
    cloth: "navy",
    deck: 0x121723,
    feature: null,
  },
};

export const tiers = Object.keys(looks);

// The buildings a promotion can hire in each size. The first is the room above;
// the others change its finish. They are kinds of building, not real ones.
const own = (name) => ({ name, look: {} });
export const halls = {
  school: { gym: own("School gym") },
  hall: {
    timber: own("Timber hall"),
    // A low, bright room with a tiled ceiling, block walls and painted sheets.
    bingo: {
      name: "Bingo hall",
      look: {
        floor: "concrete",
        ground: 0x2b2d30,
        walls: [0x8a8778, 0x2b3a55, 0x33456a],
        risers: [0x3b4048, 0x33373f],
        seats: 0x8f969f,
        ceiling: 0x9a9a92,
        air: [0x0c0d0f, 0x17181a],
        lamp: [0.9, 1, 0.95],
        beam: [0.93, 1, 0.94],
        house: 0.7,
        stage: "truss",
        ramp: "steel",
        cloth: "grey",
        deck: 0x24272c,
        feature: "tiled ceiling",
        uplight: 0.5,
      },
    },
  },
  fieldhouse: {
    brick: own("Brick fieldhouse"),
    // An old drill hall under one great arched roof.
    armoury: {
      name: "Vaulted armoury",
      look: {
        floor: "boards",
        ground: 0x33261a,
        walls: [0x6a4a32, 0x7a563b, 0x8a6446],
        risers: [0x3a3128, 0x312a22],
        seats: 0x3f6b4a,
        ceiling: 0x4a3a2a,
        air: [0x0c0a08, 0x1a1510],
        lamp: [1, 0.86, 0.62],
        beam: [1, 0.88, 0.66],
        house: 0.55,
        cloth: "green",
        deck: 0x2b241c,
        feature: "barrel vault",
        uplight: 2.6,
        lift: 0.6,
        vaulted: true,
      },
    },
  },
  theatre: {
    opera: own("Opera house"),
    // A round concert hall: arches under a fluted dome hung with discs.
    round: {
      name: "Round concert hall",
      look: {
        floor: "parquet",
        ground: 0x24150f,
        walls: [0x7d6a50, 0x8f7a5c, 0xa08a69],
        risers: [0x3a1518, 0x301114],
        seats: 0xa3202c,
        ceiling: 0x3a3540,
        air: [0x090609, 0x140d14],
        lamp: [1, 0.8, 0.55],
        beam: [0.66, 0.74, 1],
        house: 0.56,
        ramp: "carpet",
        feature: "hanging discs",
        uplight: 2.4,
        curtained: false,
        lift: 5.4,
        vaulted: true,
        fascia: 0x9a8258,
        gilt: true,
      },
    },
    // Cream and gold, with mirrors down the walls and chandeliers.
    ballroom: {
      name: "Grand ballroom",
      look: {
        floor: "parquet",
        ground: 0x3a2415,
        walls: [0x9c8a6c, 0xab987a, 0xbba887],
        risers: [0x31262b, 0x2a2025],
        seats: 0x5a2f6a,
        ceiling: 0x8c7a5c,
        air: [0x0b0807, 0x18110d],
        lamp: [1, 0.82, 0.56],
        beam: [1, 0.84, 0.6],
        house: 0.62,
        stage: "gilded",
        cloth: "navy",
        feature: "chandeliers",
        uplight: 1.6,
        curtained: false,
        lift: 2.6,
        fascia: 0xb09a72,
        gilt: true,
      },
    },
  },
  arena: {
    modern: own("Modern arena"),
    // A round arena whose ceiling is slung on cables, low in the middle.
    garden: {
      name: "Round garden",
      look: {
        ground: 0x241c1a,
        walls: [0x2a2024, 0x43323a, 0x574350],
        risers: [0x33262c, 0x2b2026],
        seats: 0xb48a3c,
        ceiling: 0x3b2f22,
        air: [0x0c0809, 0x171013],
        lamp: [1, 0.86, 0.6],
        beam: [1, 0.88, 0.66],
        house: 0.6,
        cloth: "crimson",
        feature: "slung ceiling",
        uplight: 2.6,
        vaulted: true,
      },
    },
    // An eight-sided hall under a steep timber roof.
    octagon: {
      name: "Timber-roofed hall",
      look: {
        floor: "boards",
        ground: 0x241a12,
        walls: [0x4a3524, 0x5c422d, 0x6d5038],
        risers: [0x2a2f3c, 0x232833],
        seats: 0x2f5f9a,
        ceiling: 0x5a4028,
        air: [0x0a0807, 0x15100c],
        lamp: [1, 0.9, 0.72],
        beam: [1, 0.92, 0.76],
        house: 0.6,
        cloth: "navy",
        deck: 0x2a2018,
        feature: "timber roof",
        uplight: 2.6,
        vaulted: true,
      },
    },
  },
  stadium: {
    bowl: own("Open-air bowl"),
    // The same bowl under a roof of white cloth, held up by air.
    dome: {
      name: "White dome",
      look: {
        air: [0x20252e, 0x39414e],
        lamp: [0.92, 0.96, 1],
        beam: [0.86, 0.92, 1],
        house: 0.92,
        ground: 0x24502f,
      },
    },
    // Four stands with open corners, and a floodlight pylon in each corner.
    stands: {
      name: "Football ground",
      look: {
        walls: [0x1a1416, 0x3a2024, 0x4c2a30],
        air: [0x141a2e, 0x232b46],
        house: 0.8,
      },
    },
  },
};
for (const [tier, set] of Object.entries(halls))
  for (const hall of Object.values(set))
    hall.look = Object.keys(hall.look).length
      ? { ...looks[tier], roofing: null, vaulted: false, ...hall.look }
      : looks[tier];

// The booked room, or the room named by a legacy show's built-in artwork,
// or the arena.
export function tierOf(show = {}) {
  if (Object.hasOwn(looks, show.venueTier)) return show.venueTier;
  if (Object.hasOwn(looks, show.image)) return show.image;
  return "arena";
}

// The building a show has hired, or the usual one of its size.
export function hallFor(show) {
  const den = denOf(show);
  if (den) return den;
  const set = halls[tierOf(show)],
    booked = show?.arena?.hall;
  return Object.hasOwn(set, booked) ? booked : Object.keys(set)[0];
}
export const lookFor = (show) => {
  const den = denOf(show);
  return den ? lookOfDen(looks.school, dens[den]) : halls[tierOf(show)][hallFor(show)].look;
};
