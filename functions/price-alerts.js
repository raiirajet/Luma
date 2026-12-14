// Opt-in release flag; in-app notifications for cloud favorites only, never FCM.
// Legacy favorites have no indexed listingId field. Scan at most 100 per job/run.
const { FieldPath, FieldValue } = require('firebase-admin/firestore');
const { activeVehicle, createOnce, stableId } = require('./model');
const FLAG = 'marketplaceRelease/v1_9';
const PAGE = 100, MAX_JOBS = 3, MAX_AGE = 24 * 60 * 60 * 1000;
const ms = value => typeof value?.toMillis === 'function' ? value.toMillis() : NaN;
const validPrice = value => Number.isSafeInteger(value) && value > 0 && value <= 999999999;
function eligiblePriceDrop(before, after) {
  return activeVehicle(before) && activeVehicle(after) && before.uid === after.uid &&
    validPrice(before.price) && validPrice(after.price) && after.price < before.price;
}
async function enqueuePriceAlert(db, event, clock = Date.now) {
  const {before, after} = event.data ?? {};
  if (!before?.exists || !after?.exists || !eligiblePriceDrop(before.data(), after.data())) return;
  if ((await db.doc(FLAG).get()).get('priceAlertsEnabled') !== true) return;
  const changedAt = after.updateTime;
  const age = clock() - ms(changedAt);
  if (!Number.isFinite(age) || age > MAX_AGE || age < -60000) return;
  await createOnce(db.collection('priceAlertJobs').doc(stableId('price-drop', event.id)), {
    listingId: after.id, sellerUid: after.get('uid'), previousPrice: before.get('price'), price: after.get('price'), changedAt,
    queuedAt: changedAt, expiresAt: new Date(ms(changedAt) + 7 * MAX_AGE),
  });
}
function currentDrop(job, listing) {
  return activeVehicle(listing) && listing.uid === job.sellerUid && listing.price === job.price &&
    validPrice(job.previousPrice) && validPrice(job.price) && job.previousPrice > job.price;
}
function favoriteOwner(ref, listingId) {
  const parts = ref.path.split('/');
  return parts.length === 4 && parts[0] === 'users' && parts[2] === 'favorites' && parts[3] === listingId ? parts[1] : null;
}
async function notifyFavorite(db, job, favoriteRef) {
  const data = job.data(), uid = favoriteOwner(favoriteRef, data.listingId);
  if (!uid || uid === data.sellerUid) return;
  const notification = db.doc(`users/${uid}/notifications/${job.id}`);
  await db.runTransaction(async tx => {
    const [existing, favorite, listing, hold, restriction, flag, preference] = await tx.getAll(notification, favoriteRef,
      db.doc(`listings/${data.listingId}`), db.doc(`listingModeration/${data.listingId}`),
      db.doc(`accountRestrictions/${uid}`), db.doc(FLAG), db.doc(`users/${uid}/data/priceAlerts`));
    const savedAt = ms(favorite.get('createdAt'));
    if (existing.exists || !favorite.exists || !Number.isFinite(savedAt) || savedAt > ms(data.changedAt) ||
        flag.get('priceAlertsEnabled') !== true || preference.get('enabled') !== true ||
        !(ms(preference.get('updatedAt')) <= ms(data.changedAt)) || hold.exists || restriction.get('active') === true ||
        !currentDrop(data, listing.data())) return;
    tx.create(notification, {kind:'priceDrop', listingId:data.listingId, listingTitle:listing.get('title') || '',
      previousPrice:data.previousPrice, price:data.price, changedAt:data.changedAt,
      createdAt:FieldValue.serverTimestamp(), read:false});
  });
}
async function advance(db, job, cursor) {
  await db.runTransaction(async tx => {
    const latest = await tx.get(job.ref);
    if (!latest.get('queuedAt') || latest.get('cursor') !== job.get('cursor')) return;
    if (cursor) tx.update(job.ref, {cursor});
    else tx.set(job.ref, {completedAt:FieldValue.serverTimestamp(), expiresAt:new Date(Date.now()+7*MAX_AGE)});
  });
}
async function processPriceJob(db, job, clock) {
  const data = job.data();
  const age = clock() - ms(data.changedAt);
  const [listing, hold] = await db.getAll(db.doc(`listings/${data.listingId}`), db.doc(`listingModeration/${data.listingId}`));
  if (!Number.isFinite(age) || age > MAX_AGE || age < -60000 || hold.exists || !currentDrop(data, listing.data())) {
    await advance(db, job); return;
  }
  let query = db.collectionGroup('favorites').orderBy(FieldPath.documentId()).limit(PAGE);
  if (data.cursor) query = query.startAfter(db.doc(data.cursor));
  const page = await query.get();
  // Sequential transactions bound concurrency even when many accounts saved this car.
  for (const favorite of page.docs) await notifyFavorite(db, job, favorite.ref);
  await advance(db, job, page.size === PAGE ? page.docs.at(-1).ref.path : undefined);
}
function processPriceAlertsHandler(db, clock = Date.now) {
  return async () => {
    if ((await db.doc(FLAG).get()).get('priceAlertsEnabled') !== true) return;
    const jobs = await db.collection('priceAlertJobs').orderBy('queuedAt').limit(MAX_JOBS).get();
    for (const job of jobs.docs) await processPriceJob(db, job, clock);
  };
}
module.exports = { eligiblePriceDrop, currentDrop, favoriteOwner, enqueuePriceAlert, notifyFavorite, processPriceAlertsHandler };
