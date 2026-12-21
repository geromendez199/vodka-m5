#!/bin/sh
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
as --64 shade.s -o "$tmp/shade.o"
objcopy -O binary -j .text "$tmp/shade.o" "$tmp/kernel"
node --input-type=module -e 'import {kernel} from "./avx.mjs";import {readFileSync} from "node:fs";if(!readFileSync(process.argv[1]).equals(kernel))throw Error("kernel mismatch")' "$tmp/kernel"
cc -O2 -Wl,-z,noexecstack native.c "$tmp/shade.o" -o "$tmp/reference"
"$tmp/reference" > "$tmp/rows"
REFERENCE="$tmp/rows" node test.mjs
as --64 compare.s -o "$tmp/compare.o"
objcopy -O binary -j .text "$tmp/compare.o" "$tmp/compare.bin"
cc -O2 -Wl,-z,noexecstack compare-native.c "$tmp/compare.o" -o "$tmp/check"
"$tmp/check" > "$tmp/compare.rows"
COMPARE="$tmp/compare" node compare-test.mjs
cc -O2 -Wl,-z,noexecstack frame-native.c frame.s -o "$tmp/frame"
"$tmp/frame" > "$tmp/pixels"
NATIVE_FRAME="$tmp/pixels" node frame-test.mjs
