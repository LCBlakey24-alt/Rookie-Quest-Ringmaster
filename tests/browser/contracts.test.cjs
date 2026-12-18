const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

function session(storage = new Map()) {
  const localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
  };
  const window = { localStorage };
  for (const source of ["ringmaster-state", "ringmaster-sim", "talent", "roster"])
    vm.runInNewContext(fs.readFileSync(`ui/js/${source}.js`, "utf8"), { window });
  const S = window.RingmasterState,
    R = window.RingmasterRoster;
  if (!S.hasCampaign()) {
    S.startCampaign({ mode: "gm", brand_name: "Midnight Circuit", starting_cash: 150000 });
    R.ensureContracts();
  }
  return { S, R, storage, localStorage };
}

test("the bonus and repriced existing weeks are included in contract costs", () => {
  const { S, R } = session();
  const before = S.getRevision();
  const q = R.renewalQuote("Raven Blade");
  assert.equal(q.revision, before);
  const [short, standard, long] = q.offers;
  assert.equal(q.weeksLeft, 8);
  assert.equal(q.wage, 1500);
  assert.equal(short.wage, 1680);
  assert.equal(short.totalWeeks, 14);
  assert.equal(short.lastWeek, 14);
  assert.equal(short.bonus, 750);
  assert.equal(short.cost, 24270);
  assert.equal(short.addedCost, 12270);
  assert.equal(short.payrollAfter, R.payroll().total + 180);
  assert.equal(standard.wage, 1500);
  assert.equal(standard.bonus, 3000);
  assert.equal(standard.totalWeeks, 20);
  assert.equal(long.totalWeeks, 32);
  assert.equal(long.bonus, 5250);
  assert.equal(S.getRevision(), before, "comparing deals never saves");
  assert.throws(() => R.acceptRenewal(q, "invented"), /Choose/);

  // Displayed amounts are never trusted on acceptance.
  short.bonus = 0;
  short.wage = 1;
  const signed = R.acceptRenewal(q, "bridge");
  assert.equal(signed.contract.wage, 1680);
  assert.equal(signed.contract.renewal.bonus, 750);
  assert.equal(S.getCampaignState().cash, 149250);
  assert.equal(R.payroll().total, 11230);
  assert.throws(() => R.acceptRenewal(q, "bridge"), /expired/);
  assert.throws(() => R.renew("Raven Blade"), /already renewed/);
  S.importPrototypeSave(S.exportPrototypeSave());
  assert.throws(() => R.renewalQuote("Raven Blade"), /already renewed/);
  assert.equal(S.getCampaignState().cash, 149250);
  R.tickContracts();
  S.advanceWeek();
  assert.equal(R.renewalQuote("Raven Blade").weeksLeft, 13);
});

test("a loyal wrestler accepts a smaller long-term bonus and protects the current wage floor", () => {
  const { S, R } = session();
  const roster = R.load();
  const w = roster.find((x) => x.name === "Kayla Stone");
  w.contract = { weeksLeft: 0, wage: 2100 };
  S.setRoster(roster);
  const q = R.renewalQuote(w.name);
  assert.equal(q.preference, "security");
  const [short, standard, long] = q.offers;
  assert.equal(short.wage, 2478);
  assert.equal(long.wage, 2100);
  assert.equal(long.bonus, 5250);
  assert.equal(long.addedCost, long.cost);
  assert.equal(long.payrollAfter, R.payroll().total + 2100);
  assert.equal(standard.wage, R.renewalOffer(w).wage);
  const signed = R.acceptRenewal(q, "long");
  assert.equal(signed.id, w.id);
  assert.equal(signed.contract.weeksLeft, 24);
  assert.equal(R.payroll().total, long.payrollAfter);
});

test("refusal, lack of cash, live broadcasts and stale offers cannot spend money", () => {
  const { S, R, storage } = session();
  const roster = R.load();
  roster[0].morale = 39;
  S.setRoster(roster);
  assert.throws(() => R.renewalQuote(roster[0].name), /will not sign/);
  S.setCampaignState({ cash: 700 });
  const q = R.renewalQuote("Kayla Stone");
  const before = new Map(storage);
  assert.throws(() => R.acceptRenewal(q, "standard"), /cannot cover/);
  assert.deepEqual(storage, before);
  const otherTab = session(storage);
  R.acceptRenewal(q, "bridge");
  assert.equal(S.getCampaignState().cash, 0, "an exact bonus is affordable");
  assert.throws(() => otherTab.R.acceptRenewal(q, "bridge"), /another tab/);
  const stale = R.renewalQuote("J. Strike");
  S.setCampaignState({ cash: 10000 });
  assert.throws(() => R.acceptRenewal(stale, "bridge"), /expired/);
  S.beginBroadcast();
  assert.throws(() => R.renew("J. Strike"), /live GM broadcast/);
  assert.equal(S.getCampaignState().cash, 10000);
});

test("a failed save rolls the bonus and the term back together, then permits one retry", () => {
  const { S, R, storage, localStorage } = session();
  const q = R.renewalQuote("Victor Kane");
  const before = new Map(storage);
  const write = localStorage.setItem;
  localStorage.setItem = (key, value) => {
    if (key === "ringmaster_slot_revision") throw Error("Disk full");
    write(key, value);
  };
  assert.throws(() => R.acceptRenewal(q, "long"), /Disk full/);
  assert.deepEqual(storage, before);
  localStorage.setItem = write;
  R.acceptRenewal(q, "long");
  assert.equal(S.getCampaignState().cash, q.offers[2].cashAfter);
  assert.throws(() => R.acceptRenewal(q, "long"), /expired/);
});
