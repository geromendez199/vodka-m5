import {mountLocal} from './local.mjs';
mountLocal();
import {parallel} from './job.mjs';
import {skyline,tint,width,height,verify} from './fixture.mjs';
import {translate,checkShader,loadShader} from './shader.mjs';
import {loadTexture} from './texture.mjs';
import {audit} from './audit.mjs';
const $=id=>document.getElementById(id);
const source=skyline(),ctx=$('view').getContext('2d');
function paint(bytes){ctx.putImageData(new ImageData(new Uint8ClampedArray(bytes),width,height),0,0)}
const original=source.slice();
for(let i=3;i<original.length;i+=4)original[i]=255;
paint(original);
let views;
$('viewMode').onchange=()=>{
  if(views)paint(views[$('viewMode').value]);
};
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
 const name=$('profile').value; $('profile').disabled=true; $('code').textContent=''; $('city').hidden=true; views=null;
 $('viewMode').disabled=true;
 $('texture').textContent='Cargando';
 $('cpu').textContent='Pendiente';$('gpu').textContent='Pendiente';$('mode').textContent='Preparando';
 $('note').textContent='Reconstruyendo la textura con el módulo Rust de VODKA…';
 paint(original);
 let d,stage='texture';
 try{
   const {levels,tiled}=await loadTexture();
   const decoded=levels[0].data;
   const raw=tiled.slice(-decoded.length);
   for(let i=3;i<raw.length;i+=4)raw[i]=255;
   views={raw,decoded};
   $('viewMode').value='decoded';
   $('viewMode').disabled=false;
   $('finalView').disabled=true;
   paint(decoded);
   $('texture').textContent='10 niveles correctos';
   stage='cpu';
   $('cpu').textContent='En curso';
   $('note').textContent='Aplicando luz a la imagen reconstruida…';
   let shared=Boolean(window.crossOriginIsolated && typeof SharedArrayBuffer!=='undefined');
   let out;
   if(shared){
     try{out=await parallel(decoded,tint,true,dispatch)}
     catch{shared=false}
   }
   if(!shared)out=await parallel(decoded,tint,false,dispatch);
   $('mode').textContent=shared?'2 · memoria compartida':'2 · transferencia';
   verify(decoded,out);
   $('cpu').textContent='131.072 píxeles correctos';
   stage='gpu';
   $('gpu').textContent='Dibujando…';
   const shader=translate(await loadShader(),name);
   $('code').textContent=shader.asm+'\n'+shader.wgsl;
   const adapter=await navigator.gpu?.requestAdapter();
   if(!adapter)throw Error('No se encontró un adaptador WebGPU');
   d=await adapter.requestDevice();
   const gpu=await checkShader(d,[{data:out,width,height},...levels.slice(1)],shader);
   $('finalView').textContent='WebGPU · '+shader.label+' + luz AVX2';
   $('city').href='./index.html?shader='+name; $('city').hidden=false;
   views.final=gpu[0];
   $('finalView').disabled=false;
   $('viewMode').value='final';
   paint(views.final);
   $('gpu').textContent='699.052 bytes correctos';
   $('note').textContent='10 de 10 niveles verificados. La luz AVX2 se aplicó al nivel de máxima resolución.';
 }catch(error){
   $(stage).textContent='Sin verificar';
   if(stage==='texture')$('cpu').textContent='Sin ejecutar';
   if(stage!=='gpu')$('gpu').textContent='Sin ejecutar';
   $('note').textContent=String(error.message||error).slice(0,180);
 }finally{d?.destroy();$('profile').disabled=false;$('run').disabled=false}
};
$('input').onchange=async event=>{
 const file=event.target.files[0];
 if(!file)return;
 event.target.value='';
 $('input').disabled=true;
 $('result').textContent='Leyendo la tabla local…';
 try{
   if(file.size>64*1024*1024)throw Error('El límite es de 64 MiB.');
   const bytes=new Uint8Array(await file.arrayBuffer());
   const r=audit(bytes),needs=requirements(bytes,r);
   const libs=Object.entries(r.libraries).sort((a,b)=>b[1].length-a[1].length);
   $('result').textContent='PE32+ x86-64 · '+r.imports+' importaciones · '+libs.length+' bibliotecas\n'+
     (r.delayed?'Además hay importaciones diferidas sin analizar.\n':'')+
     coverage(r)+' de '+r.imports+' nombres coinciden con el perfil del laboratorio.\n'+
     'Imagen en memoria · '+(needs.size/1048576).toFixed(2)+' MiB  '+needs.issues.join(' · ')+'\n'+
     (needs.missing.length?'Primeras dependencias pendientes\n'+needs.missing.slice(0,12).join('\n')+'\n':'')+
     libs.map(([name,entries])=>name+' · '+entries.length).join('\n')+
     '\nNo se cargó ni ejecutó este programa.';
 }catch(error){$('result').textContent=String(error.message||error)}
 finally{$('input').disabled=false}
};
$('dx').onchange=async event=>{
 const file=event.target.files[0];
 if(!file)return;
 event.target.value='';
 $('dx').disabled=true;
 try{
   if(file.size>4194304)throw Error('El límite es de 4 MiB.');
   const bytes=new Uint8Array(await file.arrayBuffer());
   $('metadata').textContent=(await loadShader())(1,bytes);
   try{
     const {calls,ops}=inspectIR(bytes);
     $('metadata').textContent+='\n'+calls+' instrucciones CALL · '+ops.length+' operadores DXIL declarados\n'+ops.join('\n');
   }catch{$('metadata').textContent+='\nNo se pudo decodificar el módulo LLVM'}
   try{$('metadata').textContent+='\n'+binaryShader(bytes)}catch{$('metadata').textContent+='\nFuera del perfil de traducción binaria'}
 }catch(e){$('metadata').textContent=String(e.message)}
 finally{$('dx').disabled=false}
};

