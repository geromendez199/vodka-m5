import assert from 'node:assert/strict';
import {move,tour,street,spawn,metrics} from './motion.mjs';
let car=spawn();
for(let i=0;i<1200;i++){
 move(car,1,0,1/60);
 assert(street(car.x,car.z));
}
assert(car.z<0 && car.z>=-201);
car=spawn();move(car,-1,0,1);assert(car.z>28);
car=spawn();move(car,1,1,.5);assert(car.x>2.5);
for(let t=0;t<60;t+=.01){
 const {x,z}=tour(t);assert(street(x,z));
}
assert.equal(tour(0).x,tour(60).x);
assert.equal(metrics([20,20,20]),'50.0 FPS · P95 20.0 ms');
assert(!street(20,20));
assert(!street(202,0));
for(const fps of [20,30,60,120]){
 const c=spawn();
 for(let j=0;j<fps*90;j++){
   move(c,Math.sin(j/fps),Math.cos(j/(fps*3)),1/fps);
   assert(street(c.x,c.z));
   assert(c.speed<=34 && c.speed>=-9);
 }
}
for(const t of [15,30,45,60]){
 const a=tour(t-.001),b=tour(t);
 assert(Math.hypot(a.x-b.x,a.z-b.z)<.01);
}

import guest from './guest.mjs';
import {entry,compileVelocity,translate} from './bridge.mjs';
import {nativeVelocity} from './motion.mjs';
const velocity=await compileVelocity(guest);
for(const f of [24,30,60,120]){
  const car=spawn(),control=spawn();
  for(let i=0;i<60*f;i++){
    const pedal=Math.sin(i*.011), steer=Math.cos(i*.017);
    assert.equal(velocity(car.speed,pedal,10,1/f),nativeVelocity(car.speed,pedal,10,1/f));
    move(car,pedal,steer,1/f,velocity);
    move(control,pedal,steer,1/f);
  }
  assert.deepEqual(car,control);
}
for(const size of [0,55,512])assert.throws(()=>entry(guest.slice(0,size)));
for(const bytes of [[0x90],[0xf2,15,89,0,195],[0xf2,15,89,202],[0xf2,15,255,255,195]])
  assert.throws(()=>translate(bytes));
import {inspect} from './inspect.mjs';
const blob=new Blob([guest]);
let read=0;
assert.match(await inspect({size:blob.size,slice(a,b){read+=b-a;return blob.slice(a,b)}}),/PE32\+ · x86-64/);
assert.equal(read,200);
await assert.rejects(inspect(blob.slice(0,64)));
await assert.rejects(inspect(new Blob([new Uint8Array(512)])));
const corrupt=guest.slice();
corrupt.fill(255,60,64);
await assert.rejects(inspect(new Blob([corrupt])));
const unary=async op=>(await WebAssembly.instantiate(translate([0xf2,15,op,193,195]))).instance.exports.run;
assert.equal((await unary(0x51))(0,81),9);
assert.equal((await unary(0x10))(1,7),7);
assert.equal((await unary(0x11))(1,7),1);
assert.throws(()=>translate([0xf2,15,0x10,0xc7,195]),/sin inicializar/);
