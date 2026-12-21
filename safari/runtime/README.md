# Lab 13 · Texturas de VODKA

Abrí **Menú → Probar shaders de VODKA** en [Bahía Solar](https://vodka-safari-lab-m5.dazzlingapex16.chatgpt.site). La prueba reconstruye una imagen original de 512 × 256 desde bahia.bin. Podés alternar entre la disposición en memoria del nivel principal, la textura reconstruida y el resultado iluminado. No necesita archivos del juego. La compatibilidad se limita a los casos siguientes.

| Etapa | Implementación | Límite |
| --- | --- | --- |
| Texturas | El módulo original de VODKA convierte la disposición SW_64KB_S de RDNA2 en diez niveles RGBA8. La ciudad utiliza esos niveles en carteles con WebGL 2. | Solo texturas 2D de una capa, sin MSAA ni XOR. Hasta 1024 × 1024. No interpreta archivos del juego. |
| CPU | El traductor divide cada YMM de 256 bits en dos v128 de Wasm SIMD. El kernel de shade.s carga tres vectores, suma con saturación por byte, fija el alfa y guarda ocho píxeles. | Solo formas VEX de VMOVDQU con punteros RCX/RDX/R8/R9, VPAVGB, VPMINUB, VPMAXUB, VPSUBUSB, VPADDUSB, VPADDD, VPSUBD, VPAND, VPOR y VPXOR entre registros, VZEROUPPER final y RET. No hay saltos, excepciones ni CPU completa. |
| Memoria | Dos Web Workers con una memoria Wasm compartida cuando el sitio permite aislamiento entre orígenes. Cada uno escribe en un rango exclusivo. En otro caso transfieren lotes a memorias independientes. | 16 MiB por memoria como máximo. No emula hilos de Windows o Xbox. |
| Funciones de Xbox | Asignación y liberación por desplazamientos con alineación inspirada en XMemAllocDefault y XMemFreeDefault. La conducción libre usa el formato PadState de 28 bytes del repo para mandos estándar. | Funciones JavaScript, sin COM, tablas de importación nativas ni servicios de consola. |
| Gráficos | Subconjunto de comandos estilo D3D12 en JavaScript. Convierte descriptores de textura RGBA8, copias, estados y un dibujo de tres vértices a WebGPU. Comprueba 699.052 bytes recuperados. El nivel mayor recibe la luz AVX2. El efecto GFX10 se verifica en los diez niveles. | No intercepta llamadas nativas. Solo una textura de entrada y cuatro programas de color traducidos a WGSL. Sin DXIL, shaders del título, presentaciones ni equivalencia general de barreras. |

El inspector opcional lee un PE32+ x64 de hasta 64 MiB en memoria local y cuenta las importaciones normales. No resuelve importaciones, analiza importaciones diferidas ni ejecuta el archivo. No detecta cargas dinámicas. Los 387 símbolos en 34 bibliotecas corresponden al ejecutable portable oficial de VODKA v0.8.1, no al título. El número no implica que se necesiten todos para arrancar. La prueba de imagen y la conducción libre son rutas distintas.

## Reproducir las comprobaciones

Desde el [repositorio GitHub](https://github.com/geromendez199/vodka-m5/tree/main/safari/runtime), usá Rust 1.98.1 con el destino wasm32-unknown-unknown. En safari/runtime ejecutá `sh texture-build.sh`. Compila [texture.rs de larp-formats](../../crates/larp-formats/src/texture.rs) directamente en ambos destinos sin modificar su código. El programa nativo empaqueta la textura y Wasm la reconstruye. Las pruebas comparan siete dimensiones en siete disposiciones y rechazan corrupción y truncamiento de la imagen de referencia. Para verificar los artefactos existentes sin Rust ejecutá `node texture-test.mjs`. Con DAWN configurado también se verifican en WebGPU una textura de 37 × 23 y la imagen principal.

Las referencias comparan la implementación nativa con la web. No prueban que una consola produzca los mismos datos. La prueba gráfica usa WebGPU y la ciudad usa WebGL 2. Si no se descarga el módulo o la textura, la ciudad abre sin los carteles y lo indica en el menú.


Desde este directorio con Node 24, ejecutá `node test.mjs`. En Linux x86-64 con AVX2, binutils y un compilador C, ejecutá `sh native.sh` para ensamblar el kernel, cotejar sus bytes y comparar 10.000 casos de 32 bytes con Wasm. Para auditar el binario oficial indicá su ruta absoluta en CORE.

Para probar WebGPU en Node con Vulkan, instalá el paquete webgpu 0.4.0 en un directorio de pruebas externo y definí DAWN con la ruta absoluta de su index.js. Configurá el controlador Vulkan disponible en ese equipo. Ejecutá `node test.mjs` y `node bundled-test.mjs`. El segundo usa dos hilos de Node y adaptadores mínimos para Worker y DOM. No mide rendimiento de hardware del usuario.

Para reconstruir los tres archivos JS, instalá las dependencias de ../v3 con npm y ejecutá `sh build.sh`. Se requiere HTTPS para WebGPU en el navegador.

## Lab 06 · GFX10 y DXIL

El adaptador shader_host.rs enlaza los módulos gfx10, dxbc y dxil de larp-shader. En la prueba, elegí un efecto y pulsá Ejecutar. El enlace a la ciudad vuelve a preparar los carteles una vez con ese programa sin luz AVX2. Si WebGPU falla se mantienen los originales. WebGL 2 dibuja la ciudad.

El perfil usa v0 a v3 como canales RGBA8, hasta 16 registros, operaciones enteras VOP1/VOP2, salida MRT0 y fin de programa. Se comparan los resultados con funciones JavaScript independientes. El inspector DXBC solo lee metadatos de DXIL. No compila LLVM ni ejecuta código local.

Desde safari/runtime compilá con Rust 1.98.1 y ejecutá las pruebas. DAWN activa el cotejo gráfico. DXIL_DIR permite cotejar opcionalmente los encabezados con el ejecutable nativo.

```sh
rustc --edition 2024 --target wasm32-unknown-unknown --crate-type cdylib -C opt-level=s -C panic=abort -C strip=symbols shader_host.rs -o ../shader.wasm
rustc --edition 2024 -O shader_host.rs -o /tmp/vodka-shader
NATIVE_SHADER=/tmp/vodka-shader node shader-test.mjs
```

## Lab 07 · Texturas del dispositivo

En [la herramienta DDS](https://vodka-safari-lab-m5.dazzlingapex16.chatgpt.site/prueba.html#local) podés elegir un archivo o usar la muestra integrada. Se lee el nivel principal de una textura 2D BC1, BC3, RGBA8 o BGRA8 de hasta 2048 × 2048 y 32 MiB. No admite cubos ni matrices de texturas. Los efectos trabajan sobre canales codificados y mantienen el alfa. Guardar PNG usa el lienzo del navegador, que puede redondear colores semitransparentes.

La herramienta intenta WebGPU y comprueba los bytes con JavaScript. Si falla, usa CPU y muestra el motivo. Esta alternativa se limita al editor DDS. La prueba AVX2 y WebGPU conserva sus requisitos. Ejecutá node dds-test.mjs para verificar los cuatro formatos y el cálculo por CPU. Con DAWN también compara las cuatro salidas de WebGPU.

## Lab 08 · Comparación DDS

Elegí un efecto y seleccioná la mezcla al 50 % o la diferencia absoluta. La mezcla redondea hacia arriba. Ambas vistas conservan el alfa porque los efectos mantienen la transparencia original. Guardar PNG exporta la vista seleccionada.

compare.s aporta dos rutinas AVX2. Cada una procesa ocho píxeles por llamada y reutiliza una página Wasm de 64 KiB. El editor usa JavaScript si falta Wasm SIMD. Ejecutá `node compare-test.mjs` para comprobar los pares de bytes y los bloques parciales. En Linux x86-64 con AVX2, `sh native.sh` también compara el ensamblado y 10.000 vectores por rutina con la ejecución nativa.

## Lab 09 · Ejecución integrada

[Ejecutar el programa incluido](https://vodka-safari-lab-m5.dazzlingapex16.chatgpt.site/prueba.html#runtime). Para regenerar sus bytes usá `sh frame-build.sh` con GNU binutils x86-64. Ejecutá `node frame-test.mjs` y `sh native.sh`. La referencia nativa usa la misma rutina con funciones C de prueba y ABI Windows x64 en Linux. DAWN activa las comprobaciones WebGPU.

- frame.mjs interpreta formas de MOV, PUSH, POP, ADD, SUB, XOR, TEST, DEC, JE, JNE, JMP, CALL y RET. Modela ocho registros, ZF, pila separada y escrituras en una sola reserva. Se limita a 50.000 pasos y llamadas externas conocidas. No hay cargador PE general.
- XGameRuntimeInitialize y XGameRuntimeUninitialize mantienen un contador local. XMemAlloc y XMemFree delegan en el asignador web sin hooks. Los destinos CALL son direcciones del laboratorio, sin resolución de DLL. SubmitFrame copia una imagen antes de liberar la reserva. No implementa servicios de usuario, sistema, audio, red, almacenamiento ni las interfaces COM de Xbox.
- compute.mjs traduce una lista JavaScript con SetPipelineState, SetComputeRootDescriptorTable, Dispatch, ResourceBarrier y CopyBufferRegion a WebGPU. Solo acepta dos buffers de 32 KiB, un shader WGSL incluido y una distribución fija. La prueba no procesa llamadas binarias D3D12 ni compila DXIL. El código verifica los canales RGBA antes y después de la GPU.

## Lab 10 · Carga de PE64 y despacho indirecto

La prueba principal arranca desde el punto de entrada de frame-pe.mjs. Para reproducir la imagen con Python 3 y GNU binutils 2.44 ejecutá `python3 build-pe.py`. El generador usa la disposición de secciones del enlazador i386pep de Debian. Verificá el resultado con `node frame-test.mjs` y `sh native.sh`.

El cargador mapea secciones por RVA en una imagen de hasta 16 MiB. Resuelve nombres por DLL, escribe identificadores del intérprete en la IAT y valida CALL indirecto relativo a RIP. Solo admite el perfil del ejemplo. Faltan reubicaciones de direcciones absolutas, TLS, importaciones diferidas, excepciones y carga de DLL externas. Los archivos elegidos por el usuario se inspeccionan sin ejecutarlos. Una coincidencia de nombres no garantiza compatibilidad.

La ruta gráfica usa un registro DISPATCH de 12 bytes con ExecuteIndirect y compara su salida con Dispatch directo en las pruebas con DAWN. Sin búfer de conteo ni firmas múltiples. El shader de cómputo sigue escrito en WGSL. Los metadatos de DXIL se leen por separado.

## Lab 11 · DXIL textual a WGSL

La prueba PE64 usa dos variantes de frame.hlsl compiladas por Microsoft DXC 1.10.2611.19. Para regenerar las representaciones textuales usá `DXC=/ruta/a/dxc sh dxil-build.sh`. El navegador traduce la salida -Fc incluida a WGSL. No se distribuye el compilador. Ejecutá `node frame-test.mjs` con DAWN para comparar ambas variantes con referencias de CPU mediante Dispatch y ExecuteIndirect.

El perfil es cs_6_0, grupos 8 × 8 × 1, dos buffers u32 en t0 y u0 y una función lineal. Soporta createHandle, threadId, bufferLoad, extractvalue del canal cero, operaciones enteras y una escritura final. Rechaza instrucciones desconocidas. El inspector de archivos DXBC sigue leyendo solo metadatos. Falta decodificar bitcode LLVM binario y soportar control de flujo, texturas, otros formatos y etapas gráficas.

La imagen PE ahora importa ocho funciones. XMemAllocDefault y XMemFreeDefault usan el mismo asignador que las variantes sin hooks. XMemIsToolsMemAvailable devuelve cero según el perfil minorista del repositorio. El programa PE reserva y libera 64 bytes antes de generar el cuadro. La referencia nativa verifica el resultado de la imagen sin ese preámbulo. SubmitFrame pertenece al laboratorio.

## Lab 12 · Perfil binario y servicios locales

La prueba PE64 ahora consume dos contenedores DXBC con DXIL compilados por DXC. bitstream.mjs lee registros LLVM y binary.mjs traduce constantes y operaciones SSA a WGSL. Para limitar el perfil se exige la misma cabecera de módulo decodificada que en el ejemplo, incluidos tipos, versión del compilador, recursos y metadatos de grupos. Solo se admite una función lineal de cómputo. El inspector intenta traducir archivos externos compatibles sin enviarlos a la GPU. El renderizado de texturas usa IASetIndexBuffer y DrawIndexedInstanced para un triángulo de pantalla completa.

La entrada Ejecutar PE64 local interpreta al elegir un archivo. El inspector anterior sigue siendo de solo lectura. Límites de ejecución de 16 MiB para la imagen, 50.000 instrucciones y 128 llamadas. Admite retorno de EAX sin SubmitFrame y saltos JE/JNE cercanos. No implementa el entorno Win32 general, excepciones, TLS, DLL comerciales ni acceso nativo. Ejecutá `sh local-test.sh` para construir un segundo PE64 que retorna 42. La comprobación de la imagen de referencia conserva la comparación con la salida nativa.

El perfil Player utiliza los identificadores locales de xuser.rs. Cuatro adaptadores directos consultan XUserGetId, XUserGetLocalId, XUserGetIsGuest y XUserGetState con handle 1. Sin interfaces COM ni autenticación. El botón de audio entrega un bloque PCM16 mono a Web Audio. Guardar conserva un cuadro RGBA en localStorage por perfil. No son implementaciones de las ABI de XAudio2 ni XGameSave. Las descripciones de versiones anteriores reflejan las restricciones de cada entrega.

## Lab 13 · Windows, usuario local y cómputo encadenado

La prueba PE64 usa 15 importaciones de cuatro bibliotecas. El intérprete admite CALL y RET internos con retorno verificado, registros extendidos, lecturas del heap y más operaciones enteras. win.mjs implementa 13 adaptadores locales de kernel32 para memoria, reloj, identificadores virtuales y último error. El perfil Player permite buscar al usuario por ID global o local y duplicar su identificador. No conecta con cuentas de consola.

El traductor acepta las variantes de cómputo 6.0 y 6.6 generadas por dxil-build.sh, incluidos los operadores createHandleFromBinding y annotateHandle para el diseño de recursos de frame.hlsl. En el modo de dos pasos el primer destino UAV pasa a ser entrada SRV del segundo despacho. CopyResource copia el resultado a un búfer de lectura de igual tamaño. Las pruebas verifican 12 combinaciones de modelo, efecto y despacho con DAWN. Los identificadores del laboratorio son virtuales. No hay compatibilidad general con la ABI de Windows o D3D12.

Para reproducir la medición externa, ejecutá `node corpus.mjs /ruta/a/v0.8.1` con la distribución de Windows descomprimida. El script inspecciona los archivos sin ejecutarlos. En los dos ejecutables se reconocieron 11 nombres de importación por archivo. La imagen en memoria de ambos supera 16 MiB y requiere TLS. Faltan 376 importaciones en vodka.exe y 400 en vodka-launcher.exe. Se decodificaron registros CALL de 97 módulos LLVM. Ninguno de esos módulos coincide con el perfil traducible. La prueba externa no incluye archivos de juegos.

## Lab 14 · Histograma del corpus 0.8.1

Desde safari/runtime, con Node 24, el paquete webgpu 0.4.0 y un adaptador WebGPU disponible, ejecutá lo siguiente. DAWN puede apuntar al index.js absoluto del paquete si está instalado fuera del proyecto. La prueba comprueba el SHA-256 del binario antes de ejecutar el WGSL. Los archivos de la distribución quedan fuera del repo.

```sh
ROOT=/ruta/a/v0.8.1
DXIL="$ROOT/shader-replace/b1317a69b11072be.compute.dxil"
node histogram-test.mjs "$DXIL"
node corpus.mjs "$ROOT"
python histogram-browser.py "$DXIL" --executable /usr/bin/chromium
```

El último comando usa Playwright para Python. Para CI en Linux sin adaptador físico, la opción explícita `--swiftshader` habilita el adaptador de software de Chromium únicamente en el proceso de prueba. Sin adaptador la prueba falla. WebKit de Playwright no equivale a Safari físico. El inspector web solo muestra el WGSL. La verificación de ejecución se hace con los comandos anteriores.

### Perfil y criterio de aceptación

El lector resuelve metadatos de hilos, constantes y símbolos desde el bitcode. histogram.mjs traduce 17 bloques con 16 saltos, cinco PHI y dos sumas atómicas. Las PHI se copian en paralelo en cada arista entrante. Los cortes por sincronización suspenden cada hilo en el dispatcher y las cuatro barreras se ejecutan en un bucle uniforme. Se rechazan los saltos que mezclan fases incompatibles. El perfil admite las dos matrices compartidas de este programa y un grupo de 256 hilos. Se verifican límites antes de compilar y reservar memoria.

El binding 0 contiene tres vec4u de constantes. El 1 corresponde a t252, espacio 1. Los bindings 2 y 3 contienen la tabla de bases y el heap en palabras de 32 bits. Las vistas de float solo se copian o reinterpretan, por lo cual se conservan los bits originales. La prueba configura dos distribuciones de descriptores, hasta 65.536 elementos y un único grupo activo. No representa un heap D3D12 arbitrario.

Las siete entradas de orden unívoco producen 21.524 bytes para comparación directa. El caso vacío comprueba los centinelas. Para los 1.027 valores distintos con claves repetidas se comprueban el orden por byte superior y la igualdad de multiconjuntos. Los índices asignados por atomicAdd dentro del mismo grupo de claves dependen del orden de ejecución de los hilos. El grupo desactivado debe conservar todo el heap. corpus.mjs cuenta cada archivo DXIL y acredita el objetivo solo tras compilar, ejecutar y verificar la salida. El resultado con 0.8.1 fue 1/97.

### Candidatos identificados en Lab 14

La selección usa la longitud de la función desensamblada con DXC. Los prefijos identifican los archivos de shader-replace. Todos requieren adaptar el CFG y validar recursos, tipos, metadatos y datos de referencia propios.

| Prefijo | Grupo | Trabajo adicional observado |
| --- | --- | --- |
| a1bf26 | 256 | 54 saltos, 16 PHI, LDS de 640 palabras, siete barreras con modos 9 y 11, icmp slt, and, xor, mul y select |
| a25ed0 | 4×4×4 | threadIdInGroup, textureLoad/Store 3D, fadd, fsub, fmul, IsNaN, FMad y select |
| 07fb4c y d72397 | 16×16 | getDimensions, texturas, atomicrmw or, legacyF16ToF32, fdiv, uitofp, zext y FMad |
| 1aa247 | 64 | atomicBinOp en recursos, textureLoad, FMin/FMax, fcmp oeq, trunc, fptoui, IsNaN y FMad |
| eae349 | 1024 | rawBufferStore, waveActiveBit, waveAllOp, waveIsFirstLane, unaryBits, udiv y adaptación de grupos grandes |
| 0aa793 | 1024 | switch, 23 PHI, bufferLoad/Store i32, udiv, urem, conversión f16 en ambas direcciones y operaciones transcendentes |
| 32ed07 y 5f13c9 | 32 | allocateRayQuery, TraceRayInline, Proceed, StateScalar, waveGetLaneIndex, waveReadLaneFirst y rawBufferStore |

Lab 15 aborda los grupos de 1024 y las operaciones de onda de este lote.

## Lab 15 · Verificación de diez módulos

Desde `safari/runtime`, con Node 24 y la carpeta original de VODKA 0.8.1 disponible localmente, ejecutá el corpus completo y el lote de navegador.

```sh
npm install --no-save --package-lock=false webgpu@0.4.0
node corpus.mjs "/ruta/a/v0.8.1/shader-replace"
python3 batch-browser.py "/ruta/a/v0.8.1/shader-replace" --serve
```

Abrí la URL de loopback que imprime Python en Safari o Chrome en esa misma máquina. En Windows usá `py -3` en lugar de `python3`. Este modo usa la biblioteca estándar. Para automatizar Chromium con Playwright instalado, ejecutá `python3 batch-browser.py "$ROOT/shader-replace" --executable /usr/bin/chromium`. Agregá `--swiftshader` únicamente en pruebas por software.

Cada módulo del lote se identifica por SHA-256 antes del despacho. El contador requiere diagnósticos de compilación sin errores, creación del pipeline y comparación CPU contra lectura WebGPU. El navegador verifica solo esos diez archivos. Node recorre también el resto del corpus. Las consultas de rayos se informan como `unsupported-webgpu-feature`.

- `dxil-wgsl.mjs` emite un dispatcher por bloque y puntos de reanudación después de barreras o reducciones. Conserva los valores SSA entre fases y copia los PHI en paralelo. El perfil cubre operaciones concretas de estos módulos. La multiplicación de 64 bits se limita a la extracción de la mitad alta de un producto de dos u32.
- La tabla de descriptores contiene base en palabras o capa, desplazamiento en bytes, ancho y alto. La textura de lectura es un array 2D RGBA8. Las texturas de lectura y escritura 2D y 3D se representan linealmente en el heap. Se admite carga de texel de nivel cero sin filtrado.
- Los grupos de 1024 usan cuatro tandas de 256. Las reducciones de eae349 usan ondas lógicas de 32 con control uniforme dentro de cada onda. El bucle de 0aa793 guarda 16 KiB de memoria compartida en un buffer de almacenamiento exclusivo para un grupo. El corredor despacha un grupo por prueba.
- A los 21.524 bytes del histograma se suman 540.608 bytes de heaps completos, incluidos datos de entrada y centinelas. Las listas de 1aa247, d3c330 y ecbdc6 se ordenan por registros RGBA antes de comparar porque atomicAdd no fija el orden. Los dos últimos verifican proyecciones constantes en dos regiones y distintos desplazamientos del contador. Las pruebas cubren entradas deterministas, sin garantizar cada rama ni equivalencia general con el controlador D3D12.
