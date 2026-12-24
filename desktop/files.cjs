// Which of the repository's files are the game, and what kind each one is.
// The desktop build ships these and nothing else, and will not open any other.
const path = require("node:path");

const FOLDERS = [
  "ui",
  "assets/audio",
  "assets/branding",
  "assets/fonts",
  "assets/marketing",
  "assets/portraits",
  "assets/quality",
  "assets/ringside",
  "assets/scouting",
  "assets/stages",
  "assets/touring",
  "assets/world",
];
// Pages for people who make the game.
const LEFT_OUT = ["ui/brand_assets.html", "ui/ragdoll_viewer.html"];
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".bin": "application/octet-stream",
  ".glb": "model/gltf-binary",
};

const typeOf = (file) => TYPES[path.posix.extname(file).toLowerCase()];
// A path inside the repository, with forward slashes.
const ships = (file) =>
  !!typeOf(file) && !LEFT_OUT.includes(file) && FOLDERS.some((folder) => file.startsWith(folder + "/"));

// The file an address asks for, or null if it is not one of the game's.
function fileFor(address) {
  let file;
  try {
    file = decodeURIComponent(new URL(address).pathname);
  } catch {
    return null;
  }
  if (/[\\\0]/.test(file)) return null;
  file = path.posix.normalize(file).replace(/^\/+/, "");
  return ships(file) ? file : null;
}

module.exports = { FOLDERS, LEFT_OUT, fileFor, ships, typeOf };
