// The stage builder's page. Everything about where a piece can go comes from
// stage-build.mjs, stage-tools.mjs and stage-shelf.mjs; this file puts it on the
// screen, and draws the hall the 3D matches use. Nothing here is saved until
// "Save stage" is pressed, and saving costs nothing.
import {
  boxes,
  cleanBuild,
  cleanPiece,
  faults,
  groups,
  isClipped,
  isFixed,
  isFrame,
  kinds,
  mostPieces,
  mostSpin,
  plus,
} from "./stage-build.mjs";
import {
  added,
  changed,
  fitted,
  fixedTo,
  framePoint,
  holder,
  mirrored,
  moved,
  mount,
  onPlane,
  seen,
  sight,
  slid,
  struck,
} from "./stage-tools.mjs";
import { emptyNote, glowNames, lookNames, placed, shelf, sideOf, sides, titles } from "./stage-shelf.mjs";
import { ideas } from "./stage-ideas.mjs";
import { TIERS } from "./arena-kit.mjs";

const $ = (id) => document.getElementById(id);
const State = window.RingmasterState,
  Designs = window.RingmasterStageDesigns,
  Layout = window.RingmasterArenaLayout;
const { abs, min, max, sin, cos, round, hypot } = Math;
const minus = (a, b) => a.map((v, i) => v - b[i]);

// What is being built. `editing` is the saved stage it came from.
let tier = "arena",
  pieces = [],
  picked = -1,
  area = "stage",
  editing = null,
  saved = "[]";
// The ramp that goes with it, and the lights beside it.
const plain = { ramp: "slope", floor: "house", beams: "off", moves: "sweep" };
let way = plain;
let house = null,
  places = null,
  wrong = [];
const past = [],
  ahead = [];

const make = (tag, more = {}, ...inside) => {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(more))
    if (name in node) node[name] = value;
    else node.setAttribute(name, value);
  node.append(...inside);
  return node;
};
const say = (text, bad = false) => {
  $("notice").textContent = text;
  $("notice").classList.toggle("bad", bad);
};
const over = () => area === "ring";
const inArea = (piece) => Boolean(piece.over) === over();
// What a piece is clipped to, if it is one that clips on and it is on something.
// A light tube can also stand by itself.
function gripOf(piece, list = pieces) {
  if (!isClipped(piece)) return null;
  const on = holder(piece, list);
  return isFixed(piece) || (on?.far < 0.2 && !piece.spin) ? on : null;
}

// ---- The picture ---------------------------------------------------------
const motion = () => window.RingmasterMotion?.enabled() !== false;
const shape = 16 / 9;
let playing = false,
  since = 0,
  clock = 0;
let stale = { stage: false, view: false },
  asked = false,
  slow = 0;
