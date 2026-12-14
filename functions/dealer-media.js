const { HttpsError }=require('firebase-functions/v2/https');
const { FieldValue }=require('firebase-admin/firestore');
const sharp=require('sharp');
const { verifiedUid,inputId }=require('./model');
const { sanitizePhoto,quota,consumeQuota }=require('./marketplace-security');
const SLOTS=['logo','photo1','photo2'];
const MAX=160000;
function dealerMediaHandler(db,{sanitize=sanitizePhoto,resize=async clean=>sharp(clean).resize({width:640,height:640,fit:'inside',withoutEnlargement:true}).jpeg({quality:72}).toBuffer()}={}) {
 return async request=>{
  const uid=inputId(verifiedUid(request),'account');const {slot,remove,mimeType,base64,expectedUid}=request.data??{};
  if(expectedUid!==undefined && expectedUid!==uid)throw new HttpsError('permission-denied','Account changed.');
  if(!SLOTS.includes(slot)||typeof remove!=='boolean'||(!remove&&(!['image/jpeg','image/png','image/webp'].includes(mimeType)||typeof base64!=='string'||base64.length>4*Math.ceil(5*1024*1024/3))))throw new HttpsError('invalid-argument','Invalid company image.');
  const approval=db.doc(`dealerApplications/${uid}`),profile=db.doc(`dealerProfiles/${uid}`),restriction=db.doc(`accountRestrictions/${uid}`),ref=db.doc(`dealerMedia/${uid}`),release=db.doc('marketplaceRelease/v1_9');
  function check(a,p,r,f){if(f.get('dealerMediaEnabled')!==true||a.get('status')!=='approved'||!p.exists||r.get('active')===true)throw new HttpsError('permission-denied','Company media unavailable.');}
  await db.runTransaction(async tx=>{const [a,p,r,f,q]=await tx.getAll(approval,profile,restriction,release,quota(db,uid,'dealerMedia'));check(a,p,r,f);consumeQuota(tx,q,Date.now(),'dealerMedia',12,40);});
  let value='';
  if(!remove){const clean=await resize(await sanitize(Buffer.from(base64,'base64'),mimeType));if(!clean.length||clean.length>MAX)throw new HttpsError('invalid-argument','Company image too large after processing.');value=`data:image/jpeg;base64,${clean.toString('base64')}`;}
  await db.runTransaction(async tx=>{const [a,p,r,f]=await tx.getAll(approval,profile,restriction,release);check(a,p,r,f);tx.set(ref,{[slot]:value,updatedAt:FieldValue.serverTimestamp()},{merge:true});});
  return {ok:true};
 };
}
module.exports={dealerMediaHandler,SLOTS,MAX};
