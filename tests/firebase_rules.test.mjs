import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds as checkSucceeds } from '@firebase/rules-unit-testing';
import {
  collection, deleteDoc, deleteField, doc, getDoc, getDocs, limit, orderBy, query,
  serverTimestamp, setDoc, updateDoc, where, writeBatch
} from 'firebase/firestore';
import { getBytes, ref, uploadBytes } from 'firebase/storage';

// Preserve the original assertion and report its call site for unexpected denials.
async function assertSucceeds(operation) {
  const location = new Error().stack?.split('\n')[2]?.trim();
  try { return await checkSucceeds(operation); }
  catch (error) { console.error('UNEXPECTED DENIAL:', location); throw error; }
}

const projectId = process.env.GCLOUD_PROJECT?.startsWith('demo-') ? process.env.GCLOUD_PROJECT : 'demo-limba';
const host = '127.0.0.1';
const env = await initializeTestEnvironment({
  projectId,
  firestore: {
    ...(process.env.FIRESTORE_EMULATOR_HOST ? {} : { host, port: 8082 }),
    rules: fs.readFileSync('firestore.rules', 'utf8')
  },
  storage: {
    ...(process.env.FIREBASE_STORAGE_EMULATOR_HOST ? {} : { host, port: 9199 }),
    rules: fs.readFileSync('storage.rules', 'utf8')
  }
});

const authenticated = (id, verified) => env.authenticatedContext(id, {
  email: `${id}@example.test`,
  email_verified: verified
});
const alice = authenticated('alice', true);
const bob = authenticated('bob', true);
const charlie = authenticated('charlie', true);
const unverified = authenticated('unverified', false);
const publicUser = env.unauthenticatedContext();
const dbA = alice.firestore();
const dbB = bob.firestore();
const dbC = charlie.firestore();
const dbU = unverified.firestore();
const dbGuest = publicUser.firestore();

const photoUrl = (id, owner = 'alice', file = '0.jpg') =>
  `https://firebasestorage.googleapis.com/v0/b/limba-auto.firebasestorage.app/o/listings%2F${owner}%2F${id}%2F${file}?alt=media&token=example`;

function car(id, uid = 'alice') {
  return {
    category: 'vehicles',
    uid,
    status: 'active',
    createdAt: serverTimestamp(),
    title: 'Nissan GT-R',
    description: 'Very good condition. Full history available on request.',
    price: 28000,
    country: 'AL',
    city: 'Tirana',
    condition: 'used',
    contactEmail: '',
    make: 'Nissan',
    model: 'GT-R',
    year: 2018,
    mileage: 77000,
    power: 550,
    fuel: 'petrol',
    transmission: 'automatic',
    body: 'coupe',
    sellerType: 'privateSeller',
    accidentStatus: 'no',
    conditionNote: 'Very good',
    image: photoUrl(id, uid),
    images: [photoUrl(id, uid)]
  };
}

const validSearch = {
  name: 'Nissan',
  filters: {
    keyword: '', make: 'Nissan', model: '', priceTo: '', yearFrom: '', mileageTo: '',
    fuel: '', transmission: '', body: '', sellerType: '', priceFrom: '', yearTo: ''
  },
  countries: ['AL']
};

