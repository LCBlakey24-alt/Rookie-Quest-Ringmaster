// Opt-in paired viewer for the standing pop-up. It replays one beat of a
// fictional fixture twice with one fixed camera: as the match plays it (the
// run-in pop-up) and with the viewer-only standing form swapped into a copy
// of that beat. Nothing here settles a match, writes a save or changes the
// programme. The landing cue is the programme's own slam sound.
import * as T from "../vendor/three/three.module.min.js";
import { wrestler } from "./ringside-model.mjs";
import { activePoses } from "./ringside-contact.mjs";
import { canvasWidth } from "./ringside-canvas.mjs";

const M = window.RingsideMatch;
const fixture = {
  teams: [
    [{ uid: "0", look: { style: "Powerhouse" }, fatigue: 20 }],
    [{ uid: "1", look: { style: "High flyer" }, fatigue: 30 }],
  ],
  winner: 0,
  finish: "Pin",
  minutes: 5,
  move: "power",
};
const run = M.program(fixture, true);
const tracks = [M.timeline(fixture, 0), M.timeline(fixture, 1)];
const beat = run.chapters
  .map((c) => run.at(c.at).beat)
  .find((b) => b?.key === "powerbomb" && b.form === "popup");
if (!beat) throw Error("The fixture has no pop-up powerbomb");
const standing = { ...beat, form: "standing" };
const slam = run.sounds.find(
  (s) => s.sound === "slam" && Math.abs(s.at - (beat.start + beat.landing * beat.length)) < 1e-6,
);
if (!slam) throw Error("No landing cue on the pop-up");
const cue = slam.at;
// From the end of the exchange before, through the beat, into the next one.
const span = { from: beat.start - 0.6, to: beat.start + beat.length + 1.6 };
const swap = (b) => (b === beat ? standing : b);
function frameAt(time, after) {
  const f = run.at(time);
  return after ? { ...f, beat: swap(f.beat), prev: swap(f.prev), next: swap(f.next) } : f;
}

const view = document.getElementById("view");
const renderer = new T.WebGLRenderer({ canvas: view, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(view.width, view.height, false);
renderer.setScissorTest(true);
const paneWidth = view.width / 2;

// A studio ring: canvas, apron, posts and the far ropes only.
function studio() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x0b1324);
  scene.add(new T.HemisphereLight(0xfffaff, 0x5b6f94, 1.45));
  const key = new T.DirectionalLight(0xfff5e8, 2.1);
  key.position.set(-1.5, 5, 3);
  scene.add(key);
  const half = canvasWidth / 2;
  const mesh = (g, color, x, y, z) => {
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ color }));
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  };
  mesh(new T.BoxGeometry(canvasWidth, 0.06, canvasWidth), 0xd9dde3, 0, -0.03, 0);
  mesh(new T.BoxGeometry(canvasWidth + 0.04, 0.9, canvasWidth + 0.04), 0x11151c, 0, -0.51, 0);
  mesh(new T.BoxGeometry(30, 0.02, 30), 0x0e1829, 0, -0.97, 0);
  for (const x of [-half, half]) {
    mesh(new T.CylinderGeometry(0.05, 0.05, 1.52, 16), 0x425371, x, 0.7, -half);
    mesh(new T.CylinderGeometry(0.05, 0.05, 1.52, 16), 0x425371, x, 0.7, half);
  }
  for (const y of [0.434, 0.858, 1.307]) {
    const rope = mesh(new T.CylinderGeometry(0.022, 0.022, canvasWidth, 10), 0x9b7a20, 0, y, -half);
    rope.rotation.z = Math.PI / 2;
  }
  return scene;
}

// Fictional looks, not real people.
const looks = [
  { frame: "male", build: "Heavy", hair: "Shaved", skin: "#d39a75", gear: "#26324a" },
  { frame: "male", build: "Lean", hair: "Crop", skin: "#8d5a3b", gear: "#1f8fb3" },
];
const panes = await Promise.all(
  [false, true].map(async (after) => {
    const scene = studio();
    const cast = await Promise.all(looks.map((look, side) => wrestler({ uid: `VW${side + 9}00`, look })));
    for (const actor of cast) scene.add(actor.body);
    return { after, scene, cast };
  }),
);

