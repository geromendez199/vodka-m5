# host.rs reports a periodic window, not every individual frame.
match($0, /[0-9]+\.[0-9]+ fps, [0-9]+\.[0-9]+ ms\/frame \(/) && / draws\/frame; dropped per frame:/ {
    fps = substr($0, RSTART, RLENGTH) + 0
    if (!n || fps < low) low = fps
    if (!n || fps > high) high = fps
    n++
    if (fps >= 60) target++
    if (/dropped per frame: [1-9][0-9]* without/ || /, [1-9][0-9]* indirect executions/) drops++
}
END {
    if (!n) exit
    printf "Muestras periódicas: %d. FPS mínimos y máximos observados: %.1f y %.1f.\n", n, low, high
    printf "Muestras con al menos 60 FPS: %d de %d. Muestras con descartes registrados: %d.\n", target, n, drops
    print "Estos intervalos no demuestran estabilidad ni que la imagen esté completa."
}
