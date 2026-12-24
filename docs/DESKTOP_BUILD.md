# The desktop game

Ringmaster can run as a desktop game for Windows, Linux (which includes Steam Deck) and macOS. It is the same game as in the browser. [Electron](https://www.electronjs.org/) (MIT licence) supplies the window. Nothing in `ui/` was copied or changed to make it, apart from three things on the main menu that only show there.

| | In the browser | On the desktop |
| --- | --- | --- |
| Saves | Hidden in the browser's storage | A real file, `career.json`, and the one before it |
| Network | None used | None allowed: every address outside the game is refused |
| Window | A tab | Full screen, or a window. F11, Alt+Enter or **Settings** changes it, and it is remembered |
| Leaving | Close the tab | **Quit game** on the main menu |

## Run it

You need Node 22 or newer.

```bash
cd desktop
npm install
npm start              # play from the repository
npm run build          # make a build for this computer in desktop/out
npm run build -- win32 x64     # or linux x64, darwin arm64
```

A Windows build can be made on Linux. It is one folder: zip it, and `Ringmaster.exe` starts the game. It is not signed, so Windows will warn about an unknown publisher.

## Saves

| System | Folder |
| --- | --- |
| Windows | `%APPDATA%\Ringmaster\saves` |
| Linux and Steam Deck | `~/.config/Ringmaster/saves` |
| macOS | `~/Library/Application Support/Ringmaster/saves` |

**Settings → Open the saves folder** goes there. The game writes the file a quarter of a second after each change, and before it leaves a page or quits. It writes a new file first and swaps it in, so a crash or power cut leaves the last good save. If a file will not open, the game uses the one before, keeps the damaged one beside it and says so.

When the game starts, the file wins over anything the window remembers. That is what lets Steam Cloud bring a career from another computer. Steam's Auto-Cloud can copy this folder with no code. The window's own settings are kept outside it, because they belong to one screen.

Browser careers do not move by themselves. Use **Export save** in the browser and **Import save** in the desktop game.

## What goes in

`desktop/files.cjs` lists the folders that ship: `ui/` and the parts of `assets/` the game uses, with the credits. Tests, tools, documents and two pages for developers stay out, and the game refuses to open anything else.

## Tests

- `npm test` runs `tests/browser/desktop-files.test.cjs`: which files open, and saves that are whole, damaged, cut short or from a newer version.
- `npm run test:desktop` needs `npm install` in `desktop/` first. It starts a career, books and watches a 3D match, settles the week, opens every page, quits, deletes everything but the save file, and comes back to the same career. Then it kills the game and checks the file. Set `RINGMASTER_APP` to a finished build to test that instead. With no screen, put `xvfb-run -a` in front.

Tested on 24 December 2026 on Linux with software graphics, from the repository and as a finished build. The Windows build was made but has not been started on Windows. macOS, Steam Deck, the Steam overlay and a real graphics card have not been tried.
