// Experimental, disabled by default. Human review only; no automated identity claim.
const {randomUUID}=require('node:crypto');
const {Timestamp,FieldValue,FieldPath}=require('firebase-admin/firestore');
const {HttpsError}=require('firebase-functions/v2/https');
const sharp=require('sharp');
const {inputId,inputText,inputObject,stableId}=require('./model');
const {recentIdentity}=require('./privacy-moderation');
const {sanitizePhoto,quota,consumeQuota}=require('./marketplace-security');
const {KINDS,DAY,REVIEW_MS,VERIFIED_MS,AUDIT_MS,caseKey,millis,effectiveState,hasEvidence}=require('./trust-case-model');
const MAX_INPUT=2*1024*1024, MAX_OUTPUT=400*1024;
const denied=()=>new HttpsError('permission-denied','Trust action unavailable.');
const conflict=()=>new HttpsError('failed-precondition','Trust case changed or expired.');
const invalid=()=>new HttpsError('invalid-argument','Invalid trust request.');
const stamp=n=>Timestamp.fromMillis(n);
const activeDeletion=s=>['approved','processing','completed'].includes(s);
function allowKeys(data,keys){if(Object.keys(data).some(k=>!keys.includes(k)))throw invalid();}
function kindOf(value){if(!KINDS.includes(value))throw invalid();return value;}
async function validateEvidence(base64){
 if(typeof base64!=='string'||base64.length>4*Math.ceil(MAX_INPUT/3))throw invalid();
 const raw=Buffer.from(base64,'base64');let clean;
 try{
  if(!raw.length||raw.length>MAX_INPUT||raw.toString('base64')!==base64)throw invalid();
  if(raw.subarray(0,5).toString('ascii')==='%PDF-')throw new HttpsError('invalid-argument','PDF evidence is not enabled.',{reason:'pdf-review-unsupported'});
  clean=await sanitizePhoto(raw,'image/jpeg');
  const m=await sharp(clean).metadata();
  if(clean.length>MAX_OUTPUT||Math.min(m.width||0,m.height||0)<250||Math.max(m.width||0,m.height||0)<400)throw invalid();
  return clean;
 }catch(e){clean?.fill(0);throw e;}finally{raw.fill(0);}
}
function trustReviewHandlers(db,auth,{clock=Date.now}={}){
 const flag=db.doc('marketplaceRelease/v1_9');
 const restriction=uid=>db.doc('accountRestrictions/'+uid), deletion=uid=>db.doc('privacyDeletionRequests/'+uid);
 const ref=id=>db.doc('trustCases/'+id), evidence=id=>db.doc('trustEvidence/'+id);
 const audit=db.collection('trustReviewAudit');
 function targetInvalid(r,d){return r.get('active')===true||activeDeletion(d.get('status'));}
 function gate(f,r,d){if(f.get('limbaTrustEnabled')!==true||f.get('limbaTrustReviewEnabled')!==true)throw conflict();if(r.get('active')===true||activeDeletion(d.get('status')))throw denied();}
 async function identity(request,reviewer=false){
  const uid=inputId(recentIdentity(request,clock),'account');
  const record=await auth.getUser(uid);
  if(record.uid!==uid||record.disabled||record.emailVerified!==true||request.auth.token.email_verified!==true||
  (record.tokensValidAfterTime&&request.auth.token.auth_time<Math.floor(Date.parse(record.tokensValidAfterTime)/1000))||
  (reviewer&&(record.customClaims?.limbaTrustReviewer!==true||request.auth.token.limbaTrustReviewer!==true)))throw denied();
  return uid;
 }
 function auditRow(uid,actor,id,attempt,action,now,reason){
  return {targetUid:uid,actorUid:actor,caseId:id,attempt,action,createdAt:stamp(now),purgeAt:stamp(now+AUDIT_MS),...(reason?{reason}: {})};
 }
 async function action(request){
  const data=inputObject(request.data),op=data.action;
  if(!['submit','withdraw','queue','view','decide','revoke','reassign'].includes(op))throw invalid();
  const reviewer=!['submit','withdraw'].includes(op),uid=await identity(request,reviewer);
  const [f,r,d]=await db.getAll(flag,restriction(uid),deletion(uid));if(op!=='withdraw')gate(f,r,d);
  if(op==='submit'){
   allowKeys(data,['action','kind','consent','base64']);const kind=kindOf(data.kind);
   if(data.consent!==true)throw invalid();
   const id=caseKey(uid,kind),attempt=randomUUID(),clean=await validateEvidence(data.base64);
   try{await identity(request);return await db.runTransaction(async tx=>{
    const now=clock(),[f,r,d,old,q]=await tx.getAll(flag,restriction(uid),deletion(uid),ref(id),quota(db,uid,'trustSubmit'));
    gate(f,r,d);const row=old.data();
    if(row&&(row.uid!==uid||row.kind!==kind||['pending','in_review','confirmed'].includes(effectiveState(row,now))))throw conflict();
    consumeQuota(tx,q,now,'trustSubmit',2,6);
    const expiresAt=stamp(now+REVIEW_MS);
    tx.set(ref(id),{uid,kind,attempt,state:'pending',createdAt:stamp(now),updatedAt:stamp(now),expiresAt,purgeAt:stamp(now+REVIEW_MS+30*DAY)});
    // Bytes are never indexed, public, token-addressable or stored on the client by this service.
    tx.set(evidence(id),{uid,attempt,bytes:clean,expiresAt});
    tx.create(audit.doc(),auditRow(uid,uid,id,attempt,'submitted',now));
    return {status:'pending'};
   });}finally{clean.fill(0);}
  }
  if(op==='withdraw'){
   allowKeys(data,['action','kind']);const id=caseKey(uid,kindOf(data.kind));
   return db.runTransaction(async tx=>{
    const now=clock(),c=await tx.get(ref(id));
    const row=c.data();if(row?.uid!==uid||!['pending','in_review','confirmed'].includes(row.state))throw conflict();
    tx.update(ref(id),{state:'revoked',updatedAt:stamp(now),expiresAt:stamp(now),purgeAt:stamp(now+30*DAY),first:FieldValue.delete(),revocation:FieldValue.delete(),reason:FieldValue.delete()});
    tx.delete(evidence(id));tx.create(audit.doc(),auditRow(uid,uid,id,row.attempt,'withdrawn',now));return {status:'revoked'};
   });
  }
  if(op==='queue'){
   allowKeys(data,['action','cursor']);await db.runTransaction(async tx=>{const [f,r,d,q]=await tx.getAll(flag,restriction(uid),deletion(uid),quota(db,uid,'trustQueue'));gate(f,r,d);consumeQuota(tx,q,clock(),'trustQueue',30,150);});let q=db.collection('trustCases').where('state','in',['pending','in_review','confirmed']).orderBy(FieldPath.documentId()).limit(21);
   if(data.cursor!=null)q=q.startAfter(inputId(data.cursor,'cursor'));
   const docs=(await q.get()).docs;
   await identity(request,true);const [lf,lr,ld]=await db.getAll(flag,restriction(uid),deletion(uid));gate(lf,lr,ld);
   return {items:docs.slice(0,20).filter(x=>x.get('uid')!==uid&&['pending','in_review','confirmed'].includes(effectiveState(x.data(),clock()))).map(x=>({id:x.id,kind:x.get('kind'),attempt:x.get('attempt'),status:effectiveState(x.data(),clock()),canRevoke:x.get('state')==='confirmed',reassignCandidate:(()=>{const first=x.get(x.get('state')==='confirmed'?'revocation':'first');return typeof first?.uid==='string'&&!!first.uid&&first.uid!==uid&&first.uid!==x.get('uid');})()})),next:docs.length>20?docs[19].id:null};
  }
  if(op==='reassign'){
   allowKeys(data,['action','caseId','attempt','reason']);
   const id=inputId(data.caseId,'case'),attempt=inputId(data.attempt,'attempt'),reason=inputText(data.reason,300,'reason');
   if(!/^[a-f0-9]{64}$/.test(id))throw invalid();
   const prior=(await ref(id).get()).data();
   if(!prior||prior.uid===uid||prior.attempt!==attempt||!KINDS.includes(prior.kind)||caseKey(prior.uid,prior.kind)!==id)throw denied();
   const field=prior.state==='confirmed'?'revocation':'first',firstUid=prior[field]?.uid;
   if(typeof firstUid!=='string'||!firstUid||firstUid===uid||firstUid===prior.uid)throw denied();
   let lostRole=false;
   try{
    const record=await auth.getUser(inputId(firstUid,'reviewer'));
    lostRole=record.uid!==firstUid||record.disabled===true||record.emailVerified!==true||record.customClaims?.limbaTrustReviewer!==true;
   }catch(e){if(e?.code!=='auth/user-not-found')throw e;lostRole=true;}
   await identity(request,true);
   const nextAttempt=randomUUID();
   return db.runTransaction(async tx=>{
    const now=clock(),[f,r,d,c,e,q,tr,td,fr,fd]=await tx.getAll(flag,restriction(uid),deletion(uid),ref(id),evidence(id),quota(db,uid,'trustReview'),restriction(prior.uid),deletion(prior.uid),restriction(firstUid),deletion(firstUid));
    gate(f,r,d);
    const row=c.data(),proof=e.data();
    if(!row||row.uid!==prior.uid||row.kind!==prior.kind||row.attempt!==attempt||row.state!==prior.state||row[field]?.uid!==firstUid||row[field]?.decision!==prior[field]?.decision||targetInvalid(tr,td))throw denied();
    if(!lostRole&&fr.get('active')!==true&&!activeDeletion(fd.get('status')))throw conflict();
    if(field==='revocation'){
     if(row.state!=='confirmed'||row.revocation?.decision!=='revoked'||!(millis(row.expiresAt)>now))throw conflict();
    }else if(row.state!=='in_review'||!hasEvidence(row,proof,now))throw conflict();
    consumeQuota(tx,q,now,'trustReview',30,150);
    // Rotate the attempt so every earlier evidence-access receipt and client action is stale.
    // Revocation stays pending; replacing an invalid revocation vote must never restore a badge.
    if(field==='revocation'){
     tx.update(ref(id),{attempt:nextAttempt,revocation:{uid,decision:'revoked',reason,checksCompleted:false},updatedAt:stamp(now)});
    }else{
     tx.update(ref(id),{attempt:nextAttempt,state:'pending',first:FieldValue.delete(),updatedAt:stamp(now)});
     tx.update(evidence(id),{attempt:nextAttempt});
    }
    tx.create(audit.doc(),auditRow(row.uid,uid,id,attempt,'reviewer_reassigned',now,reason));
    tx.create(audit.doc(),auditRow(row.uid,uid,id,nextAttempt,field==='revocation'?'revocation_proposed':'review_reopened',now,reason));
    return {status:field==='revocation'?'in_review':'pending',attempt:nextAttempt};
   });
  }
  allowKeys(data,op==='view'?['action','caseId','attempt']:['action','caseId','attempt','decision','reason','checksCompleted']);
  const id=inputId(data.caseId,'case'),attempt=inputId(data.attempt,'attempt');
  if(!/^[a-f0-9]{64}$/.test(id))throw invalid();
  const reason=op==='view'?null:inputText(data.reason,300,'reason');
  if(op==='decide'&&(!['confirmed','rejected'].includes(data.decision)||(data.decision==='confirmed'&&data.checksCompleted!==true))||op==='revoke'&&data.decision!=='revoked')throw invalid();
  const access=audit.doc(stableId('view',id,attempt,uid));
  // The first approval is not transferable to a revoked, disabled or suspended reviewer.
  // Bind the externally checked Auth identity to the transaction snapshot; never accept
  // a concurrent first approval that was not checked by this invocation.
  const approvalField=op==='revoke'?'revocation':'first';
  let verifiedFirst=null;
  if(op!=='view'){
   const prior=(await ref(id).get()).data();
   if(prior?.attempt===attempt&&prior.uid!==uid&&prior[approvalField]){
    const firstUid=prior[approvalField].uid;
    if(typeof firstUid!=='string'||!firstUid||firstUid===uid||firstUid===prior.uid)throw denied();
    const firstRecord=await auth.getUser(inputId(firstUid,'reviewer'));
    if(firstRecord.uid!==firstUid||firstRecord.disabled||firstRecord.emailVerified!==true||firstRecord.customClaims?.limbaTrustReviewer!==true)throw denied();
    verifiedFirst=firstUid;
   }
   await identity(request,true);
  }
  const result=await db.runTransaction(async tx=>{
   const now=clock(),[f,r,d,c,e,q,seen]=await tx.getAll(flag,restriction(uid),deletion(uid),ref(id),evidence(id),quota(db,uid,'trustReview'),access);
   gate(f,r,d);const row=c.data(),proof=e.data();
   if(!row||!KINDS.includes(row.kind)||row.attempt!==attempt||row.uid===uid||caseKey(row.uid,row.kind)!==id)throw denied();
   const [targetRestriction,targetDeletion]=await tx.getAll(restriction(row.uid),deletion(row.uid));
   if(targetRestriction.get('active')===true||activeDeletion(targetDeletion.get('status')))throw denied();
   if(op==='revoke'){
    if(row.state!=='confirmed'||!(millis(row.expiresAt)>now))throw conflict();
   }else if(!hasEvidence(row,proof,now))throw conflict();
   if(op==='view'){
    consumeQuota(tx,q,now,'trustReview',30,150);
    tx.create(audit.doc(),auditRow(row.uid,uid,id,attempt,'view_requested',now));
    return null;
   }
   if(op==='decide'&&(!seen.exists||seen.get('actorUid')!==uid||seen.get('attempt')!==attempt||seen.get('caseId')!==id||seen.get('action')!=='view_authorized'||!(millis(seen.get('purgeAt'))>now)))throw denied();
   const field=approvalField,first=row[field],decision=data.decision;
   if((first?.uid??null)!==verifiedFirst)throw conflict();
   if(first){
    const [fr,fd]=await tx.getAll(restriction(verifiedFirst),deletion(verifiedFirst));
    if(fr.get('active')===true||activeDeletion(fd.get('status')))throw denied();
   }
   consumeQuota(tx,q,now,'trustReview',30,150);
   if(!first){
    tx.update(ref(id),{[field]:{uid,decision,reason,checksCompleted:op==='decide'&&data.checksCompleted===true},...(op==='decide'?{state:'in_review'}:{}),updatedAt:stamp(now)});
    tx.create(audit.doc(),auditRow(row.uid,uid,id,attempt,op==='revoke'?'revocation_proposed':'decision_proposed',now,reason));
    return {status:'in_review'};
   }
   if(first.uid===uid||first.uid===row.uid||typeof first.uid!=='string'||!first.uid)throw denied();
   if(first.decision!==decision||(decision==='confirmed'&&first.checksCompleted!==true))throw conflict();
   const expiresAt=stamp(decision==='confirmed'?now+VERIFIED_MS:now);
   tx.update(ref(id),{state:decision,updatedAt:stamp(now),expiresAt,purgeAt:stamp((decision==='confirmed'?now+VERIFIED_MS:now)+30*DAY),reason,first:FieldValue.delete(),revocation:FieldValue.delete()});
   tx.delete(evidence(id));tx.create(audit.doc(),auditRow(row.uid,uid,id,attempt,decision,now,reason));return {status:decision};
  });
  if(op==='view'){
   // Revalidate caller and subject after the access audit before returning private bytes.
   await identity(request,true);
   return db.runTransaction(async tx=>{
    const [lf,lr,ld,latest,latestEvidence]=await tx.getAll(flag,restriction(uid),deletion(uid),ref(id),evidence(id));gate(lf,lr,ld);
    const row=latest.data(),proof=latestEvidence.data(),now=clock();
    if(!row||!KINDS.includes(row.kind)||row.uid===uid||caseKey(row.uid,row.kind)!==id||row.attempt!==attempt||!hasEvidence(row,proof,now))throw conflict();
    const [tr,td]=await tx.getAll(restriction(row.uid),deletion(row.uid));if(tr.get('active')===true||activeDeletion(td.get('status')))throw denied();
    tx.set(access,auditRow(row.uid,uid,id,attempt,'view_authorized',now));
    tx.create(audit.doc(),auditRow(row.uid,uid,id,attempt,'viewed',now));
    return {kind:row.kind,attempt,base64:proof.bytes.toString('base64'),mime:'image/jpeg'};
   });
  }
  return result;
 }
 async function cleanup(){
  const now=clock(),due=await db.collection('trustEvidence').where('expiresAt','<=',stamp(now)).orderBy('expiresAt').limit(50).get();
  for(const item of due.docs)await db.runTransaction(async tx=>{
   const [e,c]=await tx.getAll(item.ref,ref(item.id));const proof=e.data(),row=c.data();
   if(!proof||!(millis(proof.expiresAt)<=clock()))return;
   tx.delete(item.ref);
   if(row?.attempt===proof.attempt&&['pending','in_review'].includes(row.state)){
    tx.update(ref(item.id),{state:'expired',updatedAt:stamp(clock()),first:FieldValue.delete(),revocation:FieldValue.delete()});
    tx.create(audit.doc(),auditRow(row.uid,'system',item.id,row.attempt,'expired',clock()));
   }
  });
 }
 return {action,cleanup};
}
module.exports={trustReviewHandlers,validateEvidence};
