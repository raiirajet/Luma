// Explicit owner-scoped history and account-bound temporary evidence sharing.
const {randomUUID}=require('node:crypto');
const {Timestamp,FieldPath}=require('firebase-admin/firestore');
const {HttpsError}=require('firebase-functions/v2/https');
const {inputObject,inputId,inputText}=require('./model');
const {recentIdentity}=require('./privacy-moderation');
const {validateEvidence}=require('./trust-review');
const {quota,consumeQuota}=require('./marketplace-security');
const {TYPES,DAY,ms,passKey,grantValid,evidenceValid,summary}=require('./vehicle-pass-model');
const {reviewStatus}=require('./vehicle-document-review-model');
const {evidenceResponse,evidencePages}=require('./private-evidence-format');
const {isPdf,prepareVehiclePdf}=require('./vehicle-pdf-intake');
const stamp=Timestamp.fromMillis;
const invalid=()=>new HttpsError('invalid-argument','Invalid vehicle pass request.');
const denied=()=>new HttpsError('permission-denied','Vehicle pass unavailable.');
const conflict=()=>new HttpsError('failed-precondition','Vehicle pass changed or expired.');
const deletion=s=>['approved','processing','completed'].includes(s);
function fields(data,now){
 if(!TYPES.includes(data.kind))throw invalid();
 const date=data.date;
 if(typeof date!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(Date.parse(date)).toISOString().slice(0,10)!==date||date<'1886-01-01'||Date.parse(date)>now)throw invalid();
 const mileage=data.mileage??null;
 if(mileage!==null&&(!Number.isInteger(mileage)||mileage<0||mileage>1500000))throw invalid();
 const notes=data.notes==null||data.notes===''?'':inputText(data.notes,500,'notes');
 const vin=data.vin==null||data.vin===''?'':data.vin;
 if(typeof vin!=='string'||vin&&(data.kind!=='identification'||! /^[A-HJ-NPR-Z0-9]{17}$/.test(vin)))throw invalid();
 if(typeof data.public!=='boolean')throw invalid();
 return {kind:data.kind,date,mileage,notes,vin,public:data.public};
}
function vehiclePassHandlers(db,auth,{clock=Date.now,rasterizePdf=null}={}){
 const flag=db.doc('marketplaceRelease/v1_9');
 const listing=id=>db.doc('listings/'+id), entry=id=>db.doc('vehiclePassEntries/'+id), evidence=id=>db.doc('vehiclePassEvidence/'+id), grant=id=>db.doc('vehiclePassGrants/'+id);
 const restriction=uid=>db.doc('accountRestrictions/'+uid), del=uid=>db.doc('privacyDeletionRequests/'+uid), hold=id=>db.doc('listingModeration/'+id);
 const audit=db.collection('vehiclePassAudit');
 const canAct=(r,d)=>r.get('active')!==true&&!deletion(d.get('status'));
 async function identity(request){
  const uid=inputId(recentIdentity(request,clock),'account'),record=await auth.getUser(uid);
  if(record.uid!==uid||record.disabled||record.emailVerified!==true||request.auth.token.email_verified!==true||
     (record.tokensValidAfterTime&&request.auth.token.auth_time<Math.floor(Date.parse(record.tokensValidAfterTime)/1000)))throw denied();
  return uid;
 }
 async function requireLiveOwner(ownerUid){
  let record;
  try{record=await auth.getUser(ownerUid);}catch(e){if(e?.code==='auth/user-not-found')throw denied();throw e;}
  if(record.uid!==ownerUid||record.disabled===true||record.emailVerified!==true)throw denied();
 }
 function access(f,r,d,l,h,uid,id,write=false,cleanup=false){
  if(!cleanup&&f.get('limbaVehiclePassEnabled')!==true)throw conflict();
  const row=l.data(),key=passKey(id,row);
  if((!cleanup&&(!canAct(r,d)||h.exists))||!key||row.category!=='vehicles'||row.isDemo===true||row.isPreview===true||(!['active','paused','sold'].includes(row.status))||(row.uid!==uid&&(write||row.status!=='active')))throw denied();
  return {row,key,owner:row.uid===uid};
 }
 function event(tx,id,row,actor,action,now){tx.create(audit.doc(),{entryId:id,uid:row.uid,listingId:row.listingId,actorUid:actor,action,createdAt:stamp(now),purgeAt:stamp(now+90*DAY)});}
 function currentEntry(row,id,key,listingId,now,cleanup=false){return row?.id===id&&row.passKey===key&&row.listingId===listingId&&(cleanup||ms(row.purgeAt)>now);}
 function allowed(data,keys){if(Object.keys(data).some(k=>!keys.includes(k)))throw invalid();}
 async function action(request){
  const data=inputObject(request.data),op=data.action,uid=await identity(request),id=inputId(data.listingId,'listing');
  if(!['list','add','remove','share','unshare','read'].includes(op))throw invalid();
  const refs=[flag,restriction(uid),del(uid),listing(id),hold(id)];
  const cleanup=['remove','unshare'].includes(op);
  const initial=await db.getAll(...refs);const base=access(...initial,uid,id,['add','remove','share','unshare'].includes(op),cleanup);
  if(op==='list'){
   allowed(data,['action','listingId','acceptMultiPage']);
   if(data.acceptMultiPage!=null&&data.acceptMultiPage!==true)throw invalid();
   if(!base.owner)await requireLiveOwner(base.row.uid);
   const result=await db.runTransaction(async tx=>{
    const a=await tx.getAll(...refs,quota(db,uid,'vehiclePassList')),ctx=access(...a.slice(0,5),uid,id);
    if(ctx.key!==base.key)throw conflict();
    const [or,od]=await tx.getAll(restriction(ctx.row.uid),del(ctx.row.uid));if(!canAct(or,od))throw denied();
    const docs=(await tx.get(db.collection('vehiclePassEntries').where('passKey','==',ctx.key).limit(12))).docs;
    const now=clock(),items=[];
    for(const doc of docs){
     const row=doc.data();if(!currentEntry(row,doc.id,ctx.key,id,now)||row.uid!==ctx.row.uid)continue;
     const [g,e]=await tx.getAll(grant(doc.id),evidence(doc.id));
     const shared=grantValid(g.data(),row,uid,now)&&evidenceValid(e.data(),row,now);
     if(!ctx.owner&&row.public!==true&&!shared)continue;
     const item=summary(row,now);if(!evidenceValid(e.data(),row,now))item.status='seller_claim';
     const pageAccess=e.get('formatVersion')!==2||(data.acceptMultiPage===true&&a[0].get('limbaVehiclePdfEnabled')===true);
     items.push({...item,canRead:pageAccess&&(ctx.owner||shared)&&item.status==='document_filed',...(ctx.owner?{...(a[0].get('limbaVehicleDocumentReviewEnabled')===true?{documentReview:reviewStatus(row,e.data(),now)}:{}),notes:row.notes,vin:row.vin,public:row.public,recipientUid:typeof g.get('recipientUid')==='string'&&grantValid(g.data(),row,g.get('recipientUid'),now)&&evidenceValid(e.data(),row,now)?g.get('recipientUid'):null}: {})});
    }
    consumeQuota(tx,a[5],now,'vehiclePassList',60,300);
    return {owner:ctx.owner,entries:items.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id))};
   });return result;
  }
  if(op==='add'){
   allowed(data,['action','listingId','kind','date','mileage','notes','vin','public','base64','consent']);
   const values=fields(data,clock()),entryId=randomUUID();
   if(data.base64!=null&&data.consent!==true)throw invalid();
   const pdf=isPdf(data.base64);let clean=null,packed=null;
   if(pdf){
    // Explicit server-side provider + flag required, even if client submits PDF.
    if(typeof rasterizePdf!=='function'||initial[0].get('limbaVehiclePdfEnabled')!==true)throw new HttpsError('invalid-argument','PDF evidence is not enabled.',{reason:'pdf-review-unsupported'});
    const qref=quota(db,uid,'vehiclePdfIntake');
    await db.runTransaction(async tx=>{
     const a=await tx.getAll(...refs,qref),ctx=access(...a.slice(0,5),uid,id,true);
     if(ctx.key!==base.key||a[0].get('limbaVehiclePdfEnabled')!==true)throw conflict();
     consumeQuota(tx,a[5],clock(),'vehiclePdfIntake',2,6);
    });
    packed=await prepareVehiclePdf(data.base64,rasterizePdf);
   }else if(data.base64!=null)clean=await validateEvidence(data.base64);
   try{await identity(request);return await db.runTransaction(async tx=>{
    const a=await tx.getAll(...refs,quota(db,uid,'vehiclePassWrite')),ctx=access(...a.slice(0,5),uid,id,true),now=clock();
    if(ctx.key!==base.key||pdf&&a[0].get('limbaVehiclePdfEnabled')!==true)throw conflict();
    const docs=(await tx.get(db.collection('vehiclePassEntries').where('passKey','==',ctx.key).limit(12))).docs;
    if(docs.length>=12)throw new HttpsError('resource-exhausted','Vehicle pass entry limit reached.');
    consumeQuota(tx,a[5],now,'vehiclePassWrite',12,40);
    const row={id:entryId,uid,listingId:id,passKey:ctx.key,...values,createdAt:stamp(now),purgeAt:stamp(now+180*DAY),evidenceExpiresAt:clean||packed?stamp(now+30*DAY):null};
    tx.create(entry(entryId),row);
    if(clean||packed)tx.create(evidence(entryId),{uid,listingId:id,entryId,passKey:ctx.key,...(packed||{bytes:clean}),expiresAt:row.evidenceExpiresAt});
    event(tx,entryId,row,uid,'added',now);return {ok:true,id:entryId};
   });}finally{clean?.fill(0);for(const page of packed?.pages||[])page.fill(0);}
  }
  const entryId=inputId(data.entryId,'entry');
  allowed(data,op==='share'?['action','listingId','entryId','recipientUid','consent']:op==='read'?['action','listingId','entryId','acceptMultiPage']:['action','listingId','entryId']);
  if(op==='read'&&data.acceptMultiPage!=null&&data.acceptMultiPage!==true)throw invalid();
  let recipient;
  if(op==='share'){
   recipient=inputId(data.recipientUid,'recipient');
   if(recipient===uid||data.consent!==true)throw invalid();
   const record=await auth.getUser(recipient);if(record.uid!==recipient||record.disabled||record.emailVerified!==true)throw denied();
  }
  if(op==='read'&&!base.owner)await requireLiveOwner(base.row.uid);
  if(op==='share')await identity(request);
  const result=await db.runTransaction(async tx=>{
   const a=await tx.getAll(...refs,entry(entryId),evidence(entryId),grant(entryId),quota(db,uid,'vehiclePassWrite'));
   const ctx=access(...a.slice(0,5),uid,id,op!=='read',cleanup),row=a[5].data(),proof=a[6].data(),g=a[7].data(),now=clock();
   if(ctx.key!==base.key||!currentEntry(row,entryId,ctx.key,id,now,cleanup)||row.uid!==ctx.row.uid)throw denied();
   const [or,od,...recipientState]=await tx.getAll(restriction(row.uid),del(row.uid),...(recipient?[restriction(recipient),del(recipient)]:[]));
   if(!cleanup&&(!canAct(or,od)||recipient&&!canAct(...recipientState)))throw denied();
   if(op==='read'&&(!evidenceValid(proof,row,now)||(!ctx.owner&&!grantValid(g,row,uid,now))||
      proof.formatVersion===2&&(a[0].get('limbaVehiclePdfEnabled')!==true||data.acceptMultiPage!==true)))throw denied();
   if(op==='share'&&(!evidenceValid(proof,row,now)||ctx.row.status!=='active'||proof.formatVersion===2&&a[0].get('limbaVehiclePdfEnabled')!==true))throw conflict();
   if(!cleanup)consumeQuota(tx,a[8],now,'vehiclePassWrite',12,40);
   if(op==='remove'){tx.delete(entry(entryId));tx.delete(evidence(entryId));tx.delete(grant(entryId));}
   if(op==='unshare')tx.delete(grant(entryId));
   if(op==='share')tx.set(grant(entryId),{entryId,ownerUid:uid,recipientUid:recipient,listingId:id,passKey:ctx.key,expiresAt:stamp(Math.min(now+DAY,ms(proof.expiresAt)))});
   event(tx,entryId,row,uid,op,now);
   return {ok:true};
  });
  if(op!=='read')return result;
  await identity(request);
  if(!base.owner)await requireLiveOwner(base.row.uid);
  return db.runTransaction(async tx=>{
   const latest=await tx.getAll(...refs,entry(entryId),evidence(entryId),grant(entryId));
   const ctx=access(...latest.slice(0,5),uid,id),row=latest[5].data(),proof=latest[6].data(),g=latest[7].data(),now=clock();
   if(ctx.key!==base.key||!currentEntry(row,entryId,ctx.key,id,now)||row.uid!==ctx.row.uid||!evidenceValid(proof,row,now)||(!ctx.owner&&!grantValid(g,row,uid,now)))throw denied();
   const [or,od]=await tx.getAll(restriction(row.uid),del(row.uid));if(!canAct(or,od))throw denied();
   if(proof.formatVersion===2&&(latest[0].get('limbaVehiclePdfEnabled')!==true||data.acceptMultiPage!==true))throw denied();
   const payload=evidenceResponse(proof,data.acceptMultiPage===true);if(!payload)throw denied();return payload;
  });
 }
 async function deleted(event){
  const id=event.params.listingId,key=passKey(id,event.data?.data());if(!key)return;
  const docs=(await db.collection('vehiclePassEntries').where('passKey','==',key).limit(12).get()).docs;
  for(const doc of docs)await db.runTransaction(async tx=>{
   const [live,e]=await tx.getAll(listing(id),doc.ref);
   if(passKey(id,live.data())===key||e.get('passKey')!==key)return;
   tx.delete(doc.ref);tx.delete(evidence(doc.id));tx.delete(grant(doc.id));
  });
 }
 return {action,deleted};
}
module.exports={vehiclePassHandlers,fields};
