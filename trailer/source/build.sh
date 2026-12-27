#!/bin/zsh
# build.sh small    the whole film at 960x540 in about ten minutes, to judge changes
# build.sh          the whole film at 3840x2160; takes more than an hour and 12 GB of disk space
# build.sh small en, build.sh en    the English version. Both versions share the shots, so the second one takes much less time.
# A shot that is already complete is left alone. After a change delete its file in out/small or out/full first.
cd ${0:A:h}; mkdir -p out stills cache
V=zh; L=; [[ " $* " == *" en "* ]] && { V=en; L=-en; }
if [[ " $* " == *" small "* ]]; then SIZE=960x540; D=out/small; else SIZE=3840x2160; D=out/full; fi; mkdir -p $D
typeset -A frames; frames=(opening 840 night.title 270 worlds.sphere 240 worlds.torus 240 worlds.genus2 240 worlds.mobius 240 worlds.projective 240 worlds.klein 240 rule.small 360 rule.great 360 climax.sphere 36 climax.torus 36 climax.genus2 36 climax.mobius 36 climax.projective 36 climax.klein 36 night.finale 660)
shot() { # NAME MOMENTS LENS: every picture is the mean of so many moments, each seen through so many points of the lens
  local f=$D/$1.mp4 n=0; [ -f $f ] && n=$(ffprobe -v error -select_streams v -show_entries stream=nb_frames -of csv=p=0 $f 2>/dev/null | tr -d ',')
  [ "$n" -ge "$frames[$1]" ] 2>/dev/null && return
  if [[ $SIZE == 960x540 ]]; then set -- $1 4 3; fi
  node render.mjs $1 --size $SIZE --moments $2 --lens $3 --crf 10 --out $f | tail -1
}
# Real play: the page of the game itself, with a clock moved by hand and a pilot who presses the real keys.
[ -f out/gameA$L.mp4 ] || node play.mjs gameA$L --map genus2 --seed 6 --warm 49.433 --seconds 5.7 --scale 3 --lang $V
[ -f out/gameB$L.mp4 ] || node play.mjs gameB$L --map sphere --seed 12 --warm 53.05 --seconds 2.7 --scale 2 --lang $V
shot opening 8 4; for s in sphere torus genus2 mobius klein; do shot worlds.$s 8 7; done; shot worlds.projective 8 4
shot rule.small 8 5; shot rule.great 8 5; for s in sphere torus genus2 mobius projective klein; do shot climax.$s 8 4; done
shot night.title 6 4; shot night.finale 6 4
node render.mjs --page titles.html --alpha yes --size $SIZE --try lang=$V --out $D/titles$L.mov | tail -1
python3 gamecut.py $SIZE $D $V 2>/dev/null; python3 music/score.py .95 | head -1
python3 assemble.py $D $D/film$L.mp4 --titles $D/titles$L.mov --sound music/music.wav --lang $V --crf 17 --preset medium
