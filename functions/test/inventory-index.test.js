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
