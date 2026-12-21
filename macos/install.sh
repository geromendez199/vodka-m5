#!/bin/bash
# Install the pinned portable release outside both the repo and the game.
set -euo pipefail
die() { echo "$*" >&2; exit 1; }
[[ $# -le 1 ]] || die "Uso: bash macos/install.sh [vodka-win64.zip]"
base="$HOME/Library/Application Support/vodka-m5"
dest="$base/v0.8.1"
mkdir -p "$base"
[[ ! -e $dest && ! -L $dest ]] || die "Ya existe $dest. No se reemplazó."
tmp=$(mktemp -d "$base/.install.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
if [[ $# == 1 ]]; then
    cp "$1" "$tmp/package.zip"
else
    curl -q -fSL --retry 2 --proto '=https' --proto-redir '=https' \
        https://github.com/skuza-oss/vodka/releases/download/v0.8.1/vodka-win64.zip -o "$tmp/package.zip"
fi
cd "$tmp"
echo 'e12bd35aa927ef22825e6ae130b85f83de66baf06bf6e869c755f0d3662de040  package.zip' | shasum -a 256 -c -
unzip -q package.zip -d runtime
[[ -s runtime/vodka.exe && -s runtime/vodka-launcher.exe ]] || die "Paquete incompleto."
files=(runtime/shader-replace/*.dxil)
[[ ${#files[@]} == 96 ]] || die "Faltan shaders de v0.8.1."
mv runtime "$dest"
echo "VODKA instalado en $dest"
