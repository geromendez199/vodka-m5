import {parallel} from './job.mjs';
import {skyline,tint,width,height,verify} from './fixture.mjs';
import {render} from './d3d.mjs';
import {audit} from './audit.mjs';
const $=id=>document.getElementById(id);
const source=skyline(),ctx=$('view').getContext('2d');
function paint(bytes){ctx.putImageData(new ImageData(new Uint8ClampedArray(bytes),width,height),0,0)}
const original=source.slice();
for(let i=3;i<original.length;i+=4)original[i]=255;
paint(original);
function dispatch(job){
 return new Promise((resolve,reject)=>{
   const worker=new Worker('./shade-worker.js');
   const done=()=>{clearTimeout(timer);worker.terminate()};
   const timer=setTimeout(()=>{done();reject(Error('Tiempo agotado'))},15000);
   worker.onerror=()=>{done();reject(Error('No se pudo iniciar el trabajador'))};
   worker.onmessage=({data})=>{done();if(data.error)reject(Error(data.error));else resolve(data.result)};
   try{worker.postMessage(job,job.shared?[]:[job.source.buffer])}
   catch(e){done();reject(e)}
 });
}
$('run').onclick=async()=>{
 $('run').disabled=true;
 $('cpu').textContent='En curso';$('gpu').textContent='Pendiente';$('mode').textContent='Preparando';
 $('note').textContent='Comparando los dos lotes con la referencia…';
 paint(original);
 let d,stage='cpu';
 try{
   let shared=Boolean(window.crossOriginIsolated && typeof SharedArrayBuffer!=='undefined');
   let out;
   if(shared){
     try{out=await parallel(source,tint,true,dispatch)}
     catch{shared=false}
   }
   if(!shared)out=await parallel(source,tint,false,dispatch);
   $('mode').textContent=shared?'2 · memoria compartida':'2 · transferencia';
   verify(source,out);paint(out);
   $('cpu').textContent='131.072 píxeles correctos';
   stage='gpu';
   $('gpu').textContent='Dibujando…';
   const adapter=await navigator.gpu?.requestAdapter();
   if(!adapter)throw Error('No se encontró un adaptador WebGPU');
   d=await adapter.requestDevice();
   const gpu=await render(d,out,width,height);
   verify(source,gpu);paint(gpu);
   $('gpu').textContent='524.288 bytes correctos';
   $('note').textContent='Prueba completa. La imagen de WebGPU coincide con la referencia en todos los canales.';
 }catch(error){
   $(stage).textContent='Sin verificar';
   if(stage==='cpu')$('gpu').textContent='Sin ejecutar';
   $('note').textContent=String(error.message||error).slice(0,180);
 }finally{d?.destroy();$('run').disabled=false}
};
$('input').onchange=async event=>{
 const file=event.target.files[0];
 if(!file)return;
 event.target.value='';
 $('input').disabled=true;
 $('result').textContent='Leyendo la tabla local…';
 try{
   if(file.size>64*1024*1024)throw Error('El límite es de 64 MiB.');
   const r=audit(new Uint8Array(await file.arrayBuffer()));
   const libs=Object.entries(r.libraries).sort((a,b)=>b[1].length-a[1].length);
   $('result').textContent='PE32+ x86-64 · '+r.imports+' importaciones · '+libs.length+' bibliotecas\n'+
     (r.delayed?'Además hay importaciones diferidas sin analizar.\n':'')+
     libs.map(([name,entries])=>name+' · '+entries.length).join('\n')+
     '\nNo se cargó ni ejecutó este programa.';
 }catch(error){$('result').textContent=String(error.message||error)}
 finally{$('input').disabled=false}
};
