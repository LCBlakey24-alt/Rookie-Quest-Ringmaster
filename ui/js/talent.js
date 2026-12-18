/*
  Ringmaster talent: one identity for every wrestler in the world.

  The scouting directory (assets/scouting/directory.json) is the world's
  talent pool: 1,000 fictional wrestlers, each with a permanent ID (RM001 to
  RM1000) and a portrait on the directory's sheets. A wrestler's ID never
  changes and is what saved records point at; a name is only how they are
  shown and typed on a card.
*/
(function () {
  const POOL_SIZE = 1000;
  // The wrestlers the world is built around: the founders plus the next 200.
  // Rival rosters are only ever drawn from this group, so art made for it is seen in every career.
  const FEATURED_SIZE = 200;
  // The eight wrestlers every career starts with are the first eight in the directory.
  const FOUNDERS = Object.freeze({
    "raven blade": "RM001",
    "kayla stone": "RM002",
    "l. cross": "RM003",
    "victor kane": "RM004",
    "j. strike": "RM005",
    "nova vale": "RM006",
    "brick atlas": "RM007",
    "mara voltage": "RM008",
  });
  const idAt = (number) => "RM" + String(number).padStart(3, "0");
  const numberOf = (id) => {
    const n = /^RM(\d{3,4})$/.exec(String(id || "")) ? Number(String(id).slice(2)) : NaN;
    return n >= 1 && n <= POOL_SIZE ? n : NaN;
  };
  const key = (name) => String(name || "").trim().toLowerCase();

  // The permanent ID of a roster entry. Entries saved before IDs existed are
  // recognised by their scouting record or, for the founders, their name.
  function idOf(wrestler) {
    if (!wrestler) return "";
    if (window.RingmasterState?.customId(wrestler.id)) return wrestler.id;
    if (!Number.isNaN(numberOf(wrestler.id))) return wrestler.id;
    if (!Number.isNaN(numberOf(wrestler.castingId))) return wrestler.castingId;
    return FOUNDERS[key(wrestler.name)] || "";
  }

  // Who a name on a card refers to, on a given roster.
  function resolve(name, roster) {
    const found = (Array.isArray(roster) ? roster : []).find((w) => key(w.name) === key(name));
    return found ? idOf(found) : "";
  }

  // Where a wrestler's portrait sits on the directory sheets (ten by ten per sheet).
  // Wrestlers with a photo of their own (assets/portraits/talent/<ID>.webp), listed by talent-photos.js.
  const hasPhoto = (id) => Array.isArray(window.RingmasterTalentPhotos) && window.RingmasterTalentPhotos.includes(id);

  // A ring name can change. Match fixed photography only by permanent ID or saved studio set.
  function fullBody(id) {
    let key = id;
    if (window.RingmasterState?.customId(id)) {
      key = window.RingmasterState.studio().wrestlers.find((w) => w.id === id)?.photo;
      if (!window.RingmasterState.studioPhotos.includes(key)) return "";
    } else if (!Object.values(FOUNDERS).includes(id)) return "";
    return "../assets/portraits/figures/" + key + ".webp";
  }

  function portrait(id) {
    if (window.RingmasterState?.customId(id)) {
      const design = window.RingmasterState.studio().wrestlers.find(w=>w.id===id);
      if (design) return { photo:true, sheet:design.image, position:"center" };
    }
    const n = numberOf(id);
    if (Number.isNaN(n)) return null;
    if (hasPhoto(id)) return { photo: true, sheet: `../assets/portraits/talent/${id}.webp`, position: "center top" };
    const index = n - 1;
    return {
      sheet: `../assets/scouting/page-${Math.floor(index / 100)}.webp`,
      position: `${((index % 10) * 100) / 9}% ${((Math.floor(index / 10) % 10) * 100) / 9}%`,
    };
  }
  function portraitStyle(id) {
    const p = portrait(id);
    if (!p) return "";
    return `background-image:url(${p.sheet});background-position:${p.position}` + (p.photo ? ";background-size:cover" : "");
  }

  let directory = null;
  // The directory itself, fetched once per page. Pages that only need IDs and portraits never load it.
  async function load() {
    if (directory) return directory;
    const response = await fetch("../assets/scouting/directory.json");
    if (!response.ok) throw new Error("The talent directory could not load.");
    const people = await response.json();
    directory = new Map(people.map((person) => [person.id, person]));
    return directory;
  }

  window.RingmasterTalent = Object.freeze({
    POOL_SIZE,
    FEATURED_SIZE,
    hasPhoto,
    FOUNDER_COUNT: Object.keys(FOUNDERS).length,
    idAt,
    numberOf,
    idOf,
    resolve,
    portrait,
    portraitStyle,
    fullBody,
    load,
    nameOf: (id) => directory?.get(id)?.name || window.RingmasterState?.studio().wrestlers.find(w=>w.id===id)?.name || id,
  });
})();
