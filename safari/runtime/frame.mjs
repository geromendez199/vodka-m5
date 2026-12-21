import {names,kernel} from './win.mjs';
import {userCall,userNames,lookupNames} from './services.mjs';
import {Heap} from './host.mjs';
import {frame} from './frame-code.mjs';

// Bounded Windows x64 interpreter. Only ZF is modeled. Code, stack and
// heap are separate. Calls go to synchronous lab imports, never native code.
export function execute(code=frame,budget=50000,pe=null){
 const heap=new Heap(1),stack=new DataView(new ArrayBuffer(4096));
 const r=new BigUint64Array(16),trace=[];
 r[4]=4088n;
 let ip=pe?.entry??0,steps=0,refs=0,zero=null,output;
 function check(ok){if(!ok)throw Error('x64 fuera del perfil en '+ip)}
 const byte=()=>{check(ip>=(pe?.text.start??0)&&ip<(pe?.text.end??code.length));return code[ip++]};
 const int=()=>byte()|byte()<<8|byte()<<16|byte()<<24;
 const signed=()=>byte()<<24>>24;
 function write(i,x,wide){
   r[i]=BigInt.asUintN(wide?64:32,x);
   if(i===4)check(r[i]<=4088n);
 }
 const read=(i,w)=>w?r[i]:BigInt.asUintN(32,r[i]);
 const imports=new Map([
   [4096,function XGameRuntimeInitialize(){refs++;return 0}],
   [4112,function XMemAlloc(){return heap.XMemAllocDefault(Number(r[1]),r[2])}],
   [4128,function SubmitFrame(){
     check(refs>0&&!output);
     output=heap.view(Number(r[1])).slice();
     check(output.length===32768);
   }],
   [4144,function XMemFree(){check(r[2]===0n&&heap.XMemFreeDefault(Number(r[1])))}],
   [4160,function XGameRuntimeUninitialize(){check(refs>0);refs--}]
 ]);
 imports.set(4176,imports.get(4112));
 imports.set(4192,imports.get(4144));
 imports.set(4208,()=>0); // Retail profile, matching larp-hle xmem.rs
 ;[...userNames,...lookupNames].forEach((name,i)=>imports.set(4224+16*i,()=>{
   check(refs>0);return userCall(name,heap,r[1],r[2]);
 }));
 const win=kernel(heap),returns=[];
 names.forEach((name,i)=>imports.set(4608+16*i,()=>win(name,r[1],r[2],r[8],r[9])));
 while(++steps<=budget){
   let op=byte();
   const rex=op>=0x40&&op<=0x4f?op:0,w=!!(rex&8);
   if(rex)op=byte();
   const ext=(rex&1)*8;
   if(pe&&op===0xe8){
     const delta=int();
     check(returns.length<64);
     write(4,r[4]-8n,true);
     stack.setBigUint64(Number(r[4]),BigInt(ip),true);
     returns.push([ip,r[4]]);
     ip+=delta;continue;
   }
   if(op===0xc3&&returns.length){
     const [dest,sp]=returns.pop();
     check(sp===r[4]&&stack.getBigUint64(Number(sp),true)===BigInt(dest));
     write(4,sp+8n,true);ip=dest;continue;
   }
   if(op===0xe9){const delta=int();ip+=delta;continue}
   if(op===0xc3){
     check(r[4]===4088n&&r[3]===0n&&refs===0&&!heap.live.size&&(pe?.local||output&&r[0]===0n));
     return {data:output,trace,steps,exit:Number(read(0,false))};
   }
   if((!pe&&op===0xe8)||(pe&&op===0xff&&code[ip]===0x15)){
     if(pe)byte();
     const delta=int(),slot=ip+delta;
     if(pe)check(pe.iat.has(slot));
     const target=pe?Number(new DataView(code.buffer).getBigUint64(slot,true)):slot;
     const fn=imports.get(target);
     check(trace.length<128&&fn&&r[4]%16n===0n&&r[4]<=4056n);
     trace.push(target>=4608?names[(target-4608)/16]:['XGameRuntimeInitialize','XMemAlloc','SubmitFrame','XMemFree','XGameRuntimeUninitialize','XMemAllocDefault','XMemFreeDefault','XMemIsToolsMemAvailable',...userNames,...lookupNames][(target-4096)/16]);
     r[0]=BigInt(fn()??0);zero=null;
   }else if(op===0x0f){
     const cc=byte(),delta=int();check((cc===0x84||cc===0x85)&&zero!==null);
     if(zero===(cc===0x84))ip+=delta;
   }else if(op===0x74||op===0x75||op===0xeb){
     const delta=signed();
     check(op===0xeb||zero!==null);
     if(op===0xeb||zero===(op===0x74))ip+=delta;
   }else if(op>=0x50&&op<=0x57){
     const v=r[(op&7)+ext];write(4,r[4]-8n,true);stack.setBigUint64(Number(r[4]),v,true);
   }else if(op>=0x58&&op<=0x5f){
     check((op&7)!==4&&r[4]<4088n);
     write((op&7)+ext,stack.getBigUint64(Number(r[4]),true),true);write(4,r[4]+8n,true);
   }else if(op>=0xb8&&op<=0xbf&&!w){
     write((op&7)+ext,BigInt(int()),false);
   }else{
     const m=byte(),a=(m&7)+ext,b=((m>>3)&7)+((rex&4)?8:0);
     if((op===0x89||op===0x8b)&&m<64&&(a&7)!==4&&(a&7)!==5){
       const p=Number(r[a]),n=w?8:4;
       check([...heap.live].some(([lo,hi])=>p>=lo&&p+n<=hi));
       const v=new DataView(heap.memory.buffer);
       if(op===0x8b){write(b,w?v.getBigUint64(p,true):BigInt(v.getUint32(p,true)),w);continue}
       if(w)v.setBigUint64(p,r[b],true);else v.setUint32(p,Number(read(b,false)),true);
       continue;
     }
     check(m>=192);
     const x=read(a,w),y=read(b,w);
     if(op===0x89){write(a,y,w);continue}
     if(op===0x8b){write(b,x,w);continue}
     if(op===0x39){zero=x===y;continue}
     if(op===0x85){zero=(x&y)===0n;continue}
     if(op===0x01)write(a,x+y,w);
     else if(op===0x29)write(a,x-y,w);
     else if(op===0x31)write(a,x^y,w);
     else if(op===0xff&&b===1)write(a,x-1n,w);
     else if(op===0x83&&(b===0||b===5))write(a,x+BigInt(signed())*(b===0?1n:-1n),w);
     else check(false);
     zero=r[a]===0n;
   }
 }
 throw Error('Límite de instrucciones');
}
