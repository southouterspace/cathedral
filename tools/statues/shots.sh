#!/bin/sh
# Contact sheet while carving: shots.sh out.png "view" saint...
o=$1; v=$2; shift 2; d=$(mktemp -d "${TMPDIR:-/tmp}/shots.XXXXXX") || exit 1; l=""; n=0
for s in "$@"; do node look.mjs $s $d/$s.png "$v" 2>&1 | head -4 | grep -v Metal | sed "s/^/$s: /" & l="$l -i $d/$s.png"; n=$((n+1)); done; wait
ffmpeg -v error -y $l -filter_complex hstack=inputs=$n $o
