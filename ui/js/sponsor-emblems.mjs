// The emblem of every sponsor, and how each one sets its name. Every brand is
// invented for the game and every emblem is drawn here from plain shapes. The
// brands themselves, with what they pay, are in sponsors.js.
const tau = 2 * Math.PI;

// Each is a list of shapes in a 100 by 100 box, painted in order in one flat
// ink. A shape that starts with "~" is painted in the plate's colour, which
// cuts it out of the ones before it.

const f = (v) => +v.toFixed(2);
const poly = (...points) => "M" + points.map(([x, y]) => f(x) + " " + f(y)).join("L") + "Z";
const box = (x, y, w, h) => poly([x, y], [x + w, y], [x + w, y + h], [x, y + h]);
const disc = (x, y, r) => `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const pill = (x, y, w, h, r) =>
  `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}` +
  `H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
function bar(x1, y1, x2, y2, width) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const u = ((y1 - y2) / length) * (width / 2),
    v = ((x2 - x1) / length) * (width / 2);
  return poly([x1 + u, y1 + v], [x2 + u, y2 + v], [x2 - u, y2 - v], [x1 - u, y1 - v]);
}
const around = (n, draw) => Array.from({ length: n }, (_, i) => draw((i / n) * tau, i));
const polar = (angle, r, x = 50, y = 50) => [x + Math.sin(angle) * r, y - Math.cos(angle) * r];
const star = (x, y, outer, inner, points) =>
  poly(...around(points * 2, (angle, i) => polar(angle, i % 2 ? inner : outer, x, y)));
// A wheel with square teeth, or with raked ones like a saw's.
const cog = (outer, inner, teeth, raked) =>
  poly(
    ...around(teeth, (angle) => {
      const step = tau / teeth;
      return raked
        ? [polar(angle, outer), polar(angle + step * 0.16, inner)]
        : [
            polar(angle, outer),
            polar(angle + step * 0.5, outer),
            polar(angle + step * 0.55, inner),
            polar(angle + step * 0.95, inner),
          ];
    }).flat(),
  );
