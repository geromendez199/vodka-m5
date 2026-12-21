#include <stdint.h>
#include <stdio.h>
extern void __attribute__((ms_abi)) half(uint8_t*,uint8_t*,uint8_t*,uint8_t*);
extern void __attribute__((ms_abi)) difference(uint8_t*,uint8_t*,uint8_t*,uint8_t*);
int main(void){
    uint8_t row[128],mask[32]={0};
    uint32_t seed=7;
    for(int i=3;i<32;i+=4)mask[i]=255;
    for(int n=0;n<10000;n++){
        for(int i=0;i<64;i++){
            seed=1664525u*seed+1013904223u;
            row[i]=seed>>24;
        }
        for(int i=3;i<32;i+=4)row[i+32]=row[i];
        half(row+64,row,row+32,mask);
        difference(row+96,row,row+32,mask);
        if(fwrite(row,1,sizeof row,stdout)!=sizeof row)return 1;
    }
    return 0;
}
