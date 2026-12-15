const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { initializeApp, deleteApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { chatHandlers } = require('../chat');
const { deliveryHandlers } = require('../marketplace-delivery');

const listing = {
  uid: 'dealer', status: 'active', category: 'vehicles', sellerType: 'dealer',
  title: 'BMW M4', price: 12500,
};
const request = (uid, data, emailVerified = true) => ({ auth: { uid, token: { email_verified: emailVerified } }, data });
const withEmulator = { skip: !process.env.FIRESTORE_EMULATOR_HOST };

function firebaseForTest(t) {
  const project = `demo-delivery-${randomUUID().slice(0, 8)}`;
  const app = initializeApp({ projectId: project }, project);
  t.after(() => deleteApp(app));
  return getFirestore(app);
}

function shareResponse() {
  return {
    headers: {},
    set(headers, value) {
      Object.assign(this.headers, typeof headers === 'string' ? { [headers]: value } : headers);
      return this;
    },
    type(value) { this.contentType = value; return this; },
    status(value) { this.statusCode = value; return this; },
    send(value) { this.body = value; return this; },
  };
}

test('share response provides safely escaped fresh metadata for active listings only', async () => {
  const photo = 'https://firebasestorage.googleapis.com/v0/b/limba-auto.firebasestorage.app/o/' +
    'listings%2Fdealer%2Fcar%2Fclean-0.jpg?alt=media&token=test';
  const seenReads = [];
  let current = {
    ...listing, title: 'BMW \"<script>& Test', contactEmail: 'private@example.test',
    images: ['https://example.test/image.jpg', photo],
  };
  let moderation = false;
  const db = {
    collection: name => ({ doc: id => ({ get: async () => {
      seenReads.push(`${name}/${id}`);
      return name === 'listingModeration' ? { exists: moderation } : { data: () => current };
    } }) }),
  };
  const { renderListingShare } = deliveryHandlers(db);
  const get = (path = '/inserat/car', method = 'GET') => renderListingShare({ path, method }, shareResponse());
  const page = await get();
  assert.equal(page.statusCode, 200);
  assert.equal(page.headers['Cache-Control'], 'no-store');
  assert.match(page.headers['Content-Security-Policy'], /script-src 'self'/);
  assert.match(page.body, /BMW &quot;&lt;script&gt;&amp; Test/);
  assert.match(page.body, /href="\/#ad=car"/);
  assert.match(page.body, /https:\/\/limba-auto.web.app\/inserat\/car/);
  assert.match(page.body, /12\.500\s+€/u);
  assert.ok(page.body.includes(photo.replace('&', '&amp;')));
  assert.doesNotMatch(page.body, /<script>|private@example|example\.test\/image/);
  assert.deepEqual(seenReads, ['listings/car', 'listingModeration/car']);
  assert.equal((await get('/inserat/../car')).statusCode, 404);
  assert.equal((await get('/inserat/car', 'POST')).statusCode, 405);
  assert.equal(seenReads.length, 2);
  assert.equal((await get('/inserat/car', 'HEAD')).statusCode, 200);
  const migratedPhoto=photo.replace('clean-0.jpg?alt=media&token=test','replace-11111111-1111-4111-8111-111111111111.jpg?alt=media');
  current={...current,images:[migratedPhoto],image:migratedPhoto};
  assert.ok((await get()).body.includes(migratedPhoto));
  current = { ...current, images: [], image: photo.replace('%2Fcar%2F', '%2Fanother%2F') };
  assert.match((await get()).body, /apple-touch-icon\.png/);
  moderation = true;
  assert.doesNotMatch((await get()).body, /og:title|BMW/);
  moderation = false;
  current.status = 'sold';
  assert.equal((await get()).statusCode, 404);
  current = undefined;
  assert.equal((await get()).statusCode, 404);
});

test('Android push is opted in, recipient scoped, private and retry-safe', withEmulator, async t => {
  const db = firebaseForTest(t);
  let now = Date.now();
  const sent = [];
  const seen = [];
  const dealerToken = 'dealer-installation-token';
  const buyerToken = 'buyer-installation-token';
  const staleToken = 'stale-installation-token';
  const blockedToken = 'blocked-installation-token';
  let temporaryFailure = true;
  const messaging = { send: async message => {
    seen.push(message.token);
    if (message.token === staleToken) {
      throw Object.assign(new Error('Stale'), { code: 'messaging/registration-token-not-registered' });
    }
    if (message.token === dealerToken && temporaryFailure) {
      temporaryFailure = false;
      throw Object.assign(new Error('Transient'), { code: 'messaging/server-unavailable' });
    }
    sent.push(message);
  } };
  const auth = { getUser: async uid => ({ disabled: uid === 'disabled', emailVerified: true }) };
  const delivery = deliveryHandlers(db, messaging, auth, () => now);
  const register = (uid, installationId, token, overrides = {}) => delivery.setAndroidPushRegistration(request(uid, {
    installationId, token, messages: true, searchMatches: true, locale: 'de-CH', ...overrides,
  }));
  await Promise.all([
    db.doc('listings/car').set(listing),
    db.doc('chatThreads/t').set({ buyerUid: 'buyer', sellerUid: 'dealer', participants: ['dealer', 'buyer'], listingId: 'car', blockedBy: [] }),
    register('dealer', 'dealer-install', dealerToken),
    register('buyer', 'buyer-install', buyerToken, { messages: false }),
    register('disabled', 'disabled-install', blockedToken),
  ]);
  await register('dealer', 'stale-install', staleToken);
  await assert.rejects(delivery.setAndroidPushRegistration(request('dealer', {
    installationId: 'dealer-install', token: dealerToken, messages: true, searchMatches: true,
  }, false)), { code: 'failed-precondition' });
  assert.deepEqual(await delivery.deleteAndroidPushRegistration(request('buyer', { installationId: 'dealer-install' })), { deleted: false });

  now += 10;
  const message = { params: { threadId: 't', messageId: 'secret' }, data: { data: () => ({
    senderUid: 'buyer', text: 'private message', createdAt: Timestamp.fromMillis(now),
  }) } };
  await assert.rejects(delivery.deliverChatMessagePush(message), /needs retry/);
  await delivery.deliverChatMessagePush(message);
  await delivery.deliverChatMessagePush(message);
  assert.deepEqual(seen.sort(), [dealerToken, dealerToken, staleToken].sort());
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].data, { kind: 'message', uid: 'dealer', threadId: 't', eventId: sent[0].data.eventId });
  assert.match(sent[0].data.eventId, /^[a-f0-9]{64}$/);
  assert.equal(sent[0].notification, undefined);
  assert.equal((await db.doc('androidPushAccounts/dealer').get()).get('installations').length, 1);

  await db.doc('chatThreads/t').update({ sellerReadSequence: 2 });
  await delivery.deliverChatMessagePush({params:{threadId:'t',messageId:'read'},data:{data:()=>({senderUid:'buyer',sequence:2,createdAt:Timestamp.fromMillis(now)})}});
  assert.equal(sent.length, 1);
  await db.doc('accountRestrictions/dealer').set({active:true});
  await delivery.deliverChatMessagePush({params:{threadId:'t',messageId:'restricted'},data:{data:()=>({senderUid:'buyer',sequence:3,createdAt:Timestamp.fromMillis(now)})}});
  assert.equal(sent.length, 1);
  await db.doc('accountRestrictions/dealer').delete();
  await db.doc('chatThreads/t').update({ blockedBy: ['dealer'] });
  await delivery.deliverChatMessagePush({ ...message, params: { ...message.params, messageId: 'blocked' } });
  await Promise.all(['buyer', 'dealer', 'disabled'].map(uid => db.doc(`users/${uid}/notifications/match`).set({
    listingId: 'car', read: false, createdAt: Timestamp.fromMillis(now), searchName: 'Sensitive search',
  })));
  for (const uid of ['buyer', 'dealer', 'disabled']) {
    await delivery.deliverSearchMatchPush({ params: { uid, notificationId: 'match' } });
  }
  assert.equal(sent.length, 2);
  assert.deepEqual(sent[1].data, { kind: 'searchMatch', uid: 'buyer', listingId: 'car', eventId: sent[1].data.eventId });
  assert.deepEqual(await delivery.deleteAndroidPushRegistration(request('buyer', { installationId: 'buyer-install' }, false)), { deleted: true });
  await db.doc('users/buyer/notifications/new').set({ listingId: 'car', read: false, createdAt: Timestamp.fromMillis(now) });
  await delivery.deliverSearchMatchPush({ params: { uid: 'buyer', notificationId: 'new' } });
  assert.equal(sent.length, 2);
});

