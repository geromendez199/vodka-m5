#!/bin/sh
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
printf '.text\n.global main\nmain:\n mov $37,%%eax\n add $5,%%eax\n ret\n' | as --64 -o "$tmp/main.o"
objcopy -O pe-x86-64 "$tmp/main.o" "$tmp/main.obj"
ld -m i386pep --no-insert-timestamp --entry main --subsystem console -s -o "$tmp/main.exe" "$tmp/main.obj"
LOCAL_PE="$tmp/main.exe" node integration-test.mjs
