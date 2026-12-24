/*
  The underground: six rough leagues where wrestlers start out, before a company
  with a building and a stage will look at them. There is no money in any of
  them. Each has a place nobody else wanted, a ramp, a fence round the ring and a
  crowd, and that is all: no screens, no stage, no fireworks and no sponsors.

  Two of them have no ropes, so somebody thrown hard enough goes off the edge and
  on to the concrete. Two have eight sides and a cage in place of the ropes. Two
  have an ordinary old ring. den-plan.mjs has the places, and ring-plan.mjs the
  three kinds of ring.

  The wrestlers are from the scouting directory, past the 200 the companies have
  signed, eight to a league and none twice. Everything here is invented.
*/
(function () {
  const freeze = (value) => {
    if (value && typeof value === "object") Object.values(value).forEach(freeze);
    return Object.freeze(value);
  };
  const KINDS = Object.freeze({ regular: "Regular night", big: "Big night" });
  // What a match is called, for each kind of ring.
  const FRAMES = freeze({
    open: {
      ring: "No ropes",
      match: "No Ropes Match",
      about: "The ring has no ropes. Go over the edge and you land on the concrete.",
    },
    cage: {
      ring: "Eight sides and a cage",
      match: "Octagon Match",
      about:
        "There are no ropes to bounce off, only wire that stops you dead. You can climb it and jump from the top.",
    },
    ropes: {
      ring: "Old ring with ropes",
      match: "Singles Match",
      about: "An old ring with ropes, and concrete all round it.",
    },
  });
  const place = (n) => "RM" + String(n).padStart(3, "0");
  // `bouts` run in order with the main event last. The first of each pair wins.
  const night = (kind, name, bouts, line) => ({
    kind,
    name,
    bouts: bouts.map((pair) => pair.map(place)),
    line,
  });
  const league = (name, short, { roster, best, ...more }, shows) => ({
    code: short,
    name,
    short,
    logo: `promotions/${short.toLowerCase()}.webp`,
    ...more,
    roster: roster.map((division) => division.map(place)),
    best: place(best),
    shows: shows.map((show) => ({
      ...show,
      id: `${short.toLowerCase()}-${show.kind}`,
      league: short,
      name: `${short} ${show.name}`,
    })),
  });

  const leagues = freeze(
    Object.fromEntries(
      [
        league(
          "Open Mat Wrestling",
          "OMW",
          {
            place: "warehouse",
            ring: "steel",
            where: "Empty warehouse",
            frame: "open",
            about:
              "An old warehouse behind the railway line. The lease ran out years ago and nobody has noticed.",
            colours: ["#e8762c", "#d8d2c4"],
            mat: "white",
            edge: "plain",
            roster: [
              [380, 259, 933, 670, 618],
              [397, 229, 908],
            ],
            best: 259,
          },
          [
            night(
              "regular",
              "Loading Bay",
              [
                [618, 670],
                [397, 229],
                [380, 933],
              ],
              "Max Cairn has thrown somebody off this ring every night for a month. Ari Kersey says it will not be him.",
            ),
            night(
              "big",
              "Long Way Down",
              [
                [933, 670],
                [908, 397],
                [259, 380],
              ],
              "Rowan Slate and Max Cairn are the two heaviest hitters in the league, and it is a long way down for the loser.",
            ),
          ],
        ),
        league(
          "Locked Gate Wrestling",
          "LGW",
          {
            place: "carpark",
            ring: "night",
            where: "Underground car park",
            frame: "cage",
            about: "The lowest floor of a car park, after the barrier comes down for the night.",
            colours: ["#d6d33a", "#e7e4d6"],
            mat: "black",
            edge: "line",
            roster: [
              [801, 289, 320, 410, 915],
              [931, 696, 261],
            ],
            best: 801,
          },
          [
            night(
              "regular",
              "Barrier Down",
              [
                [320, 410],
                [931, 261],
                [801, 915],
              ],
              "Cato Mace wants to stand and trade. Otto Fallow would sooner be on top of the cage.",
            ),
            night(
              "big",
              "Level Minus Two",
              [
                [696, 931],
                [915, 410],
                [801, 289],
              ],
              "Niko Crowfoot has never been pinned in the cage. Otto Fallow has never needed more than one jump.",
            ),
          ],
        ),
        league(
          "Deep End Wrestling",
          "DEW",
          {
            place: "pool",
            ring: "house",
            where: "Drained swimming pool",
            frame: "ropes",
            about:
              "A swimming pool that shut for repairs and never opened again. The best view is from the edge.",
            colours: ["#4fc3cf", "#f0ead8"],
            mat: "blue",
            edge: "line",
            roster: [
              [688, 248, 403, 872, 973],
              [645, 572, 772],
            ],
            best: 248,
          },
          [
            night(
              "regular",
              "Cold Water",
              [
                [403, 973],
                [572, 645],
                [688, 872],
              ],
              "Max Runnel talks for longer than he wrestles. Ansel Highwater has heard enough of it.",
            ),
            night(
              "big",
              "No Lifeguard",
              [
                [872, 403],
                [772, 572],
                [248, 688],
              ],
              "Cobalt Tide has made everybody in this pool tap out but one. Ansel Highwater is the one.",
            ),
          ],
        ),
        league(
          "Rust Yard Wrestling",
          "RYW",
          {
            place: "yard",
            ring: "steel",
            where: "Scrapyard",
            frame: "open",
            about:
              "A scrapyard on the edge of town. It is outdoors, lit by floodlights and whatever is burning.",
            colours: ["#d0492e", "#f2b13c"],
            mat: "black",
            edge: "plain",
            roster: [
              [462, 245, 988, 853, 591],
              [558, 825, 678],
            ],
            best: 462,
          },
          [
            night(
              "regular",
              "Weighed In",
              [
                [591, 853],
                [558, 825],
                [245, 988],
              ],
              "Ira Claybrook brings half the crowd with him. Corin Rook only needs one kick.",
            ),
            night(
              "big",
              "Written Off",
              [
                [988, 591],
                [678, 558],
                [462, 245],
              ],
              "Hugo Garnett was told his back was finished and to stay at home. Corin Rook would like to check.",
            ),
          ],
        ),
        league(
          "Old Barn Wrestling",
          "OBW",
          {
            place: "barn",
            ring: "sash",
            where: "Old barn",
            frame: "ropes",
            about: "A barn at the end of a farm track. Bring boots, and mind the cows on the way in.",
            colours: ["#e3b04b", "#b5452f"],
            mat: "white",
            edge: "border",
            roster: [
              [810, 720, 378, 215, 562],
              [762, 846, 873],
            ],
            best: 810,
          },
          [
            night(
              "regular",
              "Barn Night",
              [
                [215, 562],
                [846, 873],
                [720, 378],
              ],
              "Otto Grist knows every hold there is. Cato Clove knows one punch.",
            ),
            night(
              "big",
              "The Last Straw",
              [
                [378, 215],
                [762, 846],
                [810, 720],
              ],
              "Leon Callow owns the barn, and Cato Clove has said once too often that he could run it better.",
            ),
          ],
        ),
        league(
          "Night Shift Wrestling",
          "NSW",
          {
            place: "boiler",
            ring: "steel",
            where: "Boiler house",
            frame: "cage",
            about:
              "The boiler house of a closed mill. It is hot, it is loud, and the doors stay shut until it is over.",
            colours: ["#d7dde6", "#e2572b"],
            mat: "black",
            edge: "border",
            roster: [
              [256, 640, 376, 894, 830],
              [679, 856, 806],
            ],
            best: 256,
          },
          [
            night(
              "regular",
              "Clocking On",
              [
                [830, 376],
                [856, 679],
                [894, 640],
              ],
              "Arlo Pell hits harder than anybody on the shift. Otto Ferris does not stay on the ground long enough to find out.",
            ),
            night(
              "big",
              "Nobody Leaves",
              [
                [640, 830],
                [679, 806],
                [256, 894],
              ],
              "Devon Beacon has worked in this building since it had boilers to stoke. Otto Ferris has to get past him to leave.",
            ),
          ],
        ),
      ].map((one) => [one.code, one]),
    ),
  );
  const all = Object.freeze(Object.values(leagues).flatMap((one) => one.shows)),
    find = (id) => all.find((show) => show.id === id) ?? null;

  // Who fights whom, in the order they come out, which has nothing to do with who
  // wins. `side` says that.
  const bill = (show) =>
    show.bouts.map(([winner, loser], i) => {
      const side = window.RingmasterSim.seededValue(`${show.id}/${i}/first`, 0, 1);
      return { main: side ? [[loser], [winner]] : [[winner], [loser]], side };
    });

  // The whole night as a finished card, the same as RingmasterShows.night gives
  // for a company. The hands are rougher here than in the smallest company.
  function card(show, people) {
    const one = leagues[show.league],
      week = 1 + one.shows.indexOf(show);
    const bouts = bill(show).map((bout) => ({ ...bout, format: FRAMES[one.frame].match }));
    const context = { frame: one.frame, concrete: true };
    return {
      card: window.RingmasterShows.fights(
        bouts,
        { id: show.id, week, tier: "school", weekly: show.kind === "regular", least: 34, context },
        people,
      ),
      roster: one.roster
        .flat()
        .map((id) => ({ id, name: people.get(id)?.name ?? id, role: people.get(id)?.style })),
      show: {
        name: show.name,
        brand: one.code,
        promotion: one.name,
        week,
        colour: one.colours[0],
        second: one.colours[1],
        venueTier: "school",
        special: show.kind === "big",
        image: one.place,
        arena: {
          ...window.RingmasterArenaLayout.complete(
            { ringside: 3, ring: one.ring, mat: one.mat, edge: one.edge, fireworks: "none" },
            "school",
          ),
          place: one.place,
          frame: one.frame,
        },
        refereeName: "Default Referee",
        sponsors: {},
        productionModules: { version: 1, week, venueTier: "school", items: [] },
      },
    };
  }

  window.RingmasterUnderground = Object.freeze({ KINDS, FRAMES, leagues, all, find, bill, night: card });
})();
