#include <stdint.h>
#include <stdio.h>
extern void __attribute__((ms_abi)) shade(uint8_t*,uint8_t*,uint8_t*,uint8_t*);
int main(void) {
    uint8_t row[128];
    uint32_t state=1;
    for(int n=0;n<10000;n++){
        for(int j=0;j<96;j++){
            state=state*1664525u+1013904223u;
            row[j]=state>>24;
        }
        shade(row+96,row,row+32,row+64);
        if(fwrite(row,1,sizeof row,stdout)!=sizeof row)return 1;
    }
    return 0;
}
