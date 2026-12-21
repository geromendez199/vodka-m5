(()=>{var FA=Uint8Array.of(197,254,111,2,196,193,126,111,8,196,193,126,111,17,197,253,220,217,197,229,235,226,197,254,127,33,197,248,119,195);function $(A){let n=[];do{let e=A&127;A>>>=7,n.push(e|(A?128:0))}while(A);return n}var fA=A=>[...$(A.length),...A],L=(A,...n)=>[A,...fA(n)],j=A=>[253,...$(A)],uA=new Map([[224,123],[218,119],[222,121],[216,115],[220,112],[235,80],[239,81],[219,78],[254,174],[250,177]]),dA=new Map([[1,0],[2,1],[8,2],[9,3]]);function P(A){if(!A)throw Error("Instrucci\xF3n vectorial fuera del subconjunto admitido")}function kA(A,n=!1){P(A.length>0&&A.length<=256);let e=[1,32,123],t=new Set,i=(o,a)=>4+2*o+a,r=0;for(;r<A.length;){if(A[r]===195)return P(r+1===A.length),e.push(11),Uint8Array.of(0,97,115,109,1,0,0,0,...L(1,1,96,4,127,127,127,127,0),...L(2,1,1,101,1,109,2,n?3:1,1,...$(256)),...L(3,1,0),...L(7,1,3,114,117,110,0,0),...L(10,1,...fA(e)));if(A[r]===197&&A[r+1]===248&&A[r+2]===119){r+=3,P(A[r]===195);continue}let o=A[r++];P(o===196||o===197);let a=o===196?A[r++]:225,s=A[r++],c=A[r++],u=A[r++];P(u!==void 0&&(a&31)===1&&s&4);let d=(u>>3&7)+((o===197?s:a)&128?0:8),l=~s>>3&15,p=(u&7)+(a&32?0:8);if(c===111||c===127){P((s&3)===2&&l===0&&u>>6===0&&dA.has(p));let h=c===111;P(h||t.has(d));for(let m=0;m<2;m++)e.push(32,dA.get(p)),h?e.push(...j(0),0,16*m,33,i(d,m)):e.push(32,i(d,m),...j(11),0,16*m);h&&t.add(d)}else{P((s&3)===1&&u>=192&&uA.has(c)&&t.has(l)&&t.has(p));for(let h=0;h<2;h++)e.push(32,i(l,h),32,i(p,h),...j(uA.get(c)),33,i(d,h));t.add(d)}}throw Error("Falta RET")}async function J(A,n,e=FA){let{instance:t}=await WebAssembly.instantiate(kA(e,n),{e:{m:A}});return t.exports.run}var pA=[197,254,111,2,196,193,126,111,8],xA=[197,248,119,195],mA={half:Uint8Array.of(...pA,197,253,224,193,197,254,127,1,...xA),difference:Uint8Array.of(...pA,196,193,126,111,17,197,253,218,217,197,253,222,225,197,221,216,227,197,253,219,194,197,221,235,224,197,254,127,33,...xA)};function WA(A,n,e){let t=A.slice();for(let i=0;i<A.length;i++)i%4!==3&&(t[i]=e==="half"?A[i]+n[i]+1>>1:Math.abs(A[i]-n[i]));return t}async function hA(A,n,e){if(A.length!==n.length||A.length%4||!Object.hasOwn(mA,e))throw Error("Comparaci\xF3n inv\xE1lida");let t,i;try{t=new WebAssembly.Memory({initial:1,maximum:1}),i=await J(t,!1,mA[e])}catch{return{data:WA(A,n,e),path:"JavaScript"}}let r=new Uint8Array(t.buffer),o=new Uint8Array(A.length),a=16384;for(let s=3;s<32;s+=4)r[3*a+s]=255;for(let s=0;s<A.length;s+=a){let c=Math.min(a,A.length-s);r.set(A.subarray(s,s+c)),r.set(n.subarray(s,s+c),a);for(let u=0;u<c;u+=32)i(2*a+u,u,a+u,3*a);o.set(r.subarray(2*a,2*a+c),s)}return{data:o,path:"AVX2 \u2192 Wasm SIMD"}}var F=[22,6,28];function k(){let A=new Uint8Array(524288),n=e=>Math.imul(e^19143,73244475)>>>24;for(let e=0;e<256;e++)for(let t=0;t<512;t++){let i=e>=184,r=i?(t+(n(e)%13-6)+512)%512:t,o=i?Math.floor(184-(e-184)*1.36):e,a=(e*512+t)*4,s=26+o*1.32,c=14+o*.51,u=91+o*.31;(r-300)**2+(o-105)**2<70**2&&(o<104||o%7>1)&&(s=255,c=195,u=72),o<78&&n(o*727+r)===1&&r%2===0&&(s=177,c=178,u=205);for(let l=0;l<2;l++){let p=l?25:14,h=Math.floor((r+l*7)/p),m=162+l*9-n(h+71*l)*(.18+Math.abs(h*p-290)/800),b=(r+l*7)%p;o>m&&b<p-2&&(s=l?3:66,c=l?10:36,u=l?23:78,o-m<2&&(s=250,c=45,u=103),b%5<2&&o%6<2&&n(h*37+Math.floor(o/6)*5+Math.floor(b/5))>140&&(s=l?32:235,c=l?189:142,u=l?180:107))}let d=i?.14+n(e)/550:1;A[a]=s*d,A[a+1]=c*d,A[a+2]=u*d}return A}function gA(A,n){if(n.length!==A.length)throw Error("Longitud incorrecta");for(let e=0;e<n.length;e++){let t=e%4===3?255:Math.min(255,A[e]+F[e%4]);if(n[e]!==t)throw Error("Diferencia en el byte "+e)}}function _A(A,n,e){if(A.length!==n*e*4)throw Error("Dimensiones incorrectas");let t=[{data:A,width:n,height:e}];for(;n>1||e>1;){let i=Math.max(1,n>>1),r=Math.max(1,e>>1),o=new Uint8Array(i*r*4);for(let a=0;a<r;a++)for(let s=0;s<i;s++){let c=(2*a*n+2*s)*4,u=c+(n>1?4:0),d=e>1?n*4:0;for(let l=0;l<4;l++)o[(a*i+s)*4+l]=A[c+l]+A[u+l]+A[c+d+l]+A[u+d+l]+2>>2}t.push({data:o,width:i,height:r}),n=i,e=r,A=o}return t}function K(){let A=k();for(let n=3;n<A.length;n+=4)A[n]=255;return _A(A,512,256)}function HA(A,n,e,t){let{width:i,height:r}=e[0],o=A.configure(i,r,e.length,t);if(!o||o!==n.byteLength)throw Error("El tama\xF1o de la textura no coincide");return new Uint8Array(A.memory.buffer,A.tiled_ptr(),o).set(n),e.map(({data:a,width:s,height:c},u)=>{let d=A.convert(u,0);if(!d||d!==a.length)throw Error("Error en el nivel "+u);let l=new Uint8Array(A.memory.buffer,A.row_ptr(),d).slice();for(let p=0;p<d;p++)if(l[p]!==a[p])throw Error("Diferencia en nivel "+u+", byte "+p);return{width:s,height:c,data:l}})}async function bA(A){let n=await fetch(A);if(!n.ok)throw Error("No se pudo cargar "+A);return new Uint8Array(await n.arrayBuffer())}async function yA(){let[A,n]=await Promise.all([bA("./texture.wasm"),bA("./bahia.bin")]),{instance:e}=await WebAssembly.instantiate(A);return{levels:HA(e.exports,n,K(),9),tiled:n}}var wA=A=>[A>>11,A>>5&63,A&31].map((n,e)=>e===1?n<<2|n>>4:n<<3|n>>2),AA=(A,n,e,t)=>Math.floor(((t-e)*A+e*n)/t);function eA(A){let n=new DataView(A),e=l=>n.getUint32(l,!0);if(A.byteLength<128||e(0)!==542327876||e(4)!==124||e(76)!==32)throw Error("Cabecera DDS inv\xE1lida");let t=e(16),i=e(12);if(!t||!i||t>2048||i>2048||e(24)>1||e(112)&2162176)throw Error("Se requiere una textura 2D de hasta 2048 \xD7 2048");let r=128,o;if(e(80)&4)if(e(84)===808540228){if(A.byteLength<148||e(132)!==3||e(136)&4||e(140)!==1)throw Error("DDS DX10 incompatible");o={28:"RGBA",29:"RGBA",87:"BGRA",91:"BGRA",71:"BC1",72:"BC1",77:"BC3",78:"BC3"}[e(128)],r=148}else o={827611204:"BC1",894720068:"BC3"}[e(84)];else(e(80)&65)===65&&e(88)===32&&e(96)===65280&&e(104)===4278190080&&(e(92)===255&&e(100)===16711680&&(o="RGBA"),e(100)===255&&e(92)===16711680&&(o="BGRA"));if(!o)throw Error("Se admite BC1, BC3, RGBA8 o BGRA8");let a=o==="BC3",s=o.startsWith("BC"),c=e(8)&8?e(20):t*4,u=s?Math.ceil(t/4)*Math.ceil(i/4)*(a?16:8):c*i;if(!s&&c<t*4||r+u>A.byteLength)throw Error("Datos DDS incompletos");let d=new Uint8Array(t*i*4);if(s)for(let l=0;l<i;l+=4)for(let p=0;p<t;p+=4){let h=[255],m=0;if(a){let w=n.getUint8(r),C=n.getUint8(r+1),B=w>C?7:5;h[0]=w,h.push(C);for(let S=1;S<B;S++)h.push(AA(w,C,S,B));B===5&&h.push(0,255),m=e(r+2)+n.getUint16(r+6,!0)*4294967296,r+=8}let b=n.getUint16(r,!0),E=n.getUint16(r+2,!0),g=e(r+4),f=wA(b),y=wA(E),v=a||b>E,R=[f,y,f.map((w,C)=>AA(w,y[C],1,v?3:2)),v?f.map((w,C)=>AA(w,y[C],2,3)):[0,0,0]];for(let w=0;w<16;w++,m=Math.floor(m/8)){let C=p+w%4,B=l+(w>>2);if(C>=t||B>=i)continue;let S=g>>>2*w&3,V=4*(B*t+C);d.set(R[S],V),d[V+3]=!v&&S===3?0:h[m&7]}r+=8}else{for(let l=0;l<i;l++)d.set(new Uint8Array(A,r+l*c,t*4),l*t*4);if(o==="BGRA")for(let l=0;l<d.length;l+=4){let p=d[l];d[l]=d[l+2],d[l+2]=p}}return{width:t,height:i,data:d,format:o}}var XA=(A="fn shade(rgba:vec4u)->vec4u{return rgba;}")=>`
${A}
@group(0) @binding(0) var image: texture_2d<f32>;
@vertex fn vertex(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
  return vec4f(f32((i<<1u)&2u)*2.-1.,f32(i&2u)*2.-1.,0.,1.);
}
@fragment fn pixel(@builtin(position) p:vec4f)->@location(0) vec4f {
  let rgba=vec4u(round(textureLoad(image,vec2i(p.xy),0)*255.0));
  return vec4f(shade(rgba)&vec4u(255u))/255.0;
}`;function D(A){if(!A)throw Error("Estado o recurso D3D12 incompatible")}var nA=class{constructor(n,e){this.device=n,this.pipeline=e,this.encoder=n.createCommandEncoder(),this.resources=[]}CreateCommittedResource({Dimension:n,Width:e,Height:t,Format:i,MipLevels:r},o){D(n===3&&i===28&&e>0&&t>0&&Number.isInteger(r)&&r>=1&&r<=Math.floor(Math.log2(Math.max(e,t)))+1),D([1024,4].includes(o));let a=[e,t],s=this.device.createTexture({size:a,mipLevelCount:r,format:"rgba8unorm",usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.COPY_SRC|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT});return this.resources.push(s),{state:o,size:a,tex:s,levels:r}}ResourceBarrier(n,e,t){D(n.state===e&&(e===1024&&t===128||e===4&&t===2048)),n.state=t}CopyTextureRegion(n,e,t,i=0,r=0){let o=!!n.tex,a=o?n:e,s=tA(a,i);D(r%512===0&&a.state===(o?1024:2048)&&t%256===0&&t>=s[0]*4);let c={offset:r,buffer:o?e:n,bytesPerRow:t};D(c.buffer.size>=r+t*s[1]),o?this.encoder.copyBufferToTexture(c,{texture:a.tex,mipLevel:i},s):this.encoder.copyTextureToBuffer({texture:a.tex,mipLevel:i},c,s)}OMSetRenderTargets(n,e=0){D(n.state===4),this.target=n,this.dstLevel=e}SetGraphicsRootDescriptorTable(n,e,t=0){D(n===0&&e.state===128),this.input=e,this.srcLevel=t}DrawInstanced(n,e,t,i){D(n===3&&e===1&&t===0&&i===0),D(this.target?.state===4&&this.input?.state===128);let r=tA(this.target,this.dstLevel);D(tA(this.input,this.srcLevel).every((s,c)=>r[c]===s));let o=this.device.createBindGroup({layout:this.pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:this.input.tex.createView({baseMipLevel:this.srcLevel,mipLevelCount:1})}]}),a=this.encoder.beginRenderPass({colorAttachments:[{view:this.target.tex.createView({baseMipLevel:this.dstLevel,mipLevelCount:1}),loadOp:"clear",storeOp:"store",clearValue:[0,0,0,1]}]});a.setPipeline(this.pipeline),a.setBindGroup(0,o),a.draw(n,e,t,i),a.end()}};function tA(A,n){return D(Number.isInteger(n)&&n>=0&&n<A.levels),A.size.map(e=>Math.max(1,e>>n))}async function EA(A,n,e){let{width:t,height:i}=n[0],r=0,o=n.map(({data:p,width:h,height:m},b)=>{D(h===Math.max(1,t>>b)&&m===Math.max(1,i>>b)&&p.length===4*h*m);let E=Math.ceil(h*4/256)*256,g=Math.ceil(r/512)*512;return r=g+E*m,{pitch:E,offset:g}}),a=new Uint8Array(r);n.forEach(({data:p,width:h,height:m},b)=>{let{offset:E,pitch:g}=o[b];for(let f=0;f<m;f++)a.set(p.subarray(f*h*4,(f+1)*h*4),E+f*g)});let s=A.createShaderModule({code:XA(e)}),c=await A.createRenderPipelineAsync({layout:"auto",vertex:{module:s,entryPoint:"vertex"},fragment:{module:s,entryPoint:"pixel",targets:[{format:"rgba8unorm"}]}}),u=new nA(A,c),d={Dimension:3,Width:t,Height:i,Format:28,MipLevels:n.length};A.pushErrorScope("validation");let l=!0;try{let p=A.createBuffer({size:r,usage:GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST});u.resources.push(p);let h=A.createBuffer({size:r,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});u.resources.push(h),A.queue.writeBuffer(p,0,a);let m=u.CreateCommittedResource(d,1024),b=u.CreateCommittedResource(d,4);o.forEach(({pitch:y,offset:v},R)=>u.CopyTextureRegion(m,p,y,R,v)),u.ResourceBarrier(m,1024,128);for(let y=0;y<n.length;y++)u.OMSetRenderTargets(b,y),u.SetGraphicsRootDescriptorTable(0,m,y),u.DrawInstanced(3,1,0,0);u.ResourceBarrier(b,4,2048),o.forEach(({pitch:y,offset:v},R)=>u.CopyTextureRegion(h,b,y,R,v)),A.queue.submit([u.encoder.finish()]),l=!1;let E=await A.popErrorScope();if(E)throw Error(E.message);await h.mapAsync(GPUMapMode.READ);let g=new Uint8Array(h.getMappedRange()),f=n.map(({width:y,height:v},R)=>{let{offset:w,pitch:C}=o[R],B=new Uint8Array(4*y*v);for(let S=0;S<v;S++)B.set(g.subarray(w+S*C,w+S*C+y*4),S*y*4);return B});return h.unmap(),f}finally{l&&await A.popErrorScope(),u.resources.forEach(p=>p.destroy())}}var M=(A,n,e,t)=>A<<25|n<<17|e<<9|t,vA=A=>[0,1,2].flatMap(A);function H(A,n=50462976){let e=new DataView(new ArrayBuffer(4*(A.length+3)));return[...A,4160755727,n,3212902400].forEach((t,i)=>e.setUint32(4*i,t,!0)),new Uint8Array(e.buffer)}var X={neon:{label:"Ne\xF3n",code:H([M(37,0,0,160),M(19,0,0,255),255,M(22,1,1,129),M(20,2,2,255),128]),pixel:(A,n,e)=>[Math.min(255,A+32),n>>1,Math.max(e,128)]},mono:{label:"Monocromo",code:H([M(37,4,0,257),M(37,4,4,257),M(37,4,4,258),M(22,4,4,130)],50594820),pixel:(A,n,e)=>{let t=A+n*2+e>>2;return[t,t,t]}},negative:{label:"Negativo",code:H(vA(A=>[M(29,A,A,255),255])),pixel:(A,n,e)=>[255-A,255-n,255-e]},print:{label:"Serigraf\xEDa",code:H(vA(A=>[M(27,A,A,255),192,M(28,A,A,160)])),pixel:(A,n,e)=>[A,n,e].map(t=>64*Math.floor(t/64)+32)}};async function zA(A){let{instance:{exports:n}}=await WebAssembly.instantiate(A);return(e,t)=>{let i=n.reserve(t.byteLength);if(!i)throw Error("Se requiere un archivo de 1 byte a 4 MiB.");new Uint8Array(n.memory.buffer,i,t.byteLength).set(t);let r=n.run(e),o=new TextDecoder().decode(new Uint8Array(n.memory.buffer,n.output(),Math.abs(r)));if(r<=0)throw Error(o);return o}}var rA;async function O(){if(!rA){let A=await fetch("./shader.wasm");if(!A.ok)throw Error("No se pudo cargar shader.wasm");rA=await zA(await A.arrayBuffer())}return rA}function z(A,n){if(!Object.hasOwn(X,n))throw Error("Programa desconocido");let{code:e,pixel:t,label:i}=X[n],[r,o]=A(0,e).split(`---
`);if(!o)throw Error("Falta el programa de color");return{asm:r,wgsl:o,pixel:t,label:i}}async function Y(A,n,{wgsl:e,pixel:t}){let i=await EA(A,n,e);return n.forEach(({data:r},o)=>{let a=i[o];for(let s=0;s<r.length;s+=4){let[c,u,d]=t(r[s],r[s+1],r[s+2]);if(a[s]!==c||a[s+1]!==u||a[s+2]!==d||a[s+3]!==r[s+3])throw Error("Diferencia en nivel "+o+", p\xEDxel "+s/4)}}),i}async function YA(A,n,e){let t;try{let i=await e?.requestAdapter();if(!i)throw Error("WebGPU no disponible");let r=z(await O(),n);t=await i.requestDevice();let[o]=await Y(t,[A],r);return{data:o,status:"WebGPU \xB7 verificado con CPU"}}catch(i){let r=A.data.slice(),o=X[n].pixel;for(let a=0;a<r.length;a+=4){let[s,c,u]=o(r[a],r[a+1],r[a+2]);r[a]=s,r[a+1]=c,r[a+2]=u}return{data:r,status:"CPU \xB7 "+String(i.message).slice(0,90)}}finally{t?.destroy()}}function QA(){let[{width:A,height:n,data:e}]=K(),t=new ArrayBuffer(128+e.length);return new Uint32Array(t,0,32).set([542327876,124,4111,n,A,A*4]),new Uint32Array(t,76,9).set([32,65,0,32,255,65280,16711680,4278190080,4096]),new Uint8Array(t,128).set(e),eA(t)}function RA(){let A=u=>document.getElementById(u),n=A("localView"),e=A("dds"),t=A("localEffect"),i=A("png"),r=A("comparison"),o,a,s;async function c(){A("sample").disabled=e.disabled=r.disabled=t.disabled=!0,i.hidden=n.hidden=!0,a&&URL.revokeObjectURL(a),A("localStatus").textContent="Procesando\u2026";try{if(!o){let b=e.files[0];if(b.size>32*1024*1024)throw Error("L\xEDmite de 32 MiB");o=eA(await b.arrayBuffer())}let{width:u,height:d,format:l}=o;if(s?.level!==o||s.name!==t.value){let b=t.value==="original"?{data:o.data,status:"Original"}:await YA(o,t.value,navigator.gpu);s={level:o,name:t.value,...b}}let{data:p,status:h}=s;if(t.value!=="original"&&r.value!=="full"){let b=await hA(o.data,p,r.value);p=b.data,h+=" \xB7 "+b.path}n.width=u,n.height=d,n.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(p.buffer),u,d),0,0),n.hidden=!1;let m=await new Promise(b=>n.toBlob(b,"image/png"));if(!m)throw Error("No se pudo exportar el PNG");i.href=a=URL.createObjectURL(m),i.hidden=!1,A("localStatus").textContent=l+" \xB7 "+u+" \xD7 "+d+" \xB7 "+h}catch(u){A("localStatus").textContent=u.message}finally{e.value="",A("sample").disabled=e.disabled=!1,t.disabled=!o,r.disabled=!o||t.value==="original"}}A("sample").onclick=()=>(o=QA(),t.value="neon",c()),e.onchange=()=>{e.files.length&&(o=s=null,c())},t.onchange=r.onchange=c}var T=class{constructor(n,e=!1){this.memory=new WebAssembly.Memory({initial:n,maximum:256,shared:e}),this.slots=[[64,this.memory.buffer.byteLength]],this.live=new Map}XMemAllocDefault(n,e=0n){if(!Number.isSafeInteger(n)||n<=0)return 0;let t=BigInt(e);if(t&~(31n<<24n))return 0;let i=2**Math.max(4,Number(t>>24n&31n));for(let[r,[o,a]]of this.slots.entries()){let s=Math.ceil(o/i)*i,c=s+n;if(!(c>a))return this.slots.splice(r,1,...[[o,s],[c,a]].filter(([u,d])=>d>u)),this.live.set(s,c),s}return 0}XMemFreeDefault(n){let e=this.live.get(n);if(!e)return!1;this.live.delete(n),this.slots.push([n,e]),this.slots.sort((t,i)=>t[0]-i[0]);for(let t=this.slots.length-1;t>0;t--){let i=this.slots[t-1],r=this.slots[t];i[1]===r[0]&&(i[1]=r[1],this.slots.splice(t,1))}return!0}view(n){if(!this.live.has(n))throw Error("Bloque de memoria inv\xE1lido");return new Uint8Array(this.memory.buffer,n,this.live.get(n)-n)}};function qA(A,n,e){let t=n.byteLength;if(!t||t%32||e.length!==3)throw Error("Tama\xF1o inv\xE1lido");let i=c=>{let u=A.XMemAllocDefault(c,5n<<24n);if(!u)throw Error("Sin memoria");return u},r=i(t),o=i(t),a=i(32),s=i(32);A.view(r).set(n);for(let c=0;c<32;c+=4)A.view(a).set([...e,0],c),A.view(s).set([0,0,0,255],c);return{memory:A.memory,src:r,out:o,ambient:a,alpha:s,bytes:t}}async function iA(A,n,e,t){if(!A.length||A.length%64)throw Error("Se requieren dos lotes completos");let i=new T(Math.ceil((2*A.length+512)/65536),e),r=A.length/2,o=[A.subarray(0,r),A.subarray(r)].map(c=>e?{shared:e,...qA(i,c,n)}:{shared:e,source:c.slice(),tint:n}),a=await Promise.all(o.map(t)),s=new Uint8Array(A.length);return o.forEach((c,u)=>{let d=e?i.view(c.out):a[u];if(d.length!==r)throw Error("Respuesta incompleta");if(s.set(d,u*r),e)for(let l of[c.src,c.out,c.ambient,c.alpha])i.XMemFreeDefault(l)}),s}function Q(A){if(A.length>64*1024*1024)throw Error("M\xE1ximo 64 MiB");let n=new DataView(A.buffer,A.byteOffset,A.byteLength),e=m=>n.getUint16(m,!0),t=m=>n.getUint32(m,!0);function i(m){if(!m)throw Error("PE32+ no admitido o incompleto")}i(A.length>=64&&e(0)===23117);let r=t(60),o=r+24;i(r>=64&&o+128<=A.length&&t(r)===17744&&e(r+4)===34404);let a=e(r+6),s=e(r+20);i(s>=128&&a>0&&a<=96&&o+s+40*a<=A.length&&e(o)===523);let c=Array.from({length:a},(m,b)=>{let E=o+s+40*b,g=t(E+12),f=t(E+16),y=t(E+20);return i(!f||y+f<=A.length),{start:g,n:f,file:y}});function u(m,b){let E=c.find(g=>m>=g.start&&m+b<=g.start+g.n);return i(E),[E.file+m-E.start,E.file+E.n]}function d(m){let[b,E]=u(m,1),g=b;for(;g<E&&g-b<512&&A[g]>=32&&A[g]<127;)g++;return i(g<E&&g>b&&A[g]===0),String.fromCharCode(...A.subarray(b,g))}let l={slots:[],descriptors:0,imports:0,libraries:Object.create(null),delayed:t(o+108)>13&&s>=224&&!!t(o+216)};if(t(o+108)<2||!t(o+120))return l;let p=t(o+124);i(p>=20);let[h]=u(t(o+120),p);for(let m=h;m+20<=h+p&&l.descriptors<512;m+=20){if(!t(m)&&!t(m+4)&&!t(m+8)&&!t(m+12)&&!t(m+16))return l;let b=d(t(m+12)).toLowerCase();l.descriptors++;let E=l.libraries[b]??=[],g=t(m+16),[f,y]=u(t(m)||t(m+16),8);for(;i(f+8<=y),!(!t(f)&&!t(f+4));f+=8)i(++l.imports<=16384),t(f+4)&2147483648?E.push("#"+e(f)):(i(!t(f+4)),E.push(d(t(f)+2))),l.slots.push({dll:b,symbol:E.at(-1),slot:g}),g+=8}throw Error("Tabla de importaciones incompleta")}var CA=Uint8Array.of(83,72,131,236,32,232,246,15,0,0,133,192,117,73,185,0,128,0,0,49,210,232,246,15,0,0,72,133,192,116,56,72,137,195,72,137,194,185,0,32,0,0,184,0,0,72,255,137,2,72,131,194,4,131,192,2,255,201,117,243,72,137,217,232,220,15,0,0,72,137,217,49,210,232,226,15,0,0,232,237,15,0,0,49,192,235,5,184,1,0,0,0,72,131,196,32,91,195);function SA(A=CA,n=5e4,e=null){let t=new T(1),i=new DataView(new ArrayBuffer(4096)),r=new BigUint64Array(8),o=[];r[4]=4088n;let a=e?.entry??0,s=0,c=0,u=null,d;function l(f){if(!f)throw Error("x64 fuera del perfil en "+a)}let p=()=>(l(a>=(e?.text.start??0)&&a<(e?.text.end??A.length)),A[a++]),h=()=>p()|p()<<8|p()<<16|p()<<24,m=()=>p()<<24>>24;function b(f,y,v){r[f]=BigInt.asUintN(v?64:32,y),f===4&&l(r[f]<=4088n)}let E=(f,y)=>y?r[f]:BigInt.asUintN(32,r[f]),g=new Map([[4096,function(){return c++,0}],[4112,function(){return t.XMemAllocDefault(Number(r[1]),r[2])}],[4128,function(){l(c>0&&!d),d=t.view(Number(r[1])).slice(),l(d.length===32768)}],[4144,function(){l(r[2]===0n&&t.XMemFreeDefault(Number(r[1])))}],[4160,function(){l(c>0),c--}]]);for(g.set(4176,g.get(4112)),g.set(4192,g.get(4144)),g.set(4208,()=>0);++s<=n;){let f=p(),y=f===72;if(y&&(f=p()),f===195)return l(r[4]===4088n&&r[3]===0n&&c===0&&!t.live.size&&d&&r[0]===0n),{data:d,trace:o,steps:s};if(!e&&f===232||e&&f===255&&A[a]===21){e&&p();let v=h(),R=a+v;e&&l(e.iat.has(R));let w=e?Number(new DataView(A.buffer).getBigUint64(R,!0)):R,C=g.get(w);l(C&&r[4]%16n===0n&&r[4]<=4056n),o.push(["XGameRuntimeInitialize","XMemAlloc","SubmitFrame","XMemFree","XGameRuntimeUninitialize","XMemAllocDefault","XMemFreeDefault","XMemIsToolsMemAvailable"][(w-4096)/16]),r[0]=BigInt(C()??0),u=null}else if(f===116||f===117||f===235){let v=m();l(f===235||u!==null),(f===235||u===(f===116))&&(a+=v)}else if(f>=80&&f<=87){let v=r[f&7];b(4,r[4]-8n,!0),i.setBigUint64(Number(r[4]),v,!0)}else if(f>=88&&f<=95)l((f&7)!==4&&r[4]<4088n),b(f&7,i.getBigUint64(Number(r[4]),!0),!0),b(4,r[4]+8n,!0);else if(f>=184&&f<=191&&!y)b(f&7,BigInt(h()),!1);else{let v=p(),R=v&7,w=v>>3&7;if(f===137&&v<64&&R!==4&&R!==5){let S=Number(r[R]),V=y?8:4;l(S>=64&&S+V<=t.live.get(64)&&t.live.size===1);let cA=new DataView(t.memory.buffer);y?cA.setBigUint64(S,r[w],!0):cA.setUint32(S,Number(E(w,!1)),!0);continue}l(v>=192);let C=E(R,y),B=E(w,y);if(f===137){b(R,B,y);continue}if(f===133){u=(C&B)===0n;continue}f===49?b(R,C^B,y):f===255&&w===1?b(R,C-1n,y):f===131&&(w===0||w===5)?b(R,C+BigInt(m())*(w===0?1n:-1n),y):l(!1),u=r[R]===0n}}throw Error("L\xEDmite de instrucciones")}var BA=Uint8Array.from(atob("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"),A=>A.charCodeAt(0));var ZA=new Map([["xgameruntime.dll!XGameRuntimeInitialize",4096],["xmem.dll!XMemAlloc",4112],["xmem.dll!XMemAllocDefault",4176],["xmem.dll!XMemFreeDefault",4192],["xmem.dll!XMemIsToolsMemAvailable",4208],["lab.dll!SubmitFrame",4128],["xmem.dll!XMemFree",4144],["xgameruntime.dll!XGameRuntimeUninitialize",4160]]),UA=({dll:A,symbol:n})=>ZA.get(A+"!"+n),DA=A=>A.slots.filter(UA).length;function jA(A){let n=Q(A),e=new DataView(A.buffer,A.byteOffset,A.length),t=g=>e.getUint32(g,!0),i=g=>e.getUint16(g,!0),r=t(60),o=r+24,a=i(r+6),s=t(o+56),c=t(o+60),u=t(o+16),d=o+i(r+20);function l(g){if(!g)throw Error("Imagen PE incompatible")}l(!n.delayed&&t(o+108)>=2&&t(o+108)<=16&&i(r+20)>=112+8*t(o+108)),l(s<=16*1024*1024&&c>=d+40*a&&c<=A.length&&c<s),l(t(o+108)<=9||!t(o+112+72));let p=[],h=new Uint8Array(s),m=new Set;h.set(A.subarray(0,c));for(let g=0;g<a;g++){let f=d+g*40,y=t(f+12),v=t(f+16),R=t(f+20),w=y+Math.max(v,t(f+8)),C=!!(t(f+36)&536870912);l(y>=c&&w<=s&&(!v||R>=c)),l(p.every(B=>B.end<=y||w<=B.start)),p.push({start:y,end:w,exec:C}),h.set(A.subarray(R,R+v),y)}let b=p.find(g=>g.exec&&u>=g.start&&u<g.end);l(b);let E=new DataView(h.buffer);for(let g of n.slots){let{slot:f,dll:y,symbol:v}=g,R=UA(g);if(!R)throw Error("Importaci\xF3n pendiente "+y+"!"+v);l(f%8===0&&!m.has(f)&&p.some(w=>!w.exec&&f>=w.start&&f+8<=w.end)),m.add(f),E.setBigUint64(f,BigInt(R),!0)}return{image:h,entry:u,text:b,report:n,iat:m}}function MA(){let A=jA(BA);return{...SA(A.image,5e4,A),report:A.report}}var IA=`;
; Input signature:
;
; Name                 Index   Mask Register SysValue  Format   Used
; -------------------- ----- ------ -------- -------- ------- ------
; no parameters
;
; Output signature:
;
; Name                 Index   Mask Register SysValue  Format   Used
; -------------------- ----- ------ -------- -------- ------- ------
; no parameters
; shader hash: 44201b2d6afbcdbcd5cb00ca4f5f2e7e
;
; Pipeline Runtime Information: 
;
;PSVRuntimeInfo:
; Compute Shader
; NumThreads=(8,8,1)
; NumBytesGroupSharedMemory: 0
; MinimumExpectedWaveLaneCount: 0
; MaximumExpectedWaveLaneCount: 4294967295
; UsesViewID: false
; SigInputElements: 0
; SigOutputElements: 0
; SigPatchConstOrPrimElements: 0
; SigInputVectors: 0
; SigOutputVectors[0]: 0
; SigOutputVectors[1]: 0
; SigOutputVectors[2]: 0
; SigOutputVectors[3]: 0
; EntryFunctionName: main
; LinAlgRuntimeInfoPresent: false
;
;
; Buffer Definitions:
;
;
; Resource Bindings:
;
; Name                                 Type  Format         Dim      ID      HLSL Bind  Count
; ------------------------------ ---------- ------- ----------- ------- -------------- ------
; src                               texture     u32         buf      T0             t0     1
; dst                                   UAV     u32         buf      U0             u0     1
;
target datalayout = "e-m:e-p:32:32-i1:32-i8:32-i16:32-i32:32-i64:64-f16:32-f32:32-f64:64-n8:16:32:64"
target triple = "dxil-ms-dx"

%dx.types.Handle = type { i8* }
%dx.types.ResRet.i32 = type { i32, i32, i32, i32, i32 }
%"class.Buffer<unsigned int>" = type { i32 }
%"class.RWBuffer<unsigned int>" = type { i32 }

define void @main() {
  %1 = call %dx.types.Handle @dx.op.createHandle(i32 57, i8 1, i32 0, i32 0, i1 false)  ; CreateHandle(resourceClass,rangeId,index,nonUniformIndex)
  %2 = call %dx.types.Handle @dx.op.createHandle(i32 57, i8 0, i32 0, i32 0, i1 false)  ; CreateHandle(resourceClass,rangeId,index,nonUniformIndex)
  %3 = call i32 @dx.op.threadId.i32(i32 93, i32 0)  ; ThreadId(component)
  %4 = call i32 @dx.op.threadId.i32(i32 93, i32 1)  ; ThreadId(component)
  %5 = shl i32 %4, 7
  %6 = add i32 %5, %3
  %7 = call %dx.types.ResRet.i32 @dx.op.bufferLoad.i32(i32 68, %dx.types.Handle %2, i32 %6, i32 undef)  ; BufferLoad(srv,index,wot)
  %8 = extractvalue %dx.types.ResRet.i32 %7, 0
  %9 = and i32 %8, -16711681
  %10 = shl i32 %4, 18
  %11 = or i32 %9, %10
  call void @dx.op.bufferStore.i32(i32 69, %dx.types.Handle %1, i32 %6, i32 undef, i32 %11, i32 %11, i32 %11, i32 %11, i8 15)  ; BufferStore(uav,coord0,coord1,value0,value1,value2,value3,mask)
  ret void
}

; Function Attrs: nounwind readnone
declare i32 @dx.op.threadId.i32(i32, i32) #0

; Function Attrs: nounwind
declare void @dx.op.bufferStore.i32(i32, %dx.types.Handle, i32, i32, i32, i32, i32, i32, i8) #1

; Function Attrs: nounwind readonly
declare %dx.types.ResRet.i32 @dx.op.bufferLoad.i32(i32, %dx.types.Handle, i32, i32) #2

; Function Attrs: nounwind readonly
declare %dx.types.Handle @dx.op.createHandle(i32, i8, i32, i32, i1) #2

attributes #0 = { nounwind readnone }
attributes #1 = { nounwind }
attributes #2 = { nounwind readonly }

!llvm.ident = !{!0}
!dx.version = !{!1}
!dx.valver = !{!2}
!dx.shaderModel = !{!3}
!dx.resources = !{!4}
!dx.entryPoints = !{!10}

!0 = !{!"dxcoob 1.10.2611.19 (b6a4228f9)"}
!1 = !{i32 1, i32 0}
!2 = !{i32 1, i32 10}
!3 = !{!"cs", i32 6, i32 0}
!4 = !{!5, !8, null, null}
!5 = !{!6}
!6 = !{i32 0, %"class.Buffer<unsigned int>"* undef, !"", i32 0, i32 0, i32 1, i32 10, i32 0, !7}
!7 = !{i32 0, i32 5}
!8 = !{!9}
!9 = !{i32 0, %"class.RWBuffer<unsigned int>"* undef, !"", i32 0, i32 0, i32 1, i32 10, i1 false, i1 false, i1 false, !7}
!10 = !{void ()* @main, !"main", null, !4, !11}
!11 = !{i32 4, !12}
!12 = !{i32 8, i32 8, i32 1}
`,PA=`;
; Input signature:
;
; Name                 Index   Mask Register SysValue  Format   Used
; -------------------- ----- ------ -------- -------- ------- ------
; no parameters
;
; Output signature:
;
; Name                 Index   Mask Register SysValue  Format   Used
; -------------------- ----- ------ -------- -------- ------- ------
; no parameters
; shader hash: 3225cb2a57ca51e7be89b10e4a64ffc1
;
; Pipeline Runtime Information: 
;
;PSVRuntimeInfo:
; Compute Shader
; NumThreads=(8,8,1)
; NumBytesGroupSharedMemory: 0
; MinimumExpectedWaveLaneCount: 0
; MaximumExpectedWaveLaneCount: 4294967295
; UsesViewID: false
; SigInputElements: 0
; SigOutputElements: 0
; SigPatchConstOrPrimElements: 0
; SigInputVectors: 0
; SigOutputVectors[0]: 0
; SigOutputVectors[1]: 0
; SigOutputVectors[2]: 0
; SigOutputVectors[3]: 0
; EntryFunctionName: main
; LinAlgRuntimeInfoPresent: false
;
;
; Buffer Definitions:
;
;
; Resource Bindings:
;
; Name                                 Type  Format         Dim      ID      HLSL Bind  Count
; ------------------------------ ---------- ------- ----------- ------- -------------- ------
; src                               texture     u32         buf      T0             t0     1
; dst                                   UAV     u32         buf      U0             u0     1
;
target datalayout = "e-m:e-p:32:32-i1:32-i8:32-i16:32-i32:32-i64:64-f16:32-f32:32-f64:64-n8:16:32:64"
target triple = "dxil-ms-dx"

%dx.types.Handle = type { i8* }
%dx.types.ResRet.i32 = type { i32, i32, i32, i32, i32 }
%"class.Buffer<unsigned int>" = type { i32 }
%"class.RWBuffer<unsigned int>" = type { i32 }

define void @main() {
  %1 = call %dx.types.Handle @dx.op.createHandle(i32 57, i8 1, i32 0, i32 0, i1 false)  ; CreateHandle(resourceClass,rangeId,index,nonUniformIndex)
  %2 = call %dx.types.Handle @dx.op.createHandle(i32 57, i8 0, i32 0, i32 0, i1 false)  ; CreateHandle(resourceClass,rangeId,index,nonUniformIndex)
  %3 = call i32 @dx.op.threadId.i32(i32 93, i32 0)  ; ThreadId(component)
  %4 = call i32 @dx.op.threadId.i32(i32 93, i32 1)  ; ThreadId(component)
  %5 = shl i32 %4, 7
  %6 = add i32 %5, %3
  %7 = call %dx.types.ResRet.i32 @dx.op.bufferLoad.i32(i32 68, %dx.types.Handle %2, i32 %6, i32 undef)  ; BufferLoad(srv,index,wot)
  %8 = extractvalue %dx.types.ResRet.i32 %7, 0
  %9 = xor i32 %8, 16777215
  call void @dx.op.bufferStore.i32(i32 69, %dx.types.Handle %1, i32 %6, i32 undef, i32 %9, i32 %9, i32 %9, i32 %9, i8 15)  ; BufferStore(uav,coord0,coord1,value0,value1,value2,value3,mask)
  ret void
}

; Function Attrs: nounwind readnone
declare i32 @dx.op.threadId.i32(i32, i32) #0

; Function Attrs: nounwind
declare void @dx.op.bufferStore.i32(i32, %dx.types.Handle, i32, i32, i32, i32, i32, i32, i8) #1

; Function Attrs: nounwind readonly
declare %dx.types.ResRet.i32 @dx.op.bufferLoad.i32(i32, %dx.types.Handle, i32, i32) #2

; Function Attrs: nounwind readonly
declare %dx.types.Handle @dx.op.createHandle(i32, i8, i32, i32, i1) #2

attributes #0 = { nounwind readnone }
attributes #1 = { nounwind }
attributes #2 = { nounwind readonly }

!llvm.ident = !{!0}
!dx.version = !{!1}
!dx.valver = !{!2}
!dx.shaderModel = !{!3}
!dx.resources = !{!4}
!dx.entryPoints = !{!10}

!0 = !{!"dxcoob 1.10.2611.19 (b6a4228f9)"}
!1 = !{i32 1, i32 0}
!2 = !{i32 1, i32 10}
!3 = !{!"cs", i32 6, i32 0}
!4 = !{!5, !8, null, null}
!5 = !{!6}
!6 = !{i32 0, %"class.Buffer<unsigned int>"* undef, !"", i32 0, i32 0, i32 1, i32 10, i32 0, !7}
!7 = !{i32 0, i32 5}
!8 = !{!9}
!9 = !{i32 0, %"class.RWBuffer<unsigned int>"* undef, !"", i32 0, i32 0, i32 1, i32 10, i1 false, i1 false, i1 false, !7}
!10 = !{void ()* @main, !"main", null, !4, !11}
!11 = !{i32 4, !12}
!12 = !{i32 8, i32 8, i32 1}
`;var TA={add:"+",sub:"-",mul:"*",and:"&",or:"|",xor:"^",shl:"<<",lshr:">>"};function U(A){if(!A)throw Error("DXIL fuera del perfil de c\xF3mputo")}function GA(A){U(A.length<65536&&A.includes('target triple = "dxil-ms-dx"')),U(/^; NumThreads=\(8,8,1\)$/m.test(A)&&/!\{!"cs", i32 6, i32 0\}/.test(A)),U(/^; src\s+texture\s+u32\s+buf\s+T0\s+t0\s+1$/m.test(A)),U(/^; dst\s+UAV\s+u32\s+buf\s+U0\s+u0\s+1$/m.test(A));let n=A.match(/^define void @main\(\) \{\n([^{}]+)\}/m);U(n&&A.match(/^define /gm).length===1);let e=n[1].split(`
`).map(a=>a.split(";")[0].trim()).filter(Boolean);U(e.length<=256&&e.pop()==="ret void");let t=new Map,i=["@group(0) @binding(0) var<storage,read> src:array<u32>;","@group(0) @binding(1) var<storage,read_write> dst:array<u32>;","@compute @workgroup_size(8,8,1)","fn main(@builtin(global_invocation_id) p:vec3u){"];function r(a,s="uint"){if(s==="uint"&&/^-?\d+$/.test(a)){let c=Number(a);return U(c>=-2147483648&&c<=4294967295),(c>>>0)+"u"}return U(t.get(a)===s),"v"+a.slice(1)}let o=!1;for(let a of e){U(!o);let s=a.match(/^(%\d+) = (.+)$/);if(!s){let h=a.match(/^call void @dx\.op\.bufferStore\.i32\(i32 69, %dx\.types\.Handle (%\d+), i32 (%\d+), i32 undef, i32 (%\d+), i32 \3, i32 \3, i32 \3, i8 15\)$/);U(h),r(h[1],"uav"),i.push("  dst["+r(h[2])+"] = "+r(h[3])+";"),o=!0;continue}let[,c,u]=s;U(!t.has(c));let d,l,p="uint";(d=u.match(/^call %dx\.types\.Handle @dx\.op\.createHandle\(i32 57, i8 ([01]), i32 0, i32 0, i1 false\)$/))?p=d[1]==="1"?"uav":"srv":(d=u.match(/^call i32 @dx\.op\.threadId\.i32\(i32 93, i32 ([012])\)$/))?l="p."+"xyz"[d[1]]:(d=u.match(/^call %dx\.types\.ResRet\.i32 @dx\.op\.bufferLoad\.i32\(i32 68, %dx\.types\.Handle (%\d+), i32 (%\d+), i32 undef\)$/))?(r(d[1],"srv"),p="load",l="src["+r(d[2])+"]"):(d=u.match(/^extractvalue %dx\.types\.ResRet\.i32 (%\d+), 0$/))?l=r(d[1],"load"):(d=u.match(/^([a-z]+) i32 (%\d+), (%\d+|-?\d+)$/),U(d&&Object.hasOwn(TA,d[1])),["shl","lshr"].includes(d[1])&&U(+d[3]>=0&&+d[3]<32),l=r(d[2])+" "+TA[d[1]]+" "+r(d[3])),t.set(c,p),l&&i.push("  let v"+c.slice(1)+" = "+l+";")}return U(o),i.concat("}").join(`
`)}var q=8,oA=2048,LA=1024,OA=64;function sA(A=!1){return GA(A?PA:IA)}function I(A){if(!A)throw Error("Comando de c\xF3mputo incompatible")}var aA=class{constructor(n){this.device=n,this.encoder=n.createCommandEncoder(),this.tables=[],this.buffers=new Set}buffer(n,e,t){let r={gpu:this.device.createBuffer({size:n,usage:t}),size:n,state:e};return this.buffers.add(r),r}SetPipelineState(n){this.pipeline=n}SetComputeRootDescriptorTable(n,e){I((n===0||n===1)&&this.buffers.has(e)),this.tables[n]=e}Dispatch(n,e,t){I(n===16&&e===8&&t===1),this.encode(i=>i.dispatchWorkgroups(n,e,t))}ExecuteIndirect(n,e,t,i){I(n.type===2&&n.stride===12&&e===1),I(this.buffers.has(t)&&t.state===512&&t.gpu.usage&GPUBufferUsage.INDIRECT),I(Number.isSafeInteger(i)&&i>=0&&i%4===0&&i+12<=t.size),this.encode(r=>r.dispatchWorkgroupsIndirect(t.gpu,i))}encode(n){let[e,t]=this.tables;I(this.pipeline&&e?.state===OA&&t?.state===q&&e.size===32768&&t.size===e.size);let i=this.device.createBindGroup({layout:this.pipeline.getBindGroupLayout(0),entries:this.tables.map((o,a)=>({binding:a,resource:{buffer:o.gpu}}))}),r=this.encoder.beginComputePass();r.setPipeline(this.pipeline),r.setBindGroup(0,i),n(r),r.end()}ResourceBarrier(n,e,t){I(this.buffers.has(n)&&n.state===e&&e===q&&t===oA),n.state=t}CopyBufferRegion(n,e,t,i,r){I(this.buffers.has(n)&&this.buffers.has(t)&&n.state===LA&&t.state===oA),I([e,i,r].every(o=>Number.isSafeInteger(o)&&o>=0&&o%4===0)&&r>0&&e+r<=n.size&&i+r<=t.size),this.encoder.copyBufferToBuffer(t.gpu,i,n.gpu,e,r)}destroy(){for(let n of this.buffers)n.gpu.destroy();this.buffers.clear()}};async function NA(A,n,e=!1,t=!1){let i=new aA(A),r=GPUBufferUsage,o=n.byteLength;try{let a=A.createShaderModule({code:sA(t)});i.SetPipelineState(await A.createComputePipelineAsync({layout:"auto",compute:{module:a,entryPoint:"main"}}));let s=i.buffer(o,OA,r.STORAGE|r.COPY_DST),c=i.buffer(o,q,r.STORAGE|r.COPY_SRC),u=i.buffer(o,LA,r.MAP_READ|r.COPY_DST);if(A.queue.writeBuffer(s.gpu,0,n),i.SetComputeRootDescriptorTable(0,s),i.SetComputeRootDescriptorTable(1,c),e){let l=i.buffer(16,512,r.COPY_DST|r.INDIRECT);A.queue.writeBuffer(l.gpu,4,new Uint32Array([16,8,1])),i.ExecuteIndirect({type:2,stride:12},1,l,4)}else i.Dispatch(16,8,1);i.ResourceBarrier(c,q,oA),i.CopyBufferRegion(u,0,c,0,o),A.queue.submit([i.encoder.finish()]),await u.gpu.mapAsync(GPUMapMode.READ);let d=new Uint8Array(u.gpu.getMappedRange()).slice();return u.gpu.unmap(),d}finally{i.destroy()}}function lA(A,n){I(A.length===32768);for(let e=0;e<8192;e++){let t=e*4;I(A[t]===e%128*2&&A[t+1]===e>>7&&A[t+2]===(n?(e>>7)*4:72)&&A[t+3]===255)}}RA();var x=A=>document.getElementById(A),$A=k(),JA=x("view").getContext("2d");function N(A){JA.putImageData(new ImageData(new Uint8ClampedArray(A),512,256),0,0)}var Z=$A.slice();for(let A=3;A<Z.length;A+=4)Z[A]=255;N(Z);var G;x("viewMode").onchange=()=>{G&&N(G[x("viewMode").value])};function VA(A){return new Promise((n,e)=>{let t=new Worker("./shade-worker.js"),i=()=>{clearTimeout(r),t.terminate()},r=setTimeout(()=>{i(),e(Error("Tiempo agotado"))},15e3);t.onerror=()=>{i(),e(Error("No se pudo iniciar el trabajador"))},t.onmessage=({data:o})=>{i(),o.error?e(Error(o.error)):n(o.result)};try{t.postMessage(A,A.shared?[]:[A.source.buffer])}catch(o){i(),e(o)}})}x("run").onclick=async()=>{x("run").disabled=!0;let A=x("profile").value;x("profile").disabled=!0,x("code").textContent="",x("city").hidden=!0,G=null,x("viewMode").disabled=!0,x("texture").textContent="Cargando",x("cpu").textContent="Pendiente",x("gpu").textContent="Pendiente",x("mode").textContent="Preparando",x("note").textContent="Reconstruyendo la textura con el m\xF3dulo Rust de VODKA\u2026",N(Z);let n,e="texture";try{let{levels:t,tiled:i}=await yA(),r=t[0].data,o=i.slice(-r.length);for(let l=3;l<o.length;l+=4)o[l]=255;G={raw:o,decoded:r},x("viewMode").value="decoded",x("viewMode").disabled=!1,x("finalView").disabled=!0,N(r),x("texture").textContent="10 niveles correctos",e="cpu",x("cpu").textContent="En curso",x("note").textContent="Aplicando luz a la imagen reconstruida\u2026";let a=!!(window.crossOriginIsolated&&typeof SharedArrayBuffer<"u"),s;if(a)try{s=await iA(r,F,!0,VA)}catch{a=!1}a||(s=await iA(r,F,!1,VA)),x("mode").textContent=a?"2 \xB7 memoria compartida":"2 \xB7 transferencia",gA(r,s),x("cpu").textContent="131.072 p\xEDxeles correctos",e="gpu",x("gpu").textContent="Dibujando\u2026";let c=z(await O(),A);x("code").textContent=c.asm+`
`+c.wgsl;let u=await navigator.gpu?.requestAdapter();if(!u)throw Error("No se encontr\xF3 un adaptador WebGPU");n=await u.requestDevice();let d=await Y(n,[{data:s,width:512,height:256},...t.slice(1)],c);x("finalView").textContent="WebGPU \xB7 "+c.label+" + luz AVX2",x("city").href="./index.html?shader="+A,x("city").hidden=!1,G.final=d[0],x("finalView").disabled=!1,x("viewMode").value="final",N(G.final),x("gpu").textContent="699.052 bytes correctos",x("note").textContent="10 de 10 niveles verificados. La luz AVX2 se aplic\xF3 al nivel de m\xE1xima resoluci\xF3n."}catch(t){x(e).textContent="Sin verificar",e==="texture"&&(x("cpu").textContent="Sin ejecutar"),e!=="gpu"&&(x("gpu").textContent="Sin ejecutar"),x("note").textContent=String(t.message||t).slice(0,180)}finally{n?.destroy(),x("profile").disabled=!1,x("run").disabled=!1}};x("input").onchange=async A=>{let n=A.target.files[0];if(n){A.target.value="",x("input").disabled=!0,x("result").textContent="Leyendo la tabla local\u2026";try{if(n.size>64*1024*1024)throw Error("El l\xEDmite es de 64 MiB.");let e=Q(new Uint8Array(await n.arrayBuffer())),t=Object.entries(e.libraries).sort((i,r)=>r[1].length-i[1].length);x("result").textContent="PE32+ x86-64 \xB7 "+e.imports+" importaciones \xB7 "+t.length+` bibliotecas
`+(e.delayed?`Adem\xE1s hay importaciones diferidas sin analizar.
`:"")+DA(e)+" de "+e.imports+` nombres coinciden con el perfil parcial del laboratorio.
`+t.map(([i,r])=>i+" \xB7 "+r.length).join(`
`)+`
No se carg\xF3 ni ejecut\xF3 este programa.`}catch(e){x("result").textContent=String(e.message||e)}finally{x("input").disabled=!1}}};x("dx").onchange=async A=>{let n=A.target.files[0];if(n){A.target.value="",x("dx").disabled=!0;try{if(n.size>4194304)throw Error("El l\xEDmite es de 4 MiB.");x("metadata").textContent=(await O())(1,new Uint8Array(await n.arrayBuffer()))}catch(e){x("metadata").textContent=String(e.message)}finally{x("dx").disabled=!1}}};x("boot").onclick=async()=>{let A=x("frame"),n=x("bootStatus"),e=o=>A.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(o),128,64),0,0),t=x("kernel").value==="invert";x("kernel").disabled=x("boot").disabled=!0,A.hidden=!0,x("translated").textContent="",n.textContent="Ejecutando\u2026",x("calls").textContent="";let i,r="x86-64";try{let{data:o,trace:a,steps:s,report:c}=MA();lA(o,!1),e(o),A.hidden=!1,x("calls").textContent="PE64 \xB7 "+c.imports+" importaciones \xB7 "+c.descriptors+" DLL \xB7 "+a.join(" \u2192 "),n.textContent=s+" instrucciones \xB7 CPU verificada",r="DXIL",x("translated").textContent=sA(t),r="WebGPU";let u=await navigator.gpu?.requestAdapter();if(!u)throw Error("Adaptador no disponible");i=await u.requestDevice();let d=await NA(i,o,!0,t);if(t){if(!d.every((l,p)=>l===(p%4===3?o[p]:255-o[p])))throw Error("Error en negativo")}else lA(d,!0);e(d),n.textContent+=" \xB7 WebGPU verificado \xB7 ExecuteIndirect \xB7 8192 p\xEDxeles"}catch(o){n.textContent=(r==="WebGPU"?n.textContent+" \xB7 ":"")+r+" sin verificar \xB7 "+o.message}finally{i?.destroy(),x("kernel").disabled=x("boot").disabled=!1}};})();
