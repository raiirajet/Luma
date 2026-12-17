const test=require('node:test'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore,Timestamp}=require('firebase-admin/firestore');
const sharp=require('sharp');
const {vehiclePassHandlers,fields}=require('../vehicle-pass');
const {passKey,DAY}=require('../vehicle-pass-model');
const {validateEvidence}=require('../trust-review');
const {privacyModerationHandlers}=require('../privacy-moderation');
test('vehicle pass validates calendar, mileage and private VIN; PDF is explicitly refused',async()=>{
 const now=Date.parse('2026-12-16T12:00:00Z'),base={kind:'identification',date:'2025-01-01',mileage:0,notes:'private',vin:'WVWZZZ1JZXW000001',public:false};
 assert.equal(fields(base,now).vin,base.vin);
 for(const patch of [{date:'2025-02-30'},{date:'2027-01-01'},{mileage:-1},{mileage:1.5},{kind:'repair'},{vin:'123'},{public:'yes'}])assert.throws(()=>fields({...base,...patch},now),{code:'invalid-argument'});
 await assert.rejects(validateEvidence(Buffer.from('%PDF-1.7\n%%EOF').toString('base64')),{code:'invalid-argument',details:{reason:'pdf-review-unsupported'}});
});
test('vehicle pass owner isolation, redaction, temporary grants, expiry and listing generation',{skip:!process.env.FIRESTORE_EMULATOR_HOST},async t=>{
 const project='demo-pass-'+randomUUID().slice(0,8),app=initializeApp({projectId:project},project);t.after(()=>deleteApp(app));
 const db=getFirestore(app);let now=Date.now();
 let onAuthRead=null;const disabled=new Set();
 const auth={getUser:async uid=>{if(onAuthRead)await onAuthRead(uid);return {uid,emailVerified:true,disabled:disabled.has(uid)};}};
 const h=vehiclePassHandlers(db,auth,{clock:()=>now});
 const req=(uid,data)=>({auth:{uid,token:{email_verified:true,auth_time:Math.floor(now/1000)}},data:{listingId:'car',...data}});
 const flags=db.doc('marketplaceRelease/v1_9'),listing=db.doc('listings/car');
 const original={uid:'owner',category:'vehicles',status:'active',createdAt:Timestamp.fromMillis(now-1000)};
 await listing.set(original);await flags.set({limbaVehiclePassEnabled:false});
 const jpeg=(await sharp({create:{width:600,height:400,channels:3,background:'white'}}).jpeg().toBuffer()).toString('base64');
 const form={action:'add',kind:'identification',date:'2025-01-01',mileage:70000,notes:'PRIVATE-NOTE',vin:'WVWZZZ1JZXW000001',public:true,consent:true,base64:jpeg};
 await assert.rejects(h.action(req('owner',form)),{code:'failed-precondition'});
 await flags.update({limbaVehiclePassEnabled:true});
 await assert.rejects(h.action(req('stranger',form)),{code:'permission-denied'});
 const {id}=await h.action(req('owner',form));
 const {id:privateId}=await h.action(req('owner',{...form,kind:'service',vin:'',public:false}));
 const buyer=(await h.action(req('buyer',{action:'list'}))).entries;
 assert.equal(buyer.length,1);assert.equal(buyer[0].status,'document_filed');assert.equal(buyer[0].canRead,false);
 assert(!JSON.stringify(buyer).includes(form.vin));assert(!JSON.stringify(buyer).includes(form.notes));assert(!Object.hasOwn(buyer[0],'notes'));
 await assert.rejects(h.action(req('buyer',{action:'read',entryId:id})),{code:'permission-denied'});
 const share={action:'share',entryId:privateId,recipientUid:'buyer',consent:true};
 await assert.rejects(h.action(req('buyer',share)),{code:'permission-denied'});
 await h.action(req('owner',share));
 const proof=db.doc('vehiclePassEvidence/'+privateId),grantDoc=db.doc('vehiclePassGrants/'+privateId),originalProof=(await proof.get()).data();
 await proof.update({listingId:'foreign'});await assert.rejects(h.action(req('buyer',{action:'read',entryId:privateId})),{code:'permission-denied'});await proof.set(originalProof);
 await proof.update({bytes:Buffer.from('%PDF-1.7')});await assert.rejects(h.action(req('owner',{action:'read',entryId:privateId})),{code:'permission-denied'});await proof.set(originalProof);
 const originalGrant=(await grantDoc.get()).data();await grantDoc.update({listingId:'foreign'});await assert.rejects(h.action(req('buyer',{action:'read',entryId:privateId})),{code:'permission-denied'});
 assert.equal((await h.action(req('owner',{action:'list'}))).entries.find(x=>x.id===privateId).recipientUid,null);
 await grantDoc.set(originalGrant);
 disabled.add('owner');
 await assert.rejects(h.action(req('buyer',{action:'list'})),{code:'permission-denied'});
 await assert.rejects(h.action(req('buyer',{action:'read',entryId:privateId})),{code:'permission-denied'});
 disabled.delete('owner');
 assert.equal((await h.action(req('buyer',{action:'list'}))).entries.length,2);
 assert.equal((await h.action(req('buyer',{action:'read',entryId:privateId}))).mime,'image/jpeg');
 let ownerReads=0;onAuthRead=async uid=>{if(uid==='owner'&&++ownerReads===2)disabled.add('owner');};
 try{await assert.rejects(h.action(req('buyer',{action:'read',entryId:privateId})),{code:'permission-denied'});}finally{onAuthRead=null;disabled.delete('owner');}
 let buyerReads=0;onAuthRead=async uid=>{if(uid==='buyer'&&++buyerReads===2)await db.doc('vehiclePassGrants/'+privateId).delete();};
 try{await assert.rejects(h.action(req('buyer',{action:'read',entryId:privateId})),{code:'permission-denied'});}finally{onAuthRead=null;}
 await h.action(req('owner',share));
 await assert.rejects(h.action(req('stranger',{action:'read',entryId:privateId})),{code:'permission-denied'});
 await db.doc('accountRestrictions/owner').set({active:true});
 await assert.rejects(h.action(req('buyer',{action:'read',entryId:privateId})),{code:'permission-denied'});
 await db.doc('accountRestrictions/owner').delete();
 const privacy=privacyModerationHandlers(db,auth);
 assert.equal((await privacy.exportPersonalData(req('owner',{scope:'vehiclePassEntries'}))).items.length,2);
 assert.equal((await privacy.exportPersonalData(req('buyer',{scope:'vehiclePassEvidence'}))).items.length,0);
 const ownEvidence=async()=> (await privacy.exportPersonalData(req('owner',{scope:'vehiclePassEvidence'}))).items.find(x=>x.id===privateId).data;
 assert.equal((await ownEvidence()).mime,'image/jpeg');
 const entryRef=db.doc('vehiclePassEntries/'+privateId),savedEntry=(await entryRef.get()).data();
 for(const patch of [{uid:'stranger'},{passKey:'foreign'},{evidenceExpiresAt:Timestamp.fromMillis(now+1000)}]){
  await entryRef.update(patch);assert.equal((await ownEvidence()).base64,null);await entryRef.set(savedEntry);
 }
 await entryRef.delete();assert.equal((await ownEvidence()).base64,null);await entryRef.set(savedEntry);
 assert.equal((await ownEvidence()).mime,'image/jpeg');
 let exportReads=0;onAuthRead=async uid=>{if(uid==='owner'&&++exportReads===2)disabled.add(uid);};
 try{await assert.rejects(ownEvidence(),{code:'permission-denied'});}finally{onAuthRead=null;disabled.delete('owner');}
 const received=(await privacy.exportPersonalData(req('buyer',{scope:'vehiclePassReceived'}))).items;
 assert.equal(received.length,1);assert.equal(received[0].data.entryId,privateId);assert(!Object.hasOwn(received[0].data,'ownerUid'));
 assert.equal((await privacy.exportPersonalData(req('stranger',{scope:'vehiclePassReceived'}))).items.length,0);
 const accesses=(await privacy.exportPersonalData(req('buyer',{scope:'vehiclePassAccessAudit'}))).items;
 assert(accesses.some(x=>x.data.action==='read'));assert(accesses.every(x=>!Object.hasOwn(x.data,'uid')&&!Object.hasOwn(x.data,'entryId')));
 await flags.update({limbaVehiclePassEnabled:false});
 await h.action(req('owner',{action:'unshare',entryId:privateId}));
 await flags.update({limbaVehiclePassEnabled:true});
 await assert.rejects(h.action(req('buyer',{action:'read',entryId:privateId})),{code:'permission-denied'});
 await h.action(req('owner',share));now+=DAY;
 await assert.rejects(h.action(req('buyer',{action:'read',entryId:privateId})),{code:'permission-denied'});
 now+=30*DAY;
 assert.equal((await h.action(req('buyer',{action:'list'}))).entries[0].status,'seller_claim');
 await assert.rejects(h.action(req('owner',{action:'read',entryId:id})),{code:'permission-denied'});
 // Owner can remove expired entries before TTL, without enabling sharing or reading.
 const expiredEntry=db.doc('vehiclePassEntries/'+privateId);
 await expiredEntry.update({purgeAt:Timestamp.fromMillis(now-1)});
 await assert.rejects(h.action(req('buyer',{action:'remove',entryId:privateId})),{code:'permission-denied'});
 await h.action(req('owner',{action:'unshare',entryId:privateId}));
 await h.action(req('owner',{action:'remove',entryId:privateId}));
 assert.equal((await expiredEntry.get()).exists,false);assert.equal((await proof.get()).exists,false);
 await listing.set({...original,createdAt:Timestamp.fromMillis(now)});
 assert.equal((await h.action(req('owner',{action:'list'}))).entries.length,0);
 await h.deleted({params:{listingId:'car'},data:{data:()=>original}});
 assert.equal((await db.doc('vehiclePassEvidence/'+id).get()).exists,false);
 assert.equal((await db.doc('vehiclePassEntries/'+privateId).get()).exists,false);
 assert.equal((await db.doc('vehiclePassGrants/'+privateId).get()).exists,false);
});

