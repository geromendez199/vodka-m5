#!/bin/bash
# Compatible with the Bash 3.2 shipped by macOS.
set -eu
die() { echo "$*" >&2; exit 2; }
usage='Usage: bash macos/run.sh --config | --dry-run GAME | --play GAME'
case ${1:-} in
    --config) [ "$#" = 1 ] || die "$usage" ;;
    --dry-run|--play) [ "$#" = 2 ] || die "$usage" ;;
    *) die "$usage" ;;
esac

runner=${GPTK_RUNNER:-$(command -v gameportingtoolkit || true)}
prefix=${GPTK_PREFIX:-$HOME/vodka-gptk}
[[ $runner == /* && -x $runner && -f $runner ]] || die "Set GPTK_RUNNER to the absolute path of Apple's gameportingtoolkit script."
[[ $prefix == /* && -d "$prefix/drive_c" && -d "$prefix/dosdevices/z:" && "$prefix/dosdevices/z:" -ef / ]] ||
    die "Set GPTK_PREFIX to an initialized Wine prefix with Z: mapped to /."
root=$(cd "$(dirname "$0")/.." && pwd -P)
bin=${VODKA_BIN:-$root}
[ -f "$bin/vodka.exe" ] || die "Set VODKA_BIN to the extracted folder containing vodka.exe."
[ -d "$bin/shader-replace" ] || die "Missing shader-replace beside vodka.exe."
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
    case "$game" in *.[eE][xX][eE]) ;; *) die "Expected an .exe file." ;; esac
    dir=$(cd -- "$(dirname -- "$game")" && pwd -P)
    export LARP_GAME_DIR="$(winpath "$dir")"
    args=(run "$(winpath "$dir/${game##*/}")" --console series-s)
    if [ "$1" = --play ]; then args+=(--execute); fi
fi
cd "$bin"
exec "$runner" "$prefix" "$(winpath "$bin/vodka.exe")" "${args[@]}"