import {boot,coverage,requirements} from './loader.mjs';
import {compute,verifyFrame,computeSource} from './compute.mjs';
$('boot').onclick=async()=>{
 const canvas=$('frame'),status=$('bootStatus');
 const draw=data=>canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),128,64),0,0);
 const chain=$('kernel').value==='chain';
 const negative=$('kernel').value==='invert';
 const modern=$('model').value!=='60';
 $('model').disabled=true;
 $('kernel').disabled=$('boot').disabled=$('save').disabled=$('restore').disabled=true;canvas.hidden=true;
 $('translated').textContent='';
 status.textContent='Ejecutando…';
 $('calls').textContent='';
 let device,stage='x86-64';
 try{
   const {data,trace,steps,report}=boot();
   verifyFrame(data,false);draw(data);canvas.hidden=false;
   $('calls').textContent='PE64 · '+report.imports+' importaciones · '+report.descriptors+' DLL · '+trace.join(' → ');
   status.textContent=steps+' instrucciones · CPU verificada';
   stage='DXIL';
   $('translated').textContent=computeSource(negative,modern)+(chain?'\n\n// Segundo módulo\n'+computeSource(true,modern):'');
   stage='WebGPU';
   const adapter=await navigator.gpu?.requestAdapter();
   if(!adapter)throw Error('Adaptador no disponible');
   device=await adapter.requestDevice();
   const pixels=await compute(device,data,true,negative,modern,chain);
   if(chain){
     verifyFrame(pixels.map((v,i)=>i%4===3?v:255-v),true);
   }else if(negative){
     if(!pixels.every((v,i)=>v===(i%4===3?data[i]:255-data[i])))throw Error('Error en negativo');
   }else verifyFrame(pixels,true);
   draw(pixels);
   status.textContent+=' · WebGPU verificado · ExecuteIndirect · 8192 píxeles';
 }catch(e){
   status.textContent=(stage==='WebGPU'?status.textContent+' · ':'')+stage+' sin verificar · '+e.message;
 }finally{device?.destroy();$('model').disabled=false;$('kernel').disabled=$('boot').disabled=false;$('save').disabled=canvas.hidden;$('restore').disabled=false}
};

import {runLocal} from './loader.mjs';
import {player,saveFrame,restoreFrame,testAudio} from './services.mjs';
import {inspectIR} from './bitstream.mjs';
import {binaryShader} from './binary.mjs';
$('localPE').onchange=async event=>{
 const file=event.target.files[0];
 if(!file)return;
 event.target.value='';
 const status=$('peStatus');
 try{
   if(file.size>16*1024*1024)throw Error('Límite de 16 MiB');
   const result=runLocal(new Uint8Array(await file.arrayBuffer()));
   status.textContent=result.steps+' instrucciones · retorno '+result.exit+' · '+result.trace.length+' llamadas';
 }catch(e){status.textContent='Ejecución detenida · '+e.message}
};
$('audio').onclick=async()=>{
 try{await testAudio();$('service').textContent='Reproducción PCM finalizada'}
 catch(e){$('service').textContent=e.message}
};
$('save').onclick=()=>{
 try{
   const data=$('frame').getContext('2d').getImageData(0,0,128,64).data;
   saveFrame(localStorage,data);
   $('service').textContent=player.name+' · cuadro guardado en este navegador';
 }catch(e){$('service').textContent=e.message}
};
$('restore').onclick=()=>{
 try{
   const data=restoreFrame(localStorage);
   $('frame').getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),128,64),0,0);
   $('frame').hidden=false;
   $('bootStatus').textContent='Cuadro recuperado de '+player.name;
   $('calls').textContent=$('translated').textContent='';
   $('service').textContent='32.768 bytes recuperados';
 }catch(e){$('service').textContent=e.message}
};
