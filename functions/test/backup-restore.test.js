// Synthetic, loopback-only rehearsal: not a production backup/restore utility.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash,randomUUID}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore}=require('firebase-admin/firestore');
const {getStorage}=require('firebase-admin/storage');
const {validateEnvironment,processDemoDeletion}=require('../ops/account-deletion.cjs');
const {syncInventoryListing,projection,rowKey}=require('../inventory-index');
const {privacyModerationHandlers}=require('../privacy-moderation');
const sharp=require('sharp');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const hosts=['FIRESTORE_EMULATOR_HOST','FIREBASE_AUTH_EMULATOR_HOST','FIREBASE_STORAGE_EMULATOR_HOST'];

test('synthetic restore rehearsal uses Auth, Firestore and Storage; deletion journal wins over old snapshot',
 {skip:!hosts.every(k=>process.env[k]),timeout:120000},async t=>{
  const suffix=randomUUID().slice(0,8);
  const sourceId='demo-restore-src-'+suffix,targetId='demo-restore-dst-'+suffix;
  const env=project=>({...process.env,GCLOUD_PROJECT:project});
  for(const project of [sourceId,targetId])validateEnvironment(env(project));
  process.env.STORAGE_EMULATOR_HOST='http://'+process.env.FIREBASE_STORAGE_EMULATOR_HOST;
  const apps=[sourceId,targetId].map(projectId=>initializeApp({projectId,storageBucket:projectId+'.appspot.com'},projectId));
  t.after(async()=>{await Promise.all(apps.map(deleteApp));});
  const [src,dst]=apps.map(app=>({db:getFirestore(app),auth:getAuth(app),bucket:getStorage(app).bucket()}));
  const accounts=['removed','retained'];
  const car={category:'vehicles',status:'active',country:'CH',make:'Audi',model:'A4',engineName:'2.0 TDI',fuel:'diesel',transmission:'automatic',body:'sedan',sellerType:'privateSeller'};
  const id=uid=>'car-'+uid,path=uid=>'listings/'+uid+'/'+id(uid)+'/clean-0.jpg';
  const bytes=await sharp({create:{width:8,height:8,channels:3,background:'blue'}}).jpeg().toBuffer();
  await src.db.doc('marketplaceRelease/v1_9').set({inventoryIndexBuildEnabled:true,inventoryIndexGeneration:'old'});
  for(const uid of accounts){
   await src.auth.createUser({uid,email:uid+'@example.invalid',emailVerified:true});
   await src.db.doc('users/'+uid).set({synthetic:true});
   await src.db.doc('listings/'+id(uid)).set({...car,uid});
   await src.bucket.file(path(uid)).save(bytes,{resumable:false,metadata:{contentType:'image/jpeg',metadata:{limbaRulePhoto:'true'}}});
   await syncInventoryListing(src.db,id(uid));
  }
  // Deliberately bounded fixture manifest. Only known synthetic records are read.
  const manifest=[];
  for(const uid of accounts){
   const account=await src.auth.getUser(uid),user=(await src.db.doc('users/'+uid).get()).data();
   const listing=(await src.db.doc('listings/'+id(uid)).get()).data();
   const [data]=await src.bucket.file(path(uid)).download();
   manifest.push({uid,email:account.email,user,listing,data:data.toString('base64'),hash:digest(data)});
  }
  const manifestHash=digest(JSON.stringify(manifest));
  assert.equal(manifest.length,2);
  assert.equal((await src.db.doc('inventoryIndexes/old/rows/'+rowKey(projection(id('retained'),car))).get()).get('count'),2);
  // Real demo deletion after snapshot; journal is read separately from the old manifest.
  const request=src.db.doc('privacyDeletionRequests/removed');
  await request.set({uid:'removed',status:'approved',reviewedBy:'reviewer',approvedBy:'approver'});
  assert.equal((await processDemoDeletion({db:src.db,auth:src.auth,bucket:src.bucket,uid:'removed',
   execute:true,env:env(sourceId),serverTimestamp:()=>Date.now()})).status,'completed');
  const journal=(await request.get()).data();
  assert.equal(journal.status,'completed');
  const denied=new Set([journal.uid]);
  assert.equal(digest(JSON.stringify(manifest)),manifestHash);
  // Validate every fixture before writing any. No snapshot credentials, roles, grants,
  // token metadata, old index counters or queued jobs are imported.
  for(const row of manifest){
   assert.ok(accounts.includes(row.uid)&&row.listing.uid===row.uid);
   assert.equal(digest(Buffer.from(row.data,'base64')),row.hash);
  }
  await dst.db.doc('accountRestrictions/removed').set({active:true,deletion:true});
  await dst.db.doc('privacyDeletionRequests/removed').set({uid:'removed',status:'completed'});
  for(const row of manifest){
   if(denied.has(row.uid))continue;
   await dst.auth.createUser({uid:row.uid,email:row.email,emailVerified:true,disabled:true});
   await dst.db.doc('users/'+row.uid).set(row.user);
   await dst.db.doc('listings/'+id(row.uid)).set(row.listing);
   await dst.bucket.file(path(row.uid)).save(Buffer.from(row.data,'base64'),{resumable:false,
    metadata:{contentType:'image/jpeg',metadata:{limbaRulePhoto:'true'}}});
  }
  // Fresh synthetic index only; no client access, no Functions or delivery workers.
  await dst.db.doc('marketplaceRelease/v1_9').set({inventoryIndexBuildEnabled:true,inventoryIndexGeneration:'fresh'});
  for(const row of manifest)if(!denied.has(row.uid))await syncInventoryListing(dst.db,id(row.uid));
  await dst.db.doc('marketplaceRelease/v1_9').update({inventoryIndexBuildEnabled:false});
  await assert.rejects(dst.auth.getUser('removed'),{code:'auth/user-not-found'});
  assert.equal((await dst.auth.getUser('retained')).disabled,true);
  assert.equal((await dst.db.doc('users/removed').get()).exists,false);
  assert.equal((await dst.db.doc('listings/'+id('removed')).get()).exists,false);
  assert.equal((await dst.bucket.file(path('removed')).exists())[0],false);
  assert.equal((await dst.db.doc('inventoryIndexJobs/fresh/contributions/'+id('removed')).get()).exists,false);
  assert.equal((await dst.db.doc('inventoryIndexes/old').collection('rows').get()).size,0);
  assert.equal((await dst.db.doc('inventoryIndexes/fresh/rows/'+rowKey(projection(id('retained'),car))).get()).get('count'),1);
  const [restored]=await dst.bucket.file(path('retained')).download();
  assert.equal(digest(restored),manifest.find(x=>x.uid==='retained').hash);
  const [meta]=await dst.bucket.file(path('retained')).getMetadata();
  assert.equal(meta.metadata?.firebaseStorageDownloadTokens,undefined);
  const privacy=privacyModerationHandlers(dst.db,dst.auth);
  await assert.rejects(privacy.exportPersonalData({auth:{uid:'retained',token:{auth_time:Math.floor(Date.now()/1000)}},data:{scope:'listings'}}),{code:'permission-denied'});
  assert.equal((await dst.db.doc('accountRestrictions/removed').get()).get('active'),true);
 });
