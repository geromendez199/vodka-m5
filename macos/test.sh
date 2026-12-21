#!/bin/bash
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export VODKA_BIN="$tmp/portable build" GPTK_RUNNER="$tmp/mock wine" GPTK_PREFIX="$tmp/Test Prefix"
mkdir -p "$GPTK_PREFIX/drive_c" "$GPTK_PREFIX/dosdevices"
ln -s / "$GPTK_PREFIX/dosdevices/z:"
mkdir -p "$VODKA_BIN/shader-replace" "$tmp/my title/game"
touch "$VODKA_BIN/vodka.exe"
echo shader > "$VODKA_BIN/shader-replace/test.dxil"
game="$tmp/my title/game"
mkdir -p "$game/data/ttdb/graphics"
printf 'MZ%062d' 0 > "$game/game_scarlett_master.exe"
echo fixture > "$game/appdata0.rpf"
echo fixture > "$game/data/ttdb/graphics/ttdb_graphics.ttpf"
cat > "$GPTK_RUNNER" <<'MOCK'
#!/bin/bash
set -eu
[[ $1 == "$GPTK_PREFIX" && $2 == *'\portable build\vodka.exe' ]]
[[ $LARP_SHADER_REPLACE == *'\portable build\shader-replace' && $LARP_FRAME_RATE == 60 && $LARP_RESOLUTION == 1280x720 && $LARP_UPSCALER == off && $LARP_FRAME_GENERATION == off ]]
if [[ $3 == config ]]; then [[ $# == 3 ]]; exit; fi
if [[ $EXPECT == prepare ]]; then
    [[ $# == 6 && $3 == prepare-shaders && $4 == "$LARP_GAME_DIR" && $5 == --prepare-mode && $6 == fast ]]
    exit
fi
[[ $3 == run && $4 == Z:*'\my title\game\game_scarlett_master.exe' ]]
[[ $4 == "$LARP_GAME_DIR\game_scarlett_master.exe" && $5 == --console && $6 == series-s ]]
if [[ $EXPECT == play ]]; then [[ $# == 7 && $7 == --execute ]]; else [[ $# == 6 ]]; fi
MOCK
chmod +x "$GPTK_RUNNER"
bash run.sh --config
EXPECT=dry bash run.sh --dry-run "$tmp/my title"
EXPECT=play bash run.sh --play "$tmp/my title/game/game_scarlett_master.exe"
if bash run.sh --dry-run "$tmp/my title" --execute 2>/dev/null; then exit 1; fi
if bash run.sh --play "$tmp/missing.exe" 2>/dev/null; then exit 1; fi
if GPTK_PREFIX="$tmp" bash run.sh --config 2>/dev/null; then exit 1; fi
if GPTK_RUNNER="$tmp/missing" bash run.sh --config 2>/dev/null; then exit 1; fi

EXPECT=prepare bash run.sh --prepare "$game"
reject() {
    if EXPECT=play bash run.sh --play "$1" 2>"$tmp/error"; then exit 1; fi
    grep -Fq "$2" "$tmp/error"
}
cp "$game/game_scarlett_master.exe" "$game/other.exe"
reject "$game/other.exe" game_scarlett_master.exe
mv "$game/appdata0.rpf" "$tmp/"
reject "$game" appdata0.rpf
mv "$tmp/appdata0.rpf" "$game/"
: > "$game/data/ttdb/graphics/ttdb_graphics.ttpf"
reject "$game" ttdb_graphics.ttpf
echo MZ > "$game/game_scarlett_master.exe"
reject "$game" Cabecera
