'use strict';
const $ = id => document.getElementById(id);
const bar = document.querySelector('progress');
let canvas = document.querySelector('canvas');
let active = false, cancelled = false, report = '';
function surface() {
  const next = canvas.cloneNode(false);
  canvas.replaceWith(next);
  canvas = next;
  return next;
}
function preview() {
  const c = surface().getContext('2d');
  const sky = c.createLinearGradient(0,0,0,720);
  ['#241249','#a13781','#ff936f','#281843','#100e2d'].forEach((color,i)=>sky.addColorStop(i/4,color));
  return t => {
    c.fillStyle=sky; c.fillRect(0,0,1280,720);
    c.fillStyle='#ffe488'; c.beginPath(); c.arc(640,304,163,0,Math.PI*2); c.fill();
    for(let j=0;j<10;j++){c.fillStyle='#f57977'; c.fillRect(460,265+j*16,360,2+j*.85)}
    for(let layer=0;layer<2;layer++){
      c.fillStyle=layer?'#21153b':'#60305e';
      for(let x=0;x<1280;x+=29){
        const h=55+Math.abs(x-640)*(.12+.29*Math.abs(Math.sin(x*76+layer)))-layer*35;
        c.fillRect(x,420-h,30,h+1);
        c.fillStyle='#fc8baa';c.fillRect(x+8,429-h,4,5);c.fillStyle=layer?'#21153b':'#60305e';
      }
    }
    c.fillStyle='#151127';c.fillRect(0,420,1280,300);
    c.strokeStyle='#963573';c.lineWidth=2;
    for(let i=-16;i<=16;i++){c.beginPath();c.moveTo(640,420);c.lineTo(640+i*98,720);c.stroke()}
    for(let i=0;i<18;i++){const y=420+300*((i+t*.004)%18/18)**3;c.strokeRect(0,y,1280,1)}
    c.fillStyle='#211c39';c.beginPath();c.moveTo(640,415);c.lineTo(1090,720);c.lineTo(190,720);c.fill();
    for(const d of [-1,1]){
      c.strokeStyle='#85efff';c.lineWidth=6;c.beginPath();c.moveTo(640,420);c.lineTo(640+d*450,720);c.stroke();
      for(let i=0;i<8;i++){const z=((i+t*.003)%8/8)**2;c.fillStyle='#ffe1bc';c.fillRect(640+d*z*145,420+300*z,10*z,44*z)}
    }
  };
}
preview()(0);
const code = `
@group(0) @binding(0) var<uniform> seconds: f32;
@vertex fn vertex(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
  return vec4f(f32((i<<1u)&2u)*2.-1., f32(i&2u)*2.-1.,0.,1.);
}
@fragment fn fragment(@builtin(position) p:vec4f)->@location(0) vec4f {
  let uv=(p.xy-vec2f(640.,420.))/720.;
  let x=abs(uv.x);
  var col=mix(vec3f(.13,.06,.28),vec3f(1.,.45,.38),smoothstep(-.59,0.,uv.y));
  let r=length(uv+vec2f(0.,.16));
  col+=vec3f(.28,.08,.01)*exp(-7.*r);
  if(r<.22 && (uv.y < -.21 || fract(uv.y*42.)>.27)){col=vec3f(1.,.86,.48);}
  for(var i=0;i<2;i++){
    let n=f32(i);
    let id=floor(uv.x*25.+n*.5);
    let h=.04+x*(.14+.34*fract(sin(id*17.+n)*4347.))-n*.04;
    if(uv.y > -h){
      col=mix(vec3f(.34,.14,.32),vec3f(.1,.07,.2),n);
      if(fract(uv.x*110.)<.25 && fract(uv.y*64.)<.19){col+=vec3f(.45,.21,.12);}
    }
  }
  if(uv.y>0.){
    let depth=1./max(.002,uv.y);
    let side=x*depth;
    let lane=fract(depth*.55+seconds*2.);
    col=vec3f(.08,.055,.16);
    if(lane<.035 || fract(side*3.)<.025){col=vec3f(.65,.17,.5);}
    if(side<1.5){col=vec3f(.13,.11,.23);}
    if(abs(side-.49)<.022 && lane<.46){col=vec3f(1.,.87,.7);}
    col+=vec3f(.3,.91,1.)*exp(-42.*abs(side-1.5));
  }
  return vec4f(col,1.);
}`;
async function graphics() {
  const adapter=await navigator.gpu?.requestAdapter();
  if(!adapter) throw Error('Sin adaptador');
  const d=await adapter.requestDevice();
  try {
    const ctx=surface().getContext('webgpu'), format=navigator.gpu.getPreferredCanvasFormat();
    ctx.configure({device:d,format});
    const module=d.createShaderModule({code});
    const pipeline=await d.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vertex'},fragment:{module,entryPoint:'fragment',targets:[{format}]}});
    const buffer=d.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    const group=d.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer}}]});
    let failed=false;
    d.lost.then(()=>failed=true);
    d.onuncapturederror=()=>failed=true;
    return {close:()=>d.destroy(),async draw(t){
      if(failed) throw Error('GPU perdida');
      d.queue.writeBuffer(buffer,0,new Float32Array([t/1000]));
      const enc=d.createCommandEncoder();
      const pass=enc.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]}]});
      pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.draw(3);pass.end();
      d.queue.submit([enc.finish()]);
      await d.queue.onSubmittedWorkDone();
      if(failed) throw Error('GPU perdida');
    }};
  } catch(e){d.destroy();throw e}
}
async function checks(){
  try{
    // (module (func (export "add") (param i32 i32) (result i32) local.get 0 local.get 1 i32.add))
    const bytes=[0,97,115,109,1,0,0,0,1,7,1,96,2,127,127,1,127,3,2,1,0,7,7,1,3,97,100,100,0,0,10,9,1,7,0,32,0,32,1,106,11];
    const {instance}=await WebAssembly.instantiate(new Uint8Array(bytes));
    $('wasm').textContent=instance.exports.add(19,23)===42?'Ejecutado':'Error';
  }catch{$('wasm').textContent='No disponible'}
  try{
    const dir=await navigator.storage.getDirectory(), name=crypto.randomUUID();
    const f=await dir.getFileHandle(name,{create:true});
    try {
      const writer=await f.createWritable();
      await writer.write('lab');await writer.close();
      if(await (await f.getFile()).text()!=='lab')throw Error();
    } finally {await dir.removeEntry(name)}
    $('disk').textContent='Lectura y escritura';
  }catch{$('disk').textContent='Sin verificar'}
}
document.querySelector('input').onchange=async e=>{
  const file=e.target.files[0]; if(!file)return;
  try{
    const bytes=await file.slice(0,64).arrayBuffer();
    $('file').textContent=bytes.byteLength+' bytes leídos';
  }catch{$('file').textContent='Error de lectura'}
  e.target.value='';
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelled=true});
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
$('start').onclick=async()=>{
  if(active){cancelled=true;return}
  active=true;cancelled=false;
  $('start').textContent='Cancelar';
  $('share').hidden=true;
  $('fps').textContent=$('tail').textContent='—';$('time').textContent='0 s';bar.value=0;
  $('status').textContent='Comprobando el dispositivo…';
  let engine;
  try{
    await checks();
    try{
      engine=await graphics();await engine.draw(0);
      $('gpu').textContent='Dibujo ejecutado';$('mode').textContent='WebGPU · 720p';
    }catch{
      engine?.close();engine={draw:preview()};
      $('gpu').textContent='Sin verificar';$('mode').textContent='Canvas 2D · 720p';
    }
    $('status').textContent='Midiendo… Mantené esta pestaña visible.';
    const samples=[];
    let first=await frame(), last=first;
    while(last-first<10000){
      if(cancelled)throw Error();
      await engine.draw(last-first);
      const now=await frame();
      if(cancelled)throw Error();
      samples.push(now-last);last=now;
      bar.value=last-first;
      $('time').textContent=Math.floor((last-first)/1000)+' s';
      $('fps').textContent=(samples.length*1000/(last-first)).toFixed(1);
    }
    samples.sort((a,b)=>a-b);
    $('tail').textContent=samples[Math.ceil(samples.length*.95)-1].toFixed(1);
    report='VODKA Safari Lab · '+$('mode').textContent+' · '+$('fps').textContent+' FPS · P95 '+$('tail').textContent+' ms · WebAssembly '+$('wasm').textContent+' · Almacenamiento '+$('disk').textContent;
    $('status').textContent='Prueba completa. '+report;
    $('share').hidden=false;
  }catch{
    $('fps').textContent=$('tail').textContent='—';bar.value=0;
    $('status').textContent=cancelled?'Prueba cancelada. Volvé a iniciarla.':'Se interrumpió el dibujo. Reintentá la prueba.';
  }finally{
    engine?.close?.();active=false;$('start').textContent='Repetir prueba · 10 s';
  }
};
$('share').onclick=async()=>{
  try{
    if(navigator.share)await navigator.share({text:report});
    else {await navigator.clipboard.writeText(report);$('status').textContent='Informe copiado.'}
  }catch(e){if(e.name!=='AbortError')$('status').textContent=report}
};
