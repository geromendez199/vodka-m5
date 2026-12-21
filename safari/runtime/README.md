# Lab 04 · Prueba vectorial y gráfica

Abrí **Menú → Prueba AVX2 → WebGPU** en [Bahía Solar](https://vodka-safari-lab-m5.dazzlingapex16.chatgpt.site). La prueba genera una imagen original de 512 × 256. No necesita archivos del juego. La compatibilidad se limita a los casos siguientes.

| Etapa | Implementación | Límite |
| --- | --- | --- |
| CPU | El traductor divide cada YMM de 256 bits en dos v128 de Wasm SIMD. El kernel de shade.s carga tres vectores, suma con saturación por byte, fija el alfa y guarda ocho píxeles. | Solo formas VEX de VMOVDQU con punteros RCX/RDX/R8/R9, VPADDUSB, VPADDD, VPSUBD, VPAND, VPOR y VPXOR entre registros, VZEROUPPER final y RET. No hay saltos, excepciones ni CPU completa. |
| Memoria | Dos Web Workers con una memoria Wasm compartida cuando el sitio permite aislamiento entre orígenes. Cada uno escribe en un rango exclusivo. En otro caso transfieren lotes a memorias independientes. | 16 MiB por memoria como máximo. No emula hilos de Windows o Xbox. |
| Funciones de Xbox | Asignación y liberación por desplazamientos con alineación inspirada en XMemAllocDefault y XMemFreeDefault. La conducción libre usa el formato PadState de 28 bytes del repo para mandos estándar. | Funciones JavaScript, sin COM, tablas de importación nativas ni servicios de consola. |
| Gráficos | Subconjunto de comandos estilo D3D12 en JavaScript. Convierte descriptores de textura RGBA8, copias, estados y un dibujo de tres vértices a WebGPU. Comprueba los 524.288 bytes recuperados contra una referencia independiente. | No intercepta llamadas nativas. Solo una textura de entrada y un shader WGSL propio. Sin DXIL, shaders del título, presentaciones ni equivalencia general de barreras. |

El inspector opcional lee un PE32+ x64 de hasta 64 MiB en memoria local y cuenta las importaciones normales. No resuelve importaciones, analiza importaciones diferidas ni ejecuta el archivo. No detecta cargas dinámicas. Los 387 símbolos en 34 bibliotecas corresponden al ejecutable portable oficial de VODKA v0.8.1, no al título. El número no implica que se necesiten todos para arrancar. La prueba de imagen y la conducción libre son rutas distintas.

## Reproducir las comprobaciones

Desde este directorio con Node 24, ejecutá `node test.mjs`. En Linux x86-64 con AVX2, binutils y un compilador C, ejecutá `sh native.sh` para ensamblar el kernel, cotejar sus bytes y comparar 10.000 casos de 32 bytes con Wasm. Para auditar el binario oficial indicá su ruta absoluta en CORE.

Para probar WebGPU en Node con Vulkan, instalá el paquete webgpu 0.4.0 en un directorio de pruebas externo y definí DAWN con la ruta absoluta de su index.js. Configurá el controlador Vulkan disponible en ese equipo. Ejecutá `node test.mjs` y `node bundled-test.mjs`. El segundo usa dos hilos de Node y adaptadores mínimos para Worker y DOM. No mide rendimiento de hardware del usuario.

Para reconstruir los tres archivos JS, instalá las dependencias de ../v3 con npm y ejecutá `sh build.sh`. Se requiere HTTPS para WebGPU en el navegador.
