(() => {
  const M = window.RingsideMatch;
  const impactCue = (cue) => cue.sound === "strike" || cue.sound === "slam";
  // Only the contacts already shown in this cut are eligible. Replay the
  // original clock so a TV edit cannot jump over a minute during the clip.
  function lastImpact(schedule, now) {
    const cue = schedule.sounds.findLast((c) => c.at <= now && impactCue(c));
    if (!cue) return;
    const hit = schedule.at(cue.at).time;
    const span = schedule.sourceSpan?.(cue.at);
    return {
      hit,
      from: Math.max(span?.from ?? 0, hit - 1.4),
      to: Math.min(span?.to ?? schedule.duration, hit + Math.min(0.8, now - cue.at)),
    };
  }

  function install({ card, show, roster, stopReveal = () => {} }) {
    const list = M.bouts(card, roster);
    if (!list.length) return;
    const trigger = document.getElementById("playMatches");
    trigger.hidden = false;
    trigger.textContent = show.archive ? "Replay matches" : "Watch matches";
    const player = document.createElement("dialog");
    player.id = "ringside";
    player.setAttribute("aria-label", show.name + " · Ringside");
    player.innerHTML = `<canvas width="1280" height="720" role="img" aria-label="Animated match"></canvas>
      <span class="rm-announcement" aria-live="polite"></span>
      <input type="range" id="timecode" min="0" step=".01" max="${M.duration}" value="0" aria-label="Match time">
      <div class="playbar">
        <button class="primary" id="togglePlay">Play</button>
        <button class="secondary" id="skipOpening" hidden>Skip opening</button>
        <select id="bout" aria-label="Choose match"></select>
        <select id="length" aria-label="Match coverage"><option value="short">Highlights</option><option value="full">Full match</option></select>
        <button class="secondary" id="matchView" aria-haspopup="dialog">Try 3D</button>
        <select id="angle" aria-label="Camera angle" hidden>
          <option value="broadcast">Broadcast</option><option value="impact">Impact</option><option value="hard">Hard camera</option>
          <option value="mat">Ringside</option><option value="arena">Arena</option>
          <option value="overhead">Overhead</option><option value="orbit">Orbit · drag</option>
        </select>
        <select id="coverStyle" aria-label="Pin animation" title="Auto cover follows fatigue. Changing the animation keeps the same result." hidden disabled>
          <option value="auto">Auto cover</option>
          <option value="hook">Leg hook</option>
          <option value="press">Tired cover</option>
        </select>
        <select id="chapter" aria-label="Jump to a move">
          <option value="">Jump to move…</option>
          <option value="1.5">Opening walk</option>
          <option value="4.65">Tie-up</option>
          <option value="7">Jab and cross</option>
          <option value="8.88">Counterpunch</option>
          <option value="10.05">Front kick</option>
          <option value="11.3">Footwork</option>
          <option value="15.44">Finish sequence</option>
          <option value="20.62">Referee</option>
        </select>
        <select id="speed" aria-label="Playback speed"><option value=".25">0.25×</option><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select>
        <button id="finish" class="secondary">View finish</button>
        <button id="returnReport" class="secondary">Night report</button>
      </div>
      <div id="viewStatus" role="status" hidden></div>`;
    const warning = document.createElement("dialog");
    warning.id = "viewWarning";
    warning.setAttribute("aria-labelledby", "warningTitle");
    warning.setAttribute("aria-describedby", "warningCopy");
    warning.innerHTML = `
      <div class="warning-kicker">3D match view &nbsp; / &nbsp; In development</div>
      <h2 id="warningTitle">Please don’t press this.</h2>
      <div id="warningCopy">
        <p>Seriously. It’s bad. Last night a wrestler put himself in a headlock. We’re still trying to get him out.</p>
        <p>Try 3D entirely at your own risk. You can switch back to match cards at any time. The result stays the same.</p>
        <p>Once again, we’re very, very sorry.</p>
      </div>
      <form method="dialog">
        <button class="primary" value="cards" autofocus>Stick with cards</button>
        <button class="secondary" id="risk3D" value="3d">I’ll risk it</button>
      </form>`;
    document.body.append(player, warning);
    const find = (id) => player.querySelector("#" + id);
    const canvas = player.querySelector("canvas"),
      range = find("timecode"),
      toggle = find("togglePlay"),
      selector = find("bout");
    const announcement = player.querySelector("span");
    const music = window.RingmasterSoundtrack;
    const venueTier = card.find((s) => s.venueTier)?.venueTier || show.venueTier;
    const special = card.some((s) => s.eventFormat === "Pay-per-view");
    const draw = window.RingsideStage(canvas, { ...show, venueTier, special }, () => {
      if (player.open) render();
    });
    const teams = (m) => m.teams.map((team) => team.map((a) => a.name).join(" & ")).join(" vs. ");
    selector.add(new Option("Show opening", "opening"));
    list.forEach((m, i) => selector.add(new Option(i + 1 + " · " + teams(m), i)));
    let time = 0,
      index = 0,
      playing = false,
      use3D = false,
      slowFrames = 0,
      loadingTime = 0,
      raf,
      practice,
      replay,
      replayOption,
      landingOption,
      scripted = false,
      firstImpact,
      last;
    // The opening goes on before match one, as programme number -1. It plays by
    // itself the first time and stays at the top of the match list.
    let titles, shown;
    async function loadTitles() {
      if (titles !== undefined) return titles;
      const talent = window.RingmasterTalent;
      const portrait = (uid) => {
        const spot = uid && talent.portrait(uid);
        if (!spot || spot.photo) return spot;
        const n = talent.numberOf(uid) - 1;
        return { ...spot, cell: [n % 10, Math.floor(n / 10) % 10] };
      };
      const mod = await import("./show-opening.mjs").catch(() => null);
      await mod?.loadBrand(show);
      const hall = "../assets/world/arenas/" + (show.arena?.place || venueTier || "hall") + ".webp";
      return (titles ??=
        mod?.opening({ ...show, venueTier, special }, M.billed(card, roster), {
          image: draw.image,
          fullBody: talent.fullBody,
          portrait,
          artwork: hall,
          poster: show.image ? window.RingmasterState.showArtwork(show) : hall,
          theme: music.showTheme(show.name, special),
          motion: window.RingmasterMotion.enabled(),
        }) ?? null);
    }
    const length = find("length"),
      cover = find("coverStyle"),
      chapters = find("chapter");
    const standard = chapters.innerHTML;
    const short = list.map((m) => M.program(m)),
      full = [],
      cuts = [];
    // A show is recorded in a single format. Preserve the original
    // highlight default for reports that predate match-night snapshots.
    if (list.every((m) => m.context) && window.RingsideCut) {
      length.add(new Option("TV cut", "tv"), 0);
      length.value = "tv";
    }
    // What the matches do to the electronic boards, over the whole card.
    const whole = (i) => (full[i] ??= M.program(list[i], true));
    const boards = window.RingsideBreaks?.night(list, { ...show, venueTier }, whole);
    const heard = [];
    let schedule,
      chaptersFor,
      chaptersIn3D,
      cueIndex = 0;
    function loadProgram(i) {
      const told = () => (heard[i] ??= boards?.heard(whole(i), i) ?? whole(i));
      const next =
        i < 0
          ? titles
          : length.value === "tv"
            ? (cuts[i] ??= window.RingsideCut.program(list[i], told()))
            : length.value === "full"
              ? told()
              : short[i];
      if (schedule === next) return;
      schedule = next;
      cueIndex = 0;
      range.max = next.duration;
      music.prepare(next.sounds, venueTier);
    }
    function timedOption(at, title) {
      const mm = Math.floor(at / 60),
        ss = String(Math.floor(at % 60)).padStart(2, "0");
      return new Option(mm + ":" + ss + " · " + title, at);
    }
    function showChapters(m, in3D) {
      if (chaptersFor === schedule && chaptersIn3D === in3D) return;
      chaptersFor = schedule;
      chaptersIn3D = in3D;
      angle.disabled = angle.hidden = !in3D;
      if (!in3D) cover.value = "auto";
      chapters.setAttribute("aria-label", in3D ? "Jump to a move or enter ring practice" : "Jump to a move");
      const pin = in3D && M.pin(m);
      const pinStart = 19.95;
      let nearFall = false;
      chapters.innerHTML = standard;
      const climb = in3D && m.move === "aerial" && !M.decision(m);
      if (length.value !== "short") {
        chapters.length = 1;
        const moments = document.createElement("optgroup");
        moments.label = "Key moments";
        const timeline = document.createElement("optgroup");
        timeline.label = "Timeline";
        const seen = new Set();
        for (const { at, title } of schedule.chapters) {
          const option = timedOption(at, title);
          const beat = schedule.at(at).beat;
          if (beat?.attempt?.coverStyle) nearFall = true;
          // Keep a short jump list even on a long card. Every exchange
          // remains available, in sequence, in the complete timeline.
          if (
            beat?.attempt ||
            (!seen.has(beat?.key) &&
              (["knee", "dropkick", "counter", "outside"].includes(beat?.key) || (in3D && beat?.key === "rebound")))
          ) {
            moments.append(option.cloneNode(true));
            seen.add(beat.key);
          }
          timeline.append(option);
        }
        if (climb) moments.append(timedOption(schedule.bell - (M.bell - 16.36), "Turnbuckle climb"));
        if (pin) moments.append(timedOption(schedule.bell - (M.bell - pinStart), "Deciding pin"));
        if (moments.childElementCount) chapters.append(moments);
        chapters.append(timeline);
      } else {
        if (climb) chapters.add(new Option("Turnbuckle climb", 16.36), chapters.length - 1);
        if (pin) chapters.add(new Option("Deciding pin", pinStart), chapters.length - 1);
        if (m.tags) chapters.querySelector('[value="11.3"]').textContent = "Tag exchange";
      }
      replayOption = landingOption = null;
      if (in3D) {
        chapters.options[0].text = "Moves / practice";
        chapters.add(new Option("Ring practice", "practice"), 1);
        replayOption = new Option("Replay last impact", "replay");
        firstImpact = schedule.sounds.find(impactCue)?.at ?? Infinity;
        chapters.add(replayOption, 1);
        landingOption = new Option("", "landings");
        chapters.append(landingOption);
      }
      cover.disabled = cover.hidden = !in3D || !(pin || nearFall);
    }
    function viewButton() {
      const viewLabel = use3D ? "Match cards" : "Try 3D";
      if (view.textContent === viewLabel) return;
      view.textContent = viewLabel;
      view.setAttribute("aria-haspopup", use3D ? "false" : "dialog");
    }
    function lost3D() {
      use3D = false;
      draw.fallBackToCards();
      find("viewStatus").textContent = "3D is unavailable. Continuing with match cards. Select Try 3D to retry.";
      find("viewStatus").hidden = false;
    }
    function announce(caption) {
      if (announcement.textContent === caption) return;
      announcement.textContent = caption;
      canvas.setAttribute("aria-label", caption);
    }
    // The controls of a match have nothing to do during the opening.
    function controls(opening) {
      const skip = find("skipOpening");
      if (skip.hidden === !opening) return;
      if (!opening && document.activeElement === skip) toggle.focus();
      skip.hidden = !opening;
      length.hidden = chapters.hidden = find("finish").hidden = opening;
      if (!opening) return;
      angle.hidden = angle.disabled = cover.hidden = cover.disabled = true;
      chaptersFor = replayOption = landingOption = null;
    }
    function renderOpening() {
      canvas.dataset.quality = playing && slowFrames >= 3 ? "half" : "full";
      loadProgram(-1);
      controls(true);
      draw(list[0], time, -1, list.length, { opening: titles }, use3D);
      if (use3D && canvas.dataset.scene === "cards") lost3D();
      for (const key of ["landings", "coverStyle"]) delete canvas.dataset[key];
      viewButton();
      range.value = time;
      const billed = titles.matches.map(
        ({ sides, label }) => sides.map((side) => side.map((a) => a.name).join(" & ")).join(" vs. ") + ", " + label,
      );
      announce(
        canvas.dataset.opening === "card"
          ? "Tonight's matches: " + billed.join("; ")
          : show.name + " · Show opening" + (canvas.dataset.opening === "arena" ? " · Inside the arena" : ""),
      );
      toggle.textContent = playing ? "Pause" : "Play";
    }
    function render() {
      if (practice) return;
      if (index < 0) return renderOpening();
      controls(false);
      const m = list[index];
      canvas.dataset.quality = playing && slowFrames >= 3 ? "half" : "full";
      loadProgram(index);
      // The overrides are local to this frame. Cached beats, counts, and the
      // resolved result must remain identical when switching back.
      const frame = replay ? replay.source.at(replay.time) : schedule.at(time);
      if (replay) frame.replay = true;
      const sample = { ...frame };
      if (boards) {
        // Highlights are too short for a match to break anything of its own.
        const now = length.value === "short" ? -1 : sample.time;
        sample.boards = boards.at(index, now);
        const line = sample.desk && boards.line(index, now);
        if (line) sample.desk = { ...sample.desk, line, view: line };
      }
      if (use3D && cover.value !== "auto" && !(sample.beat?.attempt && sample.beat.form))
        sample.coverStyle = cover.value;
      if (use3D && scripted) sample.scriptedLandings = true;
      if (use3D && sample.label === "Cover!") {
        sample.label = sample.coverStyle === "press" ? "Tired cover" : "Leg hook";
      }
      if (use3D && m.move === "aerial" && !M.decision(m) && sample.t >= 17 && sample.t < 18.54)
        sample.label = m.frame === "cage" ? "Climbing the cage" : "Climbing the ropes";
      draw(m, sample.t, index, list.length, sample, use3D);
      const scene = canvas.dataset.scene;
      if (use3D && scene === "cards") {
        if (replay) return leaveReplay();
        lost3D();
      }
      showChapters(m, scene === "3d");
      if (replayOption) replayOption.disabled = time < firstImpact;
      if (landingOption) {
        const text = scripted ? "Landings: scripted · use physics" : "Landings: physics · use scripted";
        if (landingOption.text !== text) landingOption.text = text;
        canvas.dataset.landings = scripted ? "scripted" : "physics";
      } else delete canvas.dataset.landings;
      if (!cover.hidden && sample.coverStyle) canvas.dataset.coverStyle = sample.coverStyle;
      else delete canvas.dataset.coverStyle;
      viewButton();
      range.value = time;
      const caption =
        (replay ? "Half-speed replay · " : "") +
        teams(m) + " · " + sample.label + (sample.desk ? " · " + sample.desk.line : "");
      announce(caption);
      toggle.textContent = replay ? "Back" : playing ? "Pause" : time >= schedule.duration ? "Replay" : "Play";
    }
    function seek(i, t) {
      if (index !== i || t === 0) loadingTime = 0;
      // The music goes to its place in the entrance with the next tick.
      music.follow(null);
      index = i;
      selector.value = i < 0 ? "opening" : i;
      time = t;
      loadProgram(index);
      cueIndex = schedule.sounds.findIndex((e) => e.at > time);
      if (cueIndex < 0) cueIndex = schedule.sounds.length;
      last = performance.now();
      render();
    }
    function tick(now) {
      if (!playing && !replay) return;
      const elapsed = Math.max(0, (now - last) / 1000);
      last = now;
      if (replay) {
        if (replay.time >= replay.to) return leaveReplay();
        // Always show the exact contact, even on a slow GPU. Leave the
        // show's playhead, cue cursor and audio untouched until we return.
        const stop = replay.time < replay.hit ? replay.hit : replay.to;
        replay.time = Math.min(stop, replay.time + Math.min(0.25, elapsed) * 0.5);
        render();
        if (replay) raf = requestAnimationFrame(tick);
        return;
      }
      // Hold the billing card briefly on a cold load. Continue with stills on a slow connection.
      // The opening waits for the arena on the name of the show instead.
      // It holds near the start, so the finished card is up for a moment too.
      const gate = index < 0 ? titles.times.arena : 0.4;
      if (canvas.dataset.scene === "loading" && time < gate && (loadingTime += elapsed) < 5 && time >= gate - 0.05) {
        raf = requestAnimationFrame(tick);
        return;
      }
      if (canvas.dataset.camera === "ring" && elapsed > 0.075) slowFrames++;
      let next = time + Math.min(0.25, elapsed) * Number(find("speed").value);
      if (canvas.dataset.scene === "loading" && time < gate - 0.05 && loadingTime < 5) next = Math.min(next, gate - 0.05);
      if (next < schedule.duration) music.follow(schedule.sounds, next);
      while (cueIndex < schedule.sounds.length && schedule.sounds[cueIndex].at <= next) {
        const cue = schedule.sounds[cueIndex++];
        // A show without fireworks has no sparks at the entrances to be heard.
        if (cue.sound !== "pyro" || show.arena?.fireworks !== "none")
          window.RingmasterSound.play(cue.sound, cue.options);
      }
      if (next >= schedule.duration && index < list.length - 1) seek(index + 1, 0);
      else {
        time = Math.min(next, schedule.duration);
        if (time === schedule.duration) {
          playing = false;
          music.follow(null);
        }
        render();
      }
      if (playing) raf = requestAnimationFrame(tick);
    }
    function play(on) {
      cancelAnimationFrame(raf);
      playing = on;
      if (!on) music.follow(null);
      if (on) {
        if (time === schedule.duration) seek(index, 0);
        last = performance.now();
        if (!time && index >= 0 && length.value === "short") window.RingmasterSound.play("bell");
        raf = requestAnimationFrame(tick);
      }
      render();
    }
    const angle = find("angle"),
      view = find("matchView");
    let resume = false;
    function switchView(on) {
      use3D = on;
      find("viewStatus").hidden = true;
      if (!on) {
        angle.value = "broadcast";
        angle.onchange();
      } else render();
    }
    view.onclick = () => {
      if (use3D) return switchView(false);
      resume = playing;
      if (playing) play(false);
      // Esc and the controller's Back button must never reuse earlier consent.
      warning.returnValue = "cards";
      warning.showModal();
    };
    warning.onclose = () => {
      if (!player.open) return;
      if (warning.returnValue === "3d") switchView(true);
      if (resume && !document.hidden) play(true);
    };
    let drag;
    const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
    angle.onchange = () => {
      canvas.dataset.angle = angle.value;
      canvas.tabIndex = angle.value === "orbit" ? 0 : -1;
      canvas.title =
        angle.value === "orbit" ? "Drag or use arrow keys to orbit. Scroll or use + and − to zoom." : "";
      render();
    };
    function orbit(dx, dy, dr) {
      const data = canvas.dataset;
      data.orbit = Number(data.orbit || 0.5) + dx;
      data.tilt = clamp(Number(data.tilt || 0.41) + dy, 0.05, 1.49);
      data.radius = clamp(Number(data.radius || 6) + dr, 2.62, 11.32);
      render();
    }
    canvas.onpointerdown = (e) => {
      if (practice || angle.value !== "orbit") return;
      canvas.setPointerCapture(e.pointerId);
      drag = [e.clientX, e.clientY];
    };
    canvas.onlostpointercapture = () => (drag = null);
    canvas.onpointermove = (e) => {
      if (!drag || practice) return;
      orbit((drag[0] - e.clientX) * 0.008, (e.clientY - drag[1]) * 0.006, 0);
      drag = [e.clientX, e.clientY];
    };
    canvas.onwheel = (e) => {
      if (practice || angle.value !== "orbit") return;
      e.preventDefault();
      orbit(0, 0, e.deltaY * 0.004);
    };
    canvas.onkeydown = (e) => {
      if (practice) return;
      const change = {
        ArrowLeft: [-0.14, 0, 0],
        ArrowRight: [0.14, 0, 0],
        ArrowUp: [0, 0.085, 0],
        ArrowDown: [0, -0.085, 0],
        "+": [0, 0, -0.44],
        "-": [0, 0, 0.44],
      }[e.key];
      if (change && angle.value === "orbit") {
        e.preventDefault();
        orbit(...change);
      }
    };
    function enterReplay() {
      if (practice || replay || !use3D || canvas.dataset.scene !== "3d") return;
      const clip = lastImpact(schedule, time);
      if (!clip) return;
      cancelAnimationFrame(raf);
      const speed = find("speed");
      replay = {
        ...clip,
        time: clip.from,
        source: schedule === cuts[index] ? full[index] : schedule,
        camera: angle.value,
        speed: speed.value,
        controls: [range, selector, length, view, angle, chapters, speed, find("finish"), cover].filter(
          (control) => !control.disabled,
        ),
      };
      for (const control of replay.controls) control.disabled = true;
      drag = null;
      speed.value = ".5";
      angle.value = canvas.dataset.angle = "impact";
      toggle.focus();
      render();
      last = performance.now();
      if (replay) raf = requestAnimationFrame(tick);
    }
    function leaveReplay() {
      if (!replay) return;
      cancelAnimationFrame(raf);
      for (const control of replay.controls) control.disabled = false;
      angle.value = canvas.dataset.angle = replay.camera;
      find("speed").value = replay.speed;
      replay = null;
      if (!player.open) return;
      if (document.hidden) playing = false;
      render();
      chapters.focus();
      last = performance.now();
      if (playing) raf = requestAnimationFrame(tick);
    }
    toggle.onclick = () => (replay ? leaveReplay() : play(!playing));
    cover.onchange = render;
    length.onchange = () => {
      // Open up a TV highlight into the full match without losing the action.
      const fromTV = length.value === "full" && schedule === cuts[index];
      seek(index, fromTV ? schedule.at(time).time : 0);
    };
    selector.onchange = async () => {
      if (selector.value !== "opening") return seek(Number(selector.value), 0);
      // Go back to the match if the opening cannot be loaded.
      const ready = await loadTitles();
      if (player.open && selector.value === "opening") ready ? seek(-1, 0) : seek(Math.max(0, index), time);
    };
    find("skipOpening").onclick = () => seek(0, 0);
    function leavePractice() {
      if (!practice) return;
      practice.stop?.();
      practice = null;
      if (player.open) {
        render();
        chapters.focus();
      }
    }
    async function enterPractice() {
      if (!use3D || practice || canvas.dataset.scene !== "3d") return;
      play(false);
      const request = (practice = {});
      try {
        const { mountPractice } = await import("./ringside-practice.mjs");
        if (!player.open || request !== practice) return;
        const m = list[index];
        request.stop = mountPractice(
          player,
          m,
          (sample) => {
            draw(m, sample.t, index, list.length, sample, true);
          },
          leavePractice,
        );
      } catch (error) {
        if (request !== practice) return;
        leavePractice();
        find("viewStatus").textContent = "Couldn’t load ring practice. Replay is paused.";
        find("viewStatus").hidden = false;
        console.error(error);
      }
    }
    player.oncancel = (event) => {
      if (!practice && !replay) return;
      event.preventDefault();
      if (replay) leaveReplay();
      else leavePractice();
    };
    find("chapter").onchange = (event) => {
      const control = event.currentTarget;
      if (control.value === "practice") enterPractice();
      else if (control.value === "replay") enterReplay();
      else if (control.value === "landings") {
        scripted = !scripted;
        render();
      } else if (control.value !== "") seek(index, Number(control.value));
      control.value = "";
    };
    range.oninput = () => seek(index, Number(range.value));
    range.onkeydown = (e) => {
      if (playing || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      const direction = e.key === "ArrowLeft" ? -1 : 1;
      seek(index, clamp(time + direction * (e.shiftKey ? 1 : 1 / 30), 0, schedule.duration));
    };
    range.title = "Paused · use arrow keys for 1/30 second, Shift + arrows for one second";
    find("finish").onclick = () => {
      cancelAnimationFrame(raf);
      playing = false;
      seek(index, schedule.closing - (schedule.celebration || 0) - 0.58);
    };
    find("returnReport").onclick = () => player.close();
    player.onclose = () => {
      leaveReplay();
      leavePractice();
      playing = false;
      music.follow(null);
      cancelAnimationFrame(raf);
      if (use3D) switchView(false);
      find("viewStatus").hidden = true;
    };
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && replay) leaveReplay();
      else if (document.hidden && playing) play(false);
    });
    function open() {
      stopReveal();
      window.RingmasterVoice.hush();
      player.showModal();
    }
    trigger.onclick = async () => {
      open();
      seek(0, 0);
      const motion = window.RingmasterMotion.enabled();
      if (!motion || shown) return play(motion);
      shown = true;
      selector.value = "opening";
      const ready = await loadTitles();
      // Leave it if they have closed the player or gone to a match already.
      if (!player.open || playing || selector.value !== "opening") return void (selector.value = index);
      selector.value = index;
      if (ready) {
        seek(-1, 0);
        find("skipOpening").focus();
      }
      play(true);
    };
    if (new URLSearchParams(location.search).get("live") === "1") trigger.click();
    // The desk quotes elapsed match seconds. Resolve the source segment,
    // including any earlier non-match segments, then include both entrances.
    return function playFrom(segmentIndex, elapsed) {
      const i = list.findIndex((m) => m.index === segmentIndex);
      if (i < 0 || !Number.isFinite(elapsed) || player.open) return;
      open();
      length.value = "full";
      loadProgram(i);
      const openingBell = schedule.bell - list[i].minutes * 60;
      seek(i, clamp(openingBell + elapsed - 0.55, openingBell, schedule.bell));
      toggle.focus();
    };
  }
  window.RingsidePlayer = { install, lastImpact };
})();
