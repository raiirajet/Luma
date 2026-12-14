const test=require('node:test');const assert=require('node:assert/strict');
const {classifyPhoto,inventory}=require('../functions/ops/photo-token-inventory.cjs');
const env={GCLOUD_PROJECT:'demo-limba',FIRESTORE_EMULATOR_HOST:'127.0.0.1:8082',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099',FIREBASE_STORAGE_EMULATOR_HOST:'127.0.0.1:9199'};
const name='listings/alice/car/clean-0.jpg',metadata={metadata:{firebaseStorageDownloadTokens:'secret-fixture-token'}},bucketName='demo-limba.appspot.com',listing={uid:'alice',status:'active',image:`https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(name)}?alt=media&token=fixture`};
test('token inventory classifies privacy risk',()=>{
 assert.equal(classifyPhoto(name,metadata,listing,false,bucketName),'activeToken');assert.equal(classifyPhoto(name,metadata,listing,true,bucketName),'nonPublicToken');assert.equal(classifyPhoto(name,metadata,{...listing,status:'paused'},false,bucketName),'nonPublicToken');assert.equal(classifyPhoto(name,metadata,{uid:'bob'},false),'orphanToken');assert.equal(classifyPhoto(name,{},listing,false,bucketName),'noToken');assert.equal(classifyPhoto(name,metadata,{...listing,image:null},false,bucketName),'orphanToken');assert.equal(classifyPhoto('unrecognised',metadata,listing,false),'unknownPath');
});
test('inventory bounded, paginated, refuses production and returns aggregate counts only',async()=>{
 const db={doc:p=>p,getAll:async()=>[{data:()=>listing},{exists:true}]};let calls=0;
 const bucket={name:bucketName,getFiles:async options=>{calls++;assert.equal(options.maxResults,100);return [[{name,getMetadata:async()=>[metadata]}],options.pageToken?null:{pageToken:'next'}];}};
 await assert.rejects(inventory({db,bucket,env:{...env,GCLOUD_PROJECT:'limba-auto'}}));assert.equal(calls,0);
 const first=await inventory({db,bucket,env,maxPages:1});assert.equal(first.complete,false);assert.equal(first.counts.nonPublicToken,1);
 const result=await inventory({db,bucket,env});assert.equal(result.complete,true);assert.equal(result.counts.nonPublicToken,2);assert(!JSON.stringify(result).includes('secret-fixture-token'));assert(!JSON.stringify(result).includes('alice'));
});
const Module=require('node:module'),load=Module._load;
class HttpsError extends Error{constructor(code,message){super(message);this.code=code;}}
Module._load=function(id,...args){if(id==='firebase-functions/v2/https')return{HttpsError};if(id==='firebase-admin/firestore')return{FieldValue:{},Timestamp:{}};if(id==='firebase-functions')return{logger:{warn(){}}};if(id==='sharp')return()=>{throw new Error('Must not process images');};return load.call(this,id,...args);};
let marketHandlers;try{({marketHandlers}=require('../functions/marketplace-security'));}finally{Module._load=load;}
test('transactions reject restricted users before quota, reports or photo writes',async()=>{
 const ref=path=>({path,collection:n=>collection(`${path}/${n}`)});const collection=path=>({doc:(id='auto')=>ref(`${path}/${id}`)});
 const db={collection,doc:ref,runTransaction:async fn=>fn({getAll:async(...refs)=>refs.map(r=>({get:k=>r.path==='accountRestrictions/alice'&&k==='active'}))})};
 const h=marketHandlers(db,{}),req=data=>({auth:{uid:'alice',token:{email_verified:true}},data});
 await assert.rejects(h.reserveListingUpload(req({count:1})),{code:'permission-denied'});await assert.rejects(h.uploadListingPhoto(req({listingId:'car',slot:0,mimeType:'image/png',base64:'AAAA'})),{code:'permission-denied'});await assert.rejects(h.submitListingReport(req({listingId:'car',reason:'fraud'})),{code:'permission-denied'});
});
