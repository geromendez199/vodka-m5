# Lab 16 · Diagnóstico verificado

El corpus de 97 módulos contiene 64 con ray queries y 33 sin ellas. Los diez ya acreditados mantienen 562.132 bytes de coincidencia GPU/CPU. La emisión de WGSL por sí sola no acredita un módulo.

| Shader | SHA-256 | Bloqueador observado |
| --- | --- | --- |
| `0908c3a85098c08c.compute.dxil` | `8c2fe4dac7ff3d25ea021ff9180e9f3995ee96ece42853d78d69cee33deb16f6` | DXIL CFG: invalid operands |
| `136986812880cead.compute.dxil` | `8f2e21a8c094e5fb2a80f25f538eded5e589eb4e798fa453226d5fcac74d69dd` | DXIL CFG: invalid operands |
| `191ecaed66eea3b1.compute.dxil` | `652504ef701942416cff57600051c4ef5a1f6b7844e6e943c99dee7b275dc9e0` | Bitcode fuera del perfil |
| `1f1fbd86759b3da2.compute.dxil` | `a2ac4f6301fcc7590c01706e127de36e83e2cbe91638c5fa0552542bca62bef4` | Bitcode fuera del perfil |
| `2561af9577c47289.compute.dxil` | `e23b8ceb1be7337e717ebf50f3f2eb07f9244efb3b44743f1d5f82c56124b25d` | DXIL CFG: module size or entry |
| `2dc364df5d3278b8.compute.dxil` | `41ca24a4450a9e602bbeabce12f5b5dd28d81c319059088c034a645949d6b098` | DXIL CFG: invalid operands |
| `34fb51b8a0312e82.compute.dxil` | `8b5727a4db0e9b16fe21ac8071394ebedeb535be5e9c587fd88509c0c946bfd8` | DXIL CFG: invalid operands |
| `6871d6e4b3ac9a10.compute.dxil` | `f8413fd5efafc3055aba1c6f06e315f3e8ec3d240523239729d18e6cb66129f8` | DXIL CFG: module size or entry |
| `6f225b641c5b0708.compute.dxil` | `d13c5620d3c2fcf21b903e8f0fff7253c2f7dfd8bf0160bf2c9c369579517bc7` | DXIL CFG: module size or entry |
| `7c1419b5888b6d38.compute.dxil` | `91efa433d6c6d4f8dfdc64f6d43cd6a56503f08f5541b543999d259eb94216af` | Bitcode fuera del perfil |
| `7c649c422f6208e4.pixel.dxil` | `c341207ffe65247deaa85313a78d1cf6e4488c2266a4f272d92c9baf75942cf5` | Bitcode fuera del perfil |
| `926c46bab3b86bd6.compute.dxil` | `368356df89d5449183fa812f507ec30c5ecdeb9ee305aa0830a459880db68cfb` | DXIL CFG: module size or entry |
| `940c2635dc1312f4.compute.dxil` | `6fa8c43a0c3368fd4189d8e6414b7e21e73775457285fb5d037b714acaa9cef1` | DXIL CFG: invalid operands |
| `a10179ab7eda0dc3.compute.dxil` | `b8f5f9bcf479824b1c1b5048e3c82e74fd054e95841475d6ecc51b676f0a406b` | DXIL CFG: module size or entry |
| `b8f3f7979d6bbc50.compute.dxil` | `bb6a0c16ec509927230f369ec1357d452dab06bb41c6f2221254439ea72e460e` | DXIL CFG: dx.op dx.op.waveReadLaneFirst.i32 118 |
| `b96880482a17f632.compute.dxil` | `58850d35d2d38b9f68b32cb3b11980fe99ef53e8dc4c7febd587661ae5c2232d` | DXIL CFG: invalid operands |
| `c3f65a5eb6b8cbb3.pixel.dxil` | `1294af1fc5f21c6b7b3a36aa3f425ce86584d916d1f83138b42573c843471200` | Bitcode fuera del perfil |
| `c4183d3cbee28e8e.compute.dxil` | `d6f6892321191e78974422f41c4eba557357043705aa8772b293c51b3a4ea3fb` | Bitcode fuera del perfil |
| `e4a9f58e3acfcf7b.compute.dxil` | `f5f1da0eba05718141facfaf45ea900fcc1a233f7d27169cb8c7ed8250454bc0` | DXIL CFG: module size or entry |
| `f0c91b4d2578f5bf.compute.dxil` | `ac3b69f98fd61cd8a626a9383f3727a16c81df44411bde22bb6ead2b270026a6` | Bitcode fuera del perfil |
| `191ecaed66eea3b1.compute.dxil` | `6cc5bd57d9a5496af2ba30ad24c15c677db0eb38d503fb1c52f082831f5d9f0c` | Bitcode fuera del perfil |
| `b1eb5db361c10621.compute.dxil` | `6ef6a2abfaaa9de4b3ab5044cc8d1fdc6829ebaee6ecfd4d8349aedd02a19bce` | WGSL emitido. Compilación/ejecución numérica pendiente. |
| `c07823591d4c66c0.compute.dxil` | `9e4006284143382922b2644586b248e4b363850713c71a898aefed09db4c6b62` | WGSL emitido. Compilación/ejecución numérica pendiente. |

Diagnóstico adicional. En los ocho casos `Bitcode fuera del perfil`, el lector de registros LLVM completó el parseo. `functionRecords` detuvo la decodificación de constantes de tipo arreglo, datos secuenciales y variantes de GEP. En cinco de seis casos `invalid operands` falla la interpretación de `createHandleFromBinding`; el sexto falla en `createHandleFromHeap`. Los seis módulos grandes superan el límite interno de 512 bloques o 4096 instrucciones o no coinciden con el punto de entrada esperado. El shader `b8f3f7` necesita además `waveReadLaneFirst`, `waveActiveBallot` y `wavePrefixBitCount`.

Reproducir desde `safari/runtime` con `DAWN` apuntando a WebGPU y el corpus local.

```sh
node corpus.mjs "/ruta/a/shader-replace"
```
