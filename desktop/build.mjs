// Makes the desktop game: node build.mjs [win32|linux|darwin] [x64|arm64]. The result is in desktop/out.
import { packager } from "@electron/packager";
import { createRequire } from "node:module";
import { cp, mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { FOLDERS, ships } = createRequire(import.meta.url)("./files.cjs");
const here = path.dirname(fileURLToPath(import.meta.url)),
  repository = path.join(here, ".."),
  stage = path.join(here, "out", "stage");
const [platform = process.platform, arch = "x64"] = process.argv.slice(2);

await rm(stage, { recursive: true, force: true });
await mkdir(stage, { recursive: true });
for (const file of ["main.cjs", "preload.cjs", "files.cjs", "saves.cjs", "icon.png", "package.json"])
  await cp(path.join(here, file), path.join(stage, file));
let count = 0;
for (const folder of FOLDERS)
  for (const entry of await readdir(path.join(repository, folder), {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile()) continue;
    const file = path.relative(repository, path.join(entry.parentPath, entry.name)).split(path.sep).join("/");
    if (!ships(file)) continue;
    await cp(path.join(repository, file), path.join(stage, "game", file));
    count++;
  }
// Whoever made something in the game is named in what is sold.
for (const file of ["AUDIO_CREDITS.md", "ARENA_ASSETS.md"])
  await cp(path.join(repository, "docs", file), path.join(stage, "game", "credits", file));

const [out] = await packager({
  dir: stage,
  out: path.join(here, "out"),
  platform,
  arch,
  name: "Ringmaster",
  executableName: platform === "linux" ? "ringmaster" : "Ringmaster",
  icon: path.join(here, platform === "win32" ? "icon.ico" : "icon.png"),
  appBundleId: "games.rookiequest.ringmaster",
  asar: true,
  overwrite: true,
  prune: false,
});
await rm(stage, { recursive: true, force: true });
// The game is in English, and the other languages of the window it runs in are 45 MB.
if (platform !== "darwin")
  for (const name of await readdir(path.join(out, "locales")))
    if (name !== "en-US.pak") await rm(path.join(out, "locales", name));
console.log(`${count} of the game's files in ${out}`);
