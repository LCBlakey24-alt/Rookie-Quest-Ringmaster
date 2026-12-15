/*
  Exactly-once settlement rules for the browser prototype's shared state helper.
  Run from the repository root:  node --test tests/js/*.test.js
*/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SOURCE = fs.readFileSync(path.join(__dirname, '..', '..', 'ui', 'js', 'ringmaster-state.js'), 'utf8');

function freshState(seed = {}) {
  const store = new Map(Object.entries(seed));
  const localStorage = {
    get length() { return store.size; },
    key: (i) => [...store.keys()][i] ?? null,
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); }
  };
  const window = { localStorage };
  vm.runInNewContext(SOURCE, { window, console });
  return { State: window.RingmasterState, store };
}

const dump = (store) => JSON.stringify([...store.entries()].sort());

test('a pending show settles once, applies its consequences and advances one week', () => {
  const { State } = freshState();
  const show = State.beginShow();
  let applied = 0;
  assert.strictEqual(State.settleShow(show.id, () => { applied += 1; State.applyFallout({ cash: 4000 }); }), true);
  assert.strictEqual(State.settleShow(show.id, () => { applied += 1; State.applyFallout({ cash: 4000 }); }), false);
  assert.strictEqual(applied, 1);
  assert.strictEqual(State.getWeek(), 2);
  assert.strictEqual(State.getCampaignState().cash, 504000);
  assert.strictEqual(State.getPendingShow(), null);
});

test('nothing settles without a pending show, with a wrong id, or for another week', () => {
  const { State, store } = freshState();
  const refuse = () => assert.fail('consequences must not run');
  assert.strictEqual(State.settleShow(undefined, refuse), false);
  assert.strictEqual(State.settleShow('show-w1-guess', refuse), false);

  const older = State.beginShow();
  const newer = State.beginShow();
  assert.strictEqual(State.settleShow(older.id, refuse), false, 're-running the card supersedes the older report');

  State.setWeek(5);
  const before = dump(store);
  assert.strictEqual(State.settleShow(newer.id, refuse), false, 'a show booked in week 1 cannot settle week 5');
  assert.strictEqual(dump(store), before);
});

test('a failure while applying rolls the whole save back and leaves the show pending', () => {
  const { State, store } = freshState({ ringmaster_titles: '[{"id":"world","champion":"L. Cross"}]' });
  const show = State.beginShow();
  const before = dump(store);
  assert.throws(() => State.settleShow(show.id, () => {
    State.applyFallout({ cash: 9000 });
    store.set('ringmaster_titles', '[{"id":"world","champion":"Victor Kane"}]');
    store.set('ringmaster_made_mid_settlement', '1');
    throw new Error('interrupted write');
  }), /interrupted write/);
  assert.strictEqual(dump(store), before);
  assert.strictEqual(State.settleShow(show.id, () => {}), true, 'the retry may still settle once');
});

test('saves from before the guard stay readable and have nothing to settle', () => {
  const { State } = freshState({
    ringmaster_week: '4',
    ringmaster_campaign_state: '{"week":4,"cash":512000}',
    ringmaster_show_history: '[{"id":"week-3-1","week":3,"overall":71}]'
  });
  assert.strictEqual(State.getPendingShow(), null);
  assert.strictEqual(State.getWeek(), 4);
  assert.strictEqual(State.getShowHistory().length, 1);
  assert.strictEqual(State.getCampaignState().cash, 512000);
});

test('export carries titles and storylines; import never inherits a local pending show', () => {
  const source = freshState({ ringmaster_week: '3', ringmaster_titles: '[{"id":"world","champion":"L. Cross"}]', ringmaster_storylines: '[{"id":"crown","heat":72}]' });
  const exported = JSON.parse(JSON.stringify(source.State.exportPrototypeSave()));
  assert.strictEqual(exported.keys.ringmaster_titles[0].champion, 'L. Cross');
  assert.strictEqual(exported.keys.ringmaster_storylines[0].heat, 72);

  const target = freshState({ ringmaster_week: '3' });
  const localShow = target.State.beginShow();
  const legacyExport = { version: 1, keys: { ringmaster_week: 3 } }; // made before pending shows existed
  target.State.importPrototypeSave(legacyExport);
  assert.strictEqual(target.State.settleShow(localShow.id, () => assert.fail('must not settle')), false);

  target.State.importPrototypeSave(exported);
  assert.strictEqual(target.State.getPendingShow(), null);
  assert.strictEqual(target.store.get('ringmaster_titles'), '[{"id":"world","champion":"L. Cross"}]');
});