// Where the picture is taken from: round a point, so far away.
const looks = {
  stage: {
    front: { name: "From the ring", turn: 0, up: 0.07, far: 20 },
    left: { name: "From the left", turn: -0.75, up: 0.12, far: 15 },
    right: { name: "From the right", turn: 0.75, up: 0.12, far: 15 },
    above: { name: "From above", turn: 0, up: 1.05, far: 17 },
    close: { name: "Close up", turn: 0, up: 0.04, far: 12 },
  },
  ramp: {
    front: { name: "From the ring", turn: 0, up: 0.3, far: 10 },
    left: { name: "From the left", turn: -0.9, up: 0.35, far: 11 },
    right: { name: "From the right", turn: 0.9, up: 0.35, far: 11 },
    above: { name: "From above", turn: 0, up: 1.15, far: 13 },
    long: { name: "All of it", turn: 0.35, up: 0.45, far: 20 },
  },
  ring: {
    front: { name: "From the fans", turn: 0, up: -0.12, far: 19 },
    left: { name: "From the left", turn: -1.57, up: -0.12, far: 19 },
    right: { name: "From the right", turn: 1.57, up: -0.12, far: 19 },
    below: { name: "From the ring", turn: 0, up: -0.75, far: 12 },
    above: { name: "From above", turn: 0, up: 0.9, far: 12 },
  },
};
let eye = { ...looks.stage.front };
// The stage's own axes start back down the hall; the ring's are the hall's.
const shiftOf = (ring) => (ring || !house ? [0, 0, 0] : [0, house.room.rise, -house.room.run]);
function middle() {
  if (over()) return [0, 9.6, 0];
  if (area === "ramp") return [0, 0.4, (house.room.rampEnd - 14.5 - house.room.run) / 2];
  return plus(shiftOf(false), [0, 4.1, -15.9]);
}
function view() {
  const { turn, up, far } = eye,
    aim = middle();
  return {
    aim,
    lens: 40,
    from: plus(aim, [sin(turn) * cos(up) * far, sin(up) * far, cos(turn) * cos(up) * far]),
  };
}
function redraw(what = "view") {
  stale[what] = true;
  if (asked) return;
  asked = true;
  requestAnimationFrame(paint);
}
function paint(now) {
  asked = false;
  if (!house) return;
  if (playing) {
    clock += min(0.1, (now - (since || now)) / 1000);
    since = now;
  }
  const start = performance.now();
  if (stale.stage) house.restage({ pieces });
  stale = { stage: false, view: false };
  const ok = house.survey($("hall").getContext("2d"), view(), clock);
  if (!ok) return lost();
  slow = performance.now() - start;
  outline();
  if (playing) redraw();
}
// Gold round what is picked, and red round what is wrong.
function outline() {
  const c = $("marks").getContext("2d"),
    from = view();
  c.clearRect(0, 0, 1280, 720);
  const at = (p) => {
    const spot = seen(from, p, shape);
    return spot && [640 + 640 * spot[0], 360 - 360 * spot[1]];
  };
  const box = (piece, colour, wide) => {
    const shift = shiftOf(piece.over);
    c.strokeStyle = colour;
    c.lineWidth = wide;
    for (const { middle: centre, axes, half } of boxes(piece)) {
      const corner = (n) =>
        at(
          axes.reduce(
            (sum, axis, i) =>
              plus(
                sum,
                axis.map((v) => v * (half[i] + 0.04) * (n & (1 << i) ? 1 : -1)),
              ),
            plus(centre, shift),
          ),
        );
      const all = Array.from({ length: 8 }, (_, n) => corner(n));
      c.beginPath();
      for (let n = 0; n < 8; n++)
        for (const bit of [1, 2, 4])
          if (!(n & bit) && all[n] && all[n | bit]) {
            c.moveTo(...all[n]);
            c.lineTo(...all[n | bit]);
          }
      c.stroke();
    }
  };
  for (const { piece } of wrong) if (piece !== picked) box(pieces[piece], "#ff6b6b", 2);
  const piece = pieces[picked];
  if (!piece) return;
  box(piece, wrong.some((fault) => fault.piece === picked) ? "#ff6b6b" : "#ffd75e", 3);
  // What it is fixed to: the frame's own line, and the spot on it.
  const on = gripOf(piece);
  if (!on) return;
  const shift = shiftOf(piece.over),
    line = Array.from({ length: 25 }, (_, i) => at(plus(framePoint(pieces[on.frame], i / 24), shift)));
  c.strokeStyle = "rgba(255,215,94,.7)";
  c.setLineDash([8, 6]);
  c.beginPath();
  line.forEach((p, i) => p && (i && line[i - 1] ? c.lineTo(...p) : c.moveTo(...p)));
  c.stroke();
  c.setLineDash([]);
  const spot = at(plus(framePoint(pieces[on.frame], on.share), shift));
  if (!spot) return;
  c.fillStyle = "#ffd75e";
  c.beginPath();
  c.arc(...spot, 6, 0, 7);
  c.fill();
}
function lost() {
  house = null;
  $("wait").hidden = false;
  $("wait").textContent =
    "3D isn't available here, so the builder can't show your stage. You can still choose a ready-made one on the booking board.";
  document.querySelector(".builder").classList.add("no-picture");
}

// ---- The building --------------------------------------------------------
const profile = State.getBrandProfile?.() ?? {};
let opening = 0;
async function enter(next, nextWay = way) {
  const mine = ++opening;
  $("wait").hidden = false;
  $("wait").textContent = "Opening the building…";
  // Let the words appear before the hall is built.
  await new Promise((done) => setTimeout(done, 30));
  let made;
  try {
    const { arena } = await import("./ringside-arena.mjs");
    if (mine !== opening) return false;
    made = arena({
      name: profile.show_name || "Your show",
      week: State.getWeek(),
      venueTier: next,
      arena: {
        stage: "custom",
        // Something to start with. The real pieces go in at once.
        build: { version: 1, ...nextWay, pieces: [{ kind: "block", at: [6, 0.5, -16] }] },
      },
    });
  } catch {
    lost();
    return false;
  }
  if (mine !== opening) {
    made.dispose();
    return false;
  }
  house?.dispose();
  house = made;
  places = made.places;
  tier = next;
  way = nextWay;
  $("building").value = tier;
  $("wait").hidden = true;
  document.querySelector('[data-area="ring"]').disabled = !places.ring;
  if (!places.ring && over()) setArea("stage");
  return true;
}
// The size of the building a design is made in goes with it.
const asBuild = (name = "My stage") => ({
  version: 1,
  name,
  wide: places.stage.wide,
  high: places.stage.high,
  screen: places.stage.screen,
  top: places.stage.top,
  ...way,
  pieces,
});
async function changeBuilding(next, nextWay = way) {
  const before = copy(),
    build = cleanBuild(asBuild());
  if (!(await enter(next, nextWay))) return;
  if (!build) {
    if (nextWay !== before.way) put(pieces, -1, before);
    return refresh();
  }
  const kept = fitted(build, places).map(cleanPiece),
    gone = before.pieces.length - kept.length;
  put(kept, -1, before);
  say(
    gone
      ? `${gone} piece${gone === 1 ? "" : "s"} didn't fit this building and ${gone === 1 ? "was" : "were"} left out. Undo brings ${gone === 1 ? "it" : "them"} back.`
      : "",
  );
}

