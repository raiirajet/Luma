// Experimental, server-only vehicle-specific review. Flag off unless explicitly enabled.
const {randomUUID}=require('node:crypto');
const {Timestamp,FieldPath}=require('firebase-admin/firestore');
const {HttpsError}=require('firebase-functions/v2/https');
const {recentIdentity}=require('./privacy-moderation');
const {inputObject,inputId,inputText,stableId}=require('./model');
const {quota,consumeQuota}=require('./marketplace-security');
const {passKey,ms,DAY}=require('./vehicle-pass-model');
const {reviewDigest,reviewStatus}=require('./vehicle-document-review-model');
const {evidenceResponse}=require('./private-evidence-format');
const stamp=Timestamp.fromMillis;
const denied=()=>new HttpsError('permission-denied','Document review unavailable.');
const conflict=()=>new HttpsError('failed-precondition','Document review changed or expired.');
const invalid=()=>new HttpsError('invalid-argument','Invalid document review request.');
const blocked=(r,d)=>r.get('active')===true||['approved','processing','completed'].includes(d.get('status'));
function vehicleDocumentReviewHandlers(db,auth,{clock=Date.now}={}){
 const flag=db.doc('marketplaceRelease/v1_9'),entries=db.collection('vehiclePassEntries'),audit=db.collection('vehiclePassAudit');
 const restrict=u=>db.doc('accountRestrictions/'+u),del=u=>db.doc('privacyDeletionRequests/'+u);
 const gate=(f,r,d)=>{if(f.get('limbaVehiclePassEnabled')!==true||f.get('limbaVehicleDocumentReviewEnabled')!==true)throw conflict();if(blocked(r,d))throw denied();};
 async function live(uid,reviewer=false){
  const a=await auth.getUser(uid);
  if(a.uid!==uid||a.disabled||a.emailVerified!==true||(reviewer&&a.customClaims?.limbaTrustReviewer!==true))throw denied();
  return a;
 }
 async function identity(req,reviewer){
  const uid=inputId(recentIdentity(req,clock),'account'),a=await live(uid,reviewer);
  if(req.auth.token.email_verified!==true||(reviewer&&req.auth.token.limbaTrustReviewer!==true)||
    (a.tokensValidAfterTime&&req.auth.token.auth_time<Math.floor(Date.parse(a.tokensValidAfterTime)/1000)))throw denied();
  return uid;
 }
 function event(row,uid,action,now,attempt,reason){
  return {uid:row.uid,actorUid:uid,entryId:row.id,listingId:row.listingId,action,attempt,
   createdAt:stamp(now),purgeAt:stamp(now+90*DAY),...(reason?{reason}:{})};
 }
 function validate(row,proof,listing,hold,id,now){
  if(!row||row.id!==id||!listing||listing.uid!==row.uid||listing.category!=='vehicles'||
    !['active','paused','sold'].includes(listing.status)||listing.isDemo||listing.isPreview||hold.exists||
    passKey(row.listingId,listing)!==row.passKey||!(ms(row.purgeAt)>now))throw denied();
  return reviewDigest(row,proof,now);
 }
 function allow(data,keys){if(Object.keys(data).some(k=>!keys.includes(k)))throw invalid();}
 async function action(req){
  const data=inputObject(req.data),op=data.action;
  if(!['request','status','withdraw','queue','view','decide','revoke','reassign'].includes(op))throw invalid();
  const reviewer=['queue','view','decide','revoke','reassign'].includes(op),uid=await identity(req,reviewer);
  if(op==='queue'){
   allow(data,['action','cursor']);const qref=quota(db,uid,'vehicleDocumentReview');
   await db.runTransaction(async tx=>{const [f,r,d,q]=await tx.getAll(flag,restrict(uid),del(uid),qref);gate(f,r,d);consumeQuota(tx,q,clock(),'vehicleDocumentReview',30,150);});
   let q=entries.where('documentReview.state','in',['pending','in_review','reviewed']).orderBy(FieldPath.documentId()).limit(11);
   if(data.cursor!=null)q=q.startAfter(inputId(data.cursor,'cursor'));
   const docs=(await q.get()).docs,items=[];
   for(const doc of docs.slice(0,10)){
    const row=doc.data(),rv=row.documentReview;
    if(row.uid===uid||row.id!==doc.id||!(ms(rv?.expiresAt)>clock()))continue;
    // Queue emits only opaque case identifiers, no document or subject identity.
    if(typeof rv.attempt!=='string')continue;
    items.push({entryId:doc.id,attempt:rv.attempt,status:rv.state,canRevoke:rv.state==='reviewed',canReassign:rv.state==='in_review'&&typeof rv.first?.uid==='string'&&rv.first.uid!==uid&&rv.first.uid!==row.uid});
   }
   await identity(req,true);gate(...await db.getAll(flag,restrict(uid),del(uid)));
   return {items,next:docs.length>10?docs[9].id:null};
  }
  allow(data,op==='request'?['action','entryId','consent']:op==='decide'?['action','entryId','attempt','decision','reason','checksCompleted']:['revoke','reassign'].includes(op)?['action','entryId','attempt','reason']:op==='view'?['action','entryId','attempt','acceptMultiPage']:['action','entryId']);
  if(op==='view'&&data.acceptMultiPage!=null&&data.acceptMultiPage!==true)throw invalid();
  const id=inputId(data.entryId,'entry'),ref=entries.doc(id),prior=(await ref.get()).data();
  if(!prior||!prior.uid||!prior.listingId||(reviewer?prior.uid===uid:prior.uid!==uid))throw denied();
  if(op==='request'&&data.consent!==true)throw invalid();
  if(op==='decide'&&(!['reviewed','rejected'].includes(data.decision)||(data.decision==='reviewed'&&data.checksCompleted!==true)))throw invalid();
  const reason=['decide','revoke','reassign'].includes(op)?inputText(data.reason,300,'reason'):null;
  const attempt=reviewer?inputId(data.attempt,'attempt'):null;
  let first=null,firstRoleLost=false;
  if(reviewer){
   await live(inputId(prior.uid,'owner'));
   if(['decide','reassign'].includes(op)&&prior.documentReview?.first){
    first=inputId(prior.documentReview.first.uid,'reviewer');
    if(first===uid||first===prior.uid)throw denied();
    if(op==='decide')await live(first,true);
    else{
      try{const rec=await auth.getUser(first);firstRoleLost=rec.uid!==first||rec.disabled===true||rec.emailVerified!==true||rec.customClaims?.limbaTrustReviewer!==true;}
      catch(e){if(e?.code!=='auth/user-not-found')throw e;firstRoleLost=true;}
    }
   }
  }
  await identity(req,reviewer);
  const proofRef=db.doc('vehiclePassEvidence/'+id),listingRef=db.doc('listings/'+inputId(prior.listingId,'listing')),holdRef=db.doc('listingModeration/'+prior.listingId);
  const qref=quota(db,uid,'vehicleDocumentReview');
  const receipt=reviewer?audit.doc(stableId('vehicle-document-view',id,attempt,uid)):null;
  const result=await db.runTransaction(async tx=>{
   const now=clock(),[f,r,d,e,p,l,h,or,od,q,...extra]=await tx.getAll(flag,restrict(uid),del(uid),ref,proofRef,listingRef,holdRef,restrict(prior.uid),del(prior.uid),qref,...(receipt?[receipt]:[]),...(first?[restrict(first),del(first)]:[]));
   if(op==='withdraw'){if(blocked(r,d))throw denied();}else gate(f,r,d);
   const row=e.data(),proof=p.data(),rv=row?.documentReview;
   if(!row||row.uid!==prior.uid||row.listingId!==prior.listingId||row.id!==id||(reviewer?row.uid===uid:row.uid!==uid)||blocked(or,od))throw denied();
   if(op==='withdraw'){
    if(!rv)throw conflict();
    tx.update(ref,{documentReview:{state:'withdrawn',attempt:rv.attempt,requestedAt:rv.requestedAt,updatedAt:stamp(now),expiresAt:stamp(now)}});
    tx.create(audit.doc(),event(row,uid,'document_review_withdrawn',now,rv.attempt));return {status:'withdrawn'};
   }
   const digest=validate(row,proof,l.data(),h,id,now),status=reviewStatus(row,proof,now);
   if(op==='status'){consumeQuota(tx,q,now,'vehicleDocumentReview',30,150);return {status,scope:'manual_document_review',expiresAt:rv?.expiresAt??null};}
   if(!digest||proof.formatVersion===2&&f.get('limbaVehiclePdfEnabled')!==true)throw conflict();
   if(op==='request'){
    if(['pending','in_review','reviewed'].includes(status))throw conflict();
    consumeQuota(tx,q,now,'vehicleDocumentReview',6,20);
    const next=randomUUID(),expiresAt=stamp(Math.min(now+7*DAY,ms(proof.expiresAt),ms(row.purgeAt)));
    tx.update(ref,{documentReview:{state:'pending',attempt:next,digest,requestedAt:stamp(now),updatedAt:stamp(now),expiresAt}});
    tx.create(audit.doc(),event(row,uid,'document_review_requested',now,next));return {status:'pending'};
   }
   if(rv?.attempt!==attempt||rv.digest!==digest||!['pending','in_review','reviewed'].includes(status))throw conflict();
   if(op==='revoke'){
    if(status!=='reviewed')throw conflict();
    consumeQuota(tx,q,now,'vehicleDocumentReview',30,150);
    tx.update(ref,{documentReview:{state:'revoked',attempt,requestedAt:rv.requestedAt,updatedAt:stamp(now),expiresAt:stamp(now),reason}});
    tx.create(audit.doc(),event(row,uid,'document_review_revoked',now,attempt,reason));return {status:'revoked'};
   }
   if(!['pending','in_review'].includes(status))throw conflict();
   if(op==='reassign'){
    if(status!=='in_review'||!first||rv.first?.uid!==first||first===uid||first===row.uid)throw conflict();
    if(!firstRoleLost&&!blocked(extra[1],extra[2]))throw conflict();
    consumeQuota(tx,q,now,'vehicleDocumentReview',30,150);
    const next=randomUUID();
    tx.update(ref,{documentReview:{state:'pending',attempt:next,digest,requestedAt:rv.requestedAt,updatedAt:stamp(now),expiresAt:rv.expiresAt}});
    tx.create(audit.doc(),event(row,uid,'document_review_reassigned',now,attempt,reason));
    tx.create(audit.doc(),event(row,uid,'document_review_reopened',now,next));
    return {status:'pending',attempt:next};
   }
   if(op==='view'){
    consumeQuota(tx,q,now,'vehicleDocumentReview',30,150);
    tx.create(audit.doc(),event(row,uid,'document_review_view_requested',now,attempt));
    return null;
   }
   const seen=extra[0];
   if(!seen?.exists||seen.get('actorUid')!==uid||seen.get('uid')!==row.uid||seen.get('entryId')!==id||seen.get('attempt')!==attempt||seen.get('action')!=='document_review_viewed'||seen.get('digest')!==digest||!(ms(seen.get('purgeAt'))>now))throw denied();
   if((rv.first?.uid??null)!==first)throw conflict();
   if(first&&(blocked(extra[1],extra[2])||first===uid||first===row.uid))throw denied();
   if(first&&(rv.first.decision!==data.decision||(data.decision==='reviewed'&&rv.first.checksCompleted!==true)))throw conflict();
   consumeQuota(tx,q,now,'vehicleDocumentReview',30,150);
   if(!first){
    tx.update(ref,{documentReview:{...rv,state:'in_review',first:{uid,decision:data.decision,checksCompleted:data.checksCompleted===true},updatedAt:stamp(now)}});
    tx.create(audit.doc(),event(row,uid,'document_review_proposed',now,attempt,reason));return {status:'in_review'};
   }
   tx.update(ref,{documentReview:{state:data.decision,attempt,digest,requestedAt:rv.requestedAt,updatedAt:stamp(now),expiresAt:data.decision==='reviewed'?rv.expiresAt:stamp(now),reason}});
   tx.create(audit.doc(),event(row,uid,'document_review_'+data.decision,now,attempt,reason));return {status:data.decision,scope:'manual_document_review'};
  });
  if(op!=='view')return result;
  await live(inputId(prior.uid,'owner'));await identity(req,true);
  return db.runTransaction(async tx=>{
   const [f,r,d,e,p,l,h,or,od]=await tx.getAll(flag,restrict(uid),del(uid),ref,proofRef,listingRef,holdRef,restrict(prior.uid),del(prior.uid));
   gate(f,r,d);const row=e.data(),proof=p.data(),now=clock();
   if(!row||row.uid!==prior.uid||row.uid===uid||row.listingId!==prior.listingId||blocked(or,od))throw denied();
   const digest=validate(row,proof,l.data(),h,id,now),rv=row.documentReview;
   if(!digest||rv?.digest!==digest||rv.attempt!==attempt||!['pending','in_review'].includes(reviewStatus(row,proof,now)))throw conflict();
   const car=l.data(),safe=(v,n)=>typeof v==='string'?v.slice(0,n):'';
   if(proof.formatVersion===2&&f.get('limbaVehiclePdfEnabled')!==true)throw conflict();
   const payload=evidenceResponse(proof,data.acceptMultiPage===true);if(!payload)throw conflict();
   tx.set(receipt,{...event(row,uid,'document_review_viewed',now,attempt),digest});
   return {...payload,attempt,scope:'manual_document_review',
    context:{make:safe(car.make,80),model:safe(car.model,80),kind:safe(row.kind,30),date:safe(row.date,10),
      mileage:Number.isInteger(row.mileage)?row.mileage:null,vin:safe(row.vin,17),notes:safe(row.notes,500)}};
  });
 }
 return {action};
}
module.exports={vehicleDocumentReviewHandlers};
