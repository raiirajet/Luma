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
async function digest(bucket,path){
 const [meta]=await bucket.file(path).getMetadata(),size=Number(meta.size),generation=String(meta.generation??'');
 if(!Number.isSafeInteger(size)||size<1||size>MAX||!/^\d+$/.test(generation)||meta.contentType!=='image/jpeg'||meta.contentEncoding||meta.metadata?.limbaRulePhoto!=='true'||meta.metadata?.firebaseStorageDownloadTokens)return null;
 const hash=createHash('sha256'),stream=bucket.file(path,{generation}).createReadStream({decompress:false});let total=0;
 try{for await(const chunk of stream){try{total+=chunk.length;if(total>size||total>MAX)return null;hash.update(chunk);}finally{chunk.fill(0);}}return total===size?hash.digest('hex'):null;}finally{stream.destroy();}
}
async function samePhotoBytes(bucket,subject,rows,recheck){
 const keys=new Set();
 for(const path of photoPaths(bucket.name,subject.id,subject.row)){
  if(!await recheck(subject))return false;
  try{const key=await digest(bucket,path);if(key)keys.add(key);}catch{}
 }
 if(!keys.size)return false;
 for(const other of rows.filter(x=>x.row.uid!==subject.row.uid).slice(0,3)){
  for(const path of photoPaths(bucket.name,other.id,other.row)){
   if(!await recheck(other))break;
   try{const key=await digest(bucket,path);if(key&&keys.has(key)&&await recheck(other)&&await recheck(subject))return true;}catch{}
  }
 }
 return false;
}
module.exports={photoPath,photoPaths,digest,samePhotoBytes};
