import assert from 'node:assert/strict';
import {decodeDDS} from './dds.mjs';
import {effect,sample} from './local.mjs';
import {artwork} from './texture.mjs';
import {readFileSync} from 'node:fs';
function fixture(type,body){
 const buffer=new ArrayBuffer(128+body.length);
 new Uint32Array(buffer,0,32).set([0x20534444,124,0x1007,4,4]);
 new Uint32Array(buffer,76,3).set([32,4,type]);
 new Uint8Array(buffer,128).set(body);
 return buffer;
}
const dxt1=fixture(0x31545844,[0,0,255,255,228,0,0,0]);
assert.deepEqual([...decodeDDS(dxt1).data.slice(0,16)],[0,0,0,255,255,255,255,255,127,127,127,255,0,0,0,0]);
const dxt5=fixture(0x35545844,[0,200,62,0,0,0,0,224,0,248,31,0,0,0,0,0]);
const level=decodeDDS(dxt5);
assert.deepEqual([...level.data.slice(0,8)],[255,0,0,0,255,0,0,255]);
assert.equal(level.data.at(-1),255);
for(const buf of [dxt1,dxt5]){
 assert.throws(()=>decodeDDS(buf.slice(0,-1)));
 new DataView(buf).setUint32(16,2049,true);
 assert.throws(()=>decodeDDS(buf));
}
assert.deepEqual(sample().data,artwork()[0].data);
const dx=fixture(0x30315844,new Uint8Array(24));
new Uint32Array(dx,12,2).set([1,1]);
new Uint32Array(dx,128,5).set([87,3,0,1,0]);
new Uint8Array(dx,148).set([3,2,1,4]);
assert.deepEqual([...decodeDDS(dx).data],[1,2,3,4]);
let gpu;
if(process.env.DAWN){
 const {create,globals}=await import(process.env.DAWN);
 Object.assign(globalThis,globals);
 gpu=create(['backend=vulkan']);
 globalThis.fetch=async()=>new Response(readFileSync((process.env.DIST||'..')+'/shader.wasm'));
}
for(const name of ['mono','print','negative','neon']){
 const cpu=await effect(level,name);
 assert.match(cpu.status,/CPU/);
 assert.equal(cpu.data[3],0);
 if(gpu){
   const hw=await effect(level,name,gpu);
   assert.match(hw.status,/^WebGPU/,hw.status);
   assert.deepEqual(hw.data,cpu.data);
 }
}
console.log('DDS formats, alpha, limits, CPU and optional WebGPU OK');
