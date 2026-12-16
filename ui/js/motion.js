/*
  Ringmaster motion: the few animations the game uses, in one place.

  Every page writes its final figures first and animates afterwards, so a
  page that never animates is still complete and correct. Nothing here
  changes saved data. All of it is off when the player has asked for reduced
  motion, in the game's settings or in their system.
*/
(function () {
  const SEGMENT_MS = 750,
    COUNT_MS = 600;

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
    all at once.
  */
  function revealShow({ segments, scores, headline, extras = [], skipHost }) {
    const root = segments[0]?.parentElement;
    const finishAll = [];
    const complete = () => {
      finishAll.splice(0).forEach((finish) => finish());
      segments.forEach((segment) => segment.classList.remove("rm-waiting"));
      extras.forEach((extra) => extra.classList.remove("rm-waiting"));
      document.getElementById("skipReveal")?.remove();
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
    skip.onclick = stop;

    segments.forEach((segment, i) => {
      timers.push(
        setTimeout(() => {
          segment.classList.remove("rm-waiting");
          segment.classList.add("rm-arrive");
          if (scores[i]) finishAll.push(countUp(scores[i], scoreFinals[i], { duration: SEGMENT_MS * 0.7 }));
        }, i * SEGMENT_MS),
      );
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
        timers.push(setTimeout(stop, COUNT_MS + 100));
      }, segments.length * SEGMENT_MS),
    );
    return stop;
  }

  window.RingmasterMotion = Object.freeze({ SEGMENT_MS, COUNT_MS, enabled, countUp, stagger, revealShow });
})();
