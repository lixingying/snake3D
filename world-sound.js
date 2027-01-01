/* Snake on Surfaces · Copyright 2026 Xingying Li · Apache-2.0 */
'use strict';

// The sound of the game: music, the noises of things, and some air in every world. No file is loaded, every note is computed in the browser.
// The theme is a loop of eight notes whose last one leads back to the first, as in the film. Each world plays it in its own scale and on its own
// instruments, and each apple plays its next note. The longer the snake, the more instruments join in; the faster it is, the faster they play.
// The rules know nothing of this. The page tells this file what has happened, and without this file the game is silent.

/* ---------- The music of the start page and of the six worlds ---------- */
// A bar is a row of signs that share its length evenly: a note, '-' to hold it, '.' for a rest, '|' for the next bar. One bar alone is repeated.
// Numbers count the notes of the chord upwards from `low`, c is the whole chord, d and u strum it down and up, R and F are root and fifth of the
// bass. Rows without spaces are drums: x loud, o soft, i very soft. `from` tells how long the snake must be for a part to join in: 1, 2 or 3.
const SONGS = {
  // The start page, in D: a carousel in the night sky. In its second part every world says hello, in turn, on its own instrument and in its own key.
  home: { tempo: 72, grid: 6, theme: 'D5 F#5 A5 F#5 B5 A5 F#5 E5', bell: 'celesta', home: 'D', air: 'wind', airGain: .042, life: '', form: 'A B A C',
    parts: {
      celesta: { gain: .11, pan: .08, hall: .45 }, pizz: { gain: .1, pan: -.3, hall: .2, low: 'A3', count: 2 }, bass: { gain: .2 }, pad: { gain: .024, hall: .5, low: 'F3', count: 3 },
      harp: { gain: .044, pan: .35, hall: .4, low: 'D4' }, star: { play: 'glock', gain: .048, pan: -.25, hall: .7 }, flute: { gain: .11, pan: .1, hall: .4 },
      lagoon: { play: 'steelpan', gain: .18, pan: .25, hall: .35 }, snow: { play: 'glock', gain: .11, pan: -.2, hall: .6 }, dunes: { play: 'oud', gain: .2, pan: -.25, hall: .3 }, grotto: { play: 'choir', gain: .075, hall: .7 }, bottle: { play: 'harp', gain: .091, pan: .2, hall: .45 } },
    A: { chords: 'D | D | G | D | Bm | G | Em7 | A', pizz: '. c c . c c . c c . c c', bass: 'R F R F', pad: 'c',
      celesta: 'D5 - F#5 A5 - F#5 B5 - A5 F#5 - E5 | F#5 - - - - D5 A4 - - - - . | G5 - B5 D6 - B5 E6 - D6 B5 - A5 | F#5 - - - - E5 D5 - - - - . | D5 - F#5 B5 - F#5 C#6 - B5 F#5 - D5 | G5 - B5 D6 - B5 G5 - - - - . | E5 - G5 B5 - A5 G5 - F#5 E5 - D5 | C#5 - E5 A5 - - - - - . . .',
      star: '. | . . . . . . . . A5 D6 - F#6 | . | . . . . . . . . F#6 A6 - D6 | . | . . . . . . . . D6 G6 - B6 | . | . . . . . . . E5 A5 C#6 - E6' },
    B: { chords: 'D | G | Em | E | F | Dm | Bb | A', pizz: '. c c . c c . c c . c c', bass: 'R - F -', pad: 'c',
      flute: 'D5 - F#5 A5 - F#5 B5 - A5 F#5 - E5 | . | . | . | . | . | D5 - F5 Bb5 - F5 D6 - Bb5 F5 - D5 | E5 - A5 C#6 - - - - - - - .',
      lagoon: '. | G4 - B4 D5 - B4 E5 - D5 B4 - A4 | . | . | . | . | . | .', snow: '. | . | E5 - G5 B5 - G5 C6 - B5 G5 - F#5 | . | . | . | . | .', dunes: '. | . | . | E4 - G#4 B4 - G#4 C5 - B4 G#4 - F4 | . | . | . | .',
      grotto: '. | . | . | . | F4 - A4 C5 - A4 D5 - C5 A4 - G4 | . | . | .', bottle: '. | . | . | . | . | D5 - F5 A5 - F5 Bb5 - A5 F5 - E5 | . | .',
      star: '. | . | . | . | . . . C7 . . . . . A6 . . | . | . | . . . . . . E6 - C#6 A5 - G5', harp: '. | . | . | . | . | . | 0 1 2 3 4 3 2 1 2 3 4 5 | 0 1 2 3 4 5 6 5 4 3 2 1' },
    C: { chords: 'G | A | F#m | Bm | G | D | Em7 | A', bass: 'R - - -', pad: 'c', harp: '0 1 2 3 4 3 2 1 2 3 2 1',
      flute: 'D6 - - - - B5 G5 - - - - . | C#6 - - - - A5 E5 - - - - . | A5 - - - - F#5 C#5 - - - - . | D5 - F#5 B5 - - - - - . . . | B5 - - - - G5 D5 - - G5 - B5 | A5 - - - - F#5 D5 - - - - . | E5 - G5 B5 - D6 B5 - G5 E5 - D5 | C#5 - - E5 - - A5 - - - - .',
      star: '. . . . . . . . . . . . | . . . . . . . . . A6 . E6 | . | . . . . . . . . . D6 F#6 B6 | . | . . . . . . . . . D6 F#6 A6 | . | . . . . . . . . . E6 A6 C#6' } },
  // The Meadow, in D: a flute over a ukulele.
  sphere: { tempo: 104, swing: .05, theme: 'D5 F#5 A5 F#5 B5 A5 F#5 E5', bell: 'celesta', home: 'D', air: 'breeze', airGain: .046, life: 'birds', form: 'A B A C',
    parts: {
      flute: { gain: .11, pan: .1, hall: .32 }, call: { play: 'celesta', gain: .092, pan: .3, hall: .5 }, ukulele: { gain: .062, pan: -.38, hall: .1, low: 'D4' },
      bass: { gain: .22 }, marimba: { gain: .11, pan: .38, hall: .15, low: 'A3', from: 1 }, shaker: { gain: .4, pan: -.3, hall: .04, from: 1 },
      kick: { gain: .23, from: 2 }, snap: { gain: .59, pan: .08, hall: .12, from: 2 }, glock: { gain: .066, pan: .45, hall: .6, from: 3 } },
    A: { chords: 'D | Bm | G | A', ukulele: 'd . d u . u d u', bass: 'R - - R F - - .', marimba: '1 2 3 2 4 3 2 3', shaker: 'o.i.o.i.o.i.o.i.', kick: 'x.......o.......', snap: '....o.......o...',
      flute: 'D5 - F#5 - A5 - F#5 - | B5 - A5 - F#5 - E5 - | G5 - - B5 A5 - G5 - | E5 - - - - - . . | D5 - F#5 - A5 - D6 - | B5 - A5 - F#5 - A5 - | G5 - F#5 G5 B5 - G5 - | A5 - - - - - . .',
      glock: '. . D6 F#6 | . . . . | . . B5 D6 | . . E6 A6 | . . D6 A6 | . . . . | . . D6 G6 | . . C#6 E6' },
    B: { chords: 'G | D | Em | Bm | G | D | A | A', ukulele: 'd . . u . u . .', bass: 'R - - - F - - -', marimba: '2 4 3 4 5 4 3 4', shaker: 'o.i.o.i.o.i.o.i.', kick: 'x...............', snap: '............o...',
      call: '. . B5 D6 B5 - . . | . . A5 D6 A5 - . . | . . G5 B5 G5 - . . | . . F#5 B5 F#5 - . . | . . B5 D6 G6 - . . | . . A5 D6 F#6 - . . | . . E6 - C#6 - A5 - | E5 - - - . . . .' },
    C: { chords: 'Bm | F#m | G | D | Bm | F#m | G | A', ukulele: 'd . d u . u d u', bass: 'R - - R F - - .', marimba: '1 3 2 3 4 3 2 3', shaker: 'o.i.o.i.o.i.o.i.', kick: 'x.......o.......', snap: '....o.......o...',
      flute: 'F#5 - - - - - D5 - | C#5 - - - - - . . | D5 - - - - - B4 - | A4 - - - - - . . | F#5 - - - - - B5 - | A5 - - - - - . . | G5 - - A5 B5 - D6 - | C#6 - - - A5 - E5 -',
      glock: '. . . . | . . A5 C#6 | . . . . | . . F#5 A5 | . . . . | . . C#6 F#6 | . . . . | . . . .' } },
  // The Lagoon, in G: a steel pan that always leans forward.
  torus: { tempo: 100, theme: 'G5 B5 D6 B5 E6 D6 B5 A5', bell: 'steelpan', home: 'G', air: 'waves', airGain: .058, life: '', form: 'A B A C',
    parts: {
      steelpan: { gain: .23, pan: .12, hall: .3 }, flute: { gain: .099, pan: -.1, hall: .4 }, marimba: { gain: .1, pan: -.35, hall: .15, low: 'D4' }, bass: { gain: .2 },
      shaker: { gain: .25, pan: .35, hall: .04, from: 1 }, harp: { gain: .061, pan: .4, hall: .3, low: 'G4', from: 1 }, kick: { gain: .2, from: 2 }, block: { gain: .46, pan: .55, hall: .2, from: 2 },
      glock: { gain: .064, pan: -.4, hall: .6, from: 3 } },
    A: { chords: 'G | Em | C | D', bass: 'R - - R - - F -', marimba: '0 2 1 2 3 2 1 2', shaker: 'xioixioixioixioi', harp: '. . . 1 2 3 . .', kick: 'x.....o.x.......', block: 'o..o..o...o.o...',
      steelpan: 'G4 - - B4 - - D5 - | B4 - - E5 - - D5 - | B4 - - A4 - - G4 - | A4 - - - - . . . | G4 - - B4 - - D5 - | G5 - - E5 - - D5 - | E5 - - D5 - - C5 - | D5 - - C5 B4 - A4 -',
      glock: '. . . . D6 - G6 - | . . . . . . . . | . . . . E6 - G6 - | . . . . D6 - F#6 -' },
    B: { chords: 'C | D | Bm | Em | C | D | G | G', bass: 'R - - R - - F -', marimba: '0 1 2 3 2 3 1 2', shaker: 'xioixioixioixioi', harp: '1 . 2 . 3 . 2 .', kick: 'x.......x.......', block: 'o..o..o.....o...',
      steelpan: '. . . E5 - - G5 - | . . . F#5 - - A5 - | . . . F#5 - - D5 - | E5 - - - - . . . | . . . E5 - - G5 - | . . . A5 - - F#5 - | G5 - - D5 - - B4 - | D5 - - - - . . .' },
    C: { chords: 'Em | C | G | D | Em | C | Am | D', bass: 'R - - - - - F -', marimba: '0 2 1 2 3 2 1 2', shaker: 'o.i.o.i.o.i.o.i.', harp: '0 1 2 3 4 3 2 1', kick: 'x...............', block: '......o.........',
      flute: 'B5 - - - G5 - E5 - | G5 - - - E5 - C5 - | D5 - - - G5 - B5 - | A5 - - - - - . . | B5 - - - G5 - E5 - | G5 - - - E5 - G5 - | A5 - - - C6 - A5 - | F#5 - - - A5 - D5 -' } },
  // The Snowfield, in E minor: small bells in cold air.
  genus2: { tempo: 84, grid: 8, theme: 'E5 G5 B5 G5 C6 B5 G5 F#5', bell: 'glock', home: 'E', air: 'wind', airGain: .061, life: '', form: 'A B A C',
    parts: {
      glock: { gain: .12, pan: .2, hall: .55 }, pad: { gain: .028, hall: .5, low: 'G3', count: 3 }, celesta: { gain: .056, pan: -.3, hall: .5, low: 'E4' }, bass: { gain: .24 },
      choir: { gain: .07, hall: .6 }, sleigh: { gain: .3, pan: .42, hall: .25, from: 1 }, harp: { gain: .056, pan: .35, hall: .45, low: 'B3', from: 2 }, kick: { gain: .21, from: 2 }, high: { play: 'celesta', gain: .059, pan: .1, hall: .6, from: 3 } },
    A: { chords: 'Em | C | G | D | Em | C | Am | Bm', pad: 'c', celesta: '0 2 3 4 5 4 3 2', bass: 'R - - F', sleigh: 'x.i.o.i.x.i.o.i.', harp: '0 1 2 3 2 1 2 3', kick: 'x.......o.......',
      glock: 'E5 G5 B5 G5 | C6 B5 G5 F#5 | G5 - B5 D6 | A5 - - - | E5 G5 B5 E6 | C6 B5 G5 E5 | A5 C6 A5 G5 | F#5 - - .', high: '. . . E6 . . . B6 | . . . G6 . . . E6 | . . . D6 . . . G6 | . . . F#6 . . . A6' },
    B: { chords: 'C | G | Am | Em | C | G | D | D', pad: 'c', celesta: '1 3 2 4 3 5 4 3', bass: 'R - - -', sleigh: 'o.......o.......', harp: '0 2 1 3 2 4 3 5', kick: 'x...............',
      glock: 'E6 - - - | D6 - - - | C6 - - B5 | G5 - - - | E6 - - - | D6 - - G6 | F#6 - - - | D6 - - -' },
    C: { chords: 'Em | Bm | C | G | Am | Em | C | D', pad: 'c', celesta: '0 . 3 . 2 . 4 .', bass: 'R - - F', sleigh: 'x.i.o.i.x.i.o.i.', harp: '0 1 2 3 4 3 2 1', kick: 'x.......o.......',
      choir: 'G4 - - - | F#4 - - - | E4 - - - | D4 - - - | C5 - - B4 | B4 - - - | G4 - - A4 | F#4 - - -', glock: '. . . . | . . B5 D6 | . . . . | . . D6 G5 | . . . . | . . G5 B5 | . . . . | . . A5 F#5' } },
  // The Dunes, in E: in its third bar the theme is turned upside down, as the strip turns the snake over.
  mobius: { tempo: 92, theme: 'E5 G#5 B5 G#5 C6 B5 G#5 F5', bell: 'harp', home: 'E', air: 'sand', airGain: .043, life: '', form: 'A B A C',
    parts: {
      oud: { gain: .2, pan: -.1, hall: .2 }, reed: { gain: .03, hall: .3, low: 'E3', count: 1 }, doum: { gain: .29, hall: .1 }, tek: { gain: .56, pan: .25, hall: .15 }, bass: { gain: .23 },
      harp: { gain: .077, pan: .35, hall: .35, low: 'E4', from: 1 }, shaker: { gain: .38, pan: -.35, hall: .05, from: 1 }, flute: { gain: .088, pan: .15, hall: .45, from: 2 }, ghost: { play: 'tek', gain: .42, pan: -.3, hall: .1, from: 2 } },
    A: { chords: 'E | E | Am | E | E | Dm | F | E', reed: 'c', bass: 'R - - -', doum: 'x.......x.o.....', tek: '....x.......x...', harp: '. . . . 3 2 1 .', shaker: 'o.i.o.i.o.i.o.i.', ghost: '..o..o....o..oo.',
      oud: 'E4 G#4 B4 G#4 C5 B4 G#4 F4 | E4 - - F4 G#4 - . . | E4 C4 A3 C4 G#3 A3 C4 D4 | E4 - - - . . . . | E4 G#4 B4 C5 B4 A4 G#4 F4 | A4 - G#4 - F4 - - . | C5 B4 A4 G#4 A4 G#4 F4 - | E4 - - - . . . .',
      flute: '. . . . | . . B5 - | A5 - - - | G#5 - - - | . . . . | . . A5 - | C6 - B5 A5 | G#5 - - -' },
    B: { chords: 'F | E | Dm | E | F | E | Dm | E', reed: 'c', bass: 'R - F -', doum: 'x...o...x.......', tek: '..x...x.....x...', harp: '0 1 2 3 4 3 2 1', shaker: 'x.i.o.i.x.i.o.i.', ghost: '....o..o..o...o.',
      oud: 'F4 - A4 C5 B4 A4 G#4 A4 | G#4 - - E4 F4 - E4 - | D4 F4 A4 F4 B4 A4 F4 D4 | E4 - - - . . . . | C5 - A4 F4 A4 G#4 F4 A4 | B4 - - G#4 E4 - . . | D4 - F4 - A4 - B4 C5 | B4 - - - . . . .' },
    C: { chords: 'E | E | F | E | Am | Am | F | E', reed: 'c', bass: 'R - - -', doum: 'x...............', tek: '............o...', harp: '0 . 2 . 3 . 2 .', shaker: '....i.......i...', ghost: '................',
      oud: 'B4 - - - . . G#4 B4 | C5 - B4 - G#4 - . . | A4 - - - . . F4 A4 | G#4 - F4 - E4 - . . | E4 - - - . . E4 G#4 | A4 - - - . . E4 A4 | C5 - A4 B4 G#4 - A4 - | B4 - - - G#4 - F4 -' } },
  // The Crystal Grotto, in F: every note comes back from the walls.
  projective: { tempo: 76, grid: 8, theme: 'F5 A5 C6 A5 D6 C6 A5 G5', bell: 'glock', home: 'F', air: 'cave', airGain: .061, life: 'drips', echo: .75, form: 'A B A C',
    parts: {
      glock: { gain: .12, pan: .1, hall: .7, echo: .5 }, choir: { gain: .026, hall: .75, low: 'A3', count: 3 }, pad: { gain: .039, hall: .5, low: 'F3', count: 2 }, bass: { gain: .28 },
      celesta: { gain: .055, pan: -.35, hall: .6, low: 'F4', from: 1 }, kick: { gain: .21, hall: .1, from: 1 }, harp: { gain: .078, pan: .35, hall: .5, low: 'C4', from: 2 }, high: { play: 'glock', gain: .062, pan: -.2, hall: .9, echo: .5, from: 3 } },
    A: { chords: 'Fmaj7 | Fmaj7 | G/F | G/F | Am7 | Am7 | G/F | G/F', choir: 'c', pad: 'c', bass: 'R - - -', celesta: '0 2 4 3 5 4 3 2', kick: 'x..o............', harp: '. 1 . 2 . 3 . 2',
      glock: 'F5 . . A5 . . . . | C6 . . A5 . . . . | D6 . . C6 . . . . | A5 . . G5 . . . . | E6 . . C6 . . . . | A5 . . E5 . . . . | D6 . . B5 . . . . | G5 . . . . . . .', high: '. . . . . . C7 . | . . . . . . . . | . . . . . . B6 . | . . . . . . . .' },
    B: { chords: 'Dm7 | Dm7 | Em7 | Em7 | Fmaj7 | Fmaj7 | G | G', choir: 'c', pad: 'c', bass: 'R - - -', celesta: '0 . 2 . 4 . 3 .', kick: 'x..o............', harp: '0 1 2 3 4 3 2 1',
      glock: 'A5 . . . . . E6 . | D6 . . . . . . . | B5 . . . . . E6 . | D6 . . . . . . . | C6 . . . . . E6 . | A5 . . . . . . . | B5 . . D6 . . G6 . | . . . . . . . .' },
    C: { chords: 'Am7 | Am7 | Fmaj7 | Fmaj7 | Dm7 | Dm7 | G/F | G/F', choir: 'c', pad: 'c', bass: 'R - - -', celesta: '4 3 2 1 2 3 4 5', kick: 'x..o............', harp: '. . 3 . . 2 . .',
      glock: '. . E5 . . A5 . . | C6 . . . . . . . | . . F5 . . A5 . . | E6 . . . . . . . | . . D5 . . A5 . . | F5 . . . . . . . | . . B5 . . D6 . . | G5 . . . . . . .' } },
  // The Bottled Sea, in D minor: long waves of three. In its second part the music lies inside the glass.
  klein: { tempo: 70, grid: 6, theme: 'D5 F5 A5 F5 Bb5 A5 F5 E5', bell: 'celesta', home: 'D', air: 'deep', airGain: .063, life: 'bubbles', form: 'A B A C',
    parts: {
      flute: { gain: .096, pan: .12, hall: .42 }, harp: { gain: .064, pan: -.18, hall: .35, low: 'A3' }, pad: { gain: .029, hall: .45, low: 'F3', count: 3 }, bass: { gain: .27 },
      choir: { gain: .059, hall: .7 }, celesta: { gain: .056, pan: .35, hall: .5, low: 'D5', from: 1 }, shaker: { gain: .43, pan: -.3, hall: .05, from: 2 }, kick: { gain: .21, from: 2 }, glock: { gain: .075, pan: .4, hall: .7, from: 3 } },
    A: { chords: 'Dm | Bb,A | Dm | Gm,A | Dm | Bb,A | Gm | A', harp: '0 1 2 3 2 1 0 1 2 3 2 1', pad: 'c c', bass: 'R - R -', celesta: '. 0 1 . 2 1 . 0 1 . 2 1', shaker: 'o.io.io.io.i', kick: 'x.....o.....',
      flute: 'D5 F5 A5 F5 | Bb5 A5 F5 E5 | F5 - D5 A4 | Bb4 - C#5 E5 | D5 F5 A5 D6 | Bb5 A5 F5 E5 | D5 - Bb4 D5 | C#5 - - .', glock: '. . . D6 | . . . . | . . . A5 | . . . . | . . . F6 | . . . . | . . . G5 | . . E6 .' },
    B: { chords: 'Gm | Dm | Bb | A | Gm | Dm | Em7b5 | A', veil: 760, harp: '0 2 1 3 2 4 3 4 2 3 1 2', pad: 'c c', bass: 'R - - -', celesta: '2 . . 1 . . 2 . . 0 . .', shaker: 'i..i..i..i..', kick: 'x...........',
      choir: 'Bb4 - - G4 | A4 - - - | D5 - - F5 | E5 - - - | Bb4 - - D5 | F5 - - - | G4 - - Bb4 | C#5 - - -' },
    C: { chords: 'Bb | F | Gm | Dm | Bb | F | Gm | A', harp: '0 1 2 3 4 3 2 1 2 3 2 1', pad: 'c c', bass: 'R - F -', celesta: '. 0 1 . 2 1 . 0 1 . 2 1', shaker: 'o.io.io.io.i', kick: 'x.....o.....',
      flute: 'F5 - - D5 | C5 - - A4 | Bb4 - D5 G5 | F5 - - . | F5 - - Bb5 | A5 - - C6 | Bb5 - G5 E5 | C#5 - E5 A5' } },
};

