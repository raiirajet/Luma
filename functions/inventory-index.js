// Materialized public inventory facets. Each listing contributes to exactly one
// country/make/model/spec tuple. The private ledger is the idempotency key.
const { createHash } = require('node:crypto');
const { FieldPath } = require('firebase-admin/firestore');
const RELEASE = 'marketplaceRelease/v1_9';
const FIELDS = { country: 2, make: 35, model: 65, engineName: 80, fuel: 16, transmission: 16, body: 16, sellerType: 20 };
const BATCH = 100;
function generationOf(release) {
  const gen = release?.inventoryIndexGeneration;
  return release?.inventoryIndexBuildEnabled === true && typeof gen === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(gen) ? gen : null;
}
function projection(id, data) {
  if (!data || data.category !== 'vehicles' || data.status !== 'active' || data.isDemo || data.isPreview || id.startsWith('demo-')) return null;
  const row = Object.fromEntries(Object.entries(FIELDS).map(([key, max]) => {
    const value = data[key];
    return [key, typeof value === 'string' && value.trim().length <= max ? value.trim() : ''];
  }));
  return row.make && row.model ? row : null;
}
function rowKey(row) { return createHash('sha256').update(JSON.stringify(row)).digest('hex'); }
function root(db, gen) { return db.collection('inventoryIndexes').doc(gen); }
function job(db, gen) { return db.collection('inventoryIndexJobs').doc(gen); }

// Read current listing, not event payload: duplicates and reordered events converge.
// All old/new row changes and the ledger are committed in the same transaction.
async function syncInventoryListing(db, id, expectedGeneration = null) {
  return db.runTransaction(async tx => {
    const release = await tx.get(db.doc(RELEASE));
    const gen = generationOf(release.data());
    if (!gen || expectedGeneration && gen !== expectedGeneration) return false;
    const index = root(db, gen);
    const ledger = job(db, gen).collection('contributions').doc(id);
    const [listing, previous] = await Promise.all([tx.get(db.collection('listings').doc(id)), tx.get(ledger)]);
    const row = projection(id, listing.data());
    const nextKey = row && rowKey(row);
    const oldKey = previous.exists ? previous.get('key') : null;
    if (oldKey === nextKey) return true;
    const oldRef = oldKey ? index.collection('rows').doc(oldKey) : null;
    const nextRef = nextKey ? index.collection('rows').doc(nextKey) : null;
    const [oldSnap, nextSnap] = await Promise.all([oldRef ? tx.get(oldRef) : null, nextRef ? tx.get(nextRef) : null]);
    if (oldRef) {
      const count = oldSnap.get('count');
      if (!Number.isSafeInteger(count) || count < 1) throw new Error('Inventory count invariant failed; rebuild generation');
      if (count === 1) tx.delete(oldRef); else tx.update(oldRef, { count: count - 1 });
    }
    if (nextRef) {
      const count = nextSnap.exists ? nextSnap.get('count') : 0;
      if (!Number.isSafeInteger(count) || count < 0 || count >= Number.MAX_SAFE_INTEGER) throw new Error('Invalid inventory count');
      tx.set(nextRef, { ...row, count: count + 1 });
      tx.set(ledger, { key: nextKey });
    } else tx.delete(ledger);
    return true;
  });
}
function inventoryTrigger(db) {
  return async event => {
    const id = event.params.listingId;
    // Non-facet changes (e.g. price/photos) need no index transaction.
    const before = projection(id, event.data?.before?.data());
    const after = projection(id, event.data?.after?.data());
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    await syncInventoryListing(db, id);
  };
}

// Resumable two-pass reconciliation; no fixed total limit. First scan active
// listings, then private contributions to remove stale/deleted ones. Each run
// is bounded. The first complete cycle publishes readiness, subsequent cycles
// repair missed triggers. Fresh generation required for a rebuild.
async function reconcileInventory(db, batchSize = BATCH) {
  const release = await db.doc(RELEASE).get();
  const gen = generationOf(release.data());
  if (!gen) return { enabled: false };
  const state = job(db, gen);
  const saved = await state.get();
  const phase = saved.get('phase') === 'ledger' ? 'ledger' : 'listings';
  const cursor = saved.get('cursor') || null;
  let query = phase === 'ledger' ? state.collection('contributions') : db.collection('listings').where('status', '==', 'active');
  query = query.orderBy(FieldPath.documentId()).limit(batchSize);
  if (cursor) query = query.startAfter(cursor);
  const page = await query.get();
  for (let i = 0; i < page.docs.length; i += 4) {
    await Promise.all(page.docs.slice(i, i + 4).map(doc => syncInventoryListing(db, doc.id, gen)));
  }
  const finished = page.size < batchSize;
  await db.runTransaction(async tx => {
    const [currentRelease, currentState] = await Promise.all([tx.get(db.doc(RELEASE)), tx.get(state)]);
    if (generationOf(currentRelease.data()) !== gen || (currentState.get('phase') || 'listings') !== phase || (currentState.get('cursor') || null) !== cursor) return;
    tx.set(state, { phase: finished ? (phase === 'listings' ? 'ledger' : 'listings') : phase,
      cursor: finished ? null : page.docs.at(-1).id }, { merge: true });
    if (finished && phase === 'ledger') tx.set(root(db, gen), { ready: true }, { merge: true });
  });
  return { enabled: true, phase, scanned: page.size, finished };
}
module.exports = { generationOf, projection, rowKey, syncInventoryListing, inventoryTrigger, reconcileInventory };
