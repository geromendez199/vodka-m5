// JS-level subset of the D3D12 copy / graphics command-list contract.
// RGBA8 mip chains, one fullscreen pipeline with a translated integer color function.
export const COPY_DEST=0x400, COPY_SOURCE=0x800, PIXEL_SHADER_RESOURCE=0x80, RENDER_TARGET=4;
const shader=(shade='fn shade(rgba:vec4u)->vec4u{return rgba;}')=>`
${shade}
@group(0) @binding(0) var image: texture_2d<f32>;
@vertex fn vertex(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
  return vec4f(f32((i<<1u)&2u)*2.-1.,f32(i&2u)*2.-1.,0.,1.);
}
@fragment fn pixel(@builtin(position) p:vec4f)->@location(0) vec4f {
  let rgba=vec4u(round(textureLoad(image,vec2i(p.xy),0)*255.0));
  return vec4f(shade(rgba)&vec4u(255u))/255.0;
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
    check(Dimension===3 && Format===28 && Width>0 && Height>0 &&
      Number.isInteger(MipLevels) && MipLevels>=1 && MipLevels<=Math.floor(Math.log2(Math.max(Width,Height)))+1);
    check([COPY_DEST,RENDER_TARGET].includes(state));
    const size=[Width,Height];
    const tex=this.device.createTexture({size,mipLevelCount:MipLevels,format:'rgba8unorm',usage:
      GPUTextureUsage.COPY_DST|GPUTextureUsage.COPY_SRC|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT});
    this.resources.push(tex);
    return {state,size,tex,levels:MipLevels};
  }
  ResourceBarrier(r,before,after){
    check(r.state===before && ((before===COPY_DEST&&after===PIXEL_SHADER_RESOURCE)||
      (before===RENDER_TARGET&&after===COPY_SOURCE)));
    r.state=after; // WebGPU provides the actual synchronization between passes.
  }
  CopyTextureRegion(dest,src,rowPitch,level=0,offset=0){
    const upload=!!dest.tex;
    const r=upload?dest:src;
    const size=mipSize(r,level);
    check(offset%512===0 && r.state===(upload?COPY_DEST:COPY_SOURCE) && rowPitch%256===0 && rowPitch>=size[0]*4);
    const footprint={offset,buffer:upload?src:dest,bytesPerRow:rowPitch};
    check(footprint.buffer.size>=offset+rowPitch*size[1]);
    if(upload)this.encoder.copyBufferToTexture(footprint,{texture:r.tex,mipLevel:level},size);
    else this.encoder.copyTextureToBuffer({texture:r.tex,mipLevel:level},footprint,size);
  }
  OMSetRenderTargets(target,level=0){
    check(target.state===RENDER_TARGET);this.target=target;this.dstLevel=level;
  }
  SetGraphicsRootDescriptorTable(slot,r,level=0){
    check(slot===0 && r.state===PIXEL_SHADER_RESOURCE);this.input=r;this.srcLevel=level;
  }
  IASetIndexBuffer(buffer,format){
    check((buffer.usage&GPUBufferUsage.INDEX)&&[42,57].includes(format));
    this.index={buffer,format:format===57?'uint16':'uint32'};
  }
  DrawIndexedInstanced(count,instances,start,base,first){
    check(this.index&&count===3&&instances===1&&start===0&&base===0&&first===0);
    check(this.index.buffer.size>=count*(this.index.format==='uint16'?2:4));
    this.draw(pass=>{
      pass.setIndexBuffer(this.index.buffer,this.index.format);
      pass.drawIndexed(count,instances,start,base,first);
    });
  }
  DrawInstanced(vertices,instances,start,first){
    check(vertices===3 && instances===1 && start===0 && first===0);
    this.draw(pass=>pass.draw(vertices,instances,start,first));
  }
  draw(issue){
    check(this.target?.state===RENDER_TARGET && this.input?.state===PIXEL_SHADER_RESOURCE);
    const dst=mipSize(this.target,this.dstLevel);
    check(mipSize(this.input,this.srcLevel).every((n,i)=>dst[i]===n));
    const group=this.device.createBindGroup({layout:this.pipeline.getBindGroupLayout(0),
      entries:[{binding:0,resource:this.input.tex.createView({baseMipLevel:this.srcLevel,mipLevelCount:1})}]});
    const pass=this.encoder.beginRenderPass({colorAttachments:[{
      view:this.target.tex.createView({baseMipLevel:this.dstLevel,mipLevelCount:1}),loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]}]});
    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0,group);
    issue(pass);
    pass.end();
  }
}
function mipSize(r,level){
  check(Number.isInteger(level)&&level>=0&&level<r.levels);
  return r.size.map(n=>Math.max(1,n>>level));
}
export async function render(device,pixels,width,height){
  return (await renderLevels(device,[{data:pixels,width,height}]))[0];
}
export async function renderLevels(device,levels,shade){
  const {width,height}=levels[0];
  let bytes=0;
  const footprints=levels.map(({data,width:w,height:h},i)=>{
    check(w===Math.max(1,width>>i) && h===Math.max(1,height>>i) && data.length===4*w*h);
    const pitch=Math.ceil(w*4/256)*256;
    const offset=Math.ceil(bytes/512)*512;
    bytes=offset+pitch*h;
    return {pitch,offset};
  });
  const staging=new Uint8Array(bytes);
  levels.forEach(({data,width:w,height:h},i)=>{
    const {offset,pitch}=footprints[i];
    for(let y=0;y<h;y++)staging.set(data.subarray(y*w*4,(y+1)*w*4),offset+y*pitch);
  });
  const module=device.createShaderModule({code:shader(shade)});
  const pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vertex'},
    fragment:{module,entryPoint:'pixel',targets:[{format:'rgba8unorm'}]}});
  const list=new CommandList(device,pipeline);
  const desc={Dimension:3,Width:width,Height:height,Format:28,MipLevels:levels.length};
  device.pushErrorScope('validation');
  let scope=true;
  try{
    const upload=device.createBuffer({size:bytes,usage:GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST});
    list.resources.push(upload);
    const readback=device.createBuffer({size:bytes,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    list.resources.push(readback);
    device.queue.writeBuffer(upload,0,staging);
    const src=list.CreateCommittedResource(desc,COPY_DEST);
    const dst=list.CreateCommittedResource(desc,RENDER_TARGET);
    footprints.forEach(({pitch,offset},i)=>list.CopyTextureRegion(src,upload,pitch,i,offset));
    const indices=device.createBuffer({size:8,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST});
    list.resources.push(indices);
    device.queue.writeBuffer(indices,0,new Uint16Array([0,1,2,0]));
    list.IASetIndexBuffer(indices,57);
    list.ResourceBarrier(src,COPY_DEST,PIXEL_SHADER_RESOURCE);
    for(let i=0;i<levels.length;i++){
      list.OMSetRenderTargets(dst,i);
      list.SetGraphicsRootDescriptorTable(0,src,i);
      list.DrawIndexedInstanced(3,1,0,0,0);
    }
    list.ResourceBarrier(dst,RENDER_TARGET,COPY_SOURCE);
    footprints.forEach(({pitch,offset},i)=>list.CopyTextureRegion(readback,dst,pitch,i,offset));
    device.queue.submit([list.encoder.finish()]);
    scope=false;
    const error=await device.popErrorScope();
    if(error)throw Error(error.message);
    await readback.mapAsync(GPUMapMode.READ);
    const mapped=new Uint8Array(readback.getMappedRange());
    const result=levels.map(({width:w,height:h},i)=>{
      const {offset,pitch}=footprints[i];
      const pixels=new Uint8Array(4*w*h);
      for(let y=0;y<h;y++)pixels.set(mapped.subarray(offset+y*pitch,offset+y*pitch+w*4),y*w*4);
      return pixels;
    });
    readback.unmap();
    return result;
  }finally{
    if(scope)await device.popErrorScope();
    list.resources.forEach(r=>r.destroy());
  }
}
