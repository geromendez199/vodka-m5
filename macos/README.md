# VODKA en Apple Silicon

Este método experimental usa el ejecutable de Windows con el entorno de evaluación de Apple. No incluye el juego, Rosetta ni el kit. No se ha confirmado el arranque en M5. Los 16 GB se comparten con macOS y la GPU.

## Antes de abrir el juego

1. Instalá Rosetta y las herramientas de línea de comandos de Xcode. El script de diagnóstico compila y ejecuta una prueba x86-64 de AVX2.
2. Seguí las instrucciones del [Game Porting Toolkit de Apple](https://developer.apple.com/games/game-porting-toolkit/) para tu versión de macOS. Necesitás Wine con D3DMetal, un prefijo inicializado y separado con Z: apuntando a / y el script gameportingtoolkit que acepta prefijo, ejecutable y argumentos. Si tu kit no trae ese script, hace falta un adaptador compatible. Wine sin D3DMetal no basta para este procedimiento.
3. Usá tu propia copia compatible de Xbox Series. Podés seleccionar la carpeta que contiene estos archivos o su padre si se llama game.

```text
game_scarlett_master.exe
appdata0.rpf
data/ttdb/graphics/ttdb_graphics.ttpf
```

El control de cabecera y archivos detecta algunos errores de instalación. No identifica la versión ni garantiza la integridad del juego.

## Abrir desde Finder

Hacé doble clic en **macos/Play.command** o ejecutá `bash macos/Play.command` desde la raíz. Si falta VODKA, descarga el ZIP oficial v0.8.1, comprueba su SHA-256 y lo extrae en `~/Library/Application Support/vodka-m5/v0.8.1`. No reinstala sobre una carpeta existente. Seleccioná el script de Apple y el prefijo si los pide. Elegí el juego. Tras la prueba de carga, confirmá Jugar.

## Diagnóstico por etapas

Ejecutá cada paso por separado. Si ya instalaste el paquete, omití install.sh. También acepta como argumento la ruta al ZIP oficial descargado.

```bash
bash macos/check.sh
bash macos/install.sh
export GPTK_RUNNER="/usr/local/bin/gameportingtoolkit"
export GPTK_PREFIX="$HOME/vodka-gptk"
game="/Volumes/Disco/Juego"
bash macos/run.sh --config
bash macos/run.sh --dry-run "$game"
bash macos/run.sh --prepare "$game"
bash macos/run.sh --play "$game"
```

Ajustá las rutas. VODKA_BIN permite elegir otra carpeta con vodka.exe y shader-replace. El modo config inicia la CLI, dry-run carga el título sin ejecutarlo y prepare traduce shaders en modo rápido opcional. Solo play ejecuta la partida.

El launcher de Windows instala componentes que esta CLI no instala. D3DMetal debe proporcionar Direct3D 12, incluidas las funciones que usa VODKA. El soporte de Shader Model 6.6, las barreras mejoradas y la compilación de shaders siguen sin verificar. Si aparece un error de D3D12 o d3dcompiler_47.dll, conservá el primer mensaje y las versiones de macOS y GPTK. No copies DLL de sitios desconocidos.

## Medir el resultado

Se solicita Series S a 1280×720 con límite de 60 FPS, escalado propio del juego y generación de cuadros desactivada. Con F9 o Fn + F9 observá FPS y tiempo de cuadro. Tras un calentamiento, repetí el mismo recorrido de dos minutos al inicio y después de 15 minutos. Para 60 FPS hay unos 16,67 ms por cuadro. Anotá caídas, tirones, objetos ausentes y presión de memoria. Ocultá rutas personales al compartir registros.

Para probar los comandos con un sustituto de GPTK usá `bash macos/test.sh`.
