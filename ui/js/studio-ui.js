(() => {
  const S = RingmasterState,
    A = RingsideArt,
    C = RingmasterStudio,
    $ = (id) => document.getElementById(id),
    money = (n) => "$" + n.toLocaleString("en-US");
  const status = (text = "", error = false) => {
    $("status").classList.toggle("error", error);
    $("status").textContent = text;
    if (text) $("status").scrollIntoView({ block: "nearest" });
  };
  if (!S.hasCampaign()) {
    $("status").innerHTML = '<a href="main_menu.html">Start or load a career to open the studio →</a>';
    return;
  }
  const week = S.getWeek(),
    designs = {},
    busy = new Set();
  let signing = false;
  const date = (n) => RingmasterCalendar.dateFor(n);
  const fill = (id, values) => $(id).replaceChildren(...values.map((v) => new Option(v, v)));
  fill("style", S.studioStyles);
  fill("hair", A.haircuts);
  fill("attire", S.studioAttire);
  fill("beard", S.studioBeards);
  for (const [id, list] of [
    ["print", S.studioPrints],
    ["badge", S.studioLogos],
    ["letters", S.studioLetters],
  ])
    $(id).replaceChildren(...Object.entries(list).map(([key, label]) => new Option(label, key)));
  const onGear = { Name: "Their name", Initials: "Their initials", Logo: "Only the logo", Plain: "Nothing" };
  $("lettering").replaceChildren(...S.studioLettering.map((key) => new Option(onGear[key], key)));
  // Offer only what the chosen body model can wear, and keep the choice if it can.
  function dressing() {
    const offer = (id, list) => {
      const chosen = $(id).value;
      fill(id, list);
      if (list.length) $(id).value = list.includes(chosen) ? chosen : list[0];
    };
    offer("wear", S.studioWear[$("frame").value]);
    offer("head", S.studioFaces[$("frame").value]);
    offer("cut", S.studioCuts[$("hair").value]);
    $("cut").disabled = $("hair").value === "Mask";
    const smooth = $("frame").value === "female";
    if (smooth) $("beard").value = "None";
    $("beard").disabled = smooth;
    $("hairColour").disabled = $("hair").value === "Mask";
    $("letters").disabled = ["Logo", "Plain"].includes($("lettering").value);
    $("badge").disabled = $("lettering").value === "Plain";
  }
  $("hair").value = "Mask";
  for (const key of ["arena", "stadium", "fieldhouse", "hall", "school", "theatre"])
    $("arena").add(new Option(key[0].toUpperCase() + key.slice(1), key));
  for (let n = week; n < week + 12; n++)
    $("slot").add(new Option("Week " + n + " · " + date(n).type, "week-" + n));
  $("slot").add(new Option("All weekly shows", "weekly"));
  $("slot").add(new Option("All pay-per-views", "special"));
  const photoLooks = {
    tempest: {
      gear: "#00afbf",
      skin: "#bd714a",
      head: "Matador",
      hair: "Mask",
      build: "Athletic",
      style: "Luchador",
    },
    rush: {
      gear: "#eb193b",
      skin: "#844531",
      head: "Queen",
      hair: "Long",
      cut: "Braids",
      build: "Athletic",
      style: "Technician",
      hairColour: "#b3122a",
    },
    summit: {
      gear: "#d3a14a",
      skin: "#99593b",
      head: "Rhino",
      hair: "Shaved",
      cut: "Bald",
      build: "Heavy",
      style: "Powerhouse",
      hairColour: "#1d1716",
      beard: "Full",
    },
    frost: {
      gear: "#276cea",
      skin: "#e9ac80",
      head: "Hawk",
      hair: "Crest",
      cut: "Tousled",
      build: "Lean",
      style: "Striker",
      hairColour: "#dcd3b3",
    },
  };
  let photo = "",
    modelView = false,
    turned = false;
  const head = (key) => "../assets/portraits/studio/" + key + ".webp";
  const choices = [...S.studioPhotos, ""].map((key) => {
    const button = document.createElement("button");
    button.type = "button";
    button.value = key;
    if (key) {
      const img = new Image();
      img.src = head(key);
      img.alt = key[0].toUpperCase() + key.slice(1) + " · " + photoLooks[key].style;
      button.append(img);
    } else button.textContent = "Custom";
    button.onclick = () => selectPhoto(key);
    $("photoSets").append(button);
    return button;
  });
  // The clothes in the studio photos have nothing on them.
  const unprinted = { second: "#121019", accent: "#f6f3e3", print: "", lettering: "Plain" };
  function selectPhoto(key) {
    if (photo && !key && $("lettering").value === "Plain") $("lettering").value = "Name";
    photo = key;
    modelView = false;
    if (key) {
      const look = {
        ...unprinted,
        wear: "Singlet",
        beard: "None",
        hairColour: "#2b1d15",
        ...photoLooks[key],
      };
      $("frame").value = key === "rush" ? "female" : "male";
      dressing();
      for (const [field, value] of Object.entries(look)) {
        $(field).value = value;
        if (field === "hair") dressing(); // Offers the cuts for it.
      }
      $("attire").value = A.attireFor(photoLooks[key].style);
      $("pressPhoto").src = "../assets/portraits/figures/" + key + ".webp";
      delete designs.portrait;
      $("portrait").value = "";
      $("resetPortrait").hidden = true;
    }
    for (const button of choices) button.setAttribute("aria-pressed", button.value === key);
    draw();
  }
  function updateChoices() {
    const taken = new Set(S.studio().wrestlers.map((w) => w.photo));
    for (const button of choices) {
      const used = taken.has(button.value);
      button.disabled = used || signing || busy.has("portrait");
      if (button.value) button.title = button.firstChild.alt + (used ? " · Already signed" : "");
    }
  }
  $("turnModel").onclick = () => {
    turned = !turned;
    draw();
  };
  $("swapView").onclick = () => {
    modelView = !modelView;
    draw();
  };
  function display() {
    const d = S.studio();
    $("brand").textContent =
      S.getBrandProfile().brand_name + "  /  Week " + week + "  /  " + money(S.getCampaignState().cash);
    $("storage").textContent =
      "JPEG, PNG or WebP up to 8 MB. Art stays in this career and its exported saves. " +
      Math.ceil(JSON.stringify(d).length / 1024) +
      " of " +
      Math.floor(S.studioLimit / 1024) +
      " KB used.";
    $("library").replaceChildren();
    if (!d.shows.length) $("library").textContent = "Your first saved show will appear here.";
    for (const show of d.shows) {
      const row = document.createElement("div"),
        name = document.createElement("b"),
        use = document.createElement("button");
      row.className = "saved";
      name.textContent = show.name;
      const slots = Array.from($("slot").options).filter((o) => d.assignments[o.value] === show.id);
      if (slots.length) {
        const where = document.createElement("small");
        where.textContent = slots.map((o) => o.text).join(" · ");
        name.append(where);
      }
      use.textContent = "Use for slot";
      use.onclick = () => schedule(show.id);
      row.append(name, use);
      $("library").append(row);
    }
    previewShow();
  }
  function previewShow() {
    const slot = $("slot").value,
      d = S.studio(),
      show = d.shows.find((s) => s.id === d.assignments[slot]);
    const current = slot.startsWith("week-") ? date(Number(slot.slice(5))) : null;
    const art = designs.banner || $("arena").value;
    $("poster").style.backgroundImage =
      `linear-gradient(15deg,#040a18ed 5%,#040a1833 95%),url(${S.showArtwork({ image: art })})`;
    $("poster").style.setProperty("--accent", $("colour").value);
    $("billing").textContent = S.getBrandProfile().brand_name;
    $("posterName").textContent = $("showName").value || "Your show";
    $("venue").textContent = current
      ? `Week ${current.week} · ${current.venue}`
      : $("slot").selectedOptions[0].text;
    $("scheduled").textContent =
      "Scheduled here · " + (show?.name || (current && S.scheduledShow(current)?.name) || "Default artwork");
    $("clearSlot").hidden = !show;
    $("arena").disabled = !!designs.banner;
  }
  function options() {
    const o = Object.fromEntries(
      [
        "frame",
        "head",
        "hair",
        "cut",
        "hairColour",
        "beard",
        "skin",
        "build",
        "wear",
        "gear",
        "second",
        "accent",
        "print",
        "lettering",
        "letters",
        "badge",
        "attire",
        "style",
        "personality",
        "alignment",
      ].map((k) => [k, $(k).value]),
    );
    if (!o.cut) delete o.cut; // Under a mask.
    // What is not on the gear is not part of the design.
    if (o.lettering === "Plain") delete o.badge;
    if (["Logo", "Plain"].includes(o.lettering)) delete o.letters;
    return { ...o, name: $("ringName").value.trim(), rating: Number($("rating").value) };
  }
  let preview,
    previewKey,
    revision = 0;
  function ringModel(look) {
    const key = JSON.stringify([
      look.frame,
      look.head,
      look.hair,
      look.cut,
      look.hairColour,
      look.beard,
      look.skin,
      look.build,
      look.wear,
      look.gear,
      look.second,
      look.accent,
      look.print,
      look.lettering,
      look.letters,
      look.badge,
      look.attire,
      look.photo,
      ["Name", "Initials"].includes(look.lettering) && look.name,
      turned,
    ]);
    if (previewKey === key) return;
    previewKey = key;
    const current = ++revision;
    const c = $("model").getContext("2d");
    c.canvas.dataset.scene = "loading";
    // Delay model work until the preview is visible. Ignore late loads after a gear change.
    preview ??= import("./ringside-model.mjs").then((m) => m.studioCamera());
    // Somebody typing a name should not have a model made for every letter.
    new Promise((ready) => setTimeout(ready, 120))
      .then(() => preview)
      .then((render) => current === revision && render(look, () => current === revision, turned))
      .then((frame) => {
        if (current !== revision) return;
        if (!frame) throw Error("Preview unavailable");
        paintBase(c, look);
        c.drawImage(frame, 0, 0);
        c.canvas.dataset.scene = "3d";
      })
      .catch(() => {
        if (current !== revision) return;
        paintBase(c, look);
        c.save();
        c.translate(336, 404);
        A.draw(c, look, { near: [-15, -45], far: [82, -150] }, 1.85);
        c.restore();
        c.canvas.dataset.scene = "sketch";
      });
  }
  function paintBase(c, o) {
    c.clearRect(0, 0, 720, 710);
    const glow = c.createRadialGradient(360, 360, 30, 360, 360, 350);
    glow.addColorStop(0, o.gear + "ab");
    glow.addColorStop(1, o.gear + "00");
    c.fillStyle = glow;
    c.fillRect(0, 0, 720, 710);
    A.paint(c).oval(360, 649, 172, 25, "#010716c0", null);
  }
  function draw() {
    const o = options(),
      { fee, contract } = C.offer(o.rating);
    const showPhoto = photo && !modelView;
    $("pressPhoto").hidden = !showPhoto;
    $("model").style.visibility = showPhoto ? "hidden" : "visible";
    $("swapView").hidden = !photo;
    $("turnModel").hidden = showPhoto;
    $("turnModel").textContent = turned ? "See the front" : "See the back";
    $("swapView").textContent = showPhoto ? "Ring model" : "Studio photo";
    $("viewLabel").textContent = showPhoto ? "Studio photo" : "Ring model";
    if (!showPhoto) ringModel({ ...o, photo });
    const face = document.createElement("canvas");
    face.width = face.height = 240;
    const ctx = face.getContext("2d");
    ctx.fillStyle = A.shade(o.gear, 0.45);
    ctx.fillRect(0, 0, 240, 240);
    ctx.translate(103, 366);
    A.draw(ctx, o, { near: [-5, -44] }, 1.84);
    $("mug").src = photo ? head(photo) : designs.portrait || face.toDataURL("image/webp", 0.86);
    $("billed").textContent = o.name || "Your wrestler";
    $("role").textContent = [o.style, o.alignment, o.personality].join(" · ");
    $("kit").textContent = [o.build + " build", o.wear, o.attire === "Classic" ? "" : o.attire]
      .filter(Boolean)
      .join(" · ");
    $("fee").textContent = money(fee) + " signing fee";
    $("wage").textContent = money(contract.wage) + " per week for " + contract.weeksLeft + " weeks";
    $("sign").textContent =
      fee > S.getCampaignState().cash ? "Insufficient funds" : "Create and sign · " + money(fee);
    $("sign").disabled = signing || busy.has("portrait") || fee > S.getCampaignState().cash;
  }
  // Decode the file locally and save only a resized, re-encoded raster.
  async function pixels(file, portrait) {
    if (
      !file ||
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 8 * 1024 * 1024
    )
      throw Error("Use a JPEG, PNG or WebP file up to 8 MB.");
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) throw Error("The file could not be decoded as an image.");
    try {
      if (bitmap.width * bitmap.height > 32000000) throw Error("Choose an image smaller than 32 megapixels.");
      const canvas = document.createElement("canvas"),
        c = canvas.getContext("2d");
      canvas.width = portrait ? 256 : 640;
      canvas.height = portrait ? 256 : 360;
      const zoom = Math.max(canvas.width / bitmap.width, canvas.height / bitmap.height);
      const w = bitmap.width * zoom,
        h = bitmap.height * zoom;
      c.fillStyle = "#0b1324";
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.drawImage(bitmap, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      for (const q of [0.85, 0.72, 0.55, 0.38]) {
        const data = canvas.toDataURL("image/webp", q);
        if (data.length <= 145000 && data.startsWith("data:image/webp;")) return data;
      }
      throw Error("Use a less detailed image or a browser with WebP encoding.");
    } finally {
      bitmap.close();
    }
  }
  for (const [key, reset, update] of [
    ["portrait", "resetPortrait", draw],
    ["banner", "resetBanner", previewShow],
  ]) {
    $(reset).onclick = () => {
      delete designs[key];
      $(key).value = "";
      $(reset).hidden = true;
      update();
    };
    $(key).onchange = async () => {
      if (!$(key).files.length) return;
      busy.add(key);
      updateChoices();
      $(key).disabled = true;
      $(reset).hidden = true;
      (key === "portrait" ? $("sign") : $("saveShow")).disabled = true;
      status();
      try {
        designs[key] = await pixels($(key).files[0], key === "portrait");
        if (key === "portrait") selectPhoto("");
      } catch (e) {
        $(key).value = "";
        status(e.message, true);
      } finally {
        busy.delete(key);
        updateChoices();
        $(key).disabled = false;
        $(reset).hidden = !designs[key];
        $("saveShow").disabled = busy.has("banner");
        update();
      }
    };
  }
  function schedule(design) {
    if (busy.has("banner")) return;
    try {
      const show = C.schedule($("slot").value, design);
      display();
      status(
        show
          ? show.name + " scheduled for " + $("slot").selectedOptions[0].text + "."
          : "Assignment removed.",
      );
    } catch (e) {
      status(e.message, true);
    }
  }
  $("showForm").oninput = previewShow;
  $("showForm").onsubmit = (e) => {
    e.preventDefault();
    schedule({
      name: $("showName").value,
      colour: $("colour").value,
      image: designs.banner || $("arena").value,
    });
  };
  $("clearSlot").onclick = () => schedule("");
  $("talentForm").oninput = (e) => {
    if (
      [
        "frame",
        "build",
        "skin",
        "gear",
        "second",
        "accent",
        "print",
        "lettering",
        "letters",
        "badge",
        "attire",
        "wear",
        "head",
        "hair",
        "cut",
        "hairColour",
        "beard",
      ].includes(e.target.id)
    )
      modelView = true;
    dressing();
    draw();
  };
  $("talentForm").onsubmit = async (e) => {
    e.preventDefault();
    if (busy.has("portrait") || $("sign").disabled) return;
    signing = true;
    $("sign").disabled = true;
    try {
      updateChoices();
      $("portrait").disabled = true;
      const draft = { ...options(), image: $("mug").src };
      if (photo) {
        const response = await fetch(head(photo));
        if (!response.ok) throw Error("Photo unavailable. Choose another set or upload a portrait.");
        draft.photo = photo;
        draft.image = await pixels(await response.blob(), true);
      }
      const design = await C.sign(draft);
      if (photo) selectPhoto("");
      display();
      status(design.name + " signed. ");
      const link = document.createElement("a");
      link.href = "locker_room.html#backstage/" + design.id;
      link.textContent = "View profile →";
      $("status").append(link);
    } catch (e) {
      status(e.message, true);
    } finally {
      signing = false;
      $("portrait").disabled = false;
      updateChoices();
      draw();
    }
  };
  function switchTab() {
    const shows = location.hash === "#shows";
    $("wrestler").hidden = shows;
    $("shows").hidden = !shows;
    for (const link of document.querySelectorAll("main nav a[href^='#']")) {
      if (link.hash === (shows ? "#shows" : "#wrestler")) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    status();
  }
  window.addEventListener("hashchange", switchTab);
  display();
  updateChoices();
  selectPhoto(choices.find((button) => !button.disabled).value);
  switchTab();
})();
