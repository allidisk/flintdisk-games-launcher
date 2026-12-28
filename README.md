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
| A | Enter | Play / Install / Update |
| B | Esc | Back |
| X | N | Patch notes |
| Y | M | Options (folder, reinstall, uninstall, GitHub) |
| LB / RB | Q / E | Previous / next game |
| LT / RT | 1 / 2 | Library / Downloads |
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

## Trailers

A game with a `trailers` list in `src/catalog.js` (`[{ file, title }]`, files in `src/games/<id>/`) gets a
**Watch trailer** button. Use 720p copies and keep each around 20 MB or less: they ship inside the launcher.
The player works with a controller: A plays or pauses, the buttons skip 10 seconds, B closes. Games with more
than one trailer also get previous and next buttons.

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
