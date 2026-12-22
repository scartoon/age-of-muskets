#!/bin/bash
# battle.sh DIR OUT : the full pieces for the fighting. DIR holds muffat mars vict summer jupiter (free Magnatune mp3s) and gavotte.flac.
# The free Magnatune files have a spoken announcement after the music, so each cut ends where the music does.
set -e; D=$1; O=$2; mkdir -p "$O"
cut(){ # name file start end fade-out
 L=$(awk "BEGIN{print $4-$3}"); f="atrim=$3:$4,asetpts=PTS-STARTPTS"
 I=$(ffmpeg -hide_banner -i "$2" -af "$f,ebur128" -f null - 2>&1 | grep -E '^ +I:' | tail -1 | awk '{print $2}')
 ffmpeg -v error -y -i "$2" -af "$f,volume=$(awk "BEGIN{print -20-($I)}")dB,alimiter=limit=0.85:level=0,afade=t=in:d=0.05,afade=t=out:st=$(awk "BEGIN{print $L-$5}"):d=$5" -ar 44100 -ac 2 -map_metadata -1 -c:a libmp3lame -b:a 112k "$O/$1.mp3"
}
cut battle_muffat "$D/muffat.mp3" 0 118.4 1 & cut battle_mars "$D/mars.mp3" 0 67.75 0.3 & cut battle_victoire "$D/vict.mp3" 0 73.5 1 &
cut battle_vivaldi "$D/summer.mp3" 0 157.5 1 & cut battle_jupiter "$D/jupiter.mp3" 0 228 1 & cut battle_gavotte "$D/gavotte.flac" 291.15 397.6 0.5 & wait
