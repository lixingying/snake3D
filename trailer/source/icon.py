"""icon.py LARGE SMALL FOLDER: all sizes of the icon. SMALL is the simplified picture for 48 pixels and less."""
import os, sys
import numpy as np
from PIL import Image


def corners(n, over=16):
    """The mask of a square whose corners are round like those on a phone: |x|^5 + |y|^5 = 1."""
    a = np.abs((np.arange(n * over) + .5) / (n * over) * 2 - 1)
    return Image.fromarray(((a[None] ** 5 + a[:, None] ** 5 <= 1) * 255).astype(np.uint8)).resize((n, n), Image.BOX)


if __name__ == '__main__':
    large, small, folder = sys.argv[1:4]
    os.makedirs(folder, exist_ok=True)
    # Phones and shops cut the corners themselves and want a full square. In the tab of a browser nobody does it for us.
    for n in (1024, 512, 192, 180, 48, 32, 16):
        image = Image.open(large if n > 48 else small).convert('RGB').resize((n, n), Image.LANCZOS)
        if n <= 48:
            image.putalpha(corners(n))
        image.save(f'{folder}/icon-{n}.png', optimize=True)
    print(folder)
