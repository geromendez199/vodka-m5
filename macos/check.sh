#!/bin/bash
set -eu
[[ $(uname -s) == Darwin ]] || { echo "Ejecutá esta prueba en macOS." >&2; exit 1; }
sw_vers
printf 'Modelo: %s\n' "$(sysctl -n hw.model)"
printf 'Chip: %s\n' "$(sysctl -n machdep.cpu.brand_string)"
printf 'Memoria en bytes: %s\n' "$(sysctl -n hw.memsize)"
if ! /usr/bin/arch -x86_64 /usr/bin/true; then
    echo "No se puede ejecutar x86-64. Comprobá Rosetta antes de continuar." >&2
    exit 1
fi
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
xcrun clang -arch x86_64 -mavx2 "$(dirname "$0")/avx2.c" -o "$tmp/probe"
if ! /usr/bin/arch -x86_64 "$tmp/probe"; then
    echo "Falló la ejecución x86-64 con AVX2. Revisá Rosetta." >&2
    exit 1
fi
echo "AVX2 funciona. Falta comprobar Direct3D 12 dentro de VODKA."