try {
  const listed = doc(dbA, 'listings', 'car1');
  const reviewModerator=env.authenticatedContext('review-mod',{email_verified:true,limbaModerator:true}).firestore();
  await env.withSecurityRulesDisabled(async context=>{
    for(const name of ['sellerReviews','sellerReviewReports'])await setDoc(doc(context.firestore(),name,'server-only'),{buyerUid:'alice',sellerUid:'bob',state:'published',rating:5});
  });
  for(const database of [dbA,dbB,dbGuest,reviewModerator])for(const name of ['sellerReviews','sellerReviewReports']){
    const record=doc(database,name,'server-only');await assertFails(getDoc(record));await assertFails(getDocs(query(collection(database,name),limit(1))));await assertFails(setDoc(doc(database,name,'forged'),{state:'published'}));await assertFails(updateDoc(record,{rating:1}));await assertFails(deleteDoc(record));
  }

  const trustReviewer = env.authenticatedContext('trust-reviewer',{email_verified:true,limbaTrustReviewer:true}).firestore();
  await env.withSecurityRulesDisabled(async context=>{
    for(const name of ['trustCases','trustEvidence','trustReviewAudit','vehiclePassEntries','vehiclePassEvidence','vehiclePassGrants','vehiclePassAudit'])await setDoc(doc(context.firestore(),name,'private-test'),{uid:'alice',targetUid:'alice',bytes:'synthetic'});
  });
  for(const database of [dbA,dbB,dbGuest,trustReviewer])for(const name of ['trustCases','trustEvidence','trustReviewAudit','vehiclePassEntries','vehiclePassEvidence','vehiclePassGrants','vehiclePassAudit']){
    await assertFails(getDoc(doc(database,name,'private-test')));
    await assertFails(setDoc(doc(database,name,'client-test'),{uid:'alice'}));
  }

  const dealerAccount = env.authenticatedContext('applicant', { email: 'applicant@example.test', email_verified: true });
  const unconfirmedDealer = env.authenticatedContext('applicant', { email: 'applicant@example.test', email_verified: false });
  const dealerAdmin = env.authenticatedContext('moderator', { email: 'admin@example.test', email_verified: true, limbaAdmin: true });
  const dbDealer = dealerAccount.firestore();
  const dbDealerUnconfirmed = unconfirmedDealer.firestore();
  const dbDealerAdmin = dealerAdmin.firestore();
  const dealerDoc = database => doc(database, 'dealerApplications', 'applicant');
  const application = {
    companyName: 'Auto Example', email: 'applicant@example.test',
    status: 'verificationRequired', reviewerUid: '',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  };
  const dealerListing = doc(dbDealer, 'listings', 'dealer-car');
  const dealerProfile = database => doc(database, 'dealerProfiles', 'applicant');
  const business = {
    companyName: 'Auto Example AG', city: 'Tirana', country: 'AL',
    website: 'https://dealer.example/angebote', published: false, updatedAt: serverTimestamp()
  };
  await assertFails(setDoc(dealerListing, { ...car('dealer-car', 'applicant'), sellerType: 'dealer' }));
  await assertFails(setDoc(dealerProfile(dbDealer), business));
  await assertFails(setDoc(dealerDoc(dbDealerUnconfirmed), { ...application, status: 'pending' }));
  await assertFails(setDoc(dealerDoc(dbDealerUnconfirmed), { ...application, email: 'other@example.test' }));
  await assertFails(setDoc(dealerDoc(dbDealerUnconfirmed), { ...application, companyName: '  ' }));
  await assertSucceeds(setDoc(dealerDoc(dbDealerUnconfirmed), application));
  await assertFails(getDoc(dealerDoc(dbA)));
  await assertFails(getDoc(dealerDoc(dbGuest)));
  await assertFails(getDocs(query(collection(dbDealer, 'dealerApplications'), limit(50))));
  await assertFails(updateDoc(dealerDoc(dbDealerUnconfirmed), { status: 'pending', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(dealerDoc(dbDealerAdmin), { status: 'approved', reviewerUid: 'moderator', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(dealerDoc(dbDealer), { status: 'pending', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(dealerDoc(dbDealer), { status: 'approved', reviewerUid: 'applicant', updatedAt: serverTimestamp() }));
  const selfAdmin = env.authenticatedContext('applicant', { email: 'applicant@example.test', email_verified: true, limbaAdmin: true }).firestore();
  await assertFails(updateDoc(dealerDoc(selfAdmin), { status: 'approved', reviewerUid: 'applicant', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(dealerDoc(dbDealerAdmin), {
    status: 'approved', companyName: 'Other Company', reviewerUid: 'moderator', updatedAt: serverTimestamp()
  }));
  await assertSucceeds(getDocs(query(collection(dbDealerAdmin, 'dealerApplications'), where('status', '==', 'pending'), limit(50))));
  await assertFails(getDocs(collection(dbDealerAdmin, 'dealerApplications')));
  await assertSucceeds(updateDoc(dealerDoc(dbDealerAdmin), { status: 'rejected', reviewerUid: 'moderator', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(dealerDoc(dbDealer), {
    status: 'pending', companyName: 'Auto Example AG', reviewerUid: '', updatedAt: serverTimestamp()
  }));
  await env.withSecurityRulesDisabled(async context=>setDoc(doc(context.firestore(),'marketplaceRelease','v1_9'),{auditedDealerReviewsEnabled:true},{merge:true}));
  await assertFails(updateDoc(dealerDoc(dbDealerAdmin), { status: 'approved', reviewerUid: 'moderator', updatedAt: serverTimestamp() }));
  await env.withSecurityRulesDisabled(async context=>setDoc(doc(context.firestore(),'marketplaceRelease','v1_9'),{auditedDealerReviewsEnabled:false},{merge:true}));
  await assertSucceeds(updateDoc(dealerDoc(dbDealerAdmin), { status: 'approved', reviewerUid: 'moderator', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(dealerDoc(dbDealer), { status: 'pending', reviewerUid: '', updatedAt: serverTimestamp() }));
  await assertSucceeds(getDoc(dealerDoc(dbDealer)));
  await assertFails(setDoc(dealerProfile(dbDealer), { ...business, companyName: 'Another name' }));
  await assertFails(setDoc(dealerProfile(dbDealer), { ...business, email: 'private@example.test' }));
  await assertFails(setDoc(dealerProfile(dbDealer), { ...business, website: 'javascript:alert(1)' }));
  await assertFails(setDoc(dealerProfile(dbA), business));
  await assertSucceeds(setDoc(dealerProfile(dbDealer), business));
  await assertSucceeds(getDoc(dealerProfile(dbDealer)));
  await assertFails(getDoc(dealerProfile(dbGuest)));
  await assertSucceeds(updateDoc(dealerProfile(dbDealer), { published: true, updatedAt: serverTimestamp() }));
  await assertSucceeds(getDoc(dealerProfile(dbGuest)));
  await assertFails(getDocs(collection(dbGuest, 'dealerProfiles')));
  await assertSucceeds(updateDoc(dealerProfile(dbDealer), { published: false, updatedAt: serverTimestamp() }));
  await assertFails(getDoc(dealerProfile(dbGuest)));
  await assertSucceeds(setDoc(dealerListing, { ...car('dealer-car', 'applicant'), sellerType: 'dealer' }));
  await assertSucceeds(updateDoc(dealerListing, { price: 29999 }));
  await assertFails(updateDoc(doc(dbDealer, 'listings', 'dealer-car'), { uid: 'alice' }));
  await assertFails(setDoc(doc(dbA, 'listings', 'unapproved-dealer'), { ...car('unapproved-dealer'), sellerType: 'dealer' }));

  // A revoked approval cannot be restored by the seller; internal package/review documents never readable directly.
  await env.withSecurityRulesDisabled(async context=>{
    const adminDb=context.firestore();
    await updateDoc(dealerDoc(adminDb),{status:'revoked'});
    await updateDoc(doc(adminDb,dealerListing.path),{status:'paused'});
    await updateDoc(dealerProfile(adminDb),{published:true});
    await setDoc(doc(adminDb,'dealerMedia','applicant'),{logo:'fixture'});
    await setDoc(doc(adminDb,'dealerRevocationProposals','applicant'),{reason:'private'});
    await setDoc(doc(adminDb,'dealerPackageCatalog','fixture'),{name:'Fixture',active:true});
    await setDoc(doc(adminDb,'dealerPackageAssignments','applicant'),{packageId:'fixture',expiresAt:Date.now()+10000});
  });
  await assertFails(getDoc(dealerProfile(dbGuest)));
  await assertFails(getDoc(doc(dbGuest,'dealerMedia','applicant')));
  await assertFails(getDoc(doc(dbGuest,dealerListing.path)));
  await assertFails(updateDoc(dealerListing,{status:'active'}));
  await assertFails(updateDoc(dealerDoc(dbDealer),{status:'pending',reviewerUid:'',updatedAt:serverTimestamp()}));
  for(const database of [dbDealer,dbDealerAdmin,dbGuest]) for(const [collection,id] of [['dealerRevocationProposals','applicant'],['dealerPackageCatalog','fixture'],['dealerPackageAssignments','applicant']]){
    await assertFails(getDoc(doc(database,collection,id)));await assertFails(setDoc(doc(database,collection,id),{active:true}));
  }
  // Restore the earlier fixture for unrelated later regression cases.
  await env.withSecurityRulesDisabled(async context=>{const adminDb=context.firestore();await updateDoc(dealerDoc(adminDb),{status:'approved'});await updateDoc(doc(adminDb,dealerListing.path),{status:'active'});await updateDoc(dealerProfile(adminDb),{published:false});});

  // Positive marketplace path.
  await assertSucceeds(setDoc(listed, car('car1')));
  await assertFails(updateDoc(listed, { customsStatus: 'cleared' }));
  await assertFails(updateDoc(listed, { customsStatus: 'certified', customsCountry: 'AL' }));
  await assertFails(updateDoc(listed, { customsStatus: 'cleared', customsCountry: 'CH' }));
  await assertSucceeds(updateDoc(listed, { customsStatus: 'cleared', customsCountry: 'AL' }));
  await assertFails(updateDoc(doc(dbB, listed.path), { customsStatus: 'unknown' }));
  await assertSucceeds(updateDoc(listed, { placeId: 'gn-3183875' }));
  await assertFails(updateDoc(listed, { placeId: 'coordinates' }));
  await assertSucceeds(getDoc(doc(dbGuest, 'listings', 'car1')));
  const tuned = doc(dbA, 'listings', 'tuned');
  await assertSucceeds(setDoc(tuned, {...car('tuned'),modelExtension:'MTM',title:'Nissan GT-R MTM'}));
  await assertFails(updateDoc(tuned, {modelExtension:'x'.repeat(41),title:'Nissan GT-R '+ 'x'.repeat(41)}));
  await assertFails(updateDoc(tuned, {modelExtension:'ABT'}));
  // Public vehicle passport: optional seller statements, never verified data.
  await assertSucceeds(updateDoc(tuned, {
    serviceHistory:'Oil and filter service at 50000 km',
    modificationNotes:'MTM tuning stated by seller',
    documentNotes:'Service invoices available on request'
  }));
  await assertFails(updateDoc(tuned, {serviceHistory:'x'.repeat(501)}));
  await assertFails(updateDoc(tuned, {modificationNotes:'x'.repeat(501)}));
  await assertFails(updateDoc(tuned, {documentNotes:'x'.repeat(241)}));
  await assertFails(updateDoc(tuned, {serviceHistory:{trusted:true}}));
  await assertFails(updateDoc(tuned, {documentsVerified:true}));
  await assertSucceeds(updateDoc(tuned, {engineName:'2.0 TDI',engineCapacity:1968}));
  await assertFails(updateDoc(tuned, {engineName:'x'.repeat(81)}));
  await assertFails(updateDoc(tuned, {engineCapacity:12001}));
  await assertFails(updateDoc(tuned, {engineCapacity:-1}));
  await assertFails(updateDoc(tuned, {engineCapacity:'1968'}));
  await assertSucceeds(updateDoc(tuned, {engineName:deleteField(),engineCapacity:deleteField()}));

  await assertSucceeds(updateDoc(tuned, {serviceHistory:deleteField()}));

  const photoDetails = { '0': { kind: 'damage', note: 'Small scratch on right door' } };
  const batteryReport = { health: 94.7, measuredAt: '2026-10-15', issuer: 'Example Inspection', url: 'https://example.test/report.pdf' };
  const electric = doc(dbA, 'listings', 'electric');
  await assertSucceeds(setDoc(electric, { ...car('electric'), fuel: 'electric', photoDetails, batteryReport }));
  await assertSucceeds(updateDoc(electric, { conditionNote: 'Legacy editor update' }));
  await assertFails(updateDoc(electric, { photoDetails: { '1': photoDetails['0'] } }));
  await assertFails(updateDoc(electric, { photoDetails: { '0': { kind: 'damage', note: 'x'.repeat(161) } } }));
  await assertFails(updateDoc(electric, { batteryReport: { ...batteryReport, health: 101 } }));
  await assertFails(updateDoc(electric, { batteryReport: { ...batteryReport, url: 'http://example.test/report.pdf' } }));
  await assertSucceeds(updateDoc(electric, { photoDetails: {}, batteryReport: deleteField() }));
  await assertSucceeds(updateDoc(electric,{equipmentText:'Heated seats',electricConsumptionKwh100km:17.5,batteryCapacityKwh:75,electricRangeKm:450}));
  await assertFails(updateDoc(electric,{batteryCapacityKwh:'75'}));
  await assertFails(updateDoc(electric,{electricRangeKm:2001}));
  await assertFails(updateDoc(electric,{consumptionL100km:-1}));
  await assertFails(updateDoc(electric,{equipmentText:'x'.repeat(501)}));
  await assertSucceeds(updateDoc(electric,{warrantyStatus:'yes'}));
  await assertSucceeds(updateDoc(electric,{warrantyStatus:'no'}));
  await assertSucceeds(updateDoc(electric,{warrantyStatus:'unknown'}));
  await assertFails(updateDoc(electric,{warrantyStatus:'guaranteed'}));
  await assertFails(updateDoc(electric,{warrantyStatus:true}));
  await assertFails(updateDoc(doc(dbB,electric.path),{batteryCapacityKwh:60}));
  await assertSucceeds(updateDoc(electric,{batteryCapacityKwh:deleteField()}));


  const allPhotos = Array.from({ length: 6 }, (_, slot) => photoUrl('all-photos', 'alice', `${slot}.jpg`));
  const allPhotoDetails = Object.fromEntries(allPhotos.map((_, slot) => [String(slot), photoDetails['0']]));
  const fullListing = doc(dbA, 'listings', 'all-photos');
  console.log('CHECK legacy six-photo listing');
  await assertSucceeds(setDoc(fullListing, {
    ...car('all-photos'), fuel: 'electric', image: allPhotos[0], images: allPhotos,
    photoDetails: allPhotoDetails, batteryReport, modelExtension: 'Special', title: 'Nissan GT-R Special',
    serviceHistory: 'Service details', modificationNotes: 'Modification details', documentNotes: 'Documents on request',
    engineName: 'Electric', engineCapacity: 0
  }));
  await assertSucceeds(updateDoc(fullListing, { price: 29000 }));
  await assertSucceeds(updateDoc(fullListing, { warrantyStatus: 'yes' }));
  await assertFails(updateDoc(fullListing, { warrantyStatus: 'invalid' }));
  await assertFails(updateDoc(fullListing, { images: ['https://evil.example/photo.jpg'], image: 'https://evil.example/photo.jpg' }));
  await assertFails(updateDoc(fullListing, { photoDetails: { '0': {kind:'other',note:'x'.repeat(161)} } }));
  await assertFails(updateDoc(fullListing, { batteryReport: {...batteryReport,health:101} }));
  console.log('PASS legacy six-photo listing and edit');

  await assertSucceeds(getDocs(query(collection(dbGuest, 'listings'), where('status', '==', 'active'))));

  // Public-list exploit and authentication/ownership attacks.
  await assertFails(getDocs(collection(dbGuest, 'listings')));
  await assertFails(setDoc(doc(dbGuest, 'listings', 'anonymous'), car('anonymous')));
  await assertFails(setDoc(doc(dbU, 'listings', 'unverified'), car('unverified', 'unverified')));
  await assertFails(setDoc(doc(dbB, 'listings', 'impersonation'), car('impersonation', 'alice')));
  await assertFails(updateDoc(doc(dbB, 'listings', 'car1'), { price: 1 }));
  await assertFails(deleteDoc(doc(dbB, 'listings', 'car1')));

  // Schema, PII, type, size, path and immutable-field attacks.
  await assertFails(setDoc(doc(dbA, 'listings', 'pii'), { ...car('pii'), contactEmail: 'alice@example.test' }));
  await assertFails(setDoc(doc(dbA, 'listings', 'wrong-bucket'), {
    ...car('wrong-bucket'),
    image: photoUrl('wrong-bucket').replace('limba-auto.firebasestorage.app', 'attacker.example'),
    images: [photoUrl('wrong-bucket').replace('limba-auto.firebasestorage.app', 'attacker.example')]
  }));
  await assertFails(updateDoc(listed, { description: 'x'.repeat(3001) }));
  await assertFails(updateDoc(listed, { price: 'free' }));
  await assertFails(updateDoc(listed, { extraData: 'schema pollution' }));
  await assertFails(updateDoc(listed, { description: deleteField() }));
  await assertFails(updateDoc(listed, { uid: 'bob' }));
  await assertFails(updateDoc(listed, { createdAt: new Date(0) }));
  await assertFails(updateDoc(listed, { status: 'archived' }));

  // Owner workflow and private account paths.
  await assertSucceeds(updateDoc(listed, { status: 'sold' }));
  await assertFails(getDoc(doc(dbGuest, 'listings', 'car1')));
  await assertFails(getDoc(doc(dbB, 'listings', 'car1')));
  await assertSucceeds(getDoc(listed));
  await assertSucceeds(updateDoc(listed, { status: 'active' }));

  // Release 1.7 collections are populated by the trusted backend.
  const sentAt = new Date();
  await env.withSecurityRulesDisabled(async (context) => {
    const database = context.firestore();
    await Promise.all([
      setDoc(doc(database, 'chatThreads', 'thread1'), {
        listingId: 'car1', listingTitle: 'Nissan GT-R', buyerUid: 'bob', sellerUid: 'alice',
        participants: ['bob', 'alice'], blockedBy: [], updatedAt: sentAt, createdAt: sentAt, lastMessage: 'Is it available?'
      }),
      setDoc(doc(database, 'chatThreads', 'thread1', 'messages', 'message1'), {
        text: 'Is it available?', senderUid: 'bob', createdAt: sentAt
      }),
      setDoc(doc(database, 'listings', 'car1', 'priceHistory', 'event1'), {
        price: 28000, previousPrice: 29000, changedAt: sentAt
      }),
      setDoc(doc(database, 'users', 'bob', 'searchAlerts', 'alert1'), { ...validSearch, createdAt: sentAt }),
      setDoc(doc(database, 'users', 'bob', 'notifications', 'notice1'), {
        listingId: 'car1', listingTitle: 'Nissan GT-R', searchName: 'Nissan', createdAt: sentAt, read: false
      })
    ]);
  });

  const inbox = (database, uid) => query(collection(database, 'chatThreads'),
    where('participants', 'array-contains', uid), orderBy('updatedAt', 'desc'), limit(50));
  await assertSucceeds(getDocs(inbox(dbB, 'bob')));
  await assertSucceeds(getDocs(inbox(dbA, 'alice')));
  await assertFails(getDocs(inbox(dbC, 'bob')));
  await assertFails(getDocs(query(collection(dbB, 'chatThreads'), where('participants', 'array-contains', 'bob'))));
  await assertFails(getDoc(doc(dbC, 'chatThreads', 'thread1')));
  await assertSucceeds(getDocs(collection(dbB, 'chatThreads', 'thread1', 'messages')));
  await assertFails(getDocs(collection(dbC, 'chatThreads', 'thread1', 'messages')));
  await assertFails(updateDoc(doc(dbB, 'chatThreads', 'thread1'), { blockedBy: ['bob'] }));
  await assertFails(updateDoc(doc(dbB, 'chatThreads', 'thread1'), { sellerReadSequence: 100 }));
  await assertFails(setDoc(doc(dbB, 'chatThreads', 'thread1', 'messages', 'message2'), {
    text: 'Yes', senderUid: 'bob', createdAt: serverTimestamp()
  }));

  const priceEvent = (database) => doc(database, 'listings', 'car1', 'priceHistory', 'event1');
  await assertSucceeds(getDoc(priceEvent(dbGuest)));
  await assertFails(updateDoc(priceEvent(dbA), { price: 1 }));
  await assertSucceeds(updateDoc(listed, { status: 'paused' }));
  await assertFails(getDoc(priceEvent(dbGuest)));
  await assertFails(getDoc(priceEvent(dbB)));
  await assertSucceeds(getDoc(priceEvent(dbA)));
  await assertSucceeds(updateDoc(listed, { status: 'active' }));

  const alert = (database) => doc(database, 'users', 'bob', 'searchAlerts', 'alert1');
  await assertSucceeds(getDoc(alert(dbB)));
  await assertFails(getDoc(alert(dbA)));
  await assertFails(updateDoc(alert(dbB), { name: 'Other search' }));
  await assertFails(updateDoc(alert(dbB), {digestPending:[{id:'fake',listingId:'car1'}],digestDueAt:sentAt}));
  const notification = (database) => doc(database, 'users', 'bob', 'notifications', 'notice1');
  await assertSucceeds(getDoc(notification(dbB)));
  await assertFails(getDoc(notification(dbA)));
  await assertFails(updateDoc(notification(dbA), { read: true }));
  await assertFails(updateDoc(notification(dbB), { read: true, listingId: 'electric' }));
  await assertFails(updateDoc(notification(dbB), {read:true,radarDigest:true,radarBatchId:'fake'}));
  await assertSucceeds(updateDoc(notification(dbB), { read: true }));
  await assertFails(updateDoc(notification(dbB), { read: false }));

  const pricePref = database => doc(database, 'users', 'bob', 'data', 'priceAlerts');
  await assertSucceeds(setDoc(pricePref(dbB), {enabled:true,updatedAt:serverTimestamp()}));
  await assertFails(getDoc(pricePref(dbA)));
  await assertFails(setDoc(pricePref(dbA), {enabled:false,updatedAt:serverTimestamp()}));
  await assertFails(setDoc(pricePref(dbB), {enabled:'true',updatedAt:serverTimestamp()}));
  await assertSucceeds(setDoc(pricePref(dbB), {enabled:false,updatedAt:serverTimestamp()}));
  const favorite = doc(dbA, 'users', 'alice', 'favorites', 'car1');
  await assertSucceeds(setDoc(favorite, { createdAt: serverTimestamp() }));
  await assertFails(setDoc(doc(dbB, 'users', 'alice', 'favorites', 'car1'), { createdAt: serverTimestamp() }));
  await assertFails(setDoc(doc(dbA, 'users', 'alice', 'favorites', 'missing'), { createdAt: serverTimestamp() }));
  await assertFails(setDoc(doc(dbA, 'users', 'alice', 'favorites', 'car1'), {
    createdAt: serverTimestamp(), extra: true
  }));

  // Individual price settings are server-owned even on an otherwise client-owned favorite.
  await env.withSecurityRulesDisabled(async context=>updateDoc(doc(context.firestore(),favorite.path),{priceAlert:{enabled:true,targetPrice:10000,minPercent:5,availableAgain:true,updatedAt:new Date()}}));
  await assertSucceeds(getDoc(favorite));
  await assertFails(getDoc(doc(dbB,favorite.path)));
  await assertFails(updateDoc(favorite,{priceAlert:{enabled:false}}));
  await assertFails(setDoc(favorite,{createdAt:serverTimestamp()}));
  await env.withSecurityRulesDisabled(async context=>setDoc(doc(context.firestore(),favorite.path),{createdAt:new Date()}));
  const searches = doc(dbA, 'users', 'alice', 'data', 'searches');
  await assertSucceeds(setDoc(searches, { items: [validSearch] }));
  await assertFails(setDoc(doc(dbB, 'users', 'alice', 'data', 'searches'), { items: [validSearch] }));
  await assertFails(setDoc(searches, { items: [{ ...validSearch, name: 'x'.repeat(121) }] }));
  await assertFails(setDoc(searches, { items: [{ ...validSearch, filters: { keyword: '' } }] }));
  await assertFails(setDoc(searches, { items: Array.from({ length: 21 }, () => validSearch) }));
  await assertSucceeds(setDoc(searches,{items:[{...validSearch,filters:{...validSearch.filters,mileageFrom:'30000',powerFrom:'100',powerTo:'600',engineTerm:'TDI',capacityFrom:'1500',capacityTo:'3000'}}]}));
  await assertFails(setDoc(searches,{items:[{...validSearch,filters:{...validSearch.filters,capacityFrom:100}}]}));
  await assertFails(setDoc(searches,{items:[{...validSearch,filters:{...validSearch.filters,engineTerm:'x'.repeat(81)}}]}));


  const preferences = doc(dbA, 'users', 'alice', 'data', 'preferences');
  await assertSucceeds(setDoc(preferences, { countries: ['AL', 'HR'] }));
  await assertFails(setDoc(preferences, { countries: ['CH'] }));
  await assertFails(setDoc(preferences, { countries: ['AL'], extra: true }));

  // Deterministic report IDs prevent replay/spam for the same user/listing pair.
  const report = doc(dbB, 'reports', 'bob_car1');
  const reportData = {
    listingId: 'car1', reporterUid: 'bob', reason: 'fraud', createdAt: serverTimestamp()
  };
  await assertFails(setDoc(doc(dbA, 'reports', 'alice_car1'), {...reportData, reporterUid:'alice'}));
  await assertSucceeds(setDoc(report, reportData));
  await assertFails(setDoc(report, reportData));
  await assertFails(setDoc(doc(dbB, 'reports', 'random'), reportData));
  await assertFails(getDoc(report));
  await assertFails(setDoc(doc(dbU, 'reports', 'unverified_car1'), {
    listingId: 'car1', reporterUid: 'unverified', reason: 'fraud', createdAt: serverTimestamp()
  }));

  // Storage path, verification, content type and file-slot enforcement.
  const storeAlice = alice.storage('gs://limba-auto.firebasestorage.app');
  const storeGuest = publicUser.storage('gs://limba-auto.firebasestorage.app');
  const storeBob = bob.storage('gs://limba-auto.firebasestorage.app');
  const storeU = unverified.storage('gs://limba-auto.firebasestorage.app');
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  await env.withSecurityRulesDisabled(async context => {
    const storage = context.storage('gs://limba-auto.firebasestorage.app');
    await uploadBytes(ref(storage, 'listings/alice/car1/0.jpg'), bytes, { contentType: 'image/jpeg' });
    await uploadBytes(ref(storage, 'listings/alice/car1/clean-1.jpg'), bytes, { contentType: 'image/jpeg' });
  });
  await assertSucceeds(getBytes(ref(storeGuest, 'listings/alice/car1/0.jpg')));
  await assertSucceeds(getBytes(ref(storeGuest, 'listings/alice/car1/clean-1.jpg')));
  // New token-free objects are not public until the listing actually references them.
  const ruleFile='replace-11111111-1111-4111-8111-111111111111.jpg';
  const rulePath=`listings/alice/car1/${ruleFile}`;
  const canonical=`https://firebasestorage.googleapis.com/v0/b/limba-auto.firebasestorage.app/o/${encodeURIComponent(rulePath)}?alt=media`;
  let previousPhotos;
  await env.withSecurityRulesDisabled(async context=>{
    const storage=context.storage('gs://limba-auto.firebasestorage.app');
    await uploadBytes(ref(storage,rulePath),bytes,{contentType:'image/jpeg',customMetadata:{limbaRulePhoto:'true'}});
    const row=doc(context.firestore(),'listings','car1');previousPhotos=(await getDoc(row)).data();
  });
  await assertFails(getBytes(ref(storeGuest,rulePath)));
  await assertSucceeds(getBytes(ref(storeAlice,rulePath)));
  await env.withSecurityRulesDisabled(async context=>{
    await updateDoc(doc(context.firestore(),'listings','car1'),{images:[canonical],image:canonical});
  });
  await assertSucceeds(getBytes(ref(storeGuest,rulePath)));
  await env.withSecurityRulesDisabled(async context=>{
    await updateDoc(doc(context.firestore(),'listings','car1'),{images:previousPhotos.images,image:previousPhotos.image});
  });
  await assertFails(getBytes(ref(storeGuest,rulePath)));

  await assertSucceeds(updateDoc(listed, {status:'paused'}));
  await assertFails(getBytes(ref(storeGuest, 'listings/alice/car1/0.jpg')));
  await assertFails(getBytes(ref(storeBob, 'listings/alice/car1/clean-1.jpg')));
  await assertSucceeds(getBytes(ref(storeAlice, 'listings/alice/car1/0.jpg')));
  await assertSucceeds(updateDoc(listed, {status:'active'}));
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(),'listingModeration','car1'), {state:'hold'});
  });
  await assertFails(getBytes(ref(storeGuest, 'listings/alice/car1/0.jpg')));
  await assertFails(getBytes(ref(storeBob, 'listings/alice/car1/clean-1.jpg')));
  await assertSucceeds(getBytes(ref(storeAlice, 'listings/alice/car1/0.jpg')));
  await env.withSecurityRulesDisabled(async context => {
    await deleteDoc(doc(context.firestore(),'listingModeration','car1'));
  });
  await assertSucceeds(getBytes(ref(storeGuest, 'listings/alice/car1/0.jpg')));
  await assertFails(getDoc(doc(dbA,'privacyDeletionRequests','alice')));
  await assertFails(setDoc(doc(dbA,'privacyDeletionRequests','alice'), {status:'pending'}));
  await assertFails(setDoc(doc(dbA,'accountRestrictions','alice'), {active:false}));
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(),'accountRestrictions','alice'), {active:true});
  });
  await assertFails(updateDoc(listed, {status:'paused'}));
  await assertFails(setDoc(preferences, {countries:['AL']}));
  await assertSucceeds(getDoc(preferences));
  await env.withSecurityRulesDisabled(async context => {
    await deleteDoc(doc(context.firestore(),'accountRestrictions','alice'));
  });

  await assertFails(uploadBytes(ref(storeAlice, 'listings/alice/car1/0.jpg'), bytes, { contentType: 'image/jpeg' }));
  await assertFails(uploadBytes(ref(storeBob, 'listings/alice/car1/1.jpg'), bytes, { contentType: 'image/jpeg' }));
  await assertFails(uploadBytes(ref(storeU, 'listings/unverified/car1/1.jpg'), bytes, { contentType: 'image/jpeg' }));
  await assertFails(uploadBytes(ref(storeAlice, 'listings/alice/car1/6.jpg'), bytes, { contentType: 'image/jpeg' }));
  await assertFails(uploadBytes(ref(storeAlice, 'listings/alice/car1/1.html'), bytes, { contentType: 'text/html' }));
  await assertFails(uploadBytes(ref(storeAlice, 'listings/alice/invalid id/1.jpg'), bytes, { contentType: 'image/jpeg' }));

  const config = doc(dbA, 'marketplaceSecurity', 'enforcement');
  const rollout = doc(dbA, 'marketplaceRelease', 'v1_9');
  await assertSucceeds(getDoc(doc(dbGuest, rollout.path)));
  await assertFails(setDoc(rollout, { searchEnabled: true }));
  const draft = doc(dbA, 'users/alice/listingDrafts/current');
  const initialDraft = {
    draftId: 'test-generation-01', revision: 1, state: 'open', updatedAt: serverTimestamp(),
    fields: { make: 'Nissan', price: '28000', placeId: 'gn-3183875' }
  };
  await assertFails(setDoc(doc(dbB, draft.path), initialDraft));
  await assertFails(setDoc(doc(dbU, 'users/unverified/listingDrafts/current'), initialDraft));
  await assertFails(setDoc(draft, { ...initialDraft, fields: { photos: ['test.jpg'] } }));
  await assertFails(setDoc(draft, { ...initialDraft, fields: { description: 'a'.repeat(3001) } }));
  await assertSucceeds(setDoc(draft, initialDraft));
  await assertSucceeds(getDoc(draft));
  await assertFails(getDoc(doc(dbGuest, draft.path)));
  await assertFails(getDoc(doc(dbB, draft.path)));
  await assertFails(setDoc(draft, { ...initialDraft, revision: 3 }));
  // Phase 1.11: two concurrent writes claiming the same revision must not both win.
  const competing = await Promise.allSettled([
    setDoc(draft, { ...initialDraft, revision: 2, fields: { ...initialDraft.fields, price: '27000' } }),
    setDoc(draft, { ...initialDraft, revision: 2, fields: { ...initialDraft.fields, price: '26000' } }),
  ]);
  if (competing.filter(outcome => outcome.status === 'fulfilled').length !== 1) {
    throw new Error('Expected exactly one successful concurrent draft update');
  }
  await assertFails(setDoc(draft, { ...initialDraft, revision: 2 }));
  console.log('PASS competing draft revisions reject stale writes');
  const secureId = 'sanitized';
  const secureListing = doc(dbA, 'listings', secureId);
  const grant = doc(dbA, 'listingUploads', secureId);
  const cleanUrl = photoUrl(secureId, 'alice', 'clean-0.jpg');
  const secureCar = { ...car(secureId), images: [cleanUrl], image: cleanUrl };

  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, config.path), { pipelineEnabled: true, requirePipeline: true });
    await setDoc(doc(db, grant.path), {
      uid: 'alice', used: false, images: [cleanUrl], expiresAt: new Date(Date.now() + 120_000)
    });
  });
  await assertSucceeds(getDoc(doc(dbGuest, config.path)));
  await assertFails(setDoc(config, { requirePipeline: false }));
  await assertFails(getDoc(grant));
  await assertFails(setDoc(secureListing, secureCar));
  await assertFails(updateDoc(grant, { used: true }));
  await assertFails(setDoc(doc(dbA, 'listings', 'without-grant'), car('without-grant')));
  const publishedDraft = {
    draftId: initialDraft.draftId, revision: 3, state: 'published', listingId: secureId, updatedAt: serverTimestamp()
  };
  await assertFails(setDoc(draft, publishedDraft));
  const listingBatch = (db, data) => {
    const batch = writeBatch(db);
    batch.set(doc(db, secureListing.path), data);
    batch.update(doc(db, grant.path), { used: true });
    batch.set(doc(db, draft.path), publishedDraft);
    return batch.commit();
  };
  await assertFails(listingBatch(dbA, car(secureId)));
  await assertFails(listingBatch(dbB, { ...secureCar, uid: 'bob' }));
  await assertFails(listingBatch(dbA, { ...secureCar, image: photoUrl(secureId) }));
  await assertFails(listingBatch(dbA, { ...secureCar, description: 'too short' }));
  console.log('CHECK atomic prepared listing + upload grant + draft');
  await assertSucceeds(listingBatch(dbA, secureCar));
  console.log('PASS atomic prepared listing + upload grant + draft');
  // A second submission cannot reuse the consumed grant and published draft.
  await assertFails(listingBatch(dbA, secureCar));
  await assertFails(updateDoc(grant, { used: false }));
  await assertFails(setDoc(draft, { ...initialDraft, revision: 4 }));
  await assertSucceeds(setDoc(draft, { ...initialDraft, draftId: 'test-generation-02' }));
  await assertSucceeds(setDoc(draft, {
    draftId: 'test-generation-02', revision: 2, state: 'discarded', updatedAt: serverTimestamp()
  }));
  const fullSecure = 'sanitized-with-six-photos';
  const secureImages = Array.from({ length: 6 }, (_, slot) => photoUrl(fullSecure, 'alice', `clean-${slot}.jpg`));
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'listingUploads', fullSecure), {
      uid: 'alice', used: false, images: secureImages, expiresAt: new Date(Date.now() + 120_000)
    });
  });
  const fullBatch = writeBatch(dbA);
  fullBatch.set(doc(dbA, 'listings', fullSecure), {
    ...car(fullSecure), customsStatus: 'cleared', customsCountry: 'AL', fuel: 'electric', image: secureImages[0], images: secureImages,
    photoDetails: allPhotoDetails, batteryReport, modelExtension: 'Special', title: 'Nissan GT-R Special',
    serviceHistory: 'Service details', modificationNotes: 'Modification details', documentNotes: 'Documents on request',
    engineName: 'Electric', engineCapacity: 0, equipmentText: 'Heated seats', electricConsumptionKwh100km: 17.5, batteryCapacityKwh: 75, electricRangeKm: 450, warrantyStatus: 'yes'
  });
  fullBatch.update(doc(dbA, 'listingUploads', fullSecure), { used: true });
  console.log('CHECK atomic prepared six-photo listing');
  await assertSucceeds(fullBatch.commit());
  console.log('PASS atomic prepared six-photo listing');
  await assertSucceeds(getDoc(doc(dbGuest, secureListing.path)));
  await assertFails(updateDoc(secureListing, {
    image: photoUrl(secureId), images: [photoUrl(secureId)]
  }));
  await assertFails(setDoc(doc(dbB, 'reports', 'bob_car1'), { ...reportData, reporterUid: 'bob' }));
  await assertFails(uploadBytes(ref(storeAlice, 'listings/alice/car1/1.jpg'), bytes, { contentType: 'image/jpeg' }));
  await assertFails(uploadBytes(ref(storeAlice, 'listings/alice/sanitized/clean-0.jpg'), bytes, { contentType: 'image/jpeg' }));

  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, 'listingModeration', secureId), { state: 'hold' });
    await updateDoc(doc(db, secureListing.path), { status: 'paused' });
  });
  await assertFails(getDoc(doc(dbGuest, secureListing.path)));
  await assertFails(updateDoc(secureListing, { status: 'active' }));
  await assertSucceeds(updateDoc(secureListing, { price: 26000 }));
  await assertSucceeds(deleteDoc(secureListing));
  await assertFails(listingBatch(dbA, secureCar));

  await assertSucceeds(deleteDoc(listed));
  await assertFails(getDoc(priceEvent(dbA)));
  const generation='qa-inventory', otherGeneration='qa-old';
  const aggregateKey='a'.repeat(64);
  const indexRoot=db=>doc(db,'inventoryIndexes',generation);
  const indexRow=db=>doc(db,'inventoryIndexes',generation,'rows',aggregateKey);
  const privateLedger=db=>doc(db,'inventoryIndexJobs',generation,'contributions','car1');
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();
    await setDoc(doc(db,'marketplaceRelease','v1_9'),{inventoryIndexBuildEnabled:true,inventoryIndexEnabled:false,inventoryIndexGeneration:generation,firestoreSearchEnabled:true},{merge:true});
    await setDoc(indexRoot(db),{ready:false});
    await setDoc(indexRow(db),{make:'Nissan',model:'GT-R',count:3});
    await setDoc(privateLedger(db),{key:aggregateKey});
    await setDoc(doc(db,'inventoryIndexes',otherGeneration),{ready:true});
  });
  await assertFails(getDoc(indexRoot(dbGuest)));
  await assertFails(getDoc(indexRow(dbGuest)));
  await env.withSecurityRulesDisabled(async context=>{
    await updateDoc(doc(context.firestore(),'marketplaceRelease','v1_9'),{inventoryIndexEnabled:true});
  });
  await assertSucceeds(getDoc(indexRoot(dbGuest)));
  await assertFails(getDoc(indexRow(dbGuest)));
  await env.withSecurityRulesDisabled(async context=>{await updateDoc(indexRoot(context.firestore()),{ready:true});});
  await assertSucceeds(getDoc(indexRow(dbGuest)));
  await assertSucceeds(getDocs(collection(dbGuest,'inventoryIndexes',generation,'rows')));
  await assertFails(getDoc(doc(dbGuest,'inventoryIndexes',otherGeneration)));
  await assertFails(getDoc(privateLedger(dbA)));
  await assertFails(setDoc(indexRow(dbA),{count:999}));
  await assertFails(updateDoc(indexRoot(dbA),{ready:false}));
  await assertFails(deleteDoc(indexRow(dbB)));
  await env.withSecurityRulesDisabled(async context=>{
    await updateDoc(doc(context.firestore(),'marketplaceRelease','v1_9'),{inventoryIndexEnabled:false});
  });
  await assertFails(getDoc(indexRow(dbGuest)));
  const riskConfig=db=>doc(db,'fraudLinkReputation','current');
  await env.withSecurityRulesDisabled(async context=>setDoc(riskConfig(context.firestore()),{entries:[]}));
  await assertFails(getDoc(riskConfig(dbGuest)));
  await assertFails(getDoc(riskConfig(dbA)));
  await assertFails(setDoc(riskConfig(dbA),{entries:[]}));
  console.log('PASS: server-only reputation configuration');
  console.log('PASS: inventory generation visibility, readiness, write and private-ledger protections');
  console.log('PASS: Limba listing, chat, alert, price history and Storage access rules');
} finally {
  await env.cleanup();
}
