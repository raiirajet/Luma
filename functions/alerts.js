const { FieldPath, FieldValue, Timestamp } = require('firebase-admin/firestore');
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
const MAX_DIGEST_EVENTS = 100;
const DIGEST_PROFILES_PER_RUN = 10;
const MAX_DIGEST_AGE = 2 * 86400000;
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
    if (data.replaceFrom !== undefined && (!data.enabled || data.priceDrops !== undefined || data.intervalMinutes !== undefined || data.paused !== undefined)) throw new HttpsError('invalid-argument','Invalid radar edit.');
    const sourceId = data.replaceFrom === undefined ? null : stableId(normalizeSearch(inputObject(data.replaceFrom)));
    const alertRef = db.collection('users').doc(uid).collection('searchAlerts').doc(alertId);
    const limitRef = db.collection('limbaLimits').doc(stableId('alertCount', uid));

    return db.runTransaction(async transaction => {
      const [alert, limit, restriction, release] = await transaction.getAll(alertRef, limitRef, db.doc(`accountRestrictions/${uid}`),db.doc('marketplaceRelease/v1_9'));
      if (restriction.get('active') === true) throw new HttpsError('permission-denied', 'Account actions are restricted.');
      if (sourceId !== null) {
        if (release.get('radarEditingEnabled') !== true) throw new HttpsError('failed-precondition','Radar editing unavailable.');
        const sourceRef = alertRef.parent.doc(sourceId);
        const source = sourceId === alertId ? alert : await transaction.get(sourceRef);
        if (!source.exists) throw new HttpsError('failed-precondition','Search alert is no longer active.');
        if (sourceId !== alertId) {
          if (alert.exists) throw new HttpsError('already-exists','Target radar already exists.');
          const old = source.data();
          const stamp = FieldValue.serverTimestamp();
          transaction.create(alertRef, {...search, createdAt:stamp,
            ...(old.matchMode === 'smart-v1' ? {matchMode:'smart-v1'} : {}),
            ...(RADAR_INTERVALS.includes(old.intervalMinutes) ? {intervalMinutes:old.intervalMinutes} : {}),
            ...(old.paused === true ? {paused:true} : {}),
            ...(old.priceDrops === true ? {priceDrops:true,priceDropsSince:stamp} : {})});
          transaction.delete(sourceRef);
        }
        return {alertId,enabled:true,replacedAlertId:sourceId};
      }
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
        if ((data.intervalMinutes !== undefined && data.intervalMinutes !== (alert.get('intervalMinutes') ?? 0)) || (data.paused !== undefined && data.paused !== (alert.get('paused') === true))) {
          patch.digestPending = FieldValue.delete();
          patch.digestDueAt = FieldValue.delete();
        }
        if (data.priceDrops === false && alert.get('priceDrops') === true && Array.isArray(alert.get('digestPending'))) {
          if (patch.digestPending === undefined) {
            const remaining = alert.get('digestPending').filter(item => item.kind !== 'priceDrop');
            patch.digestPending = remaining.length ? remaining : FieldValue.delete();
            if (!remaining.length) patch.digestDueAt = FieldValue.delete();
          }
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

async function notifyMatch(db, owner, job) {
  const notification = owner.collection('notifications').doc(job.id);
  return db.runTransaction(async transaction => {
    if ((await transaction.get(notification)).exists) return;
    const [fresh, hold, restriction, release] = await transaction.getAll(
      db.doc(`listings/${job.get('listingId')}`), db.doc(`listingModeration/${job.get('listingId')}`),
      db.doc(`accountRestrictions/${owner.id}`), db.doc(PRICE_FLAG));
    // A page boundary can split the same owner's profiles. Read the bounded full set.
    const alerts = (await transaction.get(owner.collection('searchAlerts').limit(MAX_ALERTS))).docs;
    const latest = fresh.data();
    if (!publicSearchListing(job.get('listingId'),latest) || hold.exists || restriction.get('active') === true || latest.uid === owner.id) return;
    const data = job.data();
    if (data.kind === 'priceDrop' && (release.get('radarPriceDropsEnabled') !== true || !currentDrop(data, latest) || !(Date.now()-ms(data.listedAt)<=MAX_PRICE_AGE))) return;
    const now = Date.now();
    const matched = alerts.filter(row => radarMatch(latest, row.data(), data));
    if (!matched.length) return;
    const interval = row => RADAR_INTERVALS.includes(row.get('intervalMinutes')) ? row.get('intervalMinutes') : 0;
    let match;
    if (release.get('radarDigestEnabled') === true) {
      match = matched.reduce((best,row) => interval(row) < interval(best) ? row : best);
      if (interval(match) > 0) {
        const pending = Array.isArray(match.get('digestPending')) ? match.get('digestPending') : [];
        if (pending.some(item => item.id === job.id) || pending.length >= MAX_DIGEST_EVENTS) return;
        const windowMs = interval(match) * 60000;
        const due = Math.floor(now / windowMs) * windowMs + windowMs;
        const item = {id:job.id,listingId:data.listingId,listedAt:data.listedAt,
          ...(data.kind === 'priceDrop' ? {kind:'priceDrop',sellerUid:data.sellerUid,price:data.price,previousPrice:data.previousPrice} : {})};
        const existingDue = ms(match.get('digestDueAt'));
        transaction.update(match.ref, {digestPending:[...pending,item],
          digestDueAt:Timestamp.fromMillis(Number.isFinite(existingDue)?existingDue:due)});
        return;
      }
    } else {
      match = matched.find(row => radarIntervalReady(row.data(), now));
      if (!match) return;
    }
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
    byOwner.set(owner.path, owner);
  }
  await Promise.all([...byOwner.values()].map(owner => notifyMatch(db, owner, job)));
  const next = results.size === PAGE_SIZE ? results.docs.at(-1).ref.path : undefined;
  await advanceJob(db, job, next);
}

// Flush only due owner-scoped alert documents. All reads precede writes, including
// the event-level receipt (notification ID shared with ordinary price alarms).
async function flushRadarDigests(db, clock = Date.now) {
  const now = clock();
  const due = await db.collectionGroup('searchAlerts').where('digestDueAt','<=',Timestamp.fromMillis(now))
    .orderBy('digestDueAt').limit(DIGEST_PROFILES_PER_RUN).get();
  let failed=0;
  for (const doc of due.docs) {
    const owner = doc.ref.parent.parent;
    if (!owner || owner.parent.path !== 'users') continue;
    try { await db.runTransaction(async tx => {
      const [profile,restriction,release] = await tx.getAll(doc.ref,db.doc(`accountRestrictions/${owner.id}`),db.doc(PRICE_FLAG));
      if (!profile.exists || !(ms(profile.get('digestDueAt')) <= now)) return;
      const alert = profile.data();
      const clear = {digestPending:FieldValue.delete(),digestDueAt:FieldValue.delete()};
      const pending = Array.isArray(alert.digestPending) ? alert.digestPending.slice(0,MAX_DIGEST_EVENTS) : [];
      if (release.get('radarDigestEnabled') !== true || restriction.get('active') === true || alert.paused === true || !RADAR_INTERVALS.slice(1).includes(alert.intervalMinutes)) {
        tx.update(profile.ref,clear);return;
      }
      const deliver = [], candidates = [];
      const seen = new Set(), reads = new Map();
      for (const item of pending) {
        if (typeof item.id !== 'string' || !/^[a-f0-9]{64}$/.test(item.id) || seen.has(item.id) || typeof item.listingId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(item.listingId)) continue;
        seen.add(item.id);
        const age = now-ms(item.listedAt);
        if (!Number.isFinite(age) || age < 0 || age > (item.kind === 'priceDrop' ? MAX_PRICE_AGE : MAX_DIGEST_AGE)) continue;
        const ref = owner.collection('notifications').doc(item.id);
        const carRef=db.doc(`listings/${item.listingId}`),holdRef=db.doc(`listingModeration/${item.listingId}`);
        for(const read of [ref,carRef,holdRef])reads.set(read.path,read);
        candidates.push({item,ref,carRef,holdRef});
      }
      const snapshots=new Map((reads.size?await tx.getAll(...reads.values()):[]).map(row=>[row.ref.path,row]));
      for(const {item,ref,carRef,holdRef} of candidates){
        const receipt=snapshots.get(ref.path),car=snapshots.get(carRef.path),hold=snapshots.get(holdRef.path);
        if(!receipt||!car||!hold)throw new Error('Incomplete digest transaction read');
        const listing = car.data();
        if (receipt.exists || hold.exists || !publicSearchListing(item.listingId,listing) || listing.uid === owner.id || !radarMatch(listing,alert,item)) continue;
        if (item.kind === 'priceDrop' && (release.get('radarPriceDropsEnabled') !== true || !currentDrop(item,listing))) continue;
        deliver.push({ref,data:{listingId:item.listingId,listingTitle:listing.title,searchName:alert.name,radarAlertId:profile.id,radarEventAt:item.listedAt,
          radarDigest:true,radarBatchId:stableId(profile.id,ms(alert.digestDueAt)),
          ...(item.kind==='priceDrop'?{kind:'priceDrop',price:item.price,previousPrice:item.previousPrice,changedAt:item.listedAt}:{}),
          createdAt:FieldValue.serverTimestamp(),read:false}});
      }
      // One representative per independent device-consent category, never a push per car.
      const marked = new Set();
      for (const row of deliver) {
        const kind = row.data.kind === 'priceDrop' ? 'radarPriceDigest' : 'radarDigest';
        if (release.get('radarDigestPushEnabled') === true && !marked.has(kind) &&
            (kind !== 'radarPriceDigest' || release.get('priceAlertPushEnabled') === true)) {
          row.data.radarDigestPush = kind;
          marked.add(kind);
        }
        tx.create(row.ref,row.data);
      }
      tx.update(profile.ref,{...clear,...(deliver.length?{lastNotificationAt:FieldValue.serverTimestamp()}:{})});
    }); } catch(error) { failed++;logger.error('Radar digest failed',{code:error.code||'unknown'}); }
  }
  if(failed)throw new Error(`${failed} radar profiles failed and will be retried.`);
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
    await flushRadarDigests(db);
    if (failed) throw new Error(`${failed} search alert jobs failed and will be retried.`);
  };
}

module.exports = { processSearchJobsHandler, searchAlertHandler, trackListingHandler, flushRadarDigests };
