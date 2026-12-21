import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execute} from './frame.mjs';
import {frame} from './frame-code.mjs';
import {compute,verifyFrame,ComputeList} from './compute.mjs';
import {lowerDXIL} from './dxil.mjs';
import {ramp,invert} from './dxil-code.mjs';
assert.notEqual(lowerDXIL(ramp),lowerDXIL(invert));
for(const [a,b] of [['shl i32','ashr i32'],['NumThreads=(8','NumThreads=(4'],['i32 %8,','i32 %99,'],['i32 69','i32 70'],['ret void','unreachable']]){
  assert.notEqual(ramp.replace(a,b),ramp);
  assert.throws(()=>lowerDXIL(ramp.replace(a,b)));
}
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
   const direct=await compute(device,data);
   verifyFrame(direct,true);
   assert.deepEqual(await compute(device,data,true),direct);
   const expected=data.map((v,i)=>i%4===3?v:255-v);
   for(const indirect of [false,true])assert.deepEqual(await compute(device,data,indirect,true),expected);
   console.log('DXIL binary → WGSL, 2 shaders × 2 dispatch modes OK');
   assert.throws(()=>list.ExecuteIndirect({type:2,stride:12},1,{},0));
   console.log('WebGPU dispatch verified');
 }finally{device.destroy()}
}
import {boot,mapPE,coverage} from './loader.mjs';
import fixture from './frame-pe.mjs';
const loaded=boot();
assert.deepEqual(loaded.data,data);
assert.deepEqual(loaded.trace,[trace[0],'XMemIsToolsMemAvailable','XMemAllocDefault','XUserGetId','XMemFreeDefault',...trace.slice(1)]);
assert.equal(coverage(loaded.report),9);
assert.equal(loaded.report.descriptors,3);
const mutate=(offset,n)=>{
 const bad=fixture.slice();
 new DataView(bad.buffer).setUint32(offset,n,true);
 return bad;
};
const v=new DataView(fixture.buffer),opt=v.getUint32(60,true)+24;
assert.throws(()=>mapPE(mutate(opt+16,0)));
assert.throws(()=>mapPE(mutate(opt+56,0xffffffff)));
assert.throws(()=>mapPE(mutate(Buffer.from(fixture).indexOf('XMemAlloc'),0)),/PE32/);
assert.throws(()=>mapPE(mutate(Buffer.from(fixture).indexOf('XMemAlloc'),0x41414141)),/pendiente/);
assert.throws(()=>mapPE(fixture.slice(0,-1)));
console.log('PE64 entry, imports, IAT and raw/native parity OK');
