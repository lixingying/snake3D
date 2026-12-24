"""The music and the sounds of the film: 76 seconds, 120 beats a minute, one bar lasts two seconds.
The theme is a small loop of eight notes. Its last note leads back to its first one, like the snake to its tail."""
import sys, numpy as np
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from synth import *
END = 76.0; N = int((END + 3) * SR); R = np.random.default_rng(5)
class Desk:
    def __init__(self): self.stems = {}; self.hall = np.zeros((2, N)); self.room = np.zeros((2, N))
desk = Desk()
def put(stem, t, y, g=1.0, pan=0.0, hall=0.0, room=0.0, loose=0.0):
    """Lays a sound on the tape. pan: -1 left, 1 right (a number, or one number for every sample)."""
    if stem not in desk.stems: desk.stems[stem] = np.zeros((2, N))
    if loose: t += R.normal(0, loose)
    i = int(round(t * SR)); y = np.asarray(y)
    if y.ndim == 1:
        if not np.isscalar(pan): pan = pan[:len(y)]
        a = (np.asarray(pan) + 1) * np.pi / 4; y = np.stack([y * np.cos(a), y * np.sin(a)]) * 1.2
    elif pan: y = np.stack([y[0] * min(1, 1 - pan), y[1] * min(1, 1 + pan)])
    if i < 0: y = y[:, -i:]; i = 0
    y = y[:, :max(0, N - i)] * g; j = i + y.shape[1]
    desk.stems[stem][:, i:j] += y
    if hall: desk.hall[:, i:j] += y * hall
    if room: desk.room[:, i:j] += y * room
def line(t, step, notes, play, stem='keys', g=.2, accent=None, loose=.003, **k):
    """notes: names with '.' for a rest. accent: loudness of each step, repeated."""
    accent = accent or [1, .74, .86, .74]
    for n, name in enumerate(notes.split()):
        if name != '.': put(stem, t + n * step, play(name, round(.62 + .3 * accent[n % len(accent)], 2)), g * accent[n % len(accent)], loose=loose, **k)
def song(t, step, notes, stem='lead', g=.2, vel=.8, slide=True, over=1.04, **k):
    """A flute line: '-' holds the note before."""
    items = notes.split(); n = 0; before = None
    while n < len(items):
        if items[n] == '.': n += 1; before = None; continue
        m = n + 1
        while m < len(items) and items[m] == '-': m += 1
        put(stem, t + n * step, flute(items[n], (m - n) * step * over, vel, before if slide and before else None), g * 1.85, **k); before = items[n]; n = m
def chord(t, d, notes, kind='strings', stem='strings', g=.05, a=.12, r=.35, hall=.35, **k):
    names = notes.split()
    for i, name in enumerate(names): put(stem, t, section(kind, name, d + r, a, r, **k), g * (1.45 if kind in ('strings', 'pad') else 1.15) * (1.0 if i else 1.1), pan=.25 * (2 * i / max(1, len(names) - 1) - 1), hall=hall)
def drums(t, bars, kicks='', snaps='', hats='', shakes='', g=1.0, step=.125, shake_g=.105, kick_g=.40):
    """One letter for every sixteenth: x loud, o soft, . nothing."""
    level = {'x': 1.0, 'o': .55, 'i': .3}
    for b in range(bars):
        for n in range(16):
            at = t + b * 2 + n * step
            for text, stem, sound, vol, pan, hall in [(kicks, 'drums', kick, kick_g, 0, 0), (snaps, 'drums', snap, .26, .08, .10), (hats, 'drums', hat, .20, .25, .03), (shakes, 'drums', shaker, shake_g, -.32, .04)]:
                if text and text[n % len(text)] in level: v = level[text[n % len(text)]]; put(stem, at, sound(round(.55 + .4 * v, 2)), vol * v * g, pan, hall=hall, loose=.002 if stem == 'drums' and sound is not kick else 0)
def meal(t, notes='E6 A6', g=.055, pan=0.0): # The two quick beeps of the old telephone: something was eaten.
    for n, name in enumerate(notes.split()): put('phone', t + .065 * n, phone(name, .085, .8), g * (1 - .1 * n), pan, room=.25)
def sparkle(t, d, notes, count=12, g=.035, up=True):
    names = notes.split()
    for n in range(count): put('fx', t + d * (n / count) ** 1.25 + R.uniform(0, .02), glock(names[n % len(names)] if up else R.choice(names), .55, .7), g * (1 - .6 * n / count), R.uniform(-.8, .8), hall=.8)
def hit(t, low=54.0, g=.6, bright=.5, hall=.35): put('drums', t, taiko(.95, low), g * .74, 0, hall=hall * .8); put('drums', t, crash(.8, 1.0), bright * .50, .1, hall=.3)
def boom(t, g=.5): x = time(2.2); put('drums', t, clean(np.sin(2 * np.pi * np.cumsum(38 + 26 * np.exp(-x / .09)) / SR) * np.exp(-x / .5), .004, .4), g * .50)

# ============================================================ 0 to 10: the old game, alone in the dark
def where(t): # The tune walks across the room as the snake does: out on the right, in on the left.
    return float(np.interp(t, [0, .5, 2.92, 2.99, 3.9, 6, 8, 10], [-.1, 0, .85, -.85, -.55, -.45, 0, 0]))
TUNE = {.5: 'D5 F#5 A5 F#5 B5 A5', 2: 'F#5 A5 B5 D6 D5 F#5 A5 B5', 4: 'G5 B5 D6 E6 E5 G5 B5 D6', 6: 'C#6 A5 E5 A5 C#6 E6 C#6 A5'}
for t0, notes in TUNE.items():
    for n, name in enumerate(notes.split()): t = t0 + n * .25; put('phone', t, phone(name, .17 if n % 2 else .20, .82 if n % 2 else .95), .150 if t < 5.9 else .150 - .034 * (t - 5.9), where(t), room=.10 + .02 * t)
