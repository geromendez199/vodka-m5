Buffer<uint> src : register(t0);
RWBuffer<uint> dst : register(u0);
[numthreads(8,8,1)]
void main(uint3 id : SV_DispatchThreadID) {
  uint i = id.y * 128 + id.x;
#ifdef INVERT
  dst[i] = src[i] ^ 0x00ffffff;
#else
  dst[i] = (src[i] & 0xff00ffffu) | (id.y << 18);
#endif
}
