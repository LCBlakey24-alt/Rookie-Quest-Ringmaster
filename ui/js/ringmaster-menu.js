const State = window.RingmasterState;
const log = (message) =>
  (document.getElementById("careerLog").textContent = message);
const profile = State.getBrandProfile();
if (State.hasCampaign()) {
  const resume = document.getElementById("continueCareer");
  resume.hidden = false;
  if (State.liveShow()) {
    resume.href = "post_show_report_v2.html";
    resume.textContent = "Resume live broadcast →";
  }
  resume.className = "button primary";
  document.querySelector(".menu-actions").prepend(resume);
  document.getElementById("newCareer").className = "button secondary";
  document.getElementById("profileStatus").textContent = profile.brand_name;
  document.getElementById("profileSub").textContent =
    `Week ${State.getWeek()} · ${State.getLifetimeShowCount()} shows in the books. Your next chapter is waiting.`;
} else document.getElementById("exportSave").disabled = true;
document.getElementById("loadCareer").onclick = () =>
  document.getElementById("saveFile").click();
document.getElementById("saveFile").onchange = async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > 5 * 1024 * 1024)
      throw new Error("Choose a save smaller than 5 MB.");
    const payload = JSON.parse(await file.text());
    State.validateSave(payload);
    if (
      State.hasCampaign() &&
      !confirm(
        "Replace the current campaign with this save? Export your current save first if you want to keep it.",
      )
    )
      return;
    State.importPrototypeSave(payload);
    location.href = "campaign_dashboard.html";
  } catch (error) {
    log(`Could not load save: ${error.message}`);
  } finally {
    event.target.value = "";
  }
};
document.getElementById("exportSave").onclick = () => {
  const blob = new Blob(
      [JSON.stringify(State.exportPrototypeSave(), null, 2)],
      { type: "application/json" },
    ),
    url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = "ringmaster-save.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  log("Save exported. Keep this file to back up your campaign.");
};
const settings = document.getElementById("settings");
document.getElementById("options").onclick = () => {
  document.getElementById("largeText").checked =
    document.body.classList.contains("a11y-large");
  document.getElementById("reduceMotion").checked =
    document.body.classList.contains("reduce-motion");
  document.getElementById("tvMode").checked =
    document.body.classList.contains("tv-mode");
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem("ringmaster_settings") || "{}");
  } catch {}
  document.getElementById("soundOn").checked = saved.sound !== false;
  document.getElementById("voiceOn").checked = saved.voice !== false;
  settings.showModal();
};
document.getElementById("closeSettings").onclick = () => {
  const value = {
    largeText: document.getElementById("largeText").checked,
    reduceMotion: document.getElementById("reduceMotion").checked,
    tvMode: document.getElementById("tvMode").checked,
    sound: document.getElementById("soundOn").checked,
    voice: document.getElementById("voiceOn").checked,
  };
  try {
    localStorage.setItem("ringmaster_settings", JSON.stringify(value));
    document.body.classList.toggle("a11y-large", value.largeText);
    document.body.classList.toggle("reduce-motion", value.reduceMotion);
    document.body.classList.toggle("tv-mode", value.tvMode);
    settings.close();
  } catch {
    log("Settings could not be saved. Browser storage may be full.");
  }
};

// The desktop game can also quit, fill the screen and show where it keeps the career.
const desktop = window.RingmasterDesktop;
if (desktop) {
  document.getElementById("buildNote").textContent = "In development";
  const quit = document.getElementById("quitGame"),
    fullScreen = document.getElementById("fullScreen");
  quit.hidden = document.getElementById("desktopSettings").hidden = false;
  quit.onclick = () => desktop.quit();
  document.getElementById("showSaves").onclick = () => desktop.showSaves();
  document.getElementById("options").addEventListener("click", async () => {
    fullScreen.checked = await desktop.fullScreen();
  });
  fullScreen.onchange = () => desktop.fullScreen(fullScreen.checked);
}
