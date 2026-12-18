const test = require("node:test");
const assert = require("node:assert/strict");
const career = require("./test-career.cjs");

function plan(mode = "booker") {
  const c = career(mode);
  const roster = c.roster.load(),
    story = c.state.getStories()[0];
  const segment = {
    type: "Angle",
    name: "Face off",
    mins: 5,
    participants: story.participants,
    storylineId: story.id,
    storyBeat: "challenge",
  };
  return { ...c, roster, story, segment };
}

test("a chapter binds both rivals to stable IDs, including after a ring name change", () => {
  const { stories, story, segment, roster, locker, promotion } = plan();
  const [a, b] = stories.cast(story, roster);
  story.participantIds = [a, b].map(locker.id);
  a.ringName = "Silver Fox";
  assert.equal(stories.problem(segment, story, roster), "");
  assert.match(stories.reaction(segment, story, roster, 1).text, /Silver Fox/);
  assert.match(
    stories.problem(segment, { ...story, participantIds: ["absent", locker.id(b)] }, roster),
    /two roster/,
  );
  assert.match(
    stories.problem({ ...segment, participants: a.name + " vs. Raven Blade" }, story, roster),
    /Silver Fox/,
  );
  assert.match(promotion.bookingProblems([segment, segment]).join(" "), /one chapter/);
  assert.match(promotion.bookingProblems([{ ...segment, storylineId: "" }]).join(" "), /ongoing/);
  assert.equal(stories.problem({ ...segment, storyBeat: undefined }, null, []), "");
});

test("a surprise return needs an actual past appearance, two absences and top billing among the returner's segments", () => {
  const { state, segment, roster, story, stories, promotion, locker } = plan();
  const [a] = stories.cast(story, roster);
  const back = { ...segment, storyBeat: "return" };
  state.setWeek(4);
  assert.match(stories.problem(back, story, roster), /past show/);
  state.addShowHistoryEntry({
    week: 1,
    card: [{ participants: "Former name", participantIds: [locker.id(a)] }],
  });
  assert.equal(stories.problem(back, story, roster), "");
  const earlier = { type: "Promo", participants: a.name, mins: 3 };
  assert.match(promotion.bookingProblems([earlier, back]).join(" "), /before/);
  assert.equal(promotion.bookingProblems([back, earlier]).length, 0);
  state.addShowHistoryEntry({ week: 3, card: [earlier] });
  assert.match(stories.problem(back, story, roster), /miss two shows/);
});

test("only a shared faction can split and nobody can leave twice on a card", () => {
  const { roster, story, stories, segment, state, promotion } = plan();
  const split = { ...segment, storyBeat: "split" };
  assert.match(stories.problem(split, story, roster), /same faction/);
  for (const w of stories.cast(story, roster)) w.faction = "The Foundry";
  state.setRoster(roster);
  state.writeJson(state.STORAGE_KEYS.storylines, [story, { ...story, id: "another" }]);
  assert.equal(promotion.bookingProblems([split]).length, 0);
  assert.match(
    promotion.bookingProblems([split, { ...split, storylineId: "another" }]).join(" "),
    /already left/,
  );
});

test("chapter repetition cools the crowd and only a successful target-week finale earns extra trust", () => {
  const { stories, story, segment, roster } = plan();
  const old = stories.reaction(segment, story, roster, 1);
  assert.ok(old.heat > 0);
  const repeat = stories.reaction(segment, { ...story, chapters: [old] }, roster, 2);
  assert.ok(repeat.heat < 0 && repeat.clarity < 0);
  const finale = { ...segment, type: "Match", storyBeat: "payoff", goal: "end" };
  assert.match(stories.problem(finale, { ...story, heat: 49 }, roster), /50/);
  assert.equal(stories.problem(finale, { ...story, heat: 50 }, roster), "");
  for (const [week, success, expected] of [
    [5, true, false],
    [6, false, false],
    [6, true, true],
  ])
    assert.equal(stories.reaction(finale, story, roster, week, success).onTime, expected);
});

test("title pursuit requires the linked singles title and never overrides either mode's winner", () => {
  for (const mode of ["booker", "gm"]) {
    const { stories, story, roster, segment, promotion } = plan(mode);
    const match = {
      ...segment,
      type: "Match",
      matchType: "Singles Match",
      storyBeat: "pursuit",
      titleMatch: true,
      titleId: "world",
      winner: mode === "gm" ? "—" : "L. Cross",
    };
    assert.equal(stories.problem(match, story, roster), "");
    assert.match(stories.problem({ ...match, titleId: "breakout" }, story, roster), /linked/);
    const [before] = promotion.resolve([{ ...match, storyBeat: undefined }]);
    assert.equal(promotion.resolve([match])[0].winner, before.winner);
  }
});

test("malformed history and duplicate rivalry IDs cannot replace a working career", () => {
  const { state, story } = plan();
  const original = state.exportPrototypeSave().keys;
  for (const fields of [{ participantIds: ["x", "x"] }, { chapters: {} }, { chapters: [null] }]) {
    const data = state.exportPrototypeSave();
    data.keys[state.STORAGE_KEYS.storylines] = [{ ...story, ...fields }];
    assert.throws(() => state.importPrototypeSave(data), /Invalid rivalry/);
    assert.deepEqual(state.exportPrototypeSave().keys, original);
  }
});

test("rising stories build, bonuses stop at the cap, and idle losses stop at zero", () => {
  const { stories, story, segment, roster } = plan();
  const result = { segment, score: 70, finishEffect: {}, matchTypeEffect: {} };
  const project = (heat) =>
    stories.outcomes(
      [result],
      [
        { ...story, heat },
        { id: "off", heat: 1, clarity: 0 },
      ],
      roster,
      2,
      [],
    );
  assert.equal(project(20).storyResults[0].statusAfter, "Building");
  const {
    storyResults: [active],
    storyIdle: [idle],
  } = project(99);
  assert.equal(active.heatAfter, 100);
  assert.equal(active.heatDelta, 1);
  assert.equal(active.chapter.heatDelta, 1);
  assert.equal(idle.heatDelta, -1);
  assert.equal(idle.clarityDelta, 0);
});
