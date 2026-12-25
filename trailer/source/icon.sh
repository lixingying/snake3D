#!/bin/zsh
# Builds the icon of the game in all sizes, out/icon/icon-1024.png and smaller. The sizes up to 48 pixels come from a simplified picture.
# ./icon.sh pool builds the other pose, which was not chosen: out/icon-pool.
cd ${0:A:h}; pose=${1:-ring}; folder=out/icon; [[ $pose == ring ]] || folder+=-$pose; mkdir -p out stills cache
for name in $pose tiny; do node render.mjs icon --stills 0 --size 2048x2048 --moments 1 --lens 96 --sheet icon-$name --try pose=$name || exit 1; done
python3 icon.py stills/icon-$pose-00.jpg stills/icon-tiny-00.jpg $folder
