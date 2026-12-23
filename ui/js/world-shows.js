/*
  Every country's ready-made promotion: its colours, its ten wrestlers and its
  four shows of a season. Each show has a building, a stage with its ramp, floor
  and lights, a ringside layout and a main event of its own.

  Names and logos are in world-art.js. The set-ups are the same
  choices the booking board offers (arena-layout.js), and the wrestlers are the
  featured 200 of the scouting directory, ten to a promotion and none twice.
  Everything here is invented.
*/
(function () {
  // The four shows, in the order of a season of three months.
  const KINDS = Object.freeze({
    weekly: "Weekly show",
    first: "First month’s special event",
    second: "Second month’s special event",
    finale: "Season finale",
  });
  // How big a promotion is decides the buildings it can fill. A weekly show is
  // never in a large arena or a stadium, whoever runs it: those are for special
  // events. A local company runs its weekly show in a sports hall and saves up
  // for an ordinary arena once a season. Smallest building first.
  const TIERS = Object.freeze(["school", "hall", "fieldhouse", "theatre", "arena", "stadium"]);
  const SIZES = Object.freeze({
    national: Object.freeze({
      name: "National company",
      weekly: Object.freeze(["fieldhouse", "theatre"]),
      special: Object.freeze(["arena"]),
      finale: Object.freeze(["stadium"]),
    }),
    touring: Object.freeze({
      name: "Touring company",
      weekly: Object.freeze(["hall", "fieldhouse", "theatre"]),
      special: Object.freeze(["fieldhouse", "theatre", "arena"]),
      finale: Object.freeze(["arena"]),
    }),
    local: Object.freeze({
      name: "Local company",
      weekly: Object.freeze(["school", "hall"]),
      special: Object.freeze(["hall", "fieldhouse"]),
      finale: Object.freeze(["fieldhouse", "theatre"]),
    }),
  });
  // A special event may go out in two `colours` of its own.
  const show = (
    kind,
    name,
    tier,
    hall,
    stage,
    { colours, ...look },
    [barricade, ringside],
    main,
    line,
    format,
  ) => ({
    kind,
    name,
    tier,
    ...(colours ? { colours } : {}),
    arena: { stage, ...look, barricade, ringside, halls: { [tier]: hall } },
    main,
    line,
    format: format ?? (main[0].length > 1 ? "Tag Team Match" : "Singles Match"),
  });
  // Each roster is in two divisions. The champion comes first.
  const PROMOTIONS = {
    US: {
      size: "national",
      ring: "tricolour",
      colours: ["#0f9a94", "#f0533a"],
      title: "AWU World Championship",
      roster: [
        [17, 160, 149, 57, 152, 184, 208],
        [41, 150, 168],
      ],
      shows: [
        show(
          "weekly",
          "AWU Uproar",
          "fieldhouse",
          "brick",
          "chevrons",
          { floor: "screen", beams: "ramp" },
          ["circle", 3.6],
          [[41], [168]],
          "Kestrel West kicks first and talks later. Garnet Beacon prefers it the other way round.",
        ),
        show(
          "first",
          "Hit List",
          "arena",
          "modern",
          "towers",
          { colours: ["#d7262b", "#f3ead6"], ramp: "runway", beams: "sky", moves: "nod" },
          ["hexagon", 3.4],
          [
            [17, 149],
            [160, 57],
          ],
          "The champion needs a partner he can trust. Niko Latch has never lost a tag match here.",
        ),
        show(
          "second",
          "Glass Jaw",
          "arena",
          "garden",
          "shatter",
          { colours: ["#58c4dc", "#e23b4e"], floor: "screen", beams: "sky", moves: "cross" },
          ["circle", 4],
          [[41], [150]],
          "Neve Lantern has thrown everyone else on the roster. Garnet Beacon is next.",
        ),
        show(
          "finale",
          "No Safe Harbor",
          "stadium",
          "bowl",
          "sunburst",
          { colours: ["#1d86b8", "#ffc845"] },
          ["square", 4.2],
          [[17], [160]],
          "Monroe Glass defends the AWU World Championship against the biggest hitter on the coast.",
        ),
      ],
    },
    CA: {
      size: "touring",
      ring: "frost",
      colours: ["#8fd0f5", "#f2b233"],
      title: "DWL Championship",
      roster: [
        [15, 90, 83, 180, 202, 68, 121],
        [42, 79, 63],
      ],
      champion: 42,
      shows: [
        show(
          "weekly",
          "DWL Breakaway",
          "fieldhouse",
          "brick",
          "lines",
          { floor: "lit", beams: "ramp", moves: "sweep" },
          ["circle", 3.6],
          [
            [83, 180],
            [202, 68],
          ],
          "Two teams, one summer tour and a van that only seats two of them on the way home.",
        ),
        show(
          "first",
          "Black Ice",
          "theatre",
          "round",
          "crystal",
          { colours: ["#5fb4ff", "#c9d3e0"], ramp: "slope", beams: "ramp", moves: "follow" },
          ["hexagon", 3.2],
          [[79], [63]],
          "The winner goes to the finale to challenge for the DWL Championship.",
        ),
        show(
          "second",
          "Cold Front",
          "arena",
          "octagon",
          "diamonds",
          { colours: ["#a9dcff", "#2f6fe0"], floor: "squares", beams: "sky", moves: "cross" },
          ["square", 3.6],
          [[15], [90]],
          "Iona Thatch has a hold for everything. Nyx Sundown has never been held for long.",
        ),
        show(
          "finale",
          "Icebreaker",
          "arena",
          "garden",
          "shatter",
          { colours: ["#7fd8f0", "#e2483a"], ramp: "runway", beams: "both", moves: "wave" },
          ["circle", 4.4],
          [[42], [79]],
          "Cobalt Cinder defends the DWL Championship. Aster Yarrow has already ordered the cake.",
        ),
      ],
    },
    MX: {
      size: "national",
      ring: "festival",
      colours: ["#1f9e62", "#7a3bb8"],
      title: "Campeonato Nacional LNM",
      roster: [
        [33, 190, 51, 176, 161, 117, 148],
        [36, 49, 138],
      ],
      shows: [
        show(
          "weekly",
          "LNM En Llamas",
          "theatre",
          "ballroom",
          "city",
          { floor: "squares", beams: "ramp", moves: "cross" },
          ["circle", 3],
          [[36], [49]],
          "Lux Kite works above the ropes. Indigo Pike waits underneath.",
        ),
        show(
          "first",
          "Noche de Rivales",
          "arena",
          "garden",
          "serpent",
          { colours: ["#e0245e", "#12b5a5"], floor: "carpet", beams: "ramp", moves: "wave" },
          ["circle", 3.6],
          [[51], [176]],
          "Two high flyers who learned from the same teacher and agree on nothing else.",
        ),
        show(
          "second",
          "Erupción",
          "arena",
          "modern",
          "gantry",
          {
            colours: ["#ff5a1f", "#ffc233"],
            floor: "lit",
            beams: "ramp",
            moves: "nod",
            parts: { fire: "all" },
          },
          ["hexagon", 3.8],
          [[161], [117]],
          "Three draws in a row. This time the door is locked.",
          "Cage Match",
        ),
        show(
          "finale",
          "Sol de Medianoche",
          "stadium",
          "bowl",
          "circles",
          { colours: ["#ff9d1f", "#7a2bd1"], floor: "squares", beams: "both" },
          ["circle", 4.2],
          [[33], [190]],
          "Sol Ashfall defends the Campeonato Nacional LNM against the one wrestler who has pinned him this season.",
        ),
      ],
    },
    BR: {
      size: "national",
      ring: "tide",
      colours: ["#12b5cb", "#ffd23f"],
      title: "Título Brasileiro FBW",
      roster: [
        [26, 155, 122, 124, 205, 201, 115],
        [134, 50, 127],
      ],
      shows: [
        show(
          "weekly",
          "FBW Pancada",
          "fieldhouse",
          "armoury",
          "tunnel",
          { ramp: "level", beams: "ramp", moves: "wave" },
          ["square", 3],
          [[122], [124]],
          "Cairo Crest is quicker. Merritt Rush only needs to be right once.",
        ),
        show(
          "first",
          "Queda Livre",
          "arena",
          "garden",
          "circles",
          { colours: ["#ff7a1a", "#2aa7ff"], ramp: "slope", beams: "ramp" },
          ["circle", 3.6],
          [[134], [50]],
          "Calla Spindle comes off the top rope. Fenn Sayer has been studying how to catch her.",
        ),
        show(
          "second",
          "Acerto de Contas",
          "arena",
          "modern",
          "galleon",
          { colours: ["#0f8f5a", "#e6c25a"], beams: "sky", moves: "sweep" },
          ["hexagon", 3.8],
          [
            [155, 205],
            [201, 115],
          ],
          "Strikers against grapplers, with the season’s bragging rights on the line.",
        ),
        show(
          "finale",
          "Onda de Choque",
          "stadium",
          "bowl",
          "wave",
          { colours: ["#00c8f5", "#ff2fa8"] },
          ["circle", 4.4],
          [[26], [155]],
          "Kestrel Harbor defends the Título Brasileiro FBW. Niko Emberlock has knocked out his last four.",
        ),
      ],
    },
    AR: {
      size: "local",
      ring: "sash",
      colours: ["#5aa9e6", "#f4c430"],
      title: "Campeonato Argentino UAC",
      roster: [
        [11, 31, 67, 187, 105, 103, 93],
        [78, 91, 159],
      ],
      shows: [
        show(
          "weekly",
          "UAC Furia",
          "school",
          "gym",
          "slant",
          { floor: "matting", beams: "ramp", moves: "sweep" },
          ["hexagon", 3.4],
          [[105], [103]],
          "A technician’s match, for people who bring their own notebook.",
        ),
        show(
          "first",
          "Viento Blanco",
          "hall",
          "timber",
          "whirl",
          { colours: ["#cfe9f5", "#4a90c2"], beams: "sky", moves: "circle" },
          ["circle", 3.6],
          [[67], [187]],
          "Echo Rook has not let go of a leg all month. Silas Yarrow would like his back.",
        ),
        show(
          "second",
          "Sin Rendición",
          "fieldhouse",
          "armoury",
          "wreck",
          {
            colours: ["#e0322e", "#f2c14e"],
            floor: "steel",
            beams: "both",
            moves: "cross",
            parts: { fire: "ramp" },
          },
          ["square", 3.4],
          [[78], [91]],
          "Quinn Brindle asked for this match. Orion Ridge asked for the wreckage.",
        ),
        show(
          "finale",
          "Bajo Cero",
          "theatre",
          "round",
          "crystal",
          { colours: ["#2f9bff", "#dff2ff"], floor: "screen", beams: "sky", moves: "fan" },
          ["square", 4.4],
          [[11], [31]],
          "Indigo Sayer defends the Campeonato Argentino UAC. Rue Pryor has waited a year for the rematch.",
        ),
      ],
    },
    GB: {
      size: "national",
      ring: "velvet",
      colours: ["#9c2238", "#ead9b5"],
      title: "RBW Championship",
      roster: [
        [35, 144, 165, 119, 53, 191, 125],
        [55, 178, 113],
      ],
      shows: [
        show(
          "weekly",
          "RBW Ruckus",
          "theatre",
          "opera",
          "curve",
          { floor: "carpet", beams: "ramp", moves: "nod" },
          ["circle", 3.4],
          [[165], [119]],
          "Tamsin Wire and Wren West settle an argument about a wristlock that began in March.",
        ),
        show(
          "first",
          "Last Orders",
          "arena",
          "garden",
          "frames",
          { colours: ["#b5651d", "#f3e3b8"], floor: "carpet" },
          ["circle", 3.6],
          [[55], [178]],
          "Cobalt Gull has a counter for every kick. Hollis Beacon has brought some new ones.",
        ),
        show(
          "second",
          "Locked In",
          "arena",
          "modern",
          "machine",
          { colours: ["#c9a227", "#7d8ea3"], beams: "ramp", moves: "circle" },
          ["hexagon", 3.4],
          [[53], [191]],
          "Silas Brindle walked out on their team. Lux Harbor has asked for a cage and got one.",
          "Cage Match",
        ),
        show(
          "finale",
          "Time’s Up",
          "stadium",
          "stands",
          "castle",
          { colours: ["#c98a2b", "#8a2333"], beams: "sky", moves: "still" },
          ["square", 4],
          [[35], [144]],
          "Shale Morrow defends the RBW Championship against his own trainer.",
        ),
      ],
    },
    DE: {
      size: "national",
      ring: "steel",
      colours: ["#f06a1c", "#aab4bf"],
      title: "DCL-Meisterschaft",
      roster: [
        [34, 175, 164, 12, 46, 77, 81, 171],
        [156, 48],
      ],
      shows: [
        show(
          "weekly",
          "DCL Vollgas",
          "fieldhouse",
          "brick",
          "gantry",
          { beams: "ramp", moves: "sweep" },
          ["square", 3.4],
          [
            [12, 46],
            [77, 81],
          ],
          "The two busiest teams in the league meet for the third Friday running.",
        ),
        show(
          "first",
          "Stahlhart",
          "arena",
          "modern",
          "concert",
          { colours: ["#ff7a1a", "#8fa1b5"], beams: "both", moves: "nod", parts: { fire: "stage" } },
          ["hexagon", 3.6],
          [[48], [156]],
          "Soren Lowry has the crowd. Vale Rafter has forty kilos of kettlebell and no interest in the crowd.",
        ),
        show(
          "second",
          "Schwerkraft",
          "arena",
          "octagon",
          "robots",
          { colours: ["#7d5cff", "#ffb000"], beams: "sky", moves: "follow" },
          ["hexagon", 3.8],
          [[164], [171]],
          "Jasper Tide throws people. Maven Emberlock is hard to pick up.",
        ),
        show(
          "finale",
          "Feuertaufe",
          "stadium",
          "stands",
          "machine",
          {
            colours: ["#ff4a12", "#ffa21f"],
            ramp: "runway",
            floor: "lit",
            beams: "sky",
            moves: "cross",
            parts: { fire: "all", lasers: "off" },
          },
          ["square", 4.2],
          [[34], [175]],
          "Tess Hightower defends the DCL-Meisterschaft against Verity West, unbeaten since spring.",
        ),
      ],
    },
    FR: {
      size: "touring",
      ring: "halves",
      colours: ["#c8213c", "#3f66d6"],
      title: "Titre National ACF",
      roster: [
        [43, 9, 69, 97, 85, 136, 143],
        [76, 107, 74],
      ],
      shows: [
        show(
          "weekly",
          "ACF Choc",
          "theatre",
          "ballroom",
          "petals",
          { ramp: "runway", floor: "carpet", beams: "ramp", moves: "fan" },
          ["circle", 3.4],
          [[69], [97]],
          "Mika Slate and Quinn Ledger under the chandeliers. Please mind the chandeliers.",
        ),
        show(
          "first",
          "Dernier Round",
          "arena",
          "garden",
          "diamonds",
          { colours: ["#d42a2a", "#2b56c6"], ramp: "runway", beams: "sky", moves: "fan" },
          ["circle", 3.8],
          [[107], [76]],
          "Wren Latch wrote a song about this match. Cobalt Breakwater has asked for it to be stopped.",
        ),
        show(
          "second",
          "Rideau Rouge",
          "theatre",
          "opera",
          "upside",
          { colours: ["#b3122b", "#e0ae45"], ramp: "slope", beams: "ramp", moves: "follow" },
          ["hexagon", 3.6],
          [
            [9, 85],
            [136, 143],
          ],
          "Showmen against technicians. Nobody can agree which team is late.",
        ),
        show(
          "finale",
          "La Nuit des Colosses",
          "arena",
          "modern",
          "skyline",
          { colours: ["#3c5bd6", "#c8a45a"], beams: "both" },
          ["square", 4.4],
          [[43], [9]],
          "Onyx Dusk defends the Titre National ACF. Lux Warden has already had the belt’s portrait painted.",
        ),
      ],
    },
    ES: {
      size: "touring",
      ring: "chequers",
      colours: ["#ff7a45", "#1597b8"],
      title: "Campeonato LEW",
      roster: [
        [196, 89, 110, 197, 137, 94, 112],
        [25, 14, 111],
      ],
      champion: 25,
      shows: [
        show(
          "weekly",
          "LEW Sin Frenos",
          "fieldhouse",
          "armoury",
          "fair",
          { beams: "ramp", moves: "wave" },
          ["circle", 3.4],
          [[196], [89]],
          "Perry Fairwind and Garnet Blackmere, both in the air more often than not.",
        ),
        show(
          "first",
          "Cuenta Atrás",
          "theatre",
          "round",
          "wave",
          { colours: ["#ff3b30", "#ffd60a"], ramp: "runway", floor: "squares", beams: "ramp" },
          ["hexagon", 3.6],
          [[110], [197]],
          "Cairo Cinder says Ellis Warden copied his entrance. Ellis Warden says it was better.",
        ),
        show(
          "second",
          "Última Apuesta",
          "theatre",
          "ballroom",
          "casino",
          { colours: ["#d11f3a", "#0f8a4b"], ramp: "runway", beams: "ramp", moves: "circle" },
          ["circle", 3.6],
          [[137], [94]],
          "Niko Sterling is betting on the first minute. Cedar Beacon is betting on the tenth.",
        ),
        show(
          "finale",
          "Todo Arde",
          "arena",
          "garden",
          "crystal",
          {
            colours: ["#ff5a00", "#ffb400"],
            ramp: "slope",
            floor: "screen",
            beams: "both",
            moves: "cross",
            parts: { fire: "all", lasers: "off" },
          },
          ["circle", 4.2],
          [[25], [14]],
          "Silas Spindle defends the Campeonato LEW against Dahlia Dagger, who has never needed a second chance.",
        ),
      ],
    },
    IT: {
      size: "local",
      ring: "champion",
      colours: ["#c88a45", "#2f8f63"],
      title: "Titolo Italiano LWI",
      roster: [
        [39, 40, 192, 131, 141, 154, 92],
        [172, 146, 135],
      ],
      shows: [
        show(
          "weekly",
          "LWI Scontro",
          "hall",
          "bingo",
          "bow",
          { floor: "carpet", beams: "ramp", moves: "sweep" },
          ["circle", 3.4],
          [[172], [146]],
          "Verity Gull wants a slow match. Sol Talon has somewhere to be.",
        ),
        show(
          "first",
          "Resa dei Conti",
          "hall",
          "timber",
          "curve",
          { colours: ["#b3202f", "#24407a"], floor: "screen", beams: "sky", moves: "nod" },
          ["hexagon", 3.6],
          [[40], [192]],
          "The winner meets the champion. Hale Hightower has bought a new coat for it.",
        ),
        show(
          "second",
          "Carnevale di Botte",
          "fieldhouse",
          "brick",
          "fair",
          { colours: ["#a02bd1", "#12a89d"], ramp: "slope", floor: "squares", beams: "both", moves: "fan" },
          ["circle", 4],
          [
            [131, 141],
            [154, 92],
          ],
          "Four wrestlers, two teams and a big wheel that nobody is allowed to climb.",
        ),
        show(
          "finale",
          "Re per una Notte",
          "theatre",
          "opera",
          "coliseum",
          { colours: ["#6b2fb3", "#ffd35a"], beams: "sky", moves: "still", parts: { fire: "all" } },
          ["square", 4.2],
          [[39], [40]],
          "Calla Ridge defends the Titolo Italiano LWI. The belt is heavier than it looks, and he looks it.",
        ),
      ],
    },
    JP: {
      size: "national",
      ring: "sun",
      colours: ["#e02430", "#f3ead6"],
      title: "JRW Openweight Championship",
      roster: [
        [28, 118, 195, 104, 158, 116, 126],
        [22, 181, 142],
      ],
      shows: [
        show(
          "weekly",
          "JRW Zenkai",
          "theatre",
          "round",
          "lines",
          { ramp: "runway", floor: "matting", beams: "ramp", moves: "still" },
          ["square", 3.2],
          [
            [104, 158],
            [116, 126],
          ],
          "The best team in the building against two men who take up most of it.",
        ),
        show(
          "first",
          "Thunder Drum",
          "arena",
          "octagon",
          "circles",
          { colours: ["#d4261f", "#ffd23a"], ramp: "slope", floor: "steel", beams: "both", moves: "nod" },
          ["square", 3.4],
          [[22], [181]],
          "Quinn Hart needs one arm. Calyx Ironwood does not plan to lend one.",
        ),
        show(
          "second",
          "Red Storm",
          "arena",
          "modern",
          "petals",
          { colours: ["#dd1f1f", "#f2e6d8"], floor: "carpet", beams: "sky", moves: "sweep" },
          ["hexagon", 3.4],
          [[118], [195]],
          "Kestrel Brindle and Niko Yarrow hit equally hard. The winner challenges for the title.",
        ),
        show(
          "finale",
          "Final Bell",
          "stadium",
          "dome",
          "frames",
          { colours: ["#d8a02f", "#b3261e"], ramp: "runway", floor: "lit", beams: "both" },
          ["square", 4],
          [[28], [118]],
          "Sol Gull defends the JRW Openweight Championship. The bell rings once and nobody sits down.",
        ),
      ],
    },
    KR: {
      size: "touring",
      ring: "night",
      colours: ["#2f7bff", "#ff3d9a"],
      title: "KWS Championship",
      roster: [
        [16, 129, 54, 65, 177, 52, 194],
        [37, 182, 179],
      ],
      champion: 37,
      shows: [
        show(
          "weekly",
          "KWS Overload",
          "fieldhouse",
          "armoury",
          "screens",
          { floor: "squares", beams: "ramp", moves: "wave" },
          ["hexagon", 3.4],
          [[129], [54]],
          "Nyx Gannet and Monroe Frost have fought six times. The score depends on who you ask.",
        ),
        show(
          "first",
          "Blue Fire",
          "theatre",
          "round",
          "tunnel",
          {
            colours: ["#1e6bff", "#35d0ff"],
            floor: "screen",
            beams: "both",
            moves: "circle",
            parts: { lasers: "stage" },
          },
          ["circle", 3.4],
          [[65], [177]],
          "Two flyers, one ladder of rankings and no speed limit.",
        ),
        show(
          "second",
          "Neon Tiger",
          "arena",
          "garden",
          "city",
          {
            colours: ["#ff8a1f", "#ff2fa0"],
            ramp: "slope",
            floor: "squares",
            beams: "ramp",
            moves: "cross",
            parts: { tubes: "ramp" },
          },
          ["circle", 3.6],
          [[16], [52]],
          "Bellamy Quill has booked a band. Merritt Ridge has booked an ambulance.",
        ),
        show(
          "finale",
          "Night of the Goblin",
          "arena",
          "modern",
          "checks",
          { colours: ["#4fbf3a", "#ff8a1f"], beams: "both" },
          ["hexagon", 4.4],
          [[37], [182]],
          "Sage Warden defends the KWS Championship against Cairo Lantern, the only one who has seen her lose.",
        ),
      ],
    },
    CN: {
      size: "touring",
      ring: "lattice",
      colours: ["#1fae7a", "#e0332e"],
      title: "CWU Championship",
      roster: [
        [21, 188, 183, 98, 204, 174, 102],
        [38, 75, 114],
      ],
      shows: [
        show(
          "weekly",
          "CWU Firepower",
          "hall",
          "timber",
          "wave",
          { beams: "ramp", moves: "sweep" },
          ["circle", 3.4],
          [[183], [98]],
          "Hollis Ledger likes to fly. Cobalt Pryor likes to move out of the way.",
        ),
        show(
          "first",
          "Jade Rush",
          "theatre",
          "ballroom",
          "honeycomb",
          { colours: ["#1fae7a", "#f0d48a"], beams: "both" },
          ["circle", 3.6],
          [[38], [75]],
          "Kit Rook has the speed. Silas Fretwork only needs an ankle.",
        ),
        show(
          "second",
          "Dragon Night",
          "arena",
          "octagon",
          "serpent",
          { colours: ["#3a54d6", "#f2a81d"], ramp: "runway", floor: "carpet", beams: "sky", moves: "wave" },
          ["hexagon", 3.6],
          [
            [188, 204],
            [174, 102],
          ],
          "Four friends from one gym, and one of them has picked the wrong partner.",
        ),
        show(
          "finale",
          "Red Lantern War",
          "arena",
          "garden",
          "towers",
          {
            colours: ["#e0261b", "#f2b632"],
            floor: "carpet",
            beams: "sky",
            moves: "fan",
            parts: { fire: "ramp", lasers: "off" },
          },
          ["circle", 4.4],
          [[21], [188]],
          "Soren Glass defends the CWU Championship. Reed Warden has beaten him twice, but never here.",
        ),
      ],
    },
    IN: {
      size: "national",
      ring: "sash",
      colours: ["#f6a21a", "#12a3a3"],
      title: "BPW Championship",
      roster: [
        [29, 70, 166, 95, 163, 100, 170],
        [30, 132, 147],
      ],
      shows: [
        show(
          "weekly",
          "BPW Dhamaka",
          "fieldhouse",
          "brick",
          "bow",
          { ramp: "level", floor: "matting", beams: "ramp", moves: "circle" },
          ["square", 3],
          [[95], [163]],
          "Tamsin Rush wants a tap. Corin Finch wants a standing ovation first.",
        ),
        show(
          "first",
          "Drums of War",
          "arena",
          "garden",
          "castle",
          {
            colours: ["#c2451e", "#f2b21b"],
            floor: "carpet",
            beams: "ramp",
            moves: "wave",
            parts: { lamps: "stage" },
          },
          ["circle", 3.8],
          [[30], [132]],
          "Orion Sundown has finished every match with the same hold. Zora Spindle has bought elbow pads.",
        ),
        show(
          "second",
          "Hard Rain",
          "arena",
          "modern",
          "lines",
          { colours: ["#2f86d6", "#93a2b8"], floor: "screen", beams: "both", moves: "fan" },
          ["hexagon", 3.6],
          [[70], [166]],
          "Two powerhouses. The ring crew have asked for overtime.",
        ),
        show(
          "finale",
          "Thunder Season",
          "stadium",
          "bowl",
          "slant",
          { colours: ["#7b3fd0", "#ffd23a"], ramp: "runway", floor: "squares", beams: "both" },
          ["square", 4.4],
          [[29], [70]],
          "Kestrel Vale defends the BPW Championship against a man twice his size.",
        ),
      ],
    },
    AU: {
      size: "touring",
      ring: "earth",
      colours: ["#d1552b", "#f0b144"],
      title: "ANW Championship",
      roster: [
        [23, 101, 47, 73, 123, 130, 106],
        [18, 151, 59],
      ],
      shows: [
        show(
          "weekly",
          "ANW Full Bore",
          "hall",
          "timber",
          "scrapyard",
          { beams: "ramp", moves: "sweep" },
          ["square", 3.6],
          [
            [73, 123],
            [47, 130],
          ],
          "Fable Tide and Iona Finch have been a team for nine years. It shows, mostly.",
        ),
        show(
          "first",
          "Scrap Iron",
          "fieldhouse",
          "armoury",
          "spider",
          {
            colours: ["#c65a1e", "#f2c21a"],
            ramp: "level",
            beams: "sky",
            moves: "cross",
            parts: { fire: "ramp" },
          },
          ["hexagon", 3.4],
          [[101], [47]],
          "Lux Keel built the cage himself. Soren Gannet has checked the bolts.",
          "Cage Match",
        ),
        show(
          "second",
          "Big Sky Showdown",
          "arena",
          "octagon",
          "concert",
          { colours: ["#ff8a2a", "#ffd36a"], ramp: "runway", floor: "boards", beams: "sky", moves: "fan" },
          ["circle", 3.8],
          [[18], [59]],
          "Zora Cinder has the reach and the height. Wren Ironwood has twenty years of knowing what to do about it.",
        ),
        show(
          "finale",
          "Scorched Earth",
          "arena",
          "modern",
          "sunburst",
          { colours: ["#d93a12", "#ffb14a"], ramp: "slope", floor: "boards", beams: "both", moves: "sweep" },
          ["square", 4.4],
          [[23], [101]],
          "Cairo Yarrow defends the ANW Championship. Lux Keel has driven nine hours to take it off him.",
        ),
      ],
    },
    NZ: {
      size: "local",
      ring: "blackout",
      colours: ["#2f9f63", "#d9e2e8"],
      title: "TPW Championship",
      roster: [
        [24, 86, 99, 186, 71, 128, 88],
        [189, 66, 207],
      ],
      champion: 189,
      shows: [
        show(
          "weekly",
          "TPW Haymaker",
          "school",
          "gym",
          "tunnel",
          { floor: "boards", beams: "ramp", moves: "still" },
          ["square", 3],
          [
            [99, 186],
            [71, 128],
          ],
          "A tag match in a room where the front row can reach the ropes. They have been asked not to.",
        ),
        show(
          "first",
          "Hard Yards",
          "hall",
          "timber",
          "whirl",
          { colours: ["#2e9e4f", "#f4f1e4"], ramp: "slope", floor: "steel", beams: "both", moves: "cross" },
          ["hexagon", 3.6],
          [[24], [86]],
          "Quinn Emberlock and Wren Rush can both do everything. One of them has to do it first.",
        ),
        show(
          "second",
          "After Dark",
          "hall",
          "bingo",
          "crystal",
          {
            colours: ["#6a5be0", "#f1e7c4"],
            floor: "squares",
            beams: "ramp",
            moves: "circle",
            parts: { tubes: "ramp" },
          },
          ["circle", 3.6],
          [[88], [71]],
          "Fenn Breakwater asked for the lights to be turned up. Kestrel Tracer asked for them to stay low.",
        ),
        show(
          "finale",
          "Fault Line",
          "fieldhouse",
          "brick",
          "shatter",
          { colours: ["#ff7a1f", "#6fa8c0"], floor: "steel", beams: "sky", moves: "sweep" },
          ["square", 4.2],
          [[189], [66]],
          "Vale Thorn defends the TPW Championship. Lennox North has the one hold she can’t lift her way out of.",
        ),
      ],
    },
    ZA: {
      size: "local",
      ring: "night",
      colours: ["#7a5be0", "#f7d038"],
      title: "SAWU Championship",
      roster: [
        [13, 44, 80, 167, 56, 60, 87],
        [153, 162, 72],
      ],
      shows: [
        show(
          "weekly",
          "SAWU Throwdown",
          "hall",
          "bingo",
          "gantry",
          { ramp: "level", floor: "matting", beams: "ramp", moves: "fan" },
          ["hexagon", 3.4],
          [[167], [56]],
          "Lux Lantern and Juno Dovetail share a gym, a trainer and a grudge.",
        ),
        show(
          "first",
          "Strike Gold",
          "fieldhouse",
          "brick",
          "honeycomb",
          { colours: ["#f0b429", "#a0632b"], ramp: "runway", floor: "lit" },
          ["hexagon", 3.8],
          [[162], [153]],
          "Arden Oriel has never been knocked down. Hollis Warden has a theory about that.",
        ),
        show(
          "second",
          "Hailstorm",
          "fieldhouse",
          "armoury",
          "wreck",
          { colours: ["#8fc7ff", "#5a6fd0"], ramp: "slope", beams: "sky", moves: "nod" },
          ["square", 3.4],
          [[80], [44]],
          "Whoever gets out first goes to the finale.",
          "Cage Match",
        ),
        show(
          "finale",
          "Lightning Strike",
          "theatre",
          "round",
          "chevrons",
          { colours: ["#5a35d6", "#ffe14a"], beams: "sky" },
          ["hexagon", 4.4],
          [[13], [44]],
          "Reed Frost defends the SAWU Championship. Rowan Fretwork has been counting the days out loud.",
        ),
      ],
    },
    EG: {
      size: "local",
      ring: "linen",
      colours: ["#d9a431", "#2f66c9"],
      title: "EWL Championship",
      roster: [
        [20, 82, 139, 193, 64, 109, 157],
        [96, 200, 140],
      ],
      shows: [
        show(
          "weekly",
          "EWL Crossfire",
          "hall",
          "timber",
          "checks",
          { floor: "carpet", beams: "ramp", moves: "cross" },
          ["circle", 3.4],
          [[139], [193]],
          "Perry Sterling and Zora Hightower, move for move, until one of them runs out.",
        ),
        show(
          "first",
          "Sunstroke",
          "fieldhouse",
          "armoury",
          "galleon",
          { colours: ["#ffab1a", "#ff5a1f"], floor: "lit", beams: "ramp", moves: "wave" },
          ["circle", 3.8],
          [[96], [200]],
          "Soren Forge swings. Shale Fairwind waits. It has worked for both of them so far.",
        ),
        show(
          "second",
          "Set in Stone",
          "fieldhouse",
          "brick",
          "coliseum",
          { colours: ["#c2a36b", "#2f9c95"], ramp: "level", floor: "boards", beams: "ramp", moves: "still" },
          ["hexagon", 3.8],
          [[64], [109]],
          "Rowan Ridge has asked for no time limit. Blaise Kite has asked for a chair to sit on afterwards.",
        ),
        show(
          "finale",
          "Fall of the Pharaohs",
          "theatre",
          "opera",
          "frames",
          { colours: ["#e0ae45", "#1d5fb0"], floor: "lit", beams: "sky", moves: "still" },
          ["square", 4.4],
          [[20], [82]],
          "Lux Rafter defends the EWL Championship. Echo Emberlock means to carry him out of the gate.",
        ),
      ],
    },
    NG: {
      size: "local",
      ring: "stripes",
      colours: ["#14b257", "#f4b41a"],
      title: "LWE Championship",
      roster: [
        [19, 185, 169, 173, 45, 120, 199],
        [10, 62, 58],
      ],
      champion: 10,
      shows: [
        show(
          "weekly",
          "LWE Wahala",
          "school",
          "gym",
          "concert",
          { floor: "squares", beams: "ramp", moves: "wave" },
          ["circle", 3.4],
          [[45], [120]],
          "Shale Dovetail has brought dancers. Lux Crowfoot plans to land on them.",
        ),
        show(
          "first",
          "Big Noise",
          "fieldhouse",
          "armoury",
          "catwalk",
          { colours: ["#ff3d81", "#ffd21f"], ramp: "runway", floor: "squares", beams: "both", moves: "fan" },
          ["circle", 3.6],
          [[19], [185]],
          "Quinn Spindle and Soren Rook, on the longest ramp the building can hold. Leave time for the entrances.",
        ),
        show(
          "second",
          "Power Cut",
          "hall",
          "bingo",
          "screens",
          { colours: ["#1f9fe0", "#ffd84a"], ramp: "slope", floor: "steel", beams: "both", moves: "sweep" },
          ["circle", 3.6],
          [[169], [173]],
          "Mika Harbor and Wren Blackmere have broken two rings between them. This is the third.",
        ),
        show(
          "finale",
          "Crown of Lagos",
          "theatre",
          "ballroom",
          "petals",
          { colours: ["#1f57c9", "#ffc52e"], ramp: "runway", floor: "squares", beams: "sky", moves: "fan" },
          ["circle", 4.4],
          [[10], [62]],
          "Perry Vale defends the LWE Championship against Cleo Keel, who has done everything else there is to do.",
        ),
      ],
    },
    AE: {
      size: "touring",
      ring: "velvet",
      colours: ["#e2b04a", "#4666c4"],
      title: "GWA Championship",
      roster: [
        [27, 61, 84, 108, 198, 203, 145, 206],
        [32, 133],
      ],
      shows: [
        show(
          "weekly",
          "GWA High Rise",
          "theatre",
          "ballroom",
          "casino",
          { beams: "ramp", moves: "sweep" },
          ["circle", 3.6],
          [[84], [108]],
          "Fenn Latch has the crowd’s favourite move. Jasper Ridge has the crowd’s favourite jacket.",
        ),
        show(
          "first",
          "Falcon Strike",
          "arena",
          "modern",
          "slant",
          { colours: ["#c8812e", "#f0dcb0"], floor: "screen", beams: "sky" },
          ["hexagon", 3.8],
          [[32], [133]],
          "Cedar Crest has one eye on the title. Rowan Hightower has both on Cedar Crest.",
        ),
        show(
          "second",
          "Vertigo",
          "arena",
          "octagon",
          "skyline",
          { colours: ["#20c9c3", "#8a3fe0"], ramp: "runway", floor: "lit", beams: "sky", moves: "nod" },
          ["hexagon", 3.6],
          [
            [198, 203],
            [145, 206],
          ],
          "A tag match at the foot of the tallest stage in the league.",
        ),
        show(
          "finale",
          "City of Gold",
          "arena",
          "garden",
          "catwalk",
          { colours: ["#ffc233", "#ff7a2a"], ramp: "high", beams: "both", moves: "fan" },
          ["circle", 4.4],
          [[27], [61]],
          "Calyx Vesper defends the GWA Championship. Cobalt Rook swears the belt is already his.",
        ),
      ],
    },
  };

  const idAt = (n) => "RM" + String(n).padStart(3, "0");
  const freeze = (value) => {
    if (value && typeof value === "object") Object.values(value).forEach(freeze);
    return Object.freeze(value);
  };
  const promotions = freeze(
    Object.fromEntries(
      Object.entries(PROMOTIONS).map(([country, p]) => {
        const roster = p.roster.map((division) => division.map(idAt));
        return [
          country,
          {
            country,
            size: p.size,
            ring: p.ring,
            colours: p.colours,
            title: p.title,
            champion: p.champion ? idAt(p.champion) : roster[0][0],
            roster,
            shows: p.shows.map((s) => ({
              ...s,
              arena: { ...s.arena, ring: p.ring },
              id: country.toLowerCase() + "-" + s.kind,
              country,
              main: s.main.map((side) => side.map(idAt)),
              forTitle: s.kind === "finale",
            })),
          },
        ];
      }),
    ),
  );

  // The matches before the main event, from everyone who isn't in it. Worked
  // out from the show, so a card is the same on every visit.
  function undercard(event) {
    const { roster, shows } = promotions[event.country],
      turn = shows.indexOf(event),
      busy = new Set(event.main.flat());
    const left = roster.map((division) => {
      const free = division.filter((id) => !busy.has(id)),
        from = free.length ? turn % free.length : 0;
      return [...free.slice(from), ...free.slice(0, from)];
    });
    const take = (division, each) => {
      const four = left[division].splice(0, each * 2);
      return [four.slice(0, each), four.slice(each)];
    };
    const singles = left[1].length > 1 ? take(1, 1) : take(0, 1);
    return event.main[0].length === 1 && left[0].length > 3 ? [singles, take(0, 2)] : [singles, take(0, 1)];
  }

  // What a company owns and takes to every show it fits. One known all over its
  // country has electronic aprons, posts and a barricade. One that tours a few
  // states has a big screen, with printed covers on its posts and barricade. A
  // local one has bare posts and steel rails.
  const WALL = ["stage-lamps", "main-screen"],
    RING = ["led-apron", "led-posts"];
  const OWNED = freeze({ national: [...WALL, ...RING, "led-barricade"], touring: WALL, local: [] });
  // What it hires on top for a big night.
  const HIRED = freeze({
    national: {
      first: ["side-banners"],
      second: ["over-ring"],
      finale: ["side-banners", "over-ring", "fence"],
    },
    touring: { second: ["fence"], finale: [...RING, "side-banners", "fence"] },
    local: { second: ["stage-lamps"], finale: ["stage-lamps", "fence"] },
  });

  const NEEDS = { hall: "hall", home: "fieldhouse", civic: "theatre", special: "arena", stadium: "stadium" };
  function equipment({ kind, tier, country }) {
    const modules = window.RingmasterState.PRODUCTION_MODULES;
    const { size } = promotions[country];
    return [...OWNED[size], ...(HIRED[size][kind] ?? [])].filter(
      (id) => TIERS.indexOf(tier) >= TIERS.indexOf(NEEDS[modules[id].minimumVenue]),
    );
  }

  // The whole night as a finished card: two matches and the main event, with
  // winners. `people` is the directory's Map of wrestlers by ID. Whoever is in
  // the season finale wins on the way there; the rest is a seeded roll. None of
  // it reads or writes a career.
  function night(event, people) {
    const { roster, shows, champion, title, colours } = promotions[event.country],
      { name: promotion } = RingmasterWorld.promotions.find((p) => p.country === event.country),
      finalists = shows.at(-1).main.flat();
    const matches = [...undercard(event).map((main) => ({ main })), event];
    const week = 1 + shows.indexOf(event);
    const card = matches.map(({ main, format, forTitle }, i) => {
      const last = i === matches.length - 1,
        seed = `${event.id}/${i}`,
        sure =
          event.kind === "finale" ? -1 : main.findIndex((side) => side.some((id) => finalists.includes(id))),
        side = sure < 0 ? window.RingmasterSim.seededValue(seed, 0, 1) : sure,
        ids = main.flat(),
        name = (id) => people.get(id)?.name ?? id,
        winner = main[side].at(-1);
      return {
        type: "Match",
        name: last ? "Main event" : i ? "Second match" : "Opening match",
        matchType: format ?? (main[0].length > 1 ? "Tag Team Match" : "Singles Match"),
        eventFormat: event.kind === "weekly" ? "Weekly show" : "Pay-per-view",
        participants: main.map((team) => team.map(name).join(" & ")).join(" vs. "),
        participantIds: ids,
        roles: ids.map((id) => people.get(id)?.style ?? ""),
        startFatigue: ids.map((id) => window.RingmasterSim.seededValue(`${seed}/${id}`, 8, 34)),
        winner: name(winner),
        winnerId: winner,
        finish: window.RingmasterSim.seededValue(seed + "/how", 0, 3) ? "Clean Pinfall" : "Submission",
        mins: last ? 18 : 8 + 3 * i,
        venueTier: event.tier,
        ...(last && forTitle
          ? { titleMatch: true, titleName: title, titleChampionBefore: name(champion) }
          : {}),
      };
    });
    return {
      card,
      roster: roster
        .flat()
        .map((id) => ({ id, name: people.get(id)?.name ?? id, role: people.get(id)?.style })),
      show: {
        name: event.name,
        brand: event.country,
        promotion,
        week,
        colour: (event.colours ?? colours)[0],
        second: (event.colours ?? colours)[1],
        venueTier: event.tier,
        special: event.kind !== "weekly",
        arena: window.RingmasterArenaLayout.complete(event.arena, event.tier),
        refereeName: "Default Referee",
        productionModules: {
          version: 1,
          week,
          venueTier: event.tier,
          items: equipment(event).map((id) => ({ id, mode: "owned" })),
        },
      },
    };
  }

  // What a career opens with when it takes over a company: its ten wrestlers,
  // three championships, two running stories, tag teams, shows and rivals, for
  // RingmasterState.startCampaign. The champion, the challenger and the rest
  // stand where the founders do in a career of your own, so a season is as hard
  // whichever company you choose. `seed` decides who the rivals sign beyond
  // their own ten. Nothing is saved here.
  const RIVALS = 4,
    RIVAL_ROSTER = 24,
    WORLDWIDE = Object.freeze(["US", "GB", "MX", "JP"]);
  function career(country, people, seed) {
    const State = window.RingmasterState,
      { colours, ring, roster, champion, title, shows } = promotions[country],
      brand = (code) => RingmasterWorld.promotions.find((p) => p.country === code),
      { short } = brand(country),
      region = (code) => RingmasterWorld.countries.find((c) => c.code === code).region,
      name = (id) => people.get(id).name,
      division = (id) => roster.find((ids) => ids.includes(id)),
      [weekly] = shows,
      finale = shows.at(-1);
    const challenger = finale.main.find((side) => !side.includes(champion)).at(-1),
      stars = [champion, challenger];
    // Two more from one division for the second title: the weekly main event, if it has nobody from above.
    const rested = (ids) => ids.length === 2 && !ids.some((id) => stars.includes(id)),
      free = roster
        .map((ids) => ids.filter((id) => !stars.includes(id)))
        .sort((a, b) => b.length - a.length)[0],
      [holder, hopeful] = rested(weekly.main.flat()) ? weekly.main.flat() : free;
    const rest = roster.flat().filter((id) => ![...stars, holder, hopeful].includes(id));
    // Whose place in the founders' eight each of the first eight takes.
    const places = [
      "L. Cross",
      "Victor Kane",
      "Raven Blade",
      "J. Strike",
      "Kayla Stone",
      "Brick Atlas",
      "Mara Voltage",
      "Nova Vale",
    ];
    const line = (i) =>
      State.DEFAULT_ROSTER.find((w) => w.name === places[i]) ?? {
        popularity: 44 - i,
        morale: 74,
        fatigue: 10,
        momentum: 44,
        notes: ["Here to learn, and in no hurry."],
      };
    const belts = [title, `${short} Breakout Championship`, `${short} Tag Team Championship`];
    const notes = [
      `Holds the ${title}.`,
      `Wants the ${title}.`,
      `Holds the ${belts[1]}.`,
      `Wants the ${belts[1]}.`,
    ];
    const order = [champion, challenger, holder, hopeful, ...rest];
    // Pairs from the same division who hold nothing else, by surname.
    const surname = (id) => name(id).split(" ").at(-1);
    const teams = [];
    for (const ids of roster.map((d) => d.filter((id) => id !== champion && id !== holder)))
      for (let i = 0; i + 1 < ids.length; i += 2)
        teams.push({
          id: "team:" + ids[i].toLowerCase(),
          name: `${surname(ids[i])} and ${surname(ids[i + 1])}`,
          members: [ids[i], ids[i + 1]],
        });
    const names = [title, ...belts.slice(1)],
      holders = [name(champion), name(holder), teams[0].name];
    // Companies nearby first, then the ones known everywhere.
    const near = Object.keys(promotions)
        .filter((c) => region(c) === region(country))
        .slice(0, 3),
      codes = [...new Set([...near, ...WORLDWIDE, "CA"])].filter((c) => c !== country).slice(0, RIVALS);
    const pool = [];
    for (let n = 209; n <= 1000; n++)
      pool.push([window.RingmasterSim.seededValue(`${seed}/pool/${n}`, 0, 99999), n]);
    pool.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const rivals = codes.map((code, i) => {
      const own = promotions[code].roster.flat(),
        more = RIVAL_ROSTER - own.length;
      return {
        name: brand(code).name,
        roster: [...own, ...pool.slice(i * more, (i + 1) * more).map(([, n]) => idAt(n))],
      };
    });
    return {
      house: {
        country,
        colours: [...colours],
        shows: Object.fromEntries(
          shows.map(({ kind, name, arena, colours: own }) => [
            kind,
            { name, arena, ...(own ? { colours: [...own] } : {}) },
          ]),
        ),
        regulars: [holder, hopeful, rest[0], champion, challenger].map(name),
        rivals,
        equipment: [...OWNED[promotions[country].size]],
      },
      roster: order.map((id, i) => {
        const { popularity, morale, fatigue, momentum, notes: usual } = line(i),
          { style, secondary } = people.get(id);
        return {
          ...{ id, castingId: id, name: name(id), role: style, secondaryStyle: secondary },
          ...{ popularity, morale, fatigue, momentum, notes: notes[i] ? [notes[i]] : [...usual] },
        };
      }),
      titles: State.defaultTitles.map((t, i) => ({ ...t, name: names[i], champion: holders[i] })),
      stories: State.defaultStories.map((s, i) => ({
        ...s,
        name: i ? `${surname(hopeful)} chases ${surname(holder)}` : `The road to ${finale.name}`,
        participants: i
          ? `${name(holder)} vs. ${name(hopeful)}`
          : `${name(champion)} vs. ${name(challenger)}`,
        linkedTitleName: names[i],
        notes: i ? s.notes : [finale.line],
      })),
      teams,
    };
  }

  window.RingmasterShows = Object.freeze({
    KINDS,
    TIERS,
    SIZES,
    equipment,
    promotions,
    all: Object.freeze(Object.values(promotions).flatMap((p) => p.shows)),
    find: (id) =>
      Object.values(promotions)
        .flatMap((p) => p.shows)
        .find((s) => s.id === id) ?? null,
    undercard,
    night,
    career,
  });
})();
