#!/bin/bash
# Optional Microsoft SDK compiler, same pinned member as linux/setup.sh.
set -euo pipefail
[[ $# -le 1 ]] || exit 2
root=$(cd "$(dirname "$0")/.." && pwd -P)
bin=${VODKA_BIN:-$HOME/Library/Application Support/vodka-m5/v0.8.1}
if [[ -z ${VODKA_BIN:-} && -f "$root/vodka.exe" ]]; then bin=$root; fi
dll="$bin/d3dcompiler_47.dll"
[[ -f "$bin/vodka.exe" ]] || { echo 'Instalá VODKA primero.' >&2; exit 1; }
[[ ! -e "$dll" && ! -L "$dll" ]] || { echo 'Ya existe el compilador. No se reemplazó.' >&2; exit 1; }
tmp=$(mktemp -d "$bin/.compiler.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
if [[ $# == 1 ]]; then
    cp "$1" "$tmp/sdk.cab"
else
    curl -q -fsSL --retry 2 --proto '=https' --proto-redir '=https' -o "$tmp/sdk.cab" \
        https://download.microsoft.com/download/38ab8f6d-3676-4860-ae84-3361308b9d7f/KIT_BUNDLE_WINDOWSSDK_MEDIACREATION/Installers/61d57a7a82309cd161a854a6f4619e52.cab
fi
(
    cd "$tmp"
    echo 'd951f1eefc051643ed28a0ba8bee804097bb9d6e7ee309d5c1be04f8272c0486  sdk.cab' | shasum -a 256 -c -
    member=fil3585cb2ea5db13cc0838f8d06b5c9679
    if command -v cabextract >/dev/null; then
        cabextract -q -p -F "$member" sdk.cab > compiler.dll
    else
        tar -xOf sdk.cab "$member" > compiler.dll || { echo 'Instalá cabextract e intentá de nuevo.' >&2; exit 1; }
    fi
    echo '3e56c1a0867aa04cbca948b3664fcac5d51275865cd044a45a3fd6ce636ee914  compiler.dll' | shasum -a 256 -c -
)
ln "$tmp/compiler.dll" "$dll"
echo 'Compilador de Microsoft verificado e instalado.'
