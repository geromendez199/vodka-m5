# Bahía Solar · Lab 08

[Texturas de VODKA, AVX2, memoria, mandos y WebGPU](runtime/README.md). El menú permite elegir entre la ciudad y la verificación de una imagen completa. El proyecto no ejecuta juegos comerciales.

## Conducción libre

Abrí el [sitio privado](https://vodka-safari-lab-m5.dazzlingapex16.chatgpt.site) y mirá el estado en Menú. En conducción libre, el cálculo de velocidad usa una pequeña rutina x86-64 original traducida a WebAssembly. Si falla la inicialización se conserva el cálculo en JavaScript. La vuelta automática utiliza una trayectoria fija y no evalúa la traducción.

**Menú → Comprobar formato local** lee como máximo 200 bytes de las cabeceras DOS, PE y opcional. Solo muestra el formato, la arquitectura y el número de secciones declarado. No carga código local en el traductor, no transmite archivos y no verifica autenticidad ni compatibilidad.

## Alcance de la traducción

El módulo v3/bridge.mjs ubica la entrada de la sección ejecutable de la imagen PE32+ incluida en guest.mjs. Traduce un bloque recto de hasta doce operaciones escalares SSE2 entre XMM0–7 (MOVSD, SQRTSD, ADDSD, SUBSD, MULSD y DIVSD) y un retorno. Solo representa la parte baja de cada registro y utiliza la aritmética f64 de WebAssembly. No modela excepciones, modos de redondeo ni el resto del estado de una CPU.

Para regenerar la imagen desde velocity.s ejecutá `sh build-guest.sh` con GNU binutils para x86-64 con soporte i386pep. Usá `node test.mjs` desde safari/v3 para verificar la traducción y la conducción. La aplicación solo usa el ejemplo incluido.

El [cargador original](../crates/larp-loader/src/lib.rs) necesita el cargador de Windows, TLS, importaciones y ejecución nativa. No hay implementación web de esas funciones aquí. La traducción AVX2 y los comandos inspirados en Direct3D 12 están limitados a la prueba de texturas. Se revisaron [ax](https://github.com/xarantolus/ax), [v86_64](https://github.com/portlandhodl/v86_64) y [vkd3d-proton](https://github.com/HansKristian-Work/vkd3d-proton). Los dos primeros ofrecen emulación de CPU y el último requiere Vulkan. No se incluyó código de esos proyectos.

# Safari Lab v3 · Bahía Solar

[Abrir el sitio privado](https://vodka-safari-lab-m5.dazzlingapex16.chatgpt.site). La ciudad y el vehículo son originales. Se ejecutan en WebGL 2 con Three.js. No se incluyen archivos de juegos comerciales.

- Mantené ▲ para acelerar o ▼ para frenar y retroceder. Combiná con las flechas laterales para girar. También podés usar WASD, flechas del teclado o un mando estándar con palanca izquierda y gatillos.
- En **Menú**, elegí el recorrido automático. Dura 60 segundos. El informe muestra las dimensiones del lienzo, FPS y P95 de los intervalos de animación. Compara el primer y el último cuarto de los cuadros. Cambiar de pestaña o redimensionar cancela la medición.
- La prueba de memoria amplía una memoria WebAssembly de 4 a 64 MiB por etapas. Verifica un byte por cada 4096. No estima toda la memoria disponible.
- La v2 sigue disponible desde el menú. Las escenas y los motores son distintos. Los FPS de una no predicen los de la otra ni los de un título comercial.

El código editable está en v3. Desde esa carpeta ejecutá `npm install`, `npm test` y `npm run build` para reconstruir el archivo city.js. Publicá la carpeta safari con HTTPS.

# Safari Lab v2

[Abrir la prueba privada](https://vodka-safari-lab-m5.dazzlingapex16.chatgpt.site). Para alojar otra copia, serví index.html y lab.js por HTTPS.

Elegí manualmente el estado de bajo consumo del iPhone. Este selector solo etiqueta el informe. Para comparar, repetí el mismo modo con bajo consumo activado y desactivado en iOS. Mantené la pestaña visible y evitá cambiar la temperatura, el brillo o la orientación.

* **Resoluciones** mide tres segundos de referencia sin dibujo y seis segundos por etapa a 360p, 540p, 720p y 1080p.
* **Estabilidad** mide la misma referencia y luego un minuto a 720p con seis tramos de diez segundos y un resultado global.

La referencia mide requestAnimationFrame. WebGPU permite dos envíos pendientes y espera la cola al cambiar de resolución. Los FPS reflejan envíos por segundo, sin confirmar presentación física. P95 usa el percentil 95 de los intervalos entre callbacks. Los tiempos de preparación quedan fuera de la duración nominal. Canvas 2D usa otra escena si falla la inicialización. Compará solo resultados del mismo motor y versión.

La prueba de WebAssembly cronometra un millón de llamadas desde JS a una suma. Otra prueba amplía una memoria hasta 32 MiB y comprueba un byte cada 4096 bytes. No mide la RAM disponible. La prueba de almacenamiento crea un archivo temporal en OPFS y lo elimina. La lectura manual opcional usa hasta 64 bytes. El informe se comparte solo a pedido y no incluye el archivo.

Este prototipo no ejecuta títulos de Xbox. Usá `node safari/test.cjs` para verificar los cálculos y el flujo de renderizado con tiempos y GPU simulados. El shader y el rendimiento requieren validación en hardware.