test('dealer statistics deduplicate daily views and actual new buyer inquiries', withEmulator, async t => {
  const db = firebaseForTest(t);
  let now = Date.now();
  const day = 86_400_000;
  const delivery = deliveryHandlers(db, undefined, undefined, () => now);
  const chat = chatHandlers(db);
  const id = { listingId: 'car' };
  await Promise.all([
    db.doc('listings/car').set(listing),
    db.doc('dealerApplications/dealer').set({ status: 'approved' }),
    db.doc('dealerApplications/other').set({ status: 'approved' }),
  ]);
  await assert.rejects(delivery.getDealerStatistics(request('buyer', { days: 7, uid: 'dealer' })), { code: 'permission-denied' });
  await assert.rejects(delivery.recordDealerListingView(request('buyer', id, false)), { code: 'failed-precondition' });
  await delivery.recordDealerListingView(request('dealer', id));
  await Promise.all([delivery.recordDealerListingView(request('buyer', id)), delivery.recordDealerListingView(request('buyer', id))]);
  now -= 8 * day;
  await delivery.recordDealerListingView(request('buyer', id));
  now += 8 * day;

  const { threadId } = await chat.startListingChat(request('buyer', id));
  const send = (uid, retryId) => chat.sendListingMessage(request(uid, { threadId, messageId: retryId, text: 'Actual message.' }));
  const stats = (uid, days) => delivery.getDealerStatistics(request(uid, { days }));
  assert.deepEqual(await stats('dealer', 7), { views: 1, inquiries: 0, days: 7 });
  const messages = await Promise.all([send('dealer', 'hello'), send('buyer', 'first'), send('buyer', 'second')]);
  const events = await Promise.all(messages.map(async ({ messageId }) => ({
    params: { threadId, messageId }, data: await db.doc(`chatThreads/${threadId}/messages/${messageId}`).get(),
  })));
  const inquiries = events.filter(event => event.data.get('dealerInquiry') === true);
  assert.equal(inquiries.length, 1);
  const inquiryTime = inquiries[0].data.get('createdAt').toMillis();
  // Firestore sets timestamps at commit time; transaction retries may take arbitrarily long.
  // Verify the future-event guard explicitly, then advance the injected clock to committed time.
  const initialClock = now;
  now = inquiryTime - 1;
  await delivery.recordDealerInquiry(inquiries[0]);
  assert.equal((await db.doc(`dealerAnalyticsInquiries/${threadId}`).get()).exists, false);
  now = Math.max(initialClock, Date.now(), ...events.map(event => event.data.get('createdAt').toMillis()));
  await Promise.all([...events, ...events].map(delivery.recordDealerInquiry));
  assert.deepEqual(await stats('dealer', 7), { views: 1, inquiries: 1, days: 7 });
  assert.deepEqual(await stats('dealer', 30), { views: 2, inquiries: 1, days: 30 });
  const detailed = await delivery.getDealerStatistics(request('dealer', { days: 30, includeDaily: true }));
  assert.equal(detailed.daily.length, 30);
  assert.equal(detailed.daily.reduce((sum, row) => sum + row.views, 0), detailed.views);
  assert.equal(detailed.daily.reduce((sum, row) => sum + row.inquiries, 0), detailed.inquiries);
  assert.deepEqual(await stats('other', 7), { views: 0, inquiries: 0, days: 7 });
  await db.doc('dealerApplications/dealer').update({ status: 'rejected' });
  await assert.rejects(stats('dealer', 7), { code: 'permission-denied' });
});

