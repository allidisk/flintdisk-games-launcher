// Bonus content: manuals, magazines and other extras, read in the launcher's own page reader (Bonus tab).
//
// The files are assets of one GitHub release, BONUS_TAG in the launcher's own repo: the launcher downloads each the
// first time it is opened and keeps it. Covers and page counts are made by tools/make-bonus.js into src/bonus/.
//
//   id       unique, also the cover's file name (src/bonus/<id>.jpg)
//   kind     'manual' | 'magazine' | 'extra'
//   title    as shown on the tile
//   game     the game it belongs to (its page lists it), or null
//   series   for things that belong to no game: the shelf they sit on ("Windy Blast")
//   games    other games whose pages list it too (a magazine's reviews and previews)
//   file     the release asset's name
//   year     when it came out, in its world
//   blurb    one or two lines
const BONUS_REPO = 'allidisk/flintdisk-games-launcher';
const BONUS_TAG = 'bonus';

const items = [
  { id: 'windy-blast-100', kind: 'magazine', series: 'Windy Blast', game: null, games: ['arlo-escapade', 'shun-djeng', 'arlo-1', 'broodt', 'broodt-2'], year: 2002,
    title: 'Windy Blast #100 · April 2002', file: 'Windy_Blast_Issue_100_April_2002.pdf',
    blurb: "The 100-page collector's edition: world exclusives on Arlo Escapade 2 and The Legend of Sayo Djeng, Arlo's creator interviewed, Team Arlo, the Arlo story, fifteen years of WindySoft, the 100 greatest games and the archive of every issue." },
  { id: 'windy-blast-72', kind: 'magazine', series: 'Windy Blast', game: null, games: ['shun-djeng', 'arlo-escapade', 'arlo-arcade', 'arlo-2'], year: 1999,
    title: 'Windy Blast #72 · December 1999', file: 'Windy_Blast_Issue_72_December_1999.pdf',
    blurb: "WindySoft's official magazine. The cover story reviews The Legend of Shun Djeng, with a guide to Hotaru, plus a first look at Arlo Escapade, Arlo Arcade strategy, Arlo 2 codes, reviews and letters." },
  { id: 'windy-blast-01', kind: 'magazine', series: 'Windy Blast', game: null, games: ['arlo-1', 'arlo-2', 'broodt', 'broodt-2'], year: 1994,
    title: 'Windy Blast #1 · January 1994', file: 'Windy_Blast_Issue_01_January_1994.pdf',
    blurb: "The very first issue of WindySoft's magazine: a complete Arlo the Robot guide, a visit to the team who made Arlo, a first look at Arlo 2 and Zip, a tour of the WindyVision, reviews and a page for W-01S owners." },
  { id: 'broodt-manual', kind: 'manual', game: 'broodt', year: 1987, title: 'Broodt instruction booklet', file: 'Broodt_Manual.pdf',
    blurb: "The instruction booklet from the 1987 Broodt cartridge for the W-01S." },
  { id: 'broodt-2-manual', kind: 'manual', game: 'broodt-2', year: 1989, title: 'Broodt 2 instruction booklet', file: 'Broodt_2_Manual.pdf',
    blurb: "The instruction booklet from the 1989 Broodt 2 cartridge for the W-01S." },
  { id: 'arlo-1-manual', kind: 'manual', game: 'arlo-1', year: 1993, title: 'Arlo the Robot instruction manual', file: 'Arlo_the_Robot_Manual.pdf',
    blurb: "The manual from the Arlo the Robot box: the story, the characters, the controls, Arlo's moves and the items." },
  { id: 'arlo-2-manual', kind: 'manual', game: 'arlo-2', year: 1994, title: 'Arlo the Robot 2 instruction manual', file: 'Arlo_the_Robot_2_Manual.pdf',
    blurb: "The manual from the Arlo the Robot 2 box: the story, the characters, the controls and Zip, your buddy." },
  { id: 'arlo-3-manual', kind: 'manual', game: 'arlo-3', year: 1995, title: 'Arlo the Robot 3 instruction manual', file: 'Arlo_the_Robot_3_Manual.pdf',
    blurb: "The manual from the Arlo the Robot 3 box: the story, the characters, files and saving, and playing as Arlo or Zip." },
  { id: 'arlo-triple-manual', kind: 'manual', game: 'arlo-triple', year: null, title: 'Arlo Triple Attack instruction manual', file: 'Arlo_Triple_Attack_Manual.pdf',
    blurb: "The manual from the Arlo Triple Attack box: choosing a game, saving, the controls and two-player buddy play." },
  { id: 'arlo-arcade-manual', kind: 'manual', game: 'arlo-arcade', year: 1998, title: 'Arlo Arcade instruction manual', file: 'Arlo_Arcade_Manual.pdf',
    blurb: "The manual from the Arlo Arcade disc for the Ursa: seven boards, twelve games, setting up a party and meeting the builders." },
];

const KINDS = { manual: 'Manuals', magazine: 'Magazines', extra: 'Extras' };
const url = (item) => `https://github.com/${BONUS_REPO}/releases/download/${BONUS_TAG}/${encodeURIComponent(item.file)}`;

module.exports = { items, KINDS, url, BONUS_REPO, BONUS_TAG };
