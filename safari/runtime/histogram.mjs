// Structured dispatcher for the 17-block SM 6.6 histogram profile.
// Descriptor IDs index a table of base offsets into a packed word heap.
// Typed f32 buffer accesses stay in u32: all uses are bitcasts or copies.
import {functionRecords,signedVBR,threadGroup} from './bitstream.mjs';
import {atomicWGSL,barrierWGSL} from './dxil.mjs';

function check(ok){if(!ok)throw Error('DXIL incompatible con el perfil de histograma')}
const rmw={0:'exchange',1:'add',2:'sub',3:'and',5:'or',6:'xor',9:'max',10:'min'};
const operators={0:'+',1:'-',7:'<<',8:'>>',11:'|'};
const names={40:'binary.i32',59:'cbufferLoadLegacy.i32',68:'bufferLoad.f32',
 69:'bufferStore.f32',80:'barrier',94:'groupId.i32',96:'flattenedThreadIdInGroup.i32',
 139:'rawBufferLoad.i32',216:'annotateHandle',217:'createHandleFromBinding',218:'createHandleFromHeap'};

export function lowerHistogram(rows){
 const {blocks,values,symbols,instructions}=functionRecords(rows);
 check(blocks===17&&symbols.get(2)==='main'&&values.length===68);
 const groupSize=threadGroup(rows,values);
 check(groupSize.join()==='256,1,1');
 const arrays=rows.filter(([b,k])=>b===17&&k===11).map(r=>r[2]);
 check(arrays[0]===256&&arrays[1]===16);
 const vars=[],cases=[],sync=[],phis=Array.from({length:blocks},()=>[]);
 const preds=phis.map(()=>new Set());
 let block=0,pc=0,lines=[],phiCount=0,atomics=0;
 const emit=line=>lines.push(line);
 function finish(terminator){
   cases.push({pc,block,lines,terminator});lines=[];
 }
 const scalar=x=>{
   if(typeof x==='number')return x+'u';
   check(typeof x==='string'&&/^v\d+$/.test(x));return x;
 };
 for(const [op,...a] of instructions){
   check(block<blocks);
   const id=values.length,dst='v'+id;
   const ref=n=>{check(n>0&&n<=id);return values[id-n]};
   const arg=n=>scalar(ref(n));
   const assign=(expr,type='u32')=>{
     vars.push('var '+dst+': '+type+';');values.push(dst);
     if(expr)emit(dst+' = '+expr+';');
   };
   const [x,y,z]=a;
   switch(op){
   case 34:{
     check(x===0&&y===32768);
     const [fn,k,h,b,c,d,e,f,g,m]=a.slice(3).map(ref);
     check(names[k]&&symbols.get(fn.global)==='dx.op.'+names[k]);
     switch(k){
     case 217:
       check(c===0&&((String(h)==='252,252,1,0'&&b===252)||(String(h)==='0,0,0,2'&&b===0)));
       values.push(b===252?'raw':'cb');break;
     case 218:check(b===0&&c===0);values.push({base:'bases['+scalar(h)+']'});break;
     case 216:
       if(h==='raw')check(String(b)==='11,0');
       else if(h==='cb')check(String(b)==='13,48');
       else check(h.base&&['10,1033','4106,1033'].includes(String(b)));
       values.push(h);break;
     case 94:check(h===0);assign('group.x');break;
     case 96:assign('lane');break;
     case 59:check(h==='cb'&&b<3);values.push({vector:'cb['+b+']'});break;
     case 139:
       check(h==='raw'&&c===null&&d===1&&e===4);
       assign('raw['+scalar(b)+' >> 2u]');break;
     case 40:assign('min('+scalar(h)+', '+scalar(b)+')');break;
     case 68:check(h.base&&c===null);assign('heap['+h.base+' + '+scalar(b)+']');break;
     case 69:
       check(h.base&&c===null&&d===e&&d===f&&d===g&&m===15);
       emit('heap['+h.base+' + '+scalar(b)+'] = '+scalar(d)+';');break;
     case 80:
       // Suspend the lane. Only the outer, uniform phase loop synchronizes.
       sync.push(h);
       finish({resume:blocks+sync.length-1});
       pc=blocks+sync.length-1;break;
     }
     break;
   }
   case 2:
     check(operators[z]);assign(arg(x)+' '+operators[z]+' '+arg(y));break;
   case 3:check(z===11);assign(arg(x));break;
   case 26:{
     const src=ref(x);
     if(src.vector){check(y<4);assign(src.vector+'['+y+']')}
     else{check(y===0);assign(arg(x))}
     break;
   }
   case 28:
     check(z===32||z===36);
     assign(arg(x)+(z===32?' == ':' < ')+arg(y),'bool');break;
   case 43:{
     check(x===0&&a.length===5&&ref(a[3])===0);
     const global=ref(z).global;
     check((global===0&&y===1)||(global===1&&y===3));
     values.push({ptr:(global?'sums':'hist')+'['+arg(a[4])+']'});break;
   }
   case 20:case 44:case 38:{
     const ptr=ref(x).ptr;check(ptr);
     if(op===20)assign(atomicWGSL('load',ptr));
     if(op===44)emit(atomicWGSL('store',ptr,arg(y))+';');
     if(op===38){check(rmw[z]);atomics++;assign(atomicWGSL(rmw[z],ptr,arg(y)))}
     break;
   }
   case 16:{
     check(x===0&&a.length===5);
     const incoming=new Map();
     for(let j=1;j<a.length;j+=2)incoming.set(a[j+1],id-signedVBR(a[j]));
     phis[block].push({dst,incoming});phiCount++;assign(null);break;
   }
   case 11:case 10:{
     const targets=op===10?[]:a.length===1?[x]:[x,y];
     for(const t of targets){check(t<blocks);preds[t].add(block)}
     finish({targets,cond:targets.length===2?arg(z):null});
     pc=++block;break;
   }
   default:check(false);
   }
 }
 check(block===blocks&&phiCount===5&&atomics===2&&sync.length===4&&sync.every(m=>m===sync[0]&&(m&9)===9));
 // Reject jumps across synchronization phases and loops through a barrier.
 // A lane that has returned still participates in all uniform barriers.
 const byPC=new Map(cases.map(c=>[c.pc,c.terminator]));
 const visited=new Map();
 function visit(id,phase){
   const t=byPC.get(id);check(t);
   if(t.targets?.length===0)return;
   if(visited.has(id)){check(visited.get(id)===phase);return}
   visited.set(id,phase);
   if(t.resume!==undefined){
     check(t.resume===blocks+phase);
     visit(t.resume,phase+1);
   }else for(const next of t.targets)visit(next,phase);
 }
 visit(0,0);
 check(visited.size===cases.length-1);
 // Parallel copies on each incoming edge, including backedges.
 function jump(from,to){
   const tmp=[],writes=[];
   for(const {dst,incoming} of phis[to]){
     check(incoming.size===preds[to].size&&incoming.has(from));
     tmp.push('let next_'+dst+' = '+scalar(values[incoming.get(from)])+';');
     writes.push(dst+' = next_'+dst+';');
   }
   return [...tmp,...writes,'pc = '+to+'u;'].join('\n');
 }
 const body=cases.map(({pc,block,lines,terminator:t})=>{
   let end;
   if(t.resume!==undefined)end='pc = '+t.resume+'u; paused = true;';
   else if(!t.targets.length)end='done = true; paused = true;';
   else if(t.cond)end='if ('+t.cond+') {\n'+jump(block,t.targets[0])+'\n} else {\n'+jump(block,t.targets[1])+'\n}';
   else end=jump(block,t.targets[0]);
   return 'case '+pc+'u: {\n'+lines.join('\n')+'\n'+end+'\n}';
 });
 return [
 '@group(0) @binding(0) var<uniform> cb: array<vec4u,3>;',
 '@group(0) @binding(1) var<storage,read> raw: array<u32>;',
 '@group(0) @binding(2) var<storage,read> bases: array<u32>;',
 '@group(0) @binding(3) var<storage,read_write> heap: array<u32>;',
 'var<workgroup> hist: array<atomic<u32>,256>;',
 'var<workgroup> sums: array<atomic<u32>,16>;',
 '@compute @workgroup_size('+groupSize.join(',')+')',
 'fn main(@builtin(workgroup_id) group: vec3u, @builtin(local_invocation_index) lane: u32) {',
 ...vars,'var pc = 0u; var done = false;',
 'for (var phase = 0u; phase <= 4u; phase++) {',
 'var paused = done;',
 'loop {','if (paused) { break; }','switch (pc) {',...body,
 'default: { done = true; paused = true; }','}','}',
 'if (phase < 4u) { '+barrierWGSL(sync[0])+' }','}','}'
 ].join('\n');
}
