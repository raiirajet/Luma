const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getMessaging } = require('firebase-admin/messaging');
const { getStorage } = require('firebase-admin/storage');
const { defineBoolean, defineSecret, defineString } = require('firebase-functions/params');
const { getFirestore } = require('firebase-admin/firestore');
const { onDocumentCreated, onDocumentDeleted, onDocumentWritten } = require('firebase-functions/v2/firestore');
const { HttpsError, onCall, onRequest } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { privacyModerationHandlers } = require('./privacy-moderation');
const { marketHandlers } = require('./marketplace-security');
const { chatHandlers } = require('./chat');
const { processSearchJobsHandler, searchAlertHandler, trackListingHandler } = require('./alerts');
const { deliveryHandlers } = require('./marketplace-delivery');
const { lookupListingPlacesHandler } = require('./listing-places');
const {
  elasticListingIndexProvider, elasticListingSearchProvider, reconcileListingSearchHandler,
  searchListingsHandler, syncListingSearchHandler,
} = require('./listing-search');

const { firestoreListingSearchHandler } = require('./firestore-listing-search');
const { processPriceAlertsHandler, setVehiclePriceAlertHandler } = require('./price-alerts');
const { limbaValueHandler } = require('./limba-value');
const { limbaAiHandler, modelProposal, limbaAiTextHandler, modelText } = require('./limba-ai');
const { dealerMediaHandler } = require('./dealer-media');
const { photoReplacementHandlers } = require('./listing-photo-replacement');
const { reorderListingPhotosHandler } = require('./listing-photo-order');
const { trustStatusHandler } = require('./limba-trust');
const { trustReviewHandlers } = require('./trust-review');
const { vehiclePassHandlers } = require('./vehicle-pass');
const {vehicleDocumentReviewHandlers}=require('./vehicle-document-review');
const {sellerReviewHandlers}=require('./seller-reviews');

initializeApp();
const db = getFirestore();
const region = 'europe-west1';
// Enable after both clients have registered App Check providers and passed staging.
const enforceMarketplaceAppCheck = defineBoolean('ENFORCE_MARKETPLACE_APP_CHECK', { default: false });
const callableOptions = { region, maxInstances: 10, enforceAppCheck: enforceMarketplaceAppCheck };
const chat = chatHandlers(db);
const privacy = privacyModerationHandlers(db, getAuth());
const guarded = handler => request => privacy.accountGuard(request, handler);

exports.startListingChat = onCall(callableOptions, guarded(chat.startListingChat));
exports.sendListingMessage = onCall(callableOptions, guarded(chat.sendListingMessage));
exports.markListingChatRead = onCall(callableOptions, guarded(chat.markListingChatRead));
exports.setListingChatBlocked = onCall(callableOptions, guarded(chat.setListingChatBlocked));
exports.reportListingChat = onCall(callableOptions, guarded(chat.reportListingChat));
exports.setSavedSearchAlert = onCall(callableOptions, guarded(searchAlertHandler(db)));
exports.setVehiclePriceAlert = onCall(callableOptions, guarded(setVehiclePriceAlertHandler(db)));
exports.getLimbaValue = onCall({...callableOptions,maxInstances:3,concurrency:3,timeoutSeconds:20},guarded(limbaValueHandler(db)));

exports.trackListingChanges = onDocumentWritten({
  region,
  document: 'listings/{listingId}',
  retry: true,
  maxInstances: 10,
}, trackListingHandler(db));

exports.processListingSearchAlerts = onSchedule({
  region,
  schedule: '* * * * *',
  timeoutSeconds: 120,
  maxInstances: 1,
  concurrency: 1,
}, processSearchJobsHandler(db));

exports.processPriceAlerts = onSchedule({
  region, schedule: '* * * * *', timeoutSeconds: 120, maxInstances: 1, concurrency: 1,
}, processPriceAlertsHandler(db));

