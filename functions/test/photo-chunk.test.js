const assert=require('node:assert/strict');
const {test}=require('node:test');
const {Readable}=require('node:stream');
const {createHash,randomUUID,randomBytes}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore,Timestamp}=require('firebase-admin/firestore');
const sharp=require('sharp');
const {marketHandlers,validateChunkManifest}=require('../marketplace-security');
const hash=b=>createHash('sha256').update(b).digest('hex'),size=512*1024;
test('fixed chunk manifest rejects excess, incomplete and malformed input',()=>{
 const digest='a'.repeat(64);
 assert.deepEqual(validateChunkManifest([{size:1,hashes:[digest]}],1),[{size:1,hashes:[digest]}]);
 for(const bad of [[{size:0,hashes:[]}],[{size:5*1024*1024,hashes:Array(10).fill(digest)}],[{size:size+1,hashes:[digest]}],[{size:1,hashes:['bad']}],[{size:1,hashes:[digest],unknown:true}]]){
  assert.throws(()=>validateChunkManifest(bad,1),{code:'invalid-argument'});
 }
});
test('chunk upload is private, resumes acknowledged bytes, verifies full digest and cleans staging',{skip:!process.env.FIRESTORE_EMULATOR_HOST},async t=>{
 const project='demo-chunk-'+randomUUID().slice(0,8),app=initializeApp({projectId:project},project);t.after(()=>deleteApp(app));
 const db=getFirestore(app),objects=new Map();
 const bucket={name:'limba-auto.firebasestorage.app',file:(path,options)=>({
  save:async(bytes,opts)=>{if(objects.has(path))throw Object.assign(Error('exists'),{code:412});objects.set(path,{bytes:Buffer.from(bytes),meta:{...opts.metadata,generation:'1',size:String(bytes.length),timeCreated:new Date(0).toISOString()}});},
  getMetadata:async()=>[objects.get(path).meta],
  createReadStream:()=>{assert.equal(options.generation,'1');return Readable.from([Buffer.from(objects.get(path).bytes)]);}
 }),getFiles:async({prefix})=>[[...objects].filter(([path])=>path.startsWith(prefix)).map(([path,o])=>({metadata:o.meta,delete:async()=>objects.delete(path)}))]};
 const market=marketHandlers(db,bucket),request=(uid,data)=>({auth:{uid,token:{email_verified:true}},data});
 const bytes=await sharp(randomBytes(1000*1000*3),{raw:{width:1000,height:1000,channels:3}}).jpeg({quality:95}).toBuffer();
 assert.ok(bytes.length>size&&bytes.length<5*1024*1024);
 const parts=[];for(let i=0;i<bytes.length;i+=size)parts.push(bytes.subarray(i,i+size));
 const payload={count:1,resumeKey:'a'.repeat(64),manifest:[hash(bytes)],chunkManifest:[{size:bytes.length,hashes:parts.map(hash)}]};
 const release=db.doc('marketplaceRelease/v1_9');await release.set({listingUploadResumeEnabled:true,listingUploadChunkEnabled:false,rulePhotoWritesEnabled:true});
 const disabled=await market.reserveListingUpload(request('disabled',payload));assert.equal(disabled.chunked,false);
 await release.update({listingUploadChunkEnabled:true});
 const first=await market.reserveListingUpload(request('owner',payload));assert.equal(first.chunked,true);
 const id=first.listingId,send=i=>({listingId:id,slot:0,action:'chunk',index:i,base64:parts[i].toString('base64')}),finish={listingId:id,slot:0,action:'finish'};
 await assert.rejects(market.uploadListingPhoto(request('other',send(0))),{code:'failed-precondition'});
 await assert.rejects(market.uploadListingPhoto(request('owner',{...send(0),index:parts.length})));
 await assert.rejects(market.uploadListingPhoto(request('owner',{...send(0),slot:1})));
 await assert.rejects(market.uploadListingPhoto(request('owner',{...send(0),base64:Buffer.alloc(parts[0].length).toString('base64')})),{code:'failed-precondition'});
 const deletion=db.doc('privacyDeletionRequests/owner');
 await deletion.set({status:'approved'});
 await assert.rejects(market.reserveListingUpload(request('owner',payload)),{code:'permission-denied'});
 await assert.rejects(market.uploadListingPhoto(request('owner',send(0))),{code:'permission-denied'});
 await assert.rejects(market.uploadListingPhoto(request('owner',finish)),{code:'permission-denied'});
 await assert.rejects(market.uploadListingPhoto(request('owner',{listingId:id,slot:0,mimeType:'image/jpeg',base64:bytes.toString('base64')})),{code:'permission-denied'});
 assert.equal(objects.size,0);
 await deletion.set({status:'pending'});
 await market.uploadListingPhoto(request('owner',send(0)));
 await market.uploadListingPhoto(request('owner',send(0)));
 const resumed=await market.reserveListingUpload(request('owner',payload));assert.deepEqual(resumed.uploadedChunks,{'0':[0]});
 assert.equal((await db.doc('marketplaceQuotas/owner/marketplaceQuotaWindows/photoChunk').get()).get('day.count'),1);
 await assert.rejects(market.uploadListingPhoto(request('owner',finish)),{code:'failed-precondition'});
 for(let i=1;i<parts.length;i++)await market.uploadListingPhoto(request('owner',send(i)));
 const path='listings/owner/'+id+'/upload-chunks/0/0.bin';
 assert.equal(objects.get(path).meta.metadata.firebaseStorageDownloadTokens,undefined);
 const original=objects.get(path).bytes;objects.get(path).bytes=Buffer.from(original);objects.get(path).bytes[0]^=1;
 await assert.rejects(market.uploadListingPhoto(request('owner',finish)),{code:'failed-precondition'});
 objects.get(path).bytes=original;
 await release.update({listingUploadChunkEnabled:false});
 await assert.rejects(market.uploadListingPhoto(request('owner',finish)),{code:'failed-precondition'});
 await release.update({listingUploadChunkEnabled:true});
 const result=await market.uploadListingPhoto(request('owner',finish));assert.equal(result.images.length,1);assert.ok(!result.images[0].includes('token='));
 assert.deepEqual(await market.uploadListingPhoto(request('owner',finish)),result);
 const grant=db.doc('listingUploads/'+id);await db.doc('listings/'+id).set({uid:'owner'});
 await grant.update({used:true,cleanupAt:Timestamp.fromMillis(0)});
 await market.cleanupUploads();assert.equal([...objects.keys()].filter(p=>p.includes('/upload-chunks/')).length,0);assert.ok(objects.has('listings/owner/'+id+'/clean-0.jpg'));
});
