/*
  Controller and TV support for every page (loaded by ringmaster-shell.js).

  A gamepad moves focus between controls by direction and works the page:
    D-pad / left stick  move between controls
    A                   select (a dropdown or number is changed with up/down, then A to keep, B to cancel)
    B                   back: closes an open dialog or folded section first, then the previous page
    LB / RB             previous / next page in the main navigation
    Menu (Start)        jump to the page's main action (Run show, Advance week, ...)
    View (Select)       jump to the main navigation
    Right stick, LT/RT  scroll
  In TV mode (Settings on the main menu) a TV remote's arrow keys move focus the same way,
  and Backspace goes back. Nothing here changes the game: it only focuses and clicks.

  Standard mapping: 0 A, 1 B, 4 LB, 5 RB, 6 LT, 7 RT, 8 View, 9 Menu, 12-15 up/down/left/right.
*/
(() => {
  if (window.RingmasterPad) return;
  const FOCUSABLE =
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';
  const REPEAT_DELAY = 380,
    REPEAT_EVERY = 120,
    DEAD_ZONE = 0.5,
    SCROLL_SPEED = 26;
  const page = location.pathname.split("/").pop() || "main_menu.html";
  const settings = () => {
    try {
      return JSON.parse(localStorage.getItem("ringmaster_settings") || "{}");
    } catch {
      return {};
    }
  };
  let editing = null; // { el, original } while a dropdown or number is being changed
  document.body.classList.toggle("tv-mode", !!settings().tvMode);

  function usable(el) {
    if (!el || !el.isConnected || el.matches(":disabled") || el.closest("[hidden], [inert], [aria-hidden=\"true\"], [aria-disabled=\"true\"], .rm-waiting, .pad-hints")) return false;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const style = getComputedStyle(el);
    return style.visibility !== "hidden" && style.display !== "none";
  }
  // An open dialog keeps focus inside it, as a modal should.
  const scope = () => [...document.querySelectorAll("dialog[open]")].pop() || document;
  const candidates = () => [...scope().querySelectorAll(FOCUSABLE)].filter((el) => usable(el) && el.tabIndex >= 0);
  const current = () => {
    const el = document.activeElement;
    return el && el !== document.body && usable(el) && scope().contains(el) ? el : null;
  };
  const centre = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

  // The first control worth landing on: on screen, and past the site header if possible.
  function first() {
    const all = candidates(),
      onScreen = all.filter((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight;
      }),
      pool = onScreen.length ? onScreen : all;
    return pool.find((el) => !el.closest(".rm-header")) || pool[0] || null;
  }

  function focus(el) {
    if (!el) return null;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
    return el;
  }

  // The nearest control in a direction: strictly beyond the current one, same row or column first.
  function nearest(from, dir) {
    const a = from.getBoundingClientRect(),
      ac = centre(a);
    let best = null,
      bestScore = Infinity;
    for (const el of candidates()) {
      if (el === from || el.contains(from) || from.contains(el)) continue;
      const b = el.getBoundingClientRect(),
        bc = centre(b);
      let gap, apart;
      if (dir === "right" || dir === "left") {
        gap = dir === "right" ? b.left - a.right : a.left - b.right;
        if (gap < -Math.min(a.width, b.width) / 2 || (dir === "right" ? bc.x <= ac.x : bc.x >= ac.x)) continue;
        apart = Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom));
      } else {
        gap = dir === "down" ? b.top - a.bottom : a.top - b.bottom;
        if (gap < -Math.min(a.height, b.height) / 2 || (dir === "down" ? bc.y <= ac.y : bc.y >= ac.y)) continue;
        apart = Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right));
      }
      const score = Math.max(0, gap) + apart * 3 + Math.hypot(bc.x - ac.x, bc.y - ac.y) * 0.01;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }
    return best;
  }

  function move(dir) {
    if (validEdit()) return change(dir === "down" || dir === "right" ? 1 : -1);
    const from = current();
    if (!from) return focus(first());
    const next = nearest(from, dir);
    if (next) return focus(next);
    // Nothing that way: let up and down reach text below or above the last control.
    if (dir === "up" || dir === "down") scrollBy({ top: (dir === "down" ? 1 : -1) * innerHeight * 0.4 });
    return null;
  }

  // Dropdowns and numbers change with up/down; the page hears about it only when A keeps it.
  const editable = (el) => el.tagName === "SELECT" || (el.tagName === "INPUT" && !el.readOnly && ["number", "range"].includes(el.type));
  function validEdit() {
    if (editing && (!usable(editing.el) || !scope().contains(editing.el) || document.activeElement !== editing.el)) finish(false);
    return !!editing;
  }
  function begin(el) {
    editing = { el, original: el.value };
    el.classList.add("pad-editing");
    hints();
  }
  function change(delta) {
    const el = editing.el;
    if (el.tagName === "SELECT") {
      let i = el.selectedIndex;
      do i += delta;
      while (i >= 0 && i < el.options.length && el.options[i].disabled);
      if (i >= 0 && i < el.options.length) el.selectedIndex = i;
    } else {
      try {
        if (delta > 0) el.stepUp();
        else el.stepDown();
      } catch {}
    }
    return el;
  }
  function finish(keep) {
    const { el, original } = editing;
    editing = null;
    el.classList.remove("pad-editing");
    hints();
    if (!keep) {
      el.value = original;
      return;
    }
    if (el.value === original) return;
    const id = el.id,
      rect = el.getBoundingClientRect();
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    settle(id, rect);
  }

  // Pages often redraw after a click or a change; put focus back where the player was.
  function settle(id, rect) {
    setTimeout(() => {
      if (current()) return;
      const again = id && document.getElementById(id);
      if (again && usable(again)) return focus(again);
      const c = centre(rect);
      const near = candidates().sort(
        (x, y) =>
          Math.hypot(centre(x.getBoundingClientRect()).x - c.x, centre(x.getBoundingClientRect()).y - c.y) -
          Math.hypot(centre(y.getBoundingClientRect()).x - c.x, centre(y.getBoundingClientRect()).y - c.y),
      )[0];
      focus(near || first());
    }, 60);
  }

  function activate() {
    if (validEdit()) return finish(true);
    const el = current();
    if (!el) return focus(first());
    if (editable(el)) return begin(el);
    if (
      (el.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "reset", "file", "color"].includes(el.type)) ||
      el.tagName === "TEXTAREA"
    ) {
      // Text is typed with the console's own keyboard, which opens on a focused field.
      el.select?.();
      return el;
    }
    const id = el.id,
      rect = el.getBoundingClientRect();
    el.click();
    settle(id, rect);
    return el;
  }

  function back() {
    if (validEdit()) return finish(false);
    const dialog = [...document.querySelectorAll("dialog[open]")].pop();
    if (dialog) {
      // Match Escape semantics: a viewer can consume cancel to exit an inner
      // replay or practice state instead of closing the whole match.
      if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
      return "dialog";
    }
    const folded = document.activeElement?.closest?.("details[open]") || document.querySelector("details.pagemenu[open]");
    if (folded) {
      folded.open = false;
      focus(folded.querySelector("summary"));
      return "details";
    }
    if (page === "main_menu.html") return null;
    if (history.length > 1) history.back();
    else location.href = "campaign_dashboard.html";
    return "page";
  }

  function turnPage(step) {
    // Page shortcuts cannot bypass a dialog, confirmation or unsaved edit.
    if (scope() !== document || validEdit()) return;
    const links = [...document.querySelectorAll(".rm-nav a")];
    if (!links.length) return;
    const at = links.findIndex((a) => a.getAttribute("aria-current") === "page"),
      n = links.length;
    location.href = links[at < 0 ? (step > 0 ? 0 : n - 1) : (at + step + n) % n].href;
  }
  function mainAction() {
    if (validEdit()) return editing.el;
    const all = candidates();
    return focus(all.find((el) => el.matches("[data-pad-primary]")) || all.find((el) => el.matches(".primary")) || first());
  }
  const toNav = () => validEdit() ? editing.el : focus(candidates().find((el) => el.closest(".rm-nav")) || first());

  // The hint bar and the pad look appear while a controller or remote is in use.
  let bar = null;
  function hints() {
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "pad-hints";
      bar.setAttribute("aria-hidden", "true");
      document.body.append(bar);
    }
    bar.innerHTML = editing
      ? "<span><b>▲▼</b> Change</span><span><b>A</b> Keep</span><span><b>B</b> Cancel</span>"
      : `<span><b>A</b> Select</span><span><b>B</b> Back</span><span><b>LB</b> <b>RB</b> Pages</span><span><b>☰</b> Main action</span><span><b>R</b> Scroll</span>${settings().tvMode ? "" : "<span class=\"pad-tip\">TV mode: Options on the main menu</span>"}`;
  }
  function padMode(on) {
    if (on === document.body.classList.contains("input-pad")) return;
    document.body.classList.toggle("input-pad", on);
    if (on) hints();
  }
  let lastPointer = null;
  addEventListener("mousemove", (ev) => {
    if (lastPointer && Math.hypot(ev.screenX - lastPointer.x, ev.screenY - lastPointer.y) > 6) padMode(false);
    lastPointer = { x: ev.screenX, y: ev.screenY };
  });

  // Gamepad polling, with held directions repeating like a keyboard.
  const held = new Map();
  let primed = false,
    raf = 0,
    lastPad = null;
  function resetPad() {
    held.clear();
    primed = false;
    lastPad = null;
    if (editing) finish(false);
  }
  function getPad() {
    try {
      return [...(navigator.getGamepads?.() || [])].find((p) => p && p.connected !== false) || null;
    } catch {
      return null; // gamepad access may be unavailable or policy-blocked
    }
  }
  function edge(key, down, now, repeats, action) {
    const state = held.get(key);
    if (!down) {
      held.delete(key);
      return;
    }
    if (!state) {
      held.set(key, { at: now, next: now + REPEAT_DELAY, live: primed });
      if (primed) action();
      return;
    }
    if (!state.live) return; // held since the page opened: wait for a release
    if (repeats && now >= state.next) {
      state.next = now + REPEAT_EVERY;
      action();
    }
  }
  function poll(now) {
    const pad = getPad();
    if (!pad) {
      resetPad();
      raf = 0;
      return;
    }
    if (document.hidden) {
      resetPad();
      raf = requestAnimationFrame(poll);
      return;
    }
    const padKey = `${pad.index}:${pad.id}`;
    if (padKey !== lastPad) {
      resetPad();
      lastPad = padKey;
    }
    // Practice owns both sticks and the face buttons. Re-arm the menu
    // on release so the same B press cannot also close the match.
    if (document.getElementById("ringside")?.hasAttribute("data-practice")) {
      resetPad();
      raf = requestAnimationFrame(poll);
      return;
    }
    const pressed = (i) => !!pad.buttons[i]?.pressed,
      axis = (i) => Number(pad.axes[i] || 0);
    const before = held.size;
    const act = (fn) => () => {
      padMode(true);
      fn();
    };
    edge("up", pressed(12) || axis(1) < -DEAD_ZONE, now, true, act(() => move("up")));
    edge("down", pressed(13) || axis(1) > DEAD_ZONE, now, true, act(() => move("down")));
    edge("left", pressed(14) || axis(0) < -DEAD_ZONE, now, true, act(() => move("left")));
    edge("right", pressed(15) || axis(0) > DEAD_ZONE, now, true, act(() => move("right")));
    edge("a", pressed(0), now, false, act(activate));
    edge("b", pressed(1), now, false, act(back));
    edge("lb", pressed(4), now, false, act(() => turnPage(-1)));
    edge("rb", pressed(5), now, false, act(() => turnPage(1)));
    edge("menu", pressed(9), now, false, act(mainAction));
    edge("view", pressed(8), now, false, act(toNav));
    const scroll = (Math.abs(axis(3)) > 0.2 ? axis(3) : 0) + Number(pad.buttons[7]?.value || 0) - Number(pad.buttons[6]?.value || 0);
    if (primed && Math.abs(scroll) > 0.2) {
      padMode(true);
      scrollBy(0, scroll * SCROLL_SPEED);
    }
    if (!primed) primed = true;
    if (before !== held.size || Math.abs(scroll) > 0.2) lastPointer = null;
    raf = requestAnimationFrame(poll);
  }
  const start = () => {
    if (!raf) raf = requestAnimationFrame(poll);
  };
  addEventListener("gamepadconnected", start);
  addEventListener("gamepaddisconnected", () => {
    resetPad();
    if (getPad()) start();
  });
  document.addEventListener("visibilitychange", resetPad);
  addEventListener("blur", resetPad);
  if (getPad()) start();

  // TV remotes send arrow keys: in TV mode they move focus too, outside text fields and dropdowns.
  addEventListener("keydown", (ev) => {
    if (!document.body.classList.contains("tv-mode") || ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const t = ev.target,
      typing = t && (t.tagName === "TEXTAREA" || t.tagName === "SELECT" || (t.tagName === "INPUT" && !["checkbox", "radio", "button", "submit"].includes(t.type)));
    const dir = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }[ev.key];
    if (validEdit() && (dir || ev.key === "Backspace" || ev.key === "Escape" || ev.key === "Enter")) {
      ev.preventDefault();
      if (dir) move(dir);
      else if (ev.key === "Enter") finish(true);
      else finish(false);
    } else if (dir && !typing) {
      ev.preventDefault();
      padMode(true);
      move(dir);
    } else if (ev.key === "Backspace" && !typing) {
      ev.preventDefault();
      back();
    }
  });

  window.RingmasterPad = Object.freeze({ move, activate, back, mainAction, candidates, nearest, turnPage });
})();