const bolt = "M54 34L33 55H47L42 68L64 46H50Z";
export const emblems = {
  // A steel trap.
  ironjaw: [
    "M10 16H90V40L80 57L70 42L60 57L50 42L40 57L30 42L20 57L10 40Z",
    "M20 86H80V74L70 60L60 74L50 60L40 74L30 60L20 74Z",
  ],
  // A stacked burger.
  "big-ottos": [
    "M12 44C12 22 30 14 50 14S88 22 88 44Z",
    "~" + disc(36, 30, 3) + disc(52, 25, 3) + disc(66, 32, 3),
    pill(8, 49, 84, 12, 6),
    pill(13, 65, 74, 6, 3),
    "M12 75H88C88 84 82 88 74 88H26C18 88 12 84 12 75Z",
  ],
  // A ring spanner.
  copperline: [
    bar(28, 72, 66, 34, 15),
    disc(70, 30, 21),
    "~" + bar(70, 30, 90, 10, 15),
    disc(27, 73, 16),
    "~" + disc(27, 73, 7),
  ],
  // A tyre.
  northgate: [cog(44, 38, 20), "~" + disc(50, 50, 25), disc(50, 50, 19), "~" + disc(50, 50, 6)],
  // An umbrella.
  halcyon: [
    "M8 52C8 28 27 13 50 13S92 28 92 52C85 45 77 45 71 52C64 45 57 45 50 52C43 45 36 45 29 52C23 45 15 45 8 52Z",
    box(48, 7, 4, 9),
    "M53 48V78A12 12 0 0 1 29 78H35A6 6 0 0 0 47 78V48Z",
  ],
  // A tooth.
  brightwell: [
    "M50 22C39 11 16 12 16 38C16 56 25 60 27 76C29 92 40 92 42 76C44 60 56 60 58 76C60 92 71 92 73 76C75 60 84 56 84 38C84 12 61 11 50 22Z",
  ],
  // A horseshoe.
  thunderhoof: [
    "M16 12H36V46C36 58 42 65 50 65S64 58 64 46V12H84V50C84 74 69 90 50 90S16 74 16 50Z",
    "~" +
      disc(26, 24, 3) +
      disc(26, 40, 3) +
      disc(30, 58, 3) +
      disc(74, 24, 3) +
      disc(74, 40, 3) +
      disc(70, 58, 3),
  ],
  // An aircraft from above.
  kestrel: [
    "M50 6C55 6 57 15 57 25V37L93 58V68L57 57V76L69 85V92L50 87L31 92V85L43 76V57L7 68V58L43 37V25C43 15 45 6 50 6Z",
  ],
  // A maple leaf.
  "maple-rye": [
    "M50 7L58 23L70 17L66 40L80 30L84 40L95 42L77 60L81 69L54 65L53 93H47L46 65L19 69L23 60L5 42L16 40L20 30L34 40L30 17L42 23Z",
  ],
  // A battery.
  "volt-harbor": [pill(8, 26, 76, 48, 7), "~" + pill(15, 33, 62, 34, 3), box(86, 41, 8, 18), bolt],
  // A rev counter.
  redline: [
    disc(50, 54, 42) + disc(50, 54, 32),
    "~" + poly([50, 54], [8, 100], [92, 100]),
    ...[-1.9, -1.2, -0.5, 0.2].map((a) => bar(...polar(a, 28, 50, 54), ...polar(a, 21, 50, 54), 4)),
    bar(50, 54, 70, 32, 6),
    disc(50, 54, 8),
  ],
  // Soap bubbles.
  sudsworth: [
    disc(38, 58, 30) + disc(38, 58, 23),
    disc(73, 32, 20) + disc(73, 32, 14),
    disc(80, 74, 11) + disc(80, 74, 6),
    disc(30, 50, 5),
    disc(68, 27, 3.5),
  ],
  // A bear's paw.
  grizzlygrip: [
    "M50 48C67 48 79 64 75 78C71 90 60 84 50 84S29 90 25 78C21 64 33 48 50 48Z",
    disc(18, 48, 10),
    disc(37, 30, 11),
    disc(63, 30, 11),
    disc(82, 48, 10),
    poly([13, 36], [15, 24], [22, 36]),
    poly([32, 17], [36, 5], [41, 17]),
    poly([59, 17], [64, 5], [68, 17]),
    poly([78, 36], [85, 24], [87, 36]),
  ],
  // A lantern.
  lanternline: [
    "M32 24A18 18 0 0 1 68 24H61A11 11 0 0 0 39 24Z",
    "M34 25H66L73 36H27Z",
    pill(27, 39, 46, 40, 4),
    "~" + pill(34, 44, 32, 30, 2),
    "M50 46C59 57 58 68 50 71C42 68 41 57 50 46Z",
    box(22, 82, 56, 9),
  ],
  // A chilli.
  pepperjack: [
    "M65 24C82 28 88 46 77 62C65 80 40 92 10 88C34 81 45 67 47 50C49 34 53 24 65 24Z",
    "M61 22C60 13 65 7 74 7L77 14C71 14 69 17 70 23Z",
  ],
  // Two peaks with snow on the taller.
  "summit-peak": ["M4 84L38 18L56 52L66 36L96 84Z", "~M38 27L49 48L42 46L37 53L32 46L27 49Z"],
  // An anchor.
  "old-anchor": [
    disc(50, 18, 11) + disc(50, 18, 5),
    box(46, 27, 8, 58),
    pill(28, 35, 44, 8, 3),
    "M8 74L12 54L30 60L23 66C28 77 38 83 50 83S72 77 77 66L70 60L88 54L92 74L84 70C77 85 65 93 50 93S23 85 16 70Z",
  ],
  // A loaded barbell.
  crankhouse: [
    box(6, 46, 88, 8),
    pill(24, 20, 12, 60, 3),
    pill(64, 20, 12, 60, 3),
    pill(11, 31, 10, 38, 3),
    pill(79, 31, 10, 38, 3),
  ],
  // A hammer in pixels.
  "pixel-forge": ["M8 12H68V22H92V42H68V52H48V72H58V92H18V72H28V52H8Z"],
  // Two rivers, one above the other.
  "two-rivers": [18, 42, 66].map(
    (y, i) =>
      `M${8 + i * 3} ${y + 8}C22 ${y - 6} 36 ${y - 6} 50 ${y + 6}S78 ${y + 18} ${92 - i * 3} ${y + 4}V${y + 16}` +
      `C78 ${y + 30} 64 ${y + 30} 50 ${y + 18}S22 ${y + 6} ${8 + i * 3} ${y + 20}Z`,
  ),
  // A moustache.
  "dapper-dans": [
    "M50 44C42 31 25 31 19 46C15 56 9 57 3 52C7 71 28 76 42 64C46 61 49 57 50 53C51 57 54 61 58 64C72 76 93 71 97 52C91 57 85 56 81 46C75 31 58 31 50 44Z",
  ],
  // An arched bridge.
  stonebridge: [
    "M4 40H96V54H90V82H76C76 66 65 55 50 55S24 66 24 82H10V54H4Z",
    ...[8, 26, 44, 62, 80].map((x) => box(x, 28, 12, 9)),
  ],
  // An apple.
  haymaker: [
    "M50 34C60 23 86 25 86 51C86 73 69 92 58 90C53 89 47 89 42 90C31 92 14 73 14 51C14 25 40 23 50 34Z",
    "M47 31C46 21 50 13 57 8L62 13C56 17 53 23 53 31Z",
    "M61 25C64 14 76 11 86 13C82 24 71 29 61 25Z",
  ],
  // A snowflake.
  "glacier-mint": around(6, (a) => [
    bar(50, 50, ...polar(a, 43), 6),
    bar(...polar(a, 25), ...polar(a + 0.42, 38), 5),
    bar(...polar(a, 25), ...polar(a - 0.42, 38), 5),
  ]).flat(),
  // A lorry.
  roadhog: [
    pill(4, 24, 56, 42, 3),
    "M63 38H79L95 53V66H63Z",
    "~M68 43H77L86 53H68Z",
    ...[20, 42, 80].flatMap((x) => ["~" + disc(x, 70, 12), disc(x, 70, 9), "~" + disc(x, 70, 3.5)]),
  ],
  // An owl.
  nightowl: [
    "M18 14L34 25C44 21 56 21 66 25L82 14C87 33 87 50 82 64C76 82 63 91 50 91S24 82 18 64C13 50 13 33 18 14Z",
    "~" + disc(36, 46, 14),
    "~" + disc(64, 46, 14),
    disc(36, 46, 7),
    disc(64, 46, 7),
    "~" + poly([50, 55], [57, 64], [50, 76], [43, 64]),
  ],
  // A peak inside a peak.
  "apex-loans": ["M50 8L94 86H6Z", "~M50 38L68 72H32Z"],
  // A roll of tape.
  "turnbuckle-tape": [
    disc(44, 46, 36),
    "~" + disc(44, 46, 22),
    disc(44, 46, 17),
    "~" + disc(44, 46, 12),
    poly([44, 68], [90, 68], [94, 74], [90, 82], [44, 82]),
  ],
  // A comet and its tail.
  comet: [
    star(66, 34, 28, 12, 5),
    poly([40, 34], [6, 60], [46, 46]),
    poly([48, 50], [8, 92], [58, 56]),
    poly([60, 60], [36, 94], [70, 60]),
  ],
  // A globe.
  meridian: [
    disc(50, 50, 43) + disc(50, 50, 36),
    "M50 10C76 30 76 70 50 90C24 70 24 30 50 10ZM50 19C68 36 68 64 50 81C32 64 32 36 50 19Z",
    box(10, 47, 80, 6),
    box(47, 10, 6, 80),
  ],
  // A circular saw.
  sawtooth: [cog(46, 34, 14, true), "~" + disc(50, 50, 20), disc(50, 50, 15), "~" + disc(50, 50, 6)],
  // A slice with a seven in it.
  "lucky-seven": [
    "M8 22C32 8 68 8 92 22L88 30C66 18 34 18 12 30Z",
    "M15 34C36 24 64 24 85 34L50 94Z",
    "~M37 36H64V43C56 51 52 60 51 70H42C43 60 47 51 53 45H37Z",
  ],
  // A bird in flight.
  bluebird: [
    "M6 26C24 24 40 32 48 44C54 26 68 13 90 10C86 20 84 27 84 34L95 38L84 43C82 63 66 76 48 76L30 92V74C17 67 8 50 6 26Z",
    "~" + disc(75, 34, 3.5),
  ],
  // A volcano.
  vulcan: [
    "M36 44H64L94 90H6Z",
    "~M42 44H58L56 60L51 54L46 66Z",
    "M50 6C63 19 64 32 50 38C36 32 38 20 45 17C46 21 48 22 49 21C52 17 52 11 50 6Z",
  ],
  // A lighthouse.
  "harbor-light": [
    "M41 36H59L67 90H33Z",
    "~M39 48H61L62.500 59H37.500Z",
    "~M36 70H64L65.500 81H34.500Z",
    box(42, 20, 16, 13),
    poly([50, 6], [64, 18], [36, 18]),
    poly([64, 24], [95, 12], [95, 38]),
    poly([36, 24], [5, 12], [5, 38]),
  ],
  // A bursting shell.
  "screamin-eagle": around(12, (a, i) => [
    bar(...polar(a, 13), ...polar(a, i % 2 ? 29 : 37), 5),
    disc(...polar(a, i % 2 ? 36 : 44), 4),
  ])
    .flat()
    .concat(disc(50, 50, 7)),
  // A crown.
  "crown-anvil": [
    "M14 72L8 32L30 50L50 18L70 50L92 32L86 72Z",
    disc(8, 29, 5),
    disc(50, 14, 6),
    disc(92, 29, 5),
    box(14, 77, 72, 10),
    "~" + poly([50, 48], [57, 57], [50, 66], [43, 57]),
  ],
  // A video cassette.
  backlot: [
    pill(5, 24, 90, 54, 5),
    "~" + pill(14, 34, 72, 28, 3),
    disc(32, 48, 12),
    disc(68, 48, 12),
    "~" + disc(32, 48, 5),
    "~" + disc(68, 48, 5),
    box(44, 45, 12, 6),
    "~" + box(26, 69, 48, 3),
  ],
  // A paling fence.
  steelbrook: [
    ...[8, 26, 44, 62, 80].map((x) => poly([x, 24], [x + 6, 12], [x + 12, 24], [x + 12, 90], [x, 90])),
    box(4, 34, 92, 8),
    box(4, 68, 92, 8),
  ],
  // A drop with a wave in it.
  tidal: [
    "M50 6C67 31 82 46 82 62C82 81 67 93 50 93S18 81 18 62C18 46 33 31 50 6Z",
    "~M25 62C33 53 42 53 50 61S67 69 75 60V69C67 78 58 78 50 70S33 62 25 71Z",
  ],
  // A dog's bone.
  "hose-the-dog": [
    bar(22, 50, 78, 50, 20),
    disc(17, 38, 14),
    disc(17, 62, 14),
    disc(83, 38, 14),
    disc(83, 62, 14),
  ],
  // A parcel, this way up.
  "heave-and-sons": [
    pill(12, 16, 76, 72, 3),
    "~" + box(43, 16, 14, 20),
    ...[32, 68].map(
      (x) =>
        "~" + poly([x, 48], [x + 12, 61], [x + 5, 61], [x + 5, 76], [x - 5, 76], [x - 5, 61], [x - 12, 61]),
    ),
  ],
  // A bicycle.
  "wonky-wheel": [
    disc(23, 64, 20) + disc(23, 64, 15),
    disc(77, 64, 20) + disc(77, 64, 15),
    bar(23, 64, 40, 36, 5),
    bar(40, 36, 68, 36, 5),
    bar(68, 36, 48, 64, 5),
    bar(48, 64, 23, 64, 5),
    bar(48, 64, 37, 27, 5),
    bar(77, 64, 64, 22, 5),
    bar(62, 24, 77, 20, 5),
    pill(28, 22, 18, 6, 3),
  ],
  // A biscuit with a bite out of it.
  "dunk-and-crumble": [
    disc(48, 52, 40),
    "~" + disc(82, 24, 16),
    "~" + disc(66, 13, 9),
    "~" +
      [
        [28, 40],
        [46, 34],
        [34, 60],
        [54, 56],
        [72, 56],
        [48, 76],
        [66, 74],
      ]
        .map(([x, y]) => disc(x, y, 3.5))
        .join(""),
  ],
  // A sock.
  hotfoot: [
    "M36 8H64V50C64 56 68 60 76 64L88 71C97 77 94 92 82 92H62C54 92 48 89 44 84L38 74C36 70 36 66 36 62Z",
    "~" + box(34, 19, 32, 5) + box(34, 29, 32, 5),
  ],
  // A loaf.
  "millstone-lane": [
    "M10 46C10 30 24 24 50 24S90 30 90 46C90 54 86 58 82 58V84H18V58C14 58 10 54 10 46Z",
    "~" + bar(35, 34, 29, 47, 5) + bar(53, 33, 47, 47, 5) + bar(71, 34, 65, 47, 5),
  ],
  // A bucket of suds.
  "bucket-brigade": [
    poly([16, 38], [84, 38], [75, 94], [25, 94]),
    "M14 38A36 30 0 0 1 86 38H79A29 23 0 0 0 21 38Z",
    "~" + disc(41, 66, 9) + disc(60, 58, 6) + disc(59, 79, 7),
  ],
  // Three of the seven scoops.
  "seven-scoop": [
    disc(34, 42, 16),
    disc(66, 42, 16),
    disc(50, 24, 17),
    "~" + box(28, 55, 44, 3),
    poly([28, 58], [72, 58], [50, 97]),
    "~" + bar(40, 57, 58, 81, 2.5) + bar(60, 57, 42, 81, 2.5),
    disc(52, 6, 5),
  ],
  // A bottle of pop.
  fizzwick: [
    "M42 6H58V24C58 32 68 38 68 50V88C68 92 65 94 61 94H39C35 94 32 92 32 88V50C32 38 42 32 42 24Z",
    "~" + box(32, 54, 36, 23),
    disc(42, 68, 5) + disc(55, 62, 4) + disc(59, 71, 2.5),
    disc(80, 32, 6),
    disc(87, 17, 4),
    disc(76, 12, 3),
  ],
  // A work glove.
  "knuckle-and-co": [
    pill(25, 20, 12, 42, 6),
    pill(38, 8, 12, 52, 6),
    pill(51, 11, 12, 50, 6),
    pill(64, 22, 12, 40, 6),
    "M25 48H76V72C76 80 72 84 64 84H38C30 84 25 80 25 72Z",
    "M28 62L12 48C4 42 10 30 19 36L34 48Z",
    pill(32, 86, 36, 9, 3),
  ],
  // A roof and the ladder up to it.
  ladderman: [
    poly([50, 8], [97, 47], [89, 55], [50, 23], [11, 55], [3, 47]),
    "M18 58L50 31L82 58V92H18Z",
    "~" + bar(41, 93, 41, 50, 4),
    "~" + bar(59, 93, 59, 50, 4),
    "~" + [57, 67, 77, 87].map((y) => box(41, y - 2, 18, 4)).join(""),
  ],
  // A forkful of spaghetti.
  "twirl-and-fork": [
    pill(35, 5, 6, 32, 3),
    pill(47, 5, 6, 32, 3),
    pill(59, 5, 6, 32, 3),
    "M35 30H65V37C65 45 58 48 53 48V56H47V48C42 48 35 45 35 37Z",
    disc(50, 68, 23) + disc(50, 68, 18),
    disc(50, 68, 13) + disc(50, 68, 8),
    disc(50, 68, 4),
    box(47, 90, 6, 7),
  ],
  // A sofa with a crown over it.
  "throne-room": [
    pill(20, 40, 60, 30, 6),
    "~" + pill(3, 47, 24, 40, 8),
    "~" + pill(73, 47, 24, 40, 8),
    pill(6, 50, 18, 34, 7),
    pill(76, 50, 18, 34, 7),
    box(27, 68, 46, 16),
    "~" + box(27, 65, 46, 3),
    box(13, 86, 7, 7),
    box(80, 86, 7, 7),
    poly([34, 32], [29, 13], [41, 22], [50, 7], [59, 22], [71, 13], [66, 32]),
  ],
  // A barn.
  "bargain-barnyard": [
    poly([50, 7], [81, 23], [93, 46], [93, 92], [7, 92], [7, 46], [19, 23]),
    "~" + box(29, 52, 42, 40),
    bar(33, 56, 67, 90, 5),
    bar(67, 56, 33, 90, 5),
    "~" + disc(50, 34, 8),
  ],
  // Noodles, and something to eat them with.
  "noodle-cannon": [
    "M6 50H94C94 72 78 86 64 88V94H36V88C22 86 6 72 6 50Z",
    bar(42, 46, 86, 8, 5),
    bar(56, 46, 95, 18, 5),
    "M16 44C8 35 22 28 14 16H21C29 28 15 35 23 44Z",
    "M31 44C23 35 37 28 29 16H36C44 28 30 35 38 44Z",
  ],
  // A megaphone.
  "loud-larrys": [
    poly([70, 10], [70, 76], [36, 58], [36, 30]),
    pill(8, 30, 25, 28, 7),
    "M17 61H32L37 90H24Z",
    bar(79, 28, 93, 19, 6),
    bar(81, 43, 97, 43, 6),
    bar(79, 58, 93, 67, 6),
  ],
  // A magnifying glass over a footprint.
  gumshoe: [
    disc(42, 42, 35) + disc(42, 42, 28),
    bar(67, 67, 91, 91, 14),
    "M39 21C47 19 53 26 52 34C51 41 47 45 47 50H37C36 43 30 24 39 21Z",
    pill(37, 53, 10, 10, 4),
  ],
  // A spinning top.
  tumbledown: [
    "M14 40H86C84 60 64 70 55 84L50 97L45 84C36 70 16 60 14 40Z",
    "~" + "M20 48H80L76 56H24Z",
    pill(12, 29, 76, 9, 4),
    box(46, 14, 8, 16),
    disc(50, 11, 8),
  ],
  // A cactus.
  "old-prickly": [
    pill(39, 6, 22, 89, 11),
    "M12 34A8 8 0 0 1 28 34V48H42V63H25C17 63 12 58 12 51Z",
    "M88 24A8 8 0 0 0 72 24V41H58V56H75C83 56 88 51 88 44Z",
    "~" + [18, 30, 42, 54, 66, 78].map((y, i) => box(i % 2 ? 44 : 53, y, 3, 6)).join(""),
  ],
  // A fish.
  "hook-and-holler": [
    "M5 50C17 27 46 21 67 42L93 22C87 40 87 60 93 78L67 58C46 79 17 73 5 50Z",
    "~" + disc(24, 46, 4),
    "~M41 33C48 44 48 56 41 67L36 65C42 55 42 45 36 35Z",
  ],
  // A plug.
  zapline: [
    box(29, 5, 10, 25),
    box(61, 5, 10, 25),
    "M17 30H83V50C83 67 68 76 56 77V95H44V77C32 76 17 67 17 50Z",
    "~" + bolt,
  ],
  // A steak.
  "tough-chew": [
    "M10 40C10 18 34 9 56 11C82 13 95 33 91 55C87 78 66 91 48 87C32 83 35 68 24 61C15 56 10 50 10 40Z",
    "~M18 40C18 25 36 17 55 19C76 21 87 37 83 54C80 71 64 82 51 79C41 76 44 63 30 55C22 50 18 47 18 40Z",
    "M23 40C23 29 38 22 55 24C73 26 82 39 78 53C75 67 62 77 53 74C47 71 48 59 33 50C26 46 23 45 23 40Z",
    "~" + disc(60, 45, 9),
    disc(60, 45, 4),
  ],
  // Popcorn.
  "kernel-panic": [
    disc(27, 38, 12),
    disc(43, 27, 13),
    disc(60, 28, 13),
    disc(74, 39, 11),
    disc(50, 13, 10),
    "~" + box(18, 45, 64, 3),
    poly([20, 48], [80, 48], [71, 95], [29, 95]),
    "~" + poly([35, 48], [44, 48], [45.5, 95], [40, 95]) + poly([56, 48], [65, 48], [60, 95], [54.5, 95]),
  ],
  // A paint roller.
  slapdash: [pill(8, 10, 68, 28, 5), "M78 19H94V53H55V62H46V45H86V27H78Z", pill(41, 60, 19, 35, 6)],
  // A dripping tap.
  "last-drip": [
    "M12 32H56C72 32 80 42 80 58H63C63 52 61 49 55 49H12Z",
    box(5, 26, 9, 29),
    box(34, 15, 9, 18),
    pill(20, 7, 37, 9, 4),
    "M71 65C77 75 81 79 81 85A10 10 0 0 1 61 85C61 79 65 75 71 65Z",
  ],
  // A washing machine.
  "tumble-and-sons": [
    pill(13, 6, 74, 88, 6),
    "~" + box(13, 23, 74, 3),
    "~" + disc(26, 15, 4.5),
    "~" + box(54, 12, 25, 6),
    "~" + disc(50, 59, 28),
    disc(50, 59, 23),
    "~M31 60C38 53 44 53 50 60S62 67 69 60C69 72 60 78 50 78S31 72 31 60Z",
  ],
  // Two sticking plasters.
  patchwell: [
    bar(16, 16, 84, 84, 26),
    "~" + bar(88, 12, 12, 88, 32),
    bar(84, 16, 16, 84, 26),
    "~" +
      [
        [50, 50],
        [50, 40],
        [50, 60],
        [40, 50],
        [60, 50],
      ]
        .map(([x, y]) => disc(x, y, 2.6))
        .join(""),
  ],
  // The moon, and somebody asleep.
  "soft-landing": [
    "M56 7C32 9 13 28 13 52C13 77 34 95 58 93C70 92 80 87 86 79C63 82 44 68 44 46C44 30 48 15 56 7Z",
    "M64 20H92V27L76 45H92V53H63V46L79 28H64Z",
  ],
  // A padlock.
  "double-bolt": [
    "M26 44V30A24 24 0 0 1 74 30V44H63V30A13 13 0 0 0 37 30V44Z",
    pill(16, 44, 68, 50, 6),
    "~" + disc(50, 63, 8),
    "~" + box(46, 65, 8, 17),
  ],
  // A shout.
  "staple-and-spine": [
    star(50, 50, 48, 32, 12),
    "~" + poly([43, 22], [57, 22], [53, 58], [47, 58]),
    "~" + disc(50, 70, 6),
  ],
  // A flame.
  "low-and-loud": [
    "M52 3C58 22 84 34 84 62C84 83 69 96 50 96S16 83 16 62C16 48 25 40 31 29C33 38 38 42 42 42C46 32 42 18 52 3Z",
    "~M50 52C57 63 64 68 64 77C64 85 58 90 50 90S36 85 36 77C36 68 45 63 50 52Z",
  ],
  // An ox.
  "stubborn-ox": [
    "M31 32H69L65 70C63 84 59 91 50 91S37 84 35 70Z",
    "M33 43C13 43 2 27 7 8C13 22 22 27 36 28Z",
    "M67 43C87 43 98 27 93 8C87 22 78 27 64 28Z",
    "~" + disc(42, 50, 3.5) + disc(58, 50, 3.5),
    "~" + disc(50, 78, 8) + disc(50, 78, 4.5),
  ],
  // A wristwatch.
  longcount: [
    poly([37, 2], [63, 2], [67, 20], [33, 20]),
    poly([33, 80], [67, 80], [63, 98], [37, 98]),
    disc(50, 50, 35) + disc(50, 50, 28),
    bar(50, 52, 50, 29, 5),
    bar(48, 49, 65, 58, 5),
    pill(86, 45, 7, 10, 2),
  ],
  // Sunglasses under a bright sky.
  "broad-daylight": [
    "M3 42H97V50H93C93 69 85 80 72 80C60 80 54 69 53 54H47C46 69 40 80 28 80C15 80 7 69 7 50H3Z",
    "~" + bar(17, 68, 30, 51, 4) + bar(62, 68, 75, 51, 4),
    bar(50, 10, 50, 30, 6),
    bar(26, 14, 33, 32, 6),
    bar(74, 14, 67, 32, 6),
  ],
  // A bear.
  bearhug: [
    disc(22, 26, 16),
    disc(78, 26, 16),
    "~" + disc(22, 26, 8) + disc(78, 26, 8),
    disc(50, 54, 38),
    "~" + disc(35, 45, 4.5) + disc(65, 45, 4.5),
    "~" + disc(50, 68, 17),
    "M41 62C41 56 59 56 59 62C59 69 52 72 50 72S41 69 41 62Z",
  ],
  // A lipstick.
  "third-act": [
    pill(30, 58, 40, 37, 3),
    "~" + box(30, 66, 40, 4),
    box(35, 42, 30, 13),
    "M39 39V24C39 16 54 6 61 5V39Z",
  ],
  // Headphones.
  headlock: [
    "M10 58V46A40 40 0 0 1 90 46V58H81V46A31 31 0 0 0 19 46V58Z",
    pill(7, 54, 23, 37, 8),
    pill(70, 54, 23, 37, 8),
  ],
  // A computer with a snowflake on the screen.
  "cold-boot": [
    pill(14, 10, 72, 56, 4),
    "~" + box(20, 16, 60, 44),
    poly([4, 72], [96, 72], [87, 88], [13, 88]),
    ...around(6, (a) => [
      bar(50, 38, ...polar(a, 18, 50, 38), 4),
      bar(...polar(a, 10, 50, 38), ...polar(a + 0.5, 16, 50, 38), 3),
      bar(...polar(a, 10, 50, 38), ...polar(a - 0.5, 16, 50, 38), 3),
    ]).flat(),
  ],
  // A barrel with a bell on it.
  "bell-and-barrel": [
    "M25 6H75C87 34 87 66 75 94H25C13 66 13 34 25 6Z",
    "~" + box(10, 20, 80, 4) + box(10, 76, 80, 4),
    "~M50 30C60 30 63 38 63 48L69 62H31L37 48C37 38 40 30 50 30Z",
    "~" + disc(50, 67, 4),
  ],
  // A razor.
  "clean-break": [
    pill(14, 10, 72, 26, 5),
    "~" + box(21, 16, 58, 3) + box(21, 22, 58, 3) + box(21, 28, 58, 3),
    pill(40, 38, 20, 9, 3),
    pill(44, 45, 12, 50, 6),
  ],
  // A fox.
  "gone-fox": [
    poly([10, 6], [37, 28], [63, 28], [90, 6], [92, 50], [50, 95], [8, 50]),
    "~" + poly([14, 54], [38, 61], [47, 85]) + poly([86, 54], [62, 61], [53, 85]),
    "~" + disc(34, 47, 4.5) + disc(66, 47, 4.5),
  ],
  // A climber's clip.
  highrope: [
    "M40 6H63C80 6 90 19 86 36L74 79C71 89 63 95 53 95H40C25 95 14 84 14 69V32C14 17 25 6 40 6Z" +
      "M40 19C32 19 27 24 27 32V69C27 77 32 82 40 82H53C58 82 61 80 62 75L73 33C75 25 70 19 63 19Z",
    "~" + bar(64, 40, 90, 47, 4) + bar(58, 66, 84, 73, 4),
  ],
  // A jacket.
  thickhide: [
    "M34 8L50 21L66 8L85 18L97 62L82 67L76 46V93H24V46L18 67L3 62L15 18Z",
    "~" + box(48, 40, 4, 53),
    "~" + poly([37, 12], [48, 24], [47, 42]) + poly([63, 12], [52, 24], [53, 42]),
    "~" + box(31, 66, 12, 4) + box(57, 66, 12, 4),
  ],
  // A lifebelt.
  "deep-end-daves": [
    disc(50, 50, 45) + disc(50, 50, 20),
    ...around(4, (a) => "~" + bar(...polar(a + tau / 8, 16), ...polar(a + tau / 8, 49), 15)),
    disc(50, 50, 45) + disc(50, 50, 41),
  ],
  // A cat.
  "ninth-life": [
    "M12 7L36 25C45 21 55 21 64 25L88 7L90 52C90 77 71 92 50 92S10 77 10 52Z",
    "~M21 47C28 37 41 40 43 52C36 57 26 57 21 47Z",
    "~M79 47C72 37 59 40 57 52C64 57 74 57 79 47Z",
    "~" + poly([43, 65], [57, 65], [50, 73]),
    "~" + box(48, 71, 4, 9),
  ],
  // An axe.
  "axe-and-acre": [
    pill(36, 4, 12, 92, 4),
    "M50 14H60C70 14 82 9 92 5V63C82 58 70 48 60 48H50Z",
    pill(20, 17, 14, 28, 2),
  ],
  // A lift.
  "dead-lift": [
    pill(14, 4, 72, 92, 4),
    "~" + poly([33, 20], [41, 9], [49, 20]) + poly([51, 9], [67, 9], [59, 20]),
    "~" + box(21, 26, 58, 64),
    box(25, 30, 23, 60),
    box(52, 30, 23, 60),
  ],
  // A chequered flag.
  "elbow-room": [
    pill(10, 5, 8, 90, 3),
    box(21, 9, 73, 50) + box(24, 12, 67, 44),
    ...[0, 1, 2].flatMap((row) =>
      [0, 1, 2, 3]
        .filter((i) => (i + row) % 2 === 0)
        .map((i) => box(24 + i * 16.75, 12 + row * 14.6, 16.75, 14.6)),
    ),
  ],
  // A window with somebody at it.
  "nosey-neighbour": [
    pill(12, 6, 76, 80, 3),
    "~" + [20, 53].flatMap((x) => [14, 50].map((y) => box(x, y, 27, 29))).join(""),
    box(5, 86, 90, 9),
    disc(34, 66, 10),
    disc(66, 66, 10),
    "~" + disc(37, 66, 4) + disc(69, 66, 4),
  ],
  // A satellite.
  "far-signal": [
    bar(24, 24, 76, 76, 5),
    bar(12, 12, 35, 35, 20),
    bar(65, 65, 88, 88, 20),
    "~" + bar(16, 30, 30, 16, 3) + bar(70, 84, 84, 70, 3),
    bar(36, 64, 64, 36, 25),
    "M68 9A24 24 0 0 1 91 32H83A16 16 0 0 0 68 17Z",
    "M68 23A10 10 0 0 1 77 32H68Z",
  ],
  // A bank.
  "pillar-and-post": [
    poly([50, 5], [96, 32], [96, 37], [4, 37], [4, 32]),
    "~" + disc(50, 24, 6),
    ...[13, 33, 56, 76].map((x) => box(x, 42, 11, 37)),
    box(9, 82, 82, 6),
    box(4, 90, 92, 6),
  ],
  // A standing stone with a signal round it.
  obelisk: [
    poly([41, 21], [50, 6], [59, 21], [65, 84], [35, 84]),
    pill(24, 87, 52, 9, 2),
    bar(72, 38, 91, 33, 6),
    bar(28, 38, 9, 33, 6),
    bar(70, 22, 84, 10, 6),
    bar(30, 22, 16, 10, 6),
  ],
  // A ship, head on.
  "tall-order": [
    "M20 48L50 38L80 48L87 62C80 82 66 91 50 95C34 91 20 82 13 62Z",
    "~" + box(48, 40, 4, 40),
    "~" + disc(34, 60, 5) + disc(66, 60, 5),
    poly([30, 24], [70, 24], [74, 41], [50, 33], [26, 41]),
    box(41, 5, 18, 17),
    "~" + box(41, 10, 18, 4),
  ],
  // A clapperboard with the moon on it.
  "lantern-and-wolf": [
    poly([7, 29], [90, 9], [93, 22], [10, 42]),
    "~" +
      [22, 44, 66]
        .map((x) =>
          poly(
            [x, 24.5 - (x - 22) * 0.24],
            [x + 11, 21.8 - (x - 22) * 0.24],
            [x + 6, 37 - (x - 22) * 0.24],
            [x - 5, 39.7 - (x - 22) * 0.24],
          ),
        )
        .join(""),
    pill(9, 46, 84, 48, 3),
    "~" + disc(51, 70, 17),
    disc(58, 65, 14),
  ],
  // A bottle of scent.
  "velvet-hour": [
    pill(38, 4, 24, 15, 3),
    box(42, 21, 16, 9),
    "M20 46C20 37 26 33 34 33H66C74 33 80 37 80 46V84C80 91 75 95 68 95H32C25 95 20 91 20 84Z",
    "~" + poly([50, 40], [70, 64], [50, 88], [30, 64]),
    "M50 51C56 60 60 64 60 70A10 10 0 0 1 40 70C40 64 44 60 50 51Z",
  ],
  // An electric car.
  hushwheel: [
    "M4 66C4 54 11 50 21 48L33 31C35 28 39 26 44 26H64C69 26 72 28 75 31L86 46C94 48 97 53 97 60V72H4Z",
    "~M31 47L41 33H51V47Z",
    "~M56 33H64L76 47H56Z",
    ...[26, 75].flatMap((x) => ["~" + disc(x, 71, 14), disc(x, 71, 10), "~" + disc(x, 71, 4)]),
  ],
  // A controller.
  "last-quarter": [
    "M26 24H74C91 24 97 44 97 64C97 82 84 86 75 75L67 65H33L25 75C16 86 3 82 3 64C3 44 9 24 26 24Z",
    "~" + box(23, 36, 7, 21),
    "~" + box(16, 43, 21, 7),
    "~" + disc(73, 37, 4) + disc(82, 46, 4) + disc(64, 46, 4) + disc(73, 55, 4),
  ],
  // A ticket.
  "tall-queue": [
    "M3 24H97V40A10 10 0 0 0 97 60V76H3V60A10 10 0 0 0 3 40Z",
    "~" + [28, 39, 50, 61].map((y) => box(68, y, 4, 7)).join(""),
    "~" + star(37, 51, 18, 8, 5),
  ],
  // The sun.
  "long-daylight": [
    disc(50, 50, 22),
    ...around(12, (a, i) => bar(...polar(a, 29), ...polar(a, i % 2 ? 39 : 47), 7)),
  ],
  // A shield with a gatehouse on it.
  drawbridge: [
    "M50 3L92 15V48C92 73 73 89 50 97C27 89 8 73 8 48V15Z",
    "~" +
      poly(
        [25, 27],
        [34, 27],
        [34, 35],
        [42, 35],
        [42, 27],
        [58, 27],
        [58, 35],
        [66, 35],
        [66, 27],
        [75, 27],
        [75, 68],
        [25, 68],
      ),
    "M39 68V55A11 11 0 0 1 61 55V68Z",
  ],
};

