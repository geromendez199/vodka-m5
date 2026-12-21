import {hashes} from './batch-hashes.mjs';
export {hashes};
import {digest} from './histogram-test.mjs';
import {checkBatch} from './batch-check.mjs';
export async function verifyBatch(id,bytes){
 if(hashes[id]!==digest(bytes))throw Error('Unexpected DXIL digest');
 const {create,globals}=await import(process.env.DAWN||'webgpu');
 Object.assign(globalThis,globals);
 const gpu=create(process.env.WGPU_BACKEND?['backend='+process.env.WGPU_BACKEND]:[]);
 const adapter=await gpu.requestAdapter();
 const device=await adapter.requestDevice();
 try{return await checkBatch(device,id,bytes)}finally{device.destroy()}
}
