#!/bin/sh
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
as --64 frame.s -o "$tmp/frame.o"
ld -e frame -Ttext=0 --oformat=binary --defsym XGameRuntimeInitialize=4096 --defsym XMemAlloc=4112 --defsym SubmitFrame=4128 --defsym XMemFree=4144 --defsym XGameRuntimeUninitialize=4160 "$tmp/frame.o" -o "$tmp/frame"
node -e 'console.log("export const frame=Uint8Array.of("+[...require("fs").readFileSync(process.argv[1])]+");")' "$tmp/frame" > frame-code.mjs
objdump -D -b binary -mi386:x86-64 "$tmp/frame"
