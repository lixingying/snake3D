"""Is the motion even? Looks for repeated pictures and for sudden jumps inside a shot."""
import subprocess, sys, numpy as np
W, H = 480, 270
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vf', f'scale={W}:{H}:flags=area,format=gray', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True).stdout, np.uint8).reshape(-1, H, W).astype(np.float32)
for f in sys.argv[1:]:
    v = load(f); d = np.sqrt(((v[1:] - v[:-1]) ** 2).mean((1, 2))); n = len(d)
    smooth = np.array([np.median(d[max(0, i - 4):i + 5]) for i in range(n)]); r = d / np.maximum(smooth, .25)
    still = [i for i in range(n) if d[i] < .08 and smooth[i] > .4]; jump = [(i + 1, round(float(d[i]), 1), round(float(r[i]), 1)) for i in range(n) if r[i] > 1.7 and d[i] > 1.2]
    print(f'{f.split("/")[-1]:22s} pictures {len(v):4d}  change per picture: middle {np.median(d):5.2f}, most {d.max():5.2f}   repeated: {still[:8]}   jumps (picture, size, times the usual): {jump[:8]}')
