#!/bin/bash
# Compatible with the Bash 3.2 shipped by macOS.
set -eu
die() { echo "$*" >&2; exit 2; }
usage='Usage: bash macos/run.sh --config | --probe | --dry-run GAME | --prepare GAME | --balanced GAME | --play GAME'
case ${1:-} in
    --config|--probe) [ "$#" = 1 ] || die "$usage" ;;
    --dry-run|--prepare|--balanced|--play) [ "$#" = 2 ] || die "$usage" ;;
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
if [[ $1 == --probe ]]; then
    # Fast calls prepare_host_for_cache before scanning input, without WARP.
    unset LARP_WARP LARP_GAME_DIR
    probe=$(mktemp -d "${TMPDIR:-/tmp}/vodka-probe.XXXXXXXX")
    trap 'rmdir "$probe" || true' EXIT
    args=(prepare-shaders "$(winpath "$probe")" --prepare-mode fast --console series-s --jobs 2)
elif [ "$1" != --config ]; then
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
    if [[ $1 == --prepare || $1 == --balanced ]]; then
        mode=fast
        if [[ $1 == --balanced ]]; then mode=balanced; fi
        args=(prepare-shaders "$LARP_GAME_DIR" --prepare-mode "$mode" --console series-s --jobs 2)
    fi
    if [ "$1" = --play ]; then args+=(--execute); fi
fi
# Keep each invocation separate so stale output cannot pass a later check.
umask 077
logs="$HOME/Library/Logs/vodka-m5"
mkdir -p "$logs"
session=$(mktemp -d "$logs/${1#--}.XXXXXXXX")
echo "Registro local: $session"
export LARP_LOG_FILE="$(winpath "$session/runtime.log")"
export LARP_LOG=info
if [[ -f "$bin/d3dcompiler_47.dll" ]]; then
    hash=$(shasum -a 256 < "$bin/d3dcompiler_47.dll")
    if [[ ${hash%% *} == 3e56c1a0867aa04cbca948b3664fcac5d51275865cd044a45a3fd6ce636ee914 ]]; then
        export WINEDLLOVERRIDES="${WINEDLLOVERRIDES:+$WINEDLLOVERRIDES;}d3dcompiler_47=n"
    fi
fi
cd "$bin"
set -o pipefail
status=0
"$runner" "$prefix" "$(winpath "$bin/vodka.exe")" "${args[@]}" 2>&1 | tee "$session/console.log" || status=$?
echo "$status" > "$session/exit-code"
if [[ $1 == --play ]]; then
    if [[ -s $session/runtime.log ]]; then
        source_log="$session/runtime.log"
    else
        source_log="$session/console.log"
    fi
    LC_ALL=C awk -f "$root/macos/report.awk" "$source_log" | tee "$session/resumen.txt"
fi
if ((status != 0)); then
    echo "Falló $1 (código $status). Revisá $session/console.log" >&2
    exit "$status"
fi
case $1 in
    --probe)
        grep -Eq '^host[[:space:]]+wave32=(true|false) view_heap_limit=[0-9]+ view_title_limit=[0-9]+' "$session/console.log" ||
            die "No se confirmó el dispositivo gráfico. Revisá D3DMetal y el registro."
        grep -Eq '^prepared[[:space:]]+0/0 shaders' "$session/console.log" ||
            die "No se confirmó la prueba con carpeta vacía."
        echo "VODKA inicializó el dispositivo para preparar shaders. No se probó el juego."
        exit 0 ;;
    --config)
        if grep -q '^POLICY VIOLATION:' "$session/console.log"; then
            die "Elegí directorios de datos y caché fuera del repositorio."
        fi
        marker='^data_dir[[:space:]]*:' ;;
    --dry-run) marker='^not executing [(]pass --execute to start the title[)]' ;;
    --prepare|--balanced) marker='^prepared[[:space:]]+[1-9][0-9]*/[1-9][0-9]* shaders' ;;
    --play)
        [[ -s $session/resumen.txt ]] || die "No se registraron mediciones de FPS. No se pudo confirmar el renderizado."
        exit 0 ;;
esac
grep -Eq "$marker" "$session/console.log" || die "No se confirmó $1. Revisá el registro y que GPTK reenvíe la salida de VODKA."
