import {run} from './job.mjs';
self.onmessage=async({data})=>{
  try{
    const result=await run(data);
    self.postMessage({result},result?[result.buffer]:[]);
  }catch(error){self.postMessage({error:String(error)})}
};
