const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// The main menu may only have the state module loaded during import.
function career(mode) {
  const slot = new Map();
  const window = {
    localStorage: {
      getItem: (k) => slot.get(k) ?? null,
      setItem: (k, v) => slot.set(k, String(v)),
      removeItem: (k) => slot.delete(k),
    },
  };
  vm.runInNewContext(fs.readFileSync("ui/js/ringmaster-state.js", "utf8"), { window });
  const S = window.RingmasterState;
  S.startCampaign({ brand_name: "Northstar", mode });
  S.setWeek(3);
  const replace = (inbox) => {
    const save = S.exportPrototypeSave();
    save.keys[S.STORAGE_KEYS.brandProfile].brand_name = "Other";
    save.keys[S.STORAGE_KEYS.inbox] = inbox;
    const before = new Map(slot);
    try {
      S.importPrototypeSave(save);
    } catch (error) {
      assert.deepEqual(slot, before, "failed import changed a key or slot revision");
      throw error;
    }
    return S.exportPrototypeSave().keys[S.STORAGE_KEYS.inbox];
  };
  return replace;
}

const plan = { id: "m", type: "plan", week: 1, status: "open" };
const dates = { id: "msg-2-dates-ana-a", type: "dates", week: 2, status: "open", about: "Ana A" };
const promise = (kind) => ({ status: "answered", commitment: { kind, byWeek: 3, status: "pending" } });
const rematch = {
  ...dates,
  id: "r",
  type: "rematch",
  uid: "RM001",
  about: "Raven Blade",
  opponentId: "RM005",
  opponentName: "J. Strike",
};

test("older inboxes keep name-only records, duplicate slug IDs and the original owner deadline", () => {
  const inbox = {
    messages: [
      dates,
      { ...dates, about: "Ana-A" },
      {
        ...plan,
        ...promise("profit"),
        decision: { optionId: "promise", week: 2, label: "A profitable show" },
      },
      { ...plan, id: "other" },
    ],
  };
  assert.deepEqual(structuredClone(career("gm")(inbox)), inbox);
});

test("all supported pledges round trip in the correct career mode, including completed and broken deals", () => {
  for (const mode of ["booker", "gm"]) {
    const messages = [
      { ...rematch, ...promise("rematch") },
      { ...dates, ...promise("appearance") },
      {
        ...dates,
        id: "title",
        type: "title",
        uid: "RM004",
        belt: "world",
        title: "World",
        ...promise("title"),
      },
      { ...dates, id: "streak", type: "streak", ...promise(mode === "gm" ? "match" : "win") },
      ...["rest", "spotlight"].map((type, i) => ({
        ...dates,
        type,
        id: type,
        uid: "RM003",
        status: "answered",
        commitment: { kind: type, byWeek: 2, status: i ? "kept" : "broken", resolvedWeek: 2 },
        record: [{ week: 2, text: "Resolved." }],
      })),
    ];
    assert.deepEqual(structuredClone(career(mode)({ messages })), { messages });
  }
});

test("bad inbox records cannot replace a working slot or block the next settlement", () => {
  const replace = career("gm");
  for (const messages of [
    undefined,
    {},
    [null],
    [{ ...plan, type: "constructor" }],
    [{ ...plan, status: "unknown" }],
    [{ ...plan, record: "bad" }],
    [{ ...plan, evidence: [null] }],
    [{ ...plan, week: 0 }],
    [{ ...plan, ...promise("unknown") }],
    [{ ...plan, ...promise("profit"), decision: [] }],
    [{ ...plan, ...promise("profit"), status: "open" }],
    [{ ...plan, status: "answered", commitment: { kind: "profit", status: "pending", byWeek: "tomorrow" } }],
    [{ ...plan, status: "answered", commitment: { kind: "profit", status: "kept", byWeek: 2 } }],
    [{ ...rematch, opponentId: rematch.uid }],
    [{ ...rematch, opponentName: "" }],
    [{ ...rematch, uid: undefined }],
    [{ ...dates, ...promise("title") }],
    [{ ...dates, type: "title" }],
    [{ ...dates, type: "streak", ...promise("win") }],
  ]) {
    assert.throws(() => replace({ messages }), /inbox/);
  }
  assert.throws(
    () => career("booker")({ messages: [{ ...dates, type: "streak", ...promise("match") }] }),
    /inbox/,
  );
});
