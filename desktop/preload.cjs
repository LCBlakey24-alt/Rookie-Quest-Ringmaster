// Runs before each page of the game. It puts the saved career in place when the game starts, writes it
// to disk whenever the game saves, and gives the pages the few things only a desktop game has.
const { contextBridge, ipcRenderer } = require("electron");

const mine = (key) => key.startsWith("ringmaster_");
const keys = () => Object.keys(localStorage).filter(mine);

// Only the first page gets anything here. After that the storage is the newer of the two.
const saved = ipcRenderer.sendSync("career:open");
if (saved) {
  for (const key of keys()) if (!(key in saved)) localStorage.removeItem(key);
  for (const [key, value] of Object.entries(saved)) localStorage.setItem(key, value);
}

let waiting = null;
function write() {
  clearTimeout(waiting);
  waiting = null;
  ipcRenderer.sendSync(
    "career:write",
    Object.fromEntries(keys().map((key) => [key, localStorage.getItem(key)])),
  );
}
const changed = () => (waiting ??= setTimeout(write, 250));
// Leaving a page, or the game, must not lose the last quarter of a second.
addEventListener("pagehide", () => waiting && write());

contextBridge.executeInMainWorld({
  func: (changed) => {
    for (const name of ["setItem", "removeItem", "clear"]) {
      const usual = Storage.prototype[name];
      Storage.prototype[name] = function (...given) {
        const result = usual.apply(this, given);
        if (this === window.localStorage) changed();
        return result;
      };
    }
  },
  args: [changed],
});
if (keys().length && !saved) changed();

contextBridge.exposeInMainWorld("RingmasterDesktop", {
  quit: () => ipcRenderer.send("game:quit"),
  fullScreen: (on) => ipcRenderer.invoke("game:full-screen", on),
  showSaves: () => ipcRenderer.send("game:show-saves"),
});
