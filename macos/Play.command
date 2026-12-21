#!/bin/bash
set -eu
cd "$(dirname "$0")"
bash check.sh
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
bin=${VODKA_BIN:-$HOME/Library/Application Support/vodka-m5/v0.8.1}
if [[ ! -f $bin/vodka.exe && -z ${VODKA_BIN:-} && ! -f ../vodka.exe ]]; then
    bash install.sh
fi
if [[ -z ${GPTK_RUNNER:-} ]] && ! command -v gameportingtoolkit >/dev/null; then
    GPTK_RUNNER=$(osascript -e 'POSIX path of (choose file with prompt "Elegí el script gameportingtoolkit de Apple")')
    export GPTK_RUNNER
fi
if [[ ! -d ${GPTK_PREFIX:-$HOME/vodka-gptk}/drive_c ]]; then
    GPTK_PREFIX=$(osascript -e 'POSIX path of (choose folder with prompt "Elegí el prefijo Wine que contiene drive_c")')
    export GPTK_PREFIX
fi
bash run.sh --config
if [[ ${1:-} == --diagnose ]]; then
    exec bash run.sh --probe
fi
game=$(osascript -e 'POSIX path of (choose folder with prompt "Elegí la carpeta del juego de Xbox Series")')
bash run.sh --dry-run "$game"
choice=$(osascript -e 'button returned of (display dialog "Series S · 720p · límite de 60 FPS. La primera preparación de shaders puede demorar." buttons {"Cancelar", "Preparar y jugar", "Jugar"} default button "Preparar y jugar" cancel button "Cancelar")')
case "$choice" in
    "Preparar y jugar") bash run.sh --prepare "$game" ;;
    Jugar) ;;
    *) exit 1 ;;
esac
exec bash run.sh --play "$game"
