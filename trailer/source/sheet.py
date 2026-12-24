"""sheet.py NAME COLUMNS [WIDTH]: the stills of one shot side by side."""
import glob, math, sys
from PIL import Image
from pathlib import Path
name, columns, width = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 640
files = sorted(glob.glob(str(Path(__file__).parent / 'stills' / (glob.escape(name) + '-[0-9][0-9].jpg'))))
pictures = [Image.open(f).convert('RGB') for f in files]
h = round(pictures[0].height * width / pictures[0].width); rows = math.ceil(len(pictures) / columns)
sheet = Image.new('RGB', (columns * (width + 4), rows * (h + 4)), (90, 90, 90))
for i, p in enumerate(pictures): sheet.paste(p.resize((width, h), Image.LANCZOS), ((i % columns) * (width + 4), (i // columns) * (h + 4)))
out = Path(__file__).parent / 'stills' / f'sheet-{name}.jpg'; sheet.save(out, quality=90); print(out, sheet.size)
