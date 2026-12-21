# Windows x64. RCX output, RDX original, R8 filtered, R9 alpha mask.
.text
.globl half
half:
 vmovdqu (%rdx), %ymm0
 vmovdqu (%r8), %ymm1
 vpavgb %ymm1, %ymm0, %ymm0
 vmovdqu %ymm0, (%rcx)
 vzeroupper
 ret
.globl difference
difference:
 vmovdqu (%rdx), %ymm0
 vmovdqu (%r8), %ymm1
 vmovdqu (%r9), %ymm2
 vpminub %ymm1, %ymm0, %ymm3
 vpmaxub %ymm1, %ymm0, %ymm4
 vpsubusb %ymm3, %ymm4, %ymm4
 vpand %ymm2, %ymm0, %ymm0
 vpor %ymm0, %ymm4, %ymm4
 vmovdqu %ymm4, (%rcx)
 vzeroupper
 ret
