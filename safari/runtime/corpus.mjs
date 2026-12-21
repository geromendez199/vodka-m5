import {inspectIR} from './bitstream.mjs';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {audit} from './audit.mjs';
import {coverage,mapPE,requirements} from './loader.mjs';
import {binaryShader} from './binary.mjs';
const root=process.argv[2],counts={};let decoded=0;
for(const name of readdirSync(root,{recursive:true})){
 if(!/\.(exe|dxil)$/i.test(name))continue;
 const bytes=readFileSync(join(root,name));
 if(name.endsWith('.exe')){
   const r=audit(bytes);
   console.log(name,r.imports,coverage(r),requirements(bytes,r).issues);
   try{mapPE(bytes);console.log('Mapped')}catch(e){console.log(e.message)}
 }else{
   let result='Translated';
   try{if(inspectIR(bytes).calls)decoded++}catch{}
   try{binaryShader(bytes)}catch(e){result=e.message}
   counts[result]=(counts[result]||0)+1;
 }
}
console.log(counts);
console.log('Modules with decoded calls',decoded)
