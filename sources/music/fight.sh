#!/bin/bash
# fight.sh DIR OUT : cuts the battle-music samples. DIR holds mars vict summer jupiter muffat (free Magnatune mp3s) and gavotte.flac
set -e; D=$1; O=$2; mkdir -p "$O"
cut(){ # name file start length
 f="atrim=$3:$(awk "BEGIN{print $3+$4}"),asetpts=PTS-STARTPTS"
 I=$(ffmpeg -hide_banner -i "$2" -af "$f,ebur128" -f null - 2>&1 | grep -E '^ +I:' | tail -1 | awk '{print $2}')
 G=$(awk "BEGIN{print -19-($I)}")
 ffmpeg -v error -y -i "$2" -af "$f,volume=${G}dB,alimiter=limit=0.85:level=0,afade=t=in:d=0.15,afade=t=out:st=$(awk "BEGIN{print $4-2.5}"):d=2.5" -ar 44100 -ac 2 -map_metadata -1 -c:a libmp3lame -b:a 128k "$O/$1.mp3"
}
cut muffat_1682 "$D/muffat.mp3" 0 28.5 & cut vivaldi_1725 "$D/summer.mp3" 0 28.5 & cut rameau_mars_1739 "$D/mars.mp3" 0 28.5 &
cut rameau_victoire_1739 "$D/vict.mp3" 0 28.5 & cut forqueray_1747 "$D/jupiter.mp3" 0 28.5 & cut rameau_gavotte_1727 "$D/gavotte.flac" ${GAV:-339} ${GLEN:-56.5} & wait
