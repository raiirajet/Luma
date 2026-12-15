const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { initializeApp, deleteApp } = require('firebase-admin/app');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');
const { chatHandlers } = require('../chat');
const { processSearchJobsHandler, searchAlertHandler, trackListingHandler } = require('../alerts');
const { matchesSearch, normalizeSearch } = require('../search');
const { processPriceAlertsHandler } = require('../price-alerts');

const search = (overrides = {}) => ({ name: 'Golf', filters: { make: 'VW' }, countries: ['HR'], ...overrides });
const fixture = {
  category: 'vehicles', status: 'active', uid: 'seller', title: 'Golf GTI', make: 'Volkswagen', model: 'Golf',
  country: 'HR', price: 13000, year: 2018, mileage: 74000, power: 220, engineCapacity: 1984,
  engineName: '2.0 TSI', body: 'hatchback', fuel: 'petrol', sellerType: 'privateSeller',
};
const request = (uid, data, emailVerified = true) => ({ auth: { uid, token: { email_verified: emailVerified } }, data });

test('canonical search identity ignores whitespace, omitted filters and country order', () => {
  const canonical = normalizeSearch(search({ countries: ['RS', 'HR'] }));
  assert.deepEqual(canonical, normalizeSearch(search({
    name: ' Golf ', filters: { make: ' VW ', mileageTo: '' }, countries: ['HR', 'RS', 'HR'],
  })));
  assert.equal(Object.keys(canonical.filters).length, 18);
  assert.throws(() => normalizeSearch(search({ countries: ['DE'] })), { code: 'invalid-argument' });
  assert.throws(() => normalizeSearch(search({ countries: [], filters: { priceTo: 'false' } })), { code: 'invalid-argument' });
  assert.throws(() => normalizeSearch(search({ countries: [], filters: { other: 'unknown' } })), { code: 'invalid-argument' });
});

test('search matching honors make aliases, countries, limits and missing engine capacity', () => {
  const query = normalizeSearch(search({
    countries: ['HR'], filters: { make: 'vw', model: 'golf', keyword: 'gti', engineTerm: 'TSI',
      yearFrom: '2018', mileageTo: '75000', priceTo: '14000', powerFrom: '220', capacityFrom: '1900',
      body: 'hatchback', fuel: 'petrol', sellerType: 'privateSeller' },
  }));
  assert.equal(matchesSearch(fixture, query), true);
  assert.equal(matchesSearch({ ...fixture, make: 'VW' }, {
    ...query, filters: { ...query.filters, make: 'Volkswagen' },
  }), true);
  assert.equal(matchesSearch({ ...fixture, country: 'RS' }, query), false);
  assert.equal(matchesSearch({ ...fixture, price: 15000 }, query), false);
  assert.equal(matchesSearch({ ...fixture, engineCapacity: undefined }, query), false);
  assert.equal(matchesSearch({ ...fixture, engineName: '2.0 TDI' }, query), false);
});