// ---- Changes -------------------------------------------------------------
const copy = () => ({ tier, way, pieces });
// Everything ends up as it would be saved, so a saved stage is the one shown.
function put(next, pick = picked, before = copy()) {
  past.push(before);
  if (past.length > 100) past.shift();
  ahead.length = 0;
  pieces = next.map(cleanPiece).filter(Boolean);
  picked = pieces[pick] ? pick : -1;
  refresh();
}
async function step(from, to) {
  if (!from.length) return;
  to.push(copy());
  const next = from.pop();
  if ((next.tier !== tier || !sameWay(next.way)) && !(await enter(next.tier, next.way))) return;
  pieces = next.pieces;
  picked = pieces[picked] ? picked : -1;
  say("");
  refresh();
}
const sameWay = (other) => Object.keys(plain).every((part) => other[part] === way[part]);
// A change that a rule refused is said out loud, and nothing moves.
function take({ pieces: next, refused, index = picked }) {
  if (refused) {
    say(refused, true);
    return false;
  }
  if (next.length > mostPieces) {
    say(`A stage can have up to ${mostPieces} pieces.`, true);
    return false;
  }
  say("");
  put(next, index);
  return true;
}
// While something is dragged, or a slider is moving. It counts as one change.
let base = null;
function during(work) {
  base ??= copy();
  const { pieces: next, refused } = work(base.pieces);
  if (refused) {
    say(refused, true);
    return;
  }
  say("");
  pieces = next;
  check();
  if (slow < 70) redraw("stage");
  else outline();
}
function settle() {
  if (!base) return;
  const before = base;
  base = null;
  if (before.pieces !== pieces) put(pieces, picked, before);
}

function add(entry) {
  if (!house) return;
  const ring = over();
  take(placed(entry, pieces, places, { over: ring, on: frameOf(picked) }));
}
const frameOf = (index) => {
  const piece = pieces[index];
  if (!piece || !inArea(piece)) return -1;
  return isFrame(piece) ? index : (gripOf(piece)?.frame ?? -1);
};
// A piece and all that is fixed to it.
const withIts = (index) => [index, ...(isFrame(pieces[index]) ? fixedTo(pieces, index) : [])];
function again(change) {
  let list = pieces;
  const first = pieces.length;
  for (const i of withIts(picked)) {
    const next = added(list, change(pieces[i]));
    if (next.refused) return take(next);
    list = next.pieces;
  }
  return take({ pieces: list, index: first });
}
function duplicate() {
  const piece = pieces[picked];
  if (!piece) return;
  const on = gripOf(piece);
  if (on) {
    const { frame, share } = on,
      long = pieces[frame].long ?? 4;
    const gap = min(0.5, max(0.5, piece.w ?? 0.5) / long);
    return take({
      ...added(pieces, mount(piece, pieces[frame], share + gap <= 1 ? share + gap : max(0, share - gap))),
      index: pieces.length,
    });
  }
  const by = [piece.at[0] < 0 ? 0.9 : -0.9, 0, 0];
  again((one) => ({
    ...one,
    at: plus(one.at, by),
    ...(one.about ? { about: plus(one.about, by) } : {}),
  }));
}
function remove() {
  if (!pieces[picked]) return;
  const gone = new Set(withIts(picked));
  put(
    pieces.filter((_, i) => !gone.has(i)),
    -1,
  );
  say(
    gone.size > 1
      ? `Deleted, with the ${gone.size - 1} thing${gone.size === 2 ? "" : "s"} fixed to it. Undo brings them back.`
      : "",
  );
}
function nudge(by) {
  const piece = pieces[picked];
  if (!piece) return;
  const on = gripOf(piece);
  if (!on) return take(moved(pieces, picked, plus(piece.at, by), { snap: false }));
  // Along its frame, whichever way that runs.
  const frame = pieces[on.frame],
    here = framePoint(frame, on.share),
    small = 0.01,
    along = minus(framePoint(frame, min(1, on.share + small)), framePoint(frame, max(0, on.share - small)));
  const long = hypot(...along) || 1,
    way = along.reduce((sum, v, i) => sum + v * by[i], 0) / long;
  if (abs(way) < 0.02 || !here) return;
  const share = on.share + (way / long) * 2 * small;
  take(slid(pieces, picked, min(1, max(0, share))));
}

