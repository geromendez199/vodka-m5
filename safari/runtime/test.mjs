import {Worker} from 'node:worker_threads';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Heap,getGamepadState} from './host.mjs';
import {compile,instantiate,kernel} from './avx.mjs';
import {parallel} from './job.mjs';
import {width,height,skyline,tint,verify} from './fixture.mjs';
import {CommandList,render} from './d3d.mjs';
import {audit} from './audit.mjs';
const src=skyline();
const dispatch=workerData=>new Promise((resolve,reject)=>{
 const w=new Worker(new URL('./test-worker.mjs',import.meta.url),{workerData});
 w.once('message',resolve);w.once('error',reject);
});
const h=new Heap(1);
const ptr=h.XMemAllocDefault(512,10n<<24n);
assert.equal(ptr,1024);
assert.equal(h.XMemAllocDefault(65536),0);
assert.equal(h.XMemFreeDefault(ptr+1),false);
assert(h.XMemFreeDefault(ptr));
assert(!h.XMemFreeDefault(ptr));
assert.equal(h.XMemAllocDefault(65536-64),64);
const bytes=new Uint8Array(28);
assert(getGamepadState({mapping:'standard',buttons:[{pressed:true}],axes:[.25,-1]},bytes));
assert.equal(bytes[0],4);
assert.equal(new DataView(bytes.buffer).getFloat32(16,true),1);
assert(!getGamepadState(null,bytes));assert(bytes.every(v=>v===0));
assert.throws(()=>compile(kernel.slice(0,-1)));
assert.throws(()=>compile(Uint8Array.of(0xc5,0xfd,0xdc,0xd9,0xc3)));
assert.throws(()=>audit(new Uint8Array(64)));
const list=new CommandList({createCommandEncoder:()=>({})});
assert.throws(()=>list.ResourceBarrier({state:4},1024,128));
assert.throws(()=>list.DrawInstanced(3,1,0,0));
const out=await parallel(src,tint,true,dispatch);
verify(src,out);
const fallback=await parallel(src,tint,false,dispatch);
assert.deepEqual(fallback,out);
console.log('AVX2, XMem, PadState, 2 workers (shared and transferred), pixel oracle OK');
if(process.env.REFERENCE){
 const ref=readFileSync(process.env.REFERENCE), memory=new Heap(1).memory;
 const run=await instantiate(memory,false), ram=new Uint8Array(memory.buffer);
 assert.equal(ref.length,128*10000);
 for(let i=0;i<ref.length;i+=128){
  ram.set(ref.subarray(i,i+96),64);
  run(160,64,96,128);
  assert(ref.subarray(i+96,i+128).equals(ram.subarray(160,192)));
 }
 console.log('10000 native vectors OK');
}
if(process.env.CORE){
 const r=audit(readFileSync(process.env.CORE));
 console.log(r.descriptors,Object.keys(r.libraries).length,r.imports);
 assert(r.libraries['d3d12.dll'].includes('D3D12CreateDevice'));
}
if(process.env.DAWN){
 const {create,globals}=await import(process.env.DAWN);
 Object.assign(globalThis,globals);
 const gpu=create(['backend=vulkan']);
 const adapter=await gpu.requestAdapter();
 const d=await adapter.requestDevice();
 try{
  const result=await render(d,out,width,height);
  verify(src,result);
  console.log('WebGPU readback:',result.length,'bytes verified');
 }finally{d.destroy()}
}