test('Firestore emulator transactions isolate chat activity and deduplicate listing events', {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async t => {
  const project = `demo-backend-${randomUUID().slice(0, 8)}`;
  const app = initializeApp({ projectId: project }, project);
  t.after(() => deleteApp(app));
  const db = getFirestore(app);
  const chat = chatHandlers(db);
  const alert = searchAlertHandler(db);
  const track = trackListingHandler(db);
  const processJobs = processSearchJobsHandler(db);
  const listing = db.collection('listings').doc('integration-car');
  const match = search({ countries: ['HR'], enabled: true });

  await assert.rejects(alert(request('unverified', match, false)), { code: 'failed-precondition' });
  const { alertId } = await alert(request('buyer', match));
  assert.equal((await alert(request('buyer', match))).alertId, alertId);
  await alert(request('buyer', { ...match, name: 'Volkswagen' }));
  await alert(request('off', match));
  await alert(request('off', { ...match, enabled: false }));
  await alert(request('region', { ...match, countries: ['RS'] }));
  const otherSearch = normalizeSearch(search({ countries: ['RS'] }));
  const earlierPage = db.batch();
  for (let i = 0; i < 100; i++) {
    earlierPage.create(db.doc(`users/another-${i}/searchAlerts/generic-golf`), {
      ...otherSearch, createdAt: FieldValue.serverTimestamp(),
    });
  }
  await earlierPage.commit();
  const beforeCreate = await listing.get();
  await listing.create(fixture);
  const afterCreate = await listing.get();
  await alert(request('late', match));

  const creation = { id: 'create-1', data: { before: beforeCreate, after: afterCreate } };
  await Promise.all([track(creation), track(creation)]);
  await processJobs();
  assert.equal((await db.collection('users/buyer/notifications').get()).size, 0);
  await processJobs();
  await processJobs();
  assert.equal((await db.collection('users/buyer/notifications').get()).size, 1);
  for (const uid of ['off', 'region', 'late']) {
    assert.equal((await db.collection(`users/${uid}/notifications`).get()).size, 0, uid);
  }
  await listing.update({ price: 12500 });
  const revised = await listing.get();
  const update = { id: 'price-1', data: { before: afterCreate, after: revised } };
  await Promise.all([track(update), track(update)]);
  const priceEvents = await listing.collection('priceHistory').get();
  assert.equal(priceEvents.size, 1);
  assert.equal(priceEvents.docs[0].get('previousPrice'), 13000);
  assert.equal(priceEvents.docs[0].get('price'), 12500);

  const listingId = listing.id;
  await assert.rejects(chat.startListingChat(request('seller', { listingId })), { code: 'failed-precondition' });
  const { threadId } = await chat.startListingChat(request('buyer', { listingId }));
  assert.equal((await chat.startListingChat(request('buyer', { listingId }))).threadId, threadId);
  const msg = { threadId, text: 'Still available?', messageId: 'retry-1' };
  const retry = await Promise.all([chat.sendListingMessage(request('buyer', msg)), chat.sendListingMessage(request('buyer', msg))]);
  assert.equal(retry[0].messageId, retry[1].messageId);
  assert.equal((await db.collection(`chatThreads/${threadId}/messages`).get()).size, 1);
  await assert.rejects(chat.markListingChatRead(request('buyer', { threadId, messageId: retry[0].messageId })), { code: 'failed-precondition' });
  assert.deepEqual(await chat.markListingChatRead(request('seller', { threadId, messageId: retry[0].messageId })), { sequence: 1 });
  await assert.rejects(chat.markListingChatRead(request('outsider', { threadId, messageId: retry[0].messageId })), { code: 'permission-denied' });
  await assert.rejects(chat.sendListingMessage(request('outsider', msg)), { code: 'permission-denied' });
  await assert.rejects(chat.sendListingMessage(request('buyer', { ...msg, text: 'Different' })), { code: 'already-exists' });
  await chat.setListingChatBlocked(request('seller', { threadId, blocked: true }));
  await chat.setListingChatBlocked(request('buyer', { threadId, blocked: false }));
  await assert.rejects(chat.sendListingMessage(request('buyer', { ...msg, messageId: 'retry-2' })), { code: 'failed-precondition' });
  await chat.reportListingChat(request('seller', { threadId, reason: 'Report reason' }));
  await chat.reportListingChat(request('seller', { threadId, reason: 'Retry' }));
  assert.equal((await db.collection('chatReports').get()).size, 1);
  await chat.setListingChatBlocked(request('seller', { threadId, blocked: false }));
  await listing.update({ status: 'sold' });
  await assert.rejects(chat.sendListingMessage(request('buyer', { ...msg, messageId: 'retry-3' })), { code: 'failed-precondition' });
});

// Real emulator integration; deliberately skipped without local emulator.
test('price alerts require current saved vehicle, prior consent and a server release flag', {skip:!process.env.FIRESTORE_EMULATOR_HOST}, async t => {
 const project = `demo-price-${randomUUID().slice(0,8)}`;
 const app = initializeApp({projectId:project},project);t.after(()=>deleteApp(app));
 const db=getFirestore(app), listing=db.doc('listings/car');
 await listing.create(fixture);
 await db.doc('marketplaceRelease/v1_9').set({priceAlertsEnabled:true});
 for(const uid of ['yes','no','late','removed']) {
   await db.doc(`users/${uid}/favorites/car`).set({createdAt:FieldValue.serverTimestamp()});
   if(uid==='yes'||uid==='removed')await db.doc(`users/${uid}/data/priceAlerts`).set({enabled:true,updatedAt:FieldValue.serverTimestamp()});
 }
 const before=await listing.get();await listing.update({price:12000});const after=await listing.get();
 await db.doc('users/late/data/priceAlerts').set({enabled:true,updatedAt:FieldValue.serverTimestamp()});
 await db.doc('users/removed/favorites/car').delete();
 const event={id:'price-1',data:{before,after}};const track=trackListingHandler(db);await track(event);await track(event);
 const run=processPriceAlertsHandler(db);await run();await run();
 const notices=await db.collection('users/yes/notifications').get();assert.equal(notices.size,1);assert.equal(notices.docs[0].get('kind'),'priceDrop');
 for(const uid of ['no','late','removed'])assert.equal((await db.collection(`users/${uid}/notifications`).get()).size,0);
});

test('Radar price consent, matching, replay and favorite deduplication', {skip:!process.env.FIRESTORE_EMULATOR_HOST}, async t => {
 const project = `demo-radar-${randomUUID().slice(0,8)}`;
 const app=initializeApp({projectId:project},project);t.after(()=>deleteApp(app));
 const db=getFirestore(app), listing=db.doc('listings/car');
 const alert=searchAlertHandler(db), track=trackListingHandler(db), run=processSearchJobsHandler(db);
 const match=search({enabled:true, filters:{make:'VW',priceTo:'12500'}});
 await listing.create(fixture);
 await assert.rejects(alert(request('buyer',{...match,priceDrops:true})),{code:'failed-precondition'});
 await db.doc('marketplaceRelease/v1_9').set({priceAlertsEnabled:true});
 const {alertId}=await alert(request('buyer',match));
 // Existing favorite flag is not consent or a rollout switch for Radar.
 await assert.rejects(alert(request('buyer',{...match,priceDrops:true})),{code:'failed-precondition'});
 await db.doc('marketplaceRelease/v1_9').set({radarPriceDropsEnabled:true},{merge:true});
 await assert.rejects(alert(request('missing',{...match,priceDrops:true})),{code:'failed-precondition'});
 await assert.rejects(alert(request('missing',{...match,priceDrops:false})),{code:'failed-precondition'});
 assert.equal((await db.collection('users/missing/searchAlerts').get()).size,0);
 assert.equal((await alert(request('buyer',{...match,priceDrops:true}))).alertId,alertId);
 await alert(request('buyer',{...match,name:'Second'}));
 await alert(request('buyer',{...match,name:'Second',priceDrops:true}));
 await alert(request('no',match));
 await alert(request('off',match));
 await alert(request('off',{...match,priceDrops:true}));
 await alert(request('off',{...match,priceDrops:false}));
 await alert(request('deleted',match));
 await alert(request('deleted',{...match,enabled:false}));
 await assert.rejects(alert(request('deleted',{...match,priceDrops:true})),{code:'failed-precondition'});
 assert.equal((await db.collection('users/deleted/searchAlerts').get()).size,0);
 await alert(request('region',{...match,countries:['RS']}));
 await alert(request('region',{...match,countries:['RS'],priceDrops:true}));
 await alert(request('seller',match));
 await alert(request('seller',{...match,priceDrops:true}));
 await alert(request('radarOnly',match));
 await alert(request('radarOnly',{...match,priceDrops:true}));
 await db.doc('users/buyer/favorites/car').set({createdAt:FieldValue.serverTimestamp()});
 await db.doc('users/buyer/data/priceAlerts').set({enabled:true,updatedAt:FieldValue.serverTimestamp()});
 const before=await listing.get();await listing.update({price:12000});const after=await listing.get();
 await alert(request('late',match));
 await alert(request('late',{...match,priceDrops:true}));
 const event={id:'radar-price',data:{before,after}};await track(event);await track(event);
 await Promise.all([run(),processPriceAlertsHandler(db)()]);await run();
 for(const uid of ['buyer','radarOnly']){const notices=await db.collection(`users/${uid}/notifications`).get();assert.equal(notices.size,1,uid);assert.equal(notices.docs[0].get('kind'),'priceDrop');}
 for(const uid of ['no','off','region','seller','late'])assert.equal((await db.collection(`users/${uid}/notifications`).get()).size,0,uid);
 const before2=await listing.get();await listing.update({price:11000});const after2=await listing.get();
 await track({id:'radar-held',data:{before:before2,after:after2}});
 await db.doc('listingModeration/car').set({active:true});await run();await processPriceAlertsHandler(db)();
 assert.equal((await db.collection('users/buyer/notifications').get()).size,1);
 assert.equal((await db.collection('users/radarOnly/notifications').get()).size,1);
});

test('Radar frequency is bounded per profile and stale interval updates cannot recreate alerts', {skip:!process.env.FIRESTORE_EMULATOR_HOST}, async t=>{
 const project=`demo-interval-${randomUUID().slice(0,8)}`,app=initializeApp({projectId:project},project);t.after(()=>deleteApp(app));
 const db=getFirestore(app), alert=searchAlertHandler(db), track=trackListingHandler(db), run=processSearchJobsHandler(db);
 const match=search({enabled:true});
 const {alertId}=await alert(request('buyer',match));
 await assert.rejects(alert(request('buyer',{...match,intervalMinutes:5})),{code:'invalid-argument'});
 await assert.rejects(alert(request('missing',{...match,intervalMinutes:60})),{code:'failed-precondition'});
 assert.equal((await alert(request('buyer',{...match,intervalMinutes:60}))).intervalMinutes,60);
 async function create(id){const ref=db.doc('listings/'+id),before=await ref.get();await ref.create(fixture);await track({id,data:{before,after:await ref.get()}});await run();}
 await create('first');await create('second');assert.equal((await db.collection('users/buyer/notifications').get()).size,1);
 await db.doc('users/buyer/searchAlerts/'+alertId).update({lastNotificationAt:new Date(Date.now()-61*60000)});
 await create('third');assert.equal((await db.collection('users/buyer/notifications').get()).size,2);
 await alert(request('buyer',{...match,intervalMinutes:0}));await create('fourth');assert.equal((await db.collection('users/buyer/notifications').get()).size,3);
});

test('vehicle-specific price settings and availability are owner scoped and explicit', {skip:!process.env.FIRESTORE_EMULATOR_HOST}, async t=>{
 const project=`demo-pricev2-${randomUUID().slice(0,8)}`,app=initializeApp({projectId:project},project);t.after(()=>deleteApp(app));
 const db=getFirestore(app),listing=db.doc('listings/car'),track=trackListingHandler(db),run=processPriceAlertsHandler(db);
 const {setVehiclePriceAlertHandler}=require('../price-alerts');const configure=setVehiclePriceAlertHandler(db);
 await listing.create(fixture);await db.doc('marketplaceRelease/v1_9').set({priceAlertsEnabled:true,priceAlertsV2Enabled:true});
 for(const uid of ['buyer','off']){await db.doc(`users/${uid}/favorites/car`).set({createdAt:FieldValue.serverTimestamp()});await db.doc(`users/${uid}/data/priceAlerts`).set({enabled:true,updatedAt:FieldValue.serverTimestamp()});}
 const config={listingId:'car',enabled:true,targetPrice:12000,minPercent:5,availableAgain:true};
 await assert.rejects(configure(request('other',config)),{code:'failed-precondition'});await assert.rejects(configure(request('buyer',{...config,minPercent:0})),{code:'invalid-argument'});
 await configure(request('buyer',config));await configure(request('off',{...config,enabled:false,availableAgain:false}));
 async function change(id,patch){const before=await listing.get();await listing.update(patch);await track({id,data:{before,after:await listing.get()}});await run();}
 await change('small',{price:12800});assert.equal((await db.collection('users/buyer/notifications').get()).size,0);
 await change('target',{price:12000});assert.equal((await db.collection('users/buyer/notifications').get()).size,1);
 await change('pause',{status:'paused'});await change('return',{status:'active'});
 const notices=await db.collection('users/buyer/notifications').get();assert.equal(notices.size,2);assert(notices.docs.some(x=>x.get('kind')==='availableAgain'));
 assert.equal((await db.collection('users/off/notifications').get()).size,0);
});

test('Radar pause preserves configuration and does not replay events on resume', {skip:!process.env.FIRESTORE_EMULATOR_HOST}, async t=>{
 const project=`demo-pause-${randomUUID().slice(0,8)}`,app=initializeApp({projectId:project},project);t.after(()=>deleteApp(app));
 const db=getFirestore(app),alert=searchAlertHandler(db),track=trackListingHandler(db),run=processSearchJobsHandler(db),match=search({enabled:true});
 const {alertId}=await alert(request('buyer',match));await alert(request('buyer',{...match,intervalMinutes:60}));await alert(request('buyer',{...match,paused:true}));
 const profile=db.doc('users/buyer/searchAlerts/'+alertId);assert.equal((await profile.get()).get('intervalMinutes'),60);
 const car=db.doc('listings/paused-car'),before=await car.get();await car.create(fixture);await track({id:'paused',data:{before,after:await car.get()}});
 await alert(request('buyer',{...match,paused:false}));await run();assert.equal((await db.collection('users/buyer/notifications').get()).size,0);
 const next=db.doc('listings/next-car'),empty=await next.get();await next.create(fixture);await track({id:'next',data:{before:empty,after:await next.get()}});await run();assert.equal((await db.collection('users/buyer/notifications').get()).size,1);
 await assert.rejects(alert(request('missing',{...match,paused:false})),{code:'failed-precondition'});
});

test('Limba Value excludes private, held, stale, duplicate seller and unsuitable samples; no prices without sufficient evidence', {skip:!process.env.FIRESTORE_EMULATOR_HOST}, async t=>{
 const project=`demo-value-${randomUUID().slice(0,8)}`,app=initializeApp({projectId:project},project);t.after(()=>deleteApp(app));
 const db=getFirestore(app),now=Date.now(),{limbaValueHandler,estimateValue}=require('../limba-value');
 const subject={...fixture,condition:'used',accidentStatus:'no',transmission:'manual',city:'Zagreb',equipmentText:'ABS climate',createdAt:new Date(now-10000)};
 await db.doc('listings/subject').set(subject);
 const invoke=limbaValueHandler(db,()=>now),req=request('buyer',{listingId:'subject'});
 await assert.rejects(invoke(req),{code:'failed-precondition'});await db.doc('marketplaceRelease/v1_9').set({limbaValueEnabled:true});
 await assert.rejects(invoke(request('buyer',{listingId:'subject'},false)),{code:'failed-precondition'});
 const empty=await invoke(req);assert.equal(empty.status,'insufficient');assert.equal(empty.lower,undefined);
 for(let i=0;i<8;i++)await db.doc('listings/car'+i).set({...subject,uid:'seller'+i,price:10000+i*1000});
 await db.doc('listings/duplicate').set({...subject,uid:'seller0',price:1});
 await db.doc('listingModeration/car7').set({state:'hold'});
 await db.doc('listings/paused').set({...subject,uid:'paused',status:'paused',price:1});
 await db.doc('listings/demo-fake').set({...subject,uid:'demo',price:1});
 await db.doc('listings/stale').set({...subject,uid:'old',price:1,createdAt:new Date(now-91*86400000)});
 await db.doc('listings/mismatch').set({...subject,uid:'different',fuel:'diesel',price:1});
 await db.doc('listings/restricted-seller').set({...subject,uid:'restricted-seller',price:1});
 await db.doc('accountRestrictions/restricted-seller').set({active:true});
 const result=await invoke(req);assert.equal(result.status,'ok');assert.equal(result.count,7);assert.equal(result.lower,11000);assert.equal(result.upper,15000);assert.equal(result.classification,'typical');
 assert.equal(result.source,'limba-asking-prices');assert(!JSON.stringify(result).includes('seller0'));
 for(let i=0;i<3;i++)await invoke(req);
 await assert.rejects(invoke(req),{code:'resource-exhausted'});
 await db.doc('listingModeration/subject').set({state:'hold'});await assert.rejects(invoke(req),{code:'not-found'});
});

test('Value estimation has conservative regional fallback, classifications and dispersion guard',()=>{
 const {estimateValue}=require('../limba-value'),now=Date.UTC(2026,11,15),stamp={toMillis:()=>now-1000};
 const car={...fixture,condition:'used',accidentStatus:'no',transmission:'manual',city:'Zagreb',equipmentText:'ABS climate',createdAt:stamp};
 const makeRows=(prices,city='Zagreb')=>prices.map((price,i)=>({id:'p'+i,row:{...car,uid:'u'+i,price,city}}));
 const prices=[10000,11000,12000,13000,14000,15000];
 const local=estimateValue('subject',car,makeRows(prices),now);
 assert.equal(local.status,'ok');assert.equal(local.scope,'regional');assert.equal(local.classification,'typical');
 assert.equal(estimateValue('subject',{...car,price:9000},makeRows(prices),now).classification,'below');
 assert.equal(estimateValue('subject',{...car,price:16000},makeRows(prices),now).classification,'above');
 assert.equal(estimateValue('subject',car,makeRows(prices.slice(0,5)),now).status,'insufficient');
 assert.equal(estimateValue('subject',car,makeRows([1000,2000,3000,15000,30000,40000]),now).reason,'dispersion');
 assert.equal(estimateValue('subject',car,makeRows(prices,'Split'),now).scope,'national');
 assert.equal(estimateValue('subject',{...car,modificationNotes:'modified'},makeRows(prices),now).status,'insufficient');
 assert.equal(estimateValue('subject',{...car,country:'XX'},makeRows(prices),now).status,'insufficient');
});


test('Radar edit atomically preserves settings, rejects stale and duplicate targets, and excludes old events', {skip:!process.env.FIRESTORE_EMULATOR_HOST}, async t=>{
  const project='demo-edit-'+randomUUID().slice(0,8),app=initializeApp({projectId:project},project);t.after(()=>deleteApp(app));
  const db=getFirestore(app),alert=searchAlertHandler(db),source=search({enabled:true}),target=search({name:'New Golf',filters:{make:'VW',priceTo:'15000'},enabled:true});
  const old=await alert(request('buyer',source));
  await assert.rejects(alert(request('buyer',{...target,replaceFrom:source})),{code:'failed-precondition'});
  await db.doc('marketplaceRelease/v1_9').set({radarEditingEnabled:true,radarPriceDropsEnabled:true});
  await alert(request('buyer',{...source,intervalMinutes:60}));await alert(request('buyer',{...source,priceDrops:true}));await alert(request('buyer',{...source,paused:true}));
  await assert.rejects(alert(request('other',{...target,replaceFrom:source})),{code:'failed-precondition'});
  await alert(request('buyer',target));await assert.rejects(alert(request('buyer',{...target,replaceFrom:source})),{code:'already-exists'});
  await alert(request('buyer',{...target,enabled:false}));
  const moved=await alert(request('buyer',{...target,replaceFrom:source}));assert.equal(moved.replacedAlertId,old.alertId);
  const rows=await db.collection('users/buyer/searchAlerts').get();assert.equal(rows.size,1);const row=rows.docs[0];assert.equal(row.id,moved.alertId);assert.equal(row.get('intervalMinutes'),60);assert.equal(row.get('priceDrops'),true);assert.equal(row.get('paused'),true);assert.equal(row.get('priceDropsSince').toMillis(),row.get('createdAt').toMillis());
  await assert.rejects(alert(request('buyer',{...target,replaceFrom:source})),{code:'failed-precondition'});
});

test('Radar digest queues multiple matches, rechecks moderation, and delivers once in a due window', {skip:!process.env.FIRESTORE_EMULATOR_HOST}, async t=>{
  const project='demo-digest-'+randomUUID().slice(0,8),app=initializeApp({projectId:project},project);t.after(()=>deleteApp(app));
  const db=getFirestore(app),alert=searchAlertHandler(db),track=trackListingHandler(db),run=processSearchJobsHandler(db),match=search({enabled:true});
  const {flushRadarDigests}=require('../alerts');
  await db.doc('marketplaceRelease/v1_9').set({radarDigestEnabled:true});const {alertId}=await alert(request('buyer',match));await alert(request('buyer',{...match,intervalMinutes:60}));
  const profile=db.doc('users/buyer/searchAlerts/'+alertId);
  for(const id of ['digest-one','digest-two','digest-held']){const ref=db.doc('listings/'+id),before=await ref.get();await ref.create(fixture);await track({id,data:{before,after:await ref.get()}});await run();}
  const notices=db.collection('users/buyer/notifications');assert.equal((await notices.get()).size,0);
  const pending=await profile.get();assert.equal(pending.get('digestPending').length,3);const due=pending.get('digestDueAt').toMillis();
  await db.doc('listingModeration/digest-held').set({active:true});await flushRadarDigests(db,()=>due-1);assert.equal((await notices.get()).size,0);
  await flushRadarDigests(db,()=>due);await flushRadarDigests(db,()=>due);
  const sent=await notices.get();assert.equal(sent.size,2);assert(sent.docs.every(d=>d.get('radarDigest')===true));assert.equal(new Set(sent.docs.map(d=>d.get('radarBatchId'))).size,1);assert.equal((await profile.get()).get('digestPending'),undefined);
});


test('Radar digest cancellation, favorite receipts and rollback do not leak or duplicate notifications', {skip:!process.env.FIRESTORE_EMULATOR_HOST}, async t=>{
  const project='demo-cancel-'+randomUUID().slice(0,8),app=initializeApp({projectId:project},project);t.after(()=>deleteApp(app));
  const db=getFirestore(app),alert=searchAlertHandler(db),match=search({enabled:true});
  const {flushRadarDigests}=require('../alerts');const release=db.doc('marketplaceRelease/v1_9');await release.set({radarDigestEnabled:true,radarPriceDropsEnabled:true});
  await db.doc('listings/car').set(fixture);
  const {alertId}=await alert(request('buyer',match));await alert(request('buyer',{...match,intervalMinutes:60}));await alert(request('buyer',{...match,priceDrops:true}));
  const profile=db.doc('users/buyer/searchAlerts/'+alertId),notices=db.collection('users/buyer/notifications');
  const now=Date.now()+10000,listedAt=new Date(now),due=new Date(now+60000);
  const plain={id:'a'.repeat(64),listingId:'car',listedAt},drop={id:'b'.repeat(64),listingId:'car',listedAt,kind:'priceDrop',sellerUid:'seller',price:13000,previousPrice:14000};
  const seed=()=>profile.update({digestPending:[plain,drop],digestDueAt:due});
  await seed();await alert(request('buyer',{...match,priceDrops:false}));assert.deepEqual((await profile.get()).get('digestPending').map(x=>x.id),[plain.id]);
  await alert(request('buyer',{...match,paused:true}));assert.equal((await profile.get()).get('digestPending'),undefined);await flushRadarDigests(db,()=>due.getTime());assert.equal((await notices.get()).size,0);
  await alert(request('buyer',{...match,paused:false}));await seed();await release.set({radarDigestEnabled:false},{merge:true});await flushRadarDigests(db,()=>due.getTime());assert.equal((await profile.get()).get('digestPending'),undefined);assert.equal((await notices.get()).size,0);
  await release.set({radarDigestEnabled:true},{merge:true});await alert(request('buyer',{...match,priceDrops:true}));await seed();
  await notices.doc(drop.id).set({kind:'priceDrop',listingId:'car',read:false,createdAt:FieldValue.serverTimestamp()});
  await flushRadarDigests(db,()=>due.getTime());await flushRadarDigests(db,()=>due.getTime());
  const rows=await notices.get();assert.equal(rows.size,2);assert.equal((await notices.doc(drop.id).get()).get('radarDigest'),undefined);assert.equal((await notices.doc(plain.id).get()).get('radarDigest'),true);
});
