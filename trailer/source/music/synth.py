"""A small orchestra made of numbers. Every instrument returns a mono wave at 48 kHz."""
import numpy as np
from functools import lru_cache
SR = 48000
rng = np.random.default_rng(11)
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def hz(note):
    if not isinstance(note, str): return float(note)
    k = NAMES[note[0]]; rest = note[1:]
    while rest[0] in '#b': k += 1 if rest[0] == '#' else -1; rest = rest[1:]
    return 440 * 2 ** ((k + 12 * (int(rest) + 1) - 69) / 12)
def time(d): return np.arange(int(round(d * SR))) / SR
def clean(x, a=.002, r=.012):
    """No click at the start or the end."""
    n = len(x); a, r = min(int(a * SR), n // 2), min(int(r * SR), n // 2); x = x.copy()
    if a: x[:a] *= .5 - .5 * np.cos(np.pi * np.arange(a) / a)
    if r: x[-r:] *= .5 + .5 * np.cos(np.pi * np.arange(r) / r)
    return x
def bell_curve(x): return np.exp(-x * x)

# ---------- Tone shaping in the frequency domain ----------
def band(x, low=None, high=None, steep=2):
    """A soft band filter. low and high are half-power points in hertz."""
    n = len(x); m = 1 << int(np.ceil(np.log2(n + 4096))); s = np.fft.rfft(x, m); f = np.fft.rfftfreq(m, 1 / SR); g = np.ones_like(f)
    if low: g /= np.sqrt(1 + (low / np.maximum(f, 1e-3)) ** (2 * steep))
    if high: g /= np.sqrt(1 + (f / high) ** (2 * steep))
    return np.fft.irfft(s * g, m)[:n]
def sculpt(x, gain, size=2048):
    """gain(f, t) changes the loudness of every tone over time."""
    hop = size // 4; w = np.hanning(size + 1)[:size]; pad = np.concatenate([np.zeros(size), x, np.zeros(size)]); n = (len(pad) - size) // hop
    idx = np.arange(size)[None, :] + hop * np.arange(n)[:, None]; frames = np.fft.rfft(pad[idx] * w, axis=1); f = np.fft.rfftfreq(size, 1 / SR); t = (hop * np.arange(n) - size / 2) / SR
    frames *= gain(f[None, :], t[:, None]); back = np.fft.irfft(frames, size, axis=1) * w; out = np.zeros(len(pad)); norm = np.zeros(len(pad))
    for i in range(n): out[i * hop:i * hop + size] += back[i]; norm[i * hop:i * hop + size] += w * w
    return (out / np.maximum(norm, 1e-6))[size:size + len(x)]

# ---------- Struck and plucked ----------
def modes(f, parts, d, a=.0015):
    t = time(d); y = np.zeros(len(t))
    for ratio, amp, tau in parts:
        if f * ratio < 17000: y += amp * np.exp(-t / tau) * np.sin(2 * np.pi * f * ratio * t + ratio)
    return clean(y, a, .03)
@lru_cache(None)
def marimba(note, vel=.8, dry=1.0):
    f = hz(note); tau = .46 * (262 / f) ** .55 * dry; d = min(2.2, tau * 6); y = modes(f, [(1, 1, tau), (3.93, .22 * vel, tau * .28), (9.4, .07 * vel, tau * .10)], d)
    t = time(d); knock = band(rng.standard_normal(len(t)), 300, 2600) * np.exp(-t / .006) * .35 * vel; return clean(y + knock, .001) * vel
@lru_cache(None)
def celesta(note, vel=.8, long=1.0):
    f = hz(note); tau = 1.15 * (587 / f) ** .35 * long; return modes(f, [(1, 1, tau), (2.003, .10, tau * .7), (3.01, .16 * vel, tau * .35), (4.17, .05, tau * .3), (6.8, .05 * vel, tau * .12)], tau * 4.5, .0012) * vel
@lru_cache(None)
def glock(note, vel=.8, long=1.0):
    f = hz(note); tau = 1.5 * (1200 / f) ** .4 * long; return modes(f, [(1, 1, tau), (1.0016, .4, tau * .9), (2.756, .34 * vel, tau * .42), (5.404, .15 * vel, tau * .2), (8.933, .06 * vel, tau * .1)], tau * 4, .0008) * .7 * vel
@lru_cache(None)
def pluck(note, vel=.8, tau=.9, spot=.19, tilt=1.15, hold=None, bend=0.0):
    """A string: its overtones fade the faster the higher they are."""
    f = hz(note); d = hold or min(3.2, tau * 4.2); t = time(d); y = np.zeros(len(t)); glide = 1 + bend * np.exp(-t / .035); phase = 2 * np.pi * f * np.cumsum(glide) / SR
    for k in range(1, int(min(26, 9500 / f)) + 1):
        amp = np.sin(np.pi * k * spot) / k ** (tilt + .35 * (1 - vel)); y += amp * np.exp(-t / (tau / (1 + .16 * (k - 1) ** 1.25))) * np.sin(phase * k * (1 + .00018 * k * k) + .3 * k)
    nail = band(rng.standard_normal(len(t)), 900, 5200) * np.exp(-t / .0035) * .22 * vel; return clean(y + nail, .001, .05 if hold is None else .03) * vel
def ukulele(note, vel=.8): return pluck(note, vel, .62, .22, 1.25)
def harp(note, vel=.8): return pluck(note, vel, 1.5, .31, 1.55)
def oud(note, vel=.8): return pluck(note, vel, .55, .11, .92, None, .012)
def pizz(note, vel=.8): return pluck(note, vel, .16, .24, 1.35)
@lru_cache(None)
def steelpan(note, vel=.8):
    f = hz(note); t = time(1.5); bloom = 1 - np.exp(-t / .022); shake = 1 + .0016 * np.sin(2 * np.pi * 5.6 * t); ph = 2 * np.pi * f * np.cumsum(shake) / SR
    y = np.exp(-t / .42) * np.sin(ph) + .62 * bloom * np.exp(-t / .34) * np.sin(2.002 * ph + .4) + .30 * bloom * np.exp(-t / .20) * np.sin(3.006 * ph) + .16 * vel * bloom * np.exp(-t / .12) * np.sin(4.02 * ph) + .07 * vel * np.exp(-t / .05) * np.sin(6.3 * ph)
    return clean(y, .003, .08) * vel * .8

# ---------- Held tones, read from one period of a wave ----------
@lru_cache(None)
def shape(kind, f):
    k = np.arange(1, int(min(60, 14000 / f)) + 1).astype(float)
    if kind == 'pad': a = k ** -1.75 / np.sqrt(1 + (k * f / 1700) ** 4)
    elif kind == 'strings': a = k ** -1.12 / np.sqrt(1 + (k * f / 3400) ** 4)
    elif kind == 'brass': a = k ** -.72 / np.sqrt(1 + (k * f / 2100) ** 4)
    elif kind == 'flute': a = np.array([1, .30, .11, .035, .012, .004] + [0] * 60)[:len(k)]
    elif kind == 'whistle': a = np.array([1, .04, .012] + [0] * 60)[:len(k)]
    elif kind == 'choir': q = k * f; a = k ** -.65 * (1.0 * bell_curve((q - 720) / 210) + .62 * bell_curve((q - 1180) / 260) + .16 * bell_curve((q - 2750) / 520) + .10 * bell_curve((q - 3500) / 600) + .20 * bell_curve((q - 330) / 260))
    elif kind == 'square': a = np.where(k % 2 == 1, 1 / k, 0)
    elif kind == 'reed': a = np.where(k % 2 == 1, k ** -1.0, .16 * k ** -1.0) / np.sqrt(1 + (k * f / 1500) ** 4)
    else: raise ValueError(kind)
    n = 4096; ph = 2 * np.pi * np.arange(n) / n; y = np.zeros(n)
    for i, amp in enumerate(a): y += amp * np.sin((i + 1) * ph + .7 * i * i)
    y /= max(1e-9, np.sqrt(np.mean(y * y)) * 1.6); return np.append(y, y[0])
def tone(kind, note, d, curve=None, phase=0.0):
    """curve: how the pitch moves, as a factor for every sample."""
    f = hz(note); t = time(d); c = np.ones(len(t)) if curve is None else curve; ph = (np.cumsum(c) * f / SR + phase) % 1; w = shape(kind, f * float(np.max(c)) if curve is not None else f); x = ph * 4096; i = x.astype(int); r = x - i; return w[i] * (1 - r) + w[i + 1] * r
def swell(d, a, r):
    t = time(d); return np.sin(np.pi / 2 * np.clip(t / max(a, 1e-3), 0, 1)) ** 2 * np.sin(np.pi / 2 * np.clip((d - t) / max(r, 1e-3), 0, 1)) ** 2
def section(kind, note, d, a=.3, r=.5, voices=4, spread=7.0, shake=.0022):
    """Several players of one part, a little apart in pitch: returns left and right."""
    t = time(d); left = np.zeros(len(t)); right = np.zeros(len(t))
    for v in range(voices):
        cents = spread * (2 * v / max(1, voices - 1) - 1) * (1 if v % 2 else -.8); speed = 4.6 + .5 * v; curve = 2 ** (cents / 1200) * (1 + shake * np.minimum(1, t / .5) * np.sin(2 * np.pi * speed * t + v * 1.9)); y = tone(kind, note, d, curve, v * .37); side = .5 + .42 * (2 * v / max(1, voices - 1) - 1); left += y * np.cos(side * np.pi / 2); right += y * np.sin(side * np.pi / 2)
    e = swell(d, a, r) / voices ** .5; return np.stack([left * e, right * e])
def flute(note, d, vel=.8, start=None, a=.05):
    t = time(d); shake = 1 + .0042 * np.clip((t - .16) / .25, 0, 1) * np.sin(2 * np.pi * 5.1 * t)
    if start: shake = shake * (hz(start) / hz(note)) ** np.exp(-t / .028)
    f = hz(note); y = tone('flute', note, d, shake); breath = band(rng.standard_normal(len(t)), f * .9, f * 2.6) * .16; return (y * .62 + breath * .12) * swell(d, a, min(.12, d * .4)) * vel
@lru_cache(None)
def phone(note, d=.19, vel=.8):
    """The buzzer of an old telephone: a square wave through a very small loudspeaker."""
    y = tone('square', note, d); y = band(y, 900, 5200, 2) + .25 * band(y, 2100, 3300, 3); return clean(y, .0025, .014) * vel
def bass(note, d, vel=.8):
    f = hz(note); t = time(d); y = np.sin(2 * np.pi * f * t) + .42 * np.exp(-t / .22) * np.sin(4 * np.pi * f * t + .3) + .20 * np.exp(-t / .12) * np.sin(6 * np.pi * f * t) + .10 * np.exp(-t / .05) * np.sin(10 * np.pi * f * t)
    return clean(np.tanh(1.25 * y) * .72 * (.35 + .65 * np.exp(-t / .5)), .004, min(.06, d * .3)) * vel

# ---------- Drums ----------
@lru_cache(None)
def kick(vel=.9):
    t = time(.42); f = 47 + 125 * np.exp(-t / .026); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .13); return clean(np.tanh(1.5 * y) * .8 + band(rng.standard_normal(len(t)), 1500, 6000) * np.exp(-t / .003) * .10, .001, .05) * vel
