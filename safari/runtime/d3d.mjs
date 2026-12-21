// JS-level subset of the D3D12 copy / graphics command-list contract.
// One RGBA8 subresource, one prebuilt fullscreen pipeline, no DXIL decoder.
export const COPY_DEST=0x400, COPY_SOURCE=0x800, PIXEL_SHADER_RESOURCE=0x80, RENDER_TARGET=4;
const shader=`
@group(0) @binding(0) var image: texture_2d<f32>;
@vertex fn vertex(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
  return vec4f(f32((i<<1u)&2u)*2.-1.,f32(i&2u)*2.-1.,0.,1.);
}
@fragment fn pixel(@builtin(position) p:vec4f)->@location(0) vec4f {
  return textureLoad(image,vec2i(p.xy),0);
}`;
function check(ok){if(!ok)throw Error('Estado o recurso D3D12 incompatible')}
export class CommandList {
  constructor(device,pipeline){
    this.device=device;
    this.pipeline=pipeline;
    this.encoder=device.createCommandEncoder();
    this.resources=[];
  }
  CreateCommittedResource({Dimension,Width,Height,Format,MipLevels},state){
    // D3D12_RESOURCE_DIMENSION_TEXTURE2D and DXGI_FORMAT_R8G8B8A8_UNORM
    check(Dimension===3 && Format===28 && MipLevels===1 && Width>0 && Height>0);
    check([COPY_DEST,RENDER_TARGET].includes(state));
    const size=[Width,Height];
    const tex=this.device.createTexture({size,format:'rgba8unorm',usage:
      GPUTextureUsage.COPY_DST|GPUTextureUsage.COPY_SRC|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT});
    this.resources.push(tex);
    return {state,size,tex};
  }
  ResourceBarrier(r,before,after){
    check(r.state===before && ((before===COPY_DEST&&after===PIXEL_SHADER_RESOURCE)||
      (before===RENDER_TARGET&&after===COPY_SOURCE)));
    r.state=after; // WebGPU provides the actual synchronization between passes.
  }
  CopyTextureRegion(dest,src,rowPitch){
    const upload=!!dest.tex;
    const r=upload?dest:src;
    check(r.state===(upload?COPY_DEST:COPY_SOURCE) && rowPitch%256===0 && rowPitch>=r.size[0]*4);
    const footprint={buffer:upload?src:dest,bytesPerRow:rowPitch};
    check(footprint.buffer.size>=rowPitch*r.size[1]);
    if(upload)this.encoder.copyBufferToTexture(footprint,{texture:r.tex},r.size);
    else this.encoder.copyTextureToBuffer({texture:r.tex},footprint,r.size);
  }
  OMSetRenderTargets(target){
    check(target.state===RENDER_TARGET);this.target=target;
  }
  SetGraphicsRootDescriptorTable(slot,r){
    check(slot===0 && r.state===PIXEL_SHADER_RESOURCE);this.input=r;
  }
  DrawInstanced(vertices,instances,start,first){
    check(vertices===3 && instances===1 && start===0 && first===0);
    check(this.target?.state===RENDER_TARGET && this.input?.state===PIXEL_SHADER_RESOURCE);
    check(this.input.size.every((n,i)=>this.target.size[i]===n));
    const group=this.device.createBindGroup({layout:this.pipeline.getBindGroupLayout(0),
      entries:[{binding:0,resource:this.input.tex.createView()}]});
    const pass=this.encoder.beginRenderPass({colorAttachments:[{
      view:this.target.tex.createView(),loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]}]});
    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0,group);
    pass.draw(vertices,instances,start,first);
    pass.end();
  }
}
export async function render(device,pixels,width,height){
  check(width*height*4===pixels.length && width%64===0);
  const module=device.createShaderModule({code:shader});
  const pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vertex'},
    fragment:{module,entryPoint:'pixel',targets:[{format:'rgba8unorm'}]}});
  const list=new CommandList(device,pipeline);
  const desc={Dimension:3,Width:width,Height:height,Format:28,MipLevels:1};
  device.pushErrorScope('validation');
  let scope=true;
  try{
    const upload=device.createBuffer({size:pixels.length,usage:GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST});
    list.resources.push(upload);
    const readback=device.createBuffer({size:pixels.length,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    list.resources.push(readback);
    device.queue.writeBuffer(upload,0,pixels);
    const src=list.CreateCommittedResource(desc,COPY_DEST);
    const dst=list.CreateCommittedResource(desc,RENDER_TARGET);
    list.CopyTextureRegion(src,upload,width*4);
    list.ResourceBarrier(src,COPY_DEST,PIXEL_SHADER_RESOURCE);
    list.OMSetRenderTargets(dst);
    list.SetGraphicsRootDescriptorTable(0,src);
    list.DrawInstanced(3,1,0,0);
    list.ResourceBarrier(dst,RENDER_TARGET,COPY_SOURCE);
    list.CopyTextureRegion(readback,dst,width*4);
    device.queue.submit([list.encoder.finish()]);
    scope=false;
    const error=await device.popErrorScope();
    if(error)throw Error(error.message);
    await readback.mapAsync(GPUMapMode.READ);
    const result=new Uint8Array(readback.getMappedRange()).slice();
    readback.unmap();
    return result;
  }finally{
    if(scope)await device.popErrorScope();
    list.resources.forEach(r=>r.destroy());
  }
}
