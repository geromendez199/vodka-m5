// Per-interpreter state. Handles and offsets are virtual, never host pointers.
export const names=['GetProcessHeap','HeapAlloc','HeapFree','GetLastError','SetLastError',
 'GetCurrentThreadId','GetCurrentProcessId','GetTickCount','GetTickCount64',
 'QueryPerformanceFrequency','QueryPerformanceCounter','HeapSize','HeapReAlloc'];
export function kernel(heap){
 let error=0;
 const owned=new Set(),start=performance.now();
 function alloc(n,zero){
   const p=heap.XMemAllocDefault(Number(n));
   if(!p){error=8;return 0}
   owned.add(p);
   if(zero)heap.view(p).fill(0);
   return p;
 }
 function release(p){owned.delete(p);return heap.XMemFreeDefault(p)?1:0}
 return (name,a,b,c,d)=>{
   const elapsed=performance.now()-start;
   switch(name){
     case 'GetProcessHeap':return 1;
     case 'GetLastError':return error;
     case 'SetLastError':error=Number(BigInt.asUintN(32,a));return 0;
     case 'GetCurrentThreadId':case 'GetCurrentProcessId':return 1;
     case 'GetTickCount':return Math.floor(elapsed)>>>0;
     case 'GetTickCount64':return Math.floor(elapsed);
     case 'QueryPerformanceFrequency':case 'QueryPerformanceCounter':{
       const dst=heap.view(Number(a));
       if(dst.length<8)return 0;
       const n=name==='QueryPerformanceFrequency'?1000000:Math.floor(elapsed*1000);
       new DataView(dst.buffer,dst.byteOffset,8).setBigInt64(0,BigInt(n),true);
       return 1;
     }
   }
   const p=Number(c),fail=name==='HeapSize'?-1:0;
   if(a!==1n||(b&~9n)){error=87;return fail}
   if(name==='HeapAlloc')return alloc(c,b&8n);
   if(!owned.has(p)||!heap.live.has(p)){error=6;return fail}
   if(name==='HeapFree')return release(p);
   const old=heap.view(p);
   if(name==='HeapSize')return old.length;
   if(name!=='HeapReAlloc')throw Error('API desconocida');
   const next=alloc(d,b&8n);
   if(next){heap.view(next).set(old.subarray(0,Number(d)));release(p)}
   return next;
 };
}
