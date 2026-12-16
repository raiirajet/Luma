const { HttpsError } = require('firebase-functions/v2/https');
const { inputId, verifiedUid } = require('./model');

function photoOrderFields(listing, expected, order) {
  const images = listing.images;
  if (!Array.isArray(images) || images.length < 2 || images.length > 6 || images.some(url => typeof url !== 'string' || url.length > 2048) ||
      new Set(images).size !== images.length || listing.image !== images[0]) {
    throw new HttpsError('failed-precondition', 'Listing photos need repair.');
  }
  if (!Array.isArray(expected) || expected.length !== images.length || expected.some((url, i) => url !== images[i])) {
    throw new HttpsError('aborted', 'Photos changed. Reload the listing.');
  }
  if (!Array.isArray(order) || order.length !== images.length || new Set(order).size !== images.length ||
      order.some(index => !Number.isInteger(index) || index < 0 || index >= images.length)) {
    throw new HttpsError('invalid-argument', 'Invalid photo order.');
  }
  const ordered = order.map(index => images[index]);
  const details = Object.fromEntries(order.flatMap((index, slot) => {
    const detail = listing.photoDetails?.[String(index)];
    return detail ? [[String(slot), detail]] : [];
  }));
  return { images: ordered, image: ordered[0], ...(listing.photoDetails ? { photoDetails: details } : {}) };
}
function reorderListingPhotosHandler(db) {
  return async request => {
    const uid = verifiedUid(request);
    const { listingId, expected, order } = request.data ?? {};
    const id = inputId(listingId, 'listing');
    const ref = db.doc(`listings/${id}`);
    return db.runTransaction(async tx => {
      const [listing, restriction, hold, deletion] = await tx.getAll(ref, db.doc(`accountRestrictions/${uid}`), db.doc(`listingModeration/${id}`), db.doc(`privacyDeletionRequests/${uid}`));
      if (!listing.exists || listing.get('uid') !== uid || listing.get('category') !== 'vehicles' || restriction.get('active') === true || hold.exists || ['approved','processing','completed'].includes(deletion.get('status'))) {
        throw new HttpsError('permission-denied', 'Cannot change listing photos.');
      }
      const fields = photoOrderFields(listing.data(), expected, order);
      tx.update(ref, fields);
      return { ok: true };
    });
  };
}
module.exports = { photoOrderFields, reorderListingPhotosHandler };
