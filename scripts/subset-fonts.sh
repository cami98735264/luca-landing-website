#!/usr/bin/env bash
# Subset Plus Jakarta Sans (SIL OFL, from @expo-google-fonts/plus-jakarta-sans) to the Latin characters the site uses,
# as WOFF2, into public/fonts. Run once when the weights or the character set change; the output is committed.
# Needs Python fontTools + brotli: PYTHONPATH=<dir> where `pip install --target <dir> fonttools brotli` put them.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=../../node_modules/@expo-google-fonts/plus-jakarta-sans
# Basic Latin, Latin-1 (á é í ó ú ñ ü ¿ ¡ · « »), general punctuation (– — ‘ ’ “ ” • …), € and the minus sign U+2212, ⇄ U+21C4, → U+2192.
UNICODES="U+0020-007E,U+00A0-00FF,U+2010-2027,U+2032-2033,U+20AC,U+2192,U+21C4,U+2212"
for w in 400Regular 500Medium 700Bold 800ExtraBold; do
  python3 -m fontTools.subset "$SRC/$w/PlusJakartaSans_$w.ttf" --unicodes="$UNICODES" \
    --layout-features='kern,liga,calt,tnum,lnum' --flavor=woff2 --output-file="public/fonts/PlusJakartaSans-$w.woff2"
done
ls -l public/fonts
