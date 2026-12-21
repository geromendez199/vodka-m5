import {translate,checkShader,loadShader,profiles} from '../runtime/shader.mjs';
import {loadTexture} from '../runtime/texture.mjs';
import {getGamepadState} from '../runtime/host.mjs';
import {inspect} from './inspect.mjs';
import guest from './guest.mjs';
import {compileVelocity} from './bridge.mjs';
import * as T from 'three';
import {spawn,street,move,tour,metrics} from './motion.mjs';
const $=id=>document.getElementById(id);
const panel=$('panel'), screen=$('scene');
$('choose').onclick=()=>$('local').click();
$('local').onchange=async e=>{
 const file=e.target.files[0];
 if(!file)return;
 e.target.value='';
 $('choose').disabled=true;
 try{$('format').textContent=await inspect(file)}
 catch(error){$('format').textContent=error instanceof DOMException?'No se pudo leer el archivo.':error.message}
 finally{$('choose').disabled=false}
};
const ctx=screen.getContext('webgl2',{antialias:true,alpha:false}) ||
 screen.getContext('webgl2',{antialias:false,alpha:false});
if(!ctx){
  $('info').textContent='WebGL 2 no está disponible. Probá las pruebas de la v2.';
  panel.querySelectorAll('button').forEach(b=>b.hidden=true);panel.showModal();
  throw Error('WebGL 2');
}
const renderer=new T.WebGLRenderer({canvas:screen,context:ctx,antialias:true});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(65,1,.15,410);
scene.fog=new T.FogExp2(0xffa090,.009);
const sky=new T.Mesh(new T.SphereGeometry(340,32,20),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 v;
 void main(){
 vec3 n=normalize(v);
 float d=distance(n,normalize(vec3(.09,.155,-1.)));
 vec3 col=mix(vec3(1.,.59,.36),vec3(.84,.21,.53),smoothstep(.0,.26,n.y));
 col=mix(col,vec3(.17,.11,.46),smoothstep(.18,.65,n.y));
 col+=vec3(.45,.24,.02)*exp(-6.*d);
 if(d<.108 && (n.y>.16 || fract(n.y*78.)>.18))col=vec3(1.,.94,.58);
 gl_FragColor=vec4(col,1.);}`
}));
scene.add(sky,new T.HemisphereLight(0xffebff,0x997ac3,1.65));
const sun=new T.DirectionalLight(0xffcd91,2.1);
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:200});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.05;
scene.add(sun,sun.target);
const cube=new T.BoxGeometry(), batches=[[],[],[]];
const mat=new T.MeshLambertMaterial(), neon=new T.MeshBasicMaterial();
function box(x,y,z,w,h,l,c,type=0,angle=0,tilt=0){
  const o=new T.Object3D();o.position.set(x,y,z);o.rotation.set(0,angle,tilt,'YXZ');o.scale.set(w,h,l);o.updateMatrix();
  batches[type].push([o.matrix,new T.Color(c)]);
}
let seed=719;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function palm(x,z){
  box(x,3,z,.27,6,.27,0x623c52);
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4;
    box(x+Math.cos(a)*1.1,6+(k%2)*.5,z-Math.sin(a)*1.1,2.9,.18,.74,k%2?0x0b8b87:0x134b66,0,a,k%2?.34:-.32);
  }
}
box(0,-.16,0,430,.3,430,0x302d49,1);
for(let i=-192;i<=192;i+=48){
  for(let j=-192;j<192;j+=6){
    for(const s of [-1,1]){
      box(i+s*.15,.01,j,.085,.02,3.3,0xffbf60,2);
      box(j,.01,i+s*.15,3.3,.02,.085,0xffbf60,2);
      box(i+s*7.8,.01,j,.13,.02,6,0xffe9ce,2);
      box(j,.01,i+s*7.8,6,.02,.13,0xffe9ce,2);
    }
  }
  for(const s of [-1,1]){
    box(i,1,s*203,48,2,.5,0xed7792);
    box(s*203,1,i,.5,2,48,0xed7792);
  }
}
const palette=[0x62558b,0x885e98,0x486993,0xbc6986,0x4e5378,0xb67f92];
for(let x=-168;x<=168;x+=48)for(let z=-168;z<=168;z+=48){
  box(x,.12,z,30,.25,30,0x99899e,1);
  for(const a of [-1,1])for(const b of [-1,1]){
    const X=x+a*6.6,Z=z+b*6.6,H=5+Math.floor(rand()**2*34);
    const color=palette[Math.floor(rand()*palette.length)], glow=rand()<.5?0x72fff9:0xff82ae;
    box(X,H/2,Z,11,H,11,color);
    box(X,H+.15,Z,11.2,.32,11.2,glow,2);
    box(X,H+1,Z,6,2,5,color);
    for(let y=2;y<H-1;y+=3){
      const c=rand()<.32?0xffdb92:0x292748;
      box(X,y,Z+b*5.52,9,.69,.05,c,2);
      box(X+a*5.52,y,Z,.05,.69,9,c,2);
    }
    if(rand()<.74)palm(x+a*13.8,z+b*13.8);
  }
}
batches.forEach((batch,k)=>{
 const mesh=new T.InstancedMesh(cube,k===2?neon:mat,batch.length);
 batch.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
 mesh.castShadow=k===0;mesh.receiveShadow=k!==2;scene.add(mesh);
});
const auto=new T.Group();scene.add(auto);
function part(x,y,z,w,h,l,color,bright=false){
 const piece=new T.Mesh(cube,bright?new T.MeshBasicMaterial({color}):new T.MeshPhongMaterial({color,shininess:75}));
 piece.position.set(x,y,z);piece.scale.set(w,h,l);piece.castShadow=true;auto.add(piece);return piece;
}
const paint=0xff3049, black=0x17152e;
part(0,.47,0,2,.45,4.25,paint);
part(0,.77,0,1.97,.29,4.05,paint);
part(0,1.06,.18,1.72,.54,1.96,0x202843);
part(0,1.36,.19,1.68,.1,1.7,paint);
part(0,1.07,1.23,1.7,.1,.67,0x382c59).rotation.x=.76;
part(0,.72,2.05,1.9,.27,.18,black);
part(0,.33,2.14,1.92,.18,.1,black);
part(0,.6,2.16,.55,.19,.03,0xffedc9,true);
part(0,1.11,1.93,2.04,.09,.32,black);
const wheels=[],brakes=[];
for(const s of [-1,1]){
 part(.69*s,1,1.92,.06,.22,.08,black);
 part(.99*s,1,-.52,.26,.12,.18,paint);
 brakes.push(part(.61*s,.77,2.16,.64,.11,.04,0xff345c,true));
 part(.65*s,.76,-2.06,.59,.15,.07,0xffeea9,true);
 for(const z of [-1.36,1.37]){
   const wheel=new T.Mesh(new T.CylinderGeometry(.39,.39,.35,16),new T.MeshLambertMaterial({color:0x100e21}));
   wheel.rotation.z=Math.PI/2;wheel.position.set(s*.91,.39,z);wheel.castShadow=true;auto.add(wheel);
   const hub=part(s*1.093,.39,z,.035,.15,.47,0xffd695);wheels.push(hub);
 }
}
const light=new T.PointLight(0xff134b,6,4);light.position.set(0,.62,2.32);auto.add(light);
let texturePending=true,velocity, lost=false, landscape=innerWidth>=innerHeight;
let car=spawn(),started=0,last=0,samples=[],report='',count=0,clock=0,paused=false;
const keys=new Set(),touches=new Map(),map=$('map').getContext('2d');
const keyboard={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
function clearInput(){
 keys.clear();touches.clear();
 document.querySelectorAll('.drive').forEach(b=>b.classList.remove('held'));
}
for(const button of document.querySelectorAll('.drive')){
 button.onpointerdown=e=>{
   if(paused||started||lost)return;
   e.preventDefault();
   try{button.setPointerCapture(e.pointerId)}catch{return}
   touches.set(e.pointerId,button.dataset.key);button.classList.add('held');
 };
 button.onlostpointercapture=button.onpointercancel=button.onpointerup=e=>{
   touches.delete(e.pointerId);if(![...touches.values()].includes(button.dataset.key))button.classList.remove('held');
 };
}
const action=e=>keyboard[e.key]||keyboard[e.key.toLowerCase()];
window.onkeydown=e=>{if(action(e)&&!paused&&!started){e.preventDefault();keys.add(action(e))}};
window.onkeyup=e=>keys.delete(action(e));
window.onblur=clearInput;
const padBytes=new Uint8Array(28),padView=new DataView(padBytes.buffer);
function controls(){
 const on=k=>Number(keys.has(k)||[...touches.values()].includes(k));
 let pad;
 try{pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard')}catch{}
 getGamepadState(pad,padBytes);
 const axis=padView.getFloat32(12,true);
 const bit=mask=>Number(!!(padView.getUint32(0,true)&mask));
 const clamp=v=>Math.max(-1,Math.min(1,v));
 return [clamp(on('up')-on('down')+padView.getFloat32(8,true)-padView.getFloat32(4,true)+bit(4)-bit(8)),
 clamp(on('right')-on('left')+(Math.abs(axis)>.12?axis:0)+bit(512)-bit(256))];
}
function size(){
 const w=innerWidth,h=innerHeight;
 if(!w||!h)return;
 landscape=w>=h;
 const ratio=Math.min(devicePixelRatio,1280/Math.max(w,h),720/Math.min(w,h));
 renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
 camera.aspect=w/h;camera.fov=w<h?75:61;camera.updateProjectionMatrix();
}
function menu(message='Explorá la ciudad o medí el rendimiento con una vuelta automática.'){
 started=0;clearInput();paused=true;
 $('info').textContent=message;
 $('share').hidden=!report;
 if(!panel.open)panel.showModal();
}
function resume(){
 if(lost)return;
 clearInput();size();
 panel.close();paused=false;last=0;clock=0;count=0;
 $('hint').hidden=true;
 document.querySelector('footer').style.visibility=started?'hidden':'visible';
 $('menu').textContent=started?'Detener':'☰ Menú';
}
panel.oncancel=e=>{e.preventDefault();resume()};
$('menu').onclick=()=>menu(started?'Prueba interrumpida. Se descartó la vuelta parcial.':undefined);
$('resume').onclick=resume;
$('reset').onclick=()=>{car=spawn();resume()};
$('bench').onclick=()=>{
 report='';samples=[];started=-1;size();resume();
};
$('memory').onclick=async()=>{
 const button=$('memory');button.disabled=true;
 $('bench').disabled=true;
 let done=0;
 try{
   const m=new WebAssembly.Memory({initial:0,maximum:1024});
   for(const mb of [4,8,16,32,64]){
     m.grow((mb-done)*16);
     const arr=new Uint8Array(m.buffer);
     for(let i=0;i<arr.length;i+=4096)arr[i]=17;
     for(let i=0;i<arr.length;i+=4096)if(arr[i]!==17)throw Error();
     done=mb;button.textContent='Memoria Wasm · '+done+' MiB';
     await new Promise(r=>setTimeout(r,60));
   }
 }catch{button.textContent='Último paso verificado · '+done+' MiB'}
 finally{button.disabled=false;$('bench').disabled=lost||texturePending}
};
$('share').onclick=async()=>{
 try{if(navigator.share)await navigator.share({text:report});else await navigator.clipboard.writeText(report)}
 catch(e){if(e.name!=='AbortError')$('info').textContent=report}
};
document.onvisibilitychange=()=>{if(document.hidden&&!paused)menu('Prueba en pausa. Una vuelta interrumpida no cuenta.')};
window.onresize=()=>{
 if(innerWidth<1||innerHeight<1)return;
 if(started && landscape===(innerWidth>=innerHeight))return;
 if(started)menu('Cambió la orientación. Reiniciá la prueba.');
 clearInput();size();
};
screen.addEventListener('webglcontextlost',e=>{
 e.preventDefault();lost=true;
 for(const id of ['resume','bench','reset'])$(id).disabled=true;
 menu('Se interrumpió WebGL. Esperando que el navegador recupere la imagen. Si no vuelve, recargá la página.');
});
screen.addEventListener('webglcontextrestored',()=>{
 lost=false;size();
 $('resume').disabled=$('reset').disabled=false;
 $('bench').disabled=texturePending||$('memory').disabled;
 menu('WebGL recuperado. Podés seguir manejando.');
});
function radar(){
 map.fillStyle='#20183d';map.fillRect(0,0,208,208);
 map.save();map.translate(104-car.x,104-car.z);
 map.fillStyle='#625578';
 for(let v=-192;v<=192;v+=48){map.fillRect(v-6,-202,12,404);map.fillRect(-202,v-6,404,12)}
 map.restore();map.save();map.translate(104,104);map.rotate(car.yaw);
 map.fillStyle='#deff65';map.beginPath();map.moveTo(0,-20);map.lineTo(15,15);map.lineTo(0,9);map.lineTo(-15,15);map.fill();map.restore();
}
function draw(dt,gas){
 const {x,z,yaw,speed}=car;
 auto.position.set(x,0,z);auto.rotation.y=-yaw;
 for(const h of wheels)h.rotation.x-=speed*dt/.39;
 for(const b of brakes)b.material.color.setHex(gas<0?0xffd1a4:0xff2451);
 light.intensity=gas<0?24:6;
 const dx=Math.sin(yaw),dz=-Math.cos(yaw);
 let back=camera.aspect<1?6.4:5.6;
 while(back>3&&!street(x-dx*back,z-dz*back))back-=.2;
 camera.position.set(x-dx*back,3.15,z-dz*back);
 camera.lookAt(x+dx*5,1.12,z+dz*5);
 sky.position.copy(camera.position);
 sun.position.set(x+36,70,z-30);sun.target.position.set(x,0,z);
 renderer.render(scene,camera);
 radar();$('speed').textContent=Math.round(Math.abs(speed)*3.6);
}
function tick(now){
 requestAnimationFrame(tick);
 if(paused)return;
 const delta=last?now-last:0,dt=Math.min(.06,delta/1000);
 last=now;
 const [gas,steer]=controls();
 if(started){
   if(started===-1)started=now || .001;
   else samples.push(delta);
   car=tour((now-started)/1000);
   if(now-started>=60000){
     report='VODKA Lab 13 · WebGL 2 · Ruta automática · '+screen.width+'×'+screen.height+' · 60 s\n'+$('texture').textContent+'\n'+metrics(samples)+'\nPrimer 25 % de cuadros · '+metrics(samples.slice(0,Math.ceil(samples.length/4)))+'\nÚltimo 25 % · '+metrics(samples.slice(-Math.ceil(samples.length/4)));
     menu(report);return;
   }
 }else{
   move(car,gas,steer,dt,velocity);
   if(gas||steer)$('hint').hidden=true;
 }
 draw(dt,started?0:gas);
 if(!clock)clock=now;
 else count++;
 if(now-clock>=500){
   $('fps').textContent=Math.round(count*1000/(now-clock))+' FPS'+(started?' · '+Math.ceil((60000-now+started)/1000)+' s':'');
   count=0;clock=now;
 }
}
async function billboards(){
 const {levels}=await loadTexture();
 const name=new URLSearchParams(location.search).get('shader');
 let status='Texturas · Rust → Wasm · 10 niveles';
 if(Object.hasOwn(profiles,name)){
   let device;
   try{
     const shader=translate(await loadShader(),name);
     const adapter=await navigator.gpu.requestAdapter();
     device=await adapter.requestDevice();
     const pixels=await checkShader(device,levels,shader);
     levels.forEach((level,i)=>level.data=pixels[i]);
     status='GFX10 → WebGPU · '+shader.label+' · 10 niveles';
   }catch{status='Efecto no disponible · carteles originales'}
   finally{device?.destroy()}
 }
 $('texture').textContent=status;
 const base=levels[0];
 const texture=new T.DataTexture(base.data,base.width,base.height);
 texture.colorSpace=T.SRGBColorSpace;
 texture.mipmaps=levels;
 texture.generateMipmaps=false;
 texture.minFilter=T.LinearMipmapLinearFilter;
 texture.magFilter=T.LinearFilter;
 texture.needsUpdate=true;
 const face=new T.PlaneGeometry(9,4.5);
 const uv=face.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i));
 const poster=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide});
 // Street-facing panels just outside the building facades.
 for(const z of [-144,-48,0,48,144])for(const x of [-48,0,48]){
   const sign=new T.Mesh(face,poster);
   sign.position.set(x+17.4,3.6,z-11.75);
   scene.add(sign);
 }
}
async function start(){
 try{
   velocity=await compileVelocity(guest);
   $('bridge').textContent='Velocidad · x86-64 → Wasm';
 }catch{
   $('bridge').textContent='Velocidad · JavaScript de respaldo';
 }
 $('bench').disabled=true;
 billboards().catch(()=>{
   $('texture').textContent='Texturas sin cargar · ciudad sin carteles';
 }).finally(()=>{texturePending=false;$('bench').disabled=lost||$('memory').disabled});
 size();requestAnimationFrame(tick);
}
start();
