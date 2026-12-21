// LLVM SSA values use u32 bit patterns, including booleans (0/1) and f32.
// Materialize every load before any possible aliasing store.
import {functionRecords,signedVBR,threadGroup} from './bitstream.mjs';
import {atomicWGSL,barrierWGSL} from './dxil.mjs';
function check(ok,msg='invalid operands'){if(!ok)throw Error('DXIL CFG: '+msg)}
const rmw={0:'exchange',1:'add',2:'sub',3:'and',5:'or',6:'xor',9:'max',10:'min'};
const ops={0:'+',1:'-',2:'*',3:'/',4:'/',5:'%',7:'<<',8:'>>',9:'>>',10:'&',11:'|',12:'^'};
const cmp={1:'==',2:'>',3:'>=',4:'<',10:'>',38:'>',32:'==',33:'!=',34:'>',35:'>=',36:'<',37:'<=',40:'<'};
const unary={6:'abs',21:'exp2',12:'cos',13:'sin',24:'sqrt',25:'inverseSqrt',26:'round',29:'trunc'};
const float=x=>'bitcast<f32>('+x+')';
const bits=x=>'bitcast<u32>('+x+')';
const bool=x=>'select(0u,1u,'+x+')';
function scalar(x){
 if(typeof x==='number')return x+'u';
 check(typeof x==='string'&&/^v\d+$/.test(x),'non-scalar '+String(x));
 return x;
}