// One fixed side camera for both panes, framed on the run-in's catch.
const camera = new T.PerspectiveCamera(30, paneWidth / view.height, 0.1, 60);
function aim() {
  const rigs = panes[0].cast.map((a) => a.rig);
  const at = activePoses(fixture, tracks, rigs, frameAt(cue, false), M);
  const x = (at[0].x - at[1].x) / 2;
  const z = (at[0].z - at[1].z) / 2;
  // Wide and high enough for the top of the toss and the run-in's back-off.
  camera.position.set(x, 1.35, z + 7.6);
  camera.lookAt(x, 1.22, z);
}
aim();

function render(time) {
  const clock = Math.min(span.to, Math.max(span.from, time));
  panes.forEach(({ after, scene, cast }, i) => {
    const rigs = cast.map((a) => a.rig);
    const poses = activePoses(fixture, tracks, rigs, frameAt(clock, after), M);
    cast.forEach((actor, side) => {
      actor.update(poses[side], side, clock, true);
      actor.light(1, 0, null);
    });
    renderer.setViewport(i * paneWidth, 0, paneWidth, view.height);
    renderer.setScissor(i * paneWidth, 0, paneWidth, view.height);
    renderer.render(scene, camera);
  });
  readout(clock);
  return clock;
}

// Controls and readout.
const scrub = document.getElementById("scrub");
const play = document.getElementById("play");
const speeds = { normal: 1, quarter: 0.25 };
let speed = 1,
  playing = false,
  now = span.from,
  last = 0;
const share = (time) => (time - span.from) / (span.to - span.from);
function mark(time, text, cls = "") {
  const el = document.createElement("div");
  el.className = "mark " + cls;
  el.style.left = `${100 * share(time)}%`;
  el.textContent = text;
  document.getElementById("marks").append(el);
}
mark(beat.start, "beat starts");
mark(cue, "landing cue", "cue");
mark(beat.start + beat.length, "next exchange");
function readout(clock) {
  scrub.value = String(Math.round(1000 * share(clock)));
  document.getElementById("clock").textContent = `${(clock - beat.start).toFixed(2)} s into the beat`;
  const to = cue - clock;
  document.getElementById("cue").textContent =
    Math.abs(to) < 0.02
      ? "at the landing cue"
      : to > 0
        ? `${to.toFixed(2)} s to the landing cue`
        : `${(-to).toFixed(2)} s after the landing cue`;
}
function setSpeed(name) {
  speed = speeds[name];
  for (const id of Object.keys(speeds))
    document.getElementById(id).setAttribute("aria-pressed", String(id === name));
  document.getElementById("speedText").textContent = name === "normal" ? "1× speed" : "¼× speed";
}
function toggle(on = !playing) {
  playing = on;
  play.textContent = playing ? "Pause" : "Play";
  last = performance.now();
  if (playing) requestAnimationFrame(tick);
}
function tick(stamp) {
  if (!playing) return;
  now += ((stamp - last) / 1000) * speed;
  last = stamp;
  if (now > span.to) now = span.from;
  render(now);
  requestAnimationFrame(tick);
}
play.addEventListener("click", () => toggle());
for (const id of Object.keys(speeds))
  document.getElementById(id).addEventListener("click", () => setSpeed(id));
scrub.addEventListener("input", () => {
  toggle(false);
  now = span.from + (scrub.value / 1000) * (span.to - span.from);
  render(now);
});
document.addEventListener("keydown", (e) => {
  if (e.code === "Space" && e.target === document.body) {
    e.preventDefault();
    toggle();
  }
});

render(now);
document.getElementById("status").textContent = "Ready. Press Play, or drag the timeline.";
// For deterministic capture and tests.
window.ringsideViewer = Object.freeze({
  span: { ...span, cue, start: beat.start, length: beat.length },
  render,
  setSpeed,
});