@lru_cache(None)
def taiko(vel=.9, low=58.0):
    t = time(1.5); f = low * (1 + .85 * np.exp(-t / .035)); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .34) + .35 * np.sin(2 * np.pi * np.cumsum(f * 1.59) / SR) * np.exp(-t / .16) + .16 * np.sin(2 * np.pi * np.cumsum(f * 2.3) / SR) * np.exp(-t / .1); skin = band(rng.standard_normal(len(t)), 120, 1500) * np.exp(-t / .028) * .5; return clean(np.tanh(1.3 * (y + skin)) * .8, .001, .2) * vel
@lru_cache(None)
def tom(note, vel=.8):
    f0 = hz(note); t = time(.6); f = f0 * (1 + .45 * np.exp(-t / .03)); return clean(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .15) + band(rng.standard_normal(len(t)), 300, 2500) * np.exp(-t / .012) * .3, .001, .1) * vel
@lru_cache(None)
def snap(vel=.8):
    t = time(.22); n = rng.standard_normal(len(t)); e = sum(a * np.exp(-np.abs(t - s) / w) * (t >= s) for s, a, w in [(0, .5, .004), (.011, .6, .005), (.024, 1, .034)]); return clean(band(n, 1100, 4200) * e * .9 + .4 * band(n, 600, 1400) * e, .001, .05) * vel
