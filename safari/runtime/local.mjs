import {compare} from './compare.mjs';
import {artwork} from './texture.mjs';
import {decodeDDS} from './dds.mjs';
import {profiles,loadShader,translate,checkShader} from './shader.mjs';

export async function effect(level,name,gpu){
 let device;
 try{
   const adapter=await gpu?.requestAdapter();
   if(!adapter)throw Error('WebGPU no disponible');
   const shader=translate(await loadShader(),name);
   device=await adapter.requestDevice();
   const [data]=await checkShader(device,[level],shader);
   return {data,status:'WebGPU · verificado con CPU'};
 }catch(error){
   const data=level.data.slice(),pixel=profiles[name].pixel;
   for(let i=0;i<data.length;i+=4){
     const [r,g,b]=pixel(data[i],data[i+1],data[i+2]);
     data[i]=r;data[i+1]=g;data[i+2]=b;
   }
   return {data,status:'CPU · '+String(error.message).slice(0,90)};
 }finally{device?.destroy()}
}

export function sample(){
 const [{width,height,data}]=artwork();
 const buf=new ArrayBuffer(128+data.length);
 new Uint32Array(buf,0,32).set([0x20534444,124,0x100f,height,width,width*4]);
 new Uint32Array(buf,76,9).set([32,65,0,32,255,65280,16711680,0xff000000,4096]);
 new Uint8Array(buf,128).set(data);
 return decodeDDS(buf);
}

export function mountLocal(){
 const $=id=>document.getElementById(id);
 const canvas=$('localView'),pick=$('dds'),select=$('localEffect'),save=$('png');
 const view=$('comparison');
 let level,url,filtered;

 async function show(){
   $('sample').disabled=pick.disabled=view.disabled=select.disabled=true;
   save.hidden=canvas.hidden=true;
   if(url)URL.revokeObjectURL(url);
   $('localStatus').textContent='Procesando…';
   try{
     if(!level){
       const file=pick.files[0];
       if(file.size>32*1024*1024)throw Error('Límite de 32 MiB');
       level=decodeDDS(await file.arrayBuffer());
     }
     const {width,height,format}=level;
     if(filtered?.level!==level||filtered.name!==select.value){
       const result=select.value==='original'?{data:level.data,status:'Original'}:
       await effect(level,select.value,navigator.gpu);
       filtered={level,name:select.value,...result};
     }
     let {data,status}=filtered;
     if(select.value!=='original'&&view.value!=='full'){
       const mix=await compare(level.data,data,view.value);
       data=mix.data;status+=' · '+mix.path;
     }
     canvas.width=width;canvas.height=height;
     canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data.buffer),width,height),0,0);
     canvas.hidden=false;
     const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
     if(!blob)throw Error('No se pudo exportar el PNG');
     save.href=url=URL.createObjectURL(blob);
     save.hidden=false;
     $('localStatus').textContent=format+' · '+width+' × '+height+' · '+status;
   }catch(e){$('localStatus').textContent=e.message}
   finally{pick.value='';$('sample').disabled=pick.disabled=false;select.disabled=!level;view.disabled=!level||select.value==='original'}
 }
 $('sample').onclick=()=>{level=sample();select.value='neon';return show()};
 pick.onchange=()=>{if(pick.files.length){level=filtered=null;show()}};
 select.onchange=view.onchange=show;
}
