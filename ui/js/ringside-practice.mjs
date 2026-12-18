// A separate, disposable clock. Never write into the booked cast or
// schedule, or feed a practice input to the menu behind the dialog.
import { runner, drill, motionName } from "./ringside-movement.mjs";
import { buildWidth } from "./ringside-model.mjs";

function padState() {
  let pad;
  try {
    pad = [...(navigator.getGamepads?.() || [])].find((p) => p && p.connected !== false);
  } catch {
    // A browser may block gamepad access in embedded pages.
    return null;
  }
  if (!pad) return null;
  const button = (i) => !!pad.buttons[i]?.pressed;
  const axis = (i) => Number(pad.axes[i] || 0);
  const stick = Math.hypot(axis(0), axis(1));
  const gain = stick > 0.2 ? Math.min(1, (stick - 0.2) / 0.8) / stick : 0;
  return {
    x: +button(15) - button(14) || axis(0) * gain,
    z: +button(13) - button(12) || axis(1) * gain,
    turn: Math.abs(axis(2)) > 0.21 ? axis(2) : 0,
    run: button(7),
    lock: button(6),
    demo: button(0),
    exit: button(1),
    next: button(2),
    tire: button(3),
  };
}
export function mountPractice(player, m, draw, exit) {
  const canvas = player.querySelector("canvas");
  const cast = m.teams.flat();
  const bar = document.createElement("div");
  bar.id = "practiceBar";
  bar.innerHTML = `<button class="primary" id="drill">Run drill</button>
    <button class="secondary" id="switchActor">Switch wrestler</button>
    <button class="secondary" id="practiceFatigue" aria-pressed="false">Force fatigue</button>
    <span id="practiceHelp"></span>
    <button class="secondary" id="exitPractice">Back to match</button>`;
  player.append(bar);
  player.dataset.practice = "";
  const find = (id) => bar.querySelector("#" + id);
  const demo = find("drill"),
    tired = find("practiceFatigue");
  const session = { actor: 0, runner: runner() };
  let route,
    last,
    raf,
    forced = false,
    slowFrames = 0,
    priorPad = padState();
  const keys = new Set();
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const clear = () => {
    keys.clear();
    last = undefined;
  };
  function automate(on) {
    route = on ? drill() : null;
    demo.textContent = on ? "Stop drill" : "Run drill";
  }
  function next() {
    session.actor = (session.actor + 1) % cast.length;
    session.runner = runner(forced ? 0.96 : 0);
    automate(false);
  }
  function fatigue() {
    forced = !forced;
    tired.textContent = forced ? "Release fatigue" : "Force fatigue";
    tired.setAttribute("aria-pressed", String(forced));
  }
  function toggle() {
    if (!route) session.runner = runner(forced ? 0.96 : 0);
    automate(!route);
  }
  demo.onclick = toggle;
  find("switchActor").onclick = next;
  tired.onclick = fatigue;
  find("exitPractice").onclick = exit;
  const title = canvas.title,
    tabIndex = canvas.tabIndex;
  canvas.tabIndex = -1;
  const description = canvas.getAttribute("aria-label");
  canvas.title = "";
  demo.focus({ preventScroll: true });
  const key = (e) => {
    if (e.type === "keydown" && (e.altKey || e.ctrlKey || e.metaKey)) return;
    if (!/^(Key[WASDCQE]|Arrow(Up|Down|Right|Left)|Shift(Left|Right))$/.test(e.code)) return;
    if (!e.code.startsWith("Shift")) e.preventDefault();
    if (e.type === "keydown") keys.add(e.code);
    else keys.delete(e.code);
  };
  player.addEventListener("keydown", key, options);
  window.addEventListener("keyup", key, options);
  window.addEventListener("blur", clear, options);
  document.addEventListener("visibilitychange", clear, options);
  const down = (a, b) => +(keys.has(a) || keys.has(b));
  const help = find("practiceHelp");
  let usingPad;
  function tickPractice(now) {
    if (!player.open || listeners.signal.aborted) return;
    if (document.hidden) {
      clear();
      raf = requestAnimationFrame(tickPractice);
      return;
    }
    const elapsed = last == null ? 0 : Math.max(0, (now - last) / 1000);
    last = now;
    if (elapsed > 0.075) slowFrames++;
    canvas.dataset.quality = slowFrames >= 3 ? "half" : "full";
    const pad = padState();
    const edge = (name) => pad?.[name] && !priorPad?.[name];
    if (edge("exit")) return exit();
    if (edge("next")) next();
    if (edge("demo")) toggle();
    if (edge("tire")) fatigue();
    priorPad = pad;
    const showPad = !!pad && !keys.size;
    if (usingPad !== showPad) {
      usingPad = showPad;
      help.textContent = showPad
        ? "Sticks to move and turn · RT run · LT strafe · A drill · X switch · Y fatigue · B return"
        : "WASD or arrows to move · Shift to run · Hold C to strafe · Q / E to turn";
    }
    let intent = {
      x: down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft") || pad?.x || 0,
      z: down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp") || pad?.z || 0,
      run: down("ShiftLeft", "ShiftRight") || pad?.run,
      lock: keys.has("KeyC") || pad?.lock,
      turn: +keys.has("KeyE") - keys.has("KeyQ") || pad?.turn || 0,
    };
    const before = session.runner.state();
    if (route && (intent.x || intent.z || intent.turn)) automate(false);
    if (route) {
      const input = route(before);
      if (!input) automate(false);
      else intent = input;
    }
    if (forced) intent.wear = 0.96;
    const actor = cast[session.actor];
    const scale = { x: buildWidth(actor.look) };
    const state = session.runner.advance(intent, Math.min(0.12, elapsed), scale);
    if (Math.floor(state.phase) > Math.floor(before.phase) && Math.hypot(state.vx, state.vz) > 0.33)
      window.RingmasterSound.play("footstep", {
        foot: Math.floor(before.phase) % 2,
        gain: Math.min(0.85, Math.hypot(state.vx, state.vz) * 0.31),
      });
    const label = motionName(state, intent.lock);
    session.demo = !!route;
    canvas.dataset.gait = label;
    canvas.setAttribute("aria-label", actor.name + " · Ring practice · " + label);
    draw({ practice: session, t: 8, time: state.time, label });
    if (canvas.dataset.scene !== "3d") return exit();
    raf = requestAnimationFrame(tickPractice);
  }
  raf = requestAnimationFrame(tickPractice);
  return () => {
    cancelAnimationFrame(raf);
    listeners.abort();
    canvas.title = title;
    canvas.tabIndex = tabIndex;
    if (description == null) canvas.removeAttribute("aria-label");
    else canvas.setAttribute("aria-label", description);
    delete canvas.dataset.gait;
    delete canvas.dataset.action;
    delete player.dataset.practice;
    bar.remove();
  };
}
