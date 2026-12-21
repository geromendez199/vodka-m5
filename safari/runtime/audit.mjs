// Read-only inventory of standard PE32+ imports. Does not execute the input.
// An import descriptor is not a unique DLL. Report both numbers.
export function audit(data){
  if(data.length>64*1024*1024)throw Error('Máximo 64 MiB');
  const v=new DataView(data.buffer,data.byteOffset,data.byteLength);
  const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
  function check(ok){if(!ok)throw Error('PE32+ no admitido o incompleto')}
  check(data.length>=64 && u16(0)===0x5a4d);
  const p=u32(60), o=p+24;
  check(p>=64 && o+128<=data.length && u32(p)===0x4550 && u16(p+4)===0x8664);
  const count=u16(p+6), opt=u16(p+20);
  check(opt>=128 && count>0 && count<=96 && o+opt+40*count<=data.length && u16(o)===0x20b);
  const sections=Array.from({length:count},(_,i)=>{
    const q=o+opt+40*i;
    const start=u32(q+12),n=u32(q+16),file=u32(q+20);
    check(!n||file+n<=data.length);
    return {start,n,file};
  });
  function region(rva,min){
    const s=sections.find(s=>rva>=s.start && rva+min<=s.start+s.n);
    check(s);
    return [s.file+rva-s.start,s.file+s.n];
  }
  function name(rva){
    const [i,end]=region(rva,1);
    let n=i;
    while(n<end && n-i<512 && data[n]>=32 && data[n]<127)n++;
    check(n<end && n>i && data[n]===0);
    return String.fromCharCode(...data.subarray(i,n));
  }
  const result={slots:[],descriptors:0,imports:0,libraries:Object.create(null),delayed:u32(o+108)>13 && opt>=224 && !!u32(o+216)};
  if(u32(o+108)<2 || !u32(o+120))return result;
  const size=u32(o+124);
  if(!size&&!u32(o+120))return result;
  check(size>=20);
  const [dir]=region(u32(o+120),size);
  for(let d=dir;d+20<=dir+size && result.descriptors<512;d+=20){
    if(!u32(d)&&!u32(d+4)&&!u32(d+8)&&!u32(d+12)&&!u32(d+16))return result;
    const dll=name(u32(d+12)).toLowerCase();
    result.descriptors++;
    const imports=result.libraries[dll]??=[];
    let slot=u32(d+16);
    let [t,limit]=region(u32(d)||u32(d+16),8);
    for(;;t+=8){
      check(t+8<=limit);
      if(!u32(t)&&!u32(t+4))break;
      check(++result.imports<=16384);
      if(u32(t+4)&0x80000000)imports.push('#'+u16(t));
      else {check(!u32(t+4));imports.push(name(u32(t)+2))}
      result.slots.push({dll,symbol:imports.at(-1),slot});slot+=8;
    }
  }
  throw Error('Tabla de importaciones incompleta');
}
