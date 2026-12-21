import {ramp} from './binary-code.mjs';
import {bitcode,records} from './bitstream.mjs';

// Require identical module declarations, types, global constants, resource
// bindings and thread-group metadata. Decode function constants and SSA anew.
const reference=records(bitcode(ramp));
const start=reference.findIndex(r=>r[0]===12);
const layout=JSON.stringify(reference.slice(0,start));
function check(ok){if(!ok)throw Error('DXIL binario fuera del perfil CS 6.0')}
export function binaryShader(bytes){
 const rows=records(bitcode(bytes));
 check(JSON.stringify(rows.slice(0,start))===layout&&rows[start]?.join()==='12,1,1');
 const values=['main','thread','store','load','handle',1,0,10,6,5,4,8,0,null,null];
 const ops={0:'+',1:'-',2:'*',7:'<<',8:'>>',10:'&',11:'|',12:'^'};
 const out=['@group(0) @binding(0) var<storage,read> src:array<u32>;',
 '@group(0) @binding(1) var<storage,read_write> dst:array<u32>;',
 '@compute @workgroup_size(8,8,1)','fn main(@builtin(global_invocation_id) p:vec3u){'];
 let stored=false,ended=false,type;
 for(const [block,code,...args] of rows.slice(start+1)){
   check(!ended);
   if(block===11){
     if(code===1){type=args[0];check(type===3||type===6);continue}
     check([2,3,4].includes(code)&&type);
     const n=args[0];
     if(code===4)check(n<=8589934590);
     values.push(code===2?0:code===3?null:n%2?-(n-1)/2:n/2);
     continue;
   }
   check(block===12);
   if(code===10){check(stored&&!args.length);ended=true;continue}
   check(!stored);
   const id=values.length;
   const ref=d=>{check(d>0&&d<=id);return values[id-d]};
   const scalar=v=>{
     if(typeof v==='number')return (v>>>0)+'u';
     check(typeof v==='string'&&/^v[0-9]+$/.test(v));return v;
   };
   let expr;
   if(code===34){
     check(args[0]===0&&args[1]===32768);
     const [fn,op,a,b,c,d,e,f,g,h]=args.slice(3).map(ref);
     if(fn==='handle'){
       check(op===57&&(a===0||a===1)&&b===0&&c===0&&d===0);
       values.push(a?'uav':'srv');continue;
     }
     if(fn==='thread'){check(op===93&&[0,1,2].includes(a));expr='p.'+'xyz'[a]}
     else if(fn==='load'){
       check(op===68&&a==='srv'&&c===null);
       out.push('  let v'+id+' = src['+scalar(b)+'];');
       values.push({load:'v'+id});continue;
     }else{
       check(fn==='store'&&op===69&&a==='uav'&&c===null&&d===e&&d===f&&d===g&&h===15);
       out.push('  dst['+scalar(b)+'] = '+scalar(d)+';');stored=true;continue;
     }
   }else if(code===26){
     check(args.length===2&&args[1]===0);
     expr=ref(args[0])?.load;check(expr);
   }else{
     check(code===2&&args.length===3&&ops[args[2]]);
     const [x,y,k]=args;
     if(k===7||k===8)check(ref(y)>=0&&ref(y)<32);
     expr=scalar(ref(x))+' '+ops[k]+' '+scalar(ref(y));
   }
   out.push('  let v'+id+' = '+expr+';');values.push('v'+id);
 }
 check(ended);
 return out.concat('}').join('\n');
}
