import {skyline,width,height} from './fixture.mjs';

export function mipChain(linear,w,h){
  if(linear.length!==w*h*4)throw Error('Dimensiones incorrectas');
  const levels=[{data:linear,width:w,height:h}];
  while(w>1||h>1){
    const nextW=Math.max(1,w>>1), nextH=Math.max(1,h>>1);
    const data=new Uint8Array(nextW*nextH*4);
    for(let y=0;y<nextH;y++)for(let x=0;x<nextW;x++){
      const a=(2*y*w+2*x)*4,b=a+(w>1?4:0),stride=h>1?w*4:0;
      for(let c=0;c<4;c++)
        data[(y*nextW+x)*4+c]=(linear[a+c]+linear[b+c]+linear[a+stride+c]+linear[b+stride+c]+2)>>2;
    }
    levels.push({data,width:nextW,height:nextH});
    w=nextW;h=nextH;linear=data;
  }
  return levels;
}

export function artwork(){
  const pixels=skyline();
  for(let i=3;i<pixels.length;i+=4)pixels[i]=255;
  return mipChain(pixels,width,height);
}

export function unpack(e,tiled,levels,mode){
  const {width:w,height:h}=levels[0];
  const bytes=e.configure(w,h,levels.length,mode);
  if(!bytes||bytes!==tiled.byteLength)throw Error('El tamaño de la textura no coincide');
  new Uint8Array(e.memory.buffer,e.tiled_ptr(),bytes).set(tiled);
  return levels.map(({data,width,height},i)=>{
    const n=e.convert(i,0);
    if(!n||n!==data.length)throw Error('Error en el nivel '+i);
    // Copy each level immediately. Rust reuses row storage and may grow memory.
    const decoded=new Uint8Array(e.memory.buffer,e.row_ptr(),n).slice();
    for(let j=0;j<n;j++)if(decoded[j]!==data[j])throw Error('Diferencia en nivel '+i+', byte '+j);
    return {width,height,data:decoded};
  });
}

async function asset(name){
  const response=await fetch(name);
  if(!response.ok)throw Error('No se pudo cargar '+name);
  return new Uint8Array(await response.arrayBuffer());
}
export async function loadTexture(){
  const [wasm,tiled]=await Promise.all([asset('./texture.wasm'),asset('./bahia.bin')]);
  const {instance}=await WebAssembly.instantiate(wasm);
  const levels=unpack(instance.exports,tiled,artwork(),9);
  return {levels,tiled};
}
