const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function career() {
  const storage = new Map();
  const window = {
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  };
  const context = vm.createContext({ window });
  for (const script of [
    "ringmaster-state",
    "ringmaster-sim",
    "talent",
    "roster",
    "locker",
    "broadcast",
    "ringside-art",
    "ringside-context",
    "ringside-ai",
    "ringside-match",
  ])
    vm.runInContext(fs.readFileSync("ui/js/" + script + ".js", "utf8"), context);
  window.RingmasterState.startCampaign({ brand_name: "Nova Wrestling", mode: "booker" });
  return window;
}

const match = {
  type: "Match",
  participants: "Kayla Stone vs. Raven Blade",
  winner: "Raven Blade",
  finish: "Clean Pinfall",
  mins: 9,
};

test("tonight's cast and starting ratings replace imported booking fields without editing the draft", () => {
  const { RingmasterState: S, RingsideContext: C } = career();
  const injected = { version: 1, week: 999, workers: [] };
  S.setBookingCard([
    { type: "Promo", participants: "Raven Blade", matchContext: injected },
    {
      ...match,
      aliases: ["Old", "Names"],
      startFatigue: [100, 100],
      participantIds: ["RM999", "RM998"],
      matchContext: injected,
    },
  ]);
  const card = S.getBookingCard(),
    original = JSON.stringify(card),
    revision = S.getRevision();
  const roster = S.getRoster().reverse();
  const kayla = roster.find((w) => w.name === "Kayla Stone");
  Object.assign(kayla, { ringName: "Kayla Midnight", technique: 79, momentum: 0, fatigue: 12.5 });
  const [promo, bout] = C.snapshot(card, roster, 3);
  assert.equal(JSON.stringify(card), original);
  assert.equal(S.getRevision(), revision);
  assert.equal(promo.matchContext, undefined);
  assert.deepEqual([...promo.participantIds], ["RM001"]);
  assert.equal(bout.matchContext.version, 1);
  assert.equal(bout.matchContext.week, 3);
  assert.deepEqual([...bout.participantIds], ["RM002", "RM001"]);
  assert.deepEqual([...bout.aliases], ["Kayla Midnight", "Raven Blade"]);
  assert.deepEqual([...bout.startFatigue], [12.5, 18]);
  assert.equal(bout.winnerId, "RM001");
  assert.equal(bout.finish, match.finish);
  assert.deepEqual(
    { ...bout.matchContext.workers[0] },
    {
      style: "Technician",
      technique: 79,
      momentum: 0,
      fatigue: 12.5,
      morale: 74,
    },
  );
  assert.equal(bout.matchContext.workers[1].style, "High flyer");
  assert.equal(bout.matchContext.workers[1].technique, 50);
});

test("tag snapshots preserve both pairs and separate roster styles from Studio artwork", () => {
  const { RingmasterState: S, RingsideContext: C } = career();
  const id = "CAW-012345678901234567890123";
  const studio = { wrestlers: [{ name: "Neon", id, style: "Luchador", image: "photo data" }] };
  const roster = S.getRoster();
  roster.push({ id, name: "Neon", fatigue: 0 }, { id: "RM299", name: "Summit", role: "Submission expert" });
  roster.find((w) => w.name === "Victor Kane").style = "Brawler";
  const [tag] = C.snapshot(
    [{ ...match, matchType: "Tag Team Match", participants: "Neon & Raven Blade vs. Summit & Victor Kane" }],
    roster,
    4,
    studio,
  );
  assert.deepEqual([...tag.participantIds], [id, "RM001", "RM299", "RM004"]);
  assert.deepEqual(
    Array.from(tag.matchContext.workers, (w) => w.style),
    ["Luchador", "High flyer", "Submission expert", "Brawler"],
  );
  assert.deepEqual([...tag.startFatigue], [0, 18, 20, 20]);
  assert.doesNotMatch(JSON.stringify(tag), /photo data/);
});

test("founders and scouted workers keep their original identities and directory disciplines", () => {
  const { RingmasterState: S, RingsideContext: C, RingmasterTalent: talent } = career();
  const directory = JSON.parse(fs.readFileSync("assets/scouting/directory.json", "utf8"));
  // Alternate modern contracts with old saves that only recorded a casting ID.
  const roster = S.getRoster();
  for (const { id, name, style } of directory.slice(roster.length))
    roster.push({ id: roster.length % 2 ? id : undefined, castingId: id, role: style, name });
  for (let i = 0; i < directory.length; i += 2) {
    const pair = directory.slice(i, i + 2);
    const participants = pair.map((w) => w.name).join(" vs. ");
    const [bout] = C.snapshot([{ ...match, participants, winner: pair[0].name }], roster.slice(i, i + 2), 1);
    assert.deepEqual(
      [...bout.participantIds],
      pair.map((w) => talent.resolve(w.name, roster.slice(i, i + 2))),
    );
    assert.deepEqual(
      [...bout.participantIds],
      pair.map((w) => w.id),
    );
    assert.deepEqual(
      Array.from(bout.matchContext.workers, (w) => w.style),
      pair.map((w) => w.style),
    );
    assert.equal(bout.winnerId, pair[0].id);
  }
});

test("live and archived exchanges agree across roster changes and a save round trip", () => {
  const { RingmasterState: S, RingsideContext: C, RingsideMatch: M } = career();
  const roster = S.getRoster();
  roster.find((w) => w.name === "Raven Blade").ringName = "Night Shadow";
  const card = C.snapshot([{ type: "Promo", participants: "Kayla Stone" }, match], roster, 1);
  const [live] = M.bouts(card, roster);
  assert.equal(live.index, 1);
  const { summary } = M.program(live, true);
  assert.ok(summary.moments.length > 0);
  S.setLastShowReport({ week: 1, card });
  S.addShowHistoryEntry({ week: 1, card });
  S.setWeek(2);
  S.setRoster(
    roster.map((w) => ({ ...w, ringName: "New name", technique: 0, fatigue: 85, style: "Brawler" })),
  );
  const payload = S.exportPrototypeSave();
  S.startCampaign({ brand_name: "Other slot" });
  S.importPrototypeSave(payload);
  const revision = S.getRevision();
  for (const report of [S.getLastShowReport(), S.getShowHistory()[0]]) {
    const [archived] = M.bouts(report.card, []);
    assert.equal(archived.teams[1][0].name, "Night Shadow");
    assert.deepEqual(M.program(archived, true).summary, summary);
  }
  const [legacy] = M.bouts([match], []);
  assert.ok(!M.program(legacy, true).summary);
  assert.equal(S.getRevision(), revision);
});
