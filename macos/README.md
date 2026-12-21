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

## Diagnóstico sin archivos del juego

Después de los pasos 1 y 2, abrí **macos/Diagnose.command** o ejecutá `bash macos/Diagnose.command`. El asistente usa la misma instalación y selección del entorno que Play. No pide la carpeta del juego. Si ya configuraste las rutas y el paquete, podés ejecutar directamente `bash macos/run.sh --probe`.

La prueba inicia la preparación rápida de Series S en una carpeta temporal vacía. VODKA v0.8.1 consulta el dispositivo antes de buscar archivos. Solo en esta prueba se espera que informe los límites del dispositivo y después cero shaders. Esto no prueba que pueda compilar shaders del título, presentar imágenes ni alcanzar 60 FPS.

### Si falta el compilador

El ejecutable de Windows importa d3dcompiler_47.dll. Si Wine no ofrece una versión funcional, revisá la licencia del [Windows SDK de Microsoft](https://developer.microsoft.com/windows/downloads/windows-sdk/) para tu uso. Si corresponde, ejecutá `bash macos/compiler.sh` desde la raíz después de instalar VODKA. Descarga el archivo de Microsoft, verifica el archivo y la DLL con los hashes del instalador Linux original y coloca la DLL junto a vodka.exe sin reemplazar archivos existentes. Si tar no admite CAB, instalá cabextract y repetí el paso. Después volvé a abrir Diagnose.command. El lanzador solicita la DLL nativa cuando coincide con la suma esperada.

## Abrir desde Finder

Hacé doble clic en **macos/Play.command** o ejecutá `bash macos/Play.command` desde la raíz. Si falta VODKA, descarga el ZIP oficial v0.8.1, comprueba su SHA-256 y lo extrae en `~/Library/Application Support/vodka-m5/v0.8.1`. No reinstala sobre una carpeta existente. Seleccioná el script de Apple y el prefijo si los pide. Elegí el juego. Tras la prueba de carga, elegí **Preparar y jugar** la primera vez. Para reutilizar la caché elegí **Jugar**.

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

Ajustá las rutas. VODKA_BIN permite elegir otra carpeta con vodka.exe y shader-replace. El modo config inicia la CLI, dry-run carga el título sin ejecutarlo y prepare traduce shaders en modo rápido opcional. Solo play ejecuta la partida. Ambos modos de preparación usan Series S y dos trabajadores para limitar la concurrencia. El modo rápido consulta el dispositivo y traduce shaders. Para validar además pipelines de cómputo y gráficos usados anteriormente, ejecutá `bash macos/run.sh --balanced "$game"`. La validación puede recurrir a WARP y no acredita el rendimiento de la GPU física.

El launcher de Windows instala componentes que esta CLI no instala. D3DMetal debe proporcionar Direct3D 12, incluidas las funciones que usa VODKA. El soporte de Shader Model 6.6, las barreras mejoradas y la compilación de shaders siguen sin verificar. Si aparece un error de D3D12 o d3dcompiler_47.dll, conservá el primer mensaje y las versiones de macOS y GPTK. No copies DLL de sitios desconocidos.

## Medir el resultado

Se solicita Series S a 1280×720 con límite de 60 FPS, escalado propio del juego y generación de cuadros desactivada. Con F9 o Fn + F9 observá FPS y tiempo de cuadro. Tras un calentamiento, repetí el mismo recorrido de dos minutos al inicio y después de 15 minutos. Para 60 FPS hay unos 16,67 ms por cuadro. Anotá caídas, tirones, objetos ausentes y presión de memoria. Ocultá rutas personales al compartir registros.

Para probar los comandos con un sustituto de GPTK usá `bash macos/test.sh`.

## Registros de una prueba real

Cada invocación crea una carpeta privada en `~/Library/Logs/vodka-m5/`. La terminal muestra la ruta. El script de Apple debe reenviar los argumentos, la salida estándar y el código de salida de VODKA. Si silencia la salida, el lanzador no puede confirmar los pasos.

- `console.log` recoge el texto de la terminal y `exit-code` el estado del proceso o de la captura. Un cero sin la respuesta esperada puede fallar la validación.
- `runtime.log` aparece si el motor pudo iniciar el registro. Estos archivos pueden contener rutas personales.
- `resumen.txt` contiene solo métricas de la partida. VODKA publica periódicamente una ventana de tiempos, aproximadamente cada cinco segundos. El mínimo y el máximo corresponden a esas muestras. No son los extremos de todos los cuadros. Un resumen vacío significa que faltan mediciones.

Para repetir la prueba, comprobá modelo, chip y memoria al inicio. Compará el mismo recorrido con la misma versión del kit. Revisá la imagen por separado. No se envía información automáticamente.