const securityRegion = 'europe-west6';
const { inventoryTrigger, reconcileInventory } = require('./inventory-index');
exports.syncInventoryIndex = onDocumentWritten({region:securityRegion,document:'listings/{listingId}',retry:true,maxInstances:5,concurrency:4},inventoryTrigger(db));
exports.reconcileInventoryIndex = onSchedule({region:securityRegion,schedule:'every 5 minutes',maxInstances:1,concurrency:1,timeoutSeconds:240},async()=>{await reconcileInventory(db);});
const protectedOptions = { ...callableOptions, region: securityRegion };
const aiOptions={...protectedOptions,maxInstances:2,concurrency:2,timeoutSeconds:35};
exports.limbaSellerReview=onCall({...protectedOptions,maxInstances:3,concurrency:3,timeoutSeconds:30},sellerReviewHandlers(db,getAuth()).action);
exports.getLimbaTrustStatus=onCall({...protectedOptions,maxInstances:3,timeoutSeconds:15},trustStatusHandler(db,getAuth()));
const trustReview=trustReviewHandlers(db,getAuth());
exports.limbaTrustReview=onCall({...protectedOptions,memory:'512MiB',maxInstances:2,concurrency:2,timeoutSeconds:60},trustReview.action);
exports.cleanupTrustEvidence=onSchedule({region:securityRegion,schedule:'every 60 minutes',maxInstances:1,concurrency:1,timeoutSeconds:120},trustReview.cleanup);
const vehiclePass=vehiclePassHandlers(db,getAuth());
exports.limbaVehicleDocumentReview=onCall({...protectedOptions,memory:'512MiB',maxInstances:2,concurrency:2,timeoutSeconds:60},vehicleDocumentReviewHandlers(db,getAuth()).action);
exports.limbaVehiclePass=onCall({...protectedOptions,memory:'512MiB',maxInstances:2,concurrency:2,timeoutSeconds:60},vehiclePass.action);
exports.cleanupDeletedVehiclePass=onDocumentDeleted({region:securityRegion,document:'listings/{listingId}',retry:true,maxInstances:2},vehiclePass.deleted);
exports.limbaAiAssist=onCall(aiOptions,guarded(limbaAiHandler(db)));
if(process.env.LIMBA_AI_PROVIDER_ENABLED==='true'){
 const aiKey=defineSecret('LIMBA_OPENAI_API_KEY');
 exports.limbaAiModel=onCall({...aiOptions,secrets:[aiKey]},guarded(limbaAiHandler(db,{provider:filters=>modelProposal(filters,aiKey.value())})));
 exports.limbaAiText=onCall({...aiOptions,secrets:[aiKey]},guarded(limbaAiTextHandler(db,{provider:(source,mode,locale)=>modelText(source,mode,locale,aiKey.value())})));
}
const market = marketHandlers(db, getStorage().bucket());
// New operations remain inactive until a deliberate Firebase deployment.
for (const name of ['exportPersonalData', 'requestAccountDeletion', 'getDeletionStatus', 'getPrivacyRoles',
  'listAdminCases', 'lookupAdminAccount', 'reviewDealer', 'revokeDealer', 'getDealerPackage', 'saveDealerPackage', 'assignDealerPackage', 'reviewDeletion', 'approveDeletion', 'reviewReport', 'releaseListingHold', 'restrictAccount', 'limbaAccountAppeal']) {
  exports[name] = onCall(protectedOptions, privacy[name]);
}


const photoReplacement = photoReplacementHandlers(db, getStorage().bucket());
exports.setDealerMedia = onCall({...protectedOptions,memory:'512MiB',concurrency:2,maxInstances:5,timeoutSeconds:120},guarded(dealerMediaHandler(db)));
exports.replaceListingPhoto = onCall({...protectedOptions, memory:'512MiB', concurrency:2, maxInstances:5, timeoutSeconds:120}, guarded(photoReplacement.replace));
exports.cleanupReplacedListingPhotos = onSchedule({region:securityRegion,schedule:'every 30 minutes',timeoutSeconds:540,maxInstances:1,concurrency:1},photoReplacement.cleanup);
exports.reorderListingPhotos = onCall(protectedOptions, reorderListingPhotosHandler(db));
exports.reserveListingUpload = onCall(protectedOptions, guarded(market.reserveListingUpload));
exports.uploadListingPhoto = onCall({
  ...protectedOptions, memory: '512MiB', concurrency: 2, maxInstances: 5, timeoutSeconds: 120,
}, guarded(market.uploadListingPhoto));
exports.submitListingReport = onCall(protectedOptions, guarded(market.submitListingReport));
exports.cleanupListingUploads = onSchedule({
  region: securityRegion, schedule: 'every 30 minutes', timeoutSeconds: 540, maxInstances: 1, concurrency: 1,
}, market.cleanupUploads);
exports.cleanupDeletedListingPhotos = onDocumentDeleted({
  region: securityRegion, document: 'listings/{listingId}', retry: true, maxInstances: 5,
}, market.cleanupDeletedListing);

