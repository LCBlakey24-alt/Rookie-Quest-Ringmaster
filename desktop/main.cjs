// Ringmaster as a desktop game. The same pages as in the browser, from the game's own files, with no
// network at all, real save files, full screen and a way to quit.
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, session, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { fileFor, typeOf } = require("./files.cjs");
const { saves } = require("./saves.cjs");

const HOME = "game://ringmaster/ui/main_menu.html";
// In a build the game's files are beside this one. From the repository they are one folder up.
const root = app.isPackaged ? path.join(__dirname, "game") : path.join(__dirname, "..");
const option = (name) => app.commandLine.hasSwitch(name);

// A separate place for tests, and for anyone who wants the game on a stick.
if (option("saves-in")) app.setPath("userData", path.resolve(app.commandLine.getSwitchValue("saves-in")));

protocol.registerSchemesAsPrivileged([
  {
    scheme: "game",
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true },
  },
]);

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(start);
app.on("window-all-closed", () => app.quit());

const POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "connect-src 'self' data: blob:",
  "object-src 'none'",
  "frame-src 'none'",
].join("; ");

async function answer(request) {
  const file = fileFor(request.url);
  let body = null;
  if (file)
    try {
      body = await fs.promises.readFile(path.join(root, ...file.split("/")));
    } catch {}
  if (!body) {
    console.error("missing " + new URL(request.url).pathname);
    return new Response("Not found", { status: 404 });
  }
  return new Response(body, {
    headers: { "Content-Type": typeOf(file), "Content-Security-Policy": POLICY, "Cache-Control": "no-cache" },
  });
}

// How the window was left. This is about the screen it is on, so it stays out of the saves folder.
const screenFile = () => path.join(app.getPath("userData"), "screen.json");
function lastScreen() {
  try {
    return { fullScreen: JSON.parse(fs.readFileSync(screenFile(), "utf8")).fullScreen !== false };
  } catch {
    return { fullScreen: true };
  }
}

function start() {
  Menu.setApplicationMenu(
    process.platform === "darwin" ? Menu.buildFromTemplate([{ role: "appMenu" }]) : null,
  );
  protocol.handle("game", answer);
  const { defaultSession } = session;
  defaultSession.webRequest.onBeforeRequest((details, go) =>
    go({ cancel: !/^(game|data|blob|devtools|chrome-extension):/.test(details.url) }),
  );
  defaultSession.setPermissionRequestHandler((_, permission, reply) => reply(permission === "fullscreen"));

  const career = saves(path.join(app.getPath("userData"), "saves"));
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    backgroundColor: "#0B1324",
    title: "Ringmaster",
    icon: path.join(__dirname, "icon.png"),
    fullscreen: !option("windowed") && lastScreen().fullScreen,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), spellcheck: false },
  });
  window.once("ready-to-show", () => window.show());

  const mine = (event) => event.senderFrame?.url.startsWith("game://ringmaster/");
  let opened = false,
    told = false;
  function trouble(message, detail) {
    if (told) return;
    told = true;
    dialog.showMessageBox(window, { type: "warning", title: "Ringmaster", message, detail });
  }
  // The page waits for each answer, and the first one given is the one it gets.
  ipcMain.on("career:open", (event) => {
    const first = !opened && mine(event);
    opened ||= first;
    const { values, from, problems } = first ? career.read() : { values: null, problems: [] };
    event.returnValue = values;
    if (problems.length)
      trouble(
        from
          ? "Your last save could not be opened, so the one before it was."
          : "Your save could not be opened.",
        problems.join("\n") + "\n\nThe file has been kept in:\n" + career.folder,
      );
  });
  ipcMain.on("career:write", (event, values) => {
    try {
      if (opened && mine(event)) career.write(values);
    } catch (error) {
      trouble("Your career could not be written to disk.", `${error.message}\n\n${career.folder}`);
    }
    event.returnValue = true;
  });

  const setFullScreen = (on) => {
    window.setFullScreen(on);
    try {
      fs.writeFileSync(screenFile(), JSON.stringify({ fullScreen: on }));
    } catch {}
    return on;
  };
  ipcMain.handle("game:full-screen", (_, on) =>
    typeof on === "boolean" ? setFullScreen(on) : window.isFullScreen(),
  );
  ipcMain.on("game:quit", () => app.quit());
  ipcMain.on("game:show-saves", () => {
    fs.mkdirSync(career.folder, { recursive: true });
    shell.openPath(career.folder);
  });

  const page = window.webContents;
  page.on("before-input-event", (event, key) => {
    if (key.type !== "keyDown" || key.isAutoRepeat) return;
    if (key.key === "F11" || (key.alt && key.key === "Enter")) {
      setFullScreen(!window.isFullScreen());
      event.preventDefault();
    }
  });
  // Nothing in the game leads out of it.
  page.on("will-navigate", (event) => event.url.startsWith("game://ringmaster/") || event.preventDefault());
  page.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("game://ringmaster/")) page.loadURL(url);
    return { action: "deny" };
  });
  app.on("second-instance", () => {
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  window.loadURL(HOME);
}
