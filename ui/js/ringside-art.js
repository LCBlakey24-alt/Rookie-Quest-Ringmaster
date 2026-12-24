// Original articulated ring figures. Coordinates are local to the pelvis.
// The studio sketch and generated headshot share a palette with the 3D player.
(() => {
  const ink = "#0b101e",
    white = "#fff4dc";
  const skins = ["#774636", "#ac6344", "#de9263", "#edb786", "#91573f", "#653730"];
  const colours = ["#ee463e", "#26c7cd", "#f3b53c", "#9249eb", "#368dfa", "#ed4f93", "#57cf89", "#e97925"];
  const haircuts = ["Crest", "Crop", "Long", "Shaved", "Mask"];
  const wears = ["Singlet", "Trunks", "Tights", "Shorts", "Top and tights"];
  const beards = ["None", "Stubble", "Full"];
  // Keep the in-ring gear aligned with each photo. Unpictured talent keep the seeded look.
  // Each row contains a skin palette index, gear, hair, build and optional founder style.
  const photographed = {
    RM001: [0, "#d52c3b", "Crest", "Lean", "High flyer"],
    RM002: [3, "#ab3446", "Crest", "Athletic", "Technician"],
    RM003: [5, "#dbad54", "Shaved", "Athletic", "Striker"],
    RM004: [1, "#a42342", "Crop", "Heavy", "Powerhouse"],
    RM005: [4, "#edb32c", "Crest", "Athletic", "Brawler"],
    RM006: [2, "#8947c6", "Crest", "Lean", "High flyer"],
    RM007: [3, "#465782", "Shaved", "Heavy", "Powerhouse"],
    RM008: [1, "#0da3a7", "Long", "Athletic", "Showboat"],
    RM009: [0, "#e47025", "Crest", "Athletic"],
    RM010: [4, "#a145a9", "Shaved", "Heavy"],
    RM011: [3, "#17a3a1", "Long", "Lean"],
    RM012: [2, "#c99c55", "Crop", "Athletic"],
    RM013: [0, "#159594", "Long", "Lean"],
    RM014: [1, "#21b5b8", "Crest", "Lean"],
    RM015: [4, "#db641f", "Crop", "Athletic"],
    RM016: [2, "#8692a4", "Long", "Lean"],
    RM017: [4, "#13996c", "Crop", "Athletic"],
    RM018: [1, "#7d92ab", "Long", "Athletic"],
    RM019: [2, "#26beb8", "Long", "Lean"],
    RM020: [2, "#b82840", "Long", "Athletic"],
    RM021: [0, "#265ec9", "Shaved", "Lean"],
    RM022: [3, "#b02040", "Long", "Lean"],
    RM023: [4, "#285fc9", "Crop", "Athletic"],
    RM024: [4, "#db6e27", "Crop", "Athletic"],
    RM025: [3, "#c31b37", "Long", "Lean"],
    RM026: [3, "#27aaa9", "Shaved", "Lean"],
    RM027: [2, "#b62842", "Crest", "Lean"],
    RM028: [2, "#748093", "Long", "Lean"],
    RM029: [4, "#e6a627", "Crop", "Lean"],
    RM030: [0, "#bc283e", "Shaved", "Lean"],
    RM031: [2, "#244fcc", "Crop", "Lean"],
    RM032: [3, "#27b7c6", "Long", "Lean"],
    RM033: [1, "#c7283d", "Crop", "Lean"],
    RM034: [1, "#2563d9", "Crest", "Athletic"],
    RM035: [1, "#ebae35", "Shaved", "Lean"],
    RM036: [3, "#335bd8", "Long", "Athletic"],
    RM037: [3, "#15acb2", "Long", "Lean"],
    RM038: [4, "#138e60", "Long", "Lean"],
    RM039: [3, "#315bd3", "Long", "Athletic"],
    RM040: [3, "#22bcbc", "Shaved", "Athletic"],
    RM041: [4, "#16875c", "Long", "Athletic"],
    RM042: [4, "#d8a84c", "Long", "Heavy"],
    RM043: [1, "#718094", "Crest", "Athletic"],
    RM044: [1, "#b42237", "Crest", "Lean"],
  };
  // The same photos, read by eye: ring wear, hair colour, facial hair, then the
  // colour of the brows and beard where the hair is dyed or grey, and face paint.
  const styled = {
    RM001: ["Tights", "#1e1819", "Stubble"],
    RM002: ["Singlet", "#8c3f1f", "None"],
    RM003: ["Trunks", "#6f6b68", "Full", "#aaa6a0"],
    RM004: ["Trunks", "#1d1816", "Full"],
    RM005: ["Shorts", "#211b19", "Stubble"],
    RM006: ["Singlet", "#251f2c", "None"],
    RM007: ["Singlet", "#8f4a22", "Full"],
    RM008: ["Top and tights", "#2a1f1c", "None", "#2a1f1c", "slash", "#c8662c"],
    RM009: ["Trunks", "#d5b777", "None", "#3b2a22"],
    RM010: ["Singlet", "#8f8e90", "None", "#3a3231"],
    RM011: ["Tights", "#dccfae", "None", "#8a6b48", "band", "#1f6f78"],
    RM012: ["Tights", "#d2b67c", "Stubble", "#7d5c38"],
    RM013: ["Tights", "#d8caa6", "Stubble", "#2b211d"],
    RM014: ["Top and tights", "#1f1a1b", "None"],
    RM015: ["Singlet", "#d9ba7b", "Stubble", "#5a4130"],
    RM016: ["Trunks", "#38261d", "None"],
    RM017: ["Tights", "#201a19", "Full"],
    RM018: ["Singlet", "#4c2f20", "None"],
    RM019: ["Trunks", "#d6c9a8", "Stubble", "#2d221e"],
    RM020: ["Trunks", "#7c321a", "Stubble"],
    RM021: ["Tights", "#b8955f", "None", "#3a2820", "band", "#3f5fc4"],
    RM022: ["Top and tights", "#cfb285", "None", "#7c5c3b"],
    RM023: ["Trunks", "#1d1816", "Full"],
    RM024: ["Shorts", "#93908d", "Stubble", "#38302d"],
    RM025: ["Top and tights", "#3e251a", "None"],
    RM026: ["Singlet", "#a29b92", "None", "#6b5646"],
    RM027: ["Trunks", "#3c261b", "Stubble"],
    RM028: ["Tights", "#8b3d1d", "Stubble"],
    RM029: ["Singlet", "#1e1918", "Full"],
    RM030: ["Top and tights", "#9c9a99", "None", "#3a2d29"],
    RM031: ["Shorts", "#d0ac64", "Full", "#8f6838"],
    RM032: ["Singlet", "#3f281d", "None"],
    RM033: ["Tights", "#1b1718", "Stubble", "#1b1718", "band", "#8f1f2a"],
    RM034: ["Trunks", "#1d1819", "None"],
    RM035: ["Singlet", "#a5a09b", "None", "#2f2725"],
    RM036: ["Singlet", "#221b1b", "None"],
    RM037: ["Top and tights", "#dacb9f", "None", "#8b6c45"],
    RM038: ["Top and tights", "#6f2817", "None"],
    RM039: ["Singlet", "#38251c", "None"],
    RM040: ["Trunks", "#5b4736", "None"],
    RM041: ["Singlet", "#d3b57e", "None", "#5a4130"],
    RM042: ["Singlet", "#d8bf8c", "None", "#4a3527"],
    RM043: ["Singlet", "#1f1918", "Stubble"],
    RM044: ["Tights", "#1c1717", "None"],
  };
  // The rest of what they wear in those photos: the second colour and the trim,
  // then the print and the logo, which are their own.
  const black = "#121019",
    chalk = "#ece8df",
    silver = "#a9b0bb",
    gold = "#d9ae4f";
  const schemed = {
    RM001: ["#a51d22", "#dd2b28", "flames", "phoenix"],
    RM002: [black, "#c9ccd2", "split", "claws"],
    RM003: ["#6d5a34", gold, "", "tower"],
    RM004: [gold, gold, "", "crest"],
    RM005: ["#25262c", "#f4b534", "tears", "fist"],
    RM006: [chalk, "#f7e4d7", "", "stars"],
    RM007: ["#6b3a26", "#a8623b", "splatter", "anchor"],
    RM008: ["#eb9036", "#eb9036", "tiger", "sun"],
    RM009: [gold, "#f3d489", "shards", "bolt"],
    RM010: [black, silver, "split", "chain"],
    RM011: [chalk, "#0d7a78", "waves", "wave"],
    RM012: [black, gold, "fade", "crown"],
    RM013: [chalk, "#1c8280", "tiger", "raven"],
    RM014: [chalk, "#0f6f74", "shards", "wings"],
    RM015: [chalk, "#ffffff", "hoops", "star"],
    RM016: [black, "#d6dae1", "split", "blades"],
    RM017: [gold, "#f0d58b", "", "serpent"],
    RM018: [black, "#e9ebee", "shards", "eye"],
    RM019: [chalk, "#157f7c", "waves", "shark"],
    RM020: [gold, "#e7c57c", "fade", "rose"],
    RM021: [chalk, gold, "shards", "gem"],
    RM022: [black, gold, "sash", "hammer"],
    RM023: [gold, "#ecd08c", "fade", "eagle"],
    RM024: ["#4b2a17", gold, "diamonds", "diamond"],
    RM025: [black, gold, "tears", "wolf"],
    RM026: [chalk, "#ffffff", "halves", "target"],
    RM027: [black, gold, "flames", "flame"],
    RM028: [black, "#dfe3ea", "stars", "star"],
    RM029: ["#25262c", "#e6a627", "halves", "bolt"],
    RM030: ["#25232b", "#d8c9b4", "fade", "sun"],
    RM031: [gold, "#ecd08c", "split", "crest"],
    RM032: [chalk, "#ffffff", "hoops", "wave"],
    RM033: [black, "#e24b52", "tiger", "skull"],
    RM034: [chalk, gold, "", "crown"],
    RM035: ["#25262c", "#ebae35", "sash", "horseshoe"],
    RM036: [chalk, "#ffffff", "hoops", "wings"],
    RM037: [chalk, "#0f7d80", "tears", "moon"],
    RM038: [gold, "#ecd08c", "waves", "serpent"],
    RM039: [chalk, gold, "halves", "gem"],
    RM040: [chalk, "#0f8b86", "diamonds", "diamond"],
    RM041: [gold, "#ecd08c", "stars", "phoenix"],
    RM042: [black, "#f2d795", "", "crown"],
    RM043: [black, "#dfe3ea", "split", "wolf"],
    RM044: [gold, "#ecd08c", "tears", "spade"],
  };
  // Pairs of colours for everybody else, in families that go with the shirt they
  // wear in their portrait: main colour, second colour, trim.
  const families = [
    [
      ["#1d49b8", chalk, "#ffffff"],
      ["#16337f", gold, "#f0d58b"],
      [black, "#2463e0", "#7fb0ff"],
      ["#2f7fe0", black, chalk],
      ["#1a3f9c", "#c62a33", chalk],
      [chalk, "#1f4fc0", "#16337f"],
      ["#1b2f5e", silver, "#e6eaf0"],
      ["#38a5d8", "#17264f", chalk],
    ],
    [
      ["#5a3bc4", black, "#b9a4ff"],
      ["#3b2f8f", gold, "#f0d58b"],
      [black, "#6a44d8", "#c7b6ff"],
      ["#7a5bd6", chalk, "#ffffff"],
      ["#2f2a63", "#c62a8c", "#ff9ad6"],
      [chalk, "#4a37a8", black],
      ["#4639a0", "#2bb5b0", chalk],
      ["#6b6f86", black, silver],
    ],
    [
      ["#c2297f", black, "#ff9ad0"],
      ["#6d2375", gold, "#f0d58b"],
      ["#e0609f", chalk, "#ffffff"],
      [black, "#d62f84", "#ffa3cf"],
      ["#7a2f86", silver, "#eee6f2"],
      ["#5b1f63", "#57b36a", "#c9f0cf"],
      [chalk, "#a92c7a", "#5b1f63"],
      ["#8d3560", "#f0a24a", chalk],
    ],
    [
      ["#c0232b", black, chalk],
      [black, "#c8242c", "#ff7a70"],
      ["#d65a1e", black, "#ffd0a0"],
      ["#a81e2a", gold, "#f0d58b"],
      [chalk, "#c0232b", black],
      ["#c92f35", chalk, "#ffffff"],
      ["#a9562c", "#1c2b4c", "#f0c9a0"],
      ["#e07a1f", "#6b1f1f", "#ffd98a"],
    ],
    [
      ["#12807a", chalk, "#ffffff"],
      ["#0f6b46", gold, "#f0d58b"],
      ["#2f9e4f", black, "#c5f2ce"],
      [black, "#23a35c", "#9ff0bb"],
      ["#8cc63a", black, chalk],
      [chalk, "#12807a", "#0c4a4a"],
      ["#17a7a0", "#c2297f", chalk],
      ["#3f5a34", "#c9b27a", black],
    ],
  ];
  // How the second colour is laid over the first, and the logo they wear.
  // ringside-wear.mjs has the prints and wrestler-badges.mjs the logos.
  const prints = [
    "",
    "halves",
    "split",
    "fade",
    "flames",
    "tiger",
    "splatter",
    "sash",
    "hoops",
    "diamonds",
    "shards",
    "tears",
    "waves",
    "stars",
  ];
  const logos = [
    "bolt",
    "crown",
    "wings",
    "claws",
    "flame",
    "skull",
    "wolf",
    "eagle",
    "spade",
    "heart",
    "anchor",
    "blades",
    "sun",
    "moon",
    "star",
    "stars",
    "target",
    "mountain",
    "wave",
    "serpent",
    "spider",
    "hammer",
    "fist",
    "diamond",
    "rose",
    "phoenix",
    "mask",
    "eye",
    "tower",
    "hourglass",
    "chain",
    "raven",
    "shark",
    "gem",
    "horseshoe",
    "crest",
  ];
  // What is printed on the gear besides the colours, and whose lettering it is in
  // (show-brands.mjs). Most people wear their name.
  const lettering = ["Name", "Initials", "Logo", "Plain"];
  const letters = [
    "US",
    "CA",
    "MX",
    "BR",
    "AR",
    "GB",
    "DE",
    "FR",
    "ES",
    "IT",
    "JP",
    "KR",
    "CN",
    "IN",
    "AU",
    "NZ",
    "ZA",
    "EG",
    "NG",
    "LGW",
    "DEW",
    "RYW",
    "OBW",
  ];
  const written = (n) => ({
    lettering: ["Name", "Name", "Name", "Initials", "Logo"][n % 5],
    letters: letters[(n >>> 3) % letters.length],
    layout: (n >>> 9) % 3,
  });
  // A number for an ID that has nothing to do with the one next to it.
  function scrambled(id) {
    let h = 2166136261;
    for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  }
  // What each style tends to wrestle in, out of ten.
  function wearFor(style, frame, roll) {
    if (frame === "female") return roll < 5 ? "Singlet" : "Top and tights";
    const [trunks, tights, shorts] = /power|monster|brawl/i.test(style)
      ? [5, 1, 2]
      : /fly|lucha|showboat/i.test(style)
        ? [2, 6, 0]
        : /strik/i.test(style)
          ? [2, 2, 5]
          : [4, 2, 1];
    if (roll < trunks) return "Trunks";
    if (roll < trunks + tights) return "Tights";
    return roll < trunks + tights + shorts ? "Shorts" : "Singlet";
  }
  // The directory calls a masked fighter "Lucha libre", while Studio uses "Luchador".
  function attireFor(style) {
    if (/lucha|showboat/i.test(style)) return "Sash";
    return /fly/i.test(style) ? "Fringe" : "Classic";
  }
  function buildFor(style, roll) {
    if (/power|monster|brawl/i.test(style)) return roll < 7 ? "Heavy" : "Athletic";
    if (/fly|lucha/i.test(style)) return roll < 7 ? "Lean" : "Athletic";
    return roll < 2 ? "Lean" : roll < 8 ? "Athletic" : "Heavy";
  }
  function appearance(id, role = "") {
    if (Object.hasOwn(photographed, id)) {
      const [s, gear, hair, build, style = role] = photographed[id];
      const [wear, hairColour, beard, brow = hairColour, paint, paintColour] = styled[id];
      const [second, accent, print, badge] = schemed[id];
      return {
        skin: skins[s],
        gear,
        hair,
        build,
        style,
        uniform: true,
        attire: attireFor(style),
        wear,
        hairColour,
        beard,
        brow,
        paint: paint && [paint, paintColour],
        second,
        accent,
        print,
        badge,
        ...written(scrambled(id + " kit")),
      };
    }
    // Consecutive casting IDs used to share nearly every feature. Mix the ID
    // before choosing the body and hair, without touching the match simulation.
    const h = scrambled(id);
    const draft = portraitPalette(id);
    // A bearded portrait gets the body that can carry the beard into the ring.
    const frame = !draft?.bearded && h % 5 < 2 ? "female" : "male";
    // A second mix, so these choices do not follow the ones above.
    const kit = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
    const own = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0;
    const family = families[draft ? draft.shirt : (h >>> 6) % families.length];
    const [gear, second, accent] = family[(own >>> 4) % family.length];
    return {
      skin: draft?.skin || skins[h % skins.length],
      gear,
      second,
      accent,
      // Three in ten keep to panels.
      print: (own >>> 9) % 10 < 3 ? "" : prints[1 + ((own >>> 14) % (prints.length - 1))],
      badge: logos[(own >>> 20) % logos.length],
      ...written(scrambled(id + " kit")),
      pattern: (h >>> 10) % 3,
      frame,
      hair: /lucha/i.test(role) ? "Mask" : haircuts[(h >>> 24) % haircuts.length],
      build: buildFor(role, (h >>> 16) % 10),
      attire: attireFor(role),
      style: role,
      uniform: true,
      wear: wearFor(role, frame, (kit >>> 8) % 10),
      hairColour: draft?.hairColour || hairTones[(kit >>> 4) % 2],
      beard: draft?.bearded ? "Full" : "None",
      pads: (kit >>> 16) % 4,
    };
  }
  // Three digits per permanent ID from RM045. The swatches index skin, shirt and
  // piping sampled from the actual portraits, then one digit for the hair colour,
  // plus six with a beard. Refresh with node tools/scan-scouting-looks.cjs.
  const draftPalette = [
    ["#754c3e", "#8c5c45", "#ac7350", "#cb956d", "#e7af87", "#efc7a1"],
    ["#354c66", "#43486d", "#774465", "#8b483f", "#2c6660"],
    ["#e6bd6a", "#88b8b8", "#eddbcb", "#e9855c"],
  ];
  const draftCodes = [
    "300021212023131220342402003123401231121200132420002302112341303342222223500512223000231003",
    "111323022032441442003143401312513400240430342242413232301340111102022440011332422101401530",
    "233100513403413023333422301240411010501432531003133203101213012401103200401140143000320321",
    "332501100221421201240103122412320313401133313243032531333311422101331132510322243102232122",
    "241220403443501002041120031001213312230422222410411110332211031231023002540342241102013131",
    "102112512132220021212243323222302313242102030112322130310431143240433031011540533413241022",
    "220532300340532133540221030532013000521132020233111511023120523420221311322001330323142123",
    "043200321011533213423330023543142343213421140211411341313402443241031230040313011240523531",
    "240123340141023030120500431312422021240120402030140323103230423403331541421212131013520123",
    "412321240320513403313031530512120100240221543301113532403142423423202401243433310102200433",
    "311033100021032321021141011220410403521412421223430123101402220531212220310030241023242212",
    "002433523412223201403300231122510221123312042543113332122030442012242223333200040321323440",
    "210220321543542122440442010530302042001110011132241501311003130331440421003111030010120420",
    "002421322110400343241402003441011130302300011433233233041403001522523401203533020513113400",
    "002410242020410043242543420010222203301111010302343523143101121433421140243420503321141041",
    "530530520031302221303542131442340441323302123532543212231232032442500322041111223241220543",
    "401122430331240533002533402341333423500532013000140023333513511412223241202522331130213322",
    "131432533211300221523132510140040543342420203111211413441542000013522311003022140531412142",
    "142233511540542231203100202040402003332243220540022400341401221423543512433540341131402013",
    "002412222521333133403001021230432300030000300220300032000211413003433342521522222300523101",
    "320433142540501043033230403502521240520141413522221440512513522133321223313003133123232123",
    "312421203512211503102340130342303030141303543140022530233301540031423411023010422520211233",
    "101041103243241140303123023341240132432432033012512422132131510210020100200540001500522322",
    "541313010230442443142413330500040401333013241322032511111042422141301333001211440431533120",
    "513233041513221200322333240441013333320421231133442422541132311133042022111313543500120140",
    "000322123130320423500240101223320311301012042231520203201403132211413441343031403121242032",
    "501040143020412422231422501141032131300120141142423103230500502212222331310211313143123341",
    "003430400322111110410310130103011300212421340322420013133401141143543433141242242533242131",
    "522011403322203530241542433131341522412243311402140340023211543543201512522422120322142221",
    "212443530110520541122020222301120243531510002411121303103130310523430113342232010003331102",
    "201332243441110041422441213221412521533331022313330510021132100443203133200300010042503413",
    "000310030501113330332431140503513040242100010241141431411231421433330341403503",
  ].join("");
  const hairTones = ["#201b22", "#402c2b", "#7a3b2e", "#ba8a58", "#dcd3b3", "#443a46"];
  const draftHair = [
    "2440339801410316311a0390a0928022430a444a3b2518522212342441541342b1235521875111132102424313",
    "23a1a560b0621bb04456424a1121b2b0b002241aa10426053661b41b12340a20851b50040525638455b1151a13",
    "17055111053b9a0762094389524b62833a08002454202035354801434300336045343405332295271222190311",
    "a50050244b17a28303232054ab29144012121270100312318063a289525619b23734324a973581431330472002",
    "4146485054316595523746320050550243230a40942511423a20492b595a110aa9b01960541225851179284465",
    "27424123918332548a41031b2a00150613276551241a372001953001a5b033423202951a230873a585297426b6",
    "b03b430a49431756357212065243111454b0480a036b6913731361125034322211528a27533354022248023703",
    "0350324570502131575145724713733032b5b42560455b1551349143000537620b623325851542505438080230",
    "14703111240024325162200445572b144495411151654a214013222135481b537353521b63804542530a454463",
    "331b217a53a27575a24573642203506a244234934080101b552934052a563928523921304748046215a7473211",
    "33559b19b124a1812223443695b16285b01730025708210436834aa0",
  ].join("");
  function portraitPalette(id) {
    if (!/^RM[0-9]{3,4}$/.test(id)) return;
    const offset = (Number(id.slice(2)) - 45) * 3;
    if (offset < 0 || offset >= draftCodes.length) return;
    const skin = draftPalette[0][draftCodes[offset]];
    const code = parseInt(draftHair[offset / 3], 12);
    const shirt = Number(draftCodes[offset + 1]);
    return { skin, shirt, hairColour: hairTones[code % 6], bearded: code > 5 };
  }
  function shade(hex, v) {
    const n = parseInt(hex.slice(1), 16);
    return (
      "rgb(" +
      [16, 8, 0].map((i) => Math.max(0, Math.min(255, Math.round(((n >> i) & 255) * v)))).join(",") +
      ")"
    );
  }
  function paint(c) {
    const fill = (colour, stroke = ink, width = 3) => {
      c.fillStyle = colour;
      c.fill();
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = width;
        c.stroke();
      }
    };
    const oval = (x, y, rx, ry, colour, stroke, width) => {
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      fill(colour, stroke, width);
    };
    const poly = (xy, colour, stroke, width) => {
      c.beginPath();
      c.moveTo(xy[0], xy[1]);
      for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
      c.closePath();
      fill(colour, stroke, width);
    };
    return { oval, poly };
  }
  // The bend sign chooses which side of a limb the elbow or knee travels on.
  function joint(a, b, len, bend) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      d = Math.max(1, Math.hypot(dx, dy));
    const shift = (Math.sqrt(Math.max(0, len * len - d * d * 0.25)) * bend) / d;
    return [(a[0] + b[0]) / 2 + dy * shift, (a[1] + b[1]) / 2 - dx * shift];
  }
  function draw(c, look, pose = {}, scale = 1) {
    const { poly, oval } = paint(c);
    const skin = look.skin,
      gear = look.gear,
      shadow = shade(skin, 0.63),
      light = shade(skin, 1.23),
      trim = shade(gear, 0.49);
    const wide = look.build === "Heavy" ? 1.19 : look.build === "Lean" ? 0.85 : 1;
    const face = look.hair,
      mask = face === "Mask",
      long = face === "Long",
      bare = ["Trunks", "Tights", "Shorts"].includes(look.wear) && look.frame !== "female",
      uniform = !bare && (look.uniform || look.photo || look.attire),
      hairColour = look.hairColour || "#181726",
      // Before facial hair was a choice, short and shaved heads were drawn with a beard.
      beard = look.beard || (face === "Crop" || face === "Shaved" ? "Full" : "None");
    const lean = pose.lean || 0,
      bulk = wide ** 0.7;
    c.save();
    c.scale(scale, scale);
    c.lineJoin = "round";
    c.lineCap = "round";
    const spine = (x, y) => [
      x * Math.cos(lean) - y * Math.sin(lean),
      x * Math.sin(lean) + y * Math.cos(lean),
    ];
    function muscle(a, b, rad, end, base, lit, dark) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      c.save();
      c.translate(...a);
      c.rotate(Math.atan2(a[0] - b[0], b[1] - a[1]));
      c.beginPath();
      c.moveTo(-rad, 0);
      c.bezierCurveTo(-rad, -rad * 1.3, rad, -rad * 1.3, rad, 0);
      c.quadraticCurveTo(rad * 1.25, len * 0.47, end, len);
      c.quadraticCurveTo(0, len + end * 1.35, -end, len);
      c.quadraticCurveTo(-rad * 1.28, len * 0.4, -rad, 0);
      c.closePath();
      c.fillStyle = base;
      c.fill();
      c.lineWidth = 3.2;
      c.strokeStyle = ink;
      c.stroke();
      poly(
        [-rad + 2, -2, -rad * 0.25, len * 0.27, -end * 0.35, len, -end + 1, len, -rad, len * 0.43],
        dark,
        null,
      );
      poly(
        [rad * 0.16, -rad * 0.6, rad * 0.73, -rad * 0.21, rad * 0.76, len * 0.44, rad * 0.35, len * 0.2],
        lit,
        null,
      );
      c.restore();
    }
    const suit = (a, b, r, e) => muscle(a, b, r, e, gear, shade(gear, 1.4), trim);
    function leg(side, foot) {
      const a = [side * 18 * wide, 1],
        k = joint(a, foot, 70, 1);
      if (uniform || look.wear === "Tights" || look.wear === "Shorts") suit(a, k, 22 * bulk, 15 * bulk);
      else muscle(a, k, 22 * bulk, 15 * bulk, side > 0 ? skin : shadow, side > 0 ? light : skin, shadow);
      suit(k, foot, 15 * bulk, 11 * bulk);
      c.save();
      c.translate(...foot);
      poly([-12, -13, 9, -16, 16, -6, 31, 1, 32, 10, -14, 10], "#20273a");
      poly([-12, 3, 31, 3, 31, 7, -13, 7], white, null);
      poly([0, -9, 16, -4, 3, 0, -5, -3], gear, null);
      c.restore();
      oval(...k, 18 * bulk, 17, "#22283e");
      poly([k[0] - 12, k[1] - 6, k[0] + 14, k[1] - 11, k[0] + 11, k[1] + 2, k[0] - 12, k[1] + 5], gear, null);
    }
    function arm(side, hand) {
      const a = spine(side * 36 * wide, -89);
      const elbow = joint(a, hand, 52, -1);
      const base = side === 1 ? skin : shade(skin, 0.82);
      muscle(a, elbow, 18 * bulk, 13 * bulk, base, light, shadow);
      oval(...a, 20 * bulk, 20, base);
      oval(a[0] + 5, a[1] - 6, 10 * bulk, 8, light, null);
      oval(...elbow, 14.5 * bulk, 14, trim);
      muscle(elbow, hand, 14 * bulk, 10 * bulk, base, light, shadow);
      c.save();
      c.translate(...hand);
      c.rotate(Math.atan2(elbow[0] - hand[0], hand[1] - elbow[1]));
      poly([-12, -19, 12, -19, 12, -2, -12, -2], white);
      poly([-11, -16, 11, -16, 11, -12, -11, -12], gear, null);
      oval(0, 6, 14, 15, base);
      oval(4, 10, 7, 6, light, null);
      oval(-10, 4, 6, 9, base, ink, 2);
      c.restore();
    }
    leg(-1, pose.rear || [-51, 123]);
    leg(1, pose.front || [47, 123]);
    arm(1, pose.far || [87, -105]);
    c.save();
    c.rotate(lean);
    if (long) {
      poly(
        [12, -166, -13, -169, -38, -147, -48, -116, -74, -89, -53, -91, -59, -72, -24, -87, 0, -111],
        look.hairColour || "#251d32",
      );
      poly([-21, -141, -38, -113, -56, -99, -34, -110, -13, -128], gear, null);
    }
    c.save();
    c.scale(wide, 1);
    poly(
      [
        -26, -8, -42, -66, -46, -95, -19, -112, -11, -132, 18, -132, 24, -110, 43, -98, 45, -72, 29, -43, 26,
        -8,
      ],
      skin,
    );
    poly([-40, -90, -29, -80, -12, -70, -19, -37, -12, -11, -24, -10, -34, -54], shadow, null);
    if (uniform) {
      poly(
        [-24, -109, 6, -94, 25, -109, 44, -99, 41, -70, 27, -36, 26, -13, -26, -13, -42, -70, -42, -97],
        gear,
      );
      poly([-38, -93, 10, -69, 40, -89, 38, -70, 10, -51, -37, -76], trim, null);
      poly([-38, -94, 10, -70, 40, -90, 40, -81, 10, -60, -38, -85], white, null);
      poly([-35, -71, -21, -60, -12, -23, -26, -23], trim, null);
    } else if (!bare && (long || mask)) {
      poly([-35, -102, -20, -110, 12, -74, 28, -110, 39, -100, 41, -76, 30, -54, -30, -54, -43, -78], trim);
      poly([-35, -99, 8, -80, 34, -96, 37, -82, 9, -61, -32, -70], gear, null);
      poly([-26, -75, 11, -64, 35, -80, 20, -63, 6, -58], white, null);
    } else {
      poly([-34, -93, -7, -99, 6, -92, 8, -66, -21, -60, -39, -71], shade(skin, 1.08), shadow, 2);
      poly([10, -91, 31, -98, 41, -86, 38, -68, 15, -65], light, shadow, 2);
      poly([-30, -91, -6, -95, 2, -88, -20, -85], light, null);
    }
    if (!uniform)
      for (let y = -51; y < -14; y += 15)
        poly([-12, y, 10, y + 1, 26, y - 4, 12, y + 5, -9, y + 5], shadow, null);
    poly([-31, -20, 31, -20, 38, 1, 5, 24, -35, 5], trim);
    poly([-31, -19, 32, -19, 32, -9, -31, -8], gear);
    poly([-29, -5, 0, 4, 34, -7, 7, 16], gear, null);
    poly([-29, -7, 5, 4, 32, -7, 6, 10], white, null);
    if (look.attire === "Sash" || look.attire === "Fringe") {
      const accent = look.accent || white;
      const fringe = look.attire === "Fringe";
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        if (fringe) {
          for (let i = 0; i < 6; i++) {
            const x = 13 + i * 4,
              end = x + 17 + i,
              y = 42 - 4 * Math.abs(i - 2);
            poly([x, -11, x + 4, -11, end + 4, y, end, y], i % 2 ? accent : gear, ink, 1);
            poly([end - 1, y - 4, end + 3, y - 4, end + 4, y, end, y], ink, null);
          }
        } else {
          poly([12, -11, 33, -11, 51, 33, 43, 47, 28, 42], gear, ink, 2);
          poly([23, 22, 38, 30, 47, 22, 49, 28, 39, 37, 25, 30], accent, null);
        }
        c.restore();
      }
      poly([-32, -19, 33, -19, 33, -8, -32, -8], fringe ? accent : gear);
      poly([-6, -18, 10, -18, 10, -9, -6, -9], ink, accent, 2);
    }
    c.restore();
    // Three-quarter face, separate chin, brow, cheek planes, eyes and mask.
    c.translate(9, -142);
    c.rotate(-lean * 0.45 + (pose.nod || 0));
    const base = mask ? gear : skin;
    oval(-27, 1, 7, 11, base);
    poly([-26, -15, -13, -31, 14, -31, 29, -15, 27, 1, 34, 8, 28, 12, 24, 27, 11, 34, -6, 30, -22, 15], base);
    poly([-24, -10, -6, -21, -10, 6, 3, 25, 22, 27, 11, 32, -5, 28, -21, 14], mask ? trim : shadow, null);
    if (mask) {
      poly([-26, -13, -33, -35, -6, -24, 4, -10, 11, -27, 26, -34, 24, -12, 12, 2, 10, 14, 0, -4], white);
      poly([-5, 17, 11, 12, 24, 16, 19, 28, 8, 30], skin);
      poly([-27, -1, -1, 8, -13, 13, -8, 21, -23, 12], white, ink, 1.7);
    } else if (face !== "Shaved") {
      poly(
        [
          -23,
          6,
          -32,
          -17,
          -23,
          -34,
          -11,
          -32,
          3,
          face === "Crest" ? -51 : -38,
          13,
          -33,
          34,
          -38,
          27,
          -16,
          14,
          -19,
          -9,
          -13,
          -14,
          2,
        ],
        hairColour,
      );
      poly(
        [-20, -24, 4, face === "Crest" ? -45 : -32, -1, -23, 22, -31, 7, -19],
        look.hairColour ? shade(hairColour, 1.45) : face === "Crest" ? gear : "#524154",
        null,
      );
    } else {
      oval(4, -21, 14, 5, light, null);
    }
    for (const [x, w] of [
      [-1, 10],
      [21, 6],
    ]) {
      oval(x, -1, w, 5, white, ink, 2);
      oval(x + 2, -1, 3.1, 4, ink, null);
    }
    poly([-15, -11, 10, -4, 10, 0, -12, -5], ink, null);
    poly([15, -4, 28, -10, 28, -5, 15, 0], ink, null);
    poly([12, 1, 19, 10, 10, 9], mask ? trim : shadow, null);
    poly([2, 19, 13, 15, 23, 17, 11, 18], ink, ink, 1.4);
    if (beard !== "None" && !mask) {
      c.globalAlpha = beard === "Full" ? 1 : 0.4;
      poly([-18, 0, -3, 17, 6, 23, 23, 22, 17, 34, 3, 34, -16, 21], look.hairColour || "#231c26", null);
      c.globalAlpha = 1;
    }
    c.restore();
    arm(-1, pose.near || [8, -80]);
    c.restore();
  }
  // The colour that stands for somebody on a dark card: their gear, or the other
  // colour on it when that is black.
  const shows = (hex) =>
    /^#[0-9a-f]{6}$/i.test(hex ?? "") &&
    Math.max(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))) > 84;
  const tint = (look) => [look.gear, look.second, look.accent].find(shows) ?? look.gear;
  window.RingsideArt = Object.freeze({
    wears,
    beards,
    draw,
    appearance,
    attireFor,
    colours,
    prints,
    logos,
    lettering,
    letters,
    skins,
    haircuts,
    paint,
    shade,
    tint,
  });
})();
