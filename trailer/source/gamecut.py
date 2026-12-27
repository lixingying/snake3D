"""gamecut.py SIZE OUTDIR [en]: frames the two recordings of real play, or those with the English page. The view glides without steps, because every frame is cut at fractions of a pixel."""
import subprocess, sys
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
W, H = map(int, sys.argv[1].split('x')); out = sys.argv[2]; lang = '-en' if sys.argv[3:] == ['en'] else ''
smoother = lambda x: (lambda x: x * x * x * (x * (6 * x - 15) + 10))(min(1, max(0, x)))
ramp = lambda t, a, b: (t - a) / (b - a)
mix = lambda a, b, k: a + (b - a) * k
# Views in points of the page: middle and height. The picture is always 16 to 9.
def view_a(t):
    k = smoother(ramp(t, 2.25, 3.35)); full, chart = 1080 / (1.0 + .012 * min(t, 3) / 3), 533 - 14 * max(0, t - 3.2)
    h = np.exp(mix(np.log(full), np.log(chart), k)); q = (full - h) / (full - chart) if k > 0 else 0
    cx, cy = mix(960, 1446 + 6 * max(0, t - 3.2), q), mix(540, 533.5, q)
    w = h * 16 / 9; return min(max(cx, w / 2), 1920 - w / 2), min(max(cy, h / 2), 1080 - h / 2), h
def view_b(t):
    z = 1.0 + .014 * ramp(t, 0, 2.6); h = 1080 / z; w = h * 16 / 9; cx, cy = 960, 541; return min(max(cx, w / 2), 1920 - w / 2), min(max(cy, h / 2), 1080 - h / 2), h
def cut(name, view, count):
    probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f'out/{name}.mp4'], capture_output=True, text=True).stdout.strip().split(',')[:2]
    w, h = map(int, probe); k = w / 1920
    read = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', f'out/{name}.mp4', '-vf', 'scale=in_color_matrix=bt709:in_range=tv,format=rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, bufsize=w * h * 3)
    write = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '60', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv444p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '8', '-g', '30', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', f'{out}/{name}.mp4'], stdin=subprocess.PIPE)
    def one(job):
        n, raw = job; cx, cy, vh = view(n / 60); vw = vh * 16 / 9
        return Image.frombuffer('RGB', (w, h), raw, 'raw', 'RGB', 0, 1).resize((W, H), Image.LANCZOS, box=(max(0, (cx - vw / 2) * k), max(0, (cy - vh / 2) * k), min(w, (cx + vw / 2) * k), min(h, (cy + vh / 2) * k))).tobytes()
    with ThreadPoolExecutor(4) as pool:
        n = 0
        while n < count:
            batch = []
            while len(batch) < 4 and n < count:
                raw = read.stdout.read(w * h * 3)
                if len(raw) < w * h * 3: n = count; break
                batch.append((n, raw)); n += 1
            for data in pool.map(one, batch): write.stdin.write(data)
    write.stdin.close(); write.wait(); read.stdout.close(); read.terminate(); print(name, 'done')
if __name__ == '__main__':
    cut('gameA' + lang, view_a, 330); cut('gameB' + lang, view_b, 150)
