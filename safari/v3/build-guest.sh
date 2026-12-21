#!/bin/sh
set -eu
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
as --64 velocity.s -o "$tmp/velocity.o"
objcopy -O pe-x86-64 "$tmp/velocity.o" "$tmp/velocity.obj"
ld -m i386pep --no-insert-timestamp --entry velocity --subsystem console -o "$tmp/velocity.exe" "$tmp/velocity.obj"
node -e 'console.log("export default Uint8Array.from(atob("+JSON.stringify(require("fs").readFileSync(process.argv[1]).toString("base64"))+"),c=>c.charCodeAt(0));")' "$tmp/velocity.exe" > guest.mjs
