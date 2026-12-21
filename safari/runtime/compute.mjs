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