test('price push is separately opted in, rollout gated, private and retry safe',withEmulator,async t=>{
 const db=firebaseForTest(t),sent=[];let now=Date.now();
 const delivery=deliveryHandlers(db,{send:async message=>sent.push(message)},null,()=>now);
 const register=(priceDrops,searchMatches=true)=>delivery.setAndroidPushRegistration(request('buyer',{installationId:'device',token:'buyer-installation-token',messages:false,searchMatches,priceDrops}));
 await db.doc('listings/car').set(listing);
 await db.doc('marketplaceRelease/v1_9').set({priceAlertsEnabled:true});
 await db.doc('users/buyer/favorites/car').set({createdAt:Timestamp.fromMillis(now-100)});
 await db.doc('users/buyer/data/priceAlerts').set({enabled:true,updatedAt:Timestamp.fromMillis(now-100)});
 await register(false);now+=10;
 const event={params:{uid:'buyer',notificationId:'price1'}};
 const row={kind:'priceDrop',listingId:'car',price:12500,previousPrice:15000,read:false,changedAt:Timestamp.fromMillis(now),createdAt:Timestamp.fromMillis(now)};
 await db.doc('users/buyer/notifications/price1').set(row);await delivery.deliverSearchMatchPush(event);assert.equal(sent.length,0);
 await db.doc('marketplaceRelease/v1_9').set({priceAlertPushEnabled:true},{merge:true});
 now+=10;await register(true,false);await delivery.deliverSearchMatchPush(event);assert.equal(sent.length,0,'no retrospective consent');
 now+=10;await db.doc('users/buyer/notifications/price2').set({...row,changedAt:Timestamp.fromMillis(now-1),createdAt:Timestamp.fromMillis(now-1)});
 const fresh={params:{uid:'buyer',notificationId:'price2'}};
 await delivery.deliverSearchMatchPush(fresh);await delivery.deliverSearchMatchPush(fresh);
 assert.equal(sent.length,1);assert.equal(sent[0].data.kind,'priceDrop');assert.equal(sent[0].notification,undefined);assert.equal(sent[0].data.price,undefined);
 await register(false);now+=10;await db.doc('users/buyer/notifications/price3').set({...row,changedAt:Timestamp.fromMillis(now-1)});
 await delivery.deliverSearchMatchPush({params:{uid:'buyer',notificationId:'price3'}});assert.equal(sent.length,1);
});