// `plate` is the colour behind the emblem, for the parts cut out of it. Without
// one they are cut right through the canvas.
export function emblem(c, id, x, y, size, ink, plate) {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 100, size / 100);
  for (const shape of emblems[id]) {
    const cut = shape[0] === "~";
    c.fillStyle = cut ? (plate ?? ink) : ink;
    c.globalCompositeOperation = cut && !plate ? "destination-out" : "source-over";
    c.fill(new Path2D(cut ? shape.slice(1) : shape), "evenodd");
  }
  c.restore();
}

// How each brand sets its name, and what fills the ends of its panel.
export const faces = {
  drive: (px) => `italic 900 ${px}px Arial`,
  block: (px) => `900 ${px}px Arial`,
  serif: (px) => `bold ${px}px Georgia, serif`,
};
export const settings = {
  ironjaw: ["drive", "slash"],
  "big-ottos": ["block", "badge"],
  copperline: ["block", "slash"],
  northgate: ["drive", "slash"],
  halcyon: ["serif", "badge"],
  brightwell: ["block", "badge"],
  thunderhoof: ["block", "pair"],
  kestrel: ["drive", "slash"],
  "maple-rye": ["serif", "badge"],
  "volt-harbor": ["drive", "slash"],
  redline: ["drive", "slash"],
  sudsworth: ["block", "badge"],
  grizzlygrip: ["block", "pair"],
  lanternline: ["block", "badge"],
  pepperjack: ["drive", "pair"],
  "summit-peak": ["block", "badge"],
  "old-anchor": ["serif", "badge"],
  crankhouse: ["block", "pair"],
  "pixel-forge": ["block", "pair"],
  "two-rivers": ["serif", "badge"],
  "dapper-dans": ["serif", "badge"],
  stonebridge: ["serif", "badge"],
  haymaker: ["drive", "badge"],
  "glacier-mint": ["block", "pair"],
  roadhog: ["drive", "slash"],
  nightowl: ["block", "badge"],
  "apex-loans": ["drive", "slash"],
  "turnbuckle-tape": ["block", "slash"],
  comet: ["drive", "slash"],
  meridian: ["serif", "badge"],
  sawtooth: ["block", "slash"],
  "lucky-seven": ["drive", "badge"],
  bluebird: ["block", "badge"],
  vulcan: ["block", "slash"],
  "harbor-light": ["serif", "badge"],
  "screamin-eagle": ["drive", "pair"],
  "crown-anvil": ["serif", "badge"],
  backlot: ["drive", "slash"],
  steelbrook: ["block", "slash"],
  tidal: ["drive", "badge"],
  "hose-the-dog": ["block", "badge"],
  "heave-and-sons": ["block", "slash"],
  "wonky-wheel": ["drive", "badge"],
  "dunk-and-crumble": ["serif", "badge"],
  hotfoot: ["drive", "pair"],
  "millstone-lane": ["serif", "badge"],
  "bucket-brigade": ["block", "pair"],
  "seven-scoop": ["block", "badge"],
  fizzwick: ["drive", "pair"],
  "knuckle-and-co": ["block", "slash"],
  ladderman: ["block", "slash"],
  "twirl-and-fork": ["serif", "badge"],
  "throne-room": ["serif", "badge"],
  "bargain-barnyard": ["block", "pair"],
  "noodle-cannon": ["drive", "pair"],
  "loud-larrys": ["drive", "slash"],
  gumshoe: ["serif", "badge"],
  tumbledown: ["block", "pair"],
  "old-prickly": ["block", "badge"],
  "hook-and-holler": ["drive", "badge"],
  zapline: ["drive", "slash"],
  "tough-chew": ["block", "slash"],
  "kernel-panic": ["block", "pair"],
  slapdash: ["drive", "slash"],
  "last-drip": ["block", "badge"],
  "tumble-and-sons": ["serif", "badge"],
  patchwell: ["block", "badge"],
  "soft-landing": ["serif", "badge"],
  "double-bolt": ["block", "slash"],
  "staple-and-spine": ["drive", "pair"],
  "low-and-loud": ["block", "pair"],
  "stubborn-ox": ["block", "slash"],
  longcount: ["serif", "badge"],
  "broad-daylight": ["drive", "slash"],
  bearhug: ["drive", "badge"],
  "third-act": ["serif", "pair"],
  headlock: ["block", "slash"],
  "cold-boot": ["block", "badge"],
  "bell-and-barrel": ["serif", "badge"],
  "clean-break": ["drive", "slash"],
  "gone-fox": ["drive", "slash"],
  highrope: ["block", "pair"],
  thickhide: ["block", "slash"],
  "deep-end-daves": ["drive", "badge"],
  "ninth-life": ["block", "slash"],
  "axe-and-acre": ["serif", "badge"],
  "dead-lift": ["block", "slash"],
  "elbow-room": ["drive", "slash"],
  "nosey-neighbour": ["serif", "badge"],
  "far-signal": ["drive", "slash"],
  "pillar-and-post": ["serif", "badge"],
  obelisk: ["block", "badge"],
  "tall-order": ["serif", "badge"],
  "lantern-and-wolf": ["serif", "badge"],
  "velvet-hour": ["serif", "pair"],
  hushwheel: ["drive", "badge"],
  "last-quarter": ["block", "slash"],
  "tall-queue": ["block", "badge"],
  "long-daylight": ["block", "badge"],
  drawbridge: ["block", "slash"],
};