const delivery = deliveryHandlers(db, getMessaging(), getAuth());
exports.setAndroidPushRegistration = onCall(protectedOptions, guarded(delivery.setAndroidPushRegistration));
exports.deleteAndroidPushRegistration = onCall(protectedOptions, delivery.deleteAndroidPushRegistration);
exports.recordDealerListingView = onCall(protectedOptions, guarded(delivery.recordDealerListingView));
exports.getDealerStatistics = onCall(protectedOptions, delivery.getDealerStatistics);
exports.lookupListingPlaces = onCall(protectedOptions, lookupListingPlacesHandler());
exports.renderListingShare = onRequest({ region, maxInstances: 10, timeoutSeconds: 10 }, delivery.renderListingShare);

const chatDelivery = { region, document: 'chatThreads/{threadId}/messages/{messageId}', retry: true, maxInstances: 5 };
exports.deliverChatMessagePush = onDocumentCreated(chatDelivery, delivery.deliverChatMessagePush);
exports.recordDealerInquiry = onDocumentCreated(chatDelivery, delivery.recordDealerInquiry);
exports.deliverSearchMatchPush = onDocumentCreated({
  region, document: 'users/{uid}/notifications/{notificationId}', retry: true, maxInstances: 5,
}, delivery.deliverSearchMatchPush);

// Independent, bounded Firestore search; disabled until explicit staging approval.
const firestoreSearch = firestoreListingSearchHandler(db);
exports.searchListingsFirestore = onCall({ ...protectedOptions, maxInstances: 3, concurrency: 5, timeoutSeconds: 20 }, async request => {
  const release = await db.doc('marketplaceRelease/v1_9').get();
  if (release.get('firestoreSearchEnabled') !== true) {
    throw new HttpsError('failed-precondition', 'Listing search is unavailable.', { reason: 'search-disabled' });
  }
  return firestoreSearch(request);
});

// Firebase resolves the secrets of every exported function during discovery.
// A release without the paid search endpoint must never declare those secrets.
if (process.env.LIMBA_ELASTIC_URL) {
  const searchUrl = defineString('LIMBA_ELASTIC_URL', { default: '' });
  const searchAlias = defineString('LIMBA_ELASTIC_ALIAS', { default: 'limba-listings' });
  const searchReader = defineSecret('LIMBA_ELASTIC_READER_KEY');
  const searchWriter = defineSecret('LIMBA_ELASTIC_WRITER_KEY');
  const cursorSecret = defineSecret('LIMBA_SEARCH_CURSOR_KEY');

  function elasticConfig(key) {
    const baseUrl = searchUrl.value();
    return baseUrl ? { baseUrl, alias: searchAlias.value(), apiKey: key.value() } : null;
  }

  function searchProvider() {
    const config = elasticConfig(searchReader);
    return config && elasticListingSearchProvider(config);
  }

  function indexProvider() {
    const config = elasticConfig(searchWriter);
    return config && elasticListingIndexProvider(config);
  }

  const publicListings = searchListingsHandler(db, searchProvider, () => cursorSecret.value());
  exports.searchListings = onCall({
    ...protectedOptions, maxInstances: 5, concurrency: 10, timeoutSeconds: 20, secrets: [searchReader, cursorSecret],
  }, async request => {
    const release = await db.doc('marketplaceRelease/v1_9').get();
    if (release.get('searchEnabled') !== true) {
      throw new HttpsError('failed-precondition', 'Listing search is unavailable.', { reason: 'search-disabled' });
    }
    return publicListings(request);
  });

  exports.syncListingSearch = onDocumentWritten({
    region: securityRegion, document: 'listings/{listingId}', retry: true, maxInstances: 5, secrets: [searchWriter],
  }, syncListingSearchHandler(db, indexProvider));
  exports.reconcileListingSearch = onSchedule({
    region: securityRegion, schedule: 'every 5 minutes', maxInstances: 1,
    concurrency: 1, timeoutSeconds: 180, secrets: [searchWriter],
  }, reconcileListingSearchHandler(db, indexProvider));
}
