import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,openSync,closeSync,mkdtempSync,unlinkSync,rmdirSync} from 'node:fs';
import {mipChain,artwork,unpack} from './texture.mjs';
const path=process.env.DIST||new URL('..',import.meta.url).pathname;
const {instance:{exports:e}}=await WebAssembly.instantiate(readFileSync(path+'/texture.wasm'));
const native=process.env.NATIVE_TEXTURE;
function pack(levels,mode){
  const n=e.configure(levels[0].width,levels[0].height,levels.length,mode);
  assert(n>0);
  levels.forEach(({data},i)=>{
    new Uint8Array(e.memory.buffer,e.row_ptr(),data.length).set(data);
    assert.equal(e.convert(i,1),data.length);
  });
  const wasm=new Uint8Array(e.memory.buffer,e.tiled_ptr(),n).slice();
  if(!native)return wasm;
  const tmp=mkdtempSync(join(tmpdir(),'lab-rows-'));
  const file=join(tmp,'rows');
  writeFileSync(file,Buffer.concat(levels.map(l=>l.data)));
  const fd=openSync(file,'r');
  let result;
  try{
    result=execFileSync(native,[levels[0].width,levels[0].height,levels.length,mode].map(String),{
      stdio:[fd,'pipe','inherit'],timeout:10000,maxBuffer:9*1024*1024
    });
  }finally{closeSync(fd);unlinkSync(file);rmdirSync(tmp)}
  assert(result.equals(wasm));
  return result;
}
for(const [w,h] of [[1,1],[2,129],[37,23],[128,128],[511,257],[512,256],[1024,1024]]){
  const chain=mipChain(Uint8Array.from({length:w*h*4},(_,i)=>(i*37+(i>>8)*17)&255),w,h);
  for(const mode of [0,1,2,5,6,9,10]){
    const tiled=pack(chain,mode);
    unpack(e,tiled,chain,mode);
  }
}
const original=artwork();
const packed=pack(original,9);
if(native && process.env.WRITE_ASSET==='1')writeFileSync(path+'/bahia.bin',packed);
const asset=readFileSync(path+'/bahia.bin');
assert(asset.equals(packed));
assert.equal(unpack(e,asset,original,9).length,10);
assert.throws(()=>unpack(e,asset.subarray(1),original,9));
const corrupted=Buffer.from(asset);
corrupted[corrupted.length-1]^=1;
assert.throws(()=>unpack(e,corrupted,original,9));
for(const invalid of [[0,1,1,0],[1025,1,1,0],[1,1,2,9],[128,128,1,25]]){
  assert.equal(e.configure(...invalid),0);
  assert.equal(e.convert(0,0),0);
}
console.log('49 layouts, 10 asset levels, truncation, corruption and invalid descriptors OK');
if(process.env.DAWN){
 const {renderLevels}=await import('./d3d.mjs');
 const {create,globals}=await import(process.env.DAWN);
 Object.assign(globalThis,globals);
 const gpu=create(['backend=vulkan']);
 const device=await (await gpu.requestAdapter()).requestDevice();
 try{
   for(const levels of [original,mipChain(original[0].data.slice(0,37*23*4),37,23)]){
     const out=await renderLevels(device,levels);
     out.forEach((data,i)=>assert.deepEqual(data,levels[i].data));
     console.log(out.length,'WebGPU levels matched',out.reduce((n,a)=>n+a.length,0),'bytes');
   }
 }finally{device.destroy()}
}
