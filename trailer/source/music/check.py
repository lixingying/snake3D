"""Loudness of every second, tones outside the scale, clicks, balance of low and high."""
import re, subprocess, sys, numpy as np
from pathlib import Path
f = sys.argv[1]; r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-filter_complex', 'ebur128=peak=true:framelog=info', '-f', 'null', '-'], capture_output=True, text=True).stderr
m = {}
for l in r.splitlines():
    q = re.search(r't:\s*([\d.]+).*?M:\s*(-?[\d.]+)\s*S:\s*(-?[\d.]+)', l)
    if q: m[round(float(q[1]), 1)] = (float(q[2]), float(q[3]))
print('momentary loudness, one number for each second:'); print(' '.join(f'{int(t)}:{m[t][0]:.0f}' for t in sorted(m) if abs(t % 1 - .5) < .05))
print([l.strip() for l in r.splitlines()[-14:] if any(w in l for w in ('I:', 'LRA:', 'Peak:'))])
x = np.load(Path(__file__).parent / 'done.npy').astype(float).mean(0); SR = 48000
D, G, E, F, M = {2, 4, 6, 7, 9, 11, 1}, {7, 9, 11, 0, 2, 4, 6}, {4, 5, 8, 9, 11, 0, 2}, {5, 7, 9, 11, 0, 2, 4}, {2, 4, 5, 7, 9, 10, 0, 1}
scale = lambda t: D if t < 22 else G if t < 30 else E if t < 34 else F if t < 38 else M if t < 42 else D if t < 64 else {10, 0, 2, 4, 5, 7} if t < 65 else D
bad = []
for k in range(0, 150):
    t = k / 2; y = x[int(t * SR):int((t + .5) * SR)] * np.hanning(int(.5 * SR)); s = np.abs(np.fft.rfft(y, 1 << 16)) ** 2; fr = np.fft.rfftfreq(1 << 16, 1 / SR); ok = (fr > 120) & (fr < 2400); pc = 12 * np.log2(np.maximum(fr, 1) / 440) + 69; near = np.abs(pc - np.round(pc)) < .3; c = np.zeros(12); np.add.at(c, (np.round(pc[ok & near]).astype(int)) % 12, s[ok & near]); out = sum(c[i] for i in range(12) if i not in scale(t)) / c.sum()
    if out > .10: bad.append((t, round(out, 2), 'C C# D D# E F F# G G# A A# B'.split()[int(np.argmax([c[i] if i not in scale(t) else 0 for i in range(12)]))]))
print('half seconds with much sound outside the scale:', bad)
jump = np.abs(np.diff(x, 2)); lim = 8 * np.percentile(jump, 99.9); print('clicks (sudden steps):', [round(i / SR, 3) for i in np.where(jump > lim)[0][:20]], 'limit %.3f' % lim)
print('balance in dB for 40-100, 100-300, 300-1000, 1k-3k, 3k-8k, 8k-16k Hz:')
for a, b in [(0, 6), (10, 13), (14, 18), (18, 22), (22, 26), (26, 30), (30, 34), (34, 38), (38, 42), (42, 44), (52, 54), (54, 62), (62, 65), (65, 67), (67, 73)]:
    y = x[int(a * SR):int(b * SR)]; s = np.abs(np.fft.rfft(y)) ** 2; fr = np.fft.rfftfreq(len(y), 1 / SR); e = [10 * np.log10(s[(fr >= p) & (fr < q)].sum() / s.sum() + 1e-9) for p, q in [(40, 100), (100, 300), (300, 1000), (1000, 3000), (3000, 8000), (8000, 16000)]]; print(f'  {a:2d}-{b:2d}', ' '.join(f'{v:6.1f}' for v in e))