// ---- What is wrong -------------------------------------------------------
function check() {
  wrong = places ? faults(pieces, places) : [];
  const names = titles(pieces);
  $("wrong").replaceChildren(
    ...(wrong.length
      ? [
          make("h2", { textContent: `${wrong.length} thing${wrong.length === 1 ? "" : "s"} to put right` }),
          ...wrong
            .slice(0, 8)
            .map(({ piece, note }) =>
              make(
                "button",
                { type: "button", onclick: () => pick(piece) },
                make("b", { textContent: names[piece] }),
                " " + note,
              ),
            ),
        ]
      : []),
  );
  $("save").disabled = !pieces.length || wrong.length > 0 || !house;
  $("save").title = wrong.length ? "Put right what is in red first" : "";
}

// ---- The piece that is picked --------------------------------------------
const degrees = (v) => `${round(v)}°`,
  metres = (v) => `${v.toFixed(2)} m`;
function slider(name, key, { low, high, by, value, show = metres, work }) {
  const out = make("output", { textContent: show(value) });
  const input = make("input", { type: "range", min: low, max: high, step: by, value });
  input.dataset.key = key;
  input.setAttribute("aria-valuetext", show(value));
  input.oninput = () => {
    const v = Number(input.value);
    out.textContent = show(v);
    input.setAttribute("aria-valuetext", show(v));
    during((list) => work(list, v));
  };
  input.onchange = settle;
  return make("label", { className: "slide" }, make("span", { textContent: name }), out, input);
}
function choice(name, key, options, value, work) {
  const select = make("select", { onchange: () => take(work(select.value)) });
  select.dataset.key = key;
  for (const [id, title] of options) select.add(new Option(title, id));
  select.value = value;
  return make("label", {}, make("span", { textContent: name }), select);
}
function tick(name, key, checked, work) {
  const input = make("input", { type: "checkbox", checked, onchange: () => take(work(input.checked)) });
  input.dataset.key = key;
  return make("label", { className: "tick" }, input, make("span", { textContent: name }));
}
const button = (name, key, onclick, more = {}) => {
  const node = make("button", { type: "button", textContent: name, onclick, ...more });
  node.dataset.key = key;
  return node;
};
function tools() {
  const panel = $("tools"),
    held = panel.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  const piece = pieces[picked];
  if (!piece) {
    panel.replaceChildren(
      make("h2", { textContent: "No piece picked" }),
      make("p", {
        className: "small",
        textContent: pieces.length
          ? "Pick a piece in the picture or from the list to move it, turn it, or change its size, colour and movement."
          : emptyNote(over()),
      }),
    );
    return;
  }
  const kind = kinds[piece.kind],
    i = picked,
    list = [make("h2", { textContent: titles(pieces)[i] })];
  const set = (change) => changed(pieces, i, change);
  const live = (change) => (base) => changed(base, i, change);
  const heading = (text) => list.push(make("h3", { textContent: text }));
  const on = gripOf(piece);

  heading("Where it is");
  if (isClipped(piece)) {
    const names = titles(pieces);
    const frames = pieces.flatMap((one, k) =>
      isFrame(one) && Boolean(one.over) === Boolean(piece.over) ? [[String(k), names[k]]] : [],
    );
    if (!on) frames.unshift(["", "Nothing"]);
    if (frames.length > 1 || on)
      list.push(
        choice("Fixed to", "frame", frames, on ? String(on.frame) : "", (k) => {
          const next = [...pieces];
          next[i] = mount(piece, pieces[Number(k)], 0.5);
          return changed(next, i, { turn: next[i].turn });
        }),
      );
  }
  if (on)
    list.push(
      slider("Along the frame", "share", {
        low: 0,
        high: 1,
        by: 0.01,
        value: on.share,
        show: (v) => `${round(v * 100)}%`,
        work: (base, v) => slid(base, i, v),
      }),
    );
  else {
    const [least, most] = piece.over
      ? [
          [-places.ring.reach, 7.5, -places.ring.reach],
          [places.ring.reach, places.ring.high, places.ring.reach],
        ]
      : [
          [-places.stage.wide - 1, places.stage.ground, -19.6],
          [places.stage.wide + 1, places.stage.high, -11.5],
        ];
    ["Left to right", "Height", "Away from or towards the fans"].forEach((name, axis) =>
      list.push(
        slider(name, "at" + axis, {
          low: round(least[axis] * 10) / 10,
          high: round(most[axis] * 10) / 10,
          by: 0.05,
          value: piece.at[axis],
          work: (base, v) => {
            const to = [...base[i].at];
            to[axis] = v;
            return moved(base, i, to, { snap: false });
          },
        }),
      ),
    );
  }

  const turn = [0, 1, 2].map((k) => piece.turn?.[k] ?? 0);
  const angle = (name, axis) =>
    slider(name, "turn" + axis, {
      low: -180,
      high: 180,
      by: 1,
      value: turn[axis],
      show: degrees,
      work: (base, v) => {
        const next = [0, 1, 2].map((k) => base[i].turn?.[k] ?? 0);
        next[axis] = v;
        return live({ turn: next })(base);
      },
    });
  if (piece.kind === "screen") {
    heading("Which way it faces");
    if (!piece.angled)
      list.push(
        choice(
          "Side of the frame",
          "side",
          sides.map(([id, name]) => [id, name]),
          sideOf(piece),
          (id) => set({ turn: [...sides.find(([side]) => side === id)[2], turn[2]] }),
        ),
      );
    list.push(
      angle("Spin on the frame", 2),
      tick("Stand it off the frame, at any angle", "angled", Boolean(piece.angled), (angled) =>
        set({ angled }),
      ),
    );
    if (piece.angled) list.push(angle("Turn left or right", 0), angle("Tip up or down", 1));
  } else if (!kind.lamp) {
    heading("Which way it is turned");
    list.push(angle("Turn left or right", 0), angle("Tip up or down", 1), angle("Lean to the side", 2));
  }

  if (kind.lamp) {
    heading("Light");
    list.push(
      choice("Movement", "look", Object.entries(lookNames), piece.look, (look) => set({ look })),
      slider("Point left or right", "pan", {
        low: -180,
        high: 180,
        by: 1,
        value: piece.pan ?? 0,
        show: degrees,
        work: (base, v) => live({ pan: v })(base),
      }),
      slider(piece.hang === false ? "Tilt away from straight up" : "Tilt away from straight down", "tilt", {
        low: 0,
        high: 135,
        by: 1,
        value: piece.tilt ?? 25,
        show: degrees,
        work: (base, v) => live({ tilt: v })(base),
      }),
      slider("Brightness", "level", {
        low: 0,
        high: 1,
        by: 0.05,
        value: piece.level ?? 1,
        show: (v) => `${round(v * 100)}%`,
        work: (base, v) => live({ level: v })(base),
      }),
    );
  }

  if (kind.sizes || kind.lamp || kind.model) heading("Size");
  if (kind.lamp || kind.model)
    list.push(
      slider("Size", "size", {
        low: 0.5,
        high: 3,
        by: 0.05,
        value: piece.size ?? 1,
        show: (v) => `${round(v * 100)}%`,
        work: (base, v) => live({ size: v })(base),
      }),
    );
  const sizeNames = {
    long: "Length",
    thick: "Thickness",
    w: piece.kind === "block" ? "Size" : "Width",
    h: "Height",
    d: "Depth",
    r: "From the middle to the edge",
    from: "Starts at",
    to: "Ends at",
  };
  for (const [name, [low, high, usual, by]] of Object.entries(kind.sizes ?? {}))
    list.push(
      slider(sizeNames[name], name, {
        low,
        high,
        by,
        value: piece[name] ?? usual,
        show: name === "from" || name === "to" ? degrees : metres,
        work: (base, v) => live({ [name]: v })(base),
      }),
    );

  heading("Look");
  if (kind.glows)
    list.push(
      choice(
        "Its light",
        "glow",
        kind.glows.map((id) => [id, glowNames[id]]),
        piece.glow ?? "still",
        (glow) => set({ glow }),
      ),
    );
  if (kind.shows)
    list.push(
      choice(
        "Shows",
        "shows",
        [
          ["pattern", "A slow pattern"],
          ["video", "The wrestler's video"],
        ],
        piece.shows ?? "pattern",
        (shows) => set({ shows }),
      ),
    );
  if (kind.finish)
    list.push(
      choice(
        "Made of",
        "finish",
        kind.finish.map((name) => [name, name[0].toUpperCase() + name.slice(1)]),
        piece.finish,
        (finish) => set({ finish }),
      ),
    );
  if (kind.tinted || kind.finish) {
    list.push(
      tick(
        kind.tinted ? "Follows the wrestler's colour" : "Its usual colour",
        "own",
        piece.colour === undefined,
        (own) => set({ colour: own ? undefined : 0xd4af37 }),
      ),
    );
    if (piece.colour !== undefined) {
      const input = make("input", { type: "color", value: "#" + piece.colour.toString(16).padStart(6, "0") });
      input.dataset.key = "colour";
      input.oninput = () => during(live({ colour: parseInt(input.value.slice(1), 16) }));
      input.onchange = settle;
      list.push(make("label", {}, make("span", { textContent: "Colour" }), input));
    }
  }
  if (!kind.lamp && !on)
    list.push(
      slider("Goes slowly round", "spin", {
        low: -mostSpin,
        high: mostSpin,
        by: 0.1,
        value: piece.spin ?? 0,
        show: (v) => (abs(v) < 0.05 ? "No" : `${abs(v).toFixed(1)} turns a minute`),
        work: (base, v) => live({ spin: v || undefined })(base),
      }),
    );
  list.push(
    make(
      "div",
      { className: "row" },
      button("Duplicate", "duplicate", duplicate),
      button("Copy to the other side", "mirror", () => again(mirrored)),
      button("Delete", "delete", remove, { className: "danger" }),
    ),
  );
  panel.replaceChildren(...list);
  if (held) panel.querySelector(`[data-key="${held}"]`)?.focus();
}

