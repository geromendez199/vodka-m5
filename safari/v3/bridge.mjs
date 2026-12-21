// Only for the bundled, freestanding arithmetic leaf function.
// No user-selected machine code, system calls, imports or native execution.
export function entry(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
  const check=ok=>{if(!ok)throw Error('PE32+ no compatible')};
  check(bytes.length>=64 && u16(0)===0x5a4d);
  const pe=u32(60), opt=pe+24;
  check(opt<=bytes.length && u32(pe)===0x4550 && u16(pe+4)===0x8664);
  const count=u16(pe+6), header=u16(pe+20);
  check(header>=112 && count>0 && count<=96 && opt+header+40*count<=bytes.length);
  check(u16(opt)===0x20b);
  const rva=u32(opt+16);
  for(let i=0;i<count;i++){
    const s=opt+header+i*40, offset=rva-u32(s+12);
    const length=Math.min(u32(s+8),u32(s+16)), raw=u32(s+20);
    if(offset<0 || offset>=length)continue;
    check((u32(s+36)&0x20000000)!==0 && raw+length<=bytes.length);
    return bytes.subarray(raw+offset,raw+Math.min(length,offset+64));
  }
  throw Error('Punto de entrada ausente');
}

// Four Windows x64 floating-point arguments in XMM0..3 become f64 locals.
// Translate low lanes only. Reject memory operands, branches and other opcodes.
export function translate(code){
  const ops=new Map([[0x58,0xa0],[0x5c,0xa1],[0x59,0xa2],[0x5e,0xa3]]);
  const defined=new Set([0,1,2,3]);
  const body=[1,4,124]; // Four extra f64 locals for XMM4..7.
  for(let i=0;i<code.length && i<=48;i+=4){
    if(code[i]===0xc3){
      body.push(0x20,0,0x0b);
      return Uint8Array.from([0,97,115,109,1,0,0,0,
        1,9,1,0x60,4,124,124,124,124,1,124,
        3,2,1,0,7,7,1,3,114,117,110,0,0,
        10,body.length+2,1,body.length,...body]);
    }
    const mod=code[i+3], dst=(mod>>3)&7,src=mod&7, op=ops.get(code[i+2]);
    const kind=code[i+2];
    if(code[i]!==0xf2 || code[i+1]!==0x0f || mod===undefined || (mod>>6)!==3)
      throw Error('Instrucción fuera del subconjunto SSE2');
    const dest=kind===0x11?src:dst;
    if(!defined.has(kind===0x11?dst:src) || (op && !defined.has(dst)))
      throw Error('Registro sin inicializar');
    defined.add(dest);
    if(kind===0x10) body.push(0x20,src,0x21,dst); // MOVSD
    else if(kind===0x11) body.push(0x20,dst,0x21,src);
    else if(kind===0x51) body.push(0x20,src,0x9f,0x21,dst); // SQRTSD
    else if(op) body.push(0x20,dst,0x20,src,op,0x21,dst);
    else throw Error('Operación SSE2 no admitida');
  }
  throw Error('Falta RET');
}
export async function compileVelocity(bytes){
  const {instance}=await WebAssembly.instantiate(translate(entry(bytes)));
  const run=instance.exports.run;
  if(run(8,-.5,10,.25)!==6.75 || run(-2,1,20,.25)!==3)throw Error('Resultado incorrecto');
  return run;
}
