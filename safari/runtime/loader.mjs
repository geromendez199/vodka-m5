import {names} from './win.mjs';
import {audit} from './audit.mjs';
import {execute} from './frame.mjs';
import fixture from './frame-pe.mjs';

// Opaque host tokens, never native addresses.
const symbols=new Map([
 ['xgameruntime.dll!XGameRuntimeInitialize',4096],
 ['xmem.dll!XMemAlloc',4112],
 ['xmem.dll!XMemAllocDefault',4176],
 ['xmem.dll!XMemFreeDefault',4192],
 ['xmem.dll!XMemIsToolsMemAvailable',4208],
 ['lab.dll!SubmitFrame',4128],
 ['xmem.dll!XMemFree',4144],
 ['xgameruntime.dll!XGameRuntimeUninitialize',4160]
]);
import {userNames,lookupNames} from './services.mjs';
;[...userNames,...lookupNames].forEach((name,i)=>symbols.set('xgameruntime.dll!'+name,4224+16*i));
names.forEach((name,i)=>symbols.set('kernel32.dll!'+name,4608+16*i));
const resolve=({dll,symbol})=>symbols.get(dll+'!'+symbol);
export const coverage=report=>report.slots.filter(resolve).length;

export function mapPE(bytes){
 const report=audit(bytes);
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 const u=i=>v.getUint32(i,true),short=i=>v.getUint16(i,true);
 const pe=u(60),opt=pe+24,count=short(pe+6),size=u(opt+56),headers=u(opt+60);
 const entry=u(opt+16),table=opt+short(pe+20);
 function check(ok){if(!ok)throw Error('Imagen PE incompatible')}
 check(!report.delayed&&u(opt+108)>=2&&u(opt+108)<=16&&short(pe+20)>=112+8*u(opt+108));
 check(size<=16*1024*1024&&headers>=table+40*count&&headers<=bytes.length&&headers<size);
 if(u(opt+108)>9&&u(opt+112+9*8))throw Error('TLS del ejecutable sin implementar'); // TLS is not implemented.
 const sections=[],image=new Uint8Array(size),iat=new Set();
 image.set(bytes.subarray(0,headers));
 for(let i=0;i<count;i++){
   const q=table+i*40,start=u(q+12),raw=u(q+16),file=u(q+20);
   const end=start+Math.max(raw,u(q+8)),exec=!!(u(q+36)&0x20000000);
   check(start>=headers&&end<=size&&(!raw||file>=headers));
   check(sections.every(s=>s.end<=start||end<=s.start));
   sections.push({start,end,exec});
   image.set(bytes.subarray(file,file+raw),start);
 }
 const text=sections.find(s=>s.exec&&entry>=s.start&&entry<s.end);
 check(text);
 const view=new DataView(image.buffer);
 for(const item of report.slots){
   const {slot,dll,symbol}=item,token=resolve(item);
   if(!token)throw Error('Importación pendiente '+dll+'!'+symbol);
   check(slot%8===0&&!iat.has(slot)&&sections.some(s=>!s.exec&&slot>=s.start&&slot+8<=s.end));
   iat.add(slot);
   view.setBigUint64(slot,BigInt(token),true);
 }
 return {image,entry,text,report,iat};
}

// Fixed-step interpreter, no native execution.
export function boot(bytes=fixture){
 const pe=mapPE(bytes);
 return {...execute(pe.image,50000,pe),report:pe.report};
}

export function runLocal(bytes){
 const pe=mapPE(bytes);
 return execute(pe.image,50000,{...pe,local:true});
}

// Preflight without mapping or running the image.
export function requirements(bytes,report=audit(bytes)){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 const opt=v.getUint32(60,true)+24;
 const size=v.getUint32(opt+56,true);
 const tls=v.getUint16(opt-4,true)>=192&&v.getUint32(opt+108,true)>9&&!!v.getUint32(opt+184,true);
 const missing=report.slots.filter(x=>!resolve(x)).map(x=>x.dll+'!'+x.symbol);
 const issues=[];
 if(size>16*1024*1024)issues.push('La imagen supera los 16 MiB');
 if(tls)issues.push('Requiere almacenamiento local por hilo (TLS)');
 if(report.delayed)issues.push('Requiere importaciones diferidas');
 if(missing.length)issues.push(missing.length+' importaciones sin resolver');
 return {size,tls,missing,issues};
}