for n, name in enumerate('D6 B5 G5 A5'.split()): put('phone', 8 + .5 * n, phone(name, .40, .85), .075, 0, room=.4)
for n in range(int((6.4 - .42) * 12)): t = .42 + n / 12; put('fx', t, band(block(2300 if n % 2 else 1900, .5), 1200, None), .013 * min(1, (6.6 - t) / 1.5), where(t), room=.2)
meal(1.5, 'D6 F#6', .06, .35); meal(6.083, 'E6 A6', .055, -.4); meal(8.0, 'F#6 A6', .05)
pan = np.linspace(.9, -.9, int(.62 * SR)); put('fx', 2.70, whoosh(.62, 700, 2600, .5, .8), .05, pan, room=.2); put('fx', 4.70, whoosh(.62, 2600, 700, .5, .8), .05, -.4, room=.2)
chord(1.2, 4.6, 'D3 A3', 'pad', 'strings', .022, 2.2, 1.2, .5)
# The sheet begins to roll, and the first warm sounds come in.
chord(5.7, 2.3, 'A2 E3 A3 C#4', 'pad', 'strings', .040, 1.7, .5, .5); chord(6.3, 1.7, 'E4 A4', 'strings', 'strings', .024, 1.3, .3, .5)
put('fx', 5.9, whoosh(2.1, 170, 900, .9, 1.1), .075, 0, hall=.4)
for n, name in enumerate('A3 C#4 E4 A4 C#5 E5 A5'.split()): put('keys', 7.06 + n * .125, harp(name, .7), .07 + .012 * n, -.5 + .15 * n, hall=.5)
put('fx', 7.95, block(1400, .8), .13, 0, hall=.6); put('fx', 7.95, glock('E6', .7), .06, .2, hall=.7); put('fx', 7.955, glock('A6', .7), .05, -.2, hall=.7); put('drums', 7.95, taiko(.55, 64), .26, 0, hall=.4)
# It bends round, and everything leans towards the one chord where it closes.
chord(8.0, 1.0, 'G2 D3 G3 B3 D4', 'strings', 'strings', .040, .5, .3, .45); chord(9.0, 1.0, 'A2 E3 A3 C#4 E4', 'strings', 'strings', .060, .35, .12, .45); chord(9.0, 1.0, 'E4 A4', 'choir', 'voices', .035, .8, .1, .5)
put('bass', 8.0, bass('G2', .95), .22); put('bass', 9.0, bass('A1', .98), .28)
line(8.0, .125, 'G4 B4 D5 G5 B4 D5 G5 B5 A4 C#5 E5 A5 C#5 E5 A5 C#6', harp, 'keys', .085, [1, .7, .8, .75], pan=-.3, hall=.5)
line(8.0, .5, 'D6 B5 G5 A5', celesta, 'keys', .11, [1], pan=.3, hall=.55)
put('fx', 8.4, rising(1.6, .8), .30, 0, hall=.3); put('fx', 8.6, whoosh(1.4, 260, 2600, .97, 1.1), .10, 0, hall=.3)
for n in range(12): t = 9 + (n if n < 4 else 4 + (n - 4) * .5) * .125 * (1 if n < 4 else 1); put('drums', 9 + n / 12, tom('A2', round(.35 + .05 * n, 2)), .06 + .018 * n, -.3 + .05 * n, hall=.3)

# ============================================================ 10 to 14: the world unfolds
hit(10, 55, .55, .55); boom(10, .30)
drums(10, 1, 'x...x...x...x...', '....x.......x...', '..o...o...o...o.', 'xioixioixioixioi'); drums(12, 1, 'x...x...........', '....x...........', '..o...o.........', 'xioixioi........')
line(10, .25, 'D5 F#5 A5 D6 B5 A5 F#5 A5 B5 D6 C#6 E6', marimba, 'keys', .27, [1, .8, .9, .8], pan=-.22, hall=.22, room=.3)
line(10, .25, 'D6 F#6 A6 D7 B6 A6 F#6 A6 B6 D7 C#7 E7', celesta, 'keys', .085, [1, .7, .85, .7], pan=.35, hall=.45)
line(10, .125, 'D4 A4 F#4 A4 D4 A4 F#4 A4 B3 F#4 D4 F#4 B3 F#4 D4 F#4 G3 D4 B3 D4 A3 E4 C#4 E4', harp, 'keys', .095, pan=.12, hall=.25)
for t, d, n in [(10, 1, 'D3 A3 D4 F#4'), (11, 1, 'B2 A3 D4 F#4'), (12, .5, 'G2 B3 D4 G4'), (12.5, .5, 'A2 A3 C#4 E4')]: chord(t, d, n, 'strings', 'strings', .046, .05, .18, .4)
song(10, .25, 'A5 - - - B5 - - - D6 - C#6 -', g=.12, vel=.8, pan=.1, hall=.45)
for t, n in [(10, 'D2'), (10.5, 'D2'), (10.75, 'A2'), (11, 'B1'), (11.5, 'B1'), (11.75, 'F#2'), (12, 'G1'), (12.25, 'G2'), (12.5, 'A1'), (12.75, 'A2')]: put('bass', t, bass(n, .24 if t % .5 else .42), .34)
for n in range(30): t = 10.05 + n / 12; put('fx', t, block(700 + 60 * (n % 7), .5), .028, -.8 + 1.6 * ((n * .37) % 1), hall=.3)
# The bite. Everything stops and shines.
put('fx', 13, chomp(.95), .36, 0, room=.3); hit(13, 60, .50, .40, .5); chord(13, .95, 'A2 E3 G3 B3 D4 E4', 'strings', 'strings', .050, .01, .25, .7); chord(13, .95, 'A3 D4 E4 B4', 'choir', 'voices', .042, .25, .1, .7); put('bass', 13, bass('A1', .95), .30)
line(13.0, .0625, 'A4 B4 D5 E5 G5 A5 B5 D6 E6 G6 A6 B6 D7 E7', glock, 'fx', .045, [1], pan=0, hall=.8); put('fx', 13.05, rising(.95, .9), .30, 0, hall=.3); put('fx', 13.1, whoosh(.9, 300, 3000, .97, 1.2), .12, 0, hall=.2)

