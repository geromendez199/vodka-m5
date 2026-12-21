# Windows x64: double velocity(double speed, double pedal, double acceleration, double dt)
.text
.globl velocity
velocity:
  mulsd %xmm2,%xmm1
  mulsd %xmm3,%xmm1
  addsd %xmm1,%xmm0
  ret
