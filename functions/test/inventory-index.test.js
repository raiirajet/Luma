const assert = require('node:assert/strict');
const { test } = require('node:test');
const { initializeApp, deleteApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { generationOf, projection, rowKey, syncInventoryListing, inventoryTrigger, reconcileInventory } = require('../inventory-index');
const car = { category:'vehicles',status:'active',country:'AL',make:'Audi',model:'A4',engineName:'2.0 TDI',fuel:'diesel',transmission:'automatic',body:'sedan',sellerType:'dealer',uid:'private-id',contactEmail:'private@example.test' };
test('inventory projection is public-only, bounded and deterministic', () => {
  assert.equal(generationOf({inventoryIndexGeneration:'test'}),null);
  assert.equal(generationOf({inventoryIndexBuildEnabled:true,inventoryIndexGeneration:'../bad'}),null);
  assert.equal(generationOf({inventoryIndexBuildEnabled:true,inventoryIndexGeneration:'test'}),'test');
  for (const change of [{status:'sold'},{status:'paused'},{status:'blocked'},{isDemo:true},{isPreview:true},{category:'other'},{make:''}]) assert.equal(projection('a',{...car,...change}),null);
  assert.equal(projection('demo-one',car),null);
  const row = projection('a',car);
  assert.equal(row.uid,undefined);assert.equal(row.contactEmail,undefined);
  assert.equal(rowKey(row),rowKey(projection('b',{...car,price:999})));
  assert.notEqual(rowKey(row),rowKey(projection('a',{...car,model:'A5'})));
});
test('inventory reconciliation crosses 300, handles retries, out-of-order events and removals', {skip:!process.env.FIRESTORE_EMULATOR_HOST,timeout:180000}, async () => {
  const app = initializeApp({projectId:'demo-limba-inventory-index'},'inventory-index');
  try {
    const db=getFirestore(app),release=db.doc('marketplaceRelease/v1_9');
    const gen='test-v1',index=db.collection('inventoryIndexes').doc(gen),rows=index.collection('rows');
    const listing=id=>db.collection('listings').doc(id);
    await listing('one').set(car);
    assert.equal(await syncInventoryListing(db,'one'),false);
    await release.set({inventoryIndexBuildEnabled:true,inventoryIndexGeneration:gen});
    await listing('two').set(car);
    await Promise.all([syncInventoryListing(db,'one'),syncInventoryListing(db,'two')]);
    await syncInventoryListing(db,'one');await syncInventoryListing(db,'two');
    const original=rows.doc(rowKey(projection('one',car)));
    assert.equal((await original.get()).get('count'),2);
    const batch=db.batch();
    for(let i=0;i<305;i++)batch.set(listing('fleet-'+String(i).padStart(4,'0')),{...car,model:'Model '+i});
    batch.set(listing('sold'),{...car,status:'sold'});
    batch.set(listing('demo-fixture'),car);
    await batch.commit();
    assert.equal((await index.get()).exists,false);
    for(let i=0;i<10 && !(await index.get()).get('ready');i++)await reconcileInventory(db,100);
    assert.equal((await index.get()).get('ready'),true);
    const snapshot=await rows.get();
    assert.equal(snapshot.docs.reduce((n,d)=>n+d.get('count'),0),307);
    assert.ok(snapshot.docs.some(d=>d.get('model')==='Model 304'));
    assert.ok(snapshot.docs.every(d=>!d.get('uid')&&!d.get('contactEmail')));
    await listing('one').update({model:'A5',country:'HR'});
    const trigger=inventoryTrigger(db);
    const event={params:{listingId:'one'},data:{before:{data:()=>car},after:{data:()=>({...car,model:'A5',country:'HR'})}}};
    await trigger(event);await trigger(event);
    assert.equal((await original.get()).get('count'),1);
    const moved=rows.doc(rowKey(projection('one',{...car,model:'A5',country:'HR'})));
    assert.equal((await moved.get()).get('count'),1);
    await listing('one').delete();
    await trigger(event); // stale event must read current absence, not re-add
    assert.equal((await moved.get()).exists,false);
    await listing('two').update({status:'paused'});
    await syncInventoryListing(db,'two');
    assert.equal((await original.get()).exists,false);
    // A missed delete is repaired by the ledger pass.
    await listing('fleet-0304').delete();
    for(let i=0;i<10;i++)await reconcileInventory(db,100);
    assert.equal((await rows.get()).docs.reduce((n,d)=>n+d.get('count'),0),304);
    await release.update({inventoryIndexGeneration:'new-gen'});
    assert.equal(await syncInventoryListing(db,'fleet-0000',gen),false);
    assert.equal((await db.doc('inventoryIndexes/new-gen').get()).exists,false);
  } finally { await deleteApp(app); }
});


test('demo account deletion removes contributions in active and old generations, preserves other sellers and resumes after invalid count', {skip:!process.env.FIRESTORE_EMULATOR_HOST,timeout:180000}, async () => {
  const project='demo-limba-index-deletion',app=initializeApp({projectId:project},'inventory-deletion');
  try{
    const db=getFirestore(app),uid='private-id',release=db.doc('marketplaceRelease/v1_9');
    const listing=id=>db.doc('listings/'+id),req=db.doc('privacyDeletionRequests/'+uid);
    await req.set({uid,status:'approved',reviewedBy:'p',approvedBy:'q'});
    await listing('delete-one').set(car);await listing('retain-two').set({...car,uid:'other'});
    const key=rowKey(projection('delete-one',car));
    for(const gen of ['old','active']){
      await release.set({inventoryIndexBuildEnabled:true,inventoryIndexGeneration:gen});
      await syncInventoryListing(db,'delete-one');await syncInventoryListing(db,'retain-two');
    }
    const facet=gen=>db.doc('inventoryIndexes/'+gen+'/rows/'+key);
    const ledger=(gen,id)=>db.doc('inventoryIndexJobs/'+gen+'/contributions/'+id);
    // A corrupt count must fail closed; the listing ID checkpoint must survive.
    await facet('old').update({count:0});
    let present=true;const missing=()=>Object.assign(new Error('Missing'),{code:'auth/user-not-found'});
    const auth={updateUser:async()=>{},revokeRefreshTokens:async()=>{},deleteUser:async()=>{present=false;},getUser:async()=>{if(!present)throw missing();return {uid};}};
    const bucket={name:project+'.appspot.com',deleteFiles:async()=>{},getFiles:async()=>[[]]};
    const env={GCLOUD_PROJECT:project,FIRESTORE_EMULATOR_HOST:process.env.FIRESTORE_EMULATOR_HOST,FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099',FIREBASE_STORAGE_EMULATOR_HOST:'127.0.0.1:9199'};
    const {processDemoDeletion}=require('../ops/account-deletion.cjs');
    const args={db,auth,bucket,uid,env,execute:true,serverTimestamp:()=>Date.now()};
    await assert.rejects(processDemoDeletion(args),/Invalid inventory count/);
    assert.equal((await req.get()).get('pendingInventoryListingId'),'delete-one');
    assert.equal((await listing('delete-one').get()).exists,true);assert.equal(present,true);
    await facet('old').update({count:2});
    assert.equal((await processDemoDeletion(args)).status,'completed');
    assert.equal((await listing('delete-one').get()).exists,false);assert.equal((await listing('retain-two').get()).exists,true);
    for(const gen of ['old','active']){
      assert.equal((await ledger(gen,'delete-one').get()).exists,false);
      assert.equal((await ledger(gen,'retain-two').get()).exists,true);
      assert.equal((await facet(gen).get()).get('count'),1);
    }
    assert.equal((await req.get()).get('pendingInventoryListingId'),null);
    assert.equal((await processDemoDeletion(args)).status,'completed');
    for(const gen of ['old','active'])assert.equal((await facet(gen).get()).get('count'),1);
  }finally{await deleteApp(app);}
});