// ---- Lists ---------------------------------------------------------------
function pick(index) {
  picked = index;
  if (pieces[index] && !inArea(pieces[index])) setArea(pieces[index].over ? "ring" : "stage");
  refresh(false);
}
function refresh(rebuilt = true) {
  if (!places) return;
  check();
  const names = titles(pieces);
  $("pieces").replaceChildren(
    ...pieces.flatMap((piece, i) => {
      if (!inArea(piece)) return [];
      const node = button(names[i], "piece" + i, () => pick(i));
      node.setAttribute("aria-pressed", String(i === picked));
      if (wrong.some((fault) => fault.piece === i)) node.classList.add("bad");
      return [node];
    }),
  );
  const count = pieces.filter(inArea).length;
  if (!count) $("pieces").append(make("p", { className: "small", textContent: emptyNote(over()) }));
  const framed = pieces.some((piece) => inArea(piece) && isFrame(piece));
  for (const node of document.querySelectorAll("[data-shelf]")) {
    const entry = shelf.find(({ id }) => id === node.dataset.shelf);
    node.hidden = over() && !entry.over;
    node.disabled = !framed && isClipped(entry.piece);
    node.title = node.disabled ? "Put a frame down first" : "";
  }
  for (const node of document.querySelectorAll("#shelf fieldset"))
    node.hidden = ![...node.querySelectorAll("button")].some((one) => !one.hidden);
  $("areaNote").textContent = !places.ring
    ? "There's room over the ring in the civic theatre, the major arena and the stadium."
    : framed
      ? over()
        ? "Everything here hangs from the roof. Keep the middle open for the camera that looks straight down."
        : "Screens, hanging lights and light tubes go on a frame."
      : emptyNote(over());
  if (area === "ramp") $("areaNote").textContent = "How the wrestlers get from the stage to the ring.";
  $("onThis").textContent = over() ? "Over the ring" : "On this stage";
  $("shelf").hidden = area === "ramp";
  $("ramp").hidden = area !== "ramp";
  if (area === "ramp") rampTools();
  $("undo").disabled = !past.length;
  $("redo").disabled = !ahead.length;
  tools();
  redraw(rebuilt ? "stage" : "view");
}
// The ramp's shape, its floor and the lights beside it. The hall is put up
// again for each, as the stage stands higher or further back for some.
function rampTools() {
  const held = $("ramp").contains(document.activeElement) ? document.activeElement.dataset.key : null;
  const pickOne = (name, part, options) => {
    const select = make("select", {
      onchange: async () => {
        await changeBuilding(tier, { ...way, [part]: select.value });
        $("ramp").querySelector(`[data-key="${part}"]`)?.focus();
      },
    });
    select.dataset.key = part;
    for (const { id, name: title } of options) select.add(new Option(title, id));
    select.value = way[part];
    const { note } = options.find(({ id }) => id === way[part]);
    return make(
      "label",
      {},
      make("span", { textContent: name }),
      select,
      make("span", { className: "small", textContent: note }),
    );
  };
  $("ramp").replaceChildren(
    pickOne("Ramp", "ramp", Layout.RAMPS),
    pickOne("Floor", "floor", Layout.FLOORS),
    pickOne("Moving lights beside it", "beams", Layout.BEAMS),
    ...(way.beams === "off" ? [] : [pickOne("How they move", "moves", Layout.MOVES)]),
  );
  if (held) $("ramp").querySelector(`[data-key="${held}"]`)?.focus();
}
function setArea(next) {
  if (next === "ring" && !places?.ring) return;
  area = next;
  eye = { ...looks[area].front };
  for (const node of document.querySelectorAll("[data-area]"))
    node.setAttribute("aria-pressed", String(node.dataset.area === area));
  viewButtons("front");
}
function viewButtons(chosen) {
  $("views").replaceChildren(
    ...Object.entries(looks[area]).map(([id, { name }]) => {
      const node = button(name, "view" + id, () => {
        eye = { ...looks[area][id] };
        viewButtons(id);
        redraw();
      });
      node.setAttribute("aria-pressed", String(id === chosen));
      return node;
    }),
  );
}

