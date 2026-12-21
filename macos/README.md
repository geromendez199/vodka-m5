# Prueba en MacBook Air M5 de 16 GB

Este lanzador usa la versión Windows x64 mediante el entorno de evaluación de Apple. El perfil solicita Series S, 1280×720, límite de 60 FPS, escalado propio del juego y generación de cuadros desactivada. No se ha comprobado que D3DMetal ofrezca todas las funciones de Direct3D 12 que requiere VODKA. Los 16 GB se comparten con macOS y la GPU.

1. Instalá Rosetta y las herramientas de línea de comandos de Xcode. Desde la raíz de este repositorio ejecutá `bash macos/check.sh`. Prueba una instrucción AVX2 bajo Rosetta. Si falla, detené la prueba.
2. Descargá el [Game Porting Toolkit de Apple](https://developer.apple.com/games/game-porting-toolkit/) y seguí las instrucciones del entorno de evaluación para tu versión de macOS. Necesitás Wine con D3DMetal, el script gameportingtoolkit que recibe prefijo, ejecutable y argumentos, y un prefijo Wine inicializado con Z: apuntando a /. Usá un prefijo separado para VODKA. Si tu versión del kit no incluye ese script, este lanzador requiere un adaptador equivalente.
3. Descargá vodka-win64.zip y SHA256SUMS.txt de [v0.8.1](https://github.com/skuza-oss/vodka/releases/tag/v0.8.1). Compará `shasum -a 256 ~/Downloads/vodka-win64.zip` con la suma publicada. Extraé el paquete completo fuera del repo.
4. Ajustá las rutas de ejemplo. Ejecutá cada paso por separado y detenete ante el primer error.

```bash
export GPTK_RUNNER="/usr/local/bin/gameportingtoolkit"
export GPTK_PREFIX="$HOME/vodka-gptk"
export VODKA_BIN="$HOME/Downloads/vodka-win64"
bash macos/run.sh --config
bash macos/run.sh --dry-run "/Volumes/Disco/Juego"
bash macos/run.sh --play "/Volumes/Disco/Juego"
```

El primer paso comprueba el arranque del ejecutable. El segundo carga tu copia del título y resuelve importaciones. Solo el tercero inicia la partida. Si falla, guardá el primer error y las versiones de macOS y del kit. Ocultá las rutas personales al compartir registros.

## Medición

Con F9 (o Fn + F9) revisá los FPS y el tiempo de cuadro. Tras un calentamiento, repetí el mismo recorrido de dos minutos al inicio y tras 15 minutos. Para 60 FPS hay unos 16,67 ms por cuadro. Anotá caídas, tirones, objetos ausentes y presión de memoria en Monitor de Actividad. Una media de 60 FPS por sí sola no demuestra estabilidad.

Para probar la construcción de comandos sin hardware ni juego usá `bash macos/test.sh`.
