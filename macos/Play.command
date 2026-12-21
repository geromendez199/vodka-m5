#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
bash check.sh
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
game=$(osascript -e 'POSIX path of (choose folder with prompt "Elegí la carpeta del juego de Xbox Series")')
bash run.sh --dry-run "$game"
osascript -e 'display dialog "Terminó la prueba de carga. ¿Iniciar con Series S, 720p y límite de 60 FPS?" buttons {"Cancelar", "Jugar"} default button "Jugar" cancel button "Cancelar"'
exec bash run.sh --play "$game"
