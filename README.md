# Flintdisk Games Launcher

Downloads, updates and starts Flintdisk games straight from their **public GitHub releases**.
No GitHub sign-in is needed on any machine. Works with a mouse, the keyboard, or a controller.

![Launcher](screenshot.png)

## Using it

Download from the [latest release](../../releases/latest):

- **Portable:** `Flintdisk-Games-Launcher-<version>-portable.exe`. Runs from anywhere, nothing to install.
- **Installer:** `Flintdisk-Games-Launcher-<version>-setup.exe`. Adds a Start menu shortcut.

Windows may warn that it comes from an unknown publisher, because it is not signed.

Everything shows up in a **Flintdisk Games** folder in the Start menu: the launcher, and a shortcut for
each game you install (removed again when you uninstall it).

The launcher keeps itself up to date from this repo's releases. A new version downloads in the
background and goes in when you close the launcher, or straight away with **Restart to update**.
Turn that off in Settings if you'd rather update by hand.

The shelf has two tabs. **Library** holds the games you have installed; **Downloads** holds the rest. A game
stays in Downloads with its progress while it installs, then moves to the Library (the launcher follows it there
if you're looking at it). Uninstalling moves it back.

Games go to `%USERPROFILE%\Flintdisk Games` (change it in Settings). The folder holds a
`library.json` recording what's installed, so you can move or copy the whole folder.

| Controller | Keyboard | Does |
|---|---|---|
| D-pad / left stick | Arrows | Move |
| A | Enter | Library: play / update. Downloads: open the game's page |
| B | Esc | Back |
| X | N | Library: open the game's page. On a page: patch notes |
| Y | M | Options (folder, reinstall, uninstall, GitHub) |
| LB / RB | Q / E | Previous / next game |
| LT / RT | 1 / 2 | Library / Downloads |
| L3 / R3 | V | Next layout (Row, Grid, List) |
| Menu | S | Settings |
| View | F11 | Full screen |
| | F5 | Check for updates |

Button labels switch to PlayStation symbols for PlayStation controllers. The launcher ignores the
controller while a game has focus.

## How it works

- Update checks use the public GitHub API, and send the last ETag so unchanged repos don't count
  against the 60 checks an hour GitHub gives signed-out users. If that limit runs out, it reads the
  public release pages instead.
- Each game takes its newest stable release; repos with only pre-releases (G-Kart, Project Hop) get the newest pre-release.
- Zip and tar.gz releases are unpacked over the existing folder, so files the game created itself are kept.
- Bingit Hockey uses its release `manifest.json`, so only changed files are downloaded and each is checked against its sha256.
- Releases for the launcher itself are tagged `vX.Y.Z` and need both the `-portable.exe` and the `-setup.exe`;
  the portable copy replaces its own file, the installed copy runs the new installer silently.
- Games that update themselves (G-Fighter, Arena Cards, ...) still work. The launcher just offers the update too.

## Game pages

Every game has a full page: its trailers, screenshots and short clips, a description, feature highlights, tags,
details (players, online, controls, platforms, version, size, play time) and the latest patch notes, with more
games from the same folder at the bottom. Open it with A on a game in Downloads, with X in the Library, or with
the **i** button next to Play. On a page, LB / RB go to the previous or next game, a screenshot opens full screen,
and B goes back.

The text is in `src/games/<id>/store.json` (tagline, about, features, tags, details). Screenshots and clips are
made by `node tools/make-media.js [id ...]` from `tools/media.json`, which points at recordings in the games'
own folders under Documents, or at the launcher's own captures in `tools/art-src/captures/` (not in the repo).
Those captures were recorded with each game's own test modes (bots or scripted players) on scratch copies of
the projects, in Godot's Movie Maker on a hidden desktop. Keep each game's media to about 5 MB.

## Layouts

The shelf has three layouts: **Row** (the big hero with a row of games under it), **Grid** (a small hero strip
and every game in tiles) and **List** (a list of games on the left, the selected game large on the right).
Library and Downloads each remember their own: change them with the buttons at the right of the shelf heading,
V, or L3 / R3.

## Trailers

A game with a `trailers` list in `src/catalog.js` (`[{ file, title }]`, files in `src/games/<id>/`) gets a
**Watch trailer** button. Use 720p copies and keep each around 20 MB or less: they ship inside the launcher.
The player works with a controller: A plays or pauses, the buttons skip 10 seconds, B closes. Games with more
than one trailer also get previous and next buttons.

## Coming soon and pre-load

A game in `src/catalog.js` whose repo has no release for it yet shows **Coming Soon...**, with its page, art and media
as usual. **Pre-load** next to it marks it: the launcher downloads and installs it by itself as soon as its first
release is up (on its next check for updates, every 30 minutes and at start). The mark is dropped once it is installed,
and pressing the button again cancels it. Arlo 3D: Arlo Escapade (`escapade-` tags) and The Legend of Shun Djeng
(`shun-` tags, in `allidisk/arlo-builds`) are listed this way.

## Hiding games

Pick **Hide from library** in a game's Options menu (Y / M) to take it off the shelf. It stays installed,
and **Update all** skips it. Settings lists hidden games; select one to bring it back. Each machine
remembers its own hidden games.

## Folders

Games that belong together share one folder on the shelf (the four Arlo games, and Broodt 1 and 2). Select the folder and press
A / Enter (or double-click it) to open it; B / Esc, or the **All games** card, goes back. The folder opens on the
game you picked last, and the launcher remembers whether you left it open. A game joins a folder with
`group` in `src/catalog.js`; the folders themselves (name, blurb, which games' art they use) are in
`groups` at the end of that file. A folder only shows when it holds two or more games in that tab; a lone game sits on the shelf by itself.

## Age-restricted games

A game with `ageGate` in `src/catalog.js` asks the player to confirm their age the first time they
select it on a machine (Share Simulator: 18+, for drug references and depictions of drug use).

## Adding a game

Add an entry to `src/catalog.js` (repo, which asset to download per OS, which program to run), then
add art in `tools/make-art.js` and run:

```
npx electron tools/make-art.js
node tools/finish-art.js
```

That writes `src/games/<id>/cover.jpg`, `thumb.jpg` and `logo.png`. The finished art is in the repo.
The raw source art (`tools/art-src`, copied from the games' own projects) is not, apart from the fonts,
so copy it back from those projects before re-running the art script.

## Full screen

Some games have no full-screen setting of their own (the Arlo games). Give their platform entry a
`fullscreenArg` (`'--fullscreen'` for Godot builds) and the launcher passes it when it starts them, and puts
it on their Start menu shortcuts. **Open games full screen** in Settings turns this off for people who want a
window.

## Fonts

Fredoka and Nunito (SIL Open Font License), Silkscreen (SIL OFL), Kenney Future (CC0, see its
license file) and Old English Five (see its EULA). Each license sits next to its font.

## Building

```
npm install
npm start          # run from source
npm run dist       # portable exe + installer in dist/
```

The NSIS installer step fails when the project sits in a folder with a very long path. Build from a
short path (e.g. `C:\src\flintdisk-launcher`) if that happens.

## Controller layer

Some games don't read a controller by themselves (Safe & Sound), or only in play and not in their menus (Plaza Chase). For those, the launcher runs `flintpad.exe` beside the game. Like a Steam Input game config, but with no Steam needed, it reads Xbox-style controllers through XInput and sends the game's own keys and mouse, only while that game's window is in front.

- **First-controller games:** Arlo the Robot, Arlo Triple Attack, Arlo Arcade, Broodt and Broodt 2 read a controller themselves, but player 1 (and Arcade's menus) only listen to the first one Windows lists. On a handheld PC played docked, that is the idle built-in controller. Their `always` layout sends whatever controller is in use as player 1's keys as well. These games treat player 1's keys and first controller as the same player, so the built-in controls keep working too. Arcade and Triple Attack also read other players' controllers, so with `solo` the layer steps aside for the rest of the session once a second controller is used.
- **Layouts:** each game's `pad` entry in `src/catalog.js`. `play` is used while the game hides the mouse pointer (mouse look), `menu` while it shows one, and `always` whatever the pointer does. `note` replaces the layout table on the game's page. A button keeps its action until it is let go, so a held button that hides the pointer doesn't flip the layout back and forth. `help` is the table shown on the game's page.
- **Source:** `tools/pad/flintpad.c`. Build it with `sh tools/pad/build.sh` (mingw gcc), which writes `build/flintpad.exe`; electron-builder ships it as `resources/flintpad.exe`. `sh tools/pad/test.sh` plays scripted controller input through each layout and prints what would be sent.
- **Setting:** Settings → Controller layer turns it off. It only runs for games started from the launcher, and stops, letting go of every key, when the game closes.

## Bonus

The Bonus tab (after Downloads) holds manuals, magazines and other extras, read in the launcher's own page reader: one page or two side by side, zoom to read, all with a controller (A zoom, LB/RB turn pages, X one or two pages, Y options, B close). Each game's page lists its own.

- **List:** `src/bonus.js` (kind, title, game or series, file, year, blurb). Covers and page counts are in `src/bonus/`, made by `electron tools/make-bonus.js`, which also copies each PDF from its game's source (`tools/bonus-src.json`) into `tools/bonus-out/`.
- **Files:** assets of the `bonus` release in this repo. The launcher downloads each the first time it's opened into `<userData>/bonus` and keeps it (Options → Remove from this PC). To add one, upload its PDF to that release and ship a launcher with its entry and cover. `FLINT_BONUS_LOCAL=tools/bonus-out` reads them from disk instead, for testing.
- **Reader:** pdf.js 3.11 (`src/renderer/vendor`, Apache 2.0), loaded the first time the reader opens.
