/* Phase 2: privileged, server-only privacy and moderation operations.
 * No deletion is performed by this module; verified requests enter a human-reviewed queue.
 */
const { randomUUID } = require('node:crypto');
const { FieldPath, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { HttpsError } = require('firebase-functions/v2/https');
const { activeDealerPackage } = require('./dealer-packages');
const { KINDS,caseKey,exportCase }=require('./trust-case-model');
const { exportEntry,exportEvidence,evidenceValid }=require('./vehicle-pass-model');
const { inputId, inputText, stableId, verifiedUid } = require('./model');
const PAGE = 5;
const appealGeneration=row=>Number.isInteger(row?.updatedAt?.seconds)&&Number.isInteger(row?.updatedAt?.nanoseconds)?String(row.updatedAt.seconds)+':'+String(row.updatedAt.nanoseconds):null;
const appealOpen=(row,t=Date.now())=>row&&['pending','in_review'].includes(row.status)&&row.purgeAt?.toMillis?.()>t;
const appealPublic=row=>row&&row.purgeAt?.toMillis?.()>Date.now()?{status:row.status,reason:row.reason,decisionReason:row.decisionReason??null,createdAt:row.createdAt??null,updatedAt:row.updatedAt??null}:null;
const RECENT_SECONDS = 600;
const ownPaths = Object.freeze({ preferences: 'data', favorites: 'favorites', drafts: 'listingDrafts', alerts: 'searchAlerts', notifications: 'notifications' });
const rootQueries = Object.freeze({ listings: ['listings', 'uid'], listingReports: ['reports', 'reporterUid'], chatReports: ['chatReports', 'reporterUid'], threads: ['chatThreads', 'participants'] });
const adminQueues = Object.freeze({ deletion: 'privacyDeletionRequests', listingReports: 'reports', chatReports: 'chatReports' });
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const now = () => FieldValue.serverTimestamp();
function caseId(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,512}$/.test(value)) throw new HttpsError('invalid-argument', 'Invalid record ID.');
  return value;
}