@lru_cache(None)
def shaker(vel=.7, long=.034):
    t = time(.12); return clean(band(rng.standard_normal(len(t)), 5200, 11500) * np.sin(np.pi * np.clip(t / long / 2.2, 0, 1)) ** 1.4, .002, .02) * vel * .5
@lru_cache(None)
def hat(vel=.7, tau=.03):
    t = time(.25); m = sum(np.sign(np.sin(2 * np.pi * f * t)) for f in (3127, 4211, 5333, 6389, 7919, 9241)) / 6; return clean(band(.5 * m + .7 * rng.standard_normal(len(t)), 7600, 14000) * np.exp(-t / tau), .001, .03) * vel * .55
@lru_cache(None)
def sleigh(vel=.7):
    t = time(.3); y = sum(np.sin(2 * np.pi * f * t + f) * np.exp(-t / u) for f, u in [(4170, .06), (4935, .07), (5520, .05), (6340, .06), (7210, .045), (8330, .04)]) / 6; j = 1 + .6 * np.sin(2 * np.pi * 47 * t); return clean(y * j + .25 * band(rng.standard_normal(len(t)), 6000, 12000) * np.exp(-t / .03), .002, .06) * vel * .7
@lru_cache(None)
def doum(vel=.8): t = time(.6); f = 82 * (1 + .5 * np.exp(-t / .02)); return clean(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .17) + band(rng.standard_normal(len(t)), 150, 700) * np.exp(-t / .02) * .3, .001, .1) * vel
@lru_cache(None)
def tek(vel=.8): t = time(.16); return clean(band(rng.standard_normal(len(t)), 1700, 5200) * np.exp(-t / .016) + .5 * np.sin(2 * np.pi * 790 * t) * np.exp(-t / .024), .0006, .03) * vel * .7
@lru_cache(None)
def block(f=1150.0, vel=.7): t = time(.12); return clean((np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 1.52 * t)) * np.exp(-t / .014), .0006, .02) * vel * .7
@lru_cache(None)
def crash(vel=.8, tau=1.1):
    t = time(tau * 3.4); n = band(rng.standard_normal(len(t)), 2600, 12500); m = sum(np.sin(2 * np.pi * f * t + f) for f in rng.uniform(2800, 9800, 40)) / 6.3; return clean((n * .85 + m * .4) * (np.exp(-t / tau) * .75 + .35 * np.exp(-t / .09)), .002, .4) * vel * .42
