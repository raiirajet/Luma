const assert=require('node:assert/strict');
const {test}=require('node:test');
const {randomUUID}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore,Timestamp}=require('firebase-admin/firestore');
const {privacyModerationHandlers,sanitizeUploadGrant}=require('../privacy-moderation');
const row={uid:'owner',count:2,manifest:['secretHash'],photos:{0:'secretToken'},chunkManifest:[{size:1,hashes:['secret1']},{size:2,hashes:['secret2','secret3']}],chunks:{0:[0],1:[0,0,2]},used:false};
test('upload metadata export omits tokens, hashes and binary data',()=>{
 assert.deepEqual(sanitizeUploadGrant(row),{photoCount:2,uploadedSlots:[0],chunkProgress:[{slot:0,total:1,acknowledged:1},{slot:1,total:2,acknowledged:1}],used:false,expiresAt:null,cleanupAt:null,binaryIncluded:false});
 assert.equal(JSON.stringify(sanitizeUploadGrant(row)).includes('secret'),false);
});
test('upload export is owner-scoped and paginated',{skip:!process.env.FIRESTORE_EMULATOR_HOST},async t=>{
 const name='demo-privacy-upload-'+randomUUID().slice(0,8),app=initializeApp({projectId:name},name);t.after(()=>deleteApp(app));
 const db=getFirestore(app),auth={getUser:async uid=>({uid,disabled:false})};
 const handlers=privacyModerationHandlers(db,auth);
 for(let i=0;i<6;i++)await db.doc('listingUploads/grant'+i).set({...row,expiresAt:Timestamp.now()});
 await db.doc('listingUploads/other').set({...row,uid:'other'});
 const call=(uid,cursor)=>handlers.exportPersonalData({auth:{uid,token:{auth_time:Math.floor(Date.now()/1000)}},data:{scope:'photoUploads',cursor}});
 const first=await call('owner',null);assert.equal(first.items.length,5);assert.ok(first.next);
 const next=await call('owner',first.next);assert.equal(next.items.length,1);assert.equal(next.next,null);
 assert.equal(JSON.stringify([first,next]).includes('secret'),false);
 const other=await call('other',null);assert.deepEqual(other.items.map(x=>x.id),['other']);
});


test('noncanonical legacy upload keys cannot inflate completed slots',()=>{
 const malformed={...row,photos:{'0':'opaque','00':'opaque','1':'opaque','01':'opaque','2':'opaque','':'opaque','-0':'opaque','1e0':'opaque'}};
 assert.deepEqual(sanitizeUploadGrant(malformed).uploadedSlots,[0,1]);
 assert.deepEqual(sanitizeUploadGrant({...malformed,count:0}).uploadedSlots,[]);
});

test('upload export accepts timestamps only, never arbitrary nested legacy metadata',()=>{
 const expiry=Timestamp.fromMillis(1000);
 const result=sanitizeUploadGrant({...row,expiresAt:expiry,cleanupAt:{token:'secretToken'}});
 assert.equal(result.expiresAt,expiry);
 assert.equal(result.cleanupAt,null);
 assert.equal(JSON.stringify(result).includes('secret'),false);
});

test('export rechecks thread membership and listing ownership after page read',async()=>{
 for(const scope of ['messages','listingHistory']){
  let reads=0;
  const get=async()=>({get:key=>key==='participants'?(reads++===0?['owner']:['other']):(reads++===0?'owner':'other')});
  const query={where:()=>query,orderBy:()=>query,limit:()=>query,get:async()=>({docs:[]})};
  const db={doc:()=>({get,collection:()=>query})};
  const handler=privacyModerationHandlers(db,{getUser:async uid=>({uid,disabled:false})});
  await assert.rejects(handler.exportPersonalData({auth:{uid:'owner',token:{auth_time:Math.floor(Date.now()/1000)}},data:{scope,threadId:'thread',listingId:'car'}}),{code:'permission-denied'});
 }
});


test('every export scope rechecks live identity after a successful read',async()=>{
 for(const scope of ['listings','favorites','photoUploads','photoReplacementJobs','vehiclePassEntries']){
  let reads=0;
  const q={where:()=>q,orderBy:()=>q,limit:()=>q,get:async()=>({docs:[]})};
  const db={collection:()=>q};
  const handler=privacyModerationHandlers(db,{getUser:async uid=>({uid,disabled:++reads===2})});
  await assert.rejects(handler.exportPersonalData({auth:{uid:'owner',token:{auth_time:Math.floor(Date.now()/1000)}},data:{scope}}),{code:'permission-denied'});
  assert.equal(reads,2);
 }
});


test('replacement-job export is paginated, owner scoped and excludes internal object paths',{skip:!process.env.FIRESTORE_EMULATOR_HOST},async t=>{
 const project='demo-replacement-export-'+randomUUID().slice(0,8),app=initializeApp({projectId:project},project);t.after(()=>deleteApp(app));
 const db=getFirestore(app),handlers=privacyModerationHandlers(db,{getUser:async uid=>({uid,disabled:false})});
 const expiry=Timestamp.fromMillis(1000),job={uid:'owner',listingId:'car',state:'pending',cleanupAt:expiry,path:'private-path',oldPath:'private-old-path',token:'secret-token'};
 for(let i=0;i<6;i++)await db.doc('photoReplacementJobs/job'+i).set(job);
 await db.doc('photoReplacementJobs/other').set({...job,uid:'other'});
 await db.doc('photoReplacementJobs/malformed').set({...job,listingId:'../other',state:{secret:'secret-state'},cleanupAt:{secret:'secret-time'}});
 const call=(uid,cursor)=>handlers.exportPersonalData({auth:{uid,token:{auth_time:Math.floor(Date.now()/1000)}},data:{scope:'photoReplacementJobs',cursor}});
 const first=await call('owner',null),next=await call('owner',first.next),all=[...first.items,...next.items];assert.equal(all.length,7);assert.equal(next.next,null);
 assert.deepEqual(all.find(x=>x.id==='job0').data,{listingId:'car',state:'pending',cleanupAt:expiry,binaryIncluded:false});
 assert.deepEqual(all.find(x=>x.id==='malformed').data,{listingId:null,state:null,cleanupAt:null,binaryIncluded:false});
 assert(!/private-path|private-old-path|secret-token|secret-state|secret-time/.test(JSON.stringify(all)));
 assert.deepEqual((await call('other',null)).items.map(x=>x.id),['other']);
});
