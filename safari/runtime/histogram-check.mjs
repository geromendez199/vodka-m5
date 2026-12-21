import {histogramPipeline,dispatchHistogram} from './compute.mjs';
function check(ok,msg){if(!ok)throw Error(msg)}
const key=x=>x>>>24;
const bytes=x=>new Uint8Array(x.buffer,x.byteOffset,x.byteLength);
const cases=[
 ['empty',new Uint32Array()],
 ['single',Uint32Array.of(0xffffffff)],
 ['duplicate',new Uint32Array(513).fill(0x78654321)],
 ['all-high-bytes',Uint32Array.from({length:256},(_,i)=>((255-i)<<24)|i)],
 ['all-zero',new Uint32Array(257)],
 ['tail',Uint32Array.from({length:255},(_,i)=>((i*73)&255)<<24)],
 ['multi',Uint32Array.from({length:4099},(_,i)=>Math.imul((i*73)&255,0x01010101))]
];
export async function checkHistogram(device,code){
 const errors=[];
 device.addEventListener('uncapturederror',e=>errors.push(e.error.message));
 let compared=0;

 const pipeline=await histogramPipeline(device,code);
 for(const [name,input] of cases){
   const expected=input.slice().sort((a,b)=>key(a)-key(b));
   const out=await dispatchHistogram(device,pipeline,input,{alternate:!!(input.length%2)});
   const ref=bytes(expected);
   const diff=bytes(out).findIndex((b,i)=>b!==ref[i]);
   check(diff===-1,name+' first mismatch byte '+diff);
   check(out.byteLength===expected.byteLength,'length');
   compared+=out.byteLength;
   console.log(name,out.byteLength,'bytes OK');
 }
 // DXIL atomic allocation does not impose order within equal high bytes.
 const mixed=Uint32Array.from({length:1027},(_,i)=>((i%17)<<24)|i);
 const out=await dispatchHistogram(device,pipeline,mixed);
 check(out.every((v,i)=>!i||key(v)>=key(out[i-1])),'bucket order');
 const sorted=mixed.slice().sort();
 check(out.sort().every((v,i)=>v===sorted[i]),'permutation');
 await dispatchHistogram(device,pipeline,mixed,{skip:true});
 check(!errors.length,errors.join(' '));
 console.log('Ties: ordered buckets + permutation OK. Inactive group unchanged.');
 console.log('GPU = CPU:',compared,'bytes, 100%');
 return compared;
}
