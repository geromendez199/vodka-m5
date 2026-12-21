# vodka-m5

[Safari Lab para iPhone](safari/README.md) · Prueba gráfica independiente del juego.
Prueba de VODKA en Apple Silicon con Game Porting Toolkit de Apple, sin CrossOver. El perfil solicita 1280×720 a 60 FPS en Series S. La ejecución en M5 y el rendimiento siguen sin verificar.

**[Preparación y pruebas en macOS](macos/README.md)**

Código de [VODKA v0.8.1 de skuza](https://github.com/skuza-oss/vodka/tree/da4549a), sin los flujos de GitHub Actions del original. Ver [documentación original](UPSTREAM.md) y [licencia](LICENSE). No incluye el juego ni componentes propietarios de Apple.

## Prueba sin juego

Con Rosetta, las herramientas de Xcode y el entorno de evaluación de Apple configurados, abrí [Diagnose.command](macos/Diagnose.command). Comprueba el arranque de VODKA y la inicialización gráfica para preparar shaders. No mide FPS.

## Arranque en Mac

Una vez configurado el entorno de evaluación de Apple, abrí [macos/Play.command](macos/Play.command) desde Finder. Descarga y verifica el paquete portable la primera vez. No instala el kit de Apple ni el juego.

## Instalación oficial en Windows x64

Según la [guía original](UPSTREAM.md#quick-start), descargá [VODKA-Setup.exe o vodka-win64.zip y SHA256SUMS.txt de v0.8.1](https://github.com/skuza-oss/vodka/releases/tag/v0.8.1). Verificá el archivo elegido en PowerShell con `Get-FileHash -Algorithm SHA256 .\VODKA-Setup.exe` o `Get-FileHash -Algorithm SHA256 .\vodka-win64.zip`. Compará el resultado con la línea correspondiente antes de continuar.

1. Ejecutá el instalador por usuario en una carpeta dedicada o extraé todo el ZIP en una carpeta con permisos de escritura separada del juego. Mantené vodka-launcher.exe y vodka.exe juntos.
2. Abrí vodka-launcher.exe. Si falta WebView2, instalá o repará Microsoft Edge WebView2 Evergreen. En **Settings → Launcher → Folders** elegí la carpeta del juego.
3. Dejá que instale los componentes recomendados. Revisá **System → Runtimes** y usá **Repair** si corresponde. Windows necesita Direct3D 12 Agility SDK 1.620.2.
4. En **Settings → Graphics** elegí el perfil y la calidad. En **Settings → Display** configurá resolución y límite de FPS. Pulsá **Play**.

Para usar la CLI de Windows sin WebView2, desde la carpeta portable en PowerShell ejecutá lo siguiente con la ruta real del juego.

```powershell
.\scripts\get-runtimes.ps1 -Components D3D12
.\vodka.exe run 'F:\Juegos\Juego\game_scarlett_master.exe' --execute --console series-s
```
