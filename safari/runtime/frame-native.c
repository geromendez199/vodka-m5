#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#define ABI __attribute__((ms_abi))
extern int ABI frame(void);
static int active;
int ABI XGameRuntimeInitialize(void){active=1;return 0;}
void ABI XGameRuntimeUninitialize(void){active=0;}
void *ABI XMemAlloc(size_t n,uint64_t flags){return active&&!flags?malloc(n):NULL;}
void ABI XMemFree(void *p,uint64_t flags){if(flags)abort();free(p);}
void ABI SubmitFrame(void *p){if(fwrite(p,1,32768,stdout)!=32768)abort();}
int main(void){int result=frame();return result||active;}