def rising(d, vel=.8, low=900): return clean(band(rng.standard_normal(int(d * SR)), low, 11000) * (time(d) / d) ** 2.6, .02, .006) * vel * .45

# ---------- Sounds of things ----------
def whoosh(d, f0, f1, peak=.6, wide=.9, vel=.8):
    x = rng.standard_normal(int(d * SR)); g = lambda f, t: np.exp(-(np.log2(np.maximum(f, 20) / (f0 * (f1 / f0) ** np.clip(t / d, 0, 1))) / wide) ** 2) * np.where(t < d * peak, np.clip(t / (d * peak), 0, 1) ** 2.2, np.clip((d - t) / (d * (1 - peak)), 0, 1) ** 1.6); y = sculpt(x, g); return clean(y / (np.max(np.abs(y)) + 1e-9), .01, .03) * vel
def pop(vel=.8): t = time(.12); f = 430 + 1500 * np.clip(t / .035, 0, 1) ** .7; return clean(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .018), .0008, .02) * vel
def gulp(vel=.8): t = time(.26); f = 300 - 150 * np.sin(np.pi * np.clip(t / .11, 0, 1)) + 420 * np.clip((t - .10) / .09, 0, 1) ** 1.5; e = np.sin(np.pi * np.clip(t / .24, 0, 1)) ** .8; return clean((np.sin(2 * np.pi * np.cumsum(f) / SR) + .25 * np.sin(4 * np.pi * np.cumsum(f) / SR)) * e, .004, .03) * vel
def chomp(vel=.9):
    t = time(.34); n = rng.standard_normal(len(t)); crack = band(n, 900, 5200) * (np.exp(-t / .010) + .55 * np.exp(-np.maximum(t - .045, 0) / .014) * (t > .045)); f = 70 + 120 * np.exp(-t / .022); return clean(crack * .75 + np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .075) * .95, .0006, .05) * vel
