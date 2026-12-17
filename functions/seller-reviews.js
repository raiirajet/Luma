// Server-only communication reviews. No purchase verification is inferred from chat.
const {FieldValue,FieldPath}=require('firebase-admin/firestore');
const {HttpsError}=require('firebase-functions/v2/https');
const {inputId,inputText,inputObject,stableId,verifiedUid}=require('./model');
const {recentIdentity}=require('./privacy-moderation');
const {quota,consumeQuota}=require('./marketplace-security');
const {publicSearchListing}=require('./listing-search');
const denied=()=>new HttpsError('permission-denied','Review unavailable.');
const conflict=()=>new HttpsError('failed-precondition','Review changed or unavailable.');
const invalid=()=>new HttpsError('invalid-argument','Invalid review request.');
const stamp=()=>FieldValue.serverTimestamp();
const validUid=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const blocked=(r,d)=>r.get('active')===true||['approved','processing','completed'].includes(d.get('status'));
const history=(row,action,actor,reason)=>[...(Array.isArray(row.history)?row.history:[]),{action,actor,at:Date.now(),...(reason?{reason}:{})}];
const appealView=row=>row.appeal?{state:row.appeal.state,reason:row.appeal.reason,decisionReason:row.appeal.decisionReason??null}:null;
const hideEvent=row=>[...(row.history??[])].reverse().find(x=>['review_hidden','reported_review_hidden','review_withdrawn'].includes(x.action));
const canAppeal=row=>row?.state==='hidden'&&!row.appeal&&['review_hidden','reported_review_hidden'].includes(hideEvent(row)?.action)&&validUid(hideEvent(row)?.actor)&&![row.buyerUid,row.sellerUid].includes(hideEvent(row).actor);
const replyHideEvent=row=>[...(row.history??[])].reverse().find(x=>x.action==='reply_hidden');
const canAppealReply=row=>row?.state==='published'&&row.replyState==='hidden'&&!row.replyAppeal&&validUid(replyHideEvent(row)?.actor)&&![row.buyerUid,row.sellerUid].includes(replyHideEvent(row).actor);
const safeHistory=row=>(row.history??[]).map(x=>({action:x.action,at:x.at,reason:x.reason??null}));
const publicRow=(id,row)=>({id,kind:'communication',rating:row.rating,text:row.text,reply:row.replyState==='published'?row.reply:null,createdAt:row.createdAt??null});
const ownRow=(id,row)=>({...publicRow(id,row),state:row.state,reply:row.reply??null,replyState:row.replyState??null,revision:row.revision,history:safeHistory(row)});
// Counterparties never receive unmoderated or hidden text authored by the other party.
function participantRow(id,row,uid){
 if(uid===row.sellerUid){if(row.state!=='published')return null;return {...ownRow(id,row),history:[]};}
 if(uid!==row.buyerUid)return null;
 return {...ownRow(id,row),reply:row.state==='published'&&row.replyState==='published'?row.reply:null,replyState:row.replyState==='published'&&row.state==='published'?'published':null,history:safeHistory(row).filter(x=>!x.action.startsWith('reply_'))};
}
function sellerReviewHandlers(db,auth){
 const flag=db.doc('marketplaceRelease/v1_9'),reviews=db.collection('sellerReviews'),reports=db.collection('sellerReviewReports');
 const restriction=uid=>db.doc('accountRestrictions/'+uid),deletion=uid=>db.doc('privacyDeletionRequests/'+uid);
 const requireOpen=f=>{if(f.get('limbaSellerReviewsEnabled')!==true)throw conflict();};
 async function identity(request,moderator=false,write=false){
  const uid=verifiedUid(request);if(!validUid(uid))throw denied();
  if(write||moderator)recentIdentity(request);
  const record=await auth.getUser(uid);
  if(record.disabled||!record.emailVerified||record.tokensValidAfterTime&&(!Number.isFinite(request.auth.token.auth_time)||request.auth.token.auth_time<Math.floor(Date.parse(record.tokensValidAfterTime)/1000)))throw denied();
  if(moderator&&(record.customClaims?.limbaModerator!==true||request.auth.token.limbaModerator!==true))throw denied();
  return uid;
 }
 async function gate(tx,uid){const [f,r,d]=await tx.getAll(flag,restriction(uid),deletion(uid));requireOpen(f);if(blocked(r,d))throw denied();}
 async function allowed(tx,uid){if(!validUid(uid))return false;const [r,d]=await tx.getAll(restriction(uid),deletion(uid));return !blocked(r,d);}
 async function notDeleting(tx,uid){if(!validUid(uid))return false;return !['approved','processing','completed'].includes((await tx.get(deletion(uid))).get('status'));}
 async function threadContext(tx,uid,threadId){
  const ref=db.doc('chatThreads/'+threadId),s=await tx.get(ref),row=s.data();
  if(!row||!validUid(row.buyerUid)||!validUid(row.sellerUid)||row.buyerUid===row.sellerUid||!Array.isArray(row.participants)||row.participants.length!==2||!row.participants.includes(row.buyerUid)||!row.participants.includes(row.sellerUid)||!row.participants.includes(uid)||!validUid(row.listingId)||stableId(row.listingId,row.buyerUid,row.sellerUid)!==threadId)throw denied();
  return {ref,row,key:stableId('seller-review-v1',row.buyerUid,row.sellerUid)};
 }
 async function interaction(tx,ctx){
  if(!await allowed(tx,ctx.row.sellerUid)||!await allowed(tx,ctx.row.buyerUid))return false;
  const listing=(await tx.get(db.doc('listings/'+ctx.row.listingId))).data();
  if(!listing||listing.uid!==ctx.row.sellerUid||listing.category!=='vehicles'||listing.isDemo||listing.isPreview||!['active','paused','sold'].includes(listing.status))return false;
  const hold=await tx.get(db.doc('listingModeration/'+ctx.row.listingId));if(hold.exists)return false;
  // Trusted messages are written by the server only. Legacy unsequenced chats are not proof.
  for(const sender of [ctx.row.buyerUid,ctx.row.sellerUid]){
   const sample=await tx.get(ctx.ref.collection('messages').where('senderUid','==',sender).limit(20));
   if(!sample.docs.some(d=>d.get('senderUid')===sender&&Number.isSafeInteger(d.get('sequence'))&&d.get('sequence')>0&&typeof d.get('createdAt')?.toMillis==='function'))return false;
  }
  return true;
 }
 const shape={chat:['threadId'],submit:['threadId','rating','text'],reply:['reviewId','revision','text'],withdraw:['reviewId','revision'],appeal:['reviewId','revision','reason'],decideAppeal:['reviewId','revision','decision','reason'],appealReply:['reviewId','revision','reason'],decideReplyAppeal:['reviewId','revision','decision','reason'],list:['listingId','cursor'],report:['reviewId','reason'],queue:['queue','cursor'],moderate:['reviewId','revision','decision','reason'],resolve:['reportId','revision','decision','reason']};
 async function action(request){
  const data=inputObject(request.data),op=data.action;
  if(!Object.hasOwn(shape,op)||Object.keys(data).some(k=>k!=='action'&&!shape[op].includes(k)))throw invalid();
  const admin=['queue','moderate','resolve','decideAppeal','decideReplyAppeal'].includes(op),write=['submit','reply','withdraw','appeal','appealReply','report','moderate','resolve','decideAppeal','decideReplyAppeal'].includes(op),uid=await identity(request,admin,write);
  const cursor=data.cursor==null?null:inputId(data.cursor,'cursor');
  return db.runTransaction(async tx=>{
   await gate(tx,uid);
   const q=await tx.get(quota(db,uid,write?'sellerReviewWrite':'sellerReviewRead'));
   const finish=(value)=>{consumeQuota(tx,q,Date.now(),write?'sellerReviewWrite':'sellerReviewRead',write?12:40,write?30:120);return value;};
   if(op==='chat'||op==='submit'){
    const ctx=await threadContext(tx,uid,inputId(data.threadId,'thread')),ref=reviews.doc(ctx.key),old=await tx.get(ref),row=old.data();
    if(row&&(row.buyerUid!==ctx.row.buyerUid||row.sellerUid!==ctx.row.sellerUid))throw denied();
    if(!await notDeleting(tx,ctx.row.buyerUid)||!await notDeleting(tx,ctx.row.sellerUid))throw denied();
    const eligible=uid===ctx.row.buyerUid&&!old.exists&&await interaction(tx,ctx);
    if(op==='chat')return finish({canSubmit:eligible,canReply:uid===ctx.row.sellerUid&&row?.state==='published'&&!row.replyState,canWithdraw:uid===ctx.row.buyerUid&&['pending','published'].includes(row?.state),canAppeal:uid===ctx.row.buyerUid&&canAppeal(row),appeal:uid===ctx.row.buyerUid&&row?appealView(row):null,canAppealReply:uid===ctx.row.sellerUid&&canAppealReply(row),replyAppeal:uid===ctx.row.sellerUid&&row?.replyAppeal?appealView({appeal:row.replyAppeal}):null,review:row?participantRow(ref.id,row,uid):null});
    if(!eligible)throw conflict();
    if(!Number.isInteger(data.rating)||data.rating<1||data.rating>5)throw invalid();
    const text=inputText(data.text,500,'review');
    tx.create(ref,{buyerUid:uid,sellerUid:ctx.row.sellerUid,threadId:ctx.ref.id,kind:'communication',rating:data.rating,text,state:'pending',revision:1,createdAt:stamp(),updatedAt:stamp(),history:history({},'submitted',uid)});
    return finish({id:ref.id,state:'pending'});
   }
   if(op==='list'){
    const id=inputId(data.listingId,'listing'),ref=db.doc('listings/'+id),listing=(await tx.get(ref)).data();
    if(!publicSearchListing(id,listing)||!await allowed(tx,listing.uid)||(await tx.get(db.doc('listingModeration/'+id))).exists)throw denied();
    let query=reviews.where('sellerUid','==',listing.uid).where('state','==','published').orderBy(FieldPath.documentId()).limit(11);if(cursor)query=query.startAfter(cursor);
    const docs=(await tx.get(query)).docs,items=[];
    for(const d of docs.slice(0,10)){const row=d.data();if(row.state==='published'&&row.kind==='communication'&&validUid(row.buyerUid)&&await allowed(tx,row.buyerUid))items.push(publicRow(d.id,row));}
    return finish({items,next:docs.length>10?docs[9].id:null});
   }
   if(op==='queue'){
    if(!['reviews','reports'].includes(data.queue))throw invalid();
    let query=(data.queue==='reviews'?reviews:reports).orderBy(FieldPath.documentId()).limit(6);if(cursor)query=query.startAfter(cursor);
    const docs=(await tx.get(query)).docs,items=[];
    for(const d of docs.slice(0,5)){
     const row=d.data();
     if(data.queue==='reviews'){if(row.buyerUid!==uid&&row.sellerUid!==uid&&await notDeleting(tx,row.buyerUid)&&await notDeleting(tx,row.sellerUid))items.push({...ownRow(d.id,row),appeal:appealView(row),replyAppeal:row.replyAppeal?appealView({appeal:row.replyAppeal}):null,canDecideReplyAppeal:row.replyAppeal?.state==='pending'&&row.state==='published'&&row.replyState==='hidden'&&validUid(replyHideEvent(row)?.actor)&&replyHideEvent(row).actor!==uid&&!(await tx.get(reports.doc(stableId('seller-review-report-v1',d.id,uid)))).exists,canDecideAppeal:row.appeal?.state==='pending'&&row.state==='hidden'&&hideEvent(row)?.actor!==uid&&!(await tx.get(reports.doc(stableId('seller-review-report-v1',d.id,uid)))).exists});}
     else if(row.reporterUid!==uid&&row.buyerUid!==uid&&row.sellerUid!==uid){
      const review=await tx.get(reviews.doc(inputId(row.reviewId,'review')));if(review.exists&&review.get('buyerUid')===row.buyerUid&&review.get('sellerUid')===row.sellerUid&&await notDeleting(tx,row.buyerUid)&&await notDeleting(tx,row.sellerUid)&&await notDeleting(tx,row.reporterUid))items.push({id:d.id,state:row.state,reason:row.reason,review:ownRow(review.id,review.data())});
     }
    }
    return finish({items,next:docs.length>5?docs[4].id:null});
   }
   let reportRef,reportRow,reviewId;
   if(op==='resolve'){
    reportRef=reports.doc(inputId(data.reportId,'report'));reportRow=(await tx.get(reportRef)).data();
    if(!reportRow||reportRow.state!=='pending'||reportRow.reporterUid===uid)throw denied();reviewId=inputId(reportRow.reviewId,'review');
   }else reviewId=inputId(data.reviewId,'review');
   const ref=reviews.doc(reviewId),row=(await tx.get(ref)).data();
   if(!row||row.kind!=='communication'||!validUid(row.buyerUid)||!validUid(row.sellerUid)||row.buyerUid===row.sellerUid||!await notDeleting(tx,row.buyerUid)||!await notDeleting(tx,row.sellerUid))throw denied();
   if(reportRow&&(reportRow.buyerUid!==row.buyerUid||reportRow.sellerUid!==row.sellerUid||!await notDeleting(tx,reportRow.reporterUid)))throw denied();
   if(op==='report'){
    if(row.state!=='published'||uid===row.buyerUid||!await allowed(tx,row.sellerUid)||!await allowed(tx,row.buyerUid))throw denied();
    const report=reports.doc(stableId('seller-review-report-v1',reviewId,uid)),old=await tx.get(report);
    if(old.exists)return finish({reported:true});
    tx.create(report,{reviewId,buyerUid:row.buyerUid,sellerUid:row.sellerUid,reporterUid:uid,reason:inputText(data.reason,500,'reason'),state:'pending',createdAt:stamp()});
    return finish({reported:true});
   }
   if(!Number.isSafeInteger(data.revision)||data.revision!==row.revision)throw conflict();
   if(op==='appeal'){
    if(uid!==row.buyerUid)throw denied();
    if(!canAppeal(row))throw conflict();
    const reason=inputText(data.reason,500,'appeal reason');
    tx.update(ref,{appeal:{state:'pending',reason},revision:row.revision+1,updatedAt:stamp(),history:history(row,'review_appealed',uid)});
    return finish({state:'pending'});
   }
   if(op==='appealReply'){
    if(uid!==row.sellerUid)throw denied();
    if(!canAppealReply(row))throw conflict();
    const reason=inputText(data.reason,500,'appeal reason');
    tx.update(ref,{replyAppeal:{state:'pending',reason},revision:row.revision+1,updatedAt:stamp(),history:history(row,'reply_appealed',uid)});
    return finish({state:'pending'});
   }
   if(op==='withdraw'){
    if(uid!==row.buyerUid)throw denied();
    if(!['pending','published'].includes(row.state))throw conflict();
    tx.update(ref,{state:'hidden',revision:row.revision+1,updatedAt:stamp(),history:history(row,'review_withdrawn',uid)});
    return finish({state:'hidden'});
   }
   if(op==='reply'){
    if(uid!==row.sellerUid||row.state!=='published'||row.replyState||!await allowed(tx,row.buyerUid))throw denied();
    tx.update(ref,{reply:inputText(data.text,500,'reply'),replyState:'pending',revision:row.revision+1,updatedAt:stamp(),history:history(row,'reply_submitted',uid)});
    return finish({state:'pending'});
   }
   if(uid===row.buyerUid||uid===row.sellerUid)throw denied();
   const reason=inputText(data.reason,500,'decision reason'),decision=data.decision;
   if(op==='decideAppeal'){
    const prior=hideEvent(row);
    if(row.state!=='hidden'||row.appeal?.state!=='pending'||!['review_hidden','reported_review_hidden'].includes(prior?.action)||!validUid(prior.actor))throw conflict();
    if(prior.actor===uid||(await tx.get(reports.doc(stableId('seller-review-report-v1',reviewId,uid)))).exists)throw denied();
    if(!['publish','hide'].includes(decision))throw invalid();
    if(decision==='publish'&&(!await allowed(tx,row.buyerUid)||!await allowed(tx,row.sellerUid)))throw denied();
    tx.update(ref,{state:decision==='publish'?'published':'hidden',appeal:{...row.appeal,state:decision==='publish'?'approved':'rejected',decisionReason:reason},revision:row.revision+1,updatedAt:stamp(),history:history(row,decision==='publish'?'review_appeal_approved':'review_appeal_rejected',uid)});
    return finish({updated:true});
   }
   if(op==='decideReplyAppeal'){
    const prior=replyHideEvent(row);
    if(row.state!=='published'||row.replyState!=='hidden'||row.replyAppeal?.state!=='pending'||!validUid(prior?.actor)||[row.buyerUid,row.sellerUid].includes(prior.actor))throw conflict();
    if(prior.actor===uid||(await tx.get(reports.doc(stableId('seller-review-report-v1',reviewId,uid)))).exists)throw denied();
    if(!['publishReply','hideReply'].includes(decision))throw invalid();
    if(decision==='publishReply'&&(!await allowed(tx,row.buyerUid)||!await allowed(tx,row.sellerUid)))throw denied();
    tx.update(ref,{replyState:decision==='publishReply'?'published':'hidden',replyAppeal:{...row.replyAppeal,state:decision==='publishReply'?'approved':'rejected',decisionReason:reason},revision:row.revision+1,updatedAt:stamp(),history:history(row,decision==='publishReply'?'reply_appeal_approved':'reply_appeal_rejected',uid)});
    return finish({updated:true});
   }
   if(op==='moderate'){
    let change,event;
    if(row.state==='pending'&&['publish','hide'].includes(decision)){change={state:decision==='publish'?'published':'hidden'};event='review_'+change.state;}
    else if(row.state==='published'&&row.replyState==='pending'&&['publishReply','hideReply'].includes(decision)){change={replyState:decision==='publishReply'?'published':'hidden'};event='reply_'+change.replyState;}
    else throw conflict();
    if(decision.startsWith('publish')&&(!await allowed(tx,row.buyerUid)||!await allowed(tx,row.sellerUid)))throw denied();
    tx.update(ref,{...change,revision:row.revision+1,updatedAt:stamp(),history:history(row,event,uid,reason)});
    return finish({updated:true});
   }
   if(op==='resolve'){
    if(!['dismiss','hide'].includes(decision))throw invalid();
    if(decision==='hide'&&row.state==='published')tx.update(ref,{state:'hidden',revision:row.revision+1,updatedAt:stamp(),history:history(row,'reported_review_hidden',uid,reason)});
    tx.update(reportRef,{state:decision==='hide'?'upheld':'dismissed',decisionReason:reason,reviewerUid:uid,reviewedAt:stamp()});
    return finish({updated:true});
   }
   throw invalid();
  });
 }
 return {action};
}
module.exports={sellerReviewHandlers,safeHistory};
