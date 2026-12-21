import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execute} from './frame.mjs';
import {frame} from './frame-code.mjs';
import {compute,verifyFrame,ComputeList} from './compute.mjs';
const {data,trace,steps}=execute();
verifyFrame(data,false);
assert.equal(steps,40985);
assert.equal(trace.length,5);
assert.throws(()=>execute(frame,500),/Límite/);
for(const i of [0,6,0x2f,0x3b,0x61]){
 const bad=frame.slice();bad[i]=0xfe;assert.throws(()=>execute(bad));
}
if(process.env.NATIVE_FRAME)assert(readFileSync(process.env.NATIVE_FRAME).equals(data));
console.log(steps,trace.join(' → '),data.length);
if(process.env.DAWN){
 const {create,globals}=await import(process.env.DAWN);
 Object.assign(globalThis,globals);
 const gpu=create(['backend=vulkan']);
 const device=await (await gpu.requestAdapter()).requestDevice();
 try{
   const list=new ComputeList(device);
   assert.throws(()=>list.Dispatch(1,1,1));
   assert.throws(()=>list.CopyBufferRegion({},0,{},0,4));
   verifyFrame(await compute(device,data),true);
   console.log('WebGPU dispatch verified');
 }finally{device.destroy()}
}
