import assert from 'node:assert/strict';
import {cfgPipeline} from './compute.mjs';

// Verify the rejection occurs before createShaderModule even on a host without a GPU.
for(const key of ['maxComputeWorkgroupStorageSize','maxComputeInvocationsPerWorkgroup',
 'maxStorageBuffersPerShaderStage','maxSampledTexturesPerShaderStage']){
 const limits=new Proxy({},{get:(_,k)=>k===key?0:1e9});
 const device={limits,createShaderModule(){assert.fail('compiled before checking limits')}};
 await assert.rejects(cfgPipeline(device,{shape:[256,1,1],sampled:true,sharedBytes:2560}),new RegExp(key));
 console.log(key,'OK');
}
