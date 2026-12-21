import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {bitcode,records} from './bitstream.mjs';
import {lowerHistogram} from './histogram.mjs';
import {binaryShader} from './binary.mjs';
import {checkHistogram} from './histogram-check.mjs';
import {histogramLimits} from './compute.mjs';
import {atomicWGSL,barrierWGSL} from './dxil.mjs';

export const target='0aa7f0d41606b890fbffff0aab3ec777b89dc6228468d9c2601b32fa1553a8e3';
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function verifyHistogram(dxil){
 assert.equal(digest(dxil),target);
 const code=binaryShader(dxil);
 const rows=records(bitcode(dxil));
 const badBranch=structuredClone(rows);
 badBranch.find(r=>r[0]===12&&r[1]===11)[2]=7;
 assert.throws(()=>lowerHistogram(badBranch));
 const badPhi=structuredClone(rows);
 badPhi.find(r=>r[0]===12&&r[1]===16)[4]=16;
 assert.throws(()=>lowerHistogram(badPhi));
 const badOp=structuredClone(rows);
 badOp.find(r=>r[0]===12&&r[1]===38)[4]=4;
 assert.throws(()=>lowerHistogram(badOp));
 assert.equal(code.match(/atomicAdd\(/g)?.length,2);
 assert.equal(new Set(code.match(/let next_v\d+/g)).size,5);
 assert.throws(()=>histogramLimits({},48));
 assert.equal(atomicWGSL('exchange','x','1i'),'atomicExchange(&x, 1i)');
 assert.match(barrierWGSL(3),/storageBarrier/);
 const {create,globals}=await import(process.env.DAWN||'webgpu');
 Object.assign(globalThis,globals);
 const gpu=create(process.env.WGPU_BACKEND?['backend='+process.env.WGPU_BACKEND]:[]);
 const adapter=await gpu.requestAdapter();
 assert(adapter,'No WebGPU adapter');
 const device=await adapter.requestDevice();
 try{
   for(const key of ['maxComputeInvocationsPerWorkgroup','maxComputeWorkgroupStorageSize','maxStorageBuffersPerShaderStage']){
     const limits=new Proxy(device.limits,{get:(target,k)=>k===key?0:target[k]});
     assert.throws(()=>histogramLimits(limits,48),new RegExp(key));
   }
   await signedExchange(device);
   return await checkHistogram(device,code);
 }finally{device.destroy()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 await verifyHistogram(readFileSync(process.argv[2]));

// Separate feature test: the corpus shader uses unsigned add and mode 9.
// Exercise signed exchange and mode 11 without changing the corpus score.
async function signedExchange(device){
 const code=`
 var<workgroup> cell: atomic<i32>;
 @group(0) @binding(0) var<storage,read_write> result: array<i32>;
 @compute @workgroup_size(2) fn main(@builtin(local_invocation_index) i:u32){
   if(i==0u) { ${atomicWGSL('store','cell','-7i')}; }
   ${barrierWGSL(9)}
   if(i==1u) {result[0]=${atomicWGSL('exchange','cell','42i')};}
   ${barrierWGSL(11)}
   if(i==0u) {result[1]=result[0]+${atomicWGSL('load','cell')};}
 }`;
 const module=device.createShaderModule({code});
 const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}});
 const U=GPUBufferUsage;
 const buffer=device.createBuffer({size:8,usage:U.STORAGE|U.COPY_SRC});
 const read=device.createBuffer({size:8,usage:U.MAP_READ|U.COPY_DST});
 try{
   const encoder=device.createCommandEncoder(),pass=encoder.beginComputePass();
   pass.setPipeline(pipeline);
   pass.setBindGroup(0,device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
     entries:[{binding:0,resource:{buffer}}]}));
   pass.dispatchWorkgroups(1);pass.end();
   encoder.copyBufferToBuffer(buffer,0,read,0,8);
   device.queue.submit([encoder.finish()]);
   await read.mapAsync(GPUMapMode.READ);
   assert.deepEqual([...new Int32Array(read.getMappedRange())],[-7,35]);
   read.unmap();
 }finally{buffer.destroy();read.destroy()}
}
