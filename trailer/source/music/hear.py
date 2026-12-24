"""Can every sound effect be heard through the music? Compares it with everything else at the same moment, in thirds of an octave."""
import sys, numpy as np
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent)); sys.argv = ['x']
import score
from synth import *
st = score.desk.stems; fx = st['fx'].mean(0) + st['phone'].mean(0); amb = st['amb'].mean(0); rest = sum(v.mean(0) for k, v in st.items() if k not in ('fx', 'phone'))
edges = 160 * 2 ** (np.arange(0, 19) / 3)
def bands(x, t, d): i = int(t * SR); y = x[i:i + int(d * SR)] * np.hanning(int(d * SR)); s = np.abs(np.fft.rfft(y, 1 << 15)) ** 2; f = np.fft.rfftfreq(1 << 15, 1 / SR); return np.array([s[(f >= a) & (f < b)].sum() for a, b in zip(edges, edges[1:])])
for name, t, d in [('meal 1.5', 1.5, .14), ('wrap 3.0', 2.75, .4), ('meal 6.08', 6.08, .14), ('seam 7.95', 7.95, .2), ('bite 13', 13, .15), ('dive', 17.3, .5), ('ring pop 19.8', 19.8, .12), ('gulp 21.3', 21.28, .25), ('swing 32.4', 32.2, .5), ('wall 35.7', 35.5, .4), ('rim 39.8', 39.7, .4), ('bite 44', 44, .15), ('glide 45.3', 45.2, .3), ('pop 46', 46, .12), ('bite 50', 50, .15), ('squeeze 50.5', 50.5, .3), ('key 54.35', 54.34, .1), ('key 55.27', 55.26, .1), ('zoom 56.7', 56.5, .5), ('meal 57.5', 57.48, .2), ('cut 59.4', 59.25, .4), ('meal 61.5', 61.48, .2), ('sparkle 66', 66.0, .4)]:
    a, b = bands(fx, t, d), bands(rest, t, d); r = 10 * np.log10((a + 1e-9) / (b + 1e-9)); k = np.argsort(-r)[:3]; heard = [(int(edges[i]), round(float(r[i]))) for i in k]
    print(f'{name:15s} effect against music in all {10*np.log10(a.sum()/b.sum()):6.1f} dB, best bands (Hz, dB): {heard}')