/* ---------- Instruments ---------- */
// Makes single notes and noises as rows of numbers. This runs beside the page, in a worker, and so it uses nothing from outside.
function createSoundWorkshop(rate) {
  const TURN = 2 * Math.PI, STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  let seed = 9176; const chance = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed / 2147483648; }; // From -1 to 1.
  const hz = note => 440 * 2 ** ((STEPS[note[0]] + (note[1] === '#') - (note[1] === 'b') + 12 * Number(note.slice(-1)) - 57) / 12);
  const blank = seconds => new Float32Array(Math.ceil(seconds * rate)), hiss = seconds => { const y = blank(seconds); for (let i = 0; i < y.length; i++) y[i] = chance(); return y; };
  const shape = (y, level) => { for (let i = 0; i < y.length; i++) y[i] *= level(i / rate); return y; };
  const add = (y, x, amount = 1, from = 0) => { for (let i = 0, j = Math.round(from * rate); i < x.length && j < y.length; i++, j++) y[j] += x[i] * amount; return y; };
  // No click at the start or at the end.
  function ends(y, a = .0015, r = .03) {
    const n = y.length, p = Math.min(Math.round(a * rate), n >> 1), q = Math.min(Math.round(r * rate), n >> 1);
    for (let i = 0; i < p; i++) y[i] *= .5 - .5 * Math.cos(Math.PI * i / p);
    for (let i = 0; i < q; i++) y[n - 1 - i] *= .5 - .5 * Math.cos(Math.PI * i / q);
    return y;
  }
  // Adds a sine wave that dies away. Every value follows from the two before it, which is much faster than asking for the sine.
  function ring(y, f, amount, fade, phase = 0) {
    if (f > rate * .36 || !amount) return y;
    const w = TURN * f / rate, r = Math.exp(-1 / (fade * rate)), p = 2 * r * Math.cos(w), q = r * r, end = Math.min(y.length, Math.ceil(fade * rate * Math.log(Math.abs(amount) / 2e-5)));
    let a = amount * Math.sin(phase - w) / r, b = amount * Math.sin(phase);
    for (let i = 0; i < end; i++) { y[i] += b; const next = p * b - q * a; a = b; b = next; }
    return y;
  }
  // Adds a sine wave whose pitch moves.
  function glide(y, pitch, level) { for (let i = 0, turn = 0; i < y.length; i++) { const t = i / rate; turn += pitch(t) / rate; y[i] += Math.sin(TURN * turn) * level(t); } return y; }
  function sift(y, low, high) { // Keeps what lies between two pitches.
    for (const [f, upper] of [[low, true], [high, false]]) if (f) {
      const w = TURN * Math.min(f, rate * .45) / rate, c = Math.cos(w), s = Math.sin(w) * .7071, k = 1 / (1 + s), b1 = upper ? -1 - c : 1 - c, b0 = Math.abs(b1) / 2; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < y.length; i++) { const x = y[i], v = (b0 * x + b1 * x1 + b0 * x2 + 2 * c * y1 - (1 - s) * y2) * k; x2 = x1; x1 = x; y2 = y1; y1 = v; y[i] = v; }
    }
    return y;
  }
  function sweep(y, pitch, narrow) { // The same with a middle that moves.
    let a = 0, b = 0, g = 0, k = 1 / narrow, m = 0;
    for (let i = 0; i < y.length; i++) {
      if (i % 16 === 0) { g = Math.tan(Math.PI * Math.min(pitch(i / rate), rate * .4) / rate); m = 1 / (1 + g * (g + k)); }
      const v = m * (a + g * (y[i] - b)), w = b + g * v; a = 2 * v - a; b = 2 * w - b; y[i] = v * k;
    }
    return y;
  }
  const loudest = y => y.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9), level = (y, top) => { const k = top / loudest(y); for (let i = 0; i < y.length; i++) y[i] *= k; return y; };
  const die = fade => t => Math.exp(-t / fade), knock = (y, low, high, fade, amount) => add(y, shape(sift(hiss(Math.min(fade * 9, y.length / rate)), low, high), die(fade)), amount);
  const struck = (f, parts, seconds, a) => { const y = blank(seconds); for (const [ratio, amount, fade] of parts) ring(y, f * ratio, amount, fade, ratio); return ends(y, a, Math.min(.4, seconds * .25)); };
  // A string: its overtones fade the faster the higher they are.
  function plucked(f, fade, spot, tilt, bend = 0) {
    const y = blank(Math.min(3, fade * 4)), top = Math.min(26, Math.floor(9500 / f));
    for (let k = 1; k <= top; k++) ring(y, f * k * (1 + .00018 * k * k), Math.sin(Math.PI * k * spot) / k ** (tilt + .07), fade / (1 + .16 * (k - 1) ** 1.25), .3 * k);
    if (bend) for (let i = y.length - 1; i >= 0; i--) { const at = i - bend * .035 * rate * Math.exp(-i / rate / .035), j = Math.floor(at), r = at - j; y[i] = j < 0 ? 0 : y[j] * (1 - r) + (y[j + 1] || 0) * r; }
    return ends(knock(y, 900, 5200, .0035, .18), .001, .2);
  }
  const swell = (t, d, peak) => t < d * peak ? (t / (d * peak)) ** 2 : Math.max(0, (d - t) / (d * (1 - peak))) ** 1.6;
  const whoosh = (d, f0, f1, peak, narrow) => ends(level(shape(sweep(hiss(d), t => f0 * (f1 / f0) ** (t / d), narrow), t => swell(t, d, peak)), .8), .01, .03);
  // Wind and water without a seam: whatever moves in them turns a whole number of times in one round, and the end is blended into the beginning.
  function air(seconds, pitch, narrow, loud) {
    return [0, 1].map(side => {
      const over = Math.round(.8 * rate), n = Math.round(seconds * rate), long = sweep(hiss(seconds + .8), t => pitch(TURN * t / seconds, side * .9), narrow), y = long.slice(0, n);
      for (let i = 0; i < over; i++) { const k = i / over * Math.PI / 2; y[i] = long[i] * Math.sin(k) + long[n + i] * Math.cos(k); }
      return level(shape(y, t => loud(TURN * t / seconds, side * .9)), .8);
    });
  }
  const { sin, cos, exp, min, max, tanh } = Math, up = x => .5 - .5 * cos(x);
  const make = {
    marimba(f) { const u = .46 * (262 / f) ** .55; return knock(struck(f, [[1, .8, u], [3.93, .14, u * .28], [9.4, .045, u * .1]], min(2, u * 6)), 300, 2600, .006, .22); },
    celesta(f) { const u = 1.05 * (587 / f) ** .35; return struck(f, [[1, .8, u], [2.003, .08, u * .7], [3.01, .10, u * .35], [4.17, .04, u * .3], [6.8, .032, u * .12]], min(2.8, u * 4), .0012); },
    glock(f) { const u = 1.35 * (1200 / f) ** .4; return struck(f, [[1, .56, u], [1.0016, .22, u * .9], [2.756, .15, u * .42], [5.404, .067, u * .2], [8.933, .027, u * .1]], min(3.2, u * 4), .0008); },
    steelpan(f) { const y = blank(1.6); for (const [k, a, u, late] of [[1, .64, .42, 0], [2.002, .4, .34, 1], [3.006, .19, .2, 1], [4.02, .08, .12, 1], [6.3, .035, .05, 0]]) { ring(y, f * k, a, u, k); if (late) ring(y, f * k, -a, 1 / (1 / u + 45), k); } return ends(y, .003, .3); },
    ukulele: f => plucked(f, .62, .22, 1.25), harp: f => plucked(f, 1.3, .31, 1.55), oud: f => plucked(f, .6, .11, .98, .012), pizz: f => plucked(f, .16, .24, 1.35),
    bass(f) { const y = blank(2.4); for (const [k, a, u] of [[1, 1, 9], [2, .6, .7], [3, .28, .4], [4, .1, .25], [5, .08, .1]]) ring(y, f * k, a, u, k === 2 ? .3 : 0); for (let i = 0; i < y.length; i++) y[i] = tanh(1.25 * y[i]) * .6 * (.35 + .65 * exp(-i / rate / .5)); return ends(y, .004, .3); },
    kick: () => knock(ends(shape(glide(blank(.42), t => 47 + 125 * exp(-t / .026), die(.13)), () => 1), .001, .05), 1500, 6000, .003, .06),
    taiko: () => knock(ends(glide(glide(blank(1.4), t => 56 * (1 + .85 * exp(-t / .035)), die(.34)), t => 89 * (1 + .85 * exp(-t / .035)), t => .35 * exp(-t / .16)), .001, .2), 120, 1500, .028, .4),
    boom: () => ends(glide(blank(2), t => 38 + 26 * exp(-t / .09), die(.5)), .004, .4),
    snap: () => ends(shape(sift(hiss(.22), 900, 4200), t => .5 * exp(-t / .004) + (t > .011 ? .6 * exp((.011 - t) / .005) : 0) + (t > .024 ? exp((.024 - t) / .034) : 0)), .001, .05),
    shaker: () => ends(shape(sift(hiss(.12), 5200, 11500), t => .6 * sin(Math.PI * min(1, t / .075)) ** 1.4), .002, .02),
    sleigh() { const y = blank(.3); for (const [f, u] of [[4170, .06], [4935, .07], [5520, .05], [6340, .06], [7210, .045], [8330, .04]]) ring(y, f, .12, u, f); return ends(knock(shape(y, t => 1 + .6 * sin(TURN * 47 * t)), 6000, 12000, .03, .18), .002, .06); },
    doum: () => knock(ends(glide(blank(.6), t => 82 * (1 + .5 * exp(-t / .02)), t => .8 * exp(-t / .17)), .001, .1), 150, 700, .02, .3),
    tek: () => ends(ring(shape(sift(hiss(.16), 1700, 5200), t => .8 * exp(-t / .016)), 790, .3, .024), .0006, .03),
    block: () => ends(ring(ring(blank(.12), 1050, .5, .014), 1596, .25, .014), .0006, .02),
    crash: () => ends(shape(sift(hiss(3), 2600, 12500), t => .4 * exp(-t / .8) + .2 * exp(-t / .09)), .002, .5),
    // Noises of things.
    crunch() { const y = blank(.22); for (const [at, a] of [[0, 1], [.028, .6], [.05, .8], [.085, .45], [.12, .3]]) add(y, shape(sift(hiss(.05), 1400, 6500), die(.008)), a, at); return ends(y, .0006, .03); },
    gulp() { const f = t => 300 - 150 * sin(Math.PI * min(1, t / .11)) + 420 * min(1, max(0, (t - .1) / .09)) ** 1.5, e = t => .7 * sin(Math.PI * min(1, t / .24)) ** .8; return ends(glide(glide(blank(.26), f, e), t => 2 * f(t), t => .25 * e(t)), .004, .03); },
    pop: () => ends(glide(blank(.12), t => 430 + 1500 * min(1, t / .035) ** .7, die(.018)), .0008, .02),
    chomp() { const y = shape(sift(hiss(.34), 900, 5200), t => 1.3 * (exp(-t / .01) + (t > .045 ? .55 * exp((.045 - t) / .014) : 0))); return ends(glide(y, t => 70 + 120 * exp(-t / .022), t => .85 * exp(-t / .075)), .0006, .05); },
    down: () => whoosh(.75, 2300, 300, .25, 1.1), up: () => whoosh(.6, 420, 3000, .6, 1.1), through: () => whoosh(1.1, 260, 2600, .6, 1.4), rising: () => ends(shape(sift(hiss(.9), 1200, 11000), t => .4 * (t / .9) ** 2.6), .02, .006),
    bubble: f => ends(glide(blank(.09), t => f * (1 + 1.1 * t / .09), t => .6 * sin(Math.PI * t / .09) ** .7), .003, .01),
    chirp: f => ends(glide(blank(.1), t => f * (1 + .22 * sin(TURN * 13 * t) - 1.5 * t), t => .5 * sin(Math.PI * t / .1)), .004, .01),
    breath: () => ends(sift(hiss(2), 200, 9000), .01, .01),
    // Air, in both ears.
    breeze: () => air(8, (x, s) => 620 + 260 * sin(x + s) + 90 * sin(3 * x + s), 1, (x, s) => .55 + .3 * sin(x + s) + .15 * sin(2 * x)),
    waves: () => air(11, (x, s) => 360 + 900 * up(2 * x + s) ** 1.6, .6, (x, s) => .25 + .75 * up(2 * x + s - .35) ** 1.5),
    wind: () => air(10, (x, s) => 560 * 2 ** (.75 * sin(x + s) + .35 * sin(3 * x + 2 * s)), 2.6, (x, s) => .5 + .35 * sin(x + s) + .15 * sin(3 * x)),
    sand: () => air(9, (x, s) => 1300 * 2 ** (.55 * sin(x + s) + .25 * sin(2 * x)), 1.5, (x, s) => .45 + .35 * sin(x + s + .4) + .2 * sin(2 * x + s)),
    cave: () => air(8, (x, s) => 150 + 50 * sin(x + s), 1.6, (x, s) => .75 + .25 * sin(2 * x + s)),
    deep: () => air(9, (x, s) => 190 + 90 * sin(x + s) + 40 * sin(2 * x), 1.2, (x, s) => .7 + .3 * sin(x + s)),
    // The answer of a large room to one clap.
    hall() {
      const seconds = 1.9, waves = [0, 1].map(() => { const y = blank(seconds * 1.2); for (const [low, high, k] of [[90, 260, .9], [260, 1100, 1], [1100, 3600, .78], [3600, 9000, .46]]) add(y, shape(sift(hiss(seconds * 1.2), low, high), t => 10 ** (-3 * t / (seconds * k)))); return ends(shape(y, t => 1 - exp(-t / .014)), .001, .2); });
      const k = 1 / Math.sqrt(waves[0].reduce((sum, v) => sum + v * v, 0)); return waves.map(y => shape(y, () => k));
    },
  };
  return order => { const [name, note] = order.split(':'), y = make[name](note && (isNaN(note) ? hz(note) : Number(note))); return Array.isArray(y) ? y : [y]; };
}
// Tones that last are left to the browser. This is how loud each overtone of theirs is.
const VOICES = {
  pad: (k, f) => k ** -1.75 / Math.sqrt(1 + (k * f / 1700) ** 4), strings: (k, f) => k ** -1.12 / Math.sqrt(1 + (k * f / 3400) ** 4), brass: (k, f) => k ** -.72 / Math.sqrt(1 + (k * f / 2100) ** 4),
  reed: (k, f) => (k % 2 ? 1 : .16) / k / Math.sqrt(1 + (k * f / 1500) ** 4), flute: k => [0, 1, .3, .11, .035, .012, .004][k] || 0,
  choir: (k, f) => { const hill = (at, wide) => Math.exp(-(((k * f - at) / wide) ** 2)); return k ** -.65 * (hill(720, 210) + .62 * hill(1180, 260) + .16 * hill(2750, 520) + .1 * hill(3500, 600) + .2 * hill(330, 260)); },
};

