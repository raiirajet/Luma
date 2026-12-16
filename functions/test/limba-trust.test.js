const test=require('node:test'),assert=require('node:assert/strict');
const {trustChecks,trustStatusHandler}=require('../limba-trust');
test('trust never treats seller claims or legacy approval without reviewer as verified evidence',()=>{
 const user={uid:'u',emailVerified:true,phoneNumber:'+41000000000',providerData:[]};
 const base=trustChecks(user,{status:'approved'},'u');
 assert.deepEqual(base,{email:'confirmed',phone:'not_checked',identity:'not_checked',company:'not_checked',dealer:'not_checked',ownership:'not_checked',documents:'not_checked'});
 assert.equal(trustChecks({...user,providerData:[{providerId:'phone',phoneNumber:user.phoneNumber}]},{status:'approved',reviewerUid:'r'},'u').phone,'confirmed');
 assert.equal(trustChecks(user,{status:'approved',reviewerUid:'r'},'u').dealer,'confirmed');
 assert.equal(trustChecks(user,{status:'approved',reviewerUid:'u'},'u').dealer,'not_checked');
 assert.equal(trustChecks(user,{status:'revoked'},'u').dealer,'revoked');
 assert.equal(trustChecks(user,{status:'pending'},'u').dealer,'pending');
});
test('read-only trust status is owner scoped, gated and redacted; late restriction stops response',async()=>{
 const rows={'marketplaceRelease/v1_9':{limbaTrustEnabled:true},'dealerApplications/u':{status:'approved',reviewerUid:'reviewer',email:'secret@example.test'},'dealerApplications/other':{status:'approved',reviewerUid:'other-reviewer'}};
 const db={doc:path=>path,getAll:async(...paths)=>paths.map(path=>({get:k=>rows[path]?.[k],data:()=>rows[path]}))};
 const auth={getUser:async uid=>({uid,emailVerified:true,disabled:false,email:'secret@example.test'})};
 const handler=trustStatusHandler(db,auth),req={auth:{uid:'u',token:{auth_time:Math.floor(Date.now()/1000)}},data:{}};
 const result=await handler(req);assert.equal(result.checks.dealer,'confirmed');assert(!JSON.stringify(result).includes('secret'));assert(!JSON.stringify(result).includes('reviewer'));
 await assert.rejects(handler({...req,data:{uid:'other'}}),{code:'invalid-argument'});
 rows['marketplaceRelease/v1_9'].limbaTrustEnabled=false;await assert.rejects(handler(req),{code:'failed-precondition'});
 rows['marketplaceRelease/v1_9'].limbaTrustEnabled=true;
 const race=trustStatusHandler(db,{getUser:async uid=>{rows['privacyDeletionRequests/u']={status:'approved'};return auth.getUser(uid);}});
 await assert.rejects(race(req),{code:'permission-denied'});
 await assert.rejects(handler({data:{}}),{code:'unauthenticated'});
});
