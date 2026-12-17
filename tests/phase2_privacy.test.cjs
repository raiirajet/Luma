const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
class HttpsError extends Error { constructor(code,message,details){super(message);this.code=code;this.details=details;} }
const DELETE=Symbol('delete');
const original=Module._load;
Module._load=function(name,...args){
  if(name==='firebase-admin/firestore')return {FieldPath:{documentId:()=> '__name__'},FieldValue:{serverTimestamp:()=>123,delete:()=>DELETE}};
  if(name==='firebase-functions/v2/https')return {HttpsError};
  return original.call(this,name,...args);
};
let handlers,recentIdentity,sanitizeThread;
try { ({privacyModerationHandlers:handlers,recentIdentity,sanitizeThread}=require('../functions/privacy-moderation')); }
finally { Module._load=original; }
function setup(initial={}){
  const data=new Map(Object.entries(initial));let counter=0;
  const snapshot=(path)=>({id:path.split('/').at(-1),ref:doc(path),exists:data.has(path),data:()=>data.get(path),get:k=>data.get(path)?.[k]});
  function doc(path){return {path,get:async()=>snapshot(path),collection:name=>query(`${path}/${name}`)};}
  function query(path,filters=[],cap=Infinity,after=''){
    return { doc:(id)=>doc(`${path}/${id??'auto'+(++counter)}`),where:(field,op,value)=>query(path,[...filters,[field,op,value]],cap,after),orderBy:()=>query(path,filters,cap,after),limit:n=>query(path,filters,n,after),startAfter:id=>query(path,filters,cap,id),get:async()=>({docs:[...data.keys()].filter(p=>p.startsWith(path+'/')&&!p.slice(path.length+1).includes('/')).map(snapshot).filter(s=>s.id>after&&filters.every(([f,o,v])=>o==='array-contains'?s.get(f)?.includes(v):o==='in'?v.includes(s.get(f)):s.get(f)===v)).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,cap)})};
  }
  const db={doc,collection:query,getAll:async(...refs)=>refs.map(r=>snapshot(r.path)),runTransaction:async work=>{
    const pending=[];const tx={get:async r=>r.path?snapshot(r.path):r.get(),create:(r,d)=>pending.push(()=>{assert(!data.has(r.path));data.set(r.path,d);}),update:(r,d)=>pending.push(()=>data.set(r.path,{...data.get(r.path),...d})),delete:r=>pending.push(()=>data.delete(r.path)),set:(r,d,opts)=>pending.push(()=>{const row=opts?.merge?{...data.get(r.path)}:{};for(const [k,v] of Object.entries(d)){if(v===DELETE)delete row[k];else row[k]=v;}data.set(r.path,row);})};
    const result=await work(tx);pending.forEach(fn=>fn());return result;
  }};
  const roles={mod1:{limbaModerator:true},mod2:{limbaModerator:true},privacy:{limbaPrivacyAdmin:true},privacy2:{limbaPrivacyAdmin:true},dealer:{limbaAdmin:true},dealer2:{limbaAdmin:true}};
  const auth={listUsers:async(limit,cursor)=>({users:cursor?[]:[{uid:'alice',emailVerified:true,disabled:false}],pageToken:cursor?undefined:'next'}),getUser:async uid=>({uid,email:`${uid}@example.test`,emailVerified:true,customClaims:roles[uid]||{},metadata:{creationTime:'2026-01-01'},disabled:false})};
  const request=(uid,body={},claims=roles[uid]||{})=>({auth:{uid,token:{auth_time:Math.floor(Date.now()/1000),email_verified:true,...claims}},data:body});
  return {h:handlers(db,auth),data,request};
}
const reject=(promise,code)=>assert.rejects(promise,{code});
test('recent sign-in required; expired, missing, future timestamps fail',()=>{
  const clock=()=>1_000_000;assert.equal(recentIdentity({auth:{uid:'a',token:{auth_time:900}}},clock),'a');
  for(const value of [0,undefined,1200,'bad'])assert.throws(()=>recentIdentity({auth:{uid:'a',token:{auth_time:value}}},clock),{code:'failed-precondition'});
  assert.throws(()=>recentIdentity({},clock),{code:'unauthenticated'});
});
test('export scope is fixed and UID cannot be supplied; pagination isolates owner',async()=>{
  const initial={'listings/b':{uid:'bob',secret:'no'},'users/bob/favorites/x':{private:true},'users/alice/favorites/a':{listingId:'a'}};
  for(let i=0;i<7;i++)initial[`listings/a${i}`]={uid:'alice',price:i};
  const {h,request}=setup(initial);
  const a=await h.exportPersonalData(request('alice',{scope:'listings',uid:'bob'}));assert.equal(a.items.length,5);assert.equal(a.next,'a4');
  const b=await h.exportPersonalData(request('alice',{scope:'listings',cursor:a.next}));assert.equal(b.items.length,2);assert.equal(b.next,null);assert([...a.items,...b.items].every(x=>x.data.uid==='alice'));
  const fav=await h.exportPersonalData(request('alice',{scope:'favorites',uid:'bob'}));assert.deepEqual(fav.items.map(x=>x.id),['a']);
  await reject(h.exportPersonalData(request('alice',{scope:'__proto__'})),'invalid-argument');
  await reject(h.exportPersonalData(request('alice',{scope:'listings',cursor:'../bob'})),'invalid-argument');
});
test('only own authored messages exported; private thread inaccessible',async()=>{
  const {h,request}=setup({'chatThreads/t':{participants:['alice','bob'],lastMessage:'private',listingTitle:'Car'},'chatThreads/t/messages/one':{senderUid:'alice',text:'mine'},'chatThreads/t/messages/two':{senderUid:'bob',text:'not mine'}});
  const result=await h.exportPersonalData(request('alice',{scope:'messages',threadId:'t'}));assert.deepEqual(result.items.map(x=>x.data.text),['mine']);
  await reject(h.exportPersonalData(request('charlie',{scope:'messages',threadId:'t'})),'permission-denied');
  assert(!('lastMessage' in sanitizeThread({lastMessage:'hidden'})));assert(!('participants' in sanitizeThread({participants:['other']})));
});
test('deletion is explicit, idempotent, independent review and never implies completed deletion',async()=>{
  const {h,request,data}=setup();
  await reject(h.requestAccountDeletion(request('alice',{})),'invalid-argument');
  assert.equal((await h.requestAccountDeletion(request('alice',{confirm:'DELETE_ACCOUNT',uid:'bob'}))).status,'pending');
  assert.equal((await h.requestAccountDeletion(request('alice',{confirm:'DELETE_ACCOUNT'}))).status,'pending');
  assert(!data.has('privacyDeletionRequests/bob'));
  await reject(h.reviewDeletion(request('mod1',{uid:'alice'})),'permission-denied');
  assert.equal((await h.reviewDeletion(request('privacy',{uid:'alice'}))).status,'in_review');
  assert.equal((await h.getDeletionStatus(request('alice'))).status,'in_review');
  assert.equal((await h.getDeletionStatus(request('bob'))).status,'none');
  await reject(h.approveDeletion(request('privacy',{uid:'alice'})),'permission-denied');
  assert.equal((await h.approveDeletion(request('privacy2',{uid:'alice'}))).status,'approved');
  assert.equal((await h.getDeletionStatus(request('alice'))).status,'approved');
  assert.equal(data.get('accountRestrictions/alice').active,true);assert.equal(data.get('accountRestrictions/alice').deletion,true);
  await reject(h.accountGuard(request('alice'),()=>assert.fail('write must be blocked')),'permission-denied');
  assert.equal((await h.exportPersonalData(request('alice',{scope:'account'}))).items[0].data.deletionRequest.status,'approved');
  await reject(h.restrictAccount(request('mod1',{uid:'alice',active:false,reason:'reviewed'})),'failed-precondition');
});
test('moderation privileges require live claims, holds cannot be lifted by same actor',async()=>{
  const {h,request,data}=setup({'reports/r':{listingId:'car',reporterUid:'bob'},'listings/car':{uid:'alice',status:'active'}});
  await reject(h.listAdminCases(request('alice',{queue:'listingReports'},{limbaModerator:true})),'permission-denied');
  await reject(h.listAdminCases(request('mod1',{queue:'deletion'})),'permission-denied');
  await reject(h.reviewReport(request('bob',{queue:'listingReports',id:'r',action:'hold',reason:'test'})),'permission-denied');
  assert.equal((await h.reviewReport(request('mod1',{queue:'listingReports',id:'r',action:'hold',reason:'reviewed'}))).status,'held');
  assert.equal(data.get('listings/car').status,'paused');assert(data.has('listingModeration/car'));
  await reject(h.releaseListingHold(request('mod1',{listingId:'car',reason:'reviewed'})),'permission-denied');
  await h.releaseListingHold(request('mod2',{listingId:'car',reason:'reviewed'}));assert(!data.has('listingModeration/car'));assert.equal(data.get('listings/car').status,'paused');
  assert([...data.keys()].filter(k=>k.startsWith('moderationAudit/')).length===2);
});
test('write restrictions need two different moderators and protect privileged accounts',async()=>{
  const {h,request}=setup();const body={uid:'alice',active:true,reason:'reviewed'};
  assert.deepEqual(await h.restrictAccount(request('mod1',body)),{active:false,pendingApproval:true});
  await reject(h.restrictAccount(request('mod1',body)),'permission-denied');
  assert.deepEqual(await h.restrictAccount(request('mod2',body)),{active:true,pendingApproval:false});
  let called=false;await reject(h.accountGuard(request('alice'),()=>{called=true;}),'permission-denied');assert(!called);
  assert.equal(await h.accountGuard(request('bob'),()=>1),1);
  await reject(h.restrictAccount(request('mod1',{...body,uid:'dealer'})),'permission-denied');
  await h.restrictAccount(request('mod1',{...body,active:false}));await h.restrictAccount(request('mod2',{...body,active:false}));assert.equal(await h.accountGuard(request('alice'),()=>2),2);
});

