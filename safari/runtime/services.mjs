export const userNames=['XUserGetLocalId','XUserGetId','XUserGetIsGuest','XUserGetState'];
// Offline identity values from larp-hle/modules/xuser.rs. No Xbox Live access.
export const lookupNames=['XUserFindUserByLocalId','XUserFindUserById','XUserDuplicateHandle'];
export const player={name:'Player',local:1n,id:0x9000000000001n};
export function userCall(name,heap,handle,ptr){
 const expected=name==='XUserFindUserById'?player.id:player.local;
 if(handle!==expected)return 0x89245104;
 const bytes=heap.view(Number(ptr)),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 if(lookupNames.includes(name)){v.setBigUint64(0,1n,true);return 0}
 switch(name){
 case 'XUserGetLocalId':v.setBigUint64(0,player.local,true);break;
 case 'XUserGetId':v.setBigUint64(0,player.id,true);break;
 case 'XUserGetIsGuest':v.setUint8(0,0);break;
 case 'XUserGetState':v.setUint32(0,0,true);break;
 default:throw Error('Usuario fuera del perfil');
 }
 return 0;
}
const key='vodka.profile.'+player.local+'.frame.v1';
export function saveFrame(store,bytes){
 if(bytes.length!==32768)throw Error('Tamaño inválido');
 store.setItem(key,btoa(String.fromCharCode(...bytes)));
}
export function restoreFrame(store){
 const data=store.getItem(key);
 if(!data||data.length!==43692)throw Error('No hay un cuadro válido guardado');
 const frame=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
 if(frame.length!==32768)throw Error('Cuadro incompleto');
 return frame;
}
// Mono PCM16 source voice, one buffer. Web Audio owns sample-rate conversion.
export function submitPCM(ctx,pcm,rate){
 const buffer=ctx.createBuffer(1,pcm.length,rate);
 const samples=buffer.getChannelData(0);
 pcm.forEach((s,i)=>samples[i]=s/32768);
 const source=ctx.createBufferSource();
 source.buffer=buffer;source.connect(ctx.destination);source.start();
 return source;
}
export async function testAudio(){
 const ctx=new AudioContext();
 try{
   await ctx.resume();
   const pcm=Int16Array.from({length:9600},(_,i)=>3500*Math.sin(Math.PI*i/9600)*Math.sin(2*Math.PI*440*i/48000));
   await new Promise(resolve=>{submitPCM(ctx,pcm,48000).onended=resolve});
 }finally{await ctx.close()}
}
