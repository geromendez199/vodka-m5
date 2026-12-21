import {profiles,translate,createShaderHost,checkShader,program} from './shader.mjs';
import {artwork} from './texture.mjs';
import {readFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const run=await createShaderHost(readFileSync((process.env.DIST||'..')+'/shader.wasm'));
for(const bytes of [program([0xffffffff]),program([0x7e00030f]),program([]).slice(1)])
  assert.throws(()=>run(0,bytes));
assert.throws(()=>run(1,program([])));
const dir=process.env.DXIL_DIR;
if(dir){
  const files=readdirSync(dir,{recursive:true}).filter(f=>f.endsWith('.dxil')).map(f=>dir+'/'+f);
  assert(files.length);
  const native=execFileSync(process.env.NATIVE_SHADER,['1',...files],{encoding:'utf8'}).split('\0');
  files.forEach((file,i)=>assert.equal(run(1,readFileSync(file)),native[i]));
  console.log(files.length,'DXIL headers matched');
}
const shaders=Object.keys(profiles).map(name=>translate(run,name));
if(process.env.DAWN){
  const {create,globals}=await import(process.env.DAWN);
  Object.assign(globalThis,globals);
  const gpu=create(['backend=vulkan']);
  const device=await (await gpu.requestAdapter()).requestDevice();
  try{
    for(const shader of shaders){
      const out=await checkShader(device,artwork(),shader);
      console.log(shader.label,out.reduce((sum,a)=>sum+a.length,0),'bytes OK');
    }
  }finally{device.destroy()}
}
