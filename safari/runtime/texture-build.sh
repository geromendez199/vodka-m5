#!/bin/sh
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
rustc --edition 2024 -O --test ../../crates/larp-formats/src/texture.rs -o "$tmp/tests"
"$tmp/tests" --quiet
rustc --edition 2024 -O texture_host.rs -o "$tmp/native"
rustc --edition 2024 --target wasm32-unknown-unknown --crate-type cdylib -C opt-level=s -C panic=abort -C strip=symbols texture_host.rs -o "$tmp/texture.wasm"
NATIVE_TEXTURE="$tmp/native" DIST="$tmp" WRITE_ASSET=1 node texture-test.mjs
for name in texture.wasm bahia.bin; do
    install -m 644 "$tmp/$name" "${OUT:-..}/$name"
done
