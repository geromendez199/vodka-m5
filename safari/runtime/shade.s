# Original Windows x64 leaf. Process eight RGBA pixels per invocation.
# RCX: destination, RDX: source, R8: RGB tint, R9: alpha mask.
.text
.globl shade
shade:
  vmovdqu (%rdx), %ymm0
  vmovdqu (%r8), %ymm1
  vmovdqu (%r9), %ymm2
  vpaddusb %ymm1, %ymm0, %ymm3
  vpor %ymm2, %ymm3, %ymm4
  vmovdqu %ymm4, (%rcx)
  vzeroupper
  ret
