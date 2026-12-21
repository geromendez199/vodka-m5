# Windows x64: double velocity(double speed, double pedal, double acceleration, double dt)
.text
.globl velocity
velocity:
  movsd %xmm1,%xmm4
  mulsd %xmm2,%xmm4
  mulsd %xmm3,%xmm4
  addsd %xmm4,%xmm0
  ret
