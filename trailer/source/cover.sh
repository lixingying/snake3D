#!/bin/zsh
# Builds the covers of the film in 1920x1080: out/cover.jpg with the old screen, out/cover-2.jpg with the northern lights, out/cover-3.jpg with all six worlds
# on a map, out/cover-4.jpg with the worlds as planets, and out/cover-6.jpg with the worlds of the start page above and below the title. The last two also come in
# 4:3, 1920x1440: out/cover-4-4x3.jpg and out/cover-6-4x3.jpg.
cd ${0:A:h}; mkdir -p out stills cache; SIZE=3840x2160 TALL=3840x2880
# Every picture is rendered in twice its size. The third word is the quality of the JPEG.
shrink() { python3 -c "import sys; from PIL import Image; i = Image.open(sys.argv[1]).convert('RGB'); i.resize((i.width // 2, i.height // 2), Image.LANCZOS).save(sys.argv[2], quality=int(sys.argv[3]), subsampling=0, optimize=True)" $1 $2 ${3:-94} && echo $2; }

# The first one is put together from the scene, the same scene in white on black to cut the snake out, and the title.
node render.mjs cover --stills 0 --size $SIZE --moments 1 --lens 96 --sheet cover-scene || exit 1
node render.mjs cover --stills 0 --size $SIZE --moments 1 --lens 96 --sheet cover-mask --try matte=1 || exit 1
node render.mjs --page cover.html --stills 0 --size $SIZE || exit 1
shrink stills/cover.jpg out/cover.jpg || exit 1

# The others are a single picture each, title included. The size decides whether the last two are framed for 16:9 or for 4:3.
single() { node render.mjs $1 --stills 0 --size $2 --moments 1 --lens 96 --sheet $3 && shrink stills/$3-00.jpg out/$3.jpg; }
for name in cover-2 cover-3 cover-4; do single $name $SIZE $name || exit 1; done
single cover-4 $TALL cover-4-4x3 || exit 1

# The sky of the sixth one is so plain that it would show bands. So its picture is not compressed before the end, and then only a little.
plain() { node render.mjs $1 --stills 0 --size $2 --moments 1 --lens 96 --sheet $3 --try as=png && shrink stills/$3-00.png out/$3.jpg 97; }
plain cover-6 $SIZE cover-6 && plain cover-6 $TALL cover-6-4x3 || exit 1