// ---- My stages -----------------------------------------------------------
const now = () => JSON.stringify([$("name").value, way, pieces]);
const unsaved = () => pieces.length > 0 && now() !== saved;
function mine() {
  const all = Designs.list();
  $("mine").replaceChildren(
    ...(all.length
      ? all.map(({ id, name, art, build }) => {
          const card = make("article", { className: id === editing ? "is-open" : "" });
          card.dataset.design = id;
          if (art) card.append(make("img", { src: art, alt: "", width: 240, height: 135 }));
          card.append(
            make("b", { textContent: name }),
            button("Change", "open" + id, () => open(build, id)),
            button("Delete", "drop" + id, (event) => {
              const node = event.currentTarget;
              if (node.dataset.sure !== "yes") {
                node.dataset.sure = "yes";
                node.textContent = "Really delete?";
                return;
              }
              guarded(() => Designs.remove(id));
              if (editing === id) editing = null;
              mine();
            }),
          );
          return card;
        })
      : [make("p", { className: "small", textContent: "Nothing saved yet." })]),
  );
}
function guarded(work) {
  try {
    return work();
  } catch (error) {
    say(error.message, true);
    return null;
  }
}
async function open(build, id) {
  const before = copy();
  const own = Object.fromEntries(Object.keys(plain).map((part) => [part, build[part] ?? plain[part]]));
  if (!sameWay(own) && !(await enter(tier, own))) return;
  $("name").value = build.name;
  editing = id;
  setArea("stage");
  const clean = cleanBuild(build);
  put(fitted(clean, places), -1, before);
  const gone = clean.pieces.length - pieces.length;
  saved = now();
  say(gone ? `${gone} of its pieces don't fit this building. Choose a bigger one to see them.` : "");
  mine();
  scrollTo({ top: 0 });
}
// A small picture for the booking board, from where the fans sit.
function portrait() {
  house.restage({ pieces });
  const big = make("canvas", { width: 1280, height: 720 }),
    small = make("canvas", { width: 320, height: 180 });
  const keep = [eye, area];
  [eye, area] = [looks.stage.front, "stage"];
  const ok = house.survey(big.getContext("2d"), view(), 0);
  [eye, area] = keep;
  if (!ok) return "";
  const c = small.getContext("2d");
  c.imageSmoothingQuality = "high";
  c.drawImage(big, 0, 0, 320, 180);
  return small.toDataURL("image/webp", 0.72);
}
function save() {
  if ($("save").disabled) return;
  const name = $("name").value.replace(/\s+/g, " ").trim();
  if (!name) return say("Give the stage a name first.", true);
  const build = cleanBuild(asBuild(name));
  const id = guarded(() => Designs.save(build, { art: portrait(), instead: editing }));
  if (!id) return;
  editing = id;
  $("name").value = build.name;
  saved = now();
  mine();
  say("Saved. It's on the booking board now, under Stage, lights and fireworks.");
  redraw();
}

