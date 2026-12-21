#!/bin/bash
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export HOME="$tmp/home"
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
if [[ $3 == config ]]; then
    [[ $# == 3 ]]
    echo "data_dir    : test"
    exit 0
fi
if [[ ${EXPECT:-} == probe ]]; then
    [[ $3 == prepare-shaders && $4 == Z:*vodka-probe.* && $6 == fast && $8 == series-s && ${10} == 2 ]]
    [[ -z ${LARP_GAME_DIR:-} && -z ${LARP_WARP:-} ]]
    if [[ -z ${NO_HOST:-} ]]; then echo "host         wave32=true view_heap_limit=123 view_title_limit=123"; fi
    echo 'prepared     0/0 shaders (no shader containers found)'
    exit 0
fi
if [[ ${FINDER_TEST:-} == yes ]]; then
    case "$3" in
        prepare-shaders) EXPECT=fast ;;
        run) if [[ $# == 7 ]]; then EXPECT=play; else EXPECT=dry; fi ;;
    esac
    echo "$EXPECT" >> "$HOME/order"
fi
if [[ $EXPECT == fast || $EXPECT == balanced ]]; then
    [[ $# == 10 && $3 == prepare-shaders && $4 == "$LARP_GAME_DIR" && $5 == --prepare-mode && $6 == "$EXPECT" ]]
    [[ $7 == --console && $8 == series-s && $9 == --jobs && ${10} == 2 ]]
    echo "prepared     2/2 shaders (2 cached)"
    exit
fi
[[ $3 == run && $4 == Z:*'\my title\game\game_scarlett_master.exe' ]]
[[ $4 == "$LARP_GAME_DIR\game_scarlett_master.exe" && $5 == --console && $6 == series-s ]]
if [[ $EXPECT == play ]]; then
    [[ $# == 7 && $7 == --execute ]]
    echo 'INFO 59.8 fps, 16.7 ms/frame (2.0 ms preparing: test), 555 draws/frame; dropped per frame: 0 without a host pipeline (0 being made), 0 indirect executions'
else
    [[ $# == 6 ]]
    echo 'not executing (pass --execute to start the title)'
fi
MOCK
chmod +x "$GPTK_RUNNER"
bash run.sh --config
EXPECT=probe LARP_WARP=1 LARP_GAME_DIR=unused bash run.sh --probe
if EXPECT=probe NO_HOST=1 bash run.sh --probe; then exit 1; fi
if EXPECT=probe bash run.sh --prepare "$game"; then exit 1; fi
EXPECT=dry bash run.sh --dry-run "$tmp/my title"
EXPECT=play bash run.sh --play "$tmp/my title/game/game_scarlett_master.exe"
if bash run.sh --dry-run "$tmp/my title" --execute 2>/dev/null; then exit 1; fi
if bash run.sh --play "$tmp/missing.exe" 2>/dev/null; then exit 1; fi
if GPTK_PREFIX="$tmp" bash run.sh --config 2>/dev/null; then exit 1; fi
if GPTK_RUNNER="$tmp/missing" bash run.sh --config 2>/dev/null; then exit 1; fi

EXPECT=fast bash run.sh --prepare "$game"
EXPECT=balanced bash run.sh --balanced "$game"
for mode in --dry-run --prepare --balanced --play; do
    if GPTK_RUNNER=/usr/bin/true bash run.sh "$mode" "$game"; then exit 1; fi
done
printf '#!/bin/bash\nexit 42\n' > "$tmp/fail"
chmod +x "$tmp/fail"
status=0
GPTK_RUNNER="$tmp/fail" bash run.sh --play "$game" || status=$?
[[ $status == 42 ]]
# Exercise Finder orchestration in an isolated copy without invoking Apple UI.
mkdir -p "$tmp/app/macos" "$tmp/bin"
cp Play.command run.sh report.awk "$tmp/app/macos/"
echo 'exit 0' > "$tmp/app/macos/check.sh"
export TEST_GAME="$game"
cat > "$tmp/bin/osascript" <<'MOCK'
#!/bin/bash
case "$2" in
    *"choose folder"*) echo "$TEST_GAME" ;;
    *"display dialog"*) echo "Preparar y jugar" ;;
    *) exit 1 ;;
esac
MOCK
chmod +x "$tmp/bin/osascript"
sed 's|export PATH=|export PATH="$MOCK_BIN":|' Play.command > "$tmp/app/macos/Play.command"
FINDER_TEST=yes MOCK_BIN="$tmp/bin" bash "$tmp/app/macos/Play.command"
printf 'dry\nfast\nplay\n' | diff - "$HOME/order"
printf '%s\n' 'INFO 60.0 fps, 16.7 ms/frame (a), 50 draws/frame; dropped per frame: 2 without a host pipeline (1 being made), 0 indirect executions' \
    'INFO 42.3 fps, 23.6 ms/frame (a), 35 draws/frame; dropped per frame: 0 without a host pipeline (0 being made), 0 indirect executions' \
    'unrelated 100 fps' | LC_ALL=C awk -f report.awk > "$tmp/report"
grep -Fq '42.3 y 60.0' "$tmp/report"
grep -Fq '1 de 2. Muestras con descartes registrados: 1.' "$tmp/report"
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
