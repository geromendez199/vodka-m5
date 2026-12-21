// Machine code from shade.s. Never given user-selected data as code.
export const kernel=Uint8Array.of(
  0xc5,0xfe,0x6f,0x02, 0xc4,0xc1,0x7e,0x6f,0x08, 0xc4,0xc1,0x7e,0x6f,0x11,
  0xc5,0xfd,0xdc,0xd9, 0xc5,0xe5,0xeb,0xe2, 0xc5,0xfe,0x7f,0x21, 0xc5,0xf8,0x77,0xc3
);
function leb(n){
  const bytes=[];
  do {const low=n&127;n>>>=7;bytes.push(low|(n?128:0))} while(n);
  return bytes;
}
const sized=data=>[...leb(data.length),...data];
const section=(n,...data)=>[n,...sized(data)];
const simd=n=>[0xfd,...leb(n)];
const ops=new Map([
  [0xe0,0x7b], [0xda,0x77], [0xde,0x79], [0xd8,0x73], // VPAVGB, VPMINUB, VPMAXUB, VPSUBUSB
  [0xdc,0x70], // VPADDUSB -> i8x16.add_sat_u
  [0xeb,0x50], [0xef,0x51], [0xdb,0x4e], // OR, XOR, AND
  [0xfe,0xae], [0xfa,0xb1] // VPADDD, VPSUBD
]);
const params=new Map([[1,0],[2,1],[8,2],[9,3]]);
function requireForm(ok){if(!ok)throw Error('Instrucción vectorial fuera del subconjunto admitido')}
export function compile(code,shared=false){
  requireForm(code.length>0 && code.length<=256);
  // 4 i32 pointers, 16 YMM registers split into 32 v128 locals.
  const body=[1,32,0x7b], known=new Set();
  const reg=(index,half)=>4+2*index+half;
  let p=0;
  while(p<code.length){
    if(code[p]===0xc3){
      requireForm(p+1===code.length);
      body.push(0x0b);
      return Uint8Array.of(0,97,115,109,1,0,0,0,
        ...section(1,1,0x60,4,127,127,127,127,0),
        ...section(2,1,1,101,1,109,2,shared?3:1,1,...leb(256)),
        ...section(3,1,0),...section(7,1,3,114,117,110,0,0),
        ...section(10,1,...sized(body)));
    }
    if(code[p]===0xc5 && code[p+1]===0xf8 && code[p+2]===0x77){
      // Upper halves are dead only immediately before the return.
      p+=3;requireForm(code[p]===0xc3);continue;
    }
    const prefix=code[p++];
    requireForm(prefix===0xc4 || prefix===0xc5);
    const ext=prefix===0xc4?code[p++]:0xe1;
    const vex=code[p++],op=code[p++],mod=code[p++];
    requireForm(mod!==undefined && (ext&31)===1 && (vex&4));
    const dst=((mod>>3)&7)+((prefix===0xc5?vex:ext)&128?0:8);
    const a=(~vex>>3)&15, b=(mod&7)+(ext&32?0:8);
    if(op===0x6f || op===0x7f){
      requireForm((vex&3)===2 && a===0 && (mod>>6)===0 && params.has(b));
      const load=op===0x6f;
      requireForm(load||known.has(dst));
      for(let h=0;h<2;h++){
        body.push(0x20,params.get(b));
        if(load)body.push(...simd(0),0,16*h,0x21,reg(dst,h));
        else body.push(0x20,reg(dst,h),...simd(11),0,16*h);
      }
      if(load)known.add(dst);
    }else{
      requireForm((vex&3)===1 && mod>=192 && ops.has(op) && known.has(a) && known.has(b));
      for(let h=0;h<2;h++)
        body.push(0x20,reg(a,h),0x20,reg(b,h),...simd(ops.get(op)),0x21,reg(dst,h));
      known.add(dst);
    }
  }
  throw Error('Falta RET');
}
export async function instantiate(memory,shared,code=kernel){
  const {instance}=await WebAssembly.instantiate(compile(code,shared),{e:{m:memory}});
  return instance.exports.run;
}
