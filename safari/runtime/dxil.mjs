// Restricted DXC -Fc text frontend. Only two bundled compute shaders run.
const operators={add:'+',sub:'-',mul:'*',and:'&',or:'|',xor:'^',shl:'<<',lshr:'>>'};
function check(ok){if(!ok)throw Error('DXIL fuera del perfil de cómputo')}
export function lowerDXIL(text){
 check(text.length<65536&&text.includes('target triple = "dxil-ms-dx"'));
 check(/^; NumThreads=\(8,8,1\)$/m.test(text)&&/!\{!"cs", i32 6, i32 0\}/.test(text));
 check(/^; src\s+texture\s+u32\s+buf\s+T0\s+t0\s+1$/m.test(text));
 check(/^; dst\s+UAV\s+u32\s+buf\s+U0\s+u0\s+1$/m.test(text));
 const body=text.match(/^define void @main\(\) \{\n([^{}]+)\}/m);
 check(body&&text.match(/^define /gm).length===1);
 const lines=body[1].split('\n').map(x=>x.split(';')[0].trim()).filter(Boolean);
 check(lines.length<=256&&lines.pop()==='ret void');
 const types=new Map(),out=[
  '@group(0) @binding(0) var<storage,read> src:array<u32>;',
  '@group(0) @binding(1) var<storage,read_write> dst:array<u32>;',
  '@compute @workgroup_size(8,8,1)',
  'fn main(@builtin(global_invocation_id) p:vec3u){'
 ];
 function use(id,type='uint'){
   if(type==='uint'&&/^-?\d+$/.test(id)){
     const n=Number(id);check(n>=-2147483648&&n<=4294967295);
     return (n>>>0)+'u';
   }
   check(types.get(id)===type);
   return 'v'+id.slice(1);
 }
 let stored=false;
 for(const line of lines){
   check(!stored);
   const def=line.match(/^(%\d+) = (.+)$/);
   if(!def){
     const store=line.match(/^call void @dx\.op\.bufferStore\.i32\(i32 69, %dx\.types\.Handle (%\d+), i32 (%\d+), i32 undef, i32 (%\d+), i32 \3, i32 \3, i32 \3, i8 15\)$/);
     check(store);use(store[1],'uav');
     out.push('  dst['+use(store[2])+'] = '+use(store[3])+';');
     stored=true;continue;
   }
   const [,id,rhs]=def;
   check(!types.has(id));
   let m,expr,type='uint';
   if((m=rhs.match(/^call %dx\.types\.Handle @dx\.op\.createHandle\(i32 57, i8 ([01]), i32 0, i32 0, i1 false\)$/))){
     type=m[1]==='1'?'uav':'srv';
   }else if((m=rhs.match(/^call i32 @dx\.op\.threadId\.i32\(i32 93, i32 ([012])\)$/))){
     expr='p.'+'xyz'[m[1]];
   }else if((m=rhs.match(/^call %dx\.types\.ResRet\.i32 @dx\.op\.bufferLoad\.i32\(i32 68, %dx\.types\.Handle (%\d+), i32 (%\d+), i32 undef\)$/))){
     use(m[1],'srv');type='load';expr='src['+use(m[2])+']';
   }else if((m=rhs.match(/^extractvalue %dx\.types\.ResRet\.i32 (%\d+), 0$/))){
     expr=use(m[1],'load');
   }else{
     m=rhs.match(/^([a-z]+) i32 (%\d+), (%\d+|-?\d+)$/);
     check(m&&Object.hasOwn(operators,m[1]));
     if(['shl','lshr'].includes(m[1]))check(+m[3]>=0&&+m[3]<32);
     expr=use(m[2])+' '+operators[m[1]]+' '+use(m[3]);
   }
   types.set(id,type);
   if(expr)out.push('  let v'+id.slice(1)+' = '+expr+';');
 }
 check(stored);
 return out.concat('}').join('\n');
}

// DXIL barrier flags: sync group (1), UAV memory (2/4), TGSM (8).
export function barrierWGSL(mode){
 check(Number.isInteger(mode)&&(mode&1)&&mode>1&&mode<=15);
 return [mode&8?'workgroupBarrier();':'',mode&6?'storageBarrier();':''].filter(Boolean).join('\n');
}
export function atomicWGSL(op,pointer,value){
 const fn={load:'Load',store:'Store',add:'Add',exchange:'Exchange',sub:'Sub',
   min:'Min',max:'Max',and:'And',or:'Or',xor:'Xor'}[op];
 check(typeof fn==='string');
 return 'atomic'+fn+'(&'+pointer+(op==='load'?'':', '+value)+')';
}
