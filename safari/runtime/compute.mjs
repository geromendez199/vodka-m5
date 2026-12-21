// D3D12-style compute list, two raw storage buffers. Barriers separate passes.
const UAV=8,SRC=0x800,DST=0x400,SRV=0x40;
import {ramp,invert,ramp66,invert66} from './binary-code.mjs';
import {binaryShader} from './binary.mjs';
export function computeSource(negative=false,modern=true){return binaryShader(modern?(negative?invert66:ramp66):(negative?invert:ramp))}
function check(ok){if(!ok)throw Error('Comando de cómputo incompatible')}
export class ComputeList{
 constructor(device){
   this.device=device;this.encoder=device.createCommandEncoder();
   this.tables=[];this.buffers=new Set();
 }
 buffer(size,state,usage){
   const gpu=this.device.createBuffer({size,usage});
   const r={gpu,size,state};this.buffers.add(r);return r;
 }
 SetPipelineState(pipeline){this.pipeline=pipeline}
 SetComputeRootDescriptorTable(slot,r){
   check((slot===0||slot===1)&&this.buffers.has(r));this.tables[slot]=r;
 }
 Dispatch(x,y,z){
   check(x===16&&y===8&&z===1);
   this.encode(pass=>pass.dispatchWorkgroups(x,y,z));
 }
 // D3D12_INDIRECT_ARGUMENT_TYPE_DISPATCH, one tightly packed 12-byte record.
 ExecuteIndirect(signature,maxCount,args,offset){
   check(signature.type===2&&signature.stride===12&&maxCount===1);
   check(this.buffers.has(args)&&args.state===0x200&&(args.gpu.usage&GPUBufferUsage.INDIRECT));
   check(Number.isSafeInteger(offset)&&offset>=0&&offset%4===0&&offset+12<=args.size);
   this.encode(pass=>pass.dispatchWorkgroupsIndirect(args.gpu,offset));
 }
 encode(dispatch){
   const [a,b]=this.tables;
   check(this.pipeline&&a?.state===SRV&&b?.state===UAV&&a.size===32768&&b.size===a.size);
   const group=this.device.createBindGroup({layout:this.pipeline.getBindGroupLayout(0),
    entries:this.tables.map((r,binding)=>({binding,resource:{buffer:r.gpu}}))});
   const pass=this.encoder.beginComputePass();
   pass.setPipeline(this.pipeline);pass.setBindGroup(0,group);
   dispatch(pass);pass.end();
 }
 ResourceBarrier(r,before,after){
   check(this.buffers.has(r)&&r.state===before&&before===UAV&&(after===SRC||after===SRV));
   r.state=after;
 }
 CopyResource(dst,src){
   check(dst.size===src.size);
   this.CopyBufferRegion(dst,0,src,0,src.size);
 }
 CopyBufferRegion(dst,to,src,from,n){
   check(this.buffers.has(dst)&&this.buffers.has(src)&&dst.state===DST&&src.state===SRC);
   check([to,from,n].every(x=>Number.isSafeInteger(x)&&x>=0&&x%4===0)&&n>0&&to+n<=dst.size&&from+n<=src.size);
   this.encoder.copyBufferToBuffer(src.gpu,from,dst.gpu,to,n);
 }
 destroy(){for(const r of this.buffers)r.gpu.destroy();this.buffers.clear()}
}
export async function compute(device,data,indirect=false,negative=false,modern=true,chain=false){
 const list=new ComputeList(device),U=GPUBufferUsage,n=data.byteLength;
 try{
   let input=list.buffer(n,SRV,U.STORAGE|U.COPY_DST),args;
   device.queue.writeBuffer(input.gpu,0,data);
   if(indirect){
     args=list.buffer(16,0x200,U.COPY_DST|U.INDIRECT);
     device.queue.writeBuffer(args.gpu,4,new Uint32Array([16,8,1]));
   }
   const passes=chain?[false,true]:[negative];
   for(const [index,mode] of passes.entries()){
     const module=device.createShaderModule({code:computeSource(mode,modern)});
     list.SetPipelineState(await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}}));
     const output=list.buffer(n,UAV,U.STORAGE|U.COPY_SRC);
     list.SetComputeRootDescriptorTable(0,input);
     list.SetComputeRootDescriptorTable(1,output);
     if(indirect)list.ExecuteIndirect({type:2,stride:12},1,args,4);
     else list.Dispatch(16,8,1);
     list.ResourceBarrier(output,UAV,index===passes.length-1?SRC:SRV);
     input=output;
   }
   const read=list.buffer(n,DST,U.MAP_READ|U.COPY_DST);
   list.CopyResource(read,input);
   device.queue.submit([list.encoder.finish()]);
   await read.gpu.mapAsync(GPUMapMode.READ);
   const bytes=new Uint8Array(read.gpu.getMappedRange()).slice();
   read.gpu.unmap();return bytes;
 }finally{list.destroy()}
}
export function verifyFrame(data,gpu){
 check(data.length===32768);
 for(let i=0;i<8192;i++){
   const p=i*4;
   check(data[p]===(i%128)*2&&data[p+1]===(i>>7)&&data[p+2]===(gpu?(i>>7)*4:72)&&data[p+3]===255);
 }
}