export function translateCFG(rows){
 const {blocks,values,symbols,instructions,shared,types,floats}=functionRecords(rows);
 check(blocks>0&&blocks<=512&&instructions.length<=4096&&[...symbols.values()].includes('main'),'module size or entry');
 const shape=threadGroup(rows,values);
 const size=shape.reduce((n,x)=>n*x,1);
 check(shape.every(x=>Number.isInteger(x)&&x>0)&&size<=1024,'group size');
 const chunks=Math.ceil(size/256);
 check(size%chunks===0,'uneven virtual group');
 const vars=[],cases=[],sync=[],phis=Array.from({length:blocks},()=>[]);
 const preds=phis.map(()=>new Set());
 const wide=new Set(),floatingMemory=new Set(),features=new Set();
 const atomicHeap=[...symbols.values()].includes('dx.op.atomicBinOp.i32');
 const load=i=>atomicHeap?'atomicLoad(&heap['+i+'])':'heap['+i+']';
 let block=0,pc=0,lines=[],resume=blocks;
 const emit=line=>lines.push(line);
 function store(i,value){
   emit(atomicHeap?'atomicStore(&heap['+i+'], '+value+');':'heap['+i+'] = '+value+';');
 }
 function finish(terminator){
   cases.push({pc,block,lines,terminator});lines=[];
 }
 for(const [op,...a] of instructions){
   check(block<blocks);
   const id=values.length,dst='v'+id;
   const ref=n=>{check(n>0&&n<=id,'reference '+n+' at '+id);return values[id-n]};
   const arg=n=>scalar(ref(n));
   function assign(expr,fp=false){
     vars.push(dst);values.push(dst);
     if(fp)floats.add(id);
     if(expr)emit(dst+' = '+expr+';');
   }
   function vector(exprs,fp=false){
     const components=exprs.map((expr,i)=>{
       if(!expr)return null;
       const key=dst+'c'+i;
       vars.push(key);emit(key+' = '+expr+';');return key;
     });
     values.push({components,fp});
   }
   const [x,y,z]=a;
   switch(op){
   case 34:{
     check(x===0&&y===32768);
     const [fn,k,...args]=a.slice(3).map(ref);
     const name=symbols.get(fn.global);
     check(name?.startsWith('dx.op.'),'external call');
     const [h,b,c,d,e,f,g,m]=args;
     const S=scalar,F=v=>float(S(v));
     const desc=h?.desc;
     const base=desc+'.x';
     const stride=h?.channels;
     const typed=()=>base+' + '+S(b)+' * '+stride+'u';
     function tex(x,y,z){
       const coords=S(x)+' + '+desc+'.z * ('+S(y)+(z===null?'':' + '+desc+'.w * '+S(z))+')';
       return base+' + ('+coords+') * '+stride+'u';
     }
     switch(k){
     case 217:
       check(c===0&&((h[0]===b&&h[1]===b&&h[2]===1&&h[3]===0&&[252,253].includes(b))||String(h)==='0,0,0,2'));
       values.push(b===0?'cb':b===252?'raw':'offsets');break;
     case 218:check(b===0&&c===0);values.push({desc:'descriptors['+S(h)+']'});break;
     case 216:
       if(h==='raw'||h==='offsets'||h==='cb'){values.push(h);break}
       check(desc&&[2,4,10,11].includes(b[0]&255),'resource kind '+b);
       values.push({desc,kind:b[0],channels:b[1]>>>8});break;
     case 94:check(h<3);assign('group['+h+']');break;
     case 95:check(h<3);assign('tid['+h+']');break;
     case 96:assign('lane');break;
     case 59:check(h==='cb'&&b<3);values.push({vector:'cb['+b+']'});break;
     case 139:{
       check(c===null&&e===4);
       const index='('+S(b)+' >> 2u)';
       vector([0,1,2,3].map(i=>!(d&(1<<i))?null:h==='raw'?'raw['+index+' + '+i+'u]':
         h==='offsets'?'descriptors['+index+' + '+i+'u].y':load(base+' + '+index+' + '+i+'u')));
       break;
     }
     case 140:
       check(c===null&&m===1);
       store(base+' + ('+S(b)+' >> 2u)',S(d));break;
     case 39:case 40:assign((k===40?'min':'max')+'('+S(h)+', '+S(b)+')');break;
     case 68:
       check(desc&&c===null&&stride);
       vector(Array.from({length:stride},(_,i)=>load(typed()+' + '+i+'u')),name.endsWith('.f32'));break;
     case 69:
       check(desc&&c===null&&stride);
       for(let i=0;i<stride;i++)if(m&(1<<i))store(typed()+' + '+i+'u',S(args[3+i]));
       break;
     case 66:{
       check(desc&&(b===null||b===0)&&f===null&&g===null&&m===null,'texture mip/offset');
       if(h.kind===2){
         features.add('sampled');
         const key='texel'+id;
         emit('let '+key+' = bitcast<vec4u>(textureLoad(images,vec2i(i32('+S(c)+'),i32('+S(d)+')),i32('+base+'),0));');
         vector([0,1,2,3].map(i=>key+'['+i+']'),true);
       }else{
         check(h.kind===4100||h.kind===4098);
         vector([0,1,2,3].map(i=>load(tex(c,d,e)+' + '+i+'u')),true);
       }
       break;
     }
     case 67:
       check(desc&&stride);
       for(let i=0;i<stride;i++)if(args[8]&(1<<i))store(tex(b,c,d)+' + '+i+'u',S(args[4+i]));
       break;
     case 72:
       check(h.kind===2&&b===0);features.add('sampled');
       vector(['textureDimensions(images,0).x','textureDimensions(images,0).y',null,'textureNumLevels(images)']);break;
     case 78:{
       const method={0:'add',1:'and',2:'or',3:'xor'}[b];
       check(atomicHeap&&method);
       const address=h.kind===4107?base+' + ('+S(c)+' >> 2u)':tex(c,d,e);
       assign(atomicWGSL(method,'heap['+address+']',S(f)));break;
     }
     case 8:assign(bool('('+S(h)+' & 2147483647u) > 2139095040u'));break;
     case 7:assign(bits('clamp('+F(h)+',0.0,1.0)'),true);break;
     case 35:case 36:assign(bits((k===35?'max':'min')+'('+F(h)+','+F(b)+')'),true);break;
     case 46:assign(bits('fma('+[h,b,c].map(F).join(',')+')'),true);break;
     case 130:assign('pack2x16float(vec2f('+F(h)+',0.0))');break;
     case 131:assign(bits('unpack2x16float('+S(h)+').x'),true);break;
     case 32:assign('firstTrailingBit('+S(h)+')');break;
     case 110:assign(bool('(lane & 31u) == 0u'));break;
     case 111:assign('lane & 31u');break;
     case 22:assign(bits('fract('+F(h)+')'),true);break;
     case 120:case 135:
       check(k===135||b===1,'wave operation');
       features.add('waves');
       finish({resume,reduce:k===120?'Or':'Add',operand:S(h)});
       pc=resume++;assign('vote');break;
     case 80:
       check((h&9)===9);
       sync.push(h);finish({resume});pc=resume++;break;
     default:
       check(unary[k],'dx.op '+name+' '+k);
       assign(bits(unary[k]+'('+F(h)+')'),true);
     }
     break;
   }
   case 2:{
     check(ops[z],'binop '+z);
     const left=arg(x),right=arg(y);
     if(wide.has(id-x)){
       if(z===2){features.add('mulHigh');assign('mulHigh('+left+','+right+')');wide.add(id)}
       else{check(z===8&&ref(y)===32);assign(left)}
     }else if(z===9){assign('bitcast<u32>(bitcast<i32>('+left+') >> '+right+')');}
     else if(floats.has(id-x)){
       assign(bits(float(left)+' '+ops[z]+' '+float(right)),true);
     }else assign(left+' '+ops[z]+' '+right);
     break;
   }
   case 3:{
     const width=types[y];
     if(z===3)assign('u32('+float(arg(x))+')');
     else if(z===4)assign('bitcast<u32>(i32('+float(arg(x))+'))');
     else if(z===5)assign(bits('f32('+arg(x)+')'),true);
     else if(z===6)assign(bits('f32(bitcast<i32>('+arg(x)+'))'),true);
     else{
       check([0,1,11].includes(z),'cast '+z);
       if(width[0]===7&&width[1]===64)wide.add(id);
       assign(arg(x),width[0]===3);
     }
     break;
   }
   case 26:{
     const src=ref(x);
     if(src.vector){check(y<4);assign(src.vector+'['+y+']')}
     else{check(src.components?.[y],'extract '+y+' at '+id);assign(src.components[y],src.fp)}
     break;
   }
   case 28:{
     check(cmp[z],'predicate '+z);
     const cast=n=>z<32?float(arg(n)):z===40||z===38?'bitcast<i32>('+arg(n)+')':arg(n);
     assign(bool(z===10?'!('+cast(x)+' <= '+cast(y)+')':cast(x)+' '+cmp[z]+' '+cast(y)));break;
   }
   case 29:assign('select('+arg(y)+','+arg(x)+','+arg(z)+' != 0u)',floats.has(id-x));break;
   case 43:{
     check(a.length===5&&ref(a[3])===0);
     const global=ref(z).global;check(global<shared.length);
     if(types[types[y][2]][0]===3)floatingMemory.add(global);
     values.push({ptr:'lds'+global+'['+arg(a[4])+']',fp:floatingMemory.has(global)});break;
   }
   case 20:case 44:case 38:{
     const p=ref(x);
     const ptr=p.ptr??(shared[p.global]===1?'lds'+p.global+'[0]':null);check(ptr);
     if(op===20)assign(atomicWGSL('load',ptr),p.fp);
     if(op===44)emit(atomicWGSL('store',ptr,arg(y))+';');
     if(op===38){check(rmw[z]);assign(atomicWGSL(rmw[z],ptr,arg(y)))}
     break;
   }
   case 16:{
     check(a.length>=3&&a.length%2===1);
     const incoming=new Map();
     for(let j=1;j<a.length;j+=2)incoming.set(a[j+1],id-signedVBR(a[j]));
     phis[block].push({dst,incoming});assign(null,types[x][0]===3);break;
   }
   case 12:case 11:case 10:{
     const targets=op===12?a.slice(2).filter((_,i)=>i%2===0):op===10?[]:a.length===1?[x]:[x,y];
     for(const t of targets){check(t<blocks);preds[t].add(block)}
     const labels=op===12?a.slice(3).filter((_,i)=>i%2===0).map(i=>scalar(values[i])):null;
     finish({targets,labels,cond:op===12?arg(y):targets.length===2?arg(z):null});
     pc=++block;break;
   }
   default:check(false,'LLVM '+op);
   }
 }
 check(block===blocks);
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
   if(t.reduce)end='atomic'+t.reduce+'(&votes[physical >> 5u],'+t.operand+'); needsVote = true; pc = '+t.resume+'u; paused = true;';
   else if(t.resume!==undefined)end='pc = '+t.resume+'u; paused = true;';
   else if(!t.targets.length)end='done = true; paused = true;';
   else if(t.labels)end='switch ('+t.cond+') {\n'+t.labels.map((v,i)=>'case '+v+': {'+jump(block,t.targets[i+1])+'}').join('\n')+'\ndefault: {'+jump(block,t.targets[0])+'} }';
   else if(t.cond)end='if ('+t.cond+' != 0u) {\n'+jump(block,t.targets[0])+'\n} else {\n'+jump(block,t.targets[1])+'\n}';
   else end=jump(block,t.targets[0]);
   return 'case '+pc+'u: {\n'+lines.join('\n')+'\n'+end+'\n}';
 });
 // A join must have the same barrier depth on every incoming path. A
 // single barrier on a loop backedge instead uses a uniform live-lane vote.
 const graph=new Map(cases.map(c=>[c.pc,c.terminator])),depths=new Map();
 let cyclic=false;
 function visit(id,depth){
   const t=graph.get(id);check(t);
   if(t.targets?.length===0)return;
   if(depths.has(id)){
     if(depths.get(id)!==depth){check(sync.length===1&&chunks>1,'divergent barrier');cyclic=true}
     return;
   }
   depths.set(id,depth);
   if(t.resume!==undefined)visit(t.resume,depth+(t.reduce?0:1));
   else for(const next of t.targets)visit(next,depth);
 }
 visit(0,0);
 check(cases.every(c=>depths.has(c.pc)||c.terminator.targets?.length===0),'unreachable block');
 const waves=features.has('waves'),sampled=features.has('sampled'),width=size/chunks;
 if(waves)check(chunks>1&&width%32===0&&!cyclic,'unsupported wave layout');
 const bytes=shared.reduce((sum,n)=>sum+Math.ceil(n/4)*16,0);
 const spill=cyclic&&bytes+32>16384;
 if(spill)check(shared.length===1);
 const stateType=t=>chunks===1?t:'array<'+t+','+chunks+'>';
 const indexed=s=>chunks===1?s:s.replace(/\b(pc|done|v\d+(?:c\d+)?)\b/g,'$1[chunk]');
 const phaseCount=sync.length;
 const storage=spill||sync.some(mode=>mode&6);
 const globals=shared.map((n,i)=>spill?
   '@group(0) @binding(5) var<storage,read_write> lds0: array<atomic<u32>>;':
   'var<workgroup> lds'+i+': array<atomic<u32>,'+n+'>;');
 const code=[
 '@group(0) @binding(0) var<uniform> cb: array<vec4u,3>;',
 '@group(0) @binding(1) var<storage,read> raw: array<u32>;',
 '@group(0) @binding(2) var<storage,read> descriptors: array<vec4u>;',
 '@group(0) @binding(3) var<storage,read_write> heap: array<'+(atomicHeap?'atomic<u32>':'u32')+'>;',
 sampled?'@group(0) @binding(4) var images: texture_2d_array<f32>;':'',
 ...globals,
 features.has('mulHigh')?`fn mulHigh(a:u32,b:u32)->u32{
   let al=a&65535u; let ah=a>>16u; let bl=b&65535u; let bh=b>>16u;
   let mid=ah*bl+((al*bl)>>16u);
   return ah*bh+(mid>>16u)+((al*bh+(mid&65535u))>>16u);
 }`:'',
 waves?'var<workgroup> votes: array<atomic<u32>,8>;':'',
 waves||cyclic?'var<workgroup> pending: atomic<u32>; var<workgroup> more:u32;':'',
 '@compute @workgroup_size('+(chunks===1?shape.join(','):width)+')',
 'fn main(@builtin(workgroup_id) group: vec3u, @builtin(local_invocation_index) physical: u32) {',
 ...vars.map(v=>'var '+v+': '+stateType('u32')+';'),
 'var pc: '+stateType('u32')+'; var done: '+stateType('bool')+';',
 cyclic?'loop { atomicStore(&pending,0u); workgroupBarrier();':
 'for (var phase=0u; phase<='+phaseCount+'u; phase++){',
 'for (var chunk=0u; chunk<'+chunks+'u; chunk++){',
 'let lane=physical+chunk*'+width+'u;',
 'let tid=vec3u(lane%'+shape[0]+'u,(lane/'+shape[0]+'u)%'+shape[1]+'u,lane/'+(shape[0]*shape[1])+'u);',
 waves?`var vote=0u;
 var stopped=done[chunk];
 loop {
   atomicStore(&votes[physical>>5u],0u); atomicStore(&pending,0u);
   workgroupBarrier();
   var needsVote=false;
   var paused=stopped;`:indexed('var paused=done;'),
 'loop { if(paused){break;}',
 indexed('switch(pc){\n'+body.join('\n')+'\ndefault:{done=true; paused=true;} }'),
 '}',
 waves?`stopped=!needsVote;
   if(needsVote){atomicOr(&pending,1u);}
   workgroupBarrier();
   vote=atomicLoad(&votes[physical>>5u]);
   if(physical==0u){more=atomicLoad(&pending);}
   if(workgroupUniformLoad(&more)==0u){break;}
 }`:'',
 cyclic?'if(!done[chunk]){atomicOr(&pending,1u);}':'',
 '}',
 cyclic?barrierWGSL(11)+'\nif(physical==0u){more=atomicLoad(&pending);} if(workgroupUniformLoad(&more)==0u){break;}':
 phaseCount?'if(phase<'+phaseCount+'u){'+barrierWGSL(storage?11:9)+'}':'',
 '}','}'
 ].join('\n');
 return {code,shape,width,chunks,blocks,phases:phaseCount,waves,spill:spill?bytes:0,
   sampled,sharedBytes:(spill?0:bytes)+(waves?64:cyclic?32:0)};
}
