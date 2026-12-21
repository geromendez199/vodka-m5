#!/bin/bash
# Compatible with the Bash 3.2 shipped by macOS.
set -eu
die() { echo "$*" >&2; exit 2; }
usage='Usage: bash macos/run.sh --config | --dry-run GAME | --prepare GAME | --play GAME'
case ${1:-} in
    --config) [ "$#" = 1 ] || die "$usage" ;;
    --dry-run|--prepare|--play) [ "$#" = 2 ] || die "$usage" ;;
    *) die "$usage" ;;
esac

runner=${GPTK_RUNNER:-$(command -v gameportingtoolkit || true)}
prefix=${GPTK_PREFIX:-$HOME/vodka-gptk}
[[ $runner == /* && -x $runner && -f $runner ]] || die "Set GPTK_RUNNER to the absolute path of Apple's gameportingtoolkit script."
[[ $prefix == /* && -d "$prefix/drive_c" && -d "$prefix/dosdevices/z:" && "$prefix/dosdevices/z:" -ef / ]] ||
    die "Set GPTK_PREFIX to an initialized Wine prefix with Z: mapped to /."
root=$(cd "$(dirname "$0")/.." && pwd -P)
bin=${VODKA_BIN:-$HOME/Library/Application Support/vodka-m5/v0.8.1}
if [[ -z ${VODKA_BIN:-} && -f "$root/vodka.exe" ]]; then bin=$root; fi
[ -f "$bin/vodka.exe" ] || die "Set VODKA_BIN to the extracted folder containing vodka.exe."
for shader in "$bin"/shader-replace/*.dxil; do
    [[ -s $shader ]] || die "Faltan shaders compilados. Ejecutá bash macos/install.sh."
done
bin=$(cd -- "$bin" && pwd -P)

# Standard Wine prefixes map Z: to the host filesystem.
winpath() { printf 'Z:%s' "${1//\//\\}"; }
export LARP_SHADER_REPLACE="$(winpath "$bin/shader-replace")"
export LARP_FRAME_RATE=60
export LARP_RESOLUTION=1280x720
export LARP_UPSCALER=off
export LARP_FRAME_GENERATION=off
args=(config)
if [ "$1" != --config ]; then
    game=$2
    if [ -d "$game" ]; then
        [ -f "$game/game_scarlett_master.exe" ] || game="$game/game"
        game="$game/game_scarlett_master.exe"
    fi
    [ -f "$game" ] && [ -r "$game" ] || die "Cannot read the game executable."
    [[ ${game##*/} == game_scarlett_master.exe ]] || die "Seleccioná game_scarlett_master.exe de Xbox Series."
    [[ $(wc -c < "$game") -ge 64 && $(head -c 2 "$game") == MZ ]] || die "Cabecera del ejecutable inválida."
    dir=$(cd -- "$(dirname -- "$game")" && pwd -P)
    for file in appdata0.rpf data/ttdb/graphics/ttdb_graphics.ttpf; do
        [[ -f "$dir/$file" && -r "$dir/$file" && -s "$dir/$file" ]] || die "Falta o está vacío: $file"
    done
    export LARP_GAME_DIR="$(winpath "$dir")"
    args=(run "$(winpath "$dir/${game##*/}")" --console series-s)
    if [[ $1 == --prepare ]]; then args=(prepare-shaders "$LARP_GAME_DIR" --prepare-mode fast); fi
    if [ "$1" = --play ]; then args+=(--execute); fi
fi
cd "$bin"
exec "$runner" "$prefix" "$(winpath "$bin/vodka.exe")" "${args[@]}"