test('Radar push checks current profile and moderation before dispatch',withEmulator,async t=>{
 const db=firebaseForTest(t),sent=[];let now=Date.now();
 const delivery=deliveryHandlers(db,{send:async m=>sent.push(m)},null,()=>now);
 await delivery.setAndroidPushRegistration(request('buyer',{installationId:'device',token:'buyer-installation-token',messages:false,searchMatches:true,priceDrops:true}));
 await db.doc('marketplaceRelease/v1_9').set({priceAlertPushEnabled:true,radarPriceDropsEnabled:true});
 await db.doc('listings/car').set({...listing,make:'BMW',model:'M4'});
 const profile=db.doc('users/buyer/searchAlerts/profile');
 await profile.set({name:'BMW',filters:{make:'BMW'},countries:[],priceDrops:true,createdAt:Timestamp.fromMillis(now),priceDropsSince:Timestamp.fromMillis(now)});
 now+=100;
 const row={listingId:'car',read:false,createdAt:Timestamp.fromMillis(now-1),radarAlertId:'profile'};
 const price={...row,kind:'priceDrop',price:12500,previousPrice:15000,changedAt:Timestamp.fromMillis(now-1)};
 async function push(id,data){await db.doc('users/buyer/notifications/'+id).set(data);await delivery.deliverSearchMatchPush({params:{uid:'buyer',notificationId:id}});}
 await push('valid',price);assert.equal(sent.length,1);
 await profile.update({priceDrops:false});await push('revoked',price);assert.equal(sent.length,1);
 await db.doc('listingModeration/car').set({active:true});await push('held',row);assert.equal(sent.length,1);
 await db.doc('listingModeration/car').delete();await profile.delete();await push('deleted',row);assert.equal(sent.length,1);
});