// ---- The page ------------------------------------------------------------
for (const [id, { name }] of Object.entries(TIERS)) $("building").add(new Option(name, id));
$("building").value = tier;
$("building").onchange = () => changeBuilding($("building").value);
$("start").add(new Option("Nothing", "nothing"));
for (const id of Object.keys(ideas))
  $("start").add(new Option(Layout.STAGES.find((stage) => stage.id === id)?.name ?? id, id));
$("start").onchange = async () => {
  const id = $("start").value;
  if (!house) return;
  const before = copy(),
    { ramp, floor, beams, moves } = Layout.stageOf({ stage: id }),
    its = id === "nothing" ? plain : { ramp, floor, beams, moves };
  if (!sameWay(its) && !(await enter(tier, its))) return;
  const next = Object.hasOwn(ideas, id) ? ideas[id](places.stage) : [];
  editing = null;
  if (id !== "nothing") $("name").value = "My " + $("start").selectedOptions[0].textContent.toLowerCase();
  setArea("stage");
  put(next, -1, before);
  say(next.length ? "Everything on it can be moved, changed or deleted." : "");
  mine();
};
for (const [group, name] of [
  ...groups.filter(([id]) => id === "scaffolding"),
  ...groups.filter(([id]) => id !== "scaffolding"),
])
  $("shelf").append(
    make(
      "fieldset",
      {},
      make("legend", { textContent: name }),
      ...shelf
        .filter((entry) => entry.group === group)
        .map((entry) => {
          const node = button(entry.name, "shelf" + entry.id, () => add(entry));
          node.dataset.shelf = entry.id;
          return node;
        }),
    ),
  );
