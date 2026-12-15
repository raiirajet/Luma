const { FieldPath, FieldValue } = require('firebase-admin/firestore');
const { logger } = require('firebase-functions');
const { HttpsError } = require('firebase-functions/v2/https');
const { activeVehicle, createOnce, inputObject, stableId, verifiedUid } = require('./model');
const { matchesSearch, normalizeSearch } = require('./search');
const { normalizeListingQuery, publicSearchListing } = require('./listing-search');
const { enqueuePriceAlert, eligiblePriceDrop, currentDrop } = require('./price-alerts');
const PRICE_FLAG = 'marketplaceRelease/v1_9';
const MAX_PRICE_AGE = 86400000;
const RADAR_INTERVALS = [0,60,1440];
function radarIntervalReady(alert, now) {
  const minutes = RADAR_INTERVALS.includes(alert.intervalMinutes) ? alert.intervalMinutes : 0;
  return minutes === 0 || !alert.lastNotificationAt || now-ms(alert.lastNotificationAt) >= minutes*60000;
}
const ms = time => typeof time?.toMillis === 'function' ? time.toMillis() : NaN;

function radarMatch(listing, alert, job) {
  if (!alert || alert.paused===true || !beforePublication(alert, job.listedAt) || (alert.resumedAt&&alert.resumedAt.valueOf()>job.listedAt.valueOf())) return false;
  if (job.kind === 'priceDrop' && (alert.priceDrops !== true || !alert.priceDropsSince || alert.priceDropsSince.valueOf() > job.listedAt.valueOf())) return false;
  return matchesSearch(listing, alert, alert.matchMode === 'smart-v1');
}

const PAGE_SIZE = 100;
const JOBS_PER_RUN = 5;
const MAX_ALERTS = 20;

function searchAlertHandler(db) {
  return async function setSavedSearchAlert(request) {
    const uid = verifiedUid(request);
    const data = inputObject(request.data);
    if (typeof data.enabled !== 'boolean') {
      throw new HttpsError('invalid-argument', 'Invalid alert setting.');
    }
    if (data.priceDrops !== undefined && (typeof data.priceDrops !== 'boolean' || !data.enabled)) {
      throw new HttpsError('invalid-argument', 'Invalid radar price setting.');
    }
    if (data.intervalMinutes !== undefined && (!data.enabled || !RADAR_INTERVALS.includes(data.intervalMinutes))) {
      throw new HttpsError('invalid-argument', 'Invalid radar interval.');
    }
    if(data.paused!==undefined&&(!data.enabled||typeof data.paused!=='boolean'))throw new HttpsError('invalid-argument','Invalid radar pause setting.');
    const search = normalizeSearch(data);
    // Validate new opt-ins against the same range constraints as vehicle search.
    if(data.enabled && data.priceDrops !== false && data.paused!==true)normalizeListingQuery({filters:search.filters,countries:search.countries,...(search.radius?{radius:search.radius}:{})});
    const alertId = stableId(search);
    const alertRef = db.collection('users').doc(uid).collection('searchAlerts').doc(alertId);
    const limitRef = db.collection('limbaLimits').doc(stableId('alertCount', uid));

    return db.runTransaction(async transaction => {
      const [alert, limit, restriction, release] = await transaction.getAll(alertRef, limitRef, db.doc(`accountRestrictions/${uid}`),db.doc('marketplaceRelease/v1_9'));
      if (restriction.get('active') === true) throw new HttpsError('permission-denied', 'Account actions are restricted.');
      if (data.priceDrops === true && release.get('radarPriceDropsEnabled') !== true) {
        throw new HttpsError('failed-precondition', 'Radar price notifications unavailable.');
      }
      // A delayed price-only request must not recreate an alert deleted on another device.
      if ((data.priceDrops !== undefined || data.intervalMinutes !== undefined || data.paused !== undefined) && !alert.exists) throw new HttpsError('failed-precondition', 'Search alert is no longer active.');
      const count = limit.get('count') ?? 0;
      if (data.enabled && !alert.exists) {
        if (count >= MAX_ALERTS) {
          throw new HttpsError('resource-exhausted', 'Turn off an existing search alert first.');
        }
        // Only newly enabled alerts adopt Smart text matching if Firestore Smart is active.
        // Preserve existing alert IDs and existing opt-in semantics.
        const smart=release.get('firestoreSearchEnabled')===true&&release.get('searchEnabled')!==true;
        transaction.create(alertRef, { ...search, ...(smart?{matchMode:'smart-v1'}:{}), createdAt: FieldValue.serverTimestamp() });
        transaction.set(limitRef, { count: count + 1 });
      } else if (data.enabled && alert.exists) {
        const patch = {};
        if (data.priceDrops !== undefined && data.priceDrops !== (alert.get('priceDrops') === true)) {
          Object.assign(patch, data.priceDrops ? {priceDrops:true,priceDropsSince:FieldValue.serverTimestamp()} : {priceDrops:false,priceDropsSince:FieldValue.delete()});
        }
        if (data.intervalMinutes !== undefined) patch.intervalMinutes=data.intervalMinutes;
        if(data.paused!==undefined&&data.paused!==(alert.get('paused')===true)){
          patch.paused=data.paused;
          if(!data.paused)patch.resumedAt=FieldValue.serverTimestamp();
        }
        if (Object.keys(patch).length) transaction.update(alertRef, patch);
      } else if (!data.enabled && alert.exists) {
        transaction.delete(alertRef);
        transaction.set(limitRef, { count: Math.max(0, count - 1) });
      }
      return { alertId, enabled: data.enabled, ...(data.priceDrops !== undefined ? {priceDrops:data.priceDrops} : {}), ...(data.intervalMinutes !== undefined ? {intervalMinutes:data.intervalMinutes} : {}), ...(data.paused!==undefined?{paused:data.paused}:{}) };
    });
  };
}

