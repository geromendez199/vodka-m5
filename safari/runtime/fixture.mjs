export const width=512,height=256;
export const tint=[22,6,28];
// A deterministic skyline. The AVX2 program adds ambient light and alpha.
export function skyline(){
  const bytes=new Uint8Array(width*height*4);
  const hash=n=>Math.imul(n^0x4ac7,0x45d9f3b)>>>24;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const reflection=y>=184;
    const u=reflection?(x+((hash(y)%13)-6)+width)%width:x;
    const v=reflection?Math.floor(184-(y-184)*1.36):y;
    const i=(y*width+x)*4;
    let r=26+v*1.32,g=14+v*.51,b=91+v*.31;
    if((u-300)**2+(v-105)**2<70**2 && (v<104||v%7>1)){
      r=255;g=195;b=72;
    }
    if(v<78 && hash(v*727+u)===1 && u%2===0){r=177;g=178;b=205}
    for(let layer=0;layer<2;layer++){
      const w=layer?25:14, id=Math.floor((u+layer*7)/w);
      const roof=162+layer*9-hash(id+71*layer)*(.18+Math.abs(id*w-290)/800);
      const local=(u+layer*7)%w;
      if(v>roof && local<w-2){
        r=layer?3:66;g=layer?10:36;b=layer?23:78;
        if(v-roof<2){r=250;g=45;b=103}
        if(local%5<2 && v%6<2 && hash(id*37+Math.floor(v/6)*5+Math.floor(local/5))>140){
          r=layer?32:235;g=layer?189:142;b=layer?180:107;
        }
      }
    }
    const dim=reflection?.14+hash(y)/550:1;
    bytes[i]=r*dim;bytes[i+1]=g*dim;bytes[i+2]=b*dim;
  }
  return bytes;
}
export function verify(src,out){
  if(out.length!==src.length)throw Error('Longitud incorrecta');
  for(let i=0;i<out.length;i++){
    const expected=i%4===3?255:Math.min(255,src[i]+tint[i%4]);
    if(out[i]!==expected)throw Error('Diferencia en el byte '+i);
  }
}
