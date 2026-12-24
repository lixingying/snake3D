"""When does the sound start, when does the picture change? Both as measured in the finished film."""
import subprocess, sys, numpy as np
sys.path.insert(0, 'music')
film = sys.argv[1]
SR = 48000; W, H = 240, 135
a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', film, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(float)
v = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', film, '-vf', f'scale={W}:{H}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True).stdout, np.uint8).reshape(-1, H, W).astype(np.float32)
print('sound %.3f s, pictures %d = %.3f s' % (len(a) / SR, len(v), len(v) / 60))
# Onsets: growth of energy above 200 Hz in steps of 2 ms
hop = 96; n = 512; win = np.hanning(n); m = (len(a) - n) // hop; idx = np.arange(n)[None] + hop * np.arange(m)[:, None]
S = np.concatenate([np.abs(np.fft.rfft(a[idx[k:k + 4000]] * win, axis=1)) for k in range(0, m, 4000)])[:, 2:]; L = np.log1p(200 * S); flux = np.maximum(0, L[4:] - L[:-4]).sum(1); ft = (np.arange(len(flux)) * hop + n / 2 + 2 * hop) / SR
d = np.abs(np.diff(v, axis=0)).mean((1, 2)) # change from picture k to k + 1
events = {'title hit': 14.0, 'cut meadow/lagoon': 22, 'cut lagoon/snow': 26, 'cut snow/dunes': 30, 'cut dunes/grotto': 34, 'cut grotto/sea': 38, 'cut sea/rule': 42, 'cut rule 2': 48, 'cut play': 54, 'cut play 2': 59.5, 'climax 1': 61.92, 'climax 2': 62.42, 'climax 3': 62.92, 'climax 4': 63.42, 'climax 5': 63.92, 'climax 6': 64.42, 'end card': 65.0}
for name, t in events.items():
    k = np.arange(max(0, int((t - .25) * 60)), int((t + .25) * 60)); c = k[np.argmax(d[k])]; q = (ft > t - .15) & (ft < t + .25); o = ft[q][np.argmax(flux[q])]
    print(f'{name:18s} planned {t:6.2f}   picture changes at {(c + 1) / 60:7.3f} (by {d[c]:5.1f})   strongest sound start {o:7.3f}')
