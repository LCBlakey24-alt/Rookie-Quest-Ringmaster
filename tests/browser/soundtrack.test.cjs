const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

// Who comes out to what, when it plays, and that every recording shipped with
// the game is used and credited. A stand-in replaces the browser's audio.
const root = path.join(__dirname, "../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function page({ sound = true, missing = [], themes } = {}) {
  const started = [],
    asked = [];
  const param = () => ({
    value: 0,
    setValueAtTime(v) {
      this.value = v;
    },
    linearRampToValueAtTime(v) {
      this.value = v;
    },
    cancelScheduledValues() {},
  });
  const ctx = {
    state: "running",
    currentTime: 0,
    createGain: () => ({ gain: param(), connect() {} }),
    createBufferSource: () => ({
      playbackRate: {},
      connect() {},
      start(at, offset) {
        started.push({ id: this.buffer.id, offset, loop: this.loop === true, voice: this });
      },
      stop(at) {
        this.stopped = at;
      },
    }),
    decodeAudioData: async (id) => ({ id, duration: 60 }),
  };
  const window = {
    RingmasterSound: { output: () => (sound ? { ctx, master: {} } : null) },
    RingmasterState: { studio: () => ({ themes }) },
  };
  const fetch = async (url) => {
    const id = path.basename(url, ".mp3");
    asked.push(url);
    return { ok: !missing.includes(id), status: 404, arrayBuffer: async () => id };
  };
  vm.runInNewContext(read("ui/js/soundtrack.js"), { window, fetch, Map, Set, Math, Promise, Error });
  return { S: window.RingmasterSoundtrack, started, asked, ctx };
}
const settle = () => new Promise((done) => setImmediate(done));
const wrestler = (uid, style) => ({ uid, name: "Stand-in " + uid, look: { style } });
const ada = wrestler("RM001", "Powerhouse"),
  ben = wrestler("RM002", "Technician");
// Two entrances, the bell, the finish and the winner's music.
const night = [
  { at: 1.5, sound: "stinger", options: { theme: "metal-anvil" } },
  { at: 2, sound: "crowd", options: { heat: 0.4 } },
  { at: 8.5, sound: "stinger", options: { theme: "synth-neon" } },
  { at: 15.5, sound: "bell" },
  { at: 60, sound: "bell" },
  { at: 60.05, sound: "stinger", options: { theme: "metal-anvil" } },
];

test("every recording has a use and a credit", () => {
  const { S } = page();
  const code = read("ui/js/soundtrack.js"),
    credits = read("docs/AUDIO_CREDITS.md");
  const list = (dir) => fs.readdirSync(path.join(root, "assets/audio", dir)).sort();
  assert.deepEqual(
    list("themes"),
    plain(S.THEMES)
      .map((t) => t.id + ".mp3")
      .sort(),
  );
  for (const dir of ["themes", "sounds"])
    for (const file of list(dir)) {
      const row = credits.split("\n").find((line) => line.includes("`" + dir + "/" + file + "`"));
      assert.match(row ?? "", /\]\(https:\/\/[^)]+\)/, `${file} names the page it came from`);
      const id = path.basename(file, ".mp3");
      assert.ok(
        code.includes('"' + id) || code.includes(`"${id.replace(/\d+$/, "")}" + n`),
        `${file} is used by the player`,
      );
    }
  for (const { id, name } of S.THEMES)
    assert.ok(credits.includes("`themes/" + id + ".mp3` | " + name + " |"));
});

test("a theme loops inside its recording", () => {
  for (const { id, seconds } of page().S.THEMES) {
    // Constant bit rate, 112 kbit a second.
    const size = fs.statSync(path.join(root, "assets/audio/themes", id + ".mp3")).size;
    assert.ok(size / 14000 >= seconds - 0.05, `${id} lasts ${(size / 14000).toFixed(2)} s, not ${seconds}`);
  }
});

test("a wrestler keeps the same music, and it suits their style", () => {
  const { S } = page();
  const ids = plain(S.THEMES).map((t) => t.id);
  const styles =
    "Monster heel,Luchador,High flyer,Powerhouse,Showboat,Brawler,Submission,Striker,Technician,Tag specialist,Other";
  for (const style of styles.split(",")) {
    const heard = new Set();
    for (let n = 1; n <= 60; n++) {
      const who = wrestler("RM" + String(n).padStart(3, "0"), style);
      const theme = S.themeFor(who);
      assert.ok(ids.includes(theme), style + " gave " + theme);
      assert.equal(theme, page().S.themeFor(who));
      heard.add(theme);
    }
    assert.ok(heard.size > 3, `${style} has ${heard.size} themes`);
  }
  // Someone the page knows nothing about still comes out to something.
  assert.ok(ids.includes(S.themeFor({})));
});

