#!/bin/zsh
# Builds the four covers of the film in 1920x1080: out/cover.jpg with the old screen, out/cover-2.jpg with the northern lights,
# out/cover-3.jpg with all six worlds on a map, and out/cover-4.jpg with the worlds as planets. The last one also comes in 4:3: out/cover-4-4x3.jpg, 1920x1440.
cd ${0:A:h}; mkdir -p out stills cache; SIZE=3840x2160
# Every picture is rendered in twice its size.
shrink() { python3 -c "import sys; from PIL import Image; i = Image.open(sys.argv[1]); i.resize((i.width // 2, i.height // 2), Image.LANCZOS).save(sys.argv[2], quality=94, subsampling=0, optimize=True)" $1 $2 && echo $2; }

# The first one is put together from the scene, the same scene in white on black to cut the snake out, and the title.
node render.mjs cover --stills 0 --size $SIZE --moments 1 --lens 96 --sheet cover-scene || exit 1
node render.mjs cover --stills 0 --size $SIZE --moments 1 --lens 96 --sheet cover-mask --try matte=1 || exit 1
node render.mjs --page cover.html --stills 0 --size $SIZE || exit 1
shrink stills/cover.jpg out/cover.jpg || exit 1

# The others are a single picture each, title included. The size decides whether the fourth one is framed for 16:9 or for 4:3.
single() { node render.mjs $1 --stills 0 --size $2 --moments 1 --lens 96 --sheet $3 && shrink stills/$3-00.jpg out/$3.jpg; }
for name in cover-2 cover-3 cover-4; do single $name $SIZE $name || exit 1; done
single cover-4 3840x2880 cover-4-4x3 || exit 1
