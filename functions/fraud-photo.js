// Exact byte comparison of known public listing objects. Never fetch a client URL.
const {createHash}=require('node:crypto');
const MAX=2*1024*1024;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
function photoPath(bucket,listingId,row){
 if(!id(listingId)||!id(row?.uid)||!Array.isArray(row.images))return null;
 for(const source of row.images.slice(0,6)){
  try{
   if(typeof source!=='string'||source.length>2048)continue;
   const u=new URL(source),prefix='/v0/b/'+bucket+'/o/';
   if(u.origin!=='https://firebasestorage.googleapis.com'||u.username||u.password||u.hash||!u.pathname.startsWith(prefix)||u.search!=='?alt=media')continue;
   const path=decodeURIComponent(u.pathname.slice(prefix.length)),own='listings/'+row.uid+'/'+listingId+'/';
   if(path.startsWith(own)&&/^(?:clean-[0-5]|replace-[a-f0-9-]{36})\.jpg$/.test(path.slice(own.length)))return path;
  }catch{}
 }
 return null;
}
async function digest(bucket,path){
 const [meta]=await bucket.file(path).getMetadata(),size=Number(meta.size),generation=String(meta.generation??'');
 if(!Number.isSafeInteger(size)||size<1||size>MAX||!/^\d+$/.test(generation)||meta.contentType!=='image/jpeg'||meta.contentEncoding||meta.metadata?.limbaRulePhoto!=='true'||meta.metadata?.firebaseStorageDownloadTokens)return null;
 const hash=createHash('sha256'),stream=bucket.file(path,{generation}).createReadStream({decompress:false});let total=0;
 try{for await(const chunk of stream){try{total+=chunk.length;if(total>size||total>MAX)return null;hash.update(chunk);}finally{chunk.fill(0);}}return total===size?hash.digest('hex'):null;}finally{stream.destroy();}
}
async function samePhotoBytes(bucket,subject,rows,recheck){
 const path=photoPath(bucket.name,subject.id,subject.row);if(!path||!await recheck(subject))return false;
 const key=await digest(bucket,path);if(!key)return false;
 for(const other of rows.filter(x=>x.row.uid!==subject.row.uid).slice(0,3)){
  const p=photoPath(bucket.name,other.id,other.row);if(!p||!await recheck(other))continue;
  try{if(await digest(bucket,p)===key&&await recheck(other)&&await recheck(subject))return true;}catch{}
 }
 return false;
}
module.exports={photoPath,digest,samePhotoBytes};
