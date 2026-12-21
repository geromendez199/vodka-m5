// Limited XMem default allocator. Only the coordinator owns the free list.
// All worker ranges are disjoint and fixed before dispatch. Offset 0 means null.
export class Heap {
  constructor(pages,shared=false){
    this.memory=new WebAssembly.Memory({initial:pages,maximum:256,shared});
    this.slots=[[64,this.memory.buffer.byteLength]];
    this.live=new Map();
  }
  XMemAllocDefault(size,attributes=0n){
    if(!Number.isSafeInteger(size)||size<=0)return 0;
    const bits=BigInt(attributes);
    if(bits & ~(31n<<24n))return 0; // No hooks or virtual allocation flags.
    const align=2**Math.max(4,Number((bits>>24n)&31n));
    for(const [i,[lo,hi]] of this.slots.entries()){
      const start=Math.ceil(lo/align)*align, end=start+size;
      if(end>hi)continue;
      this.slots.splice(i,1,...[[lo,start],[end,hi]].filter(([x,y])=>y>x));
      this.live.set(start,end);
      return start;
    }
    return 0;
  }
  XMemFreeDefault(ptr){
    const end=this.live.get(ptr);
    if(!end)return false;
    this.live.delete(ptr);
    this.slots.push([ptr,end]);
    this.slots.sort((a,b)=>a[0]-b[0]);
    for(let i=this.slots.length-1;i>0;i--){
      const left=this.slots[i-1],right=this.slots[i];
      if(left[1]===right[0]){left[1]=right[1];this.slots.splice(i,1)}
    }
    return true;
  }
  view(ptr){
    if(!this.live.has(ptr))throw Error('Bloque de memoria inválido');
    return new Uint8Array(this.memory.buffer,ptr,this.live.get(ptr)-ptr);
  }
}
// PadState repr(C) in crates/larp-hle/src/modules/gameinput.rs, 28 bytes.
const masks=[4,8,16,32,1024,2048,0,0,2,1,4096,8192,64,128,256,512];
export function getGamepadState(pad,bytes){
  if(bytes.length<28)throw RangeError('PadState');
  const v=new DataView(bytes.buffer,bytes.byteOffset,28);
  bytes.fill(0,0,28);
  if(!pad || pad.mapping!=='standard')return false;
  let keys=0;
  masks.forEach((m,i)=>{if(pad.buttons[i]?.pressed)keys|=m});
  v.setUint32(0,keys,true);
  const limit=(x,min)=>Math.max(min,Math.min(1,x||0));
  for(let i=0;i<2;i++)v.setFloat32(4+i*4,limit(pad.buttons[i+6]?.value,0),true);
  for(let i=0;i<4;i++)v.setFloat32(12+i*4,limit(pad.axes[i],-1)*(i%2?-1:1),true);
  return true;
}
