#include <immintrin.h>

int main(void) {
    volatile __m256i input = _mm256_set1_epi32(21);
    volatile __m256i result = _mm256_add_epi32(input, input);
    return _mm256_extract_epi32(result, 7) != 42;
}