# ============================================================ 14 to 18: the title
hit(14, 46, .80, .85, .55); boom(14, .62); put('bass', 14, bass('D2', 1.9), .34)
chord(14, 1.95, 'D3 A3 D4 F#4 A4', 'strings', 'strings', .058, .015, .6, .55); chord(14, 1.95, 'D4 F#4 A4 E5', 'choir', 'voices', .062, .06, .6, .6); chord(14, .8, 'D2 A2 D3 F#3', 'brass', 'brass', .055, .02, .7, .5)
for n in 'D6 F#6 A6'.split(): put('keys', 14, glock(n, .8), .09, 0, hall=.7)
for n, name in enumerate('A5 B5 D6 E6 F#6 A6 D7'.split()): put('fx', 14.36 + .055 * n, celesta(name, .7), .075, -.5 + .17 * n, hall=.8)
line(15.0, .5, 'A5 D6 F#6 E6 B5 C#6', celesta, 'keys', .15, [1, .9], pan=.15, hall=.7); line(15.0, .5, 'A4 D5 F#5 E5 B4 C#5', marimba, 'keys', .12, [1, .9], pan=-.2, hall=.5)
chord(16, .95, 'G2 D3 B3 F#4 A4', 'strings', 'strings', .046, .25, .4, .55); chord(17, .98, 'A2 E3 A3 C#4 E4', 'strings', 'strings', .058, .2, .15, .5); put('bass', 16, bass('G1', .95), .28); put('bass', 17, bass('A1', .95), .30)
for t, p in [(14.55, -.8), (14.8, .8), (15.05, -.5), (15.25, .5)]: put('fx', t, whoosh(.8, 500, 1500, .45, .9), .045, np.linspace(p, p * .5, int(.8 * SR)), hall=.4)
put('fx', 16.7, whoosh(1.34, 180, 2600, .93, 1.1), .27, np.linspace(-.5, .25, int(1.34 * SR)), hall=.3); put('fx', 17.0, rising(1.0, .8), .20, 0, hall=.2)
line(17.0, .125, 'A4 C#5 E5 A5 C#5 E5 A5 C#6', harp, 'keys', .10, [1, .8], pan=.2, hall=.4)

# ============================================================ 18 to 42: six worlds, four seconds each
def strum(t, notes, down=True, g=.075, vel=.75):
    names = notes.split(); names = names if down else names[::-1]
    for n, name in enumerate(names): put('keys', t + .011 * n, ukulele(name, vel), g * (1 if down else .75), -.42 + .1 * n, room=.35, hall=.08)
