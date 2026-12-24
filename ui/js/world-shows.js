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
  // The ordinary building of each size: seats, and what one costs.
  const HOUSE = Object.freeze({
    school: [250, 12],
    hall: [600, 20],
    fieldhouse: [1200, 20],
    theatre: [2500, 20],
    arena: [5000, 35],
    stadium: [20000, 30],
  });
  // What the television pays for a weekly show and for a special event, how much
  // of the building fills up, and the fireworks each kind of show has the money
  // for (FIREWORKS in arena-layout.js). A local company has no television, and
  // fires nothing at all on an ordinary night.
  const MEANS = Object.freeze({
    national: { tv: [40000, 60000], fill: 0.95, weekly: "big", first: "full", second: "full", finale: "sky" },
    touring: { tv: [5000, 12000], fill: 0.85, weekly: "small", first: "big", second: "big", finale: "full" },
    local: { tv: [0, 0], fill: 0.75, weekly: "none", first: "small", second: "small", finale: "big" },
  });
  // The share of a night's takings that goes on how it looks. The rest pays the
  // building, the wrestlers and the crew. The finale is what a company saves for.
  const SHARE = Object.freeze({ weekly: 0.15, first: 0.2, second: 0.2, finale: 0.3 });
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
  const show = (kind, name, tier, hall, stage, { colours, ...look }, ringside, main, line, format) => ({
    kind,
    name,
    tier,
    ...(colours ? { colours } : {}),
    arena: { stage, ...look, ringside, halls: { [tier]: hall } },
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
          "header",
          { floor: "screen", beams: "ramp" },
          3.6,
          [[41], [168]],
          "Kestrel West kicks first and talks later. Garnet Beacon prefers it the other way round.",
        ),
        show(
          "first",
          "Hit List",
          "arena",
          "modern",
          "targets",
          { colours: ["#d7262b", "#f3ead6"] },
          3.4,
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
          "glassjaw",
          { colours: ["#58c4dc", "#e23b4e"] },
          4,
          [[41], [150]],
          "Neve Lantern has thrown everyone else on the roster. Garnet Beacon is next.",
        ),
        show(
          "finale",
          "No Safe Harbor",
          "stadium",
          "bowl",
          "lighthouse",
          { colours: ["#1d86b8", "#ffc845"] },
          4.2,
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
          "ovals",
          { floor: "lit", beams: "ramp", moves: "sweep" },
          3.6,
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
          "blackice",
          { colours: ["#5fb4ff", "#c9d3e0"] },
          3.2,
          [[79], [63]],
          "The winner goes to the finale to challenge for the DWL Championship.",
        ),
        show(
          "second",
          "Cold Front",
          "arena",
          "octagon",
          "snowflake",
          { colours: ["#a9dcff", "#2f6fe0"] },
          3.6,
          [[15], [90]],
          "Iona Thatch has a hold for everything. Nyx Sundown has never been held for long.",
        ),
        show(
          "finale",
          "Icebreaker",
          "arena",
          "garden",
          "shipsbow",
          { colours: ["#7fd8f0", "#e2483a"] },
          4.4,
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
          "split",
          { floor: "squares", beams: "ramp", moves: "cross" },
          3,
          [[36], [49]],
          "Lux Kite works above the ropes. Indigo Pike waits underneath.",
        ),
        show(
          "first",
          "Noche de Rivales",
          "arena",
          "garden",
          "masks",
          { colours: ["#e0245e", "#12b5a5"] },
          3.6,
          [[51], [176]],
          "Two high flyers who learned from the same teacher and agree on nothing else.",
        ),
        show(
          "second",
          "Erupción",
          "arena",
          "modern",
          "volcano",
          { colours: ["#ff5a1f", "#ffc233"] },
          3.8,
          [[161], [117]],
          "Three draws in a row. This time the door is locked.",
          "Cage Match",
        ),
        show(
          "finale",
          "Sol de Medianoche",
          "stadium",
          "bowl",
          "eclipse",
          { colours: ["#ff9d1f", "#7a2bd1"] },
          4.2,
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
          "quarters",
          { ramp: "level", beams: "ramp", moves: "wave" },
          3,
          [[122], [124]],
          "Cairo Crest is quicker. Merritt Rush only needs to be right once.",
        ),
        show(
          "first",
          "Queda Livre",
          "arena",
          "garden",
          "parachutes",
          { colours: ["#ff7a1a", "#2aa7ff"] },
          3.6,
          [[134], [50]],
          "Calla Spindle comes off the top rope. Fenn Sayer has been studying how to catch her.",
        ),
        show(
          "second",
          "Acerto de Contas",
          "arena",
          "modern",
          "scales",
          { colours: ["#0f8f5a", "#e6c25a"] },
          3.8,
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
          "shockwave",
          { colours: ["#00c8f5", "#ff2fa8"] },
          4.4,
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
          "letters",
          { floor: "matting", beams: "off" },
          3.4,
          [[105], [103]],
          "A technician’s match, for people who bring their own notebook.",
        ),
        show(
          "first",
          "Viento Blanco",
          "hall",
          "timber",
          "whitewind",
          { colours: ["#cfe9f5", "#4a90c2"] },
          3.6,
          [[67], [187]],
          "Echo Rook has not let go of a leg all month. Silas Yarrow would like his back.",
        ),
        show(
          "second",
          "Sin Rendición",
          "fieldhouse",
          "armoury",
          "raisedfist",
          { colours: ["#e0322e", "#f2c14e"] },
          3.4,
          [[78], [91]],
          "Quinn Brindle asked for this match. Orion Ridge asked for the wreckage.",
        ),
        show(
          "finale",
          "Bajo Cero",
          "theatre",
          "round",
          "thermometer",
          { colours: ["#2f9bff", "#dff2ff"] },
          4.4,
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
          3.4,
          [[165], [119]],
          "Tamsin Wire and Wren West settle an argument about a wristlock that began in March.",
        ),
        show(
          "first",
          "Last Orders",
          "arena",
          "garden",
          "tavern",
          { colours: ["#b5651d", "#f3e3b8"] },
          3.6,
          [[55], [178]],
          "Cobalt Gull has a counter for every kick. Hollis Beacon has brought some new ones.",
        ),
        show(
          "second",
          "Locked In",
          "arena",
          "modern",
          "padlock",
          { colours: ["#c9a227", "#7d8ea3"] },
          3.4,
          [[53], [191]],
          "Silas Brindle walked out on their team. Lux Harbor has asked for a cage and got one.",
          "Cage Match",
        ),
        show(
          "finale",
          "Time’s Up",
          "stadium",
          "stands",
          "clock",
          { colours: ["#c98a2b", "#8a2333"] },
          4,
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
          "revs",
          { beams: "ramp", moves: "sweep" },
          3.4,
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
          "anvil",
          { colours: ["#ff7a1a", "#8fa1b5"] },
          3.6,
          [[48], [156]],
          "Soren Lowry has the crowd. Vale Rafter has forty kilos of kettlebell and no interest in the crowd.",
        ),
        show(
          "second",
          "Schwerkraft",
          "arena",
          "octagon",
          "wreckingball",
          { colours: ["#7d5cff", "#ffb000"] },
          3.8,
          [[164], [171]],
          "Jasper Tide throws people. Maven Emberlock is hard to pick up.",
        ),
        show(
          "finale",
          "Feuertaufe",
          "stadium",
          "stands",
          "furnace",
          { colours: ["#ff4a12", "#ffa21f"] },
          4.2,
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
          3.4,
          [[69], [97]],
          "Mika Slate and Quinn Ledger under the chandeliers. Please mind the chandeliers.",
        ),
        show(
          "first",
          "Dernier Round",
          "arena",
          "garden",
          "corner",
          { colours: ["#d42a2a", "#2b56c6"] },
          3.8,
          [[107], [76]],
          "Wren Latch wrote a song about this match. Cobalt Breakwater has asked for it to be stopped.",
        ),
        show(
          "second",
          "Rideau Rouge",
          "theatre",
          "opera",
          "curtain",
          { colours: ["#b3122b", "#e0ae45"] },
          3.6,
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
          "giants",
          { colours: ["#3c5bd6", "#c8a45a"] },
          4.4,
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
          3.4,
          [[196], [89]],
          "Perry Fairwind and Garnet Blackmere, both in the air more often than not.",
        ),
        show(
          "first",
          "Cuenta Atrás",
          "theatre",
          "round",
          "countdown",
          { colours: ["#ff3b30", "#ffd60a"] },
          3.6,
          [[110], [197]],
          "Cairo Cinder says Ellis Warden copied his entrance. Ellis Warden says it was better.",
        ),
        show(
          "second",
          "Última Apuesta",
          "theatre",
          "ballroom",
          "cards",
          { colours: ["#d11f3a", "#0f8a4b"] },
          3.6,
          [[137], [94]],
          "Niko Sterling is betting on the first minute. Cedar Beacon is betting on the tenth.",
        ),
        show(
          "finale",
          "Todo Arde",
          "arena",
          "garden",
          "matches",
          { colours: ["#ff5a00", "#ffb400"] },
          4.2,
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
          3.4,
          [[172], [146]],
          "Verity Gull wants a slow match. Sol Talon has somewhere to be.",
        ),
        show(
          "first",
          "Resa dei Conti",
          "hall",
          "timber",
          "swords",
          { colours: ["#b3202f", "#24407a"] },
          3.6,
          [[40], [192]],
          "The winner meets the champion. Hale Hightower has bought a new coat for it.",
        ),
        show(
          "second",
          "Carnevale di Botte",
          "fieldhouse",
          "brick",
          "carnival",
          { colours: ["#a02bd1", "#12a89d"] },
          4,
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
          "crown",
          { colours: ["#6b2fb3", "#ffd35a"] },
          4.2,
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
          "tunnels",
          { ramp: "runway", floor: "matting", beams: "ramp", moves: "still" },
          3.2,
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
          "taiko",
          { colours: ["#d4261f", "#ffd23a"] },
          3.4,
          [[22], [181]],
          "Quinn Hart needs one arm. Calyx Ironwood does not plan to lend one.",
        ),
        show(
          "second",
          "Red Storm",
          "arena",
          "modern",
          "typhoon",
          { colours: ["#dd1f1f", "#f2e6d8"] },
          3.4,
          [[118], [195]],
          "Kestrel Brindle and Niko Yarrow hit equally hard. The winner challenges for the title.",
        ),
        show(
          "finale",
          "Final Bell",
          "stadium",
          "dome",
          "bell",
          { colours: ["#d8a02f", "#b3261e"] },
          4,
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
          3.4,
          [[129], [54]],
          "Nyx Gannet and Monroe Frost have fought six times. The score depends on who you ask.",
        ),
        show(
          "first",
          "Blue Fire",
          "theatre",
          "round",
          "bluefire",
          { colours: ["#1e6bff", "#35d0ff"] },
          3.4,
          [[65], [177]],
          "Two flyers, one ladder of rankings and no speed limit.",
        ),
        show(
          "second",
          "Neon Tiger",
          "arena",
          "garden",
          "neontiger",
          { colours: ["#ff8a1f", "#ff2fa0"] },
          3.6,
          [[16], [52]],
          "Bellamy Quill has booked a band. Merritt Ridge has booked an ambulance.",
        ),
        show(
          "finale",
          "Night of the Goblin",
          "arena",
          "modern",
          "goblin",
          { colours: ["#4fbf3a", "#ff8a1f"] },
          4.4,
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
          3.4,
          [[183], [98]],
          "Hollis Ledger likes to fly. Cobalt Pryor likes to move out of the way.",
        ),
        show(
          "first",
          "Jade Rush",
          "theatre",
          "ballroom",
          "jade",
          { colours: ["#1fae7a", "#f0d48a"] },
          3.6,
          [[38], [75]],
          "Kit Rook has the speed. Silas Fretwork only needs an ankle.",
        ),
        show(
          "second",
          "Dragon Night",
          "arena",
          "octagon",
          "dragon",
          { colours: ["#3a54d6", "#f2a81d"] },
          3.6,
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
          "lanterns",
          { colours: ["#e0261b", "#f2b632"] },
          4.4,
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
          "pixels",
          { ramp: "level", floor: "matting", beams: "ramp", moves: "circle" },
          3,
          [[95], [163]],
          "Tamsin Rush wants a tap. Corin Finch wants a standing ovation first.",
        ),
        show(
          "first",
          "Drums of War",
          "arena",
          "garden",
          "wardrums",
          { colours: ["#c2451e", "#f2b21b"] },
          3.8,
          [[30], [132]],
          "Orion Sundown has finished every match with the same hold. Zora Spindle has bought elbow pads.",
        ),
        show(
          "second",
          "Hard Rain",
          "arena",
          "modern",
          "hardrain",
          { colours: ["#2f86d6", "#93a2b8"] },
          3.6,
          [[70], [166]],
          "Two powerhouses. The ring crew have asked for overtime.",
        ),
        show(
          "finale",
          "Thunder Season",
          "stadium",
          "bowl",
          "elephant",
          { colours: ["#7b3fd0", "#ffd23a"] },
          4.4,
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
          3.6,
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
          "craneyard",
          // The crane takes most of the money, so there are fewer fireworks.
          { colours: ["#c65a1e", "#f2c21a"], fireworks: "small" },
          3.4,
          [[101], [47]],
          "Lux Keel built the cage himself. Soren Gannet has checked the bolts.",
          "Cage Match",
        ),
        show(
          "second",
          "Big Sky Showdown",
          "arena",
          "octagon",
          "windpump",
          { colours: ["#ff8a2a", "#ffd36a"] },
          3.8,
          [[18], [59]],
          "Zora Cinder has the reach and the height. Wren Ironwood has twenty years of knowing what to do about it.",
        ),
        show(
          "finale",
          "Scorched Earth",
          "arena",
          "modern",
          "scorched",
          { colours: ["#d93a12", "#ffb14a"] },
          4.4,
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
          { floor: "boards" },
          3,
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
          "goalposts",
          { colours: ["#2e9e4f", "#f4f1e4"] },
          3.6,
          [[24], [86]],
          "Quinn Emberlock and Wren Rush can both do everything. One of them has to do it first.",
        ),
        show(
          "second",
          "After Dark",
          "hall",
          "bingo",
          "owl",
          { colours: ["#6a5be0", "#f1e7c4"] },
          3.6,
          [[88], [71]],
          "Fenn Breakwater asked for the lights to be turned up. Kestrel Tracer asked for them to stay low.",
        ),
        show(
          "finale",
          "Fault Line",
          "fieldhouse",
          "brick",
          "faultline",
          { colours: ["#ff7a1f", "#6fa8c0"] },
          4.2,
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
          3.4,
          [[167], [56]],
          "Lux Lantern and Juno Dovetail share a gym, a trainer and a grudge.",
        ),
        show(
          "first",
          "Strike Gold",
          "fieldhouse",
          "brick",
          "goldmine",
          { colours: ["#f0b429", "#a0632b"] },
          3.8,
          [[162], [153]],
          "Arden Oriel has never been knocked down. Hollis Warden has a theory about that.",
        ),
        show(
          "second",
          "Hailstorm",
          "fieldhouse",
          "armoury",
          "hail",
          { colours: ["#8fc7ff", "#5a6fd0"] },
          3.4,
          [[80], [44]],
          "Whoever gets out first goes to the finale.",
          "Cage Match",
        ),
        show(
          "finale",
          "Lightning Strike",
          "theatre",
          "round",
          "bigbolt",
          { colours: ["#5a35d6", "#ffe14a"] },
          4.4,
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
          3.4,
          [[139], [193]],
          "Perry Sterling and Zora Hightower, move for move, until one of them runs out.",
        ),
        show(
          "first",
          "Sunstroke",
          "fieldhouse",
          "armoury",
          "hotsun",
          { colours: ["#ffab1a", "#ff5a1f"] },
          3.8,
          [[96], [200]],
          "Soren Forge swings. Shale Fairwind waits. It has worked for both of them so far.",
        ),
        show(
          "second",
          "Set in Stone",
          "fieldhouse",
          "brick",
          "tablets",
          { colours: ["#c2a36b", "#2f9c95"] },
          3.8,
          [[64], [109]],
          "Rowan Ridge has asked for no time limit. Blaise Kite has asked for a chair to sit on afterwards.",
        ),
        show(
          "finale",
          "Fall of the Pharaohs",
          "theatre",
          "opera",
          "pharaoh",
          { colours: ["#e0ae45", "#1d5fb0"] },
          4.4,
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
          { floor: "boards" },
          3.4,
          [[45], [120]],
          "Shale Dovetail has brought dancers. Lux Crowfoot plans to land on them.",
        ),
        show(
          "first",
          "Big Noise",
          "fieldhouse",
          "armoury",
          "loudhailer",
          { colours: ["#ff3d81", "#ffd21f"] },
          3.6,
          [[19], [185]],
          "Quinn Spindle and Soren Rook, on the longest ramp the building can hold. Leave time for the entrances.",
        ),
        show(
          "second",
          "Power Cut",
          "hall",
          "bingo",
          "powercut",
          { colours: ["#1f9fe0", "#ffd84a"] },
          3.6,
          [[169], [173]],
          "Mika Harbor and Wren Blackmere have broken two rings between them. This is the third.",
        ),
        show(
          "finale",
          "Crown of Lagos",
          "theatre",
          "ballroom",
          "beads",
          { colours: ["#1f57c9", "#ffc52e"] },
          4.4,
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
          3.6,
          [[84], [108]],
          "Fenn Latch has the crowd’s favourite move. Jasper Ridge has the crowd’s favourite jacket.",
        ),
        show(
          "first",
          "Falcon Strike",
          "arena",
          "modern",
          "falcon",
          { colours: ["#c8812e", "#f0dcb0"] },
          3.8,
          [[32], [133]],
          "Cedar Crest has one eye on the title. Rowan Hightower has both on Cedar Crest.",
        ),
        show(
          "second",
          "Vertigo",
          "arena",
          "octagon",
          "vertigo",
          { colours: ["#20c9c3", "#8a3fe0"] },
          3.6,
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
          "domes",
          { colours: ["#ffc233", "#ff7a2a"] },
          4.4,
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
              arena: { fireworks: MEANS[p.size][s.kind], ...s.arena, ring: p.ring },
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
  // country has a 20-foot ring with electronic aprons, posts and a barricade, and a
  // stage built of screens. One that tours a few states has an 18-foot ring and a
  // big screen, with printed covers on its posts and barricade, and painted scenery
  // round a centrepiece it hires for a big night. A local one has the 16-foot ring
  // everybody starts with, bare posts, steel rails and scenery made by hand.
  const WALL = ["stage-lamps", "main-screen"],
    RING = ["led-apron", "led-posts"];
  const OWNED = freeze({
    national: [...WALL, ...RING, "led-barricade", "led-scenery", "ring-20"],
    touring: [...WALL, "ring-18"],
    local: [],
  });
  // What it hires on top for a big night.
  const HIRED = freeze({
    national: {
      first: ["side-banners"],
      second: ["over-ring"],
      finale: ["side-banners", "over-ring", "fence"],
    },
    touring: {
      first: ["led-crest"],
      second: ["fence", "led-crest"],
      finale: [...RING, "side-banners", "fence", "led-crest"],
    },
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

  // What a ready-made show takes on the night, how much of it can go on the way it
  // looks, and what that is spent on. A weekly show's stage goes from town to town
  // in the truck; an event builds its own. Equipment the company owns is paid for.
  function budget(event) {
    const { kind, tier, country, arena } = event,
      { size } = promotions[country],
      { tv, fill } = MEANS[size],
      [seats, ticket] = HOUSE[tier],
      weekly = kind === "weekly",
      gate = Math.round((seats * fill * ticket) / 50) * 50,
      television = tv[weekly ? 0 : 1],
      gear = equipment(event);
    const look = window.RingmasterArenaLayout.bill(arena, tier, {
      built: weekly,
      screens: gear.includes("led-scenery"),
    });
    const hired = gear
      .filter((id) => !OWNED[size].includes(id))
      .map((id) => window.RingmasterState.PRODUCTION_MODULES[id])
      .map(({ id, name, hire }) => ({ id, name, cost: hire }));
    const items = [...look.items.map(({ id, name, cost }) => ({ id, name, cost })), ...hired],
      takings = gate + television;
    return {
      gate,
      television,
      takings,
      budget: Math.round((takings * SHARE[kind]) / 50) * 50,
      items,
      spent: items.reduce((sum, { cost }) => sum + cost, 0),
    };
  }

  // What a ready-made company sells at ringside, and to whom. A big one has large
  // brands all round the ring, but leaves the middle of the mat bare until a
  // special event. A local one has a neighbour's banner on its rails.
  const SOLD = freeze({
    national: {
      weekly: ["corners", "barricade", "posts", "replay"],
      first: ["mat", "corners", "barricade", "posts", "replay"],
      second: ["mat", "corners", "barricade", "posts", "replay"],
      finale: ["mat", "corners", "barricade", "posts", "pads", "replay"],
    },
    touring: {
      weekly: ["barricade", "pads"],
      first: ["corners", "barricade", "pads"],
      second: ["mat", "barricade", "pads", "replay"],
      finale: ["mat", "corners", "barricade", "posts", "pads", "replay"],
    },
    local: {
      weekly: ["barricade"],
      first: ["barricade"],
      second: ["barricade", "pads"],
      finale: ["barricade", "pads"],
    },
  });
  const SPENDERS = freeze({ national: [2, 3], touring: [1, 2], local: [1] });
  // Sides of the ring sold at each company's shows, numbered as in RingmasterSponsors.
  // The rest say whose show it is.
  const APRONS = freeze({
    national: { weekly: [2], first: [2, 4], second: [2, 4], finale: [1, 2, 4] },
    touring: { weekly: [], first: [2], second: [2], finale: [2, 4] },
    local: {},
  });
  // Everybody who pays to be at a ready-made show: { ringside: { place: brand },
  // presenter, apron: { side: brand } }. A company keeps its partners all season. The middle of the mat
  // and the main event are sold for one night.
  function sponsors(event) {
    const { SPONSORS } = window.RingmasterSponsors,
      { country, kind, format } = event,
      { size } = promotions[country],
      pool = SPONSORS.filter((s) => SPENDERS[size].includes(s.tier)),
      rough = /cage|street|ladder|hardcore/i.test(format ?? ""),
      taken = new Set();
    const pick = (seed, list) => {
      const free = list.filter((s) => !taken.has(s)),
        one = free[Math.floor((window.RingmasterSim.roll(seed) * free.length) / 100)];
      taken.add(one);
      return one;
    };
    const season = SOLD[size].finale.filter((place) => place !== "mat"),
      partners = Object.fromEntries(season.map((place) => [place, pick(`${country}/${place}`, pool)]));
    const best = Math.max(...SPENDERS[size]);
    const ringside = Object.fromEntries(
      SOLD[size][kind].map((place) => [
        place,
        partners[place] ??
          pick(
            `${event.id}/${place}`,
            pool.filter((s) => s.tier === best),
          ),
      ]),
    );
    // A family brand keeps its name off a cage.
    const presenter =
      size === "national" || (size === "touring" && kind !== "weekly") || kind === "finale"
        ? pick(
            `${event.id}/presents`,
            pool.filter((s) => !(rough && s.family)),
          )
        : null;
    // Chosen after everybody else, so nobody else's deal depends on it.
    const apron = Object.fromEntries(
      (APRONS[size][kind] ?? []).map((side) => [side, pick(`${event.id}/apron-${side}`, pool)]),
    );
    return { ringside, presenter, apron };
  }

  // Matches with their winners, the way a career's booked card has them. `matches`
  // are { main, format } and anything else to write on the segment, with the main
  // event last. `side` says who wins. Without it that is a seeded roll. `least`
  // is how good the worst of the wrestlers may be, out of 100, and `context` goes
  // to the fight itself. `people` is the directory's Map of wrestlers by ID.
  function fights(matches, { id: night, week, tier, weekly, least, context = {} }, people) {
    return matches.map(({ main, format, side: sure, ...more }, i) => {
      const last = i === matches.length - 1,
        seed = `${night}/${i}`,
        side = sure ?? window.RingmasterSim.seededValue(seed, 0, 1),
        ids = main.flat(),
        name = (id) => people.get(id)?.name ?? id,
        winner = main[side].at(-1),
        roll = (id, what) => window.RingmasterSim.roll(`${seed}/${id}/${what}`) / 99,
        startFatigue = ids.map((id) => window.RingmasterSim.seededValue(`${seed}/${id}`, 8, 34));
      // How good each of them is and how they come into it, so they fight it out
      // the way a career match does.
      const workers = ids.map((id, n) => ({
        style: people.get(id)?.style ?? "",
        technique: least + Math.round(30 * roll(id, "technique")),
        momentum: 40 + Math.round(45 * roll(id, "momentum")),
        fatigue: startFatigue[n],
        morale: 50 + Math.round(40 * roll(id, "morale")),
      }));
      return {
        type: "Match",
        name: last ? "Main event" : i ? "Second match" : "Opening match",
        matchType: format ?? (main[0].length > 1 ? "Tag Team Match" : "Singles Match"),
        eventFormat: weekly ? "Weekly show" : "Pay-per-view",
        participants: main.map((team) => team.map(name).join(" & ")).join(" vs. "),
        participantIds: ids,
        roles: ids.map((id) => people.get(id)?.style ?? ""),
        startFatigue,
        matchContext: { version: 1, week, workers, moves: 6, ...context },
        winner: name(winner),
        winnerId: winner,
        finish: window.RingmasterSim.seededValue(seed + "/how", 0, 3) ? "Clean Pinfall" : "Submission",
        mins: last ? 18 : 8 + 3 * i,
        venueTier: tier,
        ...more,
      };
    });
  }

  // The whole night as a finished card: two matches and the main event. Whoever
  // is in the season finale wins on the way there. None of it reads or writes a
  // career.
  function night(event, people) {
    const { roster, shows, champion, title, colours, size } = promotions[event.country],
      { name: promotion } = RingmasterWorld.promotions.find((p) => p.country === event.country),
      { ringside, presenter, apron } = sponsors(event),
      finalists = shows.at(-1).main.flat();
    const week = 1 + shows.indexOf(event);
    const ahead = ({ main }) => {
      const side = main.findIndex((ids) => ids.some((id) => finalists.includes(id)));
      return event.kind === "finale" || side < 0 ? undefined : side;
    };
    const { main, format, forTitle } = event;
    // On a ring with screens, a name to the left of the camera stands still. The others run along.
    const gear = equipment(event),
      screens = gear.includes("led-apron"),
      made = { 1: "scroll", 2: "scroll", 3: "scroll", 4: apron[4] ? "still" : "scroll" };
    const matches = [
      ...undercard(event).map((main) => ({ main })),
      {
        main,
        format,
        ...(presenter ? { sponsorId: presenter.id } : {}),
        ...(forTitle
          ? {
              titleMatch: true,
              titleName: title,
              titleChampionBefore: people.get(champion)?.name ?? champion,
            }
          : {}),
      },
    ].map((match) => ({ ...match, side: ahead(match) }));
    // The bigger the company, the better the hands.
    const card = fights(
      matches,
      {
        id: event.id,
        week,
        tier: event.tier,
        weekly: event.kind === "weekly",
        least: { national: 62, touring: 54, local: 44 }[size],
      },
      people,
    );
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
        arena: {
          ...window.RingmasterArenaLayout.complete(event.arena, event.tier),
          ...(screens ? { apron: made } : {}),
        },
        refereeName: "Default Referee",
        sponsors: ringside,
        ...(Object.keys(apron).length ? { apron } : {}),
        // On electronic posts the brand has the two at the front, and the two behind follow the show.
        ...(gear.includes("led-posts") && ringside.posts
          ? { posts: { 2: ringside.posts, 3: ringside.posts } }
          : {}),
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
    budget,
    sponsors,
    promotions,
    all: Object.freeze(Object.values(promotions).flatMap((p) => p.shows)),
    find: (id) =>
      Object.values(promotions)
        .flatMap((p) => p.shows)
        .find((s) => s.id === id) ?? null,
    undercard,
    fights,
    night,
    career,
  });
})();