test("two opponents never share a theme unless the player says so", () => {
  const { S } = page();
  for (let a = 1; a < 40; a++)
    for (let b = a + 1; b < 40; b++) {
      const [first, second] = S.themesFor([[wrestler("RM" + a, "Brawler")], [wrestler("RM" + b, "Brawler")]]);
      assert.notEqual(first, second);
    }
  const chosen = page({ themes: { RM001: "funk-strut", RM002: "funk-strut" } }).S;
  assert.deepEqual(plain(chosen.themesFor([[ada], [ben]])), ["funk-strut", "funk-strut"]);
});

test("the player's choice wins, and an unknown one is ignored", () => {
  const usual = page().S.themeFor(ada);
  assert.equal(page({ themes: { RM001: "disco-glitter" } }).S.themeFor(ada), "disco-glitter");
  assert.equal(page({ themes: { RM001: "polka-attic" } }).S.themeFor(ada), usual);
  assert.equal(page({ themes: { RM002: "disco-glitter" } }).S.themeFor(ada), usual);
});

test("music runs from one entrance to the next and stops at the bell", () => {
  const { S } = page();
  const at = (time) => S.themeAt(night, time)?.theme ?? null;
  assert.deepEqual([0, 1.49, 1.5, 8.49, 8.5, 15.49, 15.5, 59, 60.04, 60.05, 400].map(at), [
    null,
    null,
    "metal-anvil",
    "metal-anvil",
    "synth-neon",
    "synth-neon",
    null,
    null,
    null,
    "metal-anvil",
    "metal-anvil",
  ]);
});

test("the music follows the clock, a seek and a pause", async () => {
  const { S, started } = page();
  S.prepare(night, "arena");
  await settle();
  const music = () => started.filter(({ id }) => !id.startsWith("crowd"));
  for (let t = 0; t < 12; t += 0.1) S.follow(night, t);
  assert.deepEqual(
    music().map((s) => s.id),
    ["metal-anvil", "synth-neon"],
    "each starts once",
  );
  assert.ok(music()[0].voice.stopped > 0, "the first gives way to the second");
  assert.ok(music()[0].offset < 0.11 && music()[0].loop);
  // Paused, moved to the middle of the first entrance, then played.
  S.follow(null);
  assert.deepEqual(plain(S.now()).music, null);
  assert.equal(S.now().murmur, false);
  S.follow(night, 5);
  assert.equal(S.now().music, "metal-anvil");
  assert.ok(Math.abs(music()[2].offset - 3.5) < 1e-9, "it picks up where the entrance is");
  S.follow(night, 16);
  assert.equal(S.now().music, null);
  assert.equal(S.now().murmur, true, "the crowd carries on through the match");
});

test("nothing is fetched with sound off, and only what is needed with it on", async () => {
  const off = page({ sound: false });
  off.S.prepare(night, "arena");
  off.S.follow(night, 3);
  assert.equal(off.S.play("bell"), false);
  assert.deepEqual([off.asked.length, off.started.length], [0, 0]);

  const on = page();
  on.S.prepare(night, "school");
  await settle();
  const themes = on.asked.filter((url) => url.includes("/themes/"));
  assert.equal(themes.length, 2);
  assert.ok(!on.asked.some((url) => /roar|arena-bed/.test(url)), "a school does not load an arena's crowd");
  const files = on.asked.length;
  on.S.prepare(night, "school");
  assert.equal(on.asked.length, files, "a recording is fetched once");
  // The next match lets go of music nobody in it uses.
  on.S.prepare([{ at: 0, sound: "stinger", options: { theme: "funk-strut" } }], "school");
  await settle();
  assert.deepEqual(
    plain(on.S.now().loaded).filter((id) => plain(on.S.THEMES).some((t) => t.id === id)),
    ["funk-strut"],
  );
});

test("a missing recording leaves the made sound, and is tried again", async () => {
  const { S, asked } = page({ missing: ["ring-bell-triple", "metal-anvil"] });
  assert.equal(S.play("bell"), false, "nothing has loaded yet");
  S.prepare(night, "arena");
  await settle();
  S.follow(night, 2);
  assert.equal(S.play("bell"), false);
  assert.equal(S.play("bell", { times: 1 }), true);
  assert.equal(S.play("stinger", { theme: "metal-anvil" }), false);
  S.follow(night, 9);
  assert.equal(S.play("stinger", { theme: "synth-neon" }), true, "the theme stands in for the stinger");
  const before = asked.length;
  S.prepare(night, "arena");
  assert.equal(asked.length, before + 2);
  // The low end of a fall is still made in the browser.
  assert.equal(S.play("slam"), false);
});

test("pages load the sound engine before the recordings", () => {
  for (const file of ["ui/post_show_report_v2.html", "ui/locker_room.html"]) {
    const html = read(file);
    assert.ok(html.includes("js/soundtrack.js"), file);
    assert.ok(html.indexOf("js/sound.js") < html.indexOf("js/soundtrack.js"), file);
  }
});
