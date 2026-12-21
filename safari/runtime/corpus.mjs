import {inspectIR} from './bitstream.mjs';
import {readFileSync,readdirSync} from 'node:fs';
import {join,basename} from 'node:path';
import {audit} from './audit.mjs';
import {coverage,mapPE,requirements} from './loader.mjs';
import {binaryShader} from './binary.mjs';
import {verifyHistogram,digest,target} from './histogram-test.mjs';
import {hashes,verifyBatch} from './batch-test.mjs';
let total=0,verified=0,compared=0;
const seen=new Set();
const root=process.argv[2],counts={};let decoded=0;
for(const name of readdirSync(root,{recursive:true})){
 if(!/\.(exe|dxil)$/i.test(name))continue;
 const bytes=readFileSync(join(root,name));
 if(name.endsWith('.exe')){
   const r=audit(bytes);
   console.log(name,r.imports,coverage(r),requirements(bytes,r).issues);
   try{mapPE(bytes);console.log('Mapped')}catch(e){console.log(e.message)}
 }else{
   total++;
   const id=basename(name).slice(0,6);
   if(!seen.has('b1317a')&&(id==='b1317a'||digest(bytes)===target)){
     console.log('Testing',name);
     compared+=await verifyHistogram(bytes);
     verified++;seen.add('b1317a');
   }
   if(Object.hasOwn(hashes,id)&&!seen.has(id)){
     try{
       const r=await verifyBatch(id,bytes);
       console.log(id,r.chunks>1?'fallback':'OK',r.compared,'bytes');
       verified++;compared+=r.compared;seen.add(id);
     }catch(e){console.error(id,e.message);process.exitCode=1}
   }
   let result='WGSL emitted (diagnostic only)';
   try{
     const ir=inspectIR(bytes);
     if(ir.calls)decoded++;
     if(ir.ops.some(op=>/rayquery/i.test(op))){
       console.log(id,'unsupported-webgpu-feature','ray query');
       counts.rayQuery=(counts.rayQuery||0)+1;
       continue;
     }
   }catch{}
   try{binaryShader(bytes)}catch(e){result=e.message;console.log('blocker',digest(bytes),result)}
   counts[result]=(counts[result]||0)+1;
 }
}
console.log(counts);
console.log('Compared bytes',compared);
console.log('Modules with decoded calls',decoded)
console.log('WebGPU verified: '+verified+'/'+total);
console.log('WebGPU standard verified: '+verified+'/'+(total-(counts.rayQuery||0)));
console.log('unsupported-webgpu-feature (ray-queries): '+(counts.rayQuery||0)+'/'+total);
if(!seen.has('b1317a'))throw Error('Missing verified histogram target');
