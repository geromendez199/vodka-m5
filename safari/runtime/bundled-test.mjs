// Node harness for the exact JS bundles with a minimal DOM and worker adapter.
// Does not emulate browser policies, mobile drivers or the physical display.
import {Worker as Thread} from 'node:worker_threads';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {skyline,verify} from './fixture.mjs';
const root=process.env.DIST || new URL('..',import.meta.url).pathname;
const bundle=name=>readFileSync(resolve(root,name),'utf8');
const {create,globals}=await import(process.env.DAWN||'webgpu');
const gpu=create(['backend=vulkan']);
const timeout=setTimeout(()=>{console.error('timeout');process.exit(1)},30000);
for(const shared of [false,true]){
 const nodes={};
 const node=id=>nodes[id]??={};
 let image,workers=0;
 node('view').getContext=()=>({putImageData:data=>image=data});
 node("frame").getContext=()=>({putImageData:data=>assert.equal(data.data.length,32768)});
 class Worker{
   constructor(url){
     assert.equal(url,'./shade-worker.js');
     workers++;
     this.thread=new Thread(`
       const {parentPort}=require('node:worker_threads');
       globalThis.self=globalThis;
       globalThis.postMessage=(data,transfer)=>parentPort.postMessage(data,transfer);
       ${bundle(url)}
       parentPort.once('message',data=>self.onmessage({data}));
     `,{eval:true});
     this.thread.on('message',data=>this.onmessage({data}));
     this.thread.on('error',error=>this.onerror(error));
   }
   postMessage(data,transfer){this.thread.postMessage(data,transfer)}
   terminate(){this.thread.terminate()}
 }
 runInNewContext(bundle('probe.js'),{
   fetch:async name=>new Response(readFileSync(resolve(root,name))),
   ...globals,Worker,navigator:{gpu},document:{getElementById:node},window:{crossOriginIsolated:shared},
   ImageData:class {constructor(bytes){this.data=bytes}},setTimeout,clearTimeout,
   performance,atob,TextDecoder,Uint8Array,Uint8ClampedArray,SharedArrayBuffer
 });
 node('profile').value='negative';
 for(const model of ['60','66']){
 node('model').value=model;
 node('kernel').value='chain';
 await node("boot").onclick();
 assert.match(node("bootStatus").textContent,/WebGPU verificado/);
 assert.match(node('calls').textContent,/15 importaciones/);
 }
 await node('run').onclick();
 assert.equal(workers,2);
 assert.equal(node('gpu').textContent,'699.052 bytes correctos',node('note').textContent);
 assert.equal(node('mode').textContent,shared?'2 · memoria compartida':'2 · transferencia');
 verify(skyline(),image.data.map((v,i)=>i%4===3?v:255-v));
 assert.match(node('code').textContent,/v_xor_b32/);
 assert.equal(node('texture').textContent,'10 niveles correctos');
 node('viewMode').value='decoded';node('viewMode').onchange();
 const base=skyline();for(let i=3;i<base.length;i+=4)base[i]=255;
 assert.deepEqual(new Uint8Array(image.data),base);
 node('viewMode').value='raw';node('viewMode').onchange();
 assert.notDeepEqual(new Uint8Array(image.data),base);
 console.log(node('mode').textContent,node('note').textContent);
}
clearTimeout(timeout);
