// Exact byte comparison of known public listing objects. Never fetch a client URL.
const {createHash}=require('node:crypto');
const MAX=2*1024*1024;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
function photoPaths(bucket,listingId,row){
 if(!id(listingId)||!id(row?.uid)||!Array.isArray(row.images))return [];
 const paths=new Set();
 for(const source of row.images.slice(0,6)){
  try{
   if(typeof source!=='string'||source.length>2048)continue;
   const u=new URL(source),prefix='/v0/b/'+bucket+'/o/';
   if(u.origin!=='https://firebasestorage.googleapis.com'||u.username||u.password||u.hash||!u.pathname.startsWith(prefix)||u.search!=='?alt=media')continue;
   const path=decodeURIComponent(u.pathname.slice(prefix.length)),own='listings/'+row.uid+'/'+listingId+'/';
   if(path.startsWith(own)&&/^(?:clean-[0-5]|replace-[a-f0-9-]{36})\.jpg$/.test(path.slice(own.length)))paths.add(path);
  }catch{}
 }
 return [...paths].slice(0,3);
}
function photoPath(bucket,listingId,row){return photoPaths(bucket,listingId,row)[0]??null;}
function photoVersion(meta){
 const size=Number(meta.size),generation=String(meta.generation??'');
 if(!Number.isSafeInteger(size)||size<1||size>MAX||!/^\d+$/.test(generation)||meta.contentType!=='image/jpeg'||meta.contentEncoding||meta.metadata?.limbaRulePhoto!=='true'||meta.metadata?.firebaseStorageDownloadTokens)return null;
 return {size,generation,metageneration:String(meta.metageneration??'')};
}
async function currentVersion(bucket,path,expected){
 const [meta]=await bucket.file(path).getMetadata(),current=photoVersion(meta);
 return !!current&&current.size===expected.size&&current.generation===expected.generation&&current.metageneration===expected.metageneration;
}
// In-memory, bounded visual comparison of sanitized listing JPEGs only.
// No stored fingerprints, external API, face recognition or identity inference.
const SIDE=32, PIXELS=SIDE*SIDE;
async function visualSignature(bytes){
 const sharp=require('sharp');
 const source=sharp(bytes,{limitInputPixels:4_000_000,failOn:'warning',sequentialRead:true});
 const meta=await source.metadata();
 if(meta.format!=='jpeg'||!Number.isSafeInteger(meta.width)||!Number.isSafeInteger(meta.height)||meta.width<64||meta.height<64||meta.width*meta.height>4_000_000||meta.orientation&&meta.orientation!==1)return null;
 const {data,info}=await source.resize(SIDE,SIDE,{fit:'fill'}).toColourspace('srgb').removeAlpha().raw().toBuffer({resolveWithObject:true});
 try{
  if(info.width!==SIDE||info.height!==SIDE||info.channels!==3||data.length!==PIXELS*3)return null;
  const gray=new Float32Array(PIXELS),colors=[0,0,0];let sum=0,square=0;
  for(let i=0;i<PIXELS;i++){
   const r=data[i*3],g=data[i*3+1],b=data[i*3+2],v=.299*r+.587*g+.114*b;
   gray[i]=v;sum+=v;square+=v*v;colors[0]+=r;colors[1]+=g;colors[2]+=b;
  }
  const contrast=Math.sqrt(Math.max(0,square/PIXELS-(sum/PIXELS)**2));
  if(contrast<16){gray.fill(0);return null;}
  return {gray,colors:colors.map(x=>x/PIXELS),aspect:meta.width/meta.height};
 }finally{data.fill(0);}
}
function visuallySimilar(a,b){
 if(!a||!b)return false;
 const shifts=a.colors.map((v,i)=>v-b.colors[i]),offset=.299*shifts[0]+.587*shifts[1]+.114*shifts[2];
 if(Math.abs(offset)>18||shifts.some(v=>Math.abs(v-offset)>4))return false;
 for(let turn=0;turn<4;turn++){
  if(Math.abs(Math.log(turn%2?a.aspect*b.aspect:a.aspect/b.aspect))>.06)continue;
  let sum=0,bad=0;
  for(let y=0;y<SIDE;y++)for(let x=0;x<SIDE;x++){
   const j=turn===0?y*SIDE+x:turn===1?x*SIDE+SIDE-1-y:turn===2?(SIDE-1-y)*SIDE+SIDE-1-x:(SIDE-1-x)*SIDE+y;
   const delta=Math.abs(a.gray[y*SIDE+x]-b.gray[j]-offset);sum+=delta;if(delta>16)bad++;
  }
  if(sum/PIXELS<=4&&bad<=PIXELS*.05)return true;
 }
 return false;
}
async function readDigest(bucket,path,visual=false){
 const [meta]=await bucket.file(path).getMetadata(),version=photoVersion(meta);if(!version)return null;
 const {size,generation}=version;
 const hash=createHash('sha256'),stream=bucket.file(path,{generation}).createReadStream({decompress:false});let total=0;
 const bytes=visual?Buffer.alloc(size):null;let signature=null;
 try{
  for await(const chunk of stream){try{const start=total;total+=chunk.length;if(total>size||total>MAX)return null;hash.update(chunk);if(bytes)chunk.copy(bytes,start);}finally{chunk.fill(0);}}
  if(total!==size||!await currentVersion(bucket,path,version))return null;
  if(bytes){try{signature=await visualSignature(bytes);}catch{/* malformed/oversized JPEG: no visual signal */}}
  if(!await currentVersion(bucket,path,version)){signature?.gray.fill(0);return null;}
  return {key:hash.digest('hex'),path,version,signature};
 }finally{stream.destroy();bytes?.fill(0);}
}
async function digest(bucket,path){return (await readDigest(bucket,path))?.key??null;}
async function photoMatch(bucket,subject,rows,recheck,visual=false){
 const originals=[];
 try{
 for(const path of photoPaths(bucket.name,subject.id,subject.row)){
  if(!await recheck(subject))return null;
  try{const result=await readDigest(bucket,path,visual);if(result)originals.push(result);}catch{}
 }
 if(!originals.length)return null;
 for(const other of rows.filter(x=>x.row.uid!==subject.row.uid).slice(0,3)){
  for(const path of photoPaths(bucket.name,other.id,other.row)){
   if(!await recheck(other))break;
   let match;
   try{
    match=await readDigest(bucket,path,visual);
    if(!match)continue;
    for(const original of originals){
     const exact=match.key===original.key;
     if(!exact&&(!visual||!visuallySimilar(original.signature,match.signature)))continue;
     if(await currentVersion(bucket,original.path,original.version)&&await currentVersion(bucket,match.path,match.version)&&await recheck(other)&&await recheck(subject))return exact?'exact':'similar';
    }
   }catch{}finally{match?.signature?.gray.fill(0);}
  }
 }
 return null;
 }finally{for(const original of originals)original.signature?.gray.fill(0);}
}
async function samePhotoBytes(bucket,subject,rows,recheck){return await photoMatch(bucket,subject,rows,recheck)==='exact';}
module.exports={photoPath,photoPaths,digest,samePhotoBytes,photoMatch,visualSignature,visuallySimilar};
