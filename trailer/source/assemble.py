"""The colours are marked as sRGB, as in the browser: with the usual mark Safari and QuickTime show them paler.
assemble.py DIR OUT [--titles FILE] [--sound FILE] [--lang en] [--crf N] [--codec x264|hevc] [--from s --to s]: puts the shots of one size together. With --lang en it takes the recordings of the English page."""
import json, subprocess, sys, os
args = sys.argv[1:]; opts = {}; names = []
while args:
    a = args.pop(0)
    if a.startswith('--'): opts[a[2:]] = args.pop(0)
    else: names.append(a)
folder, out = names
# The golden loops are cut five frames early, so that their flash falls on the beat.
# name, first frame on the time line, number of frames used, first frame used
SHOTS = [('opening', 0, 840), ('night.title', 840, 270), ('worlds.sphere', 1080, 240), ('worlds.torus', 1320, 240), ('worlds.genus2', 1560, 240), ('worlds.mobius', 1800, 240), ('worlds.projective', 2040, 240), ('worlds.klein', 2280, 240),
         ('rule.small', 2520, 360), ('rule.great', 2880, 360), ('gameA', 3240, 330), ('gameB', 3570, 145), ('climax.sphere', 3715, 30), ('climax.torus', 3745, 30), ('climax.genus2', 3775, 30), ('climax.mobius', 3805, 30), ('climax.projective', 3835, 30), ('climax.klein', 3865, 35), ('night.finale', 3900, 660)]
inputs, chain, labels = [], [], []; lang = '-en' if opts.get('lang') == 'en' else ''
for i, (name, start, count) in enumerate(SHOTS):
    inputs += ['-i', os.path.join(folder, name + (lang if name.startswith('game') else '') + '.mp4')]; chain.append(f'[{i}:v]trim=end_frame={count},setpts=PTS-STARTPTS,fps=60,format=yuv444p,settb=1/60[v{i}]')
# The night sky of the title turns into the evening of the meadow while the camera goes on.
chain.append('[v1][v2]xfade=transition=fade:duration=0.5:offset=4[x]')
order = ['[v0]', '[x]'] + [f'[v{i}]' for i in range(3, len(SHOTS))]
chain.append(''.join(order) + f'concat=n={len(order)}:v=1:a=0[film]'); last = '[film]'; k = len(SHOTS)
if opts.get('titles'):
    inputs += ['-i', opts['titles']]; chain.append(f'[{k}:v]fps=60,settb=1/60,scale=out_color_matrix=bt709:out_range=tv,format=yuva444p[words]'); chain.append(f'{last}[words]overlay=format=yuv444:eof_action=pass:shortest=0[named]'); last = '[named]'; k += 1
chain.append(f'{last}scale=in_color_matrix=bt709:out_color_matrix=bt709:in_range=tv:out_range=tv,format=yuv420p,setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=iec61966-2-1[out]')
cmd = ['ffmpeg', '-v', 'error', '-stats', '-y'] + inputs
if opts.get('sound'): cmd += ['-i', opts['sound']]
cmd += ['-filter_complex', ';'.join(chain), '-map', '[out]']
if opts.get('sound'): cmd += ['-map', f'{k}:a', '-c:a', 'aac_at' if opts.get('aac') != 'ff' else 'aac', '-b:a', '256k', '-ar', '48000']
if opts.get('codec') == 'hevc': cmd += ['-c:v', 'libx265', '-preset', opts.get('preset', 'medium'), '-crf', opts.get('crf', '20'), '-tag:v', 'hvc1', '-x265-params', 'log-level=error']
else: cmd += ['-c:v', 'libx264', '-preset', opts.get('preset', 'veryfast'), '-crf', opts.get('crf', '18'), '-profile:v', 'high']
if opts.get('from'): cmd += ['-ss', opts['from']]
cmd += ['-t', opts.get('length', '76'), '-r', '60', '-movflags', '+faststart', out]
sys.exit(subprocess.run(cmd).returncode)
