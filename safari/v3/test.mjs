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