test('demo deletion refuses production, nonlocal hosts and unapproved or same-reviewer requests',async()=>{
  const {validateEnvironment,validateRequest,processDemoDeletion}=require('../functions/ops/account-deletion.cjs');
  const env={GCLOUD_PROJECT:'demo-limba',FIRESTORE_EMULATOR_HOST:'127.0.0.1:8082',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099',FIREBASE_STORAGE_EMULATOR_HOST:'127.0.0.1:9199'};
  assert.equal(validateEnvironment(env),'demo-limba');assert.throws(()=>validateEnvironment({...env,GCLOUD_PROJECT:'limba-auto'}));assert.throws(()=>validateEnvironment({...env,FIREBASE_STORAGE_EMULATOR_HOST:'storage.googleapis.com:443'}));
  assert.throws(()=>validateRequest({uid:'alice',status:'approved',reviewedBy:'p',approvedBy:'p'},'alice'));
  assert.throws(()=>validateRequest({uid:'alice',status:'pending',reviewedBy:'p',approvedBy:'q'},'alice'));
  const approved={uid:'alice',status:'approved',reviewedBy:'p',approvedBy:'q'};
  const db={doc:()=>({get:async()=>({data:()=>approved})}),collection:()=>({where:()=>({})})};
  const plan=await processDemoDeletion({db,uid:'alice',env});assert.equal(plan.storagePrefix,'listings/alice/');assert(plan.roots.includes('users'));
  await assert.rejects(processDemoDeletion({db,uid:'alice',env:{...env,GCLOUD_PROJECT:'limba-auto'},execute:true}));
});

test('moderator cannot lift or replace a deletion tombstone',async()=>{const {h,request,data}=setup({'accountRestrictions/alice':{active:true,deletion:true}});for(const actor of ['mod1','mod2'])await reject(h.restrictAccount(request(actor,{uid:'alice',active:false,reason:'reviewed'})),'failed-precondition');assert.deepEqual(data.get('accountRestrictions/alice'),{active:true,deletion:true});});

test('admin console scopes account lookup and dealer decisions, records role-scoped audit only',async()=>{
 const {h,request,data}=setup({'dealerApplications/alice':{companyName:'Example',status:'pending',email:'private'},'dealerApplications/dealer':{status:'pending'},'moderationAudit/foreign':{actor:'privacy',action:'deletion_approved'},'moderationAudit/otherMod':{actor:'mod2',action:'hold'},'accountRestrictions/bob':{active:true,proposal:{active:false,actor:'mod2',expiresAt:9,reason:'private'}}});
 await reject(h.lookupAdminAccount(request('alice',{uid:'bob'},{limbaModerator:true})),'permission-denied');
 const account=await h.lookupAdminAccount(request('mod1',{uid:'bob'}));assert.equal(account.restricted,true);assert(!('email' in account));
 await reject(h.listAdminCases(request('mod1',{queue:'dealers'})),'permission-denied');
 const dealers=await h.listAdminCases(request('dealer',{queue:'dealers'}));assert(!('email' in dealers.items[0].data));
 await reject(h.reviewDealer(request('dealer',{uid:'dealer',decision:'approved',reason:'test'})),'permission-denied');
 await reject(h.reviewDealer(request('mod1',{uid:'alice',decision:'approved',reason:'test'})),'permission-denied');
 await h.reviewDealer(request('dealer',{uid:'alice',decision:'approved',reason:'verified'}));assert.equal(data.get('dealerApplications/alice').status,'approved');
 await reject(h.reviewDealer(request('dealer',{uid:'alice',decision:'rejected',reason:'test'})),'failed-precondition');
 const accounts=await h.listAdminCases(request('mod1',{queue:'accounts'}));assert.equal(accounts.items[0].id,'alice');assert.equal(accounts.next,'next');assert(!('email' in accounts.items[0].data));await reject(h.listAdminCases(request('dealer',{queue:'accounts'})),'permission-denied');
 const audit=await h.listAdminCases(request('mod1',{queue:'audit'}));assert.deepEqual(new Set(audit.items.map(x=>x.data.action)),new Set(['account_lookup','accounts_list','hold']));
 const auditDealer=await h.listAdminCases(request('dealer',{queue:'audit'}));assert.deepEqual(auditDealer.items.map(x=>x.data.action),['dealer_approved']);
 const restrictions=await h.listAdminCases(request('mod1',{queue:'restrictions'}));assert(!('reason' in restrictions.items[0].data.proposal));
 await reject(h.listAdminCases(request('alice',{queue:'audit'})),'permission-denied');
});


test('dealer revocation requires two independent admins, pauses only active dealer inventory and audits decisions',async()=>{
 const {h,request,data}=setup({'dealerApplications/alice':{status:'approved'},'dealerPackageAssignments/alice':{packageId:'example',expiresAt:Date.now()+10000},'listings/one':{uid:'alice',sellerType:'dealer',status:'active'},'listings/two':{uid:'alice',sellerType:'privateSeller',status:'active'},'listings/three':{uid:'bob',sellerType:'dealer',status:'active'},'listings/four':{uid:'alice',sellerType:'dealer',status:'sold'}});
 const body={uid:'alice',reason:'Review confirmed'};
 await reject(h.revokeDealer(request('mod1',body)),'permission-denied');
 assert.deepEqual(await h.revokeDealer(request('dealer',body)),{status:'approved',pendingApproval:true});
 assert.equal(data.get('listings/one').status,'active');
 const second={...body,proposalId:data.get('dealerRevocationProposals/alice').id};
 assert(!('revocationProposal' in data.get('dealerApplications/alice')));
 await reject(h.revokeDealer(request('dealer',second)),'permission-denied');
 await reject(h.revokeDealer(request('dealer2',body)),'failed-precondition');
 data.set('accountRestrictions/dealer',{active:true});await reject(h.revokeDealer(request('dealer2',second)),'permission-denied');data.delete('accountRestrictions/dealer');
 assert.deepEqual(await h.revokeDealer(request('dealer2',second)),{status:'revoked',pendingApproval:false,pausedListings:1});
 assert.equal(data.get('dealerApplications/alice').status,'revoked');assert(!data.has('dealerPackageAssignments/alice'));assert.equal(data.get('listings/one').status,'paused');assert.equal(data.get('listings/two').status,'active');assert.equal(data.get('listings/three').status,'active');assert.equal(data.get('listings/four').status,'sold');
 await reject(h.revokeDealer(request('dealer2',body)),'failed-precondition');
 const audit=await h.listAdminCases(request('dealer',{queue:'audit'}));assert(audit.items.some(x=>x.data.action==='dealer_revoked'));assert(audit.items.some(x=>x.data.action==='dealer_revocation_proposed'));
});
test('dealer revocation does not partially modify inventory over transaction cap',async()=>{
 const initial={'dealerApplications/alice':{status:'approved'}};for(let i=0;i<101;i++)initial['listings/car'+i]={uid:'alice',sellerType:'dealer',status:'active'};
 const {h,request,data}=setup(initial);const body={uid:'alice',reason:'Review confirmed'};await h.revokeDealer(request('dealer',body));await reject(h.revokeDealer(request('dealer2',{...body,proposalId:data.get('dealerRevocationProposals/alice').id})),'resource-exhausted');assert.equal(data.get('dealerApplications/alice').status,'approved');assert([...data.entries()].filter(([k])=>k.startsWith('listings/')).every(([,row])=>row.status==='active'));
});

test('manual dealer packages: role check, immutable catalog ID, assignment expiry, private read and retirement',async()=>{
 const {h,request,data}=setup({'dealerApplications/alice':{status:'approved'}});
 const catalog={packageId:'operatorPlan',name:'Operator plan',active:true,reason:'Approved configuration'};
 await reject(h.saveDealerPackage(request('mod1',catalog)),'permission-denied');await h.saveDealerPackage(request('dealer',catalog));await reject(h.saveDealerPackage(request('dealer',catalog)),'failed-precondition');
 const assignment={uid:'alice',packageId:'operatorPlan',durationDays:30,reason:'Verified agreement'};
 await reject(h.assignDealerPackage(request('dealer',{...assignment,uid:'dealer'})),'permission-denied');await reject(h.assignDealerPackage(request('dealer',{...assignment,durationDays:366})),'invalid-argument');await reject(h.assignDealerPackage(request('dealer',{...assignment,uid:'bob'})),'failed-precondition');
 await h.assignDealerPackage(request('dealer',assignment));assert.equal((await h.getDealerPackage(request('alice'))).package.name,'Operator plan');await reject(h.getDealerPackage(request('bob')),'permission-denied');
 assert.equal((await h.listAdminCases(request('dealer',{queue:'packages'}))).items[0].id,'operatorPlan');await reject(h.listAdminCases(request('alice',{queue:'packageAssignments'})),'permission-denied');
 data.get('dealerPackageAssignments/alice').expiresAt=Date.now()-1;assert.equal((await h.getDealerPackage(request('alice'))).package,null);await h.assignDealerPackage(request('dealer',assignment));
 await h.saveDealerPackage(request('dealer',{...catalog,active:false}));assert.equal((await h.getDealerPackage(request('alice'))).package,null);await reject(h.saveDealerPackage(request('dealer',catalog)),'failed-precondition');
 await h.assignDealerPackage(request('dealer',{uid:'alice',remove:true,reason:'Contract ended'}));assert(!data.has('dealerPackageAssignments/alice'));
});


test('malformed deletion reviews never establish an account restriction',async()=>{
 for(const reviewedBy of [null,'alice','privacy2']){const {h,request,data}=setup({'privacyDeletionRequests/alice':{uid:'alice',status:'in_review',reviewedBy}});await reject(h.approveDeletion(request('privacy2',{uid:'alice'})),'permission-denied');assert(!data.has('accountRestrictions/alice'));}
});


test('disabled fraud hints do not load server-only analysis or return stored hints',async()=>{
 const {h,request}=setup({'reports/r':{listingId:'car',reporterUid:'alice',riskHints:['untrusted']}});
 const result=await h.listAdminCases(request('mod1',{queue:'listingReports'}));assert.equal(result.items.length,1);assert.equal(result.items[0].data.riskHints,undefined);
});


test('demo deletion rechecks owned residuals after Auth removal and safely resumes',async()=>{
 const {processDemoDeletion}=require('../functions/ops/account-deletion.cjs');
 const env={GCLOUD_PROJECT:'demo-limba',FIRESTORE_EMULATOR_HOST:'127.0.0.1:8082',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099',FIREBASE_STORAGE_EMULATOR_HOST:'127.0.0.1:9199'};
 const data=new Map([['privacyDeletionRequests/alice',{uid:'alice',status:'approved',reviewedBy:'p',approvedBy:'q'}],
 ['chatThreads/legacy',{participants:[],buyerUid:'alice',sellerUid:'bob',lastSenderUid:'alice',lastMessage:'mine'}],
 ['chatThreads/legacy/messages/own',{senderUid:'alice',text:'mine'}],
 ['chatThreads/legacy/messages/other',{senderUid:'bob',text:'retain'}],
 ['chatThreads/unrelated',{participants:['bob','carol'],buyerUid:'bob',sellerUid:'carol',blockedBy:['bob','alice'],lastSenderUid:'alice',lastMessage:'mine'}]]);
 const snap=path=>({id:path.split('/').at(-1),ref:doc(path),exists:data.has(path),data:()=>data.get(path)});
 function doc(path){return {path,get:async()=>snap(path),delete:async()=>data.delete(path),update:async patch=>data.set(path,{...data.get(path),...patch}),listCollections:async()=>[],collection:name=>query(path+'/'+name)};}
 function query(path,group=false,filters=[],cap=Infinity){return {where:(f,o,v)=>query(path,group,[...filters,[f,o,v]],cap),limit:n=>query(path,group,filters,n),get:async()=>({docs:[...data.keys()].filter(p=>(group?p.split('/').at(-2)===path:p.slice(0,p.lastIndexOf('/'))===path)&&filters.every(([f,o,v])=>o==='array-contains'?data.get(p)[f]?.includes(v):data.get(p)[f]===v)).slice(0,cap).map(snap)})};}
 const db={doc,collection:path=>query(path),collectionGroup:path=>query(path,true),recursiveDelete:async ref=>data.delete(ref.path),runTransaction:async work=>work({get:ref=>ref.get(),set:(ref,patch)=>ref.update(patch),update:(ref,patch)=>ref.update(patch)})};
 let present=true;
 const missing=()=>Object.assign(new Error('Missing'),{code:'auth/user-not-found'});
 const auth={updateUser:async()=>{},revokeRefreshTokens:async()=>{},getUser:async()=>{if(!present)throw missing();return {uid:'alice'};},deleteUser:async()=>{if(!present)throw missing();present=false;data.set('trustEvidence/late',{uid:'alice'});}};
 const bucket={name:'demo-limba.appspot.com',deleteFiles:async()=>{},getFiles:async()=>[[]]};
 const args={db,auth,bucket,uid:'alice',env,execute:true,serverTimestamp:()=>123};
 await assert.rejects(processDemoDeletion(args),/Late owned data/);
 const request=data.get('privacyDeletionRequests/alice');
 assert.equal(request.status,'processing');assert(!request.completedSteps.includes('ownedDocuments'));assert(request.completedSteps.includes('deleteAuth'));
 assert.equal((await processDemoDeletion(args)).status,'completed');
 assert(!data.has('trustEvidence/late'));assert.equal(present,false);
 assert(!data.has('chatThreads/legacy/messages/own'));assert.equal(data.get('chatThreads/legacy/messages/other').text,'retain');
 assert.equal(data.get('chatThreads/legacy').buyerUid,'deleted-account');assert.deepEqual(data.get('chatThreads/legacy').blockedBy,['deleted-account']);
 assert.deepEqual(data.get('chatThreads/unrelated').participants,['bob','carol']);assert.deepEqual(data.get('chatThreads/unrelated').blockedBy,['bob']);assert.equal(data.get('chatThreads/unrelated').lastSenderUid,'');
});
