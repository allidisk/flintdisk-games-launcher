// The games the launcher knows about. Every repo here is public, so nothing needs a GitHub sign-in.
//
// Per platform ("win32", "linux", "darwin") a game says how its release is shipped:
//   kind "zip"      one .zip asset (matched by `asset`), unpacked into the game folder
//   kind "targz"    one .tar.gz asset, unpacked into the game folder
//   kind "exe"      one self-contained executable, downloaded as is
//   kind "manifest" a JSON asset listing every file with its sha256 (Bingit Hockey); only
//                   changed files are downloaded
// `exe` names the program to start; when it is missing the launcher picks the biggest .exe.
// `tagPrefix` lets several games share one repo (each game's releases start with its prefix).

module.exports = [
  {
    id: 'g-fighter',
    name: 'G-Fighter',
    subtitle: 'Crossover Clash',
    repo: 'allidisk/g-fighter-builds',
    genre: 'Platform fighter',
    blurb: 'The crossover platform fighter. Arcade, Versus and Training on one stage.',
    accent: '#ffd23f',
    platforms: {
      win32: { kind: 'zip', asset: /^G-Fighter\.zip$/i, exe: 'G-Fighter.exe' },
    },
    selfUpdates: true,
    // 720p copies of the trailers in g-fighter/build, in src/games/g-fighter/.
    trailers: [
      { file: 'trailer-launch.mp4', title: '1.0 launch trailer' },
      { file: 'trailer-arlo.mp4', title: 'Arlo the Robot reveal' },
      { file: 'trailer-teaser.mp4', title: 'Teaser' },
    ],
  },
  {
    id: 'arena-cards',
    name: 'Arena Cards',
    repo: 'allidisk/arena-cards-builds',
    genre: 'Arena shooter',
    blurb: 'A fast arena shooter. Win a round and everyone else picks a card that changes their gun or their movement. First to 5 round wins takes the match.',
    notes: ['Online play needs Steam running. LAN play works without it.'],
    accent: '#e8463a',
    platforms: {
      win32: { kind: 'zip', asset: /^ArenaCards\.zip$/i, exe: 'ArenaCards.exe' },
      linux: { kind: 'targz', asset: /Linux\.tar\.gz$/i, exe: 'ArenaCards.x86_64' },
      darwin: { kind: 'zip', asset: /macOS\.zip$/i, exe: '.app' },
    },
    selfUpdates: true,
  },
  {
    id: 'grassroots',
    trailers: [{ file: 'trailer.mp4', title: 'Trailer' }], // 720p copy of the 1:28 trailer
    name: 'Grassroots',
    subtitle: 'formerly Project Seedling',
    repo: 'allidisk/project-seedling-builds',
    genre: 'Co-op adventure',
    blurb: 'A co-op game about a tiny Captain and a hundred Sprouts.',
    accent: '#7cc45a',
    platforms: {
      win32: { kind: 'zip', asset: /windows\.zip$/i, exe: 'Grassroots.exe' },
    },
    selfUpdates: true,
  },
  {
    id: 'project-echo', // keeps its old id, so existing installs and settings carry over
    name: 'Safe & Sound',
    oldNames: ['Project Echo'], // renamed in 0.1.9; old Start menu shortcuts get cleaned up
    repo: 'allidisk/echo-builds',
    genre: 'Social deduction heist',
    blurb: 'A social-deduction heist where the guards are blind and find their way by sound.',
    notes: ['Start Steam before playing.'],
    accent: '#7fe8ff',
    // No controller support of its own: the launcher's controller layer (tools/pad/flintpad.c) plays it with the
    // keys from its own Controls list (WASD, Shift run, Ctrl crouch, Q clap, E use, F tool, G drop, left click throw,
    // V talk, Tab map, H lists, F1/F2 in the lobby, Esc pause). Menus: the left stick moves the pointer, RT clicks
    // (A is left alone there, because Godot already presses the focused button with it).
    pad: {
      play: ['LS wasd', 'RS look 1300', 'A key E', 'B key Q', 'X key F', 'Y key G', 'LB key SHIFT', 'L3 key SHIFT', 'LT key CTRL',
        'RT mouse left', 'RB key V', 'BACK key TAB', 'START key ESC', 'UP key H', 'LEFT key F1', 'RIGHT key F2'],
      menu: ['LS cursor 1400', 'RS scroll', 'RT mouse left', 'LT mouse right', 'B key ESC', 'START key ESC'],
      help: {
        play: [['Left stick', 'Move'], ['Right stick', 'Look'], ['A', 'Pick up, put down, steal, open, radio'], ['B', 'Clap'],
          ['X', 'Use a tool'], ['Y', 'Drop the tool'], ['LB or L3', 'Run'], ['LT', 'Crouch (silent)'], ['RT', 'Throw a bottle'],
          ['RB', 'Push to talk'], ['View', 'Map'], ['D-pad up', 'Hide or show the lists'], ['D-pad left / right', 'Switch view / new layout (lobby)'], ['Menu', 'Pause']],
        menu: [['Left stick', 'Move the pointer'], ['RT', 'Click'], ['LT', 'Right click'], ['Right stick', 'Scroll'], ['B or Menu', 'Back']],
      },
    },
    platforms: {
      // The download may be renamed to match the game; take either, and prefer the new exe if both are there.
      win32: { kind: 'zip', asset: /^(SafeAndSound|ProjectEcho)\.zip$/i, exe: ['SafeAndSound.exe', 'ProjectEcho.exe'] },
    },
    selfUpdates: true,
  },
  {
    id: 'bingit-hockey',
    name: 'Bingit Hockey',
    repo: 'allidisk/bingit-hockey-builds',
    genre: 'Hockey deckbuilder',
    blurb: 'A fast free-for-all hockey deckbuilder for 2 to 6 players. Everyone defends their own net, and a goal against you knocks you out. Last skater standing wins.',
    accent: '#7ab8f0',
    dim: 0.62, // the rink art is very bright
    platforms: {
      // Each release has the loose files with a manifest (sha256 per file) and, since 0.67.8, the whole
      // game in one archive. New installs take the archive; updates fetch only the files that changed.
      win32: { kind: 'manifest', asset: /^manifest\.json$/i, full: { kind: 'zip', asset: /^Bingit_Hockey_Windows\.zip$/i }, exe: 'Bingit Hockey.exe' },
      linux: { kind: 'manifest', asset: /^manifest-linux\.json$/i, full: { kind: 'targz', asset: /^Bingit_Hockey_Linux\.tar\.gz$/i }, exe: 'BingitHockey.x86_64' },
    },
    selfUpdates: true,
  },
  {
    id: 'small-round-world',
    name: 'Small Round World',
    repo: 'allidisk/small-round-world-builds',
    genre: '3D platformer',
    blurb: 'A planet-hopping collectathon. Kip, a silent shepherd, hops between tiny round planets collecting Hearts.',
    accent: '#a9ef8f',
    platforms: {
      win32: { kind: 'zip', asset: /^SmallRoundWorld\.zip$/i, exe: 'SmallRoundWorld.exe' },
    },
    selfUpdates: true,
  },
  {
    id: 'share-simulator',
    name: 'Share Simulator',
    repo: 'allidisk/share-simulator-builds',
    genre: 'Party game',
    blurb: 'A first-person party game for 2 to 6 friends round a coffee table.',
    notes: ['For adults only (18+): contains drug references and depictions of drug use.', 'Steam needs to be running to play online.'],
    rating: '18+',
    // Asks for an 18+ confirmation the first time someone looks at it on a machine.
    ageGate: { age: 18, warning: 'contains drug references and depictions of drug use' },
    accent: '#ff9a4a',
    platforms: {
      win32: { kind: 'zip', asset: /^ShareSimulator.*\.zip$/i, exe: 'ShareSimulator.exe' },
    },
    selfUpdates: true,
  },
  {
    id: 'plaza-chase',
    name: 'Plaza Chase',
    repo: 'allidisk/plaza-chase-builds',
    genre: 'Online chase',
    blurb: 'An online chase game for 2 to 8 friends. The Runner gets a 10-second head start; the Chasers get a hot/cold meter and a Spot ping to find them.',
    notes: ['Start Steam before playing to host or join Steam lobbies. Direct IP works without it.'],
    accent: '#ff9f2e',
    // Plays with a pad by itself, but its menus and lobby are mouse buttons. The launcher's controller layer only
    // takes over while the game shows the pointer: the left stick moves it and RT clicks.
    pad: {
      menu: ['LS cursor 1400', 'RS scroll', 'RT mouse left', 'LT mouse right', 'B key ESC'],
      help: { menu: [['Left stick', 'Move the pointer'], ['RT', 'Click'], ['LT', 'Right click'], ['Right stick', 'Scroll'], ['B', 'Back']] },
    },
    platforms: {
      win32: { kind: 'zip', asset: /^PlazaChase-windows\.zip$/i, exe: 'PlazaChase.exe' },
      linux: { kind: 'targz', asset: /^PlazaChase-linux\.tar\.gz$/i, exe: 'PlazaChase.x86_64' },
    },
    selfUpdates: true,
  },
  {
    id: 'g-kart',
    name: 'G-Kart',
    repo: 'allidisk/g-kart',
    genre: 'Kart racer',
    blurb: 'A cartoon crossover kart racer.',
    accent: '#ffd23f',
    platforms: {
      win32: { kind: 'zip', asset: /Windows\.zip$/i },
    },
  },
  {
    id: 'project-hop',
    name: 'Project Hop',
    subtitle: 'Hippin It with Hop',
    repo: 'allidisk/project-hop',
    genre: 'Early demo',
    blurb: 'Hop works the night shift at the library: mop the floors, sweep up, take out the trash, sort the books, and cut loose.',
    accent: '#2bd99e',
    platforms: {
      win32: { kind: 'zip', asset: /Windows\.zip$/i },
    },
  },
  {
    id: 'arlo-1',
    group: 'arlo',
    name: 'Arlo the Robot',
    subtitle: '1993 · Windysoft',
    repo: 'allidisk/arlo-builds',
    tagPrefix: 'arlo1-',
    genre: '16-bit action platformer',
    blurb: 'A side-scrolling action platformer, made to look, sound and play like a real 1993 16-bit cartridge.',
    accent: '#ff4a5a',
    final: true,
    // Reads only the first controller (Godot device 0), which on a handheld PC is its own built-in pad. The
    // controller layer sends any pad to it as player 1's keys too (arrows, Z shoot, X jump, C dash, Enter start).
    pad: { always: ['LS arrows', 'UP key UPARROW', 'DOWN key DOWNARROW', 'LEFT key LEFTARROW', 'RIGHT key RIGHTARROW', 'X key Z', 'A key X', 'B key C', 'START key ENTER'], note: 'This game only listens to the first controller Windows finds. On a handheld PC that is its own built-in controls, even when you play docked with another controller. The launcher passes the controller you are holding to the game as player 1.' },
    platforms: {
      win32: { kind: 'exe', asset: /^ArloTheRobot\.exe$/i, exe: 'ArloTheRobot.exe', fullscreenArg: '--fullscreen' },
    },
  },
  {
    id: 'arlo-2',
    group: 'arlo',
    name: 'Arlo the Robot 2',
    subtitle: '1994 · Windysoft',
    repo: 'allidisk/arlo-builds',
    tagPrefix: 'arlo2-',
    genre: '16-bit action platformer',
    blurb: 'The 1994 sequel. More zones, new moves, and a sidekick called Zip.',
    accent: '#ffb02e',
    final: true,
    platforms: {
      win32: { kind: 'exe', asset: /^ArloTheRobot2\.exe$/i, exe: 'ArloTheRobot2.exe', fullscreenArg: '--fullscreen' },
    },
  },
  {
    id: 'arlo-3',
    group: 'arlo',
    name: 'Arlo the Robot 3',
    subtitle: '1995 · Windysoft',
    repo: 'allidisk/arlo-builds',
    tagPrefix: 'arlo3-',
    genre: '16-bit action platformer',
    blurb: "The 1995 third game. Servo's space station hangs over Gear City, and a rival robot called Blastick is out to beat Arlo. Play as Arlo and Zip, Zip alone, or Blastick.",
    accent: '#ff9074',
    final: true,
    platforms: {
      win32: { kind: 'exe', asset: /^ArloTheRobot3\.exe$/i, exe: 'ArloTheRobot3.exe', fullscreenArg: '--fullscreen' },
    },
  },
  {
    id: 'arlo-triple',
    group: 'arlo',
    name: 'Arlo Triple Attack',
    subtitle: '3 games in 1 · Windysoft',
    repo: 'allidisk/arlo-builds',
    tagPrefix: 'triple-',
    genre: '16-bit action platformer',
    blurb: 'All three Arlo the Robot games on one cartridge, tuned up for newcomers: more lives, more checkpoints, healing in boss fights, and battery saves in every game.',
    accent: '#ffd21e',
    final: true,
    // Player 1 and the menu read only the first controller; Arlo 2 and 3 also read a second one for player 2 (Zip).
    // So the layer sends player 1's keys only while one controller is in use.
    pad: { always: ['LS arrows', 'UP key UPARROW', 'DOWN key DOWNARROW', 'LEFT key LEFTARROW', 'RIGHT key RIGHTARROW', 'X key Z', 'A key X', 'B key C', 'START key ENTER'], solo: true, note: 'Its menus and player 1 only listen to the first controller Windows finds. On a handheld PC that is its own built-in controls, even when you play docked with another controller. While only one controller is being used, the launcher passes it to the game as player 1. Once a second controller presses something, the game numbers them itself.' },
    platforms: {
      win32: { kind: 'exe', asset: /^ArloTripleAttack\.exe$/i, exe: 'ArloTripleAttack.exe', fullscreenArg: '--fullscreen' },
    },
  },
  {
    id: 'arlo-arcade',
    group: 'arlo',
    name: 'Arlo Arcade',
    subtitle: '1998 · Windysoft',
    repo: 'allidisk/arlo-builds',
    tagPrefix: 'arcade-',
    genre: 'Board party game',
    blurb: "Arlo's day off, on the WindySoft Ursa CD console. Go round the board, fill it with arcade machines, win other people's off them in mini games, and take the whole place home. 1 to 4 players, seven boards, twelve mini games.",
    accent: '#ffb81e',
    final: true,
    // Controllers fill ports 1-4 in Windows' order and the menus read port 1 only (scripts/ursa/pad.gd), so on a
    // handheld PC played docked, the built-in pad is player 1. Port 1's keys: arrows, Z = A, X = B, Enter = Start.
    pad: { always: ['LS arrows', 'UP key UPARROW', 'DOWN key DOWNARROW', 'LEFT key LEFTARROW', 'RIGHT key RIGHTARROW', 'A key Z', 'B key X', 'START key ENTER'], solo: true, note: 'Its menus and player 1 only listen to the first controller Windows finds. On a handheld PC that is its own built-in controls, even when you play docked with another controller. While only one controller is being used, the launcher passes it to the game as player 1. Once a second controller presses something, the game numbers them itself.' },
    platforms: {
      win32: { kind: 'exe', asset: /^ArloArcade\.exe$/i, exe: 'ArloArcade.exe', fullscreenArg: '--fullscreen' },
    },
  },
  {
    id: 'arlo-escapade',
    group: 'arlo',
    name: 'Arlo 3D: Arlo Escapade',
    subtitle: '2000 · Windysoft',
    repo: 'allidisk/arlo-builds',
    tagPrefix: 'escapade-',
    genre: '3D action platformer',
    blurb: 'The first mainline 3D Arlo, for the WindyVision Orion. Magnet shoes that walk up steel walls, antennas he crosses as a TV signal, conveyor belts and fans, and five campaigns telling the same few days from five sides.',
    accent: '#ff5a3c',
    platforms: {
      win32: { kind: 'exe', asset: /^ArloEscapade\.exe$/i, exe: 'ArloEscapade.exe', fullscreenArg: '--fullscreen' },
    },
  },
  {
    id: 'broodt',
    group: 'broodt',
    name: 'Broodt',
    subtitle: '1987 · Windysoft',
    repo: 'allidisk/arlo-builds',
    tagPrefix: 'broodt-',
    genre: '8-bit platformer',
    blurb: "Windysoft's first try at a mascot, for the 8-bit W-01S. The wicked dinosaur King Rex has carried Broodette off to his volcano, so Broodt takes up his club and sets out across five worlds to bring her back.",
    accent: '#f0702a',
    final: true,
    // Reads only controller 0. Player 1's keys: arrows, X jump, Z club, Enter start.
    pad: { always: ['LS arrows', 'LEFT key LEFTARROW', 'RIGHT key RIGHTARROW', 'A key X', 'X key Z', 'B key Z', 'START key ENTER'], note: 'This game only listens to the first controller Windows finds. On a handheld PC that is its own built-in controls, even when you play docked with another controller. The launcher passes the controller you are holding to the game as player 1.' },
    platforms: {
      win32: { kind: 'exe', asset: /^Broodt\.exe$/i, exe: 'Broodt.exe', fullscreenArg: '--fullscreen' },
    },
  },
  {
    id: 'broodt-2',
    group: 'broodt',
    name: 'Broodt 2',
    subtitle: '1989 · Windysoft',
    repo: 'allidisk/arlo-builds',
    tagPrefix: 'broodt2-',
    genre: '8-bit platformer',
    blurb: 'Made in eight weeks by a brand-new team, in time for Christmas. King Rex of the next kingdom has carried off Princess Brodette, and Broodt crosses eight worlds, from the Desert to the Moon, to win her back.',
    accent: '#a050c8',
    final: true,
    // Reads only controller 0. Player 1's keys: arrows, X jump, Z club, Enter start.
    pad: { always: ['LS arrows', 'LEFT key LEFTARROW', 'RIGHT key RIGHTARROW', 'A key X', 'X key Z', 'B key Z', 'START key ENTER'], note: 'This game only listens to the first controller Windows finds. On a handheld PC that is its own built-in controls, even when you play docked with another controller. The launcher passes the controller you are holding to the game as player 1.' },
    platforms: {
      win32: { kind: 'exe', asset: /^Broodt2\.exe$/i, exe: 'Broodt2.exe', fullscreenArg: '--fullscreen' },
    },
  },
  {
    id: 'shun-djeng',
    name: 'The Legend of Shun Djeng',
    subtitle: 'Windysoft',
    repo: 'allidisk/arlo-builds',
    tagPrefix: 'shun-',
    genre: '3D action adventure',
    blurb: 'The first game in a new WindySoft series, for the Ursa. One night the sun goes out over the empire of Nipossa, and Shun of the Djeng bloodline of samurai sets out to bring back the light.',
    accent: '#e0a040',
    platforms: {
      win32: { kind: 'exe', asset: /^ShunDjeng\.exe$/i, exe: 'ShunDjeng.exe', fullscreenArg: '--fullscreen' },
    },
  },
];

// Folders on the shelf. A game with `group` sits in that folder instead of on the shelf itself; the folder takes
// the place of its first game. `cover` and `logo` name the games whose art the folder borrows.
module.exports.groups = [
  {
    id: 'arlo',
    name: 'Arlo the Robot',
    blurb: "Windysoft's 16-bit robot platformers: the 1993 original, its 1994 and 1995 sequels, Arlo Triple Attack with all three on one cartridge, the 1998 party game Arlo Arcade, and Arlo's first 3D adventure, Arlo Escapade.",
    accent: '#ff4a5a',
    cover: 'arlo-triple',
    logo: 'arlo-1',
  },
  {
    id: 'broodt',
    name: 'Broodt',
    blurb: "Windysoft's first mascot, a Stone Age caveman with a club, on the 8-bit W-01S: the 1987 original and its 1989 sequel.",
    accent: '#f0702a',
    cover: 'broodt',
    logo: 'broodt',
  },
];
