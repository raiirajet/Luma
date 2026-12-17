const { randomUUID } = require('node:crypto');
const sharp = require('sharp');
const { Timestamp } = require('firebase-admin/firestore');
const { HttpsError } = require('firebase-functions/v2/https');
const { verifiedUid, inputId } = require('./model');
const { sanitizePhoto, consumeQuota, quota } = require('./marketplace-security');
const MAX_BYTES = 5 * 1024 * 1024;
const DAY = 86400000;
const TRANSFORMS = new Set(['rotate','crop','freeCrop']);
const FILE = /^(?:(?:clean-)?[0-5]\.(?:jpg|png|webp)|replace-[a-f0-9-]{36}\.jpg)$/;
function ownedPath(url, bucket, uid, id) {
  try {
    const u = new URL(url), prefix = `/v0/b/${bucket}/o/`;
    if (u.origin !== 'https://firebasestorage.googleapis.com' || !u.pathname.startsWith(prefix)) return null;
    const path = decodeURIComponent(u.pathname.slice(prefix.length));
    const folder = `listings/${uid}/${id}/`;
    return path.startsWith(folder) && FILE.test(path.slice(folder.length)) ? path : null;
  } catch { return null; }
}
function replacementFields(listing, expected, slot, url, operation='replace') {
  const images = listing?.images;
  if (!Array.isArray(images) || images.length < 1 || images.length > 6 || new Set(images).size !== images.length || listing.image !== images[0] || !Array.isArray(expected) || expected.length !== images.length || expected.some((v,i)=>v!==images[i])) throw new HttpsError('aborted','Photos changed. Reload the listing.');
  if (!['replace','add','remove','rotate','crop','freeCrop'].includes(operation) || !Number.isInteger(slot) || slot<0 || (operation==='add' ? slot!==images.length || images.length>=6 : slot>=images.length) || (operation==='remove' && images.length===1)) throw new HttpsError('invalid-argument','Invalid photo position or count.');
  const updated=[...images];
  if(operation==='add') updated.push(url);
  else if(operation==='remove') updated.splice(slot,1);
  else updated[slot]=url;
  const result={images:updated,image:updated[0]};
  if (listing.photoDetails) {
    result.photoDetails={};
    for(let old=0;old<images.length;old++) {
      if(old===slot && (operation==='replace'||operation==='remove')) continue;
      const detail=listing.photoDetails[old];
      if(detail) result.photoDetails[operation==='remove'&&old>slot?old-1:old]=detail;
    }
  }
  return result;
}
// Read only the already authorized same-bucket object, pinned to its generation.
function validMargins(margins) {
  return Array.isArray(margins)&&margins.length===4&&margins.every(n=>Number.isInteger(n)&&n>=0&&n<=95)&&margins[0]+margins[2]<=95&&margins[1]+margins[3]<=95;
}
function remoteCropBounds(width,height,margins) {
  if(!validMargins(margins))throw new HttpsError('invalid-argument','Invalid crop margins.');
  const left=Math.floor(width*margins[0]/100),top=Math.floor(height*margins[1]/100);
  return {left,top,width:Math.max(1,width-Math.floor(width*margins[2]/100)-left),height:Math.max(1,height-Math.floor(height*margins[3]/100)-top)};
}
async function transformStoredPhoto(bucket,path,operation,sanitize=sanitizePhoto,margins) {
  if(!TRANSFORMS.has(operation)||(operation==='freeCrop'?!validMargins(margins):margins!==undefined))throw new HttpsError('invalid-argument','Invalid photo transform.');
  const [metadata]=await bucket.file(path).getMetadata();
  const size=Number(metadata.size), mime=metadata.contentType;
  if(!Number.isSafeInteger(size)||size<1||size>=MAX_BYTES||!/^\d+$/.test(String(metadata.generation??''))||!['image/jpeg','image/png','image/webp'].includes(mime)||metadata.contentEncoding)throw new HttpsError('failed-precondition','Stored photo is unavailable.');
  const file=bucket.file(path,{generation:String(metadata.generation)});
  const chunks=[];let total=0;
  const stream=file.createReadStream({decompress:false});
  try{
    for await(const chunk of stream){
      total+=chunk.length;
      if(total>=MAX_BYTES||total>size)throw new HttpsError('failed-precondition','Stored photo exceeds limit.');
      chunks.push(chunk);
    }
    if(total!==size)throw new HttpsError('failed-precondition','Stored photo is incomplete.');
  }finally{stream.destroy();}
  const input=Buffer.concat(chunks,total);
  let clean;
  try{clean=await sanitize(input,mime);}finally{input.fill(0);chunks.forEach(b=>b.fill(0));}
  try{
    const image=sharp(clean,{limitInputPixels:1600*1600,failOn:'warning'});
    const m=await image.metadata();
    if(!m.width||!m.height||m.width>1600||m.height>1600)throw new HttpsError('failed-precondition','Invalid photo dimensions.');
    if(operation==='rotate')image.rotate(90);
    else if(operation==='freeCrop')image.extract(remoteCropBounds(m.width,m.height,margins));
    else{
      const width=Math.max(1,Math.min(m.width,Math.floor(m.height*4/3)));
      const height=Math.max(1,Math.min(m.height,Math.floor(m.width*3/4)));
      image.extract({left:Math.floor((m.width-width)/2),top:Math.floor((m.height-height)/2),width,height});
    }
    const output=await image.jpeg({quality:83}).toBuffer();
    if(output.length<1||output.length>=MAX_BYTES)throw new HttpsError('failed-precondition','Processed photo exceeds limit.');
    return output;
  }finally{clean.fill(0);}
}
function photoReplacementHandlers(db,bucket,{sanitize=sanitizePhoto}={}) {
  async function replace(request) {
    const uid=inputId(verifiedUid(request),'account'); const {listingId,expected,slot,mimeType,base64,margins,operation='replace'}=request.data??{}; const id=inputId(listingId,'listing');
    const transform=TRANSFORMS.has(operation),upload=operation==='replace'||operation==='add';
    if (!['replace','add','remove','rotate','crop','freeCrop'].includes(operation)||(upload&&(!['image/jpeg','image/png','image/webp'].includes(mimeType)||typeof base64!=='string'||base64.length>4*Math.ceil(MAX_BYTES/3)))||(transform&&(mimeType!==undefined||base64!==undefined))||(operation==='freeCrop'?!validMargins(margins):margins!==undefined)||!Array.isArray(expected)||expected.length>6||expected.some(x=>typeof x!=='string'||x.length>2048)) throw new HttpsError('invalid-argument','Invalid photo.');
    const listing=db.doc(`listings/${id}`), restriction=db.doc(`accountRestrictions/${uid}`), hold=db.doc(`listingModeration/${id}`), release=db.doc('marketplaceRelease/v1_9'), enforcement=db.doc('marketplaceSecurity/enforcement');
    const deletion=db.doc(`privacyDeletionRequests/${uid}`);
    const job=db.collection('photoReplacementJobs').doc(randomUUID()); const path=`listings/${uid}/${id}/replace-${job.id}.jpg`;
    const token=randomUUID(); const canonical=`https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media`;
    let ruleMode=false;
    const photoURL=()=>ruleMode?canonical:`${canonical}&token=${token}`;
    function check(row,r,h,f,e,d) {
      if(f.get('photoReplacementEnabled')!==true || (transform&&f.get('photoTransformEnabled')!==true) || e.get('requirePipeline')!==true) throw new HttpsError('failed-precondition','Photo replacement is unavailable.');
      if(!row.exists||row.get('uid')!==uid||row.get('category')!=='vehicles'||r.get('active')===true||h.exists||['approved','processing','completed'].includes(d.get('status'))) throw new HttpsError('permission-denied','Cannot replace photos.');
      const fields=replacementFields(row.data(),expected,slot,photoURL(),operation);
      if(!expected.every(x=>ownedPath(x,bucket.name,uid,id))) throw new HttpsError('failed-precondition','Listing photos need repair.');
      return fields;
    }
    await db.runTransaction(async tx=>{
      const [row,r,h,f,e,q,d]=await tx.getAll(listing,restriction,hold,release,enforcement,quota(db,uid,'photoReplacement'),deletion);
      ruleMode=f.get('rulePhotoWritesEnabled')===true;
      const fields=check(row,r,h,f,e,d); consumeQuota(tx,q,Date.now(),'photoReplacement',12,40);
      const oldPath=operation==='add'?null:ownedPath(expected[slot],bucket.name,uid,id);
      if(operation==='remove'){tx.update(listing,fields);tx.create(job,{uid,listingId:id,path:null,oldPath,state:'committed',cleanupAt:Timestamp.fromMillis(Date.now())});}
      else tx.create(job,{uid,listingId:id,path,oldPath,state:'pending',cleanupAt:Timestamp.fromMillis(Date.now()+DAY)});
    });
    if(operation==='remove') return {ok:true};
    let clean;
    if(transform)clean=await transformStoredPhoto(bucket,ownedPath(expected[slot],bucket.name,uid,id),operation,sanitize,margins);
    else{
      const raw=Buffer.from(base64,'base64');
      try{clean=await sanitize(raw,mimeType);}finally{raw.fill(0);}
    }
    try{
      await bucket.file(path).save(clean,{resumable:false,preconditionOpts:{ifGenerationMatch:0},metadata:{contentType:'image/jpeg',cacheControl:'private,no-store',metadata:ruleMode?{limbaRulePhoto:'true'}:{firebaseStorageDownloadTokens:token}}});
    }finally{clean.fill(0);}
    return db.runTransaction(async tx=>{
      const [row,r,h,f,e,j,d]=await tx.getAll(listing,restriction,hold,release,enforcement,job,deletion);
      if((f.get('rulePhotoWritesEnabled')===true)!==ruleMode)throw new HttpsError('aborted','Photo delivery mode changed. Reload the listing.');
      if(j.get('state')!=='pending') throw new HttpsError('aborted','Photo upload expired.');
      const fields=check(row,r,h,f,e,d);tx.update(listing,fields);tx.update(job,{state:'committed',cleanupAt:Timestamp.fromMillis(Date.now())});return {ok:true};
    });
  }
  async function cleanup() {
    const due=await db.collection('photoReplacementJobs').where('cleanupAt','<=',Timestamp.now()).orderBy('cleanupAt').limit(100).get();
    for(const job of due.docs) {
      // Fence a stale pending upload before removing its file. A callable is limited to 120s, well below the 24h expiry.
      const candidate=await db.runTransaction(async tx=>{
        const j=await tx.get(job.ref); if(!j.exists)return null; const d=j.data();
        if(d.cleanupAt.toMillis()>Date.now())return null;
        const [listing,enforcement]=await tx.getAll(db.doc(`listings/${d.listingId}`),db.doc('marketplaceSecurity/enforcement'));
        if(enforcement.get('requirePipeline')!==true)return null;
        const path=d.state==='committed'?d.oldPath:d.path;
        if(d.state==='committed' && path===null){tx.delete(job.ref);return null;}
        if(typeof d.uid!=='string'||typeof d.listingId!=='string'||!/^[-A-Za-z0-9_]{1,128}$/.test(d.uid)||!/^[-A-Za-z0-9_]{1,128}$/.test(d.listingId)||!path||path!==`listings/${d.uid}/${d.listingId}/${path.split('/').at(-1)}`||!FILE.test(path.split('/').at(-1)))throw new Error('Invalid cleanup path');
        const images=listing.get('images');
        const referenced=[...(Array.isArray(images)?images:[]),listing.get('image')].some(x=>ownedPath(x,bucket.name,d.uid,d.listingId)===path);
        if(referenced){tx.delete(job.ref);return null;}
        if(d.state==='pending')tx.update(job.ref,{state:'expired'});
        return path;
      });
      if(!candidate)continue;
      const file=bucket.file(candidate);
      try {const [m]=await file.getMetadata();if(!m.generation)throw new Error('Missing generation');await file.delete({ifGenerationMatch:m.generation,ignoreNotFound:true});}
      catch(e){if(Number(e.code)!==404)throw e;}
      await job.ref.delete();
    }
  }
  return {replace,cleanup};
}
module.exports={ownedPath,replacementFields,photoReplacementHandlers,transformStoredPhoto,remoteCropBounds};
