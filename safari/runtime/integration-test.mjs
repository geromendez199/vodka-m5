import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runLocal,boot} from './loader.mjs';
import {ramp,invert} from './binary-code.mjs';
import {binaryShader} from './binary.mjs';
import {Heap} from './host.mjs';
import {userCall,userNames,player,saveFrame,restoreFrame,submitPCM} from './services.mjs';
assert.match(binaryShader(ramp),/4278255615u/);
assert.match(binaryShader(invert),/16777215u/);
for(const n of [0,32,100,ramp.length-1])assert.throws(()=>binaryShader(ramp.slice(0,n)));
const heap=new Heap(1),p=BigInt(heap.XMemAllocDefault(8));
const bytes=heap.view(Number(p)),v=new DataView(bytes.buffer,bytes.byteOffset);
for(const [i,name] of userNames.entries()){
 bytes.fill(255);
 assert.equal(userCall(name,heap,1n,p),0);
 assert.equal(i<2?v.getBigUint64(0,true):i===2?v.getUint8(0):v.getUint32(0,true),[1n,player.id,0,0][i]);
 assert.notEqual(userCall(name,heap,2n,p),0);
}
const store=new Map();
const api={setItem:store.set.bind(store),getItem:store.get.bind(store)};
assert.throws(()=>restoreFrame(api));
const frame=boot().data;
saveFrame(api,frame);assert.deepEqual(restoreFrame(api),frame);
let started=false;
const samples=new Float32Array(3);
submitPCM({createBuffer:()=>({getChannelData:()=>samples}),createBufferSource:()=>({connect(){},start(){started=true}})},[-32768,0,16384],48000);
assert(started);assert.deepEqual([...samples],[-1,0,0.5]);
if(process.env.LOCAL_PE){
 const result=runLocal(readFileSync(process.env.LOCAL_PE));
 assert.equal(result.exit,42);assert.equal(result.steps,3);
 console.log('Independent PE64 returned 42');
}
console.log('Binary DXIL, user getters, frame storage and PCM OK');
import {kernel,names} from './win.mjs';
import {lookupNames} from './services.mjs';
const apiWin=kernel(heap);
for(const name of lookupNames){
 assert.equal(userCall(name,heap,name==='XUserFindUserById'?player.id:1n,p),0);
 assert.equal(v.getBigUint64(0,true),1n);
}
const alloc=apiWin('HeapAlloc',1n,8n,16n);
heap.view(alloc)[0]=99;
const resized=apiWin('HeapReAlloc',1n,8n,BigInt(alloc),32n);
assert.equal(heap.view(resized)[0],99);
assert.equal(heap.view(resized)[31],0);
assert.equal(apiWin('HeapSize',1n,0n,BigInt(resized)),32);
assert.equal(apiWin('HeapFree',1n,0n,BigInt(resized)),1);
assert.equal(apiWin('HeapFree',1n,0n,BigInt(resized)),0);
assert.equal(apiWin('GetLastError'),6);
apiWin('SetLastError',42n);
assert.equal(apiWin('GetLastError'),42);
assert.equal(apiWin('QueryPerformanceFrequency',p),1);
assert.equal(v.getBigUint64(0,true),1000000n);
assert.equal(apiWin('QueryPerformanceCounter',p),1);
for(const name of names.filter(x=>x.startsWith('Get')&&x!=='GetLastError'))assert(apiWin(name)>=0);
console.log('Win32 heap, clock, identifiers, errors and user lookup OK');