// SM 6.6 histogram ABI: b0, t252 space1, descriptor bases, data heap.
// Only dispatch reviewed modules. The count and all aliases are host-owned.
export function histogramLimits(limits,bytes){
 const required={maxComputeWorkgroupStorageSize:1088,maxComputeInvocationsPerWorkgroup:256,
   maxComputeWorkgroupSizeX:256,maxComputeWorkgroupSizeY:1,maxComputeWorkgroupSizeZ:1,
   maxSampledTexturesPerShaderStage:0,maxStorageBuffersPerShaderStage:3,maxUniformBuffersPerShaderStage:1,
   maxBindingsPerBindGroup:4,maxUniformBufferBindingSize:48,maxComputeWorkgroupsPerDimension:1,
   maxStorageBufferBindingSize:bytes,maxBufferSize:bytes};
 for(const [key,n] of Object.entries(required))
   if(!(limits?.[key]>=n))throw Error('WebGPU insuficiente: '+key+' requiere '+n);
}
export async function histogramPipeline(device,code){
 return cfgPipeline(device,{code,width:256,shape:[256,1,1],sharedBytes:1088});
}
export async function cfgPipeline(device,{code,width,shape,chunks=1,sharedBytes,spill,sampled},bytes=128){
 const [x,y,z]=chunks>1?[width,1,1]:shape;
 const need={maxComputeWorkgroupStorageSize:sharedBytes,maxComputeInvocationsPerWorkgroup:x*y*z,
   maxComputeWorkgroupSizeX:x,maxComputeWorkgroupSizeY:y,maxComputeWorkgroupSizeZ:z,
   maxStorageBuffersPerShaderStage:spill?4:3,maxSampledTexturesPerShaderStage:sampled?1:0,
   maxBindingsPerBindGroup:spill?6:sampled?5:4,maxUniformBuffersPerShaderStage:1,
   maxUniformBufferBindingSize:48,maxStorageBufferBindingSize:Math.max(bytes,spill||0),maxBufferSize:Math.max(bytes,spill||0)};
 for(const [k,n] of Object.entries(need))if(!(device.limits[k]>=n))throw Error(k+' requires '+n);
 const module=device.createShaderModule({code});
 {
   const {messages}=await module.getCompilationInfo();
   const errors=messages.filter(m=>m.type==='error');
   if(errors.length)throw Error(errors.map(m=>m.lineNum+' '+m.message).join('\n'));
 }
 return device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}});
}

export async function dispatchHistogram(device,pipeline,input,{alternate=false,skip=false}={}){
 if(!(input instanceof Uint32Array)||input.length>65536)throw Error('Entrada fuera de rango');
 const n=input.length,src=16,dst=src+4*n+4;
 const words=dst+4*n+4;
 histogramLimits(device.limits,words*4);
 const cb=new Uint32Array(12),raw=new Uint32Array(5),bases=new Uint32Array(32);
 // The original indexes three consecutive descriptors via (cb[5]+k*32)>>5.
 cb[5]=alternate?64:0;cb[6]=2;cb[10]=skip?1:0;
 const ids=alternate?[6,2,4]:[1,5,3];
 raw.set(ids,cb[5]>>5);
 bases[4*ids[0]]=src;bases[4*ids[1]]=dst;
 const heap=new Uint32Array(words).fill(0xdeadbeef);
 heap[8]=n;input.forEach((v,i)=>heap[src+4*i]=v);
 const result=await dispatchCFG(device,pipeline,{cb,raw,bases,heap});
 for(let i=0;i<words;i++){
   if((skip||i<dst||i>=dst+4*n)&&result[i]!==heap[i])throw Error('Escritura inesperada '+i);
 }
 return Uint32Array.from({length:n},(_,i)=>result[dst+4*i]);
}

export async function dispatchCFG(device,pipeline,{cb,raw,bases,heap,texture,spill}){
 const U=GPUBufferUsage,allocated=[];
 function alloc(size,usage){
   const b=device.createBuffer({size,usage});allocated.push(b);return b;
 }
 device.pushErrorScope('validation');
 let pending=true;
 try{
   const buffers=[cb,raw,bases,heap].map((data,i)=>{
     const buf=alloc(data.byteLength,U.COPY_DST|(i?U.STORAGE:U.UNIFORM)|(i===3?U.COPY_SRC:0));
     device.queue.writeBuffer(buf,0,data);
     return buf;
   });
   const entries=buffers.map((buffer,binding)=>({binding,resource:{buffer}}));
   if(texture){
     const {size,data}=texture;
     const tex=device.createTexture({size,format:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
     allocated.push(tex);
     device.queue.writeTexture({texture:tex},data,{bytesPerRow:size[0]*4,rowsPerImage:size[1]},size);
     entries.push({binding:4,resource:tex.createView({dimension:'2d-array'})});
   }
   if(spill)entries.push({binding:5,resource:{buffer:alloc(spill,U.STORAGE)}});
   const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries});
   const read=alloc(heap.byteLength,U.MAP_READ|U.COPY_DST);
   const encoder=device.createCommandEncoder(),pass=encoder.beginComputePass();
   pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.dispatchWorkgroups(1);pass.end();
   encoder.copyBufferToBuffer(buffers[3],0,read,0,heap.byteLength);
   device.queue.submit([encoder.finish()]);
   pending=false;
   const error=await device.popErrorScope();
   if(error)throw Error(error.message);
   await read.mapAsync(GPUMapMode.READ);
   const result=new Uint32Array(read.getMappedRange()).slice();
   read.unmap();
   return result;
 }finally{
   if(pending)await device.popErrorScope();
   allocated.forEach(b=>b.destroy());
 }
}