def crunch(vel=.7):
    y = np.zeros(int(.22 * SR))
    for s, a in [(0, 1), (.028, .6), (.050, .8), (.085, .45), (.120, .3)]: g = band(rng.standard_normal(int(.05 * SR)), 1400, 6500) * np.exp(-time(.05) / .008) * a; i = int(s * SR); y[i:i + len(g)] += g
    return clean(y, .0006, .03) * vel
def bubble(f, vel=.6): t = time(.09); return clean(np.sin(2 * np.pi * np.cumsum(f * (1 + 1.1 * t / .09)) / SR) * np.sin(np.pi * t / .09) ** .7, .003, .01) * vel
def chirp(f, vel=.4):
    t = time(.10); g = f * (1 + .22 * np.sin(2 * np.pi * 13 * t) - .5 * t / .1 * .3); return clean(np.sin(2 * np.pi * np.cumsum(g) / SR) * np.sin(np.pi * t / .10), .004, .01) * vel

# ---------- Rooms ----------
def room(seconds, dark=5200, early=.011, seed=3, pre=.012):
    """The answer of a room to one clap, for the left and the right ear."""
    r = np.random.default_rng(seed); n = int((seconds * 1.25 + pre) * SR); t = np.arange(n) / SR; out = []
    for side in range(2):
        x = r.standard_normal(n); y = np.zeros(n)
        for low, high, factor in [(None, 260, .92), (260, 1100, 1.0), (1100, 3600, .78), (3600, dark * 2, .46)]: y += band(x, low, high, 2) * 10 ** (-3 * t / (seconds * factor))
        y *= 1 - np.exp(-t / early); y = np.concatenate([np.zeros(int(pre * SR)), y])[:n]
        for k in range(7): i = int((pre + r.uniform(.004, .045)) * SR); y[i] += r.uniform(-1, 1) * 9 * (1 - k / 9)
        out.append(y / np.sqrt(np.sum(y * y)))
    return np.stack(out)
def ring(x, ir):
    n = x.shape[1] + ir.shape[1]; m = 1 << int(np.ceil(np.log2(n))); return np.stack([np.fft.irfft(np.fft.rfft(x[c], m) * np.fft.rfft(ir[c], m), m)[:x.shape[1]] for c in range(2)])
