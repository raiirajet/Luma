const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
class HttpsError extends Error { constructor(code,message){super(message);this.code=code;} }
const load=Module._load;
Module._load=function(name,...args){
 if(name==='firebase-admin/firestore')return {FieldValue:{serverTimestamp:()=>123}};
 if(name==='firebase-functions/v2/https')return {HttpsError};
 return load.call(this,name,...args);
};
let chatHandlers,stableId;
try{({chatHandlers}=require('../functions/chat'));({stableId}=require('../functions/model'));}finally{Module._load=load;}
function database(){
 const rows=new Map();let writes=0;
 const ref=path=>({path,collection:name=>ref(`${path}/${name}`),doc:id=>ref(`${path}/${id}`)});
 const snapshot=r=>({exists:rows.has(r.path),get:k=>rows.get(r.path)?.[k],data:()=>rows.get(r.path)});
 const db={collection:ref,runTransaction:async fn=>{let writing=false;const ops=[];const put=(r,v,merge)=>{writing=true;ops.push(()=>{rows.set(r.path,merge?{...rows.get(r.path),...v}:v);writes++})};const value=await fn({get:async r=>{assert(!writing,'Firestore reads must precede writes');return snapshot(r)},set:(r,v)=>put(r,v,false),create:(r,v)=>{assert(!rows.has(r.path));put(r,v,false)},update:(r,v)=>put(r,v,true)});ops.forEach(op=>op());return value;}};
 rows.set('listings/car',{uid:'seller',category:'vehicles',status:'active',title:'Vehicle',sellerType:'privateSeller'});
 return {rows,db,get writes(){return writes}};
}
const req=(uid,data,verified=true)=>({auth:{uid,token:{email_verified:verified}},data});
test('chat sequence, monotone participant receipts, retries and unauthorized reads',async()=>{
 const mock=database(),chat=chatHandlers(mock.db);
 const {threadId}=await chat.startListingChat(req('buyer',{listingId:'car'}));
 const threadPath=`chatThreads/${threadId}`;
 const send=async(uid,id)=>chat.sendListingMessage(req(uid,{threadId,messageId:id,text:'test'}));
 const first=await send('buyer','one'),second=await send('seller','two'),third=await send('buyer','three');
 assert.equal(mock.rows.get(threadPath).messageSequence,3);
 assert.equal(mock.rows.get(`${threadPath}/messages/${first.messageId}`).sequence,1);
 assert.equal(mock.rows.get(`${threadPath}/messages/${third.messageId}`).sequence,3);
 assert.deepEqual(await send('buyer','one'),first);assert.equal(mock.rows.get(threadPath).messageSequence,3);
 const mark=(uid,messageId)=>chat.markListingChatRead(req(uid,{threadId,messageId}));
 await assert.rejects(mark('intruder',first.messageId),{code:'permission-denied'});
 await assert.rejects(mark('buyer',first.messageId),{code:'failed-precondition'});
 await assert.rejects(mark('seller','missing'),{code:'failed-precondition'});
 await assert.rejects(chat.markListingChatRead(req('seller',{threadId,messageId:first.messageId},false)),{code:'failed-precondition'});
 assert.deepEqual(await mark('seller',third.messageId),{sequence:3});const writes=mock.writes;
 assert.deepEqual(await mark('seller',first.messageId),{sequence:3});assert.equal(mock.writes,writes);
 assert.deepEqual(await mark('buyer',second.messageId),{sequence:2});
 assert.equal(mock.rows.get(threadPath).sellerReadSequence,3);assert.equal(mock.rows.get(threadPath).buyerReadSequence,2);
 mock.rows.set('accountRestrictions/seller',{active:true});
 await assert.rejects(mark('seller',third.messageId),{code:'permission-denied'});
 await assert.rejects(send('seller','four'),{code:'permission-denied'});
});
test('legacy messages do not create fabricated receipts',async()=>{
 const mock=database(),chat=chatHandlers(mock.db);
 const {threadId}=await chat.startListingChat(req('buyer',{listingId:'car'}));
 mock.rows.set(`chatThreads/${threadId}/messages/legacy`,{senderUid:'buyer',text:'old'});
 await assert.rejects(chat.markListingChatRead(req('seller',{threadId,messageId:'legacy'})),{code:'failed-precondition'});
 const {messageId}=await chat.sendListingMessage(req('buyer',{threadId,messageId:'new',text:'new'}));
 assert.equal(mock.rows.get(`chatThreads/${threadId}/messages/${messageId}`).sequence,1);
});
// Load delivery with the same minimal doubles; no actual FCM or Firebase calls.
let deliveryHandlers;
Module._load=function(name,...args){
 if(name==='firebase-admin/firestore')return {FieldValue:{},Timestamp:{fromMillis:n=>({toMillis:()=>n})}};
 if(name==='firebase-functions')return {logger:{error(){},warn(){},info(){}}};
 if(name==='firebase-functions/v2/https')return {HttpsError};
 return load.call(this,name,...args);
};
try{({deliveryHandlers}=require('../functions/marketplace-delivery'));}finally{Module._load=load;}
test('dealer daily dashboard remains private, bounded and backward compatible',async()=>{
 const db={collection:name=>({doc:id=>({get:async()=>({get:k=>id==='dealer'&&k==='status'?'approved':undefined}),collection:()=>({doc:day=>day})})}),getAll:async(...days)=>days.map((_,i)=>({get:k=>k==='views'?i:k==='inquiries'?1:undefined}))};
 const delivery=deliveryHandlers(db,null,null,()=>Date.UTC(2026,11,14));
 await assert.rejects(delivery.getDealerStatistics(req('outsider',{days:7,uid:'dealer'})),{code:'permission-denied'});
 await assert.rejects(delivery.getDealerStatistics(req('dealer',{days:90})),{code:'invalid-argument'});
 const old=await delivery.getDealerStatistics(req('dealer',{days:7}));assert.deepEqual(old,{views:21,inquiries:7,days:7});
 const detail=await delivery.getDealerStatistics(req('dealer',{days:7,includeDaily:true}));assert.equal(detail.daily.length,7);assert.equal(detail.daily[0].date,'2026-12-08');assert.equal(detail.daily[6].date,'2026-12-14');assert.equal(detail.daily.reduce((n,r)=>n+r.views,0),old.views);
});
test('push ignores acknowledged chat messages and restricted recipients before FCM',async()=>{
 const now=Date.now(), stamp={toMillis:()=>now-100}; let restricted=true, read=2, sends=0;
 const db={collection:name=>({doc:id=>({get:async()=>({data:()=>name==='chatThreads'?{buyerUid:'buyer',sellerUid:'seller',participants:['buyer','seller'],listingId:'car',blockedBy:[],sellerReadSequence:read}:name==='listings'?{status:'active',category:'vehicles',uid:'seller'}:null,get:k=>name==='androidPushAccounts'&&k==='installations'?[{updatedAt:stamp,messagesSince:stamp,installationId:'device',token:'example-token'}]:name==='accountRestrictions'&&k==='active'?restricted:undefined})})})};
 const delivery=deliveryHandlers(db,{send:async()=>{sends++}},null,()=>now);
 const event=sequence=>({params:{threadId:'thread',messageId:'message'},data:{data:()=>({senderUid:'buyer',sequence,createdAt:stamp})}});
 await delivery.deliverChatMessagePush(event(2));assert.equal(sends,0);
 read=0;await delivery.deliverChatMessagePush(event(3));assert.equal(sends,0);
});

