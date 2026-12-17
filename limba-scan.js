// Limba Scan: local, advisory metrics only. No model, uploads or persistent results.
const scanSize=64,scanCount=scanSize*scanSize;
export function scanPixels(rgba,width,height){
 if(rgba?.length!==scanCount*4||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1)throw Error('Invalid scan sample');
 const gray=new Float64Array(scanCount);let sum=0,dark=0,light=0,red=0,green=0,blue=0;
 for(let i=0;i<scanCount;i++){
  const j=i*4,a=rgba[j+3]/255,r=rgba[j]*a+255*(1-a),g=rgba[j+1]*a+255*(1-a),b=rgba[j+2]*a+255*(1-a),y=.299*r+.587*g+.114*b;
  gray[i]=y;sum+=y;red+=r;green+=g;blue+=b;if(y<45)dark++;if(y>240)light++;
 }
 const mean=sum/scanCount;let sq=0,lap=0,lapSq=0,n=0;
 for(let i=0;i<scanCount;i++)sq+=(gray[i]-mean)**2;
 for(let y=1;y<63;y++)for(let x=1;x<63;x++){const i=y*64+x,v=4*gray[i]-gray[i-1]-gray[i+1]-gray[i-64]-gray[i+64];lap+=v;lapSq+=v*v;n++;}
 const detail=lapSq/n-(lap/n)**2,contrast=Math.sqrt(sq/scanCount),issues=[];
 if(Math.min(width,height)<480||Math.max(width,height)<640)issues.push('scanResolution');
 if(mean<65||dark/scanCount>.65)issues.push('scanDark');
 if(mean>205||light/scanCount>.65)issues.push('scanBright');
 if(detail<35||contrast<10)issues.push('scanBlur');
 return {gray,mean,contrast,aspect:width/height,colors:[red/scanCount,green/scanCount,blue/scanCount],issues};
}
export function scanSimilar(a,b){
 if(a.digest&&a.digest===b.digest)return true;
 if(a.contrast<12||b.contrast<12)return false;
 const shifts=a.colors.map((v,i)=>v-b.colors[i]);
 const offset=.299*shifts[0]+.587*shifts[1]+.114*shifts[2];
 const direct=shifts.every(v=>Math.abs(v)<=8);
 // Only modest, approximately neutral exposure shifts; not arbitrary color changes.
 const exposure=Math.abs(offset)<=18&&shifts.every(v=>Math.abs(v-offset)<=4);
 if(!direct&&!exposure)return false;
 for(let turn=0;turn<4;turn++){
  if(Math.abs(Math.log(turn%2?a.aspect*b.aspect:a.aspect/b.aspect))>.08)continue;
  let delta=0,adjusted=0;
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
   const j=turn===0?y*64+x:turn===1?x*64+63-y:turn===2?(63-y)*64+63-x:(63-x)*64+y;
   const diff=a.gray[y*64+x]-b.gray[j];delta+=Math.abs(diff);adjusted+=Math.abs(diff-offset);
  }
  if(direct&&delta/scanCount<=5||exposure&&adjusted/scanCount<=4)return true;
 }
 return false;
}
export const scanViews=['scanFront','scanRear','scanLeft','scanRight','scanInterior'];
export function scanMissing(selected){return scanViews.filter(x=>!selected.includes(x));}
// Read bounded image dimensions before invoking the browser decoder.
export function scanHeader(bytes,mime){
 const fail=()=>{throw Error('Invalid photo header');};
 if(!(bytes instanceof Uint8Array)||bytes.length<12)fail();
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=bytes.length;
 const ascii=(i,s)=>i>=0&&i+s.length<=n&&[...s].every((c,j)=>bytes[i+j]===c.charCodeAt(0));
 const u24=i=>bytes[i]+256*bytes[i+1]+65536*bytes[i+2];
 let width=0,height=0;
 if(mime==='image/png'){
  if(n<33||![137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x)||v.getUint32(8)!==13||!ascii(12,'IHDR'))fail();
  width=v.getUint32(16);height=v.getUint32(20);
 }else if(mime==='image/jpeg'){
  if(bytes[0]!==255||bytes[1]!==216)fail();
  let p=2;
  while(p<n){
   if(bytes[p++]!==255)fail();
   while(p<n&&bytes[p]===255)p++;
   const marker=bytes[p++];
   if(marker===0||marker===218||marker===217||p+2>n)fail();
   const len=v.getUint16(p);
   if(len<2||p+len>n)fail();
   if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){
    if(len<8)fail();
    height=v.getUint16(p+3);width=v.getUint16(p+5);break;
   }
   p+=len;
  }
 }else if(mime==='image/webp'){
  if(n<20||!ascii(0,'RIFF')||!ascii(8,'WEBP')||v.getUint32(4,true)+8!==n)fail();
  const len=v.getUint32(16,true);
  if(20+len+(len%2)>n)fail();
  if(ascii(12,'VP8X')&&len===10){width=1+u24(24);height=1+u24(27);}
  else if(ascii(12,'VP8L')&&len>=5&&bytes[20]===47){const bits=v.getUint32(21,true);width=(bits&16383)+1;height=((bits>>>14)&16383)+1;}
  else if(ascii(12,'VP8 ')&&len>=10&&(bytes[20]&1)===0&&bytes[23]===157&&bytes[24]===1&&bytes[25]===42){width=v.getUint16(26,true)&16383;height=v.getUint16(28,true)&16383;}
  else fail();
 }else fail();
 if(!width||!height||width*height>40000000)fail();
 return {width,height};
}
export async function scanPhoto(file){
 if(!file||file.size<1||file.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Invalid photo');
 let bytes,bitmap,canvas,pixels,result,complete=false;
 try{
  bytes=new Uint8Array(await file.arrayBuffer());
  const header=scanHeader(bytes,file.type);
  bitmap=await createImageBitmap(file);
  if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>40000000||!((bitmap.width===header.width&&bitmap.height===header.height)||(bitmap.width===header.height&&bitmap.height===header.width)))throw Error('Invalid photo dimensions');
  canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Canvas unavailable');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,64,64);ctx.drawImage(bitmap,0,0,64,64);
  pixels=ctx.getImageData(0,0,64,64).data;
  result=scanPixels(pixels,bitmap.width,bitmap.height);
  if(globalThis.crypto?.subtle){try{result.digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');}catch{/* quality hints remain usable without exact hashing */}}
  complete=true;return result;
 }finally{
  bytes?.fill(0);pixels?.fill(0);
  if(!complete)result?.gray.fill(0);
  if(canvas){canvas.width=1;canvas.height=1;}
  bitmap?.close();
 }
}
