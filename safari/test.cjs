const vm=require('node:vm'), assert=require('node:assert/strict');
const nodes={};
const node=id=>nodes[id]??={};
node('rows').insertAdjacentHTML=(_,s)=>node('rows').innerHTML+=s;
const canvas=node('canvas');
const noop=()=>{};
canvas.cloneNode=()=>canvas;
canvas.replaceWith=noop;
canvas.getContext=()=>new Proxy({createLinearGradient:()=>({addColorStop:noop})},{get: (obj,k)=>obj[k]||noop});
let elapsed=0;
const document={getElementById:node,querySelector:node,addEventListener:noop};
const navigator={};
vm.runInNewContext(require('fs').readFileSync(__dirname+'/lab.js','utf8'),{document,performance,navigator,GPUBufferUsage:{UNIFORM:1,COPY_DST:2},requestAnimationFrame:cb=>cb(elapsed+=20)});
(async()=>{
  await node('start').onclick();
  assert.equal(node('fps').textContent,'50.0');
  assert.equal(node('tail').textContent,'20.0');
  assert.match(node('wasm').textContent,/1 M sumas/);
  assert.match(node('memory').textContent,/32 MiB/);
  for(const h of [360,540,720,1080]) assert.ok(node('rows').innerHTML.includes(h+'p'));
  assert.equal(canvas.width,1920);
  node('plan').value='steady';
  await node('start').onclick();
  assert.equal(canvas.width,1280);
  assert.equal(node('time').textContent,'63 s');
  assert.equal(node('rows').innerHTML.match(/<tr>/g).length,8);
  assert.match(node('mode').textContent,/Canvas 2D/);
  await node('input').onchange({target:{files:[new Blob(['a'.repeat(100)])]}});
  assert.equal(node('file').textContent,'64 bytes leídos');
  const pending=node('start').onclick();
  await node('start').onclick();
  await pending;
  assert.equal(node('fps').textContent,'—');
  const heights=new Set();
  let shared='';
  const queue={
    writeBuffer(_,offset,values){heights.add(values[1]);assert.equal(values[1],canvas.height)},
    submit:noop,onSubmittedWorkDone:()=>Promise.resolve()
  };
  const device={
    queue,lost:new Promise(noop),destroy:noop,
    createShaderModule:noop,createBuffer:noop,createBindGroup:noop,
    createRenderPipelineAsync:async()=>({getBindGroupLayout:noop}),
    createCommandEncoder:()=>({finish:noop,beginRenderPass:()=>({setPipeline:noop,setBindGroup:noop,draw:noop,end:noop})})
  };
  canvas.getContext=()=>({configure:noop,getCurrentTexture:()=>({createView:noop})});
  navigator.gpu={requestAdapter:async()=>({requestDevice:async()=>device}),getPreferredCanvasFormat:()=> 'bgra8unorm'};
  navigator.share=async({text})=>shared=text;
  node('power').value='Desactivado';
  node('plan').value='sweep';
  await node('start').onclick();
  await node('share').onclick();
  assert.match(shared,/WebGPU · Bajo consumo Desactivado/);
  assert.match(shared,/1080p · 50.0 FPS/);
  assert.deepEqual([...heights].sort((a,b)=>a-b),[360,540,720,1080]);
})();
