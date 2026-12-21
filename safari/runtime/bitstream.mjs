// LLVM bitstream reader for small DXIL modules (little-endian bit order).
function check(ok){if(!ok)throw Error('Bitcode fuera del perfil')}
export function bitcode(data){
 const v=new DataView(data.buffer,data.byteOffset,data.length);
 const u=p=>v.getUint32(p,true);
 check(u(0)===0x43425844&&u(24)===data.length&&u(28)<=128);
 for(let i=0;i<u(28);i++){
   const p=u(32+i*4);
   if(u(p)!==0x4c495844)continue;
   const start=p+16+u(p+24),end=start+u(p+28);
   check([0x50060,0x50066,0x60,0x66].includes(u(p+8))&&u(p+16)===0x4c495844&&start>=p+32&&end<=p+8+u(p+4)&&end<=data.length&&end-start<=524288&&u(start)===0xdec04342);
   return data.subarray(start,end);
 }
 throw Error('Falta DXIL');
}
export function records(bytes){
 let pos=32,budget=800000;
 const result=[],global=new Map();
 function bits(n){
   check(n>=0&&n<=32&&pos+n<=bytes.length*8);
   let x=0;
   for(let i=0;i<n;i++,pos++)x+=((bytes[pos>>3]>>(pos&7))&1)*2**i;
   return x;
 }
 function vbr(n){
   check(n>=2&&n<=32);
   const high=2**(n-1);
   let x=0,large;
   for(let shift=0;shift<64;shift+=n-1){
     const part=bits(n);
     if(shift+n-1>53)large=(large??BigInt(x))+(BigInt(part%high)<<BigInt(shift));
     else x+=(part%high)*2**shift;
     if(part<high){
       if(large===undefined)return x;
       check(large<1n<<64n);
       return large<=BigInt(Number.MAX_SAFE_INTEGER)?Number(large):large;
     }
   }
   check(false);
 }
 function many(n,fn){
   check(Number.isInteger(n)&&n<=4096&&(budget-=n)>=0);
   return Array.from({length:n},fn);
 }
 function spec(){
   if(bits(1)){const literal=vbr(8);return ()=>literal}
   const kind=bits(3);
   if(kind===3)return null;
   if(kind===4)return ()=> 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._'.charCodeAt(bits(6));
   check(kind===1||kind===2);
   const n=vbr(5);return ()=>kind===1?bits(n):vbr(n);
 }
 function block(id,width,end,depth){
   check(depth<12&&width>=2&&width<=20);
   const defs=[...(global.get(id)||[])];
   let target;
   while(pos<end){
     check(--budget>0);
     const op=bits(width);
     if(op===0){pos=Math.ceil(pos/32)*32;check(pos===end);return}
     if(op===1){
       const child=vbr(8),w=vbr(4);
       pos=Math.ceil(pos/32)*32;
       const len=bits(32),stop=pos+32*len;
       check(stop<=end);
       block(child,w,stop,depth+1);
       continue;
     }
     if(op===2){
       const def=many(vbr(5),spec);
       if(id===0){
         if(!global.has(target))global.set(target,[]);
         global.get(target).push(def);
       }else defs.push(def);
       continue;
     }
     let row=[];
     if(op===3){
       const code=vbr(6);
       row=[code,...many(vbr(6),()=>vbr(6))];
     }else{
       const def=defs[op-4];check(def);
       for(let i=0;i<def.length;i++){
         if(def[i]){check(--budget>0);row.push(def[i]());}
         else{
           check(i===def.length-2&&def[i+1]);
           row.push(...many(vbr(6),def[++i]));
         }
       }
     }
     if(id===0&&row[0]===1)target=row[1];
     result.push([id,...row]);
   }
   check(depth===0);
 }
 block(-1,2,bytes.length*8,0);
 return result;
}
export function inspectIR(bytes){
 const rows=records(bitcode(bytes));
 const ops=rows.filter(r=>r[0]===14&&r[1]===1&&r.length<128)
   .map(r=>String.fromCharCode(...r.slice(3))).filter(s=>s.startsWith('dx.op.'));
 return {calls:rows.filter(r=>r[0]===12&&r[1]===34).length,ops};
}

// LLVM 3.7 DXIL value numbering: module globals/functions, module and
// function constants, then non-void SSA results. PHIs use signed deltas.
export function signedVBR(n){
 check(Number.isSafeInteger(n)&&n!==1);
 return n%2?-(n-1)/2:n/2;
}
export function functionRecords(rows){
 const symbols=new Map(),values=[],instructions=[],types=[],shared=[];
 const floats=new Set();
 let type;

 let blocks=0;
 for(const [block,k,...a] of rows){
   if(block===17&&k!==1&&k!==19)types.push([k,...a]);
   if(block===8&&k===7){
     const t=types[a[0]];
     check(t&&[7,11,3].includes(t[0]));
     shared.push(t[0]===11?t[1]:1);
   }
   if(block===14&&k===1)symbols.set(a[0],String.fromCharCode(...a.slice(1)));
   if(block===8&&(k===7||k===8))values.push({global:values.length});
   if(block===11){
     if(k===1){type=a[0];continue}
     if(types[type]?.[0]===3)floats.add(values.length);
     if(k===6){values.push(a[0]>>>0);continue}
     if(k===20){
       check(a.length===7&&values[a[4]]===0&&a[2]===0);
       const offset=values[a[6]];
       check(Number.isInteger(offset)&&offset<shared[a[3]]);
       values.push({ptr:'lds'+a[3]+'['+offset+']'});continue;
     }
     if(k===2)values.push(0);
     else if(k===3)values.push(null);
     else if(k===4)values.push(types[type]?.[1]===1?signedVBR(a[0])&1:signedVBR(a[0])>>>0);
     else if(k===7)values.push(a.map(i=>{check(typeof values[i]==='number');return values[i]}));
     else check(false);
   }
   if(block===12){
     if(k===1){check(!blocks);blocks=a[0]}
     else instructions.push([k,...a]);
   }
 }
 check(blocks>0);
 return {blocks,values,symbols,instructions,shared,types,floats};
}

// Resolve the entry point's numthreads tuple from the DXIL metadata graph.
// MDNode operands are one-based, named metadata and LLVM values zero-based.
export function threadGroup(rows,values){
 const md=[null];
 let name,entry;
 for(const [block,kind,...a] of rows){
   if(block!==15)continue;
   if(kind===1)md.push(String.fromCharCode(...a));
   if(kind===2)md.push(values[a[1]]);
   if(kind===3)md.push(a);
   if(kind===4)name=String.fromCharCode(...a);
   if(kind===10&&name==='dx.entryPoints'){
     check(a.length===1);
     entry=md[a[0]+1];
   }
 }
 check(entry&&md[entry[1]]==='main');
 const tags=md[entry[4]];
 check(Array.isArray(tags));
 for(let i=0;i<tags.length;i+=2){
   if(md[tags[i]]===4){
     const tuple=md[tags[i+1]];
     check(Array.isArray(tuple)&&tuple.length===3);
     return tuple.map(index=>md[index]);
   }
 }
 check(false);
}
