// Bounded, opt-in search without an external search index. Cursors contain only
// public sort keys and are not authorization tokens. Every page rechecks visibility.
const { FieldPath, Timestamp } = require('firebase-admin/firestore');
const { HttpsError } = require('firebase-functions/v2/https');
const { stableId } = require('./model');
const { matchesSearch } = require('./search');
const { normalizeListingQuery, listingCard, publicSearchListing } = require('./listing-search');
const SCAN_SIZE = 48, MAX_SCANNED = 96, PAGE_SIZE = 24;
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const SORT = { recent: ['createdAt', 'desc'], priceLow: ['price', 'asc'], priceHigh: ['price', 'desc'] };
function invalid() { return new HttpsError('invalid-argument', 'Invalid listing search cursor.', { reason: 'cursor-invalid' }); }
function encodeCursor(key, value, id) { return Buffer.from(JSON.stringify({ v: 1, key, value, id })).toString('base64url'); }
function decodeCursor(raw, key, field) {
  if (raw == null) return null;
  if (typeof raw !== 'string' || raw.length > 1024 || !/^[\w-]+$/.test(raw)) throw invalid();
  let c;
  try { c = JSON.parse(Buffer.from(raw, 'base64url').toString()); } catch { throw invalid(); }
  if (!c || c.v !== 1 || c.key !== key || typeof c.id !== 'string' || !ID.test(c.id)) throw invalid();
  if (field === 'createdAt') {
    if (!Array.isArray(c.value) || c.value.length !== 2 || !Number.isSafeInteger(c.value[0]) || c.value[0] < -62135596800 || c.value[0] > 253402300799 || !Number.isInteger(c.value[1]) || c.value[1] < 0 || c.value[1] >= 1e9) throw invalid();
  } else if (!Number.isSafeInteger(c.value) || c.value < 0 || c.value > 999999999) throw invalid();
  return c;
}
function sortKey(doc, field) {
  const raw = doc.get(field);
  if (field === 'createdAt') return [raw.seconds, raw.nanoseconds];
  return raw;
}
function firestoreListingSearchHandler(db) {
  return async request => {
    const criteria = normalizeListingQuery(request.data);
    const [field, direction] = SORT[criteria.sort];
    const key = stableId('firestore-v2', criteria);
    let after = decodeCursor(request.data.cursor, key, field);
    const items = [];
    let scanned = 0, more = true;
    while (more && scanned < MAX_SCANNED && items.length < PAGE_SIZE) {
      // A broad query normally needs only one 24-row read; sparse queries may scan more.
      const size = Math.min(scanned === 0 ? PAGE_SIZE : SCAN_SIZE, MAX_SCANNED - scanned);
      let query = db.collection('listings').where('status', '==', 'active').where('category', '==', 'vehicles')
        .orderBy(field, direction).orderBy(FieldPath.documentId(), direction).limit(size);
      if (after) query = query.startAfter(field === 'createdAt' ? new Timestamp(...after.value) : after.value, after.id);
      const page = await query.get();
      let consumed = 0;
      for (const doc of page.docs) {
        if (items.length === PAGE_SIZE) break;
        consumed++; scanned++;
        after = { value: sortKey(doc, field), id: doc.id };
        const listing = doc.data();
        if (ID.test(doc.id) && publicSearchListing(doc.id, listing) && matchesSearch(listing, criteria, true)) items.push(listingCard(doc.id, listing, criteria.radius));
      }
      more = consumed < page.docs.length || page.docs.length === size;
    }
    // Empty intermediate pages are legal: clients must retain the cursor.
    return { items, nextCursor: more && after ? encodeCursor(key, after.value, after.id) : null };
  };
}
module.exports = { firestoreListingSearchHandler, encodeCursor, decodeCursor };