test('availability push respects independent vehicle and device consent and stays generic',withEmulator,async t=>{
 const db=firebaseForTest(t),sent=[];let now=Date.now();
 const delivery=deliveryHandlers(db,{send:async message=>sent.push(message)},null,()=>now);
 await delivery.setAndroidPushRegistration(request('buyer',{installationId:'device',token:'buyer-installation-token',messages:false,searchMatches:false,priceDrops:true}));
 await db.doc('marketplaceRelease/v1_9').set({priceAlertsEnabled:true,priceAlertsV2Enabled:true,priceAlertPushEnabled:true});
 await db.doc('listings/car').set(listing);
 const start=Timestamp.fromMillis(now-100);
 const favorite=db.doc('users/buyer/favorites/car');
 await favorite.set({createdAt:start,priceAlert:{enabled:false,availableAgain:true,updatedAt:start}});
 await db.doc('users/buyer/data/priceAlerts').set({enabled:true,updatedAt:start});now+=100;
 const row={kind:'availableAgain',listingId:'car',read:false,createdAt:Timestamp.fromMillis(now-1),changedAt:Timestamp.fromMillis(now-1)};
 const push=async id=>{await db.doc('users/buyer/notifications/'+id).set(row);await delivery.deliverSearchMatchPush({params:{uid:'buyer',notificationId:id}});};
 await push('again');await push('again');assert.equal(sent.length,1);assert.equal(sent[0].data.kind,'availableAgain');assert.equal(sent[0].data.price,undefined);
 await favorite.update({'priceAlert.availableAgain':false});await push('off');assert.equal(sent.length,1);
});


test('Radar digest sends one private inbox push per consent category and batch, with live eligibility checks',withEmulator,async t=>{
 const db=firebaseForTest(t),sent=[];let now=Date.now();const delivery=deliveryHandlers(db,{send:async m=>sent.push(m)},null,()=>now);
 const register=(searchMatches,priceDrops)=>delivery.setAndroidPushRegistration(request('buyer',{installationId:'device',token:'buyer-installation-token',messages:false,searchMatches,priceDrops}));
 await register(true,false);const stamp=Timestamp.fromMillis(now);now+=100;
 await db.doc('listings/car').set({...listing,make:'BMW',model:'M4'});
 const profile=db.doc('users/buyer/searchAlerts/profile'),release=db.doc('marketplaceRelease/v1_9');
 await profile.set({name:'private',filters:{make:'BMW'},countries:[],intervalMinutes:60,createdAt:stamp,priceDrops:true,priceDropsSince:stamp});
 await release.set({radarDigestEnabled:true,radarDigestPushEnabled:true,radarPriceDropsEnabled:true,priceAlertPushEnabled:true});
 const batch='a'.repeat(64), row={listingId:'car',read:false,createdAt:Timestamp.fromMillis(now),radarEventAt:Timestamp.fromMillis(now-1),radarAlertId:'profile',radarDigest:true,radarBatchId:batch};
 async function push(id,data){await db.doc('users/buyer/notifications/'+id).set(data);await delivery.deliverSearchMatchPush({params:{uid:'buyer',notificationId:id}});}
 await push('ordinary',row);assert.equal(sent.length,0);
 const search={...row,radarDigestPush:'radarDigest'};await push('search',search);await push('duplicate',search);assert.equal(sent.length,1);assert.deepEqual(Object.keys(sent[0].data).sort(),['eventId','kind','uid']);assert.equal(sent[0].data.kind,'radarDigest');
 const price={...row,kind:'priceDrop',price:12500,previousPrice:15000,radarDigestPush:'radarPriceDigest'};await push('price-off',price);assert.equal(sent.length,1);
 now+=100;await register(false,true);await push('late',price);assert.equal(sent.length,1);
 now+=100;const fresh={...price,createdAt:Timestamp.fromMillis(now),radarEventAt:Timestamp.fromMillis(now-1),radarBatchId:'b'.repeat(64)};await push('price',fresh);await push('price-retry',fresh);assert.equal(sent.length,2);assert.equal(sent[1].data.kind,'radarPriceDigest');assert.deepEqual(Object.keys(sent[1].data).sort(),['eventId','kind','uid']);
 await profile.update({paused:true});await push('paused',{...fresh,radarBatchId:'c'.repeat(64)});assert.equal(sent.length,2);
 await profile.update({paused:false});await release.update({radarDigestPushEnabled:false});await push('rollback',{...fresh,radarBatchId:'d'.repeat(64)});assert.equal(sent.length,2);
});
