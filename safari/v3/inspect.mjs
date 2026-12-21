// Only read fixed-size header regions. No executable bytes are passed to the translator.
export async function inspect(file){
  async function read(at,count){
    if(at<0 || at+count>file.size) throw Error('Cabecera incompleta');
    const bytes=await file.slice(at,at+count).arrayBuffer();
    if(bytes.byteLength!==count) throw Error('Lectura incompleta');
    return new DataView(bytes);
  }
  const dos=await read(0,64);
  if(dos.getUint16(0,true)!==0x5a4d)throw Error('Sin cabecera MZ');
  const pos=dos.getUint32(60,true);
  if(pos<64)throw Error('Posición PE inválida');
  const pe=await read(pos,24);
  if(pe.getUint32(0,true)!==0x4550)throw Error('Firma PE ausente');
  const machine=pe.getUint16(4,true), count=pe.getUint16(6,true), size=pe.getUint16(20,true);
  if(!count || count>96 || size<112 || pos+24+size+40*count>file.size)
    throw Error('Tabla de secciones inválida');
  const opt=await read(pos+24,112);
  if(opt.getUint16(0,true)!==0x20b)throw Error('Se requiere PE32+');
  const arch=machine===0x8664?'x86-64':machine===0xaa64?'ARM64':'otra arquitectura';
  return 'Cabecera PE32+ · '+arch+' · '+count+' secciones. El formato no identifica el juego ni demuestra que sea compatible.';
}
