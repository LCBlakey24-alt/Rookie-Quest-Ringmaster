// A single broadcast canvas composites camera footage, the live rig and the score strip.
(() => {
  const A = window.RingsideArt,
    M = window.RingsideMatch,
    S = window.RingmasterState;
  const navy = "#0a1426",
    cream = "#fff4db",
    gold = "#f1c35b",
    silver = "#d6e3ef";
  function stage(canvas, show, update) {
    const c = canvas.getContext("2d"),
      { poly } = A.paint(c);
    const colour = show.colour || gold;
    const official =
      show.refereeName && show.refereeName !== "Default Referee" ? String(show.refereeName) : "";
    const images = new Map();
    const image = (src) => {
      if (!images.has(src)) {
        const img = new Image();
        images.set(src, img);
        img.onload = () => update();
        img.src = src;
      }
      const img = images.get(src);
      return img.naturalWidth ? img : null;
    };
    function rect(x, y, w, h, col) {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    }
    function line(x, y, X, Y, col, width = 1) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.lineWidth = width;
      c.strokeStyle = col;
      c.stroke();
    }
    function text(str, x, y, size, col = cream, align = "center", max = 1100, italic = false) {
      c.fillStyle = col;
      c.textAlign = align;
      c.font = (italic ? "italic " : "") + "900 " + size + "px Arial, sans-serif";
      c.fillText(str || "", x, y, max);
    }
    function gradient(x, y, w, h, from, to) {
      const g = c.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, from);
      g.addColorStop(1, to);
      return g;
    }
    function picture(img, x, y, w, h) {
      if (!img) return;
      const z = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      c.drawImage(
        img,
        (img.naturalWidth - w / z) / 2,
        (img.naturalHeight - h / z) / 2,
        w / z,
        h / z,
        x,
        y,
        w,
        h,
      );
    }
    const pictures = new Map();
    function headshot(actor, x, y, size = 64) {
      if (!pictures.has(actor)) pictures.set(actor, window.RingmasterTalent.portrait(actor.uid));
      const p = pictures.get(actor);
      const img = p && image(p.sheet);
      if (img) {
        if (p.photo) picture(img, x, y, size, size);
        else {
          const n = window.RingmasterTalent.numberOf(actor.uid) - 1;
          const w = img.naturalWidth / 10,
            h = img.naturalHeight / 10;
          c.drawImage(img, (n % 10) * w, (Math.floor(n / 10) % 10) * h, w, h, x, y, size, size);
        }
      } else text(actor.name.slice(0, 1), x + size / 2, y + size * 0.72, size * 0.62);
    }
    // Pre-bell and closing cards are still photography. Keep the articulated exchange intact.
    const figures = new Map();
    function lineup(team, x) {
      team.forEach((actor, i) => {
        if (!figures.has(actor)) figures.set(actor, window.RingmasterTalent.fullBody(actor.uid));
        const src = figures.get(actor);
        const img = src && image(src);
        const tag = team.length === 2;
        const center = x + (tag ? (i ? 118 : -118) : 0);
        if (img) {
          const h = tag ? 858 : 1254;
          const w = (h * img.naturalWidth) / img.naturalHeight;
          c.drawImage(img, center - w / 2, tag ? 115 : 69, w, h);
        } else {
          const size = tag ? 223 : 360;
          const left = center - size / 2,
            top = tag ? 212 : 134;
          rect(left - 3, top - 3, size + 6, size + 6, A.tint(actor.look));
          rect(left, top, size, size, navy);
          headshot(actor, left, top, size);
        }
      });
    }
    // The card in the wrestlers' own colours, lettering and logos, as it is on the
    // screens in the building. Their portraits stand in until the models have sat for
    // their photographs. Without it, or without 3D, the still card below.
    function ownCard(m, end, t) {
      if (!art || !optedIn || canvas.dataset.scene === "cards") return false;
      const winner = end && m.winner >= 0,
        foot = end ? 91 : 0;
      c.save();
      c.translate(0, 67);
      c.beginPath();
      c.rect(0, 0, 1280, 653 - foot);
      c.clip();
      const s = end ? Math.max(0, t - M.closing) : t;
      art.paint(c, 1280, 653 - foot, winner ? { card: "winner", team: m.winner, s } : { card: "versus", s });
      c.restore();
      if (end) {
        rect(0, 629, 1280, 91, "#040b17");
        rect(0, 625, 1280, 3, colour);
        text(m.finish.toUpperCase(), 640, 686, 32, cream, "center", 1150, true);
      }
      return true;
    }
    function billing(m, end, t) {
      if (ownCard(m, end, t)) return;
      const winner = end && m.winner >= 0;
      rect(0, 0, 1280, 720, navy);
      picture(
        image(show.image ? S.showArtwork(show) : "../assets/world/arenas/stadium.webp"),
        0,
        0,
        1280,
        720,
      );
      rect(0, 0, 1280, 720, gradient(0, 66, 0, 654, "#07122373", "#071223ed"));
      for (const [side, team] of m.teams.entries()) {
        const x = side ? 1280 : 0,
          dir = side ? -1 : 1;
        const tint = A.tint((winner ? m.teams[m.winner] : team)[0].look);
        poly([x, 68, x + dir * 545, 68, x + dir * 243, 720, x, 720], tint + "46", null);
        for (const offset of [0, 14, 23])
          line(x + dir * (545 + offset), 68, x + dir * (243 + offset), 720, tint, offset ? 2 : 8);
        if (!winner) lineup(team, side ? 970 : 310);
      }
      if (winner) lineup(m.teams[m.winner], 640);
      rect(0, 425, 1280, 295, gradient(0, 425, 0, 213, "#040b1700", "#040b17"));
      rect(0, 629, 1280, 91, "#040b17");
      c.save();
      c.shadowColor = "#020512";
      c.shadowBlur = 12;
      if (winner) {
        text(m.tags ? "WINNERS" : "WINNER", 640, 530, 29, colour, "center", 800, true);
        text(
          m.teams[m.winner]
            .map((a) => a.name)
            .join(" & ")
            .toUpperCase(),
          640,
          602,
          75,
          cream,
          "center",
          1060,
          true,
        );
      } else {
        for (const [side, team] of m.teams.entries()) {
          const x = side ? 970 : 310;
          text(
            team
              .map((a) => a.name)
              .join(" & ")
              .toUpperCase(),
            x,
            554,
            52,
            cream,
            "center",
            510,
            true,
          );
        }
        text("VS", 634, 370, 90, colour, "center", 135, true);
      }
      c.restore();
      rect(0, 625, 1280, 3, colour);
      const by = !end && m.presenter;
      text((end ? m.finish : m.label || "Match").toUpperCase(), 640, by ? 666 : 686, by ? 28 : 32, cream, "center", 1150, true);
      if (by) text("PRESENTED BY " + by.name.toUpperCase(), 640, 704, 24, colour, "center", 1150, true);
    }
    function masthead(index, count) {
      rect(0, 0, 1280, 67, "#050b16");
      rect(0, 65, 1280, 3, colour);
      rect(31, 18, 101, 31, show.archive ? "#455571" : "#bb243f");
      text(show.archive ? "REPLAY" : "ON AIR", 82, 41, 18);
      text(show.name.toUpperCase(), 152, 43, 25, cream, "left", 520, true);
      text(
        (show.special ? "SPECIAL EVENT     /     " : "") + "MATCH " + (index + 1) + " OF " + count,
        1243,
        41,
        20,
        silver,
        "right",
        480,
      );
    }

    function practiceStrip(m, { practice, label }) {
      const name = m.teams.flat()[practice.actor].name;
      const { wear, vx, vz } = practice.runner.state();
      const stamina = 1 - wear;
      const ink = "#050e20e6";
      rect(0, 0, 1280, 119, gradient(0, 0, 0, 119, "#020919d9", "#02091900"));
      rect(40, 35, 225, 41, gold);
      text("RING PRACTICE", 152, 64, 24, navy, "center", 205, true);
      text(name.toUpperCase(), 282, 65, 29, cream, "left", 584, true);
      rect(925, 34, 315, 55, ink);
      text("STAMINA", 941, 61, 19, silver, "left");
      text(Math.round(stamina * 100) + "%", 1224, 61, 22, cream, "right");
      rect(941, 70, 283, 6, "#3c4c61");
      rect(941, 70, 283 * stamina, 6, stamina < 0.35 ? "#ff8863" : gold);
      rect(0, 558, 1280, 162, gradient(0, 558, 0, 162, "#02091900", "#020919ce"));
      rect(42, 585, 379, 96, ink);
      rect(42, 585, 5, 96, gold);
      text(practice.demo ? "FOOTWORK DRILL" : "FREE MOVEMENT", 65, 615, 18, gold, "left");
      text(label.toUpperCase(), 65, 660, 37, cream, "left", 333, true);
      text(Math.hypot(vx, vz).toFixed(1) + " m/s", 401, 615, 18, silver, "right");
    }
    // Fit longer calls into two balanced lines. Prefer sentence boundaries.
    function splitCall(call, font, width) {
      c.font = font;
      if (c.measureText(call).width <= width) return;
      let cost = Infinity,
        cut = -1;
      for (let i = 1; i < call.length; i++) {
        if (call[i] !== " ") continue;
        const score = Math.abs(call.length / 2 - i) - (/[.?!]/.test(call[i - 1]) ? 8 : 0);
        if (score < cost) {
          cut = i;
          cost = score;
        }
      }
      if (cut > 0) return [call.slice(0, cut), call.slice(cut + 1)];
    }
    // Credit the sponsor that bought the apron while the opening shot shows it,
    // or else the one in the middle of the mat, or whoever presents the match.
    // The match's own billing follows as the camera pushes in.
    function ringCredit(m, t) {
      if (canvas.dataset.camera !== "ring" || t >= M.opening.credit) return "";
      if (canvas.dataset.ringSponsor) {
        const names = canvas.dataset.ringSponsors || show.ringSponsor.name;
        return `Ring sponsor${names.includes("·") ? "s" : ""}  ·  ${names}`;
      }
      if (show.sponsors?.mat) return "On the mat  ·  " + show.sponsors.mat.name;
      return m.presenter ? "Presented by  ·  " + m.presenter.name : "";
    }
    // Who brings the replays to the viewers: whoever bought them, or the match's
    // presenter. The emblems are loaded with the first replay that needs one.
    let emblems = null;
    function replayCredit(m) {
      const brand = show.sponsors?.replay ?? m.presenter;
      canvas.dataset.replaySponsor = brand?.id ?? "";
      if (!brand) return;
      if (!emblems) {
        emblems = {};
        import("./sponsor-emblems.mjs").then((art) => {
          emblems = art;
          update();
        }, () => {});
      }
      rect(30, 62, 330, 62, "#050b16e8");
      rect(30, 62, 62, 62, brand.colour);
      if (emblems.emblems?.[brand.id]) emblems.emblem(c, brand.id, 61, 93, 46, "#fff", brand.colour);
      text("REPLAY BROUGHT TO YOU BY", 104, 86, 14, silver, "left", 245);
      text(brand.name.toUpperCase(), 104, 111, 22, cream, "left", 245, true);
    }

    // Read control and energy from this frame, including on a backward seek.
    function liveStrip(m, t, sample) {
      const { desk } = sample;
      const card = canvas.dataset.camera === "cards";
      const paper = "#081225f5";
      rect(30, 607, 1220, 87, paper);
      for (const side of [0, 1]) {
        const actor = m.teams[side][+(m.tags && t >= M.tagAt)];
        const x = side ? 1250 : 30,
          dir = side ? -1 : 1;
        const edge = x + dir * 324;
        const lead = side === desk.lead;
        const align = side ? "right" : "left";
        const energy = Math.round(desk.energy[side]);
        const shade = energy < 25 ? "#ff936e" : lead ? gold : silver;
        const gutter = x + dir * 90;
        poly([x, 607, edge, 607, edge + dir * 17, 694, x, 694], lead ? "#263750" : "#13213a", null);
        rect(x, 604, dir * 324, 4, lead ? gold : A.tint(actor.look));
        headshot(actor, x + (side ? -80 : 6), 614, 74);
        text(actor.name.toUpperCase(), gutter, 638, 23, cream, align, 223, true);
        text("ENERGY  " + energy + "%", x + dir * 313, 663, 16, shade, side ? "left" : "right", 107);
        rect(gutter, 673, dir * 223, 7, "#060d1a");
        rect(gutter, 673, (dir * 223 * energy) / 100, 7, shade);
        if (lead) {
          poly([x, 577, x + dir * 159, 577, x + dir * 177, 604, x, 604], gold, null);
          text("IN CONTROL", x + dir * 82, 598, 17, navy, "center", 147, true);
        }
      }
      // The 3D picture shows the move, so nothing written on it names one.
      const title = (!card && (ringCredit(m, t) || sample.event)) || m.label || "Match";
      const call = card ? desk.line : desk.view;
      text(title.toUpperCase(), 640, 632, 22, gold, "center", 504, true);
      const lines = splitCall(call, "900 23px Arial, sans-serif", 508);
      if (lines) {
        text(lines[0], 640, 658, 21, cream, "center", 508);
        text(lines[1], 640, 683, 21, cream, "center", 508);
      } else text(call, 640, 672, 23, cream, "center", 508);
    }

    function liveCard(m, sample) {
      const { desk, beat } = sample;
      const w = m.tags ? 278 : 386;
      const left = 640 - w / 2,
        right = left + w;
      const lead = desk.lead;
      const call = sample.label === m.label ? "Face-off" : sample.label;
      poly([left + 18, 282, right + 18, 282, right - 18, 407, left - 18, 407], "#071222f2", null);
      poly([561, 268, 729, 268, 719, 301, 551, 301], gold, null);
      text(desk.phase.toUpperCase(), 640, 292, 19, navy, "center", 138, true);
      const lines = splitCall(call.toUpperCase(), "italic 900 31px Arial, sans-serif", w - 36);
      if (lines) {
        text(lines[0], 640, 335, 30, cream, "center", w - 36, true);
        text(lines[1], 640, 369, 30, cream, "center", w - 36, true);
      } else text(call.toUpperCase(), 640, 361, 40, cream, "center", w - 36, true);
      if (beat?.key) {
        // Show progress through this exchange only. A reversal can move
        // control without restarting the sequence or predicting a hit.
        const width = w - 72;
        rect(640 - width / 2, 384, width, 4, "#3b4a63");
        rect(640 - width / 2, 384, width * sample.u, 4, gold);
      }
      if (lead === 0 || lead === 1) {
        const x = lead ? right + 6 : left - 6,
          d = lead ? 1 : -1;
        line(x + 14, 295, x - 14, 393, gold, 5);
        line(x + d * 10 + 14, 295, x + d * 10 - 14, 393, gold, 2);
      }
    }

    function strip(m, t, index, count, sample) {
      const result = t >= M.bell;
      const entering = sample?.beat?.walk != null;
      const live = sample?.desk && !entering && !result;
      rect(0, 545, 1280, 175, gradient(0, 545, 0, 175, "#01061000", "#010611fc"));
      rect(0, 0, 1280, 92, gradient(0, 0, 0, 92, "#020715ce", "#02071500"));
      canvas.dataset.replaySponsor = "";
      if (sample?.replay) {
        rect(30, 23, 154, 30, gold);
        text("REPLAY  ·  0.5×", 107, 45, 17, navy);
        text(show.name.toUpperCase(), 199, 46, 24, cream, "left", 350, true);
        replayCredit(m);
      } else {
        rect(30, 23, 100, 30, show.archive ? "#425572" : "#c91b3f");
        text(show.archive ? "REPLAY" : "ON AIR", 80, 45, 17);
        text(show.name.toUpperCase(), 145, 46, 24, cream, "left", live ? 350 : 550, true);
      }
      text(
        "MATCH " + (index + 1) + " OF " + count,
        1248,
        46,
        18,
        silver,
        "right",
        400,
      );
      if (official) text("REF  ·  " + official.toUpperCase(), 1248, 70, 15, silver, "right", 366);
      if (sample?.full && !entering) {
        const format = (n) => Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
        if (live && sample.tv) {
          rect(504, 22, 57, 34, gold);
          text("TV CUT", 533, 45, 14, navy, "center", 51, true);
        }
        if (live && canvas.dataset.camera !== "cards") {
          rect(719, 22, 108, 34, "#263750");
          text(sample.desk.phase.toUpperCase(), 773, 45, 15, cream, "center", 98, true);
        }
        rect(561, 22, 158, 34, "#09111ee6");
        text(
          format(sample.elapsed) + " / " + format(sample.running),
          640,
          45,
          17,
          live && sample.cut ? gold : cream,
        );
      }
      // Count lamps follow the same two or three contacts as the official.
      const slaps = sample?.beat?.attempt?.counts;
      const cover = slaps
        ? sample.u >= (sample.beat.form ? 0.43 : 0.34) && sample.u < sample.beat.attempt.escape
        : !sample?.beat && M.pin(m) && t >= 20.82 && !result;
      if (cover) {
        const n = slaps ? sample.call : M.count.filter((time) => t >= time).length;
        for (let i = 0; i < 3; i++) {
          rect(566 + i * 52, 64, 44, 6, "#09111ee6");
          rect(568 + i * 52, 65, 40, 4, i < n ? colour : "#637189");
        }
      }
      if (live) return liveStrip(m, t, sample);
      if (!result && !entering)
        for (const side of [0, 1]) {
          const actor = m.teams[side][+(m.tags && t >= M.tagAt)];
          const x = side ? 1250 : 30,
            dir = side ? -1 : 1;
          rect(x, 625, dir * 312, 66, "#09111ee6");
          rect(x, 622, dir * 312, 3, A.tint(actor.look));
          headshot(actor, x + (side ? -66 : 4), 628, 60);
          text(actor.name.toUpperCase(), x + dir * 77, 665, 22, cream, side ? "right" : "left", 222, true);
        }
      const onCard = canvas.dataset.camera === "cards" && !entering && !result;
      // As above: with nothing but a move to report, the match has the line.
      if (entering && canvas.dataset.camera === "ring" && caption) {
        const { walk, length } = sample.beat;
        if (caption(c, art.kit, walk, { s: sample.u * length, length, line: "MAKING THEIR WAY TO THE RING" }))
          return;
      }
      const words = (canvas.dataset.camera === "ring" ? sample?.event : sample?.label) ?? M.caption(m, t);
      const billed = words || m.label || "Match";
      if (words) text(
        (entering ? "Making their way to the ring" : ringCredit(m, t) || m.label || "Match").toUpperCase(),
        640,
        onCard ? 665 : 647,
        onCard ? 22 : 17,
        colour,
        "center",
        490,
      );
      if (!onCard) text(
        billed.toUpperCase(),
        640,
        683,
        29,
        cream,
        "center",
        result || entering ? 1150 : 547,
        true,
      );
    }
    // Direction is a pure function of match time so scrubbing does not fire events.
    let last,
      renderer,
      art = null,
      caption = null,
      shots,
      context,
      version = 0;
    function cutaway(t) {
      const shot = shots.find((s) => t >= s.from && t < s.until);
      if (!shot) return false;
      const photo = image(shot.file || shot.sheet);
      if (!photo) return false;
      const columns = shot.file ? 1 : 2;
      const w = photo.naturalWidth / columns,
        h = photo.naturalHeight / columns;
      const left = shot.file ? 0 : (shot.cell % 2) * w,
        top = shot.file ? 0 : Math.floor(shot.cell / 2) * h;
      c.drawImage(photo, left + 3, top + 3, w - 6, h - 6, 0, 0, 1280, 720);
      // Use a plain cut, without a full-frame press flash.
      return true;
    }
    let optedIn = false;
    // Behind the still cards. An underground league shows the place it fights in.
    const den = show.arena?.place,
      behind = den ? `../assets/world/arenas/${den}.webp` : "../assets/ringside/arena.webp";
    // A renderer may fail to allocate or lose its WebGL context. The next
    // explicit Try 3D must make a fresh attempt, not reuse a rejected promise.
    // Keep a healthy arena warm when the player voluntarily chooses cards.
    function forgetContext(attempt = context) {
      if (!attempt || context !== attempt) return;
      context = null;
      attempt.then((arena) => arena?.dispose()).catch(() => {});
    }
    function drawArena(render) {
      if (!renderer) return false;
      try {
        if (render(renderer)) return true;
      } catch (error) {
        console.warn("Ringside 3D stopped; returning to match cards.", error);
      }
      forgetContext();
      renderer = null;
      canvas.dataset.scene = "cards";
      return false;
    }
    function prepare(m, use3D) {
      // Cancelling a pending load must also invalidate its eventual result.
      const request = ++version;
      optedIn = use3D;
      last = m;
      renderer = art = null;
      image(behind);
      shots = M.cutaways(m);
      for (const shot of shots) image(shot.file || shot.sheet);
      canvas.dataset.scene = use3D ? "loading" : "cards";
      if (!use3D) return;
      Promise.all([import("./match-graphics.mjs"), import("./show-strap.mjs")])
        .then(async ([{ matchGraphics }, { strap }]) => {
          const next = await matchGraphics(show, m, { motion: window.RingmasterMotion?.enabled() ?? false });
          if (request !== version) return;
          caption = strap;
          art ??= next;
          update();
        })
        .catch(() => {});
      const attempt = (context ??= import("./ringside-arena.mjs").then((mod) => mod.open(show)).catch(() => null));
      attempt
        .then(async (a) => {
          if (!a) {
            forgetContext(attempt);
            return null;
          }
          if (request !== version) return null;
          return (await a.prepare(m)) ? a : null;
        })
        .catch(() => null)
        .then((a) => {
          if (request !== version) return;
          if (!a) forgetContext(attempt);
          renderer = a;
          art = a?.art() ?? art;
          canvas.dataset.scene = a ? "3d" : "cards";
          update();
        });
    }
    // The opening goes on before the first match and shares its loaded arena.
    function opening(show, m, t) {
      const arena = (s) => drawArena((a) => a.open(c, m, s));
      canvas.dataset.camera = "opening";
      canvas.dataset.opening = show.draw(c, 1280, 720, t, arena);
    }
    function draw(m, t, index, count, sample, use3D = false) {
      if (m !== last || optedIn !== use3D) prepare(m, use3D);
      c.save();
      c.scale(canvas.width / 1280, canvas.height / 720);
      if (sample?.opening) {
        opening(sample.opening, m, t);
        return c.restore();
      }
      delete canvas.dataset.opening;
      const over = t >= M.closing && !sample?.beat?.finale;
      if (t < 1.5 || over) {
        canvas.dataset.camera = "billing";
        billing(m, over, t);
        masthead(index, count);
      } else {
        rect(0, 0, 1280, 720, navy);
        drawArena((a) => a.draw(c, m, t, sample));
        if (renderer) canvas.dataset.camera = "ring";
        else if (!sample?.beat && cutaway(t)) canvas.dataset.camera = "photo";
        else {
          picture(image(behind), 0, 0, 1280, 720);
          canvas.dataset.camera = "cards";
          rect(0, 0, 1280, 720, gradient(0, 40, 0, 630, "#05122244", "#040b18f5"));
          if (sample?.beat?.walk != null) lineup(m.teams[sample.beat.walk], 640);
          else if (t >= M.bell && m.winner >= 0) lineup(m.teams[m.winner], 640);
          else {
            lineup(m.teams[0], 310);
            lineup(m.teams[1], 970);
            if (t < M.bell && sample?.desk) liveCard(m, sample);
            else if (t < M.bell) {
              // Keep the call readable between portraits, even for a tag match.
              const width = m.tags ? 294 : 424;
              rect(640 - width / 2, 290, width, 112, "#081325ee");
              rect(640 - width / 2, 290, width, 3, colour);
              text("R I N G S I D E", 640, 329, 17, colour);
              const call = sample.label === m.label ? "Face-off" : sample.label;
              text(call.toUpperCase(), 640, 377, 36, cream, "center", width - 24, true);
            }
          }
        }
        if (sample?.practice && renderer) practiceStrip(m, sample);
        else strip(m, t, index, count, sample);
      }
      c.restore();
    }
    function fallBackToCards() {
      // The player has acknowledged a failed draw and switched its UI back to
      // cards. Invalidate a pending request, and make the next explicit opt-in
      // detectable even while paused (no subsequent frame will do it for us).
      ++version;
      optedIn = false;
      renderer = art = null;
      canvas.dataset.scene = "cards";
    }
    return Object.assign(draw, { image, fallBackToCards });
  }
  window.RingsideStage = stage;
})();
