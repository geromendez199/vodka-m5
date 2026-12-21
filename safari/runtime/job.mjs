import {Heap} from './host.mjs';
import {instantiate} from './avx.mjs';

export function prepare(heap,source,tint){
  const bytes=source.byteLength;
  if(!bytes || bytes%32 || tint.length!==3)throw Error('Tamaño inválido');
  const reserve=n=>{
    const p=heap.XMemAllocDefault(n,5n<<24n);
    if(!p)throw Error('Sin memoria');
    return p;
  };
  const src=reserve(bytes),out=reserve(bytes),ambient=reserve(32),alpha=reserve(32);
  heap.view(src).set(source);
  for(let i=0;i<32;i+=4){
    heap.view(ambient).set([...tint,0],i);
    heap.view(alpha).set([0,0,0,255],i);
  }
  return {memory:heap.memory,src,out,ambient,alpha,bytes};
}
export async function run(job){
  const {shared,source,tint}=job;
  const task=shared?job:prepare(new Heap(Math.ceil((2*source.length+256)/65536)),source,tint);
  const {memory,src,out,ambient,alpha,bytes}=task;
  const fn=await instantiate(memory,shared);
  for(let i=0;i<bytes;i+=32)fn(out+i,src+i,ambient,alpha);
  return shared?null:new Uint8Array(memory.buffer,out,bytes).slice();
}
export async function parallel(source,tint,shared,dispatch){
  if(!source.length || source.length%64)throw Error('Se requieren dos lotes completos');
  const heap=new Heap(Math.ceil((2*source.length+512)/65536),shared);
  const half=source.length/2;
  const jobs=[source.subarray(0,half),source.subarray(half)].map(chunk=>shared?
    {shared,...prepare(heap,chunk,tint)}:{shared,source:chunk.slice(),tint});
  const replies=await Promise.all(jobs.map(dispatch));
  const output=new Uint8Array(source.length);
  jobs.forEach((job,i)=>{
    const bytes=shared?heap.view(job.out):replies[i];
    if(bytes.length!==half)throw Error('Respuesta incompleta');
    output.set(bytes,i*half);
    if(shared)for(const p of [job.src,job.out,job.ambient,job.alpha])heap.XMemFreeDefault(p);
  });
  return output;
}
