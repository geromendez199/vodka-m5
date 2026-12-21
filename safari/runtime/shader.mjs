import {renderLevels} from './d3d.mjs';

// GFX10 VOP2: opcode, destination VGPR, source VGPR, scalar/vector/literal.
const op=(code,dst,b,a)=>code<<25 | dst<<17 | b<<9 | a;
const rgb=fn=>[0,1,2].flatMap(fn);
export function program(words,channels=0x03020100){
  // Export all channels to MRT0, done + valid mask, then S_ENDPGM.
  const data=new DataView(new ArrayBuffer(4*(words.length+3)));
  [...words,0xf800180f,channels,0xbf810000].forEach((v,i)=>data.setUint32(4*i,v,true));
  return new Uint8Array(data.buffer);
}

// Independent RGBA8 references for checking the GPU readback.
export const profiles={
  neon:{
    label:'Neón',
    code:program([op(0x25,0,0,160),op(0x13,0,0,255),255,
                  op(0x16,1,1,129),op(0x14,2,2,255),128]),
    pixel:(r,g,b)=>[Math.min(255,r+32),g>>1,Math.max(b,128)]
  },
  mono:{
    label:'Monocromo',
    code:program([op(0x25,4,0,257),op(0x25,4,4,257),op(0x25,4,4,258),
                  op(0x16,4,4,130)],0x03040404),
    pixel:(r,g,b)=>{const y=(r+g*2+b)>>2;return [y,y,y]}
  },
  negative:{
    label:'Negativo',
    code:program(rgb(i=>[op(0x1d,i,i,255),255])),
    pixel:(r,g,b)=>[255-r,255-g,255-b]
  },
  print:{
    label:'Serigrafía',
    code:program(rgb(i=>[op(0x1b,i,i,255),192,op(0x1c,i,i,160)])),
    pixel:(r,g,b)=>[r,g,b].map(c=>64*Math.floor(c/64)+32)
  }
};

export async function createShaderHost(wasm){
  const {instance:{exports:e}}=await WebAssembly.instantiate(wasm);
  return (mode,bytes)=>{
    const ptr=e.reserve(bytes.byteLength);
    if(!ptr)throw Error('Se requiere un archivo de 1 byte a 4 MiB.');
    new Uint8Array(e.memory.buffer,ptr,bytes.byteLength).set(bytes);
    const n=e.run(mode);
    const text=new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.output(),Math.abs(n)));
    if(n<=0)throw Error(text);
    return text;
  };
}
let host;
export async function loadShader(){
  if(!host){
    const response=await fetch('./shader.wasm');
    if(!response.ok)throw Error('No se pudo cargar shader.wasm');
    host=await createShaderHost(await response.arrayBuffer());
  }
  return host;
}
export function translate(run,name){
  if(!Object.hasOwn(profiles,name))throw Error('Programa desconocido');
  const {code,pixel,label}=profiles[name];
  const [asm,wgsl]=run(0,code).split('---\n');
  if(!wgsl)throw Error('Falta el programa de color');
  return {asm,wgsl,pixel,label};
}
export async function checkShader(device,levels,{wgsl,pixel}){
  const result=await renderLevels(device,levels,wgsl);
  levels.forEach(({data},level)=>{
    const out=result[level];
    for(let i=0;i<data.length;i+=4){
      const [r,g,b]=pixel(data[i],data[i+1],data[i+2]);
      if(out[i]!==r||out[i+1]!==g||out[i+2]!==b||out[i+3]!==data[i+3])
        throw Error('Diferencia en nivel '+level+', píxel '+i/4);
    }
  });
  return result;
}
