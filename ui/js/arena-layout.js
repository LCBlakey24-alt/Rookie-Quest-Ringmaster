/*
  How a promotion sets up a hall: what it chose for a date, and the usual
  set-up of each room where it chose nothing. The choice is part of a date's
  plan in the calendar and is saved with the show, so an old show replays in the
  hall it was held in. It changes what 3D matches look like, never a result, a
  gate or a bill.

  The 3D side draws these from hall-plan.mjs, ringside-rooms.mjs and
  stage-plan.mjs, which have the same lists.
*/
(function () {
  const option = (id, name, note) => Object.freeze({ id, name, note });
  const BARRICADES = Object.freeze([
    option("square", "Rounded square", "Follows the ring, with four rounded corners"),
    option("circle", "Circle", "An even ring of fans, the same distance away all round"),
    option("hexagon", "Hexagon", "Six straight sides, close in at two corners"),
  ]);
  // Metres from the edge of the ring to the barricade.
  const SPACE = Object.freeze({ least: 2.8, most: 5, usual: 3.6, step: 0.1 });
  // The buildings to choose from in each size of venue. The first is the usual
  // one. They are kinds of building, not real places.
  const HALLS = Object.freeze({
    school: Object.freeze([option("gym", "School gym", "Bar joists and a steel deck over a wooden court")]),
    hall: Object.freeze([
      option("timber", "Timber hall", "Boards, beams and strings of lamps"),
      option("bingo", "Bingo hall", "A low tiled ceiling, tube lights and painted sheets"),
    ]),
    fieldhouse: Object.freeze([
      option("brick", "Brick fieldhouse", "Red trusses, roof lights and pennants"),
      option("armoury", "Vaulted armoury", "One great arched roof on steel ribs"),
    ]),
    theatre: Object.freeze([
      option("opera", "Opera house", "Red curtains under a painted dome"),
      option("round", "Round concert hall", "Lit arches and a fluted dome hung with discs"),
      option("ballroom", "Grand ballroom", "Coffers, tall mirrors and six chandeliers"),
    ]),
    arena: Object.freeze([
      option("modern", "Modern arena", "A scoreboard over the ring and halos of light"),
      option("garden", "Round garden", "A glowing ceiling slung on cables"),
      option("octagon", "Timber-roofed hall", "Eight slopes of boards up to a lantern"),
    ]),
    stadium: Object.freeze([
      option("bowl", "Open-air bowl", "Two tiers all the way round, under a dusk sky"),
      option("dome", "White dome", "The same bowl under a roof of white cloth"),
      option("stands", "Football ground", "Four separate stands and a pylon in each corner"),
    ]),
  });
  // The ropes, the pads and the posts, in the show's own colours, and the mat
  // that goes with them until one is chosen. ring-looks.mjs draws it all.
  const RINGS = Object.freeze([
    option("house", "Usual ring", "A cream rope between two in the show's colour, navy pads"),
    option("tricolour", "Tricolour", "Three ropes and three pads in three colours"),
    option("sun", "Red and cream", "One rope in the show's colour between two in cream, black posts"),
    option("velvet", "Velvet", "Pads in the show's colour and every rope in the second"),
    option("steel", "Steelworks", "Steel ropes and bare metal posts"),
    option("festival", "Festival", "Ropes and pads take the two colours in turn"),
    option("tide", "Tide", "Both colours, with white posts"),
    option("frost", "Frost", "Cream ropes, dark pads and white posts"),
    option("sash", "Sashes", "A cream rope between two in the show's colour, pads in the second"),
    option("halves", "Three bands", "The second colour, cream, then the first"),
    option("night", "Night club", "Black pads and posts with ropes in both colours"),
    option("lattice", "Lattice", "Every rope and post in the second colour"),
    option("earth", "Hemp and timber", "Ropes of plain hemp and brown posts"),
    option("linen", "Black and bright", "Black posts and pads with both colours on the ropes"),
    option("blackout", "Blackout", "Black ropes, with one in the show's colour"),
    option("chequers", "Two by two", "Ropes and pads in opposite colours"),
    option("stripes", "Stripes", "Cream between two of the show's colour, on ropes and pads"),
    option("champion", "Championship", "Black posts and three gold ropes"),
  ]);
  // The mat is always plain: one of three cloths, with a line or a border round
  // the edge and, for a company that has one, its logo in the middle.
  const MATS = Object.freeze([
    option("blue", "Faded blue", "A light, washed-out blue"),
    option("black", "Faded black", "Charcoal, worn a little grey"),
    option("white", "Greyish white", "Off-white cloth"),
  ]);
  const EDGES = Object.freeze([
    option("plain", "Plain", "Nothing but the seam"),
    option("line", "One line", "One line all the way round in the show's colour"),
    option("lines", "Two lines", "Two lines, one in each of the show's colours"),
    option("border", "Border", "A broad border in the show's colour"),
    option("corners", "Corners", "Each corner in the show's colours"),
  ]);
  // What stands at the end of the walk. Each ready-made stage comes with its own
  // ramp, floor and lights, and any of those can be changed. All of them are our
  // own designs.
  const stage = (id, name, note, ramp, floor, parts, more = {}) =>
    Object.freeze({ id, name, note, ramp, floor, parts: Object.freeze(parts), ...more });
  const STAGES = Object.freeze([
    stage("house", "The building's own", "The stage that goes with the building", "slope", "house", {}),
    stage(
      "chevrons",
      "Chevrons",
      "Lit arrowheads one behind another, pointing in at the door",
      "slope",
      "squares",
      {},
      { beams: "both", moves: "wave" },
    ),
    stage(
      "skyline",
      "Skyline",
      "Towers of screens that grow out from the door, with beams on top",
      "slope",
      "screen",
      {},
      { beams: "sky", moves: "fan" },
    ),
    stage(
      "sunburst",
      "Sunburst",
      "Frames spread like the rays of the sun, with a screen on each",
      "runway",
      "squares",
      {},
      { beams: "sky", moves: "fan" },
    ),
    stage(
      "checks",
      "Checkerboard",
      "A wall of squares, screens in half and moving lights in the rest",
      "slope",
      "screen",
      {},
      { beams: "ramp", moves: "cross" },
    ),
    stage(
      "wave",
      "Wave of light",
      "Rows of light tubes whose ends draw a wave across the stage",
      "slope",
      "lit",
      {},
      { beams: "both", moves: "wave" },
    ),
    stage(
      "frames",
      "Frames in frames",
      "Square frames one inside another, each nearer than the last",
      "slope",
      "steel",
      {},
      { beams: "ramp", moves: "nod" },
    ),
    stage(
      "honeycomb",
      "Honeycomb",
      "Six-sided cells packed with screens and lights",
      "slope",
      "squares",
      {},
      { beams: "ramp", moves: "circle" },
    ),
    stage(
      "circles",
      "Circles",
      "Round frames of every size, with rings of light in them",
      "runway",
      "lit",
      {},
      { beams: "sky", moves: "circle" },
    ),
    stage(
      "lines",
      "Long lines",
      "Long screens stacked like lines of writing, each pushed along",
      "slope",
      "steel",
      {},
      { beams: "both", moves: "sweep" },
    ),
    stage(
      "slant",
      "On the slant",
      "Tall screens and light tubes that all lean the same way",
      "slope",
      "steel",
      {},
      { beams: "sky", moves: "cross" },
    ),
    stage(
      "diamonds",
      "Diamonds",
      "Screens turned on their corners, on crossed frames",
      "slope",
      "screen",
      {},
      { beams: "ramp", moves: "follow" },
    ),
    stage(
      "tunnel",
      "Light tunnel",
      "Ribs of light opening out from the door, under a sunburst",
      "slope",
      "lit",
      {
        tubes: "ramp",
      },
    ),
    stage(
      "gantry",
      "Steel gantry",
      "Scaffold towers, racks of lamps and gates over the ramp",
      "slope",
      "steel",
      {
        lamps: "overhead",
        struts: "ramp",
      },
    ),
    stage("curve", "Curved wall", "One great wall of screens wrapped round the door", "slope", "lit", {
      screens: "ramp",
    }),
    stage("towers", "Twin towers", "Two lit towers, a gate of lamps and fans of lasers", "slope", "steel", {
      lasers: "stage",
      lamps: "ramp",
    }),
    stage("castle", "Castle", "Stone walls, round towers, a raised portcullis and fire", "slope", "boards", {
      fire: "all",
    }),
    stage("city", "Neon street", "A street at night, with shop fronts and neon signs", "level", "matting", {
      lamps: "stage",
    }),
    stage("casino", "High rollers", "Turning wheels, giant cards and rows of bulbs", "slope", "carpet", {
      lamps: "ramp",
    }),
    stage(
      "coliseum",
      "Coliseum",
      "Two storeys of arches, whole on one side and ruined on the other",
      "slope",
      "carpet",
      {
        fire: "ramp",
        lamps: "stage",
      },
    ),
    stage("galleon", "Galleon", "The side of a wooden ship, with a pier to the ring", "runway", "boards", {
      lamps: "ramp",
    }),
    stage("fair", "Fairground", "A big wheel, a helter-skelter and a striped tent", "level", "boards", {
      tubes: "ramp",
    }),
    stage("machine", "The machine", "Great gears that turn together, pipes and a furnace", "slope", "steel", {
      fire: "stage",
      lasers: "overhead",
    }),
    stage("scrapyard", "Scrapyard", "Stacked cars, rusty sheets and fires in the aisle", "level", "steel", {
      fire: "ramp",
    }),
    stage("crystal", "Crystal cave", "Shards of lit crystal over a glowing runway", "runway", "lit", {
      lasers: "stage",
    }),
    stage(
      "screens",
      "Hall of screens",
      "Columns of screens with one picture across them all",
      "runway",
      "lit",
      {
        screens: "ramp",
        lasers: "overhead",
      },
    ),
    stage(
      "concert",
      "Concert frame",
      "Four towers and a square of lighting frame, with video walls and speakers",
      "slope",
      "steel",
      {},
    ),
    stage(
      "catwalk",
      "Catwalk",
      "A long lit walk to the ring between raised blocks and hanging screens",
      "high",
      "lit",
      { lamps: "ramp" },
    ),
    stage("bow", "Curved frame", "A lighting frame that bows out over a curved, lit deck", "slope", "lit", {
      tubes: "ramp",
    }),
    stage("petals", "Petal steps", "Rounded steps of light under one broad row of lamps", "slope", "lit", {}),
    stage("whirl", "Whirlpools", "Small screens spiral out of two great round frames", "runway", "lit", {}),
    stage(
      "shatter",
      "Shattered screen",
      "The big screen has burst, and its pieces hang in the air",
      "slope",
      "lit",
      {},
    ),
    stage(
      "wreck",
      "Rig crash",
      "The lighting rig has come down, and everything still works",
      "level",
      "steel",
      {},
    ),
    stage(
      "upside",
      "Upside down",
      "Half of the stage hangs from the ceiling the wrong way up",
      "runway",
      "carpet",
      {},
    ),
    stage(
      "robots",
      "Giant robots",
      "Two robots made of screens and speakers guard the door",
      "slope",
      "steel",
      {},
    ),
    stage(
      "spider",
      "Metal spider",
      "A spider of lighting frame crouches over the big screen",
      "slope",
      "steel",
      {},
    ),
    stage(
      "serpent",
      "Steel serpent",
      "A great snake of lighting frame coils round the stage",
      "slope",
      "matting",
      {},
    ),
    // Laid out like the great television sets, in shapes of our own.
    stage(
      "revs",
      "Rev counter",
      "Bars of light fan out from the screen like a rev counter, with a car on each side",
      "slope",
      "steel",
      {},
      { beams: "both", moves: "fan" },
    ),
    stage(
      "header",
      "Sweeping header",
      "A great curved header over the whole stage, with chequered columns below it",
      "slope",
      "screen",
      {},
      { beams: "both", moves: "sweep" },
    ),
    stage(
      "ovals",
      "Ovals",
      "Tall ovals one inside another, with a great round screen beside them",
      "slope",
      "squares",
      {},
      { beams: "ramp", moves: "circle" },
    ),
    stage(
      "quarters",
      "Four turning screens",
      "Four tall screens on masts that turn slowly from side to side",
      "slope",
      "steel",
      {},
      { beams: "both", moves: "follow" },
    ),
    stage(
      "split",
      "Torn in two",
      "A wall torn down the middle that parts when an entrance begins",
      "slope",
      "screen",
      {},
      { beams: "sky", moves: "cross" },
    ),
    stage(
      "pixels",
      "Sixteen screens",
      "Small screens round the big one, all at different depths, that drift in and out",
      "slope",
      "squares",
      {},
      { beams: "ramp", moves: "wave" },
    ),
    stage(
      "tunnels",
      "Two tunnels",
      "A round tunnel of light at each side of the door, with tall boards behind",
      "slope",
      "lit",
      {},
      { beams: "both", moves: "circle" },
    ),
    stage(
      "letters",
      "Giant letters",
      "The company's initials as blocks as tall as a house, at both sides",
      "slope",
      "steel",
      {},
      { beams: "ramp", moves: "nod" },
    ),
    // One for each big event, with a giant emblem over the door.
    ...[
      [
        "targets",
        "Bullseye",
        "A giant bullseye over the door, with round targets on easels",
        "slope",
        "boards",
        "both",
        "cross",
      ],
      [
        "glassjaw",
        "Broken glass",
        "Splinters of plate glass round a jaw full of teeth",
        "slope",
        "lit",
        "sky",
        "nod",
      ],
      [
        "lighthouse",
        "Lighthouse",
        "A quay with red and white light towers over a moving sea",
        "runway",
        "boards",
        "sky",
        "circle",
      ],
      [
        "blackice",
        "Black crystal",
        "Clumps of black crystal with blue light inside",
        "slope",
        "lit",
        "ramp",
        "sweep",
      ],
      [
        "snowflake",
        "Snowflake",
        "Great flakes that turn slowly over drifts of snow",
        "slope",
        "lit",
        "sky",
        "wave",
      ],
      [
        "shipsbow",
        "Ship's bow",
        "A ship's bow breaking through floes of ice",
        "slope",
        "steel",
        "both",
        "sweep",
      ],
      [
        "masks",
        "Wrestling masks",
        "A huge mask, more in other colours, and strings of cut paper",
        "slope",
        "squares",
        "both",
        "circle",
      ],
      ["volcano", "Volcano", "Black cones with lava running down them", "slope", "matting", "ramp", "fan"],
      [
        "eclipse",
        "Sun and moon",
        "Suns and moons turning round an eclipse",
        "runway",
        "squares",
        "sky",
        "circle",
      ],
      [
        "parachutes",
        "Parachutes",
        "Canopies riding up and down with crates under them",
        "slope",
        "matting",
        "sky",
        "sweep",
      ],
      [
        "scales",
        "Scales",
        "Golden scales that tip slowly between marble columns",
        "slope",
        "carpet",
        "ramp",
        "nod",
      ],
      [
        "shockwave",
        "Shockwave",
        "Broken rings of light that turn against each other",
        "slope",
        "screen",
        "both",
        "wave",
      ],
      ["whitewind", "White wind", "Ribbons of wind curling over the snow", "slope", "lit", "off", "wave"],
      [
        "raisedfist",
        "Raised fist",
        "A fist over barricades of crates, with flags flying",
        "slope",
        "boards",
        "ramp",
        "cross",
      ],
      [
        "thermometer",
        "Below zero",
        "Glass thermometers that have dropped to nothing, and icicles",
        "slope",
        "lit",
        "sky",
        "nod",
      ],
      [
        "tavern",
        "Tavern",
        "A foaming mug over a bar with barrels, taps and bottles",
        "level",
        "boards",
        "ramp",
        "sweep",
      ],
      [
        "padlock",
        "Padlock",
        "A giant padlock, chains across steel bars and a vault wheel",
        "slope",
        "steel",
        "both",
        "cross",
      ],
      [
        "clock",
        "Clock",
        "A clock whose hands move, with its gears and pendulum in the open",
        "slope",
        "steel",
        "both",
        "circle",
      ],
      ["anvil", "Anvil", "A hammer on an anvil, crossed girders and sparks", "slope", "steel", "ramp", "nod"],
      [
        "wreckingball",
        "Wrecking ball",
        "A ball on a chain swinging at a brick wall",
        "slope",
        "steel",
        "both",
        "follow",
      ],
      ["furnace", "Furnace", "A bowl of fire between two brick furnaces", "slope", "steel", "both", "fan"],
      [
        "corner",
        "Boxer's corner",
        "A giant glove over a boxer's corner on each side",
        "slope",
        "carpet",
        "ramp",
        "cross",
      ],
      [
        "curtain",
        "Red curtain",
        "Velvet curtains tied back with gold over the footlights",
        "slope",
        "carpet",
        "ramp",
        "fan",
      ],
      [
        "giants",
        "Stone knights",
        "Knights of stone holding up the screens",
        "slope",
        "matting",
        "both",
        "sweep",
      ],
      [
        "countdown",
        "Countdown",
        "Three, two, one, with the clock wipe from an old film",
        "slope",
        "squares",
        "ramp",
        "follow",
      ],
      [
        "cards",
        "House of cards",
        "A house of cards, stacks of chips and a wheel",
        "slope",
        "carpet",
        "ramp",
        "circle",
      ],
      [
        "matches",
        "Matches",
        "Matches as tall as a house, some alight and some burnt out",
        "slope",
        "boards",
        "both",
        "nod",
      ],
      [
        "swords",
        "Swords and shields",
        "Swords driven into the rock between broken columns",
        "slope",
        "matting",
        "off",
        "cross",
      ],
      [
        "carnival",
        "Carnival masks",
        "A feathered mask, striped poles, balloons and flags",
        "level",
        "squares",
        "ramp",
        "circle",
      ],
      [
        "crown",
        "Royal crown",
        "A crown over gold columns and purple drapes",
        "slope",
        "carpet",
        "both",
        "fan",
      ],
      [
        "taiko",
        "Great drums",
        "Drums as tall as a wrestler on timber frames",
        "slope",
        "boards",
        "both",
        "nod",
      ],
      ["typhoon", "Typhoon", "Storms turning over a rising sea", "slope", "screen", "sky", "circle"],
      ["bell", "Great bells", "Bells swinging in timber frames", "runway", "boards", "both", "sweep"],
      [
        "bluefire",
        "Blue fire",
        "Walls of blue flame and small fires that hang in the air",
        "slope",
        "lit",
        "ramp",
        "wave",
      ],
      [
        "neontiger",
        "Neon tiger",
        "A tiger in neon, with stripes and claw marks of light",
        "slope",
        "squares",
        "both",
        "cross",
      ],
      [
        "goblin",
        "Goblin wood",
        "A goblin's face over bare trees and a bubbling pot",
        "slope",
        "matting",
        "sky",
        "circle",
      ],
      ["jade", "Jade discs", "Discs of jade rolling on the crest of a wave", "slope", "lit", "ramp", "wave"],
      ["dragon", "Dragon", "A dragon diving in and out of the clouds", "slope", "screen", "sky", "circle"],
      [
        "lanterns",
        "Red lanterns",
        "Lanterns swaying at every height between red posts",
        "runway",
        "carpet",
        "both",
        "sweep",
      ],
      [
        "wardrums",
        "War drums",
        "Rows of kettle drums, spears and burning bowls",
        "slope",
        "matting",
        "both",
        "nod",
      ],
      [
        "hardrain",
        "Hard rain",
        "Rain made of light falling from the clouds",
        "slope",
        "screen",
        "sky",
        "wave",
      ],
      [
        "elephant",
        "Elephant",
        "An elephant in a storm, with tusks as high as the screens",
        "slope",
        "carpet",
        "both",
        "fan",
      ],
      [
        "craneyard",
        "Crane and claw",
        "A crane's claw swinging over cars pressed into blocks",
        "level",
        "steel",
        "ramp",
        "follow",
      ],
      [
        "windpump",
        "Wind pumps",
        "Wind pumps turning in front of the setting sun",
        "slope",
        "boards",
        "sky",
        "sweep",
      ],
      [
        "scorched",
        "Burnt ground",
        "Cracked ground with fire under it, and dead trees",
        "slope",
        "matting",
        "both",
        "fan",
      ],
      [
        "goalposts",
        "Goalposts",
        "Rugby posts, floodlights and a turning ball",
        "level",
        "matting",
        "off",
        "cross",
      ],
      [
        "owl",
        "Night owls",
        "Owls watching from the trees under the moon",
        "slope",
        "boards",
        "off",
        "circle",
      ],
      ["faultline", "Fault line", "Rock split in two by a glowing crack", "slope", "matting", "ramp", "nod"],
      [
        "goldmine",
        "Gold mine",
        "The way into a mine, a loaded cart and gold in the rock",
        "level",
        "boards",
        "ramp",
        "sweep",
      ],
      ["hail", "Hailstorm", "Hailstones coming down on a tin roof", "slope", "steel", "sky", "cross"],
      [
        "bigbolt",
        "Lightning",
        "Giant bolts of lightning and the coils that drew them",
        "slope",
        "lit",
        "both",
        "wave",
      ],
      ["hotsun", "Desert sun", "A burning sun over palms and dunes", "slope", "matting", "ramp", "fan"],
      [
        "tablets",
        "Standing stones",
        "Tall stones cut with rings, spirals and hands",
        "slope",
        "matting",
        "ramp",
        "nod",
      ],
      [
        "pharaoh",
        "Pharaoh",
        "A cracked golden mask over pyramids and fallen columns",
        "slope",
        "carpet",
        "both",
        "sweep",
      ],
      [
        "loudhailer",
        "Loudhailer",
        "Walls of loudspeakers and bars that rise and fall",
        "slope",
        "squares",
        "ramp",
        "wave",
      ],
      [
        "powercut",
        "Power cut",
        "Pylons with their cables down and only a few bulbs lit",
        "slope",
        "steel",
        "off",
        "follow",
      ],
      [
        "beads",
        "Beaded crown",
        "A crown of beads over curtains of beads",
        "slope",
        "carpet",
        "both",
        "circle",
      ],
      [
        "falcon",
        "Falcon",
        "A falcon with its wings spread across the stage",
        "slope",
        "matting",
        "both",
        "sweep",
      ],
      [
        "vertigo",
        "Vertigo",
        "Leaning towers and spirals that never stop",
        "slope",
        "squares",
        "sky",
        "circle",
      ],
      [
        "domes",
        "Golden city",
        "Gold domes and pointed arches with lamps in them",
        "slope",
        "carpet",
        "both",
        "fan",
      ],
    ].map(([id, name, note, ramp, floor, beams, moves]) =>
      stage(id, name, note, ramp, floor, {}, { beams, moves, group: "event" }),
    ),
  ]);
  const RAMPS = Object.freeze([
    option("slope", "Sloping ramp", "Down from the stage to the ringside floor"),
    option("level", "Level aisle", "Along the floor between the fans"),
    option("runway", "Ring-high runway", "Straight to the ring apron, as high as the canvas"),
    option(
      "high",
      "Walkway over the crowd",
      "Flat above the fans, then down to the ring. For an arena or a stadium. Smaller buildings use the runway",
    ),
  ]);
  const FLOORS = Object.freeze([
    option("house", "The building's own", "Goes with the building"),
    option("steel", "Solid metal", "Steel tread plate"),
    option("screen", "Full video screen", "The show's video runs the whole length of it"),
    option("squares", "Lighting squares", "Each square fades up in its own colour, at its own time"),
    option("lit", "Lit floor", "Panels in the wrestler's colour"),
    option("carpet", "Red carpet", "With gold edges"),
    option("boards", "Wooden boards", "With strips of grip"),
    option("matting", "Rubber matting", "Dark interlocking mats"),
  ]);
  const PARTS = Object.freeze([
    option("tubes", "Light tubes", "Upright or hanging tubes of light"),
    option("lamps", "Lamps", "Soft beams that lean slowly"),
    option("lasers", "Lasers", "Fans of thin beams that sweep slowly"),
    option("fire", "Fire", "Bowls of flame"),
    option("screens", "Screens", "Extra screens in the wrestler's colour"),
    option("struts", "Struts", "Steel trusses and gates"),
  ]);
  const PLACES = Object.freeze([
    option("off", "None", ""),
    option("ramp", "Along the ramp", ""),
    option("stage", "On the stage", ""),
    option("overhead", "Overhead", ""),
    option("all", "Everywhere", ""),
  ]);
  // Moving lights down both sides of the ramp.
  const BEAMS = Object.freeze([
    option("off", "None", ""),
    option("ramp", "Shining on the ramp", "Pools of colour that move over the floor"),
    option("sky", "Up into the sky", "Long beams over the crowd"),
    option("both", "Ramp and sky, in turn", "Every other light points up"),
  ]);
  const MOVES = Object.freeze([
    option("sweep", "Side to side", ""),
    option("nod", "Up and down", ""),
    option("circle", "Round and round", ""),
    option("fan", "Opening and closing together", ""),
    option("cross", "Crossing over", ""),
    option("wave", "Running along the row", ""),
    option("follow", "Following the wrestler", ""),
    option("still", "Keeping still", ""),
  ]);
  const known = (list, id) => list.some((item) => item.id === id);
  const sizeOf = (hall) => Object.keys(HALLS).find((tier) => known(HALLS[tier], hall));

  // The parts of a saved choice that make sense. Anything else is left out.
  // One of the promotion's own stages, by the name stage-designs.js gave it.
  const ownStage = ({ stage, design }) =>
    stage === "custom" && typeof design === "string" && /^own-[0-9a-f]{16}$/.test(design);

  function clean(choice) {
    const out = {};
    if (!choice || typeof choice !== "object") return out;
    if (known(BARRICADES, choice.barricade)) out.barricade = choice.barricade;
    if (known(RINGS, choice.ring)) out.ring = choice.ring;
    if (known(MATS, choice.mat)) out.mat = choice.mat;
    if (known(EDGES, choice.edge)) out.edge = choice.edge;
    if (typeof choice.logo === "boolean") out.logo = choice.logo;
    if (typeof choice.ringside === "number" && Number.isFinite(choice.ringside))
      out.ringside = Math.round(Math.max(SPACE.least, Math.min(SPACE.most, choice.ringside)) * 10) / 10;
    // A building is chosen for its size of venue, so going back to a smaller one
    // finds the building last used there.
    const halls = { ...(choice.halls && typeof choice.halls === "object" ? choice.halls : {}) };
    if (sizeOf(choice.hall)) halls[sizeOf(choice.hall)] = choice.hall;
    const kept = Object.entries(halls).filter(
      ([tier, id]) => Object.hasOwn(HALLS, tier) && known(HALLS[tier], id),
    );
    if (kept.length) out.halls = Object.fromEntries(kept);
    for (const [part, list] of [
      ["stage", STAGES],
      ["ramp", RAMPS],
      ["floor", FLOORS],
      ["beams", BEAMS],
      ["moves", MOVES],
    ])
      if (known(list, choice[part])) out[part] = choice[part];
    if (ownStage(choice)) Object.assign(out, { stage: "custom", design: choice.design });
    const lights = PARTS.filter(({ id }) => known(PLACES, choice.parts?.[id]));
    if (lights.length) out.parts = Object.fromEntries(lights.map(({ id }) => [id, choice.parts[id]]));
    return out;
  }
  // A saved choice with some of its parts changed.
  function merge(before, change) {
    const a = clean(before),
      b = clean(change);
    // Choosing a stage, even the same one again, brings back everything it comes with.
    if (b.stage) for (const part of ["design", "ramp", "floor", "parts", "beams", "moves"]) delete a[part];
    const out = { ...a, ...b };
    for (const part of ["halls", "parts"]) if (a[part] && b[part]) out[part] = { ...a[part], ...b[part] };
    return out;
  }
  // Why a new choice cannot be used, or "".
  function problem(choice) {
    if (!choice || typeof choice !== "object") return "Choose a set-up for the hall.";
    if (choice.barricade !== undefined && !known(BARRICADES, choice.barricade))
      return "Choose a barricade on the list.";
    if (choice.ringside !== undefined && !(choice.ringside >= SPACE.least && choice.ringside <= SPACE.most))
      return `Leave between ${SPACE.least} and ${SPACE.most} metres at ringside.`;
    if (choice.ring !== undefined && !known(RINGS, choice.ring)) return "Choose a ring on the list.";
    if (choice.mat !== undefined && !known(MATS, choice.mat)) return "Choose a mat on the list.";
    if (choice.edge !== undefined && !known(EDGES, choice.edge))
      return "Choose an edge for the mat on the list.";
    if (choice.logo !== undefined && typeof choice.logo !== "boolean")
      return "Choose whether the mat has a logo.";
    if (choice.hall !== undefined && !sizeOf(choice.hall)) return "Choose a building on the list.";
    if (choice.stage !== undefined && !known(STAGES, choice.stage) && !ownStage(choice))
      return "Choose a stage on the list.";
    if (choice.ramp !== undefined && !known(RAMPS, choice.ramp)) return "Choose a ramp on the list.";
    if (choice.floor !== undefined && !known(FLOORS, choice.floor)) return "Choose a floor on the list.";
    if (choice.beams !== undefined && !known(BEAMS, choice.beams))
      return "Choose what the ramp lights shine on from the list.";
    if (choice.moves !== undefined && !known(MOVES, choice.moves)) return "Choose a movement on the list.";
    if (choice.parts !== undefined) {
      const chosen =
        choice.parts && typeof choice.parts === "object" ? Object.entries(choice.parts) : [["", ""]];
      if (!chosen.every(([part, place]) => known(PARTS, part) && known(PLACES, place)))
        return "Choose where the lights go from the list.";
    }
    return "";
  }
  // Everything a show needs, with the room's usual set-up filled in.
  function complete(choice, tier) {
    const { halls = {}, ...parts } = clean(choice);
    const list = Object.hasOwn(HALLS, tier) ? HALLS[tier] : null;
    return {
      barricade: "square",
      ringside: SPACE.usual,
      ...(list ? { hall: halls[tier] ?? list[0].id } : {}),
      ...parts,
    };
  }

  // The stage a show has, with everything not chosen as the stage comes.
  function stageOf(choice) {
    const chosen = clean(choice),
      own = chosen.stage === "custom" && window.RingmasterStageDesigns?.get(chosen.design),
      usual = own
        ? { ramp: "slope", floor: "house", ...clean(own), id: "custom", parts: {} }
        : (STAGES.find(({ id }) => id === chosen.stage) ?? STAGES[0]);
    const {
      ramp = usual.ramp,
      floor = usual.floor,
      beams = usual.beams ?? "off",
      moves = usual.moves ?? "sweep",
    } = chosen;
    const parts = Object.fromEntries(
      PARTS.map(({ id }) => [id, chosen.parts?.[id] ?? usual.parts[id] ?? "off"]),
    );
    const changed =
      ramp !== usual.ramp ||
      floor !== usual.floor ||
      beams !== (usual.beams ?? "off") ||
      moves !== (usual.moves ?? "sweep") ||
      PARTS.some(({ id }) => parts[id] !== (usual.parts[id] ?? "off"));
    return {
      stage: usual.id,
      ...(own ? { design: chosen.design } : {}),
      ...{ ramp, floor, parts, beams, moves, changed },
    };
  }

  window.RingmasterArenaLayout = Object.freeze({
    BARRICADES,
    RINGS,
    MATS,
    EDGES,
    SPACE,
    HALLS,
    STAGES,
    RAMPS,
    FLOORS,
    PARTS,
    PLACES,
    BEAMS,
    MOVES,
    stageOf,
    clean,
    merge,
    problem,
    complete,
  });
})();
