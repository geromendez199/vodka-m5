# Safari Lab v2

[Abrir la prueba privada](https://vodka-safari-lab-m5.dazzlingapex16.chatgpt.site). Para alojar otra copia, serví index.html y lab.js por HTTPS.

Elegí manualmente el estado de bajo consumo del iPhone. Este selector solo etiqueta el informe. Para comparar, repetí el mismo modo con bajo consumo activado y desactivado en iOS. Mantené la pestaña visible y evitá cambiar la temperatura, el brillo o la orientación.

* **Resoluciones** mide tres segundos de referencia sin dibujo y seis segundos por etapa a 360p, 540p, 720p y 1080p.
* **Estabilidad** mide la misma referencia y luego un minuto a 720p con seis tramos de diez segundos y un resultado global.

La referencia mide requestAnimationFrame. WebGPU permite dos envíos pendientes y espera la cola al cambiar de resolución. Los FPS reflejan envíos por segundo, sin confirmar presentación física. P95 usa el percentil 95 de los intervalos entre callbacks. Los tiempos de preparación quedan fuera de la duración nominal. Canvas 2D usa otra escena si falla la inicialización. Compará solo resultados del mismo motor y versión.

La prueba de WebAssembly cronometra un millón de llamadas desde JS a una suma. Otra prueba amplía una memoria hasta 32 MiB y comprueba un byte cada 4096 bytes. No mide la RAM disponible. La prueba de almacenamiento crea un archivo temporal en OPFS y lo elimina. La lectura manual opcional usa hasta 64 bytes. El informe se comparte solo a pedido y no incluye el archivo.

Este prototipo no ejecuta títulos de Xbox. Usá `node safari/test.cjs` para verificar los cálculos y el flujo de renderizado con tiempos y GPU simulados. El shader y el rendimiento requieren validación en hardware.