test('custom dealer-statistics window requires currently active package and preserves 7/30-day standard access',async()=>{
 const now=Date.UTC(2026,11,14);let expiresAt=now+10000,active=true,restricted=false;const rows={'dealerApplications/dealer':{status:'approved'}};
 const db={collection:name=>({doc:id=>({get:async()=>{const data=name==='dealerPackageAssignments'?{packageId:'p',expiresAt}:name==='dealerPackageCatalog'?{name:'Plan',active}:name==='accountRestrictions'?{active:restricted}:rows[name+'/'+id];return {get:k=>data?.[k],data:()=>data};},collection:()=>({doc:day=>day})})}),getAll:async(...days)=>days.map(()=>({get:()=>1}))};
 const d=deliveryHandlers(db,null,null,()=>now);assert.equal((await d.getDealerStatistics(req('dealer',{days:14}))).days,14);expiresAt=now;await assert.rejects(d.getDealerStatistics(req('dealer',{days:14})),{code:'permission-denied'});assert.equal((await d.getDealerStatistics(req('dealer',{days:7}))).days,7);expiresAt=now+10000;active=false;await assert.rejects(d.getDealerStatistics(req('dealer',{days:14})),{code:'permission-denied'});restricted=true;await assert.rejects(d.getDealerStatistics(req('dealer',{days:30})),{code:'permission-denied'});
});