for (const node of document.querySelectorAll("[data-area]"))
  node.onclick = () => {
    setArea(node.dataset.area);
    picked = -1;
    refresh(false);
  };
$("undo").onclick = () => step(past, ahead);
$("redo").onclick = () => step(ahead, past);
$("save").onclick = save;
$("play").onclick = () => {
  playing = !playing;
  since = 0;
  $("play").setAttribute("aria-pressed", String(playing));
  $("play").textContent = playing ? "Stop the lights" : "Play the lights";
  redraw();
};
if (!motion()) {
  $("play").disabled = true;
  $("play").title = "Reduced motion is on, so the lights keep still";
}

const marks = $("marks");
let drag = null;
const spotOf = (event) => {
  const { left, top, width, height } = marks.getBoundingClientRect();
  return [((event.clientX - left) / width) * 2 - 1, 1 - ((event.clientY - top) / height) * 2];
};
marks.onpointerdown = (event) => {
  if (!house || event.button) return;
  marks.setPointerCapture(event.pointerId);
  const from = view(),
    line = sight(from, ...spotOf(event), shape),
    shift = shiftOf(over());
  // `struck` is given only what is in this area.
  const mine = pieces.filter(inArea),
    own = pieces.indexOf(mine[struck(line, mine, shift)]);
  if (own < 0) {
    drag = { eye: { ...eye }, x: event.clientX, y: event.clientY };
    if (picked >= 0) pick(-1);
    return;
  }
  const way = minus(from.aim, from.from),
    centre = plus(pieces[own].at, shift),
    grip = onPlane(line, centre, way);
  drag = { piece: own, way, centre, shift, off: grip ? minus(grip, centre) : [0, 0, 0] };
  pick(own);
};
marks.onpointermove = (event) => {
  if (!drag || !house) return;
  if (drag.eye) {
    eye.turn = drag.eye.turn - (event.clientX - drag.x) * 0.005;
    eye.up = min(1.4, max(-1, drag.eye.up + (event.clientY - drag.y) * 0.004));
    if (!over()) eye.up = max(-0.12, eye.up);
    viewButtons("");
    return redraw();
  }
  const to = onPlane(sight(view(), ...spotOf(event), shape), drag.centre, drag.way);
  if (!to) return;
  const { piece, off, shift } = drag;
  during((list) => moved(list, piece, minus(minus(to, off), shift)));
};
marks.onpointerup = marks.onpointercancel = () => {
  drag = null;
  settle();
};
marks.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    eye.far = min(34, max(5, eye.far * (1 + event.deltaY * 0.001)));
    redraw();
  },
  { passive: false },
);
marks.onkeydown = (event) => {
  const far = event.shiftKey ? 0.5 : 0.1;
  const ways = {
    ArrowLeft: [-far, 0, 0],
    ArrowRight: [far, 0, 0],
    ArrowUp: [0, far, 0],
    ArrowDown: [0, -far, 0],
    PageUp: [0, 0, -far],
    PageDown: [0, 0, far],
  };
  if (ways[event.key] && pieces[picked]) nudge(ways[event.key]);
  else if ((event.key === "Delete" || event.key === "Backspace") && pieces[picked]) remove();
  else if (event.key === "Escape") pick(-1);
  else return;
  event.preventDefault();
};
addEventListener("keydown", (event) => {
  if (!(event.ctrlKey || event.metaKey) || /^(text|)$/.test(event.target.type ?? "none")) return;
  const key = event.key.toLowerCase();
  if (key === "z") event.shiftKey ? step(ahead, past) : step(past, ahead);
  else if (key === "y") step(ahead, past);
  else if (key === "d" && pieces[picked]) duplicate();
  else return;
  event.preventDefault();
});
addEventListener("beforeunload", (event) => {
  if (unsaved()) event.preventDefault();
});

viewButtons("front");
mine();
tools();
const wanted = new URLSearchParams(location.search);
if (Object.hasOwn(TIERS, wanted.get("building") ?? "")) tier = wanted.get("building");
if (await enter(tier)) {
  const id = wanted.get("stage"),
    build = Designs.get(id);
  if (build) await open(build, id);
  else refresh();
}
document.documentElement.dataset.ready = "yes";
