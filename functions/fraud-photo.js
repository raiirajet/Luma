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
async function readDigest(bucket,path){
 const [meta]=await bucket.file(path).getMetadata(),version=photoVersion(meta);if(!version)return null;
 const {size,generation}=version;
 const hash=createHash('sha256'),stream=bucket.file(path,{generation}).createReadStream({decompress:false});let total=0;
 try{for await(const chunk of stream){try{total+=chunk.length;if(total>size||total>MAX)return null;hash.update(chunk);}finally{chunk.fill(0);}}if(total!==size)return null;}finally{stream.destroy();}
 if(!await currentVersion(bucket,path,version))return null;
 return {key:hash.digest('hex'),path,version};
}
async function digest(bucket,path){return (await readDigest(bucket,path))?.key??null;}
async function samePhotoBytes(bucket,subject,rows,recheck){
 const keys=new Map();
 for(const path of photoPaths(bucket.name,subject.id,subject.row)){
  if(!await recheck(subject))return false;
  try{const result=await readDigest(bucket,path);if(result)keys.set(result.key,[...(keys.get(result.key)??[]),result]);}catch{}
 }
 if(!keys.size)return false;
 for(const other of rows.filter(x=>x.row.uid!==subject.row.uid).slice(0,3)){
  for(const path of photoPaths(bucket.name,other.id,other.row)){
   if(!await recheck(other))break;
   try{
    const match=await readDigest(bucket,path);
    if(!match||!keys.has(match.key))continue;
    for(const original of keys.get(match.key)){
     if(await currentVersion(bucket,original.path,original.version)&&await currentVersion(bucket,match.path,match.version)&&await recheck(other)&&await recheck(subject))return true;
    }
   }catch{}
  }
 }
 return false;
}
module.exports={photoPath,photoPaths,digest,samePhotoBytes};