function trackListingHandler(db) {
  return async function trackListingChanges(event) {
    const { before, after } = event.data ?? {};
    if (!after?.exists) return;
    const listing = after.data();
    if (listing.category !== 'vehicles') return;
    const listingId = after.id;
    if (!before.exists && activeVehicle(listing)) {
      const listedAt = after.createTime;
      const jobId = stableId(listingId, listedAt.seconds, listedAt.nanoseconds);
      await createOnce(db.collection('listingSearchJobs').doc(jobId), { listingId, listedAt });
    } else if (before.exists) {
      await enqueuePriceAlert(db, event);
      const previousPrice = before.get('price');
      const price = listing.price;
      if (Number.isFinite(previousPrice) && Number.isFinite(price) && previousPrice !== price) {
        const eventId = stableId(event.id);
        await createOnce(after.ref.collection('priceHistory').doc(eventId), {
          price,
          previousPrice,
          changedAt: after.updateTime,
        });
        if (eligiblePriceDrop(before.data(), listing) && publicSearchListing(listingId, listing) &&
            (await db.doc(PRICE_FLAG).get()).get('radarPriceDropsEnabled') === true) {
          const listedAt = after.updateTime;
          const age = Date.now() - ms(listedAt);
          if (Number.isFinite(age) && age >= -60000 && age <= MAX_PRICE_AGE) {
            // Same notification ID as favorite price alerts: at most one notice per account/event.
            await createOnce(db.collection('listingSearchJobs').doc(stableId('price-drop', event.id)), {
              kind:'priceDrop', listingId, listedAt, sellerUid:listing.uid, price, previousPrice,
            });
          }
        }
      }
    }
  };
}

function beforePublication(alert, listedAt) {
  return alert?.createdAt && alert.createdAt.valueOf() <= listedAt.valueOf();
}