/* ---------- Reading the notes ---------- */
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], CHORDS = { '': [0, 4, 7], m: [0, 3, 7], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m7b5: [0, 3, 6, 10] };
const numberOf = note => ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 })[note[0]] + (note[1] === '#') - (note[1] === 'b') + 12 * (Number(note.slice(-1)) + 1), nameOf = n => NOTE_NAMES[n % 12] + (Math.floor(n / 12) - 1);
function readChord(text) {
  const [body, under] = text.trim().split('/'), [, root, kind] = body.match(/^([A-G][#b]?)(.*)$/), base = numberOf(root + '0') % 12, low = numberOf((under || root) + '1');
  const tones = new Set(CHORDS[kind].map(step => (base + step) % 12));
  return { root: low < 33 ? low + 12 : low, above: (from, count) => { const list = []; for (let n = numberOf(from); list.length < count; n++) if (tones.has(n % 12)) list.push(n); return list; } };
}
// Turns a song into beats. Every beat holds what sounds in it: when (as a share of the beat), which part, which notes, for how many beats, how loud.
function readSong(song) {
  const beats = [];
  for (const name of song.form.split(' ')) {
    const section = song[name], chords = section.chords.split('|').map(bar => bar.split(',').map(readChord)), count = Math.max(8, chords.length), first = beats.length;
    for (let i = 0; i < count * 4; i++) beats.push([]);
    beats[first].veil = section.veil || 0;
    for (const [part, text] of Object.entries(section)) {
      if (part === 'chords' || part === 'veil') continue;
      const bars = text.split('|').map(bar => bar.trim()), how = song.parts[part];
      for (let bar = 0; bar < count; bar++) {
        const row = bars[bar % bars.length], drum = !row.includes(' ') && row.length > 1, signs = drum ? [...row] : row.split(' '), here = chords[bar % chords.length]; let last = null;
        signs.forEach((sign, i) => {
          if (sign === '-') { if (last) last.beats += 4 / signs.length; return; }
          last = null; if (sign === '.') return;
          const at = 4 * i / signs.length, chord = here[Math.floor(at * here.length / 4 + 1e-6)], accent = i * 4 % signs.length === 0 ? 1 : .8;
          const notes = drum ? [''] : sign === 'c' ? chord.above(how.low, how.count) : sign === 'd' ? chord.above(how.low, 4) : sign === 'u' ? chord.above(how.low, 4).slice(1).reverse()
            : sign === 'R' ? [chord.root] : sign === 'F' ? [chord.root + 7 > 45 ? chord.root - 5 : chord.root + 7] : /^\d$/.test(sign) ? [chord.above(how.low, Number(sign) + 1).pop()] : [numberOf(sign)];
          last = { at: at % 1, part, notes: notes.map(n => n === '' ? '' : nameOf(n)), beats: 4 / signs.length, loud: drum ? { x: 1, o: .6, i: .3 }[sign] : /^[du0-9]$/.test(sign) ? accent * (sign === 'u' ? .75 : 1) : 1 };
          beats[first + bar * 4 + Math.floor(at + 1e-6)].push(last);
        });
      }
    }
  }
  return beats;
}

/* ---------- The desk: everything that sounds in one world ---------- */
const HELD = new Set(['pad', 'choir', 'reed', 'flute']), NATURE = { birds: ['chirp:3300', 'chirp:3700', 'chirp:4100'], drips: ['bubble:1400', 'bubble:1900', 'bubble:2500'], bubbles: ['bubble:460', 'bubble:700', 'bubble:1050'] };
function createSoundDesk(context, mapType, to = context.destination) {
  const song = SONGS[mapType], beats = readSong(song), bank = new Map(), theme = song.theme.split(' ');
  let seed = 4711; const chance = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  const gain = (value, ...to) => { const g = context.createGain(); g.gain.value = value; for (const next of to) g.connect(next); return g; };
  // The last thing before the loudspeaker lets everything pass as it is, and only rounds off what would be too loud.
  const ceiling = context.createWaveShaper(), curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .6 ? a : .6 + .36 * Math.tanh((a - .6) / .36)); }
  ceiling.curve = curve; ceiling.connect(to);
  const out = gain(.5, ceiling), room = context.createConvolver(), wet = gain(.62, out); room.normalize = false; room.connect(wet);
  const veils = [0, 1].map(() => { const f = context.createBiquadFilter(); f.type = 'lowpass'; f.frequency.automationRate = 'k-rate'; f.frequency.value = 17000; f.Q.value = .4; return f; });
  const band = gain(1, out), bandHall = gain(1, room); veils[0].connect(band); veils[1].connect(bandHall);
  const buses = { music: { dry: veils[0], hall: veils[1] }, things: { dry: gain(1, out), hall: gain(1, room) } }, airs = gain(0, out);
  let echo = null;
  if (song.echo) { echo = context.createDelay(2); echo.delayTime.value = song.echo * 60 / song.tempo; const back = gain(.42, echo), side = context.createStereoPanner(); side.pan.value = -.45; echo.connect(back); echo.connect(side); side.connect(buses.music.dry); side.connect(buses.music.hall); }
  const strip = (bus, { gain: level = 1, pan = 0, hall = 0, echo: send = 0 }) => { const side = context.createStereoPanner(); side.pan.value = pan; side.connect(bus.dry); if (hall) side.connect(gain(hall, bus.hall)); if (send && echo) side.connect(gain(send, echo)); return gain(level, side); };
  // Held notes are sung by three voices, one to the left, one in the middle, one to the right.
  const strips = {}; for (const [part, how] of Object.entries(song.parts)) strips[part] = HELD.has(how.play || part) && (how.play || part) !== 'flute' ? [-.65, 0, .65].map(pan => strip(buses.music, { ...how, pan })) : strip(buses.music, how);
  const fx = { near: strip(buses.things, { hall: .12 }), far: strip(buses.things, { hall: .6 }), bell: strip(buses.things, { gain: .3, hall: .5 }), left: strip(buses.things, { pan: -.4, hall: .5 }), right: strip(buses.things, { pan: .4, hall: .5 }) };
  const shake = [4.7, 5.3].map(speed => { const o = context.createOscillator(); o.frequency.value = speed; return o; }), sway = shake.map(o => { const g = gain(4); o.connect(g); return g; });
  const waves = new Map();
  function waveOf(kind, note) {
    const key = kind + note; if (waves.has(key)) return waves.get(key);
    const f = 440 * 2 ** ((numberOf(note) - 69) / 12), top = Math.min(60, Math.floor(14000 / f)), real = new Float32Array(top + 1), imag = new Float32Array(top + 1); let power = 0;
    for (let k = 1; k <= top; k++) { const a = VOICES[kind](k, f), turn = .7 * (k - 1) ** 2; real[k] = a * Math.sin(turn); imag[k] = a * Math.cos(turn); power += a * a / 2; }
    const k = .625 / Math.sqrt(power), wave = context.createPeriodicWave(real.map(v => v * k), imag.map(v => v * k), { disableNormalization: true }); waves.set(key, wave); return wave;
  }
  const pitch = note => 440 * 2 ** ((numberOf(note) - 69) / 12);

  function strike(id, at, into, loud = 1, hold = 0) {
    const wave = bank.get(id); if (!wave) return;
    const source = context.createBufferSource(), level = gain(loud, into); source.buffer = wave; source.connect(level); source.start(at);
    if (hold) { level.gain.setValueAtTime(loud, at + hold); level.gain.setTargetAtTime(0, at + hold, .04); source.stop(at + hold + .35); }
  }
  function sing(kind, note, at, length, into, loud, attack, release) {
    const end = at + length; attack = Math.min(attack, length * .5);
    into.forEach((side, i) => {
      const voice = context.createOscillator(), level = gain(0, side); voice.setPeriodicWave(waveOf(kind, note)); voice.frequency.value = pitch(note); voice.detune.value = [-6, 1.5, 7][i]; sway[i % 2].connect(voice.detune); voice.onended = () => sway[i % 2].disconnect(voice.detune);
      level.gain.setValueAtTime(0, at); level.gain.linearRampToValueAtTime(loud * .58, at + attack); level.gain.setValueAtTime(loud * .58, end); level.gain.linearRampToValueAtTime(0, end + release); voice.connect(level); voice.start(at); voice.stop(end + release + .02);
    });
  }
  let blown = null; // The note before, from which the flute slides.
  function blow(note, at, length, into, loud) {
    const voice = context.createOscillator(), level = gain(0, into), f = pitch(note), end = at + length * .98, shiver = gain(0, voice.detune), air = context.createBufferSource(), mouth = context.createBiquadFilter(), puff = gain(.09, level);
    voice.setPeriodicWave(waveOf('flute', note)); voice.frequency.setValueAtTime(blown && Math.abs(blown.end - at) < .06 ? blown.f : f, at); voice.frequency.setTargetAtTime(f, at, .022); blown = { f, end: at + length };
    shake[1].connect(shiver); voice.onended = () => shake[1].disconnect(shiver); shiver.gain.setValueAtTime(0, at + .16); shiver.gain.linearRampToValueAtTime(7, at + .5);
    level.gain.setValueAtTime(0, at); level.gain.linearRampToValueAtTime(loud, at + Math.min(.06, length * .3)); level.gain.setValueAtTime(loud, Math.max(at + .07, end - .09)); level.gain.linearRampToValueAtTime(0, end + .04);
    if (bank.has('breath')) { air.buffer = bank.get('breath'); air.loop = true; mouth.type = 'bandpass'; mouth.frequency.value = f * 1.6; mouth.Q.value = 1; air.connect(mouth); mouth.connect(puff); air.start(at, chance()); air.stop(end + .1); }
    voice.connect(level); voice.start(at); voice.stop(end + .1);
  }

  /* The sounds are made one after the other, those of things first. */
  const quiet = mapType === 'home', orders = new Set(quiet ? ['hall'] : ['crunch', 'gulp', 'hall', ...theme.map(note => song.bell + ':' + note), ...theme.map(note => 'glock:' + note), 'pop', 'chomp', 'up', 'down', ...(mapType === 'projective' ? ['through', 'glock:C7', 'glock:G6'] : [])]);
  for (const beat of beats) for (const { part, notes } of beat) { const play = song.parts[part].play || part; if (!HELD.has(play)) for (const note of notes) orders.add(note ? play + ':' + note : play); }
  for (const id of quiet ? ['breath', song.air] : ['breath', song.air, ...(NATURE[song.life] || []), 'taiko', 'boom', 'crash', 'rising', ...bells().map(note => 'glock:' + note), ...run(-12).map(note => 'harp:' + note), ...[0, 2, 3, 4].map(k => 'pizz:' + theme[k])]) orders.add(id);
  const total = orders.size; let worker = null, loop = null, whenReady; const ready = new Promise(resolve => { whenReady = resolve; });
  function receive(id, rows) {
    const buffer = context.createBuffer(rows.length, rows[0].length, context.sampleRate); rows.forEach((row, i) => buffer.copyToChannel(row, i)); bank.set(id, buffer);
    if (id === 'hall') room.buffer = buffer;
    if (id === song.air) { loop = context.createBufferSource(); loop.buffer = buffer; loop.loop = true; loop.connect(airs); }
    if (bank.size === total) { worker?.terminate(); worker = null; whenReady(); }
  }
  function hire() {
    try {
      const code = `const make = (${createSoundWorkshop})(${context.sampleRate}); onmessage = ({ data }) => { for (const id of data) { const rows = make(id); postMessage([id, rows], rows.map(row => row.buffer)); } };`, url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      worker = new Worker(url); worker.onmessage = ({ data }) => receive(...data); worker.onerror = () => { worker = null; byHand(); }; worker.postMessage([...orders]); setTimeout(() => URL.revokeObjectURL(url), 9000);
    } catch { byHand(); }
  }
  // Without a worker the page makes them itself, one at a time between its pictures.
  function byHand() { const make = createSoundWorkshop(context.sampleRate), list = [...orders].filter(id => !bank.has(id)), next = () => { const id = list.shift(); if (!id) return; receive(id, make(id)); setTimeout(next, 20); }; next(); }

  /* The band. */
  const clock = { on: false, from: Infinity, beat: 0, time: 0, pace: 1, full: 0, next: 0 }, length = () => 60 / (song.tempo * clock.pace);
  function lay(beat, start) {
    const d = length(), swing = song.swing || 0, place = x => start + d * (x < .5 ? x * (1 + 2 * swing) : .5 + swing + (x - .5) * (1 - 2 * swing));
    if (beat.veil !== undefined) for (const f of veils) f.frequency.setTargetAtTime(beat.veil || 17000, start, beat.veil ? .5 : .35);
    for (const { at, part, notes, beats: long, loud } of beat) {
      const how = song.parts[part], play = how.play || part; if ((how.from || 0) > clock.full) continue;
      const t = place(at) + (play === 'bass' || play === 'kick' ? 0 : .005 * chance()), touch = loud * (.94 + .12 * chance());
      if (play === 'flute') blow(notes[0], t, long * d, strips[part], touch * .9);
      else if (HELD.has(play)) for (const note of notes) sing(play, note, t, long * d, strips[part], touch, how.count ? .35 : .12, how.count ? .6 : .35);
      else notes.forEach((note, i) => strike(note ? play + ':' + note : play, t + (notes.length > 1 ? i * .012 : 0), strips[part], touch, play === 'bass' ? long * d * .96 : play === 'ukulele' ? .5 * d * (long + .7) : 0));
    }
    if (song.life && chance() < (song.life === 'birds' ? .11 : .3)) nature(start + d * chance());
  }
  function nature(at) {
    const kinds = NATURE[song.life], side = chance() < .5 ? fx.left : fx.right, count = song.life === 'drips' ? 1 : 2 + Math.floor(chance() * 3), first = Math.floor(chance() * kinds.length);
    for (let i = 0; i < count; i++) strike(kinds[song.life === 'birds' ? (first + i % 2) % 3 : Math.floor(chance() * 3)], at + i * (song.life === 'birds' ? .13 : .07 + .09 * chance()), side, (song.life === 'birds' ? .05 : .065) * (.6 + .4 * chance()));
  }
  // The air and the trembling of the voices.
  let stirred = false;
  function stir() { if (stirred) return; stirred = true; for (const o of shake) o.start(); loop.start(); airs.gain.setTargetAtTime(song.airGain, context.currentTime, .8); }
  // The band begins, or begins anew, with the first bar after a while.
  function begin(wait) { clock.on = false; clock.beat = 0; clock.from = context.currentTime + wait; }
  // Writes down the music up to a moment that lies ahead.
  function advance(until) {
    if (!clock.on) { if (until < clock.from || bank.size < total) return; stir(); clock.on = true; clock.time = Math.max(clock.from, context.currentTime + .03); for (const g of [band.gain, bandHall.gain]) { g.cancelScheduledValues(clock.time); g.setValueAtTime(1, clock.time); } }
    if (clock.time < context.currentTime) clock.time = context.currentTime + .03; // The page was busy for a while.
    while (clock.time < until) {
      if (clock.beat % 4 === 0) clock.full = clock.next;
      lay(beats[clock.beat], clock.time); clock.time += length(); clock.beat = (clock.beat + 1) % beats.length;
    }
  }
  // The next small step of the music, at most a sixth of a second away, so that an eaten apple falls into it.
  function soon(now) { if (!clock.on) return now + .02; const step = length() / (song.grid || 4); let at = clock.time; while (at - step > now + .012) at -= step; while (at < now + .012) at += step; return at; }

  /* What happens in the game. */
  let eaten = 0;
  function bells() { return triad(24); } // The chord of home in the highest octave.
  function triad(up) { const root = numberOf(song.home + '4') + up; return [root, root + 4, root + 7].map(nameOf); }
  function run(up) { return theme.map(note => nameOf(numberOf(note) + up)); }
  function dip(now, depth, hold) { for (const g of [band.gain, bandHall.gain]) { g.setTargetAtTime(depth, now, .02); g.setTargetAtTime(1, now + hold, .22); } }
  const answers = {
    grow(now) {
      strike('crunch', now, fx.near, .3); strike('gulp', now + .05, fx.near, .26);
      const at = soon(now), note = theme[eaten++ % 8]; strike(song.bell + ':' + note, at, fx.bell, .72); strike('glock:' + note, at, fx.bell, .3); dip(now, .72, .2);
      if (eaten % 8 === 0) theme.forEach((name, i) => strike('glock:' + name, at + length() * (.5 + i / 8), i % 2 ? fx.left : fx.right, .08)); // Once round the theme.
    },
    shrink(now) { strike('crunch', now, fx.near, .26); [theme[2], theme[3], theme[0]].forEach((note, i) => strike('pizz:' + note, now + .05 + i * .075, fx.near, .34 - .06 * i)); strike('pop', now + .3, fx.near, .24); dip(now, .75, .25); },
    slow(now) { strike('crunch', now, fx.near, .26); strike('down', now + .04, fx.near, .26); [theme[2], theme[1], theme[0]].forEach((note, i) => strike('glock:' + note, now + .08 + i * .15 * (1 + i * .3), fx.bell, .62 - .1 * i)); dip(now, .72, .4); },
    speedUp(now) { strike('crunch', now, fx.near, .26); strike('up', now + .02, fx.near, .26); [theme[0], theme[1], theme[2], theme[4]].forEach((note, i) => strike('glock:' + note, now + .06 + i * .06, fx.bell, .4 + .08 * i)); dip(now, .72, .3); },
    portal(now) { strike('through', now, fx.far, .8); ['glock:' + theme[2], 'glock:C7', 'glock:G6'].forEach((id, i) => [0, 1, 2].forEach(e => strike(id, now + .28 + i * .07 + e * .3, e % 2 ? fx.left : fx.right, .14 * .5 ** e))); for (const f of veils) { f.frequency.cancelScheduledValues(now); f.frequency.setTargetAtTime(420, now, .06); f.frequency.setTargetAtTime(17000, now + .45, .22); } },
    // The bite, and what was behind it tumbles down.
    cut(now) { strike('chomp', now, fx.near, .36); [4, 2, 3, 0].forEach((k, i) => strike('pizz:' + theme[k], now + .13 + i * .1, i % 2 ? fx.left : fx.right, .36 - .05 * i)); strike('pop', now + .53, fx.near, .18); dip(now, .5, .5); },
    // The bite closes the loop, the theme runs once round to where it began, and the chord of home opens.
    win(now) {
      hush(now, .05); begin(5.2); strike('chomp', now, fx.near, .28); strike('taiko', now, fx.far, .2); strike('rising', now + .05, fx.near, .14);
      const step = .1, top = now + .14 + 8 * step; run(-12).forEach((note, i) => strike('harp:' + note, now + .14 + i * step, fx.near, .08)); theme.forEach((note, i) => { strike(song.bell + ':' + note, now + .14 + i * step, fx.bell, .25); strike('glock:' + note, now + .14 + i * step, i % 2 ? fx.left : fx.right, .06); });
      strike('taiko', top, fx.far, .2); strike('boom', top, fx.near, .18); strike('crash', top, fx.far, .1); strike('harp:' + run(-12)[0], top, fx.near, .1); strike(song.bell + ':' + theme[0], top, fx.bell, .3);
      bells().forEach((note, i) => { strike('glock:' + note, top + .02 * i, fx.bell, .14); strike('glock:' + note, top + .5 + i * .11, i % 2 ? fx.left : fx.right, .09); strike('glock:' + note, top + .95 + i * .11, i % 2 ? fx.right : fx.left, .05); });
      const low = triad(-12), mid = triad(0), sides = [fx.left, fx.far, fx.right]; for (const note of [low[0], low[2], ...mid]) sing('strings', note, top, 1.5, sides, .06, .015, 1.5); for (const note of mid) sing('choir', note, top + .02, 1.5, sides, .07, .08, 1.7); for (const note of [low[0], low[2], mid[1]]) sing('brass', note, top, .5, sides, .05, .02, .6);
    },
    // A new game does not wait until the chord of the last one has died away.
    reset(now) { eaten = 0; if (!clock.on && clock.from < Infinity) begin(Math.min(.3, clock.from - now)); },
  };
  function hush(now, fade) { for (const g of [band.gain, bandHall.gain]) { g.cancelScheduledValues(now); g.setTargetAtTime(0, now, fade); } }
  hire();
  return { context, song, beats, bank, out, clock, ready, begin, advance, get made() { return bank.size === total; },
    happen(type, now = context.currentTime) { answers[type]?.(now); },
    // full: how many parts may join in, from 0 to 3. pace: how much faster than written.
    follow(full, pace) { clock.next = full; clock.pace = pace; } };
}

/* ---------- The page: what is heard, and when ---------- */
// There is always music: on the start page, in every world, while the game rests and after it is won. Only browsers can stand in the way: most of them
// allow no sound before the first click or key on a page. Until then the notes are made.
window.createWorldSound = function createWorldSound({ mapType, onChange = () => {} }) {
  if (!window.AudioContext) return null;
  let muted = localStorage.getItem('snake3dSound') === 'off', allowed = false, running = false, gone = document.hidden, heard = false, state = '', rest = 0;
  let context = null, muffler = null, volume = null, desk = null, shown = mapType === 'home', begun = false, paused = false, first = 0;
  const glide = (param, value, slowly) => { const now = context.currentTime; param.cancelScheduledValues(now); param.setValueAtTime(param.value, now); param.setTargetAtTime(value, now, slowly); };

  function start() {
    gone = document.hidden;
    if (!context) {
      context = new AudioContext(); volume = context.createGain(); volume.gain.value = 0; volume.connect(context.destination);
      muffler = context.createBiquadFilter(); muffler.type = 'lowpass'; muffler.Q.value = .5; muffler.frequency.value = context.sampleRate / 2; muffler.connect(volume);
      context.addEventListener('statechange', () => { if (context.state === 'running' && !running) { allowed = running = true; play(); onChange(); } });
      desk = createSoundDesk(context, mapType, muffler); setInterval(play, 90);
    }
    settle(); play();
  }
  // A browser that allows it plays at once, any other one from the first click or key on.
  for (const type of ['keydown', 'mousedown', 'pointerup', 'touchend', 'click']) window.addEventListener(type, event => { if (event.isTrusted) { allowed = true; if (!muted) start(); } }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { gone = document.hidden; settle(); });
  // Fades out and sleeps while the page cannot be seen or the sound is switched off. While the game rests, the music plays on next door.
  function settle() {
    if (!context) return;
    heard = !muted && !gone; clearTimeout(rest);
    if (heard) context.resume(); else rest = setTimeout(() => context.suspend(), 260);
    if (state === (state = heard + ' ' + paused)) return;
    glide(volume.gain, heard ? paused ? .6 : 1 : 0, heard ? .12 : .05); glide(muffler.frequency, paused ? 640 : context.sampleRate / 2, .09);
  }
  // The music begins when its notes are made and the world can be seen. On the start page it is written down further ahead, as the worlds that are built
  // there hold up the page.
  function play() {
    if (!heard || !allowed || !shown || !desk.made) return;
    if (!begun) { begun = true; desk.begin(.06); }
    desk.advance(context.currentTime + (mapType === 'home' ? 2.5 : .4));
  }
  if (!muted) start();
  return {
    get silent() { return muted || !running; }, get desk() { return desk; }, get context() { return context; },
    turn(on) { muted = !on; localStorage.setItem('snake3dSound', on ? 'on' : 'off'); if (on) start(); else settle(); onChange(); },
    happen(event) { if (heard && context.state === 'running' || event.type === 'reset') desk?.happen(event.type); },
    // Called with every picture of a level. Its music grows with the snake: one apple makes a segment.
    follow(next) {
      if (!shown) { shown = true; play(); } if (next.paused !== paused) { paused = next.paused; settle(); }
      first ||= next.speed; const segments = next.length / next.segmentLength, full = !next.running || segments < 5.5 ? 0 : segments < 8.5 ? 1 : segments < 12.5 ? 2 : 3;
      desk?.follow(full, Math.min(1.2, Math.max(.86, (next.speed / first) ** .35)));
    },
  };
};
