"""strip.py VIDEO OUT [EVERY s] [COLUMNS] [WIDTH] [FROM] [TO]: a sheet of frames taken at regular times."""
import subprocess, sys
import numpy as np
from PIL import Image
v, out = sys.argv[1:3]; every = float(sys.argv[3]) if len(sys.argv) > 3 else .5; cols = int(sys.argv[4]) if len(sys.argv) > 4 else 5; w = int(sys.argv[5]) if len(sys.argv) > 5 else 384
a = sys.argv[6] if len(sys.argv) > 6 else '0'; b = sys.argv[7] if len(sys.argv) > 7 else '9999'; h = w * 9 // 16
raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', a, '-to', b, '-i', v, '-vf', f'fps={1/every}:round=near:start_time=0,scale={w}:{h}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
n = len(raw) // (w * h * 3); f = np.frombuffer(raw[:n * w * h * 3], np.uint8).reshape(n, h, w, 3); rows = -(-n // cols)
s = Image.new('RGB', (cols * (w + 4), rows * (h + 4)), (90, 90, 90))
for i in range(n): s.paste(Image.fromarray(f[i]), (i % cols * (w + 4), i // cols * (h + 4)))
s.save(out, quality=88); print(out, s.size, n, 'pictures')
