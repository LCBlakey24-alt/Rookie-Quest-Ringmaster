/*
  Ringmaster motion: the few animations the game uses, in one place.

  Every page writes its final figures first and animates afterwards, so a
  page that never animates is still complete and correct. Nothing here
  changes saved data. All of it is off when the player has asked for reduced
  motion, in the game's settings or in their system.
*/
(function () {
  const SEGMENT_MS = 750,
    CARD_MS = 2200,
    ENTRANCE_MS = 1500,
    COUNT_MS = 600;
  // Sound follows the playback; it is a separate setting and never required.
  const sound = (cue, options) => window.RingmasterSound && window.RingmasterSound.play(cue, options);
  const say = (call) => call && window.RingmasterVoice && window.RingmasterVoice.say(call.id, call.vars);
  const heatOf = (score) => Math.max(0, Math.min(1, (Number(score) - 40) / 50));

  function enabled() {
    // The saved setting is read directly: the page shell applies it to the
    // body only after page scripts like the night report have already run.
    try {
      if (JSON.parse(localStorage.getItem("ringmaster_settings") || "{}").reduceMotion) return false;
    } catch {}
    return !(
      document.body.classList.contains("reduce-motion") ||
      (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    );
  }

  // Counts a figure up (or down) to its final value. Returns a function that finishes it at once.
  function countUp(element, to, { from = 0, duration = COUNT_MS, format = (n) => String(Math.round(n)) } = {}) {
    const finish = () => {
      element.textContent = format(to);
      element.removeAttribute("data-counting");
    };
    if (!element || !enabled() || from === to) {
      if (element) finish();
      return () => {};
    }
    let frame = 0,
      done = false;
    const started = performance.now();
    element.setAttribute("data-counting", "true");
    const step = (now) => {
      if (done) return;
      const t = Math.min(1, (now - started) / duration),
        eased = 1 - Math.pow(1 - t, 3);
      element.textContent = format(from + (to - from) * eased);
      if (t < 1) frame = requestAnimationFrame(step);
      else finish();
    };
    frame = requestAnimationFrame(step);
    return () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(frame);
      finish();
    };
  }

  // Fades a list of elements in, one after another.
  function stagger(elements, gap = 60) {
    if (!enabled()) return;
    [...elements].forEach((element, i) => {
      element.classList.add("rm-enter");
      element.style.animationDelay = `${i * gap}ms`;
    });
  }

  /*
    The night report: segments arrive one at a time with their scores counting
    up, then the headline figures land. The page is already fully written;
    this only hides it and plays it back. "Skip" (or reduced motion) shows it
    all at once. Before the main event each of its wrestlers makes an entrance.
  */
  function revealShow({ segments, scores, headline, extras = [], cards = [], entrance = null, calls = [], closing = null, skipHost }) {
    const root = segments[0]?.parentElement;
    const finishAll = [];
    const complete = () => {
      finishAll.splice(0).forEach((finish) => finish());
      segments.forEach((segment) => segment.classList.remove("rm-waiting"));
      extras.forEach((extra) => extra.classList.remove("rm-waiting"));
      document.getElementById("skipReveal")?.remove();
      document.getElementById("tvStage")?.remove();
      document.getElementById("entranceStage")?.remove();
      if (root) root.dataset.reveal = "done";
    };
    if (!enabled() || !segments.length) {
      complete();
      return complete;
    }
    const timers = [];
    root.dataset.reveal = "playing";
    segments.forEach((segment) => segment.classList.add("rm-waiting"));
    extras.forEach((extra) => extra.classList.add("rm-waiting"));
    const finals = headline.map(({ element }) => element.textContent);
    headline.forEach(({ element }) => (element.textContent = "…"));
    const scoreFinals = scores.map((score) => Number(score.textContent));
    scores.forEach((score) => (score.textContent = "0"));

    const skip = document.createElement("button");
    skip.id = "skipReveal";
    skip.type = "button";
    skip.className = "secondary rm-skip";
    skip.textContent = "Skip to the results";
    skipHost.prepend(skip);

    let stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      timers.forEach(clearTimeout);
      headline.forEach(({ element }, i) => (element.textContent = finals[i]));
      scores.forEach((score, i) => (score.textContent = String(scoreFinals[i])));
      complete();
    };
    // Skipping also silences the commentary; a playback that ends by itself lets the last line finish.
    const skipNow = () => {
      if (!stopped && window.RingmasterVoice) window.RingmasterVoice.hush();
      stop();
    };
    skip.onclick = skipNow;

    // The main event's wrestlers come out one at a time: a spotlight, their portrait, name and theme.
    const enter = (who) => {
      document.getElementById("entranceStage")?.remove();
      const stage = document.createElement("div");
      stage.id = "entranceStage";
      stage.className = "entrance-stage";
      stage.setAttribute("role", "presentation");
      stage.innerHTML = '<div class="entrance-light" aria-hidden="true"></div><figure class="entrance-figure"><div class="entrance-photo" aria-hidden="true"></div><figcaption><span class="entrance-kicker">Making their way to the ring</span><b class="entrance-name"></b><small class="entrance-line"></small></figcaption></figure>';
      const figure = stage.querySelector(".entrance-figure"),
        photo = stage.querySelector(".entrance-photo");
      figure.dataset.entrance = who.id || who.name;
      const cutout = window.RingmasterTalent?.fullBody(who.id);
      if (cutout) {
        photo.classList.add("entrance-cutout");
        photo.style.backgroundImage = `url("${cutout}")`;
      } else if (who.style) photo.setAttribute("style", who.style);
      else {
        photo.classList.add("tv-photo-empty");
        photo.textContent = String(who.name || "?").slice(0, 1);
      }
      stage.querySelector(".entrance-name").textContent = who.name;
      stage.querySelector(".entrance-line").textContent = who.line || "";
      stage.onclick = skipNow;
      document.body.append(stage);
      sound("stinger", { seed: who.id || who.name });
      if (who.first) say({ id: "announcer.main-event" });
      say(who.title ? { id: "announcer.entrance-champion", vars: { name: who.name, title: who.title } } : { id: "announcer.entrance", vars: { name: who.name } });
    };
    // A match is announced first: its broadcast card fills the screen, then the result arrives.
    const announce = (card) => {
      document.getElementById("entranceStage")?.remove();
      document.getElementById("tvStage")?.remove();
      const stage = document.createElement("div");
      stage.id = "tvStage";
      stage.className = "tv-stage";
      stage.setAttribute("role", "presentation");
      stage.append(card.cloneNode(true));
      stage.onclick = skipNow;
      document.body.append(stage);
      sound("bell", { times: 1 });
    };
    let at = 0;
    segments.forEach((segment, i) => {
      if (entrance && entrance.index === i)
        for (const [n, who] of entrance.wrestlers.entries()) {
          timers.push(setTimeout(() => enter({ ...who, first: n === 0 }), at));
          at += ENTRANCE_MS;
        }
      if (cards[i]) {
        timers.push(setTimeout(() => announce(cards[i]), at));
        at += CARD_MS;
      }
      timers.push(
        setTimeout(() => {
          document.getElementById("tvStage")?.remove();
          segment.classList.remove("rm-waiting");
          segment.classList.add("rm-arrive");
          segment.scrollIntoView({ block: "nearest", behavior: "smooth" });
          if (scores[i]) finishAll.push(countUp(scores[i], scoreFinals[i], { duration: SEGMENT_MS * 0.7 }));
          if (cards[i]) sound("bell", { times: 3 });
          say(calls[i]);
          sound("crowd", { heat: heatOf(scoreFinals[i]) });
        }, at),
      );
      at += SEGMENT_MS;
    });
    timers.push(
      setTimeout(() => {
        headline.forEach(({ element, value, format }, i) => {
          if (Number.isFinite(value)) finishAll.push(countUp(element, value, { format }));
          else element.textContent = finals[i];
          element.classList.add("rm-land");
        });
        extras.forEach((extra) => {
          extra.classList.remove("rm-waiting");
          extra.classList.add("rm-arrive");
        });
        const overall = headline.find(({ value }) => Number.isFinite(value));
        sound("thud");
        if (overall) sound("crowd", { heat: heatOf(overall.value) });
        say(closing);
        timers.push(setTimeout(stop, COUNT_MS + 100));
      }, at),
    );
    return stop;
  }

  window.RingmasterMotion = Object.freeze({ SEGMENT_MS, CARD_MS, ENTRANCE_MS, COUNT_MS, enabled, countUp, stagger, revealShow });
})();
