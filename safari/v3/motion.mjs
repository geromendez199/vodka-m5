export const step=48, edge=201;
export const spawn=()=>({x:2.5,z:28,yaw:0,speed:0,turn:0});
const dist=x=>Math.abs(x-step*Math.round(x/step));
export function street(x,z){
  return Math.max(Math.abs(x),Math.abs(z))<=edge && Math.min(dist(x),dist(z))<=7.6;
}
export const nativeVelocity=(speed,pedal,acceleration,dt)=>speed+pedal*acceleration*dt;
export function move(car,gas,steer,dt,velocity=nativeVelocity){
  const n=Math.ceil(dt*120);
  for(let i=0;i<n;i++){
    const t=dt/n;
    car.turn+=(steer-car.turn)*(1-Math.exp(-9*t));
    const a=gas*car.speed<0?20:gas<0?6:10;
    car.speed=Math.max(-9,Math.min(34,velocity(car.speed,gas,a,t)));
    car.speed=Math.sign(car.speed)*Math.max(0,Math.abs(car.speed)-(1.5+.006*car.speed**2)*t);
    car.yaw+=car.turn*Math.min(1.85,Math.abs(car.speed)*.16)*Math.sign(car.speed)*t;
    const x=car.x+Math.sin(car.yaw)*car.speed*t,z=car.z-Math.cos(car.yaw)*car.speed*t;
    if(street(x,z)){car.x=x;car.z=z}
    else {car.speed*=-.12;break}
  }
}
// Closed square with quarter-circle turns, parameterized by distance.
export function tour(seconds){
  const r=12, straight=96-2*r, quarter=straight+Math.PI*r/2;
  const s=seconds*quarter/15, k=Math.floor(s/quarter), local=s-k*quarter;
  const a=Math.max(0,local-straight)/r;
  let x=-48+r*(1-Math.cos(a)), z=48-r-Math.min(straight,local)-r*Math.sin(a);
  for(let i=0;i<k%4;i++) [x,z]=[-z,x];
  return {x,z,yaw:k*Math.PI/2+a,speed:quarter/15,turn:a?1:0};
}
export function metrics(samples){
  const sorted=samples.slice().sort((a,b)=>a-b);
  return (1000*samples.length/samples.reduce((a,b)=>a+b,0)).toFixed(1)+' FPS · P95 '+sorted[Math.ceil(.95*sorted.length)-1].toFixed(1)+' ms';
}