async function notifyMatch(db, refs, owner, job) {
  const notification = owner.collection('notifications').doc(job.id);
  return db.runTransaction(async transaction => {
    if ((await transaction.get(notification)).exists) return;
    const [fresh, hold, restriction, release, ...alerts] = await transaction.getAll(
      db.doc(`listings/${job.get('listingId')}`), db.doc(`listingModeration/${job.get('listingId')}`),
      db.doc(`accountRestrictions/${owner.id}`), db.doc(PRICE_FLAG), ...refs);
    const latest = fresh.data();
    if (!publicSearchListing(job.get('listingId'),latest) || hold.exists || restriction.get('active') === true || latest.uid === owner.id) return;
    const data = job.data();
    if (data.kind === 'priceDrop' && (release.get('radarPriceDropsEnabled') !== true || !currentDrop(data, latest) || !(Date.now()-ms(data.listedAt)<=MAX_PRICE_AGE))) return;
    const now = Date.now();
    const matched = alerts.filter(row => radarMatch(latest, row.data(), data));
    if (!matched.some(row => radarIntervalReady(row.data(), now))) return;
    const match = matched.find(row => radarIntervalReady(row.data(), now));
    // One notice consumes the interval of every matching profile in this transaction.
    for (const row of matched) transaction.update(row.ref, {lastNotificationAt:FieldValue.serverTimestamp()});
    transaction.create(notification, {
      listingId: job.get('listingId'),
      listingTitle: latest.title,
      searchName: match.get('name'),
      radarAlertId: match.id,
      radarEventAt:data.listedAt,
      ...(data.kind === 'priceDrop' ? {kind:'priceDrop', price:data.price, previousPrice:data.previousPrice, changedAt:data.listedAt} : {}),
      createdAt: FieldValue.serverTimestamp(),
      read: false,
    });
  });
}

async function advanceJob(db, job, cursor) {
  await db.runTransaction(async transaction => {
    const current = await transaction.get(job.ref);
    if (!current.get('listedAt') || current.get('cursor') !== job.get('cursor')) return;
    if (cursor) {
      transaction.update(job.ref, { cursor });
    } else {
      transaction.set(job.ref, { completedAt: FieldValue.serverTimestamp() });
    }
  });
}

async function processJob(db, job) {
  const data = job.data();
  const { listingId, cursor } = data;
  const listing = (await db.collection('listings').doc(listingId).get()).data();
  if (!publicSearchListing(listingId,listing) || (data.kind === 'priceDrop' &&
      (!currentDrop(data, listing) || !(Date.now()-ms(data.listedAt) <= MAX_PRICE_AGE) ||
       (await db.doc(PRICE_FLAG).get()).get('radarPriceDropsEnabled') !== true))) {
    await advanceJob(db, job);
    return;
  }

  let query = db.collectionGroup('searchAlerts').orderBy(FieldPath.documentId()).limit(PAGE_SIZE);
  if (cursor) query = query.startAfter(db.doc(cursor));
  const results = await query.get();
  const byOwner = new Map();
  for (const doc of results.docs) {
    const owner = doc.ref.parent.parent;
    if (!owner || owner.parent.path !== 'users' || owner.id === listing.uid) continue;
    const alert = doc.data();
    if (!radarMatch(listing, alert, data)) continue;
    const existing = byOwner.get(owner.path);
    if (existing) existing.refs.push(doc.ref);
    else byOwner.set(owner.path, { owner, refs: [doc.ref] });
  }
  await Promise.all([...byOwner.values()].map(({ refs, owner }) => notifyMatch(db, refs, owner, job)));
  const next = results.size === PAGE_SIZE ? results.docs.at(-1).ref.path : undefined;
  await advanceJob(db, job, next);
}

function processSearchJobsHandler(db) {
  return async function processListingSearchAlerts() {
    // Completed jobs lack listedAt, so the ordered query sees only queued work.
    const jobs = await db.collection('listingSearchJobs').orderBy('listedAt').limit(JOBS_PER_RUN).get();
    let failed = 0;
    for (const job of jobs.docs) {
      try {
        await processJob(db, job);
      } catch (error) {
        logger.error('Search alert job failed', { jobId: job.id, code: error.code });
        failed++;
      }
    }
    if (failed) throw new Error(`${failed} search alert jobs failed and will be retried.`);
  };
}

module.exports = { processSearchJobsHandler, searchAlertHandler, trackListingHandler };
