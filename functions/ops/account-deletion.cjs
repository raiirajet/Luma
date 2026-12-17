#!/usr/bin/env node
/* DEMO ONLY. This is not a production deletion mechanism.
 * Requires all three local Firebase emulators, a demo project, an approved
 * request, and an explicit --execute-demo argument. Defaults to dry run.
 */
const { createHash } = require('node:crypto');
const local = /^127\.0\.0\.1:\d+$/;
function validateEnvironment(env) {
  const project = env.GCLOUD_PROJECT;
  if (!/^demo-[a-z0-9-]+$/.test(project || '') ||
      !['FIRESTORE_EMULATOR_HOST','FIREBASE_AUTH_EMULATOR_HOST','FIREBASE_STORAGE_EMULATOR_HOST'].every(key => local.test(env[key] || ''))) {
    throw new Error('Refusing: require demo-* project and all three loopback emulators.');
  }
  if (env.STORAGE_EMULATOR_HOST && env.STORAGE_EMULATOR_HOST !== `http://${env.FIREBASE_STORAGE_EMULATOR_HOST}`) {
    throw new Error('Refusing conflicting Storage emulator host.');
  }
  return project;
}
const stableId = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const scopedQueries = uid => [['listings','uid'],['listingUploads','uid'],['photoReplacementJobs','uid'],['trustCases','uid'],['trustEvidence','uid'],['trustReviewAudit','targetUid'],['vehiclePassEntries','uid'],['vehiclePassEvidence','uid'],['vehiclePassGrants','ownerUid'],['vehiclePassGrants','recipientUid'],['vehiclePassAudit','uid'],['reports','reporterUid'],['chatReports','reporterUid'],['sellerReviews','buyerUid'],['sellerReviews','sellerUid'],['sellerReviewReports','reporterUid'],['sellerReviewReports','buyerUid'],['sellerReviewReports','sellerUid']].map(([collection,field])=>({collection,field,uid}));
function validateRequest(row,uid) {
  if (!row || row.uid!==uid || !['approved','processing','completed'].includes(row.status) ||
      !row.reviewedBy || !row.approvedBy || row.reviewedBy===row.approvedBy || row.reviewedBy===uid || row.approvedBy===uid) {
    throw new Error('Two independent privacy administrators must approve an existing user request.');
  }
}
// Only invoked inside the isolated demo deletion operation. Never change the
// active generation or infer ownership from an old contribution alone.
async function purgeListingInventory(db,id,uid){
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(id))throw Error('Unexpected inventory listing ID; manual review required.');
  // listDocuments includes missing parent documents with subcollections.
  const generations=await db.collection('inventoryIndexJobs').listDocuments();
  for(const generation of generations){
    const gen=generation.id;
    if(!/^[A-Za-z0-9_-]{1,64}$/.test(gen))throw Error('Unexpected inventory generation; manual review required.');
    await db.runTransaction(async tx=>{
      const listing=await tx.get(db.doc('listings/'+id));
      if(listing.exists&&listing.get('uid')!==uid)throw Error('Listing ownership changed; manual review required.');
      const ledgerRef=db.doc('inventoryIndexJobs/'+gen+'/contributions/'+id);
      const ledger=await tx.get(ledgerRef);
      if(!ledger.exists)return;
      const key=ledger.get('key');
      if(typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key))throw Error('Invalid inventory contribution; manual review required.');
      const facet=db.doc('inventoryIndexes/'+gen+'/rows/'+key),row=await tx.get(facet),count=row.get('count');
      if(!Number.isSafeInteger(count)||count<1)throw Error('Invalid inventory count; manual review required.');
      if(count===1)tx.delete(facet);else tx.update(facet,{count:count-1});
      tx.delete(ledgerRef);
    });
  }
}
async function processDemoDeletion({db,auth,bucket,uid,execute=false,serverTimestamp,env=process.env}) {
  const project=validateEnvironment(env);
  if (execute && ![`${project}.appspot.com`,`${project}.firebasestorage.app`].includes(bucket?.name)) throw Error('Require demo project bucket.');
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) throw new Error('Invalid account ID.');
  const request=db.doc(`privacyDeletionRequests/${uid}`);
  const current=(await request.get()).data();validateRequest(current,uid);
  // Completed receipts remain readable, but execute mode rechecks for late data.
  if (current.status==='completed'&&!execute) return {status:'completed',demo:true};
  const queryFor=({collection,field})=>db.collection(collection).where(field,'==',uid);
  const threadRoot=db.collection('chatThreads');
  // Also catch partial/legacy threads with the UID only in an alias or preview.
  const threadQueries=[['participants','array-contains'],['buyerUid','=='],['sellerUid','=='],['lastSenderUid','=='],['blockedBy','array-contains']]
    .map(([field,op])=>threadRoot.where(field,op,uid));
  const ownMessages=db.collectionGroup ? db.collectionGroup('messages').where('senderUid','==',uid) : null;
  const roots=['users','dealerApplications','dealerRevocationProposals','dealerPackageAssignments','dealerProfiles','dealerMedia','androidPushAccounts','dealerAnalytics','marketplaceQuotas','accountAppeals'];
  const plan={demo:true,uid,status:current.status,roots,ownedQueries:scopedQueries(uid).map(x=>x.collection),sharedChatPolicy:'Remove own messages and participant reference, block future sends, retain counterparty messages.',storagePrefix:`listings/${uid}/`,inventoryPolicy:'Remove verified owned listing contributions in every known generation, using one resumable listing checkpoint.',retained:'Restricted deletion receipt, account tombstone, moderation records, backup copies, expiring hashed analytics/receipt metadata.'};
  if (!execute) return plan;
  if (!ownMessages) throw Error('Collection group inspection required.');
  // Operators must run one worker at a time in an isolated emulator. The lock
  // rejects marketplace writes; this does not substitute for production fencing.
  await db.runTransaction(async tx=>{
    const row=(await tx.get(request)).data();validateRequest(row,uid);
    if(row.status==='completed'&&current.status!=='completed') throw new Error('Concurrent completion.');
    tx.set(db.doc(`accountRestrictions/${uid}`),{active:true,deletion:true,updatedAt:serverTimestamp()},{merge:true});
    tx.update(request,{status:'processing',updatedAt:serverTimestamp()});
  });
  async function ignoreMissingAuth(work){try{await work();}catch(error){if(error.code!=='auth/user-not-found')throw error;}}
  // Persistent checkpoints, written only after a whole idempotent stage succeeds.
  // Still requires an isolated emulator and a single operator.
  const completed=new Set(current.status==='completed'?[]:Array.isArray(current.completedSteps)?current.completedSteps:[]);
  async function step(name,work){if(completed.has(name))return;await work();completed.add(name);await request.update({completedSteps:[...completed],updatedAt:serverTimestamp()});}
  await step('disableAuth',async()=>{await ignoreMissingAuth(()=>auth.updateUser(uid,{disabled:true}));await ignoreMissingAuth(()=>auth.revokeRefreshTokens(uid));});
  async function drain(query, remove) {
    for(;;){const page=(await query.limit(50).get()).docs;if(!page.length)return;for(const row of page)await remove(row);}
  }
  // A single private checkpoint survives interruption after listing deletion.
  // The ID is recorded only from a currently owned listing, never from a client.
  async function removeListing(id){
    const ref=db.doc('listings/'+id),live=await ref.get();
    if(live.exists&&live.get('uid')!==uid)throw Error('Listing ownership changed; manual review required.');
    await purgeListingInventory(db,id,uid);
    await drain(db.collection('listingSearchJobs').where('listingId','==',id),job=>job.ref.delete());
    await drain(db.collection('priceAlertJobs').where('listingId','==',id),job=>job.ref.delete());
    await db.doc(`listingModeration/${id}`).delete();
    await db.recursiveDelete(ref);
    await purgeListingInventory(db,id,uid);
    await request.update({pendingInventoryListingId:null,updatedAt:serverTimestamp()});
  }
  const pending=current.pendingInventoryListingId;
  if(pending!=null){
    if(typeof pending!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(pending))throw Error('Invalid inventory checkpoint; manual review required.');
    completed.delete('listings');
  }
  await step('listings',async()=>{
    if(pending!=null)await removeListing(pending);
    await drain(queryFor({collection:'listings',field:'uid'}),async row=>{
      if(!/^[A-Za-z0-9_-]{1,128}$/.test(row.id))throw Error('Unexpected listing ID; manual review required.');
      await request.update({pendingInventoryListingId:row.id,updatedAt:serverTimestamp()});
      await removeListing(row.id);
    });
  });
  // Never recursively delete a shared thread: even an empty legacy participant
  // array may still contain another author's messages. Close a proven member's
  // thread; only scrub the specific stale field for a nonparticipant.
  async function scrubThread(row){
    const data=(await row.ref.get()).data();if(!data)return;
    if(!Array.isArray(data.participants)||data.participants.some(x=>typeof x!=='string'))throw Error('Malformed thread participants; manual review required.');
    const member=data.participants.includes(uid)||data.buyerUid===uid||data.sellerUid===uid;
    const patch={updatedAt:serverTimestamp()};
    await drain(row.ref.collection('messages').where('senderUid','==',uid),message=>message.ref.delete());
    if(member){
      patch.participants=data.participants.filter(id=>id!==uid);
      patch.blockedBy=['deleted-account'];patch.lastMessage='';patch.lastSenderUid='';
      if(data.buyerUid===uid)patch.buyerUid='deleted-account';
      if(data.sellerUid===uid){patch.sellerUid='deleted-account';patch.listingTitle='Deleted listing';}
    }else{
      if(data.lastSenderUid===uid){patch.lastMessage='';patch.lastSenderUid='';}
      if(Array.isArray(data.blockedBy)&&data.blockedBy.includes(uid))patch.blockedBy=data.blockedBy.filter(id=>id!==uid);
    }
    await row.ref.update(patch);
  }
  await step('threads',async()=>{for(const query of threadQueries)await drain(query,scrubThread);});
  await step('orphanMessages',()=>drain(ownMessages,async row=>{
    if(!/^chatThreads\/[A-Za-z0-9_-]{1,512}\/messages\/[^/]+$/.test(row.ref.path))throw Error('Unexpected message path; manual review required.');
    await row.ref.delete();
  }));
  await step('ownedDocuments',async()=>{for(const item of scopedQueries(uid).filter(item=>item.collection!=='listings'))await drain(queryFor(item),row=>db.recursiveDelete(row.ref));
  for(const root of roots)await db.recursiveDelete(db.doc(`${root}/${uid}`));
  for(const action of ['startChat','sendMessage','readChat','reportChat','alertCount'])await db.doc(`limbaLimits/${stableId(action,uid)}`).delete();});
  await step('storage',()=>bucket.deleteFiles({prefix:`listings/${uid}/`,force:true}));
  // Recheck direct ownership after completed stages. In-flight tasks can finish late.
  // A restart invalidates only affected checkpoints; never declare completion with leftovers.
  async function checkResiduals(){
  const retry=new Set();
  if((await request.get()).data()?.pendingInventoryListingId!=null)retry.add('listings');
  for(const item of scopedQueries(uid))if((await queryFor(item).limit(1).get()).docs.length)retry.add(item.collection==='listings'?'listings':'ownedDocuments');
  for(const query of threadQueries)if((await query.limit(1).get()).docs.length)retry.add('threads');
  if((await ownMessages.limit(1).get()).docs.length)retry.add('orphanMessages');
  for(const root of roots){const ref=db.doc(`${root}/${uid}`);if((await ref.get()).exists||(await ref.listCollections()).length)retry.add('ownedDocuments');}
  for(const action of ['startChat','sendMessage','readChat','reportChat','alertCount'])if((await db.doc(`limbaLimits/${stableId(action,uid)}`).get()).exists)retry.add('ownedDocuments');
  const [remainingFiles]=await bucket.getFiles({prefix:`listings/${uid}/`,autoPaginate:false,maxResults:1});
  if(remainingFiles.length)retry.add('storage');
  if(retry.size){for(const name of retry)completed.delete(name);await request.update({completedSteps:[...completed],updatedAt:serverTimestamp()});throw Error('Late owned data detected; rerun deletion before completing.');}
  }
  await checkResiduals();
  // Auth is removed last; interrupted runs can be retried with the same request.
  await step('deleteAuth',()=>ignoreMissingAuth(()=>auth.deleteUser(uid)));
  let authPresent=false;try{await auth.getUser(uid);authPresent=true;}catch(error){if(error.code!=='auth/user-not-found')throw error;}
  if(authPresent){completed.delete('deleteAuth');await request.update({completedSteps:[...completed],updatedAt:serverTimestamp()});throw Error('Auth account remains; rerun deletion.');}
  // Check once more after Auth deletion: a delayed task may write while Auth is being removed.
  // A late write invalidates the corresponding checkpoint even though Auth is already gone.
  await checkResiduals();
  await request.update({status:'completed',completedAt:serverTimestamp(),updatedAt:serverTimestamp(),demo:true});
  return {demo:true,status:'completed'};
}
async function main(){
  const project=validateEnvironment(process.env);
  const [uid,flag,...rest]=process.argv.slice(2);
  if (!uid||rest.length||(flag&&flag!=='--execute-demo'))throw new Error('Usage: node functions/ops/account-deletion.cjs UID [--execute-demo]');
  // Explicitly bind every SDK to the demo project. No production credentials needed.
  process.env.STORAGE_EMULATOR_HOST=`http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST}`;
  const {initializeApp}=require('firebase-admin/app');
  const {getFirestore,FieldValue}=require('firebase-admin/firestore');
  const {getAuth}=require('firebase-admin/auth');
  const {getStorage}=require('firebase-admin/storage');
  const app=initializeApp({projectId:project,storageBucket:`${project}.appspot.com`});
  const result=await processDemoDeletion({db:getFirestore(app),auth:getAuth(app),bucket:getStorage(app).bucket(),uid,execute:flag==='--execute-demo',serverTimestamp:()=>FieldValue.serverTimestamp()});
  console.log(JSON.stringify(result,null,2));
}
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={validateEnvironment,validateRequest,processDemoDeletion};
