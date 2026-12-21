// D3D12-style compute list, two raw storage buffers. Barriers separate passes.
const UAV=8,SRC=0x800,DST=0x400,SRV=0x40;
const wgsl=`
@group(0) @binding(0) var<storage,read> src:array<u32>;
@group(0) @binding(1) var<storage,read_write> dst:array<u32>;
@compute @workgroup_size(8,8)
fn main(@builtin(global_invocation_id) p:vec3u){
 let i=p.y*128u+p.x;
 let c=src[i];
 dst[i]=(c&0xff00ffffu)|((p.y*4u)<<16u);
}`;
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
   const [a,b]=this.tables;
   check(this.pipeline&&a?.state===SRV&&b?.state===UAV&&x===16&&y===8&&z===1&&a.size===32768&&b.size===a.size);
   const group=this.device.createBindGroup({layout:this.pipeline.getBindGroupLayout(0),
    entries:this.tables.map((r,binding)=>({binding,resource:{buffer:r.gpu}}))});
   const pass=this.encoder.beginComputePass();
   pass.setPipeline(this.pipeline);pass.setBindGroup(0,group);
   pass.dispatchWorkgroups(x,y,z);pass.end();
 }
 ResourceBarrier(r,before,after){
   check(this.buffers.has(r)&&r.state===before&&before===UAV&&after===SRC);
   r.state=after;
 }
 CopyBufferRegion(dst,to,src,from,n){
   check(this.buffers.has(dst)&&this.buffers.has(src)&&dst.state===DST&&src.state===SRC);
   check([to,from,n].every(x=>Number.isSafeInteger(x)&&x>=0&&x%4===0)&&n>0&&to+n<=dst.size&&from+n<=src.size);
   this.encoder.copyBufferToBuffer(src.gpu,from,dst.gpu,to,n);
 }
 destroy(){for(const r of this.buffers)r.gpu.destroy();this.buffers.clear()}
}
export async function compute(device,data){
 const list=new ComputeList(device),U=GPUBufferUsage,n=data.byteLength;
 try{
   const module=device.createShaderModule({code:wgsl});
   list.SetPipelineState(await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}}));
   const input=list.buffer(n,SRV,U.STORAGE|U.COPY_DST);
   const output=list.buffer(n,UAV,U.STORAGE|U.COPY_SRC);
   const read=list.buffer(n,DST,U.MAP_READ|U.COPY_DST);
   device.queue.writeBuffer(input.gpu,0,data);
   list.SetComputeRootDescriptorTable(0,input);
   list.SetComputeRootDescriptorTable(1,output);
   list.Dispatch(16,8,1);
   list.ResourceBarrier(output,UAV,SRC);
   list.CopyBufferRegion(read,0,output,0,n);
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
