#!/bin/bash
# Cuts the menu and result music from the original recordings (kept out of the game). Usage: menu.sh DIR_WITH_OGGS OUTDIR
# Even loudness (-20 LUFS) by one plain volume change per piece, so the players' own dynamics stay.
cut(){ local in=$1 out=$2 a=$3 len=$4 fi=$5 fo=$6
 local f="atrim=$a:$(awk "BEGIN{print $a+$len}"),asetpts=PTS-STARTPTS,afade=t=in:d=$fi,afade=t=out:st=$(awk "BEGIN{print $len-$fo}"):d=$fo"
 local i=$(ffmpeg -hide_banner -nostats -i "$in" -af "$f,ebur128=framelog=quiet" -f null - 2>&1 | grep -oE 'I: +-[0-9.]+' | tail -1 | grep -oE '\-[0-9.]+')
 ffmpeg -v error -y -i "$in" -map_metadata -1 -af "$f,volume=$(awk "BEGIN{print -20-($i)}")dB,alimiter=limit=0.89:level=false,aresample=44100" -ac 2 -c:a libmp3lame -b:a 112k "$out"; }
cut $1/m86.ogg  $2/marais_prelude.mp3   0     92   0.05 0.8 &
cut $1/m86.ogg  $2/marais_allemande.mp3 187.8 146  0.05 0.8 &
cut $1/m86.ogg  $2/marais_sarabande.mp3 653.3 124.3 0.05 1 &
cut $1/tomb.ogg $2/marais_tombeau.mp3   1.4   109.4 0.1 0.8 &
cut $1/chac.ogg $2/marais_chaconne.mp3  1.2   112.5 0.05 5 &
cut $1/coup.ogg $2/couperin_chaconne.mp3 0    137  0.05 0.5 &
wait
