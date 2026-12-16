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
 if(a.contrast<12||b.contrast<12||Math.abs(Math.log(a.aspect/b.aspect))>.08||a.colors.some((v,i)=>Math.abs(v-b.colors[i])>8))return false;
 let delta=0;for(let i=0;i<scanCount;i++)delta+=Math.abs(a.gray[i]-b.gray[i]);
 return delta/scanCount<=5;
}
export const scanViews=['scanFront','scanRear','scanLeft','scanRight','scanInterior'];
export function scanMissing(selected){return scanViews.filter(x=>!selected.includes(x));}
export async function scanPhoto(file){
 if(!file||file.size<1||file.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Invalid photo');
 const bitmap=await createImageBitmap(file);
 try{
  if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>40000000)throw Error('Invalid photo dimensions');
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Canvas unavailable');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,64,64);ctx.drawImage(bitmap,0,0,64,64);
  const result=scanPixels(ctx.getImageData(0,0,64,64).data,bitmap.width,bitmap.height);
  if(globalThis.crypto?.subtle){const bytes=await file.arrayBuffer();try{result.digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');}finally{new Uint8Array(bytes).fill(0);}}
  canvas.width=1;canvas.height=1;return result;
 }finally{bitmap.close();}
}
