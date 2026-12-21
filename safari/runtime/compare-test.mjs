import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compare,scalar,programs} from './compare.mjs';
const a=Uint8Array.from({length:65536*4},(_,i)=>i>>10);
const b=a.map((x,i)=>i%4===3?x:i>>2);
for(const mode of Object.keys(programs)){
 for(const n of [4,28,32,36,16380,16384,16388,a.length]){
   const x=a.subarray(0,n),y=b.subarray(0,n);
   const {data,path}=await compare(x,y,mode);
   assert.match(path,/SIMD/);
   assert.deepEqual(data,scalar(x,y,mode));
 }
}
if(process.env.COMPARE){
 const file=process.env.COMPARE;
 assert.deepEqual(readFileSync(file+'.bin'),Buffer.concat(Object.values(programs)));
 const rows=readFileSync(file+'.rows');
 assert.equal(rows.length,1280000);
 const col=k=>Uint8Array.from({length:320000},(_,i)=>rows[(i>>5)*128+k*32+(i%32)]);
 for(const [i,mode] of Object.keys(programs).entries())
   assert.deepEqual((await compare(col(0),col(1),mode)).data,col(i+2));
 console.log('20000 native vectors OK');
}
console.log('All 65536 byte pairs and partial blocks OK');
