import {translateCFG} from './dxil-wgsl.mjs';
import {bitcode,records} from './bitstream.mjs';
import {cfgPipeline,dispatchCFG} from './compute.mjs';

function fixture(size,ids,offsets){
 const raw=new Uint32Array(128),bases=new Uint32Array(512),heap=new Uint32Array(size);
 raw.set(ids);
 offsets.forEach((offset,id)=>bases[id*4]=offset);
 return {raw,bases,heap,cb:new Uint32Array(12)};
}
function radix(n){
 const mid=1024,end=mid+4*n+16;
 const f=fixture(end+4*n+16,[1,2,3],[0,0,mid,end,16]);
 const {heap,raw}=f;
 raw[101]=4;
 heap.fill(0xdeadbeef);
 heap[0]=n;
 heap[620]=heap[621]=1;
 // Equal buckets contain identical keys, so atomic scheduling cannot break ties.
 const input=Uint32Array.from({length:n},(_,i)=>((i*37)<<24)|((i*73&255)<<16)|(i&255));
 input.forEach((v,i)=>heap[end+4*i]=v);
 const expected=heap.slice();
 for(const [shift,base] of [[16,mid],[24,end]]){
   input.sort((a,b)=>((b>>>shift)&255)-((a>>>shift)&255));
   input.forEach((v,i)=>expected[base+4*i]=v);
 }
 return {...f,expected};
}
function stencil(scale){
 const f=fixture(2048,[1,2,3],[0,0,128,1024]);
 const data=new Float32Array(f.heap.buffer);
 data[42]=scale;
 for(const i of [2,3])f.bases.set([6,6],4*i+2);
 for(let i=0;i<216;i++){
   data[1024+4*i]=6*(i%29);
   data[1025+4*i]=6;
   data[129+4*i]=123;
 }
 const expected=f.heap.slice(),out=new Float32Array(expected.buffer);
 for(let i=0;i<216;i++){
   if([1,6,36].some(s=>[0,5].includes(Math.floor(i/s)%6)))continue;
   const sum=[1,-1,6,-6,36,-36].reduce((v,d)=>v+data[1024+4*(i+d)],0);
   const value=(sum-6*scale*scale)/6;
   out.set([value,123,value,value],128+4*i);
 }
 return {...f,expected};
}
function masks(active,planes=false){
 const f=fixture(512,[1,2,3,4,5,6,7],[0,0,0,16,64,128,208,256]);
 f.bases[18]=f.bases[22]=16;
 f.heap.fill(0xdeadbeef,64,192);
 if(planes){
   f.heap[0]=1;
   // Five negative plane distances, zero projection matrix.
   for(const i of [14,15,17,19,21])f.heap[i]=0xbf800000;
 }
 const data=new Uint8Array(16*16*4);
 const expected=f.heap.slice();
 for(let x=0;x<16;x++){
   let mask=0;
   for(let y=0;y<16;y++)if(active&&(x+y)%3===0){
     data[4*(16*y+x)]=255;
     mask|=1<<y;
   }
   expected.fill(planes?65535:0,64+4*x,68+4*x);
   expected.fill(planes?65535:mask,128+4*x,132+4*x);
 }
 return {...f,expected,texture:{size:[16,16,1],data}};
}
function waves(n){
 const f=fixture(13000,[1,0,2,3],[0,0,64,128,256]);
 f.raw[60]=4;
 new Float32Array(f.heap.buffer).set([512,512],17);
 f.heap.set([0,n,32],128);
 f.heap.fill(0xdeadbeef,64,89);
 const expected=f.heap.slice();
 expected.fill(0,64,89);
 for(let i=0;i<n;i++){
   const flags=[1,3,5,0][i%4];
   expected[256+4*(2*n+i)]=f.heap[256+4*(2*n+i)]=flags;
   if(flags&1)expected[64+(flags&2?0:1)]++;
   if(flags&4)expected[82]++;
 }
 return {...f,expected};
}
// Concatenate two lists, with zero downstream grid dimensions.
function concat(a,b){
 const f=fixture(16000,[1,2,3,4,5,6,7,8],[0,128,0,5000,16,10000,32,48,64]);
 f.heap.set([4*a,4*b,0,0]);
 const expected=f.heap.slice();
 for(let i=0;i<4*(a+b);i++){
   const src=i<4*a?10000+i:5000+i-4*a;
   expected[128+i]=expected[src]=f.heap[src]=i*17+11;
 }
 return {...f,expected};
}
function halfAdd(){
 const t=concat(1,0);
 t.bases[28]=14500;
 // One packed instruction in the first of two rounds. Lane 0 adds
 // half-precision slots 0 and 1 into slot 8. All lanes cross both barriers.
 for(const a of [t.heap,t.expected]){
   a.set([1024,2],2);
   a.set([0x3c00,0x4000],10000);
   a[14508]=16;
   a.set([1,1],14516);
   a.set([3|(8<<8),1<<8,0,1<<8,0],14524);
 }
 t.expected.set([0x3c00,0x4000],128);
 t.expected[24]=0x4200;
 return t;
}
// Canonicalize only the order of complete RGBA records allocated by atomicAdd.
function orderRecords(arr,start,n){
 const records=Array.from({length:n},(_,i)=>arr.slice(start+4*i,start+4*i+4));
 records.sort((a,b)=>a[0]-b[0]).forEach((v,i)=>arr.set(v,start+4*i));
}
function compact(){
 const f=fixture(4096,[0,1,0,2,3,4,5],[0,0,1024,1056,1200,1280]);
 f.heap.set([1,1],1280+36);
 f.bases[18]=1;
 const expected=f.heap.slice();
 // rgba8unorm red 255 reads as 0x3f800000. Bits 23..29 are active.
 expected[1024]=7;
 expected[1200]=0x3f800000;
 for(let i=23;i<=29;i++)expected.fill(((i>>3)<<19)|((i&7)<<3),1056+4*(i-23),1060+4*(i-23));
 return {...f,expected,texture:{size:[1,1,1],data:new Uint8Array([255,0,0,0])},
   normalize(arr){orderRecords(arr,1056,7)}};
}
// A constant projection makes the eight corners coincide. In mode 1
// an interval above the outer bound goes to list 0, an interval entirely
// inside the inner bounds to list 1. Order within each list is atomic.
function tiles(w,h,depth,counter){
 const f=fixture(640,[1,2,3,4,5],[0,0,64,128,544,576]);
 const floats=new Float32Array(f.heap.buffer);
 floats.set([0,0,1,-2,2,0,-1]);
 f.heap.set([1,2,w,h,16*(w+1)-3,16*(h+2)-5,32,1],544);
 floats.set([depth,depth,depth,1],588);
 f.heap.fill(0xdeadbeef,128,512);
 const expected=f.heap.slice(),bucket=depth>floats[4]?0:1;
 const base=128+128*bucket,n=w*h;
 expected[counter+16*bucket]=n;
 for(let i=0;i<n;i++){
   const xy=((2+Math.floor(i/w))<<16)|(1+i%w);
   expected.fill(xy,base+4*i,base+4*i+4);
 }
 return {...f,expected,normalize(arr){orderRecords(arr,base,n)}};
}
const tileCases=counter=>[tiles(8,4,3,counter),tiles(5,3,0.5,counter)];
const cases={
 d3c330:()=>tileCases(64),ecbdc6:()=>tileCases(72),
 '07fb4c':()=>[masks(false),masks(true),masks(true,true)],
 d72397:()=>[masks(false),masks(true),masks(true,true)],
 eae349:()=>[1024,513].map(waves),
 '0aa793':()=>[concat(3,7),concat(512,512),halfAdd()],
 '1aa247':()=>[compact()],
 a1bf26:()=>[0,1,255,256,513,4099].map(radix),
 a25ed0:()=>[0,1].map(stencil)
};
export async function checkBatch(device,id,bytes){
 const info=translateCFG(records(bitcode(bytes)));
 const tests=cases[id]?.()||[];
 const pipeline=await cfgPipeline(device,info,Math.max(2048,...tests.map(t=>t.heap.byteLength)));
 if(!tests.length)throw Error('compiled, missing reference');
 let compared=0;
 for(const t of tests){
   const result=await dispatchCFG(device,pipeline,{...t,spill:info.spill});
   t.normalize?.(result); t.normalize?.(t.expected);
   const got=new Uint8Array(result.buffer),ref=new Uint8Array(t.expected.buffer);
   const diff=got.findIndex((b,i)=>b!==ref[i]);
   if(diff>=0)throw Error(id+' case '+tests.indexOf(t)+' word '+(diff>>2)+' got '+result[diff>>2]+' expected '+t.expected[diff>>2]);
   compared+=got.length;
 }
 return {compared,chunks:info.chunks};
}
