import {instantiate} from './avx.mjs';

// Assembled from compare.s. Both images have the same alpha channel.
const load=[0xc5,0xfe,0x6f,2,0xc4,0xc1,0x7e,0x6f,8];
const end=[0xc5,0xf8,0x77,0xc3];
export const programs={
 half:Uint8Array.of(...load,0xc5,0xfd,0xe0,0xc1,0xc5,0xfe,0x7f,1,...end),
 difference:Uint8Array.of(...load,0xc4,0xc1,0x7e,0x6f,0x11,0xc5,0xfd,0xda,0xd9,
   0xc5,0xfd,0xde,0xe1,0xc5,0xdd,0xd8,0xe3,0xc5,0xfd,0xdb,0xc2,
   0xc5,0xdd,0xeb,0xe0,0xc5,0xfe,0x7f,0x21,...end)
};

export function scalar(a,b,mode){
 const out=a.slice();
 for(let i=0;i<a.length;i++)if(i%4!==3)
   out[i]=mode==='half'?(a[i]+b[i]+1)>>1:Math.abs(a[i]-b[i]);
 return out;
}

export async function compare(a,b,mode){
 if(a.length!==b.length||a.length%4||!Object.hasOwn(programs,mode))throw Error('Comparación inválida');
 let memory,run;
 try{
   memory=new WebAssembly.Memory({initial:1,maximum:1});
   run=await instantiate(memory,false,programs[mode]);
 }catch{return {data:scalar(a,b,mode),path:'JavaScript'}}
 // One page reused for three 16 KiB regions and one alpha mask.
 const ram=new Uint8Array(memory.buffer),data=new Uint8Array(a.length),size=16384;
 for(let i=3;i<32;i+=4)ram[3*size+i]=255;
 for(let p=0;p<a.length;p+=size){
   const n=Math.min(size,a.length-p);
   ram.set(a.subarray(p,p+n));
   ram.set(b.subarray(p,p+n),size);
   for(let j=0;j<n;j+=32)run(2*size+j,j,size+j,3*size);
   data.set(ram.subarray(2*size,2*size+n),p);
 }
 return {data,path:'AVX2 → Wasm SIMD'};
}