UKE = {'D': 'A4 D4 F#4 A4', 'Bm': 'F#4 D4 F#4 B4', 'G': 'G4 D4 G4 B4', 'A': 'A4 C#4 E4 A4'}
# The Meadow
put('drums', 18, taiko(.7, 60), .30, 0, hall=.3); put('drums', 18, crash(.6, .7), .10, .2, hall=.4)
for b, names in enumerate([('D', 'Bm'), ('G', 'A')]):
    for n in (0, 2, 3, 5, 6, 7): strum(18 + 2 * b + .25 * n, UKE[names[n // 4]], n % 2 == 0, .085 if n % 4 == 0 else .062)
song(18, .25, 'A5 - F#5 A5 B5 - A5 F#5 G5 - B5 D6 C#6 - A5 -', g=.17, pan=.12, hall=.30)
for t, n in [(18, 'D2'), (19, 'B1'), (19.75, 'F#2'), (20, 'G2'), (21, 'A1'), (21.75, 'E2')]: put('bass', t, bass(n, .55), .30)
drums(18, 2, 'x.......o.......', '....o.......o...', '', 'o.i.o.i.o.i.o.i.', kick_g=.28)
line(18.25, .5, 'A4 D5 B4 F#5 B4 D5 C#5 E5', marimba, 'keys', .10, [1], pan=.4, room=.4)
for t, f, p in [(18.42, 3300, .7), (18.56, 3700, .7), (18.70, 3300, .7), (20.55, 4100, -.7), (20.66, 3600, -.7), (21.62, 3500, .4), (21.74, 3900, .4)]: put('amb', t, chirp(f, .5), .05, p, hall=.7)
d = 1.72; q = time(d); put('fx', 18.1, tone('whistle', 'A5', d, 2 ** (np.clip(q / d, 0, 1) ** 1.7)) * swell(d, .5, .05) * (.8 + .2 * np.sin(2 * np.pi * (5 + 6 * q / d) * q)), .022, 0, hall=.7)
put('fx', 19.8, pop(.8), .30, .1, hall=.4); sparkle(19.8, .7, 'A6 D7 F#7 A7', 10, .048); put('fx', 21.28, crunch(.7), .12, .1, room=.3); put('fx', 21.34, gulp(.8), .11, .1, room=.3); meal(21.3, 'E6 A6', .05, .1)
# The Lagoon
def waves(t, d, g=.05): n = int(d * SR); x = np.arange(n) / SR; y = np.stack([sculpt(rng.standard_normal(n), lambda f, u, s=s: 1 / (1 + (f / (500 + 900 * (.5 - .5 * np.cos(2 * np.pi * u / 2.6 + s)))) ** 2) * np.clip(f / 160, 0, 1) * (.35 + .65 * (.5 - .5 * np.cos(2 * np.pi * u / 2.6 + s)))) for s in (0, .9)]); put('amb', t, y / np.max(np.abs(y)) * swell(d, .35, .5), g)
waves(21.9, 4.3, .10); put('drums', 22, crash(.55, .6), .10, -.2, hall=.4)
line(22, .125, 'D5 . . G5 . . B5 . A5 . . G5 . . D5 . E5 . . G5 . . C6 . B5 . . A5 . F#5 . .', steelpan, 'lead', .20, [1, .8, .9, .95], pan=.18, hall=.30)
line(22, .125, 'G4 B4 D5 B4 G4 B4 D5 B4 G4 B4 E5 B4 G4 B4 E5 B4 G4 C5 E5 C5 G4 C5 E5 C5 F#4 A4 D5 A4 F#4 A4 D5 A4', marimba, 'keys', .085, [1, .55, .75, .55], pan=-.38, room=.4)
for t, n in [(22, 'G2'), (22.375, 'D2'), (22.75, 'G2'), (23, 'E2'), (23.375, 'B1'), (23.75, 'E2'), (24, 'C2'), (24.375, 'G2'), (24.75, 'C2'), (25, 'D2'), (25.375, 'A1'), (25.75, 'D2')]: put('bass', t, bass(n, .3), .31)
drums(22, 2, 'x.......x.......', '......o.....o...', '', 'xioixioixioixioi', kick_g=.30); line(22, .125, '. . F5 F5 . . F5 . . . F5 F5 . . F5 .', lambda n, v: block(1050, v), 'drums', .06, [1, .7], pan=.55, room=.3); line(24, .125, '. . F5 F5 . . F5 . . . F5 F5 . . F5 .', lambda n, v: block(1050, v), 'drums', .06, [1, .7], pan=.55, room=.3)
# The Snowfield
def wind(t, d, g=.04, low=500, high=1500): n = int(d * SR); y = np.stack([sculpt(rng.standard_normal(n), lambda f, u, s=s: np.exp(-(np.log2(np.maximum(f, 30) / (low * (high / low) ** (.5 + .5 * np.sin(2 * np.pi * u / 3.1 + s)))) / .55) ** 2)) for s in (0, 1.4)]); put('amb', t, y / np.max(np.abs(y)) * swell(d, .5, .6), g)
wind(25.9, 4.3, .085); put('fx', 26, glock('B6', .8, 1.3), .07, .3, hall=.8); put('fx', 26, glock('E7', .8, 1.3), .05, -.3, hall=.8)
chord(26, 1.95, 'E3 B3 F#4 G4', 'pad', 'strings', .050, .25, .5, .6); chord(28, 1.95, 'C3 G3 E4 B4', 'pad', 'strings', .050, .25, .5, .6); chord(26, 3.9, 'B4 E5', 'choir', 'voices', .026, 1.0, .8, .7)
line(26, .125, 'E5 B5 F#5 G5 B5 F#5 G5 B5 E5 B5 F#5 G5 D6 B5 G5 F#5 C5 G5 E5 B5 G5 E5 B5 G5 C5 G5 E5 B5 D6 B5 A5 F#5', celesta, 'keys', .085, [1, .6, .75, .6], pan=-.3, hall=.55)
for t, n in [(26, 'B5'), (26.75, 'D6'), (27, 'E6'), (28, 'G6'), (28.75, 'F#6'), (29, 'D6'), (29.5, 'B5')]: put('lead', t, glock(n, .75), .13, .25, hall=.6)
for n in range(16): put('drums', 26 + .25 * n, sleigh(.85 if n % 2 == 0 else .6), .085 if n % 2 == 0 else .05, .45, hall=.25, loose=.003)
for t in (26, 27, 28, 29): put('drums', t, kick(.6), .22)
put('bass', 26, bass('E2', 1.7), .24); put('bass', 28, bass('C2', 1.7), .24)
# The Dunes: in the second bar the melody of the first is turned upside down, as the strip turns the snake over.
chord(30, 3.8, 'E2 B2 E3', 'reed', 'strings', .024, .2, .3, .3, voices=3); put('bass', 30, bass('E2', 1.8), .24); put('bass', 32, bass('E2', 1.8), .24)
line(30, .125, 'E4 . F4 G#4 A4 . B4 . C5 B4 A4 G#4 F4 . E4 .', oud, 'lead', .21, [1, .75, .85, .8], pan=-.12, room=.35, hall=.15); line(32, .125, 'E4 . D4 C4 B3 . A3 . G#3 A3 B3 C4 D4 . E4 .', oud, 'lead', .23, [1, .75, .85, .8], pan=.12, room=.35, hall=.15)
line(31, .125, 'C6 B5 A5 G#5 F5 . E5 .', harp, 'keys', .05, [1, .8], pan=.35, hall=.4); line(33, .125, 'G#4 A4 B4 C5 D5 . E5 .', harp, 'keys', .06, [1, .8], pan=-.35, hall=.4)
for b in range(2):
    for n, c in enumerate('DiTi.iT.Di.iT.ii'): put('drums', 30 + 2 * b + .125 * n, {'D': lambda: doum(.85), 'T': lambda: tek(.85), 'i': lambda: tek(.6)}.get(c, lambda: np.zeros(8))(), {'D': .38, 'T': .16, 'i': .045}.get(c, 0), {'D': 0, 'T': .25, 'i': -.25}.get(c, 0), room=.4, loose=.003)
drums(30, 2, '', '', '', 'o.i.o.i.o.i.o.i.', shake_g=.09); put('fx', 31.75, whoosh(1.5, 700, 2600, .55, .9), .24, np.linspace(-.7, .7, int(1.5 * SR)), hall=.3)
# The Grotto
chord(34, 1.95, 'F3 C4 E4 A4 B4', 'choir', 'voices', .030, .5, .6, .8); chord(36, 1.95, 'F3 B3 D4 G4 E5', 'choir', 'voices', .032, .4, .5, .8); chord(34, 3.9, 'F2 C3', 'pad', 'strings', .050, .3, .6, .5); put('bass', 34, bass('F2', 1.8), .22); put('bass', 36, bass('F2', 1.8), .22)
for t, n in [(34, 'E6'), (34.375, 'B5'), (34.75, 'D6'), (35.25, 'A5'), (35.75, 'E6'), (36, 'D6'), (36.375, 'B5'), (36.75, 'G5'), (37.25, 'E6'), (37.5, 'A6')]:
    for e in range(4): put('lead', t + .375 * e, glock(n, round(.8 - .1 * e, 1), 1.1), .125 * .5 ** e, (.45 if e % 2 else -.35) * min(1, e + .4), hall=.75)
for t in (34, 35, 36, 37): put('drums', t, kick(.6), .22); put('drums', t + .19, kick(.5), .10)
for n in range(9): put('amb', 34.15 + n * .43 + R.uniform(0, .2), bubble(R.uniform(1300, 2500), .5), .055, R.uniform(-.9, .9), hall=1.2)
put('fx', 35.2, whoosh(1.0, 1900, 240, .55, 1.0), .19, np.linspace(.6, -.3, int(1.0 * SR)), hall=.5); put('drums', 35.75, taiko(.7, 50), .34, 0, hall=.6)
for n, name in enumerate('B6 E7 F#7 A7'.split()): put('fx', 35.75 + .03 * n, glock(name, .6, 1.2), .032, -.5 + .33 * n, hall=.9)
# The Bottled Sea. Its music goes into the glass together with the snake, and there it sounds from far away.
outer = desk; desk = Desk()
line(38, .125, 'D4 A4 C5 E5 F5 E5 C5 A4 D4 A4 C5 E5 A5 E5 C5 A4 Bb3 F4 A4 D5 F5 D5 A4 F4 A3 E4 G4 D5 A3 E4 G4 C#5', harp, 'keys', .14, [1, .7, .85, .7], pan=-.15, hall=.35)
song(38, .25, 'A5 - - G5 F5 - E5 - D5 - F5 - E5 - C#5 -', g=.13, pan=.2, hall=.45)
chord(38, 1.95, 'D3 A3 E4 F4', 'pad', 'strings', .046, .2, .4, .5); chord(40, .95, 'Bb2 A3 D4 F4', 'pad', 'strings', .046, .2, .3, .5); chord(41, .97, 'A2 E3 G3', 'pad', 'strings', .050, .2, .1, .5)
for t, n, d in [(38, 'D2', .9), (39, 'A1', .9), (40, 'Bb1', .9), (41, 'A1', .9)]: put('bass', t, bass(n, d), .28)
drums(38, 2, 'x.......x..o....', '....o.......o...', '', 'o.i.o.i.o.i.o.i.', kick_g=.26, shake_g=.09)
inner = desk; desk = outer; a, b = int(37.9 * SR), int(43.5 * SR)
def glass(x): return np.stack([sculpt(x[c][a:b], lambda f, t: (lambda cut: 1 / np.sqrt(1 + (f / cut) ** 5) + .55 * np.exp(-(np.log2(np.maximum(f, 20) / (cut * .82)) / .28) ** 2) * np.clip((9000 - cut) / 8000, 0, 1))(np.exp(np.interp(t + 37.9, [39.55, 40.15, 41.1, 41.95], np.log([15000, 620, 700, 15000]))))) for c in range(2)])
for name, x in inner.stems.items():
    if name not in desk.stems: desk.stems[name] = np.zeros((2, N))
    desk.stems[name][:, a:b] += glass(x)
desk.hall[:, a:b] += glass(inner.hall) * 1.3; desk.room[:, a:b] += glass(inner.room)
for n in range(46): t = 38 + 4 * (n / 46) ** .9 + R.uniform(-.04, .04); put('amb', t, bubble(R.uniform(420, 1500), .6), .05 * (1.5 if 39.5 < t < 41 else 1), R.uniform(-.8, .8), hall=.5)
put('fx', 39.5, whoosh(.8, 2400, 320, .5, .9), .27, 0, hall=.4); put('fx', 41.2, rising(.78, .7), .14, 0, hall=.2)

# ============================================================ 42 to 54: the rule
def sneak(t, up=False, g=1.0):
    line(t, .25, 'D3 . A3 . F#3 . A3 . D3' if not up else 'D3 A3 D4 A3 F#3 A3 D4 A3', pizz, 'keys', .24 * g, [1, .7, .85, .7], pan=-.2, room=.45)
    line(t, .25, 'D5 F#5 A5 F#5 B5 A5 F#5 E5', marimba, 'keys', .25 * g, [1, .8, .9, .8], pan=.15, room=.45, hall=.1)
    for n in (1, 3): put('drums', t + .5 * n, snap(.7), .10 * g, .3, room=.3)
sneak(42); put('drums', 42, taiko(.5, 62), .18, 0, hall=.3)
put('fx', 44, chomp(.95), .34, .1, room=.35); put('drums', 44, taiko(.6, 58), .22, 0, hall=.3); put('keys', 44, marimba('D5', .9), .25, .15, hall=.4); meal(44.03, 'A5 F#5', .035, .1)
# The loop of notes grows shorter and shorter, higher and higher, until one point is left.
t, step, k = 44.5, .125, 0; CELL = [0, 4, 7, 9, 7, 4]
while t < 45.93:
    q = (t - 44.5) / 1.5; f = 587.33 * 2 ** (CELL[k % 6] * (1 - .75 * q) / 12 + 2.0 * q ** 1.25); put('keys', t, celesta(round(f, 1), .7, .35), .15 * (1 - .35 * q), .35 * np.cos(k * np.pi / 3) * (1 - q), hall=.3); put('keys', t, marimba(round(f / 2, 1), .7), .07 * (1 - q), 0, room=.3); k += 1; step = max(.022, step * .945); t += step
d = 1.5; q = time(d); put('fx', 44.47, tone('whistle', 'D5', d, 4 ** ((q / d) ** 1.35)) * swell(d, .25, .02), .060, 0, hall=.4)
put('fx', 46, pop(.95), .55, .05, hall=.30)
for t, n, d in [(46.5, 'D3', .17), (46.75, 'C#3', .17), (47.0, 'C3', .62)]: x = time(d); put('lead', t, tone('reed', n, d, (1 - .035 * np.clip((x - .25) / .35, 0, 1)) * (1 + .010 * np.clip((x - .15) / .2, 0, 1) * np.sin(2 * np.pi * 6.2 * x))) * swell(d, .025, .07), .125, -.1, room=.5)
put('drums', 47.0, snap(.5), .05, .3, room=.4)
# Once more, round the tube.
sneak(48, True, 1.05); drums(48, 1, 'x...x...x...x...', '', '', 'o.i.o.i.xioixioi', kick_g=.26); put('bass', 48, bass('D2', .45), .28); put('bass', 48.5, bass('A2', .45), .24); put('bass', 49, bass('B1', .45), .28); put('bass', 49.5, bass('A1', .45), .28)
chord(48, 1.98, 'A3 D4 F#4', 'strings', 'strings', .030, 1.2, .06, .4); line(48, .25, 'D6 F#6 A6 F#6 B6 A6 F#6 E6', celesta, 'keys', .06, [1, .7], pan=.4, hall=.5)
put('fx', 50, chomp(.95), .62, -.1, room=.35); hit(50, 56, .38, .22); put('keys', 50, marimba('D6', .9), .22, 0, hall=.4)
# This loop keeps its length, however hard it is squeezed.
line(50, .125, 'D5 F#5 A5 B5 A5 F#5 D5 F#5 A5 B5 A5 F#5 D5 F#5 A5 B5', marimba, 'keys', .20, [1, .75, .9, .8], pan=.12, room=.4); line(50, .125, 'D6 F#6 A6 B6 A6 F#6 D6 F#6 A6 B6 A6 F#6 D6 F#6 A6 B6', celesta, 'keys', .055, [1, .7], pan=-.3, hall=.4)
for i, t in enumerate((50.5, 51.0, 51.5)):
    d = .46; x = time(d); bend = 2 ** ((2.2 + .6 * i) * np.sin(np.pi * np.clip(x / .34, 0, 1)) ** 1.5 / 12)
    for n in 'A3 D4 E4 A4'.split(): put('strings', t, tone('strings', n, d, bend) * swell(d, .03, .12), .038 + .010 * i, 0, hall=.35)
    put('drums', t, taiko(round(.7 + .1 * i, 1), 58 + 3 * i), .36 + .07 * i, 0, hall=.3); put('fx', t, whoosh(.42, 700, 2600 + 500 * i, .35, .8), .20, 0, room=.3)
put('bass', 50, bass('A1', 1.95), .28); chord(50, 1.95, 'A2 E3', 'strings', 'strings', .030, .8, .05, .4); put('fx', 50.9, rising(1.1, .9), .28, 0, hall=.2)
for n in range(12): put('drums', 51.5 + n / 24, tom('D3', round(.4 + .04 * n, 2)), .05 + .012 * n, -.4 + .07 * n, hall=.2)
hit(52, 49, .80, .85, .5); boom(52, .50); put('bass', 52, bass('D2', 1.8), .34); chord(52, 1.9, 'D3 A3 D4 F#4 A4', 'strings', 'strings', .056, .012, .5, .5); chord(52, 1.9, 'D4 F#4 A4 D5', 'choir', 'voices', .060, .05, .5, .6); chord(52, .7, 'D3 F#3 A3 D4', 'brass', 'brass', .055, .015, .5, .45)
line(52, .0625, 'D4 F#4 A4 D5 F#5 A5 D6 F#6 A6 D7', harp, 'keys', .13, [1], pan=0, hall=.6); line(52.0, .0625, '. . . . D6 F#6 A6 D7 F#7 A7', glock, 'fx', .05, [1], pan=.2, hall=.8)
line(52.75, .25, 'B5 D6 . . F#6', celesta, 'keys', .16, [1], pan=.1, hall=.6); line(52.75, .25, 'B4 D5 . . F#5', marimba, 'keys', .20, [1], pan=-.1, hall=.4); sparkle(52.6, 1.3, 'D7 F#7 A6 B6 A7 D7', 16, .028, False)

# ============================================================ 54 to 62: the real game
put('drums', 53.75, tom('A2', .8), .20, -.3, hall=.2); put('drums', 53.875, tom('D3', .8), .20, .3, hall=.2); hit(54, 56, .40, .45)
drums(54, 4, 'x...x...x...x...', '....x.......x...', '..x...x...x...x.', 'xioixioixioixioi', kick_g=.42)
for b, (root, five, arp, pad) in enumerate([('D', 'A', 'D5 A4 F#5 A4', 'D3 A3 D4 F#4'), ('B', 'F#', 'D5 B4 F#5 B4', 'B2 F#3 B3 D4'), ('G', 'D', 'D5 B4 G5 B4', 'G2 D3 B3 G4'), ('A', 'E', 'E5 A4 C#5 A4', 'A2 E3 A3 C#4')]):
    t = 54 + 2 * b; low = root + ('1' if root in 'BGA' else '2'); high = root + ('2' if root in 'BGA' else '3')
    for n in range(8): put('bass', t + .25 * n, bass(high if n % 2 else low, .2), .33 if n % 2 == 0 else .24)
    line(t, .125, ' '.join([arp] * 4), marimba, 'keys', .155, [1, .6, .85, .6], pan=-.35, room=.35); chord(t, 1.95, pad, 'strings', 'strings', .036, .06, .15, .35)
    for n in (0, 3, 6, 10, 12): put('keys', t + .125 * n, ukulele(pad.split()[2], .7), .06, .5, room=.3); put('keys', t + .125 * n + .01, ukulele(pad.split()[3], .7), .06, .45, room=.3)
MELODY = 'D6 - A5 - B5 A5 F#5 A5 B5 - - A5 F#5 - D5 - G5 - B5 - D6 - B5 G5 A5 - C#6 - E6 - - -'
song(54, .25, MELODY, g=.16, pan=.08, hall=.32); line(54, .25, ' '.join(n if n != '-' else '.' for n in MELODY.split()), celesta, 'keys', .10, [1, .8], pan=.3, hall=.4)
for t, p in [(54.35, -.4), (54.834, -.4), (55.267, -.4), (55.70, -.4), (56.217, .4)]: put('fx', t, tek(.6), .30, p, room=.3); put('fx', t, block(1700, .5), .24, p, room=.3)
put('fx', 56.15, whoosh(1.15, 420, 2400, .6, 1.0), .26, np.linspace(-.3, .55, int(1.15 * SR)), hall=.3); meal(57.5, 'F#6 B6', .12, .4); put('fx', 57.48, crunch(.7), .15, .4, room=.3); meal(61.5, 'E6 A6', .12, -.1); put('fx', 61.48, crunch(.7), .15, -.1, room=.3)
put('fx', 59.2, whoosh(.55, 600, 2800, .55, .9), .20, np.linspace(.6, -.5, int(.55 * SR)), hall=.3)
put('fx', 60.6, rising(1.4, .9), .24, 0, hall=.2)
for n in range(8): put('drums', 61.5 + n / 16, tom(['A2', 'A2', 'D3', 'D3', 'E3', 'E3', 'A3', 'A3'][n], round(.6 + .04 * n, 2)), .12 + .012 * n, -.5 + .14 * n, hall=.2)

# ============================================================ 62 to 65: six loops close, one on every beat
STEPS = [('D', 'D2 D3', 'A3 D4 F#4', 'D6'), ('E', 'E2 E3', 'B3 E4 G4', 'E6'), ('F#', 'F#2 F#3', 'A3 D4 F#4', 'F#6'), ('G', 'G2 G3', 'B3 D4 G4', 'G6'), ('Bb', 'Bb1 Bb2', 'Bb3 D4 F4', 'Bb6'), ('C', 'C2 C3', 'C4 E4 G4', 'C7')]
for i, (name, low, mid, top) in enumerate(STEPS):
    t = 62 + .5 * i; k = .75 + .05 * i; put('drums', t, taiko(.95, 52 + 2 * i), .56 * k, 0, hall=.35); put('drums', t, kick(.9), .32); put('drums', t, crash(.7, .45), .20 * k, .3 * (-1) ** i, hall=.3); put('drums', t + .25, snap(.8), .12, .1, hall=.15)
    put('bass', t, bass(low.split()[0], .45), .36); chord(t, .34, low.split()[1] + ' ' + mid, 'brass', 'brass', .044 * k, .012, .13, .35); chord(t, .40, mid, 'strings', 'strings', .050 * k, .01, .12, .4); chord(t, .40, mid, 'choir', 'voices', .040 * k, .02, .15, .5)
    put('lead', t, glock(top, .9), .17 * k, .1, hall=.55); put('lead', t, celesta(top, .9), .12 * k, -.1, hall=.5); three = mid.split(); line(t, .125, f'{three[0]} {three[1]} {three[2]} {three[1]}'.replace('4', '5').replace('3', '4'), marimba, 'keys', .15, [1, .75, .85, .8], pan=-.3, room=.3)
    sparkle(t + .02, .35, ' '.join(x[:-1] + '6' for x in three), 5, .022)
put('fx', 63.6, rising(1.4, .95), .40, 0, hall=.25); put('fx', 63.9, whoosh(1.1, 250, 3200, .97, 1.2), .18, 0, hall=.2)
for n in range(12): put('drums', 64.5 + n / 24, tom('D3' if n % 2 else 'A2', round(.55 + .035 * n, 2)), .09 + .012 * n, (-1) ** n * .3, hall=.2)

# ============================================================ 65 to 76: the ring
hit(65, 43, .90, 1.0, .6); boom(65, .70); put('bass', 65, bass('D2', 1.9), .36)
chord(65, 1.95, 'D3 A3 D4 F#4 A4 D5', 'strings', 'strings', .056, .012, .6, .55); chord(65, 1.95, 'D4 F#4 A4 D5 F#5', 'choir', 'voices', .060, .05, .6, .6); chord(65, 1.1, 'D2 A2 D3 F#3 A3', 'brass', 'brass', .055, .015, .8, .5)
for n in 'D6 F#6 A6 D7'.split(): put('keys', 65, glock(n, .85, 1.2), .085, 0, hall=.7)
line(65.0, .0625, 'D4 F#4 A4 D5 F#5 A5 D6 F#6', harp, 'keys', .11, [1], hall=.6)
for n, name in enumerate('A5 B5 D6 E6 F#6 A6 D7'.split()): put('fx', 66.02 + .055 * n, celesta(name, .75), .085, -.5 + .17 * n, hall=.8)
for t, d, notes, low in [(67, 2, 'G2 D3 B3 D4 G4', 'G1'), (69, 1, 'B2 F#3 A3 D4 F#4', 'B1'), (70, 1, 'A2 E3 A3 C#4 E4', 'A1'), (71, 1, 'G2 D3 G3 B3 E4', 'G1'), (72, 1, 'A2 E3 A3 C#4 E4', 'A1')]:
    chord(t, d, notes, 'strings', 'strings', .042, .10, .35, .5); chord(t, d, ' '.join(notes.split()[2:]), 'choir', 'voices', .030, .2, .4, .6); put('bass', t, bass(low, d * .96), .29)
song(65.5, .25, 'A5 - - - B5 A5', g=.13, hall=.5); song(67, .25, 'D6 - - - B5 - A5 - F#5 - A5 - E5 - - F#5 G5 - B5 - C#6 - E6 -', g=.15, hall=.5)
line(67, .25, 'D5 G5 B5 G5 D6 B5 G5 D5 F#5 B5 D6 B5 E5 A5 C#6 A5 E5 G5 B5 G5 E5 A5 C#6 E6', marimba, 'keys', .14, [1, .7, .85, .7], pan=-.28, room=.3, hall=.2)
line(67, .125, ' '.join(['G4 B4 D5 G5'] * 4 + ['F#4 B4 D5 F#5'] * 2 + ['E4 A4 C#5 E5'] * 2 + ['E4 G4 B4 E5'] * 2 + ['E4 A4 C#5 E5'] * 2), harp, 'keys', .055, [1, .6, .75, .6], pan=.35, hall=.4)
drums(67, 3, 'x.......x..o....', '....o.......o...', '', 'o.i.o.i.o.i.o.i.', kick_g=.28, shake_g=.10, g=.95)
put('fx', 72.2, rising(.8, .7), .12, 0, hall=.3)
# Home again.
put('drums', 73, taiko(.7, 46), .40, 0, hall=.5); boom(73, .30); put('drums', 73, crash(.6, 1.0), .14, .1, hall=.5); put('bass', 73, bass('D2', 2.2), .30); chord(73, 1.2, 'D3 A3 D4 F#4 A4', 'strings', 'strings', .046, .04, 1.3, .6); chord(73, 1.2, 'D4 F#4 A4 D5', 'choir', 'voices', .042, .1, 1.3, .7); put('lead', 73, flute('D6', 1.3, .7), .13, 0, hall=.5)
for n in 'D6 A6 D7'.split(): put('keys', 73, glock(n, .7, 1.2), .06, 0, hall=.8)
# The old telephone has the last word. Its last note leads back to the first one of the film.
for n, name in enumerate('D5 F#5 A5 F#5 B5 A5 F#5 E5'.split()): put('phone', 73.5 + .25 * n, phone(name, .18, .85), .115 * (1 - .045 * n), 0, room=.25)

# ============================================================ Mixing
x = np.arange(N) / SR; beat = (x - 54) % .5; inside = (x > 54) & (x < 62); breath = np.where(inside, 1 - .42 * np.exp(-beat / .11), 1.0)
for name in ('strings', 'voices'): desk.stems[name] *= breath
hall = ring(desk.hall, room(2.5, 4600, .014, 3, .022)); small = ring(desk.room, room(.55, 6200, .006, 8, .006))
hall = np.stack([band(hall[c], 170, 9500) for c in range(2)]); small = np.stack([band(small[c], 140, None) for c in range(2)])
desk.stems['hall'] = hall * .66; desk.stems['room'] = small * .60
def smooth_gain(g, hop, up, down):
    """A gain that falls quickly and comes back slowly."""
    ku, kd = np.exp(-hop / down), np.exp(-hop / up); y = np.empty_like(g); last = 1.0
    for i, v in enumerate(g): k = ku if v < last else kd; last = v + (last - v) * k; y[i] = last
    return y
def glue(x, over=-14.5, ratio=1.7, hop=.004):
    n = int(hop * SR); m = x.shape[1] // n; low = np.stack([band(x[c], 90, None, 1) for c in range(2)]); p = np.sqrt(np.convolve(np.mean(low[:, :m * n].reshape(2, m, n) ** 2, axis=(0, 2)), np.ones(12) / 12, 'same') + 1e-12); db = 20 * np.log10(p); g = 10 ** (-np.maximum(0, db - over) * (1 - 1 / ratio) / 20); g = smooth_gain(g, hop, .22, .012); return x * np.interp(np.arange(x.shape[1]), (np.arange(m) + .5) * n, g)
def limit(x, top=.84):
    """Looks 4 ms ahead, measures between the samples as well."""
    n = 48; m = x.shape[1] // n; up = np.maximum(np.max(np.abs(x), axis=0), np.max(np.abs((x + np.roll(x, 1, axis=1)) * .5), axis=0) * 1.12); pk = np.max(up[:m * n].reshape(m, n), axis=1); need = np.minimum(1, top / np.maximum(pk, 1e-9)); k = 5; wide = np.min(np.stack([np.roll(need, d) for d in range(-k, 2)]), axis=0); g = smooth_gain(wide, .001, .09, .0012); g = np.minimum(np.convolve(np.pad(g, 2, 'edge'), np.ones(5) / 5, 'valid'), 1); return np.clip(x * np.interp(np.arange(x.shape[1]), (np.arange(m) + .5) * n, g), -.89, .89), g
def save(name, x):
    import wave
    v = np.ascontiguousarray((np.clip(x, -1, 1).T * 8388607).astype('<i4')); w = wave.open(name, 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(SR); w.writeframes(v.view(np.uint8).reshape(-1, 4)[:, :3].tobytes()); w.close()
if __name__ == '__main__':
    HERE = str(Path(__file__).parent) + '/'
    mix = sum(desk.stems.values())[:, :int(END * SR)]; mix = np.stack([band(mix[c], 26, 17500, 2) for c in range(2)])
    gain = float(sys.argv[1]) if len(sys.argv) > 1 else 1.0
    PATH = [(0, .5), (6, .5), (7.4, -1), (8, -5), (9.2, -5), (9.96, -3.5), (10, 2), (13.9, 1), (14, 2), (16, 1), (18, 0), (37.98, 0), (38.02, -2.5), (41.95, -2.5), (42, -4), (43.9, -3.5), (44, -1.5), (47.9, -1), (48, -2), (49.9, -1), (50, 0), (51.95, .5), (52, 1.4), (53.7, 1.2), (54, 1.8), (61.9, 1.8), (62, 2.2), (64.95, 2.2), (65, 2.6), (66.9, 1.4), (67.1, .6), (73, .5), (76, .5)]
    mix = mix * 10 ** (np.interp(np.arange(mix.shape[1]) / SR, [a for a, b in PATH], [b for a, b in PATH]) / 20)
    def shelf(x, f0, db): n = len(x); m = 1 << int(np.ceil(np.log2(n + 4096))); z = np.fft.rfft(x, m); f = np.fft.rfftfreq(m, 1 / SR); k = 1 / (1 + (f0 / np.maximum(f, 1)) ** 2.4); return np.fft.irfft(z * 10 ** (db * k / 20), m)[:n]
    air = np.stack([band(np.tanh(6 * band(mix[c], 1500, 5200)) / 6, 4200, 15000) for c in range(2)]); mix = np.stack([shelf(shelf(mix[c], 2600, 3.2), 7000, 2.6) for c in range(2)]) + .55 * air
    done, g = limit(glue(mix * gain)); fade = np.ones(done.shape[1]); k = int(.35 * SR); fade[-k:] = np.cos(np.linspace(0, np.pi / 2, k)) ** 2; done = done * fade
    save(HERE + 'music.wav', done); np.save(HERE + 'done.npy', done.astype(np.float32)); print('peak in %.2f, out %.2f, the limiter takes at most %.1f dB, more than 3 dB for %.2f s' % (np.max(np.abs(mix * gain)), np.max(np.abs(done)), 20 * np.log10(np.min(g)), np.sum(g < .708) / 1000))
    def rms(x): return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
    marks = [0, 6, 10, 13, 14, 16, 18, 22, 26, 30, 34, 38, 42, 44, 46, 48, 50, 52, 54, 58, 62, 65, 67, 73, 76]; names = sorted(desk.stems); print('from  out  ' + ' '.join(f'{n[:7]:>7s}' for n in names))
    for a, b in zip(marks, marks[1:]): i, j = int(a * SR), int(b * SR); print(f'{a:4d} {rms(done[:, i:j]):6.1f} ' + ' '.join(f'{max(-99, rms(desk.stems[n][:, i:j])):7.1f}' for n in names))