function recentIdentity(request, clock = Date.now) {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
  const seconds = request.auth.token?.auth_time;
  const age = Math.floor(clock() / 1000) - seconds;
  if (!Number.isInteger(seconds) || !Number.isFinite(age) || age < -30 || age > RECENT_SECONDS) {
    throw new HttpsError('failed-precondition', 'Sign out and sign in again.', { reason: 'recent-login-required' });
  }
  return uid;
}
// Only progress metadata, never reservation hashes, token URLs or binary data.
function sanitizeUploadGrant(row) {
  const count=Number.isInteger(row.count)&&row.count>=1&&row.count<=6?row.count:0;
  const uploadedSlots=Object.keys(row.photos||{}).filter(key=>/^[0-5]$/.test(key)).map(Number).filter(n=>n<count).sort((a,b)=>a-b);
  const chunkProgress=Array.from({length:count},(_,slot)=>{
    const total=Array.isArray(row.chunkManifest?.[slot]?.hashes)?Math.min(10,row.chunkManifest[slot].hashes.length):0;
    const acknowledged=Array.isArray(row.chunks?.[slot])?new Set(row.chunks[slot].filter(i=>Number.isInteger(i)&&i>=0&&i<total)).size:0;
    return {slot,total,acknowledged};
  }).filter(row=>row.total>0);
  return {photoCount:count,uploadedSlots,chunkProgress,used:row.used===true,expiresAt:row.expiresAt instanceof Timestamp?row.expiresAt:null,cleanupAt:row.cleanupAt instanceof Timestamp?row.cleanupAt:null,binaryIncluded:false};
}
function sanitizeReplacementJob(row) {
  return {listingId:typeof row.listingId==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(row.listingId)?row.listingId:null,
    state:['pending','committed','expired'].includes(row.state)?row.state:null,
    cleanupAt:row.cleanupAt instanceof Timestamp?row.cleanupAt:null,binaryIncluded:false};
}
function sanitizeThread(row) {
  // Shared message text and the counterparty's UID are not included in this export.
  return { listingId: row.listingId ?? null, listingTitle: row.listingTitle ?? null,
    createdAt: row.createdAt ?? null, updatedAt: row.updatedAt ?? null };
}
function privacyModerationHandlers(db, auth) {
  async function identity(request) {
    const uid = recentIdentity(request);
    const record = await auth.getUser(uid);
    if (record.disabled || (record.tokensValidAfterTime &&
        request.auth.token.auth_time < Math.floor(Date.parse(record.tokensValidAfterTime) / 1000))) {
      throw new HttpsError('permission-denied', 'Session no longer valid.');
    }
    return { uid, record };
  }
  async function admin(request, role) {
    const { uid, record } = await identity(request);
    if (!record.emailVerified || record.customClaims?.[role] !== true || request.auth.token[role] !== true ||
        (await db.doc(`accountRestrictions/${uid}`).get()).get('active') === true) {
      throw new HttpsError('permission-denied', 'Not authorized.');
    }
    return uid;
  }
  async function assertAdminNotRestricted(tx, uid) {
    if ((await tx.get(db.doc(`accountRestrictions/${uid}`))).get('active') === true) {
      throw new HttpsError('permission-denied', 'Not authorized.');
    }
  }
  async function accountGuard(request, handler) {
    const uid = request.auth?.uid;
    if (uid && (await db.doc(`accountRestrictions/${uid}`).get()).get('active') === true) {
      throw new HttpsError('permission-denied', 'Account actions are restricted.');
    }
    return handler(request);
  }
  async function page(query, cursor, transform = row => row) {
    let q = query.orderBy(FieldPath.documentId()).limit(PAGE + 1);
    if (cursor != null) q = q.startAfter(caseId(cursor));
    const rows = (await q.get()).docs;
    return { items: rows.slice(0, PAGE).map(doc => ({ id: doc.id, data: transform(doc.data()) })),
      next: rows.length > PAGE ? rows[PAGE - 1].id : null };
  }
  async function exportPersonalData(request) {
    const session=await identity(request);
    const result=await readExport(request,session);
    // Every scope checks the live account again before returning private data.
    await identity(request);
    return result;
  }
  async function readExport(request,{uid,record}) {
    const { scope, cursor, threadId } = request.data ?? {};
    if (scope === 'account') {
      const docs = await db.getAll(db.doc(`dealerApplications/${uid}`), db.doc(`dealerProfiles/${uid}`), db.doc(`privacyDeletionRequests/${uid}`), db.doc(`accountRestrictions/${uid}`), db.doc(`dealerMedia/${uid}`), db.doc(`dealerPackageAssignments/${uid}`),db.doc(`accountAppeals/${uid}`));
      const application = docs[0].data();
      const deletion = docs[2].data();
      const trust=await db.getAll(...KINDS.flatMap(kind=>[db.doc('trustCases/'+caseKey(uid,kind)),db.doc('trustEvidence/'+caseKey(uid,kind))]));
      const trustCases=KINDS.map((_,i)=>exportCase(trust[i*2].data(),trust[i*2+1].data(),uid)).filter(Boolean);
      return { items: [{ id: uid, data: { email: record.email ?? null, emailVerified: record.emailVerified,
        createdAt: record.metadata?.creationTime ?? null, lastSignInAt: record.metadata?.lastSignInTime ?? null,
        dealerApplication: application ? { companyName: application.companyName, email: application.email, status: application.status, createdAt: application.createdAt, updatedAt: application.updatedAt } : null,
        dealerProfile: docs[1].data() ?? null, dealerMedia: docs[4].data() ?? null, dealerPackage: docs[5].data() ? {packageId:docs[5].get('packageId'),expiresAt:docs[5].get('expiresAt')} : null, deletionRequest: deletion ? { status: deletion.status, createdAt: deletion.createdAt, updatedAt: deletion.updatedAt } : null,
        restricted: docs[3].get('active') === true, accountAppeal:appealPublic(docs[6].data()), trustCases } }], next: null };
    }
    if (typeof scope === 'string' && has(ownPaths, scope)) {
      return page(db.collection(`users/${uid}/${ownPaths[scope]}`), cursor);
    }
    if (typeof scope === 'string' && has(rootQueries, scope)) {
      const [collection, field] = rootQueries[scope];
      return page(db.collection(collection).where(field, scope === 'threads' ? 'array-contains' : '==', uid), cursor,
        scope === 'threads' ? sanitizeThread : (scope.endsWith('Reports') ? row => ({listingId:row.listingId ?? null,threadId:row.threadId ?? null,reason:row.reason,createdAt:row.createdAt,reviewStatus:row.reviewStatus ?? null}) : undefined));
    }
    if(['sellerReviewsWritten','sellerReviewsReceived'].includes(scope)){
      const written=scope==='sellerReviewsWritten';
      return page(db.collection('sellerReviews').where(written?'buyerUid':'sellerUid','==',uid),cursor,row=>{
        const visible=row.state==='published';
        return {kind:row.kind,rating:written||visible?row.rating:null,text:written||visible?row.text:null,state:row.state,reply:!written||visible&&row.replyState==='published'?row.reply??null:null,replyState:!written||visible&&row.replyState==='published'?row.replyState??null:null,createdAt:row.createdAt??null,appeal:written&&row.appeal?{state:row.appeal.state,reason:row.appeal.reason,decisionReason:row.appeal.decisionReason??null}:null,replyAppeal:!written&&row.replyAppeal?{state:row.replyAppeal.state,reason:row.replyAppeal.reason,decisionReason:row.replyAppeal.decisionReason??null}:null,history:(row.history??[]).filter(x=>written?!x.action.startsWith('reply_'):x.action.startsWith('reply_')).map(x=>({action:x.action,at:x.at,reason:x.reason??null}))};
      });
    }
    if(scope==='sellerReviewReports')return page(db.collection('sellerReviewReports').where('reporterUid','==',uid),cursor,row=>({reviewId:row.reviewId,reason:row.reason,state:row.state,decisionReason:row.decisionReason??null,createdAt:row.createdAt??null}));
    if(scope==='vehiclePassEntries')return page(db.collection('vehiclePassEntries').where('uid','==',uid),cursor,exportEntry);
    if(scope==='vehiclePassEvidence'){
      // Export belongs to the evidence author, not to a current sharing recipient.
      // Never let inconsistent/orphaned evidence return binary data automatically.
      let q=db.collection('vehiclePassEvidence').where('uid','==',uid).orderBy(FieldPath.documentId()).limit(PAGE+1);
      if(cursor!=null)q=q.startAfter(caseId(cursor));
      const result=await db.runTransaction(async tx=>{
        const rows=(await tx.get(q)).docs,items=[],time=Date.now();
        for(const doc of rows.slice(0,PAGE)){
          const row=doc.data();
          if(row.uid!==uid)throw new HttpsError('permission-denied','Private evidence.');
          const entry=(await tx.get(db.doc('vehiclePassEntries/'+doc.id))).data();
          const valid=entry?.uid===uid&&entry.id===doc.id&&evidenceValid(row,entry,time);
          const data=exportEvidence(row,time);
          if(!valid){data.base64=null;data.mime=null;delete data.pages;delete data.pageCount;}
          items.push({id:doc.id,data});
        }
        return {items,next:rows.length>PAGE?rows[PAGE-1].id:null};
      });
      return result;
    }
    if(scope==='vehiclePassGrants')return page(db.collection('vehiclePassGrants').where('ownerUid','==',uid),cursor,row=>({listingId:row.listingId,entryId:row.entryId,expiresAt:row.expiresAt??null}));
    if(scope==='vehiclePassReceived')return page(db.collection('vehiclePassGrants').where('recipientUid','==',uid),cursor,row=>({listingId:row.listingId,entryId:row.entryId,expiresAt:row.expiresAt??null}));
    if(scope==='vehiclePassAccessAudit')return page(db.collection('vehiclePassAudit').where('actorUid','==',uid),cursor,row=>({action:row.action,createdAt:row.createdAt??null}));
    if(scope==='vehiclePassAudit')return page(db.collection('vehiclePassAudit').where('uid','==',uid),cursor,row=>({listingId:row.listingId,entryId:row.entryId,action:row.action,createdAt:row.createdAt??null}));
    if(scope==='trustReviewerAudit')return page(db.collection('trustReviewAudit').where('actorUid','==',uid),cursor,row=>({action:row.action,createdAt:row.createdAt??null}));
    if (scope === 'trustAudit') {
      return page(db.collection('trustReviewAudit').where('targetUid','==',uid),cursor,row=>({action:row.action,caseId:row.caseId,createdAt:row.createdAt??null,reason:typeof row.reason==='string'?row.reason:null}));
    }
    if (scope === 'photoUploads') {
      return page(db.collection('listingUploads').where('uid','==',uid),cursor,sanitizeUploadGrant);
    }
    if (scope === 'photoReplacementJobs') {
      return page(db.collection('photoReplacementJobs').where('uid','==',uid),cursor,sanitizeReplacementJob);
    }
    if (scope === 'listingHistory') {
      const listing = db.doc(`listings/${inputId(request.data?.listingId, 'listing')}`);
      if ((await listing.get()).get('uid') !== uid) throw new HttpsError('permission-denied', 'Private listing history.');
      const result=await page(listing.collection('priceHistory'), cursor);
      if((await listing.get()).get('uid')!==uid)throw new HttpsError('permission-denied','Private listing history.');
      return result;
    }
    if (scope === 'messages') {
      const thread = db.doc(`chatThreads/${inputId(threadId, 'thread')}`);
      const participants = (await thread.get()).get('participants');
      if (!Array.isArray(participants) || !participants.includes(uid)) throw new HttpsError('permission-denied', 'Private conversation.');
      const result=await page(thread.collection('messages').where('senderUid', '==', uid), cursor);
      const latest=(await thread.get()).get('participants');
      if(!Array.isArray(latest)||!latest.includes(uid))throw new HttpsError('permission-denied','Private conversation.');
      return result;
    }
    throw new HttpsError('invalid-argument', 'Unknown export scope.');
  }
  async function requestAccountDeletion(request) {
    const { uid } = await identity(request);
    if (request.data?.confirm !== 'DELETE_ACCOUNT') throw new HttpsError('invalid-argument', 'Explicit confirmation required.');
    const ref = db.doc(`privacyDeletionRequests/${uid}`);
    return db.runTransaction(async tx => {
      const existing = await tx.get(ref);
      if (existing.exists) return { status: existing.get('status') };
      tx.create(ref, { uid, status: 'pending', createdAt: now(), updatedAt: now() });
      return { status: 'pending' };
    });
  }
  async function getDeletionStatus(request) {
    if (!request.auth?.uid) throw new HttpsError('unauthenticated', 'Sign in first.');
    const row = await db.doc(`privacyDeletionRequests/${request.auth.uid}`).get();
    return { status: row.exists ? row.get('status') : 'none' };
  }
  async function getPrivacyRoles(request) {
    const { record, uid } = await identity(request);
    const active = (await db.doc(`accountRestrictions/${uid}`).get()).get('active') !== true;
    return { moderator: active && record.emailVerified && record.customClaims?.limbaModerator === true && request.auth.token.limbaModerator === true,
      privacyAdmin: active && record.emailVerified && record.customClaims?.limbaPrivacyAdmin === true && request.auth.token.limbaPrivacyAdmin === true,
      dealerAdmin: active && record.emailVerified && record.customClaims?.limbaAdmin === true && request.auth.token.limbaAdmin === true };
  }
  async function listAdminCases(request) {
    const { queue, cursor } = request.data ?? {};
    if (queue === 'audit') {
      const roles = await getPrivacyRoles(request);
      if (!roles.moderator && !roles.privacyAdmin && !roles.dealerAdmin) throw new HttpsError('permission-denied','Not authorized.');
      const actions=[...(roles.moderator?['account_lookup','accounts_list','hold','dismiss','hold_released','restriction_approved','restriction_proposed','appeal_review_proposed','appeal_rejected']:[]),...(roles.privacyAdmin?['deletion_review','deletion_approved']:[]),...(roles.dealerAdmin?['dealer_approved','dealer_rejected','dealer_revocation_proposed','dealer_revoked','dealer_package_created','dealer_package_retired','dealer_package_assigned','dealer_package_removed']:[])];
      return page(db.collection('moderationAudit').where('action','in',actions), cursor, row => ({actor:row.actor,action:row.action,target:row.target,reason:row.reason ?? null,createdAt:row.createdAt ?? null}));
    }
    if (queue === 'accounts') {
      const actor=await admin(request,'limbaModerator');
      if (cursor!=null && (typeof cursor!=='string'||cursor.length<1||cursor.length>4096)) throw new HttpsError('invalid-argument','Invalid account cursor.');
      const result=await auth.listUsers(20,cursor??undefined);
      return db.runTransaction(async tx=>{
        await assertAdminNotRestricted(tx,actor);
        const items=[];
        for(const record of result.users){
          const uid=record.uid,restriction=await tx.get(db.doc(`accountRestrictions/${uid}`));
          const dealer=await tx.get(db.doc(`dealerApplications/${uid}`));
          items.push({id:uid,data:{emailVerified:record.emailVerified===true,disabled:record.disabled===true,restricted:restriction.get('active')===true,deletion:restriction.get('deletion')===true,dealerStatus:dealer.get('status')??null}});
        }
        tx.create(db.collection('moderationAudit').doc(),{actor,target:'accounts',action:'accounts_list',createdAt:now()});
        return {items,next:result.pageToken??null};
      });
    }
    if (queue === 'packages') {
      await admin(request,'limbaAdmin');
      return page(db.collection('dealerPackageCatalog'),cursor,row=>({name:row.name,active:row.active===true}));
    }
    if (queue === 'packageAssignments') {
      await admin(request,'limbaAdmin');
      return page(db.collection('dealerPackageAssignments'),cursor,row=>({packageId:row.packageId,expiresAt:row.expiresAt}));
    }
    if (queue === 'dealers') {
      await admin(request,'limbaAdmin');
      const result=await page(db.collection('dealerApplications'),cursor,row=>({companyName:row.companyName,status:row.status,reviewerUid:row.reviewerUid ?? null}));
      for(const item of result.items){const proposal=(await db.doc(`dealerRevocationProposals/${item.id}`).get()).data();if(proposal?.expiresAt>Date.now())item.data.revocationProposalId=proposal.id;}
      return result;
    }
    if(queue==='accountAppeals'){
      await admin(request,'limbaModerator');
      const flag=db.doc('marketplaceRelease/v1_9');
      if((await flag.get()).get('limbaAppealEnabled')!==true)throw new HttpsError('failed-precondition','Appeals unavailable.');
      const result=await page(db.collection('accountAppeals'),cursor,row=>{const safe=appealPublic(row);return safe?{...safe,generation:row.generation}:null;});
      const actor=await admin(request,'limbaModerator');
      result.items=result.items.filter(x=>x.id!==actor&&x.data);
      if((await flag.get()).get('limbaAppealEnabled')!==true)throw new HttpsError('failed-precondition','Appeals unavailable.');
      return result;
    }
    if (queue === 'restrictions') {
      await admin(request,'limbaModerator');
      return page(db.collection('accountRestrictions'),cursor,row=>({active:row.active===true,deletion:row.deletion===true,proposal:row.proposal?{active:row.proposal.active,actor:row.proposal.actor,expiresAt:row.proposal.expiresAt}:null}));
    }
    if (typeof queue !== 'string' || !has(adminQueues, queue)) throw new HttpsError('invalid-argument', 'Unknown queue.');
    const actor=await admin(request, queue === 'deletion' ? 'limbaPrivacyAdmin' : 'limbaModerator');
    const result=await page(db.collection(adminQueues[queue]), cursor, row => queue === 'deletion' ? row : ({...row,
      reviewStatus: row.reviewStatus ?? (row.moderation?.state === 'hold' ? 'held' : row.moderation?.state === 'dismiss' ? 'dismissed' : null)}));
    if(queue==='deletion')return result;
    // Never trust stored/legacy fields as server-generated advisory findings.
    for(const item of result.items)delete item.data.riskHints;
    const flag=db.doc('marketplaceRelease/v1_9'),restriction=db.doc('accountRestrictions/'+actor),deletion=db.doc('privacyDeletionRequests/'+actor);
    const allowed=async()=>{const [f,r,d]=await db.getAll(flag,restriction,deletion);return f.get('limbaFraudHintsEnabled')===true&&r.get('active')!==true&&!['approved','processing','completed'].includes(d.get('status'));};
    if(!await allowed())return result;
    // Limit extra reads; normal report access remains available if advisory assessment fails.
    try{
      const { reportRisk } = require('./fraud-review');
      const { quota,consumeQuota } = require('./marketplace-security');
      await db.runTransaction(async tx=>{const [f,r,d,q]=await tx.getAll(flag,restriction,deletion,quota(db,actor,'fraudReview'));if(f.get('limbaFraudHintsEnabled')!==true||r.get('active')===true||['approved','processing','completed'].includes(d.get('status')))throw new HttpsError('permission-denied','Not authorized.');consumeQuota(tx,q,Date.now(),'fraudReview',6,30);});
      for(const item of result.items){
        if(item.data.reviewStatus)continue;
        try{const hints=await reportRisk(db,queue,item.data,actor);if(hints?.length)item.data.riskHints=hints;}catch{/* unavailable is not a clean assessment */}
      }
    }catch{/* ordinary queue still works */}
    await admin(request,'limbaModerator');
    if(!await allowed())for(const item of result.items)delete item.data.riskHints;
    else {
      const current=await flag.get(),photo=current.get('limbaFraudPhotoEnabled')===true,visual=photo&&current.get('limbaFraudVisualEnabled')===true;
      for(const item of result.items)if(item.data.riskHints)item.data.riskHints=item.data.riskHints.filter(x=>(photo||x!=='riskSameBytes')&&(visual||x!=='riskVisualPhoto')&&(current.get('limbaFraudActivityEnabled')===true||!['riskListingBurst','riskCrossAccountDuplicate'].includes(x))&&(current.get('limbaFraudLinkReputationEnabled')===true||x!=='riskListedDomain'));
    }
    return result;
  }
  async function lookupAdminAccount(request) {
    const actor=await admin(request,'limbaModerator');
    const uid=inputId(request.data?.uid,'account');
    const record=await auth.getUser(uid);
    return db.runTransaction(async tx=>{
      await assertAdminNotRestricted(tx,actor);
      const restriction=await tx.get(db.doc(`accountRestrictions/${uid}`));
      const dealer=await tx.get(db.doc(`dealerApplications/${uid}`));
      tx.create(db.collection('moderationAudit').doc(),{actor,target:uid,action:'account_lookup',createdAt:now()});
      return {uid,emailVerified:record.emailVerified===true,disabled:record.disabled===true,restricted:restriction.get('active')===true,deletion:restriction.get('deletion')===true,dealerStatus:dealer.get('status')??null};
    });
  }
  async function reviewDealer(request) {
    const actor=await admin(request,'limbaAdmin');
    const uid=inputId(request.data?.uid,'account'),decision=request.data?.decision;
    const reason=inputText(request.data?.reason,500,'reason');
    if (actor===uid) throw new HttpsError('permission-denied','Independent review required.');
    if (!['approved','rejected'].includes(decision)) throw new HttpsError('invalid-argument','Invalid decision.');
    if(decision==='approved'){const applicant=await auth.getUser(uid);if(applicant.disabled||!applicant.emailVerified)throw new HttpsError('permission-denied','Applicant is not verified and active.');}
    const ref=db.doc(`dealerApplications/${uid}`);
    return db.runTransaction(async tx=>{
      await assertAdminNotRestricted(tx,actor);
      const row=await tx.get(ref),restriction=await tx.get(db.doc(`accountRestrictions/${uid}`));
      if (!row.exists || row.get('status')!=='pending') throw new HttpsError('failed-precondition','Application is not pending.');
      if(decision==='approved' && restriction.get('active')===true) throw new HttpsError('permission-denied','Applicant restricted.');
      tx.update(ref,{status:decision,reviewerUid:actor,updatedAt:now()});
      tx.create(db.collection('moderationAudit').doc(),{actor,target:uid,action:'dealer_'+decision,reason,createdAt:now()});
      return {status:decision};
    });
  }
  // Two distinct dealer administrators; no implicit reinstatement or republishing.
  // Bound the transaction rather than partly revoking a large dealer's inventory.
  async function revokeDealer(request) {
    const actor = await admin(request, 'limbaAdmin');
    const uid = inputId(request.data?.uid, 'account');
    const reason = inputText(request.data?.reason, 500, 'reason');
    if (actor === uid) throw new HttpsError('permission-denied', 'Independent review required.');
    const target = await auth.getUser(uid);
    if (['limbaAdmin','limbaModerator','limbaPrivacyAdmin'].some(role=>target.customClaims?.[role] === true)) {
      throw new HttpsError('permission-denied','Privileged accounts require operator review.');
    }
    const ref = db.doc(`dealerApplications/${uid}`);
    const proposalRef=db.doc(`dealerRevocationProposals/${uid}`);
    const initial = (await proposalRef.get()).data();
    const valid = p => Boolean(p && p.expiresAt > Date.now());
    const approving = request.data?.proposalId != null;
    if (approving ? (!valid(initial)||initial.id!==request.data.proposalId) : valid(initial)) throw new HttpsError('failed-precondition','Review state changed; reload before deciding.');
    if (approving) {
      if (initial.actor === actor || initial.actor === uid) throw new HttpsError('permission-denied','Second dealer administrator required.');
      const proposer = await auth.getUser(initial.actor);
      if (proposer.disabled || !proposer.emailVerified || proposer.customClaims?.limbaAdmin !== true) throw new HttpsError('permission-denied','Original reviewer no longer authorized.');
    }
    return db.runTransaction(async tx => {
      await assertAdminNotRestricted(tx, actor);
      const row = await tx.get(ref);
      const restriction = await tx.get(db.doc(`accountRestrictions/${uid}`));
      if (!row.exists || row.get('status') !== 'approved' || restriction.get('deletion') === true) throw new HttpsError('failed-precondition','Dealer is not eligible for revocation.');
      const proposal = (await tx.get(proposalRef)).data();
      if ((proposal?.id ?? null) !== (initial?.id ?? null) || valid(proposal) !== approving) throw new HttpsError('aborted','Review state changed; reload.');
      if (!approving) {
        tx.set(proposalRef,{id:randomUUID(),actor,reason,expiresAt:Date.now()+86400000});
        tx.create(db.collection('moderationAudit').doc(),{actor,target:uid,action:'dealer_revocation_proposed',reason,createdAt:now()});
        return {status:'approved',pendingApproval:true};
      }
      await assertAdminNotRestricted(tx, proposal.actor);
      const listings = (await tx.get(db.collection('listings').where('uid','==',uid).where('status','==','active').where('sellerType','==','dealer').limit(101))).docs;
      if (listings.length > 100) throw new HttpsError('resource-exhausted','More than 100 active dealer listings; operator review required.');
      const packageRef=db.doc(`dealerPackageAssignments/${uid}`), assignment=await tx.get(packageRef);
      for (const listing of listings) tx.update(listing.ref,{status:'paused'});
      // Approval-dependent profiles and media become private via the existing rules.
      tx.update(ref,{status:'revoked',reviewerUid:actor,updatedAt:now()});
      tx.delete(proposalRef);
      if(assignment.exists){tx.delete(packageRef);tx.create(db.collection('moderationAudit').doc(),{actor,target:uid,action:'dealer_package_removed',packageId:assignment.get('packageId')??null,reason:'Dealer approval revoked',createdAt:now()});}
      tx.create(db.collection('moderationAudit').doc(),{actor,target:uid,action:'dealer_revoked',reason,firstActor:proposal.actor,firstReason:proposal.reason,pausedListings:listings.length,createdAt:now()});
      return {status:'revoked',pendingApproval:false,pausedListings:listings.length};
    });
  }
  async function getDealerPackage(request) {
    const uid=inputId(verifiedUid(request),'account');
    if ((await db.doc(`dealerApplications/${uid}`).get()).get('status')!=='approved' || (await db.doc(`accountRestrictions/${uid}`).get()).get('active')===true) throw new HttpsError('permission-denied','Active dealer approval required.');
    return {package:await activeDealerPackage(db,uid)};
  }
  async function saveDealerPackage(request) {
    const actor=await admin(request,'limbaAdmin'), id=inputId(request.data?.packageId,'package');
    const reason=inputText(request.data?.reason,500,'reason');
    const active=request.data?.active;
    if(typeof active!=='boolean')throw new HttpsError('invalid-argument','Invalid package action.');
    const name=active?inputText(request.data?.name,80,'package name'):null;
    const ref=db.doc(`dealerPackageCatalog/${id}`);
    return db.runTransaction(async tx=>{
      await assertAdminNotRestricted(tx,actor);
      const row=await tx.get(ref);
      if(active&&row.exists||!active&&(!row.exists||row.get('active')!==true))throw new HttpsError('failed-precondition','Package ID already used or unavailable.');
      if(active)tx.create(ref,{name,active:true,createdAt:now()});else tx.update(ref,{active:false,retiredAt:now()});
      tx.create(db.collection('moderationAudit').doc(),{actor,target:id,action:active?'dealer_package_created':'dealer_package_retired',reason,createdAt:now()});
      return {active};
    });
  }
  async function assignDealerPackage(request) {
    const actor=await admin(request,'limbaAdmin'),uid=inputId(request.data?.uid,'account');
    const reason=inputText(request.data?.reason,500,'reason');
    if(actor===uid)throw new HttpsError('permission-denied','Independent assignment required.');
    const remove=request.data?.remove===true;
    const packageId=remove?null:inputId(request.data?.packageId,'package');
    const duration=request.data?.durationDays;
    if(!remove&&(!Number.isInteger(duration)||duration<1||duration>365))throw new HttpsError('invalid-argument','Duration must be 1–365 days.');
    const ref=db.doc(`dealerPackageAssignments/${uid}`);
    return db.runTransaction(async tx=>{
      await assertAdminNotRestricted(tx,actor);
      const approval=await tx.get(db.doc(`dealerApplications/${uid}`)),restriction=await tx.get(db.doc(`accountRestrictions/${uid}`));
      const existing=await tx.get(ref);
      const catalog=remove?null:await tx.get(db.doc(`dealerPackageCatalog/${packageId}`));
      if(!remove&&(approval.get('status')!=='approved'||restriction.get('active')===true||catalog?.get('active')!==true))throw new HttpsError('failed-precondition','Active dealer and package required.');
      if(remove&&!existing.exists)throw new HttpsError('not-found','Assignment unavailable.');
      const expiresAt=remove?null:Date.now()+duration*86400000;
      if(remove)tx.delete(ref);else tx.set(ref,{packageId,expiresAt,updatedAt:now()});
      tx.create(db.collection('moderationAudit').doc(),{actor,target:uid,action:remove?'dealer_package_removed':'dealer_package_assigned',packageId:remove?(existing.get('packageId')??null):packageId,reason,createdAt:now()});
      return {packageId,expiresAt};
    });
  }
  async function reviewDeletion(request) {
    const actor = await admin(request, 'limbaPrivacyAdmin');
    const uid = inputId(request.data?.uid, 'account');
    if (actor === uid) throw new HttpsError('permission-denied', 'Independent review required.');
    const ref = db.doc(`privacyDeletionRequests/${uid}`);
    // Acknowledgement only: no false "deleted" or "complete" status.
    return db.runTransaction(async tx => {
      await assertAdminNotRestricted(tx, actor);
      const row = await tx.get(ref);
      if (!row.exists) throw new HttpsError('not-found', 'Request unavailable.');
      if (row.get('status') === 'in_review') return { status: 'in_review' };
      if (row.get('status') !== 'pending') throw new HttpsError('failed-precondition', 'Request not pending.');
      tx.update(ref, { status: 'in_review', reviewedBy: actor, updatedAt: now() });
      tx.create(db.collection('moderationAudit').doc(), { actor, target: uid, action: 'deletion_review', createdAt: now() });
      return { status: 'in_review' };
    });
  }
  async function approveDeletion(request) {
    const actor = await admin(request, 'limbaPrivacyAdmin');
    const uid = inputId(request.data?.uid, 'account');
    if (actor === uid) throw new HttpsError('permission-denied', 'Independent review required.');
    const ref = db.doc(`privacyDeletionRequests/${uid}`);
    return db.runTransaction(async tx => {
      await assertAdminNotRestricted(tx, actor);
      const row = await tx.get(ref);
      if (!row.exists || row.get('status') !== 'in_review') throw new HttpsError('failed-precondition', 'Review first.');
      const reviewer=row.get('reviewedBy');
      if (typeof reviewer!=='string'||!reviewer||reviewer===actor||reviewer===uid||row.get('uid')!==uid) throw new HttpsError('permission-denied', 'Second privacy administrator required.');
      tx.set(db.doc(`accountRestrictions/${uid}`),{active:true,deletion:true,updatedAt:now()},{merge:true});
      tx.update(ref, { status: 'approved', approvedBy: actor, updatedAt: now() });
      tx.create(db.collection('moderationAudit').doc(), { actor, target: uid, action: 'deletion_approved', createdAt: now() });
      return { status: 'approved' };
    });
  }
  async function reviewReport(request) {
    const actor = await admin(request, 'limbaModerator');
    const { queue, action } = request.data ?? {};
    if (!['listingReports', 'chatReports'].includes(queue) || !['dismiss', 'hold'].includes(action) || (queue === 'chatReports' && action === 'hold')) {
      throw new HttpsError('invalid-argument', 'Unsupported report action.');
    }
    const id = caseId(request.data?.id);
    const reason = inputText(request.data?.reason, 500, 'reason');
    const ref = db.doc(`${adminQueues[queue]}/${id}`);
    return db.runTransaction(async tx => {
      await assertAdminNotRestricted(tx, actor);
      const row = await tx.get(ref);
      if (!row.exists) throw new HttpsError('not-found', 'Report unavailable.');
      if (row.get('reporterUid') === actor) throw new HttpsError('permission-denied', 'Independent review required.');
      if (row.get('reviewStatus') || row.get('moderation')?.state) throw new HttpsError('failed-precondition', 'Report already reviewed.');
      if (action === 'hold') {
        const listingId = inputId(row.get('listingId'), 'listing');
        const listingRef = db.doc(`listings/${listingId}`);
        const listing = await tx.get(listingRef);
        if (!listing.exists) throw new HttpsError('not-found', 'Listing unavailable.');
        if (listing.get('uid') === actor) throw new HttpsError('permission-denied', 'Independent review required.');
        const holdRef = db.doc(`listingModeration/${listingId}`);
        const hold = await tx.get(holdRef);
        if (!hold.exists) tx.create(holdRef, { actor, reportId: id, reason, createdAt: now() });
        if (listing.get('status') === 'active') tx.update(listingRef, { status: 'paused' });
      }
      tx.update(ref, { reviewStatus: action === 'hold' ? 'held' : 'dismissed', moderation: { state: action, reviewedAt: now() }, reviewedAt: now(), reviewerUid: actor });
      tx.create(db.collection('moderationAudit').doc(), { actor, target: id, queue, action, reason, createdAt: now() });
      return { status: action === 'hold' ? 'held' : 'dismissed' };
    });
  }
  async function releaseListingHold(request) {
    const actor = await admin(request, 'limbaModerator');
    const listingId = inputId(request.data?.listingId, 'listing');
    const reason = inputText(request.data?.reason, 500, 'reason');
    const ref = db.doc(`listingModeration/${listingId}`);
    return db.runTransaction(async tx => {
      await assertAdminNotRestricted(tx, actor);
      const hold = await tx.get(ref);
      const listing = await tx.get(db.doc(`listings/${listingId}`));
      if (!hold.exists) throw new HttpsError('not-found', 'No hold found.');
      if (!hold.get('actor') || hold.get('actor') === actor || listing.get('uid') === actor) throw new HttpsError('permission-denied', 'Independent review required.');
      const reportRef = db.doc(`reports/${caseId(hold.get('reportId'))}`);
      const report = await tx.get(reportRef);
      tx.delete(ref);
      if (report.exists) tx.update(reportRef, {reviewStatus:'released', releasedAt:now()});
      tx.create(db.collection('moderationAudit').doc(), { actor, target: listingId, action: 'hold_released', reason, createdAt: now() });
      // The seller can reactivate the listing afterwards. Never republish implicitly.
      return { released: true };
    });
  }
  // A restricted but authenticated account can appeal without passing accountGuard.
  async function limbaAccountAppeal(request){
    const data=request.data??{},action=data.action;
    if(!['status','submit','reject','accept'].includes(action)||Object.keys(data).some(k=>!(action==='status'?['action']:action==='submit'?['action','reason']:['action','uid','reason','generation']).includes(k)))throw new HttpsError('invalid-argument','Invalid appeal.');
    const reviewing=['reject','accept'].includes(action);
    const actor=reviewing?await admin(request,'limbaModerator'):(await identity(request)).uid;
    const uid=reviewing?inputId(data.uid,'account'):inputId(actor,'account');
    if(reviewing&&(typeof data.generation!=='string'||!/^\d+:\d+$/.test(data.generation)))throw new HttpsError('invalid-argument','Invalid appeal generation.');
    if(action==='accept')return restrictAccountInternal({...request,data:{uid,active:false,reason:data.reason}},data.generation);
    if(reviewing&&actor===uid)throw new HttpsError('permission-denied','Independent review required.');
    const reason=action==='status'?null:inputText(data.reason,500,'reason'),ref=db.doc('accountAppeals/'+uid);
    return db.runTransaction(async tx=>{
      const [flag,restriction,del,old]=await tx.getAll(db.doc('marketplaceRelease/v1_9'),db.doc('accountRestrictions/'+uid),db.doc('privacyDeletionRequests/'+uid),ref);
      if(flag.get('limbaAppealEnabled')!==true||restriction.get('deletion')===true||['approved','processing','completed'].includes(del.get('status')))throw new HttpsError('failed-precondition','Appeal unavailable.');
      if(action==='reject')await assertAdminNotRestricted(tx,actor);
      const row=old.data(),generation=appealGeneration(restriction.data()),active=restriction.get('active')===true;
      if(action==='status')return {canSubmit:active&&!!generation&&row?.generation!==generation,appeal:active&&row?.generation!==generation?null:appealPublic(row)};
      if(!active||!generation)throw new HttpsError('failed-precondition','Restriction changed.');
      if(action==='submit'){
        if(row?.generation===generation)throw new HttpsError('failed-precondition','Appeal already submitted.');
        tx.set(ref,{uid,generation,status:'pending',reason,createdAt:now(),updatedAt:now(),purgeAt:Timestamp.fromMillis(Date.now()+90*86400000)});
        return {status:'pending'};
      }
      if(!appealOpen(row)||row.generation!==generation||data.generation!==generation)throw new HttpsError('failed-precondition','Appeal changed.');
      const reviewers=restriction.get('reviewers');
      if(!Array.isArray(reviewers)||reviewers.includes(actor)||row.firstActor===actor)throw new HttpsError('permission-denied','Independent review required.');
      if(row.status==='pending'){
        tx.update(ref,{status:'in_review',firstActor:actor,firstReason:reason,updatedAt:now()});
        tx.create(db.collection('moderationAudit').doc(),{actor,target:uid,action:'appeal_review_proposed',createdAt:now()});return {pendingApproval:true,status:'in_review'};
      }
      if(typeof row.firstActor!=='string'||!row.firstActor||row.firstActor===uid||reviewers.includes(row.firstActor))throw new HttpsError('failed-precondition','Independent review required.');
      const first=await auth.getUser(row.firstActor);if(first.disabled||!first.emailVerified||first.customClaims?.limbaModerator!==true||(await tx.get(db.doc('accountRestrictions/'+row.firstActor))).get('active')===true)throw new HttpsError('permission-denied','First moderator no longer authorized.');
      tx.update(ref,{status:'rejected',decisionReason:reason,secondActor:actor,updatedAt:now()});
      tx.create(db.collection('moderationAudit').doc(),{actor,target:uid,action:'appeal_rejected',createdAt:now()});
      return {status:'rejected'};
    });
  }
  async function restrictAccount(request) {return restrictAccountInternal(request);}
  async function restrictAccountInternal(request, requiredAppeal=null) {
    const actor = await admin(request, 'limbaModerator');
    const uid = inputId(request.data?.uid, 'account');
    const active = request.data?.active;
    const reason = inputText(request.data?.reason, 500, 'reason');
    if (typeof active !== 'boolean' || uid === actor) throw new HttpsError('invalid-argument', 'Invalid restriction.');
    const target = await auth.getUser(uid);
    if (target.customClaims?.limbaModerator || target.customClaims?.limbaPrivacyAdmin || target.customClaims?.limbaAdmin) {
      throw new HttpsError('permission-denied', 'Privileged accounts require operator review.');
    }
    const ref = db.doc(`accountRestrictions/${uid}`);
    // Two distinct moderators must agree on either restricting or lifting a restriction.
    return db.runTransaction(async tx => {
      await assertAdminNotRestricted(tx, actor);
      const row = await tx.get(ref);
      const current = row.get('active') === true;
      if (row.get('deletion') === true) throw new HttpsError('failed-precondition', 'Deletion restriction requires privacy operator review.');
      if (active === current) throw new HttpsError('failed-precondition', 'No change required.');
      const proposal = row.get('proposal');
      const matching = proposal?.active === active && proposal?.expiresAt > Date.now();
      const appeal=(requiredAppeal||matching&&!active)?await tx.get(db.doc('accountAppeals/'+uid)):null;
      if(requiredAppeal){
        const [flag,del]=await Promise.all([tx.get(db.doc('marketplaceRelease/v1_9')),tx.get(db.doc('privacyDeletionRequests/'+uid))]);
        const reviewers=row.get('reviewers');
        if(flag.get('limbaAppealEnabled')!==true||['approved','processing','completed'].includes(del.get('status'))||!appealOpen(appeal?.data())||appeal.get('generation')!==requiredAppeal||appealGeneration(row.data())!==requiredAppeal)throw new HttpsError('failed-precondition','Appeal changed.');
        if(!Array.isArray(reviewers)||reviewers.includes(actor)||matching&&reviewers.includes(proposal.actor))throw new HttpsError('permission-denied','Independent review required.');
      }
      if (matching && proposal.actor === actor) throw new HttpsError('permission-denied', 'Second moderator required.');
      if(matching&&requiredAppeal){const first=await auth.getUser(proposal.actor);if(first.disabled||!first.emailVerified||first.customClaims?.limbaModerator!==true||(await tx.get(db.doc('accountRestrictions/'+proposal.actor))).get('active')===true)throw new HttpsError('permission-denied','First moderator no longer authorized.');}
      if (!matching) {
        tx.set(ref, { active: current, proposal: { active, actor, reason, expiresAt: Date.now() + 86400000 } }, { merge: true });
      } else {
        tx.set(ref, { active, proposal: FieldValue.delete(), updatedAt: now(), reviewers:[proposal.actor,actor] }, { merge: true });
        if(appeal?.exists&&appeal.get('generation')===appealGeneration(row.data())&&appealOpen(appeal.data()))tx.update(appeal.ref,{status:'lifted',decisionReason:reason,updatedAt:now()});
      }
      tx.create(db.collection('moderationAudit').doc(), { actor, target: uid, action: matching ? 'restriction_approved' : 'restriction_proposed', active, reason, createdAt: now() });
      return { active: matching ? active : current, pendingApproval: !matching };
    });
  }
  return { accountGuard, exportPersonalData, requestAccountDeletion, getDeletionStatus, getPrivacyRoles, listAdminCases, lookupAdminAccount, reviewDealer, revokeDealer, getDealerPackage, saveDealerPackage, assignDealerPackage, reviewDeletion, approveDeletion, reviewReport, releaseListingHold, restrictAccount, limbaAccountAppeal };
}
module.exports = { privacyModerationHandlers, recentIdentity, sanitizeThread, sanitizeUploadGrant };