test('private evidence rejects empty and non-JPEG data and mismatched expiration',()=>{
 const {boundedJpeg}=require('../private-evidence-format'),{exportEvidence,evidenceValid,grantValid}=require('../vehicle-pass-model');
 const now=1000,stamp=Timestamp.fromMillis,bytes=Buffer.from([255,216,255,217,0]);
 assert.equal(boundedJpeg(bytes),false);assert.equal(boundedJpeg(Buffer.from('%PDF-1.7')),false);assert.equal(boundedJpeg(Buffer.alloc(0)),false);
 const jpg=Buffer.from([255,216,255,255,217]);assert.equal(boundedJpeg(jpg),true); // markers only; no decode claim
 const entry={uid:'owner',id:'proof',passKey:'key',listingId:'car',evidenceExpiresAt:stamp(now+10000),purgeAt:stamp(now+20000)};
 const proof={uid:'owner',entryId:'proof',passKey:'key',listingId:'car',bytes:jpg,expiresAt:stamp(now+10000)};
 assert.equal(evidenceValid(proof,entry,now),true);assert.equal(evidenceValid({...proof,expiresAt:stamp(now+10001)},entry,now),false);
 assert.equal(grantValid({recipientUid:'buyer',ownerUid:'owner',entryId:'proof',passKey:'key',listingId:'car',expiresAt:stamp(now+10001)},entry,'buyer',now),false);
 assert.equal(exportEvidence({...proof,bytes:Buffer.from('bad')},now).base64,null);
});
