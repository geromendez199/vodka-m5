// Single-surface 2D DDS. Decode the largest mip only, in encoded color space.
const rgb=v=>[v>>11,(v>>5)&63,v&31].map((x,i)=>i===1?(x<<2|x>>4):(x<<3|x>>2));
const mix=(a,b,n,d)=>Math.floor(((d-n)*a+n*b)/d);
export function decodeDDS(buffer){
 const v=new DataView(buffer),u=i=>v.getUint32(i,true);
 if(buffer.byteLength<128||u(0)!==0x20534444||u(4)!==124||u(76)!==32)
   throw Error('Cabecera DDS inválida');
 const width=u(16),height=u(12);
 if(!width||!height||width>2048||height>2048||u(24)>1||(u(112)&0x20fe00))
   throw Error('Se requiere una textura 2D de hasta 2048 × 2048');
 let p=128,format;
 if(u(80)&4){
   if(u(84)===0x30315844){
     if(buffer.byteLength<148||u(132)!==3||u(136)&4||u(140)!==1)throw Error('DDS DX10 incompatible');
     format=({28:'RGBA',29:'RGBA',87:'BGRA',91:'BGRA',71:'BC1',72:'BC1',77:'BC3',78:'BC3'})[u(128)];
     p=148;
   }else format=({0x31545844:'BC1',0x35545844:'BC3'})[u(84)];
 }else if((u(80)&65)===65&&u(88)===32&&u(96)===65280&&u(104)===0xff000000){
   if(u(92)===255&&u(100)===16711680)format='RGBA';
   if(u(100)===255&&u(92)===16711680)format='BGRA';
 }
 if(!format)throw Error('Se admite BC1, BC3, RGBA8 o BGRA8');
 const bc3=format==='BC3',compressed=format.startsWith('BC');
 const pitch=u(8)&8?u(20):width*4;
 const size=compressed?Math.ceil(width/4)*Math.ceil(height/4)*(bc3?16:8):pitch*height;
 if((!compressed&&pitch<width*4)||p+size>buffer.byteLength)throw Error('Datos DDS incompletos');
 const data=new Uint8Array(width*height*4);
 if(!compressed){
   for(let y=0;y<height;y++)data.set(new Uint8Array(buffer,p+y*pitch,width*4),y*width*4);
   if(format==='BGRA')for(let i=0;i<data.length;i+=4){
     const b=data[i];data[i]=data[i+2];data[i+2]=b;
   }
 }else for(let y=0;y<height;y+=4)for(let x=0;x<width;x+=4){
   const alpha=[255];let bits=0;
   if(bc3){
     const a=v.getUint8(p),b=v.getUint8(p+1),d=a>b?7:5;
     alpha[0]=a;alpha.push(b);
     for(let j=1;j<d;j++)alpha.push(mix(a,b,j,d));
     if(d===5)alpha.push(0,255);
     bits=u(p+2)+v.getUint16(p+6,true)*4294967296;
     p+=8;
   }
   const a=v.getUint16(p,true),b=v.getUint16(p+2,true),idx=u(p+4);
   const c=rgb(a),e=rgb(b),opaque=bc3||a>b;
   const colors=[c,e,c.map((z,i)=>mix(z,e[i],1,opaque?3:2)),
     opaque?c.map((z,i)=>mix(z,e[i],2,3)):[0,0,0]];
   for(let j=0;j<16;j++,bits=Math.floor(bits/8)){
     const X=x+j%4,Y=y+(j>>2);
     if(X>=width||Y>=height)continue;
     const k=(idx>>>(2*j))&3,i=4*(Y*width+X);
     data.set(colors[k],i);
     data[i+3]=!opaque&&k===3?0:alpha[bits&7];
   }
   p+=8;
 }
 return {width,height,data,format};
}
